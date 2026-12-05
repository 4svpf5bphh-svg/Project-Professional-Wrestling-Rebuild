import assert from "node:assert/strict";
import test from "node:test";
import {randomUUID,createHash} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {previewArchivedShowMatchScores} from "../src/db/legacy-match-scoring.js";
import {previewLegacyShowMatchStyles} from "../src/db/legacy-match-projection.js";
import {deriveArchivedMatchEvidence} from "../src/simulation/derive-archived-match-evidence.js";
import {assembleArchivedShowResolution} from "../src/simulation/assemble-archived-show-resolution.js";
import {resolveCanonicalShow} from "../src/db/resolve-canonical-show.js";
import {settleCanonicalTagCareerConsequences} from "../src/db/tag-career-settlement.js";
import {settleCanonicalTagTitleContests}
 from "../src/db/tag-championship-settlement.js";
import {canonicalCompletedShowReceipt,type CompletedShowReceipt}
 from "../src/domain/completed-show-receipt.js";
const url=process.env.PPW_NEON_TEST_URL;
test("PostgreSQL canonical 2v2: four contracted athletes, team chemistry, result evidence and retry-safe completed show",{
 skip:!url?"No disposable PostgreSQL":false,
},async()=>{
 const db=postgresPool(url!,3),worldId="tag-verified-"+randomUUID();
 const promotionId="tag-promotion",showId="tag-show";
 const ids=["alfa","bravo","charlie","delta"];
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Two-side tag",seed:14,rulesetVersion:"test"});
   await addPromotion(tx,worldId,{id:promotionId,name:"Teams",tier:"LOCAL"});
   await tx.query("INSERT INTO ppw_venues(world_id,venue_id,name) VALUES($1,'hall','Hall')",[worldId]);
   await tx.query("UPDATE ppw_promotions SET media_reach=75 WHERE world_id=$1 AND promotion_id=$2",
    [worldId,promotionId]);
   for(let i=0;i<4;i++){
    await tx.query(`INSERT INTO ppw_people(world_id,person_id,name,booking_division,
     in_ring_quality,match_craft,presentation,stamina,safety,fatigue,wear,
     popularity,recognition,momentum)
     VALUES($1,$2,$2,'MEN',78,82,75,85,91,14,11,65,70,73)`,[worldId,ids[i]!]);
    await tx.query(`INSERT INTO ppw_contracts
     (world_id,contract_id,person_id,promotion_id,family,status,remaining_dates,expires_week_index)
     VALUES($1,$2,$3,$4,'LIMITED_NON_EXCLUSIVE','SIGNED',5,52)`,
     [worldId,"deal-"+ids[i],ids[i]!,promotionId]);
   }
   await tx.query(`INSERT INTO ppw_booking_drafts
     (world_id,draft_id,promotion_id,year,week,status,show_day,venue_id,event_importance)
     VALUES($1,$2,$3,1,1,'SUBMITTED',3,'hall',70)`,[worldId,showId,promotionId]);
   const people=ids.map(personId=>({personId,contractId:"deal-"+personId}));
   await tx.query(`INSERT INTO ppw_tag_teams(world_id,team_id,name,status)
     VALUES($1,'side-a','Original Champions','ACTIVE'),
           ($1,'side-b','Rising Challengers','ACTIVE')`,[worldId]);
   await tx.query(`INSERT INTO ppw_tag_team_members(world_id,team_id,person_id)
    VALUES($1,'side-a','alfa'),($1,'side-a','bravo'),
          ($1,'side-b','charlie'),($1,'side-b','delta')`,[worldId]);
   await tx.query(`INSERT INTO ppw_championships
    (world_id,promotion_id,championship_id,name,division,status,prestige,current_reign_id)
    VALUES($1,$2,'tag-belt','World Tag','TAG','ACTIVE',85,'reign-a')`,
    [worldId,promotionId]);
   await tx.query(`INSERT INTO ppw_championship_reigns
    (world_id,promotion_id,championship_id,reign_id,holder_type,team_id,status,start_week_index)
    VALUES($1,$2,'tag-belt','reign-a','TEAM','side-a','ACTIVE',0)`,
    [worldId,promotionId]);
   const card={matchType:"TAG",family:"TEAMS",participants:people,
    championshipId:"tag-belt",
    sides:[{sideId:"A",participants:people.slice(0,2)},
      {sideId:"B",participants:people.slice(2,4)}],
    scriptedWinnerSide:"B",intent:"COMPETITIVE",plannedFinish:"CLEAN_PIN",
    plannedLengthMinutes:18};
   await tx.query(`INSERT INTO ppw_card_slots
     (world_id,draft_id,slot_id,position,kind,payload)
     VALUES($1,$2,'tag-main',0,'MATCH',$3::jsonb)`,
    [worldId,showId,JSON.stringify(card)]);
   await tx.query(`INSERT INTO ppw_working_chemistry
     (world_id,person_a_id,person_b_id,context,compatibility,familiarity,matches_together)
     VALUES($1,'alfa','bravo','TAG',10,40,8),
           ($1,'charlie','delta','TAG',6,20,4)`,[worldId]);
   await tx.query(`UPDATE ppw_worlds SET phase='RESOLVING',injury_rate_multiplier=1
     WHERE world_id=$1`,[worldId]);
   await tx.query(`INSERT INTO ppw_week_resource_clearances
     (world_id,year,week,eligible_promotions,inspected_slots,command_request_id)
     VALUES($1,1,1,1,1,'fixture')`,[worldId]);
  });
  const input={worldId,promotionId,showId};
  const adapted=await previewLegacyShowMatchStyles(db.pool,input);
  assert.equal(adapted.matchCount,1);
  assert.equal(adapted.projections[0]!.status,"READY");
  assert.ok("family" in adapted.projections[0]!);
  const projection=await previewArchivedShowMatchScores(db.pool,input);
  assert.equal(projection.projections.length,1);
  const tag=projection.projections[0]!.tag;
  assert.ok(tag);
  assert.equal(tag?.result.members.length,4);
  assert.ok(Math.abs(projection.projections[0]!.chemistryModifier-
    (10*.55+40*.04+6*.55+20*.04))<0.000001);
  assert.equal(projection.projections[0]!.score.stage,"PRE_INJURY_PRE_INTERFERENCE_PRE_SHOW_FLOW");
  assert.equal(projection.projections[0]!.score.criticalRatingStars,4.5);
  assert.equal(projection.projections[0]!.interferencePreview?.plannedWinnerId,"charlie");
  assert.equal(projection.showAlignmentPreview,null);
  const scored=deriveArchivedMatchEvidence(projection);
  assert.equal(scored.length,1);
  assert.equal(scored[0]!.receipt.actualWinnerSide,"B");
  assert.ok("family" in scored[0]!.evidence.booking);
  const result=assembleArchivedShowResolution(projection,[],"world-tag-resolve");
  assert.equal(result.evidence.length,1);
  assert.equal(result.receipt.matches[0]!.actualWinnerSide,"B");
  assert.equal(result.ratings.get("tag-main"),4.5);
  assert.deepEqual(projection.ratingContext,[{intent:"COMPETITIVE",prestige:85,earnedBuildHeat:0}]);
  const first=await resolveCanonicalShow(db.pool,{...input,year:1,week:1,
    resolutionId:"world-tag-resolve"});
  assert.equal(first,"RECORDED");
  const again=await resolveCanonicalShow(db.pool,{...input,year:1,week:1,
    resolutionId:"world-tag-resolve"});
  assert.equal(again,"IDENTICAL_RETRY");
  // The non-AI report uses immutable facts from the exact resolved simulation.
  const reports=await withWorldTransaction(db.pool,tx=>tx.query<{
   match_id:string;rating_stars:string;execution_quality:string;actual_minutes:number;
   chemistry_modifier:string;finish_cheater_person_id:string|null;injuries_json:unknown}>(`
   SELECT match_id,rating_stars,execution_quality,actual_minutes,
    chemistry_modifier,finish_cheater_person_id,injuries_json
   FROM ppw_completed_match_report_facts
   WHERE world_id=$1 AND show_id=$2`,[worldId,showId]));
  assert.equal(reports.length,1,"Retry must not duplicate match report facts");
  assert.equal(reports[0]!.match_id,"tag-main");
  assert.equal(Number(reports[0]!.rating_stars),result.ratings.get("tag-main"));
  assert.equal(Number(reports[0]!.execution_quality),
   projection.projections[0]!.score.executionQuality);
  assert.equal(reports[0]!.actual_minutes,
   projection.projections[0]!.score.actualLengthMinutes);
  assert.equal(Number(reports[0]!.chemistry_modifier),
   projection.projections[0]!.chemistryModifier);
  assert.equal(reports[0]!.finish_cheater_person_id,null);
  assert.deepEqual(reports[0]!.injuries_json,
   tag!.result.injury.injuries.map(injury=>({
    person_id:injury.personId,injury_severity:injury.severity,
    injury_weeks_out:injury.weeksOut,
   })));
  const stored=await withWorldTransaction(db.pool,tx=>tx.query<{evidence_json:{
   booking:{family:string;sides:{participants:string[]}[]}}}>(`
   SELECT evidence_json FROM ppw_completed_match_evidence
   WHERE world_id=$1 AND show_id=$2`,[worldId,showId]));
  assert.equal(stored.length,1);
  assert.equal(stored[0]!.evidence_json.booking.family,"TEAMS");
  assert.deepEqual(stored[0]!.evidence_json.booking.sides.map(s=>s.participants),
   [["alfa","bravo"],["charlie","delta"]]);
  const career=await withWorldTransaction(db.pool,tx=>tx.query<{
   person_id:string;won:boolean;before_stats:{fatigue:number;momentum:number};
   after_stats:{fatigue:number;momentum:number}}>(`
   SELECT person_id,won,before_stats,after_stats
   FROM ppw_tag_match_career_effects WHERE world_id=$1 ORDER BY person_id`,[worldId]));
  assert.equal(career.length,4);
  assert.deepEqual(career.map(x=>x.person_id),ids);
  assert.deepEqual(career.map(x=>x.won),[false,false,true,true]);
  assert.ok(career.every(x=>x.after_stats.fatigue>x.before_stats.fatigue));
  assert.ok(career.every(x=>x.after_stats.momentum!==x.before_stats.momentum));
  const persisted=await withWorldTransaction(db.pool,tx=>tx.query<{
   person_id:string;fatigue:number;momentum:number}>(`
   SELECT person_id,fatigue,momentum FROM ppw_people
    WHERE world_id=$1 ORDER BY person_id`,[worldId]));
  assert.deepEqual(persisted.map(x=>x.fatigue),
   career.map(x=>x.after_stats.fatigue));
  assert.deepEqual(persisted.map(x=>x.momentum),
   career.map(x=>x.after_stats.momentum));
  const title=await withWorldTransaction(db.pool,tx=>tx.query<{
   team_id:string;reign_id:string}>(`
   SELECT r.team_id,r.reign_id
   FROM ppw_championships c JOIN ppw_championship_reigns r
    ON r.world_id=c.world_id AND r.promotion_id=c.promotion_id
    AND r.championship_id=c.championship_id AND r.reign_id=c.current_reign_id
   WHERE c.world_id=$1 AND c.championship_id='tag-belt'`,[worldId]));
  assert.equal(title[0]?.team_id,"side-b");
  const contest=await withWorldTransaction(db.pool,tx=>tx.query<{
   winner_team_id:string;title_changed:boolean}>(`
   SELECT winner_team_id,title_changed FROM ppw_championship_contests
   WHERE world_id=$1 AND championship_id='tag-belt'`,[worldId]));
  assert.deepEqual(contest,[{winner_team_id:"side-b",title_changed:true}]);
  const contracts=await withWorldTransaction(db.pool,tx=>tx.query<{remaining_dates:number}>(`
   SELECT remaining_dates FROM ppw_contracts WHERE world_id=$1 ORDER BY contract_id`,[worldId]));
  assert.deepEqual(contracts.map(x=>x.remaining_dates),[5,5,5,5],
   "Show scoring and result recording do not themselves spend contract dates");
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_tag_match_career_effects",
     "ppw_championship_contests","ppw_championship_reigns",
     "ppw_championships","ppw_ledger_events",
     "ppw_wrestler_relationship_changes","ppw_tag_working_pair_appearances",
     "ppw_wrestler_relationships",
     "ppw_completed_match_evidence","ppw_completed_show_matches",
     "ppw_completed_shows","ppw_working_chemistry","ppw_week_resource_clearances",
     "ppw_card_slots","ppw_booking_drafts","ppw_contracts",
     "ppw_tag_team_members","ppw_tag_teams",
     "ppw_people","ppw_venues","ppw_promotions"])
    await tx.query(`DELETE FROM ${table} WHERE world_id=$1`,[worldId]);
   await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[worldId]);
  }).finally(()=>db.close());
 }
});


