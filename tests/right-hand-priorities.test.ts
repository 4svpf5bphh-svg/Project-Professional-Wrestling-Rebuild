import test from "node:test";
import assert from "node:assert/strict";
import {rightHandAdvice,rightHandContinuityCopy,rightHandSecondOpinion} from "../src/domain/right-hand.js";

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

test("Brick and Syble follow up ignored warnings in their own voices",()=>{
 const open={category:"CONTRACT",state:"STILL_OPEN",name:"Dana Steel",weeks:3,record:{taken:1,ignored:3}} as const;
 assert.match(rightHandContinuityCopy(open,"BRICK")??"",/That's four weeks I've raised Dana Steel's deal, boss.*acted on 1 of the 4/);
 assert.match(rightHandContinuityCopy(open,"SYBLE")??"",/Dana Steel's renewal has been open for four weeks, darling.*1 of 4 flagged items/);
 const repeated={category:"PROGRAMME",state:"REPEATED"} as const;
 assert.match(rightHandContinuityCopy(repeated,"BRICK")??"",/ran it back anyway/);
 assert.match(rightHandContinuityCopy(repeated,"SYBLE")??"",/repeated again/);
 // One follow-up is not a track record yet, and older packets have no count.
 assert.doesNotMatch(rightHandContinuityCopy({category:"CONTRACT",state:"SIGNED",record:{taken:1,ignored:0}},"BRICK")??"",/Track record/);
 assert.match(rightHandContinuityCopy({category:"CONTRACT",state:"STILL_OPEN"},"BRICK")??"",/still on the desk/);
});

test("the other adviser's different first call shows as a second opinion",()=>{
 const e={PROGRAMME:{id:"feud",heat:60,repetition:0,activities:2,direction:null},
  VENUE:{id:"show",venue:"hall",name:"Hall",capacity:300,demand:500,cost:900}} as const;
 const brick=rightHandAdvice(e,"BRICK",4);
 assert.equal(brick[0]!.category,"PROGRAMME");
 const second=rightHandSecondOpinion(brick,e,"BRICK",4);
 assert.equal(second?.character,"SYBLE");
 assert.equal(second?.category,"VENUE");
 assert.match(second?.copy??"",/^Syble would start somewhere else: “/);
 // Urgent items lead for both advisers, so there is no disagreement.
 const urgent={...e,MEDICAL:{id:"m",name:"Worker",clearance:3}};
 assert.equal(rightHandSecondOpinion(rightHandAdvice(urgent,"SYBLE",4),urgent,"SYBLE",4),undefined);
 assert.equal(rightHandSecondOpinion(brick.slice(0,1),e,"BRICK",4),undefined);
});

test("a broken promise's ripple is told in each adviser's voice",()=>{
 const one={category:"BACKSTAGE" as const,state:"RIPPLE" as const,name:"Dana Steel",friends:["Sam Pal"]};
 const two={...one,friends:["Sam Pal","Ari Vex"]};
 assert.equal(rightHandContinuityCopy(one,"SYBLE"),"Dana Steel's friends noticed the broken promise, darling. Sam Pal is cooler on us this week.");
 assert.equal(rightHandContinuityCopy(two,"SYBLE"),"Dana Steel's friends noticed the broken promise, darling. Sam Pal and Ari Vex are cooler on us this week.");
 assert.match(rightHandContinuityCopy(two,"BRICK")??"",/cost you with Sam Pal and Ari Vex too/);
});
