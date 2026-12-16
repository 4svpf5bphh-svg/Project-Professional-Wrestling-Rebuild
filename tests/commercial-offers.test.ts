import test from "node:test";
import assert from "node:assert/strict";
import {commercialOffers,COMMERCIAL_COMPANIES,broadcasterRatingTarget,partnerResponse}
 from "../src/domain/commercial-offers.js";

const settled={
 tier:"LOCAL",mediaReach:100,weeklyMediaIncome:10000,
 weeklySponsorIncome:2000,completedShows:3,averageCrowd:62
};
test("six certified regional shows unlock competing offers above existing weekly media rights",()=>{
 const regional={tier:"INDEPENDENT",mediaReach:25,weeklyMediaIncome:79014,
  weeklySponsorIncome:48571,completedShows:6,averageCrowd:75,recentTvEpisodes:5,averageTvRating:.09};
 const partners=["BROADCAST_CIRCUIT_ONE","BROADCAST_PULSE_STREAM"];
 const offers=commercialOffers(regional).filter(offer=>partners.includes(offer.code));
 assert.deepEqual(offers.map(o=>[o.code,o.weeklyIncome,o.reachIncrease,o.termWeeks,o.mandateTarget]),[
  ["BROADCAST_CIRCUIT_ONE",90076,4,26,.08],["BROADCAST_PULSE_STREAM",83755,2,13,.07]
 ]);
 assert.ok(!commercialOffers({...regional,completedShows:5}).some(o=>partners.includes(o.code)));
 assert.equal(regional.weeklyMediaIncome,79014);
});
test("commercial deals require evidence and never materialise from missing Genesis terms",()=>{
 assert.deepEqual(commercialOffers({...settled,completedShows:2}),[]);
 assert.deepEqual(commercialOffers({...settled,averageCrowd:47}),[]);
 assert.deepEqual(commercialOffers({...settled,weeklyMediaIncome:null,
  weeklySponsorIncome:null}),[]);
 assert.deepEqual(commercialOffers({...settled,weeklyMediaIncome:0,
  weeklySponsorIncome:0}),[]);
});
test("a documented loss of TV income opens only an earned short streaming bid",()=>{
 const small={...settled,tier:"NATIONAL",mediaReach:30,weeklyMediaIncome:0,weeklySponsorIncome:0,
  completedShows:6,averageCrowd:64};
 const [offer,...others]=commercialOffers(small);
 assert.deepEqual(others,[]);
 assert.equal(offer?.code,"BROADCAST_PULSE_STREAM");
 assert.equal(offer?.weeklyIncome,1749);
 assert.equal(offer.termWeeks,13);
 assert.ok(offer.mandateTarget&&offer.mandateTarget>0);
 assert.deepEqual(commercialOffers({...small,completedShows:5}),[]);
 assert.deepEqual(commercialOffers({...small,averageCrowd:51}),[]);
 assert.deepEqual(commercialOffers({...small,weeklyMediaIncome:null}),[]);
});
test("unsigned founding companies earn regional alternatives after three real shows, with unchanged terms",()=>{
 const evidence={...settled,tier:"INDEPENDENT",mediaReach:25,weeklyMediaIncome:0,
  foundingMediaReference:10000,completedShows:3,averageCrowd:67.5};
 const alternatives=["BROADCAST_BUFFER","BROADCAST_FIGHTLOCAL","BROADCAST_404"];
 const select=(e:typeof evidence)=>commercialOffers(e).filter(o=>alternatives.includes(o.code));
 assert.deepEqual(select(evidence).map(o=>o.code),alternatives);
 assert.deepEqual(select({...evidence,completedShows:2}),[]);
 assert.deepEqual(select({...evidence,averageCrowd:49}),[]);
 assert.deepEqual(select({...evidence,averageCrowd:52}).map(o=>o.code),["BROADCAST_BUFFER"]);
 assert.deepEqual(select({...evidence,foundingMediaReference:0}),[]);
 assert.deepEqual(select({...evidence,weeklyMediaIncome:10000}),[]);
 assert.deepEqual(select({...evidence,tier:"NATIONAL"}),[]);
 assert.deepEqual(select(evidence),select({...evidence,completedShows:7}),
  "Earlier eligibility must not change the quotes or terms");
});
test("one earned broadcaster tradeoff and sensible sponsorship, with capped initial choices",()=>{
 const options=commercialOffers(settled);
 assert.deepEqual(options.map(x=>x.code),[
  "BROADCAST_STABLE","BROADCAST_GROWTH","SPONSOR_LOCAL","SPONSOR_GEAR"
 ]);
 assert.equal(options[0]!.weeklyIncome,11200);
 assert.equal(options[0]!.reachIncrease,0);
 assert.equal(options[1]!.weeklyIncome,10400);
 assert.equal(options[1]!.reachIncrease,0);
 assert.equal(options[2]!.weeklyIncome,2160);
 assert.equal(options[2]!.reachIncrease,0);
 assert.deepEqual(options.map(x=>x.termWeeks),[26,26,13,26]);
});
test("major terms require sustained genuine results and national standing",()=>{
 const strong={...settled,tier:"NATIONAL",completedShows:10,averageCrowd:78,recentTvEpisodes:2,averageTvRating:1.35};
 const offers=commercialOffers(strong);
 assert.deepEqual(offers.filter(x=>["BROADCAST_STABLE","BROADCAST_GROWTH",
  "BROADCAST_TV","SPONSOR_LOCAL","SPONSOR_PARTNER"].includes(x.code))
  .map(x=>x.code),["BROADCAST_STABLE","BROADCAST_GROWTH","BROADCAST_TV",
    "SPONSOR_LOCAL","SPONSOR_PARTNER"]);
 assert.ok(offers.length>=9,"Established promotions receive a wide fictional commercial market");
 assert.equal(offers.find(x=>x.code==="BROADCAST_TV")?.weeklyIncome,59778);
 assert.equal(offers.find(x=>x.code==="SPONSOR_PARTNER")?.weeklyIncome,2378);
 assert.equal(commercialOffers({...strong,tier:"RISING"}).some(x=>x.code==="BROADCAST_TV"),false);
 assert.equal(commercialOffers({...strong,averageCrowd:71}).some(x=>x.code==="BROADCAST_TV"),false);
 assert.equal(commercialOffers({...strong,completedShows:8}).some(x=>x.code==="BROADCAST_TV"),false);
});

