import assert from "node:assert/strict";
import test from "node:test";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {setStaffContinuityAsActor} from "../src/api/world-service.js";
import {lockWorldWeek,beginWorldResolution} from "../src/db/world-lock.js";
import {recordWeekContinuity} from "../src/db/week-continuity.js";
import {finalizePreparedWorldShows} from "../src/db/finalize-prepared-shows.js";
import {generateWeekStaffFallbackCards} from "../src/db/generate-staff-fallback-cards.js";

const url=process.env.PPW_NEON_TEST_URL;
test("a missing show nobody can stage goes dark once, whatever the manager's old cover settings, and other cards stay put",
 {skip:!url?"No disposable PostgreSQL":false},async()=>{
  const db=postgresPool(url!,4),id=randomUUID(),worldId="staff-card-"+id;
  const promotions=["delegated-"+id,"no-consent-"+id,"ai-"+id,"insufficient-"+id];
  const players=["owner-"+id,"other-"+id,"lowroster-"+id];
  const people=["a-"+id,"b-"+id,"c-"+id];
  const contracts=people.map((_,i)=>"c-"+i+"-"+id);
  const run=(requestId:string,expectedRevision:number)=>
    generateWeekStaffFallbackCards(db.pool,{worldId,requestId,expectedRevision});
  try{
    await withWorldTransaction(db.pool,async tx=>{
      await createWorld(tx,{id:worldId,name:"Staff Emergency",seed:912,rulesetVersion:"test"});
      for(let i=0;i<4;i++)
        await addPromotion(tx,worldId,{id:promotions[i]!,name:"Promotion "+i,tier:"LOCAL"});
      for(let i=0;i<3;i++){
        await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[players[i]!]);
        await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",
          [worldId,players[i]!]);
        const controlled=[0,1,3][i]!;
        await tx.query("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id) VALUES($1,$2,$3)",
          [worldId,players[i]!,promotions[controlled]!]);
      }
      await tx.query("UPDATE ppw_promotions SET management_mode='AI' WHERE world_id=$1 AND promotion_id=$2",
        [worldId,promotions[2]!]);
      await tx.query("INSERT INTO ppw_venues(world_id,venue_id,name) VALUES($1,'main','Main'),($1,'spare','Spare')",
        [worldId]);
      for(let i=0;i<3;i++){
        await tx.query("INSERT INTO ppw_people(world_id,person_id,name,booking_division) VALUES($1,$2,$3,$4)",
          [worldId,people[i]!,"Talent "+i,i===2?"WOMEN":"MEN"]);
        await tx.query(
          `INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,family,status,remaining_dates,expires_week_index)
            VALUES($1,$2,$3,$4,'LIMITED_NON_EXCLUSIVE','SIGNED',2,52)`,
          [worldId,contracts[i]!,people[i]!,promotions[i===2?3:0]!],
        );
      }
      await tx.query(
        "INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,show_day,venue_id) VALUES($1,$2,$3,1,1,'SUBMITTED',3,'main')",
        [worldId,"ai-show-"+id,promotions[2]!],
      );
      await tx.query(
        "INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload) VALUES($1,$2,'promo',0,'SEGMENT',$3::jsonb)",
        [worldId,"ai-show-"+id,JSON.stringify({participants:[],creativeOutcome:"fixed"})],
      );
    });
    for(const [i,revision] of [[0,0],[2,1]] as const){
      const x=await setStaffContinuityAsActor({pool:db.pool,actor:{playerId:players[i]!}},
        {worldId,promotionId:promotions[i===0?0:3]!,allowUnfinishedFallback:true,
          requestId:"delegated-"+i,expectedRevision:revision});
      assert.equal(x.status,"APPLIED");
    }
    await withWorldTransaction(db.pool,tx=>tx.query(
      "UPDATE ppw_worlds SET next_lock_at=clock_timestamp()-interval '1 second' WHERE world_id=$1",
      [worldId],
    ));
    assert.equal((await lockWorldWeek(db.pool,{worldId,requestId:"lock",expectedRevision:2})).status,"APPLIED");
    const snapshot=await recordWeekContinuity(db.pool,{worldId,requestId:"assessment",expectedRevision:3});
    assert.equal(snapshot.status,"APPLIED");
    if(snapshot.status==="APPLIED"){
      assert.equal(snapshot.result.counts.STAFF_FALLBACK_ELIGIBLE,0,"The old emergency cover opt-in no longer matters");
      assert.equal(snapshot.result.counts.PLAYER_ACTION_REQUIRED,3);
      assert.equal(snapshot.result.counts.SUBMITTED_READY,1);
    }
    assert.equal((await finalizePreparedWorldShows(db.pool,
      {worldId,requestId:"prepared",expectedRevision:4})).status,"APPLIED");
    assert.equal((await beginWorldResolution(db.pool,
      {worldId,requestId:"resolution",expectedRevision:5})).status,"APPLIED");
    assert.equal((await run("stale",5)).status,"STALE");
    const result=await run("staff-missing",6);
    assert.equal(result.status,"APPLIED");
    if(result.status!=="APPLIED")throw new Error("Expected staff run");
    // The fixture's venues have no market, so the Right Hand has nowhere to book.
    const human=[promotions[0]!,promotions[1]!,promotions[3]!].sort();
    assert.equal(result.result.generated.length,0);
    assert.deepEqual([...new Set(result.result.unfilled.map(x=>x.promotionId))].sort(),human);
    const dark=()=>withWorldTransaction(db.pool,tx=>tx.query<{promotion_id:string}>(
      "SELECT promotion_id FROM ppw_playtest_dark_weeks WHERE world_id=$1 ORDER BY promotion_id",[worldId]));
    assert.deepEqual((await dark()).map(x=>x.promotion_id),human);
    assert.equal((await run("staff-missing",6)).status,"REPLAYED");
    await assert.rejects(run("new-request",7),/already evaluated/);
    assert.deepEqual((await dark()).map(x=>x.promotion_id),human,"A replay changes nothing");
    const booked=await withWorldTransaction(db.pool,tx=>tx.query<{promotion_id:string;status:string}>(
      "SELECT promotion_id,status FROM ppw_booking_drafts WHERE world_id=$1",[worldId]));
    assert.deepEqual(booked,[{promotion_id:promotions[2],status:"SUBMITTED"}]);
    const dates=await withWorldTransaction(db.pool,tx=>tx.query<{remaining_dates:number}>(
      "SELECT remaining_dates FROM ppw_contracts WHERE world_id=$1 ORDER BY contract_id",[worldId],
    ));
    assert.deepEqual(dates.map(x=>x.remaining_dates),[2,2,2]);
    const resolution=await withWorldTransaction(db.pool,tx=>tx.query<{count:string}>(
      "SELECT count(*)::text AS count FROM ppw_show_resolutions WHERE world_id=$1",[worldId],
    ));
    assert.equal(resolution[0]!.count,"0");
    const ledger=await withWorldTransaction(db.pool,tx=>tx.query<{event_type:string}>(
      `SELECT event_type FROM ppw_ledger_events WHERE world_id=$1
       AND event_type IN ('STAFF_FALLBACK_CARDS_CREATED','UNCOVERED_DARK_WEEK')`,[worldId]));
    assert.equal(ledger.filter(x=>x.event_type==="STAFF_FALLBACK_CARDS_CREATED").length,1);
    assert.ok(ledger.some(x=>x.event_type==="UNCOVERED_DARK_WEEK"));
  }finally{
    await withWorldTransaction(db.pool,async tx=>{
      await tx.query("DELETE FROM ppw_playtest_dark_weeks WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_ledger_events WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_week_staff_fallback_runs WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_week_prepared_finalizations WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_week_continuity_assessments WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_staff_continuity_settings WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_command_receipts WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_booking_drafts WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_contracts WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_people WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_promotion_controls WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_memberships WHERE world_id=$1",[worldId]);
      for(const player of players)await tx.query("DELETE FROM ppw_players WHERE player_id=$1",[player]);
      await tx.query("DELETE FROM ppw_venues WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_promotions WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[worldId]);
    }).finally(()=>db.close());
  }
});
