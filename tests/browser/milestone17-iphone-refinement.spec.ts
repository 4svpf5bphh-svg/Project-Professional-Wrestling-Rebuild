import {revealAllOwnedResults} from "../fixtures/reveal-results.js";
import type {CompletedMatchEvidence} from "../../src/domain/completed-match-evidence.js";
import type {SqlRows} from "../../src/db/world-operations.js";
import {loadRingsideCommentary} from "../../src/db/ringside-commentary.js";
import {processWorldUpdate,startWorldUpdating} from "../../src/db/world-updating.js";
import {openAiIncentiveModel} from "../../src/domain/openai-incentive-policy.js";
import {createHash,randomUUID} from "node:crypto";
import {mkdir} from "node:fs/promises";
import {join,resolve} from "node:path";
import {expect,test,type Locator,type Page} from "@playwright/test";
import {postgresPool,withSqlClient} from "../../src/db/postgres.js";
import {withWorldTransaction} from "../../src/db/transaction.js";
import {settleCertifiedWorldLegends} from "../../src/db/legends-settlement.js";
import {findLegend} from "../../src/domain/legends-catalogue.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId,rivalManagerId,rivalPromotionId,seedMilestone8World}
 from "../fixtures/milestone8-local-world.js";

// Populate one published fixture week directly. The visual journey exercises
// signed reads and never invokes World Lock or external storage/providers.
async function seedPublishedWeek(tx:SqlRows,world:string){
 const ids=["samoa-joe","will-ospreay","aj-styles","legend:bret-hart:0"];
 const participants=ids.map(personId=>({personId,contractId:"deal-"+personId}));
 const match={matchType:"SINGLES",family:"INDIVIDUAL",participants,
  sides:participants.map((person,index)=>({sideId:"ABCD"[index],participants:[person]})),
  intent:"TECHNICAL",plannedFinish:"CLEAN_PIN",plannedLengthMinutes:24,scriptedWinnerSide:"A",scriptedWinner:ids[0]};
 const angle={kind:"PROMO",participants:[participants[0]],actorIds:[ids[0]],targetIds:[]};
 for(const [personId,name] of [["legend:bret-hart:0","Bret Hart"],["legend:road-warriors:0","Road Warrior Hawk"],
  ["legend:road-warriors:1","Road Warrior Animal"]] as const){
  await tx.query("INSERT INTO ppw_people(world_id,person_id,name,booking_division) VALUES($1,$2,$3,'MEN')",[world,personId,name]);
  await tx.query(`INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,family,status,remaining_dates,expires_week_index)
   VALUES($1,$2,$3,$4,'LIMITED_NON_EXCLUSIVE','SIGNED',36,51)`,[world,"deal-"+personId,personId,promotionId]);
 }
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
  const evidence:CompletedMatchEvidence={matchId:"main",
   booking:{family:"INDIVIDUAL",participants:ids,scriptedWinnerSide:"A",plannedFinish:"CLEAN_PIN"},
   resolution:{actualWinnerSide:"A",actualFinish:"CLEAN_PIN"}};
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
   VALUES($1,$2,'main',$3::jsonb)`,[world,id,JSON.stringify(evidence)]);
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
   'Four contenders fight for the spotlight',ARRAY['Samoa Joe','Will Ospreay','AJ Styles','Bret Hart'],4.25,'STARS'),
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
   // Show the same Rivalry Cycle era and artwork as the owner reference.
   await tx.query("UPDATE ppw_worlds SET seed='3' WHERE world_id=$1",[world]);
   await tx.query(`INSERT INTO ppw_kp_results_skins(player_id,style) VALUES($1,'RETRO_BOOKER_02')
    ON CONFLICT(player_id) DO UPDATE SET style=excluded.style`,[managerId]);
   await tx.query(`INSERT INTO ppw_kp_series_posters(world_id,promotion_id,series_id,player_id,style)
    VALUES($1,$2,'lottery-series',$3,'INFERNO')`,[world,promotionId,managerId]);
   await tx.query("UPDATE ppw_show_series SET cadence_weeks=2 WHERE world_id=$1 AND series_id=$2",
    [world,promotionId+"-flagship"]);
   await tx.query("UPDATE ppw_show_series SET anchor_week=45 WHERE world_id=$1 AND series_id='lottery-series'",[world]);
   await tx.query("UPDATE ppw_people SET name='AJ Styles International Wrestling Champion' WHERE world_id=$1 AND person_id='aj-styles'",[world]);
   await tx.query(`INSERT INTO ppw_backstage_requests(world_id,request_id,promotion_id,person_id,
    kind,created_week_index,source_contract_id)
    VALUES($1,'styles-reply',$2,'aj-styles','MORALE',1,'deal-aj-styles')`,[world,promotionId]);
   await tx.query(`INSERT INTO ppw_programmes(world_id,promotion_id,programme_id,status,heat,repetition,started_week_index)
    VALUES($1,$2,'spotlight-rivalry','ACTIVE',60,0,0)`,[world,promotionId]);
   await tx.query(`INSERT INTO ppw_programme_side_refs(world_id,promotion_id,programme_id,side,position,ref_kind,ref_id)
    VALUES($1,$2,'spotlight-rivalry','A',0,'PERSON','samoa-joe'),($1,$2,'spotlight-rivalry','B',0,'PERSON','will-ospreay')`,[world,promotionId]);
   await tx.query("INSERT INTO ppw_tag_teams(world_id,team_id,name,status) VALUES($1,'road-warriors','The Road Warriors','ACTIVE')",[world]);
   await tx.query(`INSERT INTO ppw_tag_team_members(world_id,team_id,person_id)
    VALUES($1,'road-warriors','legend:road-warriors:0'),($1,'road-warriors','legend:road-warriors:1')`,[world]);
   await tx.query(`INSERT INTO ppw_championships(world_id,promotion_id,championship_id,name,division,status,prestige,current_reign_id)
    VALUES($1,$2,'crown-tag','Crown Tag Championship','TAG','ACTIVE',72,'fixture-tag-reign')`,[world,promotionId]);
   await tx.query(`INSERT INTO ppw_championship_reigns(world_id,promotion_id,championship_id,reign_id,holder_type,team_id,status,start_week_index)
    VALUES($1,$2,'crown-tag','fixture-tag-reign','TEAM','road-warriors','ACTIVE',0)`,[world,promotionId]);
   await tx.query(`INSERT INTO ppw_trios(world_id,trio_id,name,status,naming_promotion_id,formed_week_index)
    VALUES($1,'main-event-trio','Main Event Alliance','ACTIVE',$2,0)`,[world,promotionId]);
   await tx.query(`INSERT INTO ppw_trio_members(world_id,trio_id,person_id)
    VALUES($1,'main-event-trio','aj-styles'),($1,'main-event-trio','samoa-joe'),($1,'main-event-trio','will-ospreay')`,[world]);
  });
  const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),database,world);
  const introRequests:string[]=[];
  page.on("request",request=>{
   if(new URL(request.url()).pathname.startsWith("/cinematics/broadcast-v1/"))introRequests.push(request.url());
  });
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
      const phoneHeader=document.querySelector(".ppw-messenger > .ppw-persona-header, .ppw-messenger .ppw-backstage-phone-header");
      return {overflow:document.documentElement.scrollWidth-innerWidth,
       dockBottom:dock?.height?innerHeight-dock.bottom:null,
       phoneTop:phoneHeader?.getBoundingClientRect().top??null};
     });
     if(!baseline){
      expect.soft(sizes.overflow,name+" at "+width+" px").toBeLessThanOrEqual(1);
      if(cdp&&mobile&&sizes.dockBottom!==null)expect.soft(sizes.dockBottom).toBeGreaterThanOrEqual(34);
      if(cdp&&mobile&&sizes.phoneTop!==null)expect.soft(sizes.phoneTop).toBeGreaterThanOrEqual(47);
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

   await go("results");
   const tape=page.getByRole("button",{name:/Ascension.*Read ringside report/i});
   await capture("tape-library",tape);
   if(!baseline)await expect(page.getByRole("button",{name:/The Lottery.*Read ringside report/i})
    .locator("[data-poster='inferno']")).toBeVisible();
   await tape.click();
   if(!baseline)await revealAllOwnedResults(page);
   await capture("results-header",page.locator(".ppw-ringside-meta").first());
   const contenders=page.getByLabel("Match competitors").first();
   if(!baseline){
    await contenders.scrollIntoViewIfNeeded();
    await expect.poll(()=>contenders.locator("img").evaluateAll(images=>images.some(image=>
     image instanceof HTMLImageElement&&image.naturalWidth>0))).toBe(true);
   }
   await capture("results-four-way",contenders);
   if(!baseline){
    await expect(contenders.locator(".ppw-result-photo")).toHaveCount(4);
    await expect(contenders.getByText("WINNER",{exact:true})).toBeVisible();
   }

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
   await capture("industry-era",era);
   if(!baseline){
    const art=era.locator(".ppw-legacy-artwork");
    await expect(era.getByRole("heading",{name:"Rivalry Cycle"})).toBeVisible();
    await expect(art).toHaveAttribute("src","/branding/arena-pulse/legacy/era-stories.webp");
    await expect.poll(()=>art.evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBeGreaterThan(0);
    for(const width of [320,390,430]){
     await page.setViewportSize({width,height:844});
     const geometry=await art.evaluate((img:HTMLImageElement)=>{
      const art=img.getBoundingClientRect(),copy=img.nextElementSibling!.getBoundingClientRect();
      return {widthDelta:Math.abs(art.width-copy.width),ratio:art.width/art.height,
       naturalRatio:img.naturalWidth/img.naturalHeight,verticalGap:copy.top-art.bottom};
     });
     expect(geometry.widthDelta).toBeLessThanOrEqual(1);
     expect(geometry.ratio).toBeCloseTo(geometry.naturalRatio,2);
     expect(geometry.verticalGap).toBeGreaterThanOrEqual(0);
    }
    const search=page.getByRole("searchbox",{name:"Search promotions"});
    const sort=page.getByRole("combobox",{name:"Sort by"});
    await expect(search.locator("..")).toHaveCSS("background-color","rgb(19, 38, 56)");
    await expect(sort).toHaveCSS("background-color","rgb(25, 44, 64)");
    await expect(sort).toHaveValue("REACH");
    await sort.selectOption("NAME");
    await expect(sort).toHaveValue("NAME");
    await search.fill("terms that match no company");
    await expect(page.getByText(/No companies match/)).toBeVisible();
    await search.clear();
    await expect(page.getByText(/No companies match/)).toHaveCount(0);
    await sort.selectOption("REACH");
    await capture("industry-controls",search);
   }
   await page.getByRole("button",{name:"Promoter Relations",exact:true}).click();
   const relations=page.getByRole("dialog",{name:"Promoter Relations"});
   await capture("promoter-relations",relations);
   await page.keyboard.press("Escape");
   await go("news");
   await expect(page.getByRole("navigation",{name:"News desks"}).getByRole("button")).toHaveCount(2);
   await expect(page.getByRole("button",{name:"Make a media play"})).toHaveCount(0);
   await expect(page.getByRole("button",{name:"Promoter Relations",exact:true})).toBeVisible();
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
   const story=page.locator(".ppw-planner-story-lane").filter({hasText:/Samoa Joe.*Will Ospreay/}).first();
   await capture("storyline-grid",story);
   if(!baseline){
    await expect(story.locator(".ppw-planner-story-beat")).toHaveCount(7);
    await expect(story.getByRole("button",{name:/^Plan week \d+, year 1 · /}).first()).toHaveText("+");
   }

   await go("staff");
   await page.getByRole("button",{name:"My Staff",exact:true}).click();
   const agent=page.locator(".ppw-staff-role-row").filter({hasText:/ROAD AGENT/i}).first();
   await capture("staff",agent);
   if(!baseline){
    const stats=agent.locator(".ppw-staff-role-info > .ppw-staff-attribute-list meter");
    await expect(stats).toHaveCount(4);
    expect(await stats.evaluateAll(meters=>meters.every(meter=>meter.getBoundingClientRect().width>=24))).toBe(true);
   }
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
   if(!baseline){
    const portraits=tag.locator(".ppw-belt-champion-portrait");
    await expect(portraits).toHaveCount(2);
    await expect.poll(()=>portraits.evaluateAll(images=>images.every(image=>(image as HTMLImageElement).naturalWidth>0))).toBe(true);
   }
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
   if(!baseline)await page.getByRole("tab",{name:"Identity",exact:true}).click();
   await page.getByText("House style",{exact:true}).click();
   await capture("house-style",page.locator(".ppw-house-style-controls"));
   if(!baseline){
    const colours=await page.getByRole("slider").evaluateAll(sliders=>sliders.map(slider=>getComputedStyle(slider).accentColor));
    expect(new Set(colours)).toEqual(new Set(["rgb(94, 212, 232)","rgb(232, 189, 105)","rgb(155, 183, 229)","rgb(197, 160, 232)"]));
   }
   await go("business");
   await capture("business");
   await go("finances");
   await capture("finances");
   await go("achievements");
   await capture("achievements",page.getByRole("heading",{name:/achievement/i}).first());
   await go("legends");
   await capture("legends",page.locator(".ppw-legend-content"));
   if(!baseline){
    const search=page.getByRole("searchbox",{name:"Search Legends"});
    await expect(search.locator("..")).toHaveCSS("background-color","rgb(19, 38, 56)");
    await expect(search.locator("..").locator(".ppw-v22-search-icon")).toBeVisible();
    await search.fill("terms that match no legend");
    await expect(page.getByText("No Legends match this search.")).toBeVisible();
    await search.clear();
    await capture("legends-search",search);
   }

   await go("backstage");
   const shelley=page.getByRole("button",{name:/Alex Shelley/}).first();
   await expect(shelley).toBeVisible();
   await capture("backstage-inbox");
   if(!baseline){
    const back=page.getByRole("button",{name:"Leave Backstage",exact:true});
    await expect(back).toHaveCSS("background-color","rgb(25, 44, 64)");
    await expect(back).toHaveCSS("min-height","44px");
    const reply=page.getByRole("button",{name:/AJ Styles International/}).getByText("REPLY",{exact:true});
    await expect(reply).toHaveCSS("display","grid");
    await expect(reply).toHaveCSS("align-items","center");
    await expect(reply).toHaveCSS("justify-items","center");
   }
   await page.getByRole("button",{name:"People",exact:true}).click();
   const people=page.getByRole("heading",{name:"People",exact:true});
   await capture("backstage-people",people);
   if(!baseline){
    await expect(people).toHaveCSS("color","rgb(237, 246, 255)");
    await expect(page.getByRole("button",{name:"People",exact:true})).toHaveCSS("background-color","rgb(35, 67, 86)");
   }
   await page.getByRole("button",{name:"Inbox",exact:true}).click();
   await shelley.click();
   await expect(page.getByLabel("Conversation with Alex Shelley")).toBeVisible();
   await capture("backstage-thread");
   if(!baseline){
    await page.setViewportSize({width:320,height:844});
    await expect(page.locator(".ppw-backstage-phone-avatar")).toHaveText("AS");
    await expect(page.locator(".ppw-backstage-phone-avatar")).toBeVisible();
   }

   await go("home");
   const recap=page.getByRole("region",{name:"Weekly recap"});
   await recap.getByRole("button",{name:"Read recap",exact:true}).click();
   for(const name of ["gate","match","broadcast","agent","next-move"]){
    await capture("recap-"+name,recap.locator("article:visible").first());
    if(name!=="next-move")await recap.getByRole("button",{name:"Next",exact:true}).click();
   }
   expect(host.providerRequests).toBe(0);
   expect(introRequests).toEqual([]);
   const [state]=await withSqlClient(db.pool,tx=>tx.query<{week:number;phase:string}>(
    "SELECT week,phase FROM ppw_worlds WHERE world_id=$1",[world]));
   expect(state).toEqual({week:2,phase:"OPEN"});
  }finally{await host.close();}
 }finally{await db.close();}
});

test("signed Staff Meeting groups private advice and keeps settings and consultation optional",async({page,browser})=>{
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const world="d1-staff-"+randomUUID();
 const db=postgresPool(database);
 try{
  await seedMilestone8World(db.pool,world,{secondManager:true,commercial:true});
  await withSqlClient(db.pool,tx=>tx.query(`INSERT INTO ppw_backstage_requests(
   world_id,request_id,promotion_id,person_id,kind,created_week_index,source_contract_id,management_context)
   VALUES($1,'joe-contract',$2,'samoa-joe','CONTRACT',0,'deal-samoa-joe',
    '{"contractExpires":51,"remainingDates":36,"strongMatches":0}'::jsonb)`,[world,promotionId]));
  const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),database,world);
  const rival=await browser.newContext({ignoreHTTPSErrors:true});
  try{
   async function login(view:Page,player:string){
    await view.goto(host.origin+"/#/home");
    await view.getByRole("textbox",{name:"Player ID"}).fill(player);
    await view.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
    await view.getByRole("button",{name:"Sign in",exact:true}).click();
    await expect(view.locator(".ppw-shell-brand strong")).toContainText("Wrestling");
    const session=await (await view.request.get(host.origin+"/api/session")).json();
    return {origin:host.origin,"x-ppw-csrf":session.csrfToken as string};
   }
   await login(page,managerId);
   const methods:string[]=[];
   page.on("request",request=>{
    if(request.method()==="POST"&&new URL(request.url()).pathname==="/api/card")
     methods.push(request.postDataJSON().method);
   });
   await page.goto(host.origin+"/#/staff");
   const navigation=page.getByRole("navigation",{name:"Staff Office sections"});
   await expect(navigation.getByRole("button",{name:"Staff Meeting"})).toHaveAttribute("aria-current","page");
   const concern=page.locator("details[data-meeting-row='case:joe-contract']");
   await expect(concern).toHaveCount(1);
   await concern.locator("summary").click();
   await expect(concern.getByRole("button",{name:"Review contract"})).toBeVisible();
   await expect(concern.getByRole("button",{name:"Open conversation"})).toBeVisible();
   await expect(page.getByText(/(?:Brick|Syble|Your Right Hand) · Spending room/)).toBeVisible();
   await page.getByText("Other departments",{exact:true}).click();
   await expect(page.getByText("Vacant · no specialist employed").first()).toBeVisible();
   await page.getByText("Other departments",{exact:true}).click();
   expect(methods).toEqual(["staff"]);
   const evidence=process.env.PPW_M8_EVIDENCE;
   if(evidence)await mkdir(evidence,{recursive:true});
   const cdp=await page.context().newCDPSession(page);
   for(const width of [320,390,430,1280]){
    const mobile=width<600,height=mobile?844:900;
    await page.setViewportSize({width,height});
    await cdp.send("Emulation.setDeviceMetricsOverride",{mobile,width,height,deviceScaleFactor:1});
    await cdp.send("Emulation.setSafeAreaInsetsOverride",{insets:mobile?{top:47,bottom:34}:{top:0,bottom:0}});
    await page.evaluate(()=>window.scrollTo(0,0));
    await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
    const sizes=await navigation.getByRole("button").evaluateAll(buttons=>buttons.map(button=>{
     const bounds=button.getBoundingClientRect();
     return {label:button.textContent,height:bounds.height,overflow:button.scrollWidth-button.clientWidth};
    }));
    if(evidence)await page.screenshot({path:join(evidence,"d1-staff-meeting-"+width+".png"),animations:"disabled"});
    expect(sizes).toHaveLength(5);
    expect(sizes.filter(size=>size.height<44||size.overflow>1),`Staff navigation at ${width}px`).toEqual([]);
   }
   await page.getByRole("button",{name:"Ask for staff views"}).click();
   await expect(page.getByText(/Staff views are unavailable/)).toBeVisible();
   expect(methods).toEqual(["staff","staffConsultation"]);
   await navigation.getByRole("button",{name:"Delegation"}).click();
   await expect(page.getByRole("heading",{name:"Show cover and delegation"})).toBeVisible();
   await navigation.getByRole("button",{name:"Gorilla Position"}).click();
   await expect(page.getByRole("heading",{name:"Showtime instructions"})).toBeVisible();
   expect(methods).toEqual(["staff","staffConsultation"]);
   const other=await rival.newPage();
   const headers=await login(other,rivalManagerId);
   const post=(company:string,method:string)=>other.request.post(host.origin+"/api/card",{
    headers,data:{worldId:world,promotionId:company,method,showId:"atlas-1"}
   });
   const rivalOffice=await post(rivalPromotionId,"staff");
   expect(rivalOffice.ok()).toBe(true);
   expect((await rivalOffice.json()).managementCases).toEqual([]);
   expect((await post(promotionId,"staff")).ok()).toBe(false);
   expect((await post(promotionId,"staffConsultation")).ok()).toBe(false);
  }finally{await rival.close();await host.close();}
 }finally{
  await db.close();
 }
});

test("signed Legends Vault stays identical across a hidden threshold until certified debut",async({page})=>{
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const world="d1-legends-"+randomUUID();
 const raven=findLegend("raven")!;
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
   const session=await (await page.request.get(host.origin+"/api/session")).json();
   const headers={origin:host.origin,"x-ppw-csrf":session.csrfToken as string};
   type Vault=Awaited<ReturnType<typeof import("../../src/db/legends-vault.js").readLegendsVault>>;
   async function vault():Promise<Vault>{
    const response=await page.request.post(host.origin+"/api/card",{
     headers,data:{worldId:world,promotionId,method:"legendsVault",showId:"tv-1"}
    });
    expect(response.ok()).toBe(true);
    return response.json();
   }
   const before=await vault();
   await withSqlClient(db.pool,tx=>tx.query(`INSERT INTO ppw_legend_metrics(world_id,metric,value)
    VALUES($1,$2,$3)`,[world,raven.metric,raven.target]));
   expect(await vault()).toEqual(before);
   expect(before.entries.find(item=>item.clue===raven.clue)).toMatchObject({
    unlocked:false,personIds:[],year:null,week:null,name:null,achievement:null,cardAsset:null
   });
   expect(before.entries.some(item=>item.id===raven.id)).toBe(false);
   await page.goto(host.origin+"/#/legends");
   await expect(page.getByRole("heading",{name:"Legends Vault",level:1})).toBeVisible();
   await expect(page.locator("[data-legend-id='raven']")).toHaveCount(0);
   await expect(page.locator(".ppw-legend-progress,.ppw-legend-next-hint")).toHaveCount(0);
   const evidence=process.env.PPW_M8_EVIDENCE;
   const search=page.getByRole("searchbox",{name:"Search Legends"});
   await search.fill(raven.clue);
   const locked=page.locator(".ppw-legend-tile").filter({hasText:raven.clue});
   await expect(locked).toBeVisible();
   const cdp=await page.context().newCDPSession(page);
   if(evidence)await mkdir(evidence,{recursive:true});
   for(const width of [320,390,430,1280]){
    const mobile=width<600,height=mobile?844:900;
    await page.setViewportSize({width,height});
    await cdp.send("Emulation.setDeviceMetricsOverride",{mobile,width,height,deviceScaleFactor:1});
    await cdp.send("Emulation.setSafeAreaInsetsOverride",{insets:mobile?{top:47,bottom:34}:{top:0,bottom:0}});
    await locked.evaluate(tile=>tile.scrollIntoView({block:"center"}));
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
    if(evidence)await page.screenshot({path:join(evidence,"d1-legends-locked-"+width+".png"),animations:"disabled"});
   }
   const debut=await withWorldTransaction(db.pool,async tx=>{
    await tx.query(`INSERT INTO ppw_week_resolution_seals(world_id,year,week,certified_promotions)
     VALUES($1,1,1,2)`,[world]);
    await tx.query(`INSERT INTO ppw_world_news_weeks(world_id,year,week) VALUES($1,1,1)`,[world]);
    return settleCertifiedWorldLegends(tx,world,1,1);
   });
   expect(debut.unlocked).toEqual(["raven"]);
   expect((await vault()).entries.find(item=>item.id===raven.id)).toMatchObject({
    name:"Raven",unlocked:true,revealSeen:false,year:1,week:1,personIds:["legend:raven:0"]
   });
   await page.reload();
   await expect(page.getByRole("dialog",{name:"Legend unlocked: Raven"})).toBeVisible();
   await page.getByRole("button",{name:"Continue to the Vault"}).click();
   await expect(page.getByRole("dialog")).toHaveCount(0);
   expect((await vault()).entries.find(item=>item.id===raven.id)?.revealSeen).toBe(true);
   expect(host.providerRequests).toBe(0);
  }finally{await host.close();}
 }finally{await db.close();}
});

test("signed show results reveal one timeline and gate the recap, archive and Media",async({page,context,browser,browserName})=>{
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const world="d1-results-"+randomUUID();
 const db=postgresPool(database);
 const weekly={worldId:world,year:1,week:1};
 const editedMatch='Joe stayed patient. A four-way played at that speed is "chaos" with a purpose.';
 // The model supplies colour but omits the decision. Retain the entire lead
 // and require the exact certified ending without naming a fall victim.
 const publishedMatch=editedMatch+" Samoa Joe won by clean pinfall.";
 const editedAngle='The room listened because Joe never tried to shout over it.';
 const wireHeadline="Ascension makes a crowded ring work";
 const dirtHeadline='Could an "X" sell a shirt?';
 const fanLine='That was "hold your breath" stuff.';
 const dirtLine='Massive arrow. Tiny shirt. I am in.';
 let editorialRequests=0;
 try{
  await seedMilestone8World(db.pool,world,{commercial:true,secondManager:true});
  await withSqlClient(db.pool,async tx=>{
   await seedPublishedWeek(tx,world);
   const rivalReceipt={worldId:world,promotionId:rivalPromotionId,showId:"atlas-1",year:1,week:1,
    resolutionId:"certified-atlas-1",crowdResponse:75,matches:[],
    segments:[{slotId:"atlas-interview",position:0,kind:"INTERVIEW",outcome:"HAPPENS",crowdResponse:75}]};
   const json=JSON.stringify(rivalReceipt);
   await tx.query("UPDATE ppw_booking_drafts SET status='SUBMITTED' WHERE world_id=$1 AND draft_id='atlas-1'",[world]);
   await tx.query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
    VALUES($1,$2,'atlas-1',1,1,$3,75,$4::jsonb,$5)`,
   [world,rivalPromotionId,rivalReceipt.resolutionId,json,createHash("sha256").update(json).digest("hex")]);
   await tx.query(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
    VALUES($1,'atlas-1','atlas-interview',0,'SEGMENT',$2::jsonb)`,
   [world,JSON.stringify({kind:"INTERVIEW",actorIds:["talent-1-0"],targetIds:[],
    participants:[{personId:"talent-1-0",contractId:"deal-talent-1-0"}]})]);
   await tx.query(`INSERT INTO ppw_completed_show_segments(world_id,show_id,slot_id,position,kind,authored_outcome,crowd_response)
    VALUES($1,'atlas-1','atlas-interview',0,'INTERVIEW','HAPPENS',75)`,[world]);
   await tx.query("UPDATE ppw_show_series SET name='Showdown' WHERE world_id=$1 AND series_id='lottery-series'",[world]);
   await tx.query(`INSERT INTO ppw_kp_entitlements(player_id,sku) VALUES($1,'POSTER_VEGAS_LIGHTS')
    ON CONFLICT DO NOTHING`,[managerId]);
   await tx.query(`INSERT INTO ppw_kp_series_posters(world_id,promotion_id,series_id,player_id,style)
    VALUES($1,$2,'lottery-series',$3,'VEGAS_LIGHTS')`,[world,promotionId,managerId]);
   await tx.query(`INSERT INTO ppw_world_news_items(world_id,year,week,story_key,desk,certainty,promotion_id,promotion_name,show_id,title,summary,source_kind)
    VALUES($1,1,1,'match:v1-tv:main','OFFICIAL','CONFIRMED',$2,'Crown Wrestling','v1-tv',
      'Joe takes the four-way at Ascension','Samoa Joe, Will Ospreay, AJ Styles and Bret Hart delivered a 4.50-star match at Ascension. Samoa Joe took the decision.','MATCH'),
     ($1,1,1,'wild:v1-tv','DIRT','SPECULATION',$2,'Crown Wrestling','v1-tv',
      'Could Joe put a big X on a shirt?','The desk’s theory after Ascension is an X and an arrow that point back at the wearer.','EVENT')`,[world,promotionId]);
   await startWorldUpdating(tx,weekly);
  });
  const route=(feature:"RESULTS"|"MEDIA")=>({selected:true,config:{...openAiIncentiveModel(feature),
   key:"synthetic-"+feature,dailyCap:150_000,validThrough:Date.now()+600_000}});
  const mock:typeof fetch=async(_url,request)=>{
   editorialRequests++;
   const body=JSON.parse(String(request?.body));
   const content=body.model===openAiIncentiveModel("RESULTS").model?{
    showHeadline:"A busy night with a sure hand",opening:"Everybody had a reason to keep moving.",closing:"I would watch that four-way again.",
    slots:{card_0:{headline:"Joe reads the room",recap:editedMatch},
     card_1:{headline:"The room listens",recap:editedAngle}}
   }:{
    s0:{headline:wireHeadline,commentary:'A four-way that earns the word "chaos". Make space for all four next time too.',
     fan1:"Ospreay signed for another promotion after the show.",fan2:fanLine,reply:"Give them another go!",
     fan3:"Loved the pace.",fan4:"It did not need another minute.",wrestler:null},
    s1:{headline:dirtHeadline,commentary:"Picture an arrow the size of the whole shirt. The pose is half the sale.",
     fan1:dirtLine,fan2:"Someone will ask for one without the arrow.",reply:"I'd wear it to the next show.",wrestler:null}
   };
   return new Response(JSON.stringify({choices:[{finish_reason:"stop",message:{content:JSON.stringify(content)}}],
    usage:{prompt_tokens:1800,completion_tokens:900,total_tokens:2700}}));
  };
  const dependencies={resultsIncentive:route("RESULTS"),mediaIncentive:route("MEDIA"),transport:mock,
   generate:((pool,scope,...args)=>scope.showId==="v1-tv"?loadRingsideCommentary(pool,scope,...args):
    Promise.resolve({status:"unavailable"})) as typeof loadRingsideCommentary};
  for(let i=0;i<3;i++)expect((await processWorldUpdate(db.pool,weekly,dependencies))?.status).toBe("LIMIT_REACHED");
  expect((await processWorldUpdate(db.pool,weekly,dependencies))?.status).toBe("PUBLISHED");
  expect(editorialRequests).toBe(2);
  const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),database,world);
  const rival=await browser.newContext({ignoreHTTPSErrors:true,isMobile:true,hasTouch:true,
   viewport:{width:390,height:844}});
  const mediaRequests:string[]=[];
  let playVegas=false;
  let playPremium=false;
  let releaseMedia=()=>{};
  const heldMedia=new Promise<void>(resolve=>{releaseMedia=resolve;});
  await context.route(url=>url.pathname.startsWith("/cinematics/broadcast-v1/")&&url.pathname.endsWith(".mp4"),async route=>{
   const url=new URL(route.request().url());
   mediaRequests.push(url.pathname);
   if(playPremium&&url.pathname.endsWith("/intro-premium-live.mp4")&&url.search==="?v=2")return route.continue();
   if(playVegas&&mediaRequests.at(-1)?.endsWith("/intro-vegas-lights.mp4"))return route.continue();
   if(mediaRequests.length===1)await heldMedia;
   await route.abort().catch(()=>{});
  });
  try{
   await page.emulateMedia({reducedMotion:"no-preference"});
   const go=(route:string)=>page.goto(host.origin+"/#/"+route);
   await go("home");
   await page.getByRole("textbox",{name:"Player ID"}).fill(managerId);
   await page.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
   await page.getByRole("button",{name:"Sign in",exact:true}).click();
   await expect(page.locator(".ppw-shell-brand strong")).toHaveText("Crown Wrestling");
   const recap=page.getByRole("region",{name:"Weekly recap"});
   await recap.getByRole("button",{name:"Read recap",exact:true}).click();
   await expect(recap.getByText("Completed shows")).toBeVisible();
   await expect(recap.getByText(/\$120,000|4\.25|A stronger main event|Samoa Joe/)).toHaveCount(0);
   await expect(recap.getByRole("button",{name:"Open show Ascension"})).toBeVisible();
   await go("news");
   await expect(page.locator(".ppw-news-unopened").filter({hasText:"Ascension"})).toBeVisible();
   await expect(page.getByText("Four contenders fight for the spotlight")).toHaveCount(0);
   await expect(page.locator(".ppw-news-poster")).toHaveCount(0);
   await go("results");
   const ascension=page.getByRole("button",{name:/Ascension.*Read ringside report/i});
   await expect(ascension).toBeVisible();
   await expect(ascension.locator(".ppw-archive-score")).toHaveCount(0);
   const requestsBeforeOpen=host.samples.length;
   await ascension.click();
   const report=page.locator(".ppw-results");
   const next=report.getByRole("button",{name:"Reveal next segment"});
   const review=()=>host.samples.filter(sample=>sample.path.includes("results-commentary"));
   const after=report.getByRole("button",{name:"After the Bell"});
   await expect(next).toBeVisible();
   await expect(report.locator(".ppw-result-entry")).toHaveCount(0);
   await expect(after).toHaveCount(0);
   expect(review()).toHaveLength(0);
   await expect(report).not.toContainText(editedMatch);
   await expect(report).not.toContainText("Samoa Joe won by clean pinfall.");
   await expect(report.getByText(editedAngle,{exact:true})).toHaveCount(0);
   expect(mediaRequests).toEqual([]);
   const [resultRead,...extraReads]=host.samples.slice(requestsBeforeOpen).filter(sample=>sample.path==="/api/card");
   expect(resultRead).toMatchObject({status:200,sqlChangedRows:0});
   expect(extraReads).toHaveLength(0);
   console.log("Broadcast signed results read "+JSON.stringify(resultRead));
   if(process.env.PPW_M8_BASELINE==="1")return;
   await expect(report.getByRole("button",{name:"View full show",exact:true})).toHaveCount(0);
   await expect(report.getByRole("navigation",{name:"Certified shows this week"})).toContainText("The Lottery");
   await expect(report.locator(".ppw-ringside-meta")).toHaveText("Year 1 · Week 1 · TV");
   await expect(report.locator(".ppw-ringside-masthead")).toHaveCount(0);
   const evidence=process.env.PPW_M8_EVIDENCE;
   if(evidence)await mkdir(evidence,{recursive:true});
   const cdp=browserName==="chromium"?await context.newCDPSession(page):null;
   async function capture(name:string,target:Locator){
    for(const width of [320,390,430,1280]){
     const mobile=width<600,height=mobile?844:900;
     await page.setViewportSize({width,height});
     await cdp?.send("Emulation.setDeviceMetricsOverride",{mobile,width,height,deviceScaleFactor:1});
     await cdp?.send("Emulation.setSafeAreaInsetsOverride",{insets:mobile?{top:47,bottom:34}:{top:0,bottom:0}});
     await target.evaluate(node=>node.scrollIntoView({block:"center"}));
     expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
     if(evidence)await page.screenshot({path:join(evidence,`d1-results-${name}-${width}.png`),animations:"disabled"});
    }
   }
   await capture("unopened",next);
   await next.click();
   const intro=page.getByRole("dialog",{name:"Broadcast introduction"});
   await expect(intro).toHaveAttribute("data-broadcast-intro","arena-pulse");
   await expect(intro.locator("video")).toHaveJSProperty("muted",true);
   await expect(intro.locator("video")).toHaveJSProperty("playsInline",true);
   const names=intro.locator(".ppw-broadcast-intro-names");
   await expect(names).toBeHidden();
   // Drive only the media clock while the MP4 request is held by the test.
   await intro.locator("video").evaluate(video=>{
    Object.defineProperty(video,"duration",{value:8});
    Object.defineProperty(video,"currentTime",{value:5.1});
    video.dispatchEvent(new Event("timeupdate"));
   });
   await expect(names).toHaveText("Crown WrestlingAscension");
   await expect(report.locator(".ppw-result-entry")).toHaveCount(0);
   await expect.poll(()=>mediaRequests).toEqual(["/cinematics/broadcast-v1/intro-arena-pulse.mp4"]);
   expect(review()).toHaveLength(0);
   await expect(intro.getByRole("button",{name:"Skip intro"})).toBeFocused();
   await intro.getByRole("button",{name:"Sound off"}).click();
   await expect(intro.locator("video")).toHaveJSProperty("muted",false);
   await page.keyboard.press("Escape");
   await expect(intro).toHaveCount(0);
   releaseMedia();
   const winners=report.getByLabel("Match competitors").getByText("WINNER",{exact:true});
   await expect(winners).toHaveCount(1);
   await expect(report.getByLabel("Match competitors").locator(".ppw-result-photo")).toHaveCount(4);
   await expect(report.locator(".ppw-result-angle")).toHaveCount(0);
   await expect(after).toHaveCount(0);
   await capture("four-way",winners);
   await expect.poll(()=>review().length).toBe(1);
   const firstRecap=report.locator('[data-slot-id="main"] .ppw-ringside-slot-paragraph');
   await expect(firstRecap).toBeVisible();
   await expect(firstRecap).toHaveText(publishedMatch);
   await expect(report.getByText(editedAngle,{exact:true})).toHaveCount(0);
   await page.reload();
   await expect(winners).toBeVisible();
   await expect(firstRecap).toHaveText(publishedMatch);
   await expect(after).toHaveCount(0);
   await next.click();
   await expect(report.locator(".ppw-result-angle")).toBeVisible();
   await expect(report.locator('[data-slot-id="promo"] .ppw-ringside-slot-paragraph')).toHaveText(editedAngle);
   await expect(after).toBeVisible();
   expect(mediaRequests).toHaveLength(1);
   await expect.poll(()=>review().length).toBe(2);
   await after.click();
   // Open the folded event figures (Show Director keeps them under the numbers grid).
   await report.locator("details.ppw-manager-snapshot:not(.ppw-show-crew) > summary").first().click();
   await expect(report.getByText("$120,000",{exact:true})).toBeVisible();
   await expect(report.getByText("$88,000",{exact:true})).toBeVisible();
   await capture("after-bell",report.getByText("$88,000",{exact:true}));
   expect(review().every(sample=>sample.sqlStatements===1&&sample.sqlChangedRows===0)).toBe(true);
   expect(host.providerRequests).toBe(0);
   await report.getByRole("button",{name:"Tape Library →"}).click();
   await expect(ascension.locator(".ppw-archive-score")).toHaveText("82/100");
   const lottery=page.getByRole("button",{name:/The Lottery.*Read ringside report/i});
   await expect(lottery.locator(".ppw-archive-score")).toHaveCount(0);
   await go("home");
   await recap.getByRole("button",{name:"Read recap",exact:true}).click();
   await expect(recap.getByText("$120,000",{exact:true})).toHaveCount(1);
   await expect(recap.getByRole("button",{name:"Open show The Lottery"})).toBeVisible();
   await go("news");
   await expect(page.getByText("Four contenders fight for the spotlight")).toBeVisible();
   for(const [kind,label] of [["match","Match of the Week"],["angle","Angle of the Week"]] as const){
    const award=page.locator(`.ppw-news-poster[data-kind=${kind}]`);
    await expect(award).toContainText(new RegExp(label,"i"));
    const image=award.locator(`img[src="/branding/arena-pulse/weekly-${kind}.webp"]`);
    await image.scrollIntoViewIfNeeded();
    await expect.poll(()=>image.evaluate(node=>(node as HTMLImageElement).naturalWidth)).toBe(1440);
    await expect(award.getByRole("button",{name:"Read completed show"})).toBeVisible();
    await capture(`weekly-${kind}`,award);
   }
   const wire=page.locator(".ppw-news-story").filter({hasText:wireHeadline});
   await expect(wire.getByText(wireHeadline,{exact:true})).toBeVisible();
   await wire.locator(".ppw-hot-tag-summary").click();
   await expect(wire.getByText(fanLine,{exact:true})).toBeVisible();
   await expect(wire.getByText("Give them another go!",{exact:true})).toBeVisible();
   await expect(wire.getByText(/signed for another promotion/)).toHaveCount(0);
   await capture("wire-hot-tag",wire.getByText(fanLine,{exact:true}));
   await page.getByRole("button",{name:"Dirt Sheets"}).click();
   const dirt=page.locator(".ppw-news-story").filter({hasText:dirtHeadline});
   await expect(dirt.getByText(dirtHeadline,{exact:true})).toBeVisible();
   await expect(dirt.getByText(/arrow the size of the whole shirt/)).toBeVisible();
   await dirt.locator(".ppw-hot-tag-summary").click();
   await expect(dirt.getByText(dirtLine,{exact:true})).toBeVisible();
   await capture("dirt-hot-tag",dirt.getByText(dirtLine,{exact:true}));
   await go("results");
   await lottery.click();
   await expect(report.getByText("The Lottery",{exact:true}).first()).toBeVisible();
   await expect(report.getByText("Showdown",{exact:true})).toHaveCount(0);
   playVegas=true;
   await next.click();
   await expect(intro).toHaveAttribute("data-broadcast-intro","vegas-lights");
   const video=intro.locator("video");
   await expect.poll(()=>video.evaluate((node:HTMLVideoElement)=>node.currentTime>0&&node.videoWidth===540)).toBe(true);
   const introTitle=intro.locator(".ppw-broadcast-intro-show");
   await expect(introTitle).toBeVisible();
   await video.evaluate((node:HTMLVideoElement)=>node.pause());
   await expect(introTitle).toHaveText("The Lottery");
   await expect(report.locator(".ppw-result-entry")).toHaveCount(0);
   await capture("vegas-lights",intro);
   await intro.getByRole("button",{name:"Skip intro"}).click();
   playVegas=false;
   await expect(report.locator(".ppw-result-entry")).toHaveCount(1);
   await expect(intro).toHaveCount(0);
   await revealAllOwnedResults(report);
   await expect(report.locator(".ppw-result-entry")).toHaveCount(2);
   expect(new Set(mediaRequests)).toEqual(new Set(["/cinematics/broadcast-v1/intro-arena-pulse.mp4",
    "/cinematics/broadcast-v1/intro-vegas-lights.mp4"]));
   const settings=page.locator(".ppw-game-settings");
   const openSettings=async()=>{
    await page.getByRole("button",{name:"Promoter profile",exact:true}).click();
    await page.getByRole("dialog",{name:"Promoter profile"}).getByRole("button",{name:"Game Settings",exact:true}).click();
    await expect(settings).toBeVisible();
   };
   await openSettings();
   await settings.getByRole("checkbox",{name:"Play PPV introductions"}).uncheck();
   await expect(settings.getByRole("checkbox",{name:"Play weekly TV introductions"})).toBeChecked();
   await settings.getByRole("button",{name:"‹ Back",exact:true}).click();
   await page.reload();
   await openSettings();
   await expect(settings.getByRole("checkbox",{name:"Play PPV introductions"})).not.toBeChecked();
   await expect(settings.getByRole("checkbox",{name:"Play weekly TV introductions"})).toBeChecked();
   await settings.getByRole("button",{name:"‹ Back",exact:true}).click();
   await go("kayfabe");
   await page.getByRole("button",{name:"Animated PPV posters"}).click();
   const posters=page.locator(".ppw-kp-event-posters");
   const preview=posters.getByRole("button",{name:"Preview video intro"});
   await expect(posters.getByText("Uses the standard Premium Live intro.")).toBeVisible();
   const beforePreview=host.samples.length;
   await preview.click();
   await expect.poll(()=>mediaRequests.at(-1)).toBe("/cinematics/broadcast-v1/intro-premium-live.mp4");
   await expect(posters.getByText("The intro could not play.")).toBeVisible();
   expect(host.samples).toHaveLength(beforePreview);
   playPremium=true;
   await preview.focus();
   await preview.click();
   const premium=page.locator('dialog[data-broadcast-intro="premium-live"]');
   const film=premium.locator("video");
   await expect(premium).toBeVisible();
   await expect.poll(()=>film.evaluate(video=>(video as HTMLVideoElement).currentTime)).toBeGreaterThan(0);
   await film.evaluate(node=>new Promise<void>(resolve=>{
    const video=node as HTMLVideoElement;
    function onTime(){
     if(!Number.isFinite(video.duration)||video.currentTime<video.duration-3)return;
     video.removeEventListener("timeupdate",onTime);
     video.pause();
     resolve();
    }
    video.addEventListener("timeupdate",onTime);
    onTime();
   }));
   await expect(premium.locator(".ppw-broadcast-intro-names")).toBeVisible();
   await expect(premium.locator(".ppw-broadcast-intro-promotion")).toHaveText("Crown Wrestling");
   await expect(premium.locator(".ppw-broadcast-intro-show")).toHaveText(/\S/);
   await expect(film).toHaveJSProperty("videoWidth",540);
   await expect(film).toHaveJSProperty("videoHeight",960);
   for(const width of [320,390,430]){
    await page.setViewportSize({width,height:844});
    const bounds=await premium.locator(".ppw-cinematic-controls").boundingBox();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x+bounds!.width).toBeLessThanOrEqual(width);
    expect(bounds!.y+bounds!.height).toBeLessThanOrEqual(844);
    if(evidence)await premium.screenshot({path:join(evidence,`mpr10-premium-live-${width}.png`)});
   }
   await page.setViewportSize({width:390,height:844});
   await premium.getByRole("button",{name:"Sound off"}).click();
   await expect(film).toHaveJSProperty("muted",false);
   await premium.getByRole("button",{name:"Skip intro"}).click();
   await expect(premium).toHaveCount(0);
   await expect(preview).toBeFocused();
   expect(host.samples).toHaveLength(beforePreview);
   const picker=posters.getByRole("combobox",{name:"Choose animated poster design"});
   const vegas=await picker.locator("option").filter({hasText:"Vegas Lights"}).getAttribute("value");
   await picker.selectOption(vegas!);
   await expect(posters.getByText("Dedicated Vegas Lights intro for PPV series assigned this poster.")).toBeVisible();
   await preview.click();
   await expect.poll(()=>mediaRequests.at(-1)).toBe("/cinematics/broadcast-v1/intro-vegas-lights.mp4");
   await expect(posters.getByText("The intro could not play.")).toBeVisible();
   expect(host.samples).toHaveLength(beforePreview);

   const other=await rival.newPage();
   await other.goto(host.origin+"/#/home");
   await other.getByRole("textbox",{name:"Player ID"}).fill(rivalManagerId);
   await other.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
   await other.getByRole("button",{name:"Sign in",exact:true}).click();
   await expect(other.locator(".ppw-shell-brand strong")).toHaveText("Atlas Wrestling");
   const session=await (await other.request.get(host.origin+"/api/session")).json();
   const request=(promotion:string,method:string,fields:Record<string,unknown>)=>other.request.post(host.origin+"/api/card",{
    headers:{origin:host.origin,"x-ppw-csrf":session.csrfToken},
    data:{worldId:world,promotionId:promotion,method,...fields},
   });
   expect((await request(promotionId,"results",{showId:"v1-ppv"})).ok()).toBe(false);
   const published=await request(rivalPromotionId,"publicResults",{targetPromotionId:promotionId,targetShowId:"v1-ppv"});
   expect(published.ok()).toBe(true);
   const publicShow=await published.json();
   expect(publicShow.showName).toBe("The Lottery");
   expect(publicShow).not.toHaveProperty("eventPosterStyle");
   expect(publicShow).not.toHaveProperty("broadcastPackage");
   const atlas=other.getByRole("button",{name:/Atlas Live.*Read ringside report/i});
   await other.goto(host.origin+"/#/results");
   await atlas.click();
   const privateReport=other.locator(".ppw-results");
   await expect(privateReport.getByRole("button",{name:"Reveal next segment"})).toBeVisible();
   await expect(privateReport.getByRole("navigation",{name:"Certified shows this week"})).toHaveCount(0);
   await expect(privateReport.locator(".ppw-ringside-meta")).toHaveText("Year 1 · Week 1 · Live event");
   await expect(privateReport.locator(".ppw-result-entry")).toHaveCount(0);
   await expect(privateReport.getByRole("button",{name:"View full show"})).toHaveCount(0);
   await other.emulateMedia({reducedMotion:"reduce"});
   await revealAllOwnedResults(privateReport);
   await expect(privateReport.locator('[data-slot-id="atlas-interview"].ppw-result-entry')).toBeVisible();
   await other.reload();
   await expect(privateReport.getByRole("button",{name:"After the Bell"})).toBeVisible();
   await expect(privateReport.locator(".ppw-result-entry")).toHaveCount(1);
   expect(host.providerRequests).toBe(0);
  }finally{releaseMedia();await rival.close();await host.close();}
 }finally{await db.close();}
});

test("signed tag team can be disbanded after confirmation and re-formed",async({page,browser})=>{
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const db=postgresPool(database);
 const world="d1-team-"+randomUUID();
 const evidence=process.env.PPW_M8_EVIDENCE;
 await seedMilestone8World(db.pool,world,{secondManager:true});
 const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),database,world);
 const rival=await browser.newContext({ignoreHTTPSErrors:true});
 try{
  async function login(view:Page,player:string){
   await view.goto(host.origin+"/#/home");
   await view.getByRole("textbox",{name:"Player ID"}).fill(player);
   await view.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
   await view.getByRole("button",{name:"Sign in",exact:true}).click();
   await expect(view.locator(".ppw-shell-brand strong")).toContainText("Wrestling");
  }
  await login(page,managerId);
  await page.goto(host.origin+"/#/teams");
  const name=page.getByRole("textbox",{name:"New tag team name"});
  const nameOfTeam="Technical Alliance";
  async function form(){
   await name.fill(nameOfTeam);
   const search=page.getByRole("searchbox",{name:"Filter wrestler picker"});
   await search.fill("Will Ospreay");
   await page.getByRole("button",{name:/Will Ospreay.*SELECT PARTNER/i}).click();
   await search.fill("Samoa Joe");
   await page.getByRole("button",{name:/Samoa Joe.*SELECT PARTNER/i}).click();
   await page.getByRole("button",{name:/Form this team/i}).click();
   await expect(page.locator("summary").filter({hasText:nameOfTeam})).toBeVisible();
  }
  await form();
  const summary=page.locator("summary").filter({hasText:nameOfTeam});
  await summary.click();
  const disband=page.getByRole("button",{name:"Disband team",exact:true});
  await disband.click();
  const dialog=page.getByRole("dialog",{name:"Disband "+nameOfTeam+"?"});
  await expect(dialog.getByRole("button",{name:"Cancel",exact:true})).toBeFocused();
  const cdp=await page.context().newCDPSession(page);
  if(evidence)await mkdir(evidence,{recursive:true});
  for(const width of [320,390,430,1280]){
   const mobile=width<600,height=mobile?844:900;
   await page.setViewportSize({width,height});
   await cdp.send("Emulation.setDeviceMetricsOverride",{mobile,width,height,deviceScaleFactor:1});
   await cdp.send("Emulation.setSafeAreaInsetsOverride",{insets:mobile?{top:47,bottom:34}:{top:0,bottom:0}});
   expect(await dialog.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
   if(evidence)await page.screenshot({path:join(evidence,"d1-disband-"+width+".png"),animations:"disabled"});
  }
  await dialog.getByRole("button",{name:"Cancel",exact:true}).click();
  await expect(disband).toBeFocused();
  await expect(summary).toBeVisible();
  const intruder=await rival.newPage();
  await login(intruder,rivalManagerId);
  await intruder.goto(host.origin+"/#/teams");
  await expect(intruder.getByRole("heading",{name:"Tag Teams",exact:true})).toBeVisible();
  await expect(intruder.locator("summary").filter({hasText:nameOfTeam})).toHaveCount(0);
  await disband.click();
  await dialog.getByRole("button",{name:"Disband team",exact:true}).click();
  await expect(summary).toHaveCount(0);
  await expect(page.getByRole("status").filter({hasText:"Technical Alliance disbanded"})).toBeFocused();
  await form();
  const state=await withSqlClient(db.pool,tx=>tx.query(`SELECT count(*)::int AS total
   FROM ppw_tag_teams WHERE world_id=$1 AND name=$2 AND status='ACTIVE'`,[world,nameOfTeam]));
  expect(state).toEqual([{total:1}]);
  expect(host.providerRequests).toBe(0);
 }finally{await rival.close();await host.close();await db.close();}
});

test("signed company objectives show certified standing and cross-year goals",async({page,context})=>{
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const db=postgresPool(database);
 const world="d1-objectives-"+randomUUID();
 const evidence=process.env.PPW_M8_EVIDENCE;
 try{
  await seedMilestone8World(db.pool,world,{commercial:true});
  await withWorldTransaction(db.pool,async tx=>{
   await seedPublishedWeek(tx,world);
   await tx.query("UPDATE ppw_worlds SET year=2,week=2 WHERE world_id=$1",[world]);
   await tx.query("UPDATE ppw_booking_drafts SET market_id='home',year=2 WHERE world_id=$1 AND draft_id IN ('v1-tv','v1-ppv')",[world]);
   await tx.query("UPDATE ppw_completed_shows SET year=2 WHERE world_id=$1 AND show_id IN ('v1-tv','v1-ppv')",[world]);
   await tx.query("UPDATE ppw_show_economics SET year=2 WHERE world_id=$1 AND show_id IN ('v1-tv','v1-ppv')",[world]);
   await tx.query(`INSERT INTO ppw_promotion_sporting_goals(world_id,promotion_id,goal,start_week_index,target_weeks)
    VALUES($1,$2,'TV',49,6)`,[world,promotionId]);
   await tx.query(`INSERT INTO ppw_promotion_standings(world_id,promotion_id,prestige,fan_reputation,business_reputation,talent_reputation,last_evaluated_year)
    VALUES($1,$2,60,60,60,60,0) ON CONFLICT DO NOTHING`,[world,promotionId]);
  });
  const standing=()=>withSqlClient(db.pool,tx=>tx.query(
   "SELECT * FROM ppw_promotion_standings WHERE world_id=$1 AND promotion_id=$2",[world,promotionId]));
  const original=await standing();
  const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),database,world);
  try{
   await page.goto(host.origin+"/#/home");
   await page.getByRole("textbox",{name:"Player ID"}).fill(managerId);
   await page.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
   await page.getByRole("button",{name:"Sign in",exact:true}).click();
   await expect(page.locator(".ppw-shell-brand strong")).toHaveText("Crown Wrestling");
   await page.goto(host.origin+"/#/business-standing");
   const routes=page.locator(".ppw-business-expansion-routes").first();
   await expect(routes.getByText("1 / 6 qualifying weeks")).toHaveCount(2);
   await expect(routes.getByText("0 / 1 markets with qualifying gates in two different weeks.")).toBeVisible();
   await expect(page.getByText("Year 2 · Week 52",{exact:true})).toBeVisible();
   await page.getByRole("tab",{name:"Board & Goals"}).click();
   const goal=page.locator(".ppw-business-sporting-goal");
   await expect(goal.getByText("Year 1, Week 50 to Year 2, Week 10",{exact:true})).toBeVisible();
   await expect(goal.getByText("1 of 6 qualifying weeks",{exact:true})).toBeVisible();
   const board=page.locator(".ppw-board-mandate");
   await expect(board.getByText(/82\/100 crowd response/)).toBeVisible();
   expect(await standing()).toEqual(original);
   await board.getByRole("button",{name:"Accept audience mandate",exact:true}).click();
   const dialog=page.getByRole("dialog",{name:"Accept mandate?"});
   await expect(dialog.getByRole("button",{name:"Cancel",exact:true})).toBeFocused();
   await dialog.getByRole("button",{name:"Accept mandate",exact:true}).click();
   await expect(board.getByText(/0 of 32 qualifying weeks/)).toBeVisible();
   expect(await standing()).toEqual(original);
   await page.getByRole("tab",{name:"Identity",exact:true}).click();
   await page.getByText("House style",{exact:true}).click();
   await expect(page.getByText("Technical execution",{exact:true})).toBeVisible();
   await expect(page.getByRole("button",{name:"Preview style change",exact:true})).toBeDisabled();
   await page.getByRole("spinbutton",{name:"Workrate (%)",exact:true}).fill("40");
   await expect(page.getByText("Total 115% · Adjust to 100%")).toBeVisible();
   await page.getByRole("spinbutton",{name:"Entertainment (%)",exact:true}).fill("10");
   await expect(page.getByRole("button",{name:"Preview style change",exact:true})).toBeEnabled();
   await page.getByRole("button",{name:"Preview style change",exact:true}).click();
   await page.getByRole("dialog",{name:"Change the house style?"}).getByRole("button",{name:"Set house style"}).click();
   await expect(page.getByText(/Takes hold in 8 weeks/)).toBeVisible();
   const cdp=await context.newCDPSession(page);
   if(evidence)await mkdir(evidence,{recursive:true});
   for(const width of [320,390,430,1280]){
    const mobile=width<600,height=mobile?844:900;
    await page.setViewportSize({width,height});
    await cdp.send("Emulation.setDeviceMetricsOverride",{mobile,width,height,deviceScaleFactor:1});
    await cdp.send("Emulation.setSafeAreaInsetsOverride",{insets:mobile?{top:47,bottom:34}:{top:0,bottom:0}});
    await page.getByRole("tab",{name:"Standing",exact:true}).click();
    await routes.scrollIntoViewIfNeeded();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
    if(evidence)await page.screenshot({path:join(evidence,"d1-standing-"+width+".png"),animations:"disabled"});
    await page.getByRole("tab",{name:"Board & Goals"}).click();
    await goal.scrollIntoViewIfNeeded();
    if(evidence)await page.screenshot({path:join(evidence,"d1-objectives-"+width+".png"),animations:"disabled"});
   }
   expect(host.providerRequests).toBe(0);
  }finally{await host.close();}
 }finally{await db.close();}
});
