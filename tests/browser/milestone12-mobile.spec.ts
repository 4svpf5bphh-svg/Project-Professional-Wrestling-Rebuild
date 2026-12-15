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
    expect(count).toBe(3);
    await expect(page.getByRole("navigation",{name:"Backstage messages and contacts"}).getByRole("button"))
     .toHaveText(["Inbox","People","Promises","Locker Room"]);
    await expect(page.getByRole("navigation",{name:"Promotion navigation"})).toBeVisible();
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
    const peopleSearch=page.getByRole("searchbox",{name:"Search Backstage people"});
    await expect(peopleSearch).toHaveCSS("border-top-width","0px");
    await peopleSearch.focus();
    await expect(page.getByRole("navigation",{name:"Promotion navigation"})).toBeHidden();
    await peopleSearch.blur();
    await expect(page.getByRole("navigation",{name:"Promotion navigation"})).toBeVisible();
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

test("signed People directory opens roster and staff contacts without creating messages",async({page,context})=>{
 const world="d1-people-"+randomUUID();
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const db=postgresPool(database);
 try{
  await seedMilestone8World(db.pool,world,{secondManager:true,commercial:true});
  const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),database,world);
  try{
   await page.goto(host.origin+"/#/home");
   await page.getByRole("textbox",{name:"Player ID"}).fill(managerId);
   await page.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
   await page.getByRole("button",{name:"Sign in",exact:true}).click();
   await expect(page.locator(".ppw-shell-brand strong")).toHaveText("Crown Wrestling");
   await page.goto(host.origin+"/#/backstage");
   await expect(page.getByRole("searchbox",{name:"Search Backstage conversations"})).toBeVisible();
   const requests:string[]=[];
   page.on("request",request=>{
    if(request.method()==="POST"&&new URL(request.url()).pathname==="/api/card")
     requests.push(request.postDataJSON().method);
   });
   await page.getByRole("button",{name:"People",exact:true}).click();
   const directory=page.getByRole("region",{name:"People directory"});
   const search=directory.getByRole("searchbox",{name:"Search Backstage people"});
   await expect(search).toBeFocused();
   await search.fill("Wrestler 1-0");
   await expect(directory.getByText("No people match your search.")).toBeVisible();
   await search.fill("Alex Shelley");
   const alex=directory.getByRole("button",{name:/Alex Shelley.*Conversation/i});
   await expect(alex).toBeVisible();
   expect(requests).toEqual([]);
   await alex.click();
   await expect(page.getByLabel("Conversation with Alex Shelley")).toBeVisible();
   await page.getByRole("button",{name:"Back to People",exact:true}).click();
   await expect(alex).toBeFocused();
   await search.fill("Kurt Angle");
   await directory.getByRole("button",{name:/Kurt Angle.*No messages yet/i}).click();
   await expect(page.getByLabel("Conversation with Kurt Angle").getByText("No messages from Kurt Angle yet.")).toBeVisible();
   await page.getByRole("button",{name:"Back to People",exact:true}).click();
   await search.fill("");
   await directory.getByRole("button",{name:"Staff",exact:true}).click();
   const staff=directory.getByRole("button",{name:/Road Agent · No messages yet/});
   await expect(staff).toHaveCSS("background-color","rgb(20, 40, 57)");
   await expect(staff.locator("strong")).toHaveCSS("color","rgb(242, 248, 255)");
   const name=(await staff.locator("strong").textContent())!;
   await staff.click();
   await expect(page.getByLabel("Conversation with "+name).getByText("No messages from "+name+" yet.")).toBeVisible();
   await page.getByRole("button",{name:"Back to People",exact:true}).click();
   await expect(staff).toBeFocused();
   expect(requests.every(method=>method==="backstage"||method==="markBackstageRead")).toBe(true);
   expect(requests.filter(method=>method==="backstage")).toHaveLength(2);
   expect(host.providerRequests).toBe(0);
   const evidence=process.env.PPW_M8_EVIDENCE;
   const cdp=await context.newCDPSession(page);
   if(evidence)await mkdir(evidence,{recursive:true});
   for(const width of [320,390,430,1280]){
    const mobile=width<600,height=mobile?844:900;
    await page.setViewportSize({width,height});
    await cdp.send("Emulation.setDeviceMetricsOverride",{mobile,width,height,deviceScaleFactor:1});
    await cdp.send("Emulation.setSafeAreaInsetsOverride",{insets:mobile?{top:47,bottom:34}:{top:0,bottom:0}});
    await page.evaluate(()=>window.scrollTo(0,0));
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
    if(evidence)await page.screenshot({path:resolve(evidence,`d1-people-${width}.png`),animations:"disabled"});
   }
  }finally{await host.close();}
 }finally{await db.close();}
});

