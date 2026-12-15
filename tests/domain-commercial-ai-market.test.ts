import test from "node:test";
import assert from "node:assert/strict";
import {acceptableAiCommercialOffer,awardAiCommercialPartners as award,type AiCommercialCandidate}
 from "../src/domain/commercial-ai-market.js";
import {commercialOffers} from "../src/domain/commercial-offers.js";
const candidate=(promotion_id:string,averageTvRating:number,
 averageCrowd:number,overrides:Partial<AiCommercialCandidate>={}):
 AiCommercialCandidate=>({
 promotion_id,active_kinds:[],tier:"LOCAL",mediaReach:65,
 weeklyMediaIncome:10000,weeklySponsorIncome:2000,
 completedShows:5,averageCrowd,recentTvEpisodes:3,averageTvRating,
 ...overrides
});
const context={worldId:"market",worldSeed:"8213",year:1,week:4};
const awardAiCommercialPartners=(candidates:readonly AiCommercialCandidate[],occupied:ReadonlySet<string>)=>
 award(candidates,occupied,context);

test("AI exclusive bidders compete on certified audience, not name order",()=>{
 const small=candidate("a-weak",.15,66);
 const strong=candidate("z-strong",.43,84);
 const awarded=awardAiCommercialPartners([small,strong],new Set());
 assert.deepEqual(awarded.map(a=>[a.offer.code,a.promotion.promotion_id]),[
  ["BROADCAST_GROWTH","z-strong"],["SPONSOR_GEAR","z-strong"]
 ]);
 assert.deepEqual(awardAiCommercialPartners([strong,small],new Set())
  .map(a=>a.promotion.promotion_id),["z-strong","z-strong"]);
});
test("World scarcity and signed kinds are respected without mutating inventory",()=>{
 const occupied=new Set(["BROADCAST_GROWTH","SPONSOR_GEAR"]);
 const strong=candidate("z-strong",.4,80);
 assert.deepEqual(awardAiCommercialPartners([strong],occupied).map(a=>a.offer.code),
  ["BROADCAST_STABLE","SPONSOR_LOCAL"]);
 assert.deepEqual([...occupied],["BROADCAST_GROWTH","SPONSOR_GEAR"]);
 assert.deepEqual(awardAiCommercialPartners([
  candidate("locked",.9,99,{active_kinds:["BROADCAST","SPONSOR"]})
 ],new Set()),[]);
 assert.deepEqual(awardAiCommercialPartners([strong],new Set([
  "BROADCAST_GLOBAL","BROADCAST_TV","BROADCAST_GROWTH","BROADCAST_ARCHIVE",
  "BROADCAST_INDIE","BROADCAST_STABLE","SPONSOR_LUXURY","SPONSOR_TECH",
  "SPONSOR_PARTNER","SPONSOR_GEAR","SPONSOR_FOOD","SPONSOR_LOCAL"
 ])),[]);
});
test("one unverified TV outlier does not steal the next partner slot",()=>{
 const unverified=candidate("a-outlier",99,77,{recentTvEpisodes:1});
 const verified=candidate("b-certified",.52,77);
 const awarded=awardAiCommercialPartners([unverified,verified],new Set());
 assert.equal(awarded.find(a=>a.offer.kind==="BROADCAST")?.promotion.promotion_id,
  "b-certified");
});
test("seeded tie-breaking and sponsor preferences remain deterministic",()=>{
 const east=candidate("east",.2,77,{recentTvEpisodes:0,averageTvRating:null});
 const west=candidate("west",.2,77,{recentTvEpisodes:0,averageTvRating:null});
 const a=awardAiCommercialPartners([west,east],new Set());
 assert.deepEqual(a.map(x=>x.promotion.promotion_id),["east","east"]);
 const digital=awardAiCommercialPartners([
  candidate("older",.2,72,{tier:"RISING",completedShows:11}),
  candidate("rising",1.3,76,{tier:"RISING",completedShows:11})
 ],new Set(["SPONSOR_LUXURY"]));
 assert.equal(digital.find(x=>x.offer.kind==="SPONSOR")?.offer.code,"SPONSOR_TECH");
 assert.equal(digital.find(x=>x.offer.kind==="SPONSOR")?.promotion.promotion_id,"rising");
});

