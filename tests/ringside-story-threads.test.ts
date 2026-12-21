import test from "node:test";
import assert from "node:assert/strict";
import type {CompletedShowView,ShowResultEntry} from "../src/db/show-results-view.js";
import {verifiedSlotStoryThreads} from "../src/domain/ringside-story-threads.js";
import {buildVerifiedRingsideFallback,ringsideBrief} from "../src/domain/ringside-editorial.js";
import type {RingsideMemory} from "../src/db/ringside-continuity.js";

const matchup=(slotId:string,position:number,sideA:string,sideB:string):ShowResultEntry=>({
 slotId,position,type:"MATCH",headline:sideA+" vs "+sideB,
 summary:"Official contest",outcome:"CLEAN_PIN",crowdResponse:80,
 actorIds:[sideA,sideB],targetIds:[],
 matchContext:{format:"SINGLES",intent:"COMPETITIVE",plannedMinutes:15,
  sides:[[sideA],[sideB]],winnerNames:[sideA],championshipContested:false}
});
const chapter={programmeId:"joe-riddle",sideA:"Samoa Joe",sideB:"Matt Riddle",
 precedingMatches:1,precedingAngles:2,previousWinner:"B" as const,
 previousMatchWeek:53,currentWinner:"A" as const};
const angle:ShowResultEntry={slotId:"challenge",position:0,type:"SEGMENT",
 headline:"A challenge",summary:"The challenge took place",outcome:"HAPPENS",
 crowdResponse:75,actorIds:["joe"],targetIds:["riddle"],
 segmentContext:{actorNames:["Samoa Joe"],targetNames:["Matt Riddle"],
  videoPurpose:null,stableDecision:null,turnTargetAlignment:null},
 programmeChapters:[{...chapter,currentWinner:null}]};
const joe={...matchup("joe",1,"Samoa Joe","Matt Riddle"),programmeChapters:[chapter]};
const another=matchup("unrelated",2,"Kenny Omega","PAC");
const noMatch=matchup("outsider",3,"Cody Rhodes","MJF");
const show:CompletedShowView={showId:"new",showName:"Collision",
 year:2,week:4,matchCount:3,angleCount:1,crowdResponse:79,
 entries:[angle,joe,another,noMatch]};
const history:RingsideMemory={priorMatches:[
 {when:"Y2 W2",wrestlers:["Kenny Omega","PAC"],winners:["PAC"],finish:"CLEAN_PIN",
  sides:[["Kenny Omega"],["PAC"]]},
 {when:"Y2 W3",wrestlers:["Cody Rhodes","MJF"],winners:["MJF"],finish:"FLASH_PIN",
  sides:[["Cody Rhodes"],["MJF"]]},
 {when:"Y2 W5",wrestlers:["Samoa Joe","Matt Riddle"],winners:["Matt Riddle"],finish:"SUBMISSION",
  sides:[["Samoa Joe"],["Matt Riddle"]]},
 {when:"Y1 W1",wrestlers:["Samoa Joe","Someone else"],winners:["Someone else"],finish:"CLEAN_PIN",
  sides:[["Samoa Joe"],["Someone else"]]},
 ],programmes:[]};
