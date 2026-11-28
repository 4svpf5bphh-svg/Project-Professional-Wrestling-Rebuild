import {randomUUID} from "node:crypto";
import {mkdir,writeFile} from "node:fs/promises";
import {join,resolve} from "node:path";
import {expect,test,type Locator,type Page} from "@playwright/test";
import {postgresPool} from "../../src/db/postgres.js";
import {withWorldTransaction} from "../../src/db/transaction.js";
import type {CompletedShowView} from "../../src/db/show-results-view.js";
import {GIMMICK_CATALOG,gimmickUsableBy} from "../../src/content/gimmick-catalog.js";
import {evaluatePersonaConsent} from "../../src/domain/portable-persona-consent.js";
import {buildBookedSegmentPayload} from "../../src/domain/segment-booking.js";
import type {readWrestlerProfile} from "../../src/db/wrestler-profile.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId,rivalManagerId,
 rivalPromotionId,seedMilestone8World} from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Use a migrated disposable PostgreSQL database.");
const baseline=process.env.PPW_M8_BASELINE==="1";
const ordinary=process.env.PPW_M11_VARIANT==="ordinary";
const evidence=process.env.PPW_M8_EVIDENCE;
const prospect="will-ospreay",veteran="samoa-joe";
type Profile=Awaited<ReturnType<typeof readWrestlerProfile>>;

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

