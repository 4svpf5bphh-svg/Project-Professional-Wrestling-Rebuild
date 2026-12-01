import {randomUUID} from "node:crypto";
import {mkdir} from "node:fs/promises";
import {resolve} from "node:path";
import {expect,test} from "@playwright/test";
import {postgresPool} from "../../src/db/postgres.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,seedMilestone8World} from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Use a migrated disposable PostgreSQL instance.");

test("signed mobile player can filter Backstage and navigate World tabs at 320, 390 and 430 pixels",async({page})=>{
 const worldId="m12-mobile-"+randomUUID();
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const db=postgresPool(database);
 const evidence=process.env.PPW_M8_EVIDENCE;
 const baseline=process.env.PPW_M12_UI_BASELINE==="1";
 try{
  await seedMilestone8World(db.pool,worldId);
  const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),database,worldId);
  try{
   await page.goto(host.origin+"/#/home");
   await page.getByRole("textbox",{name:"Player ID"}).fill(managerId);
   await page.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
   await page.getByRole("button",{name:"Sign in",exact:true}).tap();
   await expect(page.locator(".ppw-shell-brand strong")).toHaveText("Crown Wrestling");
   for(const [width,height] of [[320,568],[390,844],[430,932]] as const){
    await page.setViewportSize({width,height});
    const screenshot=async(name:string)=>{
     if(!evidence)return;
     await mkdir(evidence,{recursive:true});
     await page.screenshot({path:resolve(evidence,name+"-"+width+".png"),animations:"disabled"});
    };
    await page.goto(host.origin+"/#/ratings-war");
    const tabs=page.getByRole("navigation",{name:"World workspaces"});
    await expect(tabs.getByRole("link",{name:"Ratings War"})).toBeVisible();
    const bounds=await tabs.getByRole("link",{name:"Ratings War"}).evaluate(link=>{
     const r=document.createRange();r.selectNodeContents(link);
     const text=r.getBoundingClientRect(),box=link.getBoundingClientRect();
     return {text:Number(text.width.toFixed(1)),button:Number(box.width.toFixed(1))};
    });
    await screenshot("ratings-war");
    await page.goto(host.origin+"/#/backstage");
    const search=page.getByRole("searchbox",{name:"Search Backstage conversations"});
    await expect(search).toBeVisible();
    const controls=page.locator(".ppw-backstage-filters > button");
    const count=await controls.count();
    const borders=await search.evaluate(input=>({
     inner:getComputedStyle(input).borderTopWidth,
     outer:getComputedStyle(input.parentElement!).borderTopWidth,
    }));
    await screenshot("backstage");
    if(baseline){
     console.log(JSON.stringify({width,ratingsTab:bounds,backstageTopFilters:count,searchBorders:borders}));
     continue;
    }
    expect(bounds.text+5).toBeLessThanOrEqual(bounds.button);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    expect(count).toBe(4);
    expect(borders.inner).toBe("0px");
    const promiseLabel=await page.getByRole("button",{name:"Promises",exact:true}).evaluate(async button=>{
     await document.fonts.ready;
     const range=document.createRange();
     range.selectNodeContents(button);
     return {lines:range.getClientRects().length,
      text:range.getBoundingClientRect().width,button:button.getBoundingClientRect().width};
    });
    expect(promiseLabel.lines,`Backstage Promises at ${width}px`).toBe(1);
    expect(promiseLabel.text,`Backstage Promises fits at ${width}px`).toBeLessThanOrEqual(promiseLabel.button);
    await page.getByText("Message filters",{exact:true}).tap();
    await page.getByRole("button",{name:"World Mail",exact:true}).tap();
    await expect(page.getByRole("button",{name:"World Mail",exact:true})).toHaveAttribute("aria-pressed","true");
    await page.getByRole("button",{name:"People",exact:true}).tap();
    await expect(page.getByRole("heading",{name:"People",exact:true})).toBeVisible();
    await page.goto(host.origin+"/#/industry");
    const worldTabs=page.getByRole("navigation",{name:"World workspaces"});
    await expect(worldTabs.getByRole("link",{name:"Ratings War"})).toBeVisible();
    await expect(page.locator("#game a[href='#/ratings-war']")).toHaveCount(1);
    await page.getByRole("combobox",{name:"Sort by"}).selectOption("NAME");
    await expect(page.getByRole("combobox",{name:"Sort by"})).toHaveValue("NAME");
    await screenshot("world-sort");
    await page.goto(host.origin+"/#/home");
    const backstage=page.getByRole("button",{name:/Open Backstage, .*unread messages/});
    await backstage.scrollIntoViewIfNeeded();
    const homeScroll=await page.evaluate(()=>window.scrollY);
    await backstage.tap();
    await expect(search).toBeVisible();
    await page.getByRole("button",{name:"Leave Backstage",exact:true}).tap();
    await expect(page).toHaveURL(/#\/home$/);
    await expect.poll(()=>page.evaluate(()=>window.scrollY)).toBeGreaterThanOrEqual(homeScroll-2);
   }
   expect(host.providerRequests).toBe(0);
  }finally{await host.close();}
 }finally{await db.close();}
});
