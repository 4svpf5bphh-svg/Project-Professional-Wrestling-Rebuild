import {test} from "node:test";
import {strict as assert} from "node:assert";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {changeSharedSupershow} from "../src/db/shared-supershow.js";
import {readSixWeekPlanner} from "../src/db/planner-workspace.js";
import {readPromotionCalendar} from "../src/db/calendar-workspace.js";
import {readPlayerWorldOverview} from "../src/db/player-world-overview.js";
import {seedMilestone8World,managerId,promotionId,rivalManagerId,rivalPromotionId}
 from "./fixtures/milestone8-local-world.js";

const url=process.env.PPW_NEON_TEST_URL;
// MPR11.8: an agreed joint supershow is visible on Home, Planner and Calendar
// for both managers before its own week, not only in Promoter Relations.
test("agreed shared supershow is visible to both managers before its week",{
 skip:!url?"No disposable PostgreSQL":false,
},async()=>{
 const db=postgresPool(url!,4),worldId="m118-supershow-"+randomUUID();
 const crown={worldId,promotionId,playerId:managerId};
 const atlas={worldId,promotionId:rivalPromotionId,playerId:rivalManagerId};
 try{
  await seedMilestone8World(db.pool,worldId,{companies:2,secondManager:true,commercial:true});
  const now=await withWorldTransaction(db.pool,async tx=>(await tx.query<{year:number;week:number;revision:string}>(
   "SELECT year,week,revision FROM ppw_worlds WHERE world_id=$1",[worldId]))[0]!);
  const revision=()=>withWorldTransaction(db.pool,async tx=>Number((await tx.query<{revision:string}>(
   "SELECT revision FROM ppw_worlds WHERE world_id=$1",[worldId]))[0]!.revision));
  const target=now.week+3;
  const proposed=await changeSharedSupershow(db.pool,{...crown,expectedRevision:await revision(),requestId:randomUUID(),
   action:{kind:"PROPOSE",name:"Frozen Crown",year:now.year,week:target,day:7,venueId:"arena-0",
    budget:65000,ticketStrategy:"STANDARD"}});
  assert.equal(proposed.status,"APPLIED");
  const showId=(proposed.result as {showId:string}).showId;
  assert.equal((await changeSharedSupershow(db.pool,{...atlas,expectedRevision:await revision(),requestId:randomUUID(),
   action:{kind:"APPROVE_TERMS",showId,termsVersion:1}})).status,"APPLIED");
  for(const [scope,partner] of [[crown,atlas],[atlas,crown]] as const){
   const planner=await readSixWeekPlanner(db.pool,scope);
   assert.equal(planner.sharedEvent?.name,"Frozen Crown");
   assert.equal(planner.sharedEvent?.week,target);
   const calendar=await readPromotionCalendar(db.pool,scope);
   assert.equal(calendar.sharedSupershow?.week,target);
   const home=await readPlayerWorldOverview(db.pool,worldId,scope.playerId);
   assert.equal(home?.promotion?.sharedSupershow?.name,"Frozen Crown");
   assert.ok(home?.promotion?.sharedSupershow?.partnerName,"partner promotion is named");
   assert.notEqual(home?.promotion?.sharedSupershow?.partnerName,home?.promotion?.name);
   void partner;
  }
 }finally{await db.close();}
});
