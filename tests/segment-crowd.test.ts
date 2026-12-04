import test from "node:test";
import assert from "node:assert/strict";
import {evaluateAuthoredSegmentCrowd} from "../src/simulation/legacy/segment-crowd.js";
import type {SegmentCrowdContext} from "../src/simulation/legacy/segment-crowd.js";
const c:SegmentCrowdContext={segment:{slotId:"attack",position:1,
 kind:"ATTACK",actorIds:["a"],targetIds:["b"],outcome:"HAPPENS"},
 performers:[{personId:"a",popularity:70,presentation:80,momentum:60},
 {personId:"b",popularity:60,presentation:70,momentum:50}],
 storylineHeat:80,repetitionCount:0};
test("scripted refusal is not automatically penalized or overwritten",()=>{
 const happened=evaluateAuthoredSegmentCrowd([c])[0]!;
 const refused=evaluateAuthoredSegmentCrowd([{...c,segment:{...c.segment,
  outcome:"REFUSED"}}])[0]!;
 assert.equal(happened.crowdResponse,refused.crowdResponse);
 assert.equal(refused.outcome,"REFUSED");
});

test("a booked manager helps a weaker talker with good chemistry and never stacks the scene",()=>{
 const scene:SegmentCrowdContext={...c,segment:{...c.segment,kind:"PROMO",
  actorIds:["a","b"],targetIds:[]},performers:[
  {...c.performers[0]!,presentation:42},{...c.performers[1]!,presentation:94}]};
 const pairing={clientId:"a",managerId:"b",presentation:94,recognition:79,timing:84,trust:80,affinity:38};
 const evaluate=(context:SegmentCrowdContext)=>evaluateAuthoredSegmentCrowd([context])[0]!;
 const control=evaluate(scene);
 const helped=evaluate({...scene,characterManagers:[pairing]});
 const tension=evaluate({...scene,characterManagers:[{...pairing,trust:15,affinity:-85}]});
 assert.ok(helped.crowdResponse>control.crowdResponse);
 assert.ok(tension.crowdResponse<control.crowdResponse);
 assert.deepEqual(evaluate({...scene,characterManagers:[pairing,pairing]}),helped);
 const mentioned={...scene,segment:{...scene.segment,actorIds:["a"],targetIds:["b"],targetPresence:"MENTIONED" as const}};
 assert.deepEqual(evaluate({...mentioned,characterManagers:[pairing]}),evaluate(mentioned));
 const refused=evaluate({...scene,characterManagers:[pairing],segment:{...scene.segment,outcome:"REFUSED"}});
 assert.equal(refused.outcome,"REFUSED");
 assert.equal(refused.managerSupport,undefined);
});
test("storyline heat helps and repetition eventually hurts",()=>{
 const hot=evaluateAuthoredSegmentCrowd([c])[0]!;
 const stale=evaluateAuthoredSegmentCrowd([{...c,repetitionCount:8}])[0]!;
 assert.equal(hot.crowdResponse-stale.crowdResponse,14);
 assert.ok(hot.crowdResponse>evaluateAuthoredSegmentCrowd([
  {...c,storylineHeat:10}])[0]!.crowdResponse);
});

test("character work rewards the scene the same talent can actually deliver",()=>{
 const context:SegmentCrowdContext={...c,segment:{...c.segment,kind:"INTERVIEW",
  targetIds:[],scene:{location:"INTERVIEW_AREA",visual:"NONE",purpose:"BUILD_CHARACTER"}}};
 const decide=(presentation:number,purpose:"BUILD_CHARACTER"|"MAKE_STATEMENT")=>
  evaluateAuthoredSegmentCrowd([{...context,
   segment:{...context.segment,scene:{...context.segment.scene!,purpose}},
   performers:[{...c.performers[0]!,presentation,gimmickReception:65}]}])[0]!;
 assert.ok(decide(88,"BUILD_CHARACTER").crowdResponse>decide(88,"MAKE_STATEMENT").crowdResponse);
 assert.ok(decide(24,"BUILD_CHARACTER").crowdResponse<decide(24,"MAKE_STATEMENT").crowdResponse);
 assert.equal(decide(24,"BUILD_CHARACTER").outcome,"HAPPENS");
});
test("hype video needs authored subtype and scores independently",()=>{
 const video={...c,segment:{...c.segment,kind:"VIDEO_PACKAGE" as const,
  videoPurpose:"RETURN_HYPE" as const,targetIds:[]}};
 const x=evaluateAuthoredSegmentCrowd([video])[0]!;
 assert.equal(x.components.kind,2);
 assert.equal(x.outcome,"HAPPENS");
});
test("invalid roster stats, missing talent and duplicate slots fail closed",()=>{
 assert.throws(()=>evaluateAuthoredSegmentCrowd([{...c,performers:[]}]));
 assert.throws(()=>evaluateAuthoredSegmentCrowd([{...c,storylineHeat:101}]));
 assert.throws(()=>evaluateAuthoredSegmentCrowd([c,c]));
});

