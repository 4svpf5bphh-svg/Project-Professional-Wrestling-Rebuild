import {mkdir} from "node:fs/promises";
import {resolve} from "node:path";
import {randomUUID} from "node:crypto";
import {expect,test,type Locator,type Page} from "@playwright/test";
import {postgresPool,withSqlClient} from "../../src/db/postgres.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId,rivalManagerId,rivalPromotionId,
 seedMilestone8World} from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Requires disposable signed PostgreSQL fixture.");

const SHOT_DIR=process.env.PPW_M8_EVIDENCE?resolve(process.env.PPW_M8_EVIDENCE):"test-results/mpr3-mobile";

async function signIn(page:Page,origin:string,player:string,promotionName:string){
 await page.goto(origin+"/#/home");
 await page.getByRole("textbox",{name:"Player ID"}).fill(player);
 await page.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
 await page.getByRole("button",{name:"Sign in",exact:true}).click();
 await expect(page.locator(".ppw-shell-brand strong")).toHaveText(promotionName);
 return (await (await page.request.get(origin+"/api/session")).json()).csrfToken as string;
}

async function assertNoOverflow(page:Page,width:number,label:string){
 await expect.poll(
  ()=>page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth),
  {message:label+" overflow at "+width+"px"}
 ).toBeLessThanOrEqual(1);
}