test("unformed challenger wins on a referee DQ but active tag champions retain the title without a fabricated team",{
 skip:!url?"Disposable PostgreSQL required":false
},async()=>{
 const db=postgresPool(url!,3),worldId="tag-protected-"+randomUUID();
 const promotionId="indie",showId="protected-show",slotId="duo-title";
 const people=["p1","p2","p3","p4"];
 const receipt:CompletedShowReceipt={
  worldId,promotionId,showId,year:1,week:33,resolutionId:"protected-result",
  crowdResponse:73,matches:[{matchId:slotId,position:0,crowdResponse:73,
   actualFinish:"DISQUALIFICATION",actualWinnerSide:"B"}],segments:[]
 };
 const booked=[{slotId,championshipId:"tag-belt",sides:[
  {sideId:"A",personIds:people.slice(0,2)},
  {sideId:"B",personIds:people.slice(2,4)}
 ]}];
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Protected tag title",seed:33,
    rulesetVersion:"test"});
   await addPromotion(tx,worldId,{id:promotionId,name:"Indie",tier:"LOCAL"});
   await tx.query(`
    INSERT INTO ppw_people(world_id,person_id,name)
    VALUES($1,'p1','One'),($1,'p2','Two'),($1,'p3','Three'),($1,'p4','Four')`,
    [worldId]);
   await tx.query(`
    INSERT INTO ppw_tag_teams(world_id,team_id,name,status)
    VALUES($1,'champions','Defending Champions','ACTIVE')`,[worldId]);
   await tx.query(`
    INSERT INTO ppw_tag_team_members(world_id,team_id,person_id)
    VALUES($1,'champions','p1'),($1,'champions','p2')`,[worldId]);
   await tx.query(`
    INSERT INTO ppw_championships(world_id,promotion_id,championship_id,
     name,division,status,prestige,current_reign_id)
    VALUES($1,$2,'tag-belt','Tag World','TAG','ACTIVE',80,'reign-1')`,
    [worldId,promotionId]);
   await tx.query(`
    INSERT INTO ppw_championship_reigns(world_id,promotion_id,
     championship_id,reign_id,holder_type,team_id,status,start_week_index)
    VALUES($1,$2,'tag-belt','reign-1','TEAM','champions','ACTIVE',0)`,
    [worldId,promotionId]);
   const canonical=canonicalCompletedShowReceipt(receipt);
   const digest=createHash("sha256").update(canonical).digest("hex");
   await tx.query(`
    INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,
     resolution_id,crowd_response,receipt_json,receipt_digest)
    VALUES($1,$2,$3,1,33,'protected-result',73,$4::jsonb,$5)`,
    [worldId,promotionId,showId,canonical,digest]);
   await tx.query(`
    INSERT INTO ppw_completed_show_matches(world_id,show_id,match_id,
     position,crowd_response,actual_finish,actual_winner_side)
    VALUES($1,$2,$3,0,73,'DISQUALIFICATION','B')`,
    [worldId,showId,slotId]);
  });
  assert.deepEqual(await withWorldTransaction(db.pool,tx=>
   settleCanonicalTagTitleContests(tx,receipt,booked)),
   {contests:1,transfers:0});
  const audit=await withWorldTransaction(db.pool,tx=>tx.query<{
   winner_team_id:string|null;winning_pair_person_ids:string[]|null;
   title_changed:boolean}>(`
   SELECT winner_team_id,winning_pair_person_ids,title_changed
   FROM ppw_championship_contests WHERE world_id=$1 AND show_id=$2`,
   [worldId,showId]));
  assert.deepEqual(audit,[{winner_team_id:null,
   winning_pair_person_ids:["p3","p4"],title_changed:false}]);
  const reign=await withWorldTransaction(db.pool,tx=>tx.query<{
   team_id:string;defenses:number;status:string}>(`
   SELECT team_id,defenses,status FROM ppw_championship_reigns
   WHERE world_id=$1 AND reign_id='reign-1'`,[worldId]));
  assert.deepEqual(reign,[{team_id:"champions",defenses:0,status:"ACTIVE"}],
   "A DQ win by unformed challengers cannot change or defend the title");
  const teamCount=await withWorldTransaction(db.pool,tx=>tx.query<{count:number}>(`
   SELECT count(*)::integer AS count FROM ppw_tag_teams
   WHERE world_id=$1`,[worldId]));
  assert.equal(teamCount[0]?.count,1,
   "The non-transfer winner pair must not become a fabricated active World team");
  await assert.rejects(withWorldTransaction(db.pool,tx=>tx.query(`
   UPDATE ppw_championship_contests SET title_changed=true
   WHERE world_id=$1 AND show_id=$2`,[worldId,showId])),
   /ppw_title_contest_one_winner/,
   "No title change may be recorded without an active team holder");
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_championship_contests","ppw_championship_reigns",
    "ppw_championships","ppw_ledger_events","ppw_tag_team_members",
    "ppw_tag_teams","ppw_completed_show_matches","ppw_completed_shows",
    "ppw_people","ppw_promotions"])
    await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[worldId]);
  }).finally(()=>db.close());
 }
});

