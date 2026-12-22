import assert from "node:assert/strict";
import test from "node:test";
import {announcedMainEvent,forfeitShowName,crowdSignWords,isSignDesign,settleMainEventCall} from "../src/domain/rival-night.js";

const slot=(slotId:string,position:number,...sides:string[][])=>({slotId,position,payload:{scriptedWinnerSide:"B",
 sides:sides.map((people,i)=>({sideId:"ABCD"[i],participants:people.map(personId=>({personId}))}))}});
test("the announced main event is the last match and carries nothing but names",()=>{
 const main=announcedMainEvent([slot("a",3,["z","b"],["c"]),slot("b",0,["d"],["e"])]);
 assert.deepEqual(main,{slotId:"a",sides:[["b","z"],["c"]]});
 assert.equal(announcedMainEvent([]),null);
 assert.equal(announcedMainEvent([slot("a",0,["x"],[])]),null,"a half-booked match is not announced");
});
test("draws and recast matches are void",()=>{
 const slots=[slot("m",1,["a"],["b"])];
 const receipt=(side:string|null)=>({matches:[{matchId:"m",position:1,actualWinnerSide:side}]});
 assert.equal(settleMainEventCall(["a"],slots,receipt("A")),"RIGHT");
 assert.equal(settleMainEventCall(["a"],slots,receipt("B")),"WRONG");
 assert.equal(settleMainEventCall(["a"],slots,receipt(null)),"VOID");
 assert.equal(settleMainEventCall(["c"],slots,receipt("A")),"VOID");
 assert.equal(settleMainEventCall(["a"],slots,null),"VOID");
});
test("forfeit names and signs accept only what is safe to print",()=>{
 assert.equal(forfeitShowName("  Bravo's   Big Mistake! "),"Bravo's Big Mistake!");
 for(const bad of ["ab","<b>hello</b>","x".repeat(41),"123 456",null,"a\u0000bcd"])assert.equal(forfeitShowName(bad),null);
 assert.equal(crowdSignWords("  Fire   the booker "),"Fire the booker");assert.equal(crowdSignWords("x".repeat(41)),null);
 assert.equal(crowdSignWords("see www.a.com"),null);assert.equal(isSignDesign("NEON"),true);assert.equal(isSignDesign("toString"),false);
});
