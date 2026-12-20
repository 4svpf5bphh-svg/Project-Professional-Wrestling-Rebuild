import {revealAllOwnedResults} from "../fixtures/reveal-results.js";
import {randomUUID} from "node:crypto";
import {mkdir} from "node:fs/promises";
import {join,resolve} from "node:path";
import {expect,test,type Locator,type Page} from "@playwright/test";
import {postgresPool} from "../../src/db/postgres.js";
import {withWorldTransaction} from "../../src/db/transaction.js";
import type {CompletedShowView} from "../../src/db/show-results-view.js";
import {buildBookedSegmentPayload,type SegmentBookingInput} from "../../src/domain/segment-booking.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId,seedMilestone8World}
 from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Use a migrated disposable PostgreSQL instance.");
const player=(personId:string)=>({personId,contractId:"deal-"+personId});
const ref=(refId:string)=>({kind:"PERSON",refId});
const evidence=process.env.PPW_M8_EVIDENCE;
const baseline=process.env.PPW_M8_BASELINE==="1";

async function capture(page:Page,name:string,target?:Locator){
 if(!evidence)return;
 await mkdir(evidence,{recursive:true});
 const original=page.viewportSize()!;
 for(const width of [320,390,430,1280]){
  await page.setViewportSize({width,height:width>600?900:original.height});
  if(target)await target.scrollIntoViewIfNeeded();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  await page.screenshot({path:join(evidence,name+"-"+width+".png"),animations:"disabled"});
 }
 await page.setViewportSize(original);
}

