import {revealAllOwnedResults} from "../fixtures/reveal-results.js";
import {randomUUID} from "node:crypto";
import {mkdir,writeFile} from "node:fs/promises";
import {join,resolve} from "node:path";
import {expect,test,type Page} from "@playwright/test";
import {postgresPool} from "../../src/db/postgres.js";
import {withWorldTransaction} from "../../src/db/transaction.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId,seedMilestone8World}
 from "../fixtures/milestone8-local-world.js";

const baseline=process.env.PPW_M8_BASELINE==="1";
const evidence=process.env.PPW_M8_EVIDENCE;
const button=(page:Page,name:string|RegExp)=>page.getByRole("button",{name,exact:typeof name==="string"});
const money=(value:number)=>new Intl.NumberFormat(baseline?"en-GB":"en-US",{style:"currency",currency:"USD",maximumFractionDigits:0}).format(value);

async function capture(page:Page,name:string){
 if(!evidence)return;
 await mkdir(evidence,{recursive:true});
 const original=page.viewportSize()!;
 const desktop=["office","more","finances","business","commercials"].includes(name);
 for(const width of desktop?[320,390,430,1280]:[320,390,430]){
  await page.setViewportSize({...original,width});
  if(!baseline&&["finances","business","commercials","more","office"].includes(name))
   expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  if(!baseline&&name==="six-week-outlook"){
   const wrapped=page.locator(".ppw-business-outlook-week strong:visible");
   expect(await wrapped.evaluateAll(figures=>figures.some(figure=>{
    const text=document.createRange();text.selectNodeContents(figure);
    return text.getClientRects().length>1;
   }))).toBe(false);
  }
  await page.screenshot({path:join(evidence,name+"-"+width+".png"),animations:"disabled"});
 }
 await page.setViewportSize(original);
}

async function book(page:Page,first:string,second:string){
 await button(page,"Quick singles").tap();
 const picker=page.getByRole("dialog",{name:"Choose wrestler"});
 await picker.locator(".ppw-wrestler-card").filter({hasText:first}).first().tap();
 await picker.locator(".ppw-wrestler-card").filter({hasText:second}).first().tap();
 const editor=page.getByRole("dialog",{name:"Edit match"});
 const outcome=editor.getByRole("button",{name:"Next · Script outcome"});
 if(await outcome.isVisible())await outcome.tap();
 await editor.getByRole("group",{name:"Choose winner"}).getByRole("button",{name:first,exact:true}).tap();
 await editor.getByRole("button",{name:/^Complete match$|^Add match to (?:card|run sheet)$/i}).tap();
 await button(page,/^Save (?:card|changes)$/).tap();
 await expect(page.getByText("Show card saved",{exact:true})).toBeVisible();
 await button(page,"Confirm show").tap();
 const confirmation=page.getByRole("dialog",{name:/Confirm/});
 if(await confirmation.count())await confirmation.getByRole("button",{name:/Confirm/}).last().tap();
 await expect(button(page,"Confirmed")).toBeDisabled();
}

test.skip(!process.env.PPW_M8_DATABASE_URL,"Use a migrated disposable PostgreSQL instance.");