test("signed solo Promoter Relations explains and opens media without a human partner",async({page,context})=>{
 const world="d1-relations-"+randomUUID();
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const db=postgresPool(database);
 try{
  await seedMilestone8World(db.pool,world,{commercial:true});
  const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),database,world);
  try{
   await page.goto(host.origin+"/#/home");
   await page.getByRole("textbox",{name:"Player ID"}).fill(managerId);
   await page.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
   await page.getByRole("button",{name:"Sign in",exact:true}).click();
   await expect(page.locator(".ppw-shell-brand strong")).toHaveText("Crown Wrestling");
   await page.goto(host.origin+"/#/industry");
   const opener=page.getByRole("button",{name:"Promoter Relations",exact:true});
   await opener.click();
   const dialog=page.getByRole("dialog",{name:"Promoter Relations"});
   const unavailable=dialog.getByText(/No other human-managed promotion is available/);
   await expect(unavailable).toBeVisible();
   await expect(dialog.getByText(/four guest dates in an eight-week pact/)).toBeVisible();
   await expect(dialog.getByRole("button",{name:"Propose talent sharing"})).toHaveCount(0);
   const methods:string[]=[];
   page.on("request",request=>{
    if(request.method()==="POST"&&new URL(request.url()).pathname==="/api/card")
     methods.push(request.postDataJSON().method);
   });
   const annual=dialog.getByRole("button",{name:"Annual supershow",exact:true});
   await annual.click();
   await expect(unavailable).toBeVisible();
   await expect(annual).toHaveAttribute("aria-pressed","true");
   await expect(dialog.getByText(/co-promote one premium event per year/)).toBeVisible();
   expect(methods).toEqual([]);
   const press=dialog.getByRole("button",{name:"Media plays",exact:true});
   await press.click();
   await expect(dialog.getByRole("button",{name:/Media play · Choose/})).toBeVisible();
   await expect(press).toBeFocused();
   await annual.click();await press.click();
   expect(methods).toEqual(["strategicMedia"]);
   await annual.click();
   const evidence=process.env.PPW_M8_EVIDENCE;
   const cdp=await context.newCDPSession(page);
   if(evidence)await mkdir(evidence,{recursive:true});
   for(const width of [320,390,430,1280]){
    const mobile=width<600,height=mobile?844:900;
    await page.setViewportSize({width,height});
    await cdp.send("Emulation.setDeviceMetricsOverride",{mobile,width,height,deviceScaleFactor:1});
    await cdp.send("Emulation.setSafeAreaInsetsOverride",{insets:mobile?{top:47,bottom:34}:{top:0,bottom:0}});
    expect(await dialog.evaluate(node=>node.scrollWidth-node.clientWidth)).toBeLessThanOrEqual(1);
    if(evidence)await page.screenshot({path:resolve(evidence,`d1-relations-${width}.png`),animations:"disabled"});
   }
   await page.keyboard.press("Escape");
   await expect(dialog).toHaveCount(0);
   await expect(opener).toBeFocused();
   await page.goto(host.origin+"/#/news");
   await expect(page.getByRole("navigation",{name:"News desks"}).getByRole("button")).toHaveCount(2);
   await expect(page.getByRole("button",{name:"Make a media play",exact:true})).toHaveCount(0);
   await page.getByRole("button",{name:"Promoter Relations",exact:true}).click();
   await dialog.getByRole("button",{name:"Media plays",exact:true}).click();
   await expect(dialog.getByRole("button",{name:"Media plays",exact:true})).toHaveAttribute("aria-pressed","true");
   expect(host.providerRequests).toBe(0);
  }finally{await host.close();}
 }finally{await db.close();}
});