test("a signed season preserves the booker's decisions, crowd memory and offline coverage",async({page})=>{
 const url=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const worldId="m10-fans-"+randomUUID();
 const db=postgresPool(url);
 try{
  await seedMilestone8World(db.pool,worldId,{commercial:true});
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`UPDATE ppw_people SET popularity=57,recognition=66 WHERE world_id=$1 AND person_id='will-ospreay'`,[worldId]);
   await tx.query(`UPDATE ppw_promotions SET ai_risk_tolerance=42,ai_match_quality_preference=48,ai_star_preference=48
    WHERE world_id=$1 AND promotion_id=$2`,[worldId,promotionId]);
  });
  const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),url,worldId);
  const visit=(route:string)=>page.goto(host.origin+"/#/"+route);
  try{
   await visit("home");
   await page.getByRole("textbox",{name:"Player ID"}).fill(managerId);
   await page.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
   await page.getByRole("button",{name:"Sign in",exact:true}).tap();
   await expect(page.locator(".ppw-shell-brand strong")).toHaveText("Crown Wrestling");
   const session=await (await page.request.get(host.origin+"/api/session")).json();
   const headers={origin:host.origin,"x-ppw-csrf":session.csrfToken};
   async function post(path:string,data:Record<string,unknown>){
    const res=await page.request.post(host.origin+path,{headers,data,timeout:60_000});
    const payload=await res.json();
    expect(res.ok(),JSON.stringify(payload)).toBe(true);
    return payload;
   }
   const card=(method:string,showId:string,fields:Record<string,unknown>={})=>
    post("/api/card",{worldId,promotionId,showId,method,...fields});
   const start=await card("load","tv-1");
   const solo=await card("startProgramme","tv-1",{requestId:"solo",expectedRevision:start.worldRevision,
    programmeFormat:"SOLO",sideA:[ref("aj-styles")],sideB:[]});
   expect(solo.status).toBe("APPLIED");
   const existing=await card("programmes","tv-1");
   const rival=existing.programmes.find((p:{programmeFormat:string})=>p.programmeFormat==="RIVALRY");
   expect(rival).toBeTruthy();
   const rivalry=rival.programmeId as string;
   const promo:SegmentBookingInput={slotId:"promo",position:1,kind:"PROMO",actorIds:["aj-styles"],
    targetIds:[],outcome:"HAPPENS",scriptedActions:[{action:"SPEAK",by:"aj-styles",
     line:"AJ Styles should hint that his career is slowing down. So he will wrestle like it is his last chance."}]};
   const brawl:SegmentBookingInput={slotId:"brawl",position:0,kind:"INTERRUPTION",actorIds:["samoa-joe"],
    targetIds:["will-ospreay"],outcome:"HAPPENS",creativeBeat:{kind:"INTERRUPTION",ending:"BRAWL"},
    scene:{location:"INTERVIEW_AREA",purpose:"ASSERT_DOMINANCE",visual:"NONE"},scriptedActions:[
     {action:"ATTACK",by:"samoa-joe",to:"will-ospreay",line:"Uses a steel chair"},
     {action:"FIGHT_BACK",by:"will-ospreay",to:"samoa-joe"}]};
   const segment=(input:SegmentBookingInput,programmeId:string)=>({slotId:input.slotId,programmeId,
    payload:buildBookedSegmentPayload(input,[...input.actorIds,...input.targetIds].map(player))});
   const comparison=segment(promo,solo.result.programmeId);
   const conflict=segment(brawl,rivalry);
   const people=[player("samoa-joe"),player("will-ospreay")];
   const technical=[player("alex-shelley"),player("chris-sabin")];
   const bout=(cast:typeof people,finish:string,intent:string,winner="A",championshipId?:string)=>({
    matchType:"SINGLES",family:"INDIVIDUAL",participants:cast,sides:[
     {sideId:"A",participants:[cast[0]]},{sideId:"B",participants:[cast[1]]}],
    scriptedWinnerSide:winner,plannedFinish:finish,intent,plannedLengthMinutes:intent==="STORY"?9:16,
    ...(finish==="FOREIGN_OBJECT"?{cheatingWrestlerId:cast[0]!.personId}:{}),
    ...(championshipId?{championshipId}:{})
   });
   async function prepare(showId:string,matches:unknown[],segments:typeof comparison[],runningOrder:string[],finale?:string){
    const edit=await card("load",showId);
    const saved=await card("save",showId,{requestId:"save-"+showId,expectedRevision:edit.worldRevision,
     matches,segments,runningOrder});
    expect(saved,saved.error).toMatchObject({status:"APPLIED"});
    let revision=saved.revision;
    if(finale){
     const planned=await card("planProgrammeFinale",showId,{requestId:"payoff-"+showId,
      expectedRevision:revision,programmeId:finale,targetShowId:showId,targetSlotId:"main",payoff:"TITLE_SHOWDOWN"});
     expect(planned,planned.error).toMatchObject({status:"APPLIED"});
     revision=planned.revision;
    }
    const ready=await card("ready",showId,{requestId:"ready-"+showId,expectedRevision:revision,confirmReadyToRun:true});
    expect(ready,ready.error).toMatchObject({status:"APPLIED"});
   }
   async function advance(week:number){
    let settled=false;
    for(let i=0;i<16;i++){
     const result=await post("/api/playtest-week",{confirm:"ADVANCE_SHARED_WORLD",year:1,week});
     if(result.status==="PUBLISHED"){settled=true;break;}
     expect(result.status).toBe("LIMIT_REACHED");
    }
    expect(settled).toBe(true);
   }
   const first=[{slotId:"technical",payload:bout(technical,"CLEAN_PIN","TECHNICAL")},
    {slotId:"main",payload:bout(people,"FOREIGN_OBJECT","STORY")}];
   await prepare("tv-1",first,[conflict,comparison],["technical","brawl","promo","main"]);
   const planner=await card("planner","tv-1");
   if(!baseline){
    expect(planner.activeProgrammes).toContainEqual({programmeId:solo.result.programmeId,name:"AJ Styles · Solo journey"});
    expect(planner.weeks[0].shows[0].programmeChapters).toContainEqual(expect.objectContaining({name:"AJ Styles · Solo journey"}));
   }
   await visit("planner");
   await expect(page.locator(".ppw-planner-week").first()).toBeVisible();
   await capture(page,"programme-planning");
   await advance(1);
   const show=await card("results","tv-1") as CompletedShowView;
   const main=show.entries.find(e=>e.slotId==="main")!;
   expect(main).toMatchObject({outcome:"FOREIGN_OBJECT",matchContext:{winnerNames:["Samoa Joe"]}});
   const angle=show.entries.find(e=>e.slotId==="brawl")!;
   const soloAngle=show.entries.find(e=>e.slotId==="promo")!;
   if(!baseline){
    expect(angle.headline).toMatch(/Joe and Will Ospreay erupt into a brawl/);
    expect(angle.summary).toMatch(/steel chair.*Ospreay fought back/);
    expect(angle.summary).not.toMatch(/The action unfolded|The intention was|“Uses/);
    expect(soloAngle.summary).toMatch(/AJ Styles hinted.*vowed to wrestle/);
    expect(soloAngle.summary).not.toMatch(/should hint|Side B/);
    expect(main.audienceReaction?.taste).toBe("STORIES");
    expect(main.audienceReaction?.reason).toBe("HEEL_HEAT");
    expect(main.audienceReaction?.supportedUnderdogIds).toEqual(["will-ospreay"]);
    expect(show.entries[0]?.audienceReaction?.investment).not.toBe(main.audienceReaction?.investment);
   }
   await visit("home");
   await page.getByRole("button",{name:/Read Ascension/}).first().tap();
   if(!baseline)await revealAllOwnedResults(page);
   // Show Director's Final Bell lists every certified segment and opens each one.
   await expect(page.getByRole("heading",{name:"Full results"})).toBeVisible();
   await capture(page,"ringside-highlights",page.locator(".sd-summary"));
   await page.locator(".sd-summary").getByRole("button",{name:/^01 /}).tap();
   await expect(page.locator(".ppw-ringside-slot").first()).toBeVisible();
   if(!baseline)await expect(page.locator(".ppw-ringside-slot[data-slot-id='brawl']")).toContainText("steel chair");
   await capture(page,"ringside-brawl",page.locator(".ppw-ringside-slot[data-slot-id='brawl']"));
   await capture(page,"ringside-promo",page.locator(".ppw-ringside-slot[data-slot-id='promo']"));
   await page.getByRole("button",{name:"After the Bell"}).tap();
   await capture(page,"after-the-bell");
   await page.reload();
   expect(await card("results","tv-1")).toMatchObject({entries:show.entries});
   expect(host.providerRequests).toBe(0);

   await prepare("tv-2",[{slotId:"main",payload:bout(people,"CLEAN_PIN","STORY")}],[],["main"]);
   await prepare("the-lottery",[{slotId:"main",payload:bout(people,"CLEAN_PIN","STORY","B","crown-world")}],[],["main"],rivalry);
   await advance(2);
   const title=await card("results","the-lottery") as CompletedShowView;
   expect(title.audience?.format).toBe("PPV");
   expect((await card("results","tv-2")).audience.format).toBe("TV");
   expect(title.entries[0]?.fallout?.title).toMatchObject({changed:true,winnerName:"Will Ospreay"});
   if(!baseline){
    expect(title.entries[0]?.programmeChapters?.[0]).toMatchObject({precedingAngles:1,precedingMatches:1,finaleCrowd:expect.any(Number)});
   }
   await visit("home");
   await page.getByRole("button",{name:/Read The Lottery/}).first().tap();
   if(!baseline)await revealAllOwnedResults(page);
   // Show Director celebrates the certified title change with the belt artwork.
   await expect(page.locator(".sd-celebrate img").first()).toBeVisible();
   await capture(page,"championship-change");
   await visit("news");
   await expect(page.getByRole("button",{name:"Official News"})).toBeVisible();
   // MPR13 may open the certified title change as a full-screen Breaking news
   // moment when the page settles before any touch. Dismiss it if it appears.
   const breaking=page.getByRole("dialog",{name:/^Breaking news · /});
   await page.addLocatorHandler(breaking,async()=>{
    await breaking.getByRole("button",{name:"Continue"}).tap();
    await expect(breaking).toHaveCount(0);
   });
   await expect(page.locator(".ppw-hot-tag-thread").first()).toBeVisible();
   await capture(page,"official-news");
   const thread=page.locator(".ppw-hot-tag-thread").first();
   await thread.locator("summary").tap();
   await expect(thread.locator(".ppw-hot-tag-news-post").first()).toBeVisible();
   await thread.scrollIntoViewIfNeeded();await capture(page,"hot-tag");
   await page.getByRole("button",{name:"Dirt Sheets"}).tap();
   await expect(page.getByRole("button",{name:"Dirt Sheets"})).toHaveAttribute("aria-current","page");
   await capture(page,"dirt-sheets");
   await advance(3);
   await prepare("tv-4",[{slotId:"main",payload:bout(technical,"CLEAN_PIN","COMPETITIVE")}],[],["main"]);
   await advance(4);
   const results=await withWorldTransaction(db.pool,tx=>tx.query<{week:number;certified:number}>(`
    SELECT w.week,(SELECT count(*)::integer FROM ppw_week_resolution_seals s WHERE s.world_id=w.world_id) AS certified
    FROM ppw_worlds w WHERE w.world_id=$1`,[worldId]));
   expect(results).toEqual([{week:5,certified:4}]);
   expect(host.providerRequests).toBe(0);
  }finally{await host.close();}
 }finally{await db.close();}
});
