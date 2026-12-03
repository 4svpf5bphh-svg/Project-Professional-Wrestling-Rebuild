import test from "node:test";
import assert from "node:assert/strict";
import {premiumBookingMultiplier,projectShowAudience,distributorNetPpvRevenue}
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
