import assert from "node:assert/strict";
import test from "node:test";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {saveRightHandPreference,readRightHandResults} from "../src/db/right-hand.js";
import {advanceResolvedWorldWeek} from "../src/db/week-advancement.js";

const url=process.env.PPW_NEON_TEST_URL;
test("week cannot advance until each active promotion is resolved and certified; 52-week rollover and retries",
  {skip:!url?"No disposable PostgreSQL":false},async()=>{
  const db=postgresPool(url!,3),id=randomUUID(),worldId="rollover-"+id;
  const promoA="a-"+id,promoB="b-"+id,promoDormant="d-"+id,showA="show-a-"+id,showB="show-b-"+id;
  const playerId="right-hand-"+id;
  const advance=(requestId:string,expectedRevision=0)=>advanceResolvedWorldWeek(db.pool,{worldId,requestId,expectedRevision});
  try {
    await withWorldTransaction(db.pool,async tx=>{
      await createWorld(tx,{id:worldId,name:"Rollover Fixture",seed:1,rulesetVersion:"test"});
      await addPromotion(tx,worldId,{id:promoA,name:"Promotion A",tier:"LOCAL"});
      await addPromotion(tx,worldId,{id:promoB,name:"Promotion B",tier:"LOCAL"});
      await addPromotion(tx,worldId,{id:promoDormant,name:"Dormant",tier:"LOCAL"});
      await tx.query(`UPDATE ppw_promotions SET lifecycle='DORMANT',cash=12345,
       weekly_media_income=999,weekly_sponsor_income=999,weekly_fixed_overhead=10
       WHERE world_id=$1 AND promotion_id=$2`,[worldId,promoDormant]);
      await tx.query(`UPDATE ppw_promotions SET
       weekly_media_income=CASE WHEN promotion_id=$2 THEN 1000 ELSE 400 END,
       weekly_sponsor_income=CASE WHEN promotion_id=$2 THEN 300 ELSE 100 END,
       weekly_fixed_overhead=CASE WHEN promotion_id=$2 THEN 100 ELSE 700 END
       WHERE world_id=$1`,[worldId,promoA]);

      // Current-week cash movements before rollover have ALREADY debited
      // promotion cash. The finance rollup must include them without paying
      // twice: booking appearance, signing bonus and date addendum.
      await tx.query(`UPDATE ppw_promotions SET
       cash=CASE WHEN promotion_id=$2 THEN -125 WHEN promotion_id=$3 THEN 4975 ELSE cash END,
       financial_distress='HEALTHY',last_weekly_net=0
       WHERE world_id=$1 AND promotion_id=ANY($4::text[])`,
       [worldId,promoA,promoB,[promoA,promoB]]);
      await tx.query(`INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
       VALUES
        ($1,1,52,'CONTRACT_SIGNED',
          jsonb_build_object('promotionId',$2::text,'signingBonus',50)),
        ($1,1,52,'CONTRACT_APPEARANCE_FEES',
          jsonb_build_object('promotionId',$2::text,'amount',75)),
        ($1,1,52,'CONTRACT_EXTRA_DATES_ACCEPTED',
          jsonb_build_object('promotionId',$3::text,'additionalPayment',25))`,
       [worldId,promoA,promoB]);
      await tx.query("INSERT INTO ppw_people(world_id,person_id,name) VALUES($1,'renewing','R'),($1,'expiring','E')",[worldId]);
      await tx.query(`INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,
       family,status,remaining_dates,start_week_index,expires_week_index,date_entitlement,
       weekly_guarantee,appearance_fee,role_expectation,creative_control)
       VALUES($1,'renew-contract','renewing',$2,'LIMITED_NON_EXCLUSIVE','SIGNED',0,0,51,2,100,10,'REGULAR','NONE'),
        ($1,'expire-contract','expiring',$3,'EXCLUSIVE','SIGNED',NULL,0,51,52,200,0,'MAIN_EVENT','NONE')`,
       [worldId,promoA,promoB]);
      await tx.query(`INSERT INTO ppw_contract_renewal_proposals(world_id,proposal_id,
       contract_id,promotion_id,person_id,status,created_week_index,proposed_terms)

       VALUES($1,'renewal','renew-contract',$2,'renewing','ACCEPTED',48,$3::jsonb),
        ($1,'renewal-inverse','expire-contract',$4,'expiring','ACCEPTED',48,$5::jsonb)`,
       [worldId,promoA,JSON.stringify({family:"EXCLUSIVE",termWeeks:13,
        dateEntitlement:13,weeklyGuarantee:250,appearanceFee:0,roleExpectation:"REGULAR",
        creativeControl:"NONE",signingBonus:0}),promoB,
        JSON.stringify({family:"LIMITED_NON_EXCLUSIVE",termWeeks:13,
         dateEntitlement:5,weeklyGuarantee:500,appearanceFee:125,
         roleExpectation:"MAIN_EVENT",creativeControl:"NONE",signingBonus:0})]);
      await tx.query("INSERT INTO ppw_venues(world_id,venue_id,name) VALUES($1,'arena-a','A'),($1,'arena-b','B')",[worldId]);
      // This fixture tests advancement, not certification production.
      await tx.query("INSERT INTO ppw_week_resource_clearances(world_id,year,week,eligible_promotions,inspected_slots,command_request_id) VALUES($1,1,52,2,2,'fixture-clear')",[worldId]);
      await tx.query(`UPDATE ppw_worlds SET phase='RESOLVING',year=1,week=52,day=7,
        next_lock_at=clock_timestamp()-interval '1 minute' WHERE world_id=$1`,[worldId]);
      await tx.query(
        "INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,show_day,venue_id) VALUES($1,$2,$3,1,52,'SUBMITTED',1,'arena-a'),($1,$4,$5,1,52,'SUBMITTED',2,'arena-b')",
        [worldId,showA,promoA,showB,promoB],
      );
      await tx.query(
        "INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload) VALUES($1,$2,'slot-a',0,'SEGMENT',$4::jsonb),($1,$3,'slot-b',0,'SEGMENT',$4::jsonb)",
        [worldId,showA,showB,JSON.stringify({participants:[]})],
      );
      await tx.query(
        `INSERT INTO ppw_show_resolutions(world_id,show_id,promotion_id,resolved_week_index,command_request_id,performers_count,dates_charged)
         VALUES($1,$2,$3,51,$4,2,1)`,
        [worldId,showA,promoA,"resolution-a-"+id],
      );
    });
    await assert.rejects(advance("incomplete"),/active promotions need resolved shows/);
    await withWorldTransaction(db.pool,tx=>tx.query(
      `INSERT INTO ppw_show_resolutions(world_id,show_id,promotion_id,resolved_week_index,command_request_id,performers_count,dates_charged)
       VALUES($1,$2,$3,51,$4,2,1)`,
      [worldId,showB,promoB,"resolution-b-"+id],
    ));
    await assert.rejects(advance("no-seal"),/no valid resolution certification/);
    await withWorldTransaction(db.pool,tx=>tx.query(
      "INSERT INTO ppw_week_resolution_seals(world_id,year,week,certified_promotions) VALUES($1,1,52,1)",
      [worldId],
    ));
    await assert.rejects(advance("wrong-seal"),/no valid resolution certification/);
    await withWorldTransaction(db.pool,tx=>tx.query(
      "UPDATE ppw_week_resolution_seals SET certified_promotions=2 WHERE world_id=$1",[worldId],
    ));
    await withWorldTransaction(db.pool,tx=>tx.query(
      "INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest) VALUES ($1,$2,$3,1,52,$4,70,'{}'::jsonb,repeat('a',64)),($1,$5,$6,1,52,$7,70,'{}'::jsonb,repeat('b',64))",
      [worldId,promoA,showA,"fixture-a-"+id,promoB,showB,"fixture-b-"+id],
    ));
    await withWorldTransaction(db.pool,tx=>tx.query(
      "UPDATE ppw_booking_drafts SET show_day=1,venue_id='arena-a' WHERE world_id=$1 AND draft_id=$2",[worldId,showB],
    ));
    await assert.rejects(advance("stale-seal-conflict"),/unresolved schedule conflicts/);
    await withWorldTransaction(db.pool,tx=>tx.query(
      "UPDATE ppw_booking_drafts SET show_day=2,venue_id='arena-b' WHERE world_id=$1 AND draft_id=$2",[worldId,showB],
    ));
    const old=await withWorldTransaction(db.pool,tx=>tx.query<{next_lock_at:Date}>(
      "SELECT next_lock_at FROM ppw_worlds WHERE world_id=$1",[worldId],
    ));
    await withWorldTransaction(db.pool,async tx=>{
     await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[playerId]);
     await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[worldId,playerId]);
     await tx.query("INSERT INTO ppw_promotion_controls(world_id,promotion_id,player_id,active) VALUES($1,$2,$3,true)",[worldId,promoA,playerId]);
    });
    await saveRightHandPreference(db.pool,{worldId,promotionId:promoA,playerId},{character:"SYBLE",editorialOptIn:true});
    const request="finish-"+id;
    const competing="competing-"+id;
    const outcomes=await Promise.all([advance(request),advance(competing)]);
    assert.equal(outcomes.filter(r=>r.status==="APPLIED").length,1);
    assert.equal(outcomes.filter(r=>r.status==="STALE").length,1);
    const winner=outcomes[0]!.status==="APPLIED"?request:competing;
    const applied=outcomes.find(r=>r.status==="APPLIED")!;
    assert.deepEqual(applied.status==="APPLIED"?applied.result:null,{
      completedYear:1,completedWeek:52,nextYear:2,nextWeek:1,resolvedPromotions:2,
    });
    assert.equal((await advance(winner)).status,"REPLAYED");
    const packet=await readRightHandResults(db.pool,{worldId,promotionId:promoA,playerId},showA);
    assert.equal(packet?.weekIndex,52);
    assert.equal(packet?.character,"SYBLE");
    assert.equal(packet?.items[0]?.id,showA);
    assert.equal(await readRightHandResults(db.pool,{worldId,promotionId:promoA,playerId},showB),null);
    await assert.rejects(advance("extra",1),/World is not resolving/);
    const state=await withWorldTransaction(db.pool,tx=>tx.query<{
      year:number;week:number;day:number;phase:string;revision:string;
      next_lock_at:Date;
    }>("SELECT year,week,day,phase,revision,next_lock_at FROM ppw_worlds WHERE world_id=$1",[worldId]));
    assert.equal(state[0]!.year,2);
    assert.equal(state[0]!.week,1);
    assert.equal(state[0]!.day,1);
    assert.equal(state[0]!.phase,"OPEN");
    assert.equal(Number(state[0]!.revision),1);
    assert.equal(state[0]!.next_lock_at.getTime()-old[0]!.next_lock_at.getTime(),86400000);
    const ledger=await withWorldTransaction(db.pool,tx=>tx.query<{event_type:string;year:number;week:number}>(
      "SELECT event_type,year,week FROM ppw_ledger_events WHERE world_id=$1",[worldId],
    ));
    assert.deepEqual(ledger.map(r=>r.event_type).sort(),
      ["CONTRACT_APPEARANCE_FEES","CONTRACT_EXTRA_DATES_ACCEPTED",
       "CONTRACT_GUARANTEE_PAID","CONTRACT_GUARANTEE_PAID","CONTRACT_SIGNED",
       "FINANCIAL_DISTRESS_CHANGED",
       "PROMOTION_RECURRING_FINANCES","PROMOTION_RECURRING_FINANCES",
       "WORLD_WEEK_COMPLETED"]);
    assert.ok(ledger.every(r=>r.year===1&&r.week===52));
    const finance=await withWorldTransaction(db.pool,async tx=>{
      const rows=await tx.query<{promotion_id:string;cash:string;last_weekly_net:string|null;
       runway_weeks:number|null;financial_distress:string|null}>(
        "SELECT promotion_id,cash,last_weekly_net,runway_weeks,financial_distress FROM ppw_promotions WHERE world_id=$1 ORDER BY promotion_id",[worldId]);
      const contracts=await tx.query<{contract_id:string;status:string;family:string;start_week_index:number;
       expires_week_index:number;remaining_dates:number|null;weekly_guarantee:string;
       date_entitlement:number;appearance_fee:string}>(
        "SELECT contract_id,status,family,start_week_index,expires_week_index,remaining_dates,weekly_guarantee,date_entitlement,appearance_fee FROM ppw_contracts WHERE world_id=$1 ORDER BY contract_id",[worldId]);
      const status=await tx.query<{status:string}>(
        "SELECT status FROM ppw_contract_renewal_proposals WHERE world_id=$1",[worldId]);
      return {rows,contracts,status};
    });
    assert.equal(Number(finance.rows.find(r=>r.promotion_id===promoA)!.cash),975);
    assert.equal(Number(finance.rows.find(r=>r.promotion_id===promoB)!.cash),4575);
    assert.equal(Number(finance.rows.find(r=>r.promotion_id===promoDormant)!.cash),12345);
    const a=finance.rows.find(r=>r.promotion_id===promoA)!;
    const b=finance.rows.find(r=>r.promotion_id===promoB)!;
    const inactive=finance.rows.find(r=>r.promotion_id===promoDormant)!;
    assert.equal(Number(a.last_weekly_net),975);
    assert.equal(a.runway_weeks,null);
    assert.equal(a.financial_distress,"HEALTHY");
    assert.equal(Number(b.last_weekly_net),-425);
    assert.equal(b.runway_weeks,10.8);
    assert.equal(b.financial_distress,"WATCH");
    assert.equal(inactive.last_weekly_net,null);
    assert.equal(inactive.financial_distress,null);
    // Both directions must activate only after the paid old term. Neither
    // family was changed before this full, certified World advancement.
    const formerlyExclusive=finance.contracts.find(c=>c.contract_id==="expire-contract")!;
    assert.equal(formerlyExclusive.status,"SIGNED");
    assert.equal(formerlyExclusive.family,"LIMITED_NON_EXCLUSIVE");
    assert.equal(formerlyExclusive.start_week_index,52);
    assert.equal(formerlyExclusive.expires_week_index,64);
    assert.equal(formerlyExclusive.remaining_dates,5);
    assert.equal(formerlyExclusive.date_entitlement,5);
    assert.equal(Number(formerlyExclusive.weekly_guarantee),500);
    assert.equal(Number(formerlyExclusive.appearance_fee),125);
    const formerlyLimited=finance.contracts.find(c=>c.contract_id==="renew-contract")!;
    assert.equal(formerlyLimited.status,"SIGNED");
    assert.equal(formerlyLimited.family,"EXCLUSIVE");
    assert.equal(formerlyLimited.start_week_index,52);
    assert.equal(formerlyLimited.expires_week_index,64);
    assert.equal(formerlyLimited.remaining_dates,null);
    assert.equal(formerlyLimited.date_entitlement,13);
    assert.equal(Number(formerlyLimited.weekly_guarantee),250);
    assert.equal(Number(formerlyLimited.appearance_fee),0);
    assert.deepEqual(finance.status.map(r=>r.status),["ACTIVATED","ACTIVATED"]);
  } finally {
    await withWorldTransaction(db.pool,async tx=>{
      await tx.query("DELETE FROM ppw_ledger_events WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_week_resolution_seals WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_week_resource_clearances WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_completed_shows WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_show_resolutions WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_command_receipts WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_booking_drafts WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_venues WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_contract_renewal_proposals WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_contracts WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_promotion_talent_trust WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_promotion_survival WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_people WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_promotion_controls WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_memberships WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_players WHERE player_id=$1",[playerId]);
      await tx.query("DELETE FROM ppw_promotions WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[worldId]);
    }).finally(()=>db.close());
  }
});

