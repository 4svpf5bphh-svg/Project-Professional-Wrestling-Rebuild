import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {applyApprovedSeriesContentMapping,rollbackSeriesContentMapping} from "../src/db/universe-content-mapping.js";

const connectionString=process.env.PPW_NEON_TEST_URL;

test("MPR10 A1 PostgreSQL: gated series content mapping preserves user names, booked drafts, completed history, cadence and finances and rolls back cleanly",{skip:!connectionString},async()=>{
 const db=postgresPool(connectionString!);
 const pool=db.pool;
 const worldId="mpr10-content-"+randomUUID();
 try{
  await withWorldTransaction(pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"MPR10 Content World",seed:101,rulesetVersion:"sim0.0.14"});
   await tx.query(`INSERT INTO ppw_markets(world_id,market_id,name,audience_potential,wrestling_interest,spending_index) VALUES($1,'m1','East Territory',70,70,100)`,[worldId]);
   await tx.query(`INSERT INTO ppw_venues(world_id,venue_id,name,market_id,capacity,weekly_hire_cost,prestige,production_suitability) VALUES($1,'v1','Arena One','m1',5000,15000,60,70)`,[worldId]);
   await addPromotion(tx,worldId,{id:"promotion-003",name:"NJPW",tier:"NATIONAL"});
   await tx.query(`UPDATE ppw_promotions SET cash=25000000 WHERE world_id=$1 AND promotion_id='promotion-003'`,[worldId]);
   await addPromotion(tx,worldId,{id:"promotion-009",name:"Northstar Pro",tier:"INDEPENDENT"});
   await tx.query(`INSERT INTO ppw_players(player_id) VALUES('player-1') ON CONFLICT DO NOTHING`,[]);
   await tx.query(`INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,'player-1','ACTIVE')`,[worldId]);
   await tx.query(`INSERT INTO ppw_promotion_controls(world_id,promotion_id,player_id,active) VALUES($1,'promotion-009','player-1',true)`,[worldId]);

   // Seed AI generic series (NJPW) + human-customized series (Northstar Pro renamed by player)
   await tx.query(`
    INSERT INTO ppw_show_series(world_id,promotion_id,series_id,name,role,event_type,cadence_weeks,anchor_week,importance,active)
    VALUES
     ($1,'promotion-003','calendar-default-flagship','NJPW Road Series','FLAGSHIP','REGULAR',1,0,68,true),
     ($1,'promotion-003','calendar-default-special','NJPW Major Event','SPECIAL','MAJOR',52,3,87,true),
     ($1,'promotion-003','calendar-default-crown','Wrestle Kingdom','PREMIUM','MAJOR',52,13,99,true),
     ($1,'promotion-009','calendar-default-flagship','CWA Ascension','FLAGSHIP','REGULAR',2,0,58,true),
     ($1,'promotion-009','calendar-default-premium','Northstar Pro Premium','PREMIUM','MAJOR',26,24,85,true)`,
    [worldId]);

   // Existing booked draft & historical completed show must stay completely immutable
   await tx.query(`
    INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,booking_class,event_type,show_series_id,show_name,show_day,market_id,venue_id,ticket_strategy)
    VALUES($1,'draft-njpw-1','promotion-003',1,4,'SUBMITTED','PREMIUM','MAJOR','calendar-default-special','NJPW Major Event',6,'m1','v1','STANDARD')`,
    [worldId]);
   await tx.query(`
    INSERT INTO ppw_completed_shows(world_id,show_id,promotion_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
    VALUES($1,'draft-njpw-1','promotion-003',1,4,'res-1',84,'{"showName":"NJPW Major Event"}'::jsonb,repeat('a',64))`,
    [worldId]);
  });

  // 1. Live gate blocks unapproved execution
  await assert.rejects(
   applyApprovedSeriesContentMapping(pool,{worldId,approved:false}),
   /explicit owner approval/i
  );
  await assert.rejects(
   applyApprovedSeriesContentMapping(pool,{worldId,approved:true}),
   /gated off pending owner approval/i
  );

  // 2. Dry-run previews only generic AI series, leaving human promotion & non-generic rows untouched
  const dry=await applyApprovedSeriesContentMapping(pool,{worldId,approved:false,dryRun:true});
  assert.equal(dry.applied,false);
  assert.equal(dry.planned.length,1);
  assert.equal(dry.planned[0]!.promotionId,"promotion-003");
  assert.equal(dry.planned[0]!.proposedName,"Dominion");
  const humanOptIn=await applyApprovedSeriesContentMapping(pool,{
   worldId,approved:false,dryRun:true,promotionIds:["promotion-009"]
  });
  assert.deepEqual(humanOptIn.planned,[]);

  // 3. Approved test-override apply updates only ppw_show_series.name
  const applied=await applyApprovedSeriesContentMapping(pool,{
   worldId,approved:true,allowTestOverride:true
  });
  assert.equal(applied.applied,true);
  assert.equal(applied.updatedCount,1);

  const after=await withWorldTransaction(pool,async tx=>{
   const series=await tx.query<{promotion_id:string;series_id:string;name:string;cadence_weeks:number;anchor_week:number}>(
    `SELECT promotion_id,series_id,name,cadence_weeks,anchor_week
     FROM ppw_show_series WHERE world_id=$1 ORDER BY promotion_id,series_id`,[worldId]);
   const draft=await tx.query<{show_name:string}>(
    `SELECT show_name FROM ppw_booking_drafts WHERE world_id=$1 AND draft_id='draft-njpw-1'`,[worldId]);
   const history=await tx.query<{receipt_json:{showName:string}}>(
    `SELECT receipt_json FROM ppw_completed_shows WHERE world_id=$1 AND show_id='draft-njpw-1'`,[worldId]);
   const cash=await tx.query<{cash:string}>(
    `SELECT cash::text FROM ppw_promotions WHERE world_id=$1 AND promotion_id='promotion-003'`,[worldId]);
   return {series,draft:draft[0]!,history:history[0]!,cash:cash[0]!.cash};
  });

  const njpwSpecial=after.series.find(r=>r.promotion_id==="promotion-003"&&r.series_id==="calendar-default-special")!;
  assert.equal(njpwSpecial.name,"Dominion");
  assert.equal(njpwSpecial.cadence_weeks,52,"Cadence must be untouched");
  assert.equal(njpwSpecial.anchor_week,3,"Anchor week must be untouched");
  // Human-controlled promotion untouched by default
  assert.equal(after.series.find(r=>r.promotion_id==="promotion-009"&&r.series_id==="calendar-default-flagship")!.name,"CWA Ascension");
  assert.equal(after.series.find(r=>r.promotion_id==="promotion-009"&&r.series_id==="calendar-default-premium")!.name,"Northstar Pro Premium");
  // Immutable booked draft, historical receipt, and finances
  assert.equal(after.draft.show_name,"NJPW Major Event");
  assert.equal(after.history.receipt_json.showName,"NJPW Major Event");
  assert.equal(after.cash,"25000000");

  // 4. Exact rollback restores original generic name
  const reverted=await rollbackSeriesContentMapping(pool,{worldId,plan:applied.planned});
  assert.equal(reverted.revertedCount,1);
  const restored=await withWorldTransaction(pool,async tx=>
   tx.query<{name:string}>(
    `SELECT name FROM ppw_show_series WHERE world_id=$1 AND promotion_id='promotion-003' AND series_id='calendar-default-special'`,
    [worldId]));
  assert.equal(restored[0]!.name,"NJPW Major Event");
 }finally{
  await withWorldTransaction(pool,async tx=>{
   await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[worldId]);
  }).catch(()=>{});
  await db.close();
 }
});
