import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import test from "node:test";
import {setBoardMandate,settleBoardWeek} from "../src/db/board-seasons.js";
import {readBusinessWorkspace} from "../src/db/business-workspace.js";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {addPromotion,createWorld} from "../src/db/world-operations.js";

const url=process.env.PPW_NEON_TEST_URL;

test("A private seasonal mandate enters turnaround and earns its Week 52 standing credit once",{
 skip:!url?"No disposable PostgreSQL":false,
},async()=>{
 const worldId="board-"+randomUUID(),promotionId="home",playerId=worldId+"-owner";
 const pool=postgresPool(url!,3),scope={worldId,promotionId,playerId};
 try{
  await withWorldTransaction(pool.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Board test",seed:17,rulesetVersion:"test"});
   await addPromotion(tx,worldId,{id:promotionId,name:"Home Wrestling",tier:"RISING"});
   await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[playerId]);
   await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[worldId,playerId]);
   await tx.query("INSERT INTO ppw_promotion_controls(world_id,promotion_id,player_id) VALUES($1,$2,$3)",
    [worldId,promotionId,playerId]);
   await tx.query("UPDATE ppw_promotions SET cash=10000,financial_distress='HEALTHY' WHERE world_id=$1",[worldId]);
   await tx.query(`INSERT INTO ppw_promotion_standings(world_id,promotion_id,prestige,fan_reputation,
    business_reputation,talent_reputation,last_evaluated_year)
    VALUES($1,$2,50,50,40,50,0) ON CONFLICT(world_id,promotion_id) DO UPDATE SET business_reputation=40`,
   [worldId,promotionId]);
  });
  assert.equal((await readBusinessWorkspace(pool.pool,scope)).board,null);
  const command={...scope,objective:"AUDIENCE" as const,requestId:"accept",expectedRevision:0};
  await assert.rejects(setBoardMandate(pool.pool,{...command,playerId:"rival"}),/your promotion/);
  assert.equal((await setBoardMandate(pool.pool,command)).status,"APPLIED");
  assert.equal((await setBoardMandate(pool.pool,command)).status,"REPLAYED");
  await withWorldTransaction(pool.pool,async tx=>{
   for(let week=1;week<=39;week++)await settleBoardWeek(tx,worldId,1,week);
  });
  const turning=await readBusinessWorkspace(pool.pool,scope);
  assert.equal(turning.board?.status,"TURNAROUND");
  assert.equal(turning.board?.targetWeeks,7);
  await withWorldTransaction(pool.pool,async tx=>{
   for(let week=40;week<=52;week++){
    if(week<=47){
     const show="card-"+week;
     await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status)
      VALUES($1,$2,$3,1,$4,'SUBMITTED')`,[worldId,show,promotionId,week]);
     await tx.query(`INSERT INTO ppw_completed_shows(world_id,show_id,promotion_id,year,week,resolution_id,
      crowd_response,receipt_json,receipt_digest) VALUES($1,$2,$3,1,$4,$2,80,'{}',repeat('b',64))`,
      [worldId,show,promotionId,week]);
    }
    await settleBoardWeek(tx,worldId,1,week);
   }
   await settleBoardWeek(tx,worldId,1,52);
  });
  const finished=await readBusinessWorkspace(pool.pool,scope);
  assert.equal(finished.board?.status,"ACHIEVED");
  assert.equal(finished.board?.qualifiedWeeks,8);
  assert.equal(finished.standing?.businessReputation,41.5);
  assert.equal(finished.cash,10000);
 }finally{await pool.close();}
});
