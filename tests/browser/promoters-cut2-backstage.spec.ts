import {randomUUID} from "node:crypto";
import {mkdir} from "node:fs/promises";
import {resolve} from "node:path";
import {expect,test,type Page} from "@playwright/test";
import {postgresPool} from "../../src/db/postgres.js";
import {withWorldTransaction} from "../../src/db/transaction.js";
import {GIMMICK_CATALOG,gimmickUsableBy} from "../../src/content/gimmick-catalog.js";
import {originalPersonaBaseline} from "../../src/domain/portable-persona.js";
import {evaluatePersonaConsent} from "../../src/domain/portable-persona-consent.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId,rivalManagerId,
 rivalPromotionId,seedMilestone8World} from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Use migrated disposable PostgreSQL.");
test("signed Behind the Curtain managers follow a promise, launch a persona and decide a faction civil war",async({page,browser})=>{
 const worldId="pc2-signed-"+randomUUID(),url=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const db=postgresPool(url);
 const factions=[
  {name:"Night Shift",members:["samoa-joe","will-ospreay","alex-shelley","chris-sabin"]},
  {name:"The Standard",members:["aj-styles","kurt-angle","ricochet","cody-rhodes"]},
 ];
 const first=factions[0]!.members,second=factions[1]!.members;
 const launchPerson="ricochet";
 const launchName="Ricochet";
 const presentation=originalPersonaBaseline(launchName,null);
 const launch=GIMMICK_CATALOG.find(({id})=>id!==presentation.gimmickId&&gimmickUsableBy(id,launchName)&&
  evaluatePersonaConsent({worldSeed:"8213",personId:launchPerson,realName:launchName,
   currentGimmickId:presentation.gimmickId,requestedGimmickId:id,popularity:45,recognition:72,morale:78,
   creativeControl:"NONE",weeksSinceChange:0,weekIndex:0}).accepted)!;
 const read=<T extends Record<string,unknown>>(sql:string,params:unknown[]=[worldId])=>
  withWorldTransaction(db.pool,tx=>tx.query<T>(sql,params));
 let host:Awaited<ReturnType<typeof startMilestone8Host>>|undefined;
 try{
  await seedMilestone8World(db.pool,worldId,{companies:3,secondManager:true,commercial:true});
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`UPDATE ppw_people SET in_ring_quality=96,match_craft=96,presentation=98,
    popularity=93,recognition=85,momentum=93,stamina=99,safety=99,default_alignment='FACE'
    WHERE world_id=$1 AND person_id=ANY($2::text[])`,[worldId,[...first,...second]]);
   await tx.query(`UPDATE ppw_people SET popularity=45,recognition=72,portable_gimmick_id=NULL,
    career_stage='PROSPECT' WHERE world_id=$1 AND person_id=$2`,[worldId,launchPerson]);
   await tx.query("UPDATE ppw_people SET career_stage='VETERAN' WHERE world_id=$1 AND person_id IN ('samoa-joe','aj-styles')",[worldId]);
   await tx.query("UPDATE ppw_contracts SET expires_week_index=51 WHERE world_id=$1 AND contract_id='deal-cody-rhodes'",[worldId]);
   await tx.query(`INSERT INTO ppw_backstage_requests(world_id,request_id,promotion_id,person_id,kind,created_week_index,source_contract_id)
    VALUES($1,'do-not-promise',$2,'kurt-angle','MORALE',0,'deal-kurt-angle')`,[worldId,promotionId]);
   await tx.query(`INSERT INTO ppw_commercial_deals(world_id,deal_id,promotion_id,kind,offer_code,status,
    baseline_income,agreed_income,start_week_index,end_week_index,source)
    VALUES($1,'local-sponsor',$2,'SPONSOR','SPONSOR_LOCAL','ACTIVE',1000,1200,0,20,'HUMAN')`,[worldId,promotionId]);
  });
  const [sponsorSource]=await read<{id:string}>(`
   SELECT 'launch-tv-'||n AS id FROM generate_series(1,10000) n
   WHERE left(md5(jsonb_build_array('8213',$1::text,1,'SPONSOR_OFFER','launch-tv-'||n,NULL,NULL)::text),2)<='0f'
    AND left(md5(jsonb_build_array('8213',$1::text,1,'SPONSOR_CONFLICT','launch-tv-'||n,NULL,NULL)::text),2)<='0f'
    AND NOT EXISTS(SELECT 1 FROM (VALUES ('alex-shelley','chris-sabin'),('aj-styles','kurt-angle')) pair(a,b)
     CROSS JOIN (VALUES ('TAG_BREAKOUT'),('TENSION')) kinds(kind)
     WHERE left(md5(jsonb_build_array('8213',$1::text,1,kinds.kind,'launch-tv-'||n,pair.a,pair.b)::text),2)<='0f')
   ORDER BY n LIMIT 1`,[promotionId]);
  expect(sponsorSource).toBeTruthy();
  await read("UPDATE ppw_booking_drafts SET draft_id=$2 WHERE world_id=$1 AND draft_id='tv-1'",[worldId,sponsorSource!.id]);
  host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),url,worldId);
  const origin=host.origin;
  const secondContext=await browser.newContext({ignoreHTTPSErrors:true});
  try{
   async function login(tab:Page,playerId:string,promotion:string){
    await tab.goto(origin+"/#/home");
    await tab.getByRole("textbox",{name:"Player ID"}).fill(playerId);
    await tab.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
    await tab.getByRole("button",{name:"Sign in",exact:true}).click();
    await expect(tab.locator(".ppw-shell-brand strong")).toContainText("Wrestling");
    const session=await (await tab.request.get(origin+"/api/session")).json();
    return {tab,promotion,headers:{origin,"x-ppw-csrf":session.csrfToken}};
   }
   const crown=await login(page,managerId,promotionId);
   const atlas=await login(await secondContext.newPage(),rivalManagerId,rivalPromotionId);
   type Owner=typeof crown;
   async function call(owner:Owner,method:string,data:Record<string,unknown>={},status=200){
    const response=await owner.tab.request.post(origin+"/api/card",{
     headers:owner.headers,data:{worldId,promotionId:owner.promotion,method,...data}});
    const result=await response.json();
    expect(response.status(),method+" "+JSON.stringify(result)).toBe(status);
    return result;
   }
   async function mutate(owner:Owner,method:string,data:Record<string,unknown>={},status=200){
    const [clock]=await read<{revision:string}>("SELECT revision FROM ppw_worlds WHERE world_id=$1");
    const result=await call(owner,method,{requestId:randomUUID(),expectedRevision:Number(clock!.revision),...data},status);
    if(status===200)expect(result.status,method).toBe("APPLIED");
    return result.result;
   }
   const people=(ids:string[])=>ids.map(personId=>({personId,contractId:"deal-"+personId}));
   function bout(slotId:string,ids:string[][],extra:Record<string,unknown>={}){
    const cast=ids.map(people),tag=ids[0]!.length>1;
    return {slotId,payload:{matchType:tag?"TAG":"SINGLES",family:tag?"TEAMS":"INDIVIDUAL",
     sides:cast.map((participants,index)=>({sideId:index===0?"A":"B",participants})),
     participants:cast.flat(),scriptedWinnerSide:"A",plannedFinish:"CLEAN_PIN",
     plannedLengthMinutes:18,intent:"STORY",...extra}};
   }
   function angle(slotId:string,kind:string,actors:string[],targets:string[],extra:Record<string,unknown>={},programmeId?:string){
    return {slotId,programmeId,payload:{kind,actorIds:actors,targetIds:targets,
     participants:people([...actors,...targets]),outcome:"HAPPENS",durationMinutes:5,...extra}};
   }
   async function book(owner:Owner,showId:string,matches:ReturnType<typeof bout>[],segments:ReturnType<typeof angle>[]=[],expected=200){
    await mutate(owner,"save",{showId,matches,segments,runningOrder:[...matches,...segments].map(slot=>slot.slotId)},expected);
    if(expected===200)await mutate(owner,"ready",{showId,confirmReadyToRun:true});
   }
   async function advance(week:number){
    await book(atlas,"atlas-"+week,[bout("atlas-main",[["talent-1-0"],["talent-1-1"]])]);
    for(let i=0;i<10;i++){
     const response=await page.request.post(origin+"/api/playtest-week",{
      headers:crown.headers,data:{confirm:"ADVANCE_SHARED_WORLD",year:1,week}
     });
     const result=await response.json();
     if(result.status==="PUBLISHED")return;
     expect(result,JSON.stringify(result)).toMatchObject({status:"LIMIT_REACHED"});
    }
    throw new Error("World week was not published");
   }
   async function capture(label:string,selector?:string,tab:Page=page){
    const art=process.env.PPW_M8_EVIDENCE;
    if(art)await mkdir(art,{recursive:true});
    for(const width of [320,390,430,1280]){
     await tab.setViewportSize({width,height:width>600?900:844});
     expect(await tab.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
     if(label==="gimmick-lab"){
      const profile=tab.locator(".ppw-messenger-profile");
      await expect(profile).toHaveCSS("background-color","rgb(11, 23, 36)");
      const lab=profile.locator(".ppw-persona-active").filter({hasText:"GIMMICK LAB"});
      await expect(lab).toHaveCSS("background-color","rgb(20, 40, 56)");
      await expect(lab.locator("h2")).toHaveCSS("color","rgb(234, 245, 255)");
      await expect(profile.locator(".ppw-persona-history")).toHaveCSS("background-color","rgb(20, 40, 56)");
     }
     if(label==="faction"&&width===320){
      const member=tab.locator(".ppw-stable-member").first();
      await expect(member.locator(".ppw-stable-member-profile")).toHaveCSS("grid-column-end","-1");
      const role=member.locator(".ppw-choice-trigger");
      expect((await role.boundingBox())!.width).toBeGreaterThanOrEqual(105);
      const join=tab.locator(".ppw-stable-join").first();
      expect((await join.locator(".ppw-choice-trigger").boundingBox())!.width).toBeGreaterThanOrEqual(180);
     }
     if(art){
      const path=resolve(art,label+"-"+width+".png");
      if(selector){
       const section=tab.locator(selector).first();
       await expect(section).toBeVisible();
       await section.evaluate(node=>node.scrollIntoView({block:"start",behavior:"instant"}));
      }
      await tab.screenshot({path,animations:"disabled"});
     }
    }
    await tab.setViewportSize({width:390,height:844});
   }
   async function open(section:string){
    await page.goto(origin+"/#/"+section);
   }
   const joe=await call(crown,"backstage",{personId:"samoa-joe"});
   const ricochet=await call(crown,"backstage",{personId:launchPerson});
   const mentor=await call(crown,"backstage",{personId:"aj-styles"});
   expect(joe.backstageProfile).toMatchObject({traits:["Loyalist","Company Soldier"],ambition:{label:"Find a stable home"}});
   expect(ricochet.backstageProfile).toMatchObject({traits:["Workhorse","Mercenary"],ambition:{label:"Build an international profile"}});
   expect(mentor.backstageProfile).toMatchObject({traits:["Loyalist","Mentor"],ambition:{label:"Mentor the next generation"}});
   await call(atlas,"backstage",{promotionId,personId:launchPerson},400);
   await mutate(crown,"backstageDecision",{conversationId:"do-not-promise",decision:"DECLINE"});
   const accepted=await mutate(crown,"requestPersona",{personId:launchPerson,gimmickId:launch.id});
   expect(accepted.accepted).toBe(true);
   const ids:string[]=[];
   for(const faction of factions)ids.push((await mutate(crown,"createStable",{name:faction.name,personIds:faction.members})).stableId);
   await mutate(crown,"setStableRole",{stableId:ids[0],personId:first[0],role:"LEADER"});
   await mutate(atlas,"setStableRole",{promotionId,stableId:ids[0],personId:first[1],role:"LEADER"},400);
   await mutate(crown,"setStableRole",{stableId:ids[0],personId:first[1],role:"ENFORCER"});
   await mutate(crown,"setStableRole",{stableId:ids[1],personId:launchPerson,role:"PROSPECT"});
   const startWar={programmeFormat:"FACTION",factionStableId:ids[0],
    sideA:first.map(refId=>({kind:"PERSON",refId})),sideB:[],civilWar:true};
   await mutate(crown,"startProgramme",startWar,400);
   await open("backstage");
   await page.getByRole("button",{name:"Promises",exact:true}).click();
   await expect(page.getByRole("button",{name:"Book this promise"})).toBeVisible();
   await page.getByRole("button",{name:"Book this promise"}).click();
   await expect(page.getByText("BACKSTAGE PROMISE",{exact:true})).toBeVisible();
   await expect(page.locator(".ppw-card-wrestler-focus")).toContainText("Alex Shelley");
   const tensions=[
    bout("leadership-argument",[[first[0]!],[first[1]!]]),
    bout("tag-challenge",[first.slice(2),second.slice(0,2)]),
   ];
   await book(crown,sponsorSource!.id,tensions,[
    angle("repackage","VIDEO_PACKAGE",[launchPerson],[],{videoPurpose:"WRESTLER_HYPE",
     scene:{location:"VIDEO_SCREEN",purpose:"REINVENT_CHARACTER",visual:"NONE"}}),
   ]);
   await advance(1);
   expect((await read("SELECT status FROM ppw_backstage_requests WHERE world_id=$1 AND request_id='shelley-wants-a-match'"))[0]).toMatchObject({status:"FULFILLED"});
   const curveball=await call(crown,"backstage",{inboxOnly:true});
   const sponsor=curveball.worldMessages.find((message:{curveball?:{kind:string}})=>message.curveball?.kind.startsWith("SPONSOR"));
   expect(sponsor?.curveball.status).toBe("PENDING");
   const [offer]=await read<{amount:number}>(`SELECT least(7500,greatest(600,
    round(deal.agreed_income*.16+e.gate_revenue*.02)))::integer AS amount
    FROM ppw_show_economics e JOIN ppw_commercial_deals deal USING(world_id,promotion_id)
    WHERE e.world_id=$1 AND e.show_id=$2 AND deal.deal_id='local-sponsor'`,[worldId,sponsorSource!.id]);
   expect(sponsor.curveball.offeredAmount).toBe(offer?.amount);
   await open("backstage");await page.reload();
   await Promise.all([
    page.waitForResponse(response=>response.url().endsWith("/api/card")&&
     response.request().postDataJSON()?.method==="markBackstageWorldRead"),
    page.getByRole("button",{name:new RegExp(sponsor.subject)}).click(),
   ]);
   await expect(page.getByRole("button",{name:"Negotiate lighter integration",exact:true})).toBeVisible();
   await capture("curveball",".ppw-backstage-world-thread");
   await page.getByRole("button",{name:/Commit a TV promo|Offer a stronger TV spot/}).press("Enter");
   await expect(page.getByText(/Deliver by/)).toBeVisible();
   const lab=await call(crown,"backstage",{personId:launchPerson});
   expect(lab.gimmickLab.lastLaunch.kind).toBe("REPACKAGE");
   await page.evaluate(personId=>window.dispatchEvent(new CustomEvent("ppw:open-backstage",{detail:{personId}})),launchPerson);
   await page.getByText("Conversation options",{exact:true}).click();
   await page.getByRole("button",{name:"Character & gimmick →",exact:true}).click();
   await expect(page.getByText("GIMMICK LAB",{exact:true})).toBeVisible();
   await capture("gimmick-lab",".ppw-persona-active:has-text('GIMMICK LAB')");
   await book(crown,"tv-2",tensions,[
    angle("sponsor-promo","PROMO",[second[0]!],[]),
    angle("on-air-turn","TURN",[first[2]!],[],{turnTargetAlignment:"HEEL"}),
   ]);
   await book(crown,"the-lottery",[bout("premium-women",[["iyo-sky"],["asuka"]])]);
   await advance(2);
   const credit=await read(`SELECT payload->>'amount' AS amount,payload->>'showId' AS show_id,payload->>'loyaltyCost' AS loyalty_cost
    FROM ppw_ledger_events WHERE world_id=$1 AND event_type='COMMERCIAL_PERFORMANCE_BONUS'
    AND payload->>'promotionId'=$2 AND payload ? 'curveballId'`,[worldId,promotionId]);
   expect(credit).toEqual([{amount:String(offer!.amount),show_id:"tv-2",loyalty_cost:"0.8"}]);
   const state=await call(crown,"stables");
   expect(state.stables.find((stable:{stableId:string})=>stable.stableId===ids[0])).toMatchObject({tensionWeeks:2,canStartCivilWar:true});
   const civilWar=(await mutate(crown,"startProgramme",startWar)).programmeId;
   const invalid=bout("wrong-sides",[[first[0]!,first[1]!,second[0]!],[first[2]!,second[1]!,second[2]!]],
    {ruleset:"ELIMINATION",eliminationOrder:["B"],stipulation:"FACTION_WAR"});
   await book(crown,"tv-3",[invalid],[],400);
   const war=bout("faction-war",[first,second],{ruleset:"ELIMINATION",eliminationOrder:["B"],stipulation:"FACTION_WAR"});
   await book(crown,"tv-3",[war],[angle("coup","STABLE_EXIT",[first[1]!],[first[0]!],{
    stableId:ids[0],creativeBeat:{kind:"STABLE_EXIT",departure:"EXPULSION_SCENE"},
    scene:{location:"IN_RING",purpose:"EXPLAIN_SPLIT",visual:"NONE"},
   },civilWar)]);
   await mutate(crown,"removeStableMember",{stableId:ids[0],personId:first[2]},400);
   await mutate(crown,"disbandStable",{stableId:ids[1]},400);
   await advance(3);
   expect((await read("SELECT actual_winner_side,actual_finish FROM ppw_completed_show_matches WHERE world_id=$1 AND show_id='tv-3' AND match_id='faction-war'"))[0])
    .toMatchObject({actual_winner_side:"A",actual_finish:"CLEAN_PIN"});
   expect((await read("SELECT count(*)::integer AS pairs FROM ppw_tag_working_pair_appearances WHERE world_id=$1 AND show_id='tv-3'"))[0]?.pairs).toBe(12);
   expect((await read("SELECT kind FROM ppw_gimmick_presentations WHERE world_id=$1 AND person_id='alex-shelley'"))[0]?.kind).toBe("TURN");
   const aftermath=await call(crown,"stables");
   const faction=aftermath.stables.find((stable:{stableId:string})=>stable.stableId===ids[0]);
   expect(faction.status).toBe("ACTIVE");
   expect(faction.currentMembers.map((person:{personId:string})=>person.personId)).not.toContain(first[0]);
   expect(faction.lastCoup?.name).toBe("Will Ospreay");
   expect(faction.lastCoup.status).toBe("WON");
   expect(faction.currentMembers.find((person:{personId:string})=>person.personId===first[1]).role).toBe("LEADER");
   await open("stables");await page.reload();
   await expect(page.getByRole("heading",{name:"Night Shift"})).toBeVisible();
   await capture("faction",".ppw-stable-card:has-text('Night Shift')");
   // Seed exact certified incident receipts to exercise both owner decisions
   // independently of the intentionally rare publication gate.
   const travelId="backstage-world:"+ "1".repeat(32),fineId="backstage-world:"+ "2".repeat(32);
   await read(`INSERT INTO ppw_backstage_curveballs(world_id,promotion_id,curveball_id,kind,
    opened_week_index,due_week_index,source_show_id,person_id,status,fine_contract_id,fine_amount)
    VALUES($1,$2,$3,'TRAVEL',3,4,'tv-3','samoa-joe','PENDING',NULL,NULL),
    ($1,$4,$5,'WELLNESS',3,4,'atlas-3','talent-1-0','PENDING','deal-talent-1-0',125)`,
    [worldId,promotionId,travelId,rivalPromotionId,fineId]);
   const travelMail=(await call(crown,"backstage",{inboxOnly:true})).worldMessages.find((m:{id:string})=>m.id===travelId);
   expect(travelMail?.curveball).toMatchObject({kind:"TRAVEL",status:"PENDING",dueWeekIndex:3,canRespond:true});
   expect((await call(atlas,"backstage",{inboxOnly:true})).worldMessages.some((m:{id:string})=>m.id===travelId)).toBe(false);
   await mutate(atlas,"respondBackstageCurveball",{promotionId,mailId:travelId,decision:"COMMIT"},400);
   await book(crown,"tv-4",[bout("travel-blocked",[[first[0]!],[first[1]!]])],[],400);
   await open("backstage");await page.reload();
   await page.getByRole("button",{name:new RegExp(travelMail.subject)}).click();
   await capture("travel-incident",".ppw-backstage-world-thread");
   const [travelDecision]=await Promise.all([
    page.waitForResponse(response=>response.url().endsWith("/api/card")&&
     response.request().postDataJSON()?.method==="respondBackstageCurveball"),
    page.getByRole("button",{name:"Rework the card",exact:true}).click(),
   ]);
   expect(await travelDecision.json()).toMatchObject({status:"APPLIED"});
   await expect(page.getByText(/Current.week|Rebook|Acknowledged|Unavailable|Deliver by/i).first()).toBeVisible();
   await book(atlas,"atlas-4",[bout("wellness-blocked",[["talent-1-0"],["talent-1-1"]])],[],400);
   const fineMail=(await call(atlas,"backstage",{inboxOnly:true})).worldMessages.find((m:{id:string})=>m.id===fineId);
   expect(fineMail?.curveball).toMatchObject({kind:"WELLNESS",status:"PENDING",fineAmount:125});
   expect(fineMail?.subject).toBe("Wellness policy decision");
   expect(JSON.stringify(fineMail)).not.toMatch(/fictional PPW scenario|in-game wellness|no real-world claim/i);
   await atlas.tab.goto(origin+"/#/backstage");
   await atlas.tab.getByRole("button",{name:new RegExp(fineMail.subject)}).click();
   await capture("wellness-incident",".ppw-backstage-world-thread",atlas.tab);
   await atlas.tab.getByRole("button",{name:"Fine $125 instead",exact:true}).click();
   await expect(atlas.tab.getByText(/Fine selected/)).toBeVisible();
   await book(crown,"tv-4",[bout("trios-faction-war",[first.slice(1),second.slice(0,3)],{
    ruleset:"ELIMINATION",eliminationOrder:["A"],scriptedWinnerSide:"B",stipulation:"FACTION_WAR",
   })]);
   await advance(4);
   expect((await read("SELECT actual_winner_side FROM ppw_completed_show_matches WHERE world_id=$1 AND show_id='tv-4' AND match_id='trios-faction-war'"))[0])
    .toMatchObject({actual_winner_side:"B"});
   expect((await read("SELECT fine_settled_amount FROM ppw_backstage_curveballs WHERE world_id=$1 AND curveball_id=$2",[worldId,fineId]))[0])
    .toMatchObject({fine_settled_amount:125});
   expect((await read("SELECT count(*)::integer AS count FROM ppw_ledger_events WHERE world_id=$1 AND event_type='DISCIPLINARY_FINE'"))[0])
    .toMatchObject({count:1});
   expect((await read("SELECT current_reign_id FROM ppw_championships WHERE world_id=$1 AND championship_id='crown-world'"))[0])
    .toMatchObject({current_reign_id:"initial-reign"});
  }finally{await secondContext.close();}
 }finally{
  await host?.close();
  await db.close();
 }
});
