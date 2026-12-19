import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {originalGenesisFixture} from "./fixtures/original-genesis.js";
import {importOriginalGenesis} from "../src/db/import-original-genesis.js";
import {joinWorld} from "../src/db/membership-operations.js";
import {submitPromotionClaim} from "../src/db/promotion-commands.js";
import {readKayfabeWorkspace,claimKayfabeWeek} from "../src/db/kayfabe-points.js";

const url=process.env.PPW_NEON_TEST_URL;
// MPR11.8: an alternate-week show reward is never lost by advancing past it.
// Requires migration 0259 (several grants may share a credited_on date).
test("certified show rewards accrue until claimed and one daily claim collects them all",{
 skip:!url?"No disposable PostgreSQL":false
},async()=>{
 const world="kpb-"+randomUUID(),a="kpb-a-"+randomUUID();
 const db=postgresPool(url!,3);
 try{
  await importOriginalGenesis(db.pool,originalGenesisFixture(world,72));
  assert.equal((await joinWorld(db.pool,{worldId:world,playerId:a,
   requestId:"kpb-a-join",expectedRevision:0})).status,"APPLIED");
  assert.equal((await submitPromotionClaim(db.pool,{worldId:world,playerId:a,
   promotionId:"promotion-0",requestId:"kpb-a-claim",expectedRevision:1})).status,"APPLIED");
  const aa={worldId:world,promotionId:"promotion-0",playerId:a};
  await withWorldTransaction(db.pool,async tx=>{
   for(const week of [1,2,3])
    await tx.query("INSERT INTO ppw_world_news_weeks(world_id,year,week) VALUES($1,1,$2)",[world,week]);
   for(const week of [1,3])
    await tx.query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,
      year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
      VALUES($1,'promotion-0',$2,1,$3,$4,80,'{}'::jsonb,repeat(md5($2),2))`,
     [world,"kpb-show-"+week,week,"kpb-resolution-"+week]);
  });
  const before=await readKayfabeWorkspace(db.pool,aa);
  assert.equal(before.claim?.week,3,"latest waiting show is reported");
  assert.equal(before.claim?.waiting,2,"a forgotten alternate-week reward accrues");
  assert.equal(before.claim?.eligible,true);
  const first=await claimKayfabeWeek(db.pool,aa);
  assert.equal(first.awarded,200,"one claim collects every waiting show");
  assert.equal(first.shows,2);assert.equal(first.week,3);
  assert.equal((await claimKayfabeWeek(db.pool,aa)).awarded,0);
  // A further certified show the same UTC day waits until tomorrow.
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("INSERT INTO ppw_world_news_weeks(world_id,year,week) VALUES($1,1,4)",[world]);
   await tx.query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,
     year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
     VALUES($1,'promotion-0','kpb-show-4',1,4,'kpb-resolution-4',80,'{}'::jsonb,repeat(md5('kpb-show-4'),2))`,[world]);
  });
  const capped=await claimKayfabeWeek(db.pool,aa);
  assert.equal(capped.awarded,0);assert.equal(capped.shows,1);
  const waiting=await readKayfabeWorkspace(db.pool,aa);
  assert.equal(waiting.claim?.waiting,1);assert.equal(waiting.claim?.dailyCapReached,true);
  assert.equal(waiting.claim?.eligible,false);
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`UPDATE ppw_kp_week_grants SET credited_on=credited_on-1 WHERE player_id=$1`,[a]);
  });
  const second=await claimKayfabeWeek(db.pool,aa);
  assert.equal(second.awarded,100);assert.equal(second.week,4);
  const done=await readKayfabeWorkspace(db.pool,aa);
  assert.equal(done.balance,300);assert.equal(done.claim?.waiting,0);assert.equal(done.claim?.eligible,false);
 }finally{await db.close();}
});
