import {randomUUID} from "node:crypto";
import {mkdir} from "node:fs/promises";
import {resolve} from "node:path";
import {expect,test} from "@playwright/test";
import {postgresPool} from "../../src/db/postgres.js";
import {bookingHistoryState} from "../../src/web/host-navigation.js";
import {seedFidelityWorld} from "../fixtures/mpr81-world.js";
import {saveComparisonCard} from "../fixtures/mpr81-card.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId} from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Use migrated disposable PostgreSQL.");
test("authenticated desk transitions, stable renders and linked moves",async({page,browserName},info)=>{
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const worldId="visual-"+randomUUID(),db=postgresPool(database);
 await seedFidelityWorld(db.pool,worldId);
 const host=await startMilestone8Host(resolve("."),database,worldId);
 const directory=process.env.PPW_M8_EVIDENCE??info.outputPath("screens");
 const button=(name:string)=>page.getByRole("button",{name,exact:true}).first();
 const go=async(route:string)=>{await page.goto(host.origin+"/#/"+route);};
 const writes:string[]=[];
 page.on("request",request=>{
  if(request.url().endsWith("/api/card")){
   const name=request.postDataJSON().method;
   if(["ready","save","setStaffContinuity","planShow"].includes(name))writes.push(name);
  }
 });
 try{
  await mkdir(directory,{recursive:true});
  await page.emulateMedia({reducedMotion:"reduce"});
  await go("home");
  await page.getByLabel("Player ID").fill(managerId);
  await page.getByLabel("Private access code").fill(accessCode);
  await button("Sign in").click();
  await expect(page.getByRole("navigation",{name:"Promotion navigation"})).toBeVisible();
  const frame=async(name:string)=>{
   await page.evaluate(async()=>{await document.fonts.ready;});
   const width=page.viewportSize()!.width;
   expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),name+" "+width).toBeLessThanOrEqual(1);
   return page.screenshot({animations:"disabled",path:resolve(directory,name+"-"+width+".png")});
  };
  const sizes=[320,390,430,1280];
  await go("roster");
  await page.locator(".ppw-directory-list .ppw-wrestler-card").filter({hasText:"Samoa Joe"}).first().click();
  const dossier=page.getByRole("dialog",{name:"Wrestler dossier"});
  for(const width of sizes){
   await page.setViewportSize({width,height:844});
   let previous:Buffer|undefined;
   for(const tab of ["Overview","Career","Character","Contract"]){
    await dossier.locator(".ppw-profile-tab").filter({hasText:tab}).click();
    const shot=await frame("dossier-"+tab);
    if(previous)expect(shot.equals(previous),"Tab content must change").toBe(false);
    previous=shot;
   }
   await expect(dossier).toContainText("Samoa Joe");
  }
  await go("backstage");
  for(const tab of ["Inbox","People","Promises","Locker Room"]){
   await button(tab).click();
   await expect(button(tab)).toHaveAttribute("aria-pressed","true");
   if(tab==="Locker Room")await expect(page.locator(".ppw-backstage-locker")).toContainText("Trust 78");
   for(const width of sizes){
    await page.setViewportSize({width,height:844});await frame("backstage-"+tab);
    const clipped=await page.locator(".ppw-backstage-tabs button:visible").evaluateAll(nodes=>
     nodes.filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.textContent));
    expect(clipped,"Backstage tabs fit at "+width).toEqual([]);
   }
  }
  await go("career");
  await expect(page.locator(".ppw-project-card")).toHaveCount(2);
  for(const width of sizes){
   await page.setViewportSize({width,height:844});await frame("projects");
   const status=page.locator(".ppw-project-card b").first();
   await expect(status).toHaveText("Active");
   expect((await status.boundingBox())!.height).toBeLessThan(22);
  }
  await button("Developmental Dojo").click();
  await expect(page.locator(".ppw-dojo-place")).toHaveCount(1);
  await page.getByRole("button",{name:/^Enrol a prospect ·/}).click();
  await page.getByRole("dialog").getByRole("button",{name:"Prospect 2"}).click();
  await button("Enrol prospect").click();
  await expect(page.locator(".ppw-dojo-place")).toHaveCount(2);
  await page.reload();
  await button("Developmental Dojo").click();
  await expect(page.locator(".ppw-dojo-place")).toHaveCount(2);
  for(const width of sizes){await page.setViewportSize({width,height:844});await frame("training");}
  await page.setViewportSize({width:390,height:844});
  await saveComparisonCard(page,host.origin,worldId);
  const openCard=async()=>{
   await page.evaluate(state=>history.pushState(state,"","#/card"),bookingHistoryState(worldId,promotionId,"tv-1"));
   await page.reload();await expect(button("Skeletons")).toBeVisible();
  };
  await openCard();
  await button("Ask Brick").click();
  await button("Ongoing delegation").click();
  await expect(page.getByText("Show cover and delegation")).toBeVisible();
  await openCard();
  await button("Plan").click();
  await expect(page.getByText("Production board",{exact:true}).first()).toBeVisible();
  await openCard();
  await page.locator(".ppw-booking-continue button").first().click();
  await expect(page.getByRole("dialog").last()).toContainText("Samoa Joe vs Will Ospreay");
  await button("Cancel").click();
  const rows=page.locator("[data-booking-slot-id]");
  const order=async()=>rows.evaluateAll(nodes=>nodes.map(el=>el.getAttribute("data-booking-slot-id")));
  const original=["speech","opener","fallout"],moved=["opener","fallout","speech"];
  await expect.poll(order).toEqual(original);
  for(const width of sizes){
   await page.setViewportSize({width,height:844});
   await rows.nth(1).evaluate(e=>e.scrollIntoView({block:"center"}));
   await frame("running-order");
   const grip=rows.first().locator(".ppw-card-grip");
   const rect=(await grip.boundingBox())!;
   expect(Math.min(rect.height,rect.width)).toBeGreaterThanOrEqual(44);
   const ticket=rows.first();
   const first=await ticket.screenshot({animations:"disabled"});
   const second=await ticket.screenshot({animations:"disabled"});
   expect(first.equals(second),"Identical running-order ticket after layout settles").toBe(true);
   expect((await ticket.boundingBox())!.height).toBeLessThan(166);
  }
  await page.setViewportSize({width:390,height:844});
  const drag=async(touch:boolean)=>{
   await rows.nth(1).evaluate(e=>e.scrollIntoView({block:"center"}));
   const start=(await rows.first().locator(".ppw-card-grip").boundingBox())!;
   const end=(await rows.nth(1).boundingBox())!;
   const x=start.x+20,y=start.y+20,to=end.y+end.height/2;
   if(touch){
    const session=await page.context().newCDPSession(page);
    for(const type of ["touchStart","touchMove","touchEnd"] as const)
     await session.send("Input.dispatchTouchEvent",{type,touchPoints:type==="touchEnd"?[]:[{x,y:type==="touchStart"?y:to}]});
    await session.detach();
   }else{
    await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,to,{steps:8});await page.mouse.up();
   }
   await expect.poll(order).toEqual(moved);
  };
  await drag(false);
  await rows.first().locator(".ppw-card-grip").press("ArrowDown");
  await expect.poll(order).toEqual(original);
  if(browserName==="chromium")await drag(true);
  else await button("Move angle in slot 1 later").tap();
  await expect.poll(order).toEqual(moved);
  await button("Review card").click();
  expect(writes).toEqual([]);
  await button("Save draft").click();
  await expect(page.locator(".ppw-card-status-line")).toContainText("Card saved");
  await page.reload();
  await expect.poll(order).toEqual(moved);
  expect(writes).toEqual(["save"]);
  await button("+ Add match").click();
  await expect(button("Next · Creative")).toBeDisabled();
  await button("Cancel").click();
  await expect.poll(order).toEqual(moved);
  expect(host.providerRequests).toBe(0);
 }finally{await host.close();await db.close();}
});
