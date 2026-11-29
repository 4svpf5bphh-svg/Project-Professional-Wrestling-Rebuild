import {randomUUID} from "node:crypto";
import {resolve} from "node:path";
import {expect,test} from "@playwright/test";
import {postgresPool} from "../../src/db/postgres.js";
import {withWorldTransaction} from "../../src/db/transaction.js";
import {buildBookedSegmentPayload} from "../../src/domain/segment-booking.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId,seedMilestone8World}
 from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Use a migrated disposable PostgreSQL database.");

test("an on-air title promise follows the certified match after a medical delay",async({page})=>{
 const url=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const worldId="m11-announcement-"+randomUUID();
 const db=postgresPool(url);
 try{
  await seedMilestone8World(db.pool,worldId,{commercial:true});
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`INSERT INTO ppw_backstage_requests(world_id,request_id,promotion_id,
    person_id,kind,relevant_title,source_contract_id,created_week_index)
    VALUES($1,'title-opportunity',$2,'will-ospreay','TITLE_AMBITION',
     'Crown World Championship','deal-will-ospreay',0)`,[worldId,promotionId]);
   await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,
    show_day,venue_id,market_id,booking_class,event_type,show_name,show_series_id,event_importance,ticket_strategy)
    SELECT world_id,'tv-3',promotion_id,1,3,show_day,venue_id,market_id,booking_class,
     event_type,show_name,show_series_id,event_importance,ticket_strategy
    FROM ppw_booking_drafts WHERE world_id=$1 AND draft_id='tv-1'`,[worldId]);
  });
  const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),url,worldId);
  try{
   await page.goto(host.origin+"/#/home");
   await page.getByRole("textbox",{name:"Player ID"}).fill(managerId);
   await page.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
   await page.getByRole("button",{name:"Sign in",exact:true}).tap();
   await expect(page.getByRole("heading",{name:"Promoter’s Office"})).toBeVisible();
   const session=await (await page.request.get(host.origin+"/api/session")).json();
   const headers={origin:host.origin,"x-ppw-csrf":session.csrfToken};
   async function post(path:string,data:Record<string,unknown>,ok=true){
    const res=await page.request.post(host.origin+path,{headers,data});
    const result=await res.json();
    expect(res.ok(),JSON.stringify(result)).toBe(ok);
    return result;
   }
   const card=(method:string,showId:string,fields:Record<string,unknown>={},ok=true)=>
    post("/api/card",{method,worldId,promotionId,showId,...fields},ok);
   const participant=(personId:string)=>({personId,contractId:"deal-"+personId});
   const announcement={slotId:"announcement",payload:buildBookedSegmentPayload({
    slotId:"announcement",position:0,kind:"INTERVIEW",actorIds:["will-ospreay"],targetIds:[],
    outcome:"HAPPENS",scene:{location:"INTERVIEW_AREA",purpose:"ANNOUNCE_TITLE_OPPORTUNITY",visual:"NONE"}
   },[participant("will-ospreay")])};
   const contender=["will-ospreay","samoa-joe"];
   const regular=["alex-shelley","chris-sabin"];
   async function book(showId:string,people:string[],options:{announce?:boolean;title?:boolean;blocked?:boolean}={}){
    const {worldRevision}=await card("load",showId);
    const cast=people.map(participant);
    const result=await card("save",showId,{requestId:randomUUID(),expectedRevision:worldRevision,
     runningOrder:options.announce?["announcement","main"]:["main"],
     matches:[{slotId:"main",payload:{matchType:"SINGLES",family:"INDIVIDUAL",participants:cast,
      sides:[{sideId:"A",participants:[cast[0]]},{sideId:"B",participants:[cast[1]]}],
      scriptedWinnerSide:"B",plannedFinish:"CLEAN_PIN",plannedLengthMinutes:17,intent:"COMPETITIVE",
      ...(options.title?{championshipId:"crown-world"}:{})}}],
     segments:options.announce?[announcement]:[]},!options.blocked);
    if(options.blocked)return;
    expect(result).toMatchObject({status:"APPLIED"});
    expect(await card("ready",showId,{requestId:"ready-"+showId,expectedRevision:result.revision,
     confirmReadyToRun:true})).toMatchObject({status:"APPLIED"});
   }
   async function advance(week:number){
    for(let attempt=0;attempt<14;attempt++){
     const step=await post("/api/playtest-week",{confirm:"ADVANCE_SHARED_WORLD",year:1,week});
     if(step.status==="PUBLISHED")return;
     expect(step.status).toBe("LIMIT_REACHED");
    }
    throw new Error("Week "+week+" failed to publish");
   }
   const wire=()=>withWorldTransaction(db.pool,tx=>tx.query(`
    SELECT week,story_key,title,summary FROM ppw_world_news_items
    WHERE world_id=$1 AND story_key LIKE 'career-opportunity%' ORDER BY week,story_key`,[worldId]));
   await book("tv-1",contender,{announce:true,blocked:true});
   const {worldRevision}=await card("load","tv-1");
   expect(await card("backstageDecision","tv-1",{requestId:"make-title-promise",expectedRevision:worldRevision,
    conversationId:"title-opportunity",decision:"PROMISE_TITLE_MATCH"})).toMatchObject({status:"APPLIED"});
   await book("tv-1",contender,{announce:true});
   expect(await wire()).toEqual([]);
   await advance(1);
   expect(await wire()).toEqual([expect.objectContaining({
    week:1,story_key:"career-opportunity:tv-1:announcement",title:"Will Ospreay announces a match for the Crown World Championship"
   })]);
   // Seed the medical branch on an actual appearance to exercise the same
   // clearance lookup as a simulation injury without relying on a random roll.
   await withWorldTransaction(db.pool,async tx=>{
    await tx.query(`INSERT INTO ppw_medical_absences(world_id,person_id,show_id,match_id,
     injured_week_index,cleared_week_index,weeks_out,severity,status)
     VALUES($1,'will-ospreay','tv-1','main',0,2,2,'MINOR','ACTIVE')`,[worldId]);
    await tx.query("UPDATE ppw_people SET status='INJURED' WHERE world_id=$1 AND person_id='will-ospreay'",[worldId]);
   });
   await book("tv-2",contender,{title:true,blocked:true});
   await book("tv-2",regular);
   await book("the-lottery",["aj-styles","kurt-angle"]);
   await advance(2);
   expect(await wire()).toHaveLength(1);
   await book("tv-3",contender,{title:true});
   await advance(3);
   expect(await wire()).toEqual([
    expect.objectContaining({week:1,story_key:"career-opportunity:tv-1:announcement"}),
    expect.objectContaining({week:3,story_key:"career-opportunity-result:tv-1:announcement",
     title:"Will Ospreay gets the announced title match"})
   ]);
   const show=await card("results","tv-3");
   expect(show.entries[0]).toMatchObject({matchContext:{winnerNames:["Samoa Joe"],championshipContested:true}});
   expect(host.providerRequests).toBe(0);
  }finally{await host.close();}
 }finally{await db.close();}
});
