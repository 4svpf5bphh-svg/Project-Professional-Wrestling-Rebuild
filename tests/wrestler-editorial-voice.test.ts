import assert from "node:assert/strict";
import test from "node:test";
import {storyReactionVoice,wrestlerVoiceDirection} from "../src/domain/wrestler-editorial-voice.js";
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