test("certified earlier same-week injury permits tag career settlement, not future-week replay",{
 skip:!url?"No disposable PostgreSQL":false,
},async()=>{
 const db=postgresPool(url!,3),worldId="same-week-tag-"+randomUUID();
 const promotionId="indie",people=["a","b","c","d"];
 const before={fatigue:14,wear:11,momentum:73,recognition:70,popularity:65};
 const after={fatigue:16.3,wear:11.5,momentum:74,recognition:70.02,popularity:65.01};
 const projection=(week:number,showId:string,b=before,a=after)=>({
  worldId,showId,year:1,week,projections:[{
   slotId:"main",multi:null,tag:{
    layout:{participants:people.map(personId=>({personId}))},
    result:{actualWinnerSide:"B",
     members:people.map((personId,i)=>({
      personId,sideId:i<2?"A":"B",won:i>=2,injury:null,before:b,after:a
     }))
    }
   }
  }]
 }) as unknown as Parameters<typeof settleCanonicalTagCareerConsequences>[1];
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Same-week medical settlement",
    seed:913,rulesetVersion:"test"});
   await addPromotion(tx,worldId,{id:promotionId,name:"Indie",tier:"LOCAL"});
   for(const personId of people)
    await tx.query("INSERT INTO ppw_people(world_id,person_id,name,booking_division,in_ring_quality,match_craft,presentation,stamina,safety,fatigue,wear,popularity,recognition,momentum) VALUES($1,$2,$2,'MEN',78,82,75,85,91,14,11,65,70,73)",[worldId,personId]);
   for(const showId of ["prior","current"]){
    const receipt=canonicalCompletedShowReceipt({
     worldId,promotionId,showId,year:1,week:1,resolutionId:"same-week",
     crowdResponse:70,matches:[{matchId:"main",position:0,
      crowdResponse:70,actualFinish:"CLEAN_PIN",actualWinnerSide:"B"}],
     segments:[]});
    const digest=createHash("sha256").update(receipt).digest("hex");
    await tx.query("INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest) VALUES($1,$2,$3,1,1,'same-week',70,$4::jsonb,$5)",[worldId,promotionId,showId,receipt,digest]);
    await tx.query("INSERT INTO ppw_completed_show_matches(world_id,show_id,match_id,position,crowd_response,actual_finish,actual_winner_side) VALUES($1,$2,'main',0,70,'CLEAN_PIN','B')",[worldId,showId]);
   }
   await tx.query("INSERT INTO ppw_medical_absences(world_id,person_id,show_id,match_id,injured_week_index,cleared_week_index,weeks_out,severity,status) VALUES($1,'a','prior','main',0,2,2,'MINOR','ACTIVE')",[worldId]);
   await tx.query("UPDATE ppw_people SET status='INJURED' WHERE world_id=$1 AND person_id='a'",[worldId]);
  });
  assert.deepEqual(await withWorldTransaction(db.pool,tx=>
   settleCanonicalTagCareerConsequences(tx,projection(1,"current"))),
   {performers:4,matches:1,injuries:0});
  const played=await withWorldTransaction(db.pool,tx=>tx.query<{
   person_id:string;status:string;momentum:number
  }>("SELECT person_id,status,momentum FROM ppw_people WHERE world_id=$1 ORDER BY person_id",[worldId]));
  assert.equal(played.length,4);
  assert.equal(played[0]!.status,"INJURED");
  assert.ok(played.every(p=>p.momentum===after.momentum));
  await assert.rejects(withWorldTransaction(db.pool,tx=>
   settleCanonicalTagCareerConsequences(tx,projection(2,"future",after,{
    ...after,momentum:76}))),/Scored tag wrestler baseline changed or missing/);
  const unchanged=await withWorldTransaction(db.pool,tx=>tx.query<{
   person_id:string;momentum:number
  }>("SELECT person_id,momentum FROM ppw_people WHERE world_id=$1 ORDER BY person_id",[worldId]));
  assert.ok(unchanged.every(p=>p.momentum===after.momentum),
   "Rejected settlement rolls back other wrestlers' updates atomically");
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_tag_match_career_effects","ppw_medical_absences",
    "ppw_completed_show_matches","ppw_completed_shows",
    "ppw_people","ppw_promotions"])
    await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[worldId]);
  }).finally(()=>db.close());
 }
});
