import {randomUUID} from "node:crypto";
import {mkdir} from "node:fs/promises";
import {join,resolve} from "node:path";
import {expect,test,type Page} from "@playwright/test";
import {postgresPool,withSqlClient} from "../../src/db/postgres.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId,rivalManagerId,seedMilestone8World}
 from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Use migrated disposable PostgreSQL.");

test("two signed managers see their own commercial decisions at phone and desktop widths",async({page,browser})=>{
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const world="mpr7-signed-"+randomUUID();
 const db=postgresPool(database);
 const artifacts=process.env.PPW_M8_EVIDENCE;
 try{
  await seedMilestone8World(db.pool,world,{secondManager:true,commercial:true});
  await withSqlClient(db.pool,async tx=>{
   await tx.query(`UPDATE ppw_worlds SET week=2,next_lock_at=clock_timestamp()+interval '1 hour'
    WHERE world_id=$1`,[world]);
   await tx.query(`UPDATE ppw_promotions SET weekly_media_income=30000,weekly_sponsor_income=2500
    WHERE world_id=$1`,[world]);
   await tx.query(`UPDATE ppw_commercial_deals SET mandate_target=.25,
    mandate_progress='{"stage":"ON_TRACK","scheduled":1,"delivered":1,"assessedWeek":0,"missedReviews":0}'
    WHERE world_id=$1 AND promotion_id=$2 AND kind='BROADCAST'`,[world,promotionId]);
   await tx.query(`INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
    VALUES($1,1,1,'SHOW_EVENT_ECONOMICS',$2::jsonb)`,[world,JSON.stringify({
     promotionId,merchandiseExposure:4000,merchandiseGross:400,merchandiseCost:220,
     merchandiseSellers:[{personId:"samoa-joe",amount:200}],
    })]);
  });
  const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),database,world);
  const rival=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:844},hasTouch:true});
  const rivalPage=await rival.newPage();
  const signIn=async(p:Page,player:string)=>{
   await p.goto(host.origin+"/#/home");
   await p.getByRole("textbox",{name:"Player ID"}).fill(player);
   await p.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
   await p.getByRole("button",{name:"Sign in",exact:true}).click();
   await expect(p.getByRole("navigation",{name:"Promotion navigation"})).toBeVisible();
  };
  try{
   await signIn(page,managerId);
   await signIn(rivalPage,rivalManagerId);
   await page.getByRole("button",{name:"More",exact:true}).click();
   await page.getByRole("link",{name:"Business overview",exact:true}).click();
   await expect(page).toHaveURL(/#\/business$/);
   await expect(page.getByRole("heading",{name:"Business Office",exact:true})).toBeVisible();
   const desks=page.getByRole("navigation",{name:"Business desks"});
   const routes=[
    ["Finances","#/finances"],["Activity","#/business-activity"],["Event Accounts","#/business-events"],
    ["Commercials","#/commercials"],["Territories","#/business-territories"],["Company Standing","#/business-standing"],
   ];
   await expect(desks.getByRole("link")).toHaveText(routes.map(([label])=>label!));
   for(const [label,hash] of routes)
    await expect(desks.getByRole("link",{name:label,exact:true})).toHaveAttribute("href",hash!);
   const inspectOverview=async(p:Page,width:number)=>{
    const nav=p.getByRole("navigation",{name:"Business desks"});
    await expect(nav.getByRole("link")).toHaveCount(6);
    const grid=await nav.getByRole("link").evaluateAll(links=>links.map(link=>{
     const frame=link.getBoundingClientRect();
     return {x:Math.round(frame.x),y:Math.round(frame.y),height:frame.height};
    }));
    expect(new Set(grid.map(cell=>cell.x)).size).toBe(3);
    expect(new Set(grid.map(cell=>cell.y)).size).toBe(2);
    expect(grid.every(cell=>cell.height>=44)).toBe(true);
    const figures=await p.locator(".ppw-business-office-facts strong").evaluateAll(items=>items.map(item=>{
     const range=document.createRange();
     range.selectNodeContents(item);
     const text=range.getBoundingClientRect(),cell=item.getBoundingClientRect();
     return range.getClientRects().length===1&&text.right<=cell.right+1;
    }));
    expect(figures).toEqual([true,true,true,true]);
    expect(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
    if(artifacts){
     await mkdir(artifacts,{recursive:true});
     await p.screenshot({path:join(artifacts,"business-overview-"+width+".png"),animations:"disabled",fullPage:true});
    }
   };
   for(const width of [320,390,430]){
    await page.setViewportSize({width,height:844});
    await inspectOverview(page,width);
   }
   const desktop=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:1280,height:920}});
   try{
    const desktopPage=await desktop.newPage();
    await signIn(desktopPage,managerId);
    await desktopPage.goto(host.origin+"/#/business");
    await inspectOverview(desktopPage,1280);
   }finally{await desktop.close();}
   await desks.getByRole("link",{name:"Commercials",exact:true}).click();
   await expect(page.getByText("Next review · Year 1, Week 13")).toBeVisible();
   await page.getByRole("button",{name:"← Business",exact:true}).click();
   await expect(page.getByText("Network review · Year 1, Week 13")).toBeVisible();
   const choice=page.getByLabel("Recent certified sellers");
   await page.getByText("Feature an act",{exact:true}).click();
   await expect(choice).toBeVisible();
   await choice.selectOption("samoa-joe");
   await page.getByRole("button",{name:"Review commitment"}).click();
   await page.getByRole("button",{name:"Commit spending"}).click();
   await expect(page.getByText("This week · Samoa Joe · $250")).toBeVisible();
   await rivalPage.goto(host.origin+"/#/business-activity");
   await expect(rivalPage.getByRole("heading",{name:"Four-week activity"})).toBeVisible();
   await expect(rivalPage.getByText("Samoa Joe")).toHaveCount(0);
   const session=await (await rivalPage.request.get(host.origin+"/api/session")).json();
   const forbidden=await rivalPage.request.post(host.origin+"/api/card",{
    headers:{origin:host.origin,"x-ppw-csrf":session.csrfToken},
    data:{method:"business",worldId:world,promotionId},
   });
   expect(forbidden.ok()).toBe(false);
   await desks.getByRole("link",{name:"Activity",exact:true}).click();
   await expect(page.getByRole("heading",{name:"Financial Activity",exact:true})).toBeVisible();
   for(const width of [320,390,430,1280]){
    await page.setViewportSize({width,height:844});
    await page.reload();
    const action=page.getByRole("button",{name:"Remove commitment",exact:true});
    await expect(action).toBeVisible();
    await action.click({trial:true});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
    if(artifacts){
     await mkdir(artifacts,{recursive:true});
     await page.screenshot({path:join(artifacts,"featured-act-"+width+".png"),animations:"disabled"});
    }
   }
   await page.getByRole("button",{name:"Remove commitment",exact:true}).click();
   await page.getByRole("button",{name:"Remove commitment",exact:true}).last().click();
   await expect(page.getByText("Featured-act commitment removed.")).toBeVisible();
   await expect(page.getByText("This week · Samoa Joe · $250")).toHaveCount(0);
   expect(host.providerRequests).toBe(0);
   const business=host.samples.filter(sample=>sample.path==="/api/card"&&sample.status===200);
   expect(business.every(sample=>sample.sqlStatements<=10&&sample.sqlResultBytes<=100_000)).toBe(true);
   console.log("MPR7 signed Business request samples",JSON.stringify(business));
  }finally{await rival.close();await host.close();}
 }finally{await db.close();}
});
