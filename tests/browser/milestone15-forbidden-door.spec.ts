import {randomUUID} from "node:crypto";
import {mkdir} from "node:fs/promises";
import {resolve} from "node:path";
import {expect,test,type Page} from "@playwright/test";
import {postgresPool} from "../../src/db/postgres.js";
import {startWorldUpdating} from "../../src/db/world-updating.js";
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
    VALUES($1,$2,'atlas-cup','Atlas Heritage Championship','SINGLES','ACTIVE',62),
     ($1,$2,'atlas-tag','Atlas Tag Championship','TAG','ACTIVE',62)`,[worldId,rivalPromotionId]);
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
    await p.reload();
    await p.getByRole("button",{name:"Promoter Relations",exact:true}).click();
    return p.getByRole("dialog",{name:"Promoter Relations"});
   }
   function payload(a:string,b:string,finish="CLEAN_PIN",winner:string|null="B"){
    const participants=[a,b].map(personId=>({personId,contractId:"deal-"+personId}));
    return {matchType:"SINGLES",family:"INDIVIDUAL",participants,
     sides:participants.map((person,i)=>({sideId:i?"B":"A",participants:[person]})),
     plannedLengthMinutes:14,scriptedWinnerSide:winner,plannedFinish:finish};
   }
   async function book(owner:Owner,week:number,a:string,b:string,guest=false,angleGuest?:string){
    const showId=(owner===crown?"tv":"atlas")+"-"+week,script=payload(a,b);
    const promoGuest=guest?b:angleGuest;
     const segments=promoGuest?[{slotId:"guest-promo",payload:{kind:"PROMO",actorIds:[promoGuest],targetIds:[],
      participants:[{personId:promoGuest,contractId:"deal-"+promoGuest}],outcome:"HAPPENS",durationMinutes:5}}]:[];
     await change(owner,"save",{showId,runningOrder:promoGuest?["guest-promo","main"]:["main"],segments,matches:[{slotId:"main",payload:script}]});
    if(guest)await change(owner,"creativeConsent",{showId,slotId:"main",personId:b});
    await change(owner,"ready",{showId,confirmReadyToRun:true});
   }
   async function advance(week:number){
    const from=host.samples.length;
    for(let i=0;i<8;i++){
     const response=await page.request.post(host.origin+"/api/playtest-week",{
      headers:crown.headers,data:{confirm:"ADVANCE_SHARED_WORLD",year:1,week}});
     const body=await response.json();
     if(body.status==="PUBLISHED")break;
     expect(body,JSON.stringify(body)).toMatchObject({status:"LIMIT_REACHED"});
    }
    expect(await clock()).toMatchObject({week:week+1,phase:"OPEN"});
    if(week===3){
     const workload=host.samples.slice(from).reduce((sum,sample)=>({
      requests:sum.requests+1,sql:sum.sql+sample.sqlStatements,rows:sum.rows+sample.sqlResultRows,
      resultBytes:sum.resultBytes+sample.sqlResultBytes,changedRows:sum.changedRows+sample.sqlChangedRows,
      apiBytes:sum.apiBytes+sample.bytes,milliseconds:sum.milliseconds+sample.milliseconds
     }),{requests:0,sql:0,rows:0,resultBytes:0,changedRows:0,apiBytes:0,milliseconds:0});
     console.log("Signed Week 3 workload",JSON.stringify(workload));
    }
   }
   await call({...atlas,promotion:promotionId},"talentSharing",{},400);
   await call({...atlas,promotion:promotionId},"sharedSupershow",{},400);
   const noConsent=await change(crown,"sharedSupershowAction",{action:{
    kind:"PROPOSE",year:1,week:1,day:7,venueId:"arena-0",name:"Unsigned Invitational",budget:65000,ticketStrategy:"STANDARD"}});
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
   expect((await call(crown,"sharedSupershow")).event).toMatchObject({
    id:noConsent.result.showId,status:"CANCELLED",cancellationReason:"MISSING_FINAL_CONSENT"
   });
   await call(atlas,"mediaPlay",{kind:"PUBLIC_RECORD",evidenceShow:"the-lottery",
    expectedRevision:Number((await clock()).revision),requestId:randomUUID()},400);

   const guests=await call(crown,"talent",{showId:"tv-2",search:"Wrestler 1-2"});
   expect(guests.talent[0]).toMatchObject({personId:"talent-1-2",guest:true,available:true,
    appearanceFee:2500,remainingDates:null,expiresWeekIndex:null});
   expect((await call(crown,"talent",{showId:"tv-3",search:"Wrestler 1-2"})).talent).toEqual([]);
   await book(crown,2,"alex-shelley","talent-1-2",true);
   await book(atlas,2,"talent-1-0","talent-1-1");
   await advance(2);
   const pact=await call(atlas,"talentSharing");
   expect(pact.pact.terms[0]).toMatchObject({used:1,fee:750});
   const fees=await withWorldTransaction(db.pool,tx=>tx.query<{amount:number;promotion:string}>(`
    SELECT (payload->>'amount')::int AS amount,payload->>'promotionId' AS promotion FROM ppw_ledger_events
    WHERE world_id=$1 AND year=1 AND week=2 AND event_type='TALENT_SHARING_FEE' ORDER BY amount`,[worldId]));
   expect(fees).toEqual([{amount:-750,promotion:promotionId},{amount:750,promotion:rivalPromotionId}]);
   const media=await call(crown,"strategicMedia");
   expect(media.recent[0]).toMatchObject({outcome:"DELIVERED",demandEffect:3});
   expect((await call(atlas,"strategicMedia")).recent[0]).toMatchObject({outcome:"MISSED",demandEffect:-3});

   if(process.env.PPW_M15_ORDINARY==="1"){
    await book(crown,3,"chris-sabin","samoa-joe");
    await book(atlas,3,"talent-1-0","talent-1-1");
    await advance(3);
    expect(host.providerRequests).toBe(0);
    return;
   }
   if(evidence){
    const mediaPanel=await relations(page);
    await mediaPanel.getByRole("button",{name:"Media plays",exact:true}).click();
    await expect(mediaPanel.getByText(/Delivered · next regular show demand/)).toBeVisible();
    await capture(page,"media-delivered");
    await mediaPanel.getByRole("button",{name:"Close",exact:true}).click();
   }
   const event={year:1,week:3,day:7,venueId:"arena-0",name:"The Forbidden Door",
    budget:65000,ticketStrategy:"STANDARD"};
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
   await joint(crown,"SCRIPT",{allocation:1,share:true,match:{
    ...payload("alex-shelley","talent-1-2"),tempo:"SLOW_BURN",directive:"TECHNICAL_SHOWCASE",afterBell:"HANDSHAKE"}});
   await joint(crown,"APPROVE_SLOT",{slotId:"B1"});
   await joint(atlas,"SCRIPT",{allocation:2,share:true,titlePromotionId:rivalPromotionId,
    match:{matchType:"TAG",participants:["aj-styles","kurt-angle","talent-1-3","talent-1-4"].map(personId=>({personId})),
     scriptedWinnerSide:"B",plannedFinish:"CLEAN_PIN",plannedLengthMinutes:16,championshipId:"atlas-tag"}});
   await joint(crown,"APPROVE_SLOT",{slotId:"B2"});
   const originalA1=(await call(atlas,"sharedSupershow")).event.slots.find((slot:{slot_id:string})=>slot.slot_id==="A1");
   expect(originalA1.shared_match.match).toMatchObject({
    tempo:"SLOW_BURN",directive:"TECHNICAL_SHOWCASE",afterBell:"HANDSHAKE"});
   await joint(atlas,"COUNTER_FINISH",{slotId:"A1",plannedFinish:"SUBMISSION",scriptedWinnerSide:"B"});
   await joint(crown,"ACCEPT_FINISH_COUNTER",{slotId:"A1"});
   await joint(atlas,"ORDER",{order:["A1","B2","B1"]});
   const panel=await relations(page);
   await panel.getByRole("button",{name:"Annual supershow",exact:true}).click();
   await expect(panel.getByText("Main event", {exact:true})).toBeVisible();
   const titleBout=panel.getByRole("article").filter({hasText:"Time-limit draw"});
   await expect(titleBout.getByText("No winner",{exact:true})).toBeVisible();
   await expect(titleBout.getByText("Wrestler 1-5",{exact:true})).toBeVisible();
   await expect(titleBout.getByText("Wrestler 1-6",{exact:true})).toBeVisible();
   const tagBout=panel.getByRole("article").filter({hasText:"AJ Styles & Kurt Angle"});
   await expect(tagBout.locator(".ppw-shared-cast").getByText("AJ Styles & Kurt Angle",{exact:true})).toBeVisible();
   await expect(tagBout.locator(".ppw-shared-cast").getByText("Wrestler 1-3 & Wrestler 1-4",{exact:true})).toBeVisible();
   const negotiated=panel.getByRole("article").filter({hasText:"Technical showcase"});
   await expect(negotiated.getByText("Submission",{exact:true})).toBeVisible();
   await expect(negotiated.getByText("Slow-Burn",{exact:true})).toBeVisible();
   await expect(negotiated.getByText(/Respect \/ handshake/)).toBeVisible();
   await expect(negotiated.getByText("Wrestler rights",{exact:true})).toBeVisible();
   if(evidence){
    const original=page.viewportSize()!;
    for(const width of [320,390,430,1280]){
     await page.setViewportSize({width,height:844});
     await negotiated.getByText("Cleared",{exact:true}).scrollIntoViewIfNeeded();
     expect(await panel.evaluate(dialog=>dialog.scrollWidth)).toBeLessThanOrEqual(width);
     await expect(panel.getByRole("button",{name:"Close",exact:true})).toBeInViewport();
     await capture(page,"supershow-card");
    }
    await page.setViewportSize(original);
   }
   await panel.getByRole("button",{name:"Close",exact:true}).click();
   const approvedState=(await call(atlas,"sharedSupershow")).event;
   const confirmation={kind:"CONFIRM",showId,termsVersion:approvedState.termsVersion,
    cardVersion:approvedState.cardVersion};
   const jointRevision=Number((await clock()).revision);
   const confirmationOrder=process.env.PPW_M15_REVERSE==="1"?[crown,atlas]:[atlas,crown];
   const concurrent=await Promise.all(confirmationOrder.map(owner=>call(owner,"sharedSupershowAction",{
    action:confirmation,requestId:"confirmation-"+owner.promotion,expectedRevision:jointRevision})));
   expect(concurrent.map(r=>r.status).sort()).toEqual(["APPLIED","STALE"]);
   const accepted=confirmationOrder[concurrent[0].status==="APPLIED"?0:1]!;
   const waiting=accepted===atlas?crown:atlas;
   const confirmed=concurrent.find(r=>r.status==="APPLIED");
   const retry=await call(accepted,"sharedSupershowAction",{
    action:confirmation,requestId:"confirmation-"+accepted.promotion,expectedRevision:jointRevision});
   expect(retry.status).toBe("REPLAYED");
   await joint(waiting,"CONFIRM");
   const replay=await call(atlas,"sharedSupershow");
   expect(replay.event).toMatchObject({confirmedYou:true,confirmedPartner:true});
   expect(confirmed.result.forecast.affordable).toBe(true);
   // The weekly cards are private and carry on independently.
   await book(crown,3,"chris-sabin","samoa-joe");
   await book(atlas,3,"talent-1-0","talent-1-1");
   await advance(3);
   for(const owner of [crown,atlas]){
    const recap=(await call(owner,"overview")).promotion.weeklyRecap;
    const shared=recap.shows.filter((event:{showId:string})=>event.showId===showId);
    expect(shared).toHaveLength(1);
    expect(shared[0]).toMatchObject({joint:true,format:"PPV",gate:expect.any(Number),net:expect.any(Number)});
    if(owner===atlas)expect(shared[0].agent).toBeNull();
   }
   await withWorldTransaction(db.pool,async tx=>{
    const existing=await tx.query("SELECT 1 FROM ppw_world_update_runs WHERE world_id=$1 AND year=1 AND week=3",[worldId]);
    if(!existing.length){
     await tx.query("SAVEPOINT editorial_check",[]);
     await startWorldUpdating(tx,{worldId,year:1,week:3});
    }
    const jobs=await tx.query<{show_id:string}>(`
     SELECT show_id FROM ppw_world_update_jobs WHERE world_id=$1 AND year=1 AND week=3 ORDER BY show_id`,[worldId]);
    expect(jobs.map(j=>j.show_id)).toEqual(["atlas-3","tv-3"]);
    if(!existing.length)await tx.query("ROLLBACK TO SAVEPOINT editorial_check",[]);
   });
   const c=await call(crown,"results",{showId});
   const a=await call(atlas,"results",{showId});
   expect(c).toMatchObject({showId,matchCount:3,bookingClass:"PREMIUM"});
   expect(a).toMatchObject({showId,matchCount:3,bookingClass:"PREMIUM",staffReport:null,gorillaLog:null});
   expect(c.entries.map((x:{outcome:string})=>x.outcome)).toEqual(["SUBMISSION","CLEAN_PIN","TIME_LIMIT_DRAW"]);
   expect(c.entries.find((entry:{slotId:string})=>entry.slotId==="A1")).toMatchObject({
    matchContext:{winnerNames:["Wrestler 1-2"]},fallout:{afterBell:{beat:"HANDSHAKE",minutes:1}}});
   expect(a.entries.map((entry:{slotId:string;outcome:string})=>[entry.slotId,entry.outcome]))
    .toEqual(c.entries.map((entry:{slotId:string;outcome:string})=>[entry.slotId,entry.outcome]));
   const summary=await withWorldTransaction(db.pool,async tx=>(await tx.query<{
    completions:number;receipts:number;shares:number;gate:boolean;ppv:boolean;fees:boolean;merchandise:boolean;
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
    sum((l.payload->>'appearanceFees')::bigint)=e.appearance_fees AS fees,
    e.merchandise_gross>0 AND sum((l.payload->>'merchandiseGross')::bigint)=e.merchandise_gross
     AND sum((l.payload->>'merchandiseCost')::bigint)=e.merchandise_cost
     AND sum((l.payload->>'eventNet')::bigint)=e.net_result AS merchandise
    FROM ppw_ledger_events l JOIN ppw_show_economics e USING(world_id)
    WHERE l.world_id=$1 AND e.show_id=$2 AND l.payload->>'showId'=$2 AND l.event_type='SHOW_EVENT_ECONOMICS'
    GROUP BY e.gate_revenue,e.ppv_revenue,e.appearance_fees,e.merchandise_gross,e.merchandise_cost,e.net_result`,[worldId,showId]))[0]!);
   expect(summary).toEqual({completions:1,receipts:1,shares:2,gate:true,ppv:true,fees:true,merchandise:true,null_winners:1,loan_dates:1});
   await withWorldTransaction(db.pool,async tx=>{
    const tag=await tx.query(`SELECT winner_team_id,title_changed FROM ppw_championship_contests
     WHERE world_id=$1 AND show_id=$2 AND promotion_id=$3 AND championship_id='atlas-tag'`,[worldId,showId,rivalPromotionId]);
    expect(tag).toHaveLength(1);expect(tag[0]).toMatchObject({title_changed:true,winner_team_id:expect.any(String)});
    const consent=await tx.query(`SELECT decision FROM ppw_match_creative_consents
     WHERE world_id=$1 AND show_id=$2 AND person_id='talent-1-2'`,[worldId,showId]);
    expect(consent).toEqual([{decision:"APPROVED"}]);
   });
   await call(atlas,"results",{showId:"tv-3"},400);
   expect((await call(atlas,"resultsArchive")).items).toEqual(expect.arrayContaining([expect.objectContaining({showId})]));
   for(const [owner,view] of [[crown,c],[atlas,a]] as const){
    const business=await call(owner,"business");
    expect(business.shows.find((x:{showId:string})=>x.showId===showId)).toMatchObject({
     bookingClass:"PREMIUM",gateRevenue:Number(view.economics.gateRevenue),
     ppvRevenue:Number(view.economics.ppvRevenue),netResult:Number(view.economics.netResult)
    });
   }
   const scrum=async(owner:Owner,action:string,extra:Record<string,unknown>={})=>{
    const reply=await owner.p.request.post(host.origin+"/api/media-scrum",{headers:owner.headers,
     data:{action,showId,promotionId:owner.promotion,...extra}});
    const body=await reply.json();
    expect(reply.ok(),JSON.stringify(body)).toBe(true);
    return body;
   };
   expect((await scrum(crown,"READ")).questions[0].question).toMatch(/lack of a winner/);
   const answer={questionId:"BIG_PICTURE",answerIndex:0};
   expect(await scrum(crown,"ANSWER",answer)).toMatchObject({saved:true,demandEffect:1});
   expect(await scrum(crown,"ANSWER",answer)).toMatchObject({saved:false});
   expect((await scrum(atlas,"READ")).questions[1].answerIndex).toBeNull();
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
   await book(crown,4,"alex-shelley","chris-sabin",false,"talent-1-2");
   await book(atlas,4,"talent-1-0","talent-1-1");
   await advance(4);
   expect((await call(atlas,"talentSharing")).pact.terms[0]).toMatchObject({used:2,fee:750});
   const guestAngle=await withWorldTransaction(db.pool,tx=>tx.query(`
    SELECT count(*)::int AS dates FROM ppw_talent_pact_appearances WHERE world_id=$1 AND show_id='tv-4'`,[worldId]));
   expect(guestAngle).toEqual([{dates:1}]);
   await call(atlas,"sharedSupershowAction",{action:{kind:"PROPOSE",...event,week:5},
    requestId:randomUUID(),expectedRevision:Number((await clock()).revision)},400);
   // Exercise the year gate with the certified event still present.
   await withWorldTransaction(db.pool,tx=>tx.query("UPDATE ppw_worlds SET year=2,week=1 WHERE world_id=$1",[worldId]));
   await change(atlas,"sharedSupershowAction",{action:{kind:"PROPOSE",...event,year:2,week:1}});
   expect(host.providerRequests).toBe(0);
  }finally{await context.close();await host.close();}
 }finally{await db.close();}
});
