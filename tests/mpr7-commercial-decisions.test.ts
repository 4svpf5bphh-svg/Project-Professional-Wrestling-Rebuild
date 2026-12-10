import test from "node:test";
import assert from "node:assert/strict";
import {deliverFeaturedAct,featuredActQuote,featuredActRoom} from "../src/domain/featured-act.js";
import {reviewBroadcasterMandate,probationPay,upcomingBroadcasterMandate,type BroadcasterMandate}
 from "../src/domain/broadcaster-mandates.js";
import {premiumBookingFromMatches,projectShowAudience} from "../src/domain/show-audience.js";
import {evaluateArchivedProgrammeReactions} from "../src/simulation/legacy/show-programmes.js";
import {merchandiseSale,sceneMerchandiseSpotlight} from "../src/domain/merchandise.js";
import {staffedProductionCost} from "../src/domain/staff-production.js";

test("identical outreach budgets distinguish hot, cold and unavailable featured acts",()=>{
 const plan={personId:"act",contacts:featuredActQuote(4000).contacts};
 const act=(appeal:number)=>({personId:"act",overness:appeal,recognition:appeal,
  gimmickReception:appeal,momentum:appeal,recentFollowing:0});
 const hot=deliverFeaturedAct(plan,60,act(90)).receipt;
 const cold=deliverFeaturedAct(plan,60,act(30)).receipt;
 const injured=deliverFeaturedAct(plan,60,null).receipt;
 assert.equal(hot.cost,250);
 assert.equal(hot.cost,cold.cost);
 assert.ok(hot.net>0&&cold.net<0);
 assert.deepEqual(injured,{...plan,cost:250,gross:0,fulfilment:0,net:-250,status:"UNAVAILABLE"});
 assert.equal(featuredActRoom(300,100,60),200);
 assert.equal(featuredActQuote(1_000_000).contacts,25_000);
});

test("existing broadcaster review warns, reduces the uplift, then restores earned pay",()=>{
 const term={start:0,end:51,scheduled:true};
 let progress:BroadcasterMandate|null=null;
 const settle=(week:number,delivered:boolean)=>{
  progress=reviewBroadcasterMandate({...term,current:progress,week,delivered});
  return progress!;
 };
 for(let week=0;week<12;week++)settle(week,false);
 assert.equal(settle(12,false).stage,"WARNING");
 assert.equal(probationPay(1200,800,progress!.stage),1200);
 for(let week=13;week<25;week++)settle(week,false);
 assert.equal(settle(25,false).stage,"PROBATION");
 assert.equal(probationPay(1200,800,progress!.stage),1000);
 for(let week=26;week<38;week++)settle(week,true);
 assert.equal(settle(38,true).stage,"ON_TRACK");
 assert.equal(probationPay(1200,800,progress!.stage),1200);
 const last={stage:"WARNING" as const,scheduled:4,delivered:3,assessedWeek:20,missedReviews:1};
 assert.deepEqual(upcomingBroadcasterMandate({progress:last,now:21,start:0,end:51,
  schedule:[{anchorWeek:0,cadenceWeeks:2}]}),
 {week:25,completed:4,delivered:3,remaining:2,required:2,minimumEpisodes:3});
});

test("certified programme heat and progression reward a protected PPV climax without penalising a trilogy by count",()=>{
 const booking=(heat:number)=>premiumBookingFromMatches([{
  talent:[{recognition:70,popularity:74},{recognition:68,popularity:70}],
  programmeHeat:heat,titlePrestige:62,
 }],1);
 const sameOutcomes={tier:"RISING" as const,eventType:"MAJOR" as const,mediaReach:44,
  awareness:50,liveStrength:55,loyalty:45,wrestlingInterest:66,expectedDemand:2800,averageMatchRating:3.75};
 const protectedClimax=projectShowAudience({...sameOutcomes,premiumBooking:booking(78)});
 const stale=projectShowAudience({...sameOutcomes,premiumBooking:booking(38)});
 assert.ok(protectedClimax.ppvBuys!>stale.ppvBuys!);
 assert.equal(protectedClimax.householdRating,null);
 assert.equal(projectShowAudience({...sameOutcomes,eventType:"REGULAR"}).ppvBuys,null);
 const programme=(heat:number,repetition:number)=>evaluateArchivedProgrammeReactions(
  [{matchId:"finish",promotionId:"company",linkedProgrammeIds:["programme"]}],
  [{programmeId:"programme",promotionId:"company",status:"ACTIVE",heat,repetition}])[0]!;
 assert.ok(programme(78,3).modifier>programme(38,15).modifier);
 assert.ok(programme(78,3).modifier>0);
});

test("the same production hire pays back only where certified show spending covers its salary",()=>{
 const producer={role:"PRODUCTION" as const,craft:83};
 const wage=1800;
 const local=staffedProductionCost(9_000,producer).saving;
 const national=staffedProductionCost(90_000,producer).saving;
 assert.ok(local<wage&&national>wage);
 assert.equal(staffedProductionCost(90_000,null).saving,0);
});

test("only the actual client benefits from suitable certified manager support",()=>{
 const scene={delivered:true,crowd:69,specialMoment:false};
 const supported=sceneMerchandiseSpotlight({...scene,clientSupport:3.6});
 assert.ok(supported>0&&supported<=.35);
 assert.equal(sceneMerchandiseSpotlight(scene),0);
 assert.equal(sceneMerchandiseSpotlight({...scene,clientSupport:-3}),0);
 assert.equal(sceneMerchandiseSpotlight({...scene,delivered:false,clientSupport:3.6}),0);
 const client={personId:"client",overness:70,recognition:65,gimmickReception:69,momentum:73,recentFollowing:1};
 const plain=merchandiseSale(4000,48,[client],"LIVE");
 const managed=merchandiseSale(4000,48,[{...client,spotlight:supported}],"LIVE");
 assert.ok(managed.gross>plain.gross);
});