test("booked live debuts retain the arrival but give different story objectives different reception",()=>{
 const base:SegmentCrowdContext={...c,segment:{slotId:"arrival",position:2,
  kind:"DEBUT",actorIds:["a"],targetIds:[],outcome:"HAPPENS"},
  storylineHeat:75,repetitionCount:0};
 const classic=evaluateAuthoredSegmentCrowd([base])[0]!;
 const reveal=evaluateAuthoredSegmentCrowd([{...base,segment:{...base.segment,
  creativeBeat:{kind:"DEBUT",presentation:"SURPRISE_REVEAL",
   objective:"REIGNITE_PROGRAMME"}}}])[0]!;
 const mismatch=evaluateAuthoredSegmentCrowd([{...base,storylineHeat:20,
  segment:{...base.segment,creativeBeat:{kind:"DEBUT",presentation:"INTRODUCTION",
   objective:"REIGNITE_PROGRAMME"}}}])[0]!;
 assert.equal(classic.components.kind,5,"Historical generic debuts are unchanged");
 assert.equal(reveal.components.kind,9);
 assert.equal(mismatch.components.kind,3);
 assert.equal(reveal.outcome,"HAPPENS");
 const refused=evaluateAuthoredSegmentCrowd([{...base,segment:{...base.segment,
  outcome:"REFUSED",creativeBeat:{kind:"DEBUT",presentation:"SURPRISE_REVEAL",
   objective:"CREATE_MYSTERY"}}}])[0]!;
 assert.equal(refused.outcome,"REFUSED","No scripted arrival is forced by performance");
});

test("angle rating is certified craft, not wrestler popularity, and booking mentions do not count as performers",()=>{
 const promo={...c,segment:{...c.segment,kind:"PROMO" as const,
  targetPresence:"MENTIONED" as const}};
 const low=evaluateAuthoredSegmentCrowd([{...promo,performers:[
  {...c.performers[0]!,popularity:15},
  {...c.performers[1]!,popularity:100,presentation:0,momentum:0}
 ]}])[0]!;
 const high=evaluateAuthoredSegmentCrowd([{...promo,performers:[
  {...c.performers[0]!,popularity:95},
  {...c.performers[1]!,popularity:100,presentation:0,momentum:0}
 ]}])[0]!;
 assert.ok(high.crowdResponse>low.crowdResponse,
  "Recognition should help the actual speaker connect with the audience");
 assert.equal(high.ratingStars,low.ratingStars,
  "Quality of the same promo is independent of audience familiarity");
 const onScreen=evaluateAuthoredSegmentCrowd([{
  ...promo,segment:{...promo.segment,targetPresence:"ON_SCREEN"},
  performers:[{...c.performers[0]!,popularity:95},
   {...c.performers[1]!,popularity:100,presentation:0,momentum:0}]
 }])[0]!;
 assert.ok(onScreen.ratingStars<high.ratingStars,
  "Only a physically appearing target can affect on-screen execution");
 const repeated=evaluateAuthoredSegmentCrowd([{...promo,repetitionCount:8}])[0]!;
 assert.ok(repeated.ratingStars<high.ratingStars,
  "Repeated creative beats should be marked down independently of popularity");
 for(const value of [high.ratingStars,low.ratingStars,onScreen.ratingStars]){
  assert.ok(value>=0&&value<=5);
  assert.equal(value*4,Math.trunc(value*4));
 }
});

test("overness can get a lesser-known performer over without changing their fame or scripted angle",()=>{
 const baseline=evaluateAuthoredSegmentCrowd([c])[0]!;
 const over=evaluateAuthoredSegmentCrowd([{
  ...c,performers:c.performers.map((p,i)=>({...p,
   overness:i===0?95:p.popularity}))
 }])[0]!;
 assert.ok(over.crowdResponse>baseline.crowdResponse);
 assert.equal(over.ratingStars,baseline.ratingStars);
 assert.equal(over.outcome,baseline.outcome);
});
test("mentioned-only target contributes no audience or execution score until physically on camera",()=>{
 const promo={...c,segment:{...c.segment,kind:"PROMO" as const}};
 const hidden=evaluateAuthoredSegmentCrowd([{
  ...promo,segment:{...promo.segment,targetPresence:"MENTIONED" as const}
 }])[0]!;
 const implicit=evaluateAuthoredSegmentCrowd([promo])[0]!;
 assert.equal(hidden.crowdResponse,implicit.crowdResponse);
 const onScreen=evaluateAuthoredSegmentCrowd([{
  ...promo,segment:{...promo.segment,targetPresence:"ON_SCREEN" as const}
 }])[0]!;
 assert.notEqual(onScreen.crowdResponse,hidden.crowdResponse);
});
