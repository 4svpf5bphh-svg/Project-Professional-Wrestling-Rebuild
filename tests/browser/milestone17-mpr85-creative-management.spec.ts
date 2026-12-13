import {randomUUID} from "node:crypto";
import {mkdir} from "node:fs/promises";
import {join,resolve} from "node:path";
import {expect,test} from "@playwright/test";
import {postgresPool} from "../../src/db/postgres.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,seedMilestone8World}
 from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Requires disposable signed PostgreSQL.");

test("signed Contract Desk saves and clears a specific expiry instruction on phones",async({page})=>{
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const worldId="mpr85-renewals-"+randomUUID();
 const db=postgresPool(database);
 try{
  await seedMilestone8World(db.pool,worldId);
  const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),database,worldId);
  try{
   await page.goto(host.origin+"/#/contracts/expiring");
   await page.getByRole("textbox",{name:"Player ID"}).fill(managerId);
   await page.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
   await page.getByRole("button",{name:"Sign in",exact:true}).click();
   await expect(page.locator(".ppw-shell-brand strong")).toHaveText("Crown Wrestling");
   await page.goto(host.origin+"/#/contracts/expiring");
   const card=page.locator('[data-contract-id="deal-cody-rhodes"]');
   const evidence=process.env.PPW_M8_EVIDENCE;
   if(evidence)await mkdir(evidence,{recursive:true});
   const baseline=process.env.PPW_M8_BASELINE==="1";
   const capture=async(state:string,width:number)=>{
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
    if(evidence){
     const position=state==="veto"?card.getByRole("button",{name:"Clear expiry instruction"}):
      card.locator(":scope > summary");
     await position.evaluate(node=>node.scrollIntoView({block:"center"}));
     await page.screenshot({path:join(evidence,"renewals-"+state+"-"+width+".png"),animations:"disabled"});
    }
   };
   for(const width of [320,390,430]){
    await page.setViewportSize({width,height:844});
    await expect(card.locator(":scope > summary")).toContainText("Cody Rhodes");
    if(await card.getAttribute("open")===null)await card.locator(":scope > summary").click();
    await capture("open",width);
    if(baseline)continue;
    const button=card.getByRole("button",{name:"Do not renew",exact:true});
    await button.click();
    await expect(card.locator(":scope > summary")).toContainText("DO NOT RENEW");
    await expect(card.getByText(/This deal ends after Year 1, Week 4/)).toBeVisible();
    await expect(card.getByRole("button",{name:"Offer same-terms renewal"})).toHaveCount(0);
    await capture("veto",width);
    await page.reload();
    await expect(card.locator(":scope > summary")).toContainText("DO NOT RENEW");
    await card.locator(":scope > summary").click();
    await card.getByRole("button",{name:"Clear expiry instruction"}).click();
    await expect(card.locator(":scope > summary")).toContainText("EXPIRING");
    await expect(button).toBeVisible();
   }
  }finally{await host.close();}
 }finally{await db.close();}
});
