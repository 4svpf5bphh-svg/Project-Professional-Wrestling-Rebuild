import sharp from "sharp";
import {randomUUID,createHash} from "node:crypto";
import {resolve} from "node:path";
import {expect,test} from "@playwright/test";
import {postgresPool} from "../../src/db/postgres.js";
import {withWorldTransaction} from "../../src/db/transaction.js";
import {bookingHistoryState} from "../../src/web/host-navigation.js";
import {seedFidelityWorld} from "../fixtures/mpr81-world.js";
import {saveComparisonCard} from "../fixtures/mpr81-card.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId} from "../fixtures/milestone8-local-world.js";
test.skip(!process.env.PPW_M8_DATABASE_URL,"Disposable PostgreSQL only");
test("signed phone review of the office and running order",async({page},info)=>{
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const worldId="phone-"+randomUUID(),db=postgresPool(database);
 await seedFidelityWorld(db.pool,worldId);
 // Put this edition in Home’s current booking week.
 await withWorldTransaction(db.pool,tx=>tx.query("UPDATE ppw_booking_drafts SET week=1 WHERE world_id=$1 AND draft_id='the-lottery'",[worldId]));
 await withWorldTransaction(db.pool,tx=>tx.query("INSERT INTO ppw_kp_series_posters(world_id,promotion_id,series_id,player_id,style) VALUES($1,$2,'lottery-series',$3,'AFTERSHOCK')",[worldId,promotionId,managerId]));
 const asset=randomUUID();
 // Exercise the real authenticated image request, including its private response headers.
 const image=await sharp({create:{width:100,height:100,channels:3,background:"#163b56"}}).webp().toBuffer();
 let available=true,readsOfPoster=0;
 const host=await startMilestone8Host(resolve("."),database,worldId,managerId,{
  async put(){throw new Error("Unexpected upload");},
  async delete(){throw new Error("Unexpected removal");},
  async get(id,bytes){
   if(id!==asset||bytes!==image.length)return null;
   readsOfPoster++;
   return available?new Blob([new Uint8Array(image)]).stream():null;
  }
 });
 host.unavailableAssets.add("/assets/mpr2-ppv/blood-moon.svg");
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
  await capture("home",".ppw-home-priorities");
  const edition=(scope:string,style:string)=>page.locator(scope+" [data-poster="+style+"] .ppw-ep-art");
  await expect(edition(".ppw-home-show-spotlight","aftershock")).toHaveAttribute("src",/aftershock.svg/);
  await withWorldTransaction(db.pool,tx=>tx.query("UPDATE ppw_booking_drafts SET week=2 WHERE world_id=$1 AND draft_id='the-lottery'",[worldId]));
  await go("staff");await capture("staff",".ppw-staff-meetings");
  await go("backstage");await page.getByRole("button",{name:"Locker Room",exact:true}).click();
  await expect(page.locator(".ppw-backstage-locker")).toContainText("Trust 78");
  await capture("locker",".ppw-backstage-tabs");
  await card("the-lottery");
  await expect(edition(".ppw-card-show-identity","aftershock")).toHaveAttribute("src",/aftershock.svg/);
  await capture("lottery",".ppw-card-show-identity");
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`INSERT INTO ppw_ppv_poster_assets(world_id,show_id,asset_id,promotion_id,player_id,
    request_id,state,fit,bytes,width,height,cleanup_after)
    VALUES($1,'the-lottery',$2,$3,$4,'signed-banner','ATTACHED','fit',$5,100,100,NULL)`,
    [worldId,asset,promotionId,managerId,image.length]);
   await tx.query("UPDATE ppw_booking_drafts SET custom_poster_id=$2 WHERE world_id=$1 AND draft_id='the-lottery'",[worldId,asset]);
  });
  await card("the-lottery");
  const upload=page.locator(".ppw-card-show-identity .ppw-booking-event-art");
  await expect(upload).toHaveAttribute("src",new RegExp(asset));
  await expect(upload).toHaveCSS("object-fit","contain");
  await expect.poll(()=>upload.evaluate(n=>(n as HTMLImageElement).naturalWidth)).toBe(100);
  expect(readsOfPoster).toBeGreaterThan(0);
  const previous=readsOfPoster;
  available=false;
  await card("the-lottery");
  await expect(edition(".ppw-card-show-identity","aftershock")).toBeVisible();
  expect(readsOfPoster).toBeGreaterThan(previous);
  await withWorldTransaction(db.pool,tx=>tx.query("UPDATE ppw_booking_drafts SET custom_poster_id=NULL WHERE world_id=$1 AND draft_id='the-lottery'",[worldId]));
  await withWorldTransaction(db.pool,tx=>tx.query("UPDATE ppw_kp_series_posters SET style='INFERNO' WHERE world_id=$1",[worldId]));
  await card("the-lottery");
  await expect(edition(".ppw-card-show-identity","inferno")).toBeVisible();
  // A different, never-cached design must fall back when the artwork is missing.
  await withWorldTransaction(db.pool,tx=>tx.query("UPDATE ppw_kp_series_posters SET style='BLOOD_MOON' WHERE world_id=$1",[worldId]));
  await card("the-lottery");
  const identity=page.locator(".ppw-card-show-identity");
  const stock=identity.locator(".ppw-booking-event-art.ppw-standard-event-graphic[data-standard-variant='booking'][data-event-kind='ppv']");
  const expectStandardPoster=async()=>{
   await expect(stock).toBeVisible();
   await expect(stock.locator(".ppw-seg-mini-badge")).toHaveText("PPV");
   await expect(stock.locator(".ppw-seg-mini-mark")).toHaveText("CW");
   await expect(identity).toContainText("The Lottery");
   await expect(identity.locator("[data-poster], img.ppw-booking-event-art")).toHaveCount(0);
   await expect(identity).not.toHaveAttribute("data-edition","true");
  };
  await expectStandardPoster();
  await withWorldTransaction(db.pool,tx=>tx.query("DELETE FROM ppw_kp_series_posters WHERE world_id=$1",[worldId]));
  await card("the-lottery");
  await expectStandardPoster();
  await withWorldTransaction(db.pool,tx=>tx.query(`UPDATE ppw_contracts SET creative_control=CASE WHEN person_id='chris-sabin' THEN 'FULL_APPROVAL' ELSE 'CONSULTATION' END WHERE world_id=$1 AND person_id IN ('alex-shelley','chris-sabin')`,[worldId]));
  await saveComparisonCard(page,host.origin,worldId);
  await card("tv-1");
  await capture("approval",".ppw-card-creative");
  await expect(page.locator(".ppw-card-creative")).not.toContainText("CONSULTATION");
  const reads=host.samples.length;
  await page.getByRole("button",{name:"Notebook",exact:true}).click();
  const notebook=page.locator(".ppw-notebook");
  await expect(notebook).toContainText("Alex Shelley");
  await expect(notebook).toContainText("Approval needed");
  await expect(notebook.getByText("Approval needed",{exact:false})).toHaveCount(1);
  await notebook.getByRole("searchbox").focus();
  await expect(notebook.getByRole("searchbox")).toHaveCSS("background-color","rgba(0, 0, 0, 0)");
  await expect(notebook.locator(".ppw-pulse-search")).toHaveCSS("outline-style","solid");
  await capture("notebook",".ppw-notebook");
  await notebook.getByRole("searchbox").fill("Nobody");
  await expect(notebook).toContainText("No observations");
  await notebook.getByRole("searchbox").fill("Alex");
  await expect(notebook.locator("select")).toHaveCount(0);
  const choice=(name:string)=>notebook.getByRole("dialog",{name,exact:true});
  const observation=notebook.getByRole("button",{name:/^Observation ·/});
  await observation.tap();
  await expect(choice("Observation").getByRole("button",{name:"All types"})).toBeFocused();
  await capture("notebook-observation",".ppw-notebook .ppw-choice-dialog[open]");
  await choice("Observation").getByRole("button",{name:"Partners",exact:true}).click();
  await expect(observation).toHaveAccessibleName("Observation · Partners");
  await expect(notebook).toContainText("No observations");
  await observation.press("Enter");
  await choice("Observation").getByRole("button",{name:"Commitments",exact:true}).click();
  await expect(observation).toBeFocused();
  await expect(notebook).toContainText("due Y1 W3");
  const recency=notebook.getByRole("button",{name:/^Recency ·/});
  await recency.press("Enter");
  await capture("notebook-recency",".ppw-notebook .ppw-choice-dialog[open]");
  await choice("Recency").getByRole("button",{name:"12 weeks",exact:true}).press("Escape");
  await expect(choice("Recency")).toHaveCount(0);
  await expect(recency).toBeFocused();
  await recency.tap();
  await choice("Recency").getByRole("button",{name:"1 week",exact:true}).click();
  await expect(recency).toHaveAccessibleName("Recency · 1 week");
  await expect(notebook).toContainText("due Y1 W3");
  expect(host.samples.slice(reads).map(x=>x.sqlStatements)).toEqual([1]);
  await notebook.getByRole("button",{name:"Close"}).click();
  await capture("tickets","[data-booking-slot-id]");
  await capture("save",".ppw-save");
  await withWorldTransaction(db.pool,tx=>tx.query("UPDATE ppw_contracts SET creative_control='CONSULTATION' WHERE world_id=$1 AND person_id='chris-sabin'",[worldId]));
  await card("tv-1");
  await expect(page.locator(".ppw-card-creative")).toHaveCount(0);
  await expect(page.getByRole("button",{name:"Confirm show",exact:true})).toBeEnabled();
  await withWorldTransaction(db.pool,async tx=>{
   const args=[worldId,'promotion-010'];
   const json=JSON.stringify({worldId,promotionId,showId:"atlas-1",year:1,week:1,matches:[],segments:[]});
   await tx.query("UPDATE ppw_worlds SET week=2 WHERE world_id=$1",[worldId]);
   await tx.query("UPDATE ppw_booking_drafts SET status='SUBMITTED' WHERE world_id=$1 AND draft_id='atlas-1'",[worldId]);
   await tx.query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
    VALUES($1,$2,'atlas-1',1,1,'certified',82,$3::jsonb,$4)`,[...args,json,createHash("sha256").update(json).digest("hex")]);
   await tx.query("INSERT INTO ppw_world_news_weeks(world_id,year,week) VALUES($1,1,1)",[worldId]);
   await tx.query(`INSERT INTO ppw_world_news_items(world_id,year,week,story_key,desk,certainty,promotion_id,promotion_name,show_id,title,summary,source_kind)
    VALUES($1,1,1,'match:tv-1:main','OFFICIAL','CONFIRMED',$2,'Atlas Wrestling','atlas-1','Sabin wins at Atlas Live','Chris Sabin took the decision over Alex Shelley at Atlas Live.','MATCH')`,args);
   await tx.query(`INSERT INTO ppw_weekly_world_editorial(world_id,year,week,state,copy_json) VALUES($1,1,1,'READY',
    '{"match:tv-1:main":{"commentary":"Chris Sabin beat Alex Shelley at Atlas Live, leaving Shelley with a score to settle."}}')`,[worldId]);
  });
  await go("news");await capture("wire",".ppw-news-story");
  await expect(page.locator('.ppw-news-story').first()).toContainText('score to settle');console.log(host.samples.map(s=>[s.path,s.sqlStatements,s.sqlResultRows,s.sqlChangedRows,s.sqlResultBytes,s.bytes]));
  expect(host.providerRequests).toBe(0);
 }finally{await host.close();await db.close()}
});
