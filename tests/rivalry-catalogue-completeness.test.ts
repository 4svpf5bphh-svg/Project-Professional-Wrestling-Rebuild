import {isAuthorityMatchPurpose,isHandshakePurpose} from "../src/domain/angle-scene.js";
import {broadcastAngleStakesLine,performedAngleStakes} from "../src/domain/broadcast-stakes.js";
import {angleSceneFit} from "../src/domain/angle-scene-fit.js";
import {MATCH_STORY_INTENTS,matchStoryContinues} from "../src/domain/match-story-intent.js";
import {certifiedProgrammeBeatSignature} from "../src/domain/programme-beat-signature.js";
import assert from "node:assert/strict";
import test from "node:test";
import {cardWriter,type EditedMatchSlot,type EditedSegmentSlot} from "../src/db/show-card-editor.js";
import type {CompletedShowView,ShowResultEntry} from "../src/db/show-results-view.js";
import {chooseWeeklyAwards,composeWorldNews,type WorldNewsStory} from "../src/db/world-news.js";
import {
 ANGLE_INTENSITIES,ANGLE_VISUALS,angleLocationsFor,anglePurposesFor,
 angleSceneLabel,angleSceneLocationPhrase,initialAngleScene,type AngleScene,
} from "../src/domain/angle-scene.js";
import {angleSequenceRoles} from "../src/domain/angle-sequence.js";
import {normalizeBookableMatch,type BookableMatch} from "../src/domain/bookable-match.js";
import {readCanonicalMatchLayout} from "../src/domain/match-sides.js";
import {
 MATCH_STIPULATIONS,permittedStipulationFinishes,stipulationLabel,stipulationScoringFinish,
 type MatchStipulation,
} from "../src/domain/match-stipulations.js";
import {validatePostMatchLinks} from "../src/domain/post-match-links.js";
import {validateProgrammeAngleLinks} from "../src/domain/programme-match-links.js";
import {PROGRAMME_PAYOFFS,certifiedFinaleDelivered,eligibleProgrammePayoffs,
 type ProgrammePayoff} from "../src/domain/programme-finales.js";
import {SEGMENT_BOOKING_RULES} from "../src/domain/segment-booking.js";
import {authoredConsequenceIntents} from "../src/domain/segment-consequences.js";
import {describeAuthoredSegment} from "../src/domain/segment-results.js";
import {buildVerifiedRingsideFallback,ringsideBrief,ringsideFacts,ringsideStipulationNote,verifiedRingsideDialogue}
 from "../src/domain/ringside-editorial.js";
import {directRingsideAngle,directRingsideMatch} from "../src/domain/ringside-narrative-director.js";
import {showReactionWire} from "../src/domain/show-reaction-wire.js";
import {projectPopFeed} from "../src/domain/pop-social.js";
import {projectHotTagNewsWrestlerPost,projectHotTagShowWrestlerPosts} from "../src/domain/hot-tag-wrestler-voice.js";
import {localPostShowVoiceCopy,postShowVoiceBrief,validatePostShowVoiceCopy} from "../src/domain/postshow-voice-batch.js";
import {weeklyDisplaySummary,weeklyHotTagThread,weeklyShowMomentSlot} from "../src/domain/weekly-world-editorial.js";
import {reviewCompletedEntry} from "../src/domain/show-broadcast-review.js";
import {replayVerifiedMatchFinish} from "../src/domain/show-finish-replay.js";
import {contradictsNoWinner,describeMatchFinish,supportsNoWinnerFinish} from "../src/domain/show-match-story.js";
import {matchesBlueprintBeat,STORY_BLUEPRINTS} from "../src/domain/story-blueprints.js";
import {adaptBookedSinglesMatch,adaptBookedTagReadiness,adaptBookedMultiIndividualReadiness}
 from "../src/simulation/booked-match-adapter.js";
import {isBookableMatchFinish,NO_WINNER_MATCH_FINISHES} from "../src/simulation/legacy/match-finishes.js";
import {scoreArchivedSinglesBeforeInjuries} from "../src/simulation/legacy/match-scoring.js";
import {defaultMatchStyleForIntent} from "../src/simulation/legacy/match-style.js";
import {evaluateAuthoredSegmentCrowd} from "../src/simulation/legacy/segment-crowd.js";
import {stipulatedMatchStyle} from "../src/simulation/legacy/show-pacing.js";
import {SEGMENT_KINDS,type SegmentKind} from "../src/simulation/legacy/show-segments.js";
import {MATCH_INTENTS,type MatchIntent} from "../src/simulation/legacy/types.js";
import {simulateMultiIndividualMatch} from "../src/simulation/multi-individual-match.js";
import {simulateBookedTagMatch} from "../src/simulation/tag-match-simulation.js";
import {angleCastStageReadiness,angleCastingReadiness,matchCastingReadiness} from "../src/ui/card-booking-readiness.js";
import {assignPerformer,bookedMatchHeadline,buildBookedMatch,changeMatchIntent,changeMatchStipulation,
 FORMATS,GUIDED_MATCH_INTENT_LABELS,newEditorMatch,resizeMatch,restoreEditorMatch,type Format} from "../src/ui/card-editor-model.js";
import {
 ANGLE_TYPES,VIDEO_PURPOSES,addSegmentPerson,buildEditorSegment,newEditorSegment,restoreEditorSegment,
 type EditorSegment,
} from "../src/ui/card-segment-model.js";
import {startBlueprintBeatBooking} from "../src/ui/story-blueprint-starter.js";
import {storyLabel} from "../src/domain/story-commitment.js";
import {MATCH_STAKES_KINDS,describeMatchStakesOutcome,matchStakesLabel,stakesTriggeredForLoser} from "../src/domain/match-stakes.js";
import {careerLine} from "../src/domain/career-episodes.js";

const talent=["Alex Stone","Bill Reyes","Casey Kane","Devon Lake",
 "Ellis King","Frank Moss","Glen Fox","Harley Shaw","Isaac Finn","Jack West"].map((name,index)=>({
 personId:`person-${index}`,contractId:`deal-${index}`,name,
 popularity:60,presentation:65,momentum:55,
}));
const names=new Map(talent.map(person=>[person.personId,person.name]));
const matchPeople=[talent[0]!,talent[2]!];
const match={slotId:"earlier-bout",payload:{
 matchType:"SINGLES",family:"INDIVIDUAL",participants:matchPeople,
 sides:[
  {sideId:"A",participants:[matchPeople[0]]},
  {sideId:"B",participants:[matchPeople[1]]},
 ],
 scriptedWinnerSide:"A",scriptedWinner:matchPeople[0]!.personId,plannedFinish:"CLEAN_PIN",
}};

function castAngle(kind:SegmentKind):EditorSegment{
 const rules=SEGMENT_BOOKING_RULES[kind];
 let angle=newEditorSegment(`angle-${kind}`,kind);
 for(const actor of talent.slice(0,rules.minActors))
  angle=addSegmentPerson(angle,"actors",actor);
 if(rules.minTargets)
  angle=addSegmentPerson(angle,"targets",talent[2]!);
 if(kind==="POST_MATCH_ASSAULT")angle.sourceMatchSlotId=match.slotId;
 if(kind==="STABLE_INVITATION"||kind==="STABLE_EXIT"||kind==="STABLE_RECONCILIATION")
  angle.stableId="faction";
 if(kind==="STABLE_INVITATION"||kind==="STABLE_RECONCILIATION")
  angle.stableDecision="ACCEPTED";
 return angle;
}

function assertPlayerCopy(copy:string,option:string){
 assert.ok(copy.trim(),`${option} has empty player copy`);
 assert.doesNotMatch(copy,/[A-Z]{3,}_[A-Z]/,option);
}

function assertCardPayload(bout:EditedMatchSlot,angles:readonly EditedSegmentSlot[],option:string){
 const runningOrder=[bout.slotId,...angles.map(angle=>angle.slotId)];
 // cardWriter validates incoming payloads before it opens any transaction.
 // Contract, show and World checks need the separate PostgreSQL fixture.
 assert.doesNotThrow(()=>cardWriter({
  worldId:"world",playerId:"player",promotionId:"promotion",showId:"show",
  requestId:"request",expectedRevision:0,matches:[bout],segments:angles,runningOrder,
 },"PLAYER"),option);
 validatePostMatchLinks([bout],angles,runningOrder);
}

function assertBookableAngle(angle:EditorSegment,option:string){
 const readiness=angleCastingReadiness(angle);
 assert.ok(readiness.complete,`${option}: ${readiness.hint}`);
 const saved=buildEditorSegment(angle);
 assertCardPayload(match,[{slotId:angle.slotId,payload:saved,programmeId:angle.programmeId}],option);
 assert.deepEqual(saved.scene,angle.scene,option);
 const [resolved]=evaluateAuthoredSegmentCrowd([{
  segment:saved,performers:talent,storylineHeat:55,repetitionCount:0,
 }]);
 assert.ok(Number.isFinite(resolved?.crowdResponse),`${option} crowd response`);
 for(const editorial of [false,true]){
  const {headline,summary}=describeAuthoredSegment(saved,names,editorial);
  assertPlayerCopy(headline,option);
  assertPlayerCopy(summary,option);
 }
 return saved;
}

function castMatch(stipulation:MatchStipulation,format:Format="SINGLES"){
 let bout=newEditorMatch("rivalry-bout",format);
 if(format==="BATTLE_ROYAL")bout=resizeMatch(bout,6);
 for(const [side,positions] of bout.teams.entries())
  for(const position of positions.keys())
   bout=assignPerformer(bout,side,position,talent[side*positions.length+position]!);
 return changeMatchStipulation(bout,stipulation);
}

const wrestlers=new Map(talent.map(({personId,popularity,momentum,presentation})=>[personId,{
 skills:{inRingQuality:78,matchCraft:75,presentation,stamina:85,safety:90},
 popularity,recognition:65,momentum,fatigue:10,wear:5,
}]));

