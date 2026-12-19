import {revealOwnedEntry} from "../fixtures/reveal-results.js";
import {ratingsChallengePreview} from "../../src/domain/ratings-challenge.js";
import {advancePlaytestWeek} from "../../src/db/manual-playtest-week.js";
import {randomUUID} from "node:crypto";
import {mkdir,readFile} from "node:fs/promises";
import {resolve} from "node:path";
import {bookingHistoryState} from "../../src/web/host-navigation.js";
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
    expect(response.ok(),"Session returned "+response.status()).toBe(true);
    return response.json();
   }
   async function claim(p:Page,playerId:string):Promise<Owner>{
    await p.goto(host.origin+"/#/home");
    if(playerId===managerId){
     await expect(p.getByRole("heading",{name:"Manager access",exact:true})).toBeVisible();
     await expect(p.locator(".ppw-login-logo")).toHaveAttribute("src","/branding/arena-pulse/launch-logo.svg");
     await capture(p,"opening-login");
    }
    await p.getByRole("textbox",{name:"Player ID"}).fill(playerId);
    await p.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
    await p.getByRole("button",{name:"Sign in",exact:true}).click();
    await expect.poll(async()=>(await p.request.get(host.origin+"/api/session")).status()).toBe(200);
    await expect(p.getByRole("heading",{name:"Set your manager name",exact:true})).toBeVisible();
    await p.getByRole("textbox",{name:"Your manager name"}).fill(playerId===managerId?"Genesis Promoter A":"Genesis Promoter B");
    await p.getByRole("button",{name:"Enter the wrestling world"}).click();
    await expect(p.getByRole("heading",{name:"Choose your promotion",exact:true})).toBeVisible();
    await expect(p.locator(".ppw-access-promotion").first()).toBeVisible();
    const joined=await session(p);
    expect(joined.overview.membership).toBe("ACTIVE");
    expect(joined.availablePromotions).toHaveLength(playerId===managerId?2:1);
    const promotionId=joined.availablePromotions[0].id;
    const promotion=p.locator(".ppw-access-promotion").first();
    await expect(promotion.locator(".ppw-access-margin")).toHaveCount(0);
    await expect(promotion).not.toContainText("Weekly margin unavailable");
    if(playerId===managerId){
     await promotion.getByText("Use a different promotion name").click();
     await promotion.getByLabel("Promotion name").fill("Next Level Entertainment");
     await capture(p,"opening-promotion-name");
    }
    await promotion.getByRole("button",{name:"Run this promotion"}).click();
    await expect(p.getByRole("navigation",{name:"Promotion navigation"})).toBeVisible();
    const state=await session(p);
    expect(state.overview.promotion.id).toBe(promotionId);
    if(playerId===managerId)expect(state.overview.promotion.name).toBe("Next Level Entertainment");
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
   const overview=(owner:Owner)=>card(owner,"overview");
   async function change(owner:Owner,method:string,extra:Record<string,unknown>){
    const result=await card(owner,method,{requestId:randomUUID(),
     expectedRevision:(await overview(owner)).world.revision,...extra});
    expect(result.status,method+" "+JSON.stringify(result)).toBe("APPLIED");
    return result.result;
   }
   await change(borrower,"setBoardMandate",{objective:"AUDIENCE"});
   await change(lender,"setBoardMandate",{objective:"OPERATING_SURPLUS"});
   for(const [index,o] of [borrower,lender].entries()){
    expect((await card(o,"business")).board).toMatchObject({
     objective:index?"OPERATING_SURPLUS":"AUDIENCE",qualifiedWeeks:0,
    });
   }
   type Talent={personId:string;contractId:string;name:string;division:string;available:boolean;guest?:boolean;reason?:string};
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
    expect((await overview(borrower)).world.week).toBe(week+1);
   }
   async function capture(p:Page,name:string){
    expect(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),name).toBeLessThanOrEqual(1);
    if(process.env.PPW_M8_EVIDENCE){
     if(!name.startsWith("broadcast-"))await p.evaluate(()=>window.scrollTo({top:0,behavior:"instant"}));
     await mkdir(process.env.PPW_M8_EVIDENCE,{recursive:true});
     await p.screenshot({path:resolve(process.env.PPW_M8_EVIDENCE,name+".png"),fullPage:! /^(broadcast-|opening-night-|mentor-)/.test(name)});
    }
   }
   const button=(p:Page,name:string|RegExp)=>p.getByRole("button",{name,exact:true});
   const mentor=(p:Page)=>p.locator(".ppw-mentor-dialog[open]");
   async function briefing(p:Page,title:string,character:"brick"|"syble",choice="Continue"){
    const dialog=mentor(p);
    await expect(dialog.getByRole("heading",{name:title,exact:true})).toBeVisible();
    await expect(dialog.locator("img")).toHaveAttribute("src","/branding/arena-pulse/right-hand-"+character+".webp");
    await expect(dialog.getByRole("button",{name:"Continue"})).toBeFocused();
    for(const width of [320,390,430]){
     await p.setViewportSize({width,height:844});
     expect(await dialog.evaluate(node=>node.scrollWidth<=node.clientWidth+1)).toBeTruthy();
     if(title==="Opening preparation"||title==="Broadcast deals"||title==="Sponsorship")
      await capture(p,"mentor-"+title.toLowerCase().replaceAll(" ","-")+"-"+character+"-"+width);
    }
    if(choice==="Escape")await p.keyboard.press("Escape");
    else await dialog.getByRole("button",{name:choice,exact:true}).click();
    await expect(dialog).toHaveCount(0);
   }

   const owners=[borrower,lender];
   const guests:string[]=[];
   const offered:{id:string;name:string}[]=[];
   const measure=(name:string,from:number)=>{
    const samples=host.samples.slice(from);
    expect(samples.length).toBeGreaterThan(0);
    expect(samples.every(s=>s.status===200)).toBe(true);
    console.log(name,JSON.stringify(samples));
   };
   for(const [i,o] of owners.entries()){
    const p=o.page;
    await p.reload();
    await expect(button(p,"Staff Office")).toHaveCount(0);
    await expect(button(p,"Choose your Right Hand")).toBeVisible();
    if(!i)await capture(p,"opening-choose-right-hand");
    await button(p,"Choose your Right Hand").click();
    await button(p,i?"Choose Syble":"Choose Brick").click();
    await briefing(p,"Opening preparation",i?"syble":"brick",i?"Escape":"Don’t show again");
    await expect(button(p,"Staff Office")).toBeVisible();
    const advice=p.getByRole("region",{name:"Right Hand preparation briefing"});
    await expect(advice.getByRole("heading",{name:i?"Syble":"Brick"})).toBeVisible();
    await expect(advice.locator("img")).toHaveJSProperty("complete",true);
    expect(await advice.locator("img").evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBeGreaterThan(0);
    await expect(p.locator(".ppw-favour-row").first()).toContainText(/Popularity .*In-ring/);
    const favour=p.locator(".ppw-favour").filter({hasText:"Calling in a Favour"});
    await expect(favour).toContainText("three dates over ten competitive weeks");
    await expect(favour).toContainText("Home commitments come first");
    await expect(favour.locator(".ppw-favour-row")).toHaveCount(4);
    offered.push(...(await session(p)).overview.promotion.founding.guests);
    await expect(favour).toContainText(/maximum.*normal appearance rate/);
    await p.getByRole("button",{name:/View dossier · /}).first().click();
    await expect(p.getByRole("dialog",{name:"Wrestler dossier"})).toBeVisible();
    expect((await session(p)).overview.promotion.founding.guestId).toBeNull();
    await p.keyboard.press("Escape");
    const first=p.getByRole("button",{name:/^Call /}).first();
    await expect(first).toBeVisible();
    for(const width of [320,390,430]){
     await p.setViewportSize({width,height:844});
     await capture(p,"preparation-"+i+"-"+width);
    }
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
     await briefing(p,"Talent Market","brick","Escape");
     await expect(p.getByRole("button",{name:/Best opportunities/})).toBeVisible();
     await expect(p.locator(".ppw-directory-card").first()).toBeVisible();
     await capture(p,"market-"+p.viewportSize()!.width);
     await p.goto(host.origin+"/#/home");
    }
    await first.click();
    await expect(p.getByRole("dialog")).toContainText(/maximum.*Weeks 1–10/);
    const start=host.samples.length;
    await button(p,"Sign guest").click();
    await expect(p.locator(".ppw-favour").filter({hasText:"Calling in a Favour"})).toContainText("· Signed");
    measure("Favour and Home",start);
    const guest=(await session(p)).overview.promotion.founding.guestId;
    expect(guest).toBeTruthy();guests.push(guest);
    if(!i){
     await button(p,"Open guest dossier").click();
     await expect(p.locator(".ppw-profile-portrait img").first()).toBeVisible();
     await expect(p.locator(".ppw-private-portrait")).toHaveCount(0);
     for(const width of [320,390,430,1100]){
      await p.setViewportSize({width,height:844});
      await capture(p,"authentic-guest-dossier-"+width);
     }
     await p.reload();
    }
    await button(p,"Broadcasters & sponsors").click();
    await briefing(p,"Broadcast deals",i?"syble":"brick");
    if(!i){
     await p.getByRole("tab",{name:"Sponsors"}).click();
     await briefing(p,"Sponsorship","brick","Don’t show again");
     await p.getByRole("tab",{name:"Networks & streaming"}).click();
    }
    const network=p.getByRole("button",{name:/^Bid for /}).first();
    await expect(network).toBeVisible();
    await network.evaluate(node=>node.scrollIntoView({block:"center",behavior:"instant"}));
    await capture(p,"broadcast-"+p.viewportSize()!.width);
    await network.click();
    const bidStart=host.samples.length;
    await button(p,"Submit offer").click();
    await expect(p.getByText(/Sealed until Week 1/i).first()).toBeVisible();
    // MPR11.9: the desk says how a contested partner decides.
    await expect(p.locator(".ppw-commercial-tiebreak").first()).toContainText("never by who bid first");
    measure("Bid and Business",bidStart);
   }
   expect(guests[0]).not.toEqual(guests[1]);
   const crown=lender.page;
   await crown.goto(host.origin+"/#/market");
   await briefing(crown,"Talent Market","syble");
   await crown.getByLabel("Search wrestlers").fill("Tommaso Ciampa");
   await button(crown,"Search").click();
   const ciampa=crown.locator(".ppw-directory-card").filter({hasText:"Tommaso Ciampa"});
   await ciampa.getByRole("button",{name:"Make contract offer"}).click();
   await crown.getByRole("button",{name:/^Mid term/}).click();
   await expect(crown.getByText(/Starts Year 1 Week 1 if accepted/)).toBeVisible();
   await expect(crown.getByRole("button",{name:/Mid term.*26 weeks.*20 dates/})).toHaveAttribute("aria-pressed","true");
   await capture(crown,"preparation-ciampa-offer");
   await button(crown,"Submit offer").click();
   await expect(crown.getByText(/Offer sent\. It stays private/)).toBeVisible();
   const ciampaOffer=(await card(lender,"contracts")).offers.find((o:{person_name:string})=>o.person_name==="Tommaso Ciampa");
   expect(ciampaOffer.terms).toMatchObject({startWeekIndex:0,termWeeks:26,dateEntitlement:20});
   expect((await card(borrower,"contracts")).offers).toHaveLength(0);
   await change(borrower,"submitContractOffer",{personId:ciampaOffer.person_id,
    terms:{...ciampaOffer.terms,dateEntitlement:18}});
   expect((await card(lender,"contracts")).offers).toHaveLength(1);
   await expect(ciampa).toBeVisible();

   const challenge={kind:"INVITE",opponentId:borrower.promotionId,metric:"CROWD",
    preview:ratingsChallengePreview("Crown Pro","Next Level Entertainment","CROWD",0)};
   await crown.goto(host.origin+"/#/ratings-war");
   await briefing(crown,"Standing & Ratings","syble");
   await button(crown,"Open challenges").click();
   await expect(crown.getByText("Promoter challenges open in competitive Week 1, when preparation closes.")).toBeVisible();
   await expect(button(crown,"Preview invitation")).toHaveCount(0);
   const closed=await crown.request.post(host.origin+"/api/card",{
    headers:lender.headers,data:{worldId,promotionId:lender.promotionId,method:"changeRatingsChallenge",
     requestId:randomUUID(),expectedRevision:(await overview(lender)).world.revision,action:challenge}});
   expect(closed.status()).toBe(400);
   expect((await closed.json()).code).toBe("CHALLENGE_PREPARATION");

   await crown.goto(host.origin+"/#/industry");
   await briefing(crown,"Wrestling World","syble");
   await expect(crown.getByText("Apex Alliance",{exact:true}).first()).toBeVisible();
   await button(crown,"Promoter Relations").click();
   const relations=crown.getByRole("dialog",{name:"Promoter Relations"});
   await briefing(crown,"Promoter Relations","syble","Don’t show again");
   const relationsHelp=relations.getByRole("button",{name:"Right Hand help",exact:true});
   await relationsHelp.tap();
   await expect(mentor(crown)).toBeVisible();
   await crown.keyboard.press("Escape");
   await expect(relationsHelp).toBeFocused();
   await relations.getByRole("button",{name:"Media plays",exact:true}).click();
   await relations.getByRole("button",{name:"Public angle · Choose"}).click();
   await crown.getByRole("dialog",{name:"Public angle",exact:true}).getByRole("button",{name:"Set out your ambition"}).click();
   await expect(relations.getByText(/Judge us by what happens in the ring/)).toBeVisible();
   for(const width of [320,390,430,1100]){
    await crown.setViewportSize({width,height:844});
    expect(await relations.evaluate(node=>node.scrollWidth<=node.clientWidth+1)).toBe(true);
    await capture(crown,"preparation-media-play-"+width);
   }
   await relations.getByRole("button",{name:"Publish statement"}).click();
   await expect(relations.getByText("Statement published.",{exact:true})).toBeVisible();
   expect((await card(lender,"strategicMedia")).press.used).toBe(true);
   await button(crown,"Promoters").click();
   const apex=relations.locator(".ppw-relations-promoter-row").filter({hasText:"Apex Alliance"});
   await expect(apex.locator("img")).toHaveAttribute("src","/branding/promoters/marcus-kane-portrait.webp");
   await apex.getByRole("button",{name:"Dossier"}).click();
   const dossier=crown.getByRole("dialog",{name:/Kane · Promoter dossier/});
   await expect(dossier.locator("img")).toBeVisible();
   for(const width of [320,390,430]){
    await crown.setViewportSize({width,height:844});
    const close=dossier.getByRole("button",{name:"Close"});
    await expect(close).toBeInViewport();
    expect(await close.evaluate(node=>getComputedStyle(node).whiteSpace)).toBe("nowrap");
    await capture(crown,"apex-dossier-"+width);
   }
   await dossier.getByRole("button",{name:"Close"}).click();
   await expect(apex.getByRole("button",{name:"Dossier"})).toBeFocused();
   await relations.getByRole("button",{name:"Close"}).click();
   for(const [i,o] of owners.entries()){
    const p=o.page;
    await p.goto(host.origin+"/#/settings");
    await briefing(p,"Game Settings",i?"syble":"brick");
    const setting=p.getByRole("checkbox",{name:"Automatic Right Hand briefings"});
    const stored=await overview(o);
    expect(stored.rightHandGuidance.seen.preparation).toBe(i?"read":"dismissed");
    expect(stored.rightHandGuidance.seen.sponsor).toBe(i?undefined:"dismissed");
    await setting.uncheck();
    await expect(setting).toBeEnabled();
    if(!i){
     await p.goto(host.origin+"/#/roster");
     const help=p.getByRole("button",{name:"Right Hand help",exact:true});
     await expect(p.getByRole("region",{name:"Roster availability on this page"})).toBeVisible();
     await expect(mentor(p)).toHaveCount(0);
     await help.click();
     await expect(mentor(p).getByRole("heading",{name:"Roster"})).toBeVisible();
     await p.keyboard.press("Escape");
     await expect(help).toBeFocused();
     await p.goto(host.origin+"/#/settings");
     await setting.check();
     await expect(setting).toBeEnabled();
     await p.goto(host.origin+"/#/roster");
     await briefing(p,"Roster","brick");
     await p.goto(host.origin+"/#/settings");
     await setting.uncheck();
     await expect(setting).toBeEnabled();
     const fresh=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:844}});
     try{
      const device=await fresh.newPage();await device.goto(host.origin+"/#/home");
      await device.getByRole("textbox",{name:"Player ID"}).fill(managerId);
      await device.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
      await device.getByRole("button",{name:"Sign in",exact:true}).click();
      await expect(device.getByRole("navigation",{name:"Promotion navigation"})).toBeVisible();
      const updated=await session(device);
      expect(updated.overview.rightHandGuidance).toMatchObject({enabled:false,seen:{preparation:"dismissed",sponsor:"dismissed",roster:"read"}});
      await expect(mentor(device)).toHaveCount(0);
     }finally{await fresh.close();}
    }
   }
   for(const o of owners){
    await o.page.goto(host.origin+"/#/home");
    await expect(o.page.getByText(/Broadcast · Bid pending/)).toBeVisible();
   }
   const forbidden=await lender.page.request.post(host.origin+"/api/playtest-week",{
    headers:lender.headers,data:{confirm:"ADVANCE_PREPARATION",week:1,expectedRevision:0}});
   expect(forbidden.status()).toBe(403);
   await page.goto(host.origin+"/#/home");
   await button(page,"Open Control Room").click();
   await button(page,"Open Week 1").click();
   await page.getByRole("dialog",{name:"Open Week 1?"}).getByRole("button",{name:"Open Week 1"}).click();
   await expect(button(page,"Advance Week")).toBeVisible();
   const settled=(await card(lender,"contracts")).resolvedOffers.find((o:{name:string})=>o.name==="Tommaso Ciampa");
   expect(settled.status).toBe("ACCEPTED");
   expect((await card(lender,"contracts")).roster.find((o:{name:string})=>o.name==="Tommaso Ciampa"))
    .toMatchObject({startWeekIndex:0,expiresWeekIndex:25,remainingDates:20});
   const invitation=await change(lender,"changeRatingsChallenge",{action:challenge});
   expect(invitation.status).toBe("INVITED");
   const sent=await card(borrower,"ratingsChallenges");
   expect(sent.rows).toEqual(expect.arrayContaining([expect.objectContaining({id:invitation.id,startWeek:2,endWeek:5})]));
   const accepted=await change(borrower,"changeRatingsChallenge",{action:{kind:"ACCEPT",challengeId:invitation.id,preview:challenge.preview}});
   expect(accepted.status).toBe("ACTIVE");
   await capture(page,"week-one-control");
   for(const o of owners){
    await o.page.goto(host.origin+"/#/home");
    await o.page.reload();
    const opening=o.page.getByRole("dialog",{name:"Opening Night"});
    await expect(opening).toBeVisible();
    await expect(opening.getByText(/YEAR 1 · WEEK 1/)).toBeVisible();
    const primary=opening.getByRole("button",{name:"Plan your opening show"});
    await expect(primary).toBeVisible();
    await expect(primary).toHaveCSS("color","rgb(32, 26, 22)");
    for(const width of [320,390,430]){
     await o.page.setViewportSize({width,height:844});
     expect(await opening.evaluate(node=>node.scrollWidth<=node.clientWidth+1)).toBe(true);
     await capture(o.page,"opening-night-"+o.promotionId+"-"+width);
    }
    expect(await opening.locator(".ppw-opening-outcomes details[open]").count()).toBe(4);
    await opening.getByRole("heading",{name:"Your sealed bids"}).evaluate(node=>node.scrollIntoView({block:"start"}));
    await capture(o.page,"opening-night-outcomes-"+o.promotionId);
    await opening.getByRole("button",{name:"Close"}).click();
    await expect(o.page.getByRole("button",{name:"View Opening Night"})).toBeFocused();
    await o.page.reload();
    await expect(opening).not.toBeVisible();
    await o.page.getByRole("button",{name:"View Opening Night"}).click();
    await expect(opening).toBeVisible();
    await opening.getByRole("button",{name:"Close"}).click();
    await expect(o.page.getByRole("heading",{name:/^(TV|LIVE) SHOW DUE THIS WEEK$/})).toBeVisible();
    await capture(o.page,"week-one-home-"+o.page.viewportSize()!.width);
    await o.page.getByRole("button",{name:/Plan this week’s show/}).click();
    await expect(o.page).toHaveURL(/#\/planner/);
   }
   const query=(sql:string)=>withSqlClient(db.pool,tx=>tx.query(sql,[worldId]));
   await page.goto(host.origin+"/#/news");
   await expect(page.getByRole("heading",{name:"Opening Night · Year 1, Week 1"})).toBeVisible();
   await expect(page.getByRole("heading",{name:/Tommaso Ciampa signs with/})).toHaveCount(1);
   await expect(page.getByText(/Tommaso Ciampa signed non-exclusive agreements with/)).toBeVisible();
   const ciampaDeals=await query(`SELECT c.date_entitlement,c.family FROM ppw_contracts c JOIN ppw_people n USING(world_id,person_id)
    WHERE c.world_id=$1 AND n.name='Tommaso Ciampa' AND c.contract_id LIKE 'offer:%' ORDER BY c.date_entitlement`);
   expect(ciampaDeals).toEqual([18,20].map(date_entitlement=>({date_entitlement,family:"LIMITED_NON_EXCLUSIVE"})));
   expect((await card(lender,"strategicMedia")).press.used).toBe(false);
   for(const width of [320,390,430]){
    await page.setViewportSize({width,height:844});
    await capture(page,"opening-night-wire-"+width);
   }
   const deals=await query("SELECT promotion_id,airing_day FROM ppw_commercial_deals WHERE world_id=$1 AND source<>'AI' AND kind='BROADCAST'");
   expect(deals).toHaveLength(1);
   const preparedAi=await query("SELECT kind,offer_code,start_week_index FROM ppw_commercial_deals WHERE world_id=$1 AND source='AI' ORDER BY kind");
   expect(preparedAi).toEqual([
    {kind:"BROADCAST",offer_code:"BROADCAST_ARCHIVE",start_week_index:0},
    {kind:"SPONSOR",offer_code:"SPONSOR_PARTNER",start_week_index:0},
   ]);
   const tv=deals[0]!;
   expect((await query("SELECT count(*)::int n FROM ppw_people WHERE world_id=$1 AND manager_only"))[0]!.n).toBe(2);
   for(let week=1;week<=6;week++){
    if(week%2)for(const [i,o] of owners.entries()){
     const day=tv.promotion_id===o.promotionId?Number(tv.airing_day):Number(tv.airing_day)%7+1;
     const {draftId,own}=await plan(o,week,day);
     if(week===1&&i===0){
      const pending="premium-home-schedule-test";
      const star=own.find(t=>t.personId===guests[0])!;
      // A pre-existing confirmed home card can be present before the
      // founding player opens the picker. Release this test fixture before
      // publishing so the authentic AI continues to build its own shows.
      await withSqlClient(db.pool,async tx=>{
       await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,show_day,venue_id,
        lock_ready_by_player_id,lock_ready_fingerprint)
        SELECT $1,$2,'promotion-002',1,1,'DRAFT',$3,d.venue_id,$4,repeat('a',64)
         FROM ppw_booking_drafts d WHERE d.world_id=$1 AND d.draft_id=$5`,
        [worldId,pending,day,managerId,draftId]);
       await tx.query(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
        VALUES($1,$2,'home',0,'SEGMENT',$3::jsonb)`,
        [worldId,pending,JSON.stringify({kind:"PROMO",participants:[{personId:star.personId,contractId:"contract-000159"}]})]);
      });
      try{
       const blocked=(await card(o,"talent",{showId:draftId})).talent.find((t:Talent)=>t.personId===star.personId);
       expect(blocked).toMatchObject({available:false,reason:"FOUNDING_GUEST_CONFLICT"});
       const opponent=own.find(t=>t.division===star.division&&t.personId!==star.personId)!;
       const reject=await o.page.request.post(host.origin+"/api/card",{
        headers:o.headers,data:{worldId,promotionId:o.promotionId,method:"save",showId:draftId,
         requestId:randomUUID(),expectedRevision:(await overview(o)).world.revision,
         runningOrder:["main"],matches:[{slotId:"main",payload:script(star,opponent)}],segments:[]}});
       expect(reject.status()).toBe(400);
       expect(await reject.json()).toEqual({error:"Request rejected",code:"GUEST_SCHEDULE"});
      }finally{
       await withSqlClient(db.pool,tx=>tx.query(
        "DELETE FROM ppw_booking_drafts WHERE world_id=$1 AND draft_id=$2",[worldId,pending]));
      }
      expect((await card(o,"talent",{showId:draftId})).talent.find((t:Talent)=>t.personId===star.personId).available).toBe(true);
      await o.page.evaluate(state=>history.pushState(state,"","#/card"),bookingHistoryState(worldId,o.promotionId,draftId));
      await o.page.reload();
      await expect(o.page.locator(".ppw-card-show-identity")).toBeVisible();
      for(const width of [320,390,430]){
       await o.page.setViewportSize({width,height:844});
       await capture(o.page,"booking-recovered-"+width);
      }
     }
     const first=week===3?own.find(t=>!guests.includes(t.personId)):own.find(t=>t.personId===guests[i]);
     expect(first,"eligible selection in Week "+week).toBeTruthy();
     const opponent=own.find(t=>t.division===first!.division&&t.personId!==first!.personId&&!guests.includes(t.personId));
     await book(o,draftId,first!,opponent!);
    }
    expect((await overview(borrower)).world.week).toBe(week);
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
     expect(paid).toEqual([{matched:true},{matched:true}]);
     const formats=await query(`SELECT e.promotion_id,e.audience_format,e.tv_household_rating,
      e.attendance,e.gate_revenue FROM ppw_show_economics e WHERE world_id=$1 AND year=1 AND week=1
       AND e.promotion_id IN ('promotion-009','promotion-010') ORDER BY e.promotion_id`);
     expect(formats).toHaveLength(2);
     for(const event of formats){
      expect(event.audience_format).toBe(event.promotion_id===tv.promotion_id?"TV":null);
      expect(Number(event.attendance)).toBeGreaterThan(0);
      expect(Number(event.gate_revenue)).toBeGreaterThan(0);
      if(event.promotion_id!==tv.promotion_id)expect(event.tv_household_rating).toBeNull();
     }
     const articles=await query(`SELECT story_key FROM ppw_world_news_items
      WHERE world_id=$1 AND year=1 AND week=1 AND title LIKE 'Tommaso Ciampa signs with%'`);
     expect(articles).toHaveLength(1);
    }
    const contracts=await query("SELECT status,remaining_dates FROM ppw_contracts WHERE world_id=$1 AND contract_id LIKE 'favour:%'");
    expect(contracts).toHaveLength(2);
    expect(contracts.every(c=>c.remaining_dates===(week<5?2:1)&&c.status==="SIGNED")).toBeTruthy();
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
   await revealOwnedEntry(loser.page);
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
   async function settleRecoveryWeek(week:number){
    for(let i=0;i<8;i++){
     const result=await advancePlaytestWeek(db.pool,worldId,1,week);
     if(result.status==="PUBLISHED"){
      expect((await overview(borrower)).world.week).toBe(week+1);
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
   for(const [i,o] of owners.entries()){
    const {draftId,own}=await plan(o,9,o===winner?Number(tv.airing_day):Number(replacement!.airing_day));
    const guest=own.find(t=>t.personId===guests[i]);
    expect(guest,"third date available in Week 9").toBeTruthy();
    const opponent=own.find(t=>t.division===guest!.division&&t.personId!==guest!.personId);
    await book(o,draftId,guest!,opponent!);
   }
   await advance(9);
   const firstTv=(await query("SELECT promotion_id,audience_format,tv_household_rating FROM ppw_show_economics WHERE world_id=$1 AND year=1 AND week=9")).find(e=>e.promotion_id===loser.promotionId);
   expect(firstTv?.audience_format).toBe("TV");
   expect(Number(firstTv?.tv_household_rating)).toBeGreaterThan(0);
   const balances=()=>query("SELECT status,remaining_dates FROM ppw_contracts WHERE world_id=$1 AND contract_id LIKE 'favour:%'");
   expect(await balances()).toEqual([{status:"SIGNED",remaining_dates:0},{status:"SIGNED",remaining_dates:0}]);
   await settleRecoveryWeek(10);
   expect(await balances()).toEqual([{status:"EXPIRED",remaining_dates:0},{status:"EXPIRED",remaining_dates:0}]);
   for(const o of owners){
    await o.page.goto(host.origin+"/#/home");
    await o.page.reload();
    const agreement=o.page.getByRole("region",{name:"Right Hand guest agreement"});
    await expect(agreement).toContainText("Agreement expired after Week 10. All three dates used.");
    for(const width of [320,390,430]){
     await o.page.setViewportSize({width,height:844});
     await capture(o.page,"guest-expired-"+o.promotionId+"-"+width);
    }
   }
   const receipts=await query(`SELECT d.week,c.person_id,c.founding_home_contract_id,h.family,h.status
    FROM ppw_show_resolutions r JOIN ppw_booking_drafts d ON (r.world_id,r.show_id)=(d.world_id,d.draft_id)
    JOIN ppw_contracts c ON (c.world_id,c.promotion_id)=(d.world_id,d.promotion_id)
     AND c.founding_home_contract_id IS NOT NULL AND r.appearance_person_ids ? c.person_id
    JOIN ppw_contracts h ON (h.world_id,h.contract_id)=(c.world_id,c.founding_home_contract_id)
    WHERE r.world_id=$1 ORDER BY d.week,c.person_id`);
   expect(receipts.map(r=>r.week)).toEqual([1,1,5,5,9,9]);
   expect(receipts.every(r=>r.family==="EXCLUSIVE"&&r.status==="SIGNED")).toBe(true);
   const paid=await query(`SELECT d.week,d.promotion_id,count(e.event_id)::int AS receipts,
    min((e.payload->>'amount')::bigint)=totals.fees AS exact
    FROM ppw_show_resolutions r JOIN ppw_booking_drafts d ON (r.world_id,r.show_id)=(d.world_id,d.draft_id)
    JOIN LATERAL (SELECT sum(c.appearance_fee) AS fees FROM ppw_contracts c
     WHERE c.world_id=d.world_id AND c.promotion_id=d.promotion_id AND r.appearance_person_ids ? c.person_id) totals ON true
    LEFT JOIN ppw_ledger_events e ON e.world_id=d.world_id AND e.event_type='CONTRACT_APPEARANCE_FEES'
     AND e.payload->>'showId'=d.draft_id AND e.payload->>'promotionId'=d.promotion_id
    WHERE r.world_id=$1 AND d.promotion_id IN ('promotion-009','promotion-010')
     AND r.appearance_person_ids ?| ARRAY['person-0175','person-0337']
    GROUP BY d.week,d.promotion_id,totals.fees ORDER BY d.week,d.promotion_id`);
   expect(paid).toHaveLength(6);
   expect(paid.every(r=>r.receipts===1&&r.exact===true)).toBe(true);
   const homeDates=await query(`SELECT d.week,d.show_day,r.appearance_person_ids FROM ppw_show_resolutions r
    JOIN ppw_booking_drafts d ON (r.world_id,r.show_id)=(d.world_id,d.draft_id)
    WHERE r.world_id=$1 AND d.promotion_id NOT IN ('promotion-009','promotion-010')`);
   const opportunity=offered.map(g=>({name:g.name,open:[1,3,5,7,9].map(week=>({week,
    days:[1,2,3,4,5,6,7].filter(day=>homeDates.every(r=>
     !(r.appearance_person_ids as string[]).includes(g.id)||Math.abs((Number(r.week)-week)*7+Number(r.show_day)-day)>1))
   }))}));
   expect(opportunity).toHaveLength(8);
   expect(opportunity.every(g=>g.open[0]!.days.length>0&&g.open.filter(w=>w.days.length>0).length>=3)).toBe(true);
   console.log("Home calendar opportunities",JSON.stringify(opportunity));
   console.log("Premium guest dates",JSON.stringify(receipts));
   expect(host.providerRequests).toBe(0);
   console.log("Preparation advances",JSON.stringify(host.samples.filter(s=>s.path==="/api/playtest-week"&&s.status===200).slice(0,2)));
  }finally{await context.close();await host.close();}
 }finally{await db.close();}
});
