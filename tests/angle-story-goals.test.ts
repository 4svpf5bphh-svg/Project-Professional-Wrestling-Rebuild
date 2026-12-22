import test from "node:test";
import assert from "node:assert/strict";
import {ANGLE_TYPES} from "../src/ui/card-segment-model.js";
import {ANGLE_PURPOSE_OPTIONS} from "../src/domain/angle-scene.js";
import {ANGLE_STORY_GOALS,STORY_ANGLES,storyAngleFor,SEGMENT_TYPES_ARE_COVERED,
 anglesForGoal,angleGoalFor,firstAngleFor,angleDirection} from "../src/ui/angle-story-goals.js";
test("every existing playable angle belongs to one creative direction",()=>{
 assert.equal(SEGMENT_TYPES_ARE_COVERED,true);
 const all=ANGLE_STORY_GOALS.flatMap(x=>x.types);
 assert.deepEqual([...all].sort(),ANGLE_TYPES.map(x=>x.value).sort());
 assert.equal(new Set(all).size,all.length);
 for(const kind of all){
  assert.ok(anglesForGoal(angleGoalFor(kind)).includes(kind));
  assert.ok(angleDirection(kind).length>24);
 }
 assert.equal(firstAngleFor("ARRIVAL"),"DEBUT");
 assert.deepEqual(anglesForGoal("VIDEO"),["VIDEO_PACKAGE"]);
 assert.deepEqual(anglesForGoal("TURN"),["TURN"]);
 assert.equal(angleGoalFor("TURN"),"TURN");
 assert.throws(()=>firstAngleFor("NOT_A_GOAL" as never),/Unknown/);
});
test("big wrestling moments are offered as scenes and stay valid bookings",()=>{
 for(const story of STORY_ANGLES){
  assert.ok(ANGLE_PURPOSE_OPTIONS[story.kind].includes(story.purpose),story.label);
  assert.equal(storyAngleFor({kind:story.kind,specialMoment:null,scene:{location:"IN_RING",visual:"NONE",purpose:story.purpose}}),story);
 }
 for(const purpose of ["SURPRISE_RETURN","MYSTERY_ATTACK","REVEAL_ATTACKER","AUTHORITY_MAKES_MATCH","RESPECT_HANDSHAKE","REFUSED_HANDSHAKE"])
  assert.ok(STORY_ANGLES.some(x=>x.purpose===purpose),purpose);
 assert.equal(storyAngleFor({kind:"ATTACK",specialMoment:null,scene:{location:"IN_RING",visual:"NONE",purpose:"BUILD_RIVALRY"}}),undefined);
});
