import assert from "node:assert/strict";
import test from "node:test";
import {cardWriter,type EditedMatchSlot,type EditedSegmentSlot} from "../src/db/show-card-editor.js";
import type {ShowResultEntry} from "../src/db/show-results-view.js";
import {
 ANGLE_INTENSITIES,ANGLE_VISUALS,angleLocationsFor,anglePurposesFor,
 angleSceneLabel,initialAngleScene,type AngleScene,
} from "../src/domain/angle-scene.js";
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
import {describeAuthoredSegment} from "../src/domain/segment-results.js";
import {reviewCompletedEntry} from "../src/domain/show-broadcast-review.js";
import {replayVerifiedMatchFinish} from "../src/domain/show-finish-replay.js";
import {describeMatchFinish} from "../src/domain/show-match-story.js";
import {STORY_BLUEPRINTS} from "../src/domain/story-blueprints.js";
import {adaptBookedSinglesMatch,adaptBookedTagReadiness,adaptBookedMultiIndividualReadiness}
 from "../src/simulation/booked-match-adapter.js";
import {isBookableMatchFinish} from "../src/simulation/legacy/match-finishes.js";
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
   sides,winnerNames,championshipContested:Boolean(bout.championshipId)},
 } satisfies ShowResultEntry;
 const replay=replayVerifiedMatchFinish(entry);
 assert.ok(replay&&replay.tone!=="UNKNOWN",`${option} finish replay`);
 assertPlayerCopy(replay.title,option);
 assertPlayerCopy(replay.description,option);
 return {entry,score};
}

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
  const checkScene=(direction:Partial<AngleScene>,option:Parameters<typeof angleSceneLabel>[0])=>{
   assertPlayerCopy(angleSceneLabel(option),option);
   assertBookableAngle({...angle,scene:{...scene,...direction},
    vacatedChampionshipId:direction.purpose==="VACATE_CHAMPIONSHIP"?"championship":null,
   },`${kind} ${option}`);
  };
  assertBookableAngle(angle,`${kind} defaults`);
  for(const purpose of anglePurposesFor(kind))checkScene({purpose},purpose);
  for(const location of angleLocationsFor(kind))checkScene({location},location);
  if(scene.intensity!==undefined){
   for(const intensity of ANGLE_INTENSITIES)checkScene({intensity},intensity);
   for(const visual of ANGLE_VISUALS)checkScene({visual},visual);
  }
  if(kind==="VIDEO_PACKAGE"){
   for(const videoPurpose of VIDEO_PURPOSES)
    assertBookableAngle({...angle,videoPurpose},`${kind} ${videoPurpose}`);
  }
 });
}

for(const {value:stipulation,label,summary} of MATCH_STIPULATIONS){
 test(`${stipulation} survives Booking Room save, reload, scoring and results`,()=>{
  assertPlayerCopy(label,stipulation);
  assertPlayerCopy(summary,stipulation);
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
    assertMatchResult(payload,bout.slotId,option);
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

const blueprintStory={programmeId:"blueprint-story",programmeFormat:"RIVALRY" as const,cast:[
 {...talent[0]!,side:"A" as const},
 {...talent[1]!,side:"A" as const},
 {...talent[2]!,side:"B" as const},
]};

for(const blueprint of STORY_BLUEPRINTS){
 for(const beat of blueprint.beats){
  test(`${blueprint.id}/${beat.id} hands off its scene and signed cast to Booking Room validation`,()=>{
   const reference={blueprintId:blueprint.id,beatId:beat.id};
   const booking=startBlueprintBeatBooking("blueprint-angle",reference,blueprintStory);
   assert.ok(booking);
   const {angle}=booking;
   assert.equal(booking.blueprint.id,blueprint.id);
   assert.equal(angle.programmeId,blueprintStory.programmeId);
   assert.equal(angle.kind,beat.kind);
   assert.deepEqual(angle.scene,{...initialAngleScene(beat.kind),purpose:beat.purpose});
   const rules=SEGMENT_BOOKING_RULES[beat.kind];
   const people=(picks:typeof angle.actors)=>picks.map(person=>[person.personId,person.contractId]);
   const picks=(...indices:number[])=>indices.map(i=>[talent[i]!.personId,talent[i]!.contractId]);
   assert.deepEqual(people(angle.actors),beat.kind==="RESCUE"?picks(2,0):picks(0));
   assert.deepEqual(people(angle.targets),beat.kind==="RESCUE"?picks(1):rules.minTargets?picks(2):[]);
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
   const payload=assertBookableAngle(angle,`${blueprint.id}/${beat.id}`);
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
 assert.ok(booking);
 assert.deepEqual(booking.angle.actors.map(person=>person.personId),[talent[2]!.personId]);
 assert.deepEqual(booking.angle.targets.map(person=>person.personId),[talent[0]!.personId]);
 assert.equal(angleCastStageReadiness(booking.angle).label,"NEEDS PERFORMER");
 assertBookableAngle(addSegmentPerson(booking.angle,"actors",talent[1]!),"completed rescue");
});

test("standalone, solo and unavailable cast handoffs leave missing roles for the booker",()=>{
 const reference={blueprintId:"UNDERDOG",beatId:"defy"};
 const standalone=startBlueprintBeatBooking("standalone",reference);
 assert.ok(standalone);
 assert.deepEqual(standalone.angle.actors,[]);
 assert.deepEqual(standalone.angle.targets,[]);
 assert.equal(standalone.angle.programmeId,null);
 assert.equal(startBlueprintBeatBooking("stale",{...reference,beatId:"unknown"},blueprintStory),null);
 const solo=startBlueprintBeatBooking("solo",reference,{...blueprintStory,
  programmeFormat:"SOLO",cast:[blueprintStory.cast[0]!]});
 assert.ok(solo);
 assert.deepEqual(solo.angle.actors.map(person=>person.personId),[talent[0]!.personId]);
 assert.deepEqual(solo.angle.targets,[]);
 const blocked=startBlueprintBeatBooking("blocked",reference,{...blueprintStory,
  cast:[blueprintStory.cast[0]!,{...blueprintStory.cast[2]!,contractId:null}]});
 assert.ok(blocked);
 assert.deepEqual(blocked.angle.targets,[]);
 assert.equal(angleCastStageReadiness(blocked.angle).label,"NEEDS TARGET");
});
