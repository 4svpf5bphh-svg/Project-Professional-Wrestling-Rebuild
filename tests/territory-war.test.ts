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
 assert.deepEqual(groundState({a:4,b:1}),{holder:"a",contested:false});
 assert.deepEqual(groundState({a:4,b:3.5}),{holder:null,contested:true});
 assert.deepEqual(groundState({a:0,b:-2}),{holder:null,contested:false});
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
test("every road story reads properly",()=>{
 const seen=new Set<string>();
 for(let week=0;week<200;week++)for(const trips of [[trip("a")],[trip("a",{repeat:true})],[trip("a"),trip("b")]])
  for(const {story} of settleRoadTrips("s:"+week,trips)){assert.doesNotMatch(story,/undefined|—|\d/);seen.add(story);}
 assert.ok(seen.size>=12);
 assert.ok(WAR_STIPULATIONS.length>=8&&!WAR_STIPULATIONS.some(s=>s.value==="CASKET"||s.value==="STANDARD"));
});
