import assert from "node:assert/strict";
import test from "node:test";
import {WAR_STIPULATIONS,groundState,lastWeekOfSeason,seasonOf,seasonResult,seasonWeek,settleRoadTrips,type RoadTrip} from "../src/domain/territory-war.js";

const trip=(promotionId:string,extra:Partial<RoadTrip>={}):RoadTrip=>({promotionId,promotionName:promotionId.toUpperCase(),
 personId:promotionId+"-star",personName:promotionId+" star",marketId:"river",marketName:"River Market",popularity:60,inRingQuality:70,
 awareness:10,repeat:false,...extra});

test("a season is twelve weeks and is won on ground gained",()=>{
 assert.deepEqual([0,11,12].map(seasonOf),[0,0,1]);
 assert.deepEqual([0,11,12].map(seasonWeek),[1,12,1]);
 assert.ok(lastWeekOfSeason(11)&&!lastWeekOfSeason(12));
 assert.deepEqual(groundState({a:4,b:1}),{holder:"a",contested:false,contenders:[]});
 assert.deepEqual(groundState({a:4,b:3.5}),{holder:null,contested:true,contenders:["a","b"]});
 assert.deepEqual(groundState({a:0,b:-2}),{holder:null,contested:false,contenders:[]});
 assert.deepEqual(seasonResult([{a:3,b:0},{a:0,b:2},{a:5,b:1}],["a","b"]),{held:{a:2,b:1},winner:"a"});
 assert.equal(seasonResult([{a:3,b:0},{a:0,b:2}],["a","b"]).winner,null);
 assert.equal(seasonResult([{a:0,b:0}],["a","b"]).winner,null);
});
test("a clash doubles the better night and the same week always settles the same way",()=>{
 const [solo]=settleRoadTrips("s:1",[trip("a")]);
 for(let week=0;week<40;week++){
  const seed="s:"+week,both=settleRoadTrips(seed,[trip("a"),trip("b")]);
  assert.deepEqual(settleRoadTrips(seed,[trip("b"),trip("a")]).reverse(),both);
  assert.deepEqual(both.map(r=>r.clash).sort(),["LOST","WON"]);
  const [aloneA,aloneB]=[settleRoadTrips(seed,[trip("a")])[0]!,settleRoadTrips(seed,[trip("b")])[0]!];
  for(const [r,alone] of [[both[0]!,aloneA],[both[1]!,aloneB]] as const)
   assert.ok(Math.abs(r.ground-alone.ground*(r.clash==="WON"?2:.5))<.02);
 }
 assert.equal(solo!.clash,null);assert.ok(solo!.ground>0);
 assert.ok(settleRoadTrips("s:1",[trip("a",{repeat:true})])[0]!.ground<solo!.ground);
 assert.ok(settleRoadTrips("s:1",[trip("a",{awareness:99.5})])[0]!.ground<=.5);
 assert.deepEqual(settleRoadTrips("s:1",[trip("a"),trip("b",{marketId:"crown"})]).map(r=>r.clash),[null,null]);
});
test("any number of promotions can share the map",()=>{
 assert.deepEqual(groundState({a:4,b:3.6,c:3.5,d:1}),{holder:null,contested:true,contenders:["a","b","c"]});
 assert.deepEqual(groundState({a:4,b:1,c:2.5}),{holder:"a",contested:false,contenders:[]});
 assert.deepEqual(seasonResult([{a:3},{b:2},{c:5},{c:1,a:0}],["a","b","c"]),{held:{a:1,b:1,c:2},winner:"c"});
 assert.equal(seasonResult([{a:3},{b:2},{c:5}],["a","b","c"]).winner,null,"level at the top is nobody's season");
 for(let week=0;week<40;week++){
  const clubs=["a","b","c","d"],all=settleRoadTrips("s:"+week,clubs.map(id=>trip(id)));
  assert.equal(all.filter(r=>r.clash==="WON").length,1);assert.equal(all.filter(r=>r.clash==="LOST").length,3);
  const best=all.find(r=>r.clash==="WON")!;
  for(const r of all){
   const alone=settleRoadTrips("s:"+week,[r.trip])[0]!.ground;
   assert.ok(Math.abs(r.ground-alone*(r===best?2:.5))<.02);
   if(r!==best)assert.match(best.story,new RegExp(r.trip.personName),"the story names everyone who was there");
  }
  // Two clashes in one week do not touch each other.
  const pairs=settleRoadTrips("s:"+week,[trip("a"),trip("b"),trip("c",{marketId:"crown"}),trip("d",{marketId:"crown"})]);
  assert.equal(pairs.filter(r=>r.clash==="WON").length,2);
 }
});
test("every road story reads properly",()=>{
 const seen=new Set<string>();
 for(let week=0;week<200;week++)for(const trips of [[trip("a")],[trip("a",{repeat:true})],[trip("a"),trip("b")],[trip("a"),trip("b"),trip("c")]])
  for(const {story} of settleRoadTrips("s:"+week,trips)){assert.doesNotMatch(story,/undefined|—|\d/);seen.add(story);}
 assert.ok(seen.size>=12);
 assert.ok(WAR_STIPULATIONS.length>=8&&!WAR_STIPULATIONS.some(s=>s.value==="CASKET"||s.value==="STANDARD"));
});