function assertMatchResult(bout:BookableMatch,slotId:string,option:string){
 const plannedFinish=bout.matchType==="BATTLE_ROYAL"?"CLEAN_PIN":stipulationScoringFinish(bout.plannedFinish);
 assert.ok(isBookableMatchFinish(plannedFinish),`${option} scoring finish`);
 const scoring={worldSeed:"14",matchId:slotId,order:1,eventImportance:65,
  intent:bout.intent,style:stipulatedMatchStyle(bout.stipulation??"STANDARD",
   defaultMatchStyleForIntent(bout.intent)),plannedFinish,plannedLengthMinutes:bout.plannedLengthMinutes,
  chemistryModifier:0,stipulation:bout.stipulation};
 const layout=readCanonicalMatchLayout(bout);
 const simulation={...scoring,layout,wrestlers,injuryRateMultiplier:0,mediaReach:80,isMainEvent:true};
 let score;
 if(bout.family==="TEAMS")score=simulateBookedTagMatch(simulation).score;
 else if(layout.sides.length>2)score=simulateMultiIndividualMatch(simulation).score;
 else{
  const saved=adaptBookedSinglesMatch({...bout,plannedFinish},wrestlers);
  const [a,b]=saved.personIds;
  assert.equal(saved.intent,bout.intent,option);
  score=scoreArchivedSinglesBeforeInjuries({...scoring,intent:saved.intent,
   style:saved.explicitStyle?saved.style:null,people:[wrestlers.get(a)!,wrestlers.get(b)!],
  });
 }
 assert.ok(Number.isFinite(score.crowdResponse),`${option} crowd response`);
 assert.ok(Number.isFinite(score.executionQuality),`${option} execution`);
 assert.ok(Number.isFinite(score.criticalRatingStars),`${option} match rating`);
 const sides=layout.sides.map(side=>side.participants.map(person=>names.get(person.personId)!));
 const winnerNames=sides[layout.sides.findIndex(side=>side.sideId===bout.scriptedWinnerSide)]??[];
 const copy=describeMatchFinish({actualFinish:bout.plannedFinish,actualWinnerSide:bout.scriptedWinnerSide,
  winnerNames,participants:sides.flat(),ironMan:bout.stipulation==="IRON_MAN"});
 assertPlayerCopy(copy.headline,option);
 assertPlayerCopy(copy.summary,option);
 assert.doesNotMatch(copy.summary,/^The referee brought the match to a close\./,option);
 const baseFormat=bout.matchType==="BATTLE_ROYAL"?"BATTLE ROYAL":
  bout.family==="TEAMS"?`${sides[0]!.length}v${sides[0]!.length}`:
  sides.length===2?"SINGLES":`${sides.length}-WAY`;
 const format=bout.stipulation?stipulationLabel(bout.stipulation)+" · "+baseFormat:baseFormat;
 const entry={
  slotId,position:0,type:"MATCH",outcome:bout.plannedFinish,...copy,
  crowdResponse:score.crowdResponse,actorIds:[],targetIds:[],
  matchContext:{format,intent:bout.intent,plannedMinutes:bout.plannedLengthMinutes,
   sides,winnerNames,championshipContested:Boolean(bout.championshipId),isMainEvent:true,
   sideParticipants:layout.sides.map(side=>side.participants.map(({personId})=>({personId,name:names.get(personId)!}))),
  },
 } satisfies ShowResultEntry;
 const replay=replayVerifiedMatchFinish(entry);
 assert.ok(replay&&replay.tone!=="UNKNOWN",`${option} finish replay`);
 assertPlayerCopy(replay.title,option);
 assertPlayerCopy(replay.description,option);
 return {entry,score};
}

const publicBroadcast={
 show_id:"catalogue-show",promotion_id:"catalogue-promotion",promotion_name:"Test Federation",
 show_name:"Saturday Showcase",crowd_response:82,booking_class:"REGULAR",
};

function publicShow(entry:ShowResultEntry):CompletedShowView{
 return {
  showId:publicBroadcast.show_id,promotionName:publicBroadcast.promotion_name,
  showName:publicBroadcast.show_name,year:1,week:14,crowdResponse:publicBroadcast.crowd_response,
  matchCount:Number(entry.type==="MATCH"),angleCount:Number(entry.type==="SEGMENT"),entries:[entry],
 };
}

function publicMatchRow(entry:ShowResultEntry,payload:BookableMatch,actualWinnerSide:string|null){
 return {...publicBroadcast,slot_id:entry.slotId,position:entry.position,
  payload,rating_stars:4.5,match_crowd:entry.crowdResponse,
  actual_finish:entry.outcome,actual_winner_side:actualWinnerSide};
}

function assertFanCopy(copy:string,option:string){
 assertPlayerCopy(copy,option);
 assert.doesNotMatch(copy,/\b(?:person-\d+|deal-\d+|catalogue-show|\d+\.\d+-star|match engine)\b/i,option);
}

function assertPublicSlot(entry:ShowResultEntry,option:string){
 const show=publicShow(entry);
 const recap=buildVerifiedRingsideFallback(show).slots[0]!;
 const review=reviewCompletedEntry(entry,show.showId);
 assert.equal(recap.slotId,entry.slotId,option);
 for(const copy of [recap.headline,recap.recap,review.headline,...review.paragraphs])
  assertPlayerCopy(copy,option);
 const wire=showReactionWire(show);
 assert.deepEqual(wire.map(({slotId})=>slotId),[entry.slotId],option);
 const hotTag=projectPopFeed(show,wire);
 assert.deepEqual(hotTag.map(({slotId})=>slotId),[entry.slotId],option);
 for(const post of [...wire,...hotTag]){
  assertFanCopy(post.text,option);
  if(post.reply)assertFanCopy(post.reply.text,option);
 }
 return {show,recap,wire:wire[0]!,hotTag:hotTag[0]!,review};
}

function assertWeeklyStory(report:WorldNewsStory,show:CompletedShowView,option:string){
 const story={...report,id:report.key,year:show.year,week:show.week,showName:show.showName};
 assertPlayerCopy(story.title,option);
 assertPlayerCopy(weeklyDisplaySummary(story),option);
 const thread=weeklyHotTagThread(story,null);
 assert.ok(thread.some(post=>!post.replyTo),option);
 for(const post of thread)assertFanCopy(post.text,option);
 const slot=show.entries[0]!.slotId;
 const linked=weeklyShowMomentSlot(story,show.showId,[slot]);
 assert.equal(linked,story.id===`${story.sourceKind.toLowerCase()}:${show.showId}:${slot}`?slot:null,option);
 if(linked){
  const shared=projectPopFeed({...show,weeklyPublicThreads:[{slotId:linked,posts:thread}]},showReactionWire(show));
  assert.deepEqual(shared.map(post=>post.text),thread.filter(post=>!post.replyTo).map(post=>post.text),option);
 }
 return story;
}

function assertPublicMatch(entry:ShowResultEntry,payload:BookableMatch,option:string){
 if(!entry.matchContext!.winnerNames.length){
  assertUndecidedPublicMatch(entry,payload);
  return;
 }
 const {show,recap}=assertPublicSlot(entry,option);
 const winner=entry.matchContext!.winnerNames[0]!;
 const direction=directRingsideMatch(entry);
 assert.ok(direction,option);
 assert.ok(recap.recap.includes(winner),option);
 const brief=postShowVoiceBrief(show);
 assert.equal(brief.mainEvent?.slotId,entry.slotId,option);
 assert.deepEqual(brief.mainEvent?.winners,entry.matchContext!.winnerNames,option);
 assert.doesNotMatch(brief.mainEvent!.finish,/unclassified/i,option);
 const shortform=localPostShowVoiceCopy(show);
 assert.equal(shortform?.news?.slotId,entry.slotId,option);
 assert.ok(shortform.news.summary.includes(winner),option);
 assert.doesNotMatch(shortform.news.summary,/in the match in|match match/i,option);
 const [post]=projectHotTagShowWrestlerPosts(show);
 assert.equal(post?.displayName,winner,option);
 assert.equal(post.slotId,entry.slotId,option);
 assertFanCopy(post.text,option);
 if(shortform.wrestler)assert.equal(shortform.wrestler.personId,post.personId,option);
 if(payload.stipulation==="STEEL_CAGE"&&entry.outcome==="SUBMISSION"){
  assert.match(shortform.wrestler?.text??"",/submission/i,option);
  assert.doesNotMatch(shortform.wrestler!.text,/pinfall|three-count/i,option);
  const opponent=brief.wrestler!.opponentNames[0]!;
  const invented={wrestler:{text:"I pinned "+opponent+" in that cage, and I would do it again."}};
  assert.equal(validatePostShowVoiceCopy(brief,invented)?.wrestler??null,null,option);
 }

 const bout=publicMatchRow(entry,payload,payload.scriptedWinnerSide!);
 const reports=composeWorldNews([bout],[],[publicBroadcast],[],names);
 const report=reports.find(row=>row.key==="match:"+show.showId+":"+entry.slotId);
 assert.ok(report,option);
 assert.equal(report.certainty,"CONFIRMED",option);
 assert.ok(report.summary.includes(winner),option);
 if(entry.outcome==="DISQUALIFICATION")assert.match(report.summary,/won by disqualification/i,option);
 else if(entry.outcome==="FOREIGN_OBJECT")assert.match(report.summary,/concealed weapon/i,option);
 else assert.ok(report.summary.includes(entry.summary),option);
 assert.doesNotMatch(report.summary,/match match/i,option);
 const story=assertWeeklyStory(report,show,option);
 const awards=chooseWeeklyAwards([bout],[],names).map(award=>({...award,year:show.year,week:show.week}));
 const weeklyPost=projectHotTagNewsWrestlerPost(story,awards);
 assert.ok(weeklyPost,option);
 assert.ok(entry.matchContext!.sides.flat().includes(weeklyPost.displayName),option);
 assertFanCopy(weeklyPost.text,option);
}

const featuredAngles:ReadonlySet<SegmentKind>=new Set([
 "TURN","ATTACK","POST_MATCH_ASSAULT","DEBUT","STABLE_EXIT","STABLE_INVITATION",
 "RESCUE","CONFRONTATION","CHALLENGE",
]);

