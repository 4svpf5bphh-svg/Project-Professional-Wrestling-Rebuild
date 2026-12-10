import assert from "node:assert/strict";
import test from "node:test";
import {storyReactionVoice,wrestlerVoiceDirection,correspondenceVoiceDirection} from "../src/domain/wrestler-editorial-voice.js";
const scene={personId:"same-id",showName:"Ascension",segmentKind:"INTERVIEW",format:"SOLO" as const,crowd:100,finale:false,sourceId:"certified-scene"};
test("fictional voices are distinct, stable and grounded in the same scene",()=>{
 const names=["The Undertaker","MJF","William Regal","Kenny Omega"];
 const copy=names.map(name=>storyReactionVoice({...scene,name}));
 assert.equal(new Set(copy).size,4);
 assert.equal(new Set(names.map(name=>wrestlerVoiceDirection(scene.personId,name))).size,4);
 assert.ok(copy.every(s=>s.startsWith("About that interview on Ascension: ")));
 assert.match(copy[0]!,/I don't need another speech/);
 assert.match(copy[1]!,/worth my time/);
 assert.match(copy[2]!,/if you please/);
 assert.match(copy[3]!,/creative challenge/);
 assert.equal(copy[0],storyReactionVoice({...scene,name:"Undertaker"}));
});
test("weak reception and finale change the reaction without inventing a booking",()=>{
 const name="The Undertaker";
 assert.match(storyReactionVoice({...scene,name,crowd:20}),/Silence tells you something/);
 assert.match(storyReactionVoice({...scene,name,format:"RELATIONSHIP"}),/actions, not more words/);
 assert.match(storyReactionVoice({...scene,name,format:"FACTION"}),/Standing together isn't enough/);
 const finale=storyReactionVoice({...scene,name,finale:true,crowd:20});
 assert.match(finale,/That chapter is finished/);
 assert.doesNotMatch(finale,/another speech|give us a purpose|Samoa Joe|match next week/i);
});
test("unprofiled roster uses stable existing archetypes",()=>{
 const samples=Array.from({length:32},(_,i)=>({name:"Prospect "+i,personId:"person-"+i}));
 assert.ok(new Set(samples.map(p=>wrestlerVoiceDirection(p.personId,p.name))).size>=4);
 for(const p of samples){const e={...scene,...p};assert.equal(storyReactionVoice(e),storyReactionVoice(e));assert.notEqual(storyReactionVoice(e),storyReactionVoice({...e,crowd:20}));}
});

import {FULL_REAL_ROSTER_IDENTITY_GUIDE} from "../src/content/full-real-roster-identity-guide.js";
import {publicWrestlerVoice} from "../src/domain/wrestler-editorial-voice.js";
test("expanded named fictional voices are distinct across main-event and international talent",()=>{
 const names=["roman reigns","cody rhodes","cm punk","seth rollins","jon moxley","samoa joe","kazuchika okada","konosuke takeshita","will ospreay","gunther","rhea ripley","becky lynch","toni storm","mercedes moné","asuka","iyo sky","bianca belair","charlotte flair","drew mcintyre","randy orton","kevin owens","sami zayn","darby allin","rey mysterio","zack sabre jr.","eddie kingston","tetsuya naito","mayu iwatani","syuri","jordynne grace"];
 const directions=names.map(name=>wrestlerVoiceDirection(scene.personId,name));
 assert.equal(new Set(directions).size,names.length);
 for(const name of names){
  const strong=storyReactionVoice({...scene,name});
  const final=storyReactionVoice({...scene,name,finale:true});
  assert.notEqual(strong,final);
  assert.notEqual(strong,storyReactionVoice({...scene,name,crowd:20}));
 }
});
test("all 643 guide entries have bounded stable voice direction without changing the guide",()=>{
 assert.equal(FULL_REAL_ROSTER_IDENTITY_GUIDE.length,643);
 const directions=FULL_REAL_ROSTER_IDENTITY_GUIDE.map(({name,gimmickArchetype})=>wrestlerVoiceDirection("fixture",name,gimmickArchetype));
 assert.ok(new Set(directions).size>=30);
 assert.ok(directions.every(d=>d.length>0&&d.length<=160));
 assert.notEqual(wrestlerVoiceDirection("same","Prospect","Technical Wizard"),wrestlerVoiceDirection("same","Prospect","Monster"));
});
test("public voice preserves verified copy, never exports private story requests, and preserves team voice",()=>{
 const text="The result is there for everyone to see.";
 const taker=publicWrestlerVoice("same","Undertaker",null,text,"WIN");
 const mjf=publicWrestlerVoice("same","MJF",null,text,"WIN");
 assert.notEqual(taker,mjf);assert.ok(taker.startsWith(text));assert.ok(mjf.startsWith(text));
 assert.doesNotMatch(taker+mjf,/give me|private|contract|next week/i);
 assert.equal(publicWrestlerVoice("same","MJF",null,text,"WIN",true),text);
 assert.equal(publicWrestlerVoice("same","MJF",null,"x".repeat(230),"WIN"),"x".repeat(230));
});

test("named story voices preserve group and finale semantics even with mixed reception",()=>{
 for(const name of ["CM Punk","Toni Storm","Gunther","Rhea Ripley"]){
  const mixed={...scene,name,crowd:55};
  const solo=storyReactionVoice(mixed),faction=storyReactionVoice({...mixed,format:"FACTION"});
  assert.notEqual(solo,faction);
  const finale=storyReactionVoice({...mixed,finale:true});
  assert.notEqual(finale,solo);assert.doesNotMatch(finale,/give me|give us|next scene/i);
 }
});

test("Contract Desk voice reflects accepted or countered terms, never an administrative rejection",async()=>{
 const {contractDecisionVoice}=await import("../src/domain/wrestler-editorial-voice.js");
 const t={personId:"t",name:"Undertaker"},m={personId:"m",name:"MJF"};
 const accepted={status:"ACCEPTED",counterTerms:false,renewal:true};
 assert.match(contractDecisionVoice(t,accepted)!,/agreement/);
 assert.notEqual(contractDecisionVoice(t,accepted),contractDecisionVoice(m,accepted));
 const counter={status:"REJECTED",counterTerms:true,renewal:true};
 assert.match(contractDecisionVoice(m,counter)!,/what I want/);
 assert.equal(contractDecisionVoice(m,{...counter,reason:"Another exclusive commitment prevents the deal."}),null);
 assert.equal(contractDecisionVoice(m,{...counter,counterTerms:false}),null);
 assert.equal(contractDecisionVoice(m,{...counter,status:"PENDING"}),null);
});

test("private dialogue uses scoped promise outcomes only after they occurred",async()=>{
 const {backstageMessage}=await import("../src/domain/backstage-conversations.js");
 const speaker={personId:"fixture",name:"Leo Finch",character:"TECHNICAL_WIZARD"};
 const previous={decision:"PROMISE_SEGMENT",status:"BROKEN",respondedWeekIndex:2,settledWeekIndex:4};
 const message=(week:number,status:string)=>backstageMessage("CREATIVE",
  {createdWeekIndex:week,priorConversation:{...previous,status}},"request",speaker);
 assert.match(message(5,"BROKEN"),/promise fell through/);
 assert.match(message(5,"FULFILLED"),/followed through last time/);
 assert.doesNotMatch(message(4,"BROKEN"),/promise fell through/);
 const discussion={decision:"TALK",status:"ANSWERED",respondedWeekIndex:2,settledWeekIndex:null};
 assert.match(backstageMessage("CREATIVE",{createdWeekIndex:5,priorConversation:discussion},"request",speaker),/pick up/);
 assert.doesNotMatch(backstageMessage("CREATIVE",{createdWeekIndex:5,priorConversation:discussion},"request",speaker),/promised|agreed|retir/i);
 assert.notEqual(backstageMessage("CREATIVE",{},"request",speaker),
  backstageMessage("CREATIVE",{},"request",{...speaker,character:"MONSTER"}));
 assert.equal(backstageMessage("CREATIVE",{createdWeekIndex:5,priorConversation:previous},"request"),
  backstageMessage("CREATIVE",{createdWeekIndex:5},"request"));
});

test("named correspondence voice survives an alias and generic temperament",()=>{
 const juice=correspondenceVoiceDirection("fixture","Juice Robinson","New Alias","SPORTING");
 assert.match(juice,/Exuberant/);
 assert.notEqual(juice,correspondenceVoiceDirection("fixture","Unknown wrestler",null,"SPORTING"));
 assert.notEqual(juice,correspondenceVoiceDirection("fixture","Julia Hart",null,"SPORTING"));
});
