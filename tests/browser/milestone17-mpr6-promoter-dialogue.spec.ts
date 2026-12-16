import {randomUUID} from "node:crypto";
import {mkdir} from "node:fs/promises";
import {join,resolve} from "node:path";
import {expect,test,type Page} from "@playwright/test";
import {postgresPool} from "../../src/db/postgres.js";
import {withWorldTransaction} from "../../src/db/transaction.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,rivalManagerId,promotionId,rivalPromotionId,seedMilestone8World}
 from "../fixtures/milestone8-local-world.js";
import {closePressFixtureWeek,firstPressSubjects} from "../fixtures/promoter-press.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Requires migrated disposable PostgreSQL.");

test("signed owners choose exact public words and see the same certified promoter exchange",async({page,browser},info)=>{
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const world="mpr6-signed-"+randomUUID();
 const db=postgresPool(database);
 await seedMilestone8World(db.pool,world,{companies:4,secondManager:true});
 await withWorldTransaction(db.pool,tx=>tx.query(
  "UPDATE ppw_promotions SET ai_risk_tolerance=90 WHERE world_id=$1 AND promotion_id='rival-3'",[world]));
 await closePressFixtureWeek(db.pool,world,1,firstPressSubjects);
 const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),database,world);
 const second=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:844},
  isMobile:true,hasTouch:true,reducedMotion:"reduce"});
 const guest=await second.newPage();
 const file=async(name:string)=>{
  const dir=process.env.PPW_M8_EVIDENCE;
  if(!dir)return info.outputPath(name+".png");
  await mkdir(dir,{recursive:true});
  return join(dir,name+".png");
 };
 const quote=(p:Page)=>p.locator("[data-promoter-statement] blockquote").first();
 const pending=(p:Page)=>p.locator(".ppw-promoter-pending");
 async function signIn(p:Page,id:string){
  await p.goto(host.origin+"/#/home");
  await p.getByLabel("Player ID",{exact:true}).fill(id);
  await p.getByLabel("Private access code",{exact:true}).fill(accessCode);
  await p.getByRole("button",{name:"Sign in",exact:true}).click();
  await expect(p.locator(".ppw-shell-brand strong")).toBeVisible();
 }
 async function news(p:Page){
  if(p.url()===host.origin+"/#/news")await p.reload();
  else await p.goto(host.origin+"/#/news");
  await expect(quote(p)).toBeVisible();
 }
 async function signedCard(p:Page,promotion:string,showId:string,personIds:string[]){
  const session=await (await p.request.get(host.origin+"/api/session")).json();
  const call=async(method:string,fields:Record<string,unknown>={})=>
   (await p.request.post(host.origin+"/api/card",{headers:{origin:host.origin,"x-ppw-csrf":session.csrfToken},
    data:{method,worldId:world,promotionId:promotion,showId,...fields}})).json();
  const loaded=await call("load");
  const sides=personIds.map((personId,i)=>({sideId:i===0?"A":"B",participants:[{personId,contractId:"deal-"+personId}]}));
  const saved=await call("save",{requestId:"save-"+showId,expectedRevision:loaded.worldRevision,
   matches:[{slotId:"opener",payload:{matchType:"SINGLES",family:"INDIVIDUAL",sides,
    participants:sides.flatMap(s=>s.participants),scriptedWinnerSide:"B",plannedFinish:"CLEAN_PIN",
    intent:"COMPETITIVE",plannedLengthMinutes:14}}],segments:[],runningOrder:["opener"]});
  expect(saved,saved.error).toMatchObject({status:"APPLIED"});
  const ready=await call("ready",{requestId:"ready-"+showId,expectedRevision:saved.revision,confirmReadyToRun:true});
  expect(ready,ready.error).toMatchObject({status:"APPLIED"});
 }
 try{
  await signIn(page,managerId);
  await signIn(guest,rivalManagerId);
  await page.goto(host.origin+"/#/industry");
  const worldMenu=page.getByRole("navigation",{name:"World workspaces"});
  await expect(worldMenu.locator(":scope > *")).toHaveCount(6);
  await expect(worldMenu.getByRole("button",{name:"Promoter Relations",exact:true})).toBeVisible();
  for(const width of [320,390,430]){
   await page.setViewportSize({width,height:844});
   expect(await worldMenu.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
   const sizes=await worldMenu.locator(":scope > *").evaluateAll(elements=>elements.map(el=>Math.round(el.getBoundingClientRect().width)));
   expect(Math.max(...sizes)-Math.min(...sizes)).toBeLessThanOrEqual(1);
  }
  await news(page);
  await news(guest);
  await expect(worldMenu.locator(":scope > *")).toHaveCount(6);
  await expect(worldMenu.getByRole("button",{name:"Promoter Relations",exact:true})).toBeVisible();
  await expect(page.getByRole("navigation",{name:"News desks"}).getByRole("button")).toHaveCount(2);
  await expect(page.getByRole("button",{name:"Make a media play",exact:true})).toHaveCount(0);
  const counts=()=>host.samples.filter(sample=>sample.path==="/api/card").length;
  const before=counts();
  const firstPost=page.locator("[data-promoter-statement]").first();
  await expect(firstPost).toContainText("owner");
  const firstThread=firstPost.locator("xpath=..").getByText("🔥 HOT TAG · Read the reactions",{exact:true});
  await firstThread.click();
  await expect(page.locator(".ppw-hot-tag-promoter").first()).toContainText(await quote(page).innerText());
  expect(counts()).toBe(before);

  // Opening previews and closing one without confirming writes nothing.
  const bReply=guest.getByRole("button",{name:"Reply publicly",exact:true}).first();
  await bReply.click();
  await guest.getByRole("dialog").getByRole("button",{name:"Close",exact:true}).click();
  await expect(pending(guest)).toHaveCount(0);
  expect(counts()).toBe(before);
  await page.getByRole("button",{name:"Comment on Atlas Wrestling",exact:true}).first().click();
  await bReply.click();
  const aDialog=page.getByRole("dialog"),bDialog=guest.getByRole("dialog");
  const aOption=aDialog.getByRole("button",{name:/^Dry /});
  const bOption=bDialog.getByRole("button",{name:/^Confident /});
  const aText=await aOption.locator("span").innerText(),bText=await bOption.locator("span").innerText();
  await expect(aDialog.getByRole("button",{name:"Confirm statement"})).toBeDisabled();
  await aOption.click();
  await bDialog.locator(".ppw-choice-options button").last().tap();
  await bOption.press("Enter");
  await expect(bDialog.locator("[aria-pressed=true]")).toHaveCount(1);
  await expect(bDialog.locator(".ppw-promoter-preview")).toHaveText(bText);
  await expect(bOption).toHaveCSS("background-color","rgb(16, 70, 93)");
  await expect(bDialog.locator(".ppw-choice-options button").last()).toHaveAttribute("aria-pressed","false");
  await bOption.click();
  for(const width of [320,390,430,1280]){
   await page.setViewportSize({width,height:width===1280?900:844});
   await page.evaluate(async()=>{await document.fonts.ready;});
   expect(await aDialog.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
   await expect(aDialog.locator(".ppw-promoter-preview")).toHaveText(aText);
   await expect(aDialog.getByRole("button",{name:"Close",exact:true})).toHaveCSS("white-space","nowrap");
   await page.screenshot({path:await file("promoter-choices-"+width),animations:"disabled"});
   await guest.setViewportSize({width,height:844});
   await guest.screenshot({path:await file("reply-"+width),animations:"disabled"});
  }
  await page.setViewportSize({width:390,height:844});
  await guest.setViewportSize({width:390,height:844});
  const beforeWrites=host.samples.length;
  await Promise.all([aDialog.getByRole("button",{name:"Confirm statement"}).click(),
   bDialog.getByRole("button",{name:"Confirm statement"}).click()]);
  await expect(pending(page)).toContainText(aText);
  await expect(pending(guest)).toContainText(bText);
  const confirmations=host.samples.slice(beforeWrites).filter(sample=>sample.path==="/api/card");
  expect(confirmations).toHaveLength(2);
  expect(confirmations.every(sample=>sample.sqlStatements<=10&&sample.sqlChangedRows===3)).toBe(true);
  await expect(guest.getByText(aText,{exact:true})).toHaveCount(0);
  await expect(page.getByText(bText,{exact:true})).toHaveCount(0);
  await page.reload();
  await expect(pending(page)).toContainText(aText);
  await pending(page).screenshot({path:await file("promoter-pending-390"),animations:"disabled"});

  // Use the fully signed booking entry points and the disposable operator's
  // normal pipeline for the edition that publishes both selected statements.
  await signedCard(page,promotionId,"tv-2",["alex-shelley","chris-sabin"]);
  await signedCard(page,promotionId,"the-lottery",["samoa-joe","will-ospreay"]);
  await signedCard(guest,rivalPromotionId,"atlas-2",["talent-1-0","talent-1-1"]);
  const [beforeAdvance]=await withWorldTransaction(db.pool,tx=>tx.query(
   "SELECT week,phase FROM ppw_worlds WHERE world_id=$1",[world]));
  expect(beforeAdvance).toEqual({week:2,phase:"OPEN"});
  await page.goto(host.origin+"/#/admin");
  await page.getByRole("button",{name:"Advance Week",exact:true}).click();
  await page.getByRole("dialog",{name:"Advance the shared World?"}).getByRole("button",{name:"Advance Week",exact:true}).click();
  await expect.poll(()=>withWorldTransaction(db.pool,async tx=>(await tx.query<{week:number;phase:string}>(
   "SELECT week,phase FROM ppw_worlds WHERE world_id=$1",[world]))[0])).toMatchObject({week:3,phase:"OPEN"});
  await news(page);
  await news(guest);
  const publishedA=page.locator("[data-promoter-statement]").filter({hasText:aText}).first();
  const publishedB=guest.locator("[data-promoter-statement]").filter({hasText:bText}).first();
  await expect(publishedA).toBeVisible();
  await expect(publishedB).toBeVisible();
  await expect(publishedA.locator("blockquote").first()).toHaveText(aText);
  await expect(publishedB.locator("blockquote").first()).toHaveText(bText);
  await expect(page.locator("[data-promoter-statement]").filter({hasText:bText}).first()).toBeVisible();
  await expect(guest.locator("[data-promoter-statement]").filter({hasText:aText}).first()).toBeVisible();
  await publishedA.screenshot({path:await file("promoter-published-390"),animations:"disabled"});
  await guest.locator("[data-promoter-statement]").filter({hasText:aText}).first().getByRole("button",{name:"Reply publicly"}).click();
  const reply=guest.getByRole("dialog", {name:"Reply to Jamie Mercer"});
  await expect(reply).toContainText(aText);
  const option=reply.getByRole("button",{name:/^Competitive /});
  const replyText=await option.locator("span").innerText();
  await option.click();
  await reply.getByRole("button",{name:"Confirm statement"}).click();
  await expect(pending(guest)).toContainText(replyText);
  await closePressFixtureWeek(db.pool,world,3,[]);
  await news(page);
  await news(guest);
  const humanReply=page.locator("[data-promoter-statement]").filter({hasText:replyText}).first();
  await expect(humanReply).toContainText("Charlie King");
  const parent=humanReply.getByText("In reply to Jamie Mercer",{exact:true});
  const bounds=await parent.boundingBox();
  expect(bounds?.width).toBeGreaterThanOrEqual(44);
  expect(bounds?.height).toBeGreaterThanOrEqual(44);
  await parent.click();
  await expect(humanReply.locator("details blockquote")).toHaveText(aText);
  await humanReply.screenshot({path:await file("promoter-thread-390"),animations:"disabled"});
  expect(host.providerRequests).toBe(0);
  expect(host.samples.every(s=>s.status<500)).toBe(true);
  const session=await (await guest.request.get(host.origin+"/api/session")).json();
  const editionReads=[];
  for(let i=0;i<2;i++){
   const response=await guest.request.post(host.origin+"/api/card",{
    headers:{origin:host.origin,"x-ppw-csrf":session.csrfToken},
    data:{method:"industryNews",worldId:world,promotionId:rivalPromotionId,showId:""},
   });
   expect(response.ok()).toBeTruthy();
   editionReads.push(host.samples.at(-1));
  }
  expect(editionReads.every(read=>read?.sqlStatements===5&&read.sqlChangedRows===0)).toBe(true);
  console.log("Signed MPR6 workload "+JSON.stringify({confirmations,editionReads,providerRequests:host.providerRequests}));
 }finally{
  await second.close();
  await host.close();
  await db.close();
 }
});
