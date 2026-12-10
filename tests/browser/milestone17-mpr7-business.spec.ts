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
   await page.goto(host.origin+"/#/commercials");
   await expect(page.getByText("Next review · Year 1, Week 13")).toBeVisible();
   await page.goto(host.origin+"/#/business-activity");
   const choice=page.getByLabel("Recent certified sellers");
   const activity=page.getByRole("heading",{name:"Financial Activity",exact:true});
   await expect(activity).toBeVisible();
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