test("the factual brief and deterministic report reference the last certified chapter as of the show",()=>{
 const reported=(weekIndex:number)=>({...show,entries:[{...joe,programmeChapters:[{...chapter,
  previousChapter:{kind:"SEGMENT" as const,weekIndex,segmentKind:"ATTACK" as const}}]}]});
 const lastWeek=/The previous chapter was the attack last week/;
 assert.match(ringsideBrief(reported(54)).slots[0]?.storyThread??"",lastWeek);
 assert.match(buildVerifiedRingsideFallback(reported(54)).slots[0]?.recap??"",lastWeek);
 for(const week of [55,56]){
  assert.doesNotMatch(ringsideBrief(reported(week)).slots[0]?.storyThread??"",/previous chapter/);
  assert.doesNotMatch(buildVerifiedRingsideFallback(reported(week)).slots[0]?.recap??"",/previous chapter/);
 }
});
test("linked promo and match share a story without pretending the earlier angle caused it",()=>{
 const notes=verifiedSlotStoryThreads(show,history);
 assert.equal(notes.length,4);
 assert.deepEqual(notes[1]?.earlierOnThisCard,{card:1,kind:"SEGMENT"});
 assert.deepEqual(notes[0]?.rivalry,{
  pairing:"Samoa Joe vs Matt Riddle",previousMatches:1,previousAngles:2,
  lastMatch:"Year 2, Week 2",lastWinner:"Matt Riddle"
 });
 assert.equal(notes[1]?.rivalry?.previousMatches,1);
 assert.equal(notes[1]?.previousSharedMatch,undefined,
  "Certified feud's exact last result takes precedence over generic shared card history");
 assert.doesNotMatch(JSON.stringify(notes),/revenge|retaliation|promised/i);
});
test("only opposite-side participants sharing a certified prior match receive callbacks",()=>{
 const notes=verifiedSlotStoryThreads(show,history);
 assert.deepEqual(notes[2]?.previousSharedMatch,
  {when:"Y2 W2",winner:"PAC",finish:"CLEAN_PIN"});
 assert.deepEqual(notes[3]?.previousSharedMatch,
  {when:"Y2 W3",winner:"MJF",finish:"FLASH_PIN"});
 const mix=matchup("not-their-feud",4,"PAC","Matt Riddle");
 const outside=verifiedSlotStoryThreads({...show,entries:[mix]},history);
 assert.equal(outside[0],null);
 const together=matchup("together",4,"Kenny Omega","Cody Rhodes");
 const teamed:typeof history={...history,priorMatches:[{when:"Y2 W1",
  wrestlers:["Kenny Omega","Cody Rhodes","PAC","MJF"],winners:["Kenny Omega"],
  finish:"CLEAN_PIN",sides:[["Kenny Omega","Cody Rhodes"],["PAC","MJF"]]}]};
 // Two former TEAMMATES cannot be narrated as prior opponents.
 const label=verifiedSlotStoryThreads({...show,entries:[together]},teamed)[0];
 assert.equal(label,null);
 const opposed:typeof history={...history,priorMatches:[{when:"Y2 W1",
  wrestlers:["Kenny Omega","Cody Rhodes","PAC","MJF"],winners:["Kenny Omega"],
  finish:"CLEAN_PIN",sides:[["Kenny Omega","PAC"],["Cody Rhodes","MJF"]]}]};
 assert.equal(verifiedSlotStoryThreads({...show,entries:[together]},opposed)[0]
  ?.previousSharedMatch?.winner,"Kenny Omega");
 // An old flat history record without side evidence fails closed.
 const unproven:typeof history={...history,priorMatches:[{when:"Y2 W1",
  wrestlers:["Kenny Omega","Cody Rhodes"],winners:["Kenny Omega"],finish:"CLEAN_PIN"}]};
 assert.equal(verifiedSlotStoryThreads({...show,entries:[together]},unproven)[0],null);
});
test("solo programme angle supplies its real cast without inventing an opposing wrestler",()=>{
 const solo:ShowResultEntry={...angle,slotId:"undertaker-solo",
  segmentContext:{actorNames:["The Undertaker"],targetNames:[],
   videoPurpose:null,stableDecision:null,turnTargetAlignment:null},
  programmeChapters:[{...chapter,programmeFormat:"SOLO",
   sideA:"The Undertaker",sideB:"",currentWinner:null}]};
 const notes=verifiedSlotStoryThreads({...show,entries:[solo]},history);
 assert.equal(notes[0]?.rivalry,undefined);
 assert.deepEqual(notes[0]?.characterStory,{
  format:"SOLO",cast:"The Undertaker",priorChapters:3
 });
 assert.doesNotMatch(JSON.stringify(ringsideBrief({...show,entries:[solo]})),
  /Side B|Undertaker vs/);
});

test("future and same-week history is suppressed even when stale data is supplied",()=>{
 const bad:RingsideMemory={priorMatches:[{when:"Y2 W5",
  wrestlers:["Kenny Omega","PAC"],winners:["PAC"],finish:"CLEAN_PIN",
  sides:[["Kenny Omega"],["PAC"]]},
 {when:"Y2 W4",wrestlers:["Kenny Omega","PAC"],winners:["PAC"],finish:"CLEAN_PIN",
  sides:[["Kenny Omega"],["PAC"]]},
 {when:"not a date",wrestlers:["Kenny Omega","PAC"],winners:["PAC"],finish:"CLEAN_PIN",
  sides:[["Kenny Omega"],["PAC"]]}],programmes:[]};
 assert.deepEqual(verifiedSlotStoryThreads({...show,entries:[another]},bad),[null]);
});
test("Groq's compact factual brief has private viewer-language history, not counters",()=>{
 const brief=ringsideBrief(show,history);
 assert.equal(brief.slots.length,4);
 assert.match(brief.slots[0]?.storyThread??"",/Matt Riddle won the last recorded meeting/);
 assert.match(brief.slots[1]?.storyThread??"",/earlier scene on this broadcast/);
 assert.match(brief.slots[2]?.storyThread??"",/won by PAC/);
 assert.match(brief.slots[3]?.storyThread??"",/won by MJF/);
 // The simulation retains private numeric history; the AI never sees it.
 for(const slot of brief.slots){
  assert.doesNotMatch(slot.storyThread??"",
   /Week \d+|card \d+|previousAngles|previousMatches|preceding/i);
 }
 assert.doesNotMatch(JSON.stringify(brief.slots[2]?.storyThread),/Matt Riddle|Samoa Joe/);
 assert.doesNotMatch(JSON.stringify(brief.slots[3]?.storyThread),/PAC|Samoa Joe/);
 const without=ringsideBrief({...show,entries:[noMatch]});
 assert.equal("storyThread" in without.slots[0]!,false);
});
