import assert from "node:assert/strict";
import test from "node:test";
import {cardWriter} from "../src/db/show-card-editor.js";
import {
 ANGLE_INTENSITIES,ANGLE_VISUALS,angleLocationsFor,anglePurposesFor,
 angleSceneLabel,type AngleScene,
} from "../src/domain/angle-scene.js";
import {validatePostMatchLinks} from "../src/domain/post-match-links.js";
import {SEGMENT_BOOKING_RULES} from "../src/domain/segment-booking.js";
import {describeAuthoredSegment} from "../src/domain/segment-results.js";
import {evaluateAuthoredSegmentCrowd} from "../src/simulation/legacy/segment-crowd.js";
import {SEGMENT_KINDS,type SegmentKind} from "../src/simulation/legacy/show-segments.js";
import {angleCastingReadiness} from "../src/ui/card-booking-readiness.js";
import {
 ANGLE_TYPES,VIDEO_PURPOSES,addSegmentPerson,buildEditorSegment,newEditorSegment,
 type EditorSegment,
} from "../src/ui/card-segment-model.js";

const talent=["Alex Stone","Bill Reyes","Casey Kane"].map((name,index)=>({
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

function assertBookableAngle(angle:EditorSegment,option:string){
 const readiness=angleCastingReadiness(angle);
 assert.ok(readiness.complete,`${option}: ${readiness.hint}`);
 const saved=buildEditorSegment(angle);
 const segment={slotId:angle.slotId,payload:saved};
 const runningOrder=[match.slotId,segment.slotId];
 // cardWriter validates incoming payloads before it opens any transaction.
 // Contract, show and World checks need the separate PostgreSQL fixture.
 assert.doesNotThrow(()=>cardWriter({
  worldId:"world",playerId:"player",promotionId:"promotion",showId:"show",
  requestId:"request",expectedRevision:0,matches:[match],segments:[segment],runningOrder,
 },"PLAYER"),option);
 validatePostMatchLinks([match],[segment],runningOrder);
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
