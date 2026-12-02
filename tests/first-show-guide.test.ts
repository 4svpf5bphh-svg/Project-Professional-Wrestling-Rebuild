import assert from "node:assert/strict";
import test from "node:test";
import {guideStep,type FirstShowProgress} from "../apps/web/src/first-show-guide.js";
import type {PlayerWorldOverview} from "../src/db/player-world-overview.js";

const progress:FirstShowProgress={start:1,visited:["business","roster","contracts"],done:false};
const promotion:NonNullable<PlayerWorldOverview["promotion"]>={
 id:"crown",name:"Crown Wrestling",tier:"LOCAL",homeMarketName:null,cash:0,debt:0,
 lastWeeklyNet:null,runwayWeeks:null,financialDistress:null,
 attention:{unpreparedShow:false,pendingBackstage:false,expiringTalent:false,pendingContractOffers:false,plannedShows:0},
};
const overview:PlayerWorldOverview={membership:"ACTIVE",promotion,world:{
 id:"test",name:"Test World",year:1,week:1,day:1,phase:"OPEN",revision:1,nextLockEpoch:1,serverEpoch:0,
}};

test("the first-show guide keeps the programme optional and sends an unscheduled promoter to Planner",()=>{
 assert.equal(guideStep(overview,progress)?.optional,true);
 const skipped:FirstShowProgress={...progress,visited:[...progress.visited,"programmes"]};
 assert.equal(guideStep(overview,skipped)?.section,"planner");
 const planned:PlayerWorldOverview={...overview,promotion:{...promotion,upcomingShows:[{
  showId:"tv-1",showName:"Weekly show",year:1,week:1,status:"DRAFT",ready:false,
  bookingClass:"REGULAR",showDay:3,hasVenue:true,
 }]}};
 assert.equal(guideStep(planned,skipped)?.section,"book");
});
