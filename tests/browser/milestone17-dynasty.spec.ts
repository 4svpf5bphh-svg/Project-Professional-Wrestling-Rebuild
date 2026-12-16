import {revealAllOwnedResults} from "../fixtures/reveal-results.js";
import {expect,test,type Page} from "@playwright/test";
import {randomUUID} from "node:crypto";
import {resolve} from "node:path";
import {worldStaff} from "../../src/domain/world-staff.js";
import {DeterministicRng,deterministicSeedFromText} from "../../src/simulation/legacy/rng.js";
import {postgresPool} from "../../src/db/postgres.js";
import {withWorldTransaction} from "../../src/db/transaction.js";
import {capture} from "../fixtures/milestone11-capture.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId,rivalManagerId,
 rivalPromotionId,seedMilestone8World} from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Use a migrated disposable PostgreSQL database.");

function certifiedInjuryFixtureSlot(){
 // Stable authored slot for which the original deterministic simulator
 // produces a five-week injury to the first wrestler. The canonical
 // resolver still has to record the genuine medical evidence at World Lock.
 for(let index=0;index<10000;index++){
  const slot="dynasty-origin-"+index;
  const rng=new DeterministicRng(deterministicSeedFromText("8213:tv-1:"+slot+":resolve"));
  rng.next();rng.next();rng.next();
  if(rng.next()>=.035)continue;
  const severity=rng.next();
  if(severity>=.86&&severity<.97&&rng.int(5,10)===5&&rng.next()>=.035)return slot;
 }
 throw new Error("No certified injury fixture seed");
}

