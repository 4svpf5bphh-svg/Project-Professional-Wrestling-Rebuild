import sharp from "sharp";
import {advancePlaytestWeek} from "../../src/db/manual-playtest-week.js";
import {randomUUID} from "node:crypto";
import {mkdir,readFile} from "node:fs/promises";
import {resolve} from "node:path";
import {expect,test,type Page} from "@playwright/test";
import {importFoundingGenesis} from "../../src/db/import-original-genesis.js";
import {postgresPool,withSqlClient} from "../../src/db/postgres.js";
import type {OriginalGenesisSource} from "../../src/domain/original-genesis-projection.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,rivalManagerId} from "../fixtures/milestone8-local-world.js";

const sourcePath=process.env.PPW_MPR11_GENESIS;
test.skip(!sourcePath||!process.env.PPW_M8_DATABASE_URL,"Requires an authentic original-main export and fresh disposable PostgreSQL.");
test("founding offices compete for partners and use all three guest dates",async({page,browser})=>{
 test.setTimeout(420_000);
 const source=JSON.parse(await readFile(sourcePath!,"utf8")) as OriginalGenesisSource;
 expect(source.people).toHaveLength(643);
 expect(source.promotions).toHaveLength(13);
 const worldId=source.world.id;
 const url=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const db=postgresPool(url);
 try{
  await importFoundingGenesis(db.pool,source,["promotion-009","promotion-010"],"CREATE_FRESH_FOUNDING_WORLD");
  const host=await startMilestone8Host(resolve("."),url,worldId,managerId,undefined,rivalManagerId,true);
  const context=await browser.newContext({ignoreHTTPSErrors:true,isMobile:true,hasTouch:true,viewport:{width:430,height:844}});
  try{
   type Owner={page:Page;promotionId:string;headers:Record<string,string>};
   async function session(p:Page){
    const response=await p.request.get(host.origin+"/api/session");
    expect(response.ok()).toBe(true);
    return response.json();
   }
   async function claim(p:Page,playerId:string):Promise<Owner>{
    await p.goto(host.origin+"/#/home");
    await p.getByRole("textbox",{name:"Player ID"}).fill(playerId);
    await p.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
    await p.getByRole("button",{name:"Sign in",exact:true}).click();
    await expect.poll(async()=>(await p.request.get(host.origin+"/api/session")).status()).toBe(200);
    await p.getByRole("textbox",{name:"Your manager name"}).fill(playerId===managerId?"Genesis Promoter A":"Genesis Promoter B");
    await p.getByRole("button",{name:"Enter the wrestling world"}).click();
    await expect(p.locator(".ppw-access-promotion").first()).toBeVisible();
    const joined=await session(p);
    expect(joined.overview.membership).toBe("ACTIVE");
    expect(joined.availablePromotions).toHaveLength(playerId===managerId?2:1);
    const promotionId=joined.availablePromotions[0].id;
    await p.getByRole("button",{name:"Run this promotion"}).first().click();
    const keep=p.getByRole("button",{name:/^Keep /});
    await expect(keep.or(p.getByRole("navigation",{name:"Promotion navigation"})).first()).toBeVisible();
    if(await keep.isVisible())await keep.click();
    await expect(p.getByRole("navigation",{name:"Promotion navigation"})).toBeVisible();
    const state=await session(p);
    expect(state.overview.promotion.id).toBe(promotionId);
    await p.reload();
    await expect(p.getByRole("navigation",{name:"Promotion navigation"})).toBeVisible();
    return {page:p,promotionId,headers:{origin:host.origin,"x-ppw-csrf":state.csrfToken}};
   }
   const borrower=await claim(page,managerId);
   const lender=await claim(await context.newPage(),rivalManagerId);
   async function card(owner:Owner,method:string,extra:Record<string,unknown>={}){
    const response=await owner.page.request.post(host.origin+"/api/card",{
     headers:owner.headers,data:{worldId,promotionId:owner.promotionId,method,...extra}
    });
    const result=await response.json();
    expect(response.ok(),method+" "+JSON.stringify(result)).toBe(true);
    return result;
   }
   async function change(owner:Owner,method:string,extra:Record<string,unknown>){
    const result=await card(owner,method,{requestId:randomUUID(),
     expectedRevision:(await session(owner.page)).overview.world.revision,...extra});
    expect(result.status,method+" "+JSON.stringify(result)).toBe("APPLIED");
    return result.result;
   }
   type Talent={personId:string;contractId:string;name:string;division:string;available:boolean;guest?:boolean};
   async function plan(owner:Owner,week:number,day:number){
    const planner=await card(owner,"planner");
    const home=planner.venues.find((v:{home:boolean})=>v.home)??planner.venues[0];
    const weekly=planner.weeks.find((x:{week:number})=>x.week===week).scheduled.find((x:{eventType:string})=>x.eventType==="REGULAR");
    const {draftId}=await change(owner,"planShow",{year:1,week,day,marketId:home.marketId,
     venueId:home.venueId,ticketStrategy:"STANDARD",eventType:"REGULAR",showSeriesId:weekly.seriesId});
    const roster=(await card(owner,"talent",{showId:draftId})).talent as Talent[];
    const own=roster.filter(p=>p.available&&!p.guest);
    return {draftId,own};
   }
   const competitor=({personId,contractId}:Talent)=>({personId,contractId});
   const script=(a:Talent,b:Talent)=>{
    const participants=[competitor(a),competitor(b)];
    return {matchType:"SINGLES",family:"INDIVIDUAL",participants,
     sides:participants.map((p,i)=>({sideId:i?"B":"A",participants:[p]})),
     plannedLengthMinutes:14,scriptedWinnerSide:"A",plannedFinish:"CLEAN_PIN"};
   };
   async function book(owner:Owner,showId:string,first:Talent,second:Talent,guest?:Talent){
    const segments=guest?[{slotId:"guest-promo",payload:{kind:"PROMO",actorIds:[guest.personId],targetIds:[],
     participants:[competitor(guest)],outcome:"HAPPENS",durationMinutes:5}}]:[];
    await change(owner,"save",{showId,runningOrder:guest?["guest-promo","main"]:["main"],segments,
     matches:[{slotId:"main",payload:script(first,second)}]});
    await change(owner,"ready",{showId,confirmReadyToRun:true});
   }
   async function advance(week:number){
    let published=false;
    for(let i=0;i<8;i++){
     const response=await page.request.post(host.origin+"/api/playtest-week",{
      headers:borrower.headers,data:{confirm:"ADVANCE_SHARED_WORLD",year:1,week}});
     const body=await response.json();
     if(body.status==="PUBLISHED"){published=true;break;}
     expect(body,JSON.stringify(body)).toMatchObject({status:"LIMIT_REACHED"});
    }
    expect(published).toBe(true);
    expect((await session(page)).overview.world.week).toBe(week+1);
   }
   const capture=async(p:Page,name:string)=>{
    expect(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),name).toBeLessThanOrEqual(1);
    if(process.env.PPW_M8_EVIDENCE){
     if(!name.startsWith("broadcast-"))await p.evaluate(()=>window.scrollTo({top:0,behavior:"instant"}));
     await mkdir(process.env.PPW_M8_EVIDENCE,{recursive:true});
     await p.screenshot({path:resolve(process.env.PPW_M8_EVIDENCE,name+".png"),fullPage:!name.startsWith("broadcast-")});
    }
   };
   const button=(p:Page,name:string|RegExp)=>p.getByRole("button",{name,exact:true});
   const owners=[borrower,lender];
   const guests:string[]=[];
   const measure=(name:string,from:number)=>{
    const samples=host.samples.slice(from);
    expect(samples.length).toBeGreaterThan(0);
    expect(samples.every(s=>s.status===200)).toBe(true);
    console.log(name,JSON.stringify(samples));
   };
   for(const [i,o] of owners.entries()){
    const p=o.page;
    await p.reload();
    await button(p,"Choose your Right Hand").click();
    await button(p,i?"Choose Syble":"Choose Brick").click();
    await expect(button(p,"Staff Office")).toBeVisible();
    await expect(p.locator(".ppw-favour-row").first()).toContainText(/Popularity .*In-ring/);
    await expect(p.locator(".ppw-favour").filter({hasText:"Calling in a Favour"})).toContainText("three dates over six weeks");
    await p.getByRole("button",{name:/View dossier · /}).first().click();
    await expect(p.getByRole("dialog",{name:"Wrestler dossier"})).toBeVisible();
    expect((await session(p)).overview.promotion.founding.guestId).toBeNull();
    await p.keyboard.press("Escape");
    const first=p.getByRole("button",{name:/^Call /}).first();
    await expect(first).toBeVisible();
    await capture(p,"preparation-"+p.viewportSize()!.width);
    if(!i){
     const interest=await card(o,"wrestlerDirectory",{filter:{view:"MARKET",sort:"INTEREST",limit:25}});
     const best=await card(o,"wrestlerDirectory",{filter:{view:"MARKET",sort:"OPPORTUNITIES",limit:25}});
     const blocked=(people:{interest:string}[])=>people.filter(candidate=>candidate.interest==="UNAVAILABLE").length;
     expect(blocked(interest.people)).toBeGreaterThan(blocked(best.people));
     console.log("Opening market",JSON.stringify({
      firstElevenBlocked:blocked(interest.people.slice(0,11)),explicitInterestBlocked:blocked(interest.people),
      bestOpportunitiesBlocked:blocked(best.people)
     }));
     expect(best.people.slice(0,11).every((candidate:{interest:string})=>candidate.interest!=="UNAVAILABLE")).toBe(true);
     await p.goto(host.origin+"/#/market");
     await expect(p.getByRole("button",{name:/Best opportunities/})).toBeVisible();
     await expect(p.locator(".ppw-directory-card").first()).toBeVisible();
     await capture(p,"market-"+p.viewportSize()!.width);
     await p.goto(host.origin+"/#/home");
    }
    await first.click();
    const start=host.samples.length;
    await button(p,"Sign guest").click();
    await expect(p.locator(".ppw-favour").filter({hasText:"Calling in a Favour"})).toContainText("· Signed");
    measure("Favour and Home",start);
    const guest=(await session(p)).overview.promotion.founding.guestId;
    expect(guest).toBeTruthy();guests.push(guest);
    if(!i){
     await button(p,"Open guest dossier").click();
     const tools=p.locator(".ppw-private-portrait");
     await tools.locator("summary").click();
     const input=tools.locator("input");
     // Disposable decoder fixture, never committed or used as game artwork.
     const photo=await sharp({create:{width:240,height:320,channels:3,background:"#172535"}}).png().toBuffer();
     const uploadStart=host.samples.length;
     await input.setInputFiles({name:"sample.png",mimeType:"image/png",buffer:photo});
     const custom=p.locator(".ppw-profile-portrait img[src*='portrait=image']");
     await expect(custom).toHaveJSProperty("naturalWidth",240);
     await expect(tools).toContainText("1 of 16 private portrait slots used");
     measure("Private portrait, dossier and image",uploadStart);
     const path=await custom.getAttribute("src");
     const other=await lender.page.request.get(host.origin+path);
     expect(other.status()).toBe(404);
     const altered=await p.request.get(host.origin+path!.replace(worldId,"other-world"));
     expect(altered.status()).toBe(404);
     await tools.locator("summary").click();
     await button(p,"Remove private portrait").click();
     await expect(p.getByText("Private portrait removed.")).toBeVisible();
     expect((await p.request.get(host.origin+path)).status()).toBe(404);
     await p.reload();
    }
    await button(p,"Broadcasters & sponsors").click();
    const network=p.getByRole("button",{name:/^Bid for /}).first();
    await expect(network).toBeVisible();
    await network.evaluate(node=>node.scrollIntoView({block:"center",behavior:"instant"}));
    await capture(p,"broadcast-"+p.viewportSize()!.width);
    await network.click();
    const bidStart=host.samples.length;
    await button(p,"Submit offer").click();
    await expect(p.getByText(/Sealed until Week 1/i).first()).toBeVisible();
    measure("Bid and Business",bidStart);
   }
   expect(guests[0]).not.toEqual(guests[1]);
   for(const o of owners){
    await o.page.goto(host.origin+"/#/home");
    await expect(o.page.getByText(/Broadcast · Bid pending/)).toBeVisible();
   }
   const forbidden=await lender.page.request.post(host.origin+"/api/playtest-week",{
    headers:lender.headers,data:{confirm:"ADVANCE_PREPARATION",week:1,expectedRevision:0}});
   expect(forbidden.status()).toBe(403);
   await page.goto(host.origin+"/#/home");
   await button(page,"Open Control Room").click();
   for(const label of ["Advance preparation","Open Week 1"]){
    await button(page,label).click();
    await button(page,"Confirm advance").click();
   }
   await expect(button(page,"Advance Week")).toBeVisible();
   await capture(page,"week-one-control");
   for(const o of owners){
    await o.page.goto(host.origin+"/#/home");
    await o.page.reload();
    await expect(o.page.getByRole("heading",{name:/^(TV|LIVE) SHOW DUE THIS WEEK$/})).toBeVisible();
    await capture(o.page,"week-one-home-"+o.page.viewportSize()!.width);
    await o.page.getByRole("button",{name:/Plan this week’s show/}).click();
    await expect(o.page).toHaveURL(/#\/planner/);
   }
   const query=(sql:string)=>withSqlClient(db.pool,tx=>tx.query(sql,[worldId]));
   const deals=await query("SELECT promotion_id,airing_day FROM ppw_commercial_deals WHERE world_id=$1");
   expect(deals).toHaveLength(1);
   const tv=deals[0]!;
   expect((await query("SELECT count(*)::int n FROM ppw_people WHERE world_id=$1 AND manager_only"))[0]!.n).toBe(2);
   for(let week=1;week<=6;week++){
    if(week%2)for(const [i,o] of owners.entries()){
     const day=tv.promotion_id===o.promotionId?Number(tv.airing_day):Number(tv.airing_day)%7+1;
     const {draftId,own}=await plan(o,week,day);
     const guest=own.find(t=>t.personId===guests[i]);
     expect(guest,"guest available in Week "+week).toBeTruthy();
     const opponent=own.find(t=>t.division===guest!.division&&t.personId!==guest!.personId);
     await book(o,draftId,guest!,opponent!);
    }
    expect((await session(page)).overview.world.week).toBe(week);
    await advance(week);
    if(week===1){
     await page.goto(host.origin+"/#/home");
     await page.reload();
     await expect(page.getByRole("heading",{name:"OFF WEEK"})).toBeVisible();
     await capture(page,"week-two-off-week");
     const paid=await query(`SELECT e.payload->>'mediaIncome'=d.agreed_income::text AS matched
      FROM ppw_ledger_events e JOIN ppw_commercial_deals d ON d.world_id=e.world_id
       AND d.promotion_id=e.payload->>'promotionId' AND d.start_week_index=0 AND d.kind='BROADCAST'
      WHERE e.world_id=$1 AND e.week=1 AND e.event_type='PROMOTION_RECURRING_FINANCES'`);
     expect(paid).toEqual([{matched:true}]);
    }
    const contracts=await query("SELECT status,remaining_dates FROM ppw_contracts WHERE world_id=$1 AND contract_id LIKE 'favour:%'");
    expect(contracts).toHaveLength(2);
    expect(contracts.every(c=>c.remaining_dates===3-Math.ceil(week/2))).toBeTruthy();
    if(week===6)expect(contracts.every(c=>c.status==="EXPIRED")).toBeTruthy();
   }
   const results=await query("SELECT promotion_id,week FROM ppw_completed_shows WHERE world_id=$1 AND promotion_id IN ('promotion-009','promotion-010') ORDER BY week");
   expect(results.map(r=>r.week)).toEqual([1,1,3,3,5,5]);
   // The unsuccessful founder has genuinely completed three live shows.
   // Prove an earned alternative is practical, not just a projected quote.
   const loser=owners.find(o=>o.promotionId!==tv.promotion_id)!;
   const winner=owners.find(o=>o.promotionId===tv.promotion_id)!;
   const market=await card(loser,"business");
   expect(market.foundingBroadcastRecovery).toEqual({completedShows:3});
   expect(market.weeklyMediaIncome).toBe(0);
   const alternative=market.commercialOffers.find((o:{code:string})=>
    ["BROADCAST_BUFFER","BROADCAST_FIGHTLOCAL","BROADCAST_404"].includes(o.code));
   expect(alternative,"Crowd "+market.recentAverageCrowd+"; available "+JSON.stringify(market.commercialOffers)).toBeTruthy();
   for(const o of owners){
    await o.page.goto(host.origin+"/#/home");
    await o.page.reload();
    await expect(o.page.getByRole("heading",{name:o===winner?"TV SHOW DUE THIS WEEK":"LIVE SHOW DUE THIS WEEK"})).toBeVisible();
   }
   await loser.page.goto(host.origin+"/#/industry");
   await expect(loser.page.getByRole("region",{name:"Competitive landscape"})).toContainText("Human manager");
   await capture(loser.page,"human-rival-"+loser.page.viewportSize()!.width);
   // The losing founder's off-air card has a report without an intro film.
   await loser.page.goto(host.origin+"/#/home");
   await loser.page.locator(".ppw-home-recent-show:not([data-ppw-upcoming-show])").first().click();
   await expect(loser.page.getByRole("heading",{name:"Show Results"})).toBeVisible();
   await expect(loser.page.locator(".ppw-result-entry")).toHaveCount(0);
   await loser.page.getByRole("button",{name:"Reveal next segment"}).click();
   await expect(loser.page.locator(".ppw-result-entry")).toHaveCount(1);
   await capture(loser.page,"revealed-live-results-"+loser.page.viewportSize()!.width);
   await page.goto(host.origin+"/#/news");
   await expect(page.locator(".ppw-news-edition-clock")).toHaveText("YEAR 1 · WEEK 6");
   await capture(page,"media-week-six-"+page.viewportSize()!.width);
   await page.getByLabel("Browse published editions").click();
   await page.getByRole("combobox",{name:"Week",exact:true}).selectOption("1");
   await button(page,"Open edition").click();
   await expect(page.locator(".ppw-news-edition-clock")).toHaveText("YEAR 1 · WEEK 1");
   await capture(page,"media-week-one-archive-"+page.viewportSize()!.width);
   const firstBid=await change(loser,"signCommercial",{offerCode:alternative.code});
   expect(firstBid.pending).toBe(true);
   async function regular(o:Owner,week:number,day:number){
    const {draftId,own}=await plan(o,week,day);
    const first=own.find(a=>own.some(b=>a.personId!==b.personId&&a.division===b.division))!;
    const second=own.find(b=>first.personId!==b.personId&&first.division===b.division)!;
    await book(o,draftId,first,second);
   }
   await regular(winner,7,Number(tv.airing_day));
   await regular(loser,7,Number(tv.airing_day)%7+1);
   // The signed operator has a 40-request window. Settle these two intervening
   // weeks through the same World Lock service in disposable PostgreSQL, then
   // use the signed operator again for the first broadcast after recovery.
   async function settleRecoveryWeek(week:7|8){
    for(let i=0;i<8;i++){
     const result=await advancePlaytestWeek(db.pool,worldId,1,week);
     if(result.status==="PUBLISHED"){
      expect((await session(page)).overview.world.week).toBe(week+1);
      return;
     }
     expect(result.status,JSON.stringify(result.blockers)).toBe("LIMIT_REACHED");
    }
    throw Error("Recovery week "+week+" did not publish");
   }
   await settleRecoveryWeek(7);
   const replacement=(await query("SELECT promotion_id,airing_day,offer_code,start_week_index,agreed_income FROM ppw_commercial_deals WHERE world_id=$1 AND start_week_index=7")).find(d=>d.promotion_id===loser.promotionId);
   expect(replacement?.offer_code).toBe(alternative.code);
   await settleRecoveryWeek(8);
   const incoming=await query(`SELECT d.promotion_id,e.payload->>'mediaIncome'=d.agreed_income::text AS matched
    FROM ppw_ledger_events e JOIN ppw_commercial_deals d ON d.world_id=e.world_id
     AND d.promotion_id=e.payload->>'promotionId' AND d.start_week_index=7 AND d.kind='BROADCAST'
    WHERE e.world_id=$1 AND e.year=1 AND e.week=8 AND e.event_type='PROMOTION_RECURRING_FINANCES'`);
   expect(incoming.some(r=>r.promotion_id===loser.promotionId&&r.matched===true)).toBe(true);
   await regular(winner,9,Number(tv.airing_day));
   await regular(loser,9,Number(replacement!.airing_day));
   await advance(9);
   const firstTv=(await query("SELECT promotion_id,audience_format,tv_household_rating FROM ppw_show_economics WHERE world_id=$1 AND year=1 AND week=9")).find(e=>e.promotion_id===loser.promotionId);
   expect(firstTv?.audience_format).toBe("TV");
   expect(Number(firstTv?.tv_household_rating)).toBeGreaterThan(0);
   expect(host.providerRequests).toBe(0);
   console.log("Preparation advances",JSON.stringify(host.samples.filter(s=>s.path==="/api/playtest-week"&&s.status===200).slice(0,2)));
  }finally{await context.close();await host.close();}
 }finally{await db.close();}
});
