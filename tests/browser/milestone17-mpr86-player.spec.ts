import {revealOwnedEntry,revealAllOwnedResults} from "../fixtures/reveal-results.js";
import {randomUUID} from "node:crypto";
import {mkdir} from "node:fs/promises";
import {resolve} from "node:path";
import {expect,test,type Locator} from "@playwright/test";
import {postgresPool} from "../../src/db/postgres.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId,seedMilestone8World} from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Use disposable PostgreSQL.");
const released=process.env.PPW_M8_BASELINE==="1";
const button=(root:Locator,name:string)=>root.getByRole("button",{name,exact:true});

test("signed promoter books TV and reads the first show through Tape Library",async({page})=>{
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const worldId="mpr86-phone-"+randomUUID(),db=postgresPool(database);
 const guideKey=JSON.stringify(["ppw-first-show",worldId,managerId,promotionId]);
 await seedMilestone8World(db.pool,worldId,{commercial:true});
 const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),database,worldId);
 const save=async(name:string)=>{
  const dir=process.env.PPW_M8_EVIDENCE;
  if(!dir)return;
  await mkdir(dir,{recursive:true});
  await page.screenshot({path:resolve(dir,name+".png"),animations:"disabled"});
 };
 const go=async(route:string)=>page.goto(host.origin+"/#/"+route);
 const b=(name:string)=>page.getByRole("button",{name,exact:true});
 const advance=async()=>{
  await go("admin");
  await b("Advance Week").tap();
  await button(page.getByRole("dialog",{name:"Advance the shared World?"}),"Advance Week").tap();
  await expect(page.getByText(/next playable week is ready|Week advanced/i).first()).toBeVisible({timeout:60_000});
 };
 try{
  await page.addInitScript(key=>{
   if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({start:1,visited:[],done:false}));
   localStorage.setItem("ppw.booking.editorMode","guided");
  },guideKey);
  await go("home");
  await page.getByRole("textbox",{name:"Player ID"}).fill(managerId);
  await page.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
  await b("Sign in").tap();
  await expect(page.getByRole("complementary",{name:"First show guide"})).toBeVisible();
  for(const width of [320,390,430]){
   await page.setViewportSize({width,height:844});
   await go("backstage/unread");
   const filters=page.locator(".ppw-backstage-secondary");
   await expect(filters).toBeVisible();
   expect(await filters.evaluate((node:HTMLDetailsElement)=>node.open)).toBe(released);
   await save("backstage-"+width);
   if(!released){
    await filters.locator("summary").tap();
    await expect(filters.getByRole("button",{name:/^Unread/})).toHaveAttribute("aria-pressed","true");
   }
   if(released)await go("home");
   await b("More").tap();
   const more=page.getByRole("dialog",{name:"More"});
   await expect(more.locator(".ppw-v22-hub-tiles")).toBeVisible();
   expect(await more.getByRole("link",{name:"Contract Desk",exact:true}).isVisible()).toBe(released);
   await save("more-"+width);
   await more.getByRole("searchbox",{name:"Search management destinations"}).fill("contract desk");
   await expect(more.getByRole("link",{name:"Contract Desk",exact:true})).toBeVisible();
   await button(more,"Close menu").tap();
   await go("records");
   if(!released){
    await expect(page.getByRole("heading",{name:"Record Book",exact:true})).toBeVisible();
    await expect(b("Promoter Relations")).toHaveCount(0);
   }
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await page.setViewportSize({width:390,height:844});
  if(!released){
   // Almanac no longer exposes this action; the Industry workspace still must.
   await go("industry");
   await expect(page.getByRole("heading",{name:"Industry",exact:true})).toBeVisible();
   await expect(b("Promoter Relations")).toBeVisible();
  }
  await go("planner");
  let matchTaps=0,angleTaps=0;
  const matchTap=async(control:Locator)=>{await control.tap();matchTaps++;};
  await matchTap(b("Edit card").first());
  await matchTap(b("Quick singles"));
  const picker=page.getByRole("dialog",{name:"Choose wrestler"});
  await matchTap(picker.locator(".ppw-wrestler-card").filter({hasText:"Alex Shelley"}).first());
  await matchTap(picker.locator(".ppw-wrestler-card").filter({hasText:"Chris Sabin"}).first());
  const match=page.getByRole("dialog",{name:"Edit match"});
  for(const width of [320,390,430]){
   await page.setViewportSize({width,height:844});
   await save("quick-singles-"+width);
  }
  await page.setViewportSize({width:390,height:844});
  await matchTap(button(match,"Alex Shelley"));
  await matchTap(button(match,"Add match to card"));
  const angleTap=async(control:Locator)=>{await control.tap();angleTaps++;};
  await angleTap(b("+ Add angle"));
  const angle=page.getByRole("dialog",{name:"Edit angle"});
  await angleTap(button(angle,"Continue · Select wrestlers"));
  await angleTap(button(angle,"+ Add wrestler"));
  await angleTap(picker.locator(".ppw-wrestler-card").filter({hasText:"Alex Shelley"}).first());
  await angleTap(button(angle,"Next · Script outcome"));
  for(const width of [320,390,430]){
   await page.setViewportSize({width,height:844});
   await save("angle-script-"+width);
  }
  await page.setViewportSize({width:390,height:844});
  if(released)await angleTap(button(angle,"Next · Staff briefing"));
  else await expect(button(angle,"Next · Staff briefing")).toHaveCount(0);
  await angleTap(button(angle,"Complete angle"));
  await b("Save changes").tap();
  await expect(page.getByText("Show card saved",{exact:true})).toBeVisible();
  await b("Confirm show").tap();
  await expect(b("Confirmed")).toBeDisabled();
  await advance();
  await go("home");
  await expect(page.getByRole("complementary",{name:"First show guide"})).toContainText("Read your results");
  await go("results");
  await expect(page.getByRole("heading",{name:"THE TAPE LIBRARY"})).toBeVisible();
  await page.getByRole("button",{name:/Ascension/}).first().tap();
  const reveal=b("Reveal next segment");
  await revealOwnedEntry(page);
  await expect(reveal).toBeVisible();
  expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)!).done,guideKey)).toBe(false);
  await revealOwnedEntry(page);
  await expect(b("After the Bell")).toBeVisible();
  if(!released)expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)!).done,guideKey)).toBe(true);
  // Restore an older guide record with an already fully revealed report.
  await page.evaluate(key=>{
   const progress=JSON.parse(localStorage.getItem(key)!);
   localStorage.setItem(key,JSON.stringify({...progress,done:false}));
  },guideKey);
  await go("home");
  await page.reload();
  await expect(page.getByRole("complementary",{name:"First show guide"})).toHaveCount(released?1:0);

  const session=await (await page.request.get(host.origin+"/api/session")).json();
  const call=(method:string,fields:Record<string,unknown>={})=>page.request.post(host.origin+"/api/card",{
   headers:{origin:host.origin,"x-ppw-csrf":session.csrfToken},
   data:{method,worldId,promotionId,...fields}
  });
  const policy=await call("setStaffContinuity",{requestId:randomUUID(),
   expectedRevision:session.overview.world.revision,aiHeadBooker:true,allowUnfinishedFallback:false,
   allowLogisticsFallback:false,permittedDays:[],permittedVenueIds:[]});
  expect(await policy.json()).toMatchObject({status:"APPLIED"});
  const programmeStart=host.samples.length;
  expect((await call("programmes")).ok()).toBe(true);
  const programmes=host.samples[programmeStart];
  await advance();
  await go("results");
  await page.getByRole("button",{name:/The Lottery/}).first().tap();
  await revealAllOwnedResults(page);
  await b("After the Bell").tap();
  const pressStart=host.samples.length;
  await b("Start press conference").tap();
  const conference=page.locator(".ppw-press-screen");
  await expect(conference.getByRole("heading",{name:"Meet the Press"})).toBeVisible();
  for(const width of [320,390,430]){
   await page.setViewportSize({width,height:844});
   if(!released){
    await expect(conference.getByText("Public credit can lift the wrestlers’ morale").first()).toBeVisible();
    await expect(conference.getByText(/% demand/)).toHaveCount(0);
   }
   await save("press-"+width);
  }
  await conference.locator(".ppw-press-choices button").first().tap();
  await expect(conference.getByText("QUESTION 2 OF 3")).toBeVisible();
  await button(conference,"Skip / End conference").tap();
  await expect(conference).toHaveCount(0);
  const press=host.samples.slice(pressStart).filter(sample=>sample.path==="/api/media-scrum");
  expect(press).toHaveLength(3);
  expect(host.providerRequests).toBe(0);
  console.log(JSON.stringify({released,matchTaps,angleTaps,
   programmes:{statements:programmes?.sqlStatements,rows:programmes?.sqlResultRows,bytes:programmes?.bytes},
   press:press.map(sample=>[sample.sqlStatements,sample.sqlChangedRows,sample.bytes])}));
 }finally{
  await host.close();
  await db.close();
 }
});
