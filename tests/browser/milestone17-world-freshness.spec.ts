import {randomUUID} from "node:crypto";
import {resolve} from "node:path";
import {expect,test,type Page} from "@playwright/test";
import {postgresPool,withSqlClient} from "../../src/db/postgres.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId,rivalManagerId,rivalPromotionId,seedMilestone8World}
 from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Use migrated disposable PostgreSQL.");

test("a signed rival sees World publication through warm routes and history",async({page,browser})=>{
 const url=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const worldId="world-freshness-"+randomUUID();
 const db=postgresPool(url);
 try{
  await seedMilestone8World(db.pool,worldId,{secondManager:true});
  await withSqlClient(db.pool,async tx=>{
   await tx.query(`UPDATE ppw_promotions SET cash=145000 WHERE world_id=$1 AND promotion_id=$2`,
    [worldId,rivalPromotionId]);
   await tx.query(`UPDATE ppw_contracts SET expires_week_index=1
    WHERE world_id=$1 AND contract_id='deal-talent-1-7'`,[worldId]);
  });
  const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),url,worldId);
  const context=await browser.newContext({ignoreHTTPSErrors:true,isMobile:true,hasTouch:true,
   viewport:{width:390,height:844}});
  try{
   const rival=await context.newPage();
   const go=(target:Page,route:string)=>target.goto(host.origin+"/#/"+route);
   async function signIn(target:Page,id:string,brand:string,route:string){
    await go(target,route);
    await target.getByRole("textbox",{name:"Player ID"}).fill(id);
    await target.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
    await target.getByRole("button",{name:"Sign in",exact:true}).click();
    await expect(target.locator(".ppw-shell-brand strong")).toHaveText(brand);
    return (await (await target.request.get(host.origin+"/api/session")).json()).csrfToken as string;
   }
   const crown=await signIn(page,managerId,"Crown Wrestling","admin");
   const atlas=await signIn(rival,rivalManagerId,"Atlas Wrestling","roster");
   const revisionPath=host.origin+"/api/session?view=revision";
   const atlasRevision=await rival.request.get(revisionPath+"&promotionId="+promotionId);
   expect(atlasRevision.headers()["cache-control"]).toBe("no-store");
   expect(await atlasRevision.json()).toEqual({
    worldId,playerId:rivalManagerId,promotionId:rivalPromotionId,year:1,week:1,
    revision:expect.any(Number),accessGeneration:0,controlTenure:expect.stringMatching(
     /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/),
   });
   const card=(target:Page,token:string,promotion:string,method:string,showId:string,
    fields:Record<string,unknown>={})=>target.request.post(host.origin+"/api/card",{
     headers:{origin:host.origin,"x-ppw-csrf":token},
     data:{worldId,promotionId:promotion,method,showId,...fields}
    });
   async function book(target:Page,token:string,promotion:string,showId:string,people:string[]){
    const call=(method:string,fields:Record<string,unknown>={})=>card(target,token,promotion,method,showId,fields);
    const loaded=await (await call("load")).json();
    const participants=people.map(personId=>({personId,contractId:"deal-"+personId}));
    const saved=await (await call("save",{requestId:"save-"+showId,expectedRevision:loaded.worldRevision,
     matches:[{slotId:"opener",payload:{matchType:"SINGLES",participants,
      plannedFinish:"CLEAN_PIN",scriptedWinner:people[1],intent:"TECHNICAL",plannedLengthMinutes:14}}],
     runningOrder:["opener"]})).json();
    expect(saved).toMatchObject({status:"APPLIED"});
    const ready=await (await call("ready",{requestId:"ready-"+showId,expectedRevision:saved.revision,
     confirmReadyToRun:true})).json();
    expect(ready).toMatchObject({status:"APPLIED"});
   }
   const bookWeek=async(week:number)=>{
    await book(page,crown,promotionId,"tv-"+week,["alex-shelley","chris-sabin"]);
    await book(rival,atlas,rivalPromotionId,"atlas-"+week,["talent-1-0","talent-1-1"]);
    if(week===2)await book(page,crown,promotionId,"the-lottery",["samoa-joe","will-ospreay"]);
   };
   const advance=async(week:number)=>{
    await go(page,"home");
    await go(page,"admin");
    await page.getByRole("button",{name:"Advance Week",exact:true}).click();
    await page.getByRole("dialog",{name:"Advance the shared World?"})
     .getByRole("button",{name:"Advance Week",exact:true}).click();
    await expect(page.locator(".ppw-shell-brand small")).toContainText("Y1 W"+(week+1),{timeout:45_000});
    const [world]=await withSqlClient(db.pool,tx=>tx.query(
     "SELECT week,phase FROM ppw_worlds WHERE world_id=$1",[worldId]));
    expect(world).toEqual({week:week+1,phase:"OPEN"});
   };
   const expiring=rival.locator(".ppw-directory-list .ppw-wrestler-card").filter({hasText:"Wrestler 1-7"});
   await expect(expiring).toBeVisible();
   const firstBusiness=rival.waitForResponse(response=>new URL(response.url()).pathname==="/api/card"&&
    response.request().postDataJSON()?.method==="business");
   await go(rival,"business");
   const weekOne=await (await firstBusiness).json();
   await expect(rival.locator(".ppw-business-head")).toContainText("Year 1 / Week 1");
   await bookWeek(1);
   const [readyWeek]=await withSqlClient(db.pool,tx=>tx.query(
    "SELECT week,phase FROM ppw_worlds WHERE world_id=$1",[worldId]));
   expect(readyWeek).toEqual({week:1,phase:"OPEN"});
   await advance(1);
   await bookWeek(2);
   await advance(2);
   const [funds]=await withSqlClient(db.pool,tx=>tx.query<{cash:string}>(`
    SELECT cash FROM ppw_promotions WHERE world_id=$1 AND promotion_id=$2`,[worldId,rivalPromotionId]));
   expect(Number(funds!.cash)).not.toBe(145000);
   const samplesStart=host.samples.length;
   const requests:string[]=[];
   rival.on("request",request=>{
    const target=new URL(request.url());
    if(target.pathname.startsWith("/api/"))requests.push(target.pathname+target.search);
   });
   // Each navigation below runs in the same document, with no page reload.
   const documentOrigin=await rival.evaluate(()=>performance.timeOrigin);
   await rival.getByRole("navigation",{name:"Business desks"})
    .getByRole("link",{name:"Finances",exact:true}).click();
   await expect(rival.getByRole("heading",{name:"Finances",exact:true})).toBeVisible();
   const bank=rival.locator(".ppw-finance-bank");
   const financeHeading=rival.locator(".ppw-business-head");
   const cashLabel=(cash:string)=>"$"+Number(cash).toLocaleString("en-US");
   await expect.poll(async()=>({
    period:await rival.locator(".ppw-shell-brand small").innerText(),
    finances:await financeHeading.innerText(),
    requests:[...requests]
   })).toMatchObject({period:expect.stringContaining("Y1 W3"),
    finances:expect.stringContaining("Week 3")});
   await expect(bank.locator("strong").first()).toHaveText(cashLabel(funds!.cash));
   expect(await rival.evaluate(()=>performance.timeOrigin)).toBe(documentOrigin);
   expect(requests).toEqual(["/api/session?view=revision","/api/card"]);
   const samples=host.samples.slice(samplesStart);
   expect(samples[0]).toMatchObject({path:"/api/session",sqlStatements:1,sqlResultRows:1,sqlChangedRows:0});
   console.log("W3 freshness",JSON.stringify({cash:Number(funds!.cash),requests,samples}));
   const warmStart=requests.length;
   await rival.getByRole("link",{name:"Event accounts",exact:true}).click();
   await expect(rival.getByRole("heading",{name:"Event Accounts",exact:true})).toBeVisible();
   await expect(rival.locator(".ppw-business-head")).toContainText("Year 1 / Week 3");
   expect(requests.slice(warmStart)).toEqual([]);
   await rival.goBack();
   await expect(financeHeading).toContainText("Week 3");
   await expect(bank.locator("strong").first()).toHaveText(cashLabel(funds!.cash));
   await rival.goBack();
   await expect(rival.getByRole("heading",{name:"Business Office",exact:true})).toBeVisible();
   await rival.goBack();
   await expect(rival.locator(".ppw-directory-list .ppw-wrestler-card").first()).toBeVisible();
   await expect(expiring).toHaveCount(0);
   expect((await card(rival,atlas,promotionId,"load","tv-3")).ok()).toBe(false);

   // Deliver a Week 1 response after Week 3 was observed. The newer shell
   // and financial position must survive the late read.
   await rival.route("**/api/card",route=>route.fulfill({json:weekOne}),{times:1});
   await go(rival,"finances");
   await expect(financeHeading).toContainText("Week 3");
   await expect(bank.locator("strong").first()).toHaveText(cashLabel(funds!.cash));
   await expect(rival.locator(".ppw-shell-brand small")).toContainText("Y1 W3");

   // Seed two saved slots through the signed command path, then change
   // their order locally and leave the editor without saving.
   const draft=await (await card(rival,atlas,rivalPromotionId,"load","atlas-3")).json();
   const matches=[["talent-1-0","talent-1-1"],["talent-1-2","talent-1-3"]].map((ids,index)=>({
    slotId:"match-"+index,payload:{matchType:"SINGLES",plannedFinish:"CLEAN_PIN",
     scriptedWinner:ids[0],intent:"TECHNICAL",plannedLengthMinutes:14,
     participants:ids.map(personId=>({personId,contractId:"deal-"+personId}))}
   }));
   const authored={matches,segments:[],runningOrder:matches.map(match=>match.slotId)};
   const stale=await card(rival,atlas,rivalPromotionId,"save","atlas-3",{
    ...authored,requestId:"stale-atlas-card",expectedRevision:weekOne.worldRevision});
   expect(await stale.json()).toMatchObject({status:"STALE"});
   const saved=await card(rival,atlas,rivalPromotionId,"save","atlas-3",{
    ...authored,requestId:"draft-atlas-three",expectedRevision:draft.worldRevision});
   expect(await saved.json()).toMatchObject({status:"APPLIED"});
   await go(rival,"planner/card");
   const firstSlot=rival.getByRole("region",{name:"Show running order"}).getByRole("article").first();
   await rival.getByRole("button",{name:"Reorder match in slot 2 with Up and Down arrow keys"}).press("ArrowUp");
   await expect(firstSlot).toHaveAttribute("data-booking-slot-id","match-1");
   const foreground=rival.waitForResponse(response=>new URL(response.url()).search==="?view=revision");
   await rival.evaluate(()=>{
    document.dispatchEvent(new Event("visibilitychange"));
    document.dispatchEvent(new Event("visibilitychange"));
   });
   expect((await foreground).ok()).toBe(true);
   await expect(firstSlot).toHaveAttribute("data-booking-slot-id","match-1");
   await go(rival,"business");
   await expect(rival.locator(".ppw-business-head")).toContainText("Week 3");
   await rival.goBack();
   await expect(firstSlot).toHaveAttribute("data-booking-slot-id","match-1");
   await expect(rival.getByRole("button",{name:"Save changes",exact:true})).toBeEnabled();
   await go(rival,"finances");
   await expect(financeHeading).toContainText("Week 3");
   await expect(bank.locator("strong").first()).toHaveText(cashLabel(funds!.cash));

   const idleStart=requests.length;
   await rival.waitForTimeout(Number(process.env.PPW_M17_IDLE_SECONDS??4)*1000);
   expect(requests.slice(idleStart)).toEqual([]);
   await rival.getByRole("button",{name:"Promoter profile",exact:true}).click();
   await rival.getByRole("dialog",{name:"Promoter profile"}).getByRole("button",{name:"Sign out"}).click();
   const discard=rival.getByRole("dialog",{name:"Sign out and discard edits?"});
   await expect(discard).toBeVisible();
   await discard.getByRole("button",{name:"Sign out",exact:true}).click();
   await expect(rival.getByRole("button",{name:"Sign in",exact:true})).toBeVisible();
   expect((await rival.request.get(revisionPath)).status()).toBe(401);
   await signIn(rival,managerId,"Crown Wrestling","finances");
   await expect(financeHeading).toContainText("Crown Wrestling");
   await expect(financeHeading).not.toContainText("Atlas Wrestling");
   const [crownFunds]=await withSqlClient(db.pool,tx=>tx.query<{cash:string}>(`
    SELECT cash FROM ppw_promotions WHERE world_id=$1 AND promotion_id=$2`,[worldId,promotionId]));
   await expect(bank.locator("strong").first()).toHaveText(cashLabel(crownFunds!.cash));

   // A valid cookie alone cannot read the revision of an inaccessible office.
   await withSqlClient(db.pool,async tx=>{
    await tx.query("UPDATE ppw_memberships SET status='INACTIVE' WHERE world_id=$1 AND player_id=$2",
     [worldId,managerId]);
   });
   const inactive=await rival.request.get(revisionPath);
   expect(inactive.status()).toBe(401);
   expect(await inactive.json()).toEqual({error:"Sign in required"});
   await withSqlClient(db.pool,async tx=>{
    await tx.query("UPDATE ppw_memberships SET status='ACTIVE' WHERE world_id=$1 AND player_id=$2",
     [worldId,managerId]);
    await tx.query("UPDATE ppw_promotion_controls SET active=false WHERE world_id=$1 AND player_id=$2",
     [worldId,managerId]);
   });
   expect((await rival.request.get(revisionPath)).status()).toBe(403);
   await withSqlClient(db.pool,async tx=>{
    await tx.query("UPDATE ppw_promotion_controls SET active=true WHERE world_id=$1 AND player_id=$2",
     [worldId,managerId]);
    await tx.query("UPDATE ppw_promotions SET lifecycle='DORMANT' WHERE world_id=$1 AND promotion_id=$2",
     [worldId,promotionId]);
   });
   expect((await rival.request.get(revisionPath)).status()).toBe(403);
   expect(host.providerRequests).toBe(0);
  }finally{
   await context.close();
   await host.close();
  }
 }finally{
  await db.close();
 }
});
