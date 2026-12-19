import test from "node:test";
import assert from "node:assert/strict";
import {rightHandAdvice} from "../src/domain/right-hand.js";

// MPR11.9: after urgent items, Brick leads with the story and the locker
// room; Syble leads with the house, the numbers and the media.
const evidence={
 PROGRAMME:{id:"p",heat:60,repetition:0,activities:1,direction:null},
 VENUE:{id:"v",venue:"hall",name:"Hall",capacity:500,demand:420,cost:3000},
 FINANCE:{id:"f",health:"HEALTHY",cash:500000,net:12000},
 BOOK:{id:"b",scheduled:true,venue:"hall",hasCard:false}
};
test("Brick and Syble order the same brief by their own priorities",()=>{
 assert.deepEqual(rightHandAdvice(evidence,"BRICK",10).map(x=>x.category),["PROGRAMME","BOOK","VENUE","FINANCE"]);
 assert.deepEqual(rightHandAdvice(evidence,"SYBLE",10).map(x=>x.category),["VENUE","FINANCE","BOOK","PROGRAMME"]);
});
test("medical holds and money trouble still come first for both",()=>{
 const urgent={...evidence,MEDICAL:{id:"m",name:"Ace",clearance:2},
  FINANCE:{id:"f",health:"DISTRESSED",cash:1000,net:-5000}};
 for(const who of ["BRICK","SYBLE"] as const)
  assert.deepEqual(rightHandAdvice(urgent,who,10).slice(0,2).map(x=>x.category),["MEDICAL","FINANCE"]);
});
