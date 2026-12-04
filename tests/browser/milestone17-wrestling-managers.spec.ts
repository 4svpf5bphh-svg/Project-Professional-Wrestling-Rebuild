import {randomUUID} from "node:crypto";
import {mkdir} from "node:fs/promises";
import {join,resolve} from "node:path";
import {expect,test,type Page} from "@playwright/test";
import {postgresPool,withSqlClient} from "../../src/db/postgres.js";
import {withWorldTransaction} from "../../src/db/transaction.js";
import {resolvePersonContractOffers} from "../../src/db/manual-contract-offers.js";
import {readCanonicalSegmentContexts} from "../../src/db/canonical-segment-evaluation.js";
import {characterManagerEffect} from "../../src/domain/character-managers.js";
import {consumeShowAppearances} from "../../src/db/appearance-consumption.js";
import {clearWorldWeekResources} from "../../src/db/week-clearance.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId,rivalManagerId,rivalPromotionId,seedMilestone8World}
 from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Requires disposable signed PostgreSQL.");
test("signed wrestling managers can be hired, assigned and used in angles",async({page,browser,context})=>{
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const db=postgresPool(database),worldId="d1-managers-"+randomUUID();
 const manager="ppw-manager-paul-heyman",wrestler="samoa-joe";
 const showId="tv-2";
 const evidence=process.env.PPW_M8_EVIDENCE;
 try{
  await seedMilestone8World(db.pool,worldId,{secondManager:true,commercial:true});
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("SELECT ppw_seed_wrestling_managers($1)",[worldId]);
   await tx.query("SELECT ppw_seed_wrestling_managers($1)",[worldId]);
   await tx.query("UPDATE ppw_worlds SET offer_acceptance_threshold=1 WHERE world_id=$1",[worldId]);
   await tx.query("UPDATE ppw_people SET wrestling_manager_skill=72 WHERE world_id=$1 AND person_id='aj-styles'",[worldId]);
  });
  const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),database,worldId);
  const rival=await browser.newContext({ignoreHTTPSErrors:true});
  try{
   async function signIn(view:Page,player:string){
    await view.goto(host.origin+"/#/home");
    await view.getByRole("textbox",{name:"Player ID"}).fill(player);
    await view.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
    await view.getByRole("button",{name:"Sign in",exact:true}).click();
    await expect(view.locator(".ppw-shell-brand strong")).toContainText("Wrestling");
    const session=await (await view.request.get(host.origin+"/api/session")).json();
    return {origin:host.origin,"x-ppw-csrf":session.csrfToken as string};
   }
   const ownerHeaders=await signIn(page,managerId);
   const rivalPage=await rival.newPage();
   const rivalHeaders=await signIn(rivalPage,rivalManagerId);
   const call=(method:string,extra={},opponent=false,promotion=opponent?rivalPromotionId:promotionId)=>
    (opponent?rivalPage:page).request.post(host.origin+"/api/card",{
     headers:opponent?rivalHeaders:ownerHeaders,data:{worldId,promotionId:promotion,showId,method,...extra}
    });
   const change=async()=>{
    const session=await (await page.request.get(host.origin+"/api/session?view=revision")).json();
    return {requestId:randomUUID(),expectedRevision:Number(session.revision)};
   };
   await page.goto(host.origin+"/#/market");
   await page.getByRole("button",{name:"Managers",exact:true}).click();
   const profile=page.locator("summary").filter({hasText:"Paul Heyman"});
   await expect(profile).toBeVisible();
   await expect(page.locator("summary").filter({hasText:"Prince Nana"})).toBeVisible();
   await expect(page.locator("summary").filter({hasText:"Bobby Heenan"})).toHaveCount(0);
   await profile.click();
   await page.getByRole("button",{name:"Manager dossier →",exact:true}).click();
   await expect(page.getByRole("heading",{name:"Paul Heyman",exact:true})).toBeVisible();
   await expect(page.getByRole("dialog").getByText("Wrestling manager · Managing 91/100",{exact:true})).toBeVisible();
   const cdp=await context.newCDPSession(page);
   if(evidence)await mkdir(evidence,{recursive:true});
   for(const width of [320,390,430,1280]){
    const mobile=width<600,height=mobile?844:900;
    await page.setViewportSize({width,height});
    await cdp.send("Emulation.setDeviceMetricsOverride",{mobile,width,height,deviceScaleFactor:1});
    await cdp.send("Emulation.setSafeAreaInsetsOverride",{insets:mobile?{top:47,bottom:34}:{top:0,bottom:0}});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
    if(evidence)await page.screenshot({path:join(evidence,"d1-manager-"+width+".png"),animations:"disabled"});
   }
   const terms={family:"LIMITED_NON_EXCLUSIVE",roleExpectation:"FEATURED",creativeControl:"CONSULTATION",
    termWeeks:13,dateEntitlement:5,startWeekIndex:0,weeklyGuarantee:8000,appearanceFee:5000,signingBonus:4000};
   const offer=await call("submitContractOffer",{personId:manager,terms,...await change()});
   expect(offer.ok(),await offer.text()).toBe(true);
   const settled=await resolvePersonContractOffers(db.pool,{worldId,personId:manager,...await change()},
    {source:"WORLD_RESOLUTION",worldId});
   expect(settled).toMatchObject({status:"APPLIED",result:{accepted:1}});
   await withSqlClient(db.pool,tx=>tx.query("UPDATE ppw_worlds SET week=2 WHERE world_id=$1",[worldId]));
   const ownerRoster=await (await call("wrestlerDirectory",{filter:{view:"ROSTER",division:"MANAGERS"}})).json();
   expect(ownerRoster.people).toEqual(expect.arrayContaining([
    expect.objectContaining({personId:manager,managerOnly:true}),
    expect.objectContaining({personId:"aj-styles",division:"MEN",managerOnly:false})
   ]));
   const options=await (await call("characterManagerOptions",{personId:wrestler})).json();
   expect(options[0]).toMatchObject({personId:manager,managerOnly:true});
   const assigned=await call("assignCharacterManager",{personId:wrestler,managerId:manager,...await change()});
   expect(assigned.ok(),await assigned.text()).toBe(true);
   const stranger=await call("assignCharacterManager",{personId:wrestler,managerId:null,...await change()},true,promotionId);
   expect(stranger.ok()).toBe(false);
   const profileView=await (await call("wrestlerProfile",{personId:wrestler})).json();
   expect(profileView.characterManager).toMatchObject({personId:manager,available:true});
   const list=await (await call("talent",{search:"Paul Heyman"})).json();
   expect(list.talent).toHaveLength(1);
   const booked=list.talent[0];
   expect(booked).toMatchObject({personId:manager,available:true,managerOnly:true,division:null});
   const guide={personId:manager,contractId:booked.contractId};
   const client={personId:wrestler,contractId:"deal-"+wrestler};
   const bad=await call("save",{...await change(),matches:[{slotId:"manager-match",
    payload:{matchType:"SINGLES",family:"INDIVIDUAL",participants:[guide,client],intent:"STORY",
     plannedFinish:"CLEAN_PIN",scriptedWinner:wrestler,plannedLengthMinutes:12}}],runningOrder:["manager-match"]});
   expect(bad.status()).toBe(400);
   expect(await bad.json()).toMatchObject({code:"MANAGER_MATCH"});
   const scene={participants:[guide,client],kind:"PROMO",actorIds:[manager,wrestler],targetIds:[],
    outcome:"HAPPENS",durationMinutes:3};
   const opponent={personId:"will-ospreay",contractId:"deal-will-ospreay"};
   const validMatch={slotId:"main",payload:{matchType:"SINGLES",family:"INDIVIDUAL",participants:[client,opponent],
    intent:"STORY",plannedFinish:"CLEAN_PIN",scriptedWinner:wrestler,plannedLengthMinutes:12}};
   const tracked=await (await call("save",{...await change(),matches:[validMatch],segments:[
    {slotId:"first",payload:scene},{slotId:"second",payload:{...scene,kind:"INTERVIEW"}}],
    runningOrder:["first","main","second"]})).json();
   expect(tracked).toMatchObject({status:"APPLIED"});
   const read=await (await call("load")).json();
   expect(read.selectedPeople).toEqual(expect.arrayContaining([expect.objectContaining({name:"Paul Heyman"})]));
   const rivalParticipants=["talent-1-0","talent-1-1"].map(personId=>({personId,contractId:"deal-"+personId}));
   const rivalBooked=await call("save",{...await change(),showId:"atlas-2",matches:[{slotId:"main",
    payload:{...validMatch.payload,participants:rivalParticipants,scriptedWinner:rivalParticipants[0]!.personId}}],
    runningOrder:["main"]},true);
   expect(rivalBooked.ok(),await rivalBooked.text()).toBe(true);
   const rivalReceipt=await rivalBooked.json();
   const before=await withSqlClient(db.pool,tx=>tx.query<{remaining_dates:number}>(`
    SELECT remaining_dates FROM ppw_contracts WHERE world_id=$1 AND contract_id=$2`,[worldId,guide.contractId]));
   await withWorldTransaction(db.pool,async tx=>{
    await tx.query("UPDATE ppw_booking_drafts SET status='SUBMITTED' WHERE world_id=$1 AND draft_id IN ($2,'atlas-2')",[worldId,showId]);
    await tx.query("UPDATE ppw_worlds SET phase='RESOLVING' WHERE world_id=$1",[worldId]);
   });
   const segmentContexts=await readCanonicalSegmentContexts(db.pool,{worldId,promotionId,showId,year:1,week:2});
   for(const ctx of segmentContexts){
    expect(ctx.characterManagers).toEqual(expect.arrayContaining([expect.objectContaining({
     clientId:wrestler,managerId:manager,timing:91
    })]));
    const impact=characterManagerEffect(ctx.characterManagers!,[manager,wrestler],[manager,wrestler],new Map([[wrestler,70]]));
    expect(impact?.impact).toBeGreaterThan(0);
    expect(impact?.impact).toBeLessThanOrEqual(5);
    expect(characterManagerEffect(ctx.characterManagers!,[wrestler],[wrestler],new Map([[wrestler,70]]))).toBeNull();
   }
   const clearance=await clearWorldWeekResources(db.pool,{worldId,requestId:randomUUID(),expectedRevision:rivalReceipt.revision});
   expect(clearance.status).toBe("APPLIED");
   const charge={worldId,showId,promotionId,playerId:"system",requestId:randomUUID(),expectedRevision:clearance.revision};
   expect((await consumeShowAppearances(db.pool,charge)).status).toBe("APPLIED");
   expect((await consumeShowAppearances(db.pool,charge)).status).toBe("REPLAYED");
   const [used]=await withSqlClient(db.pool,tx=>tx.query<{remaining_dates:number;amount:number}>(`
    SELECT c.remaining_dates,(SELECT (payload->>'amount')::int FROM ppw_ledger_events
     WHERE world_id=$1 AND event_type='CONTRACT_APPEARANCE_FEES' AND payload->>'showId'=$3 LIMIT 1) AS amount
    FROM ppw_contracts c WHERE c.world_id=$1 AND c.contract_id=$2`,[worldId,guide.contractId,showId]));
   expect(used).toEqual({remaining_dates:before[0]!.remaining_dates-1,amount:8500});
   await withWorldTransaction(db.pool,async tx=>{
    await tx.query("UPDATE ppw_worlds SET phase='OPEN',week=20 WHERE world_id=$1",[worldId]);
   });
   const expired=await (await call("characterManagerOptions",{personId:wrestler})).json();
   expect(expired.some((choice:{personId:string})=>choice.personId===manager)).toBe(false);
   expect(host.providerRequests).toBe(0);
  }finally{await rival.close();await host.close();}
 }finally{await db.close();}
});
