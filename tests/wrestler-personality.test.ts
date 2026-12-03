import assert from "node:assert/strict";
import test from "node:test";
import {creativeDecisionScore,type CreativeContract} from "../src/domain/match-creative-consent.js";
import {
 ambitionOfferAdjustment,personalityMoraleReaction,wrestlerCareerAmbition,
 wrestlerPersonality,wrestlerTraitLabels,wrestlerTraits,
} from "../src/domain/wrestler-personality.js";

const cast=Array.from({length:100},(_,index)=>"fictional-wrestler-"+index);

test("stable wrestler IDs retain the five original voices and produce all eight traits in combinations",()=>{
 assert.equal(wrestlerPersonality("p"),"VOLATILE");
 assert.equal(new Set(cast.map(wrestlerPersonality)).size,5);
 assert.deepEqual(new Set(cast.flatMap(wrestlerTraits)),new Set(Object.keys(wrestlerTraitLabels)));
 const workhorses=cast.filter(id=>wrestlerPersonality(id)==="CRAFT_PURIST");
 assert.ok(new Set(workhorses.map(id=>wrestlerTraits(id)[1])).size>1);
 for(const id of cast){
  const traits=wrestlerTraits(id);
  assert.equal(new Set(traits).size,2);
  assert.deepEqual(traits,wrestlerTraits(id));
 }
});

test("the same wrestler's ambition evolves with established career facts",()=>{
 const traits=["WORKHORSE","MENTOR"] as const;
 const career={recognition:70,fatigue:30};
 assert.equal(wrestlerCareerAmbition(traits,{...career,stage:"PROSPECT"}),"INTERNATIONAL");
 assert.equal(wrestlerCareerAmbition(traits,{...career,stage:"PRIME"}),"CHAMPIONSHIP");
 assert.equal(wrestlerCareerAmbition(traits,{...career,stage:"PRIME",fatigue:80}),"STABILITY");
 assert.equal(wrestlerCareerAmbition(traits,{...career,stage:"VETERAN"}),"MENTORSHIP");
 assert.equal(wrestlerCareerAmbition(traits,{...career,stage:null}),null);
});

test("the same offer and certified appearance have different value for different ambitions",()=>{
 const terms={role:90,reach:75,money:60,termWeeks:8,exclusive:false,guaranteed:true};
 assert.ok(ambitionOfferAdjustment("HEADLINE",terms)>ambitionOfferAdjustment("STABILITY",terms));
 assert.ok(ambitionOfferAdjustment("STABILITY",{...terms,termWeeks:26})>
  ambitionOfferAdjustment("STABILITY",terms));
 const evidence={booked:true,omitted:false,featured:false,mentoring:false};
 assert.equal(personalityMoraleReaction(["SPOTLIGHT_HUNGRY"],evidence),0);
 assert.ok(personalityMoraleReaction(["SPOTLIGHT_HUNGRY"],{...evidence,featured:true})>0);
 assert.ok(personalityMoraleReaction(["MENTOR"],{...evidence,mentoring:true})>0);
 assert.equal(personalityMoraleReaction(["COMPANY_SOLDIER","SPOTLIGHT_HUNGRY"],
  {...evidence,featured:true}),.3);
});

test("identical personnel terms can straddle exact protected-loss consent without changing the right",()=>{
 const employee:CreativeContract={personId:cast.find(id=>wrestlerTraits(id).includes("COMPANY_SOLDIER"))!,
  contractId:"signed",promotionId:"promotion",name:"Wrestler",creativeControl:"PROTECTED_FINISHES",
  roleExpectation:"REGULAR",morale:60,fatigue:0,priorities:{loyalty:50,role:50}};
 const hothead=cast.find(id=>wrestlerTraits(id).includes("HOTHEAD"))!;
 assert.ok(creativeDecisionScore(employee,"PROTECTED_LOSS")>=55);
 assert.ok(creativeDecisionScore({...employee,personId:hothead},"PROTECTED_LOSS")<55);
});
