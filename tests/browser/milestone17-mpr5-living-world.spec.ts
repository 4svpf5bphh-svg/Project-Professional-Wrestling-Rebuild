import {randomUUID} from "node:crypto";
import {mkdir} from "node:fs/promises";
import {join,resolve} from "node:path";
import {expect,test,type Page} from "@playwright/test";
import {postgresPool} from "../../src/db/postgres.js";
import {withWorldTransaction} from "../../src/db/transaction.js";
import {publishCertifiedWorldNews} from "../../src/db/world-news.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,rivalManagerId,seedMilestone8World}
 from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Requires disposable signed PostgreSQL.");
test.use({reducedMotion:"reduce"});

async function login(page:Page,origin:string,playerId:string){
 await page.context().clearCookies();
 await page.goto("about:blank");
 await page.goto(origin+"/#/home");
 await page.getByRole("textbox",{name:"Player ID"}).fill(playerId);
 await page.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
 await page.getByRole("button",{name:"Sign in",exact:true}).click();
 await expect(page.locator(".ppw-shell-brand strong")).toBeVisible();
}

test("signed two-manager MPR5 Living Wrestling World journey (rival broadcasts, news ranking, disclosure and Back to top)",async({page},info)=>{
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const world="mpr5-signed-"+randomUUID();
 const db=postgresPool(database);
 try{
  await seedMilestone8World(db.pool,world,{secondManager:true,commercial:true});

  // Seed authentic certified public broadcasts (rival PPV with buys, missing-buys PPV, STARDOM TV, own TV),
  // certified World News (Dean Malenko reveal-gated + Hank Walker breakthrough vs repetitive strong matches),
  // and post-show title change attention for both managers.
  await withWorldTransaction(db.pool,async tx=>{
   const controls=await tx.query<{player_id:string;promotion_id:string}>(`
    SELECT player_id,promotion_id FROM ppw_promotion_controls WHERE world_id=$1`,[world]);
   const promoA=controls.find(c=>c.player_id===managerId)!.promotion_id;
   const promoB=controls.find(c=>c.player_id===rivalManagerId)!.promotion_id;
   const promoAi="stardom-ai";
   await tx.query(`INSERT INTO ppw_promotions(world_id,promotion_id,name,tier)
    VALUES($1,$2,'STARDOM','REGIONAL')`,[world,promoAi]);

   const people=await tx.query<{person_id:string;name:string}>(`
    SELECT person_id,name FROM ppw_people WHERE world_id=$1 ORDER BY person_id LIMIT 8`,[world]);
   const [p0,p1,p2,p3,p4,p5,p6,p7]=people.map(p=>p.person_id);
   await tx.query(`UPDATE ppw_people SET name='Hank Walker' WHERE world_id=$1 AND person_id=$2`,[world,p6]);
   await tx.query(`UPDATE ppw_people SET name='Dean Malenko' WHERE world_id=$1 AND person_id=$2`,[world,p7]);

   const payload=(a:string,b:string)=>{
    const sides=[{sideId:"A",participants:[{personId:a,contractId:"c1"}]},
     {sideId:"B",participants:[{personId:b,contractId:"c2"}]}];
    return JSON.stringify({
     matchType:"SINGLES",family:"INDIVIDUAL",
     participants:sides.flatMap(s=>s.participants),sides,
     scriptedWinner:a,scriptedWinnerSide:"A",plannedFinish:"CLEAN_PIN",
     intent:"COMPETITIVE",plannedLengthMinutes:16,
    });
   };
   const receipt=(promotionId:string,showId:string,resolutionId:string,crowdResponse:number,
    matches:{matchId:string;position:number;crowdResponse:number}[])=>JSON.stringify({
    worldId:world,promotionId,showId,year:1,week:1,resolutionId,crowdResponse,
    matches:matches.map(m=>({...m,actualFinish:"CLEAN_PIN",actualWinnerSide:"A"})),
    segments:[],
   });

   await tx.query(`
    INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,show_name,event_type,booking_class,show_day,booking_origin)
    VALUES
     ($1,'own-tv',$2,1,1,'SUBMITTED','Crown Flagship','REGULAR','REGULAR',2,'PLAYER'),
     ($1,'rival-ppv',$3,1,1,'SUBMITTED','The Lottery','MAJOR','PREMIUM',6,'PLAYER'),
     ($1,'rival-ppv-legacy',$4,1,1,'SUBMITTED','Winter Heritage','MAJOR','PREMIUM',5,'AI'),
     ($1,'stardom-tv',$4,1,1,'SUBMITTED','Stardom Showcase','REGULAR','REGULAR',4,'AI')`,
    [world,promoA,promoB,promoAi]);

   await tx.query(`
    INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
    VALUES
     ($1,$2,'own-tv',1,1,'res-own',84,$5::jsonb,repeat('1',64)),
     ($1,$3,'rival-ppv',1,1,'res-rppv',91,$6::jsonb,repeat('2',64)),
     ($1,$4,'rival-ppv-legacy',1,1,'res-rleg',80,$7::jsonb,repeat('3',64)),
     ($1,$4,'stardom-tv',1,1,'res-stv',86,$8::jsonb,repeat('4',64))`,
    [world,promoA,promoB,promoAi,
     receipt(promoA,"own-tv","res-own",84,[{matchId:"m-own-1",position:1,crowdResponse:84}]),
     receipt(promoB,"rival-ppv","res-rppv",91,[{matchId:"m-rppv-1",position:1,crowdResponse:92},{matchId:"m-rppv-2",position:2,crowdResponse:88}]),
     receipt(promoAi,"rival-ppv-legacy","res-rleg",80,[{matchId:"m-rleg-1",position:1,crowdResponse:80}]),
     receipt(promoAi,"stardom-tv","res-stv",86,[{matchId:"m-stv-1",position:1,crowdResponse:87}]),
    ]);

   await tx.query(`
    INSERT INTO ppw_show_economics(world_id,show_id,promotion_id,year,week,attendance,expected_demand,
     gate_revenue,venue_cost,production_cost,travel_cost,appearance_fees,total_cost,net_result,incremental_cash,
     audience_format,tv_household_rating,estimated_viewers,ppv_buys,ppv_revenue)
    VALUES
     ($1,'own-tv',$2,1,1,3200,3400,96000,15000,10000,5000,18000,48000,48000,48000,'TV',0.38,380000,NULL,0),
     ($1,'rival-ppv',$3,1,1,9400,9500,420000,80000,90000,20000,60000,250000,995000,995000,'PPV',NULL,NULL,48250,965000),
     ($1,'rival-ppv-legacy',$4,1,1,5200,5300,180000,40000,30000,10000,30000,110000,70000,70000,NULL,NULL,NULL,NULL,0),
     ($1,'stardom-tv',$4,1,1,4100,4200,123000,20000,12000,6000,20000,58000,65000,65000,'TV',0.42,420000,NULL,0)`,
    [world,promoA,promoB,promoAi]);

   for(const [showId,slotId,pos,a,b,stars,crowd] of [
    ["own-tv","m-own-1",1,p0!,p1!,4.25,84],
    ["rival-ppv","m-rppv-1",1,p2!,p3!,4.75,92],
    ["rival-ppv","m-rppv-2",2,p4!,p5!,4.60,88],
    ["rival-ppv-legacy","m-rleg-1",1,p2!,p4!,4.00,80],
    ["stardom-tv","m-stv-1",1,p6!,p5!,4.25,87],
   ] as const){
    await tx.query(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
     VALUES($1,$2,$3,$4,'MATCH',$5::jsonb)`,[world,showId,slotId,pos,payload(a,b)]);
    await tx.query(`INSERT INTO ppw_completed_show_matches(world_id,show_id,match_id,position,crowd_response,actual_finish,actual_winner_side)
     VALUES($1,$2,$3,$4,$5,'CLEAN_PIN','A')`,[world,showId,slotId,pos,crowd]);
    await tx.query(`INSERT INTO ppw_completed_match_report_facts(world_id,show_id,match_id,rating_stars,execution_quality,chemistry_modifier,actual_minutes)
     VALUES($1,$2,$3,$4,86,1,16)`,[world,showId,slotId,stars]);
   }

   // Certified championship changes on Week 1 so BOTH managers have post-show spoiler updates on Home
   for(const [cid,rid,pid,sid,mid,winner,titleName] of [
    ["mpr5-title-a","own-tv:m-own-1:new-reign",promoA,"own-tv","m-own-1",p0!,"Crown World Title"],
    ["mpr5-title-b","rival-ppv:m-rppv-1:new-reign",promoB,"rival-ppv","m-rppv-1",p2!,"Titan Grand Title"],
   ] as const){
    await tx.query(`INSERT INTO ppw_championships(world_id,promotion_id,championship_id,name,division,status,prestige,current_reign_id)
     VALUES($1,$2,$3,$4,'SINGLES','ACTIVE',75,$5)`,[world,pid,cid,titleName,rid]);
    await tx.query(`INSERT INTO ppw_championship_reigns(world_id,promotion_id,championship_id,reign_id,holder_type,person_id,status,start_week_index)
     VALUES($1,$2,$3,$4,'PERSON',$5,'ACTIVE',0)`,[world,pid,cid,rid,winner]);
    await tx.query(`INSERT INTO ppw_championship_contests(world_id,promotion_id,championship_id,show_id,slot_id,prior_reign_id,winner_person_id,title_changed)
     VALUES($1,$2,$3,$4,$5,NULL,$6,true)`,[world,pid,cid,sid,mid,winner]);
   }

   await tx.query(`INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
    VALUES
     ($1,1,1,'LEGEND_ARRIVED',$2::jsonb),
     ($1,1,1,'CAREER_BREAKTHROUGH',$3::jsonb)`,[
    world,
    JSON.stringify({legendId:"dean-malenko",personId:p7,name:"Dean Malenko",tier:"LEGEND"}),
    JSON.stringify({personId:p6,personName:"Hank Walker",promotionId:promoAi,showId:"stardom-tv",showName:"Stardom Showcase"}),
   ]);

   await tx.query(`INSERT INTO ppw_week_resolution_seals(world_id,year,week,certified_promotions) VALUES($1,1,1,3)`,[world]);
   await tx.query(`UPDATE ppw_worlds SET phase='RESOLVING' WHERE world_id=$1`,[world]);
   await publishCertifiedWorldNews(tx,world,1,1);
   await tx.query(`UPDATE ppw_worlds SET phase='OPEN',week=2 WHERE world_id=$1`,[world]);

   await tx.query(`
    INSERT INTO ppw_world_news_items(world_id,year,week,story_key,desk,certainty,promotion_id,promotion_name,show_id,title,summary,source_kind)
    VALUES
     ($1,1,1,$2,'OFFICIAL','CONFIRMED',$3,'STARDOM','stardom-tv',
      'Hank Walker breaks through at Stardom Showcase',
      'Hank Walker delivered a certified career breakthrough after consecutive strong weeks.','EVENT'),
     ($1,1,1,'rumour:rival-ppv:alliance','DIRT','SPECULATION',$4,'Rival Promotion','rival-ppv',
      'Are rival headliners quietly pushing for a surprise rematch after The Lottery?',
      'Locker-room whispers suggest talks, though neither camp has confirmed anything.','EVENT')
    ON CONFLICT (world_id,year,week,story_key) DO NOTHING`,[world,"breakthrough:"+p6,promoAi,promoB]);

   // Record Dean Malenko reveal as seen ONLY by managerId (not rivalManagerId)
   await tx.query(`INSERT INTO ppw_legend_processed_weeks(world_id,year,week) VALUES($1,1,1)`,[world]);
   await tx.query(`INSERT INTO ppw_world_legend_unlocks(world_id,legend_id,year,week,metric,evidence_value,person_ids,ai_eligible_from_week_index)
    VALUES($1,'dean-malenko',1,1,'TECHNICAL_CLASSIC',1,ARRAY[$2]::text[],2)`,[world,p7]);
   await tx.query(`INSERT INTO ppw_legend_reveals_seen(world_id,player_id,legend_id)
    VALUES($1,$2,'dean-malenko')`,[world,managerId]);
  });

  const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),database,world);
  try{
   const evidence=process.env.PPW_M8_EVIDENCE;
   if(evidence)await mkdir(evidence,{recursive:true});
   const shot=async(name:string)=>page.screenshot({
    path:evidence?join(evidence,name):info.outputPath(name),fullPage:true,
   });

   const legacyEvents:string[]=[];
   page.on("request",req=>{if(req.url().includes("/events/"))legacyEvents.push(req.url());});

   // === MANAGER A ===
   await page.setViewportSize({width:390,height:844});
   await login(page,host.origin,managerId);

   // Section C1: Reveal post-show updates starts sealed, persists across route changes & reload, zero extra writes
   await page.locator("details.ppw-home-updates:not([open]) > summary").click();
   const detailsA=page.locator("details.ppw-home-show-updates");
   await expect(detailsA).toBeVisible();
   expect(await detailsA.evaluate(el=>(el as HTMLDetailsElement).open)).toBe(false);
   await detailsA.locator("summary").click();
   expect(await detailsA.evaluate(el=>(el as HTMLDetailsElement).open)).toBe(true);
   await expect(detailsA).toContainText("Crown World Title");

   // Section A: Broadcasts show PPV buys / Unavailable / TV rating & STARDOM crest cleanly; rival PPV opens directly
   await page.goto(host.origin+"/#/broadcasts");
   await expect(page.locator(".ppw-industry-broadcast").filter({hasText:"The Lottery"})).toContainText("PPV · 48,250 buys");
   await expect(page.locator(".ppw-industry-broadcast").filter({hasText:"Winter Heritage"})).toContainText("PPV · Buys unavailable");
   await expect(page.locator(".ppw-industry-broadcast").filter({hasText:"Stardom Showcase"})).toContainText("TV · 0.42 rating");
   const stardomCrest=page.locator(".ppw-industry-broadcast").filter({hasText:"Stardom Showcase"}).locator(".ppw-industry-company-crest");
   await expect(stardomCrest).toHaveAttribute("data-long-mark","true");
   const crestFit=await stardomCrest.evaluate(el=>({sw:el.scrollWidth,cw:el.clientWidth}));
   expect(crestFit.sw).toBeLessThanOrEqual(crestFit.cw+2);
   await shot("mpr5-signed-broadcasts-390.png");

   // Open rival PPV -> full certified public card directly, zero progressive/private/legacy controls
   await page.locator(".ppw-industry-broadcast").filter({hasText:"The Lottery"}).getByRole("button",{name:"Read Results"}).click();
   await page.getByRole("button",{name:"Go straight to the results"}).click();
   const publicReport=page.locator(".ppw-public-results");
   await expect(publicReport).toBeVisible();
   await expect(page.locator("#game")).toContainText("The Lottery");
   await expect(publicReport).toContainText("48,250");
   await expect(page.locator("#game").getByRole("button",{name:/Reveal next segment|View full show/i})).toHaveCount(0);
   await expect(page.locator("#game")).not.toContainText(/965,000|995,000|After the Bell/i);
   await expect(page.locator("img.ppw-ringside-event-art")).toHaveAttribute("src","/branding/arena-pulse/weekly-match.webp");
   const rivalCrestImg=page.locator(".ppw-public-brand-crest-img img");
   await expect(rivalCrestImg).toBeVisible();
   expect(await rivalCrestImg.evaluate(img=>({w:(img as HTMLImageElement).naturalWidth,z:getComputedStyle(img).zIndex}))).toEqual({w:expect.any(Number),z:"1"});
   expect(await rivalCrestImg.evaluate(img=>(img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
   expect(legacyEvents).toEqual([]);
   await shot("mpr5-signed-rival-ppv-390.png");

   // Section B: Manager A sees Dean Malenko and Hank Walker ahead of routine 4.75-star match; Dirt Sheets aligned
   await page.goto(host.origin+"/#/news");
   const officialA=page.locator(".ppw-news-official .ppw-news-story:not(.ppw-news-unopened)");
   await expect(officialA.first()).toBeVisible();
   const titlesA=await officialA.locator(".ppw-news-story-title").allTextContents();
   const malenkoIdx=titlesA.findIndex(t=>t.includes("Dean Malenko"));
   const walkerIdx=titlesA.findIndex(t=>t.includes("Hank Walker"));
   const matchIdx=titlesA.findIndex(t=>t.includes("Asuka")||t.includes("Chris Sabin"));
   expect(malenkoIdx).toBeGreaterThanOrEqual(0);
   expect(walkerIdx).toBeGreaterThan(malenkoIdx);
   expect(titlesA.filter(t=>t.includes("Hank Walker")).length).toBe(1);
   if(matchIdx>=0)expect(matchIdx).toBeGreaterThan(walkerIdx);
   await shot("mpr5-signed-official-news-390.png");

   await page.getByRole("button",{name:"Dirt Sheets"}).click();
   await expect(page.locator(".ppw-news-dirt .ppw-news-story:not(.ppw-news-unopened)").first()).toContainText(/Unconfirmed (report|gossip)/);
   for(const width of [320,390,430]){
    await page.setViewportSize({width,height:844});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
   }
   await page.setViewportSize({width:390,height:844});
   await shot("mpr5-signed-dirt-sheets-390.png");

   // Section C1 persistence check: Home stays open after visiting Broadcasts + News AND after full reload
   await page.goto(host.origin+"/#/home");
   expect(await page.locator("details.ppw-home-show-updates").evaluate(el=>(el as HTMLDetailsElement).open)).toBe(true);
   await page.reload();
   expect(await page.locator("details.ppw-home-show-updates").evaluate(el=>(el as HTMLDetailsElement).open)).toBe(true);

   // Section C2: Back to top on Roster clears dock and scrolls back to top
   await page.goto(host.origin+"/#/roster");
   const rosterTopBtn=page.locator("button.ppw-back-to-top:visible").last();
   await expect(rosterTopBtn).toBeVisible();
   await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
   await rosterTopBtn.click();
   await expect.poll(()=>page.evaluate(()=>window.scrollY)).toBeLessThanOrEqual(4);

   // === MANAGER B (same browser/origin) ===
   await login(page,host.origin,rivalManagerId);
   // Unseen Legend discovery opens the Vault on sign-in; navigate to Home without acknowledging
   await page.goto(host.origin+"/#/home");

   // Manager B post-show updates MUST stay sealed (scoped per player)
   await page.locator("details.ppw-home-updates:not([open]) > summary").click();
   const detailsB=page.locator("details.ppw-home-show-updates");
   await expect(detailsB).toBeVisible();
   expect(await detailsB.evaluate(el=>(el as HTMLDetailsElement).open)).toBe(false);

   // Manager B has NOT seen Malenko reveal -> Malenko hidden on News, Hank Walker visible
   await page.goto(host.origin+"/#/news");
   await expect(page.locator(".ppw-news-official")).not.toContainText("Dean Malenko");
   await expect(page.locator(".ppw-news-official")).toContainText("Hank Walker breaks through");
  }finally{
   await host.close();
  }
 }finally{
  await db.close();
 }
});
