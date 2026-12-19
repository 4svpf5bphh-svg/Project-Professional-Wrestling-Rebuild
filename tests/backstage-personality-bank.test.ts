import test from "node:test";
import assert from "node:assert/strict";
import {backstageMessage} from "../src/domain/backstage-conversations.js";
import {speakerTemperament} from "../src/domain/wrestler-editorial-voice.js";

// MPR11.9 3.6: requests saved with the personality bank vary by temperament;
// older requests, preserved evidence and named star lines keep their words.
const generic=(n:number)=>({personId:"bank-person-"+n,name:"Generic Worker "+n});
const kinds=["MORALE","MOMENTUM","CREATIVE","BOOKING_OMISSION","LOSS_STREAK","TITLE_AMBITION","CONTRACT"] as const;

test("personality bank gives each temperament varied requests",()=>{
 const seen=new Set<string>();
 for(let n=0;n<200;n++)seen.add(speakerTemperament(generic(n)));
 assert.equal(seen.size,5);
 for(let n=0;n<10;n++){
  const speaker=generic(n);
  for(const kind of kinds){
   const lines=new Set<string>();
   for(let r=0;r<40;r++)lines.add(backstageMessage(kind,{createdWeekIndex:0,personalityBank:true},"req-"+r,speaker));
   assert.ok(lines.size>=3,kind+" should vary for "+speaker.name+" ("+lines.size+")");
  }
 }
});

test("older requests, preserved evidence and named stars keep their exact words",()=>{
 for(let r=0;r<20;r++){
  const id="req-"+r,speaker=generic(r);
  // Requests saved before the bank keep the single temperament line.
  assert.equal(backstageMessage("MORALE",{createdWeekIndex:0},id,speaker),
   backstageMessage("MORALE",{createdWeekIndex:0},"other-request",speaker));
  const omission={createdWeekIndex:0,observedAbsentWeeks:3};
  assert.equal(backstageMessage("BOOKING_OMISSION",{...omission,personalityBank:true},id,speaker),
   backstageMessage("BOOKING_OMISSION",omission,id,speaker));
  for(const star of [{personId:"star",name:"MJF"},{personId:"taker",name:"The Undertaker"}])
   for(const kind of kinds)
    assert.equal(backstageMessage(kind,{createdWeekIndex:0,personalityBank:true},id,star),
     backstageMessage(kind,{createdWeekIndex:0},id,star));
 }
 // Without a speaker (list previews) the canonical line is unchanged.
 assert.equal(backstageMessage("MORALE",{personalityBank:true},"x"),backstageMessage("MORALE",{},"x"));
});
