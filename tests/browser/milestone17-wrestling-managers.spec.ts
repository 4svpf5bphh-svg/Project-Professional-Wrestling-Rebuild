import {bookingHistoryState} from "../../src/web/host-navigation.js";
import {randomUUID} from "node:crypto";
import {mkdir} from "node:fs/promises";
import {join,resolve} from "node:path";
import {expect,test,type Locator,type Page} from "@playwright/test";
import {postgresPool,withSqlClient} from "../../src/db/postgres.js";
import {withWorldTransaction} from "../../src/db/transaction.js";
import {resolvePersonContractOffers} from "../../src/db/manual-contract-offers.js";
import {readCanonicalSegmentContexts} from "../../src/db/canonical-segment-evaluation.js";
import {characterManagerEffect} from "../../src/domain/character-managers.js";
import {consumeShowAppearances} from "../../src/db/appearance-consumption.js";
import {clearWorldWeekResources} from "../../src/db/week-clearance.js";
import {readLegendsVault} from "../../src/db/legends-vault.js";
import type {LegendsVaultView} from "../../src/ui/legends-vault.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId,rivalManagerId,rivalPromotionId,seedMilestone8World}
 from "../fixtures/milestone8-local-world.js";
import {certifyLegendWeek,heenan,heenanPersonId,seedHeenanAngleEvidence,seedHeenanHistory}
 from "../fixtures/heenan-legend.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Requires disposable signed PostgreSQL.");