function assertPublicAngle(payload:ReturnType<typeof buildEditorSegment>,option:string){
 const mystery=payload.scene?.purpose==="MYSTERY_ATTACK";
 const [score]=evaluateAuthoredSegmentCrowd([{
  segment:payload,performers:talent,storylineHeat:55,repetitionCount:0,
  ...(payload.scene?.purpose==="REVEAL_ATTACKER"?{mysteryContext:{currentWeekIndex:1,openAttacks:[{
   attackShowId:"opening-show",attackSlotId:"mystery-attack",attackWeekIndex:0,
   attackerPersonId:payload.actorIds[0]!,
   victimPersonId:payload.targetIds[0]??talent.find(person=>!payload.actorIds.includes(person.personId))!.personId,
   programmeId:"rivalry",sharedAllyOrStable:true,workingFamiliarity:0,workingAffinity:0,
   sameActiveRivalry:true,attackerIsChampion:false,
  }]}}:{}),
 }]);
 assert.ok(score,option);
 const reveal=score.certifiedReveal;
 const story=describeAuthoredSegment(payload,names,true,null,reveal);
 const performed=story.outcome==="HAPPENS";
 const entry:ShowResultEntry={
  slotId:story.slotId,position:story.position,type:"SEGMENT",segmentKind:story.kind,
  outcome:story.outcome,headline:story.headline,summary:story.summary,segmentEditorial:true,
  crowdResponse:score.crowdResponse,actorIds:[...story.actorIds],targetIds:[...story.targetIds],
  intent:authoredConsequenceIntents(payload)[0]?.intent,
  segmentContext:{
   actorNames:mystery?[]:story.actorIds.map(id=>names.get(id)!),targetNames:story.targetIds.map(id=>names.get(id)!),
   targetPresence:payload.targetPresence??(angleSequenceRoles(payload).mentioned.length?"MENTIONED":null),scene:payload.scene,
   ...(mystery?{mysteryAttack:true as const}:{}),
   ...(reveal?{certifiedReveal:{...reveal,attackerName:names.get(reveal.attackerId)!,victimName:names.get(reveal.victimId)!}}:{}),
   scriptedActions:mystery?undefined:payload.scriptedActions,videoPurpose:payload.videoPurpose??null,
   stableDecision:story.stableDecision??null,turnTargetAlignment:payload.turnTargetAlignment??null,
  },
 };
 const {show,recap,wire,hotTag,review}=assertPublicSlot(entry,option);
 const direction=directRingsideAngle(entry);
 assert.ok(direction,option);
 const featured=performed&&(Boolean(reveal)||featuredAngles.has(story.kind)||isHandshakePurpose(payload.scene?.purpose)||isAuthorityMatchPurpose(payload.scene?.purpose));
 const [wrestler]=projectHotTagShowWrestlerPosts(show);
 assert.equal(Boolean(wrestler),featured,option);
 if(wrestler){
  assert.equal(wrestler.slotId,entry.slotId,option);
  assert.equal(wrestler.personId,mystery?story.targetIds[0]:story.actorIds[story.kind==="RESCUE"?1:0],option);
  assert.equal(postShowVoiceBrief(show).wrestler?.personId,wrestler.personId,option);
  assertFanCopy(wrestler.text,option);
 }
 if(mystery){
  const hiddenName=names.get(payload.actorIds[0]!)!;
  for(const text of [entry.headline,entry.summary,recap.headline,recap.recap,wire.text,hotTag.text,
   review.paragraphs.join(" "),direction.focus,direction.screen,wrestler?.text??"",
   JSON.stringify(ringsideFacts(show)),JSON.stringify(postShowVoiceBrief(show))]){
   assert.ok(!text.includes(hiddenName),`${option} leaked hidden attacker name: ${text}`);
   assert.ok(!text.includes(payload.actorIds[0]!),`${option} leaked hidden attacker id`);
  }
 }

 const row={...publicBroadcast,slot_id:story.slotId,position:story.position,kind:story.kind,
  authored_outcome:story.outcome,angle_crowd:entry.crowdResponse,story_json:story,
  return_preview:payload.videoPurpose==="RETURN_HYPE"};
 const reports=composeWorldNews([], [row],[publicBroadcast],[],names).filter(report=>report.sourceKind==="ANGLE");
 const official=reports.find(report=>report.key==="angle:"+show.showId+":"+entry.slotId);
 const preview=reports.find(report=>report.key==="return:"+show.showId+":"+entry.slotId);
 assert.equal(Boolean(official),featured,option);
 assert.equal(Boolean(preview),performed&&row.return_preview,option);
 const awards=chooseWeeklyAwards([], [row],names).map(award=>({...award,year:show.year,week:show.week}));
 assert.deepEqual(awards.map(award=>award.slotId),performed?[story.slotId]:[],option);
 for(const report of reports){
  const published=assertWeeklyStory(report,show,option);
  assert.equal(published.certainty,report.desk==="OFFICIAL"?"CONFIRMED":"SPECULATION",option);
  const post=projectHotTagNewsWrestlerPost(published,awards);
  assert.equal(Boolean(post),report===official,option);
  if(post)assertFanCopy(post.text,option);
 }
 if(performed){
  assert.equal(recap.recap,story.summary,option);
 }else{
  const status=story.outcome==="REFUSED"?/refused/i:/interrupt/i;
  for(const copy of [recap.recap,review.paragraphs.join(" "),wire.text,hotTag.text,direction.focus])
   assert.match(copy,status,option);
  assert.deepEqual(verifiedRingsideDialogue(entry),[],option);
  assert.deepEqual(ringsideFacts(show).slots[0]!.angle?.scriptedActions,[],option);
  assert.deepEqual(reports,[],option);
 }
 return {entry,show,reports};
}

test("post-match handshake scenes use the exact opposing sides and distinct filmed outcomes",()=>{
 const accepted:EditorSegment={...castAngle("CELEBRATION"),actors:[talent[0]!],targets:[talent[2]!],
  sourceMatchSlotId:match.slotId,scene:{...initialAngleScene("CELEBRATION"),purpose:"RESPECT_HANDSHAKE"}};
 const refused:EditorSegment={...accepted,kind:"CONFRONTATION",slotId:"refused",
  creativeBeat:{kind:"CONFRONTATION",ending:"STAREDOWN"},
  scene:{...initialAngleScene("CONFRONTATION"),purpose:"REFUSED_HANDSHAKE"}};
 for(const scene of [accepted,refused]){
  const payload=assertBookableAngle(scene,scene.scene!.purpose);
  const {entry,reports}=assertPublicAngle(payload,scene.scene!.purpose);
  assert.match(entry.summary,scene.kind==="CELEBRATION"?/shake hands/:/refuses.*offered handshake/);
  assert.ok(reports.some(report=>report.key.startsWith("angle:")&&report.summary.includes("match")));
  assert.deepEqual(buildEditorSegment(restoreEditorSegment(scene.slotId,payload)),payload);
 }
 assert.throws(()=>buildEditorSegment({...accepted,sourceMatchSlotId:null}),/Invalid authored segment/);
 const outside=buildEditorSegment({...accepted,targets:[talent[1]!]});
 assert.throws(()=>validatePostMatchLinks([match],[{slotId:accepted.slotId,payload:outside}],
  [match.slotId,accepted.slotId]),/faced each other/);
 assert.throws(()=>validatePostMatchLinks([match],[accepted,refused].map(scene=>({
  slotId:scene.slotId,payload:buildEditorSegment(scene)
 })),[match.slotId,accepted.slotId,refused.slotId]),/one handshake outcome/);
});