test("overdue next deadline blocks reopening; prior data is retained",
  {skip:!url?"No disposable PostgreSQL":false},async()=>{
  const db=postgresPool(url!,3),worldId="overdue-"+randomUUID(),promo="active";
  try {
    await withWorldTransaction(db.pool,async tx=>{
      await createWorld(tx,{id:worldId,name:"Overdue Fixture",seed:2,rulesetVersion:"test"});
      await addPromotion(tx,worldId,{id:promo,name:"Active",tier:"LOCAL"});
      await tx.query("INSERT INTO ppw_venues(world_id,venue_id,name) VALUES($1,'overdue-arena','Overdue')",[worldId]);
      await tx.query("INSERT INTO ppw_week_resource_clearances(world_id,year,week,eligible_promotions,inspected_slots,command_request_id) VALUES($1,1,1,1,1,'overdue-fixture-clear')",[worldId]);
      await tx.query("UPDATE ppw_worlds SET phase='RESOLVING',next_lock_at=clock_timestamp()-interval '2 days' WHERE world_id=$1",[worldId]);
      await tx.query("INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,show_day,venue_id) VALUES($1,'show-overdue',$2,1,1,'SUBMITTED',1,'overdue-arena')",[worldId,promo]);
      await tx.query("INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload) VALUES($1,'show-overdue','overdue-slot',0,'SEGMENT',$2::jsonb)",[worldId,JSON.stringify({participants:[]})]);
      await tx.query(
        `INSERT INTO ppw_show_resolutions(world_id,show_id,promotion_id,resolved_week_index,command_request_id,performers_count,dates_charged)
         VALUES($1,'show-overdue',$2,0,'overdue-resolve',0,0)`,
        [worldId,promo],
      );
      await tx.query("INSERT INTO ppw_week_resolution_seals(world_id,year,week,certified_promotions) VALUES($1,1,1,1)",[worldId]);
      await tx.query("INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest) VALUES($1,$2,'show-overdue',1,1,'fixture-overdue',70,'{}'::jsonb,repeat('c',64))",[worldId,promo]);
    });
    await assert.rejects(advanceResolvedWorldWeek(db.pool,{worldId,requestId:"overdue",expectedRevision:0}),/recovery required/);
    const state=await withWorldTransaction(db.pool,tx=>tx.query<{phase:string;revision:string;week:number}>(
      "SELECT phase,revision,week FROM ppw_worlds WHERE world_id=$1",[worldId],
    ));
    assert.equal(state[0]!.phase,"RESOLVING");
    assert.equal(Number(state[0]!.revision),0);
    assert.equal(state[0]!.week,1);
    // Recovery is restricted to explicit Admin action, never normal rollover.
    const manual=await advanceResolvedWorldWeek(db.pool,{
      worldId,requestId:"operator-resume",expectedRevision:0,manualRecovery:true
    });
    assert.equal(manual.status,"APPLIED");
    const recovered=await withWorldTransaction(db.pool,tx=>tx.query<{
      year:number;week:number;phase:string;secs:number
    }>(`SELECT year,week,phase,
      EXTRACT(EPOCH FROM next_lock_at-clock_timestamp())::integer AS secs
      FROM ppw_worlds WHERE world_id=$1`,[worldId]));
    assert.equal(recovered[0]?.year,1);
    assert.equal(recovered[0]?.week,2);
    assert.equal(recovered[0]?.phase,"OPEN");
    // The explicit manual rollover uses the long solo playtest window.
    assert.ok((recovered[0]?.secs??0)>4*365*24*3600);
    assert.ok((recovered[0]?.secs??0)<6*365*24*3600);
    assert.equal((await advanceResolvedWorldWeek(db.pool,{
      worldId,requestId:"operator-resume",expectedRevision:0,manualRecovery:true
    })).status,"REPLAYED");
  } finally {
    await withWorldTransaction(db.pool,async tx=>{
      await tx.query("DELETE FROM ppw_ledger_events WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_week_resolution_seals WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_week_resource_clearances WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_completed_shows WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_show_resolutions WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_command_receipts WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_booking_drafts WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_venues WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_promotions WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[worldId]);
    }).finally(()=>db.close());
  }
});
