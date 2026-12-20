import {revealAllOwnedResults,revealOwnedEntry,startArena} from "../fixtures/reveal-results.js";
import {randomUUID} from "node:crypto";
import {mkdir,writeFile} from "node:fs/promises";
import {join,resolve} from "node:path";
import {expect,test,type Locator,type Page} from "@playwright/test";
import {withWorldTransaction} from "../../src/db/transaction.js";
import {postgresPool} from "../../src/db/postgres.js";
import {recordCompletedShow} from "../../src/db/completed-show-results.js";
import {applyKayfabeAction,KP_CATALOGUE,type KpAction} from "../../src/db/kayfabe-points.js";
import {BROADCAST_PACKAGES} from "../../src/domain/broadcast-packages.js";
import {EVENT_POSTER_SKINS} from "../../src/domain/event-poster-skins.js";
import {STAFF_OFFICE_THEMES} from "../../src/domain/staff-office-themes.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {
 accessCode,disposableDatabaseUrl,promotionId,rivalPromotionId,seedMilestone8World,
} from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Use migrated disposable PostgreSQL.");

const regular={id:"tv-1",week:1,name:"Ascension",promotion:promotionId,participants:["samoa-joe","will-ospreay"]};
const premium={id:"the-lottery",week:2,name:"The Grand International Wrestling Championship Showcase",promotion:promotionId,participants:["samoa-joe","will-ospreay"]};
const rival={id:"atlas-1",week:1,name:"Atlas Live",promotion:rivalPromotionId,participants:["talent-1-0","talent-1-1"]};
const shows=[regular,premium,rival];
const styleClass=(style:string)=>style.toLowerCase().replaceAll("_","-");
const additionalMatches=[
 {matchId:"tag-rivals",position:3,crowdResponse:72,participants:["alex-shelley","chris-sabin"]},
 {matchId:"final-bout",position:4,crowdResponse:100,participants:["iyo-sky","mercedes-mone"]},
];

async function signIn(page:Page,origin:string,playerId:string) {
 await page.goto(origin+"/#/home");
 await page.getByRole("textbox",{name:"Player ID"}).fill(playerId);
 await page.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
 await page.getByRole("button",{name:"Sign in",exact:true}).click();
 await expect(page.getByRole("navigation",{name:"Promotion navigation"})).toBeVisible();
}

