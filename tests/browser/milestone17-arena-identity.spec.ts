import {randomUUID} from "node:crypto";
import {mkdir} from "node:fs/promises";
import {resolve} from "node:path";
import {expect,test,type Page} from "@playwright/test";
import {postgresPool} from "../../src/db/postgres.js";
import {withWorldTransaction} from "../../src/db/transaction.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId,rivalManagerId,
 rivalPromotionId,seedMilestone8World} from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Use migrated disposable PostgreSQL.");
test("signed arena identities stay independent through booking",async({page,browser})=>{
 const worldId="arena-signed-"+randomUUID();
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const db=postgresPool(database);
 const art=process.env.PPW_M8_EVIDENCE;
 try{
  await seedMilestone8World(db.pool,worldId,{companies:3,secondManager:true,commercial:true});
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`UPDATE ppw_venues SET capacity=CASE venue_id WHEN 'arena-0' THEN 450
    WHEN 'arena-1' THEN 8000 ELSE 58000 END WHERE world_id=$1`,[worldId]);
  });
  const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),database,worldId);
  const second=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:844}});
  try{
   const login=async(tab:Page,player:string)=>{
    await tab.goto(host.origin+"/#/home");
    await tab.getByLabel("Player ID").fill(player);
    await tab.getByLabel("Private access code").fill(accessCode);
    await tab.getByRole("button",{name:"Sign in",exact:true}).click();
    await expect(tab.locator(".ppw-shell-brand strong")).toContainText("Wrestling");
    const session=await (await tab.request.get(host.origin+"/api/session")).json();
    return {origin:host.origin,"x-ppw-csrf":session.csrfToken};
   };
   const headers=await login(page,managerId);
   const editor=page.locator(".ppw-arena-editor");
   await page.goto(host.origin+"/#/business-standing");
   await page.getByRole("tab",{name:"Identity",exact:true}).click();
   const stage=editor.getByLabel("Entrance stage");
   await stage.selectOption({label:"Emerald Green"});
   await editor.getByLabel("Mat styling").selectOption({label:"Boxed initials"});
   await editor.getByRole("button",{name:"Save appearance"}).click();
   await expect(editor.getByText("Appearance saved")).toBeVisible();
   const stageView=page.locator(".ppw-arena-screen");
   async function check(label:string,selector:string){
    const block=page.locator(selector);
    await block.scrollIntoViewIfNeeded();
    await expect(stageView.locator("canvas")).toBeVisible();
    await expect(stageView).toHaveAttribute("aria-busy","false");
    for(const width of [320,390,430,1280]){
     await page.setViewportSize({width,height:844});
     expect(await page.locator("body").evaluate(b=>b.scrollWidth)).toBeLessThanOrEqual(width);
     if(art){
      await mkdir(art,{recursive:true});
      // Taller capture leaves the fixed game header and tab bar outside the component.
      await page.setViewportSize({width,height:1460});
      await block.evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
      await block.screenshot({path:resolve(art,label+"-"+width+".png"),animations:"disabled"});
     }
    }
    await page.setViewportSize({width:390,height:844});
   }
   await check("arena-identity",".ppw-arena-editor");
   const rival=await second.newPage();
   const rivalHeaders=await login(rival,rivalManagerId);
   const request=async(id:string,style:unknown)=>{
    const expectedRevision=await withWorldTransaction(db.pool,async tx=>Number((await tx.query<{revision:string}>(
     "SELECT revision FROM ppw_worlds WHERE world_id=$1",[worldId]))[0]!.revision));
    return rival.request.post(host.origin+"/api/card",{headers:rivalHeaders,data:{
     worldId,promotionId:id,method:"setArenaStyle",style,expectedRevision,requestId:randomUUID()}});
   };
   const custom={color:1,ropes:1,lights:3,stage:1,eventApron:true,mat:1};
   expect((await request(promotionId,custom)).status()).toBe(400);
   expect((await request(rivalPromotionId,{...custom,mat:3})).status()).toBe(400);
   expect(await (await request(rivalPromotionId,custom)).json()).toMatchObject({status:"APPLIED"});
   const current=await page.request.post(host.origin+"/api/card",{headers,data:{worldId,promotionId,method:"planner"}});
   expect(await current.json()).toMatchObject({arenaStyle:{stage:2,mat:2}});
   await page.reload();
   await page.getByRole("tab",{name:"Identity",exact:true}).click();
   await expect(stage).toHaveValue("Emerald Green");
   await page.goto(host.origin+"/#/planner");
   await page.getByRole("button",{name:"Change venue / date"}).first().click();
   for(const [id,production] of [["arena-0","LEAN"],["arena-1","STANDARD"],["arena-2","PREMIUM"]] as const){
    await page.getByLabel("Show venue").selectOption(id);
    await page.getByLabel("Show production").selectOption(production);
    await check("venue-"+production,".ppw-arena-preview");
    await expect(stageView.locator("canvas")).toHaveAttribute("aria-label",new RegExp("Crown Wrestling.*Ascension.*"+production));
    await expect(page.locator(".ppw-arena-preview")).toContainText("projected attendance");
   }
   await page.locator(".ppw-arena-preview").getByRole("button",{name:"Hardcam"}).click();
   await check("hardcam",".ppw-arena-preview");
   expect(host.providerRequests).toBe(0);
  }finally{await second.close();await host.close();}
 }finally{await db.close();}
});