test("fictional sponsor and broadcaster identities keep their economics separate",()=>{
 const offers=commercialOffers({...settled,completedShows:12,averageCrowd:84,
  tier:"GLOBAL",recentTvEpisodes:4,averageTvRating:3.1});
 assert.equal(new Set(offers.map(x=>x.name)).size,offers.length);
 assert.ok(offers.length>=11);
 assert.equal(offers.find(x=>x.code==="SPONSOR_LOCAL")?.name,"Jack's Crematorium");
 assert.equal(offers.find(x=>x.code==="BROADCAST_GROWTH")?.name,"VibeFlix");
 assert.equal(offers.find(x=>x.code==="BROADCAST_TV")?.name,"BBS Sports");
 assert.ok(offers.filter(x=>x.kind==="SPONSOR").every(x=>x.reachIncrease===0));
 assert.ok(offers.every(x=>x.termWeeks===13||x.termWeeks===26||x.termWeeks===52));
});

test("long-term broadcasters saturate at 100 rather than blocking demand in later years",()=>{
 const low=commercialOffers({...settled,mediaReach:90});
 assert.equal(low.find(o=>o.code==="BROADCAST_STABLE")?.reachIncrease,5);
 assert.equal(low.find(o=>o.code==="BROADCAST_GROWTH")?.reachIncrease,10);
 const high=commercialOffers({...settled,mediaReach:98});
 assert.equal(high.find(o=>o.code==="BROADCAST_GROWTH")?.reachIncrease,2);
 assert.ok(commercialOffers({...settled,mediaReach:100})
  .filter(o=>o.kind==="BROADCAST").every(o=>o.reachIncrease===0));
 const overLegacy=commercialOffers({...settled,mediaReach:105});
 assert.ok(overLegacy.filter(o=>o.kind==="BROADCAST")
  .every(o=>o.reachIncrease===0));
});