test("signed MPR2 catalogue, independent equipped styles and bounded workspace reads",async({page,browser})=>{
 const url=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const db=postgresPool(url);
 const worldId="mpr2-"+randomUUID();
 const evidence=process.env.PPW_M8_EVIDENCE;
 const managerId=worldId+"-owner";
 const rivalManagerId=worldId+"-rival";
 const scope={worldId,promotionId,playerId:managerId};
 type ActionInput={ [Kind in KpAction["kind"]]: Omit<Extract<KpAction,{kind:Kind}>,"requestId"> }[KpAction["kind"]];
 const actions=(input:ActionInput)=>applyKayfabeAction(db.pool,scope,{...input,requestId:randomUUID()});

 try {
  await seedMilestone8World(db.pool,worldId,{secondManager:true,commercial:true,ownerIds:[managerId,rivalManagerId]});
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`INSERT INTO ppw_kp_wallets(player_id,balance,lifetime_earned)
    VALUES($1,100000,100000) ON CONFLICT(player_id) DO UPDATE SET
    balance=100000,lifetime_earned=100000,lifetime_spent=0`,[managerId]);
   for(const show of shows) {
    await tx.query(`UPDATE ppw_booking_drafts SET status='SUBMITTED',show_name=$3
     WHERE world_id=$1 AND draft_id=$2`,[worldId,show.id,show.name]);
    const [winner]=show.participants;
    const participants=(people:readonly string[])=>people.map(personId=>({
     personId,contractId:"deal-"+personId,
    }));
    const match={matchType:"SINGLES",participants:participants(show.participants),
     scriptedWinner:winner,plannedFinish:"CLEAN_PIN",plannedLengthMinutes:18,isMainEvent:show!==regular};
    await tx.query(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
     VALUES($1,$2,'match',0,'MATCH',$3::jsonb),($1,$2,'angle',1,'SEGMENT',$4::jsonb)`,
    [worldId,show.id,JSON.stringify(match),JSON.stringify({kind:"PROMO",outcome:"HAPPENS",participants:match.participants.slice(0,1)})]);
    if(show===regular) {
     await tx.query(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
      VALUES($1,$2,'second-angle',2,'SEGMENT',$3::jsonb)`,
     [worldId,show.id,JSON.stringify({kind:"PROMO",outcome:"HAPPENS",participants:participants(["aj-styles"])})]);
     for(const bout of additionalMatches)await tx.query(
      `INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
       VALUES($1,$2,$3,$4,'MATCH',$5::jsonb)`,
      [worldId,show.id,bout.matchId,bout.position,JSON.stringify({...match,
       participants:participants(bout.participants),scriptedWinner:bout.participants[0],isMainEvent:bout.position===4})]);
    }
   }
  });
  for(const show of shows) {
   await withWorldTransaction(db.pool,tx=>tx.query(
    "UPDATE ppw_worlds SET phase='RESOLVING',week=$2 WHERE world_id=$1",[worldId,show.week]));
   await recordCompletedShow(db.pool,{worldId,promotionId:show.promotion,showId:show.id,year:1,
    week:show.week,resolutionId:"resolve-"+show.id,crowdResponse:77,
    matches:[{matchId:"match",position:0,crowdResponse:77,actualFinish:"CLEAN_PIN",actualWinnerSide:"A"},
     ...(show===regular?additionalMatches.map(({matchId,position,crowdResponse})=>({
      matchId,position,crowdResponse,actualFinish:"CLEAN_PIN" as const,actualWinnerSide:"A" as const,
     })):[])],
    segments:[{slotId:"angle",position:1,kind:"PROMO",outcome:"HAPPENS",crowdResponse:96},
     ...(show===regular?[{slotId:"second-angle",position:2,kind:"PROMO" as const,outcome:"HAPPENS" as const,crowdResponse:65}]:[])]});
  }
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`INSERT INTO ppw_show_economics
    (world_id,show_id,promotion_id,year,week,attendance,expected_demand,gate_revenue,venue_cost,
     production_cost,travel_cost,appearance_fees,total_cost,net_result,incremental_cash,
     audience_format,tv_household_rating,estimated_viewers)
    VALUES($1,$2,$3,1,1,1600,1750,42000,8500,12000,500,3500,24500,17500,17500,'TV',.08,134000)`,
   [worldId,regular.id,promotionId]);
   await tx.query("UPDATE ppw_worlds SET phase='OPEN',week=3 WHERE world_id=$1",[worldId]);
  });

  const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),url,worldId,managerId,undefined,rivalManagerId);
  const other=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:844}});
  try {
   await signIn(page,host.origin,managerId);
   await signIn(await other.newPage(),host.origin,rivalManagerId);
   async function capture(surface:Locator,name:string) {
    for(const width of [320,390,430]) {
     await page.setViewportSize({width,height:844});
     await expect(surface).toBeVisible();
     expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),name+" viewport "+width).toBeLessThanOrEqual(1);
     const clipped=await surface.evaluate(element=>{
      const frame=element.getBoundingClientRect();
      return [...element.children].filter(child=>{
       if(getComputedStyle(child).position==="absolute")return false;
       const edge=child.getBoundingClientRect();
       return edge.left<frame.left-1||edge.right>frame.right+1||
        edge.top<frame.top-1||edge.bottom>frame.bottom+1||child.scrollWidth>child.clientWidth+1;
      }).map(child=>child.className);
     });
     expect(clipped,name+" text and controls at "+width).toEqual([]);
     if(evidence) {
      await mkdir(evidence,{recursive:true});
      await surface.screenshot({path:join(evidence,name+"-"+width+".png"),animations:"disabled"});
     }
    }
   }
   // Test actual computed colours rather than just the declared theme tokens.
   async function verifyTerritoryBand(label:Locator, bandSelector:string) {
    await expect(label).toBeVisible();
    const ratio=await label.evaluate((element,selector)=>{
     const luminance=(colour:string)=>{
      const [red,green,blue]=colour.match(/\d+(?:\.\d+)?/g)!.slice(0,3).map(channel=>{
       const value=Number(channel)/255;
       return value<=.04045?value/12.92:((value+.055)/1.055)**2.4;
      });
      return .2126*red!+.7152*green!+.0722*blue!;
     };
     const band=element.closest(selector);
     if(!band)throw new Error("Missing section band "+selector);
     const fill=getComputedStyle(band).backgroundColor;
     if(fill==="rgba(0, 0, 0, 0)")throw new Error("Missing opaque section band "+selector);
     const fg=luminance(getComputedStyle(element).color);
     const bg=luminance(fill);
     return (Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05);
    },bandSelector);
    expect(ratio,"Territory TV "+bandSelector+" contrast").toBeGreaterThanOrEqual(4.5);
   }
   let regularReadBudget:number|undefined;
   async function openShow(target:typeof regular,tab=page) {
    await tab.goto(host.origin+"/#/results");
    const card=tab.locator(".ppw-archive-show").filter({hasText:target.name});
    await expect(card).toBeVisible();
    const start=host.samples.length;
    const response=tab.waitForResponse(result=>result.url().endsWith("/api/card")
     && result.request().postDataJSON()?.method==="results");
    await card.click();
    await (await response).finished();
    const read=host.samples.slice(start).find(sample=>sample.path==="/api/card");
    expect(read?.sqlChangedRows).toBe(0);
    if(target===regular&&tab===page) {
     regularReadBudget??=read?.sqlStatements;
     expect(read?.sqlStatements).toBe(regularReadBudget);
    }
    const report=tab.locator(".ppw-results");
    await expect(report).toBeVisible();
    return report;
   }
   const base=await openShow(regular);
   await expect(base).not.toHaveAttribute("data-results-skin");
   // The standard cover uses arena art and the reveal shows the certified attendance.
   const cover=base.locator(".ppw-v22-ringside-intro .arena-broadcast");
   const coverArt=cover.locator(".sd-marquee > img.sd-backdrop");
   await expect(coverArt).toBeVisible();
   await expect(coverArt).toHaveAttribute("src","/branding/arena-pulse/home-arena.webp");
   await expect.poll(()=>coverArt.evaluate((image:HTMLImageElement)=>image.naturalWidth)).toBeGreaterThan(0);
   await expect(cover).toContainText("Crown Pavilion");
   await expect(base.locator(".ppw-ringside-marquee")).toBeHidden();
   await capture(cover,"tv-default");
   await startArena(base,async phase=>{
    if(phase!=="arena")return;
    const arena=base.locator(".sd-arena.cinematic");
    await expect(arena.getByRole("heading",{name:"Crown Pavilion",exact:true})).toBeVisible();
    await expect(arena.getByText("1,600 in attendance",{exact:true})).toBeVisible();
   });
   await revealAllOwnedResults(base);
   await capture(base.locator(".ppw-result-timeline"),"results-default");
   const premiumBase=await openShow(premium);
   await capture(premiumBase.locator(".ppw-ringside-marquee"),"ppv-default");
   await page.goto(host.origin+"/#/staff");
   const office=page.locator(".ppw-staff");
   await expect(office).toHaveAttribute("data-staff-office-theme","standard");
   await capture(office.locator(".ppw-v22-staff-brand"),"office-default");

   await page.goto(host.origin+"/#/kayfabe");
   const skins=page.locator(".ppw-kp-results-skins");
   const territory=skins.locator(".ppw-kp-results-skin-row").filter({hasText:"Territory TV"});
   await territory.getByRole("button",{name:"Unlock"}).click();
   await expect(territory.getByRole("button",{name:"Applied"})).toBeDisabled();
   await skins.getByRole("button",{name:"Use original PPW results"}).click();
   await territory.getByRole("button",{name:"Apply"}).click();
   await expect(territory.getByRole("button",{name:"Applied"})).toBeDisabled();

   await actions({kind:"BUY",sku:"BROADCAST_MIDNIGHT_FREQUENCY"});
   const resultStyles=KP_CATALOGUE.filter(item=>item.kind==="RESULTS_SKIN");
   for(const skin of resultStyles) {
    if(skin.sku!=="RESULTS_TERRITORY_TV")await actions({kind:"BUY",sku:skin.sku});
    const key=styleClass(skin.sku.replace(/^RESULTS_/,""));
    await page.evaluate(({worldId,managerId,showId})=>
     localStorage.removeItem("ppw-ringside:v1:"+JSON.stringify([worldId,managerId,showId])),
    {worldId,managerId,showId:regular.id});
    const report=await openShow(regular);
    await expect(report).toHaveAttribute("data-results-skin",key);
    await expect(report.getByRole("button",{name:"View full show",exact:true})).toHaveCount(0);
    await expect(report.getByRole("progressbar",{name:"Segments revealed"})).toHaveAttribute("value","0");
    await capture(report.locator(".ppw-v22-ringside-intro"),"results-opening-"+key);
    await revealOwnedEntry(report);
    await expect(report.getByRole("progressbar",{name:"Segments revealed"})).toHaveAttribute("value","1");
    await expect(report.locator(".ppw-result-competitor-name").first()).toHaveText("Samoa Joe");
    await revealAllOwnedResults(report);
    await capture(report.locator(".ppw-result-match").last(),"results-match-"+key);
    if(key==="territory-tv")await verifyTerritoryBand(report.locator(".ppw-result-match .ppw-result-category").last(),".ppw-result-meta");
    await report.getByRole("button",{name:"After the Bell",exact:true}).click();
    await capture(report.locator(".ppw-crowd-flow"),"crowd-"+key);
    if(key==="territory-tv") {
     await verifyTerritoryBand(report.locator(".ppw-audience-head .ppw-result-audience-label"),".ppw-audience-head");
     await verifyTerritoryBand(report.locator(".ppw-crowd-flow-heading"),".ppw-crowd-flow-heading");
     await verifyTerritoryBand(report.getByRole("heading",{name:"POST-SHOW MANAGEMENT BRIEF"}),".ppw-post-show-brief > .ppw-right-hand-header");
    }
    await expect(report.locator(".ppw-report-chart polyline")).toHaveCount(1);
    await expect(report.locator(".ppw-report-chart circle")).toHaveCount(5);
    if(evidence) {
     await page.setViewportSize({width:390,height:844});
     for(const [section,selector] of [
      ["audience",".ppw-result-broadcast-audience"],["brief",".ppw-post-show-brief"],
     ])await report.locator(selector).screenshot({path:join(evidence,"results-"+section+"-"+key+"-390.png"),animations:"disabled"});
    }
   }

   for(const pack of BROADCAST_PACKAGES) {
    if(pack.style==="MIDNIGHT_FREQUENCY")await actions({kind:"APPLY_BROADCAST_PACKAGE",sku:pack.sku});
    else await actions({kind:"BUY",sku:pack.sku});
    const report=await openShow(regular);
    const frame=report.locator(".ppw-tv-frame");
    await expect(frame).toHaveAttribute("data-broadcast-package",pack.key);
    await expect(frame.locator(".ppw-tv-title")).toHaveText(regular.name);
    await expect(frame.locator(".ppw-tv-promotion")).toHaveText("Crown Wrestling");
    const artwork=await frame.evaluate(element=>getComputedStyle(element,"::before").backgroundImage);
    expect(artwork).toContain("/assets/mpr2-tv/");
    const url=/url\("([^"]+)"\)/.exec(artwork)?.[1];
    expect(url).toBeDefined();
    expect(await frame.evaluate(async(_element,source)=>{
     const image=new Image();
     image.src=source;
     await image.decode();
     return image.naturalWidth;
    },url!)).toBeGreaterThan(0);
    await capture(frame,"tv-"+pack.key);
   }
   for(const poster of EVENT_POSTER_SKINS) {
    await actions({kind:"BUY",sku:poster.sku});
    await actions({kind:"SET_SERIES_EVENT_POSTER",seriesId:"lottery-series",sku:poster.sku});
    const report=await openShow(premium);
    const frame=report.locator(".ppw-event-poster");
    await expect(frame).toHaveAttribute("data-poster",styleClass(poster.style));
    await expect(frame.locator(".ppw-ep-title")).toHaveText(premium.name);
    await capture(frame.locator(".ppw-ep-stage"),"ppv-"+styleClass(poster.style));
    expect(await frame.locator(".ppw-ep-art").evaluate(async element=>{
     const image=element as HTMLImageElement;
     await image.decode();
     return image.naturalWidth;
    })).toBeGreaterThan(0);
   }
   // A draft rename must not rewrite an already certified poster.
   const longName=premium.name;
   await withWorldTransaction(db.pool,tx=>tx.query(
    "UPDATE ppw_booking_drafts SET show_name=$3 WHERE world_id=$1 AND draft_id=$2",
    [worldId,premium.id,"Renamed after certification"]));
   const longReport=await openShow({...premium,name:longName});
   const longPoster=longReport.locator(".ppw-ep-stage");
   await expect(longPoster.locator(".ppw-ep-title")).toHaveText(longName);
   await capture(longPoster,"ppv-long-title");
   for(const theme of STAFF_OFFICE_THEMES) {
    await actions({kind:"BUY",sku:theme.sku});
    await page.goto(host.origin+"/#/staff");
    await page.reload();
    await expect(office).toHaveAttribute("data-staff-office-theme",styleClass(theme.style));
    const name="office-"+styleClass(theme.style);
    await capture(office.locator(".ppw-staff-themed-brand"),name);
    await expect(office.locator(".ppw-staff-overview-metric")).toHaveCount(3);
    const agenda=office.locator(".ppw-staff-meeting-agenda");
    for(const label of ["summary strong",".ppw-staff-meeting-byline"]) {
     const text=agenda.locator(label).first();
     await expect(text).toBeVisible();
     const contrast=await text.evaluate(element=>{
      const luminance=(colour:string)=>{
       const [red,green,blue]=colour.match(/\d+(?:\.\d+)?/g)!.slice(0,3).map(channel=>{
        const value=Number(channel)/255;
        return value<=.04045?value/12.92:((value+.055)/1.055)**2.4;
       });
       return .2126*red!+.7152*green!+.0722*blue!;
      };
      const foreground=luminance(getComputedStyle(element).color);
      const fill=getComputedStyle(element).backgroundColor;
      const paper=luminance(fill==="rgba(0, 0, 0, 0)"?
       getComputedStyle(element.closest("details")!).backgroundColor:fill);
      return (Math.max(foreground,paper)+.05)/(Math.min(foreground,paper)+.05);
     });
     expect(contrast,name+" "+label).toBeGreaterThanOrEqual(4.5);
    }
    if(evidence) {
     await page.setViewportSize({width:390,height:844});
     await page.locator(".ppw-staff-meetings").screenshot({
      path:join(evidence,name+"-meeting-390.png"),animations:"disabled",
     });
    }
    const mark=host.samples.length;
    for(const label of ["Staff Meeting","My Staff","Staff Market","Gorilla Position","Delegation"]) {
     const section=office.getByRole("button",{name:label,exact:true});
     await section.click();
     await expect(section).toHaveAttribute("aria-current","page");
    }
    expect(host.samples.slice(mark).filter(sample=>sample.path==="/api/card")).toHaveLength(0);
   }
   await page.reload();
   await expect(office).toHaveAttribute("data-staff-office-theme","steelworks-office");
   const finalReport=await openShow(regular);
   await expect(finalReport).toHaveAttribute("data-results-skin","retro-booker-02");
   await expect(finalReport.locator(".ppw-staff")).toHaveCount(0);
   await page.goBack();
   await expect(page.locator(".ppw-results-archive")).toBeVisible();
   await page.goBack();
   await expect(office).toHaveAttribute("data-staff-office-theme","steelworks-office");

   const rivalPage=other.pages()[0]!;
   const rivalReport=await openShow(rival,rivalPage);
   await expect(rivalReport).not.toHaveAttribute("data-results-skin");
   await expect(rivalReport.locator(".ppw-tv-frame,.ppw-event-poster")).toHaveCount(0);
   await rivalPage.goto(host.origin+"/#/staff");
   await expect(rivalPage.locator(".ppw-staff")).toHaveAttribute("data-staff-office-theme","standard");
   await expect(rivalPage.getByRole("navigation",{name:"Staff Office sections"})).toBeVisible();

   const bought=KP_CATALOGUE.filter(item=>
    ["RESULTS_SKIN","BROADCAST_PACKAGE","EVENT_POSTER","STAFF_OFFICE_THEME"].includes(item.kind));
   const facts=await withWorldTransaction(db.pool,tx=>tx.query<{balance:string;owned:number}>(
    `SELECT balance,(SELECT count(*)::int FROM ppw_kp_entitlements WHERE player_id=$1) AS owned
     FROM ppw_kp_wallets WHERE player_id=$1`,[managerId]));
   expect(facts).toEqual([{
    balance:String(100000-bought.reduce((sum,item)=>sum+item.price,0)),owned:40,
   }]);
   expect(host.providerRequests).toBe(0);
   expect(host.overlappingSqlQueries).toBe(0);
   if(evidence)await writeFile(join(evidence,"requests.json"),JSON.stringify(host.samples,null,2));
  } finally {
   await other.close();
   await host.close();
  }
 } finally {
  await db.close();
 }
});