test("return scenes certify scoped absence or cleared injury, scale pop modestly, and stay playable as ordinary appearances",()=>{
 const interruption:EditorSegment={...castAngle("INTERRUPTION"),slotId:"ret-int",
  actors:[talent[0]!],targets:[talent[2]!],
  scene:{...initialAngleScene("INTERRUPTION"),purpose:"SURPRISE_RETURN"}};
 const attack:EditorSegment={...castAngle("ATTACK"),slotId:"ret-atk",
  actors:[talent[0]!],targets:[talent[2]!],
  scene:{...initialAngleScene("ATTACK"),purpose:"SURPRISE_RETURN"}};
 const rescue:EditorSegment={...castAngle("RESCUE"),slotId:"ret-res",
  actors:[talent[1]!,talent[0]!],targets:[talent[2]!],
  scene:{...initialAngleScene("RESCUE"),purpose:"SURPRISE_RETURN"}};
 for(const scene of [interruption,attack,rescue]){
  const payload=assertBookableAngle(scene,scene.slotId);
  assert.deepEqual(buildEditorSegment(restoreEditorSegment(scene.slotId,payload)),payload);
 }
 // Unsupported kinds reject SURPRISE_RETURN.
 assert.throws(()=>buildEditorSegment({...castAngle("PROMO"),
  scene:{...initialAngleScene("PROMO"),purpose:"SURPRISE_RETURN"}}),/Invalid authored segment/);

 const payload=buildEditorSegment(interruption);
 const [ordinary]=evaluateAuthoredSegmentCrowd([{
  segment:payload,performers:talent,storylineHeat:55,repetitionCount:0,
  returnContext:{currentWeekIndex:6,histories:[{personId:talent[0]!.personId,lastAppearedWeekIndex:5}]},
 }]);
 assert.equal(ordinary?.certifiedReturn,undefined);

 const [neverAppeared]=evaluateAuthoredSegmentCrowd([{
  segment:payload,performers:talent,storylineHeat:55,repetitionCount:0,
  returnContext:{currentWeekIndex:6,histories:[{personId:talent[0]!.personId,lastAppearedWeekIndex:null}]},
 }]);
 assert.equal(neverAppeared?.certifiedReturn,undefined);

 const [medBlocked]=evaluateAuthoredSegmentCrowd([{
  segment:payload,performers:talent,storylineHeat:55,repetitionCount:0,
  returnContext:{currentWeekIndex:6,histories:[{personId:talent[0]!.personId,lastAppearedWeekIndex:0,
   medicalAbsence:{injuredWeekIndex:2,clearedWeekIndex:8,weeksOut:6,severity:"MAJOR",status:"ACTIVE"}}]},
 }]);
 assert.equal(medBlocked?.certifiedReturn,undefined);

 const [fourWeeks]=evaluateAuthoredSegmentCrowd([{
  segment:payload,performers:talent,storylineHeat:55,repetitionCount:0,
  returnContext:{currentWeekIndex:6,histories:[{personId:talent[0]!.personId,lastAppearedWeekIndex:2}]},
 }]);
 assert.ok(fourWeeks?.certifiedReturn);
 assert.equal(fourWeeks.certifiedReturn.basis,"ABSENCE");
 assert.equal(fourWeeks.certifiedReturn.weeksAway,4);
 assert.ok(fourWeeks.crowdResponse>ordinary!.crowdResponse);

 const [longCleared]=evaluateAuthoredSegmentCrowd([{
  segment:payload,performers:talent,storylineHeat:70,repetitionCount:0,
  returnContext:{currentWeekIndex:14,histories:[{personId:talent[0]!.personId,lastAppearedWeekIndex:2,
   medicalAbsence:{injuredWeekIndex:2,clearedWeekIndex:14,weeksOut:12,severity:"MAJOR",status:"RECOVERED"}}]},
 }]);
 assert.ok(longCleared?.certifiedReturn);
 assert.equal(longCleared.certifiedReturn.basis,"CLEARED_INJURY");
 assert.ok(longCleared.certifiedReturn.pop>fourWeeks.certifiedReturn.pop);
 assert.ok(longCleared.certifiedReturn.pop<=6);

 // Refused return never certifies a return pop.
 const [refusedReturn]=evaluateAuthoredSegmentCrowd([{
  segment:{...payload,outcome:"REFUSED"},performers:talent,storylineHeat:70,repetitionCount:0,
  returnContext:{currentWeekIndex:14,histories:[{personId:talent[0]!.personId,lastAppearedWeekIndex:2}]},
 }]);
 assert.equal(refusedReturn?.certifiedReturn,undefined);

 // Certified return reaches Results, Ringside, Reaction Wire, Hot Tag and World News.
 const story=describeAuthoredSegment(payload,names,true,fourWeeks.certifiedReturn);
 assert.match(story.headline,/returns to interrupt/);
 assert.match(story.summary,/after 4 weeks away/);
 assert.deepEqual(story.certifiedReturn,fourWeeks.certifiedReturn);
 const entry:ShowResultEntry={
  slotId:story.slotId,position:story.position,type:"SEGMENT",segmentKind:story.kind,
  outcome:story.outcome,headline:story.headline,summary:story.summary,segmentEditorial:true,
  crowdResponse:fourWeeks.crowdResponse,actorIds:[...story.actorIds],targetIds:[...story.targetIds],
  segmentContext:{
   actorNames:story.actorIds.map(id=>names.get(id)!),targetNames:story.targetIds.map(id=>names.get(id)!),
   targetPresence:"ON_SCREEN",scene:payload.scene,videoPurpose:null,stableDecision:null,
   turnTargetAlignment:null,
   certifiedReturn:{...fourWeeks.certifiedReturn,personName:names.get(fourWeeks.certifiedReturn.personId)!},
  },
 };
 const {show,wire}=assertPublicSlot(entry,"certified return interruption");
 assert.equal(wire.mood,"BUZZ");
 const [wrestlerPost]=projectHotTagShowWrestlerPosts(show);
 assert.ok(wrestlerPost);
 assert.equal(wrestlerPost.personId,talent[0]!.personId);
 const news=composeWorldNews([],[{...publicBroadcast,slot_id:story.slotId,position:story.position,
  kind:story.kind,authored_outcome:story.outcome,angle_crowd:entry.crowdResponse,story_json:story}],
  [publicBroadcast],[],names).filter(r=>r.sourceKind==="ANGLE");
 assert.ok(news.some(r=>r.key==="angle:"+show.showId+":"+story.slotId));
});

test("mystery attacks never leak the attacker and reveals pay off extra impact for meaningful people",()=>{
 const attack:EditorSegment={...castAngle("ATTACK"),slotId:"mys-atk",
  actors:[talent[0]!],targets:[talent[2]!],
  scene:{...initialAngleScene("ATTACK"),location:"PARKING_LOT",purpose:"MYSTERY_ATTACK"}};
 const postMatch:EditorSegment={...castAngle("POST_MATCH_ASSAULT"),slotId:"mys-pma",
  actors:[talent[0]!],targets:[talent[2]!],sourceMatchSlotId:match.slotId,
  scene:{...initialAngleScene("POST_MATCH_ASSAULT"),purpose:"MYSTERY_ATTACK"}};
 for(const scene of [attack,postMatch]){
  const payload=assertBookableAngle(scene,scene.slotId);
  assert.deepEqual(buildEditorSegment(restoreEditorSegment(scene.slotId,payload)),payload);
  const {reports}=assertPublicAngle(payload,scene.slotId);
  const hiddenName=names.get(talent[0]!.personId)!;
  assert.ok(reports.every(r=>!r.title.includes(hiddenName)&&!r.summary.includes(hiddenName)));
 }
 assert.throws(()=>buildEditorSegment({...castAngle("PROMO"),
  scene:{...initialAngleScene("PROMO"),purpose:"MYSTERY_ATTACK"}}),/Invalid authored segment/);

 const attackPayload=buildEditorSegment(attack);
 const evaluateAttack=(attackerSkill:number,victimSkill:number)=>evaluateAuthoredSegmentCrowd([{
  segment:attackPayload,storylineHeat:55,repetitionCount:0,
  performers:talent.map(person=>{
   const skill=person.personId===talent[0]!.personId?attackerSkill:victimSkill;
   return {...person,popularity:skill,overness:skill,presentation:skill,momentum:skill,gimmickReception:skill};
  }),
 }])[0];
 assert.deepEqual(evaluateAttack(100,65),evaluateAttack(0,65));
 assert.notDeepEqual(evaluateAttack(100,90),evaluateAttack(100,25));

 const reveal:EditorSegment={...castAngle("CONFRONTATION"),slotId:"mys-rev",
  actors:[talent[0]!],targets:[talent[2]!],
  scene:{...initialAngleScene("CONFRONTATION"),purpose:"REVEAL_ATTACKER"}};
 const revealPayload=assertBookableAngle(reveal,"REVEAL_ATTACKER");
 const [noOpen]=evaluateAuthoredSegmentCrowd([{
  segment:revealPayload,performers:talent,storylineHeat:55,repetitionCount:0,
  mysteryContext:{currentWeekIndex:4,openAttacks:[]},
 }]);
 assert.equal(noOpen?.certifiedReveal,undefined);
 const unairedReveal=describeAuthoredSegment(revealPayload,names,true);
 assert.deepEqual(unairedReveal.actorIds,[]);
 assert.doesNotMatch(unairedReveal.headline,/Alex Stone/);

 const [plainReveal]=evaluateAuthoredSegmentCrowd([{
  segment:revealPayload,performers:talent.map(p=>({...p,popularity:65})),storylineHeat:55,repetitionCount:0,
  mysteryContext:{currentWeekIndex:2,openAttacks:[{
   attackShowId:"s1",attackSlotId:"mys-atk",attackWeekIndex:1,
   attackerPersonId:talent[0]!.personId,victimPersonId:talent[2]!.personId,programmeId:null,
   sharedAllyOrStable:false,workingFamiliarity:10,workingAffinity:0,sameActiveRivalry:false,attackerIsChampion:false,
  }]},
 }]);
 assert.ok(plainReveal?.certifiedReveal);
 assert.equal(plainReveal.certifiedReveal.meaningful,false);
 assert.equal(plainReveal.certifiedReveal.pop,3);

 const [allyReveal]=evaluateAuthoredSegmentCrowd([{
  segment:revealPayload,performers:talent,storylineHeat:60,repetitionCount:0,
  mysteryContext:{currentWeekIndex:4,openAttacks:[{
   attackShowId:"s1",attackSlotId:"mys-atk",attackWeekIndex:1,
   attackerPersonId:talent[0]!.personId,victimPersonId:talent[2]!.personId,programmeId:"p1",
   sharedAllyOrStable:true,workingFamiliarity:50,workingAffinity:20,sameActiveRivalry:true,attackerIsChampion:false,
  }]},
 }]);
 assert.ok(allyReveal?.certifiedReveal);
 assert.equal(allyReveal.certifiedReveal.meaningful,true);
 assert.equal(allyReveal.certifiedReveal.meaningfulReason,"ALLY_OR_STABLEMATE");
 assert.ok(allyReveal.certifiedReveal.pop>plainReveal.certifiedReveal.pop);
 assert.ok(allyReveal.certifiedReveal.rivalryImpactBonus>plainReveal.certifiedReveal.rivalryImpactBonus);
 const story=describeAuthoredSegment(revealPayload,names,true,null,allyReveal.certifiedReveal);
 assert.match(story.headline,/revealed as the mystery attacker/);
 assert.match(story.summary,/trusted ally/);
});