test("verified TV ratings strengthen partner terms, poor ratings close premium doors",()=>{
 const baseline=commercialOffers({...settled,tier:"NATIONAL",
  completedShows:10,averageCrowd:78,recentTvEpisodes:2,averageTvRating:1.35});
 const great=commercialOffers({...settled,tier:"NATIONAL",
  completedShows:10,averageCrowd:78,recentTvEpisodes:4,averageTvRating:2.2});
 const bad=commercialOffers({...settled,tier:"NATIONAL",
  completedShows:10,averageCrowd:78,recentTvEpisodes:4,averageTvRating:.5});
 assert.ok(great.find(x=>x.code==="BROADCAST_TV")!.weeklyIncome>
  baseline.find(x=>x.code==="BROADCAST_TV")!.weeklyIncome);
 assert.ok(!bad.some(x=>x.code==="BROADCAST_TV"));
 assert.ok(!commercialOffers({...settled,tier:"NATIONAL",completedShows:10,averageCrowd:78})
  .some(x=>x.code==="BROADCAST_TV"));
 assert.equal(commercialOffers({...settled,recentTvEpisodes:1,averageTvRating:99})
  .find(x=>x.code==="BROADCAST_STABLE")!.weeklyIncome,
  commercialOffers(settled).find(x=>x.code==="BROADCAST_STABLE")!.weeklyIncome);
});
test("fictional partner catalogue has thirty-four distinct branded personalities and scarcity messages",()=>{
 assert.equal(Object.keys(COMMERCIAL_COMPANIES).length,34);
 for(const [code,brand] of Object.entries(COMMERCIAL_COMPANIES)){
  assert.ok(brand.name&&brand.voice&&brand.mark&&brand.tagline);
  assert.ok(brand.preferredDay>=1&&brand.preferredDay<=7,
   "Every broadcaster needs a valid fallback World release day");
  assert.ok(brand.airtime.match(/^\d\d:\d\d$/));
  assert.ok(brand.ratingPressure>0);
  const held=partnerResponse(code,{tier:"LOCAL",heldBy:"CWA",current:false});
  assert.ok(held.includes("CWA"));
  if(code.startsWith("BROADCAST_")){
   const target=broadcasterRatingTarget(code,"NATIONAL");
   assert.ok(target>0);
   assert.match(partnerResponse(code,{tier:"NATIONAL",
    averageTvRating:target*1.4,current:false}),/stronger deal/);
  }
 }
});

test("new prime time and early Sunday offers trade reach and guarantees against audience targets",()=>{
 const evidence={...settled,tier:"RISING",completedShows:8,averageCrowd:74,
  recentTvEpisodes:8,averageTvRating:.38,mediaReach:75};
 const offers=commercialOffers(evidence);
 const prime=offers.find(x=>x.code==="BROADCAST_CIRCUIT_ONE")!;
 const sunday=offers.find(x=>x.code==="BROADCAST_PULSE_STREAM")!;
 assert.equal(COMMERCIAL_COMPANIES[prime.code]!.preferredDay,3);
 assert.equal(COMMERCIAL_COMPANIES[sunday.code]!.preferredDay,7);
 assert.equal(COMMERCIAL_COMPANIES.BROADCAST_METRO_CABLE!.preferredDay,5);
 assert.equal(COMMERCIAL_COMPANIES.BROADCAST_APEX_STREAM!.airtime,COMMERCIAL_COMPANIES[prime.code]!.airtime);
 assert.ok(prime.weeklyIncome>sunday.weeklyIncome&&prime.reachIncrease>sunday.reachIncrease);
 assert.ok(prime.mandateTarget!>sunday.mandateTarget!);
 assert.ok(prime.termWeeks>sunday.termWeeks);
 assert.ok(!commercialOffers({...evidence,recentTvEpisodes:1})
  .some(x=>x.code==="BROADCAST_CIRCUIT_ONE"));
});

