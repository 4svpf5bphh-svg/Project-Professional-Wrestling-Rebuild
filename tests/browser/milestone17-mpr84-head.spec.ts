import {randomUUID} from "node:crypto";
import {resolve} from "node:path";
import {expect,test} from "@playwright/test";
import {postgresPool} from "../../src/db/postgres.js";
import {withWorldTransaction} from "../../src/db/transaction.js";
import {bookingHistoryState} from "../../src/web/host-navigation.js";
import {seedFidelityWorld} from "../fixtures/mpr81-world.js";

import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId} from "../fixtures/milestone8-local-world.js";
test.skip(!process.env.PPW_M8_DATABASE_URL,"Disposable PostgreSQL only");
test("signed Head Booker · preview, edit, discard, confirm and revoke",async({page},info)=>{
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
  const edit=await rpc("load");
  const input={expectedRevision:edit.worldRevision,requestId:randomUUID()};
  const preview=await rpc("previewHeadBooker",input);
  console.log("preview",host.samples.at(-1),preview.reason,preview.minutes,preview.target);
  expect(preview.matches.length).toBeGreaterThan(1);
  expect(host.samples.at(-1)?.sqlChangedRows).toBe(0);
  expect(await rpc("previewHeadBooker",input)).toEqual(preview);
  expect((await rpc("previewHeadBooker",{...input,expectedRevision:input.expectedRevision+1})).reason).toMatch(/Reload/);
  expect((await rpc("previewHeadBooker",{...input,promotionId:"promotion-010",showId:"atlas-1"})).reason).toMatch(/permission/);
  expect((await rpc("load")).slots).toHaveLength(0);
  const longTitle="Crown International Heavyweight Championship of the Pacific Northwest";
  await withWorldTransaction(db.pool,tx=>tx.query("UPDATE ppw_championships SET name=$2 WHERE world_id=$1 AND championship_id='crown-world'",[worldId,longTitle]));
  const premium=await rpc("previewHeadBooker",{...input,showId:"the-lottery"});
  expect(premium.matches.some((m:{payload:{championshipId?:string}})=>m.payload.championshipId==="crown-world")).toBe(true);
  await card("the-lottery");await btn("Delegate").click();
  await capture("delegate",".ppw-card-creative");
  await btn("Let AI book this show").click();
  await expect(btn("Discard AI draft")).toBeVisible();
  await capture("ppv-draft","[data-booking-slot-id]");
  const title=page.locator("[data-booking-slot-id] details").filter({hasText:longTitle}).first();
  await title.locator("summary").click();
  await expect(title.getByText(longTitle,{exact:false})).toBeVisible();
  await capture("title-expanded","[data-booking-slot-id] details[open]");
  await btn("Discard AI draft").click();
  await btn("Discard edits").click();
  await expect(btn("Delegate")).toBeEnabled();
  expect((await rpc("load",{showId:"the-lottery"})).slots).toHaveLength(0);
  await card("tv-1");
  await btn("Delegate").click();
  await btn("Let AI book this show").click();
  await expect(btn("Discard AI draft")).toBeVisible();
  await capture("tv-draft","[data-booking-slot-id]");
  const slots=page.locator("[data-booking-slot-id]");
  const first=await slots.first().getAttribute("data-booking-slot-id");
  await page.locator(".ppw-card-grip").first().press("ArrowDown");
  expect(await slots.nth(1).getAttribute("data-booking-slot-id")).toBe(first);
  await slots.nth(1).locator('[data-move="earlier"]').click();
  await slots.first().locator('[data-move="later"]').click();
  await page.locator(".ppw-save-buttons .ppw-primary").click();
  await expect(btn("Confirm show")).toBeVisible();
  expect((await rpc("load")).slots[1].slotId).toBe(first);
  const retry=async()=>rpc("previewHeadBooker",{...input,expectedRevision:(await rpc("load")).worldRevision});
  expect((await retry()).reason).toMatch(/empty/);
  await btn("Confirm show").click();
  await expect(btn("Confirmed")).toBeVisible();
  expect((await retry()).reason).toMatch(/empty/);
  await btn("Delegate").click();
  await expect(btn("Let AI book this show")).toBeDisabled();
  await btn("Ongoing delegation").click();
  const toggle=page.getByRole("checkbox",{name:/AI Head Booker/});
  const storyScope=page.getByRole("checkbox",{name:/Let the Head Booker manage programmes/});
  await expect(toggle).not.toBeChecked();
  await expect(storyScope).toBeDisabled();
  for(const active of [true,false]){
   await toggle.setChecked(active);
   if(active)await storyScope.check();
   else await expect(storyScope).not.toBeChecked();
   await btn("Save staff instructions").click();
   await expect(page.getByText("Staff instructions saved.",{exact:true})).toBeVisible();
   const [policy]=await withWorldTransaction(db.pool,tx=>tx.query("SELECT ai_head_booker,ai_head_booker_programmes FROM ppw_promotion_controls WHERE world_id=$1 AND promotion_id=$2",[worldId,promotionId]));
   expect(policy?.ai_head_booker).toBe(active);
   expect(policy?.ai_head_booker_programmes).toBe(active);
   if(active)await capture("ongoing",".ppw-staff-panel:has(input[type=checkbox])");
  }
  expect(host.providerRequests).toBe(0);
 }finally{await host.close();await db.close()}
});

