import {randomUUID} from "node:crypto";
import {mkdir} from "node:fs/promises";
import {resolve} from "node:path";
import {expect,test,type Page} from "@playwright/test";
import {postgresPool} from "../../src/db/postgres.js";
import {withWorldTransaction} from "../../src/db/transaction.js";
import {queueAiMarketBids} from "../../src/db/ai-market-bids.js";
import type {OfferTerms} from "../../src/domain/contract-economics.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId,rivalManagerId,
 rivalPromotionId,seedMilestone8World} from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Use a migrated disposable PostgreSQL instance.");

test("two signed managers and an AI rival contest an exclusive contract across two World locks",async({page,browser})=>{
 const worldId="m14-signed-"+randomUUID();
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const db=postgresPool(database);
 try{
  await seedMilestone8World(db.pool,worldId,{companies:3,secondManager:true,commercial:true});
  const target="contested-talent";
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`UPDATE ppw_worlds SET week=5 WHERE world_id=$1`,[worldId]);
   await tx.query(`UPDATE ppw_booking_drafts SET week=week+4 WHERE world_id=$1 AND booking_class='REGULAR'`,[worldId]);
   await tx.query(`UPDATE ppw_promotions SET tier='NATIONAL',media_reach=80,
    last_weekly_net=20000,weekly_media_income=300000,weekly_sponsor_income=10000 WHERE world_id=$1`,[worldId]);
   await tx.query(`UPDATE ppw_commercial_deals SET airing_day=3,airing_hour=20
    WHERE world_id=$1 AND promotion_id=$2`,[worldId,rivalPromotionId]);
   await tx.query(`UPDATE ppw_booking_drafts SET show_day=3 WHERE world_id=$1 AND promotion_id=$2`,[worldId,rivalPromotionId]);
   await tx.query(`INSERT INTO ppw_markets(world_id,market_id,name,audience_potential,wrestling_interest,spending_index)
    VALUES($1,'rival-home','Rival Heartland',73,70,100)`,[worldId]);
   await tx.query(`UPDATE ppw_promotions SET home_market_id='rival-home' WHERE world_id=$1 AND promotion_id='rival-2'`,[worldId]);
   await tx.query(`UPDATE ppw_venues SET market_id='rival-home' WHERE world_id=$1 AND venue_id='arena-2'`,[worldId]);
   await tx.query(`INSERT INTO ppw_promotion_market_states(world_id,promotion_id,market_id,awareness,live_strength,loyalty)
    SELECT $1,promotion_id,'rival-home',60,65,60 FROM ppw_promotions WHERE world_id=$1`,[worldId]);
   await tx.query(`INSERT INTO ppw_promotion_competition(world_id,promotion_id,rival_promotion_id,
    rival_since_week_index,reviewed_week_index,own_show_count,rival_show_count,own_avg_attendance)
    VALUES($1,'rival-2',$2,2,4,2,2,2500)`,[worldId,promotionId]);
   await tx.query(`INSERT INTO ppw_people(world_id,person_id,name,status,recognition,popularity,momentum,
    in_ring_quality,match_craft,presentation,stamina,fatigue,career_stage,morale,contract_priorities,booking_division)
    VALUES($1,$2,'Morgan Vale','ACTIVE',82,85,75,80,80,80,90,0,'PRIME',70,
     '{"money":65,"role":20,"prestige":5,"schedule":5,"loyalty":0,"exposure":5}','MEN')`,[worldId,target]);
   expect(await queueAiMarketBids(tx,worldId,3,"8213")).toBe(1);
  });
  const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),database,worldId);
  const other=await browser.newContext({ignoreHTTPSErrors:true,isMobile:true,hasTouch:true,
   viewport:{width:390,height:844}});
  try{
   const rival=await other.newPage();
   async function login(manager:Page,id:string,brand:string){
    await manager.goto(host.origin+"/#/home");
    await manager.getByRole("textbox",{name:"Player ID"}).fill(id);
    await manager.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
    await manager.getByRole("button",{name:"Sign in",exact:true}).tap();
    await expect(manager.locator(".ppw-shell-brand strong")).toHaveText(brand);
    const session=await (await manager.request.get(host.origin+"/api/session")).json();
    return {origin:host.origin,"x-ppw-csrf":session.csrfToken};
   }
   const crown=await login(page,managerId,"Crown Wrestling");
   const atlas=await login(rival,rivalManagerId,"Atlas Wrestling");
   const owners=[
    {manager:page,promotion:promotionId,headers:crown,show:"tv",cast:["alex-shelley","chris-sabin"]},
    {manager:rival,promotion:rivalPromotionId,headers:atlas,show:"atlas",cast:["talent-1-0","talent-1-1"]},
   ];
   const call=(owner:typeof owners[number],method:string,fields:Record<string,unknown>={})=>
    owner.manager.request.post(host.origin+"/api/card",{
     headers:owner.headers,data:{worldId,promotionId:owner.promotion,method,...fields}});
   const clock=()=>withWorldTransaction(db.pool,async tx=>(await tx.query<{revision:string;phase:string;week:number}>(`
    SELECT revision,phase,week FROM ppw_worlds WHERE world_id=$1`,[worldId]))[0]!);
   const terms:OfferTerms={family:"EXCLUSIVE",creativeControl:"NONE",roleExpectation:"MAIN_EVENT",
    startWeekIndex:4,termWeeks:26,dateEntitlement:26,weeklyGuarantee:7000,appearanceFee:0,signingBonus:0};
   for(const owner of owners.slice().reverse()){
    const bid=await (await call(owner,"submitContractOffer",{
     personId:target,terms,expectedRevision:Number((await clock()).revision),
     requestId:"opening-"+owner.promotion})).json();
    expect(bid,bid.error).toMatchObject({status:"APPLIED"});
    const desk=await (await call(owner,"contracts")).json();
    expect(desk.offers.map((offer:{offer_id:string})=>offer.offer_id)).toEqual(["opening-"+owner.promotion]);
   }
   const goal=await (await call(owners[0]!,"setSportingGoal",{goal:"GATE",targetWeeks:2,
    requestId:"two-profitable-weeks",expectedRevision:Number((await clock()).revision)})).json();
   expect(goal,goal.error).toMatchObject({status:"APPLIED",result:{goal:"GATE",startWeekIndex:4}});
   const atlasBusiness=await (await call(owners[1]!,"business")).json();
   expect(atlasBusiness.sportingGoal).toBeNull();
   async function book(week:number,fixtureWeek:number){
    for(const owner of owners){
     const showId=owner.show+"-"+fixtureWeek;
     const sides=owner.cast.map((personId,index)=>({sideId:index?"B":"A",
      participants:[{personId,contractId:"deal-"+personId}]}));
     const saved=await (await call(owner,"save",{showId,requestId:"card-"+showId,
      expectedRevision:Number((await clock()).revision),
      matches:[{slotId:"main",payload:{matchType:"SINGLES",family:"INDIVIDUAL",
       participants:sides.flatMap(side=>side.participants),sides,scriptedWinnerSide:"B",
       plannedFinish:"CLEAN_PIN",intent:"COMPETITIVE",plannedLengthMinutes:14}}],
      segments:[],runningOrder:["main"]})).json();
     expect(saved,saved.error).toMatchObject({status:"APPLIED"});
     const ready=await (await call(owner,"ready",{showId,requestId:"ready-"+showId,
      expectedRevision:saved.revision,confirmReadyToRun:true})).json();
     expect(ready,ready.error).toMatchObject({status:"APPLIED"});
    }
    for(let attempt=0;attempt<8;attempt++){
     const advance=await (await page.request.post(host.origin+"/api/playtest-week",{
      headers:crown,data:{confirm:"ADVANCE_SHARED_WORLD",year:1,week}})).json();
     if(advance.status==="PUBLISHED")break;
     expect(advance,advance.error).toMatchObject({status:"LIMIT_REACHED"});
    }
    expect(await clock()).toMatchObject({week:week+1,phase:"OPEN"});
   }
   await book(5,1);
   const contractUrl=host.origin+"/#/contracts";
   await page.goto(contractUrl);
   await page.reload();
   await page.getByRole("button",{name:/^Offers/}).tap();
   await expect(page.getByText("BEST AND FINAL",{exact:true})).toBeVisible();
   await expect(page.getByText(/Decision at World Lock in Year 1, Week 6/)).toBeVisible();
   await page.getByText("Improve final offer",{exact:true}).tap();
   await page.getByRole("spinbutton",{name:"Weekly guarantee"}).fill("14500");
   await page.getByRole("button",{name:"Submit final terms"}).tap();
   await expect(page.getByText("Your final terms are submitted.",{exact:true})).toBeVisible();
   expect(await page.locator("body").evaluate(body=>body.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
   const evidence=process.env.PPW_M8_EVIDENCE;
   if(evidence){
    await mkdir(evidence,{recursive:true});
    await page.getByText("BEST AND FINAL",{exact:true}).scrollIntoViewIfNeeded();
    await page.screenshot({path:resolve(evidence,"final-offer-"+page.viewportSize()!.width+".png"),animations:"disabled"});
   }
   const atlasDesk=await (await call(owners[1]!,"contracts")).json();
   expect(atlasDesk.offers).toMatchObject([{offer_id:"opening-"+rivalPromotionId,terms:{weeklyGuarantee:7000}}]);
   expect(JSON.stringify(atlasDesk)).not.toContain("14500");
   await book(6,2);
   const signed=await withWorldTransaction(db.pool,tx=>tx.query(`
    SELECT promotion_id,start_week_index,weekly_guarantee::text
    FROM ppw_contracts WHERE world_id=$1 AND person_id=$2 AND status='SIGNED'`,[worldId,target]));
   expect(signed).toEqual([{promotion_id:promotionId,start_week_index:6,weekly_guarantee:"14500"}]);
   const results=await withWorldTransaction(db.pool,tx=>tx.query(`
    SELECT count(DISTINCT promotion_id)::integer AS companies,
     count(*) FILTER(WHERE ratings_war_opponents>0)::integer AS clashing
    FROM ppw_show_economics WHERE world_id=$1 AND week=6 AND audience_format='TV'
     AND tv_household_rating IS NOT NULL`,[worldId]));
   expect(results).toEqual([{companies:3,clashing:2}]);
   const touring=await withWorldTransaction(db.pool,tx=>tx.query(`
    SELECT d.market_id,d.show_day,e.travel_cost::int FROM ppw_booking_drafts d JOIN ppw_completed_shows s
     ON s.world_id=d.world_id AND s.show_id=d.draft_id
    JOIN ppw_show_economics e ON (e.world_id,e.show_id)=(s.world_id,s.show_id)
    WHERE s.world_id=$1 AND s.promotion_id='rival-2' AND s.week=6`,[worldId]));
   // The nearby market named "home" belongs to the human rivals. This AI
   // keeps its affordable home booking and existing TV night.
   expect(touring).toEqual([{market_id:"rival-home",show_day:5,travel_cost:0}]);
   const business=await (await call(owners[0]!,"business")).json();
   expect(business.sportingGoal).toMatchObject({kind:"GATE",targetWeeks:2,startWeekIndex:4});
   expect(host.providerRequests).toBe(0);
  }finally{await other.close();await host.close();}
 }finally{await db.close();}
});
