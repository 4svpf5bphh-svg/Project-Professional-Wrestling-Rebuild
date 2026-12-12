import assert from "node:assert/strict";
import test from "node:test";
import {preferredAiTouringVenues} from "../src/domain/ai-touring.js";
import {previewEventFinances} from "../src/domain/event-financial-preview.js";
import {ticketStrategies} from "../src/domain/legacy-show-economics.js";

const cast=Array.from({length:10},()=>({recognition:64,popularity:52,presentation:60,appearanceFee:400}));
const home={audiencePotential:65,wrestlingInterest:52,spendingIndex:68,awareness:40,liveStrength:35,loyalty:40};
const away={...home,audiencePotential:51,wrestlingInterest:56,awareness:10,liveStrength:24,loyalty:15};
const company={id:"promo",tier:"INDEPENDENT",home:"home",reach:25,markets:{home,away},caution:42,ambition:70,
 cash:450_000,overhead:3_500,support:10_000,healthy:true,recentTravel:0,recentRoadLoss:0,
 weeklyNet:12_000,homeUnderPressure:false} as const;
const venues=[{venue_id:"local",market_id:"home",hire_cost:2_400,capacity:400},
 {venue_id:"regional",market_id:"away",hire_cost:5_000,capacity:1_500}];

test("a solvent independent can take a small first-visit loss below the former awareness gate",()=>{
 const quote=(marketId:"home"|"away", venue:typeof venues[number])=>Math.max(...ticketStrategies.map(ticketStrategy=>previewEventFinances({
  marketId,market:company.markets[marketId],local:company.markets[marketId],tier:company.tier,
  capacity:venue.capacity,weeklyHireCost:venue.hire_cost,away:marketId==="away",premium:false,
  eventType:"REGULAR",mediaReach:company.reach,commercialSupport:company.support,
  ticketStrategy,
 },{people:cast,participants:10,appearanceFees:4_000,gateDemandFactor:.96}).net));
 assert.ok(quote("home",venues[0])>0);
 assert.ok(quote("away",venues[1])<0);
 assert.deepEqual(preferredAiTouringVenues(company,venues,[],cast,"REGULAR",false,3),["regional"]);
 const recentVisit={marketId:"away",weekIndex:1,premium:false};
 assert.deepEqual(preferredAiTouringVenues(company,venues,[recentVisit],cast,"REGULAR",false,3),["local"]);
});

test("a regular road date must fit protected cash, recent road spend and the home alternative",()=>{
 assert.deepEqual(preferredAiTouringVenues({...company,cash:39_000},venues,[],cast,"REGULAR",false,3),["local"]);
 assert.deepEqual(preferredAiTouringVenues({...company,recentTravel:60_000,recentRoadLoss:5_000},
  venues,[],cast,"REGULAR",false,3),["local"]);
 const expensiveRoad={...venues[1],hire_cost:9_500};
 assert.deepEqual(preferredAiTouringVenues(company,[venues[0],expensiveRoad],[],cast,"REGULAR",false,3),["local"]);
});

test("the actual draw earns the room upgrade, with hire, crew and cast downside protected",()=>{
 const catalogue=[venues[0]!,{...venues[1]!,venue_id:"club",hire_cost:3500,capacity:1100},
  {...venues[1]!,venue_id:"hall",hire_cost:12000,capacity:3400},
  {...venues[1]!,venue_id:"arena",hire_cost:46000,capacity:11000}];
 const route=(following:number,rooms=catalogue,people=cast)=>preferredAiTouringVenues({
  ...company,cash:1450000,markets:{home,away:{...home,awareness:following,liveStrength:following,loyalty:following}},
 },rooms,[],people,"REGULAR",false,3);
 assert.deepEqual(route(30),["club"]);
 assert.deepEqual(route(80),["hall"]);
 assert.deepEqual(route(80,[...catalogue].reverse()),["hall"]);
 assert.deepEqual(route(80,catalogue.map(v=>v.venue_id==="hall"?{...v,hire_cost:200000}:v)),["club"]);
 assert.deepEqual(route(80,catalogue,cast.map(p=>({...p,appearanceFee:30000}))),["local"]);
 assert.deepEqual(preferredAiTouringVenues({...company,losingMarkets:["away"]},venues,[],cast,
  "REGULAR",false,3),["local"],"a losing circuit cannot rely on hypothetical future awareness");
});

test("a saturated home stand creates an opportunity only where a road date earns its costs",()=>{
 const visits=[0,1,2,3].map(weekIndex=>({marketId:"home",weekIndex,premium:false}));
 const established={...company,markets:{home,away:{...home}}};
 assert.deepEqual(preferredAiTouringVenues(established,venues,[],cast,"REGULAR",false,4),["local"]);
 assert.deepEqual(preferredAiTouringVenues(established,venues,visits,cast,"REGULAR",false,4),["regional"]);
 assert.deepEqual(preferredAiTouringVenues({...established,healthy:false},venues,visits,cast,"REGULAR",false,4),["local"]);
});
