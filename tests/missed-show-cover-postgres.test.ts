import assert from "node:assert/strict";
import test from "node:test";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {saveShowCardMatches} from "../src/db/show-card-editor.js";
import {markPreparedShowReady} from "../src/db/ready-prepared-show.js";
import {advancePlaytestWeek} from "../src/db/manual-playtest-week.js";
import {lockWorldWeek} from "../src/db/world-lock.js";
import {driveWorldResolution} from "../src/db/world-resolution-pipeline.js";
import {managerId,promotionId,rivalManagerId,rivalPromotionId,seedMilestone8World} from "./fixtures/milestone8-local-world.js";

const url=process.env.PPW_NEON_TEST_URL;
const savedMatch={matchType:"SINGLES",intent:"TECHNICAL",scriptedWinner:"samoa-joe",
 plannedFinish:"CLEAN_PIN",plannedLengthMinutes:19,
 participants:[{personId:"samoa-joe",contractId:"deal-samoa-joe"},
  {personId:"will-ospreay",contractId:"deal-will-ospreay"}]};
const saveHalfCard=`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
 VALUES($1,'tv-1','owner-main',0,'MATCH','${JSON.stringify(savedMatch)}')`;

/** Neither manager turns up and neither ever touched a cover setting. Every
 * case must publish the week: the World never waits for a missed show. */
const cases:{name:string;setup:string[];mode:"MANUAL"|"DEADLINE";
 home:"RIGHT_HAND"|"AS_SAVED"|"DARK"}[]=[
 {name:"an empty show",setup:[],mode:"MANUAL",home:"RIGHT_HAND"},
 {name:"an empty show at the deadline",setup:[],mode:"DEADLINE",home:"RIGHT_HAND"},
 {name:"no show on the calendar",mode:"MANUAL",home:"RIGHT_HAND",
  setup:["DELETE FROM ppw_booking_drafts WHERE world_id=$1 AND draft_id='tv-1'"]},
 {name:"a half-finished card",setup:[saveHalfCard],mode:"MANUAL",home:"AS_SAVED"},
 {name:"a half-finished card at the deadline",setup:[saveHalfCard],mode:"DEADLINE",home:"AS_SAVED"},
 {name:"a half-finished card with an expired contract",mode:"MANUAL",home:"RIGHT_HAND",setup:[saveHalfCard,
  "UPDATE ppw_contracts SET status='EXPIRED' WHERE world_id=$1 AND contract_id='deal-samoa-joe'"]},
 {name:"a half-finished card with no venue",mode:"MANUAL",home:"RIGHT_HAND",setup:[saveHalfCard,
  "UPDATE ppw_booking_drafts SET venue_id=NULL,show_day=NULL WHERE world_id=$1 AND draft_id='tv-1'"]},
 {name:"no usable roster",mode:"MANUAL",home:"DARK",setup:[
  `UPDATE ppw_contracts SET status='EXPIRED' WHERE world_id=$1 AND promotion_id='${promotionId}'`]},
];
const clash=`INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,family,status,remaining_dates,expires_week_index,appearance_fee)
 SELECT world_id,'atlas-joe',person_id,'${rivalPromotionId}',family,status,remaining_dates,expires_week_index,appearance_fee
 FROM ppw_contracts WHERE world_id=$1 AND contract_id='deal-samoa-joe'`;