test("MPR3 signed mobile booking: 3-step editor, visual fixes, all match types, draws, titles, psychology, cancel, revision conflicts & two managers at 320/390/430px",async({browser})=>{
 test.setTimeout(240_000);
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const db=postgresPool(database);
 const worldId="mpr3-booking-"+randomUUID();
 await seedMilestone8World(db.pool,worldId,{secondManager:true,commercial:true});

 // Equip a historically purple TV broadcast package (Midnight Neon) AND seed
 // Cara Noir (no portrait asset -> two-letter "CN" fallback) + a championship
 // so we verify every MPR3 visual and gameplay fix against live PostgreSQL.
 await withSqlClient(db.pool,async tx=>{
  await tx.query(`
   INSERT INTO ppw_kp_broadcast_packages (player_id,style)
   VALUES ($1,'MIDNIGHT_FREQUENCY')
   ON CONFLICT (player_id) DO UPDATE SET style='MIDNIGHT_FREQUENCY'
  `,[managerId]);
  await tx.query(`
   INSERT INTO ppw_people (world_id,person_id,name,booking_division,
    in_ring_quality,match_craft,presentation,stamina,safety,fatigue,wear,
    popularity,recognition,momentum,default_alignment,career_stage,morale,weekly_service_capacity)
   VALUES ($1,'cara-noir','Cara Noir','MEN',84,82,80,79,86,18,14,78,70,64,'FACE','PRIME',80,3)
   ON CONFLICT (world_id,person_id) DO NOTHING
  `,[worldId]);
  await tx.query(`
   INSERT INTO ppw_contracts (world_id,contract_id,person_id,promotion_id,family,
    status,remaining_dates,expires_week_index,appearance_fee,weekly_guarantee)
   VALUES ($1,'deal-cara-noir','cara-noir',$2,'LIMITED_NON_EXCLUSIVE','SIGNED',36,51,900,1200)
   ON CONFLICT (world_id,contract_id) DO NOTHING
  `,[worldId,promotionId]);
 });

 const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),database,worldId);
 const crownCtx=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:844},
  isMobile:true,hasTouch:true,reducedMotion:"reduce"});
 const atlasCtx=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:844},
  isMobile:true,hasTouch:true,reducedMotion:"reduce"});
 const page=await crownCtx.newPage();
 const rival=await atlasCtx.newPage();
 await mkdir(SHOT_DIR,{recursive:true});

 try{
  await signIn(page,host.origin,managerId,"Crown Wrestling");
  const atlasCsrf=await signIn(rival,host.origin,rivalManagerId,"Atlas Wrestling");

  // 1. Two-manager isolation: Atlas cannot load Crown's draft card.
  const crossAccess=await rival.request.post(host.origin+"/api/card",{
   headers:{origin:host.origin,"x-ppw-csrf":atlasCsrf},
   data:{worldId,promotionId,showId:"tv-1",method:"load"}
  });
  expect(crossAccess.status()).toBeGreaterThanOrEqual(400);
  const crossBody=await crossAccess.text();
  expect(crossBody).not.toContain("Samoa Joe");
  expect(crossBody).not.toContain("Ascension");

  // Navigate to Crown's Week 1 card
  await page.goto(host.origin+"/#/planner");
  await page.getByRole("button",{name:"Edit card"}).first().click();
  await expect(page.locator(".ppw-card-booking")).toHaveAttribute("data-broadcast-package","midnight");

  // 2. Open + Add match -> Step 1 of 3 (Participants & Setup)
  await page.getByRole("button",{name:"+ Add match"}).click();
  let editor=page.getByRole("dialog",{name:"Edit match"});
  await expect(editor.getByText("STEP 1 OF 3 · PARTICIPANTS")).toBeVisible();
  await expect(editor.getByRole("button",{name:"Next · Creative"})).toBeDisabled();

  // Verify all 9 match formats exist and Multi-team / Battle royal sizing works
  await editor.getByRole("button",{name:/^Match format ·/}).click();
  const formatDialog=page.getByRole("dialog",{name:"Match format",exact:true});
  const expectedFormats=[
   "Singles · 1v1","Triple threat","Fatal four-way","Tag · 2v2","Trios · 3v3",
   "Four on four","Five on five","Multi-team · 2v2v2 / more","Battle royal · 6–30 entrants"
  ];
  for(const label of expectedFormats)
   await expect(formatDialog.getByRole("button",{name:label,exact:true})).toBeVisible();
  await formatDialog.getByRole("button",{name:"Battle royal · 6–30 entrants",exact:true}).click();
  await expect(editor.getByLabel("Entrants",{exact:true})).toBeVisible();
  await editor.getByRole("button",{name:/^Match format ·/}).click();
  await page.getByRole("dialog",{name:"Match format",exact:true})
   .getByRole("button",{name:"Multi-team · 2v2v2 / more",exact:true}).click();
  await expect(editor.getByLabel("Teams",{exact:true})).toBeVisible();
  await expect(editor.getByLabel("Wrestlers per team",{exact:true})).toBeVisible();

  // Switch back to Singles for full Championship + Stipulation + Psychology + Interference walkthrough
  await editor.getByRole("button",{name:/^Match format ·/}).click();
  await page.getByRole("dialog",{name:"Match format",exact:true})
   .getByRole("button",{name:"Singles · 1v1",exact:true}).click();

  // Select Championship (Crown World Championship) on Standard rules first (so draws are permitted)
  await editor.getByRole("button",{name:/^Championship ·/}).click();
  await page.getByRole("dialog",{name:"Championship",exact:true})
   .getByRole("button",{name:/Crown World Championship/}).click();

  // Verify custom-styled checkbox (Elimination rules) geometry & appearance
  const checkBox=editor.locator('.ppw-check input[type="checkbox"]');
  const checkStyle=await checkBox.evaluate(el=>{
   const s=getComputedStyle(el);
   const labelRect=el.closest(".ppw-check")!.getBoundingClientRect();
   return {appearance:s.appearance,width:el.getBoundingClientRect().width,labelHeight:labelRect.height};
  });
  expect(checkStyle.appearance).toBe("none");
  expect(checkStyle.width).toBeGreaterThanOrEqual(18);
  expect(checkStyle.labelHeight).toBeGreaterThanOrEqual(44);

  // Screenshot Step 1 at 390px
  await page.screenshot({path:resolve(SHOT_DIR,"step1-setup-390.png"),animations:"disabled"});
  await assertNoOverflow(page,390,"step1");

  // 3. Open Participant Picker -> verify Cara Noir "CN" initials never overflow + compact picker actions + attributes
  await editor.locator(".ppw-side .ppw-picker-button").first().click();
  const picker=page.getByRole("dialog",{name:"Choose wrestler"});
  await expect(picker).toBeVisible();
  await picker.getByRole("searchbox",{name:"Search wrestlers"}).fill("Cara Noir");
  await picker.getByRole("button",{name:"Search",exact:true}).click();
  const caraEntry=picker.locator(".ppw-picker-wrestler").filter({hasText:"Cara Noir"}).first();
  await expect(caraEntry).toBeVisible();
  await expect(caraEntry).toContainText("Cara Noir");
  await expect(caraEntry.locator(".ppw-wrestler-booking-stats")).toContainText("In-ring 84");
  await expect(caraEntry.locator(".ppw-wrestler-booking-stats")).toContainText("Fatigue 18");
  await expect(caraEntry.getByRole("button",{name:/Bookmark Cara Noir/})).toBeVisible();
  await expect(caraEntry.getByRole("button",{name:"View wrestler profile & Notebook"})).toBeVisible();
  // Verify Bookmark & Dossier sit side-by-side on one compact row (same Y)
  const actionsGeom=await caraEntry.locator(".ppw-picker-wrestler-actions > button").evaluateAll(btns=>
   btns.map(b=>b.getBoundingClientRect())
  );
  expect(actionsGeom).toHaveLength(2);
  expect(Math.abs(actionsGeom[0]!.top-actionsGeom[1]!.top)).toBeLessThanOrEqual(4);

  // Force unavailable portrait state if image fails/absent and check geometric containment of "CN"
  await expect.poll(async()=>{
   return caraEntry.locator(".ppw-wrestler-card").evaluate(card=>{
    const media=card.querySelector(".ppw-wrestler-media")!.getBoundingClientRect();
    const mark=card.querySelector(".ppw-wrestler-media-mark")!;
    const markRect=mark.getBoundingClientRect();
    return {
     text:mark.textContent?.trim(),
     portrait:card.getAttribute("data-portrait"),
     fitsWidth:markRect.width<=media.width+0.5,
     fitsLeft:markRect.left>=media.left-0.5,
     fitsRight:markRect.right<=media.right+0.5,
     noTextOverflow:mark.scrollWidth<=mark.clientWidth+1,
    };
   });
  },{timeout:10_000}).toEqual({
   text:"CN",portrait:"unavailable",
   fitsWidth:true,fitsLeft:true,fitsRight:true,noTextOverflow:true
  });

  await page.screenshot({path:resolve(SHOT_DIR,"picker-cara-noir-390.png"),animations:"disabled"});
  await assertNoOverflow(page,390,"picker");

  // Select Cara Noir for Side A and reigning champion Samoa Joe for Side B
  await caraEntry.locator(".ppw-wrestler-card").click();
  await expect(picker.getByRole("searchbox",{name:"Search wrestlers"})).toHaveValue("");
  await picker.locator(".ppw-wrestler-card").filter({hasText:"Samoa Joe"}).first().click();
  await expect(picker).toHaveCount(0);

  // Advance to Step 2 of 3 · Creative
  await editor.getByRole("button",{name:"Next · Creative"}).click();
  await expect(editor.getByText("STEP 2 OF 3 · CREATIVE")).toBeVisible();

  // Verify Duration (minutes) input geometry & 16px font (no iOS zoom)
  const durationInput=editor.getByLabel("Duration (minutes)");
  const inputGeom=await durationInput.evaluate(el=>{
   const s=getComputedStyle(el);
   return {height:el.getBoundingClientRect().height,fontSize:parseFloat(s.fontSize)};
  });
  expect(inputGeom.height).toBeGreaterThanOrEqual(44);
  expect(inputGeom.fontSize).toBeGreaterThanOrEqual(16);

  // Test No-Winner draw finish preservation across Back -> Next!
  await editor.getByRole("button",{name:/^Finish ·/}).click();
  await page.getByRole("dialog",{name:"Finish",exact:true})
   .getByRole("button",{name:"Time-limit draw",exact:true}).click();
  await expect(editor.getByText("No winner will be recorded.")).toBeVisible();
  await editor.getByRole("button",{name:"← Participants"}).click();
  await expect(editor.getByRole("button",{name:/Championship · Crown World Championship/})).toBeVisible();
  await editor.getByRole("button",{name:"Next · Creative"}).click();
  await expect(editor.getByRole("button",{name:"Finish · Time-limit draw"})).toBeVisible();
  await expect(editor.getByText("No winner will be recorded.")).toBeVisible();

  // Now go Back to Step 1 and switch Stipulation to Hardcore / No DQ (testing rules confirmation + preservation!)
  await editor.getByRole("button",{name:"← Participants"}).click();
  await editor.getByRole("button",{name:/^Stipulation ·/}).click();
  await page.getByRole("dialog",{name:"Stipulation",exact:true})
   .getByRole("button",{name:"Hardcore / No DQ",exact:true}).click();
  await page.getByRole("dialog",{name:"Change match rules?"})
   .getByRole("button",{name:"Change rules",exact:true}).click();
  await expect(editor.locator(".ppw-guide-rules-brief")).toContainText("physical risk");
  await expect(editor.getByRole("button",{name:"Stipulation · Hardcore / No DQ"})).toBeVisible();
  await editor.getByRole("button",{name:"Next · Creative"}).click();

  // Switch to decisive non-clean finish (Foreign Object -> weapon + ref spot), pick winner, intent & duration
  await editor.getByRole("button",{name:/^Finish ·/}).click();
  await page.getByRole("dialog",{name:"Finish",exact:true})
   .getByRole("button",{name:"Foreign Object",exact:true}).click();
  await expect(editor.getByRole("button",{name:"Next · Psychology"})).toBeDisabled();
  await editor.getByRole("button",{name:"Samoa Joe",exact:true}).click();
  await editor.getByRole("button",{name:/^Weapon used ·/}).click();
  await page.getByRole("dialog",{name:"Weapon used",exact:true})
   .getByRole("button",{name:"Steel chair",exact:true}).click();
  await editor.getByRole("button",{name:/^Referee spot ·/}).click();
  await page.getByRole("dialog",{name:"Referee spot",exact:true})
   .getByRole("button",{name:"Referee knocked down",exact:true}).click();
  await editor.getByRole("button",{name:"Epic",exact:true}).click();
  await editor.getByLabel("Duration (minutes)").fill("22");
  await editor.getByLabel("Duration (minutes)").press("Tab");

  await page.screenshot({path:resolve(SHOT_DIR,"step2-creative-390.png"),animations:"disabled"});
  await assertNoOverflow(page,390,"step2");

  // 4. Advance to Step 3 of 3 · Psychology — verify Pacing, Directive, After the bell, Interference & Style are VISIBLE BY DEFAULT!
  await editor.getByRole("button",{name:"Next · Psychology"}).click();
  await expect(editor.getByText("STEP 3 OF 3 · PSYCHOLOGY")).toBeVisible();
  await expect(editor.locator("details.ppw-booking-psychology, details.ppw-v22-style-fold")).toHaveCount(0);
  await expect(editor.getByRole("button",{name:/^Pacing ·/})).toBeVisible();
  await expect(editor.getByRole("button",{name:/^Directive ·/})).toBeVisible();
  await expect(editor.getByRole("button",{name:/^After the bell ·/})).toBeVisible();
  await expect(editor.getByRole("button",{name:"+ Add run-in"})).toBeVisible();
  await expect(editor.locator(".ppw-match-style input[type='range']")).toHaveCount(6);

  // Set Pacing, Directive, After the bell, and Run-in Interference
  await editor.getByRole("button",{name:/^Pacing ·/}).click();
  await page.getByRole("dialog",{name:"Pacing",exact:true})
   .getByRole("button",{name:"Slow-Burn",exact:true}).click();
  await editor.getByRole("button",{name:/^Directive ·/}).click();
  await page.getByRole("dialog",{name:"Directive",exact:true})
   .getByRole("button",{name:"Technical showcase",exact:true}).click();
  await editor.getByRole("button",{name:/^After the bell ·/}).click();
  await page.getByRole("dialog",{name:"After the bell",exact:true})
   .getByRole("button",{name:"Title staredown · 1 min",exact:true}).click();
  await editor.getByRole("button",{name:"+ Add run-in"}).click();
  await editor.getByRole("button",{name:"Choose run-in wrestler"}).click();
  const runInPicker=page.getByRole("dialog",{name:"Choose wrestler"});
  await runInPicker.locator(".ppw-wrestler-card").filter({hasText:"Kurt Angle"}).first().click();
  await expect(editor.locator(".ppw-run-in")).toContainText("Kurt Angle");

  // Navigate Back -> Back -> Next -> Next and verify EVERY selection survived intact!
  await editor.getByRole("button",{name:"← Creative"}).click();
  await expect(editor.getByRole("button",{name:"Finish · Foreign Object"})).toBeVisible();
  await expect(editor.getByRole("button",{name:"Weapon used · Steel chair"})).toBeVisible();
  await expect(editor.getByLabel("Duration (minutes)")).toHaveValue("22");
  await editor.getByRole("button",{name:"← Participants"}).click();
  await expect(editor.getByRole("button",{name:"Stipulation · Hardcore / No DQ"})).toBeVisible();
  await expect(editor.getByRole("button",{name:/Championship · Crown World Championship/})).toBeVisible();
  await editor.getByRole("button",{name:"Next · Creative"}).click();
  await editor.getByRole("button",{name:"Next · Psychology"}).click();
  await expect(editor.getByRole("button",{name:"Pacing · Slow-Burn"})).toBeVisible();
  await expect(editor.getByRole("button",{name:"Directive · Technical showcase"})).toBeVisible();
  await expect(editor.getByRole("button",{name:"After the bell · Title staredown · 1 min"})).toBeVisible();
  await expect(editor.locator(".ppw-run-in")).toContainText("Kurt Angle");

  await page.screenshot({path:resolve(SHOT_DIR,"step3-psychology-390.png"),animations:"disabled"});
  await assertNoOverflow(page,390,"step3");

  await editor.getByRole("button",{name:"Complete match"}).click();

  // 5. Add a Tag 2v2 match with Clean Pin to verify multi-participant team booking on the same card
  await page.getByRole("button",{name:"+ Add match"}).click();
  editor=page.getByRole("dialog",{name:"Edit match"});
  await editor.getByRole("button",{name:/^Match format ·/}).click();
  await page.getByRole("dialog",{name:"Match format",exact:true})
   .getByRole("button",{name:"Tag · 2v2",exact:true}).click();
  await editor.locator(".ppw-side .ppw-picker-button").first().click();
  const tagPicker=page.getByRole("dialog",{name:"Choose wrestler"});
  for(const name of ["Alex Shelley","Chris Sabin","AJ Styles","Will Ospreay"])
   await tagPicker.locator(".ppw-wrestler-card").filter({hasText:name}).first().click();
  await editor.getByRole("button",{name:"Next · Creative"}).click();
  await editor.locator(".ppw-winner-choice").first().click();
  await editor.getByRole("button",{name:"Next · Psychology"}).click();
  await editor.getByRole("button",{name:"Complete match"}).click();

  // 6. Verify running-order match cards are NOT purple even with Midnight Neon broadcast package equipped!
  const cardColors=await page.locator(".ppw-booking-run-sheet .ppw-match-card").evaluateAll(cards=>
   cards.map(card=>{
    const cardBg=getComputedStyle(card).backgroundImage+" "+getComputedStyle(card).backgroundColor;
    const barBg=getComputedStyle(card.querySelector(".ppw-card-bar")!).backgroundColor;
    return {cardBg,barBg};
   })
  );
  expect(cardColors.length).toBe(2);
  for(const c of cardColors){
   expect(c.cardBg).not.toContain("43, 24, 79"); // #2b184f midnight purple
   expect(c.cardBg).not.toContain("128, 60, 138"); // #803c8a luchafiesta purple
   expect(c.barBg).not.toContain("43, 24, 79");
   expect(c.barBg).not.toContain("128, 60, 138");
  }

  // 7. Revision conflict test: Atlas saves its card (bumping world_revision) BEFORE Crown saves!
  const atlasLoad=await (await rival.request.post(host.origin+"/api/card",{
   headers:{origin:host.origin,"x-ppw-csrf":atlasCsrf},
   data:{worldId,promotionId:rivalPromotionId,showId:"atlas-1",method:"load"}
  })).json();
  const rivalParticipants=["talent-1-0","talent-1-1"].map(personId=>({personId,contractId:"deal-"+personId}));
  const atlasSave=await (await rival.request.post(host.origin+"/api/card",{
   headers:{origin:host.origin,"x-ppw-csrf":atlasCsrf},
   data:{
    worldId,promotionId:rivalPromotionId,showId:"atlas-1",method:"save",
    expectedRevision:atlasLoad.worldRevision,requestId:randomUUID(),
    runningOrder:["atlas-opener"],
    matches:[{slotId:"atlas-opener",payload:{matchType:"SINGLES",participants:rivalParticipants,
     scriptedWinner:rivalParticipants[0]!.personId,plannedFinish:"CLEAN_PIN",intent:"COMPETITIVE",plannedLengthMinutes:12}}]
   }
  })).json();
  expect(atlasSave.status).toBe("APPLIED");

  // Crown attempts Save -> stale revision keeps draft -> Crown saves cleanly!
  await page.getByRole("button",{name:"Save changes"}).click();
  await expect(page.locator(".ppw-save .ppw-save-error")).toContainText("Another manager changed the World");
  await expect(page.locator(".ppw-booking-run-sheet .ppw-match-card")).toHaveCount(2);
  await page.getByRole("button",{name:"Save changes"}).click();
  await expect(page.getByText("Show card saved",{exact:true})).toBeVisible();

  // 8. Reload & verify persistence + Edit & Cancel restoration!
  await page.reload();
  await expect(page.locator(".ppw-booking-run-sheet .ppw-match-card")).toHaveCount(2);
  await page.locator(".ppw-booking-run-sheet .ppw-match-card .ppw-expand").first().click();
  editor=page.getByRole("dialog",{name:"Edit match"});
  await expect(editor.getByRole("button",{name:"Stipulation · Hardcore / No DQ"})).toBeVisible();
  await expect(editor.getByRole("button",{name:/Championship · Crown World Championship/})).toBeVisible();
  await editor.getByRole("button",{name:/2\s*Creative/}).click();
  await expect(editor.getByRole("button",{name:"Finish · Foreign Object"})).toBeVisible();
  await expect(editor.getByLabel("Duration (minutes)")).toHaveValue("22");
  await editor.getByLabel("Duration (minutes)").fill("40");
  await editor.getByLabel("Duration (minutes)").press("Tab");
  await editor.getByRole("button",{name:"Cancel",exact:true}).click();
  await expect(page.getByRole("dialog",{name:"Edit match"})).toHaveCount(0);
  await expect(page.locator(".ppw-booking-run-sheet .ppw-match-card .ppw-booking-slot-clock").first()).toContainText("23 min"); // 22 + 1 min Title staredown!

  // 9. Capture & verify 320px, 390px, and 430px running-order and editor views (zero overflow)
  for(const width of [320,390,430]){
   await page.setViewportSize({width,height:844});
   await page.locator(".ppw-booking-run-heading").scrollIntoViewIfNeeded();
   await assertNoOverflow(page,width,"running-order");
   await page.screenshot({path:resolve(SHOT_DIR,`running-order-${width}.png`),animations:"disabled"});
   await page.locator(".ppw-booking-run-sheet .ppw-match-card .ppw-expand").first().click();
   editor=page.getByRole("dialog",{name:"Edit match"});
   await assertNoOverflow(page,width,"reopened-step1");
   if(width!==390){
    await page.screenshot({path:resolve(SHOT_DIR,`step1-${width}.png`),animations:"disabled"});
    await editor.getByRole("button",{name:/3\s*Psychology/}).click();
    await assertNoOverflow(page,width,"reopened-step3");
    await page.screenshot({path:resolve(SHOT_DIR,`step3-${width}.png`),animations:"disabled"});
   }
   await editor.getByRole("button",{name:"Close card editor"}).click();
  }

  // Zero paid provider/AI calls
  expect(host.providerRequests).toBe(0);
 }finally{
  await crownCtx.close();
  await atlasCtx.close();
  await host.close();
  await db.close();
 }
});