for(const isLegend of [false,true])test(isLegend?
 "signed Bobby Heenan debuts, reveals, joins the collection and works as a manager":
 "signed wrestling managers can be hired, assigned and used in angles",async({page,browser,context})=>{
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const db=postgresPool(database),worldId="d1-managers-"+randomUUID();
 const manager=isLegend?heenanPersonId:"ppw-manager-paul-heyman",wrestler="samoa-joe";
 const managerName=isLegend?heenan.name:"Paul Heyman",skill=isLegend?98:91;
 const year=isLegend?3:1,offerWeek=isLegend?5:1,showWeek=offerWeek+1;
 const seasonOffset=(year-1)*52;
 const showId="tv-2";
 const evidence=process.env.PPW_M8_EVIDENCE;
 try{
  await seedMilestone8World(db.pool,worldId,{secondManager:true,commercial:true});
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("SELECT ppw_seed_wrestling_managers($1)",[worldId]);
   await tx.query("SELECT ppw_seed_wrestling_managers($1)",[worldId]);
   await tx.query("UPDATE ppw_worlds SET offer_acceptance_threshold=1 WHERE world_id=$1",[worldId]);
   await tx.query("UPDATE ppw_people SET wrestling_manager_skill=72 WHERE world_id=$1 AND person_id='aj-styles'",[worldId]);
   if(isLegend){
    await tx.query("UPDATE ppw_worlds SET year=3,week=4 WHERE world_id=$1",[worldId]);
    await tx.query("UPDATE ppw_booking_drafts SET year=3,week=week+4 WHERE world_id=$1",[worldId]);
    await tx.query("UPDATE ppw_contracts SET expires_week_index=expires_week_index+104 WHERE world_id=$1",[worldId]);
    await tx.query(`INSERT INTO ppw_kp_wallets(player_id,balance,lifetime_earned)
     VALUES($1,5000,5000),($2,5000,5000) ON CONFLICT (player_id) DO UPDATE
     SET balance=5000,lifetime_earned=greatest(ppw_kp_wallets.lifetime_earned,5000)`,
     [managerId,rivalManagerId]);
    await seedHeenanHistory(tx,worldId);
    await seedHeenanAngleEvidence(tx,worldId,2,52);
    expect((await certifyLegendWeek(tx,worldId,2,52)).unlocked).toEqual([]);
    expect((await certifyLegendWeek(tx,worldId,3,1)).unlocked).toEqual(["steve-austin"]);
    await tx.query(`INSERT INTO ppw_legend_reveals_seen(world_id,legend_id,player_id)
     SELECT world_id,legend_id,unnest($2::text[]) FROM ppw_world_legend_unlocks WHERE world_id=$1`,
     [worldId,[managerId,rivalManagerId]]);
   }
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
   const cdp=await context.newCDPSession(page);
   if(evidence)await mkdir(evidence,{recursive:true});
   async function capture(label:string,subject:Locator,check?:()=>Promise<void>){
    for(const width of [320,390,430,1280]){
     const mobile=width<600,height=mobile?844:900;
     await page.setViewportSize({width,height});
     await cdp.send("Emulation.setDeviceMetricsOverride",{mobile,width,height,deviceScaleFactor:1});
     await cdp.send("Emulation.setSafeAreaInsetsOverride",{insets:mobile?{top:47,bottom:34}:{top:0,bottom:0}});
     await expect(subject).toBeVisible();
     expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
     await check?.();
     if(evidence)await page.screenshot({path:join(evidence,label+"-"+width+".png"),animations:"disabled"});
    }
   }
   const terms={family:"LIMITED_NON_EXCLUSIVE",roleExpectation:"FEATURED",creativeControl:"CONSULTATION",
    termWeeks:13,dateEntitlement:5,startWeekIndex:seasonOffset+offerWeek-1,
    weeklyGuarantee:8000,appearanceFee:5000,signingBonus:4000};
   if(isLegend){
    const vault=async(opponent=false):Promise<LegendsVaultView>=>{
     const response=await call("legendsVault",{},opponent);
     expect(response.ok()).toBe(true);
     return response.json();
    };
    const locked=(await vault()).entries.find(item=>item.clue===heenan.clue);
    expect(locked).toMatchObject({name:null,achievement:null,year:null,week:null,personIds:[],
     collectibleReady:false,cardAsset:null,collected:false,unlocked:false});
    expect(locked?.id).toMatch(/^mystery-\d+$/);
    expect(locked).not.toHaveProperty("managerOnly");
    expect((await vault(true)).entries.find(item=>item.clue===heenan.clue)).toEqual(locked);
    const market=await (await call("wrestlerDirectory",{
     filter:{view:"MARKET",division:"MANAGERS",search:managerName}
    })).json();
    expect(market.people).toEqual([]);
    const early=await call("kpAction",{kind:"COLLECT_LEGEND",legendId:heenan.id,requestId:randomUUID()});
    expect(early.ok()).toBe(false);
    expect(await early.json()).toMatchObject({code:"LEGEND_LOCKED"});
    const earlyOffer=await call("submitContractOffer",{personId:manager,terms,...await change()});
    expect(earlyOffer.ok()).toBe(false);
    await page.goto(host.origin+"/#/collection");
    await page.getByRole("searchbox",{name:"Search cards"}).fill(managerName);
    await expect(page.locator(".ppw-album-slot")).toHaveCount(0);
    await page.goto(host.origin+"/#/legends");
    await page.getByRole("searchbox",{name:"Search Legends"}).fill(managerName);
    await expect(page.locator(".ppw-legend-tile")).toHaveCount(0);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.locator("img[src*='bobby-heenan']")).toHaveCount(0);
    const debut=await withWorldTransaction(db.pool,async tx=>{
     const certified=await certifyLegendWeek(tx,worldId,3,4);
     await tx.query("UPDATE ppw_worlds SET week=$2 WHERE world_id=$1",[worldId,offerWeek]);
     return certified;
    });
    expect(debut.unlocked).toEqual([heenan.id]);
    const ownerEntry=()=>vault().then(view=>view.entries.find(item=>item.id===heenan.id));
    expect(await ownerEntry()).toMatchObject({name:managerName,unlocked:true,revealSeen:false,
     managerOnly:true,year:3,week:4,personIds:[manager],collected:false,collectibleReady:true,
     cardAsset:heenan.cardAsset});
    await page.emulateMedia({reducedMotion:"no-preference"});
    await page.reload();
    const reveal=page.getByRole("dialog",{name:"Legend unlocked: Bobby Heenan"});
    const revealCard=reveal.locator("img.ppw-legend-card-art");
    await expect(reveal).toHaveAttribute("data-tier","IMMORTAL");
    await expect(reveal).toHaveAttribute("data-motion","full");
    await expect(reveal).toHaveAttribute("data-sequence","FINALE");
    await expect(revealCard).toHaveAttribute("src",heenan.cardAsset!);
    await expect(revealCard).toHaveJSProperty("naturalWidth",960);
    await expect(revealCard).toHaveJSProperty("naturalHeight",1440);
    await capture("d1-heenan-reveal",reveal,async()=>{
     await expect(reveal.getByRole("button",{name:"Skip reveal"})).toHaveCount(0);
     const actions=await reveal.locator(".ppw-ceremony-actions").boundingBox();
     const legendCard=await reveal.locator(".ppw-ceremony-card-stage").boundingBox();
     expect(actions!.y).toBeGreaterThan(legendCard!.y+legendCard!.height-2);
    });
    await reveal.getByRole("button",{name:"View manager dossier"}).click();
    const dossier=page.getByRole("dialog");
    await expect(dossier.getByRole("heading",{name:managerName,exact:true})).toBeVisible();
    const portrait=dossier.locator("img[src$='bobby-heenan-0-portrait.webp']").first();
    await expect(portrait).toHaveJSProperty("naturalWidth",480);
    await expect(portrait).toHaveJSProperty("naturalHeight",624);
    await capture("d1-heenan-dossier",dossier);
    expect((await ownerEntry())?.revealSeen).toBe(true);
    expect((await vault(true)).entries.find(item=>item.id===heenan.id)?.revealSeen).toBe(false);
    await page.goto(host.origin+"/#/legends");
    await page.getByRole("searchbox",{name:"Search Legends"}).fill(managerName);
    await page.getByRole("button",{name:"Collect card · 4,000 KP"}).click();
    await expect(page.getByText("Card permanently added to your personal collection.")).toBeVisible();
    expect((await vault()).balance).toBe(1000);
    const rivalVault=await vault(true);
    expect(rivalVault.balance).toBe(5000);
    expect(rivalVault.entries.find(item=>item.id===heenan.id)?.collected).toBe(false);
    await page.getByRole("link",{name:"Open My Collection"}).click();
    await page.getByRole("button",{name:"View Bobby Heenan collectible card"}).click();
    const card=page.getByRole("dialog",{name:"Collectible card: Bobby Heenan"});
    await expect(card.getByText("World discovered · Year 3 / Week 4")).toBeVisible();
    await expect(card.locator("img.ppw-legend-card-art")).toHaveAttribute("src",heenan.cardAsset!);
    await expect(card.locator("img.ppw-legend-card-art")).toHaveJSProperty("naturalWidth",960);
    await capture("d1-heenan-collection",card);
    const newWorld=worldId+"-fresh";
    await seedMilestone8World(db.pool,newWorld,{benchmark:true});
    const newVault=await readLegendsVault(db.pool,{worldId:newWorld,promotionId,playerId:managerId});
    expect(newVault.entries.find(item=>item.clue===heenan.clue)).toEqual(locked);
    expect((await ownerEntry())?.collected).toBe(true);
   }
   await page.goto(host.origin+"/#/market");
   await page.getByRole("button",{name:"Managers",exact:true}).click();
   const profile=page.locator("summary").filter({hasText:managerName});
   await expect(profile).toBeVisible();
   await expect(page.locator("summary").filter({hasText:"Prince Nana"})).toBeVisible();
   if(!isLegend)await expect(page.locator("summary").filter({hasText:"Bobby Heenan"})).toHaveCount(0);
   await profile.click();
   await profile.getByRole("button",{name:"Manager dossier →",exact:true}).click();
   await expect(page.getByRole("heading",{name:managerName,exact:true})).toBeVisible();
   await expect(page.getByRole("dialog").getByText("Wrestling manager · Managing "+skill+"/100",{exact:true})).toBeVisible();
   if(!isLegend)await capture("d1-manager",page.getByRole("dialog"));
   const offer=await call("submitContractOffer",{personId:manager,terms,...await change()});
   expect(offer.ok(),await offer.text()).toBe(true);
   const settled=await resolvePersonContractOffers(db.pool,{worldId,personId:manager,...await change()},
    {source:"WORLD_RESOLUTION",worldId});
   expect(settled).toMatchObject({status:"APPLIED",result:{accepted:1}});
   await withSqlClient(db.pool,tx=>tx.query("UPDATE ppw_worlds SET week=$2 WHERE world_id=$1",[worldId,showWeek]));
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
   const list=await (await call("talent",{search:managerName})).json();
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
   const contextBefore=await (await call("load")).json();
   expect(contextBefore.characterManagers).toEqual(expect.arrayContaining([
    expect.objectContaining({clientId:wrestler,personId:manager,contractId:guide.contractId})
   ]));
   if(!isLegend){
    await page.evaluate(state=>history.pushState(state,"","#/card"),bookingHistoryState(worldId,promotionId,showId));
    await page.reload();
    const editor=page.getByRole("dialog",{name:"Edit angle"});
    await page.getByRole("button",{name:"+ Add angle"}).click();
    const first=editor.getByRole("button",{name:"Select wrestler",exact:true});
    if(!await first.count())await editor.getByRole("button",{name:"Continue · Select wrestlers"}).click();
    await first.or(editor.getByRole("button",{name:"+ Add wrestler",exact:true})).first().click();
    await page.getByRole("dialog",{name:"Choose wrestler"}).locator(".ppw-wrestler-card")
     .filter({hasText:"Samoa Joe"}).click();
    const shortcut=editor.getByRole("button",{name:/Add Paul Heyman/});
    await expect(shortcut).toBeVisible();
    if(evidence)await capture("assigned-manager-cast",shortcut);
    await shortcut.click();
    await expect(editor.getByText("Paul Heyman",{exact:true})).toBeVisible();
    await editor.getByRole("button",{name:"Close card editor"}).click();
   }
   const tracked=await (await call("save",{...await change(),matches:[validMatch],segments:[
    {slotId:"first",payload:scene},{slotId:"second",payload:{...scene,kind:"INTERVIEW"}}],
    runningOrder:["first","main","second"]})).json();
   expect(tracked).toMatchObject({status:"APPLIED"});
   const read=await (await call("load")).json();
   expect(read.selectedPeople).toEqual(expect.arrayContaining([expect.objectContaining({name:managerName})]));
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
   const segmentContexts=await readCanonicalSegmentContexts(db.pool,{worldId,promotionId,showId,year,week:showWeek});
   expect(segmentContexts).toHaveLength(2);
   for(const ctx of segmentContexts){
    expect(ctx.characterManagers).toEqual(expect.arrayContaining([expect.objectContaining({
     clientId:wrestler,managerId:manager,timing:skill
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
    await tx.query("UPDATE ppw_worlds SET phase='OPEN',week=$2 WHERE world_id=$1",[worldId,offerWeek+19]);
   });
   const expired=await (await call("characterManagerOptions",{personId:wrestler})).json();
   expect(expired.some((choice:{personId:string})=>choice.personId===manager)).toBe(false);
   expect(host.providerRequests).toBe(0);
  }finally{await rival.close();await host.close();}
 }finally{await db.close();}
});
