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
    const match={matchType:"SINGLES",participants:show.participants.map(personId=>({
     personId,contractId:"deal-"+personId,
    })),scriptedWinner:winner,plannedFinish:"CLEAN_PIN",plannedLengthMinutes:18,isMainEvent:true};
    await tx.query(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
     VALUES($1,$2,'match',0,'MATCH',$3::jsonb),($1,$2,'angle',1,'SEGMENT',$4::jsonb)`,
    [worldId,show.id,JSON.stringify(match),JSON.stringify({kind:"PROMO",outcome:"HAPPENS",participants:match.participants.slice(0,1)})]);
   }
  });
  for(const show of shows) {
   await withWorldTransaction(db.pool,tx=>tx.query(
    "UPDATE ppw_worlds SET phase='RESOLVING',week=$2 WHERE world_id=$1",[worldId,show.week]));
   await recordCompletedShow(db.pool,{worldId,promotionId:show.promotion,showId:show.id,year:1,
    week:show.week,resolutionId:"resolve-"+show.id,crowdResponse:77,
    matches:[{matchId:"match",position:0,crowdResponse:83,actualFinish:"CLEAN_PIN",actualWinnerSide:"A"}],
    segments:[{slotId:"angle",position:1,kind:"PROMO",outcome:"HAPPENS",crowdResponse:71}]});
  }
  await withWorldTransaction(db.pool,tx=>tx.query(
   "UPDATE ppw_worlds SET phase='OPEN',week=3 WHERE world_id=$1",[worldId]));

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
      return [...element.children].some(child=>{
       if(getComputedStyle(child).position==="absolute")return false;
       const edge=child.getBoundingClientRect();
       return edge.left<frame.left-1||edge.right>frame.right+1||
        edge.top<frame.top-1||edge.bottom>frame.bottom+1||child.scrollWidth>child.clientWidth+1;
      });
     });
     expect(clipped,name+" text and controls at "+width).toBe(false);
     if(evidence) {
      await mkdir(evidence,{recursive:true});
      await surface.screenshot({path:join(evidence,name+"-"+width+".png"),animations:"disabled"});
     }
    }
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
   await capture(base.locator(".ppw-ringside-marquee"),"tv-default");
   await base.getByRole("button",{name:"View full show",exact:true}).click();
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

   const resultStyles=KP_CATALOGUE.filter(item=>item.kind==="RESULTS_SKIN");
   for(const skin of resultStyles) {
    if(skin.sku!=="RESULTS_TERRITORY_TV")await actions({kind:"BUY",sku:skin.sku});
    const key=styleClass(skin.sku.replace(/^RESULTS_/,""));
    const report=await openShow(regular);
    await expect(report).toHaveAttribute("data-results-skin",key);
    const full=report.getByRole("button",{name:"View full show",exact:true});
    if(await full.isVisible())await full.click();
    await capture(report.locator(".ppw-results-edition").first(),"results-"+key);
    await expect(report.locator(".ppw-result-competitor-name").first()).toHaveText("Samoa Joe");
    await report.getByRole("button",{name:"After the Bell",exact:true}).click();
    await capture(report.locator(".ppw-crowd-flow"),"crowd-"+key);
   }

   for(const pack of BROADCAST_PACKAGES) {
    await actions({kind:"BUY",sku:pack.sku});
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
    await capture(frame,"ppv-"+styleClass(poster.style));
   }
   for(const theme of STAFF_OFFICE_THEMES) {
    await actions({kind:"BUY",sku:theme.sku});
    await page.goto(host.origin+"/#/staff");
    await page.reload();
    await expect(office).toHaveAttribute("data-staff-office-theme",styleClass(theme.style));
    const name="office-"+styleClass(theme.style);
    await capture(office.locator(".ppw-v22-staff-brand"),name);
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
      const paper=luminance(getComputedStyle(element.closest("details")!).backgroundColor);
      return (Math.max(foreground,paper)+.05)/(Math.min(foreground,paper)+.05);
     });
     expect(contrast,name+" "+label).toBeGreaterThanOrEqual(4.5);
    }
    if(evidence) {
     await page.setViewportSize({width:390,height:844});
     await page.screenshot({path:join(evidence,name+"-meeting-390.png"),animations:"disabled"});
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
