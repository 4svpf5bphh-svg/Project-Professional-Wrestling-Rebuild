import {randomUUID} from "node:crypto";
import {mkdir} from "node:fs/promises";
import {resolve} from "node:path";
import {expect,test,type Page} from "@playwright/test";
import {postgresPool} from "../../src/db/postgres.js";
import {withWorldTransaction} from "../../src/db/transaction.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId,rivalManagerId,
 rivalPromotionId,seedMilestone8World} from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Use migrated disposable PostgreSQL.");
test("two signed promotions exchange talent, co-promote one annual PPV, and return to independent shows",async({page,browser})=>{
 const worldId="m15-signed-"+randomUUID();
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const db=postgresPool(database);
 const evidence=process.env.PPW_M8_EVIDENCE;
 try{
  await seedMilestone8World(db.pool,worldId,{companies:2,secondManager:true,commercial:true});
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`UPDATE ppw_contracts SET creative_control='FULL_APPROVAL'
    WHERE world_id=$1 AND person_id='talent-1-2'`,[worldId]);
   await tx.query(`UPDATE ppw_people SET contract_priorities='{"money":25,"role":18,"prestige":10,"schedule":10,"loyalty":30,"exposure":7}'
    WHERE world_id=$1 AND person_id='talent-1-2'`,[worldId]);
   await tx.query(`INSERT INTO ppw_championships
    (world_id,promotion_id,championship_id,name,division,status,prestige)
    VALUES($1,$2,'atlas-cup','Atlas Heritage Championship','SINGLES','ACTIVE',62)`,[worldId,rivalPromotionId]);
  });
  const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),database,worldId);
  const context=await browser.newContext({ignoreHTTPSErrors:true,isMobile:true,hasTouch:true,viewport:{width:390,height:844}});
  try{
   const rival=await context.newPage();
   async function login(p:Page,player:string,promotion:string){
    await p.goto(host.origin+"/#/home");
    await p.getByRole("textbox",{name:"Player ID"}).fill(player);
    await p.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
    await p.getByRole("button",{name:"Sign in",exact:true}).click();
    await expect(p.locator(".ppw-shell-brand strong")).toContainText("Wrestling");
    const session=await (await p.request.get(host.origin+"/api/session")).json();
    return {p,promotion,headers:{origin:host.origin,"x-ppw-csrf":session.csrfToken}};
   }
   const crown=await login(page,managerId,promotionId),atlas=await login(rival,rivalManagerId,rivalPromotionId);
   type Owner=typeof crown;
   async function call(owner:Owner,method:string,extra:Record<string,unknown>={},status=200){
    const response=await owner.p.request.post(host.origin+"/api/card",{
     headers:owner.headers,data:{worldId,promotionId:owner.promotion,method,...extra}
    });
    const body=await response.json();
    expect(response.status(),method+" "+JSON.stringify(body)).toBe(status);
    return body;
   }
   async function clock(){
    return withWorldTransaction(db.pool,async tx=>(await tx.query<{revision:string;week:number;year:number;phase:string}>(
     "SELECT revision,week,year,phase FROM ppw_worlds WHERE world_id=$1",[worldId]))[0]!);
   }
   async function change(owner:Owner,method:string,extra:Record<string,unknown>,requestId=randomUUID()){
    const result=await call(owner,method,{requestId,expectedRevision:Number((await clock()).revision),...extra});
    expect(result.status,JSON.stringify(result)).toBe("APPLIED");
    return result;
   }
   async function capture(p:Page,label:string){
    if(!evidence)return;
    await mkdir(evidence,{recursive:true});
    const width=p.viewportSize()!.width;
    expect(await p.locator("body").evaluate(b=>b.scrollWidth)).toBeLessThanOrEqual(width);
    await p.screenshot({path:resolve(evidence,`${label}-${width}.png`),animations:"disabled"});
   }
   async function relations(p:Page){
    await p.goto(host.origin+"/#/industry");
    await p.getByRole("button",{name:"Promoter Relations",exact:true}).click();
    return p.getByRole("dialog",{name:"Promoter Relations"});
   }
   function payload(a:string,b:string,finish="CLEAN_PIN",winner:string|null="B"){
    const participants=[a,b].map(personId=>({personId,contractId:"deal-"+personId}));
    return {matchType:"SINGLES",family:"INDIVIDUAL",participants,
     sides:participants.map((person,i)=>({sideId:i?"B":"A",participants:[person]})),
     plannedLengthMinutes:14,scriptedWinnerSide:winner,plannedFinish:finish};
   }
   async function book(owner:Owner,week:number,a:string,b:string,guest=false){
    const showId=(owner===crown?"tv":"atlas")+"-"+week,script=payload(a,b);
    await change(owner,"save",{showId,runningOrder:["main"],segments:[],matches:[{slotId:"main",payload:script}]});
    if(guest)await change(owner,"creativeConsent",{showId,slotId:"main",personId:b});
    await change(owner,"ready",{showId,confirmReadyToRun:true});
   }
   async function advance(week:number){
    for(let i=0;i<8;i++){
     const response=await page.request.post(host.origin+"/api/playtest-week",{
      headers:crown.headers,data:{confirm:"ADVANCE_SHARED_WORLD",year:1,week}});
     const body=await response.json();
     if(body.status==="PUBLISHED")break;
     expect(body,JSON.stringify(body)).toMatchObject({status:"LIMIT_REACHED"});
    }
    expect(await clock()).toMatchObject({week:week+1,phase:"OPEN"});
   }
   const terms=[{lender:rivalPromotionId,personId:"talent-1-2",dates:3,fee:500}];
   const proposed=await change(crown,"talentPact",{action:{kind:"PROPOSE",weeks:4,terms}});
   const {id:pactId,version}=proposed.result;
   const counter=await change(atlas,"talentPact",{action:{kind:"COUNTER",pactId,version,weeks:4,
    terms:[{...terms[0],fee:750}]}});
   const accept={kind:"APPROVE",pactId,version:counter.result.version};
   await call(crown,"talentPact",{action:{...accept,version},requestId:"stale-terms",
    expectedRevision:Number((await clock()).revision)},409);
   const proposedView=await relations(page);
   await expect(proposedView.getByText("$1,750 appearance charge · $750 loan fee")).toBeVisible();
   await capture(page,"talent-counteroffer");
   await proposedView.getByRole("button",{name:"Accept terms"}).click();
   await expect(proposedView.getByText("Agreed · activates at World Lock")).toBeVisible();
   await proposedView.getByRole("button",{name:"Close",exact:true}).click();
   const before=await call(crown,"talent",{showId:"tv-1",search:"Wrestler 1-2"});
   expect(before.talent).toEqual([]);
   await change(crown,"mediaPlay",{kind:"CHALLENGE",personA:"alex-shelley",personB:"chris-sabin"});
   await change(atlas,"mediaPlay",{kind:"SURPRISE",personA:"talent-1-5"});
   await book(crown,1,"alex-shelley","chris-sabin");
   await book(atlas,1,"talent-1-0","talent-1-1");
   await advance(1);

   const guests=await call(crown,"talent",{showId:"tv-2",search:"Wrestler 1-2"});
   expect(guests.talent[0]).toMatchObject({personId:"talent-1-2",guest:true,available:true,
    appearanceFee:2500,remainingDates:null,expiresWeekIndex:null});
   expect((await call(crown,"talent",{showId:"tv-3",search:"Wrestler 1-2"})).talent).toEqual([]);
   await book(crown,2,"alex-shelley","talent-1-2",true);
   await book(atlas,2,"talent-1-0","talent-1-1");
   await advance(2);
   const pact=await call(atlas,"talentSharing");
   expect(pact.pact.terms[0]).toMatchObject({used:1,fee:750});
   const media=await call(crown,"strategicMedia");
   expect(media.recent[0]).toMatchObject({outcome:"DELIVERED",demandEffect:3});
   expect((await call(atlas,"strategicMedia")).recent[0]).toMatchObject({outcome:"MISSED",demandEffect:-3});

   const event={year:1,week:3,day:7,venueId:"arena-0",name:"The Forbidden Door",
    budget:45000,ticketStrategy:"STANDARD"};
   const show=await change(atlas,"sharedSupershowAction",{action:{kind:"PROPOSE",...event}});
   const showId=show.result.showId;
   async function joint(owner:Owner,kind:string,extra:Record<string,unknown>={}){
    const v=await call(owner,"sharedSupershow");
    return change(owner,"sharedSupershowAction",{action:{kind,showId,termsVersion:v.event.termsVersion,
     cardVersion:v.event.cardVersion,...extra}});
   }
   await joint(crown,"APPROVE_TERMS");
   await joint(atlas,"SCRIPT",{allocation:1,share:false,match:payload("talent-1-6","talent-1-7")});
   expect((await call(crown,"sharedSupershow")).event.slots).toEqual([]);
   await joint(atlas,"SCRIPT",{allocation:1,share:true,titlePromotionId:rivalPromotionId,
    match:{...payload("talent-1-5","talent-1-6","TIME_LIMIT_DRAW",null),championshipId:"atlas-cup"}});
   await joint(crown,"SCRIPT",{allocation:1,share:true,match:payload("alex-shelley","talent-1-2")});
   await joint(crown,"APPROVE_SLOT",{slotId:"B1"});
   await joint(atlas,"APPROVE_SLOT",{slotId:"A1"});
   await joint(atlas,"ORDER",{order:["A1","B1"]});
   const panel=await relations(page);
   await panel.getByRole("button",{name:"Annual supershow",exact:true}).click();
   await expect(panel.getByText("Main event", {exact:true})).toBeVisible();
   await expect(panel.getByText(/Time-limit draw · No winner/)).toBeVisible();
   if(evidence){
    const original=page.viewportSize()!;
    for(const width of [320,390,430,1280]){
     await page.setViewportSize({width,height:844});
     await capture(page,"supershow-card");
    }
    await page.setViewportSize(original);
   }
   await panel.getByRole("button",{name:"Close",exact:true}).click();
   const confirmed=await joint(atlas,"CONFIRM");
   await joint(crown,"CONFIRM");
   const replay=await call(atlas,"sharedSupershow");
   expect(replay.event).toMatchObject({confirmedYou:true,confirmedPartner:true});
   expect(confirmed.result.forecast.affordable).toBe(true);
   // The weekly cards are private and carry on independently.
   await book(crown,3,"chris-sabin","samoa-joe");
   await book(atlas,3,"talent-1-0","talent-1-1");
   await advance(3);
   const c=await call(crown,"results",{showId});
   const a=await call(atlas,"results",{showId});
   expect(c).toMatchObject({showId,matchCount:2,bookingClass:"PREMIUM"});
   expect(a).toMatchObject({showId,matchCount:2,bookingClass:"PREMIUM",staffReport:null,gorillaLog:null});
   expect(c.entries.map((x:{outcome:string})=>x.outcome)).toEqual(["CLEAN_PIN","TIME_LIMIT_DRAW"]);
   expect(a.entries.map((entry:{slotId:string;outcome:string})=>[entry.slotId,entry.outcome]))
    .toEqual(c.entries.map((entry:{slotId:string;outcome:string})=>[entry.slotId,entry.outcome]));
   const summary=await withWorldTransaction(db.pool,async tx=>(await tx.query<{
    completions:number;receipts:number;shares:number;gate:boolean;ppv:boolean;fees:boolean;
    null_winners:number;loan_dates:number;
   }>(`SELECT
    (SELECT count(*)::int FROM ppw_completed_shows WHERE world_id=$1 AND show_id=$2) AS completions,
    (SELECT count(*)::int FROM ppw_show_resolutions WHERE world_id=$1 AND show_id=$2) AS receipts,
    (SELECT count(*)::int FROM ppw_championship_contests WHERE world_id=$1 AND show_id=$2
     AND winner_person_id IS NULL AND NOT title_changed) AS null_winners,
    (SELECT count(*)::int FROM ppw_talent_pact_appearances WHERE world_id=$1) AS loan_dates,
    count(*)::int AS shares,
    sum((l.payload->>'gateRevenue')::bigint)=e.gate_revenue AS gate,
    sum((l.payload->>'ppvRevenue')::bigint)=e.ppv_revenue AS ppv,
    sum((l.payload->>'appearanceFees')::bigint)=e.appearance_fees AS fees
    FROM ppw_ledger_events l JOIN ppw_show_economics e USING(world_id)
    WHERE l.world_id=$1 AND e.show_id=$2 AND l.payload->>'showId'=$2 AND l.event_type='SHOW_EVENT_ECONOMICS'
    GROUP BY e.gate_revenue,e.ppv_revenue,e.appearance_fees`,[worldId,showId]))[0]!);
   expect(summary).toEqual({completions:1,receipts:1,shares:2,gate:true,ppv:true,fees:true,null_winners:1,loan_dates:1});
   await call(atlas,"results",{showId:"tv-3"},400);
   const report=await relations(rival);
   await report.getByRole("button",{name:"Annual supershow",exact:true}).click();
   await report.getByRole("button",{name:"Read shared Ringside report"}).click();
   await expect(rival.getByText(/Forbidden Door/i).first()).toBeVisible();
   if(evidence){
    for(const width of [320,390,430,1280]){
     await rival.setViewportSize({width,height:844});
     await capture(rival,"supershow-ringside");
    }
   }
   await book(crown,4,"alex-shelley","chris-sabin");
   await book(atlas,4,"talent-1-0","talent-1-1");
   await advance(4);
   expect(host.providerRequests).toBe(0);
  }finally{await context.close();await host.close();}
 }finally{await db.close();}
});
