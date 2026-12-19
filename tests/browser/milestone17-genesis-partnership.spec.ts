import {randomUUID} from "node:crypto";
import {mkdir,readFile} from "node:fs/promises";
import {resolve} from "node:path";
import {expect,test,type Page} from "@playwright/test";
import {importOriginalGenesis} from "../../src/db/import-original-genesis.js";
import {postgresPool,withSqlClient} from "../../src/db/postgres.js";
import type {OriginalGenesisSource} from "../../src/domain/original-genesis-projection.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,rivalManagerId} from "../fixtures/milestone8-local-world.js";

const sourcePath=process.env.PPW_PC0_GENESIS;
test.skip(!sourcePath||!process.env.PPW_M8_DATABASE_URL,"Requires an authentic original-main export and fresh disposable PostgreSQL.");
test("claimed Genesis promotions can loan, book and certify together",async({page,browser})=>{
 const source=JSON.parse(await readFile(sourcePath!,"utf8")) as OriginalGenesisSource;
 expect(source.people).toHaveLength(643);
 expect(source.promotions).toHaveLength(13);
 const worldId=source.world.id;
 const url=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const db=postgresPool(url);
 try{
  await importOriginalGenesis(db.pool,source);
  const host=await startMilestone8Host(resolve("."),url,worldId);
  const context=await browser.newContext({ignoreHTTPSErrors:true,isMobile:true,hasTouch:true,viewport:{width:390,height:844}});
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
    const signed=await session(p);
    expect(signed.overview?.membership).toBe("NONE");
    async function onboarding(route:string,state:Awaited<ReturnType<typeof session>>,extra:Record<string,unknown>={}){
     const result=await p.request.post(host.origin+route,{
      headers:{origin:host.origin,"x-ppw-csrf":state.csrfToken},
      data:{requestId:randomUUID(),expectedRevision:state.overview.world.revision,...extra}
     });
     expect(result.ok()).toBe(true);
     expect(await result.json()).toMatchObject({status:"APPLIED"});
    }
    await onboarding("/api/join",signed);
    const joined=await session(p);
    console.log("Picker sample",JSON.stringify(host.samples.at(-1)));
    await p.reload();
    await p.getByRole("textbox",{name:"Your manager name"}).fill(playerId===managerId?"Genesis Promoter A":"Genesis Promoter B");
    await p.getByRole("button",{name:"Enter the wrestling world"}).click();
    await expect(p.locator(".ppw-access-promotion").first()).toBeVisible();
    if(playerId===managerId){
     const companies=joined.availablePromotions;
     expect(companies).toHaveLength(5);
     const margins:number[]=[];
     for(const company of companies){
      const q=company.weekly;
      expect(q.margin).toBe(q.media+q.sponsor-q.payroll-q.overhead);
      margins.push(q.margin);
      console.log(company.name,JSON.stringify(q));
     }
     expect(Math.min(...margins)).toBeLessThan(0);
     expect(Math.max(...margins)).toBeGreaterThan(0);
     const cards=p.locator(".ppw-access-promotion");
     await expect(cards).toHaveCount(5);
     for(const card of await cards.all()){
      await card.locator("summary").click();
      await expect(card).toContainText("Recurring income");
      await expect(card).toContainText("Inherited media income");
     }
     for(const width of [320,390,430]){
      await p.setViewportSize({width,height:844});
      expect(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
      await expect(cards.first().getByText(/Weekly margin/)).toBeVisible();
      if(process.env.PPW_M8_EVIDENCE){
       await mkdir(process.env.PPW_M8_EVIDENCE,{recursive:true});
       await p.screenshot({path:resolve(process.env.PPW_M8_EVIDENCE,"picker-"+width+".png"),fullPage:true});
      }
     }
     await p.setViewportSize({width:390,height:844});
    }
    const promotionId=joined.availablePromotions[0].id;
    await onboarding("/api/claim",joined,{promotionId});
    const state=await session(p);
    expect(state.overview.promotion.id).toBe(promotionId);
    await p.reload();
    await expect(p.getByRole("navigation",{name:"Promotion navigation"})).toBeVisible();
    return {page:p,promotionId,headers:{origin:host.origin,"x-ppw-csrf":state.csrfToken}};
   }
   const borrower=await claim(page,managerId);
   const lender=await claim(await context.newPage(),rivalManagerId);
   for(const [owner,character] of [[borrower,"BRICK"],[lender,"SYBLE"]] as const){
    const response=await owner.page.request.post(host.origin+"/api/card",{
     headers:owner.headers,data:{worldId,promotionId:owner.promotionId,method:"setRightHand",
      character,editorialOptIn:false}
    });
    expect(response.ok()).toBe(true);
    // This journey verifies weekly advice, loans and shared creative.
    // The separate founding journey exercises first-visit guidance.
    const guidance=await owner.page.request.post(host.origin+"/api/card",{
     headers:owner.headers,data:{worldId,promotionId:owner.promotionId,
      method:"setRightHandGuidance",enabled:false},
    });
    expect(guidance.ok()).toBe(true);
    expect(await guidance.json()).toEqual({enabled:false});
    await owner.page.goto(host.origin+"/#/calendar");
    const advice=owner.page.getByRole("region",{name:"Annual PPV planning"});
    await expect(advice.getByRole("heading",{name:character==="BRICK"?"Brick":"Syble"})).toBeVisible();
    await expect(owner.page.getByText(/dates · [0-9]+ remaining/)).toBeVisible();
    await expect(owner.page.getByText(/Recommended for your finances/)).toBeVisible();
    expect(await owner.page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
    if(process.env.PPW_M8_EVIDENCE)await owner.page.screenshot({
     path:resolve(process.env.PPW_M8_EVIDENCE,"capacity-"+character.toLowerCase()+"-390.png"),fullPage:true
    });
   }
   await page.goto(host.origin+"/#/industry");
   const wwe=page.locator(".ppw-industry-company").filter({hasText:"WWE"}).first();
   await wwe.locator("summary").click();
   await wwe.getByRole("button",{name:"Promoter dossier"}).click();
   const vince=page.getByRole("dialog",{name:"Vince McMahon · Promoter dossier"});
   await expect(vince.locator("img.ppw-promoter-portrait")).toHaveJSProperty("naturalWidth",480);
   await expect(vince).toContainText("Commanding showman");
   await expect(vince).not.toContainText("Weekly guarantee");
   if(process.env.PPW_M8_EVIDENCE)await page.screenshot({
    path:resolve(process.env.PPW_M8_EVIDENCE,"vince-dossier-390.png"),fullPage:true
   });
   await vince.getByRole("button",{name:"Close"}).click();

   // Give two unclaimed flagship promotions fixed fixture nights. Their
   // guarantees and reach use the authentic imported values.
   const broadcasters=await withSqlClient(db.pool,tx=>tx.query<{promotion_id:string;airing_day:number}>(`
    WITH weekly AS (
     SELECT p.*,row_number() OVER(ORDER BY p.cash DESC,p.promotion_id) AS position
     FROM ppw_promotions p WHERE p.world_id=$1 AND p.lifecycle='ACTIVE'
      AND p.promotion_id NOT IN ($2,$3) AND p.event_cadence_weeks=1
      AND p.weekly_media_income>0 AND p.media_reach IS NOT NULL
     ORDER BY p.cash DESC,p.promotion_id LIMIT 2
    )
    INSERT INTO ppw_commercial_deals(world_id,deal_id,promotion_id,kind,offer_code,status,
     baseline_income,agreed_income,baseline_reach,agreed_reach,start_week_index,end_week_index,
     source,airing_day,airing_hour)
    SELECT world_id,'phase3-genesis-tv-'||position,promotion_id,'BROADCAST',
     CASE WHEN position=1 THEN 'BROADCAST_APEX_STREAM' ELSE 'BROADCAST_METRO_CABLE' END,'ACTIVE',
     weekly_media_income,weekly_media_income,media_reach,media_reach,0,12,'AI',
     CASE WHEN position=1 THEN 3 ELSE 5 END,20 FROM weekly
    RETURNING promotion_id,airing_day`,[worldId,borrower.promotionId,lender.promotionId]));
   expect(broadcasters.map(row=>row.airing_day).sort()).toEqual([3,5]);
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
   const pair=(roster:Talent[])=>{
    const same=roster.filter(p=>p.division==="MEN");
    expect(same.length).toBeGreaterThanOrEqual(2);
    return [same[0]!,same[1]!] as const;
   };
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
   async function expectClash(week:number,day:number){
    const clash=await withSqlClient(db.pool,tx=>tx.query<{promotion_id:string;opponents:number;rating:string;viewers:string}>(`
     SELECT e.promotion_id,e.ratings_war_opponents AS opponents,
      (e.tv_household_rating-e.ratings_war_base_rating)::text AS rating,
      (e.estimated_viewers-e.ratings_war_base_viewers)::text AS viewers
     FROM ppw_show_economics e JOIN ppw_booking_drafts d ON d.world_id=e.world_id AND d.draft_id=e.show_id
     WHERE e.world_id=$1 AND e.year=1 AND e.week=$2 AND d.show_day=$3
      AND e.audience_format='TV' AND e.ratings_war_opponents>0`,[worldId,week,day]));
    expect(clash.map(row=>row.promotion_id)).toEqual(expect.arrayContaining([
     borrower.promotionId,lender.promotionId,broadcasters.find(row=>row.airing_day===day)!.promotion_id
    ]));
    expect(clash.every(row=>row.opponents>=2)).toBe(true);
    expect(clash.reduce((sum,row)=>sum+Math.round(Number(row.rating)*100),0)).toBe(0);
    expect(clash.reduce((sum,row)=>sum+Number(row.viewers),0)).toBe(0);
   }

   const a1=await plan(borrower,1,3),b1=await plan(lender,1,3);
   const guest=pair(b1.own)[0];
   const offered=await change(borrower,"talentPact",{action:{kind:"PROPOSE",weeks:3,
    terms:[{lender:lender.promotionId,personId:guest.personId,dates:2,fee:750}]}});
   await change(lender,"talentPact",{action:{kind:"APPROVE",pactId:offered.id,version:offered.version}});
   expect((await card(borrower,"talentSharing")).pact.status).toBe("AGREED");
   expect((await card(borrower,"talent",{showId:a1.draftId,search:guest.name})).talent).toEqual([]);
   const aPair=pair(a1.own);
   await change(borrower,"mediaPlay",{kind:"CHALLENGE",personA:aPair[0].personId,personB:aPair[1].personId});
   await book(borrower,a1.draftId,...aPair);
   await book(lender,b1.draftId,...pair(b1.own));
   await advance(1);
   await expectClash(1,3);
   expect((await card(borrower,"strategicMedia")).recent[0]).toMatchObject({outcome:"DELIVERED",demandEffect:3});

   // The inherited schedule gives both independents a normal off-week.
   const offWeek=(await card(borrower,"overview")).sharedWeekReadiness;
   expect(offWeek.map((row:{promotionId:string;scheduledOff:boolean;approvals:number})=>({
    promotionId:row.promotionId,scheduledOff:row.scheduledOff,approvals:row.approvals
   }))).toEqual([borrower.promotionId,lender.promotionId].sort().map(promotionId=>({
    promotionId,scheduledOff:true,approvals:0
   })));
   expect((await session(page)).overview.world).toMatchObject({week:2,phase:"OPEN"});
   await advance(2);
   const offWeekWork=await withSqlClient(db.pool,tx=>tx.query(`
    SELECT (SELECT count(*)::integer FROM ppw_playtest_dark_weeks
     WHERE world_id=$1 AND year=1 AND week=2 AND promotion_id=ANY($2::text[])) AS cancellations,
     (SELECT count(*)::integer FROM ppw_completed_shows
      WHERE world_id=$1 AND year=1 AND week=2 AND promotion_id=ANY($2::text[])) AS shows`,
    [worldId,[borrower.promotionId,lender.promotionId]]));
   expect(offWeekWork).toEqual([{cancellations:0,shows:0}]);
   const a2=await plan(borrower,3,5),b2=await plan(lender,3,5);
   const pick=(await card(borrower,"talent",{showId:a2.draftId,search:guest.name})).talent[0] as Talent;
   expect(pick).toMatchObject({personId:guest.personId,guest:true,available:true});
   const ownA=pair(a2.own),ownB=pair(b2.own.filter(p=>p.personId!==guest.personId));
   await book(borrower,a2.draftId,ownA[0],pick,pick);
   await book(lender,b2.draftId,...ownB);

   const venues=await card(borrower,"sharedVenues",{search:""});
   expect(venues.length).toBeGreaterThan(0);
   const event=await change(borrower,"sharedSupershowAction",{action:{kind:"PROPOSE",year:1,week:3,day:7,
    name:"Genesis Invitational",venueId:venues[0].venueId,ticketStrategy:"STANDARD",budget:500000}});
   async function joint(owner:Owner,kind:string,extra:Record<string,unknown>={}){
    const {event:view}=await card(owner,"sharedSupershow");
    return change(owner,"sharedSupershowAction",{action:{kind,showId:event.showId,
     termsVersion:view.termsVersion,cardVersion:view.cardVersion,...extra}});
   }
   await joint(lender,"APPROVE_TERMS");
   // MPR11.9: each wrestler slot has one labelled search with a roster switch.
   await page.goto(host.origin+"/#/industry");
   await page.reload();
   await page.getByRole("button",{name:"Promoter Relations",exact:true}).click();
   const editor=page.getByRole("dialog",{name:"Promoter Relations"});
   await editor.getByRole("button",{name:"Annual supershow",exact:true}).click();
   await editor.getByRole("button",{name:"Book slot 1",exact:true}).click();
   const slotA=editor.locator("fieldset").filter({hasText:"Wrestler A"});
   await expect(slotA.getByRole("searchbox")).toHaveCount(1);
   await expect(slotA.getByRole("button",{name:"Our roster"})).toHaveAttribute("aria-pressed","true");
   await slotA.getByRole("button",{name:"Their roster"}).click();
   await expect(slotA.getByRole("button",{name:"Their roster"})).toHaveAttribute("aria-pressed","true");
   await expect(slotA.getByRole("searchbox")).toHaveAttribute("placeholder",/^Search .+ wrestlers$/);
   await editor.getByRole("button",{name:"Back to card",exact:true}).click();
   await joint(borrower,"SCRIPT",{allocation:1,share:true,match:script(ownA[0],ownB[0])});
   await joint(lender,"SCRIPT",{allocation:1,share:true,match:script(ownB[1],ownA[1])});
   const aSide=(await card(borrower,"sharedSupershow")).event.side;
   await joint(lender,"APPROVE_SLOT",{slotId:aSide+"1"});
   await joint(borrower,"APPROVE_SLOT",{slotId:(aSide==="A"?"B":"A")+"1"});
   await joint(borrower,"CONFIRM");
   await joint(lender,"CONFIRM");

   await page.goto(host.origin+"/#/industry");
   await page.reload();
   await page.getByRole("button",{name:"Promoter Relations",exact:true}).click();
   const panel=page.getByRole("dialog",{name:"Promoter Relations"});
   await panel.getByRole("button",{name:"Annual supershow",exact:true}).click();
   await expect(panel.getByText("Genesis Invitational",{exact:true})).toBeVisible();
   const evidence=process.env.PPW_M8_EVIDENCE;
   if(evidence){
    await mkdir(evidence,{recursive:true});
    for(const width of [320,390,430,1280]){
     await page.setViewportSize({width,height:844});
     await panel.evaluate(dialog=>{dialog.scrollTop=0;});
     await page.screenshot({path:resolve(evidence,"genesis-relations-"+width+".png"),animations:"disabled"});
     await panel.getByText("Running order",{exact:true}).scrollIntoViewIfNeeded();
     expect(await page.locator("body").evaluate(body=>body.scrollWidth)).toBeLessThanOrEqual(width);
     await page.screenshot({path:resolve(evidence,"genesis-partnership-"+width+".png"),animations:"disabled"});
    }
   }
   await page.evaluate(()=>{location.hash="#/home";});
   await expect(panel).toHaveCount(0);
   await page.goBack();
   await expect(page.getByRole("button",{name:"Promoter Relations",exact:true})).toBeVisible();
   await expect(panel).toHaveCount(0);
   await page.goForward();
   await expect(page).toHaveURL(/#\/home$/);
   await advance(3);
   await expectClash(3,5);
   for(const owner of [borrower,lender]){
    expect((await card(owner,"sharedSupershow")).event).toMatchObject({id:event.showId,status:"CERTIFIED"});
    expect(await card(owner,"results",{showId:event.showId})).toMatchObject({matchCount:2,bookingClass:"PREMIUM"});
   }
   expect((await card(borrower,"talentSharing")).pact.terms[0].used).toBe(1);
   const fees=await withSqlClient(db.pool,tx=>tx.query("SELECT (payload->>'amount')::int AS amount FROM ppw_ledger_events WHERE world_id=$1 AND event_type='TALENT_SHARING_FEE' ORDER BY amount",[worldId]));
   expect(fees).toEqual([{amount:-750},{amount:750}]);
   expect(host.providerRequests).toBe(0);
  }finally{await context.close();await host.close();}
 }finally{await db.close();}
});
