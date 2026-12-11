import {distributorNetPpvRevenue} from "../src/domain/show-audience.js";
import assert from "node:assert/strict";
import test from "node:test";
import {eventProductionBudget,previewEventFinances,type EventFinanceContext} from "../src/domain/event-financial-preview.js";
import {compareTouringStrategies} from "../src/domain/touring-forecast.js";
import {businessOutlook} from "../src/domain/business-outlook.js";
import {localShowPressure} from "../src/domain/legacy-show-economics.js";

test("a larger building can lose money despite a bigger gate",()=>{
 const context:EventFinanceContext={tier:"LOCAL",eventType:"REGULAR",ticketStrategy:"STANDARD",
  mediaReach:75,away:false,marketId:"home",capacity:1500,weeklyHireCost:8500,
  market:{audiencePotential:70,wrestlingInterest:78,spendingIndex:100},
  local:{awareness:64,liveStrength:70,loyalty:59}};
 const options={people:[{recognition:70,popularity:78,presentation:82}],participants:2,
  appearanceFees:3500};
 const modest=previewEventFinances(context,options);
 const ambitious=previewEventFinances({...context,capacity:18000,weeklyHireCost:820000},options);
 assert.ok(ambitious.gate>modest.gate);
 assert.ok(modest.net>0);
 assert.ok(ambitious.net<0);
 assert.equal(modest.costs,32550);
 assert.ok(Math.round(modest.breakEven*modest.ticketYield)>=modest.costs);
 assert.ok(Math.round((modest.breakEven-1)*modest.ticketYield)<modest.costs);
 const locked=previewEventFinances({...context,legacyProductionBudget:true},
  {...options,frozenDemand:600,frozenTicketYield:32});
 assert.equal(locked.costs,24000,"Existing frozen cards retain the prior production budget");
 assert.equal(locked.gate,19200);
});

test("certified same-town repeats reduce demand, while price and local interest still affect it",()=>{
 const context:EventFinanceContext={tier:"INDEPENDENT",eventType:"REGULAR",ticketStrategy:"STANDARD",
  mediaReach:44,away:false,marketId:"home",capacity:1500,weeklyHireCost:8500,
  market:{audiencePotential:42,wrestlingInterest:62,spendingIndex:80},
  local:{awareness:54,liveStrength:45,loyalty:59}};
 const visits=[{marketId:"home",weekIndex:14,premium:false},{marketId:"home",weekIndex:15,premium:true},
  {marketId:"home",weekIndex:17,premium:false},{marketId:"away",weekIndex:17,premium:true},
  {marketId:"home",weekIndex:18,premium:true}];
 const pressure=localShowPressure(visits,"home",18);
 assert.equal(pressure,3.4);
 const options={people:[],participants:2,appearanceFees:0};
 const base=previewEventFinances(context,options);
 const repeated=previewEventFinances({...context,localShowPressure:pressure},options);
 const accessible=previewEventFinances({...context,localShowPressure:pressure,ticketStrategy:"ACCESSIBLE"},options);
 assert.ok(base.demand>repeated.demand&&repeated.demand>=base.demand*.86);
 assert.ok(accessible.demand>repeated.demand&&accessible.ticketYield<repeated.ticketYield);
 assert.equal(localShowPressure(visits,"home",23),0);
 assert.equal(localShowPressure(visits,"away",18),1.4);
});

test("signed wages and deal expiry affect different weeks, and planned hire is conditional",()=>{
 const weeks=businessOutlook({cash:10000,media:10000,sponsor:1000,overhead:3000,
  deals:[{kind:"BROADCAST",endWeekIndex:51,baselineIncome:2000}],weeks:[
   {weekIndex:51,wrestlerWages:4000,staffWages:1000,plannedVenueHire:5000},
   {weekIndex:52,wrestlerWages:4500,staffWages:0,plannedVenueHire:0}
  ]});
 assert.deepEqual(weeks.map(week=>[week.income,week.outgoings,week.balance,week.afterPlannedShows]),[
  [11000,8000,13000,8000],[3000,7500,8500,3500]
 ]);
});

