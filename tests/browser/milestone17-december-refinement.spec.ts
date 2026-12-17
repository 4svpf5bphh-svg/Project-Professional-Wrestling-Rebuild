import {randomUUID} from "node:crypto";
import {mkdir} from "node:fs/promises";
import {resolve} from "node:path";
import {expect,test,type Page} from "@playwright/test";
import {postgresPool} from "../../src/db/postgres.js";
import {withWorldTransaction} from "../../src/db/transaction.js";
import {resolveCanonicalShow} from "../../src/db/resolve-canonical-show.js";
import {buildBookedSegmentPayload} from "../../src/domain/segment-booking.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId,rivalManagerId,seedMilestone8World}
 from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Use a migrated disposable PostgreSQL database.");

test("signed December workspaces retain records, private contacts, business routes and both development paths",async({page,context,browser})=>{
 test.setTimeout(180_000);
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const worldId="december-visual-"+randomUUID(),db=postgresPool(database);
 const evidence=process.env.PPW_M8_EVIDENCE,baseline=process.env.PPW_M8_BASELINE==="1";
 const showId="tv-1";
 try{
  await seedMilestone8World(db.pool,worldId,{secondManager:true});
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_worlds SET phase='RESOLVING' WHERE world_id=$1",[worldId]);
   await tx.query("UPDATE ppw_booking_drafts SET status='SUBMITTED' WHERE world_id=$1 AND draft_id=$2",[worldId,showId]);
   await tx.query(`INSERT INTO ppw_week_resource_clearances(world_id,year,week,eligible_promotions,inspected_slots,command_request_id)
    VALUES($1,1,1,1,3,'december-card')`,[worldId]);
   const entries=(ids:readonly string[])=>ids.map(personId=>({personId,contractId:"deal-"+personId}));
   for(const [position,cast] of [["alex-shelley","chris-sabin"],["samoa-joe","will-ospreay"]].entries()){
    await tx.query(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
     VALUES($1,$2,$3,$4,'MATCH',$5::jsonb)`,[worldId,showId,"bout-"+position,position,JSON.stringify({
      matchType:"SINGLES",intent:"COMPETITIVE",plannedLengthMinutes:12,plannedFinish:"CLEAN_PIN",
      participants:entries(cast),scriptedWinner:cast[0],
     })]);
   }
   const angle=buildBookedSegmentPayload({kind:"PROMO",position:2,slotId:"promo",durationMinutes:4,
    actorIds:["aj-styles"],targetIds:[],outcome:"HAPPENS"},entries(["aj-styles"]));
   await tx.query(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
    VALUES($1,$2,'promo',2,'SEGMENT',$3::jsonb)`,[worldId,showId,JSON.stringify(angle)]);
  });
  expect(await resolveCanonicalShow(db.pool,{worldId,promotionId,showId,year:1,week:1,resolutionId:"december-signed-archive"})).toBe("RECORDED");
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_worlds SET phase='OPEN',week=2 WHERE world_id=$1",[worldId]);
   await tx.query("UPDATE ppw_people SET name='Alex Shelley International Wrestling Champion' WHERE world_id=$1 AND person_id='alex-shelley'",[worldId]);
   await tx.query(`INSERT INTO ppw_dojo_enrolments(world_id,promotion_id,person_id,opened_week_index,status,lessons,match_weeks)
    VALUES($1,$2,'kurt-angle',0,'TRAINING',2,1)`,[worldId,promotionId]);
  });
  const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),database,worldId);
  const signIn=async(tab:Page,id:string,name:string)=>{
   await tab.goto(host.origin+"/#/home");
   await tab.getByRole("textbox",{name:"Player ID"}).fill(id);
   await tab.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
   await tab.getByRole("button",{name:"Sign in",exact:true}).click();
   await expect(tab.locator(".ppw-shell-brand strong")).toHaveText(name);
  };
  try{
   await signIn(page,managerId,"Crown Wrestling");
   const cdp=await context.newCDPSession(page);
   if(evidence)await mkdir(evidence,{recursive:true});
   for(const width of [320,390,430,1280]){
    const mobile=width<600,height=mobile?844:900;
    await page.setViewportSize({width,height});
    await cdp.send("Emulation.setDeviceMetricsOverride",{mobile,width,height,deviceScaleFactor:1});
    await cdp.send("Emulation.setSafeAreaInsetsOverride",{insets:mobile?{top:47,bottom:34}:{top:0,bottom:0}});
    const capture=async(name:string)=>{
     await page.evaluate(()=>window.scrollTo(0,0));
     expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),name+" overflow at "+width).toBeLessThanOrEqual(1);
     if(evidence)await page.screenshot({path:resolve(evidence,name+"-"+width+".png"),animations:"disabled"});
    };
    await page.goto(host.origin+"/#/records");
    const first=page.locator(".ppw-promotion-record-row").first();
    await expect(first).toBeVisible();
    if(!baseline){
     expect((await first.boundingBox())!.y).toBeLessThan(535);
     const relations=page.getByRole("button",{name:"Promoter Relations",exact:true});
     await expect(relations).toBeVisible();
     if(width===320){
      await relations.click();
      await page.getByRole("dialog",{name:"Promoter Relations"}).getByRole("button",{name:"Close",exact:true}).click();
      await expect(relations).toBeFocused();
     }
     await expect(first.getByText(/^1 win \/ 1 match ·/)).toBeVisible();
     const scope=page.getByRole("button",{name:"Record scope · My Promotion"});
     await scope.press("Enter");
     await expect(page.getByRole("dialog",{name:"Record scope",exact:true})).toBeVisible();
     await page.keyboard.press("Escape");
     await expect(scope).toBeFocused();
    }
    await capture("almanac");
    await page.goto(host.origin+"/#/backstage");
    await expect(page.getByRole("searchbox",{name:"Search Backstage conversations"})).toBeVisible();
    if(!baseline){
     const filterToggle=page.locator(".ppw-backstage-secondary summary");
     await filterToggle.click();
     const filters=page.getByRole("navigation",{name:"Backstage inbox views"});
     await expect(filters.getByRole("button").first()).toBeVisible();
     for(const filter of await filters.getByRole("button").all()){
      const hitArea=(await filter.boundingBox())!;
      expect(hitArea.width).toBeGreaterThanOrEqual(44);
      expect(hitArea.height).toBeGreaterThanOrEqual(44);
      expect(await filter.evaluate(button=>button.scrollWidth-button.clientWidth),
       `${await filter.textContent()} clips at ${width}px`).toBeLessThanOrEqual(1);
     }
     await filterToggle.click();
    }
    await capture("backstage-inbox");
    await page.getByRole("button",{name:"People",exact:true}).click();
    const search=page.getByRole("searchbox",{name:"Search Backstage people"});
    await search.fill("Alex Shelley");
    if(!baseline){
     await expect(search).toHaveCSS("border-top-width","0px");
     await expect(page.getByText("1 of 1 person",{exact:true})).toBeVisible();
     await expect(page.getByRole("navigation",{name:"Promotion navigation"})).toBeHidden();
    }
    await search.blur();
    await capture("backstage-people");
    await page.getByRole("button",{name:/Alex Shelley.*Conversation/}).click();
    await expect(page.getByLabel(/Conversation with Alex Shelley/)).toBeVisible();
    if(!baseline){
     await expect(page.locator(".ppw-backstage-date").first()).toHaveText("Y1 W1");
     await expect(page.getByText(/1 week remaining/)).toBeVisible();
     if(width<=350){
      const name=page.locator(".ppw-backstage-phone-identity");
      const back=page.getByRole("button",{name:"Back to People",exact:true});
      const details=page.getByRole("button",{name:/View Alex Shelley.*wrestler dossier/});
      const [identity,backBox,detailsBox]=await Promise.all([name.boundingBox(),back.boundingBox(),details.boundingBox()]);
      expect(identity!.y).toBeGreaterThanOrEqual(backBox!.y+backBox!.height-1);
      expect(identity!.y).toBeGreaterThanOrEqual(detailsBox!.y+detailsBox!.height-1);
      expect(identity!.width).toBeGreaterThan(150);
     }
    }
    await expect(page.getByRole("navigation",{name:"Promotion navigation"})).toBeHidden();
    await capture("backstage-conversation");
    await page.getByRole("button",{name:"Back to People",exact:true}).click();
    await expect(page.getByRole("button",{name:/Alex Shelley.*Conversation/})).toBeFocused();
    await page.goto(host.origin+"/#/business-standing");
    await expect(page.getByRole("heading",{name:"Company Standing",level:1})).toBeVisible();
    if(!baseline)await page.getByRole("tab",{name:"Identity",exact:true}).click();
    const style=page.getByText("House style",{exact:true});
    await expect(style).toBeVisible();
    if(!baseline){
     await expect(page.getByRole("button",{name:"← Business",exact:true})).toHaveCount(1);
     await expect(page.getByRole("button",{name:"← Back",exact:true})).toHaveCount(0);
     const houseStyle=page.locator("section.ppw-house-style");
     await expect(houseStyle.getByRole("heading",{name:"House style",exact:true})).toBeVisible();
     const shares=houseStyle.getByRole("slider");
     await expect(shares).toHaveCount(4);
     for(const share of await shares.all()){
      await expect(share).toBeVisible();
      expect((await share.boundingBox())!.height).toBeGreaterThanOrEqual(44);
     }
    }
    await capture("business-standing");
    await page.goto(host.origin+"/#/career");
    await expect(page.getByRole("heading",{name:"Making Stars",exact:true})).toBeVisible();
    await expect(page.getByRole("button",{name:"Choose roster wrestler",exact:true})).toBeVisible();
    await capture("making-stars");
    await page.getByRole("button",{name:"Developmental Dojo",exact:true}).click();
    await expect(page.getByRole("progressbar",{name:"Lessons for Kurt Angle"})).toBeVisible();
    await expect(page.getByRole("progressbar",{name:"Match weeks for Kurt Angle"})).toHaveAttribute("value","1");
    if(!baseline){
     await expect(page.getByText("Awaiting Trainer",{exact:true})).toBeVisible();
     await expect(page.getByText(/Lessons are paused until a Trainer is hired/)).toBeVisible();
    }
    await capture("dojo");
   }
   await page.goto(host.origin+"/#/results");
   await expect(page.getByText(baseline?"2 matches · 1 angles":"2 matches · 1 angle",{exact:true})).toBeVisible();
   const other=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:844},isMobile:true});
   try{
    const tab=await other.newPage();
    await signIn(tab,rivalManagerId,"Atlas Wrestling");
    await tab.goto(host.origin+"/#/backstage");
    await tab.getByRole("button",{name:"People",exact:true}).click();
    await tab.getByRole("searchbox",{name:"Search Backstage people"}).fill("Alex Shelley");
    await expect(tab.getByText("No people match your search.")).toBeVisible();
   }finally{await other.close();}
   expect(host.providerRequests).toBe(0);
  }finally{await host.close();}
 }finally{await db.close();}
});

