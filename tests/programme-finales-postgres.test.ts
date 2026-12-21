import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {saveCardEditorAsActor,showCardEditorAsActor} from "../src/api/world-service.js";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {startProgramme,chooseProgrammeFinale,readProgrammeWorkspace}
 from "../src/db/programme-workspace.js";
import {settleCompletedProgrammeHistory}
 from "../src/db/programme-resolution-history.js";
import type {CompletedShowReceipt} from "../src/domain/completed-show-receipt.js";

const url=process.env.PPW_NEON_TEST_URL;
test("a booked programme finale cannot close a feud until its exact angle happens in certified PostgreSQL",
 {skip:!url?"No disposable PostgreSQL":false},async()=>{
 const db=postgresPool(url!,4),uuid=randomUUID();
 const worldId="payoff-"+uuid,promotionId="promo-"+uuid,playerId="player-"+uuid;
 const alice="alice-"+uuid,bob="bob-"+uuid;
 const scope={worldId,promotionId,playerId};
 let programmeId="";
 const receipt=(showId:string,week:number,slotId:string,
  outcome:"HAPPENS"|"REFUSED"|"INTERRUPTED",
  kind:"CONFRONTATION"|"PROMO"="CONFRONTATION"):CompletedShowReceipt=>({
  worldId,promotionId,showId,year:1,week,
  resolutionId:"resolution-"+showId,crowdResponse:75,matches:[],
  segments:[{slotId,position:0,kind,
   outcome,crowdResponse:79}]
 });
 const payload=(slotId:string,kind:"CONFRONTATION"|"PROMO"="CONFRONTATION")=>({slotId,kind,
  actorIds:[alice],targetIds:[bob],outcome:"HAPPENS",
  participants:[{personId:alice,contractId:"contract-a-"+uuid},
   {personId:bob,contractId:"contract-b-"+uuid}],
  durationMinutes:5,scene:{purpose:slotId==="final-faceoff"?"MAKE_STATEMENT":
   kind==="PROMO"?"REVEAL_MOTIVATION":"BUILD_RIVALRY"},creativeBeat:kind==="PROMO"?
   {kind:"PROMO",purpose:"STATEMENT_OF_INTENT"}:
   {kind:"CONFRONTATION",ending:"STAREDOWN"}});
 const prepare=async(showId:string,week:number,slotId:string,
  kind:"CONFRONTATION"|"PROMO"="CONFRONTATION",bookingClass="REGULAR")=>{
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("INSERT INTO ppw_booking_drafts("+
    "world_id,draft_id,promotion_id,year,week,status,booking_class)"+
    " VALUES($1,$2,$3,1,$4,'DRAFT',$5)",[worldId,showId,promotionId,week,bookingClass]);
   await tx.query("INSERT INTO ppw_card_slots("+
    "world_id,draft_id,slot_id,position,kind,payload)"+
    " VALUES($1,$2,$3,0,'SEGMENT',$4::jsonb)",
    [worldId,showId,slotId,JSON.stringify(payload(slotId,kind))]);
   await tx.query("INSERT INTO ppw_programme_match_activities("+
    "world_id,promotion_id,programme_id,draft_id,slot_id,kind)"+
    " VALUES($1,$2,$3,$4,$5,'SEGMENT')",
    [worldId,promotionId,programmeId,showId,slotId]);
  });
 };
 const complete=async(showId:string,week:number,slotId:string,
  outcome:"HAPPENS"|"REFUSED"|"INTERRUPTED",
  kind:"CONFRONTATION"|"PROMO"="CONFRONTATION")=>{
  const r=receipt(showId,week,slotId,outcome,kind);
  return withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_booking_drafts SET status='SUBMITTED'"+
    " WHERE world_id=$1 AND draft_id=$2",[worldId,showId]);
   await tx.query("INSERT INTO ppw_completed_shows("+
    "world_id,promotion_id,show_id,year,week,resolution_id,"+
    "crowd_response,receipt_json,receipt_digest)"+
    " VALUES($1,$2,$3,1,$4,$5,75,$6::jsonb,$7)",
    [worldId,promotionId,showId,week,r.resolutionId,JSON.stringify(r),"f".repeat(64)]);
   return settleCompletedProgrammeHistory(tx,{
    worldId,promotionId,showId,year:1,week,eventImportance:75,
    matches:[]
   },r);
  });
 };
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Programme Payoff",seed:117,rulesetVersion:"test"});
   await addPromotion(tx,worldId,{id:promotionId,name:"Payoff Wrestling",tier:"LOCAL"});
   await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[playerId]);
   await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status)"+
    " VALUES($1,$2,'ACTIVE')",[worldId,playerId]);
   await tx.query("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id)"+
    " VALUES($1,$2,$3)",[worldId,playerId,promotionId]);
   for(const [i,person] of [alice,bob].entries()){
    await tx.query("INSERT INTO ppw_people("+
     "world_id,person_id,name,booking_division)"+
     " VALUES($1,$2,$3,'MEN')",[worldId,person,i?"Bob":"Alice"]);
    await tx.query("INSERT INTO ppw_contracts("+
     "world_id,contract_id,person_id,promotion_id,family,status,remaining_dates,expires_week_index)"+
     " VALUES($1,$2,$3,$4,'EXCLUSIVE','SIGNED',NULL,52)",
     [worldId,"contract-"+(i?"b":"a")+"-"+uuid,person,promotionId]);
   }
  });
  const started=await startProgramme(db.pool,{...scope,requestId:"start",
   expectedRevision:0,sideA:[{kind:"PERSON",refId:alice}],
   sideB:[{kind:"PERSON",refId:bob}]});
  assert.equal(started.status,"APPLIED");
  if(started.status!=="APPLIED")throw Error("No programme");
  programmeId=started.result.programmeId;
  await withWorldTransaction(db.pool,tx=>tx.query(
   "UPDATE ppw_programmes SET creative_intent=$4::jsonb WHERE world_id=$1 AND promotion_id=$2 AND programme_id=$3",
   [worldId,promotionId,programmeId,JSON.stringify({
    blueprintId:"REDEMPTION",motivation:"Make amends",audienceGoal:"Respect",destination:"A final challenge",
   })]));
  const rewards=()=>withWorldTransaction(db.pool,tx=>tx.query<{beat_id:string;slot_id:string}>(
   "SELECT beat_id,slot_id FROM ppw_programme_blueprint_rewards WHERE world_id=$1 ORDER BY beat_id",
   [worldId]));

  await prepare("week1",1,"staredown");
  await assert.rejects(chooseProgrammeFinale(db.pool,{...scope,programmeId,
   requestId:"wrong",expectedRevision:1,
   showId:"week1",slotId:"missing",payoff:"FINAL_CONFRONTATION"}),
   /Book this match or angle/);
  await assert.rejects(chooseProgrammeFinale(db.pool,{...scope,programmeId,
   playerId:"other",requestId:"intruder",expectedRevision:1,
   showId:"week1",slotId:"staredown",payoff:"FINAL_CONFRONTATION"}),
   /accessible|denied|owned/i);
  const planned=await chooseProgrammeFinale(db.pool,{...scope,programmeId,
   requestId:"plan-1",expectedRevision:1,
   showId:"week1",slotId:"staredown",payoff:"FINAL_CONFRONTATION"});
  assert.equal(planned.status,"APPLIED");
  assert.equal((await chooseProgrammeFinale(db.pool,{...scope,programmeId,
   requestId:"plan-1",expectedRevision:1,
   showId:"week1",slotId:"staredown",payoff:"FINAL_CONFRONTATION"})).status,"REPLAYED");
  let view=await readProgrammeWorkspace(db.pool,scope);
  let current=view.programmes.find(x=>x.programmeId===programmeId)!;
  assert.equal(current.status,"ACTIVE");
  assert.equal(current.finale?.payoff,"FINAL_CONFRONTATION");
  assert.equal(current.finale?.resolvedWeekIndex,null);
  assert.equal(current.plannedActivity[0]?.segmentKind,"CONFRONTATION");
  // A scripted non-event cannot count as a finale or manufacture a history chapter.
  assert.deepEqual(await complete("week1",1,"staredown","INTERRUPTED"),
   {recorded:0,programmes:0});
  view=await readProgrammeWorkspace(db.pool,scope);
  current=view.programmes.find(x=>x.programmeId===programmeId)!;
  assert.equal(current.status,"ACTIVE");
  assert.equal(current.finale?.resolvedWeekIndex,null);
  await withWorldTransaction(db.pool,tx=>tx.query(
   "UPDATE ppw_worlds SET week=2 WHERE world_id=$1",[worldId]));
  assert.deepEqual(await rewards(),[],"An interrupted segment cannot earn its Blueprint stage");
  await prepare("week2-first-promo",2,"first-promo","PROMO");
  assert.deepEqual(await complete("week2-first-promo",2,"first-promo","HAPPENS","PROMO"),
   {recorded:1,programmes:1});
  assert.deepEqual(await rewards(),[{beat_id:"own",slot_id:"first-promo"}]);
  // A solo promo is a valid owner-authored final chapter: no compulsory
  // betrayal, attack, alliance, title change or actual match is invented.
  await prepare("week2",2,"final-faceoff","PROMO","PREMIUM");
  const replanned=await chooseProgrammeFinale(db.pool,{...scope,programmeId,
   requestId:"plan-2",expectedRevision:2,
   showId:"week2",slotId:"final-faceoff",payoff:"FINAL_CHAPTER"});
  assert.equal(replanned.status,"APPLIED");
  const resolved=await complete("week2",2,"final-faceoff","HAPPENS","PROMO");
  assert.deepEqual(resolved,{recorded:1,programmes:1});
  view=await readProgrammeWorkspace(db.pool,scope);
  current=view.programmes.find(x=>x.programmeId===programmeId)!;
  assert.equal(current.status,"COMPLETED");
  assert.equal(current.endedWeekIndex,1);
  assert.equal(current.finale?.resolvedWeekIndex,1);
  assert.equal(current.finale?.resolvedCrowdResponse,79);
  assert.equal(current.segmentCount,2);
  assert.equal(current.blueprintProgress?.beats.at(-1)?.status,"AVAILABLE",
   "The authored finale can close the rivalry before a Build beat, without Blueprint payoff credit");
  assert.deepEqual(await rewards(),[{beat_id:"own",slot_id:"first-promo"}]);
  const impacts=await withWorldTransaction(db.pool,tx=>tx.query<{slot_id:string;impact:number}>(
   "SELECT slot_id,impact FROM ppw_programme_resolved_activities WHERE world_id=$1 ORDER BY impact DESC",
   [worldId]));
  assert.deepEqual(impacts,[{slot_id:"first-promo",impact:86.6},{slot_id:"final-faceoff",impact:78.6}]);
  assert.deepEqual(await withWorldTransaction(db.pool,tx=>tx.query(
    "SELECT event_type FROM ppw_ledger_events WHERE world_id=$1"+
    " AND event_type='PROGRAMME_FINALE_DELIVERED'",[worldId])),
   [{event_type:"PROGRAMME_FINALE_DELIVERED"}]);
  // A real match finale follows the same server path. A second active
  // programme after the completed story is legal; the result isn't invented.
  await withWorldTransaction(db.pool,tx=>tx.query(
   "UPDATE ppw_worlds SET week=3 WHERE world_id=$1",[worldId]));
  const second=await startProgramme(db.pool,{...scope,requestId:"new-programme",
   expectedRevision:3,sideA:[{kind:"PERSON",refId:alice}],
   sideB:[{kind:"PERSON",refId:bob}]});
  assert.equal(second.status,"APPLIED");
  if(second.status!=="APPLIED")throw Error("Could not start second programme");
  const newProgramme=second.result.programmeId;
  programmeId=newProgramme;
  await withWorldTransaction(db.pool,tx=>tx.query(
   "UPDATE ppw_programmes SET creative_intent=$4::jsonb WHERE world_id=$1 AND promotion_id=$2 AND programme_id=$3",
   [worldId,promotionId,newProgramme,JSON.stringify({
    blueprintId:"UNDERDOG",motivation:"Earn a chance",audienceGoal:"Hope",destination:"A last match",
   })]));
  await prepare("build-show",3,"confrontation");
  assert.deepEqual(await complete("build-show",3,"confrontation","HAPPENS"),
   {recorded:1,programmes:1});
  await withWorldTransaction(db.pool,async tx=>{
   const pair=[
    {personId:alice,contractId:"contract-a-"+uuid},
    {personId:bob,contractId:"contract-b-"+uuid}];
   await tx.query("UPDATE ppw_worlds SET week=4 WHERE world_id=$1",[worldId]);
   await tx.query("INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,"+
    "year,week,status,booking_class) VALUES($1,'final-match-show',$2,1,4,'DRAFT','PREMIUM')",
    [worldId,promotionId]);
   await tx.query("INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)"+
    " VALUES($1,'final-match-show','decider',0,'MATCH',$2::jsonb)",
    [worldId,JSON.stringify({matchType:"SINGLES",
     participants:pair,scriptedWinner:alice,plannedFinish:"CLEAN_PIN",
     plannedLengthMinutes:17,intent:"EPIC"})]);
   await tx.query("INSERT INTO ppw_programme_match_activities("+
    "world_id,promotion_id,programme_id,draft_id,slot_id,kind)"+
    " VALUES($1,$2,$3,'final-match-show','decider','MATCH')",
    [worldId,promotionId,newProgramme]);
  });
  const finalMatchPlan=await chooseProgrammeFinale(db.pool,{...scope,
   programmeId:newProgramme,requestId:"match-finale",expectedRevision:4,
   showId:"final-match-show",slotId:"decider",payoff:"DECISIVE_MATCH"});
  assert.equal(finalMatchPlan.status,"APPLIED");
  await prepare("repeat-build",4,"repeat-confrontation");
  assert.deepEqual(await complete("repeat-build",4,"repeat-confrontation","HAPPENS"),
   {recorded:1,programmes:1});
  const faceOff=(await readProgrammeWorkspace(db.pool,scope)).programmes.find(p=>p.programmeId===newProgramme)!;
  assert.equal(faceOff.recentActivity.find(chapter=>chapter.showId==="repeat-build")?.goHome,true);
  assert.equal(faceOff.recentActivity.find(chapter=>chapter.showId==="build-show")?.goHome,undefined);
  const matchReceipt:CompletedShowReceipt={
   worldId,promotionId,showId:"final-match-show",year:1,week:4,
   resolutionId:"final-match-receipt",crowdResponse:83,
   matches:[{matchId:"decider",position:0,crowdResponse:86,
    actualFinish:"CLEAN_PIN",actualWinnerSide:"A"}],segments:[]};
  const certifiedMatch=await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_people SET momentum=50 WHERE world_id=$1",[worldId]);
   await tx.query("UPDATE ppw_booking_drafts SET status='SUBMITTED'"+
    " WHERE world_id=$1 AND draft_id='final-match-show'",[worldId]);
   await tx.query("INSERT INTO ppw_completed_shows("+
    "world_id,promotion_id,show_id,year,week,resolution_id,"+
    "crowd_response,receipt_json,receipt_digest)"+
    " VALUES($1,$2,'final-match-show',1,4,$3,83,$4::jsonb,$5)",
    [worldId,promotionId,matchReceipt.resolutionId,
     JSON.stringify(matchReceipt),"d".repeat(64)]);
   return settleCompletedProgrammeHistory(tx,{worldId,promotionId,
    showId:"final-match-show",year:1,week:4,eventImportance:85,
    matches:[{slotId:"decider",executionQuality:81}]},matchReceipt);
  });
  assert.deepEqual(certifiedMatch,{recorded:1,programmes:1});
  assert.deepEqual(await withWorldTransaction(db.pool,tx=>tx.query(
   "SELECT name,momentum FROM ppw_people WHERE world_id=$1 ORDER BY name",[worldId])),[
   {name:"Alice",momentum:51.2},{name:"Bob",momentum:50},
  ]);
  const postMatch=await readProgrammeWorkspace(db.pool,scope);
  const secondHistory=postMatch.programmes.find(x=>x.programmeId===newProgramme)!;
  assert.equal(secondHistory.status,"COMPLETED");
  assert.equal(secondHistory.matchCount,1);
  assert.equal(secondHistory.sideAWins,1);
  assert.equal(secondHistory.finale?.resolvedWinnerSide,"A");
  assert.equal(secondHistory.finale?.resolvedCrowdResponse,86);
  assert.equal(secondHistory.finale?.resolvedWeekIndex,3);
  assert.equal(secondHistory.blueprintProgress?.beats.at(-1)?.status,"PLAYED");
  assert.deepEqual(await withWorldTransaction(db.pool,tx=>tx.query(
   "SELECT beat_id,slot_id,reward_impact FROM ppw_programme_blueprint_rewards "+
   "WHERE world_id=$1 ORDER BY beat_id",[worldId])),[
   {beat_id:"defy",slot_id:"confrontation",reward_impact:4},
   {beat_id:"earn-the-chance",slot_id:"decider",reward_impact:4},
   {beat_id:"own",slot_id:"first-promo",reward_impact:8},
  ]);
  // Duplicate show settlement cannot publish a second payoff.
  assert.deepEqual(await withWorldTransaction(db.pool,tx=>
   settleCompletedProgrammeHistory(tx,{
    worldId,promotionId,showId:"week2",year:1,week:2,
    eventImportance:75,matches:[]
   },receipt("week2",2,"final-faceoff","HAPPENS","PROMO"))),
   {recorded:0,programmes:0});

  const continuationInput={...scope,requestId:"continue-rivalry",
   expectedRevision:5,sideA:[{kind:"PERSON" as const,refId:alice}],
   sideB:[{kind:"PERSON" as const,refId:bob}],followUpTo:newProgramme};
  await assert.rejects(startProgramme(db.pool,{...continuationInput,
   requestId:"invalid-prior-rivalry",followUpTo:"other-promotions-rivalry"}),
   /completed rivalry with a performer/);
  const continuing=await startProgramme(db.pool,continuationInput);
  assert.equal((await startProgramme(db.pool,continuationInput)).status,"REPLAYED");
  assert.equal(continuing.status,"APPLIED");
  if(continuing.status!=="APPLIED")throw new Error("Could not start continuing rivalry");
  const continuedId=continuing.result.programmeId;
  const context={pool:db.pool,actor:{playerId}};
  for(const [week,finish] of [[5,"COUNT_OUT"],[6,"DISQUALIFICATION"]] as const){
   const showId="keep-going-"+week,slotId="rival-match";
   await withWorldTransaction(db.pool,async tx=>{
    await tx.query("UPDATE ppw_worlds SET week=$2 WHERE world_id=$1",[worldId,week]);
    await tx.query("INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status)"+
     " VALUES($1,$2,$3,1,$4,'DRAFT')",[worldId,showId,promotionId,week]);
   });
   const card=await showCardEditorAsActor(context,worldId,promotionId,showId);
   const changed=await saveCardEditorAsActor(context,{...scope,showId,
    requestId:showId,expectedRevision:card.worldRevision,runningOrder:[slotId],segments:[],
    matches:[{slotId,payload:{matchType:"SINGLES",participants:[
     {personId:alice,contractId:"contract-a-"+uuid},{personId:bob,contractId:"contract-b-"+uuid}],
     scriptedWinner:alice,intent:"COMPETITIVE",storyIntent:"KEEP_GOING",
     plannedFinish:finish,plannedLengthMinutes:16}}]});
   assert.equal(changed.status,"APPLIED");
   const saved=await showCardEditorAsActor(context,worldId,promotionId,showId);
   assert.equal((saved.slots[0]?.payload as {storyIntent?:string}).storyIntent,"KEEP_GOING");
   await assert.rejects(chooseProgrammeFinale(db.pool,{...scope,programmeId:continuedId,
    requestId:"cannot-close-"+week,expectedRevision:saved.worldRevision,
    showId,slotId,payoff:"DECISIVE_MATCH"}),/doesn't support this payoff/);
   const certified:CompletedShowReceipt={worldId,promotionId,showId,year:1,week,
    resolutionId:"resolution-"+showId,crowdResponse:72,segments:[],
    matches:[{matchId:slotId,position:0,actualFinish:finish,actualWinnerSide:"A",crowdResponse:72}]};
   await withWorldTransaction(db.pool,async tx=>{
    await tx.query("UPDATE ppw_booking_drafts SET status='SUBMITTED'"+
     " WHERE world_id=$1 AND draft_id=$2",[worldId,showId]);
    await tx.query("INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,"+
     "year,week,resolution_id,crowd_response,receipt_json,receipt_digest)"+
     " VALUES($1,$2,$3,1,$4,$5,72,$6::jsonb,$7)",
     [worldId,promotionId,showId,week,certified.resolutionId,JSON.stringify(certified),"e".repeat(64)]);
    assert.deepEqual(await settleCompletedProgrammeHistory(tx,{...scope,
     showId,year:1,week,eventImportance:65,matches:[{slotId,executionQuality:65}]},certified),
    {recorded:1,programmes:1});
   });
  }
  const continued=(await readProgrammeWorkspace(db.pool,scope)).programmes
   .find(p=>p.programmeId===continuedId)!;
  assert.equal(continued.status,"ACTIVE");
  assert.equal(continued.followUpTo,newProgramme);
  assert.equal(continued.startedWeekIndex,3);
  assert.equal(continued.finale,null);
  assert.equal(continued.sideAWins,2);
  assert.ok(continued.repetition>0);
  assert.ok(continued.recentActivity.every(chapter=>chapter.storyContinued===true));
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of [
    "ppw_programme_finales","ppw_programme_postshow_directions",
    "ppw_programme_resolved_activities","ppw_completed_show_segments",
    "ppw_completed_show_matches","ppw_completed_shows",
    "ppw_programme_match_activities","ppw_card_slots","ppw_booking_drafts",
    "ppw_ledger_events","ppw_command_receipts","ppw_programme_creative_agreements",
    "ppw_programme_side_refs","ppw_programme_participants","ppw_programmes",
    "ppw_contracts","ppw_people","ppw_promotion_controls",
    "ppw_memberships","ppw_promotions"
   ])await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=$1",[playerId]);
   await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[worldId]);
  });
  db.close();
 }
});
