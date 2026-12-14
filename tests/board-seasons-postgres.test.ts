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

test("Only an earned owner can accept an available career office and existing promotion records stay in place",{
 skip:!url?"No disposable PostgreSQL":false,
},async()=>{
 const worldId="move-"+randomUUID(),promotionId="home",playerId=worldId+"-owner",rival=worldId+"-rival";
 const pool=postgresPool(url!,3),scope={worldId,promotionId,playerId};
 try{
  await withWorldTransaction(pool.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Earned career fixture",seed:17,rulesetVersion:"test"});
   await addPromotion(tx,worldId,{id:promotionId,name:"Home Wrestling",tier:"LOCAL"});
   await addPromotion(tx,worldId,{id:"next",name:"Next Wrestling",tier:"INDEPENDENT"});
   await addPromotion(tx,worldId,{id:"owned",name:"Rival Wrestling",tier:"INDEPENDENT"});
   await tx.query("INSERT INTO ppw_players(player_id) VALUES($1),($2)",[playerId,rival]);
   await tx.query(`INSERT INTO ppw_memberships(world_id,player_id,status)
    VALUES($1,$2,'ACTIVE'),($1,$3,'ACTIVE')`,[worldId,playerId,rival]);
   await tx.query(`INSERT INTO ppw_promotion_controls(world_id,promotion_id,player_id)
    VALUES($1,$2,$3),($1,'owned',$4)`,[worldId,promotionId,playerId,rival]);
   await tx.query(`UPDATE ppw_promotions SET cash=CASE WHEN promotion_id='home' THEN 10000 ELSE 20000 END,
    management_mode=CASE WHEN promotion_id='home' THEN 'HUMAN' ELSE 'AI' END,
    takeover_eligibility='STANDARD',financial_distress='HEALTHY',ai_risk_tolerance=50,
    ai_match_quality_preference=60,ai_star_preference=55,media_reach=CASE WHEN promotion_id='owned' THEN 90 ELSE 65 END
    WHERE world_id=$1`,[worldId]);
   await tx.query("UPDATE ppw_worlds SET year=2,week=1 WHERE world_id=$1",[worldId]);
   await tx.query(`INSERT INTO ppw_board_seasons(world_id,promotion_id,year,objective,status,
    started_week,target_weeks,qualified_weeks,audience_floor,confidence,reviewed_week)
    VALUES($1,$2,1,'AUDIENCE','ACHIEVED',1,35,46,65,90,52)`,[worldId,promotionId]);
   await tx.query(`INSERT INTO ppw_people(world_id,person_id,name) VALUES($1,'talent','Talent')`,[worldId]);
   await tx.query(`INSERT INTO ppw_contracts(world_id,promotion_id,person_id,contract_id,family,
    status,remaining_dates,expires_week_index) VALUES($1,'next','talent','future','EXCLUSIVE','SIGNED',NULL,104)`,[worldId]);
  });
  const {acceptCareerMove}=await import("../src/db/voluntary-career-moves.js");
  const offer=(await readBusinessWorkspace(pool.pool,scope)).careerOffer;
  assert.equal(offer?.promotionId,"next","An already controlled promotion cannot be offered");
  const command={...scope,acceptMove:true as const,expectedRevision:0,requestId:"accept",targetPromotionId:"next"};
  await assert.rejects(acceptCareerMove(pool.pool,{...command,playerId:rival}),/unavailable/);
  await assert.rejects(acceptCareerMove(pool.pool,{...command,targetPromotionId:"owned"}),/unavailable/);
  await withWorldTransaction(pool.pool,tx=>tx.query(`
   INSERT INTO ppw_booking_drafts(world_id,promotion_id,draft_id,year,week,status,booking_origin)
   VALUES($1,'next','predecessor-draft',2,2,'DRAFT','PLAYER')`,[worldId]));
  await assert.rejects(acceptCareerMove(pool.pool,command),/target office is not ready/);
  assert.equal((await readBusinessWorkspace(pool.pool,scope)).cash,10000);
  assert.deepEqual(await withWorldTransaction(pool.pool,tx=>tx.query(`
   SELECT promotion_id FROM ppw_promotion_controls WHERE world_id=$1 AND player_id=$2 AND active`,
   [worldId,playerId])),[{promotion_id:promotionId}]);
  await withWorldTransaction(pool.pool,tx=>tx.query(`
   UPDATE ppw_booking_drafts SET status='CANCELLED' WHERE world_id=$1 AND draft_id='predecessor-draft'`,[worldId]));
  const result=await acceptCareerMove(pool.pool,command);
  assert.equal(result.status,"APPLIED");
  assert.equal((await acceptCareerMove(pool.pool,command)).status,"REPLAYED");
  await assert.rejects(readBusinessWorkspace(pool.pool,scope),/access denied/);
  assert.equal((await readBusinessWorkspace(pool.pool,{...scope,promotionId:"next"})).cash,20000);
  await withWorldTransaction(pool.pool,async tx=>{
   const rows=await tx.query<{promotion_id:string;management_mode:string;cash:string}>(`
    SELECT promotion_id,management_mode,cash::text FROM ppw_promotions
    WHERE world_id=$1 ORDER BY promotion_id`,[worldId]);
   assert.deepEqual(rows,[
    {promotion_id:"home",management_mode:"AI",cash:"10000"},
    {promotion_id:"next",management_mode:"HUMAN",cash:"20000"},
    {promotion_id:"owned",management_mode:"AI",cash:"20000"}
   ]);
   const controls=await tx.query<{player_id:string;promotion_id:string}>(`SELECT player_id,promotion_id
    FROM ppw_promotion_controls WHERE world_id=$1 AND active ORDER BY promotion_id`,[worldId]);
   assert.deepEqual(controls,[{player_id:playerId,promotion_id:"next"},{player_id:rival,promotion_id:"owned"}]);
   const [original]=await tx.query<{promotion_id:string;status:string}>(`SELECT promotion_id,status
    FROM ppw_contracts WHERE (world_id,contract_id)=($1,'future')`,[worldId]);
   assert.deepEqual(original,{promotion_id:"next",status:"SIGNED"});
  });
 }finally{await pool.close();}
});