test("distributor proceeds rise with verified buys and cannot grow without bound",()=>{
 assert.equal(distributorNetPpvRevenue("GLOBAL",null),0);
 assert.equal(distributorNetPpvRevenue("GLOBAL",0),0);
 assert.ok(distributorNetPpvRevenue("GLOBAL",400000)>distributorNetPpvRevenue("GLOBAL",200000));
 assert.ok(distributorNetPpvRevenue("GLOBAL",400000)<distributorNetPpvRevenue("GLOBAL",200000)*2);
 assert.throws(()=>distributorNetPpvRevenue("GLOBAL",-1),/Invalid pay-per-view/);
});
test("a move up in tier can retain a smaller viable production package",()=>{
 const identicalVenue={hire:9000,gate:76000,signedSupport:25000};
 const cost=(tier:"NATIONAL"|"RISING")=>eventProductionBudget(tier,"REGULAR",
  identicalVenue.hire,identicalVenue.gate,identicalVenue.signedSupport);
 assert.equal(cost("RISING"),60000);
 assert.equal(cost("NATIONAL"),75000);
 assert.equal(eventProductionBudget("NATIONAL","REGULAR",10000,180000,50000),125000);
});


test("production changes your costs and buyers without modifying the standard base",()=>{
 const context:EventFinanceContext={tier:"INDEPENDENT",eventType:"REGULAR",ticketStrategy:"ACCESSIBLE",
  mediaReach:44,away:false,marketId:"home",capacity:3400,weeklyHireCost:8500,
  market:{audiencePotential:42,wrestlingInterest:62,spendingIndex:80},
  local:{awareness:54,liveStrength:45,loyalty:59}};
 const options={people:[],participants:8,appearanceFees:6000,
  producer:{role:"PRODUCTION" as const,craft:83}};
 const standard=previewEventFinances(context,options);
 assert.deepEqual(standard,previewEventFinances({...context,productionLevel:"STANDARD"},options));
 const lean=previewEventFinances({...context,productionLevel:"LEAN"},options);
 const premium=previewEventFinances({...context,productionLevel:"PREMIUM"},options);
 assert.ok(lean.gate<standard.gate&&standard.gate<premium.gate);
 assert.deepEqual([lean.production,standard.production,premium.production],[45391,53400,64080]);
 assert.equal(standard.production,previewEventFinances(context,{...options,gateDemandFactor:.82}).production);
});

test("same indie dates compare affordable road venues, true costs and territory breadth",()=>{
 const market={audiencePotential:60,wrestlingInterest:70,spendingIndex:90};
 const local={awareness:66,liveStrength:64,loyalty:58};
 const venue=(marketId:string,away:boolean,capacity:number,weeklyHireCost:number)=>{
  return {marketId,venueId:marketId+capacity,name:marketId,marketName:marketId,
   market,local,capacity,weeklyHireCost,away};
 };
 const comparison=compareTouringStrategies({
  context:{tier:"INDEPENDENT",mediaReach:54},
  venues:[venue("home",false,3400,8400),venue("away",true,3000,7400),
   venue("west",true,3200,8000),venue("north",true,3000,7000),
   venue("away",true,15000,150000)],
  events:[20,21,22,23].map((weekIndex,i)=>({weekIndex,eventType:i===3?"MAJOR":"REGULAR",
   premium:i===3,ticketStrategy:"ACCESSIBLE",appearanceFees:4500,participants:8})),
  visits:[16,17,18,19].map(weekIndex=>({weekIndex,marketId:"home",premium:false})),
  premiumWeeks:[],people:[],
 });
 assert.deepEqual(comparison.map(route=>new Set(route.events.map(event=>event.venue.marketId)).size),[1,2,4]);
 assert.deepEqual(comparison.map(route=>route.events.filter(event=>event.expected.travel>0).length),[0,2,3]);
 for(const route of comparison){
  const totals=route.totals!;
  assert.ok(totals.cautious<=totals.expected&&totals.expected<=totals.strong);
  assert.ok(route.events.every(event=>event.venue.capacity<15000));
  assert.ok(route.events[3]!.expected.ppv>0);
  assert.equal(route.events[0]!.expected.ppv,0);
  assert.equal(totals.expected,route.events.reduce((sum,event)=>sum+event.expected.net,0));
 }
});
