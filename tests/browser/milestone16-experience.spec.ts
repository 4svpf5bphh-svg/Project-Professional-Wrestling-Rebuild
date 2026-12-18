import {revealAllOwnedResults} from "../fixtures/reveal-results.js";
import {randomUUID} from "node:crypto";
import {mkdir} from "node:fs/promises";
import {resolve} from "node:path";
import {expect,test,type Page} from "@playwright/test";
import {postgresPool} from "../../src/db/postgres.js";
import {withWorldTransaction} from "../../src/db/transaction.js";
import type {BookableTournamentFixture} from "../../src/db/tournament-fixtures-sql.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId,rivalManagerId,
 rivalPromotionId,seedMilestone8World} from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Use migrated disposable PostgreSQL.");
test("two signed bookers play the recap, tactical calls, a tag cup and a block with an earned title shot",async({page,browser})=>{
 const worldId="m16-signed-"+randomUUID();
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const db=postgresPool(database);
 const art=process.env.PPW_M8_EVIDENCE;
 const teams=[
  {id:"night-shift",name:"The Night Shift",members:["samoa-joe","will-ospreay"]},
  {id:"motor-city",name:"Motor City Machine Guns",members:["alex-shelley","chris-sabin"]},
  {id:"gold-standard",name:"The Gold Standard",members:["aj-styles","kurt-angle"]},
  {id:"skyline",name:"Skyline",members:["ricochet","cody-rhodes"]}
 ];
 try{
  await seedMilestone8World(db.pool,worldId,{companies:3,secondManager:true,commercial:true});
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`UPDATE ppw_people SET in_ring_quality=94,match_craft=94,presentation=96,
    popularity=97,recognition=92,momentum=91
    WHERE world_id=$1 AND person_id=ANY($2::text[])`,[worldId,teams.flatMap(t=>t.members)]);
   for(const team of teams){
    await tx.query("INSERT INTO ppw_tag_teams VALUES($1,$2,$3,'ACTIVE')",[worldId,team.id,team.name]);
    await tx.query(`INSERT INTO ppw_tag_team_members(world_id,team_id,person_id)
     SELECT $1,$2,unnest($3::text[])`,[worldId,team.id,team.members]);
   }
   await tx.query("INSERT INTO ppw_tag_teams VALUES($1,'crossover','Crossover','ACTIVE')",[worldId]);
   await tx.query(`INSERT INTO ppw_tag_team_members(world_id,team_id,person_id)
    VALUES($1,'crossover','samoa-joe'),($1,'crossover','aj-styles')`,[worldId]);
   await tx.query(`INSERT INTO ppw_championships
    (world_id,promotion_id,championship_id,name,division,status,prestige)
    VALUES($1,$2,'crown-tag','Crown Tag Championship','TAG','ACTIVE',78)`,[worldId,promotionId]);
   await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,
    week,status,show_day,venue_id,market_id,booking_class,event_type,show_name,
    show_series_id,event_importance,ticket_strategy)
    SELECT world_id,prefix||'-'||future.week,promotion_id,1,future.week,'DRAFT',show_day,venue_id,
     market_id,booking_class,event_type,show_name,show_series_id,event_importance,ticket_strategy
    FROM ppw_booking_drafts CROSS JOIN (VALUES(5),(6)) future(week)
    CROSS JOIN LATERAL (SELECT split_part(draft_id,'-',1) AS prefix) names
    WHERE world_id=$1 AND draft_id IN('tv-1','atlas-1')`,[worldId]);
  });
  const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),database,worldId);
  const second=await browser.newContext({ignoreHTTPSErrors:true,isMobile:true,hasTouch:true,
   viewport:{width:390,height:844}});
  try{
   async function login(tab:Page,player:string,promotion:string){
    await tab.goto(host.origin+"/#/home");
    await tab.getByRole("textbox",{name:"Player ID"}).fill(player);
    await tab.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
    await tab.getByRole("button",{name:"Sign in",exact:true}).click();
    await expect(tab.locator(".ppw-shell-brand strong")).toContainText("Wrestling");
    const session=await (await tab.request.get(host.origin+"/api/session")).json();
    return {tab,promotion,headers:{origin:host.origin,"x-ppw-csrf":session.csrfToken}};
   }
   const crown=await login(page,managerId,promotionId);
   const atlas=await login(await second.newPage(),rivalManagerId,rivalPromotionId);
   type Owner=typeof crown;
   async function call(owner:Owner,method:string,fields:Record<string,unknown>={},status=200){
    const response=await owner.tab.request.post(host.origin+"/api/card",{
     headers:owner.headers,data:{worldId,promotionId:owner.promotion,method,...fields}
    });
    const result=await response.json();
    expect(response.status(),method+" "+JSON.stringify(result)).toBe(status);
    return result;
   }
   async function clock(){
    return withWorldTransaction(db.pool,async tx=>(await tx.query<{revision:string;week:number;phase:string}>(
     "SELECT revision,week,phase FROM ppw_worlds WHERE world_id=$1",[worldId]))[0]!);
   }
   async function change(owner:Owner,method:string,fields:Record<string,unknown>){
    const result=await call(owner,method,{requestId:randomUUID(),expectedRevision:Number((await clock()).revision),...fields});
    expect(result.status,JSON.stringify(result)).toBe("APPLIED");
    return result;
   }
   async function advance(week:number){
    let published=false;
    for(let i=0;i<10;i++){
     const response=await page.request.post(host.origin+"/api/playtest-week",{
      headers:crown.headers,data:{confirm:"ADVANCE_SHARED_WORLD",year:1,week}
     });
     const state=await response.json();
     if(state.status==="PUBLISHED"){published=true;break;}
     expect(state,JSON.stringify(state)).toMatchObject({status:"LIMIT_REACHED"});
    }
    expect(published).toBe(true);
    expect(await clock()).toMatchObject({week:week+1,phase:"OPEN"});
   }
   async function capture(label:string,selector?:string){
    if(!art)return;
    await mkdir(art,{recursive:true});
    for(const width of [320,390,430,1280]){
     await page.setViewportSize({width,height:width>600?900:844});
     expect(await page.locator("body").evaluate(b=>b.scrollWidth)).toBeLessThanOrEqual(width);
     const path=resolve(art,`${label}-${width}.png`);
     if(selector)await page.locator(selector).screenshot({path,animations:"disabled"});
     else await page.screenshot({path,animations:"disabled"});
    }
    await page.setViewportSize({width:390,height:844});
   }
   const participants=(ids:readonly string[])=>ids.map(personId=>({personId,contractId:"deal-"+personId}));
   function match(sides:readonly (readonly string[])[],extra:Record<string,unknown>={}){
    const tag=sides[0]!.length===2;
    const cast=sides.map(participants);
    return {matchType:tag?"TAG":"SINGLES",family:tag?"TEAMS":"INDIVIDUAL",
     participants:cast.flat(),sides:cast.map((people,i)=>({sideId:i===0?"A":"B",participants:people})),
     plannedLengthMinutes:18,intent:"TECHNICAL",scriptedWinnerSide:"A",plannedFinish:"CLEAN_PIN",...extra};
   }
   function fixture(b:BookableTournamentFixture,draw=false){
    return {slotId:"fixture-"+b.boutNo,payload:match(b.teams?.map(t=>t.members.map(p=>p.personId))??
     [[b.personA.personId],[b.personB.personId]],{tournamentId:b.tournamentId,tournamentBoutNo:b.boutNo,
      tournamentFormat:b.format,...(b.championshipId?{championshipId:b.championshipId}:{}),
      ...(draw?{scriptedWinnerSide:null,plannedFinish:"TIME_LIMIT_DRAW"}:{})})};
   }
   async function save(owner:Owner,showId:string,fixtures:{slotId:string;payload:unknown;programmeId?:string}[],
    segments:{slotId:string;payload:unknown;programmeId?:string}[]=[]){
    await change(owner,"save",{showId,matches:fixtures,
     runningOrder:[...fixtures,...segments].map(f=>f.slotId),segments});
   }
   const ready=(owner:Owner,showId:string)=>change(owner,"ready",{showId,confirmReadyToRun:true});
   async function bookAtlas(week:number){
    const showId="atlas-"+week;
    await save(atlas,showId,[{slotId:"rival-main",payload:match([["talent-1-0"],["talent-1-1"]])}]);
    await ready(atlas,showId);
   }
   const getFixtures=async (showId:string):Promise<BookableTournamentFixture[]>=>
    (await call(crown,"load",{showId})).tournamentBouts;

   await page.goto(host.origin+"/#/business-standing");await page.reload();
   await page.getByRole("tab",{name:"Identity",exact:true}).click();
   await page.getByText("House style",{exact:true}).click();
   await page.getByRole("spinbutton",{name:"Workrate (%)"}).fill("55");
   await page.getByRole("spinbutton",{name:"Entertainment (%)"}).fill("15");
   await page.getByRole("spinbutton",{name:"Traditional (%)"}).fill("20");
   await page.getByRole("spinbutton",{name:"Alternative (%)"}).fill("10");
   await expect(page.getByRole("slider",{name:"Workrate share",exact:true})).toHaveValue("55");
   await expect(page.getByRole("img",{name:/^Target house style: Workrate 55%/})).toBeVisible();
   await capture("house-style",".ppw-business-standing-card:has-text('House style')");
   await page.getByRole("button",{name:"Preview style change"}).click();
   await page.getByRole("dialog",{name:"Change the house style?"}).getByRole("button",{name:"Set house style"}).click();
   await expect(page.getByText(/Takes hold in 8 weeks/)).toBeVisible();
   expect((await call(crown,"business")).houseStyle).toMatchObject({target:{
    workrate:55,entertainment:15,traditional:20,alternative:10},weeksRemaining:8});
   await call(atlas,"setHouseStyle",{promotionId,style:{workrate:80,entertainment:10,traditional:5,alternative:5},
    requestId:randomUUID(),expectedRevision:Number((await clock()).revision)},400);
   const rivalry=await change(crown,"startProgramme",{
    sideA:[{kind:"PERSON",refId:"aj-styles"}],sideB:[{kind:"PERSON",refId:"kurt-angle"}],
   });
   const programmeId=rivalry.result.programmeId;
   const blockedDraw=await call(crown,"createTournament",{name:"Overlapping Tag Cup",division:"MEN",
    entrants:["crossover",...teams.slice(0,3).map(t=>t.id)],format:"TAG_ELIMINATION",
    requestId:randomUUID(),expectedRevision:Number((await clock()).revision)},400);
   expect(blockedDraw).toMatchObject({code:"TOURNAMENT_SHARED_ENTRANT"});
   const tagCup=await change(crown,"createTournament",{name:"Crown Tag Cup",division:"MEN",
    entrants:teams.map(t=>t.id),format:"TAG_ELIMINATION",championshipId:"crown-tag"});
   const first=await getFixtures("tv-1");
   expect(first.map(f=>f.teams?.map(t=>t.name))).toEqual([
    ["The Night Shift","Skyline"],["Motor City Machine Guns","The Gold Standard"]
   ]);
   await save(crown,"tv-1",first.map(b=>fixture(b)),[{
    slotId:"lottery-challenge",programmeId,payload:{
     kind:"CONFRONTATION",actorIds:["aj-styles"],targetIds:["kurt-angle"],outcome:"HAPPENS",
     participants:participants(["aj-styles","kurt-angle"]),durationMinutes:3,
    },
   }]);
   await page.goto(host.origin+"/#/home");await page.reload();
   await page.locator("[data-ppw-upcoming-show='Ascension']").first().click();
   await expect(page.getByRole("group",{name:"Pacing outlook",exact:true})).toBeVisible();
   await capture("pacing-outlook",".ppw-booking-pacing");
   await page.getByRole("button",{name:"Tactical audibles",exact:true}).click();
   const dialog=page.getByRole("dialog",{name:"Tactical audibles",exact:true});
   for(const name of ["Call it in the ring","Go home early","Protect the finish","Let the moment breathe"])
    await expect(dialog.getByRole("button",{name,exact:true}).first()).toBeVisible();
   await dialog.getByRole("button",{name:"Give a hot match two extra minutes"}).first().click();
   await dialog.getByRole("button",{name:"Ask the agent to recover a cold crowd"}).last().click();
   await page.setViewportSize({width:320,height:844});
   expect(await dialog.locator(".ppw-gorilla-protect").evaluateAll(labels=>
    Math.max(...labels.map(label=>label.getBoundingClientRect().height)))).toBeLessThan(92);
   await capture("booking-audibles",".ppw-gorilla-sheet");
   await dialog.getByRole("button",{name:"Save audibles",exact:true}).click();
   await expect(dialog.getByText("Gorilla contingencies saved before World Lock.")).toBeVisible();
   await dialog.getByRole("button",{name:"Back to booking",exact:true}).click();
   await page.getByRole("button",{name:"Tactical audibles",exact:true}).click();
   await expect(dialog.getByRole("button",{name:"Give a hot match two extra minutes"}).first())
    .toHaveAttribute("aria-pressed","true");
   await expect(dialog.getByText("2 of 2 calls selected")).toBeVisible();
   await dialog.getByRole("button",{name:"Back to booking",exact:true}).click();
   await ready(crown,"tv-1");
   await bookAtlas(1);
   await advance(1);
   const weekOne=(await call(crown,"overview")).promotion.weeklyRecap;
   expect(weekOne).toMatchObject({week:1,shows:[{name:"Ascension",format:"TV"}]});
   expect((await call(atlas,"overview")).promotion.weeklyRecap.shows.map((s:{name:string})=>s.name))
    .toEqual(["Atlas Live"]);
   const report=await call(crown,"results",{showId:"tv-1"});
   expect(report.gorillaLog.audibles).toEqual(expect.arrayContaining([
    expect.objectContaining({audible:"EXTEND_HOT_MATCH",applied:true,extraMinutes:2}),
    expect.objectContaining({audible:"RECOVER_CROWD",applied:false})
   ]));
   expect(report.entries.filter((entry:{type:string})=>entry.type==="MATCH").every((m:{fallout:{narration?:unknown}})=>Array.isArray(m.fallout.narration))).toBe(true);
   await page.goto(host.origin+"/#/home");await page.reload();
   const deck=page.getByRole("region",{name:"Weekly recap",exact:true});
   await deck.getByRole("button",{name:"Read recap"}).click();
   await expect(deck.getByText("Completed shows")).toBeVisible();
   await expect(deck.getByText("At the gate")).toHaveCount(0);
   await expect(deck.getByText("Match of the week")).toHaveCount(0);
   await deck.getByRole("button",{name:"Open show Ascension"}).click();
   await revealAllOwnedResults(page);
   const editorial=page.locator(".ppw-ringside-dispatch");
   await expect(editorial).toHaveAttribute("data-ai-status","fallback");
   const bout=page.locator(".ppw-result-match").first();
   if(!await bout.evaluate(node=>(node as HTMLDetailsElement).open))await bout.locator(":scope > summary").click();
   await expect(bout.locator(".ppw-ringside-slot")).toBeVisible();
   await expect(bout.locator(".ppw-ringside-slot")).not.toBeEmpty();
   await bout.locator(".ppw-ringside-slot").scrollIntoViewIfNeeded();
   await capture("certified-match");
   await capture("ringside-offline");
   await page.getByRole("button",{name:"Back to previous screen"}).click();
   await deck.getByRole("button",{name:"Read recap"}).click();
   await expect(deck.getByText("At the gate")).toBeVisible();
   await deck.locator(".ppw-recap-body").evaluate(body=>{
    const pointer=(x:number)=>new Touch({identifier:1,target:body,clientX:x,clientY:80});
    body.dispatchEvent(new TouchEvent("touchstart",{touches:[pointer(240)],bubbles:true}));
    body.dispatchEvent(new TouchEvent("touchend",{changedTouches:[pointer(65)],bubbles:true}));
   });
   await expect(deck.getByText("Match of the week")).toBeVisible();

   const finals=await getFixtures("tv-2");
   expect(finals).toHaveLength(1);
   await save(crown,"tv-2",finals.map(b=>fixture(b)));
   await save(crown,"the-lottery",[{slotId:"lottery-main",payload:match([["aj-styles"],["kurt-angle"]],{plannedLengthMinutes:27})}]);
   await page.goto(host.origin+"/#/home");await page.reload();
   await page.locator("[data-ppw-upcoming-show='The Lottery']").first().click();
   await page.getByRole("button",{name:/^Edit match in slot 1/}).click();
   const editor=page.getByRole("dialog",{name:"Edit match"});
   await editor.getByRole("button",{name:/3\s*Psychology/}).click();
   await expect(editor.getByRole("button",{name:/^Pacing ·/})).toBeVisible();
   await editor.getByRole("button",{name:/^Pacing ·/}).click();
   await page.getByRole("dialog",{name:"Pacing",exact:true}).getByRole("button",{name:"Slow-Burn",exact:true}).click();
   await editor.getByRole("button",{name:/^Directive ·/}).click();
   await page.getByRole("dialog",{name:"Directive",exact:true}).getByRole("button",{name:"Technical showcase",exact:true}).click();
   await editor.getByRole("button",{name:/^After the bell ·/}).click();
   await page.getByRole("dialog",{name:"After the bell",exact:true}).getByRole("button",{name:"Respect / handshake · 1 min",exact:true}).click();
   await expect(editor.locator(".ppw-psychology-choice select")).toHaveCount(0);
   await capture("advanced-psychology",".ppw-booking-psychology");
   await editor.getByRole("button",{name:"Complete match",exact:true}).click();
   await page.getByRole("button",{name:"Save changes",exact:true}).click();
   await expect(page.getByRole("button",{name:"Confirm show",exact:true})).toBeEnabled();
   const lottery=await call(crown,"load",{showId:"the-lottery"});
   expect(lottery.slots[0].payload).toMatchObject({
    tempo:"SLOW_BURN",directive:"TECHNICAL_SHOWCASE",afterBell:"HANDSHAKE",
   });
   await change(crown,"planProgrammeFinale",{programmeId,targetShowId:"the-lottery",
    targetSlotId:"lottery-main",payoff:"DECISIVE_MATCH"});
   await ready(crown,"tv-2");await ready(crown,"the-lottery");
   await bookAtlas(2);await advance(2);
   const premium=await call(crown,"results",{showId:"the-lottery"});
   expect(premium.entries[0]).toMatchObject({outcome:"CLEAN_PIN",
    fallout:{afterBell:{beat:"HANDSHAKE",minutes:1,held:false}}});
   const angle=report.entries.find((entry:{slotId:string})=>entry.slotId==="lottery-challenge");
   expect(angle.programmeChapters).toEqual(expect.arrayContaining([expect.objectContaining({programmeId})]));
   const stories=await call(crown,"programmes");
   expect(stories.programmes.find((story:{programmeId:string})=>story.programmeId===programmeId))
    .toMatchObject({status:"COMPLETED"});
   const archive=await call(crown,"tournaments");
   expect(archive.tournaments.find((t:{tournamentId:string})=>t.tournamentId===tagCup.result.tournamentId)).toMatchObject({
    status:"COMPLETE",winnerTeamId:"night-shift",winnerName:"The Night Shift"
   });
   expect((await call(crown,"results",{showId:"tv-2"})).entries[0].fallout.title)
    .toMatchObject({changed:true,winnerName:"The Night Shift"});
   await page.goto(host.origin+"/#/tournaments");await page.reload();
   await expect(page.getByText(/The Night Shift wins Crown Tag Cup/)).toBeVisible();
   await capture("tag-cup",".ppw-tournament-card:has-text('Crown Tag Cup')");
   const comparison=(await call(crown,"overview")).promotion.weeklyRecap;
   expect(comparison.shows).toHaveLength(2);
   expect(comparison.shows.map((s:{format:string})=>s.format)).toEqual(["TV","PPV"]);
   await page.goto(host.origin+"/#/home");await page.reload();
   await deck.getByRole("button",{name:"Read recap"}).click();
   const lotteryRecap=deck.locator(".ppw-recap-show").filter({hasText:"The Lottery"});
   await expect(lotteryRecap.getByText(/^PPV/)).toBeVisible();
   await expect(lotteryRecap.getByRole("button",{name:"Open show The Lottery"})).toBeVisible();
   await capture("weekly-recap",".ppw-weekly-recap");
   await deck.getByRole("button",{name:"Dismiss recap"}).click();
   await page.reload();
   await expect(deck).toHaveCount(0);
   const notebook=await call(crown,"wrestlerProfile",{personId:"aj-styles"});
   expect(notebook.notebook).toEqual(expect.arrayContaining([expect.objectContaining({
    otherId:"kurt-angle",context:"SINGLES",confidence:"Early impression"
   })]));
   expect((await call(atlas,"wrestlerProfile",{personId:"aj-styles"})).notebook).toEqual([]);

   const block=await change(crown,"createTournament",{name:"Crown Grand Prix",division:"MEN",
    entrants:["will-ospreay","alex-shelley","aj-styles","chris-sabin"],format:"ROUND_ROBIN",
    championshipId:"crown-world"});
   const replacement={tournamentId:block.result.tournamentId,outgoingId:"chris-sabin",incomingId:"kurt-angle"};
   const placement={...replacement,requestId:randomUUID(),expectedRevision:Number((await clock()).revision)};
   expect((await call(crown,"replaceTournamentEntrant",placement)).status).toBe("APPLIED");
   expect((await call(crown,"replaceTournamentEntrant",placement)).status).toBe("REPLAYED");
   await call(atlas,"replaceTournamentEntrant",{...placement,requestId:randomUUID(),
    expectedRevision:Number((await clock()).revision)},400);
   for(let week=3;week<=5;week++){
    const showId="tv-"+week;
    const fixtures=await getFixtures(showId);
    expect(fixtures.map(f=>f.round)).toEqual([week-2,week-2]);
    await save(crown,showId,fixtures.map(b=>fixture(b,true)));
    await ready(crown,showId);await bookAtlas(week);await advance(week);
    if(week===3)await call(crown,"replaceTournamentEntrant",{
     tournamentId:block.result.tournamentId,outgoingId:"kurt-angle",incomingId:"chris-sabin",
     requestId:randomUUID(),expectedRevision:Number((await clock()).revision)
    },400);
   }
   const finished=(await call(crown,"tournaments")).tournaments.find((t:{tournamentId:string})=>
    t.tournamentId===block.result.tournamentId);
   expect(finished).toMatchObject({status:"COMPLETE",winnerPersonId:"will-ospreay",
    prizeChallenge:{holderId:"samoa-joe",challengerId:"will-ospreay"}});
   expect(finished.standings.map((r:{points:number})=>r.points)).toEqual([3,3,3,3]);
   await page.goto(host.origin+"/#/tournaments");await page.reload();
   await expect(page.getByRole("table",{name:"Crown Grand Prix standings"})).toBeVisible();
   await capture("round-robin",".ppw-tournament-card:has-text('Crown Grand Prix')");
   await page.getByRole("button",{name:"Book earned title match"}).click();
   await expect(page.getByText(/Will Ospreay vs Samoa Joe|Samoa Joe vs Will Ospreay/).first()).toBeVisible();
   const prize="crown-world";
   await save(crown,"tv-6",[{slotId:"earned-title-shot",payload:match([["samoa-joe"],["will-ospreay"]],
    {championshipId:prize,scriptedWinnerSide:"B",plannedLengthMinutes:24})},
    {slotId:"notebook-refinement",payload:match([["aj-styles"],["kurt-angle"]])}]);
   const known=await call(crown,"talent",{showId:"tv-6",search:"AJ Styles",withPairing:true});
   expect(known.pairings).toEqual(expect.arrayContaining([expect.objectContaining({
    person_id:"aj-styles",other_id:"kurt-angle",
   })]));
   const bookedStyle=(await call(crown,"business")).houseStyle;
   expect(bookedStyle.current.workrate).toBeGreaterThan(25);
   expect(bookedStyle.current.workrate).toBeLessThan(55);
   await withWorldTransaction(db.pool,async tx=>{
    await tx.query(`UPDATE ppw_staff_employments SET staff_id='staff-road-agent-003'
     WHERE world_id=$1 AND employment_id='road-agent'`,[worldId]);
    await tx.query(`UPDATE ppw_people SET fatigue=55
     WHERE world_id=$1 AND person_id IN ('samoa-joe','will-ospreay')`,[worldId]);
   });
   const calls={targetShowId:"tv-6",requestId:randomUUID(),expectedRevision:Number((await clock()).revision),
    matches:["earned-title-shot","notebook-refinement"].map(matchId=>({
     matchId,protectScript:false,crowdChoice:"DELEGATE",timingChoice:"DELEGATE",
     audible:matchId==="earned-title-shot"?"GO_HOME_EARLY":null,
    }))};
   expect((await call(crown,"saveGorillaShow",calls)).status).toBe("APPLIED");
   expect((await call(crown,"saveGorillaShow",calls)).status).toBe("REPLAYED");
   await ready(crown,"tv-6");await bookAtlas(6);await advance(6);
   const titleShow=await call(crown,"results",{showId:"tv-6"});
   expect(titleShow.entries[0].outcome).toBe("CLEAN_PIN");
   expect(titleShow.gorillaLog.audibles).toEqual([expect.objectContaining({
    audible:"GO_HOME_EARLY",applied:true,extraMinutes:-2,extraFatigue:-.7,
   })]);
   expect(titleShow.entries[0].fallout.title)
    .toMatchObject({changed:true,winnerName:"Will Ospreay"});
   expect((await call(crown,"tournaments")).tournaments.find((t:{tournamentId:string})=>
    t.tournamentId===block.result.tournamentId)).toMatchObject({prizeUsed:true,prizeChallenge:null});
   expect((await call(crown,"wrestlerProfile",{personId:"aj-styles"})).notebook)
    .toEqual(expect.arrayContaining([expect.objectContaining({otherId:"kurt-angle",confidence:"Established",context:"SINGLES"})]));

   await page.goto(host.origin+"/#/roster");await page.reload();
   const pick=page.locator(".ppw-directory-list .ppw-wrestler-card.ppw-wrestler-roster").filter({hasText:"AJ Styles"});
   await pick.click();
   const notebookPanel=page.getByRole("dialog",{name:"Wrestler dossier"});
   await expect(notebookPanel.getByText("Booker’s Notebook")).toBeVisible();
   await expect(notebookPanel.getByText("Kurt Angle · Established")).toBeVisible();
   await capture("bookers-notebook","[aria-label='Wrestler dossier'] .ppw-profile-section:has-text('Booker’s Notebook')");
   await notebookPanel.getByRole("button",{name:"Career",exact:true}).click();
   await notebookPanel.locator(".ppw-profile-career-trigger").click();
   await expect(notebookPanel.getByRole("heading",{name:"Career milestones",exact:true})).toBeVisible();
   await capture("pc5-career-timeline","[aria-label='Wrestler dossier'] .ppw-profile-career-body");
   for(const owner of [crown,atlas])for(const targetPromotionId of [promotionId,rivalPromotionId])
    await change(owner,"setSharedDarkWeek",{targetPromotionId,approve:true});
   await advance(7);
   expect((await call(crown,"overview")).promotion.weeklyRecap).toMatchObject({week:7,shows:[]});
   await page.goto(host.origin+"/#/home");await page.reload();
   await deck.getByRole("button",{name:"Read recap"}).click();
   await expect(deck.getByText("Your promotion went dark this week.")).toBeVisible();
   await capture("dark-week",".ppw-weekly-recap");
   expect(host.providerRequests).toBe(0);
  }finally{
   await second.close();
   await host.close();
  }
 }finally{await db.close();}
});

test("signed arena identities stay independent through booking",async({page,browser})=>{
 const worldId="arena-signed-"+randomUUID();
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const db=postgresPool(database);
 const art=process.env.PPW_M8_EVIDENCE;
 try{
  await seedMilestone8World(db.pool,worldId,{companies:3,secondManager:true,commercial:true});
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`UPDATE ppw_venues SET capacity=CASE venue_id WHEN 'arena-0' THEN 450
    WHEN 'arena-1' THEN 8000 ELSE 58000 END WHERE world_id=$1`,[worldId]);
  });
  const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),database,worldId);
  const second=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:844}});
  try{
   const login=async(tab:Page,player:string)=>{
    await tab.goto(host.origin+"/#/home");
    await tab.getByLabel("Player ID").fill(player);
    await tab.getByLabel("Private access code").fill(accessCode);
    await tab.getByRole("button",{name:"Sign in",exact:true}).click();
    await expect(tab.locator(".ppw-shell-brand strong")).toContainText("Wrestling");
    const session=await (await tab.request.get(host.origin+"/api/session")).json();
    return {origin:host.origin,"x-ppw-csrf":session.csrfToken};
   };
   const headers=await login(page,managerId);
   const editor=page.locator(".ppw-arena-editor");
   await page.goto(host.origin+"/#/business-standing");
   await page.getByRole("tab",{name:"Identity",exact:true}).click();
   const stage=editor.getByLabel("Entrance stage");
   await stage.selectOption({label:"Emerald Green"});
   await editor.getByLabel("Mat styling").selectOption({label:"Boxed initials"});
   await editor.getByRole("button",{name:"Save appearance"}).click();
   await expect(editor.getByText("Appearance saved")).toBeVisible();
   const stageView=page.locator(".ppw-arena-screen");
   async function check(label:string,selector:string){
    const block=page.locator(selector);
    await block.scrollIntoViewIfNeeded();
    await expect(stageView.locator("canvas")).toBeVisible();
    await expect(stageView).toHaveAttribute("aria-busy","false");
    for(const width of [320,390,430,1280]){
     await page.setViewportSize({width,height:844});
     expect(await page.locator("body").evaluate(b=>b.scrollWidth)).toBeLessThanOrEqual(width);
     if(art){
      await mkdir(art,{recursive:true});
      // Taller capture leaves the fixed game header and tab bar outside the component.
      await page.setViewportSize({width,height:1460});
      await block.evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
      await block.screenshot({path:resolve(art,label+"-"+width+".png"),animations:"disabled"});
     }
    }
    await page.setViewportSize({width:390,height:844});
   }
   await check("arena-identity",".ppw-arena-editor");
   const rival=await second.newPage();
   const rivalHeaders=await login(rival,rivalManagerId);
   const request=async(id:string,style:unknown)=>{
    const expectedRevision=await withWorldTransaction(db.pool,async tx=>Number((await tx.query<{revision:string}>(
     "SELECT revision FROM ppw_worlds WHERE world_id=$1",[worldId]))[0]!.revision));
    return rival.request.post(host.origin+"/api/card",{headers:rivalHeaders,data:{
     worldId,promotionId:id,method:"setArenaStyle",style,expectedRevision,requestId:randomUUID()}});
   };
   const custom={color:1,ropes:1,lights:3,stage:1,eventApron:true,mat:1};
   expect((await request(promotionId,custom)).status()).toBe(400);
   expect((await request(rivalPromotionId,{...custom,mat:3})).status()).toBe(400);
   expect(await (await request(rivalPromotionId,custom)).json()).toMatchObject({status:"APPLIED"});
   const current=await page.request.post(host.origin+"/api/card",{headers,data:{worldId,promotionId,method:"planner"}});
   expect(await current.json()).toMatchObject({arenaStyle:{stage:2,mat:2}});
   await page.reload();
   await page.getByRole("tab",{name:"Identity",exact:true}).click();
   await expect(stage).toHaveValue("Emerald Green");
   await page.goto(host.origin+"/#/planner");
   await page.getByRole("button",{name:"Change venue / date"}).first().click();
   for(const [id,production] of [["arena-0","LEAN"],["arena-1","STANDARD"],["arena-2","PREMIUM"]] as const){
    await page.getByLabel("Show venue").selectOption(id);
    await page.getByLabel("Show production").selectOption(production);
    await check("venue-"+production,".ppw-arena-preview");
    await expect(stageView.locator("canvas")).toHaveAttribute("aria-label",new RegExp("Crown Wrestling.*Ascension.*"+production));
    await expect(page.locator(".ppw-arena-preview")).toContainText("projected attendance");
   }
   await page.locator(".ppw-arena-preview").getByRole("button",{name:"Hardcam"}).click();
   await check("hardcam",".ppw-arena-preview");
   expect(host.providerRequests).toBe(0);
  }finally{await second.close();await host.close();}
 }finally{await db.close();}
});
