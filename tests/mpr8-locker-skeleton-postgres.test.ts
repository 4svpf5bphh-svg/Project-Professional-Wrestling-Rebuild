import assert from "node:assert/strict";
import test from "node:test";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {changeBookingSkeleton,readBookingSkeletons} from "../src/db/booking-skeletons.js";
import {decideBackstageRequest,settleBackstagePromises} from "../src/db/backstage-conversations.js";
import {readBackstagePromiseBook} from "../src/db/backstage-promise-book.js";
import {earnedBookingStanding,roleBookingMoraleAdjustment} from "../src/domain/meaningful-booking.js";
import {contractRole,CONTRACT_ROLES} from "../src/domain/contract-roles.js";

const url=process.env.PPW_NEON_TEST_URL;
test("earned billing and negotiated requirements remain distinct",()=>{
 assert.equal(CONTRACT_ROLES.length,7);
 assert.equal(contractRole("FEATURED"),"MID_CARD");
 assert.equal(contractRole("MIDCARD"),"MID_CARD");
 assert.equal(contractRole("REGULAR"),"LOWER_CARD");
 const cameo={opportunities:4,meaningfulWeeks:0,value:.48,headlines:0,featured:0};
 const regular={opportunities:4,meaningfulWeeks:3,value:2.1,headlines:0,featured:0};
 const headliner={opportunities:4,meaningfulWeeks:3,value:2.5,headlines:3,featured:3};
 assert.equal(earnedBookingStanding(cameo),"Early evidence");
 assert.equal(earnedBookingStanding(regular),"Established supporting performer");
 assert.equal(earnedBookingStanding(headliner),"Regular headliner");
 assert.ok(roleBookingMoraleAdjustment("MAIN_EVENT",headliner,40)>roleBookingMoraleAdjustment("MAIN_EVENT",regular,40));
 assert.ok(roleBookingMoraleAdjustment("ENHANCEMENT_TALENT",regular,21)>roleBookingMoraleAdjustment("MAIN_EVENT",regular,21));
});

test("private skeletons carry order and time only, and agreed rest resolves through the promise ledger",{
 skip:!url?"Disposable PostgreSQL required":false,
},async()=>{
 const db=postgresPool(url!,3),worldId="mpr8-locker-"+randomUUID();
 const scope={worldId,promotionId:"company",playerId:worldId+"-owner",showId:"saved"};
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"MPR8 locker fixture",seed:78,rulesetVersion:"test"});
   await addPromotion(tx,worldId,{id:scope.promotionId,name:"Company",tier:"INDEPENDENT"});
   await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[scope.playerId]);
   await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[worldId,scope.playerId]);
   await tx.query("INSERT INTO ppw_promotion_controls(world_id,promotion_id,player_id,active) VALUES($1,$2,$3,true)",
    [worldId,scope.promotionId,scope.playerId]);
   await tx.query(`INSERT INTO ppw_people(world_id,person_id,name,status,fatigue) VALUES($1,'talent','Veteran','ACTIVE',71)`,[worldId]);
   await tx.query(`INSERT INTO ppw_contracts(world_id,contract_id,promotion_id,person_id,status,family,
    remaining_dates,expires_week_index,role_expectation,weekly_guarantee)
    VALUES($1,'contract',$2,'talent','SIGNED','EXCLUSIVE',NULL,8,'MIDCARD',1300)`,[worldId,scope.promotionId]);
   await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status)
    VALUES($1,'saved',$2,1,1,'DRAFT'),($1,'empty',$2,1,2,'DRAFT')`,[worldId,scope.promotionId]);
   const people=[{personId:"talent",contractId:"contract"},{personId:"opponent",contractId:"opponent-contract"}];
   const match={matchType:"SINGLES",family:"INDIVIDUAL",plannedLengthMinutes:17,participants:people,
    sides:people.map((person,index)=>({sideId:index?"B":"A",participants:[person]})),scriptedWinnerSide:"B",
    plannedFinish:"CLEAN_PIN"};
   await tx.query(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
    VALUES($1,'saved','match',0,'MATCH',$2),($1,'saved','after',1,'SEGMENT',$3)`,
    [worldId,match,{kind:"POST_MATCH_ASSAULT",durationMinutes:4,sourceMatchSlotId:"match",participants:people}]);
   await tx.query(`INSERT INTO ppw_backstage_requests(world_id,request_id,promotion_id,person_id,kind,
    created_week_index,source_contract_id) VALUES($1,'rest',$2,'talent','REST_REQUEST',0,'contract')`,[worldId,scope.promotionId]);
  });
  const saved=await changeBookingSkeleton(db.pool,scope,{requestId:"save",expectedRevision:0,action:{kind:"SAVE",name:"Opening card"}});
  assert.equal(saved.status,"APPLIED");
  const bank=await readBookingSkeletons(db.pool,scope);
  const [entry]=bank.skeletons;
  assert.deepEqual(entry?.slots,[{kind:"MATCH",format:"SINGLES",minutes:17},
   {kind:"SEGMENT",format:"POST_MATCH_ASSAULT",minutes:4,afterMatchIndex:0}]);
  await assert.rejects(readBookingSkeletons(db.pool,{...scope,playerId:"outsider"}),/access denied/i);
  const apply={requestId:"apply",expectedRevision:1,action:{kind:"APPLY",id:entry!.id}};
  await assert.rejects(changeBookingSkeleton(db.pool,scope,apply),/empty draft/i);
  const empty={...scope,showId:"empty"};
  assert.equal((await changeBookingSkeleton(db.pool,empty,apply)).status,"APPLIED");
  assert.equal((await changeBookingSkeleton(db.pool,empty,apply)).status,"REPLAYED");
  assert.equal((await readBookingSkeletons(db.pool,empty)).empty,true);
  assert.equal((await readBookingSkeletons(db.pool,empty)).plan?.name,"Opening card");
  const rest={...scope,requestId:"agree",expectedRevision:2,conversationId:"rest",decision:"AGREE_REST" as const};
  await assert.rejects(decideBackstageRequest(db.pool,{...rest,playerId:"outsider"}),/unavailable/i);
  const agreement=await decideBackstageRequest(db.pool,rest);
  assert.equal(agreement.status,"APPLIED");
  if(agreement.status==="APPLIED")assert.equal(agreement.result.dueWeekIndex,2);
  const promises=await readBackstagePromiseBook(db.pool,{...scope,view:"OUTSTANDING"});
  assert.ok(promises.entries.some(item=>item.commitment==="Agreed rest"));
  await withWorldTransaction(db.pool,async tx=>{
   assert.deepEqual(await settleBackstagePromises(tx,worldId,1),{settled:0,broken:0});
   assert.deepEqual(await settleBackstagePromises(tx,worldId,2),{settled:1,broken:0});
   const [row]=await tx.query<{status:string;assessment_reason:string;trust_delta:number}>(`
    SELECT status,assessment_reason,trust_delta FROM ppw_backstage_requests WHERE world_id=$1 AND request_id='rest'`,[worldId]);
   assert.deepEqual(row,{status:"FULFILLED",assessment_reason:"REST_HONOURED",trust_delta:0});
  });
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_backstage_requests","ppw_ledger_events","ppw_booking_skeletons","ppw_card_slots",
    "ppw_booking_drafts","ppw_command_receipts","ppw_contracts","ppw_people","ppw_promotion_controls",
    "ppw_memberships","ppw_promotions","ppw_worlds"])
    await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=$1",[scope.playerId]);
  }).finally(()=>db.close());
 }
});