test("a signed thirteen-week season develops a prospect through certified opportunities",async({page,browser})=>{
 const url=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const worldId=process.env.PPW_M11_FIXTURE??"m11-career-"+randomUUID();
 const db=postgresPool(url);
 try{
  await seedMilestone8World(db.pool,worldId,{commercial:true,secondManager:true,companies:3});
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`UPDATE ppw_people SET career_stage='PROSPECT',biological_age=21,
    career_experience=12,development_aptitude=88,popularity=52,recognition=50,
    match_craft=77,overness=46,contract_priorities='{"money":1,"role":1,"prestige":1,"schedule":1,"loyalty":1,"exposure":1}'
    WHERE world_id=$1 AND person_id=$2`,[worldId,prospect]);
   await tx.query(`UPDATE ppw_people SET career_stage='VETERAN',biological_age=39,
    career_experience=74,development_aptitude=51,match_craft=92
    WHERE world_id=$1 AND person_id=$2`,[worldId,veteran]);
   await tx.query(`UPDATE ppw_people SET in_ring_quality=22,match_craft=20,presentation=25,
    popularity=23,recognition=22,momentum=20 WHERE world_id=$1 AND person_id='ricochet'`,[worldId]);
   await tx.query(`INSERT INTO ppw_wrestler_relationships
    (world_id,person_a_id,person_b_id,professional_trust,familiarity)
    VALUES($1,$2,$3,69,24)`,[worldId,veteran,prospect]);
   await tx.query(`INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,family,status,
    remaining_dates,expires_week_index,appearance_fee,weekly_guarantee)
    VALUES($1,'atlas-ospreay',$2,$3,'LIMITED_NON_EXCLUSIVE','SIGNED',8,7,1250,0)`,
    [worldId,prospect,rivalPromotionId]);
   await tx.query(`INSERT INTO ppw_people(world_id,person_id,name,booking_division,career_stage,
    biological_age,career_experience,development_aptitude,in_ring_quality,match_craft,
    presentation,popularity,recognition,momentum,stamina,safety,morale,wear,fatigue)
    VALUES($1,'scout-fixture','Mara Vale','WOMEN','PROSPECT',20,7,83,69,51,80,22,15,34,82,79,67,1,4)`,[worldId]);
   await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,
    week,status,show_day,venue_id,market_id,booking_class,event_type,show_name,show_series_id,event_importance,ticket_strategy)
    SELECT $1,layout.prefix||n,layout.promotion_id,1,n,'DRAFT',layout.day,layout.arena,'home',
     'REGULAR','REGULAR',layout.name,layout.promotion_id||'-flagship',65,'STANDARD'
    FROM generate_series(5,13) n CROSS JOIN (VALUES
     ('tv-',$2::text,3,'arena-0','Ascension'),
     ('atlas-',$3::text,5,'arena-1','Atlas Live')
    ) layout(prefix,promotion_id,day,arena,name)`,[worldId,promotionId,rivalPromotionId]);
  });
  const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),url,worldId);
  const rivalContext=await browser.newContext({ignoreHTTPSErrors:true});
  const realNow=Date.now;
  let operatorClockOffset=0;
  try{
   const rival=await rivalContext.newPage();
   async function signIn(manager:Page,id:string,brand:string){
    await manager.goto(host.origin+"/#/home");
    await manager.getByRole("textbox",{name:"Player ID"}).fill(id);
    await manager.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
    await manager.getByRole("button",{name:"Sign in",exact:true}).click();
    await expect(manager.locator(".ppw-shell-brand strong")).toHaveText(brand);
    const session=await (await manager.request.get(host.origin+"/api/session")).json();
    const headers={origin:host.origin,"x-ppw-csrf":session.csrfToken};
    return (path:string,data:Record<string,unknown>)=>manager.request.post(host.origin+path,{headers,data,timeout:60_000});
   }
   const ownerPost=await signIn(page,managerId,"Crown Wrestling");
   const rivalPost=await signIn(rival,rivalManagerId,"Atlas Wrestling");
   async function checked(response:ReturnType<typeof ownerPost>){
    const r=await response;
    const payload=await r.json();
    expect(r.ok(),JSON.stringify(payload)).toBe(true);
    return payload;
   }
   const owner=(method:string,fields:Record<string,unknown>={},showId="tv-1")=>
    checked(ownerPost("/api/card",{worldId,promotionId,showId,method,...fields}));
   const other=(method:string,fields:Record<string,unknown>={},showId="atlas-1")=>
    checked(rivalPost("/api/card",{worldId,promotionId:rivalPromotionId,showId,method,...fields}));
   const profile=():Promise<Profile>=>owner("wrestlerProfile",{personId:prospect});
   const edit=async(action:string,fields:Record<string,unknown>={})=>{
    const result=await owner("saveCareerProject",{action,personId:prospect,
     requestId:randomUUID(),expectedRevision:(await profile()).worldRevision,...fields});
    expect(result).toMatchObject({status:"APPLIED"});
   };
   const go=(route:string)=>page.goto(host.origin+"/#/"+route);
   await go("roster");
   const card=page.getByRole("button",{name:/^Will Ospreay/});
   await expect(card).toBeVisible();
   await capture(page,"roster",card);
   await card.click();
   const dossier=page.getByRole("dialog",{name:"Wrestler dossier"});
   await expect(dossier.getByRole("heading",{name:"Will Ospreay"})).toBeVisible();
   await capture(page,"dossier",dossier.getByRole("heading",{name:"Will Ospreay"}));
   await dossier.getByRole("button",{name:"Contract",exact:true}).click();
   await capture(page,"contract",dossier.getByRole("heading",{name:"Contract & availability"}));
   await dossier.getByRole("button",{name:"Career",exact:true}).click();
   await capture(page,"career",dossier.locator("[data-profile-tab=CAREER]:visible").first());
   const start=await profile();
   if(!baseline){
    await dossier.getByRole("button",{name:"Review development"}).click();
    await dossier.getByText("Start a career project",{exact:true}).click();
    await dossier.getByLabel("Learn from a veteran").check();
    await dossier.getByLabel("Samoa Joe").check();
    await dossier.getByRole("button",{name:"Start project"}).click();
    await expect(dossier.getByText("Awaiting the first opportunity")).toBeVisible();
    expect((await profile()).careerProject?.observations).toEqual([]);
    expect((await profile()).matchCraft).toBe(start.matchCraft);
    if(ordinary)await edit("SET",{approach:"TELEVISION"});
    const outside=await other("wrestlerProfile",{personId:prospect});
    expect(outside.careerProject).toBeNull();
    const denied=await rivalPost("/api/card",{worldId,promotionId,showId:"tv-1",
     method:"saveCareerProject",personId:prospect,action:"ABANDON",
     requestId:"other-owner",expectedRevision:(await profile()).worldRevision});
    expect(denied.ok()).toBe(false);
    const ownRequest={action:"SET",approach:"CHARACTER",personId:prospect,
     requestId:"atlas-project",expectedRevision:(await profile()).worldRevision};
    expect(await other("saveCareerProject",ownRequest)).toMatchObject({status:"APPLIED"});
    expect(await other("saveCareerProject",ownRequest)).toMatchObject({status:"REPLAYED"});
    expect((await profile()).careerProject?.approach).toBe(ordinary?"TELEVISION":"MENTORSHIP");
    const sharedChange=await ownerPost("/api/card",{method:"requestPersona",worldId,promotionId,showId:"tv-1",
     personId:prospect,gimmickId:"HERO",requestId:"shared-persona",expectedRevision:(await profile()).worldRevision});
    expect(sharedChange.ok()).toBe(false);
    for(const personId of ["alex-shelley","chris-sabin"]){
     expect(await owner("saveCareerProject",{personId,action:"SET",approach:"PROVING_GROUND",
      requestId:randomUUID(),expectedRevision:(await profile()).worldRevision})).toMatchObject({status:"APPLIED"});
    }
    const overLimit=await ownerPost("/api/card",{method:"saveCareerProject",worldId,promotionId,showId:"tv-1",
     personId:"aj-styles",action:"SET",approach:"TELEVISION",requestId:"career-project-cap",
     expectedRevision:(await profile()).worldRevision});
    expect(await overLimit.json()).toMatchObject({code:"CAREER_PROJECT"});
    for(const personId of ["alex-shelley","chris-sabin"]){
     expect(await owner("saveCareerProject",{personId,action:"ABANDON",
      requestId:randomUUID(),expectedRevision:(await profile()).worldRevision})).toMatchObject({status:"APPLIED"});
    }
   }

   await page.keyboard.press("Tab");
   expect(await dossier.evaluate(root=>root.contains(document.activeElement))).toBe(true);
   await dossier.getByRole("button",{name:"‹ Back",exact:true}).click();
   async function book(call:typeof owner,showId:string,people:string[],winner:"A"|"B",
    intent:string,angle=false){
    const contracted=people.map(personId=>({personId,contractId:"deal-"+personId}));
    const match={matchType:"SINGLES",family:"INDIVIDUAL",participants:contracted,
     sides:[{sideId:"A",participants:[contracted[0]]},{sideId:"B",participants:[contracted[1]]}],
     scriptedWinnerSide:winner,plannedFinish:"CLEAN_PIN",intent,plannedLengthMinutes:intent==="SHOWCASE"?7:17};
    const segments=angle?[{slotId:"interview",payload:buildBookedSegmentPayload({
     slotId:"interview",position:0,kind:"INTERVIEW",actorIds:[prospect],targetIds:[],outcome:"HAPPENS",
     scene:{location:"INTERVIEW_AREA",purpose:"BUILD_CHARACTER",visual:"NONE"}
    },[contracted[0]!])}]:[];
    const loaded=await call("load",{},showId);
    const save=await call("save",{requestId:"save-"+showId,expectedRevision:loaded.worldRevision,
     matches:[{slotId:"main",payload:match}],segments,runningOrder:angle?["interview","main"]:["main"]},showId);
    expect(save).toMatchObject({status:"APPLIED"});
    expect(await call("ready",{requestId:"ready-"+showId,expectedRevision:save.revision,confirmReadyToRun:true},
     showId)).toMatchObject({status:"APPLIED"});
   }
   // A full season exhausts the deployed operator's per-instance limit.
   // Verify its rejection, then elapse that wall-clock window in this local
   // host process. Nightly locks, SQL time, real sessions and receipts remain live.
   async function advanceRequest(week:number){
    const body={confirm:"ADVANCE_SHARED_WORLD",year:1,week};
    const response=await ownerPost("/api/playtest-week",body);
    if(response.status()!==429)return checked(Promise.resolve(response));
    expect(await response.json()).toEqual({error:"Wait before continuing World resolution"});
    operatorClockOffset+=10*60_000+1000;
    Date.now=()=>realNow()+operatorClockOffset;
    return checked(ownerPost("/api/playtest-week",body));
   }
   const outcomes=[];
   for(let week=1;week<=13;week++){
    const main=ordinary?[prospect,"ricochet"]:week===1?[prospect,"ricochet"]:[prospect,veteran];
    if(!baseline&&week===6)await edit("SET",{approach:"TELEVISION"});
    if(!baseline&&week===7)await edit("PAUSE");
    if(!baseline&&week===8)await edit("RESUME");
    if(!baseline&&week===9){
     await edit("SET",{approach:"CHARACTER"});
     if(!ordinary){
      const before=await profile();
      const gimmick=GIMMICK_CATALOG.map(option=>option.id).find(id=>
       id!==before.persona.gimmickId&&gimmickUsableBy(id,before.name)&&evaluatePersonaConsent({
        worldSeed:"8213",personId:prospect,realName:before.name,currentGimmickId:before.persona.gimmickId,
        requestedGimmickId:id,popularity:before.popularity!,recognition:before.recognition!,
        morale:before.morale!,creativeControl:"NONE",weeksSinceChange:8,weekIndex:8
       }).accepted);
      expect(gimmick).toBeTruthy();
      expect(await owner("requestPersona",{personId:prospect,gimmickId:gimmick,
       requestId:"agreed-character",expectedRevision:before.worldRevision})).toMatchObject({
        status:"APPLIED",result:{accepted:true}
       });
      expect(await profile()).toMatchObject({persona:{gimmickId:gimmick,source:"NEGOTIATED"},gimmickReception:50});
     }
    }
    const tv="tv-"+week;
    await book(owner,tv,main,ordinary||week===1?"A":"B",
     ordinary||week===1?"SHOWCASE":"TECHNICAL",week>=9&&!ordinary);
    if(week===2)await book(owner,"the-lottery",["aj-styles","kurt-angle"],"A","COMPETITIVE");
    await book(other,"atlas-"+week,["talent-1-0","talent-1-1"],"B","COMPETITIVE");
    if(!baseline&&week===1)expect((await profile()).careerProject?.observations).toEqual([]);
    let published=false;
    for(let attempt=0;attempt<18;attempt++){
     const result=await advanceRequest(week);
     if(result.status==="PUBLISHED"){published=true;break;}
     expect(result.status,result.blockers?.join("; ")).toBe("LIMIT_REACHED");
    }
    expect(published).toBe(true);
    const show:CompletedShowView=await owner("results",{},tv);
    const mainMatch=show.entries.find(e=>e.slotId==="main")!;
    const after=await profile();
    outcomes.push({week,winner:mainMatch.matchContext?.winnerNames[0],crowd:mainMatch.crowdResponse,
     stars:mainMatch.fallout?.ratingStars,overness:after.overness,craft:after.matchCraft,
     recognition:after.recognition,popularity:after.popularity,marketWeeklyValue:after.marketWeeklyValue,
     breakthrough:after.careerBreakthrough,
     project:after.careerProject});
    expect(mainMatch.matchContext?.winnerNames[0]).toBe(ordinary||week===1?"Will Ospreay":"Samoa Joe");
    if(!baseline&&!ordinary&&week===1)expect(after.careerProject?.observations).toEqual([]);
    if(!baseline&&!ordinary&&week===5){
     expect(after.careerProject?.observations.map(o=>o.weekIndex)).toEqual([1,2,3,4]);
     expect(after.careerProject?.observations.some(o=>o.matchCraftLesson)).toBe(true);
     await go("roster");
     await page.getByRole("button",{name:/^Will Ospreay/}).click();
     await dossier.getByRole("button",{name:"Review development"}).click();
     await expect(dossier.getByText("Samoa Joe · Established working trust")).toBeVisible();
     await capture(page,"mentorship",dossier.getByRole("heading",{name:"Career development"}));
     await dossier.getByRole("button",{name:"‹ Back",exact:true}).click();
    }
    if(!baseline&&week===7){
     expect(after.careerProject?.paused).toBe(true);
     expect(after.careerProject?.observations.map(o=>o.weekIndex)).toEqual(ordinary?[0,1,2,3,4,5]:[5]);
    }
    if(!baseline&&!ordinary&&week===13)
     expect(after.careerProject?.observations.map(o=>o.kind)).toEqual(Array(5).fill("ANGLE"));
   }
   const [facts]=await withWorldTransaction(db.pool,tx=>tx.query(`
    SELECT w.week AS next_week,
     (SELECT count(*)::integer FROM ppw_week_resolution_seals s WHERE s.world_id=w.world_id) AS certified,
     (SELECT count(*)::integer FROM ppw_ledger_events e WHERE e.world_id=w.world_id
      AND e.event_type='CAREER_BREAKTHROUGH' AND e.payload->>'personId'=$2) AS breakthroughs,
     (SELECT count(*)::integer FROM ppw_completed_shows s WHERE s.world_id=w.world_id AND s.promotion_id='rival-2') AS ai_shows,
     (SELECT jsonb_build_object('appearanceFee',appearance_fee,'weeklyGuarantee',weekly_guarantee)
      FROM ppw_contracts c WHERE c.world_id=w.world_id AND c.contract_id='deal-will-ospreay') AS agreed
    FROM ppw_worlds w WHERE w.world_id=$1`,[worldId,prospect]));
   expect(facts).toMatchObject({next_week:14,certified:13,ai_shows:13,
    agreed:{appearanceFee:1750,weeklyGuarantee:1250}});
   if(!baseline&&!ordinary){
    expect(facts?.breakthroughs).toBe(1);
    expect(outcomes.some(outcome=>outcome.winner==="Samoa Joe"&&outcome.crowd>=67&&
     Number(outcome.overness)>Number(start.overness))).toBe(true);
    expect((await profile()).marketWeeklyValue).toBeGreaterThan(start.marketWeeklyValue??0);
    expect((await profile()).gimmickReception).not.toBe(50);
   }
   if(!baseline&&ordinary)expect(facts?.breakthroughs).toBe(0);
   expect(host.providerRequests).toBe(0);
   if(evidence)await writeFile(join(evidence,"certified-season.json"),
    JSON.stringify({facts,outcomes,providerRequests:host.providerRequests},null,2));
   if(evidence&&!ordinary){
    const staff=await owner("staff");
    const scout=staff.market.find((candidate:{role:string})=>candidate.role==="SCOUT");
    expect(scout).toBeTruthy();
    expect(await owner("hireStaff",{requestId:"hire-scout",expectedRevision:(await profile()).worldRevision,
     staffId:scout.staffId,weeklySalary:scout.weeklySalary,termWeeks:52})).toMatchObject({status:"APPLIED"});
    await go("staff");
    const brief=page.locator(".ppw-staff-meeting-brief").filter({hasText:scout.name});
    await brief.locator("summary").click();
    await expect(brief.getByText("Mara Vale",{exact:true})).toBeVisible();
    await capture(page,"scouting",brief.locator(".ppw-staff-scout-pick").first());
    await go("market");
    await page.getByRole("searchbox",{name:"Search wrestlers"}).fill("Mara Vale");
    const marketCard=page.locator(".ppw-directory-card").filter({hasText:"Mara Vale"});
    await marketCard.locator("summary").click();
    await expect(marketCard.getByRole("button",{name:/Make contract offer/})).toBeVisible();
    await capture(page,"market",marketCard.locator("summary"));
    await go("home");
    await expect(page.getByRole("heading",{name:"Promoter’s Office"})).toBeVisible();
    await capture(page,"office");
    const knownWeek=outcomes.find(row=>row.breakthrough)?.breakthrough?.week??4;
    const ringside=await owner("results",{},"tv-"+knownWeek) as CompletedShowView;
    if(!baseline)expect(ringside.careerBreakthroughs).toContainEqual({
     personId:prospect,name:"Will Ospreay",slotId:"main"
    });
    await go("results");
    const event=page.locator(".ppw-archive-show").filter({hasText:"Ascension"}).first();
    await event.click();
    await expect(page.getByRole("heading",{name:"The moments that mattered"})).toBeVisible();
    await capture(page,"ringside",page.locator(".ppw-ringside-moments"));
    await page.getByRole("button",{name:"After the Bell"}).click();
    await expect(page.locator(".ppw-post-show-brief")).toBeVisible();
    await capture(page,"after-the-bell",page.locator(".ppw-post-show-brief"));
    await go("news");
    await expect(page.getByRole("button",{name:"Official News"})).toBeVisible();
    await expect(page.locator(".ppw-hot-tag-thread").first()).toBeVisible();
    await capture(page,"news");
    const thread=page.locator(".ppw-hot-tag-thread").first();
    await thread.locator("summary").click();
    await expect(thread.locator(".ppw-hot-tag-news-post").first()).toBeVisible();
    await capture(page,"hot-tag",thread);
    await page.getByRole("button",{name:"Dirt Sheets"}).click();
    await capture(page,"dirt-sheets");
   }
   expect(host.providerRequests).toBe(0);
  }finally{Date.now=realNow;await rivalContext.close();await host.close();}
 }finally{await db.close();}
});