test("authority match-making scenes validate supported kinds, use the real owner or Management, and link to a later bout",()=>{
 for(const kind of ["PROMO","CONFRONTATION","INTERRUPTION","CONTRACT_SIGNING"] as const){
  const base=castAngle(kind);
  const segment:EditorSegment={...base,slotId:"auth-"+kind.toLowerCase(),
   scene:{...initialAngleScene(kind),location:"IN_RING",purpose:"AUTHORITY_MAKES_MATCH"}};
  const payload=assertBookableAngle(segment,"AUTHORITY_MAKES_MATCH "+kind);
  assert.deepEqual(buildEditorSegment(restoreEditorSegment(segment.slotId,payload)),payload);
 }
 assert.throws(()=>buildEditorSegment({...castAngle("ATTACK"),
  scene:{...initialAngleScene("ATTACK"),purpose:"AUTHORITY_MAKES_MATCH"}}),/Invalid authored segment/);

 const promoPayload=buildEditorSegment({...castAngle("PROMO"),slotId:"auth-promo",
  actors:[talent[0]!],targets:[talent[2]!],
  scene:{...initialAngleScene("PROMO"),location:"IN_RING",purpose:"AUTHORITY_MAKES_MATCH"}});
 const [cool]=evaluateAuthoredSegmentCrowd([{segment:promoPayload,performers:talent,storylineHeat:20,repetitionCount:0}]);
 const [heated]=evaluateAuthoredSegmentCrowd([{segment:promoPayload,performers:talent,storylineHeat:75,repetitionCount:0,authorityName:"Victoria Cross"}]);
 assert.ok((heated?.crowdResponse??0)>(cool?.crowdResponse??0));

 const namedStory=describeAuthoredSegment(promoPayload,names,true,null,null,"Victoria Cross");
 assert.match(namedStory.headline,/Victoria Cross makes .*official/);
 assert.match(namedStory.summary,/Victoria Cross steps in/);
 assert.equal(namedStory.authorityName,"Victoria Cross");
 assert.equal(namedStory.scenePurpose,"AUTHORITY_MAKES_MATCH");

 const fallbackStory=describeAuthoredSegment(promoPayload,names,true);
 assert.match(fallbackStory.headline,/Management makes .*official/);
 assert.match(fallbackStory.summary,/Management steps in/);

 const matchEntry:ShowResultEntry={
  slotId:"main",position:2,type:"MATCH",outcome:"CLEAN_PIN",headline:"Alex Stone vs Casey Kane",
  summary:"Alex Stone defeated Casey Kane.",crowdResponse:72,
  actorIds:[talent[0]!.personId,talent[2]!.personId],targetIds:[],
  matchContext:{format:"SINGLES",intent:"COMPETITIVE",plannedMinutes:12,
   sides:[[talent[0]!.name],[talent[2]!.name]],winnerNames:[talent[0]!.name],championshipContested:false},
 };
 const angleEntry:ShowResultEntry={
  slotId:"auth-promo",position:1,type:"SEGMENT",segmentKind:"PROMO",outcome:"HAPPENS",
  headline:namedStory.headline,summary:namedStory.summary,crowdResponse:heated!.crowdResponse,
  actorIds:[...namedStory.actorIds],targetIds:[...namedStory.targetIds],
  segmentContext:{actorNames:[talent[0]!.name],targetNames:[talent[2]!.name],
   scene:promoPayload.scene,authorityName:"Victoria Cross",
   videoPurpose:null,stableDecision:null,turnTargetAlignment:null},
 };
 const stakes=performedAngleStakes(angleEntry,[angleEntry,matchEntry]);
 assert.ok(stakes);
 assert.equal(stakes.authorityRuled,true);
 assert.equal(stakes.authorityName,"Victoria Cross");
 assert.equal(stakes.matchName,"Alex Stone vs Casey Kane");
 assert.match(broadcastAngleStakesLine(stakes),/Victoria Cross officially made Alex Stone vs Casey Kane/);
});

test("number one contender matches validate individual formats, round-trip, and reach public outputs without raw ids",()=>{
 assert.equal(storyLabel("NUMBER_ONE_CONTENDER"),"No. 1 contender");
 assertPlayerCopy(careerLine({kind:"NUMBER_ONE_CONTENDER",week:4,due:8,detail:"World Championship"}),"contender open");
 assertPlayerCopy(careerLine({kind:"NUMBER_ONE_CONTENDER_FULFILLED",week:6,detail:"World Championship",delta:2}),"contender fulfilled");

 for(const format of ["SINGLES","TRIPLE_THREAT","FOUR_WAY"] as const){
  let bout=newEditorMatch("cont-"+format.toLowerCase(),format);
  bout.teams.forEach((_,side)=>{bout=assignPerformer(bout,side,0,talent[side]!);});
  bout={...bout,contenderStakes:{championshipId:"world-belt",weeks:4}};
  const saved=buildBookedMatch(bout);
  assert.deepEqual(saved.contenderStakes,{championshipId:"world-belt",weeks:4});
  assert.deepEqual(buildBookedMatch(restoreEditorMatch(bout.slotId,saved)),saved);
 }
 const singlesBout=assignPerformer(assignPerformer(newEditorMatch("cont-single","SINGLES"),0,0,talent[0]!),1,0,talent[2]!);
 let tagBout=newEditorMatch("cont-tag","TAG");
 tagBout=assignPerformer(assignPerformer(assignPerformer(assignPerformer(tagBout,0,0,talent[0]!),0,1,talent[1]!),1,0,talent[2]!),1,1,talent[3]!);
 assert.throws(()=>buildBookedMatch({...tagBout,contenderStakes:{championshipId:"world-belt",weeks:4}}),/individual/);
 assert.throws(()=>buildBookedMatch({...singlesBout,championshipId:"world-belt",contenderStakes:{championshipId:"world-belt",weeks:4}}),/cannot also be a championship/);
 assert.throws(()=>buildBookedMatch({...singlesBout,contenderStakes:{championshipId:"world-belt",weeks:2 as 4}}),/four or eight week/);

 const finished=describeMatchFinish({
  actualFinish:"CLEAN_PIN",actualWinnerSide:"A",
  winnerNames:[talent[0]!.name],participants:[talent[0]!.name,talent[2]!.name],
  contenderTitleName:"World Championship",
 });
 assert.match(finished.summary,/earned a shot at the World Championship/);
 const draw=describeMatchFinish({
  actualFinish:"TIME_LIMIT_DRAW",actualWinnerSide:null,
  winnerNames:[],participants:[talent[0]!.name,talent[2]!.name],
  contenderTitleName:"World Championship",
 });
 assert.match(draw.summary,/No No\. 1 contender was decided/);

 const entry:ShowResultEntry={
  slotId:"cont-1",position:1,type:"MATCH",outcome:"CLEAN_PIN",
  headline:finished.headline,summary:finished.summary,crowdResponse:76,
  actorIds:[talent[0]!.personId,talent[2]!.personId],targetIds:[],
  matchContext:{format:"SINGLES",intent:"COMPETITIVE",plannedMinutes:14,
   sides:[[talent[0]!.name],[talent[2]!.name]],
   sideParticipants:[[{personId:talent[0]!.personId,name:talent[0]!.name}],[{personId:talent[2]!.personId,name:talent[2]!.name}]],
   winnerNames:[talent[0]!.name],championshipContested:false,
   contenderStakes:{championshipName:"World Championship",weeks:4,earned:true}},
 };
 const {show,wire,review}=assertPublicSlot(entry,"NUMBER_ONE_CONTENDER");
 assert.match(review.paragraphs.join(" "),/No\. 1 contender spot for the World Championship/);
 assert.match(wire.text,/earned a shot at the World Championship/);
 const direction=directRingsideMatch(entry);
 assert.ok(direction);
 assert.match(direction.setup,/No\. 1 contender match for the World Championship/);
 const [wrestler]=projectHotTagShowWrestlerPosts(show);
 assert.ok(wrestler);
 assert.match(wrestler.text,/World Championship/);
 assertFanCopy(wrestler.text,"NUMBER_ONE_CONTENDER wrestler post");

 const payload=buildBookedMatch({...singlesBout,contenderStakes:{championshipId:"world-belt",weeks:4}});
 const reports=composeWorldNews([{...publicBroadcast,slot_id:"cont-1",position:1,rating_stars:3.75,
  match_crowd:76,payload,actual_finish:"CLEAN_PIN",actual_winner_side:"A",
  contender_title_name:"World Championship"}],[],[publicBroadcast],[],names);
 const contenderStory=reports.find(r=>r.key==="contender:"+show.showId+":cont-1");
 assert.ok(contenderStory);
 assert.match(contenderStory.title,/earns a World Championship shot/);
 assertPlayerCopy(contenderStory.title+" "+contenderStory.summary,"NUMBER_ONE_CONTENDER news");
});

test("higher-stakes stipulations validate singles-only, require Career confirmation, round-trip, and reach every public surface",()=>{
 const singlesBout=assignPerformer(assignPerformer(newEditorMatch("stk-single","SINGLES"),0,0,talent[0]!),1,0,talent[2]!);
 let tagBout=newEditorMatch("stk-tag","TAG");
 tagBout=assignPerformer(assignPerformer(assignPerformer(assignPerformer(tagBout,0,0,talent[0]!),0,1,talent[1]!),1,0,talent[2]!),1,1,talent[3]!);
 assert.throws(()=>buildBookedMatch({...tagBout,matchStakes:{kind:"LOSER_LEAVES_TOWN"}}),/singles match/);
 assert.throws(()=>buildBookedMatch({...singlesBout,matchStakes:{kind:"CAREER_ON_THE_LINE",atRiskSide:"B"}}),/Confirm that a decisive loss/);
 assert.throws(()=>buildBookedMatch({...singlesBout,matchStakes:{kind:"CAREER_ON_THE_LINE",confirmed:true}}),/whose career/);
 assert.throws(()=>buildBookedMatch({...singlesBout,contenderStakes:{championshipId:"world-belt",weeks:4},matchStakes:{kind:"HAIR_VS_HAIR"}}),/cannot combine/);

 for(const kind of MATCH_STAKES_KINDS){
  assertPlayerCopy(matchStakesLabel(kind),kind+" label");
  const matchStakes=kind==="CAREER_ON_THE_LINE"?{kind,atRiskSide:"B" as const,confirmed:true as const}:{kind};
  const saved=buildBookedMatch({...singlesBout,slotId:"stk-"+kind.toLowerCase(),matchStakes});
  assert.deepEqual(saved.matchStakes,matchStakes);
  assert.deepEqual(buildBookedMatch(restoreEditorMatch("stk-"+kind.toLowerCase(),saved)),saved);
  assert.equal(stakesTriggeredForLoser(matchStakes,"B",true),true);
  assert.equal(stakesTriggeredForLoser(matchStakes,"B",false),false);
  if(kind==="CAREER_ON_THE_LINE")assert.equal(stakesTriggeredForLoser(matchStakes,"A",true),false);

  const loserName=talent[2]!.name;
  const finished=describeMatchFinish({
   actualFinish:"CLEAN_PIN",actualWinnerSide:"A",
   winnerNames:[talent[0]!.name],participants:[talent[0]!.name,loserName],
   matchStakes:{kind,triggered:true,loserName},
  });
  const outcomeSentence=describeMatchStakesOutcome({kind,triggered:true,loserName});
  assert.ok(finished.summary.includes(outcomeSentence));
  const entry:ShowResultEntry={
   slotId:"stk-"+kind.toLowerCase(),position:1,type:"MATCH",outcome:"CLEAN_PIN",
   headline:finished.headline,summary:finished.summary,crowdResponse:80,
   actorIds:[talent[0]!.personId,talent[2]!.personId],targetIds:[],
   matchContext:{format:"SINGLES",intent:"COMPETITIVE",plannedMinutes:15,
    sides:[[talent[0]!.name],[loserName]],
    sideParticipants:[[{personId:talent[0]!.personId,name:talent[0]!.name}],[{personId:talent[2]!.personId,name:loserName}]],
    winnerNames:[talent[0]!.name],championshipContested:false,
    matchStakes:{kind,label:matchStakesLabel(kind),triggered:true,loserName}},
  };
  const {show,wire,review}=assertPublicSlot(entry,kind);
  assert.ok(review.paragraphs.join(" ").includes(outcomeSentence));
  assert.equal(wire.mood,"BUZZ");
  const direction=directRingsideMatch(entry);
  assert.ok(direction);
  assert.ok(direction.setup.includes(matchStakesLabel(kind)));
  const [wrestler]=projectHotTagShowWrestlerPosts(show);
  assert.ok(wrestler);
  assertFanCopy(wrestler.text,kind+" wrestler post");

  const reports=composeWorldNews([{...publicBroadcast,slot_id:entry.slotId,position:1,rating_stars:4,
   match_crowd:80,payload:saved,actual_finish:"CLEAN_PIN",actual_winner_side:"A"}],[],[publicBroadcast],[],names);
  const stakesStory=reports.find(r=>r.key==="stakes:"+show.showId+":"+entry.slotId);
  assert.ok(stakesStory);
  assertPlayerCopy(stakesStory.title+" "+stakesStory.summary,kind+" news");
 }
});

