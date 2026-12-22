import assert from "node:assert/strict";
import test from "node:test";
import {CONTRACT_WANTS,contractTalkOpening,contractTalkReply,contractTalkTermsReply,strongestWant,type TalkTerms}
 from "../src/domain/contract-talk.js";

const speaker={personId:"person-a",name:"Test Wrestler"};
const current:TalkTerms={weeklyGuarantee:1000,appearanceFee:500,signingBonus:0,termWeeks:20,dateEntitlement:20,
 family:"LIMITED_NON_EXCLUSIVE",roleExpectation:"MID_CARD",creativeControl:"NONE"};

test("the wrestler asks for their own strongest priority",()=>{
 assert.equal(strongestWant({money:20,role:80,prestige:10,schedule:5,loyalty:5,exposure:5}),"role");
 assert.equal(strongestWant({}),null);
 assert.equal(strongestWant(null),null);
 const lines=new Set(CONTRACT_WANTS.map(wants=>contractTalkOpening(speaker,{wants,promise:null}).join(" ")));
 assert.equal(lines.size,CONTRACT_WANTS.length);
});
test("a broken promise is raised and a kept one is recognised",()=>{
 const plain=contractTalkOpening(speaker,{wants:"money",promise:null});
 const broken=contractTalkOpening(speaker,{wants:"money",promise:"BROKEN"});
 const kept=contractTalkOpening(speaker,{wants:"money",promise:"KEPT"});
 assert.equal(broken.length,plain.length+1);
 assert.notDeepEqual(broken,kept);
 assert.equal(broken.at(-1),plain.at(-1));
 assert.equal(contractTalkOpening({personId:"x",name:"MJF"},{wants:null,promise:null}).length,1);
});
test("reactions compare the offer with the current deal and never promise an answer",()=>{
 const say=(want:Parameters<typeof contractTalkTermsReply>[1],change:Partial<TalkTerms>)=>
  contractTalkTermsReply(speaker,want,current,{...current,...change});
 assert.match(say("role",{roleExpectation:"LOWER_CARD"}),/down the card/);
 assert.match(say("role",{roleExpectation:"UPPER_CARD"}),/bigger spot/);
 assert.match(say("schedule",{dateEntitlement:30}),/more time on the road/);
 assert.match(say("money",{weeklyGuarantee:1500}),/more like it/);
 assert.match(say("loyalty",{termWeeks:40,dateEntitlement:40}),/longer deal/);
 assert.notEqual(say("money",{weeklyGuarantee:500}),say("money",{}));
 assert.equal(say(null,{roleExpectation:"FEATURED"}),say(null,{}));
 assert.equal(say("money",{termWeeks:NaN}),"Take your time.");
 for(const strategy of ["EXISTING_TERMS","BALANCED","PRIORITY_RETENTION","REDUCE_COSTS"] as const)
  for(let i=0;i<20;i++)
   assert.doesNotMatch(contractTalkReply({personId:"p"+i,name:"N"+i},strategy),/I accept|deal\.$|I'll sign/i);
});
