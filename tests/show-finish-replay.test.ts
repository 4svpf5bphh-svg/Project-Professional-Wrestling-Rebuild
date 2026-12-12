import test from "node:test";
import assert from "node:assert/strict";
import {replayVerifiedMatchFinish} from "../src/domain/show-finish-replay.js";
import type {ShowResultEntry} from "../src/db/show-results-view.js";
const match=(outcome:string):ShowResultEntry=>({
 slotId:"main",position:0,type:"MATCH",headline:"A wins",summary:"Result",
 crowdResponse:75,outcome,actorIds:["a","b"],targetIds:[],
 matchContext:{format:"SINGLES",intent:"COMPETITIVE",plannedMinutes:15,
  sides:[["Alice"],["Bob"]],winnerNames:["Alice"],
  championshipContested:false},
});
test("every known finish has its own replay category and correct winner",()=>{
 for(const [outcome,tone] of [
  ["CLEAN_PIN","CLEAN"],["FLASH_PIN","CLEAN"],["SUBMISSION","CLEAN"],
  ["FOREIGN_OBJECT","DIRTY"],["PROTECTED_FINISH","DIRTY"],
  ["DISQUALIFICATION","DIRTY"],["INJURY_STOPPAGE","MEDICAL"],
  ["OVER_THE_TOP_ROPE","ELIMINATION"],
 ]){
  const replay=replayVerifiedMatchFinish(match(outcome));
  assert.equal(replay?.tone,tone);
  assert.equal(replay?.winnerLabel,"Alice");
  assert.ok(replay!.description.length>20);
 }
});
test("medical stoppage shows only verified injury and cannot invent a recovery period",()=>{
 const entry=match("INJURY_STOPPAGE");
 entry.fallout={injuries:[{personName:"Bob",severity:"SEVERE",weeksOut:null,
  stoppage:true}],eliminations:[]};
 const replay=replayVerifiedMatchFinish(entry)!;
 assert.match(replay.description,/Bob.*severe/);
 assert.doesNotMatch(replay.description,/week|days out|powerbomb/);
});
test("planned spots are never misreported as interference that actually succeeded",()=>{
 const entry=match("PROTECTED_FINISH");
 entry.fallout={injuries:[],eliminations:[],
  interference:{personName:"Manager",outcome:"ABORTED"}};
 assert.doesNotMatch(replayVerifiedMatchFinish(entry)!.description,/r[s]?ingside run-in/);
 entry.fallout.interference!.outcome="SUCCESS";
 assert.match(replayVerifiedMatchFinish(entry)!.description,/r[s]?ingside run-in/);
});
test("recorded dirty finish offender is named without inventing any moves",()=>{
 const entry=match("DISQUALIFICATION");
 entry.fallout={injuries:[],eliminations:[],finishCheaterName:"Bob"};
 assert.match(replayVerifiedMatchFinish(entry)!.description,/Bob.*disqualified/);
 const foreign=match("FOREIGN_OBJECT");
 foreign.fallout={injuries:[],eliminations:[],finishCheaterName:"Alice"};
 assert.match(replayVerifiedMatchFinish(foreign)!.description,/Alice.*weapon/);
});
test("angles and unknown finishes cannot invent recorded match action",()=>{
 assert.equal(replayVerifiedMatchFinish({...match("CLEAN_PIN"),type:"SEGMENT"}),null);
 assert.match(replayVerifiedMatchFinish(match("UNSUPPORTED"))!.description,
  /official finish/);
});

test("a dirty finish never claims that the referee caught an unnoticed weapon",()=>{
 const entry=match("FOREIGN_OBJECT");
 entry.fallout={injuries:[],eliminations:[],finishCheaterName:"Alice"};
 const replay=replayVerifiedMatchFinish(entry)!;
 assert.match(replay.description,/concealed weapon/);
 assert.doesNotMatch(replay.description,/caught bringing|foreign object|simulation/i);
});

