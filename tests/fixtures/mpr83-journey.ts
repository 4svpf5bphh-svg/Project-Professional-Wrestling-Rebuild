import {randomUUID} from "node:crypto";
import {mkdir} from "node:fs/promises";
import {resolve} from "node:path";
import {expect,test,type Locator} from "@playwright/test";
import {postgresPool,withSqlClient} from "../../src/db/postgres.js";
import {bookingHistoryState} from "../../src/web/host-navigation.js";
import {saveRightHandPreference} from "../../src/db/right-hand.js";
import {startMilestone8Host} from "./milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId,seedMilestone8World} from "./milestone8-local-world.js";

export function signedJourney(kind:"LAST_CHANCE"|"RETURN_MATCH"|"CONSENT"){
 test.skip(!process.env.PPW_M8_DATABASE_URL,"Use migrated disposable PostgreSQL.");
 test("signed career · "+kind,async({page},info)=>{
  const url=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href,db=postgresPool(url);
  const worldId="career-"+randomUUID();
  const sql=(query:string)=>withSqlClient(db.pool,tx=>tx.query(query,[worldId]));
  await seedMilestone8World(db.pool,worldId,{commercial:true});
  await saveRightHandPreference(db.pool,{worldId,promotionId,playerId:managerId},{character:"BRICK",editorialOptIn:false});
  if(kind==="CONSENT"){
   await sql("UPDATE ppw_contracts SET creative_control=CASE WHEN person_id='samoa-joe' THEN 'FULL_APPROVAL' ELSE 'PROTECTED_FINISHES' END WHERE world_id=$1 AND person_id IN ('samoa-joe','will-ospreay')");
   await sql(`UPDATE ppw_people SET morale=CASE WHEN person_id='samoa-joe' THEN 99 ELSE 2 END,
    fatigue=5,contract_priorities='{"money":5,"role":75,"prestige":5,"schedule":5,"loyalty":5,"exposure":5}'
    WHERE world_id=$1 AND person_id IN ('samoa-joe','will-ospreay')`);
  }
  const host=await startMilestone8Host(resolve("."),url,worldId);
  const directory=process.env.PPW_M8_EVIDENCE??info.outputPath("screens");
  const shot=async(label:string,element:Locator)=>{
   await mkdir(directory,{recursive:true});
   for(const width of [320,390,430]){
    await page.setViewportSize({width,height:844});
    await expect(element).toBeVisible();
    await element.evaluate(e=>e.scrollIntoView({block:"center",behavior:"instant"}));
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
    expect(await element.evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThanOrEqual(2);
    await page.screenshot({animations:"disabled",path:resolve(directory,label+"-"+width+".png")});
   }
  };
  try{
   await page.goto(host.origin+"/#/home");
   await page.getByLabel("Player ID").fill(managerId);
   await page.getByLabel("Private access code").fill(accessCode);
   await page.getByRole("button",{name:"Sign in",exact:true}).click();
   await expect(page.getByRole("navigation",{name:"Promotion navigation"})).toBeVisible();
   const headers={origin:host.origin,"x-ppw-csrf":(await (await page.request.get(host.origin+"/api/session")).json()).csrfToken};
   let week=1;
   const call=async(method:string,fields:Record<string,unknown>={})=>{
    const response=await page.request.post(host.origin+"/api/card",{headers,data:{worldId,promotionId,method,showId:"tv-"+week,...fields}});
    return response.json();
   };
   const open=async()=>{
    await page.evaluate(state=>history.pushState(state,"","#/card"),bookingHistoryState(worldId,promotionId,"tv-"+week));
    await page.reload();
    await expect(page.getByRole("button",{name:"Skeletons",exact:true})).toBeVisible();
   };
   const edit=async()=>{
    await open();
    await page.getByRole("button",{name:/Edit match in slot 1/}).click();
    const next=page.getByRole("button",{name:"Next · Creative",exact:true});
    if(await next.isVisible())await next.click();
   };
   const initial=await call("load");
   const programmeId=initial.programmes[0].programmeId;
   const participants=["samoa-joe","will-ospreay"].map(personId=>({personId,contractId:"deal-"+personId}));
   const save=async(terms:Record<string,unknown>,winner="A")=>call("save",{expectedRevision:(await call("load")).worldRevision,requestId:randomUUID(),
    runningOrder:["main"],segments:[],matches:[{slotId:"main",payload:{matchType:"SINGLES",family:"INDIVIDUAL",participants,
     sides:participants.map((person,i)=>({sideId:i?"B":"A",participants:[person]})),
     scriptedWinnerSide:winner,plannedFinish:"CLEAN_PIN",intent:"COMPETITIVE",plannedLengthMinutes:19,championshipId:"crown-world",...terms}}]});
   const advance=async()=>{
    const ready=await call("ready",{requestId:randomUUID(),expectedRevision:(await call("load")).worldRevision,confirmReadyToRun:true});
    expect(ready,JSON.stringify(ready)).toMatchObject({status:"APPLIED"});
    for(let i=0;i<12;i++){
     const operation=await (await page.request.post(host.origin+"/api/playtest-week",{headers,data:{confirm:"ADVANCE_SHARED_WORLD",year:1,week}})).json();
     if(operation.status==="PUBLISHED"){week++;return;}
     expect(operation.status,JSON.stringify(operation)).toBe("LIMIT_REACHED");
    }
    throw Error("Publication not completed");
   };
   const clause={kind,weeks:2,championId:"samoa-joe",challengerId:"will-ospreay",programmeId};
   const saved=await save(kind==="CONSENT"?{}:{storyClause:clause});
   expect(saved,JSON.stringify(saved)).toMatchObject({status:"APPLIED"});
   if(kind==="CONSENT"){
    await open();
    await page.getByRole("button",{name:"Ask Will Ospreay",exact:true}).click();
    await expect(page.getByText("DECLINED",{exact:true}).first()).toBeVisible();
    await page.getByRole("button",{name:"Edit this match"}).last().click();
    const choice=page.getByRole("button",{name:"Try a protected finish"});
    await shot("refusal",choice);
    await choice.click();
    const dialog=page.getByRole("dialog",{name:"Edit match"});
    await expect(dialog.getByText("Recheck needed").first()).toBeVisible();
    await dialog.getByRole("button",{name:"Ask Samoa Joe about this draft"}).click();
    await expect(dialog.locator(".ppw-card-consent-replies")).toContainText("agreed to this draft");
    const before=await call("load");
    expect(before.slots[0].payload.plannedFinish).toBe("CLEAN_PIN");
    expect((await save({plannedFinish:"PROTECTED_FINISH"})).status).toBe("APPLIED");
    const approved=await call("load");
    expect(approved.creativeConcerns).toMatchObject([{personId:"samoa-joe",decision:"APPROVED"}]);
    expect(approved.slots[0].payload.scriptedWinnerSide).toBe("A");
    expect((await save({plannedFinish:"FLASH_PIN"})).status).toBe("APPLIED");
    expect((await call("load")).creativeConcerns[0].decision).toBe("NOT_REQUESTED");
    return;
   }
   expect((await call("load")).slots[0].payload.storyClause).toEqual(clause);
   expect(await sql("SELECT status FROM ppw_story_commitments WHERE world_id=$1")).toHaveLength(0);
   if(kind==="LAST_CHANCE"){
    await edit();
    await shot("terms",page.getByRole("button",{name:/Title condition/}));
   }
   await advance();
   const active=(await call("load")).championships[0].story;
   expect(active).toMatchObject({status:"PROMISED",kind,due:2});
   expect((await call("programmes")).programmes[0].story).toEqual(active);
   const book=await call("backstagePromises",{view:"OUTSTANDING"});
   expect(book.entries.some((x:{id:string})=>x.id==="story:"+active.id)).toBeTruthy();
   console.log("Promises",JSON.stringify(host.samples.at(-1)));
   if(kind==="LAST_CHANCE"){
    expect((await save({})).status).not.toBe("APPLIED");
    expect((await save({storyOverride:"0".repeat(32)})).status).not.toBe("APPLIED");
   }
   await sql(`INSERT INTO ppw_backstage_requests(world_id,request_id,promotion_id,person_id,kind,created_week_index,observed_losses,source_contract_id)
    VALUES($1,'cold-run','promotion-009','will-ospreay','LOSS_STREAK',1,2,'deal-will-ospreay')`);
   const decision=kind==="LAST_CHANCE"?"TALK":"PROMISE_APPEARANCE";
   const decided=await call("backstageDecision",{requestId:randomUUID(),expectedRevision:(await call("load")).worldRevision,conversationId:"cold-run",decision});
   expect(decided,JSON.stringify(decided)).toMatchObject({status:"APPLIED"});
   const rematch=await save(kind==="LAST_CHANCE"?{storyOverride:active.id}:{},"B");
   expect(rematch,JSON.stringify(rematch)).toMatchObject({status:"APPLIED"});
   if(kind==="LAST_CHANCE"){
    await edit();
    await shot("override",page.getByRole("button",{name:"Withdraw override"}));
   }
   await advance();
   const expected=kind==="LAST_CHANCE"?"BROKEN":"FULFILLED";
   const outcome=await sql("SELECT status,trust_delta FROM ppw_story_commitments WHERE world_id=$1");
   expect(outcome).toMatchObject([{status:expected,trust_delta:kind==="LAST_CHANCE"?-1:0}]);
   if(kind==="RETURN_MATCH"){
    expect(await sql("SELECT trust_delta FROM ppw_backstage_requests WHERE world_id=$1 AND request_id='cold-run'")).toEqual([{trust_delta:2}]);
    expect(await sql("SELECT trust FROM ppw_backstage_promotion_trust WHERE world_id=$1 AND person_id='will-ospreay' AND promotion_id='promotion-009'")).toEqual([{trust:52}]);
   }
   expect(await sql("SELECT continuity FROM ppw_right_hand_packets WHERE world_id=$1 AND week_index=2")).toMatchObject(
    [{continuity:{state:"FOLLOW_UP",result:"WIN",decision,name:"Will Ospreay"}}]);
   const thread=await call("backstage",{personId:"will-ospreay"});
   console.log("Selected",JSON.stringify(host.samples.at(-1)),thread.episodes);
   expect(thread.episodes.map((e:{kind:string})=>e.kind)).toEqual(expect.arrayContaining(["LOSS","REQUEST","ANSWER","WIN"]));
   const reply=thread.conversations.find((r:{conversationId:string})=>r.conversationId==="cold-run");
   if(decision==="TALK")expect(reply.editorialReply).toContain("win against Samoa Joe");
   else expect(reply.status).toBe("FULFILLED");
   const history=await call("backstagePromises",{view:"HISTORY"});
   expect(history.entries).toContainEqual(expect.objectContaining({id:"story:"+active.id,status:expected}));
   expect(await sql("SELECT status,trust_delta FROM ppw_story_commitments WHERE world_id=$1")).toEqual(outcome);
   expect(await sql("SELECT count(*)::int n FROM ppw_ledger_events WHERE world_id=$1 AND payload->>'conversationId' LIKE 'story:%'")).toEqual([{n:1}]);
   if(kind==="LAST_CHANCE"){
    await page.goto(host.origin+"/#/roster");
    await page.reload();
    await page.locator(".ppw-directory-list .ppw-wrestler-card").filter({hasText:"Will Ospreay"}).first().click();
    const summary=page.getByText("Recent weeks here");
    await summary.click();
    await shot("memory",page.getByText(/Won against Samoa Joe/).first());
   }
   expect(host.providerRequests).toBe(0);
  }finally{await host.close();await db.close();}
 });
}
