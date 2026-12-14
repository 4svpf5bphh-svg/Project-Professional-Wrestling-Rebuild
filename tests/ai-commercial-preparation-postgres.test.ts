import assert from "node:assert/strict";
import test from "node:test";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {importOriginalGenesis} from "../src/db/import-original-genesis.js";
import {originalGenesisFixture} from "./fixtures/original-genesis.js";
import {lockWorldWeek,beginWorldResolution} from "../src/db/world-lock.js";
import {recordWeekContinuity} from "../src/db/week-continuity.js";
import {finalizePreparedWorldShows} from "../src/db/finalize-prepared-shows.js";
import {generateWeekStaffFallbackCards} from "../src/db/generate-staff-fallback-cards.js";
import {prepareGeneratedWorldShowCommerce} from "../src/db/prepare-generated-show-commerce.js";
import {planNextWorldResolutionAction} from "../src/db/world-resolution-pipeline.js";
import {originalTicketYield} from "../src/domain/legacy-show-economics.js";
const url=process.env.PPW_NEON_TEST_URL;
test("Eight AI promotions generate roster-backed original-market shows and frozen commercial forecasts in one World stage",{
 skip:!url?"No disposable PostgreSQL":false,
},async()=>{
 // World identity seeds card selection. Use a fixed draw for the two venue trade-offs.
 const world="ai-week-commercial-trade-offs",db=postgresPool(url!,4);
 try{
  const source=originalGenesisFixture(world,120);
  await importOriginalGenesis(db.pool,source);
  // Canonical rival programme and a world-owned tag identity. The AI may
  // use the rivalry as a singles main; tag members must not be invented
  // as a four-person match before the result simulator supports tags.
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`INSERT INTO ppw_programmes
    (world_id,promotion_id,programme_id,status,heat,repetition)
    VALUES($1,'promotion-0','feud-1','ACTIVE',96,0)`,[world]);
   await tx.query(`INSERT INTO ppw_programme_participants
    (world_id,promotion_id,programme_id,person_id,side)
    VALUES($1,'promotion-0','feud-1','person-8','A'),
          ($1,'promotion-0','feud-1','person-16','B')`,[world]);
   await tx.query(`INSERT INTO ppw_tag_teams(world_id,team_id,name,status)
    VALUES($1,'tag-partners','The Partners','ACTIVE')`,[world]);
   await tx.query(`INSERT INTO ppw_tag_team_members(world_id,team_id,person_id)
    VALUES($1,'tag-partners','person-0'),($1,'tag-partners','person-24')`,[world]);
   await tx.query(`INSERT INTO ppw_tag_teams(world_id,team_id,name,status)
    VALUES($1,'tag-next','The Next','ACTIVE')`,[world]);
   await tx.query(`INSERT INTO ppw_tag_team_members(world_id,team_id,person_id)
    VALUES($1,'tag-next','person-48'),($1,'tag-next','person-72')`,[world]);
   await tx.query(`INSERT INTO ppw_championships
    (world_id,promotion_id,championship_id,name,division,status,prestige,current_reign_id)
    VALUES($1,'promotion-0','singles-title','World Championship','SINGLES','ACTIVE',95,'reign-1')`,[world]);
   await tx.query(`INSERT INTO ppw_championship_reigns
    (world_id,promotion_id,championship_id,reign_id,holder_type,person_id,status,start_week_index)
    VALUES($1,'promotion-0','singles-title','reign-1','PERSON','person-8','ACTIVE',0)`,[world]);
  });
  await withWorldTransaction(db.pool,tx=>tx.query(
   "UPDATE ppw_worlds SET next_lock_at=clock_timestamp()-interval '1 second' WHERE world_id=$1",[world]));
  assert.equal((await lockWorldWeek(db.pool,{worldId:world,requestId:"lock",expectedRevision:0})).status,"APPLIED");
  const assessed=await recordWeekContinuity(db.pool,{worldId:world,requestId:"continuity",expectedRevision:1});
  assert.equal(assessed.status,"APPLIED");
  if(assessed.status!=="APPLIED")throw Error("Missing assessment");
  assert.equal(assessed.result.counts.AI_MANAGED,8);
  assert.equal((await finalizePreparedWorldShows(db.pool,{worldId:world,
   requestId:"finalize",expectedRevision:2})).status,"APPLIED");
  assert.equal((await beginWorldResolution(db.pool,{worldId:world,
   requestId:"begin",expectedRevision:3})).status,"APPLIED");
  assert.equal((await planNextWorldResolutionAction(db.pool,world)).action,"GENERATE_STAFF_AND_AI_CARDS");
  const generated=await generateWeekStaffFallbackCards(db.pool,{worldId:world,
   requestId:"generate",expectedRevision:4});
  assert.equal(generated.status,"APPLIED");
  if(generated.status!=="APPLIED")throw Error("Missing AI generation");
  assert.equal(generated.result.generated.length,8);
  assert.deepEqual(generated.result.unfilled,[]);
  assert.ok(generated.result.generated.every(x=>x.origin==="AI"));
  const cardRows=await withWorldTransaction(db.pool,tx=>tx.query<{
    draft_id:string;slot_id:string;position:number;kind:"MATCH"|"SEGMENT";payload:{
      participants:{personId:string;contractId:string}[];
      scriptedWinner:string;intent:string;plannedFinish:string;championshipId?:string;
      matchType?:"SINGLES"|"TAG";family?:string;scriptedWinnerSide?:string;
      sides?:{sideId:string;participants:{personId:string;contractId:string}[]}[];
      plannedLengthMinutes:number;mainEvent:boolean;scriptedBy:string;
    }}>(`
    SELECT draft_id,slot_id,position,kind,payload FROM ppw_card_slots
    WHERE world_id=$1 ORDER BY draft_id,position`,[world]));
  const byCard=new Map<string,Array<(typeof cardRows)[number]>>();
  for(const row of cardRows){
    if(row.kind!=="MATCH")continue;
    const group=byCard.get(row.draft_id)??[];
    group.push(row);byCard.set(row.draft_id,group);
  }
  assert.equal(byCard.size,8);
  const tagMatches=(byCard.get("ai-week-1-1-promotion-0")??[])
   .filter(x=>x.payload.matchType==="TAG");
  assert.equal(tagMatches.length,1,"AI must use two available established tag teams");
  assert.deepEqual(tagMatches[0]!.payload.sides?.map(side=>
   side.participants.map(p=>p.personId).sort())
    .sort((a,b)=>a.join(":").localeCompare(b.join(":"))),[
    ["person-0","person-24"],["person-48","person-72"]]);
  const mainProgramme=byCard.get("ai-week-1-1-promotion-0")?.at(-1);
  assert.equal(mainProgramme?.payload.mainEvent,true);
  assert.deepEqual(mainProgramme?.payload.participants.map(p=>p.personId).sort(),
    ["person-16","person-8"]);
  const links=await withWorldTransaction(db.pool,tx=>tx.query<{
    programme_id:string;slot_id:string}>(`
    SELECT programme_id,slot_id FROM ppw_programme_match_activities
     WHERE world_id=$1 AND kind='MATCH'`,[world]));
  assert.deepEqual(links,[{programme_id:"feud-1",slot_id:mainProgramme!.slot_id}]);
  for(const slots of byCard.values()){
    assert.ok(slots.length>=2&&slots.length<=5);
    const wholeCard=cardRows.filter(x=>x.draft_id===slots[0]!.draft_id);
    assert.deepEqual(wholeCard.map(x=>x.position),wholeCard.map((_,i)=>i));
    assert.equal(slots.at(-1)!.payload.mainEvent,true);
    assert.ok(slots.slice(0,-1).every(x=>!x.payload.mainEvent));
    const ids=slots.flatMap(s=>s.payload.participants.map(p=>p.personId));
    assert.ok(ids.length>=slots.length*2);
    assert.equal(ids.length,slots.reduce((sum,slot)=>sum+
      slot.payload.participants.length,0));
    assert.equal(new Set(ids).size,ids.length);
    // Ordinary AI cards still cap at ten cast wrestlers. Only a genuine
    // tag championship bout may use the twelve-person cast needed for
    // five matches when one match itself needs four wrestlers.
    const titleTag=slots.some(slot=>slot.payload.matchType==="TAG"&&
      Boolean(slot.payload.championshipId));
    assert.ok(ids.length<=(titleTag?12:10));
    if(ids.length>10){
     assert.equal(titleTag,true);
     assert.equal(slots.length,5);
    }
    for(const slot of slots){
      assert.equal(slot.payload.scriptedBy,"AI_WORLD_BOOKER");
      assert.ok(slot.payload.participants.some(x=>x.personId===slot.payload.scriptedWinner));
      if(slot.payload.matchType==="TAG"){
       assert.equal(slot.payload.family,"TEAMS");
       assert.equal(slot.payload.participants.length,4);
       assert.deepEqual(slot.payload.sides?.map(x=>x.participants.length),[2,2]);
       assert.ok(["A","B"].includes(slot.payload.scriptedWinnerSide!));
      }else assert.equal(slot.payload.participants.length,2);
      assert.ok(slot.payload.intent);
      assert.ok(slot.payload.plannedFinish);
      assert.ok(slot.payload.plannedLengthMinutes>=3);
    }
  }
  assert.equal((await generateWeekStaffFallbackCards(db.pool,{worldId:world,
   requestId:"generate",expectedRevision:4})).status,"REPLAYED");
  const before=await withWorldTransaction(db.pool,tx=>tx.query<{
   date_count:number;cash_total:string}>(`
    SELECT (SELECT sum(remaining_dates)::integer FROM ppw_contracts
      WHERE world_id=$1) AS date_count,
     (SELECT sum(cash)::text FROM ppw_promotions WHERE world_id=$1) AS cash_total`,
   [world]));
  assert.equal((await planNextWorldResolutionAction(db.pool,world)).action,"PREPARE_AI_AND_STAFF_COMMERCE");
  const originalVenue=generated.result.generated.find(x=>x.promotionId==="promotion-0")!.venueId;
  await withWorldTransaction(db.pool,tx=>tx.query(`
   INSERT INTO ppw_venues(world_id,venue_id,name,status,market_id,capacity,weekly_hire_cost)
   SELECT market.world_id,'equivalent-economy','Economy venue','ACTIVE',market.market_id,max(candidate.capacity),1
   FROM ppw_venues market JOIN ppw_venues candidate USING(world_id,market_id)
   WHERE market.world_id=$1 AND market.venue_id=$2 AND candidate.status='ACTIVE'
   GROUP BY market.world_id,market.market_id`,[world,originalVenue]));
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`INSERT INTO ppw_venues(world_id,venue_id,name,status,market_id,capacity,weekly_hire_cost)
    SELECT world_id,'ballroom','Ballroom','ACTIVE',market_id,1800,0
    FROM ppw_venues WHERE world_id=$1 AND venue_id=$2`,[world,originalVenue]);
   await tx.query(`UPDATE ppw_booking_drafts SET venue_id='ballroom'
    WHERE world_id=$1 AND promotion_id='promotion-0'`,[world]);
   const smaller=generated.result.generated.find(x=>x.promotionId==="promotion-7")!;
   await tx.query(`INSERT INTO ppw_venues(world_id,venue_id,name,status,market_id,capacity,weekly_hire_cost)
    SELECT v.world_id,choice.id,choice.id,'ACTIVE',v.market_id,choice.capacity,choice.cost
    FROM ppw_venues v CROSS JOIN (VALUES ('costly-arena',10000,1000000),
     ('small-hall',1500,1)) AS choice(id,capacity,cost)
    WHERE v.world_id=$1 AND v.venue_id=$2`,[world,smaller.venueId]);
   await tx.query(`UPDATE ppw_booking_drafts SET venue_id='costly-arena'
    WHERE world_id=$1 AND draft_id=$2`,[world,smaller.showId]);
  });
  const prepared=await prepareGeneratedWorldShowCommerce(db.pool,{
   worldId:world,requestId:"commerce",expectedRevision:5});
  assert.equal(prepared.status,"APPLIED");
  if(prepared.status!=="APPLIED")throw Error("Commercial stage failed");
  assert.equal(prepared.result.preparedShows.length,8);
  assert.equal((await prepareGeneratedWorldShowCommerce(db.pool,{
   worldId:world,requestId:"commerce",expectedRevision:5})).status,"REPLAYED");
  await assert.rejects(prepareGeneratedWorldShowCommerce(db.pool,{
   worldId:world,requestId:"second",expectedRevision:6}),/No AI\/staff shows needed/);
  const rows=await withWorldTransaction(db.pool,tx=>tx.query<{
   draft_id:string;venue_id:string;booking_origin:string;market_id:string;venue_market_id:string;
   capacity:number;hire_cost:string;spending_index:number;
   ticket_strategy:"ACCESSIBLE"|"STANDARD"|"PREMIUM"|"PRESTIGE";
   tier:"GLOBAL"|"NATIONAL"|"RISING"|"INDEPENDENT";
   event_type:"REGULAR"|"MAJOR";ai_financial_caution:number;
   booking_expected_demand:number;booking_ticket_yield:string;
   booking_snapshot_fingerprint:string;event_importance:number;
  }>(`
    SELECT d.draft_id,d.venue_id,d.booking_origin,d.market_id,v.market_id AS venue_market_id,
      v.capacity,v.weekly_hire_cost::text AS hire_cost,market.spending_index,
      d.ticket_strategy,p.tier,d.event_type,p.ai_financial_caution,
      d.booking_expected_demand,d.booking_ticket_yield::text,
      d.booking_snapshot_fingerprint,d.event_importance
    FROM ppw_booking_drafts d
    JOIN ppw_venues v ON v.world_id=d.world_id AND v.venue_id=d.venue_id
    JOIN ppw_promotions p ON p.world_id=d.world_id AND p.promotion_id=d.promotion_id
    JOIN ppw_markets market ON (market.world_id,market.market_id)=(v.world_id,v.market_id)
    WHERE d.world_id=$1 ORDER BY d.promotion_id`,[world]));
  assert.equal(rows.length,8);
  const global=rows.find(row=>row.draft_id==="ai-week-1-1-promotion-0")!;
  assert.equal(global.venue_id,"equivalent-economy",
   "The Global company can move out of a cheap ballroom when the expected gate earns the larger venue");
  assert.ok(global.capacity>1800);
  const smallCompany=rows.find(row=>row.draft_id==="ai-week-1-1-promotion-7")!;
  const sellable=Math.min(10000,Math.round(smallCompany.booking_expected_demand*1.08));
  assert.ok(smallCompany.capacity<sellable,"The AI accepted an actual capacity trade-off");
  assert.ok(1000000-Number(smallCompany.hire_cost)>
   (sellable-smallCompany.capacity)*Number(smallCompany.booking_ticket_yield),
   "The reduction in hire exceeds even the maximum gate lost");
  assert.ok(new Set(rows.map(row=>row.ticket_strategy)).size>1,
   "Different markets and venue capacities earn different ticket strategies");
  for(const row of rows){
   assert.equal(row.booking_origin,"AI");
   assert.equal(row.market_id,row.venue_market_id);
   assert.equal(row.event_type,"REGULAR");
   assert.equal(row.event_importance,58);
   assert.equal(Number(row.booking_ticket_yield),originalTicketYield(row.ticket_strategy,row.spending_index));
   assert.ok(row.booking_expected_demand>=100);
   assert.ok(Number(row.booking_ticket_yield)>0);
   assert.match(row.booking_snapshot_fingerprint,/^[a-f0-9]{64}$/);
  }
  const after=await withWorldTransaction(db.pool,tx=>tx.query<{
   date_count:number;cash_total:string}>(`
    SELECT (SELECT sum(remaining_dates)::integer FROM ppw_contracts
      WHERE world_id=$1) AS date_count,
     (SELECT sum(cash)::text FROM ppw_promotions WHERE world_id=$1) AS cash_total`,
   [world]));
  assert.deepEqual(after,before,"Booking spends neither contract dates nor cash");
  assert.equal((await planNextWorldResolutionAction(db.pool,world)).action,"CLEAR_RESOURCES");
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const name of [
    "ppw_championship_contests","ppw_programme_match_activities",
    "ppw_programme_talent_baselines","ppw_programme_finales","ppw_programme_side_refs",
    "ppw_programme_participants","ppw_programmes",
    "ppw_championship_reigns","ppw_championships",
    "ppw_tag_team_members","ppw_tag_teams",
    "ppw_ledger_events","ppw_week_staff_fallback_runs",
    "ppw_week_prepared_finalizations","ppw_week_continuity_assessments",
    "ppw_command_receipts","ppw_card_slots","ppw_booking_drafts",
    "ppw_contracts","ppw_people","ppw_venues",
    "ppw_promotion_market_states","ppw_promotions","ppw_markets"])
    await tx.query(`DELETE FROM ${name} WHERE world_id=$1`,[world]);
   await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[world]);
  }).finally(()=>db.close());
 }
});

