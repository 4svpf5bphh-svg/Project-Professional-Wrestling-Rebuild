import test from "node:test";
import assert from "node:assert/strict";
import {postShowHandoff} from "../src/domain/post-show-handoff.js";
import type {CompletedShowView,ShowResultEntry} from "../src/db/show-results-view.js";
const match=(id:string,
 signal:"COOL_PROGRAMME"|"HOT_PROGRAMME"|"PROGRAMME_REPETITION"|null=null,
 stars=3.2):ShowResultEntry=>({
 slotId:id,position:0,type:"MATCH",headline:"Omega versus Joe",summary:"Official result",
 crowdResponse:80,outcome:"CLEAN_PIN",actorIds:["omega","joe"],targetIds:[],
 fallout:{ratingStars:stars,injuries:[],eliminations:[],programmeSignal:signal}
});
const view=(entries:ShowResultEntry[]):CompletedShowView=>({
 showId:"show",year:1,week:4,crowdResponse:83,matchCount:entries.filter(e=>e.type==="MATCH").length,
 angleCount:0,entries,showName:"PPW Night"
});
test("medical, title and cooling rivalry give only evidence-backed recommendations",()=>{
 const one=match("a","COOL_PROGRAMME",4.5);
 one.fallout!.injuries=[{personName:"Joe",severity:"MODERATE",weeksOut:3,stoppage:false}];
 one.fallout!.title={name:"World Championship",winnerName:"Omega",priorHolderName:"Joe",changed:true};
 const advice=postShowHandoff(view([one]));
 assert.deepEqual(advice.actions.map(x=>x.key),
  ["medical","title","cooling"]);
 assert.deepEqual(advice.actions.map(x=>x.destination),
  ["roster","championships","programmes"]);
 assert.match(advice.actions[0]!.detail,/current status/);
 assert.match(advice.actions[1]!.detail,/Omega/);
 assert.doesNotMatch(advice.actions.map(x=>x.detail).join(" "),/verified|signal|certified/i);
 assert.ok(advice.actions.every(x=>!x.detail.includes("You must")));
 assert.ok(advice.standout?.includes("Omega versus Joe"));
 assert.doesNotMatch(advice.standout??"",/\d\.\d|verified/);
 assert.deepEqual(advice.actions.slice(0,3).map(x=>x.evidenceSlotId),["a","a","a"]);
 assert.equal(advice.actions.length,3);
 assert.equal(advice.actions[0]!.personId,undefined,
  "Do not guess identities absent from older completed receipts");
});
test("hot rivalries take priority over generic standout without redundant planner calls",()=>{
 const advice=postShowHandoff(view([match("a","HOT_PROGRAMME",4.8)]));
 assert.deepEqual(advice.actions.map(x=>x.key),["hot"]);
 assert.ok(advice.actions[0]!.detail.includes("purpose"));
 const simple=postShowHandoff(view([match("a",null,2.9)]));
 assert.deepEqual(simple.actions.map(x=>x.key),[]);
});
test("a strong match stays in the editorial report without adding a generic booking order",()=>{
 const advice=postShowHandoff(view([match("a",null,4.45)]));
 assert.deepEqual(advice.actions,[]);
 assert.match(advice.standout??"",/Omega versus Joe/);
 const noFacts=match("b");noFacts.fallout={injuries:[],eliminations:[]};
 assert.equal(postShowHandoff(view([noFacts])).standout,null);
});
test("old injury, production and title evidence never claim the current World state",()=>{
 const old=view([match("a")]);
 old.gorillaLog={
  ...({staffName:"Mika",policy:"STICK_TO_CARD",crowdAdjustment:0,
    incidents:[{position:0,kind:"CROWD_SURGE",evidence:"Verified",choice:"KEEP",
      reason:"Verified"}]} as unknown as NonNullable<CompletedShowView["gorillaLog"]>)
 };
 const actions=postShowHandoff(old).actions;
 assert.equal(actions.length,0,"A normal crowd surge calls for no management intervention");
 assert.ok(actions.every(a=>!a.detail.includes("currently injured")));
});

test("dossier route requires exactly one matching certified wrestler identity",()=>{
 const one=match("main",null,4.8);
 one.matchContext={format:"SINGLES",intent:"COMPETITIVE",plannedMinutes:18,
  sides:[["Kenny Omega"],["Samoa Joe"]],winnerNames:["Kenny Omega"],
  sideParticipants:[[{personId:"omega",name:"Kenny Omega"}],
   [{personId:"joe",name:"Samoa Joe"}]],championshipContested:true};
 one.fallout!.injuries=[{personName:"Samoa Joe",severity:"MINOR",weeksOut:2,stoppage:false}];
 one.fallout!.title={name:"World Title",winnerName:"Kenny Omega",
  priorHolderName:"Samoa Joe",changed:true};
 const actions=postShowHandoff(view([one])).actions;
 assert.equal(actions[0]?.personId,"joe");
 assert.equal(actions[1]?.personId,"omega");
 const ambiguous=match("dup",null,2.8);
 ambiguous.matchContext={...one.matchContext,
  sideParticipants:[[{personId:"other",name:"Samoa Joe"}],
   [{personId:"joe",name:"Samoa Joe"}]]};
 ambiguous.fallout!.injuries=[{personName:"Samoa Joe",severity:"MINOR",
  weeksOut:2,stoppage:false}];
 assert.equal(postShowHandoff(view([ambiguous])).actions[0]?.personId,undefined);
});


test("one night of heel cheers gives Brick and Syble a choice without booking a turn",()=>{
 const bout=match("surprise");
 bout.audienceReaction={taste:"STORIES",reason:"HEEL_HEAT",investment:76,
  performers:[{personId:"omega",kind:"HEEL_CHEERS"}]};
 bout.performerIdentities=[{personId:"omega",ringName:"Kenny Omega",character:"HEEL",
  style:null,signatureMoves:[],finishingMoves:[],source:"ROSTER_GUIDE"}];
 const brick=postShowHandoff(view([bout])).actions[0]!;
 const syble=postShowHandoff({...view([bout]),assistantCharacter:"SYBLE"}).actions[0]!;
 assert.equal(brick.key,"alignment");
 assert.match(brick.headline,/Kenny Omega/);
 assert.match(brick.detail,/stay heel/);
 assert.match(syble.detail,/slow turn/);
 assert.doesNotMatch(brick.detail,/more than once/);
 assert.equal(brick.personId,"omega");
 assert.notEqual(brick.detail,syble.detail);
});

test("Brick and Syble vary their post-show advice from show to show",()=>{
 const details=new Set(Array.from({length:8},(_,i)=>postShowHandoff({...view([match("a","HOT_PROGRAMME",4.8)]),showId:"show-"+i}).actions[0]!.detail));
 assert.ok(details.size>=2,"the same hot-rivalry advice repeated every week");
 for(const detail of details)assert.doesNotMatch(detail,/verified|signal|certified|\d\.\d/);
});
