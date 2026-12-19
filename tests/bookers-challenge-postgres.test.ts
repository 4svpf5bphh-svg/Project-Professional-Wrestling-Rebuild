import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {originalGenesisFixture} from "./fixtures/original-genesis.js";
import {importOriginalGenesis} from "../src/db/import-original-genesis.js";
import {joinWorld} from "../src/db/membership-operations.js";
import {submitPromotionClaim} from "../src/db/promotion-commands.js";
import {readKayfabeWorkspace,readPromoterAchievementWorkspace,claimKayfabeWeek} from "../src/db/kayfabe-points.js";
import {bookersChallenge} from "../src/domain/bookers-challenge.js";

const url=process.env.PPW_NEON_TEST_URL;
test("The Booker's Challenge pays a bonus once from certified results and shows the rival's outcome",{
 skip:!url?"No disposable PostgreSQL":false
},async()=>{
 const world="bc-"+randomUUID(),a="bc-a-"+randomUUID(),b="bc-b-"+randomUUID();
 const db=postgresPool(url!,3);
 try{
  await importOriginalGenesis(db.pool,originalGenesisFixture(world,72));
  await joinWorld(db.pool,{worldId:world,playerId:a,requestId:"bc-a-join",expectedRevision:0});
  await submitPromotionClaim(db.pool,{worldId:world,playerId:a,promotionId:"promotion-0",requestId:"bc-a-claim",expectedRevision:1});
  await joinWorld(db.pool,{worldId:world,playerId:b,requestId:"bc-b-join",expectedRevision:2});
  await submitPromotionClaim(db.pool,{worldId:world,playerId:b,promotionId:"promotion-1",requestId:"bc-b-claim",expectedRevision:3});
  const aa={worldId:world,promotionId:"promotion-0",playerId:a},bb={worldId:world,promotionId:"promotion-1",playerId:b};
  assert.equal(bookersChallenge(1,2).id,"HOT_CROWD");
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("INSERT INTO ppw_world_news_weeks(world_id,year,week) VALUES($1,1,2)",[world]);
   await tx.query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,
     year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
     VALUES($1,'promotion-0','bc-a',1,2,'bc-a-res',82,'{}'::jsonb,repeat(md5('bc-a'),2)),
      ($1,'promotion-1','bc-b',1,2,'bc-b-res',71,'{}'::jsonb,repeat(md5('bc-b'),2))`,[world]);
  });
  const before=await readKayfabeWorkspace(db.pool,bb);
  assert.equal(before.bookersChallenge.last?.title,"Send them home happy");
  assert.equal(before.bookersChallenge.last?.met,false);
  assert.deepEqual(before.bookersChallenge.last?.rivals.map(r=>[r.played,r.met]),[[true,true]]);
  const claimed=await claimKayfabeWeek(db.pool,aa);
  assert.equal(claimed.awarded,150);
  assert.equal((claimed as {challenges?:number}).challenges,1);
  assert.equal((await claimKayfabeWeek(db.pool,bb)).awarded,100,"A missed challenge pays only the show reward");
  const trophies=await readPromoterAchievementWorkspace(db.pool,aa);
  assert.equal(trophies.achievements.find(t=>t.key==="FIRST_CHALLENGE")?.earned,true);
  assert.equal((await readPromoterAchievementWorkspace(db.pool,bb)).achievements.find(t=>t.key==="FIRST_CHALLENGE")?.earned,false);
  const wallet=await readKayfabeWorkspace(db.pool,aa);
  assert.equal(wallet.balance,150);
  assert.equal(wallet.bookersChallenge.last?.met,true);
 }finally{await db.close();}
});
