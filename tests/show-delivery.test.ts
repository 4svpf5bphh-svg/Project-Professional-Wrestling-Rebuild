import assert from "node:assert/strict";
import test from "node:test";
import {assessShowDelivery,showProgramme,showTransitionMinutes} from "../src/domain/show-delivery.js";
import {assessBroadcastNetwork} from "../src/domain/broadcast-network-review.js";
import {balancedMarketAfterEvent} from "../src/domain/legacy-market-drift.js";

const tv=showProgramme({bookingClass:"REGULAR",tier:"GLOBAL",offerCode:"BROADCAST_GLOBAL"});
const evidence={programme:tv,bookedMinutes:130,matchMinutes:110,angleMinutes:22,
 afterBellMinutes:1,transitionMinutes:4,averageStars:4,crowd:81,variety:4,ticketStrategy:"STANDARD" as const};

test("the signed TV slot and legacy show series set airtime, with independent live and premium expectations",()=>{
 assert.equal(tv.slotMinutes,180);
 for(const [slot,target,offers] of [
  [60,44,["INDIE","ARCHIVE","PULSE_STREAM"]],
  [90,67,["STABLE","GROWTH"]],
  [120,89,["TV","CIRCUIT_ONE","METRO_CABLE","APEX_STREAM"]],
  [180,133,["GLOBAL"]],
 ] as const)for(const offer of offers){
  assert.deepEqual(showProgramme({bookingClass:"REGULAR",tier:"GLOBAL",
   seriesName:"Monday Night Raw",offerCode:"BROADCAST_"+offer}),
  {format:"TV",slotMinutes:slot,targetMinutes:target,limitMinutes:slot});
 }
 assert.equal(showProgramme({bookingClass:"REGULAR",tier:"GLOBAL",seriesName:"Monday Night Raw",hasLegacyTv:true}).slotMinutes,180);
 assert.equal(showProgramme({bookingClass:"REGULAR",tier:"GLOBAL",seriesName:"Friday Night SmackDown",hasLegacyTv:true}).slotMinutes,120);
 assert.deepEqual(showProgramme({bookingClass:"REGULAR",tier:"LOCAL"}),
  {format:"LIVE",slotMinutes:null,targetMinutes:28,limitMinutes:120});
 assert.equal(showProgramme({bookingClass:"PREMIUM",tier:"GLOBAL",offerCode:"BROADCAST_INDIE"}).format,"PPV");
 assert.equal(showTransitionMinutes(60,59),1);
 assert.equal(showTransitionMinutes(null,59),0);
});

test("certified delivery credits supported match and angle minutes without padding, with proportionate repeat demand",()=>{
 const full=assessShowDelivery(evidence);
 const marginal=assessShowDelivery({...evidence,matchMinutes:95});
 const short=assessShowDelivery({...evidence,matchMinutes:40});
 const single=assessShowDelivery({...evidence,matchMinutes:18,angleMinutes:0,afterBellMinutes:0,variety:1});
 const over=assessShowDelivery({...evidence,matchMinutes:180});
 assert.deepEqual([full.status,marginal.status,short.status,single.status,over.status],
  ["FULFILLED","MARGINAL","SHORT","SHORT","OVERRUN"]);
 assert.equal(full.deliveredMinutes,133);
 assert.equal(full.elapsedMinutes,137);
 assert.equal(full.bookedMinutes,130);
 assert.equal(full.demandLoss,0);
 assert.equal(marginal.demandLoss,0);
 assert.ok(short.demandLoss>0&&short.demandLoss<single.demandLoss&&single.demandLoss<=1.35);
 assert.ok(full.satisfaction>marginal.satisfaction&&marginal.satisfaction>short.satisfaction);
 assert.ok(assessShowDelivery({...evidence,ticketStrategy:"PRESTIGE"}).satisfaction<full.satisfaction);
 assert.ok(assessShowDelivery({...evidence,variety:1}).satisfaction<full.satisfaction);
 const before={awareness:60,liveStrength:60,loyalty:60};
 const sale={eventType:"REGULAR" as const,isHomeMarket:true,expectedDemand:900,
  attendance:900,capacity:1000,averageMatchRating:4,crowdResponse:81};
 const ordinary=balancedMarketAfterEvent(before,sale);
 const insufficient=balancedMarketAfterEvent(before,{...sale,programmeDemandLoss:short.demandLoss});
 assert.ok(insufficient.liveStrength<ordinary.liveStrength);
 assert.equal(insufficient.awareness,ordinary.awareness);
 assert.equal(insufficient.loyalty,ordinary.loyalty);
});

test("a short certified episode misses on length despite its rating, while an agreed off-week preserves the streak",()=>{
 const terms={dealId:"tv",offerCode:"BROADCAST_TV",tier:"GLOBAL",startWeekIndex:0,endWeekIndex:52,
  airingDay:3,airingHour:20,regularSchedule:[{anchorWeek:0,cadenceWeeks:2}]};
 const episodes=[0,2,4,6].map(weekIndex=>({weekIndex,showId:"tv"+weekIndex,showDay:3,
  audienceFormat:"TV" as const,rating:5,programmeStatus:weekIndex===6?"FULFILLED" as const:"SHORT" as const}));
 const review=(week:number)=>assessBroadcastNetwork(terms,episodes.filter(e=>e.weekIndex<=week),week);
 assert.equal(review(4)?.status,"SHORT_PROGRAMME");
 assert.equal(review(4)?.milestone,"WARNING");
 assert.equal(review(4)?.bonusEligible,false);
 assert.equal(review(5)?.status,"OFF_WEEK");
 assert.equal(review(5)?.missedConsecutively,3);
 assert.equal(review(6)?.milestone,"RECOVERED");
 assert.equal(review(6)?.bonusEligible,true);
});
