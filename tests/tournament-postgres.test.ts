import {assertTitleOpportunities,settleTitleOpportunityDefences} from "../src/db/tournament-title-opportunity.js";
import {changeInterimTitleCycle} from "../src/db/interim-championships.js";
import {recordVerifiedMedicalAbsencesInTransaction} from "../src/db/medical-availability.js";
import {settleCanonicalSinglesTitleContests} from "../src/db/championship-settlement.js";
import {MeasuredQuerySession} from "../src/db/query-meter.js";
import {competitionFixtures} from "../src/domain/tournament-bracket.js";
import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {readTournamentWorkspace,createTournament,cancelTournament} from "../src/db/tournament-workspace.js";
import {settleCertifiedTournamentBouts} from "../src/db/tournament-booking.js";
import {showCardEditorAsActor,saveCardEditorAsActor} from "../src/api/world-service.js";
import type {CompletedShowReceipt} from "../src/domain/completed-show-receipt.js";
const url=process.env.PPW_NEON_TEST_URL;
for(const mode of ["VACANT","INTERIM","OPPORTUNITY"])
test(mode==="OPPORTUNITY"?"Annual editions award a single-use title opportunity with a deadline":
 mode==="INTERIM"?"Certified interim tournament crowns separately from its injured lineal champion":
 "promotion-only 4-person bracket books two semis, advances from certified winners, then completes its final",{
 skip:!url?"No disposable PostgreSQL":false
},async()=>{
 const interim=mode==="INTERIM",contract=mode==="OPPORTUNITY";
 const id=randomUUID(),world="bracket-"+id,promotion="home-"+id;
 const player="owner-"+id,outsider="impostor-"+id;
 const show1="semi-show-"+id,show2="final-show-"+id;
 const openingWeek=interim?2:1,finalWeek=openingWeek+1;
 const db=postgresPool(url!,3),scope={worldId:world,promotionId:promotion,playerId:player};
 const people=["a","b","c","d"].map(x=>x+"-"+id);
 const actor={pool:db.pool,actor:{playerId:player}};
 const makeMatch=(a:string,z:string,tournamentId:string,n:number,
   championshipId?:string)=>({
  matchType:"SINGLES",family:"INDIVIDUAL",
  sides:[{sideId:"A",participants:[{personId:a,contractId:"deal-"+a}]},
   {sideId:"B",participants:[{personId:z,contractId:"deal-"+z}]}],
  participants:[{personId:a,contractId:"deal-"+a},{personId:z,contractId:"deal-"+z}],
  scriptedWinnerSide:"A",intent:"COMPETITIVE",plannedFinish:"CLEAN_PIN",
  plannedLengthMinutes:15,tournamentId,tournamentBoutNo:n,
  ...(championshipId?{championshipId,...(interim?{championshipContest:"INTERIM"}:{})}:{})
 });
 const receipt=(showId:string,week:number,matches:{
  matchId:string;actualWinnerSide:string}[]):CompletedShowReceipt=>({
  worldId:world,promotionId:promotion,showId,year:1,week,
  resolutionId:"cert-"+showId,crowdResponse:75,
  matches:matches.map((m,i)=>({...m,position:i,crowdResponse:75,
   actualFinish:"CLEAN_PIN"})),segments:[]
 });
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:world,name:"Tournament regression",seed:54,rulesetVersion:"test"});
   await addPromotion(tx,world,{id:promotion,name:"Crown",tier:"LOCAL"});
   await tx.query("INSERT INTO ppw_players(player_id) VALUES($1),($2)",[player,outsider]);
   await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[world,player]);
   await tx.query("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id) VALUES($1,$2,$3)",[world,player,promotion]);
   await tx.query(`INSERT INTO ppw_championships(world_id,promotion_id,championship_id,
    name,division,status,prestige)
    VALUES($1,$2,'vacant','Grand Championship','SINGLES','ACTIVE',55)`,
    [world,promotion]);
   await tx.query("INSERT INTO ppw_markets(world_id,market_id,name,audience_potential,wrestling_interest,spending_index) VALUES($1,'market','Market',65,70,90)",[world]);
   await tx.query("INSERT INTO ppw_venues(world_id,venue_id,name,market_id) VALUES($1,'hall','Arena','market')",[world]);
   for(let i=0;i<4;i++){
    await tx.query("INSERT INTO ppw_people(world_id,person_id,name,booking_division) VALUES($1,$2,$3,'MEN')",
     [world,people[i],"Wrestler "+i]);
    await tx.query(`INSERT INTO ppw_contracts(world_id,contract_id,person_id,
     promotion_id,family,status,remaining_dates,expires_week_index)
     VALUES($1,$2,$3,$4,'EXCLUSIVE','SIGNED',NULL,52)`,
     [world,"deal-"+people[i],people[i],promotion]);
   }
   if(interim||contract){
    await tx.query(`INSERT INTO ppw_people(world_id,person_id,name,booking_division)
     VALUES($1,'lineal','Lineal Champion','MEN')`,[world]);
    await tx.query(`INSERT INTO ppw_championship_reigns(world_id,promotion_id,championship_id,
     reign_id,holder_type,person_id,status,start_week_index)
     VALUES($1,$2,'vacant','lineal','PERSON','lineal','ACTIVE',0)`,[world,promotion]);
    await tx.query(`UPDATE ppw_championships SET current_reign_id='lineal' WHERE world_id=$1`,[world]);
    await tx.query(`INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,
      family,status,remaining_dates,expires_week_index) VALUES($1,'lineal-deal','lineal',$2,'EXCLUSIVE','SIGNED',NULL,104)`,
     [world,promotion]);
   }
   if(interim){
    await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status)
     VALUES($1,'injury-show',$2,1,1,'SUBMITTED')`,[world,promotion]);
    await tx.query(`INSERT INTO ppw_completed_shows(world_id,show_id,promotion_id,year,week,resolution_id,
     crowd_response,receipt_json,receipt_digest)
     VALUES($1,'injury-show',$2,1,1,'injury-1',75,'{}',repeat('a',64))`,[world,promotion]);
    await recordVerifiedMedicalAbsencesInTransaction(tx,{worldId:world,showId:"injury-show",year:1,week:1,
     facts:[{matchId:"injury",injuries:[{personId:"lineal",severity:"MAJOR",weeksOut:6}]}]});
    await tx.query(`UPDATE ppw_worlds SET week=2 WHERE world_id=$1`,[world]);
   }
   for(const [show,week] of [[show1,openingWeek],[show2,finalWeek],...(contract?[["defence",3] as const,["redemption",4] as const]:[])] as const)
    await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,
     year,week,status,show_day,venue_id,market_id,show_name,booking_class)
     VALUES($1,$2,$3,1,$4,'DRAFT',3,'hall','market','Tournament Show','REGULAR')`,
     [world,show,promotion,week]);
  });
  if(interim)assert.equal((await changeInterimTitleCycle(db.pool,{...scope,championshipId:"vacant",
   expectedRevision:0,requestId:"cycle",action:"OPEN"})).status,"APPLIED");
  const start=await readTournamentWorkspace(db.pool,scope);
  assert.equal(start.roster.length,contract?5:4);
  assert.deepEqual((contract?start.contenderTitles:interim?start.interimTitles:start.vacantTitles).map(x=>x.championshipId),["vacant"]);
  await assert.rejects(readTournamentWorkspace(db.pool,{...scope,playerId:outsider}),/access denied/);
  await assert.rejects(createTournament(db.pool,{...scope,
   requestId:"bad-division",expectedRevision:start.worldRevision,
   name:"Grand Slam",division:"WOMEN",entrants:people}),/signed active rights/);
  const created=await createTournament(db.pool,{...scope,
   requestId:"create",expectedRevision:start.worldRevision,
   name:"Grand Slam",division:"MEN",entrants:people,championshipId:"vacant",
   ...(interim?{interimPrize:true}:{}),...(contract?{annual:true,contractPrize:true}:{})});
  assert.equal(created.status,"APPLIED");
  if(created.status!=="APPLIED")throw new Error("Tournament creation failed");
  const tournamentId=created.result.tournamentId;
  const first=await showCardEditorAsActor(actor,world,promotion,show1);
  assert.equal(first.tournamentBouts.length,2);
  assert.deepEqual(first.tournamentBouts.map(x=>x.boutNo),[1,2]);
  const semifinal=[
   {slotId:"sf-one",payload:makeMatch(people[0]!,people[3]!,tournamentId,1)},
   {slotId:"sf-two",payload:makeMatch(people[1]!,people[2]!,tournamentId,2)}
  ];
  await assert.rejects(saveCardEditorAsActor(actor,{
   worldId:world,promotionId:promotion,showId:show1,
   requestId:"wrong-pair",expectedRevision:first.worldRevision,
   matches:[{slotId:"wrong",payload:makeMatch(people[0]!,people[1]!,tournamentId,1)}],
   runningOrder:["wrong"]}),/actual available pair/);
  const save=await saveCardEditorAsActor(actor,{
   worldId:world,promotionId:promotion,showId:show1,
   requestId:"semifinals",expectedRevision:first.worldRevision,
   matches:semifinal,runningOrder:["sf-one","sf-two"]});
  assert.equal(save.status,"APPLIED");
  const active=await readTournamentWorkspace(db.pool,scope);
  await assert.rejects(cancelTournament(db.pool,{...scope,
   requestId:"cancel-while-booked",expectedRevision:active.worldRevision,
   tournamentId}),/Remove remaining tournament bouts/);
  const second=await showCardEditorAsActor(actor,world,promotion,show2);
  assert.equal(second.tournamentBouts.length,0,
   "Final cannot be booked before both certified semifinals");
  await withWorldTransaction(db.pool,tx=>settleCertifiedTournamentBouts(tx,
   receipt(show1,openingWeek,[{matchId:"sf-one",actualWinnerSide:"B"},
    {matchId:"sf-two",actualWinnerSide:"A"}])));
  const bracket=await readTournamentWorkspace(db.pool,scope);
  const rounds=bracket.tournaments[0]!.bouts;
  assert.equal(rounds[0]!.winnerPersonId,people[3],
   "Canonical result, not the scripted side in a draft, wins the first semifinal");
  assert.equal(rounds[1]!.winnerPersonId,people[1]);
  assert.deepEqual([rounds[2]!.personA,rounds[2]!.personB],[people[3],people[1]]);
  if(interim)await withWorldTransaction(db.pool,tx=>
   tx.query("UPDATE ppw_worlds SET week=$2 WHERE world_id=$1",[world,finalWeek]));
  const finalView=await showCardEditorAsActor(actor,world,promotion,show2);
  assert.equal(finalView.tournamentBouts.length,1);
  assert.equal(finalView.tournamentBouts[0]!.championshipId,contract?null:"vacant");
  assert.equal(finalView.tournamentBouts[0]!.championshipContest,interim?"INTERIM":null);
  const final=await saveCardEditorAsActor(actor,{
   worldId:world,promotionId:promotion,showId:show2,
   requestId:"final",expectedRevision:finalView.worldRevision,
   matches:[{slotId:"final",payload:makeMatch(people[3]!,people[1]!,
    tournamentId,3,contract?undefined:"vacant")}],runningOrder:["final"]});
  assert.equal(final.status,"APPLIED");
  const finalReceipt=receipt(show2,finalWeek,[{matchId:"final",actualWinnerSide:"B"}]);
  if(interim){
   await withWorldTransaction(db.pool,async tx=>{
    await tx.query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,
     resolution_id,crowd_response,receipt_json,receipt_digest)
     VALUES($1,$2,$3,1,$4,$5,75,'{}',repeat('b',64))`,[world,promotion,show2,finalWeek,finalReceipt.resolutionId]);
    await tx.query(`INSERT INTO ppw_completed_show_matches(world_id,show_id,match_id,position,crowd_response,
     actual_finish,actual_winner_side) VALUES($1,$2,'final',0,75,'CLEAN_PIN','B')`,[world,show2]);
    await settleCanonicalSinglesTitleContests(tx,finalReceipt,[{slotId:"final",championshipId:"vacant",
     championshipContest:"INTERIM",participants:[people[3]!,people[1]!]}]);
    await settleCertifiedTournamentBouts(tx,finalReceipt);
    const [belt]=await tx.query<{current_reign_id:string;person_id:string}>(`
     SELECT c.current_reign_id,r.person_id FROM ppw_championships c
     JOIN ppw_interim_title_cycles i USING(world_id,promotion_id,championship_id)
     JOIN ppw_championship_reigns r ON (r.world_id,r.promotion_id,r.championship_id,r.reign_id)=
      (i.world_id,i.promotion_id,i.championship_id,i.interim_reign_id)
     WHERE c.world_id=$1`,[world]);
    assert.deepEqual(belt,{current_reign_id:"lineal",person_id:people[1]});
   });
  }else await withWorldTransaction(db.pool,tx=>settleCertifiedTournamentBouts(tx,finalReceipt));
  const completed=await readTournamentWorkspace(db.pool,scope);
  assert.equal(completed.tournaments[0]?.status,"COMPLETE");
  assert.equal(completed.tournaments[0]?.winnerPersonId,people[1]);
  assert.equal(completed.tournaments[0]?.bouts[2]?.winnerPersonId,people[1]);
  assert.equal(completed.tournaments[0]?.bouts[2]?.resolvedWeekIndex,finalWeek-1);
  if(interim)return;
  if(contract){
   assert.equal(completed.tournaments[0]?.editionYear,1);
   assert.equal(completed.tournaments[0]?.editionPrestige,20.5);
   const prize=completed.tournaments[0]?.prizeChallenge;
   assert.equal(prize?.titleOpportunityId,tournamentId);
   assert.equal(completed.tournaments[0]?.opportunity?.expiresWeek,13);
   const opportunity={id:tournamentId,challengerId:people[1]!,championshipId:"vacant"};
   await withWorldTransaction(db.pool,async tx=>{
    await assert.rejects(assertTitleOpportunities(tx,{...scope,showId:"redemption"},1,[opportunity]),/unavailable/);
    await assert.rejects(assertTitleOpportunities(tx,{...scope,showId:"redemption"},14,[opportunity]),/unavailable/);
    await assert.rejects(assertTitleOpportunities(tx,{...scope,showId:"redemption"},2,
     [{...opportunity,challengerId:people[3]!}]),/unavailable/);
    await assertTitleOpportunities(tx,{...scope,showId:"redemption"},2,[opportunity]);
    await tx.query("UPDATE ppw_worlds SET week=3 WHERE world_id=$1",[world]);
   });
   await assert.rejects(createTournament(db.pool,{...scope,
    requestId:"duplicate",expectedRevision:completed.worldRevision,
    name:"grand   slam",division:"MEN",entrants:people,annual:true}),/already has an edition/);
   const defender=people[1]!,challenger=people[3]!;
   const draft=await showCardEditorAsActor(actor,world,promotion,"defence");
   const defencematch={slotId:"defend",payload:{matchType:"SINGLES",
    participants:[{personId:defender,contractId:"deal-"+defender},{personId:challenger,contractId:"deal-"+challenger}],
    scriptedWinner:challenger,titleOpportunityId:tournamentId,titleOpportunityDefence:true}};
   const defence=await saveCardEditorAsActor(actor,{worldId:world,promotionId:promotion,showId:"defence",
    requestId:"book-defence",expectedRevision:draft.worldRevision,matches:[defencematch],runningOrder:["defend"]});
   assert.equal(defence.status,"APPLIED");
   await withWorldTransaction(db.pool,async tx=>{
    await settleTitleOpportunityDefences(tx,receipt("defence",3,[{matchId:"defend",actualWinnerSide:"B"}]),
     [{id:tournamentId,slotId:"defend",people:[defender,challenger]}]);
    await assert.rejects(assertTitleOpportunities(tx,{...scope,showId:"redemption"},3,[opportunity]),/unavailable/);
    await tx.query("UPDATE ppw_worlds SET week=4 WHERE world_id=$1",[world]);
   });
   const inherited=await readTournamentWorkspace(db.pool,scope);
   assert.equal(inherited.tournaments[0]?.winnerPersonId,defender);
   assert.equal(inherited.tournaments[0]?.prizeChallenge?.challengerId,challenger);
   const view=await showCardEditorAsActor(actor,world,promotion,"redemption");
   const opener={slotId:"opener",payload:{matchType:"SINGLES",scriptedWinner:people[0],
    participants:[0,2].map(index=>({personId:people[index],contractId:"deal-"+people[index]}))}};
   const cashIn={slotId:"redeem",payload:{matchType:"SINGLES",
    participants:[{personId:"lineal",contractId:"lineal-deal"},{personId:challenger,contractId:"deal-"+challenger}],
    scriptedWinner:challenger,plannedFinish:"CLEAN_PIN",championshipId:"vacant",
    titleOpportunityId:tournamentId,titleOpportunityAfterSlotId:"opener"}};
   await assert.rejects(saveCardEditorAsActor(actor,{worldId:world,promotionId:promotion,showId:"redemption",
    requestId:"wrong-order",expectedRevision:view.worldRevision,matches:[cashIn,opener],runningOrder:["redeem","opener"]}),
   /immediately after/);
   const saved=await saveCardEditorAsActor(actor,{worldId:world,promotionId:promotion,showId:"redemption",
    requestId:"redeem",expectedRevision:view.worldRevision,matches:[opener,cashIn],runningOrder:["opener","redeem"]});
   assert.equal(saved.status,"APPLIED");
   const certified=receipt("redemption",4,[{matchId:"opener",actualWinnerSide:"A"},{matchId:"redeem",actualWinnerSide:"B"}]);
   await withWorldTransaction(db.pool,async tx=>{
    await tx.query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,
     resolution_id,crowd_response,receipt_json,receipt_digest)
     VALUES($1,$2,'redemption',1,4,$3,75,'{}',repeat('a',64))`,[world,promotion,certified.resolutionId]);
    await tx.query(`INSERT INTO ppw_completed_show_matches(world_id,show_id,match_id,position,crowd_response,
     actual_finish,actual_winner_side) VALUES($1,'redemption','opener',0,75,'CLEAN_PIN','A'),
     ($1,'redemption','redeem',1,75,'CLEAN_PIN','B')`,[world]);
    await settleCanonicalSinglesTitleContests(tx,certified,[{slotId:"redeem",championshipId:"vacant",
     titleOpportunityId:tournamentId,titleOpportunityAfterSlotId:"opener",participants:["lineal",challenger]}]);
    await assert.rejects(assertTitleOpportunities(tx,{...scope,showId:"another-show"},4,
     [{...opportunity,challengerId:challenger}]),/unavailable/);
    await tx.query("UPDATE ppw_worlds SET year=2,week=1 WHERE world_id=$1",[world]);
   });
   const redeemed=await readTournamentWorkspace(db.pool,scope);
   assert.equal(redeemed.tournaments[0]?.prizeUsed,true);
   assert.equal(redeemed.tournaments[0]?.prizeChallenge,null);
   const next=await createTournament(db.pool,{...scope,requestId:"edition-2",
    expectedRevision:redeemed.worldRevision,name:"Grand Slam",division:"MEN",entrants:people,annual:true});
   assert.equal(next.status,"APPLIED");
   const editions=await readTournamentWorkspace(db.pool,scope);
   assert.deepEqual(editions.tournaments.map(t=>t.editionYear),[2,1]);
   return;
  }
  // Certified match-report facts are optional. When present, they must be
  // surfaced as historical evidence, not generated by the tournament desk.
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,
    show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
    VALUES($1,$2,$3,1,2,$4,75,$5::jsonb,$6)`,
    [world,promotion,show2,"cert-"+show2,
     JSON.stringify(receipt(show2,2,[{matchId:"final",actualWinnerSide:"B"}])),
     "a".repeat(64)]);
   await tx.query(`INSERT INTO ppw_completed_show_matches(world_id,show_id,
    match_id,position,crowd_response,actual_finish,actual_winner_side)
    VALUES($1,$2,'final',0,75,'CLEAN_PIN','B')`,[world,show2]);
   await tx.query(`INSERT INTO ppw_completed_match_report_facts(world_id,
    show_id,match_id,rating_stars,execution_quality,
    chemistry_modifier,actual_minutes)
    VALUES($1,$2,'final',4.5,82,0,16)`,[world,show2]);
  });
  const rated=await readTournamentWorkspace(db.pool,scope);
  assert.equal(rated.tournaments[0]?.finalRatingStars,4.5);
  assert.equal(rated.heritage.find(s=>s.name==="Grand Slam")?.lastFinalRatingStars,4.5,
   "Only stored match report evidence gives a historical final star rating");
  const nextCup=await createTournament(db.pool,{...scope,
   requestId:"second",expectedRevision:completed.worldRevision,
   name:"Another Trophy",division:"MEN",entrants:people});
  assert.equal(nextCup.status,"APPLIED");
  if(nextCup.status!=="APPLIED")throw new Error("Could not start next tournament");
  const toCancel=await readTournamentWorkspace(db.pool,scope);
  const cancelled=await cancelTournament(db.pool,{...scope,
   requestId:"cancel-second",expectedRevision:toCancel.worldRevision,
   tournamentId:nextCup.result.tournamentId});
  assert.equal(cancelled.status,"APPLIED");
  const afterCancel=await readTournamentWorkspace(db.pool,scope);
  assert.equal(afterCancel.tournaments.find(t=>
   t.tournamentId===nextCup.result.tournamentId)?.status,"CANCELLED");
  assert.equal(afterCancel.tournaments.find(t=>
   t.tournamentId===tournamentId)?.status,"COMPLETE",
   "Cancelling a later draw preserves the previous winner and bracket");
  assert.equal(completed.vacantTitles.length,1,
   "Bracket settlement itself must not secretly award the belt; canonical title settlement owns that");
  const heritage=completed.heritage.find(s=>s.name==="Grand Slam");
  assert.equal(heritage?.completedEditions,1);
  assert.equal(heritage?.seasons,1);
  assert.equal(heritage?.latestChampion?.personId,people[1]);
  assert.equal(heritage?.legacy,"FIRST EDITION");
  assert.equal(heritage?.lastFinalRatingStars,null,
   "Do not fake a star rating when the verified match report is absent");
  assert.equal(completed.historyTruncated,false);
  await withWorldTransaction(db.pool,async tx=>{
   // A long, synthetic CANCELLED archive is not certified and earns no cups.
   // This stresses bounded history reads without simulating fake winners.
   await tx.query(`INSERT INTO ppw_tournaments(world_id,promotion_id,
    tournament_id,name,division,status,created_week_index,entrants_count)
    SELECT $1,$2,'cancelled-history-'||n,'Old Test Cup','MEN','CANCELLED',
     20+n,4 FROM generate_series(1,204) AS n`,[world,promotion]);
  });
  const large=await readTournamentWorkspace(db.pool,scope);
  assert.equal(large.tournaments.length,20,
   "More than twenty prior draws must not make Championships inaccessible");
  assert.equal(large.historyTruncated,true,
   "Capped 200-event evidence must never be described as full history");
  assert.ok(large.heritage.every(s=>s.completedEditions===0),
   "Cancelled synthetic records do not invent winners or prestige");
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_tournaments SET opportunity_redeemed_show_id=NULL,opportunity_redeemed_slot_id=NULL WHERE world_id=$1",[world]);
   for(const table of ["ppw_medical_absences","ppw_interim_title_cycles","ppw_championship_contests",
    "ppw_completed_match_report_facts",
    "ppw_completed_show_matches","ppw_completed_shows",
    "ppw_tournament_bouts","ppw_tournaments",
    "ppw_card_slots","ppw_booking_drafts","ppw_ledger_events",
    "ppw_command_receipts","ppw_championship_reigns","ppw_championships",
    "ppw_promotion_talent_trust","ppw_contracts","ppw_promotion_controls",
    "ppw_memberships","ppw_people","ppw_venues","ppw_promotions","ppw_markets"])
    await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[world]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=ANY($1::text[])",[[player,outsider]]);
   await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[world]);
  }).finally(()=>db.close());
 }
});

test("a mature block archive fits the read budget and opens older fixtures on demand",{
 skip:!url?"No disposable PostgreSQL":false
},async()=>{
 const suffix=randomUUID(),worldId="blocks-history-"+suffix,promotionId="crown",playerId="owner-"+suffix;
 const scope={worldId,promotionId,playerId};
 const roster=["a","b","c","d","e","f"].map(id=>id+"-"+suffix);
 const db=postgresPool(url!,3);
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Block archive budget",seed:58,rulesetVersion:"test"});
   await addPromotion(tx,worldId,{id:promotionId,name:"Crown",tier:"LOCAL"});
   await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[playerId]);
   await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",
    [worldId,playerId]);
   await tx.query("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id) VALUES($1,$2,$3)",
    [worldId,playerId,promotionId]);
   await tx.query(`INSERT INTO ppw_people(world_id,person_id,name,booking_division)
    SELECT $1,id,'Wrestler '||left(id,1),'MEN' FROM unnest($2::text[]) ids(id)`,[worldId,roster]);
   // Synthetic historical rows exercise worst-case archive transport.
   await tx.query(`INSERT INTO ppw_tournaments(world_id,promotion_id,tournament_id,name,division,
    status,created_week_index,entrants_count,format,seed_order,winner_person_id,completion_bout_no)
    SELECT $1,$2,'block-'||n,'Grand Prix '||n,'MEN','COMPLETE',n,6,'ROUND_ROBIN',$3,$4,15
    FROM generate_series(1,205) blocks(n)`,[worldId,promotionId,roster,roster[0]]);
   await tx.query(`INSERT INTO ppw_tournament_bouts(world_id,promotion_id,tournament_id,bout_no,
    person_a,person_b,winner_person_id,round_no,resolved_week_index,show_id,slot_id)
    SELECT $1,$2,'block-'||b.edition,x.n,x.a,x.b,x.a,x.round,b.edition,
     'show-'||b.edition||'-'||x.n,'bout-'||x.n
    FROM generate_series(1,205) b(edition)
    CROSS JOIN jsonb_to_recordset($3::jsonb) x(n smallint,a text,b text,round smallint)`,
    [worldId,promotionId,JSON.stringify(competitionFixtures("ROUND_ROBIN",roster))]);
  });
  async function measure(tournamentId?:string){
   const meter=new MeasuredQuerySession("block archive");
   const pool={async connect(){
    const client=await db.pool.connect();
    return {release:()=>client.release(),query:<T extends Record<string,unknown>>(
     sql:string,params:readonly unknown[])=>meter.execute(()=>client.query<T>(sql,params))};
   }};
   const result=await readTournamentWorkspace(pool,scope,tournamentId);
   meter.assertBudget({maxQueries:10,maxResultBytes:100_000});
   assert.ok(Buffer.byteLength(JSON.stringify(result))<=100_000);
   return result;
  }
  const archive=await measure();
  assert.equal(archive.tournaments.length,20);
  assert.equal(archive.historyTruncated,true);
  assert.equal(archive.heritageTruncated,true);
  assert.equal(archive.tournaments.filter(t=>t.detailsLoaded).length,5);
  const oldest=archive.tournaments.at(-1)!;
  assert.equal(oldest.detailsLoaded,false);
  const expanded=(await measure(oldest.tournamentId)).tournaments.find(t=>t.tournamentId===oldest.tournamentId);
  assert.equal(expanded?.bouts.length,15);
  assert.equal(expanded?.standings?.length,6);
  await assert.rejects(measure("another-promotions-draw"),/Tournament unavailable/);
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_tournament_bouts","ppw_tournaments","ppw_promotion_controls",
    "ppw_memberships","ppw_people","ppw_promotions","ppw_worlds"])
    await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=$1",[playerId]);
  }).finally(()=>db.close());
 }
});
