import {randomUUID} from "node:crypto";
import {resolve} from "node:path";
import {expect,test} from "@playwright/test";
import {consumeShowAppearances} from "../../src/db/appearance-consumption.js";
import {postgresPool} from "../../src/db/postgres.js";
import {resolveCanonicalShow} from "../../src/db/resolve-canonical-show.js";
import {withWorldTransaction} from "../../src/db/transaction.js";
import {resultsHistoryState} from "../../src/web/host-navigation.js";
import {assignPerformer,buildBookedMatch,newEditorMatch} from "../../src/ui/card-editor-model.js";
import {addSegmentPerson,buildEditorSegment,newEditorSegment} from "../../src/ui/card-segment-model.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId} from "../fixtures/milestone8-local-world.js";
import {revealAllOwnedResults} from "../fixtures/reveal-results.js";
import {seedFidelityWorld} from "../fixtures/mpr81-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Disposable PostgreSQL only");

const width=Number(process.env.PPW_M8_WIDTH??390);
test("signed mystery, payoff, follow-up and exile return at "+width+"px",async({page},info)=>{
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const worldId="mpr14-mobile-"+randomUUID(),db=postgresPool(database);
 await seedFidelityWorld(db.pool,worldId);
 const host=await startMilestone8Host(resolve("."),database,worldId);
 const go=(route:string)=>page.goto(host.origin+"/#/"+route);
 const button=(name:string)=>page.getByRole("button",{name,exact:true});
 const pick=(personId:string)=>({personId,contractId:"deal-"+personId});
 const wrestler=(personId:string)=>({kind:"PERSON",refId:personId});
 const a=pick("aj-styles"),b=pick("kurt-angle");
 const scope={worldId,promotionId};
 const capture=async(name:string)=>{
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),name).toBeLessThanOrEqual(1);
  await page.screenshot({animations:"disabled",path:resolve(process.env.PPW_M8_EVIDENCE??info.outputPath("screens"),name+"-"+width+".png")});
 };
 try{
  await page.setViewportSize({width,height:844});
  await page.addInitScript(()=>localStorage.setItem("ppw.booking.editorMode","guided"));
  await page.emulateMedia({reducedMotion:"reduce"});
  await go("home");
  await page.getByLabel("Player ID").fill(managerId);
  await page.getByLabel("Private access code").fill(accessCode);
  await button("Sign in").click();
  await expect(page.locator(".ppw-home-priorities")).toBeVisible();
  const session=await (await page.request.get(host.origin+"/api/session")).json();
  const headers={origin:host.origin,"x-ppw-csrf":session.csrfToken};
  const rpc=async(method:string,fields:Record<string,unknown>={})=>{
   const response=await page.request.post(host.origin+"/api/card",{headers,data:{...scope,method,...fields}});
   const body=await response.json();
   expect(response.status(),method+" "+JSON.stringify(body).slice(0,220)).toBe(200);
   return body;
  };
  const mutate=async(method:string,fields:Record<string,unknown>)=>{
   const workspace=await rpc("programmes");
   const result=await rpc(method,{expectedRevision:workspace.worldRevision,requestId:randomUUID(),...fields});
   expect(result.status,method).toBe("APPLIED");
   return result;
  };
  const certify=async(week:number,showId:string,slots:number)=>{
   const prepared=await mutate("ready",{showId});
   await withWorldTransaction(db.pool,async tx=>{
    await tx.query("UPDATE ppw_booking_drafts SET status='SUBMITTED' WHERE world_id=$1 AND draft_id=$2",[worldId,showId]);
    await tx.query("UPDATE ppw_worlds SET phase='RESOLVING' WHERE world_id=$1",[worldId]);
    await tx.query(`INSERT INTO ppw_week_resource_clearances(world_id,year,week,eligible_promotions,inspected_slots,command_request_id)
     VALUES($1,1,$2,1,$3,$4)`,[worldId,week,slots,showId]);
   });
   expect((await consumeShowAppearances(db.pool,{...scope,showId,playerId:"system",requestId:"charge-"+showId,
    expectedRevision:prepared.revision})).status).toBe("APPLIED");
   expect(await resolveCanonicalShow(db.pool,{...scope,showId,year:1,week,resolutionId:showId})).toBe("RECORDED");
   await withWorldTransaction(db.pool,tx=>tx.query(
    "UPDATE ppw_worlds SET phase='OPEN',week=$2,revision=revision+1 WHERE world_id=$1",[worldId,week+1]));
  };

  const opened=await mutate("startProgramme",{sideA:[wrestler(a.personId)],sideB:[wrestler(b.personId)]});
  const programmeId=opened.result.programmeId;
  const openRivalry=async(lane:"Story"|"Plan")=>{
   await go("programmes");
   await button("Manage AJ Styles vs Kurt Angle").click();
   await button(lane).click();
  };
  await openRivalry("Story");
  await page.getByText("Choose or change story blueprint",{exact:true}).click();
  await button("Mystery Attacker").click();
  await button("Save story direction").click();
  await expect(page.getByText("Story direction saved.",{exact:false})).toBeVisible();
  await capture("signed-blueprint");

  // The same published cast and actual Booking Room slot validators serve all
  // widths. Keep each week's order explicit so the reveal uses an aired attack.
  const segment=(slotId:string,kind:"ATTACK"|"INTERVIEW"|"CONFRONTATION",
   purpose:"MYSTERY_ATTACK"|"REVEAL_MOTIVATION"|"REVEAL_ATTACKER")=>{
   let angle=addSegmentPerson(newEditorSegment(slotId,kind),"actors",a);
   if(kind!=="INTERVIEW")angle=addSegmentPerson(angle,"targets",b);
   angle.scene={...angle.scene!,purpose};
   return {slotId,payload:buildEditorSegment(angle),programmeId};
  };
  const match=(slotId:string,intent:"STORY"|"EPIC")=>{
   const draft=assignPerformer(assignPerformer(newEditorMatch(slotId,"SINGLES"),0,0,a),1,0,b);
   draft.intent=intent;
   draft.winnerSide=0;
   if(intent==="STORY"){draft.storyIntent="KEEP_GOING";draft.plannedFinish="TIME_LIMIT_DRAW";}
   return {slotId,payload:buildBookedMatch(draft)};
  };
  const opener=assignPerformer(assignPerformer(newEditorMatch("opener","SINGLES"),0,0,pick("alex-shelley")),1,0,pick("chris-sabin"));
  opener.winnerSide=0;
  await mutate("save",{showId:"tv-1",matches:[{slotId:"opener",payload:buildBookedMatch(opener)}],
   segments:[],runningOrder:["opener"]});
  await openRivalry("Plan");
  await page.locator('[data-beat-id="unseen-attack"]').click();
  await expect(page).toHaveURL(/#\/card$/);
  const angle=page.getByRole("dialog",{name:"Edit angle"});
  await angle.getByRole("button",{name:"Next · Script outcome"}).click();
  const briefing=angle.getByRole("button",{name:"Next · Staff briefing"});
  if(await briefing.isVisible())await briefing.click();
  await capture("signed-mystery-booking");
  await angle.getByRole("button",{name:"Complete angle"}).click();
  await page.getByRole("button",{name:/Save card|Save changes/}).click();
  await expect(page.getByText("Show card saved")).toBeVisible();
  await certify(1,"tv-1",2);
  await mutate("save",{showId:"tv-2",matches:[match("build-bout","STORY")],
   segments:[segment("questions","INTERVIEW","REVEAL_MOTIVATION"),segment("reveal","CONFRONTATION","REVEAL_ATTACKER")],
   runningOrder:["questions","build-bout","reveal"]});
  await certify(2,"tv-2",3);
  await mutate("save",{showId:"tv-3",matches:[match("finale","EPIC")],segments:[],runningOrder:["finale"]});
  await mutate("planProgrammeFinale",{programmeId,targetShowId:"tv-3",targetSlotId:"finale",payoff:"DECISIVE_MATCH"});
  await openRivalry("Plan");
  const beats=page.locator(".ppw-programme-next-beats");
  await expect(beats.locator('[data-beat-id="name-the-attacker"]')).toHaveAttribute("data-beat-status","played");
  await expect(beats.locator('[data-beat-id="answer-the-ambush"]')).toHaveAttribute("data-beat-status","booked");
  await capture("signed-mystery-acts");
  await certify(3,"tv-3",1);

  await go("programmes");
  await page.evaluate(state=>history.pushState(state,"","#/results"),resultsHistoryState(worldId,promotionId,"tv-2"));
  await page.reload();
  await revealAllOwnedResults(page);
  await expect(page.getByText(/the mystery attacker/i).first()).toBeVisible();
  await capture("signed-mystery-results");
  await go("programmes");
  await button("Completed").click();
  await page.getByRole("button",{name:/AJ Styles vs Kurt Angle/}).click();
  const aftermath=page.locator(".ppw-programme-aftermath");
  await expect(aftermath).toBeVisible();
  await aftermath.evaluate(node=>node.scrollIntoView({block:"start"}));
  await capture("signed-payoff-aftermath");
  await aftermath.getByRole("button",{name:"Start a follow-up rivalry"}).click();
  await button("Start rivalry").click();
  await expect(page.getByText("New rivalry started")).toBeVisible();
  await expect(button("View previous rivalry")).toBeVisible();
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`UPDATE ppw_contracts SET family='EXCLUSIVE',remaining_dates=NULL
    WHERE world_id=$1 AND promotion_id=$2 AND person_id IN ('alex-shelley','chris-sabin')`,[worldId,promotionId]);
   await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,show_day,
    venue_id,market_id,booking_class,event_type,show_name,show_series_id,event_importance,ticket_strategy)
    SELECT world_id,'tv-5',promotion_id,year,5,'DRAFT',show_day,venue_id,market_id,booking_class,
    event_type,show_name,show_series_id,event_importance,ticket_strategy
    FROM ppw_booking_drafts WHERE world_id=$1 AND draft_id='tv-4'`,[worldId]);
  });
  const exile={...opener,slotId:"exile",matchStakes:{kind:"LOSER_LEAVES_TOWN" as const}};
  await mutate("save",{showId:"tv-4",matches:[{slotId:"exile",payload:buildBookedMatch(exile)}],segments:[],runningOrder:["exile"]});
  await certify(4,"tv-4",1);
  let comeback=newEditorSegment("return","INTERRUPTION");
  comeback=addSegmentPerson(addSegmentPerson(comeback,"actors",pick("chris-sabin")),"targets",pick("alex-shelley"));
  comeback.scene={...comeback.scene!,purpose:"SURPRISE_RETURN"};
  const matches=[match("return-night","EPIC")];
  await mutate("save",{showId:"tv-5",matches,segments:[{slotId:"return",payload:buildEditorSegment(comeback)}],
   runningOrder:["return","return-night"]});
  await certify(5,"tv-5",2);
  const [returned]=await withWorldTransaction(db.pool,tx=>tx.query<{early_return:boolean}>(`SELECT early_return
   FROM ppw_rivalry_exiles WHERE world_id=$1 AND show_id='tv-4' AND returned_show_id='tv-5'`,[worldId]));
  expect(returned?.early_return).toBe(true);
  await go("programmes");
  await page.evaluate(state=>history.pushState(state,"","#/results"),resultsHistoryState(worldId,promotionId,"tv-5"));
  await page.reload();
  await revealAllOwnedResults(page);
  await expect(page.getByText(/Chris Sabin returns/i).first()).toBeVisible();
  await capture("signed-exile-return");
  expect(host.providerRequests).toBe(0);
 }finally{await host.close();await db.close();}
});
