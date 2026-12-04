import type {SqlRows} from "../../src/db/world-operations.js";
import {createHash,randomUUID} from "node:crypto";
import {mkdir} from "node:fs/promises";
import {join,resolve} from "node:path";
import {expect,test,type Locator} from "@playwright/test";
import {postgresPool,withSqlClient} from "../../src/db/postgres.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId,seedMilestone8World}
 from "../fixtures/milestone8-local-world.js";

// Populate one published fixture week directly. The visual journey exercises
// signed reads and never invokes World Lock or external storage/providers.
async function seedPublishedWeek(tx:SqlRows,world:string){
 const ids=["samoa-joe","will-ospreay","aj-styles","kurt-angle"];
 const participants=ids.map(personId=>({personId,contractId:"deal-"+personId}));
 const match={matchType:"SINGLES",family:"INDIVIDUAL",participants,
  sides:participants.map((person,index)=>({sideId:"ABCD"[index],participants:[person]})),
  intent:"TECHNICAL",plannedFinish:"CLEAN_PIN",plannedLengthMinutes:24};
 const angle={kind:"PROMO",participants:[participants[0]],actorIds:[ids[0]],targetIds:[]};
 await tx.query("UPDATE ppw_worlds SET week=2 WHERE world_id=$1",[world]);
 await tx.query("UPDATE ppw_booking_drafts SET week=week+1 WHERE world_id=$1 AND draft_id<>'the-lottery'",[world]);
 await tx.query("DELETE FROM ppw_booking_drafts WHERE world_id=$1 AND draft_id='the-lottery'",[world]);
 await tx.query("UPDATE ppw_contracts SET expires_week_index=51 WHERE world_id=$1 AND expires_week_index<10",[world]);
 for(const [id,name,premium] of [["v1-tv","Ascension",false],["v1-ppv","The Lottery",true]] as const){
  const kind=premium?"PREMIUM":"REGULAR";
  const series=premium?"lottery-series":promotionId+"-flagship";
  const receipt={worldId:world,promotionId,showId:id,year:1,week:1,resolutionId:"certified-"+id,
   crowdResponse:82,matches:[{matchId:"main",position:0,crowdResponse:88,actualFinish:"CLEAN_PIN",actualWinnerSide:"A"}],
   segments:[{slotId:"promo",position:1,kind:"PROMO",outcome:"HAPPENS",crowdResponse:76,ratingStars:3.75}]};
  const json=JSON.stringify(receipt);
  await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,show_day,
   booking_class,event_type,show_name,show_series_id) VALUES($1,$2,$3,1,1,'SUBMITTED',$4,$5,$6,$7,$8)`,
   [world,id,promotionId,premium?7:3,kind,premium?"MAJOR":"REGULAR",name,series]);
  await tx.query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,
   crowd_response,receipt_json,receipt_digest) VALUES($1,$2,$3,1,1,$4,82,$5::jsonb,$6)`,
   [world,promotionId,id,receipt.resolutionId,json,createHash("sha256").update(json).digest("hex")]);
  await tx.query(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
   VALUES($1,$2,'main',0,'MATCH',$3::jsonb),($1,$2,'promo',1,'SEGMENT',$4::jsonb)`,
   [world,id,JSON.stringify(match),JSON.stringify(angle)]);
  await tx.query(`INSERT INTO ppw_completed_show_matches(world_id,show_id,match_id,position,crowd_response,actual_finish,actual_winner_side)
   VALUES($1,$2,'main',0,88,'CLEAN_PIN','A')`,[world,id]);
  await tx.query(`INSERT INTO ppw_completed_match_evidence(world_id,show_id,match_id,evidence_json)
   VALUES($1,$2,'main',$3::jsonb)`,[world,id,JSON.stringify({booking:{participants:ids}})]);
  await tx.query(`INSERT INTO ppw_completed_match_report_facts(world_id,show_id,match_id,rating_stars,execution_quality,
   chemistry_modifier,actual_minutes) VALUES($1,$2,'main',4.25,87,0,24)`,[world,id]);
  await tx.query(`INSERT INTO ppw_completed_show_segments(world_id,show_id,slot_id,position,kind,authored_outcome,crowd_response)
   VALUES($1,$2,'promo',1,'PROMO','HAPPENS',76)`,[world,id]);
  await tx.query(`INSERT INTO ppw_show_economics(world_id,show_id,promotion_id,year,week,
   attendance,expected_demand,gate_revenue,venue_cost,production_cost,travel_cost,
   appearance_fees,total_cost,net_result,incremental_cash,audience_format,tv_household_rating,estimated_viewers,ppv_buys)
   VALUES($1,$2,$3,1,1,2400,2500,120000,10000,14000,0,8000,32000,88000,88000,$4,$5,$6,$7)`,
   [world,id,promotionId,premium?"PPV":"TV",premium?null:.86,premium?null:861000,premium?22500:null]);
 }
 await tx.query(`INSERT INTO ppw_staff_show_reports(world_id,show_id,promotion_id,reporter_name,analysis_json)
  VALUES($1,'v1-tv',$2,'Jamie Calder',$3::jsonb)`,[world,promotionId,JSON.stringify({
   headline:"A stronger main event",recommendation:"Let the rivalry breathe before its next title match.",
   praise:"The crowd stayed with the four-way.",concern:"Give the next card a clearer opening.",reviewedMatches:1
  })]);
 await tx.query("INSERT INTO ppw_world_news_weeks(world_id,year,week) VALUES($1,1,1)",[world]);
 await tx.query(`INSERT INTO ppw_world_news_awards(world_id,year,week,kind,promotion_id,promotion_name,show_id,
  show_name,slot_id,title,people_names,rating,rating_unit)
  VALUES($1,1,1,'MATCH',$2,'Crown Wrestling','v1-tv','Ascension','main',
   'Four contenders fight for the spotlight',ARRAY['Samoa Joe','Will Ospreay','AJ Styles','Kurt Angle'],4.25,'STARS'),
  ($1,1,1,'ANGLE',$2,'Crown Wrestling','v1-tv','Ascension','promo',
   'The champion draws a line',ARRAY['Samoa Joe'],76,'CROWD')`,[world,promotionId]);
 await tx.query(`INSERT INTO ppw_annual_premium_plans(world_id,promotion_id,year,events,tier_at_commit,confirmed_week_index)
  VALUES($1,$2,1,'[{"week":12,"seriesId":"lottery-series"},{"week":29,"seriesId":"lottery-series"},{"week":46,"seriesId":"lottery-series"}]',
   'LOCAL',0)`,[world,promotionId]);
}

test.skip(!process.env.PPW_M8_DATABASE_URL,"Requires disposable signed PostgreSQL.");

test("signed iPhone refinement workspaces remain readable and reachable",async({page,context,browserName})=>{
 test.setTimeout(480_000);
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const world="iphone-v1-"+randomUUID();
 const evidence=process.env.PPW_M8_EVIDENCE;
 const baseline=process.env.PPW_M8_BASELINE==="1";
 const db=postgresPool(database);
 try{
  await seedMilestone8World(db.pool,world,{commercial:true});
  await withSqlClient(db.pool,async tx=>{
   await seedPublishedWeek(tx,world);
   await tx.query("UPDATE ppw_show_series SET cadence_weeks=2 WHERE world_id=$1 AND series_id=$2",
    [world,promotionId+"-flagship"]);
   await tx.query("UPDATE ppw_show_series SET anchor_week=45 WHERE world_id=$1 AND series_id='lottery-series'",[world]);
   await tx.query("UPDATE ppw_people SET name='AJ Styles International Wrestling Champion' WHERE world_id=$1 AND person_id='aj-styles'",[world]);
   await tx.query("INSERT INTO ppw_tag_teams(world_id,team_id,name,status) VALUES($1,'machine-guns','Motor City Machine Guns','ACTIVE')",[world]);
   await tx.query(`INSERT INTO ppw_tag_team_members(world_id,team_id,person_id)
    VALUES($1,'machine-guns','alex-shelley'),($1,'machine-guns','chris-sabin')`,[world]);
   await tx.query(`INSERT INTO ppw_championships(world_id,promotion_id,championship_id,name,division,status,prestige,current_reign_id)
    VALUES($1,$2,'crown-tag','Crown Tag Championship','TAG','ACTIVE',72,'fixture-tag-reign')`,[world,promotionId]);
   await tx.query(`INSERT INTO ppw_championship_reigns(world_id,promotion_id,championship_id,reign_id,holder_type,team_id,status,start_week_index)
    VALUES($1,$2,'crown-tag','fixture-tag-reign','TEAM','machine-guns','ACTIVE',0)`,[world,promotionId]);
   await tx.query(`INSERT INTO ppw_trios(world_id,trio_id,name,status,naming_promotion_id,formed_week_index)
    VALUES($1,'main-event-trio','Main Event Alliance','ACTIVE',$2,0)`,[world,promotionId]);
   await tx.query(`INSERT INTO ppw_trio_members(world_id,trio_id,person_id)
    VALUES($1,'main-event-trio','aj-styles'),($1,'main-event-trio','samoa-joe'),($1,'main-event-trio','will-ospreay')`,[world]);
  });
  const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),database,world);
  try{
   const go=(route:string)=>page.goto(host.origin+"/#/"+route);
   const cdp=browserName==="chromium"?await context.newCDPSession(page):null;
   const capture=async(name:string,target?:Locator)=>{
    if(target)await expect(target).toBeVisible();
    for(const width of [320,390,430,1280]){
     const mobile=width<600;
     await page.setViewportSize({width,height:mobile?844:900});
     if(cdp){
      await cdp.send("Emulation.setDeviceMetricsOverride",{mobile,width,height:mobile?844:900,deviceScaleFactor:1});
      await cdp.send("Emulation.setTouchEmulationEnabled",{enabled:mobile});
     }
     await cdp?.send("Emulation.setSafeAreaInsetsOverride",{insets:mobile?{top:47,bottom:34}:{top:0,bottom:0}});
     await page.evaluate(async()=>{await document.fonts.ready;});
     if(target)await target.evaluate(node=>node.scrollIntoView({block:"center"}));
     else await page.evaluate(()=>window.scrollTo(0,0));
     const sizes=await page.evaluate(()=>{
      const dock=document.querySelector(".ppw-bottom-navigation")?.getBoundingClientRect();
      return {overflow:document.documentElement.scrollWidth-innerWidth,
       dockBottom:dock?.height?innerHeight-dock.bottom:null};
     });
     if(!baseline){
      expect.soft(sizes.overflow,name+" at "+width+" px").toBeLessThanOrEqual(1);
      if(cdp&&mobile&&sizes.dockBottom!==null)expect.soft(sizes.dockBottom).toBeGreaterThanOrEqual(34);
     }
     if(evidence)await page.screenshot({path:join(evidence,name+"-"+width+".png"),animations:"disabled"});
    }
    await page.setViewportSize({width:390,height:844});
    await cdp?.send("Emulation.setTouchEmulationEnabled",{enabled:true});
    await cdp?.send("Emulation.setSafeAreaInsetsOverride",{insets:{top:47,bottom:34}});
   };
   if(evidence)await mkdir(evidence,{recursive:true});
   await go("home");
   await page.getByRole("textbox",{name:"Player ID"}).fill(managerId);
   await page.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
   await page.getByRole("button",{name:"Sign in",exact:true}).click();
   await expect(page.locator(".ppw-shell-brand strong")).toHaveText("Crown Wrestling");

   await go("contracts");
   const payroll=page.getByText("WEEKLY GUARANTEED PAYROLL",{exact:true});
   await expect(payroll).toBeVisible();
   await capture("contracts");
   await capture("contract-exposure",page.locator(".ppw-contract-exposure"));
   await go("roster");
   await page.locator(".ppw-directory-list .ppw-wrestler-card").filter({hasText:"Alex Shelley"}).first().click();
   const dossier=page.getByRole("dialog",{name:"Wrestler dossier"});
   await expect(dossier.getByRole("heading",{name:"Alex Shelley",level:1})).toBeVisible();
   const contractLink=dossier.getByRole("button",{name:"Manage contract",exact:true}).first();
   {
    await contractLink.click();
    await expect(payroll).toBeVisible();
    await capture("dossier-contracts");
    await page.getByRole("button",{name:"← Back",exact:true}).first().click();
    await expect(page.locator(".ppw-directory-list .ppw-wrestler-card").first()).toBeVisible();
   }

   await go("industry");
   await expect(page.getByRole("navigation",{name:"World workspaces"})).toBeVisible();
   await capture("industry");
   const era=page.locator(".ppw-industry-era");
   if(await era.count())await capture("industry-era",era);
   await page.getByRole("button",{name:"Promoter Relations",exact:true}).click();
   const relations=page.getByRole("dialog",{name:"Promoter Relations"});
   await capture("promoter-relations",relations);
   await page.keyboard.press("Escape");
   await go("news");
   await expect(page.getByRole("button",{name:"Make a media play"})).toBeVisible();
   await capture("media");
   await capture("media-highlights",page.locator(".ppw-news-poster").first());
   await capture("media-angle",page.locator(".ppw-news-poster").last());

   await go("calendar");
   await capture("calendar",page.getByRole("heading",{name:"Show Calendar",exact:true}));
   await capture("annual-plan",page.getByRole("button",{name:"Save revised year",exact:true}));
   await page.getByRole("button",{name:"Recurring shows",exact:true}).click();
   await page.locator(".ppw-calendar-series").filter({hasText:"The Lottery"}).getByRole("button",{name:"Edit",exact:true}).click();
   await capture("recurring-events",page.getByRole("combobox",{name:"Repeat frequency"}));
   await go("planner");
   await capture("planner",page.getByRole("button",{name:"Edit card",exact:true}).first());

   await go("staff");
   await page.getByRole("button",{name:"My Staff",exact:true}).click();
   await capture("staff",page.locator(".ppw-staff-role-row").filter({hasText:/ROAD AGENT/i}).first());
   await go("gorilla");
   await capture("gorilla",page.getByRole("heading",{name:"At the curtain",exact:true}));
   await go("career");
   await expect(page.getByRole("button",{name:"Choose roster wrestler",exact:true})).toBeVisible();
   await capture("making-stars");
   await page.getByRole("button",{name:"Choose roster wrestler",exact:true}).click();
   await capture("career-picker",page.getByRole("searchbox",{name:/search roster for career development/i}));
   if(!baseline)await page.keyboard.press("Escape");
   await page.getByRole("button",{name:"Developmental Dojo",exact:true}).click();
   await expect(page.locator(".ppw-dojo-panel")).toBeVisible();
   await capture("dojo");

   await go("championships");
   await capture("championships",page.locator(".ppw-belt-crowned.ppw-belt-singles").first());
   const tag=page.locator(".ppw-belt-crowned.ppw-belt-tag").first();
   await capture("tag-championships",tag);
   if(!baseline)await expect(tag.locator(".ppw-belt-champion-portrait")).toHaveCount(2);
   await go("teams");
   await expect(page.getByRole("navigation",{name:"Talent workspaces"})).toBeVisible();
   await capture("teams",page.locator(".ppw-pair-list .ppw-pair-card").first());
   await page.getByRole("button",{name:"Trios",exact:true}).click();
   await capture("trios",page.locator(".ppw-trio-card").first());
   await go("tournaments");
   await expect(page.getByRole("navigation",{name:"Talent workspaces"})).toBeVisible();
   const seed=page.getByRole("button",{name:/^Seed 1 ·/}).first();
   await seed.click();
   await capture("tournament-seed-picker",page.getByRole("dialog",{name:"Seed 1",exact:true}));
   await page.keyboard.press("Escape");
   if(!baseline)await expect(seed).toBeFocused();

   await go("business-standing");
   await capture("business-standing",page.locator(".ppw-business-growth"));
   await page.getByText("House style",{exact:true}).click();
   await capture("house-style",page.locator(".ppw-house-style-controls"));
   await go("business");
   await capture("business");
   await go("finances");
   await capture("finances");
   await go("achievements");
   await capture("achievements",page.getByRole("heading",{name:/achievement/i}).first());
   await go("legends");
   await capture("legends",page.locator(".ppw-legend-content"));

   await go("backstage");
   const shelley=page.getByRole("button",{name:/Alex Shelley/}).first();
   await expect(shelley).toBeVisible();
   await capture("backstage-inbox");
   await page.getByRole("button",{name:"People",exact:true}).click();
   await capture("backstage-people",page.getByRole("heading",{name:"People",exact:true}));
   await page.getByRole("button",{name:"Inbox",exact:true}).click();
   await shelley.click();
   await expect(page.getByLabel("Conversation with Alex Shelley")).toBeVisible();
   await capture("backstage-thread");

   await go("home");
   const recap=page.getByRole("region",{name:"Weekly recap"});
   await recap.getByRole("button",{name:"Read recap",exact:true}).click();
   for(const name of ["gate","match","broadcast","agent","next-move"]){
    await capture("recap-"+name,recap.locator("article:visible").first());
    if(name!=="next-move")await recap.getByRole("button",{name:"Next",exact:true}).click();
   }
   await go("results");
   const tape=page.getByRole("button",{name:/Ascension.*Read ringside report/i});
   await capture("tape-library",tape);
   await tape.click();
   await capture("results-header",page.locator(".ppw-ringside-masthead").first());
   const contenders=page.getByLabel("Match competitors").first();
   await capture("results-four-way",contenders);
   if(!baseline){
    await expect(contenders.locator(".ppw-result-photo")).toHaveCount(4);
    await expect(contenders.getByText("WINNER",{exact:true})).toBeVisible();
   }

   expect(host.providerRequests).toBe(0);
   const [state]=await withSqlClient(db.pool,tx=>tx.query<{week:number;phase:string}>(
    "SELECT week,phase FROM ppw_worlds WHERE world_id=$1",[world]));
   expect(state).toEqual({week:2,phase:"OPEN"});
  }finally{await host.close();}
 }finally{await db.close();}
});