test("selected finish object and referee bump survive the certified result and medical override",()=>{
 const entry=match("FOREIGN_OBJECT");
 entry.matchContext={...entry.matchContext!,finishProp:"SCREWDRIVER",refereeSpot:"REF_BUMP"};
 entry.fallout={injuries:[],eliminations:[],finishCheaterName:"Alice"};
 const replay=replayVerifiedMatchFinish(entry)!;
 assert.match(replay.description,/screwdriver/i);
 assert.match(replay.description,/knocked down/);
 assert.match(replay.description,/Alice/);
 const later=match("INJURY_STOPPAGE");
 later.matchContext={...later.matchContext!,finishProp:"SCREWDRIVER",refereeSpot:"REF_BUMP"};
 assert.doesNotMatch(replayVerifiedMatchFinish(later)!.description,/screwdriver|knocked down/i);
});

test("fallback finish labels use the saved object, never a randomly invented prop",async()=>{
 const {shortResultColour}=await import("../src/domain/show-result-colour.js");
 const entry=match("FOREIGN_OBJECT");
 entry.matchContext={...entry.matchContext!,finishProp:"SCREWDRIVER",refereeSpot:"REF_BUMP"};
 const text=shortResultColour(entry,"fixed-show");
 assert.match(text,/screwdriver/i);
 assert.doesNotMatch(text,/chair|kendo|ring bell/i);
 const legacy=shortResultColour(match("FOREIGN_OBJECT"),"legacy-show");
 assert.match(legacy,/concealed weapon/);
 assert.doesNotMatch(legacy,/chair|bell|chain|kendo|screwdriver/i);
 const clean=match("CLEAN_PIN");
 clean.performerIdentities=[{personId:"a",ringName:"Alice",character:"Cocky challenger",style:null,
  signatureMoves:["Imaginary Finish"],finishingMoves:["Never Booked"],source:"WORLD_RECORD"}];
 assert.doesNotMatch(shortResultColour(clean,"one"),/Imaginary Finish|Never Booked/);
});

test("offline main-event copy carries certified title defence and actual ringside help",async()=>{
 const {shortResultColour}=await import("../src/domain/show-result-colour.js");
 const entry=match("FOREIGN_OBJECT");
 entry.fallout={injuries:[],eliminations:[],
  title:{name:"CWA Intercontinental Championship",winnerName:"Alice",
   priorHolderName:"Alice",changed:false},
  interference:{personName:"Manager",outcome:"SUCCESS"}};
 const story=shortResultColour(entry,"title-main");
 assert.match(story,/Alice retained the CWA Intercontinental Championship/);
 assert.match(story,/Manager made a decisive intervention/);
 assert.doesNotMatch(story,/kendo|ring bell|steel chair|screwdriver/i);
 entry.fallout.interference!.outcome="ABORTED";
 assert.doesNotMatch(shortResultColour(entry,"title-main"),/decisive intervention/i);
});

