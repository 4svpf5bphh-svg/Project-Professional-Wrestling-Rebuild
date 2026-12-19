import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {saveAnnualPremiumPlan} from "../src/db/annual-premium-calendar.js";
import {readPromotionCalendar} from "../src/db/calendar-workspace.js";
import {readPlayerWorldOverview} from "../src/db/player-world-overview.js";
import {lateOwnPpvWindow,validateLateOwnPpv} from "../src/domain/annual-premium-plan.js";
const url=process.env.PPW_NEON_TEST_URL;

test("late own PPV window is the second half of the year with four weeks' notice",()=>{
 assert.deepEqual(lateOwnPpvWindow(10),{from:27,to:52});
 assert.deepEqual(lateOwnPpvWindow(30),{from:34,to:52});
 assert.equal(lateOwnPpvWindow(49),null);
 assert.throws(()=>validateLateOwnPpv({currentWeek:10,events:[{seriesId:"s",week:20}]}),/27 to 52/);
 assert.throws(()=>validateLateOwnPpv({currentWeek:10,events:[{seriesId:"s",week:30},{seriesId:"s",week:40}]}),/one PPV/);
 assert.doesNotThrow(()=>validateLateOwnPpv({currentWeek:40,events:[{seriesId:"s",week:30}],existing:[{seriesId:"s",week:30}]}));
});

test("a season that began without a plan allows one own PPV in its second half",{
 skip:!url?"Disposable PostgreSQL required":false
},async()=>{
 const db=postgresPool(url!,3),u=randomUUID();
 const worldId="late-ppv-"+u,promotionId="indie",playerId="owner-"+u;
 const scope={worldId,promotionId,playerId};
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Late PPV",seed:31,rulesetVersion:"test"});
   await tx.query(`INSERT INTO ppw_markets(world_id,market_id,name,audience_potential,wrestling_interest,spending_index)
     VALUES($1,'home','Home',80,70,90)`,[worldId]);
   await addPromotion(tx,worldId,{id:promotionId,name:"CWA",tier:"LOCAL"});
   await tx.query("UPDATE ppw_promotions SET home_market_id='home' WHERE world_id=$1",[worldId]);
   await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[playerId]);
   await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[worldId,playerId]);
   await tx.query("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id) VALUES($1,$2,'indie')",[worldId,playerId]);
   await tx.query("UPDATE ppw_worlds SET week=10 WHERE world_id=$1",[worldId]);
  });
  const before=await readPromotionCalendar(db.pool,scope);
  assert.equal(before.annual?.years[0]?.confirmed,false);
  const seriesId=before.series.find(s=>s.eventType==="MAJOR")!.seriesId;
  const revision=Number(before.worldRevision);
  await assert.rejects(saveAnnualPremiumPlan(db.pool,{...scope,requestId:"too-early",expectedRevision:revision,
   year:1,events:[{seriesId,week:20}]}),/27 to 52/);
  await assert.rejects(saveAnnualPremiumPlan(db.pool,{...scope,requestId:"two",expectedRevision:revision,
   year:1,events:[{seriesId,week:30},{seriesId,week:44}]}),/one PPV/);
  const added=await saveAnnualPremiumPlan(db.pool,{...scope,requestId:"own-ppv",expectedRevision:revision,
   year:1,events:[{seriesId,week:30,name:"CWA Homecoming"}]});
  assert.equal(added.status,"APPLIED");
  const after=await readPromotionCalendar(db.pool,scope);
  const year=after.annual!.years[0]! as typeof after.annual extends infer A?A extends {years:(infer Y)[]}?Y&{late?:boolean}:never:never;
  assert.equal(year.confirmed,true);
  assert.equal(year.late,true);
  assert.deepEqual(year.events,[{seriesId,week:30,name:"CWA Homecoming"}]);
  await assert.rejects(saveAnnualPremiumPlan(db.pool,{...scope,requestId:"second",expectedRevision:Number(after.worldRevision),
   year:1,events:[{seriesId,week:30,name:"CWA Homecoming"},{seriesId,week:44}]}),/one PPV/);
  // MPR11.9 build-up: Home names the PPV only from four weeks out.
  assert.equal((await readPlayerWorldOverview(db.pool,worldId,playerId))?.promotion?.nextPpv,null);
  await withWorldTransaction(db.pool,tx=>tx.query("UPDATE ppw_worlds SET week=26 WHERE world_id=$1",[worldId]));
  assert.deepEqual((await readPlayerWorldOverview(db.pool,worldId,playerId))?.promotion?.nextPpv,
   {name:"CWA Homecoming",year:1,week:30});
  await withWorldTransaction(db.pool,tx=>tx.query("UPDATE ppw_worlds SET week=31 WHERE world_id=$1",[worldId]));
  assert.equal((await readPlayerWorldOverview(db.pool,worldId,playerId))?.promotion?.nextPpv,null);
 }finally{await db.close();}
});