test("Booking Room options cover the segment catalogue exactly once",()=>{
 const values=ANGLE_TYPES.map(({value})=>value);
 assert.deepEqual([...values].sort(),[...SEGMENT_KINDS].sort());
 assert.deepEqual([...VIDEO_PURPOSES].sort(),[...SEGMENT_BOOKING_RULES.VIDEO_PACKAGE.purposes].sort());
 for(const {value,label} of ANGLE_TYPES)assertPlayerCopy(label,value);
});

for(const kind of SEGMENT_KINDS){
 test(`${kind} scene options survive booking, validation, scoring and results`,()=>{
  const angle=castAngle(kind);
  const scene=angle.scene;
  assert.ok(scene);
  assert.ok(anglePurposesFor(kind).includes(scene.purpose));
  assert.ok(angleLocationsFor(kind).includes(scene.location));
  assert.ok(eligibleProgrammePayoffs("SEGMENT",{kind}).includes("FINAL_CHAPTER"));
  const checkScene=(direction:Partial<AngleScene>,option:Parameters<typeof angleSceneLabel>[0])=>{
   assertPlayerCopy(angleSceneLabel(option),option);
   const handshake=isHandshakePurpose(direction.purpose);
   const saved=assertBookableAngle({...angle,scene:{...scene,...direction},
    ...(handshake?{sourceMatchSlotId:match.slotId,actors:[talent[0]!],
     targets:[talent[2]!]}:{}),
    vacatedChampionshipId:direction.purpose==="VACATE_CHAMPIONSHIP"?"championship":null,
   },`${kind} ${option}`);
   assertPublicAngle(saved,`${kind} ${option}`);
  };
  assertBookableAngle(angle,`${kind} defaults`);
  for(const purpose of anglePurposesFor(kind))checkScene({purpose},purpose);
  for(const location of angleLocationsFor(kind))checkScene({location},location);
  if(scene.intensity!==undefined){
   for(const intensity of ANGLE_INTENSITIES)checkScene({intensity},intensity);
   for(const visual of ANGLE_VISUALS)checkScene({visual},visual);
  }
  if(kind==="VIDEO_PACKAGE"){
   for(const videoPurpose of VIDEO_PURPOSES){
    const option=`${kind} ${videoPurpose}`;
    assertPublicAngle(assertBookableAngle({...angle,videoPurpose},option),option);
   }
  }
 });
 test(`${kind} reaches public reaction with its actual delivery status`,()=>{
  for(const outcome of ["HAPPENS","REFUSED","INTERRUPTED"] as const){
   const option=`${kind} ${outcome}`;
   assertPublicAngle(assertBookableAngle({...castAngle(kind),outcome},option),option);
  }
 });
}

test("only delivered dialogue reaches commentary and a mentioned target stays off screen",()=>{
 const angle=addSegmentPerson(castAngle("PROMO"),"targets",talent[2]!);
 const line="This house goes quiet when I speak.";
 angle.scene={...angle.scene!,location:"PARKING_LOT"};
 angle.scriptedActions=[{by:talent[0]!.personId,action:"SPEAK",line,lineKind:"DIALOGUE"}];
 for(const outcome of ["HAPPENS","REFUSED","INTERRUPTED"] as const){
  const {entry,show}=assertPublicAngle(assertBookableAngle({...angle,outcome},outcome),outcome);
  const fallback=buildVerifiedRingsideFallback({...show,entries:[{...entry,segmentEditorial:undefined}]}).slots[0]!;
  if(outcome==="HAPPENS"){
   assert.deepEqual(verifiedRingsideDialogue(entry),[{speaker:talent[0]!.name,line}]);
   assert.ok(entry.summary.includes(line));
   assert.ok(fallback.recap.includes(angleSceneLocationPhrase("PARKING_LOT")));
   assert.ok(fallback.recap.includes(talent[2]!.name+" did not appear in the scene."));
  }else{
   assert.ok(!fallback.recap.includes(line));
   assert.ok(!JSON.stringify(ringsideFacts(show)).includes(line));
   for(const creative of [true,false])
    assert.ok(!JSON.stringify(ringsideBrief(show,undefined,false,creative)).includes(line));
  }
 }
});

test("the News desk keeps solo speculation and legacy faction or challenge coverage grounded",()=>{
 const {reports}=assertPublicAngle(buildEditorSegment(castAngle("TURN")),"solo turn");
 // Use a high-response fixture to exercise the News selection threshold for Dirt.
 const cast=describeAuthoredSegment(buildEditorSegment(castAngle("TURN")),names,true);
 const angle={...publicBroadcast,slot_id:cast.slotId,position:0,kind:cast.kind,
  authored_outcome:cast.outcome,angle_crowd:92,story_json:cast};
 const report=composeWorldNews([], [angle],[],[],names).find(row=>row.desk==="DIRT");
 assert.equal(report?.certainty,"SPECULATION");
 assert.ok(report.summary.includes(talent[0]!.name));
 assert.doesNotMatch(report.summary,/another member| shared |entrance ramp/i);
 assert.ok(reports.some(row=>row.desk==="OFFICIAL"));
 for(const kind of ["STABLE_EXIT","CHALLENGE"] as const){
  const legacy={...angle,kind,story_json:{actorIds:[talent[0]!.personId],targetIds:[talent[2]!.personId]}};
  const [official]=composeWorldNews([], [legacy],[],[],names);
  assert.equal(official?.desk,"OFFICIAL");
  assert.doesNotMatch(official.title+" "+official.summary,/walks away|share the ring| at ringside/i);
 }
});

function assertUndecidedPublicMatch(entry:ShowResultEntry,payload:BookableMatch){
 const outcome=entry.outcome;
 const {show,recap,wire,hotTag}=assertPublicSlot(entry,outcome);
 assert.deepEqual(projectHotTagShowWrestlerPosts(show),[],outcome);
 const bout=publicMatchRow(entry,payload,null);
 const report=composeWorldNews([bout],[],[],[],names)
  .find(row=>row.key==="match:"+show.showId+":"+entry.slotId);
 assert.ok(report,outcome);
 assertWeeklyStory(report,show,outcome);
 const shortform=localPostShowVoiceCopy(show);
 assert.ok(shortform?.news,outcome);
 for(const summary of [recap.recap,report.summary,shortform.news.summary,wire.text,hotTag.text]){
  assert.ok(supportsNoWinnerFinish(outcome,summary),`${outcome}: ${summary}`);
  assert.ok(!contradictsNoWinner(summary),summary);
 }
}

test("undecided finishes stay undecided in commentary, Wire, Hot Tag and News",()=>{
 const payload=buildBookedMatch(castMatch("STANDARD"));
 const {entry}=assertMatchResult(payload,"no-decision","no decision");
 const context=entry.matchContext;
 for(const outcome of [...NO_WINNER_MATCH_FINISHES,"INJURY_STOPPAGE"]){
  const copy=describeMatchFinish({actualFinish:outcome,actualWinnerSide:null,winnerNames:[],
   participants:context.sides.flat()});
  assertUndecidedPublicMatch({...entry,...copy,outcome,matchContext:{...context,winnerNames:[]}},payload);
 }
});

test("Hot Tag distinguishes the match winner from the retained champion",()=>{
 const payload=buildBookedMatch(castMatch("STANDARD"));
 const {entry}=assertMatchResult(payload,"title-result","title result");
 const winner=entry.matchContext.winnerNames[0]!;
 const opponent=entry.matchContext.sides[1]![0]!;
 const crown="Federation Championship";
 const contested={...entry,matchContext:{...entry.matchContext,championshipContested:true}};
 const texts=(priorHolderName:string|null,outcome:string)=>{
  const show=publicShow({...contested,outcome,fallout:{injuries:[],eliminations:[],
   title:{name:crown,changed:false,priorHolderName,winnerName:winner}}});
  const claim={wrestler:{text:"I beat "+opponent+" and I'm still champion. I can take on the next challenger."}};
  const accepted=validatePostShowVoiceCopy(postShowVoiceBrief(show),claim);
  assert.equal(Boolean(accepted?.wrestler),priorHolderName===winner);
  return Array.from({length:12},(_,week)=>{
   const [post]=projectHotTagShowWrestlerPosts({...show,week:week+1});
   assert.equal(post?.displayName,winner);
   return post.text;
  }).join(" ");
 };
 assert.doesNotMatch(texts(opponent,"COUNT_OUT"),/still champion|title stays|with the title on my shoulder/i);
 assert.doesNotMatch(texts(null,"COUNT_OUT"),/still champion|title stays|with the title on my shoulder/i);
 assert.match(texts(winner,"CLEAN_PIN"),/still champion|title stays/i);
});

