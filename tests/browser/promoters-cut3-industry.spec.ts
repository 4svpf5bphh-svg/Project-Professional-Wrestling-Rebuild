import {randomUUID} from "node:crypto";
import {mkdir} from "node:fs/promises";
import {resolve} from "node:path";
import {expect,test,type Page} from "@playwright/test";
import {postgresPool} from "../../src/db/postgres.js";
import {withWorldTransaction} from "../../src/db/transaction.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId,rivalManagerId,
 rivalPromotionId,seedMilestone8World} from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Use a migrated disposable PostgreSQL instance.");

test("signed TV offers show public airtime and seal a Wednesday bid",async({page,browser})=>{
 const worldId="pc3-tv-"+randomUUID();
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const db=postgresPool(database);
 await seedMilestone8World(db.pool,worldId,{companies:3,secondManager:true,commercial:true});
 const query=<T extends Record<string,unknown>>(sql:string,params:unknown[]=[worldId])=>
  withWorldTransaction(db.pool,tx=>tx.query<T>(sql,params));
 try{
  await query(`UPDATE ppw_worlds SET week=7 WHERE world_id=$1`);
  await query(`UPDATE ppw_promotions SET tier='RISING',weekly_media_income=30000,weekly_sponsor_income=10000
   WHERE world_id=$1`);
  await query(`UPDATE ppw_booking_drafts SET week=week+6 WHERE world_id=$1`);
  await query(`UPDATE ppw_commercial_deals SET end_week_index=6
   WHERE world_id=$1 AND promotion_id=$2`,[worldId,promotionId]);
  await query(`UPDATE ppw_commercial_deals SET airing_day=3,airing_hour=20
   WHERE world_id=$1 AND promotion_id=$2`,[worldId,rivalPromotionId]);
  await query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,
   status,show_day,booking_class,event_type,show_name)
   SELECT $1,'pc3-archive-'||w,$2,1,w,'SUBMITTED',3,'REGULAR','REGULAR','Ascension'
   FROM generate_series(1,6) w`,[worldId,promotionId]);
  await query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,
   resolution_id,crowd_response,receipt_json,receipt_digest)
   SELECT $1,$2,'pc3-archive-'||w,1,w,'pc3-cert-'||w,74,'{}',repeat('a',63)||w
   FROM generate_series(1,6) w`,[worldId,promotionId]);
  await query(`INSERT INTO ppw_show_economics(world_id,show_id,promotion_id,year,week,
   attendance,expected_demand,gate_revenue,venue_cost,production_cost,travel_cost,
   appearance_fees,total_cost,net_result,incremental_cash,audience_format,tv_household_rating,estimated_viewers)
   SELECT $1,'pc3-archive-'||w,$2,1,w,2000,2200,100000,10000,10000,0,10000,
    30000,70000,70000,'TV',.38,641000 FROM generate_series(1,6) w`,[worldId,promotionId]);
  const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),database,worldId);
  const other=await browser.newContext({ignoreHTTPSErrors:true});
  try{
   async function login(tab:Page,player:string){
    await tab.goto(host.origin+"/#/home");
    await tab.getByRole("textbox",{name:"Player ID"}).fill(player);
    await tab.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
    await tab.getByRole("button",{name:"Sign in",exact:true}).click();
    await expect(tab.locator(".ppw-shell-brand strong")).toContainText("Wrestling");
    await tab.goto(host.origin+"/#/commercials");
   }
   await login(page,managerId);
   const rival=await other.newPage();
   await login(rival,rivalManagerId);
   const market=page.locator(".ppw-commercial-market-browser");
   await market.locator(":scope > summary").click();
   const prime=market.locator("article").filter({hasText:"CircuitOne"});
   const sunday=market.locator("article").filter({hasText:"PulseStream"});
   await expect(prime).toContainText("Prime time · Wednesday at 20:00");
   await expect(prime).toContainText("Atlas Wrestling already signed for this slot");
   await expect(sunday).toContainText("Off peak · Sunday at 17:00");
   const evidence=process.env.PPW_M8_EVIDENCE;
   for(const width of [320,390,430,1280]){
    await page.setViewportSize({width,height:844});
    await prime.evaluate(node=>node.scrollIntoView({block:"center"}));
    const brand=await sunday.locator(".ppw-commercial-brand-name strong").evaluate(node=>({
     height:node.getBoundingClientRect().height,lineHeight:Number.parseFloat(getComputedStyle(node).lineHeight)
    }));
    expect(brand.height).toBeLessThanOrEqual(brand.lineHeight+1);
    expect(await page.locator("body").evaluate(body=>body.scrollWidth)).toBeLessThanOrEqual(width);
    if(evidence){
     await mkdir(evidence,{recursive:true});
     await page.screenshot({path:resolve(evidence,"tv-offers-"+width+".png"),animations:"disabled"});
    }
   }
   await prime.getByRole("button",{name:"Bid for next term"}).click();
   const confirmation=page.getByRole("dialog",{name:"Submit commercial offer?"});
   await expect(confirmation).toContainText("Wednesday at 20:00");
   await confirmation.getByRole("button",{name:"Submit offer",exact:true}).click();
   await expect(page.getByText(/private commercial offer submitted/i)).toBeVisible();
   await rival.reload();
   await expect(rival.getByText(/private commercial offer submitted/i)).toHaveCount(0);
   const bids=await query(`SELECT promotion_id,offer_code,status,airing_day,airing_hour
    FROM ppw_sealed_commercial_offers WHERE world_id=$1`);
   expect(bids).toEqual([{promotion_id:promotionId,offer_code:"BROADCAST_CIRCUIT_ONE",
    status:"PENDING",airing_day:3,airing_hour:20}]);
   await page.goto(host.origin+"/#/industry");
   await page.getByRole("button",{name:"Promoter Relations",exact:true}).click();
   const relations=page.getByRole("dialog",{name:"Promoter Relations"});
   await relations.getByRole("button",{name:"Media plays",exact:true}).click();
   await relations.getByRole("button",{name:/^Media play/}).last().click();
   await page.getByRole("button",{name:"Announce a tag-team showcase",exact:true}).click();
   await relations.getByRole("button",{name:/Advertised broadcast/}).click();
   await page.getByRole("button",{name:"Ascension · Wednesday",exact:true}).click();
   await expect(relations.getByText(/\$450 added to production/)).toBeVisible();
   for(const width of [320,390,430,1280]){
    await page.setViewportSize({width,height:844});
    await relations.getByRole("button",{name:"Make media play",exact:true}).scrollIntoViewIfNeeded();
    expect(await relations.evaluate(dialog=>dialog.scrollWidth)).toBeLessThanOrEqual(width);
    if(evidence)await page.screenshot({path:resolve(evidence,"tv-media-"+width+".png"),animations:"disabled"});
   }
   await relations.getByRole("button",{name:"Make media play",exact:true}).click();
   await expect(relations.getByText("Due at the end of Y1 W8")).toBeVisible();
   const announcements=await query(`SELECT promotion_id,target_show_id,production_cost
    FROM ppw_media_plays WHERE world_id=$1`);
   expect(announcements).toEqual([{promotion_id:promotionId,target_show_id:"tv-2",production_cost:450}]);
   expect(host.providerRequests).toBe(0);
  }finally{await other.close();await host.close();}
 }finally{await db.close();}
});
