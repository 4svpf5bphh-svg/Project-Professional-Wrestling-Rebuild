import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {readCompletedShowView} from "../src/db/show-results-view.js";
import {readCompletedShowArchive} from "../src/db/completed-show-archive.js";
import {DEFAULT_ARENA_STYLE} from "../src/domain/arena-style.js";
import {recordCompletedShowInTransaction,recordCompletedShow} from "../src/db/completed-show-results.js";
import type {CompletedShowReceipt} from "../src/domain/completed-show-receipt.js";
const url=process.env.PPW_NEON_TEST_URL;
test("completed show is atomic, retry-safe and conflict-safe in PostgreSQL",
 {skip:!url?"No disposable PostgreSQL":false},async()=>{
 const db=postgresPool(url!,4),suffix=randomUUID();
 const worldId="results-"+suffix,promotionId="p-"+suffix,showId="s-"+suffix;
 const receipt:CompletedShowReceipt={worldId,promotionId,showId,year:1,week:1,
  resolutionId:"resolve-"+suffix,crowdResponse:75,
  matches:[{matchId:"match",position:0,crowdResponse:80,
   actualFinish:"CLEAN_PIN",actualWinnerSide:"A"}],
  segments:[{slotId:"angle",position:1,kind:"TURN",
   outcome:"REFUSED",crowdResponse:67}]};
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Results Ledger",seed:5,rulesetVersion:"test"});
   await addPromotion(tx,worldId,{id:promotionId,name:"Test",tier:"LOCAL"});
   await tx.query(
    `INSERT INTO ppw_booking_drafts
      (world_id,draft_id,promotion_id,year,week,status,show_day)
      VALUES($1,$2,$3,1,1,'SUBMITTED',3)`,
    [worldId,showId,promotionId]);
   await tx.query(
    `INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
     VALUES($1,$2,'match',0,'MATCH',\n            '{"matchType":"SINGLES","participants":[{"personId":"a","contractId":"deal-a"},{"personId":"b","contractId":"deal-b"}],"scriptedWinner":"a","plannedFinish":"CLEAN_PIN"}'::jsonb),\n           ($1,$2,'angle',1,'SEGMENT',\n            '{"kind":"TURN","outcome":"REFUSED"}'::jsonb)`,
    [worldId,showId]);
   await tx.query(
    "UPDATE ppw_worlds SET phase='RESOLVING' WHERE world_id=$1",[worldId]);
  });
  for(const invalid of ([
   {...receipt,matches:[{...receipt.matches[0]!,matchId:"invented"}]},
   {...receipt,matches:[{...receipt.matches[0]!,actualWinnerSide:"B"}]},
   {...receipt,matches:[{...receipt.matches[0]!,actualFinish:"SUBMISSION"}]},
   {...receipt,segments:[{...receipt.segments[0]!,outcome:"HAPPENS"}]},
   {...receipt,segments:[{...receipt.segments[0]!,kind:"ATTACK"}]},
   {...receipt,matches:[{...receipt.matches[0]!,
    actualFinish:"INJURY_STOPPAGE",actualWinnerSide:"B"}]},
   {...receipt,matches:[{...receipt.matches[0]!,
    actualFinish:"PROTECTED_FINISH"}]},
   {...receipt,matches:[]},
   {...receipt,segments:[]},
   {...receipt,segments:[{...receipt.segments[0]!,position:2}]},
   {...receipt,matches:[{...receipt.matches[0]!,position:1}],
    segments:[{...receipt.segments[0]!,position:0}]},
  ] as CompletedShowReceipt[])){
   await assert.rejects(recordCompletedShow(db.pool,invalid),
    /does not match submitted card|differs from submitted booking|differs from submitted card|requires authoritative/);
   const rows=await withWorldTransaction(db.pool,tx=>tx.query<{n:string}>(
    "SELECT count(*)::text AS n FROM ppw_completed_shows WHERE world_id=$1",
    [worldId]));
   assert.equal(rows[0]!.n,"0","Invalid receipt must leave no completed show");
  }
  const first=await Promise.all([
   recordCompletedShow(db.pool,receipt),
   recordCompletedShow(db.pool,receipt)]);
  assert.deepEqual(first.sort(),["IDENTICAL_RETRY","RECORDED"]);
  await assert.rejects(recordCompletedShow(db.pool,{
   ...receipt,crowdResponse:72}),/Conflicting/);
  const count=await withWorldTransaction(db.pool,async tx=>tx.query<{
   shows:string;matches:string;segments:string}>(
    `SELECT (SELECT count(*) FROM ppw_completed_shows WHERE world_id=$1)::text AS shows,
      (SELECT count(*) FROM ppw_completed_show_matches WHERE world_id=$1)::text AS matches,
      (SELECT count(*) FROM ppw_completed_show_segments WHERE world_id=$1)::text AS segments`,
    [worldId]));
  assert.deepEqual(count[0],{shows:"1",matches:"1",segments:"1"});
  await withWorldTransaction(db.pool,tx=>tx.query(
   "UPDATE ppw_worlds SET phase='OPEN' WHERE world_id=$1",[worldId]));
  await assert.rejects(recordCompletedShow(db.pool,receipt),/not resolving/);
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("DELETE FROM ppw_completed_show_segments WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_completed_show_matches WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_completed_shows WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_card_slots WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_booking_drafts WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_promotions WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[worldId]);
  }).finally(()=>db.close());
 }
});