test("a modest gate and an ambitious loss drive different decisions in a signed save",async({page},testInfo)=>{
 const url=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const root=resolve(process.env.PPW_M8_APP_ROOT??".");
 const worldId="m9-business-"+randomUUID();
 const db=postgresPool(url);
 const read=<T extends Record<string,unknown>>(sql:string,params:readonly unknown[]=[worldId,promotionId])=>
  withWorldTransaction(db.pool,tx=>tx.query<T>(sql,params));
 try{
  await seedMilestone8World(db.pool,worldId,{commercial:true});
  await read(`UPDATE ppw_promotions SET cash=185000,weekly_media_income=30000,weekly_sponsor_income=2500
   WHERE world_id=$1 AND promotion_id=$2`);
  await read(`UPDATE ppw_commercial_deals SET end_week_index=1
   WHERE world_id=$1 AND promotion_id=$2 AND kind='BROADCAST'`);
  await read(`INSERT INTO ppw_venues(world_id,venue_id,name,market_id,capacity,weekly_hire_cost,prestige,production_suitability)
   VALUES($1,'metro-stadium','Metro Stadium','home',18000,820000,99,91)`,[worldId]);
  const host=await startMilestone8Host(root,url,worldId);
  try{
   const visit=(route:string)=>page.goto(host.origin+"/#/"+route);
   await visit("home");
   await page.getByRole("textbox",{name:"Player ID"}).fill(managerId);
   await page.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
   await button(page,"Sign in").tap();
   await expect(page.locator(".ppw-shell-brand strong")).toHaveText("Crown Wrestling");
   await capture(page,"office");
   await button(page,"More").tap();
   const menu=page.getByRole("dialog",{name:"More"});
   await expect(menu.getByRole("button",{name:"Close menu"})).toBeFocused();
   await capture(page,"more");
   await page.keyboard.press("Escape");
   await expect(button(page,"More")).toBeFocused();
   await visit("finances");
   await expect(page.getByRole("heading",{name:"Financial position"})).toBeVisible();
   await capture(page,"finances");
   if(!baseline){
    const outlook=page.locator(".ppw-business-outlook");
    await expect(outlook.locator(".ppw-business-outlook-week")).toHaveCount(6);
    await expect(outlook.locator(".ppw-pulse-cash-chart circle")).toHaveCount(7);
    await expect(outlook.locator(".ppw-pulse-cash-summary")).toBeVisible();
    await outlook.getByText("View week-by-week outlook").click();
    const expiry=outlook.locator(".ppw-business-outlook-week").filter({hasText:"Week 3 · Year 1"});
    await expiry.locator("summary").tap();
    await expect(expiry).toContainText("Recurring income"+money(27_500));
    await expect(expiry).toContainText("Wrestler wages"+money(15_000));
    await outlook.scrollIntoViewIfNeeded();
    await capture(page,"six-week-outlook");
    await page.getByRole("tab",{name:"Spending"}).tap();
    await page.getByRole("spinbutton",{name:"Cash reserve"}).fill("165000");
    await button(page,"Save spending plan").tap();
    await expect(page.getByText("Your spending allocations are saved.")).toBeVisible();
   }
   const prepare=async(week:number,show:number,strategy:string,venue:string)=>{
    await visit("planner");
    const scheduled=page.locator(".ppw-planner-week").filter({has:page.getByRole("heading",{name:"Year 1 · Week "+week,exact:true})});
    await scheduled.getByRole("button",{name:"Change venue / date"}).nth(show).tap();
    const form=page.locator(".ppw-planner-form");
    if(!baseline){
     await expect(form.getByRole("heading",{name:"Box office estimate"})).toBeVisible();
     await form.getByText("Compare ticket prices",{exact:true}).tap();
     await expect(form.getByText(/accessible.*expected/i)).toBeVisible();
     await form.getByText("Compare venues in New England",{exact:true}).tap();
     await expect(form.getByRole("button",{name:"Choose Metro Stadium"})).toBeVisible();
    }
    await form.getByRole("combobox",{name:"Show venue"}).selectOption(venue);
    await form.getByRole("combobox",{name:"Ticket strategy"}).selectOption(strategy);
    if(!baseline){
     const box=page.getByRole("heading",{name:"Box office estimate"});
     await expect(box).toBeVisible();await box.scrollIntoViewIfNeeded();
    }else await form.getByRole("button",{name:"Save show"}).scrollIntoViewIfNeeded();
    await capture(page,venue==="metro-stadium"?"ambitious-venue":"modest-venue");
    await form.getByRole("button",{name:"Save show"}).tap();
    await scheduled.getByRole("button",{name:"Edit card"}).nth(show).tap();
   };
   const advance=async(week:number)=>{
    await visit("admin");
    if(baseline)page.once("dialog",dialog=>dialog.accept());
    await button(page,"Advance Week").tap();
    if(!baseline)await page.getByRole("dialog",{name:"Advance the shared World?"}).getByRole("button",{name:"Advance Week",exact:true}).click();
    await expect(page.getByText(/next playable week is ready|Week advanced/i).first()).toBeVisible({timeout:60_000});
    expect(await read("SELECT week FROM ppw_worlds WHERE world_id=$1",[worldId])).toEqual([{week:week+1}]);
   };
   await prepare(1,0,"ACCESSIBLE","arena-0");
   await expect(button(page,"Quick singles")).toBeVisible();
   await capture(page,"booking-room");
   await book(page,"Alex Shelley","Chris Sabin");
   if(!baseline){
    const summary=page.locator(".ppw-card-box-office");
    await expect(summary).toContainText("Estimated profit");
    await expect(summary).toContainText("Venue occupancy");
    await summary.scrollIntoViewIfNeeded();await capture(page,"box-office-forecast");
    const forecast=page.locator(".ppw-card-event-finance");
    await forecast.locator("summary").tap();
    await expect(forecast).toContainText("Confirmed ticket demand");
    await expect(forecast).toContainText(money(3500));
    await forecast.scrollIntoViewIfNeeded();await capture(page,"confirmed-box-office");
   }
   await advance(1);
   await prepare(2,1,"STANDARD","metro-stadium");
   await book(page,"Samoa Joe","Will Ospreay");
   await visit("home");
   await (baseline?page.locator(".ppw-home-recent-show").filter({hasText:"The Lottery"}).filter({hasNotText:/crowd/}).first():page.locator('[data-ppw-upcoming-show="The Lottery"]')).tap();
   await book(page,"AJ Styles","Kurt Angle");
   await advance(2);
   const rows=await read<{week:number;net:number;format:string;rating:number|null;buys:number|null;demand:number;attendance:number}>(`
    SELECT week,net_result::integer AS net,audience_format AS format,tv_household_rating::float8 AS rating,
     ppv_buys::integer AS buys,expected_demand AS demand,attendance
    FROM ppw_show_economics WHERE world_id=$1 AND promotion_id=$2 ORDER BY week,audience_format`);
   expect(rows).toHaveLength(3);
   expect(rows[0]!.net).toBeGreaterThan(0);
   expect(rows[1]).toMatchObject({week:2,format:"PPV",rating:null,buys:expect.any(Number)});
   expect(rows[2]).toMatchObject({week:2,format:"TV",rating:expect.any(Number),buys:null});
   expect(rows[2]!.net).toBeLessThan(0);
   await visit("home");
   await button(page,/Read Ascension/).first().tap();
   if(!baseline){
    await expect(button(page,"After the Bell")).toHaveCount(0);
    await revealAllOwnedResults(page);
   }
   await button(page,"After the Bell").tap();
   await capture(page,"after-the-bell");
   if(!baseline){
    // Open the folded event figures (Show Director keeps them under the numbers grid).
    await page.locator("details.ppw-manager-snapshot:not(.ppw-show-crew) > summary").first().click();
    await expect(page.getByText(/tickets in demand when confirmed/)).toBeVisible();
    await expect(page.getByText(/Competing shows reduced demand/)).toBeVisible();
    await button(page,"Review cash and commitments").tap();
    await expect(page.getByRole("heading",{name:"Six-week cash outlook"})).toBeVisible();
    await expect(page.getByText(/Cash could run short/)).toBeVisible();
    await expect(button(page,"Review restructuring options")).toBeVisible();
    expect(await read(`SELECT lifecycle,management_mode FROM ppw_promotions
     WHERE world_id=$1 AND promotion_id=$2`)).toEqual([{lifecycle:"ACTIVE",management_mode:"HUMAN"}]);
   }
   const screens=[
    ["roster",".ppw-directory-list"],["industry",".ppw-industry"],
    ["contracts",".ppw-contract-desk"],["staff",".ppw-staff"],
    ["business",".ppw-business-company"],["backstage",".ppw-backstage-inbox"],
    ["business-standing",".ppw-business-standing"],["commercials",".ppw-commercial-market-trend"]
   ] as const;
   for(const [route,selector] of screens){
    await visit(route);
    await expect(page.locator(selector).first()).toBeVisible();
    await capture(page,route);
    if(route==="roster"){
     await page.locator(".ppw-directory-list .ppw-wrestler-card").filter({hasText:"Samoa Joe"}).first().tap();
     await expect(page.getByRole("dialog",{name:"Wrestler dossier"})).toBeVisible();
     await capture(page,"dossier");await page.keyboard.press("Escape");
    }
   }
   if(!baseline){
    await expect(page.getByText("YOUR TV AUDIENCE",{exact:true})).toBeVisible();
    await expect(page.getByText("YOUR PAY-PER-VIEW AUDIENCE",{exact:true})).toBeVisible();
    await page.reload();
    await expect(page.getByText("YOUR PAY-PER-VIEW AUDIENCE",{exact:true})).toBeVisible();
    await page.getByRole("tab",{name:"Sponsors"}).tap();
    await button(page,"Sign Jack's Crematorium").tap();
    await page.getByRole("dialog",{name:"Submit commercial offer?"})
     .getByRole("button",{name:"Submit offer",exact:true}).tap();
    await expect(page.getByText(/Commercial agreement signed/)).toBeVisible();
    expect(await read(`SELECT offer_code FROM ppw_commercial_deals
     WHERE world_id=$1 AND promotion_id=$2 AND kind='SPONSOR' AND status='ACTIVE'`))
     .toEqual([{offer_code:"SPONSOR_LOCAL"}]);
    await visit("business-standing");
    await expect(page.locator(".ppw-business-standing-hero .ppw-business-tier-facts")).toContainText("Independent");
    const requirements=page.locator(".ppw-business-tier-rules");
    const tvRoute=requirements.locator("article").filter({has:page.getByRole("heading",{name:"Television",exact:true})});
    const liveRoute=requirements.locator("article").filter({has:page.getByRole("heading",{name:"Live events",exact:true})});
    await expect(tvRoute).toContainText("0.06 household rating or higher");
    await expect(tvRoute).toContainText(/\d+ \/ 6 qualifying weeks/);
    await expect(liveRoute).toContainText("250 in paid attendance or higher");
    await expect(liveRoute).toContainText(/\d+ \/ 6 qualifying weeks/);
    await expect(page.getByText(/requires healthy finances/)).toBeVisible();
   }
   expect(host.providerRequests).toBe(0);
   const data={rows,viewport:page.viewportSize(),providerRequests:host.providerRequests};
   await testInfo.attach("Certified business outcomes",{body:JSON.stringify(data),contentType:"application/json"});
   if(evidence)await writeFile(join(evidence,"certified-business.json"),JSON.stringify(data,null,2)+"\n");
  }finally{await host.close();}
 }finally{await db.close();}
});
