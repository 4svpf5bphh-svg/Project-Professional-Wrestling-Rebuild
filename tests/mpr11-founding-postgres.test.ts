import assert from "node:assert/strict";
import {randomBytes,randomUUID} from "node:crypto";
import {readFileSync} from "node:fs";
import test from "node:test";
import {importFoundingGenesis} from "../src/db/import-original-genesis.js";
import {postgresPool,withSqlClient} from "../src/db/postgres.js";
import {joinWorld} from "../src/db/membership-operations.js";
import {submitPromotionClaim} from "../src/db/promotion-commands.js";
import {listAvailablePromotions} from "../src/db/available-promotions.js";
import {readBusinessWorkspace} from "../src/db/business-workspace.js";
import {readPlayerWorldOverview} from "../src/db/player-world-overview.js";
import {saveRightHandPreference} from "../src/db/right-hand.js";
import {advancePreparation,callInFavour} from "../src/db/founding-preparation.js";
import {readStaffWorkspace} from "../src/db/staff-workspace.js";
import {hireWorldStaff} from "../src/db/staff-employment.js";
import {signCommercialDeal} from "../src/db/commercial-deals.js";
import {readPrivatePortrait,savePrivatePortrait} from "../src/db/private-portraits.js";
import {requestAdditionalDates} from "../src/db/contract-date-requests.js";
import {lockWorldWeek} from "../src/db/world-lock.js";
import {issueWorldInvitation,redeemWorldInvitation,setWorldCapacity} from "../src/db/invited-access.js";
import {disposableDatabaseUrl} from "./fixtures/milestone8-local-world.js";

