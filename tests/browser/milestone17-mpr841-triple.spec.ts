import {randomUUID} from "node:crypto";
import {resolve} from "node:path";
import {expect,test} from "@playwright/test";
import {postgresPool} from "../../src/db/postgres.js";
import {bookingHistoryState} from "../../src/web/host-navigation.js";
import {seedFidelityWorld} from "../fixtures/mpr81-world.js";

import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId} from "../fixtures/milestone8-local-world.js";
test.skip(!process.env.PPW_M8_DATABASE_URL,"Disposable PostgreSQL only");
test("signed three-way psychology survives a card edit",async({page},info)=>{
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const worldId="phone-"+randomUUID(),db=postgresPool(database);
 await seedFidelityWorld(db.pool,worldId);
 const host=await startMilestone8Host(resolve("."),database,worldId);
 const go=async(route:string)=>page.goto(host.origin+"/#/"+route);
 const capture=async(name:string,selector:string)=>{
  const node=page.locator(selector).first();
  await expect(node).toBeVisible();
  for(const width of [320,390,430]){
   await page.setViewportSize({width,height:844});
   await page.evaluate(async()=>{await document.fonts.ready});
   await node.evaluate(n=>n.scrollIntoView({block:"start"}));
   await page.screenshot({animations:"disabled",path:resolve(process.env.PPW_M8_EVIDENCE??info.outputPath("screens"),name+"-"+width+".png")});
   expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),name).toBeLessThanOrEqual(1);
  }
 };
 const card=async(id:string)=>{
  await page.evaluate(state=>history.pushState(state,"","#/card"),bookingHistoryState(worldId,promotionId,id));
  await page.reload();
  await expect(page.locator(".ppw-card-show-identity")).toBeVisible();
 };
 try{
  await page.emulateMedia({reducedMotion:"reduce"});
  await go("home");
  await page.getByLabel("Player ID").fill(managerId);
  await page.getByLabel("Private access code").fill(accessCode);
  await page.getByRole("button",{name:"Sign in",exact:true}).click();
  await expect(page.locator(".ppw-home-priorities")).toBeVisible();
  const btn=(name:string)=>page.getByRole("button",{name,exact:true});
  const headers={origin:host.origin,"x-ppw-csrf":(await (await page.request.get(host.origin+"/api/session")).json()).csrfToken};
  const rpc=async(method:string,fields:Record<string,unknown>={})=>{
   const response=await page.request.post(host.origin+"/api/card",{headers,data:{worldId,promotionId,showId:"tv-1",method,...fields}});
   expect(response.status(),method).toBe(200);
   return response.json();
  };
  const participants=["aj-styles","kurt-angle","will-ospreay"].map(personId=>({personId,contractId:"deal-"+personId}));
  const saved=await rpc("save",{requestId:randomUUID(),expectedRevision:(await rpc("load")).worldRevision,
   runningOrder:["three"],segments:[],matches:[{slotId:"three",payload:{family:"INDIVIDUAL",matchType:"SINGLES",
    participants,sides:participants.map((p,i)=>({sideId:"ABC"[i],participants:[p]})),
    scriptedWinnerSide:"C",plannedFinish:"CLEAN_PIN",plannedLengthMinutes:20,intent:"COMPETITIVE"}}]});
  expect(saved.status,JSON.stringify(saved)).toBe("APPLIED");
  const edit=async()=>{
   await card("tv-1");
   await page.locator(".ppw-match-card .ppw-expand").first().click();
   await page.getByRole("button",{name:/3\s*Psychology/}).click();
  };
  await edit();
  await capture("three",".ppw-booking-psychology");
  await page.getByRole("button",{name:/^Pacing ·/}).click();
  await page.getByRole("button",{name:"Car Crash",exact:true}).click();
  await page.getByRole("button",{name:/^Directive ·/}).click();
  await page.getByRole("button",{name:"Escalating exchanges",exact:true}).click();
  await btn("Complete match").click();
  await btn("Save changes").click();
  await expect(page.getByText("Show card saved",{exact:true})).toBeVisible();
  await edit();
  await expect(btn("Directive · Escalating exchanges")).toBeVisible();
  await expect(btn("Pacing · Car Crash")).toBeVisible();
  await capture("saved",".ppw-booking-psychology");
  await btn("Complete match").click();
  const draft=await rpc("load");
  expect(draft.slots[0].payload).toMatchObject({tempo:"CAR_CRASH",directive:"TECHNICAL_SHOWCASE",scriptedWinnerSide:"C",plannedFinish:"CLEAN_PIN"});
  const ready=await rpc("ready",{requestId:randomUUID(),expectedRevision:draft.worldRevision,confirmReadyToRun:true});
  expect(ready.status,JSON.stringify(ready)).toBe("APPLIED");
  expect(host.providerRequests).toBe(0);
 }finally{await host.close();await db.close();}
});
