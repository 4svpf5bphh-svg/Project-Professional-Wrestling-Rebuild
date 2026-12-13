import test from "node:test";
import assert from "node:assert/strict";
import {premiumBookingFromMatches,premiumBookingMultiplier,projectShowAudience,distributorNetPpvRevenue}
 from "../src/domain/show-audience.js";
import {previewEventFinances} from "../src/domain/event-financial-preview.js";
import {premiumPolicy} from "../src/domain/annual-premium-plan.js";

const cold={headliners:32,programmeHeat:21,titlePrestige:0,recentEvents:0};
const hot={headliners:91,programmeHeat:83,titlePrestige:82,recentEvents:0};
test("matched premium markets respond to billing, programme build and saturation at every tier",()=>{
 for(const tier of ["LOCAL","INDEPENDENT","RISING","NATIONAL","GLOBAL"] as const){
  const context={tier,eventType:"MAJOR" as const,mediaReach:66,awareness:65,
   liveStrength:61,loyalty:60,wrestlingInterest:65,expectedDemand:20000,averageMatchRating:3.5};
  const forecast=(booking:typeof cold)=>projectShowAudience({...context,premiumBooking:booking}).ppvBuys!;
  assert.ok(forecast(cold)<forecast({...cold,headliners:91}));
  assert.ok(forecast(cold)<forecast({...cold,programmeHeat:83}));
  assert.ok(forecast(cold)<forecast({...cold,titlePrestige:82}));
  assert.ok(forecast(hot)>forecast({...hot,recentEvents:3}));
  assert.ok(distributorNetPpvRevenue(tier,forecast(hot))>distributorNetPpvRevenue(tier,forecast(cold)));
  assert.deepEqual(projectShowAudience({...context,eventType:"REGULAR",premiumBooking:hot}),
   projectShowAudience({...context,eventType:"REGULAR"}));
  assert.ok(premiumPolicy(tier).maximum<=12);
 }
 assert.equal(premiumBookingMultiplier({...cold,recentEvents:4}),premiumBookingMultiplier({...cold,recentEvents:52}));
});
test("a cold premium can lose money in a mismatched venue and still reconciles",()=>{
 const context={tier:"LOCAL" as const,eventType:"MAJOR" as const,premium:true,marketId:"home",
  ticketStrategy:"ACCESSIBLE" as const,mediaReach:14,market:{audiencePotential:10,wrestlingInterest:38,spendingIndex:32},
  local:{awareness:21,liveStrength:20,loyalty:30},capacity:9500,weeklyHireCost:200000,away:false};
 const options={people:[{recognition:25,popularity:27,presentation:63}],participants:8,appearanceFees:3000};
 const large=previewEventFinances(context,options);
 const small=previewEventFinances({...context,capacity:850,weeklyHireCost:3000},options);
 assert.ok(large.net<0&&small.net>large.net);
 assert.equal(large.net,large.gate+large.ppv-large.costs);
 assert.equal(small.net,small.gate+small.ppv-small.costs);
});

test("PPV preview shares certified final-two billing and recent event inputs",()=>{
 const head={recognition:90,popularity:90},support={recognition:30,popularity:30};
 const booking=premiumBookingFromMatches([{talent:[head],programmeHeat:100,titlePrestige:100},
  {talent:[support],programmeHeat:45},{talent:[head],programmeHeat:80,titlePrestige:70}],2);
 assert.equal(Math.round(booking.headliners),72);
 assert.equal(booking.programmeHeat,80);assert.equal(booking.titlePrestige,70);assert.equal(booking.recentEvents,2);
 const context={tier:"RISING" as const,eventType:"MAJOR" as const,premium:true,marketId:"home",
  ticketStrategy:"STANDARD" as const,mediaReach:66,market:{audiencePotential:65,wrestlingInterest:65,spendingIndex:55},
  local:{awareness:65,liveStrength:61,loyalty:60},capacity:20000,weeklyHireCost:10000,away:false};
 const options={people:[{...head,presentation:70}],participants:2,appearanceFees:1000,frozenDemand:20000};
 const forecast=previewEventFinances(context,{...options,premiumBooking:booking});
 const expected=projectShowAudience({tier:context.tier,eventType:context.eventType,mediaReach:66,
  awareness:65,liveStrength:61,loyalty:60,wrestlingInterest:65,expectedDemand:20000,averageMatchRating:2.5,premiumBooking:booking});
 assert.equal(forecast.ppv,distributorNetPpvRevenue(context.tier,expected.ppvBuys));
 assert.ok(previewEventFinances(context,{...options,premiumBooking:{...booking,recentEvents:0}}).ppv>forecast.ppv);
 assert.ok(previewEventFinances({...context,recentPremiumEvents:0},options).ppv>
  previewEventFinances({...context,recentPremiumEvents:3},options).ppv);
});

import {PPV_TIER_BASE_BUYS} from "../src/domain/show-audience.js";
import {originalProductionCost} from "../src/domain/legacy-show-economics.js";

test("distribution pays for orders, with diminishing premium cost recovery and frozen card parity",()=>{
 assert.equal(distributorNetPpvRevenue("LOCAL",690,true),430);
 assert.equal(distributorNetPpvRevenue("LOCAL",1800,true),660);
 assert.equal(distributorNetPpvRevenue("LOCAL",690),2382);
 assert.equal(distributorNetPpvRevenue("LOCAL",1800),3660);
 let last=0;
 for(const tier of ["LOCAL","INDEPENDENT","RISING","NATIONAL","GLOBAL"] as const){
  const base=PPV_TIER_BASE_BUYS[tier],limit=tier==="GLOBAL"?1600000:2*base;
  const upgrade=originalProductionCost(tier,"MAJOR")-originalProductionCost(tier,"REGULAR");
  const pay=(n:number)=>distributorNetPpvRevenue(tier,n);
  assert.equal(pay(0),0);
  assert.ok(pay(base)>last);
  last=pay(base);
  for(let n=10;n<=limit;n+=10)assert.ok(pay(n)>=pay(n-10));
  assert.equal(pay(base)-distributorNetPpvRevenue(tier,base,true),Math.round(upgrade/4));
  assert.ok(pay(limit)-pay(base)>upgrade/20);
  assert.ok(pay(limit)-distributorNetPpvRevenue(tier,limit,true)<upgrade/2);
  const context={tier,eventType:"MAJOR" as const,marketId:"home",ticketStrategy:"STANDARD" as const,
   mediaReach:75,market:{audiencePotential:70,wrestlingInterest:78,spendingIndex:100},
   local:{awareness:64,liveStrength:70,loyalty:59},capacity:2500,weeklyHireCost:8500,away:false};
  const bids=[0,Math.round(base/10),base,Math.round(base*1.5),limit];
  const cards=[cold,hot,{...hot,recentEvents:4}].map(premiumBooking=>{
   const options={people:[],participants:8,appearanceFees:14000,premiumBooking};
   const current=previewEventFinances(context,options);
   const old=previewEventFinances({...context,legacyBroadcastValuation:true},options);
   assert.equal(current.buys,old.buys);
   assert.equal(current.ppv,pay(current.buys!));
   assert.equal(current.net-old.net,current.ppv-old.ppv);
   return [current.buys,old.ppv,current.ppv,old.net,current.net];
  });
  console.log("Paid orders",JSON.stringify({tier,orders:bids.map(n=>[n,distributorNetPpvRevenue(tier,n,true),pay(n)]),cards}));
 }
});
