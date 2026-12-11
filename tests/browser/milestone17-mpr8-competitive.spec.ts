import {randomUUID} from "node:crypto";
import {mkdir} from "node:fs/promises";
import {join,resolve} from "node:path";
import {expect,test,type Page} from "@playwright/test";
import {postgresPool} from "../../src/db/postgres.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,rivalManagerId,rivalPromotionId,seedMilestone8World}
 from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Use migrated disposable PostgreSQL.");

test("two signed managers invite, review and accept a Ratings War challenge",async({page,browser})=>{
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
 }finally{
  await opponent.close();
  await host.close();
  await db.close();
 }
});