for(const {value:stipulation,label,summary} of MATCH_STIPULATIONS){
 test(`${stipulation} survives Booking Room save, reload, scoring and results`,()=>{
  assertPlayerCopy(label,stipulation);
  assertPlayerCopy(summary,stipulation);
  const direction=ringsideStipulationNote(label+" · "+(stipulation==="FACTION_WAR"?"3v3":"SINGLES"));
  assert.equal(direction?.stipulation??"STANDARD",stipulation);
  if(direction)assertPlayerCopy(direction.winningCondition,stipulation);
  const formats:readonly Format[]=stipulation==="FACTION_WAR"?["TRIOS","FOUR_V_FOUR"]:["SINGLES"];
  for(const format of formats){
   const bout=castMatch(stipulation,format);
   const finishes=permittedStipulationFinishes(stipulation,format==="SINGLES"?format:"TAG",
    {elimination:bout.elimination});
   assert.ok(finishes.includes(bout.plannedFinish),`${format} default finish for ${stipulation}`);
   for(const plannedFinish of finishes){
    const option=`${label} · ${format} · ${plannedFinish}`;
    const edited={...bout,plannedFinish};
    const readiness=matchCastingReadiness(edited);
    assert.ok(readiness.complete,`${option}: ${readiness.hint}`);
    const payload=buildBookedMatch(edited);
    assert.equal(payload.stipulation??"STANDARD",stipulation,option);
    assert.equal(payload.plannedFinish,plannedFinish,option);
    assertCardPayload({slotId:bout.slotId,payload},[],option);
    const restored=restoreEditorMatch(bout.slotId,payload);
    assert.equal(restored.format,format,option);
    assert.deepEqual(buildBookedMatch(restored),payload,option);
    const headline=bookedMatchHeadline(restored,person=>names.get(person!.personId)!);
    assertPlayerCopy(headline,option);
    if(stipulation!=="STANDARD")assert.ok(headline.startsWith(label+" · "),option);
    const {entry}=assertMatchResult(payload,bout.slotId,option);
    assertPublicMatch(entry,payload,option);
   }
  }
 });
}

const intentOpenings:Readonly<Record<MatchIntent,RegExp>>={
 COMPETITIVE:/bragging rights|straightforward contest/i,
 SHOWCASE:/shop window|seize the spotlight/i,
 DOMINANT:/make a statement|dominance/i,
 TECHNICAL:/technical contest|mat craft/i,
 HIGH_RISK:/high-risk wrestling|push the risk dial/i,
 STORY:/story between the wrestlers|chapter in a bigger story/i,
 PROTECTIVE:/protecting reputations|balancing act/i,
 EPIC:/epic was the ambition|big-match drama/i,
};

for(const intent of MATCH_INTENTS){
 test(`${intent} survives booking, scoring and results in every match format`,()=>{
  assertPlayerCopy(GUIDED_MATCH_INTENT_LABELS[intent],intent);
  for(const {value:format} of FORMATS){
   const option=`${format} ${intent}`;
   const original=castMatch("STANDARD",format);
   const edited=changeMatchIntent(original,intent);
   const readiness=matchCastingReadiness(edited);
   assert.ok(readiness.complete,`${option}: ${readiness.hint}`);
   const payload=buildBookedMatch(edited);
   assert.equal(payload.intent,intent,option);
   assert.equal(payload.plannedFinish,original.plannedFinish,option);
   assert.deepEqual(payload.style,format==="SINGLES"?defaultMatchStyleForIntent(intent):undefined,option);
   assertCardPayload({slotId:edited.slotId,payload},[],option);
   assert.deepEqual(buildBookedMatch(restoreEditorMatch(edited.slotId,payload)),payload,option);
   const {entry,score}=assertMatchResult(payload,edited.slotId,option);
   assert.equal(score.styleResolver,format==="SINGLES"?"DIMENSIONAL":"INTENT",option);
   const review=reviewCompletedEntry(entry,"show");
   assert.match(review.paragraphs[0]!,intentOpenings[intent],option);
   for(const paragraph of review.paragraphs)assertPlayerCopy(paragraph,option);
   assertPublicMatch(entry,payload,option);
  }
 });
}

test("older bookings with no intent use Competitive in booking and scoring",()=>{
 const singles=buildBookedMatch(castMatch("STANDARD"));
 const tag=buildBookedMatch(castMatch("STANDARD","TAG"));
 const field=buildBookedMatch(castMatch("STANDARD","TRIPLE_THREAT"));
 for(const intent of [undefined,null]){
  assert.equal(adaptBookedSinglesMatch({...singles,intent},wrestlers).intent,"COMPETITIVE");
  for(const [payload,adapt] of [[tag,adaptBookedTagReadiness],[field,adaptBookedMultiIndividualReadiness]] as const)
   assert.deepEqual(adapt({...payload,intent},wrestlers),adapt(payload,wrestlers));
  assert.equal(normalizeBookableMatch({...singles,intent}).intent,"COMPETITIVE");
 }
 const invalid="UNSUPPORTED_INTENT";
 assert.throws(()=>changeMatchIntent(castMatch("STANDARD"),invalid),/Unknown match presentation/);
 assert.throws(()=>normalizeBookableMatch({...singles,intent:invalid}),/Invalid match intent/);
 assert.throws(()=>adaptBookedSinglesMatch({...singles,intent:invalid},wrestlers),/Unknown legacy match intent/);
 const {entry}=assertMatchResult(singles,"legacy-bout","Legacy bout");
 const review=reviewCompletedEntry({...entry,matchContext:{...entry.matchContext,intent:invalid}},"show");
 assert.match(review.paragraphs[0]!,intentOpenings.COMPETITIVE);
});

const payoffBookings={
 FINAL_CHAPTER:{segmentKind:"PROMO"},
 DECISIVE_MATCH:{stipulation:"STANDARD"},
 TITLE_SHOWDOWN:{stipulation:"STANDARD",championshipId:"rivalry-title"},
 STIPULATION_SHOWDOWN:{stipulation:"STEEL_CAGE"},
 BETRAYAL:{segmentKind:"TURN"},
 RECONCILIATION:{segmentKind:"STABLE_RECONCILIATION"},
 FINAL_CONFRONTATION:{segmentKind:"CONFRONTATION"},
} satisfies Record<ProgrammePayoff,{segmentKind:SegmentKind}|
 {stipulation:MatchStipulation;championshipId?:string}>;

for(const payoff of Object.keys(PROGRAMME_PAYOFFS) as ProgrammePayoff[]){
 test(`${payoff} is selectable and requires its booked match or delivered scene`,()=>{
  assertPlayerCopy(PROGRAMME_PAYOFFS[payoff],payoff);
  const booking=payoffBookings[payoff];
  if("segmentKind" in booking){
   const angle=castAngle(booking.segmentKind);
   const cast=angle.targets.length?angle:addSegmentPerson(angle,"targets",talent[2]!);
   const linked={...cast,programmeId:"rivalry"};
   const payload=assertBookableAngle(linked,payoff);
   assertPublicAngle(payload,payoff);
   const input={kind:"SEGMENT" as const,payoff,payload,winnerSide:null,angleHappened:true};
   assert.ok(eligibleProgrammePayoffs(input.kind,payload).includes(payoff));
   assert.equal(certifiedFinaleDelivered(input),true);
   assert.equal(certifiedFinaleDelivered({...input,angleHappened:false}),false);
   assert.equal(certifiedFinaleDelivered({...input,kind:"MATCH",payload:match.payload,winnerSide:"A"}),false);
   if(payoff==="RECONCILIATION")
    assert.equal(certifiedFinaleDelivered({...input,
     payload:buildEditorSegment({...linked,stableDecision:"REJECTED"})}),false);
  }else{
   const bout=castMatch(booking.stipulation);
   const payload=buildBookedMatch({...bout,
    ...("championshipId" in booking?{championshipId:booking.championshipId}:{}),
   });
   const {entry}=assertMatchResult(payload,bout.slotId,payoff);
   assertPublicMatch(entry,payload,payoff);
   assertCardPayload({slotId:bout.slotId,payload,programmeId:"rivalry"},[],payoff);
   const input={kind:"MATCH" as const,payoff,payload,winnerSide:"A" as const,
    actualFinish:payload.plannedFinish,angleHappened:false};
   assert.ok(eligibleProgrammePayoffs(input.kind,payload).includes(payoff));
   assert.equal(certifiedFinaleDelivered(input),true);
   for(const actualFinish of ["DISQUALIFICATION","INJURY_STOPPAGE"])
    assert.equal(certifiedFinaleDelivered({...input,actualFinish}),false,actualFinish);
   assert.equal(certifiedFinaleDelivered({...input,winnerSide:null,actualFinish:"TIME_LIMIT_DRAW"}),false);
   assert.equal(certifiedFinaleDelivered({...input,kind:"SEGMENT",
    payload:buildEditorSegment(castAngle("PROMO")),angleHappened:true}),false);
   if(payoff!=="DECISIVE_MATCH")
    assert.equal(certifiedFinaleDelivered({...input,payload:match.payload}),false);
  }
 });
}

for(const storyIntent of Object.keys(MATCH_STORY_INTENTS) as (keyof typeof MATCH_STORY_INTENTS)[]){
 test(`${storyIntent} story intent is saved separately from the match presentation`,()=>{
  const match=buildBookedMatch({...castMatch("STANDARD"),storyIntent,plannedFinish:"COUNT_OUT"});
  const {entry}=assertMatchResult(match,"story-match",storyIntent);
  assertPublicMatch(entry,match,storyIntent);
  assert.equal(match.intent,"COMPETITIVE");
  assert.equal(match.storyIntent,storyIntent);
  assertCardPayload({slotId:"story-match",payload:match},[],storyIntent);
  assert.deepEqual(buildBookedMatch(restoreEditorMatch("story-match",match)),match);
  assert.equal(eligibleProgrammePayoffs("MATCH",match).length,storyIntent==="KEEP_GOING"?0:1);
  for(const finish of ["COUNT_OUT","DISQUALIFICATION","PROTECTED_FINISH","FOREIGN_OBJECT",
   "DOUBLE_COUNT_OUT","DOUBLE_DISQUALIFICATION","TIME_LIMIT_DRAW","FLASH_PIN"])
   assert.equal(matchStoryContinues(match,finish),storyIntent==="KEEP_GOING",finish);
  for(const finish of ["SUBMISSION","CLEAN_PIN","INJURY_STOPPAGE"])
   assert.equal(matchStoryContinues(match,finish),false,finish);
 });
}