test("sustained certified delivery or an active warning affects only the incumbent renewal offer",()=>{
 const evidence={...settled,completedShows:9,averageCrowd:74,currentWeekIndex:20};
 const terms=(scheduled:number,delivered:number,stage:"ON_TRACK"|"WARNING",assessedWeek=19)=>
  commercialOffers({...evidence,renewingBroadcaster:{offerCode:"BROADCAST_PULSE_STREAM",
   mandateProgress:{scheduled,delivered,stage,assessedWeek,missedReviews:Number(stage==="WARNING")}}});
 const original=commercialOffers(evidence);
 const renewing=terms(6,5,"ON_TRACK");
 const premium=renewing.find(x=>x.code==="BROADCAST_PULSE_STREAM")!;
 assert.equal(premium.renewalConfidence,"STRONG");
 assert.ok(premium.weeklyIncome>original.find(x=>x.code===premium.code)!.weeklyIncome);
 assert.deepEqual(renewing.filter(x=>x.code!==premium.code),original.filter(x=>x.code!==premium.code));
 assert.equal(terms(0,0,"WARNING").find(x=>x.code===premium.code)!.renewalConfidence,"LOW");
 assert.deepEqual(terms(2,2,"ON_TRACK"),original);
 assert.deepEqual(terms(6,5,"ON_TRACK",18),original);
});

test("sponsors react in different voices to certified strong and weak crowd runs",()=>{
 const wild=partnerResponse("SPONSOR_LOCAL",{
  tier:"LOCAL",crowd:85,current:true});
 const prestige=partnerResponse("SPONSOR_LUXURY",{
  tier:"NATIONAL",crowd:85,current:true});
 const disappointed=partnerResponse("SPONSOR_LUXURY",{
  tier:"NATIONAL",crowd:48,current:true});
 assert.match(wild,/Those fans were on their feet/);
 assert.match(prestige,/premium-level presentation/);
 assert.match(disappointed,/Our board expects a stronger presentation/);
 assert.notEqual(wild,prestige);
});

test("only certified premium PPV buys improve new sponsor offers, never TV terms",()=>{
 const ordinary={...settled,tier:"RISING",completedShows:8,averageCrowd:77};
 const baseline=commercialOffers(ordinary);
 assert.deepEqual(commercialOffers({...ordinary,recentPremiumShows:0,
  averagePpvBuys:1_000_000}),baseline);
 assert.deepEqual(commercialOffers({...ordinary,recentPremiumShows:2,
  averagePpvBuys:null}),baseline);
 const actual=commercialOffers({...ordinary,recentPremiumShows:1,
  averagePpvBuys:48_000});
 const code="SPONSOR_PARTNER";
 assert.ok(actual.find(x=>x.code===code)!.weeklyIncome>
  baseline.find(x=>x.code===code)!.weeklyIncome);
 assert.match(actual.find(x=>x.code===code)!.description,/Certified PPV buyers/);
 assert.deepEqual(actual.filter(x=>x.kind==="BROADCAST"),
  baseline.filter(x=>x.kind==="BROADCAST"));
 const enormous=commercialOffers({...ordinary,recentPremiumShows:1,
  averagePpvBuys:1_000_000_000});
 const capped=commercialOffers({...ordinary,recentPremiumShows:1,
  averagePpvBuys:480_000});
 assert.equal(enormous.find(x=>x.code===code)?.weeklyIncome,
  capped.find(x=>x.code===code)?.weeklyIncome);
});

test("real two-manager circuit performance changes only NEW sponsor terms",()=>{
 const base={...settled,completedShows:6,averageCrowd:75,currentWeekIndex:9};
 const weaker={...base,competition:{ownShowCount:6,rivalShowCount:6,
  ownAvgAttendance:820,rivalAvgAttendance:940,reviewedWeekIndex:8}};
 const stronger={...base,competition:{ownShowCount:6,rivalShowCount:6,
  ownAvgAttendance:940,rivalAvgAttendance:820,reviewedWeekIndex:8}};
 const ordinary=commercialOffers(base);
 const low=commercialOffers(weaker),high=commercialOffers(stronger);
 const code="SPONSOR_LOCAL";
 assert.ok(low.find(x=>x.code===code)!.weeklyIncome<
  ordinary.find(x=>x.code===code)!.weeklyIncome);
 assert.ok(high.find(x=>x.code===code)!.weeklyIncome>
  ordinary.find(x=>x.code===code)!.weeklyIncome);
 assert.deepEqual(high.filter(x=>x.kind==="BROADCAST"),
  ordinary.filter(x=>x.kind==="BROADCAST"));
 assert.deepEqual(commercialOffers({...stronger,currentWeekIndex:25}),ordinary);
 assert.deepEqual(commercialOffers({...stronger,competition:{
  ...stronger.competition,ownShowCount:1}}),ordinary);
});