test("World certification requires a no-winner finish to match its submitted booking and evidence",{
 skip:!url?"No disposable PostgreSQL":false,
},async()=>{
 const db=postgresPool(url!,2),worldId="draw-"+randomUUID(),promotionId="test",showId="draw";
 const plannedFinish="TIME_LIMIT_DRAW";
 const participants=["a","b"].map(personId=>({personId,contractId:"deal-"+personId}));
 const receipt:CompletedShowReceipt={worldId,promotionId,showId,year:1,week:1,
  resolutionId:"verify-draw",crowdResponse:75,
  matches:[{matchId:"match",position:0,crowdResponse:75,
   actualFinish:plannedFinish,actualWinnerSide:null}],segments:[]};
 const evidence={
  matchId:"match",booking:{participants:["a","b"] as const,scriptedWinner:null,plannedFinish},
  resolution:{actualWinner:null,actualFinish:plannedFinish},
 };
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Draw Certification",seed:5,rulesetVersion:"test"});
   await addPromotion(tx,worldId,{id:promotionId,name:"Test",tier:"LOCAL"});
   await tx.query(`INSERT INTO ppw_booking_drafts
     (world_id,draft_id,promotion_id,year,week,status,show_day)
     VALUES($1,$2,$3,1,1,'SUBMITTED',3)`,[worldId,showId,promotionId]);
   await tx.query(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
    VALUES($1,$2,'match',0,'MATCH',$3::jsonb)`,[worldId,showId,JSON.stringify({
     matchType:"SINGLES",participants,scriptedWinner:null,plannedFinish,plannedLengthMinutes:20,
    })]);
   await tx.query("UPDATE ppw_worlds SET phase='RESOLVING' WHERE world_id=$1",[worldId]);
  });
  await assert.rejects(recordCompletedShow(db.pool,receipt),/authoritative evidence/);
  await assert.rejects(recordCompletedShow(db.pool,{...receipt,matches:[{
   ...receipt.matches[0]!,actualWinnerSide:"A",
  }]},[evidence]),/contradicts resolution evidence/);
  const fakeFinish="DOUBLE_COUNT_OUT";
  await assert.rejects(recordCompletedShow(db.pool,{...receipt,matches:[{
   ...receipt.matches[0]!,actualFinish:fakeFinish,
  }]},[{...evidence,booking:{...evidence.booking,plannedFinish:fakeFinish},
   resolution:{...evidence.resolution,actualFinish:fakeFinish}}]),/differs from canonical submitted booking/);
  assert.equal(await recordCompletedShow(db.pool,receipt,[evidence]),"RECORDED");
  assert.equal(await recordCompletedShow(db.pool,receipt,[evidence]),"IDENTICAL_RETRY");
  assert.deepEqual(await withWorldTransaction(db.pool,tx=>tx.query(
   "SELECT actual_finish,actual_winner_side FROM ppw_completed_show_matches WHERE world_id=$1",
   [worldId])),[{actual_finish:plannedFinish,actual_winner_side:null}]);
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_completed_match_evidence","ppw_completed_show_matches",
    "ppw_completed_shows","ppw_card_slots","ppw_booking_drafts","ppw_promotions","ppw_worlds"]){
    await tx.query(`DELETE FROM ${table} WHERE world_id=$1`,[worldId]);
   }
  }).finally(()=>db.close());
 }
});

test("certified presentation survives edits and retries, remains controller scoped and cannot grant KP",{
 skip:!url?"No disposable PostgreSQL":false,
},async()=>{
 const db=postgresPool(url!,1),tx=await db.pool.connect();
 // Pin every operation to the same rolled-back test transaction.
 const pool={async connect(){return {...tx,release(){}};}};
 const worldId="arena-"+randomUUID(),playerId=randomUUID(),promotionId="p",showId="s";
 const scope={worldId,playerId,promotionId,showId};
 const receipt:CompletedShowReceipt={worldId,promotionId,showId,year:1,week:1,
  resolutionId:"one",crowdResponse:75,matches:[],
  segments:[{slotId:"a",position:0,kind:"PROMO",outcome:"HAPPENS",crowdResponse:75}]};
 try{
  await tx.query("BEGIN",[]);
  await createWorld(tx,{id:worldId,name:"Presentation",seed:1,rulesetVersion:"test"});
  await addPromotion(tx,worldId,{id:promotionId,name:"Original",tier:"LOCAL"});
  await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[playerId]);
  await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[worldId,playerId]);
  await tx.query("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id) VALUES($1,$2,$3)",
   [worldId,playerId,promotionId]);
  await tx.query("INSERT INTO ppw_kp_broadcast_packages(player_id,style) VALUES($1,'RENEGADE_TV')",[playerId]);
  await tx.query("INSERT INTO ppw_kp_entitlements(player_id,sku) VALUES($1,'BROADCAST_RENEGADE_TV')",[playerId]);
  await tx.query("INSERT INTO ppw_venues(world_id,venue_id,name,capacity) VALUES($1,'v','Town Hall',450)",[worldId]);
  await tx.query(`INSERT INTO ppw_booking_drafts
   (world_id,draft_id,promotion_id,year,week,status,show_day,show_name,venue_id,production_level)
   VALUES($1,$2,$3,1,1,'SUBMITTED',3,'First Night','v','LEAN')`,[worldId,showId,promotionId]);
  await tx.query(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
   VALUES($1,$2,'a',0,'SEGMENT','{"kind":"PROMO","outcome":"HAPPENS","participants":[]}'::jsonb)`,[worldId,showId]);
  await tx.query("UPDATE ppw_worlds SET phase='RESOLVING' WHERE world_id=$1",[worldId]);
  assert.equal(await recordCompletedShowInTransaction(tx,receipt),"RECORDED");
  await tx.query("UPDATE ppw_promotions SET name='Later',arena_style=$2::jsonb WHERE world_id=$1",
   [worldId,JSON.stringify({...DEFAULT_ARENA_STYLE,mat:2})]);
  await tx.query("UPDATE ppw_venues SET capacity=500 WHERE world_id=$1",[worldId]);
  await tx.query("DELETE FROM ppw_kp_broadcast_packages WHERE player_id=$1",[playerId]);
  assert.equal(await recordCompletedShowInTransaction(tx,receipt),"IDENTICAL_RETRY");
  await assert.rejects(readCompletedShowView(pool,scope,true),/unavailable/);
  await tx.query("UPDATE ppw_worlds SET phase='OPEN' WHERE world_id=$1",[worldId]);
  const show=await readCompletedShowView(pool,scope,true);
  assert.equal(show.promotionName,"Original");
  assert.deepEqual(show.arenaSnapshot,{version:1,venueId:"v",venueName:"Town Hall",capacity:450,
   productionLevel:"LEAN",style:DEFAULT_ARENA_STYLE,promotionName:"Original",showName:"First Night"});
  assert.equal(show.broadcastPackage,"RENEGADE_TV");
  assert.equal((await readCompletedShowArchive(pool,scope)).items[0]!.promotionName,"Original");
  await assert.rejects(readCompletedShowView(pool,{...scope,playerId:"other"},true),/unavailable/);
  await tx.query("DELETE FROM ppw_kp_entitlements WHERE player_id=$1",[playerId]);
  assert.equal((await readCompletedShowView(pool,scope,true)).broadcastPackage,null);
 }finally{
  await tx.query("ROLLBACK",[]);tx.release();await db.close();
 }
});
