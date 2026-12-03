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
   async function save(owner:Owner,showId:string,fixtures:{slotId:string;payload:unknown}[]){
    await change(owner,"save",{showId,matches:fixtures,runningOrder:fixtures.map(f=>f.slotId),segments:[]});
   }
   const ready=(owner:Owner,showId:string)=>change(owner,"ready",{showId,confirmReadyToRun:true});
   async function bookAtlas(week:number){
    const showId="atlas-"+week;
    await save(atlas,showId,[{slotId:"rival-main",payload:match([["talent-1-0"],["talent-1-1"]])}]);
    await ready(atlas,showId);
   }
   const getFixtures=async (showId:string):Promise<BookableTournamentFixture[]>=>
    (await call(crown,"load",{showId})).tournamentBouts;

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
   await save(crown,"tv-1",first.map(b=>fixture(b)));
   await page.goto(host.origin+"/#/home");await page.reload();
   await page.locator("[data-ppw-upcoming-show='Ascension']").first().click();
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
   expect(report.entries.every((m:{fallout:{narration?:unknown}})=>Array.isArray(m.fallout.narration))).toBe(true);
   await page.goto(host.origin+"/#/home");await page.reload();
   const deck=page.getByRole("region",{name:"Weekly recap",exact:true});
   await deck.getByRole("button",{name:"Read recap"}).click();
   await expect(deck.getByText("At the gate")).toBeVisible();
   await deck.locator(".ppw-recap-body").evaluate(body=>{
    const pointer=(x:number)=>new Touch({identifier:1,target:body,clientX:x,clientY:80});
    body.dispatchEvent(new TouchEvent("touchstart",{touches:[pointer(240)],bubbles:true}));
    body.dispatchEvent(new TouchEvent("touchend",{changedTouches:[pointer(65)],bubbles:true}));
   });
   await expect(deck.getByText("Match of the week")).toBeVisible();
   await deck.getByRole("button",{name:"Read Ringside"}).click();
   const editorial=page.locator(".ppw-ringside-dispatch");
   await expect(editorial).toHaveAttribute("data-ai-status","fallback");
   const bout=page.locator(".ppw-result-match").first();
   if(!await bout.evaluate(node=>(node as HTMLDetailsElement).open))await bout.locator(":scope > summary").click();
   await expect(bout.locator(".ppw-ringside-slot")).toBeVisible();
   await expect(bout.locator(".ppw-ringside-slot")).not.toBeEmpty();
   await bout.locator(".ppw-ringside-slot").scrollIntoViewIfNeeded();
   await capture("certified-match");
   await capture("ringside-offline");
   const finals=await getFixtures("tv-2");
   expect(finals).toHaveLength(1);
   await save(crown,"tv-2",finals.map(b=>fixture(b)));
   await save(crown,"the-lottery",[{slotId:"lottery-main",payload:match([["aj-styles"],["kurt-angle"]],{plannedLengthMinutes:27,tempo:"SLOW_BURN",directive:"TECHNICAL_SHOWCASE",afterBell:"HANDSHAKE"})}]);
   await ready(crown,"tv-2");await ready(crown,"the-lottery");
   await bookAtlas(2);await advance(2);
   const premium=await call(crown,"results",{showId:"the-lottery"});
   expect(premium.entries[0]).toMatchObject({outcome:"CLEAN_PIN",
    fallout:{afterBell:{beat:"HANDSHAKE",minutes:1,held:false}}});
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
   await expect(deck.getByText(/The Lottery · PPV/)).toBeVisible();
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
   await ready(crown,"tv-6");await bookAtlas(6);await advance(6);
   expect((await call(crown,"results",{showId:"tv-6"})).entries[0].fallout.title)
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
   for(const owner of [crown,atlas])for(const targetPromotionId of [promotionId,rivalPromotionId])
    await change(owner,"setSharedDarkWeek",{targetPromotionId,approve:true});
   await advance(7);
   expect((await call(crown,"overview")).promotion.weeklyRecap).toMatchObject({week:7,shows:[]});
   await page.goto(host.origin+"/#/home");await page.reload();
   await deck.getByRole("button",{name:"Read recap"}).click();
   await expect(deck.getByText("Your promotion had no show this week.")).toBeVisible();
   await capture("dark-week",".ppw-weekly-recap");
   expect(host.providerRequests).toBe(0);
  }finally{
   await second.close();
   await host.close();
  }
 }finally{await db.close();}
});