const file=process.env.PPW_MPR11_GENESIS;
test("two founding tenures, a single sealed window and three later private seats",{skip:!file},async()=>{
 const source=JSON.parse(readFileSync(file!,"utf8"));
 const worldId=source.world.id;
 const db=postgresPool(disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href);
 const pool=db.pool;
 const query=(sql:string)=>withSqlClient(pool,tx=>tx.query(sql,[worldId]));
 const revision=async()=>Number((await query("SELECT revision FROM ppw_worlds WHERE world_id=$1"))[0]!.revision);
 const mutation=async(playerId:string)=>({worldId,playerId,expectedRevision:await revision(),requestId:randomUUID()});
 const pair=["promotion-009","promotion-010"] as const;
 const bootstrap=()=>importFoundingGenesis(pool,source,pair,"CREATE_FRESH_FOUNDING_WORLD");
 try{
  await assert.rejects(importFoundingGenesis(pool,source,[pair[0],"promotion-001"],"CREATE_FRESH_FOUNDING_WORLD"));
  const imported=await bootstrap();
  assert.equal(imported.people,637);
  assert.equal(imported.standings,13);
  assert.equal(imported.championships,26);
  await assert.rejects(bootstrap(),/duplicate key/);
  assert.equal((await query("SELECT DISTINCT promotion_id FROM ppw_show_series WHERE world_id=$1")).length,13);
  assert.equal((await listAvailablePromotions(pool,worldId)).length,2);
  const owners=pair.map((promotionId,i)=>({worldId,promotionId,playerId:"founder-"+i}));
  const [a,b]=owners;
  const claim=async(playerId:string,promotionId:string)=>{
   await joinWorld(pool,await mutation(playerId));
   return submitPromotionClaim(pool,{...await mutation(playerId),promotionId});
  };
  await assert.rejects(claim(a.playerId,"promotion-011"),/founding/);
  for(const o of owners){
   assert.equal((await claim(o.playerId,o.promotionId)).status,"APPLIED");
   await saveRightHandPreference(pool,o,{character:o===a?"BRICK":"SYBLE",editorialOptIn:false});
  }
  await assert.rejects(lockWorldWeek(pool,{worldId,requestId:randomUUID(),expectedRevision:await revision(),manualPreview:true}),/preparation/);
  const guest=async(playerId:string)=>(await readPlayerWorldOverview(pool,worldId,playerId))!.promotion!.founding!.guests[0]!;
  const ga=await guest(a.playerId),gb=await guest(b.playerId);
  assert.notEqual(ga.id,gb.id);
  const request={...a,...await mutation(a.playerId),personId:ga.id};
  await assert.rejects(callInFavour(pool,{...request,personId:gb.id}),/available/);
  assert.equal((await callInFavour(pool,request)).status,"APPLIED");
  assert.equal((await callInFavour(pool,request)).status,"REPLAYED");
  await assert.rejects(callInFavour(pool,{...request,...await mutation(a.playerId)}),/available/);
  const portrait={...b,personId:String((await query("SELECT person_id FROM ppw_contracts WHERE world_id=$1 AND promotion_id='promotion-010' AND status='SIGNED' ORDER BY person_id LIMIT 1"))[0]!.person_id)};
  const photo=Buffer.from("bounded storage fixture");
  const upload={...portrait,...await mutation(b.playerId)};
  await assert.rejects(savePrivatePortrait(pool,{...upload,playerId:a.playerId},photo),/denied/);
  assert.equal((await savePrivatePortrait(pool,upload,photo)).status,"APPLIED");
  assert.equal((await savePrivatePortrait(pool,upload,photo)).status,"REPLAYED");
  assert.deepEqual(await readPrivatePortrait(pool,portrait),photo);
  // Simulate control rotation, then restore the original tenure to continue the same test.
  const original=String((await query("SELECT tenure_id FROM ppw_promotion_controls WHERE world_id=$1 AND promotion_id='promotion-010'"))[0]!.tenure_id);
  await query("UPDATE ppw_promotion_controls SET tenure_id=gen_random_uuid() WHERE world_id=$1 AND promotion_id='promotion-010'");
  assert.equal(await readPrivatePortrait(pool,portrait),undefined);
  assert.equal((await readBusinessWorkspace(pool,b)).commercialOffers.length,0);
  await assert.rejects(callInFavour(pool,{...b,...await mutation(b.playerId),personId:gb.id}),/available/);
  await withSqlClient(pool,tx=>tx.query("UPDATE ppw_promotion_controls SET tenure_id=$2 WHERE world_id=$1 AND promotion_id='promotion-010'",[worldId,original]));
  const quotes=(await readBusinessWorkspace(pool,a)).commercialOffers;
  assert.equal(quotes.length,15);
  const bid=quotes.find(q=>q.kind==="BROADCAST")!;
  const offer=async(o:typeof a)=>signCommercialDeal(pool,{...o,...await mutation(o.playerId),offerCode:bid.code});
  assert.equal((await offer(a)).status,"APPLIED");
  assert.deepEqual((await readBusinessWorkspace(pool,b)).commercialBids,[]);
  assert.equal((await offer(b)).status,"APPLIED");
  const aStaff=await readStaffWorkspace(pool,a),bStaff=await readStaffWorkspace(pool,b);
  assert.equal(aStaff.canHire,true);
  assert.equal(aStaff.canEdit,false);
  const candidate=aStaff.market.find(m=>!aStaff.employees.some(e=>e.role===m.role)&&
   !bStaff.employees.some(e=>e.role===m.role))!;
  assert.ok(candidate,"A common vacant department is available in the founding rosters");
  const staffBid=async(o:typeof a)=>hireWorldStaff(pool,{...o,...await mutation(o.playerId),
   staffId:candidate.staffId,weeklySalary:candidate.weeklySalary,termWeeks:52});
  const staffA=await staffBid(a);
  assert.equal(staffA.status,"APPLIED");
  assert.ok(staffA.status==="APPLIED"&&staffA.result.pending);
  assert.deepEqual((await readStaffWorkspace(pool,b)).staffOffers,[]);
  const staffB=await staffBid(b);
  assert.ok(staffB.status==="APPLIED"&&staffB.result.pending);
  const costs=()=>query(`SELECT p.promotion_id,p.cash::int AS cash,
   p.weekly_fixed_overhead::int+(SELECT sum(c.weekly_guarantee)::int FROM ppw_contracts c WHERE c.world_id=p.world_id
   AND c.promotion_id=p.promotion_id AND c.contract_id NOT LIKE 'favour:%' AND status='SIGNED') AS debit,
   p.weekly_media_income::int AS income FROM ppw_promotions p JOIN ppw_founding_promotions USING(world_id,promotion_id)
   WHERE world_id=$1 ORDER BY p.promotion_id`);
  const before=await costs();
  for(const week of [1,2]){
   const rev=await revision();
   assert.equal((await advancePreparation(pool,worldId,week,rev)).status,"APPLIED");
   assert.equal((await advancePreparation(pool,worldId,week,rev)).status,"REPLAYED");
   const now=await costs();
   now.forEach((r,i)=>assert.equal(r.cash,Number(before[i]!.cash)-week*Number(before[i]!.debit)));
   assert.equal(now.reduce((n,r)=>n+Number(r.income),0),week===1?0:bid.weeklyIncome);
  }
  assert.equal((await query("SELECT offer_id FROM ppw_sealed_staff_offers WHERE world_id=$1 AND status='SIGNED'")).length,1);
  assert.equal((await query("SELECT offer_id FROM ppw_sealed_staff_offers WHERE world_id=$1 AND status='UNAVAILABLE'")).length,1);
  const [staff]=await query("SELECT start_week_index,expires_week_index FROM ppw_staff_employments WHERE world_id=$1 AND employment_id IN(SELECT offer_id FROM ppw_sealed_staff_offers WHERE world_id=$1)");
  assert.deepEqual(staff,{start_week_index:0,expires_week_index:51});
  const [deal]=await query("SELECT start_week_index,end_week_index FROM ppw_commercial_deals WHERE world_id=$1");
  assert.deepEqual(deal,{start_week_index:0,end_week_index:bid.termWeeks-1});
  assert.equal((await query("SELECT event_id FROM ppw_ledger_events WHERE world_id=$1 AND event_type='FOUNDING_PREPARATION_PAID'")).length,4);
  assert.equal((await query("SELECT show_id FROM ppw_completed_shows WHERE world_id=$1")).length,0);
  assert.equal((await readBusinessWorkspace(pool,b)).commercialOffers.length,0);
  await assert.rejects(callInFavour(pool,{...b,...await mutation(b.playerId),personId:gb.id}),/available/);
  await assert.rejects(requestAdditionalDates(pool,{...a,...await mutation(a.playerId),
   contractId:"favour:"+a.promotionId+":"+ga.id,additionalDates:1}),/new contract/);
  await setWorldCapacity(pool,await mutation(a.playerId),5);
  const inventory=()=>query("SELECT contract_id,status,remaining_dates FROM ppw_contracts WHERE world_id=$1 AND promotion_id>='promotion-011' ORDER BY contract_id");
  const originals=await inventory();
  const late:string[]=[];
  for(const i of [1,2,3,4]){
   const issued=await issueWorldInvitation(pool,await mutation(a.playerId),{label:"Private "+i});
   assert.equal(issued.status,"APPLIED");
   const key=randomBytes(32).toString("hex");
   const [first,second]=await Promise.all([key,key].map(k=>redeemWorldInvitation(pool,worldId,issued.activation!,k)));
   assert.equal([first,second].filter(Boolean).length,1);
   const player=(first??second)!.player_id;
   await joinWorld(pool,await mutation(player));
   late.push(player);
  }
  for(const [i,playerId] of late.slice(0,2).entries()){
   await submitPromotionClaim(pool,{...await mutation(playerId),promotionId:"promotion-01"+(i+1)});
  }
  const final=await Promise.all(late.slice(2).map(async playerId=>({...await mutation(playerId),promotionId:"promotion-013"})));
  const outcomes=await Promise.all(final.map(input=>submitPromotionClaim(pool,input)));
  assert.equal(outcomes.filter(o=>o.status==="APPLIED"&&o.result.claimed).length,1);
  assert.equal((await query("SELECT player_id FROM ppw_promotion_controls WHERE world_id=$1 AND active")).length,5);
  for(const playerId of late)assert.ok(!(await readPlayerWorldOverview(pool,worldId,playerId))?.promotion?.founding);
  assert.deepEqual(await inventory(),originals);
 }finally{await db.close();}
});