test("offline title fallout distinguishes winning the match from retaining the championship",async()=>{
 const {shortResultColour}=await import("../src/domain/show-result-colour.js");
 const noTransfer=match("DISQUALIFICATION");
 noTransfer.fallout={injuries:[],eliminations:[],
  title:{name:"CWA Heavyweight Title",winnerName:"Alice",
   priorHolderName:"Bob",changed:false}};
 const result=shortResultColour(noTransfer,"dq-challenge");
 assert.match(result,/Alice took the win by disqualification/);
 assert.match(result,/Bob kept the CWA Heavyweight Title/);
 assert.doesNotMatch(result,/Alice retained|Alice is the new/);
 const vacant=match("FOREIGN_OBJECT");
 vacant.fallout={injuries:[],eliminations:[],
  title:{name:"CWA Women's Title",winnerName:"Alice",
   priorHolderName:null,changed:false}};
 assert.match(shortResultColour(vacant,"vacant-dq"),/CWA Women's Title remains vacant/);
 assert.doesNotMatch(shortResultColour(vacant,"vacant-dq"),/retained/);
 const transfer=match("CLEAN_PIN");
 transfer.fallout={injuries:[],eliminations:[],
  title:{name:"CWA Women's Title",winnerName:"Alice",
   priorHolderName:"Bob",changed:true}};
 assert.match(shortResultColour(transfer,"title-win"),/Alice won the CWA Women's Title/);
});


test("certified tag, elimination and medical fallback share the real finish and title consequence",async()=>{
 const {shortResultColour}=await import("../src/domain/show-result-colour.js");
 const tag=match("CLEAN_PIN");
 tag.matchContext={...tag.matchContext!,format:"2v2",sides:[["Alice","Cara"],["Bob","Drew"]],
  winnerNames:["Alice","Cara"],championshipContested:true};
 tag.fallout={injuries:[],eliminations:[],narration:[
  {kind:"HOT_TAG",line:"Alice made the tag and Cara came in fresh."}
 ],title:{name:"Interim Tag Championship",winnerName:"Alice & Cara",priorHolderName:null,changed:true}};
 assert.match(shortResultColour(tag,"tag"),/Cara came in fresh\. Alice & Cara earned the three-count\. Alice & Cara won the Interim Tag Championship/);

 const multi=match("OVER_THE_TOP_ROPE");
 multi.matchContext={...multi.matchContext!,format:"Fatal Four-Way",sides:[["Alice"],["Cara"],["Bob"],["Drew"]]};
 multi.fallout={injuries:[],eliminations:["Bob","Drew","Cara"],narration:[]};
 assert.match(shortResultColour(multi,"multi"),/Alice survived the final elimination/);
 assert.doesNotMatch(shortResultColour(multi,"multi"),/pinfall|tap|[“”]/);

 const interrupted=match("INJURY_STOPPAGE");
 interrupted.matchContext={...interrupted.matchContext!,winnerNames:[]};
 interrupted.fallout={injuries:[{personName:"Bob",severity:"SEVERE",weeksOut:null,stoppage:true}],
  eliminations:[],interference:{personName:"Manager",outcome:"ABORTED"},
  narration:[{kind:"TECHNICAL_EXCHANGE",line:"The early exchanges belonged to the mat wrestlers."}],
  title:{name:"Interim Crown",winnerName:null,priorHolderName:null,changed:false}};
 const report=shortResultColour(interrupted,"medical");
 assert.match(report,/early exchanges.*injury.*no decision.*Interim Crown remains vacant/);
 assert.doesNotMatch(report,/Manager|pinfall|won|[“”]/);
});

test("certified finishes identify only an unambiguous fall victim",async()=>{
 const {certifiedMatchFeature}=await import("../src/domain/show-result-colour.js");
 const entry=match("CLEAN_PIN");
 entry.fallout={injuries:[],eliminations:[],narration:[{kind:"NEAR_FALL",line:"Bob almost won."}]};
 const recap=()=>certifiedMatchFeature(entry,"show").recap;
 assert.match(recap(),/Bob almost won\. Alice pinned Bob for the three-count/);
 entry.matchContext!.sides.push(["Cara"]);
 assert.match(recap(),/Alice earned the three-count/);
 for(const outcome of ["FLASH_PIN","SUBMISSION","DISQUALIFICATION","OVER_THE_TOP_ROPE","INJURY_STOPPAGE"]){
  entry.outcome=outcome;
  assert.match(recap(),/Alice/);
  assert.doesNotMatch(recap(),/pinned|three-count/);
 }
 entry.matchContext!.winnerNames=[];
 for(const outcome of ["TIME_LIMIT_DRAW","DOUBLE_COUNT_OUT","NO_CONTEST"]){
  entry.outcome=outcome;
  assert.doesNotMatch(recap(),/Alice|pinned|three-count/);
 }
});
