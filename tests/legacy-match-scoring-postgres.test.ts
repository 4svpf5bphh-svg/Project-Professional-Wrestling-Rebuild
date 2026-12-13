import assert from "node:assert/strict";
import test from "node:test";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {previewArchivedShowMatchScores} from "../src/db/legacy-match-scoring.js";
import {NO_WINNER_MATCH_FINISHES} from "../src/simulation/legacy/match-finishes.js";
import {deriveArchivedMatchEvidence} from "../src/simulation/derive-archived-match-evidence.js";
import {scoreArchivedSinglesBeforeInjuries} from "../src/simulation/legacy/match-scoring.js";
import {previewArchivedMatchConsequences}
  from "../src/simulation/legacy/match-consequences.js";
import {settleCanonicalSinglesCareerConsequences}
  from "../src/db/singles-career-settlement.js";
import {DeterministicRng,deterministicSeedFromText}
  from "../src/simulation/legacy/rng.js";
const url=process.env.PPW_NEON_TEST_URL;
test("original match rating/crowd run from only current-week relational context",
  {skip:!url?"No disposable PostgreSQL":false},async()=>{
  const db=postgresPool(url!,3),id=randomUUID(),worldId="archived-score-"+id;
  const promotionId="promotion-"+id,showId="scorecard",personIds=["a-"+id,"b-"+id];
  const input={worldId,promotionId,showId};
  try{
    await withWorldTransaction(db.pool,async tx=>{
      await createWorld(tx,{id:worldId,name:"Archived Match Ratings",seed:502,rulesetVersion:"test"});
      await addPromotion(tx,worldId,{id:promotionId,name:"Scores",tier:"LOCAL"});
      await tx.query("INSERT INTO ppw_venues(world_id,venue_id,name) VALUES($1,'venue','Venue')",[worldId]);
      for(let i=0;i<2;i++){
        await tx.query(
          `INSERT INTO ppw_people
            (world_id,person_id,name,booking_division,in_ring_quality,match_craft,
             presentation,stamina,safety,fatigue,wear,popularity,recognition,momentum)
            VALUES($1,$2,'Talent','MEN',85,82,77,80,92,15,10,60,65,72)`,
          [worldId,personIds[i]!],
        );
        await tx.query(
          `INSERT INTO ppw_contracts
            (world_id,contract_id,person_id,promotion_id,family,status,remaining_dates,expires_week_index)
            VALUES($1,$2,$3,$4,'LIMITED_NON_EXCLUSIVE','SIGNED',4,52)`,
          [worldId,"contract-"+i+"-"+id,personIds[i]!,promotionId],
        );
      }
      await tx.query(
        `INSERT INTO ppw_booking_drafts
          (world_id,draft_id,promotion_id,year,week,status,show_day,venue_id,event_importance)
          VALUES($1,$2,$3,1,1,'SUBMITTED',3,'venue',61)`,
        [worldId,showId,promotionId],
      );
      const match={participants:[
        {personId:personIds[0],contractId:"contract-0-"+id},
        {personId:personIds[1],contractId:"contract-1-"+id},
      ],scriptedWinner:personIds[1],matchType:"SINGLES",
        intent:"TECHNICAL",plannedLengthMinutes:20,plannedFinish:"SUBMISSION"};
      await tx.query(
        `INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
         VALUES($1,$2,'opening',0,'MATCH',$3::jsonb),
               ($1,$2,'interview',1,'SEGMENT',$4::jsonb)`,
        [worldId,showId,JSON.stringify(match),
          JSON.stringify({participants:[],scriptedBeat:"untouched"})],
      );
      await tx.query("UPDATE ppw_worlds SET phase='RESOLVING' WHERE world_id=$1",[worldId]);
    });
    await assert.rejects(previewArchivedShowMatchScores(db.pool,input),/cleared submitted/);
    await withWorldTransaction(db.pool,tx=>tx.query(
      `INSERT INTO ppw_week_resource_clearances
        (world_id,year,week,eligible_promotions,inspected_slots,command_request_id)
        VALUES($1,1,1,1,2,'fixture-only')`,
      [worldId],
    ));
    const count:string[]=[];
    const instrumented={async connect(){
      const conn=await db.pool.connect();
      return {query:async<T extends Record<string,unknown>>(sql:string,values:readonly unknown[])=>{
        count.push(sql);return conn.query<T>(sql,values);
      },release(){conn.release()}};
    }};
    const result=await previewArchivedShowMatchScores(instrumented,input);
    assert.equal(count.length,6,"Expected four batched reads plus transaction: "+count.length);
    assert.equal(result.projections.length,1);
    const first=result.projections[0]!;
    assert.equal(first.winnerId,personIds[1]);
    assert.equal(first.plannedFinish,"SUBMISSION");
    assert.equal(first.score.stage,"PRE_INJURY_PRE_INTERFERENCE_PRE_SHOW_FLOW");
    assert.equal(first.score.styleResolver,"INTENT");
    // Until legacy World rulesets are imported, never fabricate an injury rate.
    assert.equal(first.injuryPreview,null);
    assert.equal(result.showPacingPreview,null);
    assert.equal(result.showAlignmentPreview,null);
    assert.equal(result.showProgrammePreview,null);
    assert.equal(result.showFinishPreview,null);
    assert.equal(result.projections[0]!.consequencesPreview,null);
    // Old AI/legacy Worlds without imported reach/rate remain playable;
    // don't fabricate momentum or block the premium-only World advance.
    assert.deepEqual(await withWorldTransaction(db.pool,tx=>
      settleCanonicalSinglesCareerConsequences(tx,result)),
     {performers:0,matches:0});
    await withWorldTransaction(db.pool,tx=>tx.query(
      "UPDATE ppw_worlds SET injury_rate_multiplier=10 WHERE world_id=$1",[worldId],
    ));
    const injuryScored=await previewArchivedShowMatchScores(db.pool,input);
    const originalInjury=injuryScored.projections[0]!.injuryPreview;
    assert.equal(injuryScored.projections[0]!.consequencesPreview,null);
    assert.ok(originalInjury!==null);
    assert.ok(injuryScored.showPacingPreview!==null);
    assert.equal(injuryScored.showPacingPreview!.phase,"PACING_ONLY_NOT_FINAL");
    assert.equal(injuryScored.showAlignmentPreview,null);
    assert.equal(injuryScored.showProgrammePreview,null);
    assert.equal(injuryScored.showFinishPreview,null);
    assert.equal(injuryScored.showPacingPreview!.segments,"NOT_PROJECTED");
    assert.equal(injuryScored.showPacingPreview!.matches.length,1);
    assert.equal(injuryScored.showPacingPreview!.matches[0]!.matchId,"opening");
    assert.equal(injuryScored.showPacingPreview!.matches[0]!.originalCrowd,
      injuryScored.projections[0]!.interferencePreview!.crowdResponse);
    assert.equal(injuryScored.showPacingPreview!.matches[0]!.weight,1);
    assert.equal(originalInjury!.plannedWinnerId,personIds[1]);
    assert.equal(originalInjury!.plannedFinish,"SUBMISSION");
    assert.deepEqual(
      (await previewArchivedShowMatchScores(db.pool,input)).projections[0]!.injuryPreview,
      originalInjury);
    assert.deepEqual(injuryScored.projections[0]!.score,first.score);
    assert.equal(originalInjury!.preInjury.stage,"PRE_INJURY_PRE_INTERFERENCE_PRE_SHOW_FLOW");
    const [a,b]=[...personIds].sort();
    const rng=new DeterministicRng(deterministicSeedFromText(
      `502:chemistry:SINGLES:${a}:${b}`));
    const compatibility=Math.round(rng.float(-12,13)*10)/10;
    const chemistryModifier=compatibility*0.45;
    const player={skills:{inRingQuality:85,matchCraft:82,presentation:77,
      stamina:80,safety:92},popularity:60,recognition:65,momentum:72,fatigue:15,wear:10};
    assert.deepEqual(first.score,scoreArchivedSinglesBeforeInjuries({
      worldSeed:"502",matchId:showId+":opening",order:1,eventImportance:61,
      intent:"TECHNICAL",style:null,plannedFinish:"SUBMISSION",
      plannedLengthMinutes:20,chemistryModifier,people:[player,player],
    }));
    // No invented media exposure. Once promotion reach is imported, the
    // consequences use the same four batched reads + transaction.
    await withWorldTransaction(db.pool,tx=>tx.query(
      "UPDATE ppw_promotions SET media_reach=72 WHERE world_id=$1 AND promotion_id=$2",
      [worldId,promotionId],
    ));
    const progressed=await previewArchivedShowMatchScores(instrumented,input);
    assert.equal(count.length,12,"Post-match projection added an unexpected SQL read");
    assert.ok(progressed.projections[0]!.consequencesPreview!==null);
    const projected=progressed.projections[0]!.consequencesPreview!;
    const direct=previewArchivedMatchConsequences({
      booked:{worldSeed:"502",matchId:showId+":opening",order:1,
        eventImportance:61,intent:"TECHNICAL",style:null,plannedFinish:"SUBMISSION",
        plannedLengthMinutes:20,chemistryModifier,people:[player,player],
        personIds:[personIds[0]!,personIds[1]!],bookedWinnerId:personIds[1]!,
        injuryRateMultiplier:10},
      injury:progressed.projections[0]!.injuryPreview!,
      final:progressed.projections[0]!.interferencePreview!,
      mediaReach:72,isMainEvent:true,
    });
    assert.deepEqual(projected,direct);
    assert.ok(projected.performers.every(p=>p.after.fatigue>=p.before.fatigue));
    assert.deepEqual(projected.performers.map(p=>p.personId),personIds);
    await withWorldTransaction(db.pool,tx=>tx.query(
      "UPDATE ppw_worlds SET programme_history_loaded=true WHERE world_id=$1",
      [worldId],
    ));
    const unlinked=await previewArchivedShowMatchScores(instrumented,input);
    assert.deepEqual(unlinked.showProgrammePreview,[{
      matchId:"opening",modifier:0,reason:null,linkedActiveProgrammeCount:0,
    }]);
    await withWorldTransaction(db.pool,async tx=>{
      await tx.query(
        `INSERT INTO ppw_programmes
         (world_id,promotion_id,programme_id,status,heat,repetition)
         VALUES($1,$2,'feud','ACTIVE',95,0)`,[worldId,promotionId],
      );
      await tx.query(
        `INSERT INTO ppw_programme_match_activities
         (world_id,promotion_id,programme_id,draft_id,slot_id,kind)
         VALUES($1,$2,'feud',$3,'opening','MATCH')`,
        [worldId,promotionId,showId],
      );
    });
    const beforeProgramme=count.length;
    const feud=await previewArchivedShowMatchScores(instrumented,input);
    assert.equal(count.length-beforeProgramme,8,
      "Linked programmes add exactly two bounded SQL reads");
    assert.deepEqual(feud.showProgrammePreview,[{
      matchId:"opening",modifier:2.5,reason:"HOT_PROGRAMME",linkedActiveProgrammeCount:1,
    }]);
    await withWorldTransaction(db.pool,tx=>tx.query(
      "UPDATE ppw_programmes SET repetition=80 WHERE world_id=$1 AND promotion_id=$2",
      [worldId,promotionId],
    ));
    const stale=await previewArchivedShowMatchScores(db.pool,input);
    assert.equal(stale.showProgrammePreview![0]!.reason,"PROGRAMME_REPETITION");
    assert.ok(stale.showProgrammePreview![0]!.modifier<0);
    await withWorldTransaction(db.pool,tx=>tx.query(
      "UPDATE ppw_worlds SET programme_history_loaded=false WHERE world_id=$1",
      [worldId],
    ));
    // Authored current-world feud evidence remains valid even if the old
    // all-historical-data-imported marker is deliberately false.
    assert.equal((await previewArchivedShowMatchScores(db.pool,input))
     .showProgrammePreview?.[0]?.reason,"PROGRAMME_REPETITION");
    await withWorldTransaction(db.pool,async tx=>{
      await tx.query(
        "UPDATE ppw_people SET default_alignment='FACE' WHERE world_id=$1 AND person_id=$2",
        [worldId,personIds[0]!]);
      await tx.query(
        "UPDATE ppw_people SET default_alignment='HEEL' WHERE world_id=$1 AND person_id=$2",
        [worldId,personIds[1]!]);
      await tx.query(
        "UPDATE ppw_worlds SET alignment_history_loaded=true WHERE world_id=$1",
        [worldId]);
    });
    await withWorldTransaction(db.pool,tx=>tx.query(
      "UPDATE ppw_worlds SET dirty_finish_history_loaded=true WHERE world_id=$1",
      [worldId],
    ));
    const finish=await previewArchivedShowMatchScores(db.pool,input);
    assert.equal(finish.showFinishPreview!.length,1);
    assert.equal(finish.showFinishPreview![0]!.modifier,0);
    assert.equal(finish.showFinishPreview![0]!.reason,null);
    await withWorldTransaction(db.pool,tx=>tx.query(
      "UPDATE ppw_worlds SET alignment_history_loaded=false WHERE world_id=$1",
      [worldId],
    ));
    assert.equal((await previewArchivedShowMatchScores(db.pool,input)).showFinishPreview,null);
    await withWorldTransaction(db.pool,tx=>tx.query(
      "UPDATE ppw_worlds SET dirty_finish_history_loaded=false WHERE world_id=$1",
      [worldId],
    ));
    // Certified histories activate exactly TWO indexed reads and the original
    // face-v-heel contextual crowd bonus, without altering match scores.
    await withWorldTransaction(db.pool,async tx=>{
      await tx.query(
        "UPDATE ppw_worlds SET alignment_history_loaded=true WHERE world_id=$1",
        [worldId]);
      await tx.query(
        "UPDATE ppw_people SET default_alignment='FACE' WHERE world_id=$1 AND person_id=$2",
        [worldId,personIds[0]!]);
      await tx.query(
        "UPDATE ppw_people SET default_alignment='HEEL' WHERE world_id=$1 AND person_id=$2",
        [worldId,personIds[1]!]);
    });
    const previousCount=count.length;
    const aligned=await previewArchivedShowMatchScores(instrumented,input);
    assert.equal(aligned.showFinishPreview,null);
    assert.equal(count.length-previousCount,10,
      "Aligned scoring reads linked rivalry context and alignment with bounded queries");
    assert.equal(aligned.showAlignmentPreview!.phase,"PACING_AND_ALIGNMENT_NOT_FINAL");
    assert.equal(aligned.showAlignmentPreview!.matches[0]!.reason,"FACE_HEEL_CLARITY");
    assert.equal(aligned.showAlignmentPreview!.matches[0]!.modifier,2.2);
    assert.deepEqual(aligned.projections[0]!.score,progressed.projections[0]!.score);
    await withWorldTransaction(db.pool,tx=>tx.query(
      `INSERT INTO ppw_promotion_alignment_changes
       (world_id,promotion_id,person_id,year,week,method,changed)
       VALUES($1,$2,$3,1,1,'OFFSCREEN_SWITCH',true)`,
      [worldId,promotionId,personIds[0]!],
    ));
    const volatile=await previewArchivedShowMatchScores(db.pool,input);
    assert.equal(volatile.showAlignmentPreview!.matches[0]!.reason,"ALIGNMENT_VOLATILITY");
    assert.equal(volatile.showAlignmentPreview!.matches[0]!.modifier,1.1);
    await withWorldTransaction(db.pool,tx=>tx.query(
      `INSERT INTO ppw_promotion_wrestler_alignments
       (world_id,promotion_id,person_id,alignment,exception_kind,
        justification,starts_week_index,expires_week_index)
       VALUES($1,$2,$3,'FACE','REGIONAL_STORYLINE',
         'Exceptional regional story, not a new core wrestler alignment',0,10)`,
      [worldId,promotionId,personIds[1]!],
    ));
    // Pending pitch MUST NOT override the portable wrestler identity.
    const pending=await previewArchivedShowMatchScores(db.pool,input);
    assert.equal(pending.showAlignmentPreview!.matches[0]!.baseModifier,2.2);
    await withWorldTransaction(db.pool,tx=>tx.query(
      `UPDATE ppw_promotion_wrestler_alignments
       SET wrestler_approved=true,approval_receipt_id='consent-fixture-0001'
       WHERE world_id=$1 AND promotion_id=$2 AND person_id=$3`,
      [worldId,promotionId,personIds[1]!],
    ));
    const overridden=await previewArchivedShowMatchScores(db.pool,input);
    assert.equal(overridden.showAlignmentPreview!.matches[0]!.baseModifier,-0.3);
    assert.equal(overridden.showAlignmentPreview!.matches[0]!.modifier,-1.4);
    await withWorldTransaction(db.pool,tx=>tx.query(
      `UPDATE ppw_promotion_wrestler_alignments
       SET starts_week_index=1,expires_week_index=2
       WHERE world_id=$1 AND promotion_id=$2 AND person_id=$3`,
      [worldId,promotionId,personIds[1]!],
    ));
    const futureException=await previewArchivedShowMatchScores(db.pool,input);
    assert.equal(futureException.showAlignmentPreview!.matches[0]!.baseModifier,2.2);
    await withWorldTransaction(db.pool,tx=>tx.query(
      "UPDATE ppw_worlds SET alignment_history_loaded=false WHERE world_id=$1",
      [worldId],
    ));
    assert.equal((await previewArchivedShowMatchScores(db.pool,input)).showAlignmentPreview,null);
    // Original fractional values survive PostgreSQL instead of smallint
    // truncation, and remain valid inputs to both projection adapters.
    await withWorldTransaction(db.pool,tx=>tx.query(
      "UPDATE ppw_people SET fatigue=11.6,wear=10.3,momentum=71.7,popularity=60.62,recognition=65.35 WHERE world_id=$1 AND person_id=$2",
      [worldId,personIds[1]!],
    ));
    const fractional=await previewArchivedShowMatchScores(db.pool,input);
    assert.equal(fractional.projections[0]!.consequencesPreview!.performers[1]!.before.fatigue,11.6);
    assert.equal(fractional.projections[0]!.consequencesPreview!.performers[1]!.before.wear,10.3);
    assert.equal(fractional.projections[0]!.consequencesPreview!.performers[1]!.before.momentum,71.7);
    // A historical chemistry row must override first-match generated values.
    await withWorldTransaction(db.pool,tx=>tx.query(
      `INSERT INTO ppw_working_chemistry
       (world_id,person_a_id,person_b_id,context,compatibility,familiarity,matches_together)
       VALUES($1,$2,$3,'SINGLES',9,30,8)`,[worldId,a,b],
    ));
    const returning=await previewArchivedShowMatchScores(db.pool,input);
    assert.notEqual(first.score.executionQuality,returning.projections[0]!.score.executionQuality);
    assert.equal(returning.projections[0]!.chemistryModifier,8.55);
    await withWorldTransaction(db.pool,tx=>tx.query(
      "UPDATE ppw_people SET popularity=NULL WHERE world_id=$1 AND person_id=$2",
      [worldId,personIds[0]!],
    ));
    await assert.rejects(previewArchivedShowMatchScores(db.pool,input),
      /missing a wrestler attribute/);
    await withWorldTransaction(db.pool,tx=>tx.query(
      "UPDATE ppw_people SET popularity=60 WHERE world_id=$1 AND person_id=$2",
      [worldId,personIds[0]!],
    ));
    await withWorldTransaction(db.pool,tx=>tx.query(
      "UPDATE ppw_booking_drafts SET event_importance=NULL WHERE world_id=$1 AND draft_id=$2",
      [worldId,showId],
    ));
    await assert.rejects(previewArchivedShowMatchScores(db.pool,input),
      /event importance has not been migrated/);
    // A booked third-party interferer is included in the same participant
    // batch; a run-in only changes the finish when SUCCESS was scripted.
    await withWorldTransaction(db.pool,async tx=>{
      await tx.query("UPDATE ppw_booking_drafts SET event_importance=61 WHERE world_id=$1 AND draft_id=$2",
        [worldId,showId]);
      await tx.query(
        `INSERT INTO ppw_people(world_id,person_id,name,booking_division,
           in_ring_quality,match_craft,presentation,stamina,safety,fatigue,wear,
           popularity,recognition,momentum)
          VALUES($1,$2,'Run In','MEN',50,50,90,80,80,10,10,40,40,40)`,
        [worldId,"interferer-"+id],
      );
      await tx.query(
        `INSERT INTO ppw_contracts
          (world_id,contract_id,person_id,promotion_id,family,status,remaining_dates,expires_week_index)
          VALUES($1,$2,$3,$4,'LIMITED_NON_EXCLUSIVE','SIGNED',4,52)`,
        [worldId,"contract-i-"+id,"interferer-"+id,promotionId],
      );
      await tx.query(
        `UPDATE ppw_card_slots SET payload=jsonb_set(payload,'{participants}',
             $3::jsonb) WHERE world_id=$1 AND draft_id=$2 AND slot_id='interview'`,
        [worldId,showId,JSON.stringify([{
          personId:"interferer-"+id,contractId:"contract-i-"+id,
        }])],
      );
      await tx.query(
        `UPDATE ppw_card_slots SET payload=jsonb_set(payload,'{interference}',
            $3::jsonb) WHERE world_id=$1 AND draft_id=$2 AND slot_id='opening'`,
        [worldId,showId,JSON.stringify({
          personId:"interferer-"+id,aidedSide:"B",plannedOutcome:"SUCCESS",
        })],
      );
    });
    const beforeRunInCount=count.length;
    const withRunIn=await previewArchivedShowMatchScores(instrumented,input);
    const successful=withRunIn.projections[0]!.interferencePreview!;
    assert.ok(successful!==null);
    assert.equal(successful.interference!.outcome,"SUCCESS");
    assert.equal(successful.actualFinish,"PROTECTED_FINISH");
    assert.equal(successful.actualWinnerId,personIds[1]);
    assert.ok(Math.abs(successful.interference!.delivery-1.8)<1e-12);
    assert.equal(successful.crowdResponse,Math.round(Math.min(100,
      withRunIn.projections[0]!.injuryPreview!.crowdResponse+3.3)*10)/10);
    assert.equal(count.length-beforeRunInCount,8,
      "Linked feud adds two indexed reads to the six-query preview");
    // New booking: a named, signed outside performer does not need a
    // separate backstage interview just to be counted as ringside present.
    await withWorldTransaction(db.pool,async tx=>{
      await tx.query(
        "UPDATE ppw_card_slots SET payload=jsonb_set(payload,'{participants}','[]'::jsonb) WHERE world_id=$1 AND draft_id=$2 AND slot_id='interview'",
        [worldId,showId]);
      await tx.query(
        "UPDATE ppw_card_slots SET payload=jsonb_set(payload,'{interference}',$3::jsonb) WHERE world_id=$1 AND draft_id=$2 AND slot_id='opening'",
        [worldId,showId,JSON.stringify({
          personId:"interferer-"+id,contractId:"contract-i-"+id,
          aidedSide:"B",plannedOutcome:"SUCCESS"})]);
    });
    const beforeStandaloneCount=count.length;
    const standalone=await previewArchivedShowMatchScores(instrumented,input);
    assert.equal(standalone.projections[0]!.interferencePreview!.interference!.outcome,"SUCCESS");
    assert.equal(standalone.projections[0]!.interferencePreview!.actualWinnerId,personIds[1]);
    assert.equal(count.length-beforeStandaloneCount,8,
      "Ringside run-in shares the same batched projection query count");
    await withWorldTransaction(db.pool,tx=>tx.query(
      "UPDATE ppw_people SET status='INACTIVE' WHERE world_id=$1 AND person_id=$2",
      [worldId,"interferer-"+id],
    ));
    const aborted=await previewArchivedShowMatchScores(db.pool,input);
    assert.equal(aborted.projections[0]!.interferencePreview!.interference!.outcome,"ABORTED");
    assert.equal(aborted.projections[0]!.interferencePreview!.interference!.abortReason,
      "INTERFERER_UNAVAILABLE");
    assert.equal(aborted.projections[0]!.interferencePreview!.actualFinish,"SUBMISSION");
    const receipts=await withWorldTransaction(db.pool,tx=>tx.query<{n:string}>(
      "SELECT count(*)::text AS n FROM ppw_show_resolutions WHERE world_id=$1",[worldId],
    ));
    assert.equal(receipts[0]!.n,"0");
    const balances=await withWorldTransaction(db.pool,tx=>tx.query<{remaining_dates:number}>(
      "SELECT remaining_dates FROM ppw_contracts WHERE world_id=$1 ORDER BY contract_id",[worldId],
    ));
    assert.deepEqual(balances.map(b=>b.remaining_dates),[4,4,4]);
    const payload=await withWorldTransaction(db.pool,tx=>tx.query<{payload:{scriptedWinner:string}}>(
      "SELECT payload FROM ppw_card_slots WHERE world_id=$1 AND slot_id='opening'",[worldId],
    ));
    assert.equal(payload[0]!.payload.scriptedWinner,personIds[1]);
    // Count-outs use the ordinary current-week scoring and evidence pipeline.
    await withWorldTransaction(db.pool,async tx=>{
     await tx.query("UPDATE ppw_worlds SET injury_rate_multiplier=0 WHERE world_id=$1",[worldId]);
     await tx.query("UPDATE ppw_card_slots SET payload=jsonb_set(payload - 'interference','{plannedFinish}',to_jsonb('COUNT_OUT'::text)) WHERE world_id=$1 AND draft_id=$2 AND slot_id='opening'",[worldId,showId]);
    });
    const countOut=await previewArchivedShowMatchScores(db.pool,input);
    assert.equal(countOut.projections[0]!.interferencePreview!.actualFinish,"COUNT_OUT");
    assert.equal(countOut.projections[0]!.interferencePreview!.actualWinnerId,personIds[1]);
    const countEvidence=deriveArchivedMatchEvidence(countOut);
    assert.equal(countEvidence[0]!.receipt.actualFinish,"COUNT_OUT");
    assert.equal(countEvidence[0]!.receipt.actualWinnerSide,"B");
    await withWorldTransaction(db.pool,async tx=>{
     await tx.query("UPDATE ppw_people SET status='ACTIVE' WHERE world_id=$1 AND person_id=$2",
      [worldId,"interferer-"+id]);
     await tx.query(`UPDATE ppw_card_slots SET payload=jsonb_set(payload,'{interference}',$3::jsonb)
      WHERE world_id=$1 AND draft_id=$2 AND slot_id='opening'`,
      [worldId,showId,JSON.stringify({personId:"interferer-"+id,contractId:"contract-i-"+id,
       aidedSide:"B",plannedOutcome:"THWARTED"})]);
    });
    const failedSpot=deriveArchivedMatchEvidence(await previewArchivedShowMatchScores(db.pool,input))[0]!;
    assert.equal(failedSpot.receipt.actualFinish,"COUNT_OUT");
    assert.equal(failedSpot.receipt.actualWinnerSide,"B");
    await withWorldTransaction(db.pool,tx=>tx.query(`UPDATE ppw_card_slots SET payload=payload-'interference'
     WHERE world_id=$1 AND draft_id=$2 AND slot_id='opening'`,[worldId,showId]));
    await withWorldTransaction(db.pool,tx=>tx.query(
     `UPDATE ppw_card_slots SET payload=payload-'scriptedWinner'-'plannedLengthMinutes'
       || jsonb_build_object('plannedFinish','TIME_LIMIT_DRAW')
      WHERE world_id=$1 AND draft_id=$2 AND slot_id='opening'`,[worldId,showId]));
    const beforeDraw=count.length;
    const draw=await previewArchivedShowMatchScores(instrumented,input);
    assert.equal(count.length-beforeDraw,8,"Draws use the existing programme-aware query budget");
    assert.equal(draw.projections[0]!.score.actualLengthMinutes,18);
    assert.equal(deriveArchivedMatchEvidence(draw)[0]!.receipt.actualWinnerSide,null);
    await withWorldTransaction(db.pool,tx=>tx.query(
     `UPDATE ppw_card_slots SET payload=$3::jsonb-'interference'
       WHERE world_id=$1 AND draft_id=$2 AND slot_id='opening'`,
     [worldId,showId,JSON.stringify(payload[0]!.payload)]));
    // A wrestler may have been injured in a rival's earlier resolved show,
    // but this promotion's already locked booking must remain authoritative.
    const otherPromotion="other-injury-"+id,injuryShow="injury-show-"+id;
    await withWorldTransaction(db.pool,async tx=>{
      await addPromotion(tx,worldId,{id:otherPromotion,name:"Rival Show",tier:"LOCAL"});
      await tx.query(`INSERT INTO ppw_booking_drafts
       (world_id,draft_id,promotion_id,year,week,status)
       VALUES($1,$2,$3,1,1,'SUBMITTED')`,[worldId,injuryShow,otherPromotion]);
      await tx.query(`INSERT INTO ppw_completed_shows
       (world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,
        receipt_json,receipt_digest) VALUES($1,$2,$3,1,1,$4,80,'{}'::jsonb,$5)`,
       [worldId,otherPromotion,injuryShow,"injury-resolution-"+id,"a".repeat(64)]);
      await tx.query(`INSERT INTO ppw_medical_absences
       (world_id,person_id,show_id,match_id,injured_week_index,
        cleared_week_index,weeks_out,severity,status)
       VALUES($1,$2,$3,'main',0,2,2,'MAJOR','ACTIVE')`,
       [worldId,personIds[0],injuryShow]);
      await tx.query(
       "UPDATE ppw_people SET status='INJURED' WHERE world_id=$1 AND person_id=$2",
       [worldId,personIds[0]]);
    });
    const preserved=await previewArchivedShowMatchScores(db.pool,input);
    assert.equal(preserved.projections[0]!.winnerId,personIds[1]);
    assert.equal(preserved.projections[0]!.plannedFinish,"SUBMISSION");
    await withWorldTransaction(db.pool,tx=>tx.query(
     "UPDATE ppw_medical_absences SET status='RECOVERED' WHERE world_id=$1 AND person_id=$2",
     [worldId,personIds[0]]));
    await assert.rejects(previewArchivedShowMatchScores(db.pool,input),
     /Inactive wrestler cannot be scored/,
     "Injured talent without an active same-week receipt remains unavailable");


    // Exercise the history-aware all-singles path with a real prior dirty finish.
    await withWorldTransaction(db.pool,async tx=>{
      await tx.query("UPDATE ppw_worlds SET week=2,alignment_history_loaded=true,dirty_finish_history_loaded=true WHERE world_id=$1",[worldId]);
      await tx.query("UPDATE ppw_booking_drafts SET week=2 WHERE world_id=$1 AND draft_id=$2",[worldId,showId]);
      await tx.query("UPDATE ppw_week_resource_clearances SET week=2 WHERE world_id=$1",[worldId]);
      await tx.query("UPDATE ppw_people SET status='ACTIVE' WHERE world_id=$1 AND person_id=$2",[worldId,personIds[0]]);
      await tx.query(`INSERT INTO ppw_completed_dirty_finishes(
        world_id,promotion_id,match_id,week_index,actual_finish,cheater_person_id,participant_ids)
        VALUES($1,$2,'prior-dq',0,'DISQUALIFICATION',$3,$4)`,[worldId,promotionId,personIds[1],personIds]);
    });
    for(const plannedFinish of NO_WINNER_MATCH_FINISHES){
      await withWorldTransaction(db.pool,tx=>tx.query(`
        UPDATE ppw_card_slots SET payload=payload-'scriptedWinner' ||
         jsonb_build_object('plannedFinish',$3::text,'plannedLengthMinutes',17)
        WHERE world_id=$1 AND draft_id=$2 AND slot_id='opening'`,[worldId,showId,plannedFinish]));
      const result=await previewArchivedShowMatchScores(db.pool,input);
      const [match]=deriveArchivedMatchEvidence(result);
      assert.equal(match!.receipt.actualFinish,plannedFinish);
      assert.equal(match!.receipt.actualWinnerSide,null);
      if(plannedFinish==="TIME_LIMIT_DRAW")
        assert.equal(result.projections[0]!.score.actualLengthMinutes,17);
      assert.deepEqual(result.showFinishPreview,[{
        matchId:"opening",modifier:0,reason:null,repeatCount:0,programmeLinked:false
      }]);
      assert.deepEqual(await previewArchivedShowMatchScores(db.pool,input),result);
    }
    // The fixed scorecard ID and original scoring RNG provide a deterministic
    // major stoppage seed. No medical exception may invent a winner here.
    let stoppage;
    for(let seed=1;seed<=32;seed++){
      await withWorldTransaction(db.pool,tx=>tx.query(
        "UPDATE ppw_worlds SET seed=$2,injury_rate_multiplier=10 WHERE world_id=$1",[worldId,seed]));
      const attempt=await previewArchivedShowMatchScores(db.pool,input);
      if(attempt.projections[0]!.injuryPreview!.injuryStoppage){
        stoppage=attempt;
        break;
      }
    }
    assert.ok(stoppage,"Fixed fixture must contain an authorized major or severe stop");
    const stopped=deriveArchivedMatchEvidence(stoppage)[0]!.receipt;
    assert.equal(stopped.actualWinnerSide,null);
    assert.equal(stopped.actualFinish,"INJURY_STOPPAGE");
    assert.ok(stoppage.projections[0]!.injuryPreview!.preInjury.actualLengthMinutes<17);


  }finally{
    await withWorldTransaction(db.pool,async tx=>{
      await tx.query("DELETE FROM ppw_completed_dirty_finishes WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_programme_match_activities WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_programmes WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_promotion_alignment_changes WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_promotion_wrestler_alignments WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_working_chemistry WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_medical_absences WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_completed_shows WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_week_resource_clearances WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_booking_drafts WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_contracts WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_people WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_venues WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_promotions WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[worldId]);
    }).finally(()=>db.close());
  }
});
