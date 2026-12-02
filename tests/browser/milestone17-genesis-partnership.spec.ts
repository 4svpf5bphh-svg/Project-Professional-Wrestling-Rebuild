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
    await expect.poll(async()=>(await session(p)).overview?.membership).toBe("NONE");
    async function onboarding(route:string,state:Awaited<ReturnType<typeof session>>,extra:Record<string,unknown>={}){
     const result=await p.request.post(host.origin+route,{
      headers:{origin:host.origin,"x-ppw-csrf":state.csrfToken},
      data:{requestId:randomUUID(),expectedRevision:state.overview.world.revision,...extra}
     });
     expect(result.ok()).toBe(true);
     expect(await result.json()).toMatchObject({status:"APPLIED"});
    }
    await onboarding("/api/join",await session(p));
    const joined=await session(p);
    const promotionId=joined.availablePromotions[0].id;
    await onboarding("/api/claim",joined,{promotionId});
    const state=await session(p);
    expect(state.overview.promotion.id).toBe(promotionId);
    await p.reload();
    await p.getByRole("textbox",{name:"Your manager name"}).fill(playerId===managerId?"Genesis Promoter A":"Genesis Promoter B");
    await p.getByRole("button",{name:"Enter the wrestling world"}).click();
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

   const a1=await plan(borrower,1,3),b1=await plan(lender,1,5);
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
   expect((await card(borrower,"strategicMedia")).recent[0]).toMatchObject({outcome:"DELIVERED",demandEffect:3});

   // The inherited schedule runs these two independents in alternate weeks.
   for(const signer of [borrower,lender])for(const target of [borrower,lender])
    await change(signer,"setSharedDarkWeek",{targetPromotionId:target.promotionId,approve:true});
   await advance(2);
   const a2=await plan(borrower,3,3),b2=await plan(lender,3,5);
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