test("signed Head Booker omits a wrestler after an agreed rest discussion",async({page})=>{
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const worldId="phone-rest-"+randomUUID(),db=postgresPool(database);
 await seedFidelityWorld(db.pool,worldId);
 await withWorldTransaction(db.pool,tx=>tx.query(`
  UPDATE ppw_people p SET fatigue=48,career_stage='VETERAN'
  WHERE p.world_id=$1 AND EXISTS(SELECT FROM ppw_contracts c
   WHERE (c.world_id,c.person_id)=(p.world_id,p.person_id) AND c.promotion_id=$2)
 `,[worldId,promotionId]));
 const host=await startMilestone8Host(resolve("."),database,worldId);
 try{
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto(host.origin+"/#/home");
  await page.getByLabel("Player ID").fill(managerId);
  await page.getByLabel("Private access code").fill(accessCode);
  await page.getByRole("button",{name:"Sign in",exact:true}).click();
  await expect(page.locator(".ppw-home-priorities")).toBeVisible();
  const session=await (await page.request.get(host.origin+"/api/session")).json();
  const headers={origin:host.origin,"x-ppw-csrf":session.csrfToken};
  const rpc=async(method:string,fields:Record<string,unknown>={})=>{
   const response=await page.request.post(host.origin+"/api/card",{
    headers,data:{worldId,promotionId,showId:"tv-1",method,...fields},
   });
   expect(response.status(),method).toBe(200);
   return response.json();
  };
  const {worldRevision}=await rpc("load");
  const cast=(preview:{matches:{payload:{participants:{personId:string}[]}}[]})=>
   preview.matches.flatMap(match=>match.payload.participants.map(person=>person.personId));
  const initial=await rpc("previewHeadBooker",{requestId:randomUUID(),expectedRevision:worldRevision});
  const [wrestler]=cast(initial);
  expect(wrestler).toBeTruthy();
  const command={requestId:randomUUID(),expectedRevision:worldRevision,personId:wrestler,weeks:2};
  const rest=await rpc("backstageRest",command);
  expect(rest).toMatchObject({status:"APPLIED",result:{agreed:true,decision:"AGREE_REST",dueWeekIndex:2}});
  expect(await rpc("backstageRest",command)).toMatchObject({status:"REPLAYED",result:rest.result});
  const next=await rpc("previewHeadBooker",{requestId:randomUUID(),expectedRevision:rest.revision});
  expect(cast(next).length).toBeGreaterThan(0);
  expect(cast(next)).not.toContain(wrestler);
  expect(host.providerRequests).toBe(0);
 }finally{await host.close();await db.close();}
});