test("Scaled venue reserve allowance blocks oversized downside gambles without breaking rational upgrades",{
 skip:!url?"No disposable PostgreSQL":false,
},async()=>{
 const world="ai-venue-reserve-"+randomUUID(),db=postgresPool(url!,4);
 try{
  const source=originalGenesisFixture(world,60);
  // Start with one modest home arena in a known market. Random venue
  // selection must not turn a downside gamble into a rational upgrade.
  const promotionId="promotion-1",venueId="venue-1";
  source.venues=source.venues.filter(v=>v.id===venueId).map(v=>({...v,capacity:1100,weeklyHireCost:3500}));
  source.promotions=source.promotions.filter(p=>p.id===promotionId);
  source.contracts=source.contracts.filter(c=>c.promotionId===promotionId);
  source.promotionStandings=source.promotionStandings?.filter(s=>s.promotionId===promotionId);
  source.promotionMarketStates=source.promotionMarketStates.filter(m=>m.promotionId===promotionId);
  await importOriginalGenesis(db.pool,source);
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`UPDATE ppw_promotions SET tier='INDEPENDENT',cash=2000000,media_reach=18,
    weekly_media_income=3000,weekly_sponsor_income=1000,ai_financial_caution=20
    WHERE world_id=$1 AND promotion_id='promotion-1'`,[world]);
   await tx.query(`UPDATE ppw_promotion_market_states SET awareness=30,live_strength=26,loyalty=24
    WHERE world_id=$1 AND promotion_id='promotion-1'`,[world]);
   await tx.query("UPDATE ppw_worlds SET next_lock_at=clock_timestamp()-interval '1 second' WHERE world_id=$1",[world]);
  });
  assert.equal((await lockWorldWeek(db.pool,{worldId:world,requestId:"lock",expectedRevision:0})).status,"APPLIED");
  assert.equal((await recordWeekContinuity(db.pool,{worldId:world,requestId:"cont",expectedRevision:1})).status,"APPLIED");
  assert.equal((await finalizePreparedWorldShows(db.pool,{worldId:world,requestId:"fin",expectedRevision:2})).status,"APPLIED");
  assert.equal((await beginWorldResolution(db.pool,{worldId:world,requestId:"beg",expectedRevision:3})).status,"APPLIED");
  const gen=await generateWeekStaffFallbackCards(db.pool,{worldId:world,requestId:"gen",expectedRevision:4});
  assert.equal(gen.status,"APPLIED");
  if(gen.status!=="APPLIED")throw Error("Missing generation");
  assert.equal(gen.result.generated.length,1);
  const indy=gen.result.generated[0]!;
  assert.equal(indy.promotionId,promotionId);
  assert.equal(indy.venueId,venueId);
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`INSERT INTO ppw_venues(world_id,venue_id,name,status,market_id,capacity,weekly_hire_cost)
    SELECT world_id,'oversized-arena','Oversized Arena','ACTIVE',market_id,11000,46000
    FROM ppw_venues WHERE world_id=$1 AND venue_id=$2`,[world,indy.venueId]);
  });
  const prep=await prepareGeneratedWorldShowCommerce(db.pool,{worldId:world,requestId:"prep",expectedRevision:5});
  assert.equal(prep.status,"APPLIED");
  const [chosen]=await withWorldTransaction(db.pool,tx=>tx.query<{venue_id:string;capacity:number;booking_expected_demand:number}>(`
   SELECT d.venue_id,v.capacity,d.booking_expected_demand FROM ppw_booking_drafts d
   JOIN ppw_venues v USING(world_id,venue_id)
   WHERE d.world_id=$1 AND d.draft_id=$2`,[world,indy.showId]));
  assert.equal(chosen?.venue_id,indy.venueId,
   "Scaled reserve allowance must stop a cash-rich Independent from gambling $46k hire on an oversized arena (demand="+chosen?.booking_expected_demand+")");
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const name of ["ppw_championship_contests","ppw_programme_match_activities",
    "ppw_programme_talent_baselines","ppw_programme_finales","ppw_programme_side_refs",
    "ppw_programme_participants","ppw_programmes","ppw_championship_reigns","ppw_championships",
    "ppw_tag_team_members","ppw_tag_teams","ppw_ledger_events","ppw_week_staff_fallback_runs",
    "ppw_week_prepared_finalizations","ppw_week_continuity_assessments","ppw_command_receipts",
    "ppw_card_slots","ppw_booking_drafts","ppw_contracts","ppw_people","ppw_venues",
    "ppw_promotion_market_states","ppw_promotion_standings","ppw_promotions","ppw_markets"])
    await tx.query(`DELETE FROM ${name} WHERE world_id=$1`,[world]);
   await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[world]);
  }).finally(()=>db.close());
 }
});