const rivalCard={...savedMatch,participants:[{personId:"samoa-joe",contractId:"atlas-joe"},{personId:"talent-1-0",contractId:"deal-talent-1-0"}]};
test("missed show cover: two saved cards over one wrestler's weekly limit keep one and rebook the other",{
 skip:!url?"Disposable PostgreSQL required":false,timeout:120_000,
},async()=>{
 const db=postgresPool(url!,3),worldId="missed-clash-"+randomUUID();
 const q=<T extends Record<string,unknown>>(sql:string)=>withWorldTransaction(db.pool,tx=>tx.query<T>(sql,[worldId]));
 try{
  await seedMilestone8World(db.pool,worldId,{commercial:true,secondManager:true});
  for(const sql of [clash,saveHalfCard,saveHalfCard.replace("'tv-1'","'atlas-1'").replace(JSON.stringify(savedMatch),JSON.stringify(rivalCard)),
   "UPDATE ppw_people SET weekly_service_capacity=1 WHERE world_id=$1 AND person_id='samoa-joe'"])await q(sql);
  let status="";
  for(let i=0;i<10&&status!=="PUBLISHED";i++)status=(await advancePlaytestWeek(db.pool,worldId,1,1,true)).status;
  assert.equal(status,"PUBLISHED");
  const shows=await q<{draft_id:string;saved:boolean;matches:number}>(`SELECT d.draft_id,bool_or(s.slot_id='owner-main') AS saved,
    count(*) FILTER(WHERE s.kind='MATCH')::int AS matches FROM ppw_completed_shows c
   JOIN ppw_booking_drafts d ON d.world_id=c.world_id AND d.draft_id=c.show_id JOIN ppw_card_slots s ON (s.world_id,s.draft_id)=(d.world_id,d.draft_id)
   WHERE c.world_id=$1 AND c.week=1 AND d.promotion_id IN ('${promotionId}','${rivalPromotionId}') GROUP BY 1`);
  assert.equal(shows.length,2);
  assert.equal(shows.filter(show=>show.saved&&show.matches===1).length,1,"One saved card runs untouched");
  assert.equal(shows.filter(show=>!show.saved&&show.matches>1).length,1,"The Right Hand rebooks the other");
 }finally{await db.close();}
});
for(const clashOn of ["SAME_DAY","WEEKLY_LIMIT"] as const)test("the second player cannot confirm a wrestler who is already taken: "+clashOn,{
 skip:!url?"Disposable PostgreSQL required":false,timeout:120_000,
},async()=>{
 const db=postgresPool(url!,3),worldId="confirmed-clash-"+randomUUID();
 const q=<T extends Record<string,unknown>>(sql:string)=>withWorldTransaction(db.pool,tx=>tx.query<T>(sql,[worldId]));
 try{
  await seedMilestone8World(db.pool,worldId,{commercial:true,secondManager:true});
  await q(clash);
  if(clashOn==="SAME_DAY"){
   await q("UPDATE ppw_commercial_deals SET airing_day=3 WHERE world_id=$1");
   await q("UPDATE ppw_booking_drafts SET show_day=3 WHERE world_id=$1 AND draft_id='atlas-1'");
  }else await q("UPDATE ppw_people SET weekly_service_capacity=1 WHERE world_id=$1 AND person_id='samoa-joe'");
  const revision=async()=>Number((await q<{revision:string}>("SELECT revision FROM ppw_worlds WHERE world_id=$1"))[0]!.revision);
  const mine={worldId,playerId:managerId,promotionId,showId:"tv-1"},rival={worldId,playerId:rivalManagerId,promotionId:rivalPromotionId,showId:"atlas-1"};
  const save=async(who:typeof mine,payload:object)=>assert.equal((await saveShowCardMatches(db.pool,{...who,requestId:randomUUID(),
   expectedRevision:await revision(),runningOrder:["owner-main"],matches:[{slotId:"owner-main",payload:payload as typeof savedMatch}]})).status,"APPLIED");
  const confirm=async(who:typeof mine)=>(await markPreparedShowReady(db.pool,{...who,requestId:randomUUID(),
   expectedRevision:await revision(),confirmReadyToRun:true})).status;
  await save(mine,savedMatch);await save(rival,rivalCard);
  assert.equal(await confirm(mine),"APPLIED");
  await assert.rejects(confirm(rival),/already on another confirmed show that day or has reached their weekly limit/);
  assert.equal((await q<{ready:boolean}>("SELECT lock_ready_fingerprint IS NOT NULL AS ready FROM ppw_booking_drafts WHERE world_id=$1 AND draft_id='atlas-1'"))[0]!.ready,false);
  await save(rival,{...rivalCard,scriptedWinner:"talent-1-1",participants:[{personId:"talent-1-1",contractId:"deal-talent-1-1"},{personId:"talent-1-0",contractId:"deal-talent-1-0"}]});
  assert.equal(await confirm(rival),"APPLIED","Swapping the wrestler clears it");
  let status="";
  for(let i=0;i<10&&status!=="PUBLISHED";i++)status=(await advancePlaytestWeek(db.pool,worldId,1,1,true)).status;
  assert.equal(status,"PUBLISHED");
 }finally{await db.close();}
});
for(const item of cases)test("missed show cover: "+item.name+" never stops the World",{
 skip:!url?"Disposable PostgreSQL required":false,timeout:120_000,
},async()=>{
 const db=postgresPool(url!,3),worldId="missed-show-"+randomUUID();
 const q=<T extends Record<string,unknown>>(sql:string,args:readonly unknown[]=[])=>
  withWorldTransaction(db.pool,tx=>tx.query<T>(sql,[worldId,...args]));
 try{
  await seedMilestone8World(db.pool,worldId,{commercial:true,secondManager:true});
  for(const sql of item.setup)await q(sql);
  let status="";
  if(item.mode==="DEADLINE"){
   await q("UPDATE ppw_worlds SET next_lock_at=clock_timestamp()-interval '1 second' WHERE world_id=$1");
   const [world]=await q<{revision:string}>("SELECT revision FROM ppw_worlds WHERE world_id=$1");
   assert.equal((await lockWorldWeek(db.pool,{worldId,requestId:"deadline",
    expectedRevision:Number(world!.revision)})).status,"APPLIED");
  }
  for(let i=0;i<10&&status!=="PUBLISHED";i++){
   const step=item.mode==="MANUAL"?await advancePlaytestWeek(db.pool,worldId,1,1,true):
    await driveWorldResolution(db.pool,{worldId,resolutionId:"deadline",maxStages:16,deferEditorial:true});
   status=step.status;
   assert.notEqual(status,"BLOCKED",JSON.stringify(step));
  }
  assert.equal(status,"PUBLISHED");
  const completed=await q<{promotion_id:string}>(
   "SELECT promotion_id FROM ppw_completed_shows WHERE world_id=$1 AND week=1",[]);
  const ran=(id:string)=>completed.filter(show=>show.promotion_id===id).length;
  assert.equal(ran(rivalPromotionId),1,"The other missing manager is covered too");
  assert.equal(ran(promotionId),item.home==="DARK"?0:1);
  const dark=await q<{promotion_id:string}>("SELECT promotion_id FROM ppw_playtest_dark_weeks WHERE world_id=$1");
  assert.deepEqual(dark,item.home==="DARK"?[{promotion_id:promotionId}]:[]);
  const slots=(await q<{slot_id:string}>(`SELECT s.slot_id FROM ppw_card_slots s
   JOIN ppw_booking_drafts d USING(world_id,draft_id)
   WHERE d.world_id=$1 AND d.promotion_id=$2 AND d.week=1 AND s.kind='MATCH'`,[promotionId])).map(row=>row.slot_id);
  if(item.home==="AS_SAVED")assert.deepEqual(slots,["owner-main"],"The saved match runs, with nothing added");
  if(item.home==="RIGHT_HAND"){
   assert.ok(slots.length>1&&!slots.includes("owner-main"),"The Right Hand books a full card: "+slots.join());
  }
 }finally{await db.close();}
});