test("repeated story finishes between the same pair share one repetition signature",()=>{
 const payload={storyIntent:"KEEP_GOING",stipulation:"STEEL_CAGE"};
 const signature=(personIds:readonly string[],storyContinued:boolean)=>
  certifiedProgrammeBeatSignature({kind:"MATCH",personIds,payload,storyContinued});
 assert.equal(signature(["a","b"],true),signature(["b","a"],true));
 assert.notEqual(signature(["a","b"],true),signature(["a","c"],true));
 assert.notEqual(signature(["a","b"],true),signature(["a","b"],false));
 assert.throws(()=>normalizeBookableMatch({...buildBookedMatch(castMatch("STANDARD")),
  storyIntent:"SETTLE_IT"}),/supported rivalry direction/);
});

test("scene guidance and segment scoring use the same bounded fit for an escalation",()=>{
 const angle=castAngle("ATTACK");
 const scene={...initialAngleScene("ATTACK"),location:"PARKING_LOT" as const,
  intensity:"BRUTAL" as const};
 const lead={...talent[0]!,primaryStyle:"BRAWLER",alignment:"HEEL"};
 const performers=[lead,...talent.slice(1)];
 const baseline=buildEditorSegment({...angle,scene:{...scene,location:"BACKSTAGE"}});
 const fitted=buildEditorSegment({...angle,scene});
 const scores=(heat:number)=>[baseline,fitted].map(segment=>
  evaluateAuthoredSegmentCrowd([{segment,performers,storylineHeat:heat,repetitionCount:0,
   blueprintId:"JEALOUSY"}])[0]!);
 const hot=angleSceneFit({kind:"ATTACK",scene,lead,heat:70,blueprintId:"JEALOUSY"});
 const cold=angleSceneFit({kind:"ATTACK",scene,lead,heat:32,blueprintId:"JEALOUSY"});
 assert.equal(hot.impact,6);
 assert.match(hot.reason,/car park/);
 assert.ok(cold.impact<hot.impact);
 assert.ok(scores(32)[1]!.crowdResponse>scores(32)[0]!.crowdResponse);
 for(const kind of SEGMENT_KINDS)
  for(const location of angleLocationsFor(kind))
   for(const purpose of anglePurposesFor(kind))
    for(const heat of [0,50,100]){
     const fit=angleSceneFit({kind,scene:{...initialAngleScene(kind),location,purpose},lead,heat});
     assert.ok(fit.impact>=-6&&fit.impact<=6);
     assertPlayerCopy(fit.label,kind);
     assertPlayerCopy(fit.reason,kind);
    }
});

const blueprintStory={programmeId:"blueprint-story",programmeFormat:"RIVALRY" as const,cast:[
 {...talent[0]!,side:"A" as const},
 {...talent[1]!,side:"A" as const},
 {...talent[2]!,side:"B" as const},
]};

for(const blueprint of STORY_BLUEPRINTS){
 for(const beat of blueprint.beats){
  if(beat.type==="MATCH"){
   test(`${blueprint.id}/${beat.id} hands off a playable match and signed cast`,()=>{
    const booking=startBlueprintBeatBooking("blueprint-bout",
     {blueprintId:blueprint.id,beatId:beat.id},blueprintStory);
    assert.ok(booking?.type==="MATCH");
    const draft=booking.match;
    assert.equal(draft.matchStakes,undefined);
    assert.equal(draft.contenderStakes,undefined);
    if(beat.stakes==="CONTENDER")draft.contenderStakes={championshipId:"world-title",weeks:4};
    if(beat.stakes==="LOSER_LEAVES_TOWN")draft.matchStakes={kind:beat.stakes};
    if(beat.stakes==="CAREER_ON_THE_LINE")
     draft.matchStakes={kind:beat.stakes,atRiskSide:"A",confirmed:true};
    const match=buildBookedMatch(draft);
    if(beat.stakes){
     assert.equal(matchesBlueprintBeat(beat,{kind:"MATCH",matchIntent:match.intent}),false);
     assert.equal(matchesBlueprintBeat(beat,{kind:"MATCH",matchIntent:match.intent,
      matchStakes:match.contenderStakes?"CONTENDER":match.matchStakes?.kind}),true);
    }
    assert.equal(match.intent,beat.intent);
    assert.deepEqual(normalizeBookableMatch(match),match);
    assert.deepEqual(buildBookedMatch(restoreEditorMatch("blueprint-bout",match)),match);
    const {entry}=assertMatchResult(match,"blueprint-bout",beat.id);
    assertPublicMatch(entry,match,beat.id);
   });
   continue;
  }
  test(`${blueprint.id}/${beat.id} hands off its scene and signed cast to Booking Room validation`,()=>{
   const reference={blueprintId:blueprint.id,beatId:beat.id};
   const booking=startBlueprintBeatBooking("blueprint-angle",reference,blueprintStory);
   assert.ok(booking?.type==="SEGMENT");
   const {angle}=booking;
   assert.equal(booking.blueprint.id,blueprint.id);
   assert.equal(angle.programmeId,blueprintStory.programmeId);
   assert.equal(angle.kind,beat.kind);
   assert.deepEqual(angle.scene,{...initialAngleScene(beat.kind),purpose:beat.purpose});
   const rules=SEGMENT_BOOKING_RULES[beat.kind];
   const people=(picks:typeof angle.actors)=>picks.map(person=>[person.personId,person.contractId]);
   const picks=(...indices:number[])=>indices.map(i=>[talent[i]!.personId,talent[i]!.contractId]);
   assert.deepEqual(people(angle.actors),beat.kind==="RESCUE"?picks(2,0):picks(0));
   assert.deepEqual(people(angle.targets),beat.kind==="RESCUE"?picks(1):rules.minTargets||beat.purpose==="RESPECT_HANDSHAKE"?picks(2):[]);
   const faction=beat.kind==="STABLE_EXIT"||beat.kind==="STABLE_INVITATION"||beat.kind==="STABLE_RECONCILIATION";
   assert.equal(angleCastStageReadiness(angle).complete,!faction);
   if(faction){
    assert.equal(angle.stableId,null);
    assert.equal(angle.stableDecision,null);
    assert.throws(()=>buildEditorSegment(angle),/Choose a stable/);
    // Set the existing authored fields just as the guided editor does.
    angle.stableId="owned-faction";
    assert.ok(angleCastStageReadiness(angle).complete);
    if(beat.kind!=="STABLE_EXIT"){
     assert.equal(angleCastingReadiness(angle).label,"CHOOSE REACTION");
     angle.stableDecision="ACCEPTED";
    }
   }
   if(beat.purpose==="RESPECT_HANDSHAKE"||beat.purpose==="REFUSED_HANDSHAKE"){
    assert.equal(angleCastingReadiness(angle).label,"CHOOSE THE BOUT");
    angle.sourceMatchSlotId="earlier-bout";
   }
   const payload=assertBookableAngle(angle,`${blueprint.id}/${beat.id}`);
   assertPublicAngle(payload,`${blueprint.id}/${beat.id}`);
   assert.deepEqual(buildEditorSegment(restoreEditorSegment(angle.slotId,payload)),payload);
   validateProgrammeAngleLinks([{slotId:angle.slotId,programmeId:blueprintStory.programmeId,
    personIds:payload.participants.map(person=>person.personId)}],blueprintStory.cast.map(person=>({
    programmeId:blueprintStory.programmeId,personId:person.personId,side:person.side,
   })));
  });
 }
}

test("a singles rivalry prefills the attacker and victim of a rescue, leaving the rescuer for the booker",()=>{
 const booking=startBlueprintBeatBooking("rescue",{blueprintId:"REDEMPTION",beatId:"help"},
  {...blueprintStory,cast:[blueprintStory.cast[0]!,blueprintStory.cast[2]!]});
 assert.ok(booking?.type==="SEGMENT");
 assert.deepEqual(booking.angle.actors.map(person=>person.personId),[talent[2]!.personId]);
 assert.deepEqual(booking.angle.targets.map(person=>person.personId),[talent[0]!.personId]);
 assert.equal(angleCastStageReadiness(booking.angle).label,"NEEDS PERFORMER");
 assertBookableAngle(addSegmentPerson(booking.angle,"actors",talent[1]!),"completed rescue");
});

test("standalone, solo and unavailable cast handoffs leave missing roles for the booker",()=>{
 const reference={blueprintId:"UNDERDOG",beatId:"defy"};
 const standalone=startBlueprintBeatBooking("standalone",reference);
 assert.ok(standalone?.type==="SEGMENT");
 assert.deepEqual(standalone.angle.actors,[]);
 assert.deepEqual(standalone.angle.targets,[]);
 assert.equal(standalone.angle.programmeId,null);
 assert.equal(startBlueprintBeatBooking("stale",{...reference,beatId:"unknown"},blueprintStory),null);
 const solo=startBlueprintBeatBooking("solo",reference,{...blueprintStory,
  programmeFormat:"SOLO",cast:[blueprintStory.cast[0]!]});
 assert.ok(solo?.type==="SEGMENT");
 assert.deepEqual(solo.angle.actors.map(person=>person.personId),[talent[0]!.personId]);
 assert.deepEqual(solo.angle.targets,[]);
 const blocked=startBlueprintBeatBooking("blocked",reference,{...blueprintStory,
  cast:[blueprintStory.cast[0]!,{...blueprintStory.cast[2]!,contractId:null}]});
 assert.ok(blocked?.type==="SEGMENT");
 assert.deepEqual(blocked.angle.targets,[]);
 assert.equal(angleCastStageReadiness(blocked.angle).label,"NEEDS TARGET");
});
