import {randomUUID} from "node:crypto";
import {mkdir} from "node:fs/promises";
import {join,resolve} from "node:path";
import {expect,test,type Page} from "@playwright/test";
import {postgresPool} from "../../src/db/postgres.js";
import {withWorldTransaction} from "../../src/db/transaction.js";
import {rightHandRolloverSql} from "../../src/db/right-hand.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,rivalManagerId,promotionId,rivalPromotionId,seedMilestone8World}
 from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Requires migrated disposable PostgreSQL.");
test.use({reducedMotion:"reduce"});

test("approved login and both managers' private weekly advice through the signed host",async({page,browser},info)=>{
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const world="mpr5c-right-hand-"+randomUUID();
 const db=postgresPool(database);
 await seedMilestone8World(db.pool,world,{secondManager:true,commercial:true});
 const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),database,world);
 const rival=await browser.newContext({ignoreHTTPSErrors:true,reducedMotion:"reduce",viewport:{width:390,height:844}});
 const guest=await rival.newPage();
 const panel=(target:Page)=>target.locator(".ppw-right-hand-panel").first();
 let resultReads=0;
 page.on("request",request=>{
  if(request.url().endsWith("/api/card")&&request.postDataJSON()?.method==="rightHandResults")resultReads++;
 });
 const widths=[320,390,430,1280];
 const evidencePath=async(name:string)=>{
  const directory=process.env.PPW_M8_EVIDENCE;
  if(directory)await mkdir(directory,{recursive:true});
  return directory?join(directory,name+".png"):info.outputPath(name+".png");
 };
 const widthOf=async(width:number)=>page.setViewportSize({width,height:width===1280?900:844});
 const fit=async(target:Page,name:string)=>{
  await target.evaluate(async()=>{await document.fonts.ready;});
  expect(await target.evaluate(()=>document.documentElement.scrollWidth-innerWidth),name).toBeLessThanOrEqual(1);
 };
 const shot=async(target:Page,name:string)=>{
  await target.evaluate(()=>window.scrollTo(0,0));
  await fit(target,name);
  await target.screenshot({path:await evidencePath(name),animations:"disabled",fullPage:false});
 };
 const panelWidths=async(name:string)=>{
  for(const width of widths){
   await widthOf(width);
   await panel(page).scrollIntoViewIfNeeded();
   await fit(page,name+"-"+width);
   await panel(page).screenshot({path:await evidencePath(name+"-"+width),animations:"disabled"});
  }
  await widthOf(390);
 };
 try{
  await page.goto(host.origin+"/#/home");
  await expect(page.getByRole("heading",{name:"Manager access"})).toBeVisible();
  const player=page.getByLabel("Player ID",{exact:true});
  const code=page.getByLabel("Private access code",{exact:true});
  await expect(player).toHaveAttribute("autocomplete","username");
  await expect(code).toHaveAttribute("autocomplete","current-password");
  await expect(code).toHaveCSS("background-color","rgb(8, 19, 31)");
  for(const width of widths){
   await widthOf(width);
   await shot(page,"login-"+width);
  }
  await page.setViewportSize({width:320,height:700});
  await page.keyboard.press("Tab");
  await expect(player).toBeFocused();
  await player.fill(managerId);
  await code.fill("synthetic-invalid");
  await page.getByRole("button",{name:"Show access code"}).click();
  await expect(code).toHaveAttribute("type","text");
  await page.getByRole("button",{name:"Hide access code"}).click();
  await expect(code).toHaveAttribute("type","password");
  await code.press("Enter");
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(code).toHaveValue("");
  await expect(code).toBeFocused();
  await code.fill(accessCode);
  await code.press("Enter");
  await expect(page.locator(".ppw-shell-brand strong")).toHaveText("Crown Wrestling");
  await page.getByRole("button",{name:"Choose your right hand"}).click();
  const choice=page.getByRole("dialog",{name:"Choose your right hand"});
  await expect(choice.getByRole("button",{name:"Choose Syble"})).toBeVisible();
  await expect(choice.getByRole("checkbox")).toHaveCount(0);
  for(const width of widths){
   await widthOf(width);
   expect(await choice.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
   await shot(page,"choice-"+width);
  }
  await choice.getByRole("button",{name:"Choose Brick"}).click();
  await page.locator(".ppw-mentor-dialog[open]").getByRole("button",{name:"Continue",exact:true}).click();
  await page.goto(host.origin+"/#/settings");
  await page.locator(".ppw-mentor-dialog[open]").getByRole("button",{name:"Continue",exact:true}).click();
  const pageGuidance=page.getByRole("checkbox",{name:"Automatic Right Hand briefings"});
  await pageGuidance.uncheck();
  await expect(pageGuidance).toBeEnabled();
  await page.goto(host.origin+"/#/home");
  await expect(panel(page)).toContainText("Brick");
  await guest.goto(host.origin+"/#/home");
  await guest.getByLabel("Player ID",{exact:true}).fill(rivalManagerId);
  await guest.getByLabel("Private access code",{exact:true}).fill(accessCode);
  await guest.getByRole("button",{name:"Sign in",exact:true}).click();
  await expect(guest.locator(".ppw-shell-brand strong")).toHaveText("Atlas Wrestling");
  await guest.getByRole("button",{name:"Choose your right hand"}).click();
  await guest.getByRole("button",{name:"Choose Syble"}).click();
  await guest.locator(".ppw-mentor-dialog[open]").getByRole("button",{name:"Continue",exact:true}).click();
  await guest.goto(host.origin+"/#/settings");
  await guest.locator(".ppw-mentor-dialog[open]").getByRole("button",{name:"Continue",exact:true}).click();
  const guestGuidance=guest.getByRole("checkbox",{name:"Automatic Right Hand briefings"});
  await guestGuidance.uncheck();
  await expect(guestGuidance).toBeEnabled();
  await guest.goto(host.origin+"/#/home");
  await expect(panel(guest)).toContainText("Syble");

  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`UPDATE ppw_promotions SET tier='RISING',staff_grace_until_week_index=4,last_weekly_net=-1200
    WHERE world_id=$1 AND promotion_id=$2`,[world,promotionId]);
   await tx.query("UPDATE ppw_contracts SET remaining_dates=0 WHERE world_id=$1 AND contract_id='deal-cody-rhodes'",[world]);
   await tx.query("UPDATE ppw_contracts SET remaining_dates=0 WHERE world_id=$1 AND contract_id='deal-talent-1-0'",[world]);
   await tx.query("UPDATE ppw_programmes SET heat=60 WHERE world_id=$1 AND promotion_id=$2",[world,promotionId]);
   await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,show_name,show_day,booking_class)
    VALUES($1,'right-hand-past',$2,1,1,'SUBMITTED','Assistant Test Show',3,'REGULAR'),
     ($1,'right-hand-next',$2,1,2,'DRAFT','Assistant Next Show',3,'REGULAR')`,[world,promotionId]);
   const sides=[{sideId:"A",participants:[{personId:"samoa-joe",contractId:"deal-samoa-joe"}]},
    {sideId:"B",participants:[{personId:"will-ospreay",contractId:"deal-will-ospreay"}]}];
   const payload={matchType:"SINGLES",family:"INDIVIDUAL",participants:sides.flatMap(s=>s.participants),sides,
    scriptedWinner:"samoa-joe",scriptedWinnerSide:"A",plannedFinish:"CLEAN_PIN",intent:"COMPETITIVE",plannedLengthMinutes:16};
   const matchId="assistant-match",showId="right-hand-past";
   const match={matchId,position:1,crowdResponse:92,actualFinish:"CLEAN_PIN",actualWinnerSide:"A"};
   await tx.query(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
    VALUES($1,$2,$3,1,'MATCH',$4::jsonb)`,[world,showId,matchId,JSON.stringify(payload)]);
   await tx.query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
    VALUES($1,$2,$3,1,1,'assistant-certified',82,$4::jsonb,repeat('c',64))`,[world,promotionId,showId,
     JSON.stringify({worldId:world,promotionId,showId,year:1,week:1,resolutionId:"assistant-certified",crowdResponse:82,matches:[match],segments:[]})]);
   await tx.query(`INSERT INTO ppw_completed_show_matches(world_id,show_id,match_id,position,crowd_response,actual_finish,actual_winner_side)
    VALUES($1,$2,$3,1,92,'CLEAN_PIN','A')`,[world,showId,matchId]);
   await tx.query("UPDATE ppw_worlds SET week=2 WHERE world_id=$1",[world]);
   await tx.query(rightHandRolloverSql,[world,1,1,"{}",false]);
  });
  await page.reload();
  await guest.reload();
  await expect(panel(page)).toContainText("Brick");
  await expect(panel(page)).toContainText("Cody Rhodes");
  await expect(panel(page)).not.toContainText("Wrestler 1-0");
  await expect(panel(guest)).toContainText("Syble");
  await expect(panel(guest)).toContainText("Wrestler 1-0");
  await expect(panel(guest)).not.toContainText("Cody Rhodes");
  await panelWidths("briefing");
  await panel(page).getByRole("button",{name:"Open Contract Desk"}).click();
  await expect(page.getByRole("heading",{name:"Contract Desk",exact:true})).toBeVisible();
  await expect(page.getByRole("region",{name:"Renewal advice"})).toContainText("Cody Rhodes");
  await panelWidths("contract");

  for(const [route,heading] of [["programmes","Booker’s notes"],["staff","Staffing and availability"],
   ["finances","Finance advice"],["planner","Event planning"]] as const){
   await page.goto(host.origin+"/#/"+route);
   await expect(page.getByRole("region",{name:heading})).toContainText("Brick");
   await panelWidths(route);
  }
  const mainEvent=page.getByRole("article",{name:"Ascension · Regular event",exact:true}).first();
  await mainEvent.getByRole("button",{name:"Edit card",exact:true}).click();
  await expect(page.getByRole("region",{name:"Booker’s notes"})).toContainText("Brick");
  await panelWidths("booking");
  await page.goto(host.origin+"/#/home");
  await page.getByRole("button",{name:/Assistant Test Show/}).first().click();
  const reveal=page.getByRole("button",{name:"Reveal next segment",exact:true});
  await expect(reveal).toBeVisible();
  await expect(page.getByRole("region",{name:"Post-show review"})).toHaveCount(0);
  expect(resultReads).toBe(0);
  await reveal.click();
  await page.getByRole("button",{name:"After the Bell"}).click();
  const review=page.getByRole("region",{name:"Post-show review"});
  await expect(review).toContainText("Brick");
  // The Week 2 briefing uses Brick's second weekly fallback variant.
  await expect(review.locator(".ppw-right-hand-voice")).toHaveText(
   "Boss, give the next opener one clear job. Take the cue from what held this crowd.");
  await page.getByRole("heading",{name:"The night in numbers"}).click();
  await expect(page.getByLabel("The night in numbers")).toContainText("82");
  await page.getByRole("button",{name:"Full show",exact:true}).click();
  await expect(page.locator(".ppw-result-meter")).toHaveText("92 / 100 crowd response");
  await page.getByRole("button",{name:"After the Bell"}).click();
  expect(resultReads).toBe(1);
  await panelWidths("results");
  expect(host.providerRequests).toBe(0);
  expect(host.samples.some(sample=>sample.status>=500)).toBe(false);
  const noCrossAccess=await withWorldTransaction(db.pool,tx=>tx.query(
   "SELECT player_id,promotion_id,character,editorial_opt_in FROM ppw_right_hand_preferences WHERE world_id=$1 ORDER BY character",[world]));
  expect(noCrossAccess).toEqual([
   {player_id:managerId,promotion_id:promotionId,character:"BRICK",editorial_opt_in:true},
   {player_id:rivalManagerId,promotion_id:rivalPromotionId,character:"SYBLE",editorial_opt_in:true},
  ]);
 }finally{
  await rival.close();
  await host.close();
  await db.close();
 }
});
