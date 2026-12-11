import {randomUUID} from "node:crypto";
import {mkdir} from "node:fs/promises";
import {join,resolve} from "node:path";
import {expect,test,type Page} from "@playwright/test";
import {postgresPool} from "../../src/db/postgres.js";
import {bookingHistoryState} from "../../src/web/host-navigation.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId,rivalManagerId,rivalPromotionId,seedMilestone8World}
 from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Use migrated disposable PostgreSQL.");

test("signed managers accept a Ratings War challenge and keep booking skeletons private",async({page,browser})=>{
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const world="mpr8-signed-"+randomUUID();
 const db=postgresPool(database);
 await seedMilestone8World(db.pool,world,{secondManager:true,commercial:true});
 const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),database,world);
 const opponent=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:844},hasTouch:true});
 const rival=await opponent.newPage();
 const evidence=process.env.PPW_M8_EVIDENCE;
 const signIn=async(p:Page,id:string)=>{
  await p.goto(host.origin+"/#/home");
  await p.getByRole("textbox",{name:"Player ID"}).fill(id);
  await p.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
  await p.getByRole("button",{name:"Sign in",exact:true}).click();
  await expect(p.getByRole("navigation",{name:"Promotion navigation"})).toBeVisible();
 };
 const ratings=async(p:Page)=>{
  const route=host.origin+"/#/ratings-war";
  if(p.url()===route)await p.reload();
  else await p.goto(route);
  await p.getByRole("button",{name:"Open challenges"}).click();
  await expect(p.getByRole("heading",{name:"Promoter challenges"})).toBeVisible();
 };
 const screenshot=async(p:Page,name:string)=>{
  expect(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  if(evidence){
   await mkdir(evidence,{recursive:true});
   await p.screenshot({path:join(evidence,name+".png"),fullPage:true,animations:"disabled"});
  }
 };
 try{
  await signIn(page,managerId);
  await signIn(rival,rivalManagerId);
  await ratings(page);
  await page.getByLabel("Rival promotion").selectOption(rivalPromotionId);
  await page.getByRole("combobox",{name:"Compare",exact:true}).selectOption("ATTENDANCE");
  await page.getByRole("button",{name:"Preview invitation"}).click();
  const preview=page.getByRole("dialog",{name:"Review challenge"});
  await expect(preview).toContainText("Crown Wrestling challenges Atlas Wrestling");
  await expect(preview).toContainText("two completed, certified regular shows");
  const exact=await preview.locator("p").innerText();
  await preview.getByRole("button",{name:"Send invitation"}).click();
  await expect(page.getByText("Awaiting acceptance",{exact:true})).toBeVisible();
  await ratings(rival);
  await rival.getByRole("button",{name:"Accept challenge",exact:true}).click();
  const incoming=rival.getByRole("dialog",{name:"Review challenge"});
  await expect(incoming.locator("p")).toHaveText(exact);
  await incoming.getByRole("button",{name:"Accept challenge",exact:true}).click();
  await expect(rival.getByText("In progress",{exact:true})).toBeVisible();
  await ratings(page);
  await expect(page.getByText("In progress",{exact:true})).toBeVisible();
  for(const width of [320,390,430,1280]){
   await page.setViewportSize({width,height:844});
   await screenshot(page,"ratings-war-"+width);
   await page.goto(host.origin+"/#/backstage");
   await page.getByRole("button",{name:"Locker Room",exact:true}).click();
   await expect(page.getByRole("heading",{name:"Locker Room",exact:true})).toBeVisible();
   await expect(page.getByRole("heading",{name:"Influential voices",exact:true})).toBeVisible();
   await expect(page.getByRole("button",{name:"Inbox",exact:true})).toBeVisible();
   await expect(page.getByRole("button",{name:"Promises",exact:true})).toBeVisible();
   await expect(page.locator(".ppw-backstage-art-header")).toHaveCSS("background-image",/backstage\.[a-z0-9.-]*webp/i);
   await screenshot(page,"locker-room-"+width);
   await ratings(page);
   await expect(page.getByText("In progress",{exact:true})).toBeVisible();
  }
  await page.setViewportSize({width:390,height:844});
  const session=await (await page.request.get(host.origin+"/api/session")).json();
  const call=async(method:string,fields:Record<string,unknown>={})=>(await page.request.post(host.origin+"/api/card",{
   headers:{origin:host.origin,"x-ppw-csrf":session.csrfToken},
   data:{method,worldId:world,promotionId,showId:"tv-1",...fields},
  })).json();
  const draft=await call("load");
  const participants=["alex-shelley","chris-sabin"].map(personId=>({personId,contractId:"deal-"+personId}));
  const saved=await call("save",{requestId:randomUUID(),expectedRevision:draft.worldRevision,segments:[],runningOrder:["opener"],matches:[{
   slotId:"opener",payload:{matchType:"SINGLES",family:"INDIVIDUAL",participants,
    sides:participants.map((person,index)=>({sideId:index?"B":"A",participants:[person]})),
    scriptedWinnerSide:"B",plannedFinish:"CLEAN_PIN",intent:"COMPETITIVE",plannedLengthMinutes:17},
  }]});
  expect(saved,saved.error).toMatchObject({status:"APPLIED"});
  const openCard=async(p:Page,company:string,show:string)=>{
   await p.evaluate(state=>history.pushState(state,"","#/card"),bookingHistoryState(world,company,show));
   await p.reload();
   await p.getByRole("button",{name:"Skeletons",exact:true}).click();
  };
  await openCard(page,promotionId,"tv-1");
  await page.getByRole("textbox",{name:"Skeleton name"}).fill("Opening structure");
  await page.getByRole("button",{name:"Save skeleton from draft"}).click();
  await expect(page.getByText("Opening structure",{exact:true})).toBeVisible();
  await openCard(rival,rivalPromotionId,"atlas-2");
  await expect(rival.getByText("Checking saved skeletons…")).toHaveCount(0);
  await expect(rival.getByText("Opening structure",{exact:true})).toHaveCount(0);
  await openCard(page,promotionId,"tv-2");
  await page.getByRole("button",{name:"Apply Opening structure"}).click();
  const planned=page.getByText("Opening structure · 0 / 1 planned slots booked",{exact:true});
  await expect(planned).toBeVisible();
  await page.reload();
  await expect(planned).toBeVisible();
  await expect(page.getByText("Alex Shelley vs Chris Sabin",{exact:false})).toHaveCount(0);
  await screenshot(page,"booking-skeleton-390");
  await page.getByRole("button",{name:/^Book .* · 17 min$/}).click();
  await expect(page.getByRole("dialog",{name:"Edit match"})).toBeVisible();
 }finally{
  await opponent.close();
  await host.close();
  await db.close();
 }
});
