import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {postgresPool,withSqlClient} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {rightHandRolloverSql,saveRightHandPreference,readRightHandHistory} from "../src/db/right-hand.js";

const url=process.env.PPW_NEON_TEST_URL;

// MPR11.9 3.5b: Brick and Syble notice when a flagged warning is ignored
// (an open contract, a repeated programme) and keep a track record.
test("Right Hand follows up ignored warnings and keeps a track record",{skip:!url},async()=>{
 const db=postgresPool(url!,3),worldId="right-hand-follow-"+randomUUID();
 const owner={worldId,promotionId:"home",playerId:"player-"+worldId};
 const sql=(query:string,params:unknown[]=[])=>withSqlClient(db.pool,tx=>tx.query(query,[worldId,...params]));
 const rollover=(week:number)=>withWorldTransaction(db.pool,async tx=>{
  await tx.query("UPDATE ppw_worlds SET week=$2 WHERE world_id=$1",[worldId,week+1]);
  await tx.query(rightHandRolloverSql,[worldId,1,week,"{}",false]);
 });
 const continuity=async(week:number)=>(await sql(
  "SELECT continuity FROM ppw_right_hand_packets WHERE world_id=$1 AND week_index=$2",[week]))[0]?.continuity;
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Follow-up fixtures",seed:23,rulesetVersion:"test"});
   await addPromotion(tx,worldId,{id:"home",name:"home",tier:"LOCAL"});
   await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[owner.playerId]);
   await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[worldId,owner.playerId]);
   await tx.query("INSERT INTO ppw_promotion_controls(world_id,promotion_id,player_id,active) VALUES($1,'home',$2,true)",[worldId,owner.playerId]);
   await tx.query("INSERT INTO ppw_people(world_id,person_id,name) VALUES($1,'worker','Dana Steel')",[worldId]);
   await tx.query(`INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,family,status,
    start_week_index,expires_week_index,remaining_dates) VALUES($1,'open-deal','worker','home','LIMITED_NON_EXCLUSIVE','SIGNED',0,30,0)`,[worldId]);
   await tx.query(`INSERT INTO ppw_programmes(world_id,promotion_id,programme_id,status,heat,repetition,activity_count)
    VALUES($1,'home','feud','ACTIVE',55,2.25,2)`,[worldId]);
  });
  await saveRightHandPreference(db.pool,owner,{character:"BRICK",editorialOptIn:false});
  await rollover(1);
  assert.equal(await continuity(1),null);
  // The promoter books the same repeated exchange again.
  await sql("UPDATE ppw_programmes SET activity_count=3 WHERE world_id=$1 AND programme_id='feud'");
  await rollover(2);
  assert.deepEqual(await continuity(2),{category:"PROGRAMME",state:"REPEATED",record:{taken:0,ignored:1}});
  await rollover(3);
  assert.deepEqual(await continuity(3),{category:"CONTRACT",state:"STILL_OPEN",name:"Dana Steel",weeks:1,record:{taken:0,ignored:2}});
  await rollover(4);
  assert.deepEqual(await continuity(4),{category:"CONTRACT",state:"STILL_OPEN",name:"Dana Steel",weeks:2,record:{taken:0,ignored:3}});
  await rollover(5);
  const history=await readRightHandHistory(db.pool,owner);
  assert.match(history[0]?.continuity??"",/That's three weeks I've raised Dana Steel's deal, boss/);
  assert.match(history[0]?.continuity??"",/Track record: you've acted on 0 of the 3 things I've chased/);
  assert.match(history.find(brief=>brief.weekIndex===2)?.continuity??"",/You ran it back anyway/);
  // MPR11.9 3.6b: a promise broken last week cooled a close friend on the roster.
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("INSERT INTO ppw_people(world_id,person_id,name) VALUES($1,'pal','Sam Pal')",[worldId]);
   await tx.query(`INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,family,status,
    start_week_index,expires_week_index,remaining_dates) VALUES($1,'pal-deal','pal','home','EXCLUSIVE','SIGNED',0,30,NULL)`,[worldId]);
   await tx.query("INSERT INTO ppw_wrestler_relationships(world_id,person_a_id,person_b_id,affinity) VALUES($1,'pal','worker',55)",[worldId]);
   await tx.query(`INSERT INTO ppw_backstage_requests(world_id,request_id,promotion_id,person_id,kind,created_week_index,
    decision,status,responded_week_index,due_week_index,settled_week_index,trust_delta)
    VALUES($1,'broken','home','worker','MOMENTUM',3,'PROMISE_APPEARANCE','BROKEN',3,5,5,-3)`,[worldId]);
  });
  await rollover(6);
  assert.deepEqual(await continuity(6),{category:"BACKSTAGE",state:"RIPPLE",name:"Dana Steel",friends:["Sam Pal"]});
  await rollover(7);
  const rippled=(await readRightHandHistory(db.pool,owner)).find(brief=>brief.weekIndex===6);
  assert.equal(rippled?.continuity,"Word gets round, boss. Breaking your promise to Dana Steel cost you with Sam Pal too.");
 }finally{
  await sql("DELETE FROM ppw_wrestler_relationships WHERE world_id=$1").catch(()=>undefined);
  await db.close();
 }
});