test("an AI sponsor can favour certified PPV buyers without inventing a TV win",()=>{
 const ordinary=candidate("a-weekly",.6,78,{tier:"NATIONAL",
  completedShows:11,recentPremiumShows:0,averagePpvBuys:null});
 const premium=candidate("z-ppv",.6,78,{tier:"NATIONAL",
  completedShows:11,recentPremiumShows:1,averagePpvBuys:210000});
 const occupied=new Set(["SPONSOR_LUXURY","SPONSOR_TECH","SPONSOR_PARTNER",
  "SPONSOR_GEAR","SPONSOR_FOOD"]);
 const deals=awardAiCommercialPartners([ordinary,premium],occupied);
 assert.equal(deals.find(x=>x.offer.kind==="SPONSOR")?.promotion.promotion_id,
  "z-ppv");
 assert.equal(deals.find(x=>x.offer.kind==="BROADCAST")?.promotion.promotion_id,
  "a-weekly");
});

test("AI declines a lower guarantee when the real recurring reserve cannot cover it",()=>{
 const incumbent=candidate("rising-incumbent",1.6,76,{tier:"RISING",
  mediaReach:43,weeklyMediaIncome:241382,completedShows:8,
  weeklySponsorIncome:73889,cashReserve:9017081,weeklyCommittedCost:332000});
 const offers=commercialOffers(incumbent).filter(x=>x.kind==="BROADCAST");
 assert.ok(offers.length>0,"The actual catalogue still exposes the trade-off to humans");
 assert.ok(offers.every(x=>x.weeklyIncome<241382));
 assert.ok(offers.every(x=>!acceptableAiCommercialOffer(incumbent,x)));
 const awards=awardAiCommercialPartners([incumbent],new Set());
 assert.ok(!awards.some(x=>x.offer.kind==="BROADCAST"));
 assert.ok(awards.some(x=>x.offer.kind==="SPONSOR"),"Sponsor policy is unchanged");
 const newcomer=candidate("rising-newcomer",1.6,76,{tier:"RISING",
  mediaReach:43,weeklyMediaIncome:0,completedShows:8});
 const recovered=awardAiCommercialPartners([incumbent,newcomer],new Set());
 assert.equal(recovered.find(x=>x.offer.kind==="BROADCAST")?.promotion.promotion_id,
  "rising-newcomer","A genuinely unsigned or cancelled company may still win the slot");
});
test("AI permits equal or improved guarantees, preserving deterministic scarcity",()=>{
 const incumbent=candidate("incumbent",1.6,76,{tier:"RISING",
  mediaReach:43,weeklyMediaIncome:10000,completedShows:8});
 const offer=commercialOffers(incumbent).find(x=>x.kind==="BROADCAST")!;
 assert.ok(offer.weeklyIncome>10000);
 assert.equal(acceptableAiCommercialOffer(incumbent,offer),true);
 assert.equal(acceptableAiCommercialOffer(incumbent,{...offer,weeklyIncome:10000}),true);
 assert.equal(acceptableAiCommercialOffer(incumbent,{...offer,weeklyIncome:9999}),false);
 assert.equal(acceptableAiCommercialOffer({...incumbent,weeklyMediaIncome:0},offer),true);
 const awards=awardAiCommercialPartners([incumbent],new Set());
 assert.equal(awards.filter(x=>x.offer.kind==="BROADCAST").length,1);
});

test("Affordable lower guarantees remain genuine choices for financially strong AI companies",()=>{
 const large=candidate("large",2.5,80,{tier:"GLOBAL",mediaReach:89,
  weeklyMediaIncome:1749847,weeklySponsorIncome:406720,
  completedShows:12,cashReserve:99000000,weeklyCommittedCost:1950000});
 const offer={...commercialOffers(large).find(x=>x.kind==="BROADCAST")!,
  weeklyIncome:875000,termWeeks:26 as const};
 assert.equal(acceptableAiCommercialOffer(large,offer),true);
 const burn=1950000-406720-875000;
 assert.equal(acceptableAiCommercialOffer({...large,cashReserve:burn*78},offer),true);
 assert.equal(acceptableAiCommercialOffer({...large,cashReserve:burn*78-1},offer),false);
 assert.equal(acceptableAiCommercialOffer({...large,weeklyCommittedCost:undefined},offer),false);
 assert.equal(acceptableAiCommercialOffer({...large,weeklyCommittedCost:1000000},offer),true);
 assert.equal(acceptableAiCommercialOffer({...large,cashReserve:-1},offer),false);
 const offers=commercialOffers(large).filter(x=>x.kind==="BROADCAST"&&x.weeklyIncome<1749847);
 assert.ok(offers.some(x=>acceptableAiCommercialOffer(large,x)));
 assert.ok(awardAiCommercialPartners([large],new Set()).some(x=>x.offer.kind==="BROADCAST"));
});
