import {revealOwnedEntry} from "../fixtures/reveal-results.js";
import {randomUUID} from "node:crypto";
import {resolve} from "node:path";
import {mkdir} from "node:fs/promises";
import {expect,test,type Locator} from "@playwright/test";
import {postgresPool} from "../../src/db/postgres.js";
import {withWorldTransaction} from "../../src/db/transaction.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId,rivalManagerId,
 rivalPromotionId,seedMilestone8World} from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Use a migrated disposable PostgreSQL instance.");

test("two signed owners and an AI share the same programme rules and retain private delivery receipts",async({playwright,page})=>{
 const inspect=async(label:string,fact:Locator)=>{
  const output=process.env.PPW_M8_EVIDENCE;
  if(output)await mkdir(output,{recursive:true});
  for(const width of [320,390,430]){
   await page.setViewportSize({width,height:844});
   await expect(fact).toBeVisible();
   await fact.evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
   await expect(fact).toBeInViewport();
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
   expect(await fact.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
   if(output)await page.screenshot({path:resolve(output,label+"-"+width+".png")});
  }
 };
 const worldId="mpr1-delivery-"+randomUUID();
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const db=postgresPool(database);
 await seedMilestone8World(db.pool,worldId,{companies:3,secondManager:true,commercial:true});
 await withWorldTransaction(db.pool,tx=>tx.query(
  "UPDATE ppw_promotions SET weekly_media_income=30000,weekly_sponsor_income=2500 WHERE world_id=$1",[worldId]));
 const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),database,worldId);
 try{
  async function book(playerId:string,company:string,showId:string,people:string[],full:boolean){
   const player=await playwright.request.newContext({baseURL:host.origin,ignoreHTTPSErrors:true,
    extraHTTPHeaders:{origin:host.origin}});
   expect((await player.post("/api/auth",{data:{playerId,accessCode}})).status()).toBe(200);
   const session=await (await player.get("/api/session")).json();
   const headers={"x-ppw-csrf":session.csrfToken};
   const call=(method:string,fields:Record<string,unknown>={})=>player.post("/api/card",{
    headers,data:{method,worldId,promotionId:company,showId,...fields},
   });
   const editor=await (await call("load")).json();
   expect(editor.programme).toEqual({format:"TV",slotMinutes:90,targetMinutes:67,limitMinutes:90,contracted:true});
   const cast=people.map(personId=>({personId,contractId:"deal-"+personId}));
   const matches=Array.from({length:people.length/2},(_,index)=>{
    const participants=cast.slice(index*2,index*2+2);
    return {slotId:"match-"+index,payload:{matchType:"SINGLES",family:"INDIVIDUAL",participants,
     sides:participants.map((person,i)=>({sideId:i===0?"A":"B",participants:[person]})),
     scriptedWinnerSide:"B",plannedFinish:"CLEAN_PIN",intent:"COMPETITIVE",plannedLengthMinutes:full?20:14}};
   });
   const segments=full?[{slotId:"interview",payload:{kind:"INTERVIEW",durationMinutes:7,
    participants:cast.slice(0,2),actorIds:[people[0]],targetIds:[people[1]],outcome:"HAPPENS"}},
   {slotId:"promo",payload:{kind:"PROMO",durationMinutes:7,
    participants:cast.slice(4,6),actorIds:[people[4]],targetIds:[people[5]],outcome:"HAPPENS"}}]:[];
   const runningOrder=full?["interview","match-0","match-1","promo","match-2"]:["match-0"];
   if(full){
    const extra={slotId:"too-long",payload:{...segments[0]!.payload,durationMinutes:24}};
    const invalid=await call("save",{requestId:"over-slot-"+showId,expectedRevision:editor.worldRevision,
     matches,segments:[...segments,extra],runningOrder:[...runningOrder,extra.slotId]});
    expect(invalid.ok()).toBe(false);
    expect(await invalid.json()).toMatchObject({code:"BUDGET"});
   }
   const saved=await (await call("save",{requestId:"save-"+showId,expectedRevision:editor.worldRevision,
    matches,segments,runningOrder})).json();
   expect(saved,saved.error).toMatchObject({status:"APPLIED"});
   if(!full){
    await page.goto(host.origin+"/#/home");
    await page.getByRole("textbox",{name:"Player ID"}).fill(playerId);
    await page.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
    await page.getByRole("button",{name:"Sign in",exact:true}).tap();
    await expect(page.getByRole("button",{name:/Ascension.*Edit card/}).first()).toBeVisible();
    await page.goto(host.origin+"/#/planner");
    await page.getByRole("button",{name:"Change venue / date"}).first().click();
    await inspect("planner",page.getByText(/Below 55 min on air/));
    await page.goto(host.origin+"/#/home");
    await page.getByRole("button",{name:/Ascension.*Edit card/}).first().tap();
    await expect(page.getByText(/53 min below the programme expectation/)).toBeVisible();
    await inspect("card",page.getByText(/65% less TV audience/));
    await expect(page.getByRole("button",{name:"Confirm show",exact:true})).toBeEnabled();
   }
   const ready=await (await call("ready",{requestId:"confirm-"+showId,expectedRevision:saved.revision,
    confirmReadyToRun:true})).json();
   expect(ready,ready.error).toMatchObject({status:"APPLIED"});
   return {player,headers,call};
  }
  const short=await book(managerId,promotionId,"tv-1",["samoa-joe","will-ospreay"],false);
  try{
   const full=await book(rivalManagerId,rivalPromotionId,"atlas-1",Array.from({length:6},(_,i)=>"talent-1-"+i),true);
   try{
    const phase=()=>withWorldTransaction(db.pool,tx=>tx.query(
     "SELECT year,week,phase FROM ppw_worlds WHERE world_id=$1",[worldId]));
    expect(await phase()).toEqual([{year:1,week:1,phase:"OPEN"}]);
    expect((await short.call("results")).ok()).toBe(false);
    const advance=()=>short.player.post("/api/playtest-week",{headers:short.headers,
     data:{confirm:"ADVANCE_SHARED_WORLD",year:1,week:1}});
    let status:string|null=null;
    for(let i=0;i<12&&status!=="PUBLISHED";i++){
     const operation=await (await advance()).json();
     status=operation.status;
     expect(["LIMIT_REACHED","PUBLISHED"],JSON.stringify(operation)).toContain(status);
    }
    expect(status).toBe("PUBLISHED");
    const owned=await (await short.call("results")).json();
    const ownedFull=await (await full.call("results")).json();
    expect(owned.economics.programmeDelivery).toMatchObject({status:"SHORT",bookedMinutes:14,slotMinutes:90,audienceLossPercent:65});
    expect(ownedFull.economics.programmeDelivery).toMatchObject({status:"FULFILLED",bookedMinutes:74,slotMinutes:90});
    expect(owned.economics.programmeDelivery.satisfaction).toBeLessThan(ownedFull.economics.programmeDelivery.satisfaction);
    const publicView=await (await full.call("publicResults",{targetPromotionId:promotionId,targetShowId:"tv-1"})).json();
    expect(publicView.entries).toHaveLength(1);
    expect(publicView).not.toHaveProperty("economics");
    const receipts=()=>withWorldTransaction(db.pool,tx=>tx.query(`
     SELECT d.booking_origin,e.show_id,e.programme_delivery,
      (SELECT count(*)::int FROM ppw_ledger_events WHERE world_id=$1) AS ledger_count
     FROM ppw_show_economics e JOIN ppw_booking_drafts d ON (d.world_id,d.draft_id)=(e.world_id,e.show_id)
     WHERE e.world_id=$1 AND e.year=1 AND e.week=1 ORDER BY e.show_id`,[worldId]));
    const certified=await receipts();
    expect(certified).toHaveLength(3);
    const [commercial]=await withWorldTransaction(db.pool,tx=>tx.query(`
     SELECT (SELECT (l.payload->>'mediaIncome')::int FROM ppw_ledger_events l WHERE l.world_id=$1
       AND l.year=1 AND l.week=1 AND l.event_type='PROMOTION_RECURRING_FINANCES'
       AND l.payload->>'promotionId'=$2) AS guarantee,
      (SELECT count(*)::int FROM ppw_commercial_bonus_receipts b
       WHERE b.world_id=$1 AND b.promotion_id=$2 AND b.year=1 AND b.week=1) AS bonuses`,
     [worldId,promotionId]));
    expect(commercial).toEqual({guarantee:30000,bonuses:0});
    expect(certified.find(show=>show.booking_origin==="AI")?.programme_delivery).toMatchObject({
     format:"TV",slotMinutes:90,targetMinutes:67});
    expect(await (await advance()).json()).toMatchObject({status:"PUBLISHED"});
    expect(await receipts()).toEqual(certified);
    await page.goto(host.origin+"/#/results");
    await page.locator(".ppw-archive-show").filter({hasText:"Ascension"}).first().click();
    await revealOwnedEntry(page);
    await page.getByRole("button",{name:"After the Bell",exact:true}).click();
    await page.getByRole("heading",{name:"The night in numbers"}).click();
    await inspect("results",page.getByText(/Short runtime cut the TV audience by 65%/));
    await page.goto(host.origin+"/#/commercials");
    await inspect("commercials",page.getByText(/Short broadcast · no network bonus/));
    expect(host.providerRequests).toBe(0);
   }finally{await full.player.dispose();}
  }finally{await short.player.dispose();}
 }finally{
  await host.close();
  await db.close();
 }
});
