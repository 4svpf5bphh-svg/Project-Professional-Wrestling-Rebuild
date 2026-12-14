import {createHash,randomUUID} from "node:crypto";
import {mkdir} from "node:fs/promises";
import {join,resolve} from "node:path";
import {expect,test,type Page} from "@playwright/test";
import {postgresPool,withSqlClient} from "../../src/db/postgres.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId,rivalManagerId,seedMilestone8World}
 from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Use migrated disposable PostgreSQL.");

test("two signed managers see their own commercial decisions at phone and desktop widths",async({page,browser})=>{
 test.setTimeout(240_000);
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
   await tx.query(`INSERT INTO ppw_promotion_standings(world_id,promotion_id,prestige,
    fan_reputation,business_reputation,talent_reputation,last_evaluated_year)
    VALUES($1,$2,46,58,51,54,0)`,[world,promotionId]);
   await tx.query(`INSERT INTO ppw_markets(world_id,market_id,name,audience_potential,wrestling_interest,spending_index)
    VALUES($1,'mid-atlantic','Mid-Atlantic',67,72,100)`,[world]);
   await tx.query(`INSERT INTO ppw_promotion_market_states
    (world_id,promotion_id,market_id,awareness,live_strength,loyalty)
    VALUES($1,$2,'mid-atlantic',45,38,30)`,[world,promotionId]);
   await tx.query(`INSERT INTO ppw_venues(world_id,venue_id,name,status,market_id,capacity,weekly_hire_cost,prestige,production_suitability)
    VALUES($1,'mid-atlantic-hall','Mid-Atlantic Hall','ACTIVE','mid-atlantic',1200,3600,40,62)`,[world]);
   await tx.query(`INSERT INTO ppw_commercial_deals
    (world_id,deal_id,promotion_id,kind,offer_code,status,baseline_income,agreed_income,
     start_week_index,end_week_index,source)
    VALUES($1,'crown-sponsor',$2,'SPONSOR','SPONSOR_LOCAL','ACTIVE',0,2500,0,12,'HUMAN')`,[world,promotionId]);
   for(const [id,name,premium,gate,net] of [
    ["mpr7-tv","Ascension",false,30_000,-8_000],["mpr7-ppv","Crown Collision",true,64_000,38_000],
   ] as const){
    const json=JSON.stringify({worldId:world,promotionId,showId:id,year:1,week:1,
     resolutionId:"certified-"+id,crowdResponse:82,matches:[],segments:[]});
    await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,show_day,
      booking_class,event_type,show_name) VALUES($1,$2,$3,1,1,'SUBMITTED',$4,$5,$6,$7)`,
     [world,id,promotionId,premium?7:3,premium?"PREMIUM":"REGULAR",premium?"MAJOR":"REGULAR",name]);
    await tx.query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,
     crowd_response,receipt_json,receipt_digest) VALUES($1,$2,$3,1,1,$4,82,$5::jsonb,$6)`,
     [world,promotionId,id,"certified-"+id,json,createHash("sha256").update(json).digest("hex")]);
    await tx.query(`INSERT INTO ppw_show_economics(world_id,show_id,promotion_id,year,week,attendance,expected_demand,
     gate_revenue,venue_cost,production_cost,travel_cost,appearance_fees,total_cost,net_result,incremental_cash,
     audience_format,tv_household_rating,estimated_viewers,ppv_buys,ppv_revenue)
     VALUES($1,$2,$3,1,1,2300,2450,$4,8500,$5,1000,3500,$6,$7,$8,$9,$10,$11,$12,$13)`,
     [world,id,promotionId,gate,gate+(premium?12000:0)-net-13000,
      gate+(premium?12000:0)-net,net,net+3500,premium?"PPV":"TV",
      premium?null:.34,premium?null:340000,premium?600:null,premium?12000:0]);
   }
   await tx.query(`INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
    VALUES($1,1,1,'SHOW_EVENT_ECONOMICS',$2::jsonb)`,[world,JSON.stringify({
     promotionId,gateRevenue:94000,venueCost:17000,netResult:30000,incrementalCash:37000,
     merchandiseExposure:4000,merchandiseGross:400,merchandiseCost:220,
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
   await page.getByRole("dialog",{name:"More"}).getByRole("button",{name:/^Business,/}).click();
   await page.getByRole("link",{name:"Business overview",exact:true}).click();
   await expect(page).toHaveURL(/#\/business$/);
   await expect(page.getByRole("heading",{name:"Business Office",exact:true})).toBeVisible();
   const desks=page.getByRole("navigation",{name:"Business desks"});
   const routes=[
    ["Finances","#/finances"],["Activity","#/business-activity"],["Event Accounts","#/business-events"],
    ["Commercials","#/commercials"],["Territories","#/business-territories"],["Company Standing","#/business-standing"],
   ];
   for(const [label,hash] of routes)
    await expect(desks.getByRole("link",{name:label,exact:true})).toHaveAttribute("href",hash!);
   const assertLayout=async(p:Page)=>{
    expect(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
    const heights=await p.locator(".ppw-business-tabs button:visible, .ppw-business-filters button:visible").evaluateAll(
     elements=>elements.map(element=>element.getBoundingClientRect().height));
    expect(heights.every(height=>height>=44)).toBe(true);
   };
   const capture=async(p:Page,width:number,key:string)=>{
    await assertLayout(p);
    if(!artifacts)return;
    await mkdir(artifacts,{recursive:true});
    await p.screenshot({path:join(artifacts,key+"-"+width+".png"),animations:"disabled",fullPage:true});
   };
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
    await capture(p,width,"business-overview");
    const amounts=p.locator(".ppw-business-office-facts strong");
    await expect(amounts).toHaveCount(4);
    await expect.poll(async()=>{
     const figures=await amounts.evaluateAll(items=>items.map(item=>{
      const range=document.createRange();
      range.selectNodeContents(item);
      const text=range.getBoundingClientRect(),cell=item.getBoundingClientRect();
      const nowrap=getComputedStyle(item).whiteSpace==="nowrap";
      return {value:item.textContent,nowrap,textWidth:text.width,cellWidth:cell.width,
       fits:nowrap&&text.width>0&&text.left>=cell.left-1&&text.right<=cell.right+1};
     }));
     return figures.filter(figure=>!figure.fits);
    },{message:"Each operating figure fits on one line at "+width+"px"}).toEqual([]);
   };
   const tab=(p:Page,name:string)=>p.getByRole("tab",{name,exact:true});
   const back=(p:Page)=>p.getByRole("button",{name:"← Business",exact:true}).click();
   const openDesk=(p:Page,name:string)=>p.getByRole("navigation",{name:"Business desks"})
    .getByRole("link",{name,exact:true}).click();
   const inspectDesks=async(p:Page,width:number)=>{
    for(const [desk,hash,views] of [
     ["Finances","#/finances",[["Overview","finances"],["Spending","spending"],["Investment","investment"]]],
     ["Activity","#/business-activity",[["Transactions","activity"],["Merchandise","merchandise"],["Featured Acts","featured-acts"]]],
     ["Commercials","#/commercials",[["Networks & streaming","networks"],["Sponsors","sponsors"]]],
     ["Territories","#/business-territories",[["Your markets","territories"],["Touring strategy","touring"]]],
     ["Company Standing","#/business-standing",[["Standing","standing"],["Board & Goals","board"],["Identity","identity"]]],
    ] as const){
     await openDesk(p,desk);
     await expect(p).toHaveURL(host.origin+"/"+hash);
     for(const [label,key] of views){
      await tab(p,label).click();
      await expect(p.getByRole("tabpanel",{name:label,exact:true})).toBeVisible();
      if(desk==="Finances"){
       const bank=p.locator(".ppw-finance-bank");
       await expect(bank.getByText("$2,400,000",{exact:true})).toBeVisible();
       expect((await bank.boundingBox())!.height).toBeLessThan(205);
      }
      if(label==="Identity"&&!await p.getByRole("spinbutton",{name:"Workrate (%)"}).isVisible())
       await p.getByText("House style",{exact:true}).click();
      if(label==="Touring strategy"){
       await p.getByRole("button",{name:"Compare the next four weeks",exact:true}).click();
       for(const route of ["Home residency","Regional circuit","National touring"])
        await expect(p.getByRole("heading",{name:route,exact:true})).toBeVisible();
       await expect(p.getByText("A scheduled show and an available home venue are needed for a comparison.")).toHaveCount(0);
      }
      await capture(p,width,key);
     }
     await back(p);
    }
    await openDesk(p,"Event Accounts");
    await expect(p.getByRole("group",{name:"Event profit and loss"}).getByRole("button")).toHaveCount(2);
    await capture(p,width,"event-accounts");
    await p.getByRole("button",{name:"PPV",exact:true}).click();
    await expect(p.locator("details.ppw-business-show:visible")).toHaveCount(1);
    await p.getByRole("group",{name:"Event profit and loss"}).getByRole("button",{name:/Ascension/}).click();
    await p.getByRole("button",{name:"Open event account ↓"}).click();
    const receipt=p.locator('details[data-show-id="mpr7-tv"]');
    await expect(receipt).toHaveAttribute("open","");
    await expect(receipt.getByText("-$8,000",{exact:true}).last()).toBeVisible();
    await expect(receipt.getByText("-$4,500",{exact:true})).toBeVisible();
    await expect(receipt.getByRole("button",{name:/Open broadcast results/})).toBeVisible();
    await capture(p,width,"event-receipt");
    await back(p);
   };
   for(const width of [320,390,430]){
    await page.setViewportSize({width,height:844});
    await inspectOverview(page,width);
    await inspectDesks(page,width);
   }
   const desktop=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:1280,height:920}});
   try{
    const desktopPage=await desktop.newPage();
    await signIn(desktopPage,managerId);
    await desktopPage.goto(host.origin+"/#/business");
    await inspectOverview(desktopPage,1280);
    await inspectDesks(desktopPage,1280);
   }finally{await desktop.close();}
   await expect(page.getByText("Network review · Year 1, Week 13")).toBeVisible();
   await openDesk(page,"Commercials");
   await tab(page,"Networks & streaming").click();
   await expect(page.getByText("Next review · Year 1, Week 13")).toBeVisible();
   await page.goBack();
   await expect(page.getByRole("heading",{name:"Business Office",exact:true})).toBeVisible();
   await page.goForward();
   await expect(page.getByRole("heading",{name:"Commercials",exact:true})).toBeVisible();
   await back(page);
   await openDesk(page,"Finances");
   const financeTab=tab(page,"Overview");
   await financeTab.focus();
   await financeTab.press("ArrowRight");
   await expect(tab(page,"Spending")).toBeFocused();
   const reserve=page.getByRole("spinbutton",{name:"Cash reserve"});
   await reserve.fill("165000");
   await tab(page,"Overview").click();
   await expect(page.getByText("Talent Manager · Financial outlook",{exact:true})).toHaveCount(0);
   await tab(page,"Spending").click();
   await expect(reserve).toHaveValue("165000");
   await page.getByRole("button",{name:"Save spending plan"}).click();
   await expect(page.getByText("Your spending allocations are saved.")).toBeVisible();
   await back(page);
   await openDesk(page,"Activity");
   await tab(page,"Transactions").click();
   const entries=page.getByRole("group",{name:"Filter recent transactions"});
   await entries.getByRole("button",{name:"Income",exact:true}).click();
   await expect(page.locator(".ppw-business-ledger")).toContainText("Ticket sales");
   await expect(page.locator(".ppw-business-ledger")).not.toContainText("Venue hire");
   await tab(page,"Featured Acts").click();
   const choice=page.getByLabel("Recent certified sellers");
   await expect(choice).toBeVisible();
   await choice.selectOption("samoa-joe");
   await page.getByRole("button",{name:"Review commitment"}).click();
   await page.getByRole("button",{name:"Commit spending"}).click();
   await expect(page.getByText("This week · Samoa Joe · $250")).toBeVisible();
   await rivalPage.goto(host.origin+"/#/business-activity");
   await expect(rivalPage.getByRole("heading",{name:"Four-week activity"})).toBeVisible();
   await tab(rivalPage,"Featured Acts").click();
   await expect(rivalPage.getByText("Samoa Joe")).toHaveCount(0);
   const session=await (await rivalPage.request.get(host.origin+"/api/session")).json();
   const forbidden=await rivalPage.request.post(host.origin+"/api/card",{
    headers:{origin:host.origin,"x-ppw-csrf":session.csrfToken},
    data:{method:"business",worldId:world,promotionId},
   });
   expect(forbidden.ok()).toBe(false);
   await capture(page,430,"featured-act-committed");
   await page.getByRole("button",{name:"Remove commitment",exact:true}).click();
   await page.getByRole("button",{name:"Remove commitment",exact:true}).last().click();
   await expect(page.getByText("Featured-act commitment removed.")).toBeVisible();
   await expect(page.getByText("This week · Samoa Joe · $250")).toHaveCount(0);
   await back(page);
   await openDesk(page,"Company Standing");
   await tab(page,"Board & Goals").click();
   const goals=page.getByRole("group",{name:"Sporting goal options"});
   await expect(page.getByRole("button",{name:"Set sporting goal"})).toBeDisabled();
   await goals.getByRole("button",{name:/Live events/}).click();
   await expect(goals.getByRole("button",{name:/Live events/})).toHaveAttribute("aria-pressed","true");
   await page.getByRole("button",{name:"Set sporting goal"}).click();
   await expect(page.getByText("A certified event with a positive margin",{exact:true})).toBeVisible();
   await page.getByRole("button",{name:"Clear goal"}).click();
   await expect(goals).toBeVisible();
   expect(host.providerRequests).toBe(0);
   const business=host.samples.filter(sample=>sample.path==="/api/card"&&sample.status===200);
   expect(business.every(sample=>sample.sqlStatements<=10&&sample.sqlResultBytes<=100_000)).toBe(true);
   console.log("MPR7 signed Business request samples",JSON.stringify(business));
  }finally{await rival.close();await host.close();}
 }finally{await db.close();}
});