test("Signed Dynasty advances from a genuinely injured champion through a tournament and unification",async({page,browser})=>{
 const url=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL);
 const worldId="signed-dynasty-"+randomUUID();
 const db=postgresPool(url.href);
 const injurySlot=certifiedInjuryFixtureSlot();
 await seedMilestone8World(db.pool,worldId,{commercial:true,secondManager:true,companies:3});
 await withWorldTransaction(db.pool,async tx=>{
  await tx.query("UPDATE ppw_worlds SET injury_rate_multiplier=10 WHERE world_id=$1",[worldId]);
  await tx.query(`UPDATE ppw_people SET career_stage='PROSPECT',biological_age=21,
   career_experience=15,development_aptitude=80 WHERE world_id=$1 AND person_id='will-ospreay'`,[worldId]);
  await tx.query(`UPDATE ppw_contracts SET family='EXCLUSIVE',remaining_dates=NULL,
   date_entitlement=NULL WHERE world_id=$1 AND person_id='will-ospreay'`,[worldId]);
  const trainer=worldStaff(8213).find(role=>role.role==="TRAINER")!;
  await tx.query(`INSERT INTO ppw_staff_employments(world_id,employment_id,staff_id,role,promotion_id,
   status,weekly_salary,start_week_index,expires_week_index,term_weeks,morale)
   VALUES($1,'dojo-trainer',$3,'TRAINER',$2,'ACTIVE',500,0,51,52,75)`,[worldId,promotionId,trainer.staffId]);
  for(const [company,promo,day] of [["tv",promotionId,3],["atlas",rivalPromotionId,5]] as const){
   await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,show_day,
    venue_id,market_id,booking_class,event_type,show_name,show_series_id,event_importance,ticket_strategy)
    SELECT $1,$2||'-'||future,$3,1,future,'DRAFT',$4,
     CASE WHEN $2='tv' THEN 'arena-0' ELSE 'arena-1' END,'home','REGULAR','REGULAR',
     CASE WHEN $2='tv' THEN 'Ascension' ELSE 'Atlas Live' END,$3||'-flagship',65,'STANDARD'
    FROM generate_series(5,8) future`,[worldId,company,promo,day]);
  }
 });
 const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),url.href,worldId);
 const partner=await browser.newContext({ignoreHTTPSErrors:true});
 const realNow=Date.now;
 let operatorOffset=0;
 try{
  const otherPage=await partner.newPage();
  async function login(view:Page,actor:string,promotion:string,brand:string){
   await view.goto(host.origin+"/#/home");
   await view.getByRole("textbox",{name:"Player ID"}).fill(actor);
   await view.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
   await view.getByRole("button",{name:"Sign in",exact:true}).click();
   await expect(view.locator(".ppw-shell-brand strong")).toHaveText(brand);
   const session=await (await view.request.get(host.origin+"/api/session")).json();
   const headers={origin:host.origin,"x-ppw-csrf":session.csrfToken};
   const post=(path:string,data:Record<string,unknown>)=>view.request.post(host.origin+path,{headers,data,timeout:60_000});
   const card=async(method:string,fields:Record<string,unknown>={},showId="tv-1")=>{
    const response=await post("/api/card",{worldId,promotionId:promotion,showId,method,...fields});
    const data=await response.json();
    expect(response.ok(),JSON.stringify(data)).toBe(true);
    return data;
   };
   return {post,card};
  }
  const owner=await login(page,managerId,promotionId,"Crown Wrestling");
  const rival=await login(otherPage,rivalManagerId,rivalPromotionId,"Atlas Wrestling");
  const go=(route:string)=>page.goto(host.origin+"/#/"+route);
  const specialIssue=page.getByText("Unification special",{exact:true}).first();
  await go("contracts");
  const contractArt=page.locator(".ppw-contract-header .ppw-legacy-artwork");
  await expect.poll(()=>contractArt.evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBe(1279);
  await capture(page,"pc5-contracts",page.locator(".ppw-contract-header"));
  await go("career");
  await page.getByText("Developmental Dojo",{exact:true}).click();
  await page.getByRole("button",{name:/Enrol a prospect/}).click();
  await page.getByRole("dialog").getByRole("button",{name:"Will Ospreay",exact:true}).click();
  await page.getByRole("dialog").getByRole("button",{name:"Enrol prospect",exact:true}).click();
  await expect(page.locator(".ppw-dojo-place")).toContainText("Training");
  await expect(page.getByRole("progressbar",{name:"Lessons for Will Ospreay"})).toHaveAttribute("value","0");
  await expect(page.getByRole("progressbar",{name:"Match weeks for Will Ospreay"})).toHaveAttribute("value","0");
  await capture(page,"dynasty-dojo",page.locator(".ppw-dojo-panel"));
  await go("business-standing");
  await page.getByRole("tab",{name:"Board & Goals"}).click();
  await page.getByRole("button",{name:"Accept audience mandate"}).click();
  await page.getByRole("dialog").getByRole("button",{name:"Accept mandate",exact:true}).click();
  await expect(page.getByRole("progressbar",{name:"Qualified weeks toward the board target"})).toBeVisible();
  await capture(page,"dynasty-board",page.locator(".ppw-board-mandate"));
  const match=(slotId:string,people:readonly string[],finish="CLEAN_PIN",
   extra:Record<string,unknown>={})=>{
   const participants=people.map(personId=>({personId,contractId:"deal-"+personId}));
   return {slotId,payload:{matchType:"SINGLES",participants,plannedFinish:finish,
    plannedLengthMinutes:finish==="TIME_LIMIT_DRAW"?20:17,
    scriptedWinner:finish==="TIME_LIMIT_DRAW"?null:people[1],intent:"TECHNICAL",...extra}};
  };
  async function book(manager:typeof owner,showId:string,matches:ReturnType<typeof match>[]){
   const loaded=await manager.card("load",{},showId);
   const saved=await manager.card("save",{requestId:"save-"+showId,expectedRevision:loaded.worldRevision,
    matches,runningOrder:matches.map(m=>m.slotId)},showId);
   expect(saved.status).toBe("APPLIED");
   expect((await manager.card("ready",{requestId:"ready-"+showId,expectedRevision:saved.revision,
    confirmReadyToRun:true},showId)).status).toBe("APPLIED");
  }
  async function advance(week:number){
   const input={confirm:"ADVANCE_SHARED_WORLD",year:1,week};
   for(let attempt=0;attempt<18;attempt++){
    const response=await owner.post("/api/playtest-week",input);
    if(response.status()===429){
     operatorOffset+=10*60_000+1000;
     Date.now=()=>realNow()+operatorOffset;
     continue;
    }
    const result=await response.json();
    expect(response.ok(),JSON.stringify(result)).toBe(true);
    if(result.status==="PUBLISHED")return;
    expect(result.status,result.blockers?.join("; ")).toBe("LIMIT_REACHED");
   }
   throw new Error("World week was not published: "+week);
  }
  const belt={championshipId:"crown-world"};
  const championship=async()=>(await owner.card("championships")).titles.find(
   (title:{championshipId:string})=>title.championshipId===belt.championshipId);
  let tournamentId="",interimWinner="";
  for(let week=1;week<=8;week++){
   const tv="tv-"+week;
   const installed:ReturnType<typeof match>[]=[];
   if(week===1)installed.push(match(injurySlot,["samoa-joe","kurt-angle"],"CLEAN_PIN",
    {intent:"HIGH_RISK",plannedLengthMinutes:28}));
   if(week===2){
    await go("championships");
    await page.locator("summary").filter({hasText:"Crown World Championship"}).click();
    await page.getByRole("button",{name:"Open interim championship",exact:true}).click();
    await page.getByRole("dialog").getByRole("button",{name:"Open interim championship",exact:true}).click();
    await expect(page.locator(".ppw-belt-reign-title")).toHaveText("LINEAL CHAMPION");
    await page.getByRole("button",{name:/Championship rules/}).click();
    await page.getByRole("dialog").getByRole("button",{name:"Timed pure",exact:true}).click();
    await expect(page.getByRole("heading",{name:"Timed pure",exact:true})).toBeVisible();
    const available=await owner.card("tournaments");
    const created=await owner.card("createTournament",{name:"Dynasty Cup",division:"MEN",
     entrants:["alex-shelley","chris-sabin","aj-styles","ricochet"],...belt,interimPrize:true,annual:true,
     expectedRevision:available.worldRevision,requestId:"dynasty-cup"});
    expect(created.status).toBe("APPLIED");
    tournamentId=created.result.tournamentId;
    const prepared=await owner.card("load",{},tv);
    expect(prepared.tournamentBouts).toHaveLength(2);
    installed.push(...prepared.tournamentBouts.map((bout:{boutNo:number;personA:{personId:string};personB:{personId:string}})=>
     match("semi-"+bout.boutNo,[bout.personA.personId,bout.personB.personId],"CLEAN_PIN",
      {tournamentId,tournamentBoutNo:bout.boutNo})));
    await book(owner,"the-lottery",[match("premium",["will-ospreay","kurt-angle"])]);
   }
   if(week===3){
    const [final]=(await owner.card("load",{},tv)).tournamentBouts;
    expect(final).toMatchObject({...belt,championshipContest:"INTERIM"});
    interimWinner=final.personB.personId;
    installed.push(match("final",[final.personA.personId,interimWinner],"CLEAN_PIN",
     {...belt,championshipContest:"INTERIM",tournamentId,tournamentBoutNo:final.boutNo}));
   }
   if(week===4)installed.push(match("defence",["will-ospreay",interimWinner],"CLEAN_PIN",
    {...belt,championshipContest:"INTERIM"}));
   if(week===6||week===7)installed.push(match("unification",["samoa-joe",interimWinner],
    week===6?"TIME_LIMIT_DRAW":"CLEAN_PIN",{...belt,championshipContest:"UNIFICATION"}));
   if(!installed.length)installed.push(match("main",["will-ospreay","kurt-angle"]));
   await book(owner,tv,installed);
   await book(rival,"atlas-"+week,[match("main",["talent-1-0","talent-1-1"])]);
   if(week===1){
    await go("admin");
    await page.getByRole("button",{name:"Advance Week",exact:true}).click();
    await page.getByRole("dialog",{name:"Advance the shared World?"}).getByRole("button",{name:"Advance Week",exact:true}).click();
    await expect(page.locator(".ppw-v22-period")).toHaveText("Season 1 · Week 2");
   }else await advance(week);
   if(week===1){
    const [absence]=await withWorldTransaction(db.pool,tx=>tx.query<{weeks_out:number;match_id:string}>(`
     SELECT weeks_out,match_id FROM ppw_medical_absences WHERE (world_id,person_id)=($1,'samoa-joe')`,[worldId]));
    expect(absence).toEqual({weeks_out:5,match_id:injurySlot});
    await withWorldTransaction(db.pool,tx=>tx.query("UPDATE ppw_worlds SET injury_rate_multiplier=0 WHERE world_id=$1",[worldId]));
   }
   if(week===4){
    expect(await championship()).toMatchObject({holderName:"Samoa Joe",interim:{defenses:1}});
    await go("championships");
    await page.reload();
    await page.locator("summary").filter({hasText:"Crown World Championship"}).click();
    await expect(page.getByRole("heading",{name:"Interim championship",exact:true})).toBeVisible();
    await expect(page.locator(".ppw-legacy-champion .ppw-belt-champion-well")).toBeVisible();
    await capture(page,"dynasty-championships",page.getByRole("heading",{name:"Interim championship",exact:true}));
   }
   if(week===7){
    // Until the owner reveals the certified show, its edition must hide the result.
    await go("news");
    await expect(page.locator(".ppw-news-edition-clock")).toHaveText("YEAR 1 · WEEK 7");
    await expect(specialIssue).toHaveCount(0);
    await go("results");
    const show=page.getByRole("button",{name:/Ascension.*Read ringside report/i}).first();
    await expect(show).toContainText("Y1 W7");
    await expect(show.locator(".ppw-archive-score")).toHaveCount(0);
    await show.click();
    await revealAllOwnedResults(page);
    await expect(page.getByRole("button",{name:"After the Bell",exact:true})).toBeVisible();
   }
   if(week===6){
    expect(await championship()).toMatchObject({holderName:"Samoa Joe",interim:{defenses:1}});
    await go("championships");
    await page.reload();
    await page.locator("summary").filter({hasText:"Crown World Championship"}).click();
    const unification=page.locator(".ppw-interim-title-panel").filter({hasText:"Unification window"});
    const art=unification.locator(".ppw-legacy-artwork");
    await art.scrollIntoViewIfNeeded();
    await expect.poll(()=>art.evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBe(1280);
    await capture(page,"pc5-unification",unification);
   }
  }
  expect(await championship()).toMatchObject({holderId:interimWinner});
  expect((await championship()).interim).toBeUndefined();
  expect((await owner.card("tournaments")).tournaments[0]).toMatchObject({winnerPersonId:interimWinner,editionYear:1});
  expect((await owner.card("dojo")).places[0]).toMatchObject({personId:"will-ospreay",status:"READY",lessons:8});
  await go("career");
  await page.getByText("Developmental Dojo",{exact:true}).click();
  await page.getByRole("button",{name:"Graduate Will Ospreay"}).click();
  await page.getByRole("dialog").getByRole("button",{name:"Graduate prospect",exact:true}).click();
  await expect(page.locator(".ppw-dojo-place")).toContainText("Graduated");
  expect((await rival.card("dojo")).places).toEqual([]);
  expect((await owner.card("business")).board).toMatchObject({status:"ACTIVE"});
  const era=await owner.card("industry");
  expect(era.era.current.name).toBeTruthy();
  await go("industry");
  await expect(page.locator(".ppw-v22-period")).toHaveText("Season 1 · Week 9");
  await expect(page.locator(".ppw-industry-era").getByRole("heading",{name:era.era.current.name,exact:true})).toBeVisible();
  await capture(page,"dynasty-industry");
  await go("tournaments");
  await expect(page.getByRole("heading",{name:"The Road to the Final"})).toBeVisible();
  await capture(page,"pc5-tournaments",page.locator(".ppw-title-hero"));
  await go("records");
  await page.getByRole("button",{name:/^Record scope ·/}).click();
  await page.getByRole("dialog",{name:"Record scope",exact:true}).getByRole("button",{name:"Rivalry Ledger",exact:true}).click();
  await expect(page).toHaveURL(/#\/records\/rivalry$/);
  await page.getByRole("button",{name:/^Rival promotion ·/}).click();
  const rivalDialog=page.getByRole("dialog",{name:"Rival promotion",exact:true});
  await rivalDialog.getByRole("button",{name:"Atlas Wrestling",exact:true}).click();
  await expect(page.getByRole("button",{name:"Rival promotion · Atlas Wrestling"})).toBeFocused();
  await page.getByRole("button",{name:"Compare season"}).click();
  await expect(page.getByRole("heading",{name:/Crown Wrestling vs Atlas Wrestling/})).toBeVisible();
  const previousViewport=page.viewportSize()!;
  await page.setViewportSize({width:320,height:previousViewport.height});
  const rivalPicker=page.getByRole("button",{name:"Rival promotion · Atlas Wrestling"});
  expect((await rivalPicker.boundingBox())!.width).toBeGreaterThan(170);
  await page.setViewportSize(previousViewport);
  await capture(page,"pc5-rivalry",page.locator(".ppw-rivalry-ledger"));
  await go("news");
  const editionClock=page.locator(".ppw-news-edition-clock");
  await expect(editionClock).toHaveText("YEAR 1 · WEEK 8");
  await expect(specialIssue).toHaveCount(0);
  await page.getByLabel("Browse published editions").click();
  await page.getByRole("combobox",{name:"Week",exact:true}).selectOption("7");
  await page.getByRole("button",{name:"Open edition",exact:true}).click();
  await expect(editionClock).toHaveText("YEAR 1 · WEEK 7");
  await expect(page.locator(".ppw-news-edition-label")).toHaveText("FROM THE ARCHIVE");
  await expect(specialIssue).toBeVisible();
  await expect(specialIssue).toHaveCSS("color","rgb(255, 219, 136)");
  await expect(specialIssue.locator("..").locator(".ppw-legacy-thumb")).toHaveAttribute("src",/news-title-news\.webp$/);
  await capture(page,"pc5-editorial",specialIssue);
  await go("world-moments");
  await page.getByRole("button",{name:/^Moment type ·/}).click();
  await page.getByRole("dialog",{name:"Moment type",exact:true}).getByRole("button",{name:"Classic Match Vault",exact:true}).click();
  const classics=page.getByRole("button",{name:"Moment type · Classic Match Vault",exact:true});
  await expect(classics).toBeFocused();
  await expect(page.getByText("Opening the Classic Match Vault…")).toHaveCount(0);
  await expect(page.getByRole("button",{name:"Retry the vault",exact:true})).toHaveCount(0);
  await capture(page,"pc5-classic-vault",classics);

  // Replay an earned year-end offer with the same signed manager and session.
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_worlds SET year=2,week=1 WHERE world_id=$1",[worldId]);
   await tx.query(`UPDATE ppw_promotions SET tier=CASE WHEN promotion_id=$2 THEN 'LOCAL' ELSE 'INDEPENDENT' END,
    financial_distress='HEALTHY',ai_risk_tolerance=50,ai_match_quality_preference=50,ai_star_preference=50
    WHERE world_id=$1`,[worldId,promotionId]);
   await tx.query(`UPDATE ppw_board_seasons SET status='ACHIEVED',confidence=90,
    qualified_weeks=target_weeks,reviewed_week=52 WHERE world_id=$1 AND promotion_id=$2`,[worldId,promotionId]);
  });
  const business=await owner.card("business");
  expect(business.careerOffer).toBeTruthy();
  await go("business-standing");
  await page.getByRole("tab",{name:"Board & Goals"}).click();
  await page.getByRole("button",{name:"Review career move"}).click();
  const move=page.getByRole("dialog",{name:"Accept the new promotion?"});
  await move.getByRole("button",{name:"Cancel",exact:true}).click();
  await expect(page.locator(".ppw-shell-brand strong")).toHaveText("Crown Wrestling");
  const moveData={worldId,promotionId,method:"acceptCareerMove",targetPromotionId:business.careerOffer.promotionId,
   expectedRevision:business.worldRevision,requestId:"move-without-consent",acceptMove:false};
  expect((await owner.post("/api/card",moveData)).status()).toBe(400);
  await page.getByRole("button",{name:"Review career move"}).click();
  await move.getByRole("button",{name:"Accept career move",exact:true}).click();
  await expect(page.locator(".ppw-shell-brand strong")).toHaveText(business.careerOffer.name);
  const target=await owner.post("/api/card",{worldId,promotionId:business.careerOffer.promotionId,method:"business"});
  expect(target.ok()).toBe(true);
  const old=await owner.post("/api/card",{worldId,promotionId,method:"business"});
  expect(old.ok()).toBe(false);
  expect(host.overlappingSqlQueries).toBe(0);
 }finally{
  Date.now=realNow;
  await partner.close();
  await host.close();
  await db.close();
 }
});
