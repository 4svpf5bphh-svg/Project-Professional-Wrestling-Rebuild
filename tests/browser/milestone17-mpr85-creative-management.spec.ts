import {saveRightHandGuidance} from "../../src/db/right-hand-guidance.js";
import {createHash,randomUUID} from "node:crypto";
import {mkdir} from "node:fs/promises";
import {join,resolve} from "node:path";
import {expect,test} from "@playwright/test";
import {revealAllOwnedResults} from "../fixtures/reveal-results.js";
import {withWorldTransaction} from "../../src/db/transaction.js";
import {postgresPool} from "../../src/db/postgres.js";
import {publishCertifiedWorldNews} from "../../src/db/world-news.js";
import {publishYearEndHallOfFame,readWorldHeritage} from "../../src/db/world-honours.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId,seedMilestone8World}
 from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Requires disposable signed PostgreSQL.");

test("signed Contract Desk saves and clears a specific expiry instruction on phones",async({page})=>{
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const worldId="mpr85-renewals-"+randomUUID();
 const db=postgresPool(database);
 try{
  await seedMilestone8World(db.pool,worldId);
  const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),database,worldId);
  try{
   await page.goto(host.origin+"/#/contracts/expiring");
   await page.getByRole("textbox",{name:"Player ID"}).fill(managerId);
   await page.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
   await page.getByRole("button",{name:"Sign in",exact:true}).click();
   await expect(page.locator(".ppw-shell-brand strong")).toHaveText("Crown Wrestling");
   await page.goto(host.origin+"/#/contracts/expiring");
   const card=page.locator('[data-contract-id="deal-cody-rhodes"]');
   const evidence=process.env.PPW_M8_EVIDENCE;
   if(evidence)await mkdir(evidence,{recursive:true});
   const baseline=process.env.PPW_M8_BASELINE==="1";
   const capture=async(state:string,width:number)=>{
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
    if(evidence){
     const position=state==="veto"?card.getByRole("button",{name:"Clear expiry instruction"}):
      card.locator(":scope > summary");
     await position.evaluate(node=>node.scrollIntoView({block:"center"}));
     await page.screenshot({path:join(evidence,"renewals-"+state+"-"+width+".png"),animations:"disabled"});
    }
   };
   for(const width of [320,390,430]){
    await page.setViewportSize({width,height:844});
    await expect(card.locator(":scope > summary")).toContainText("Cody Rhodes");
    if(await card.getAttribute("open")===null)await card.locator(":scope > summary").click();
    await capture("open",width);
    if(baseline)continue;
    const button=card.getByRole("button",{name:"Do not renew",exact:true});
    await button.click();
    await expect(card.locator(":scope > summary")).toContainText("DO NOT RENEW");
    await expect(card.getByText(/This deal ends after Year 1, Week 4/)).toBeVisible();
    await expect(card.getByRole("button",{name:"Offer same-terms renewal"})).toHaveCount(0);
    await capture("veto",width);
    await page.reload();
    await expect(card.locator(":scope > summary")).toContainText("DO NOT RENEW");
    await card.locator(":scope > summary").click();
    await card.getByRole("button",{name:"Clear expiry instruction"}).click();
    await expect(card.locator(":scope > summary")).toContainText("EXPIRING");
    await expect(button).toBeVisible();
   }
  }finally{await host.close();}
 }finally{await db.close();}
});

test("signed Almanac shows incomplete Year 1 coverage and single-line World ranks",async({page})=>{
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const worldId="mpr85-almanac-"+randomUUID(),db=postgresPool(database);
 try{
  await seedMilestone8World(db.pool,worldId);
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`INSERT INTO ppw_world_news_weeks(world_id,year,week)
    SELECT $1,1,n FROM generate_series(6,51) n`,[worldId]);
   await tx.query(`INSERT INTO ppw_week_resolution_seals(world_id,year,week,certified_promotions)
    SELECT $1,1,n,2 FROM unnest(ARRAY[1,2,3,4,5,52]) AS weeks(n)`,[worldId]);
   await tx.query(`UPDATE ppw_booking_drafts SET status='SUBMITTED'
    WHERE world_id=$1 AND draft_id='tv-1'`,[worldId]);
   await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,show_name,show_day)
    VALUES($1,'ranking-night',$2,1,51,'SUBMITTED','Winter Classic',3)`,[worldId,promotionId]);
   await tx.query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,
    crowd_response,receipt_json,receipt_digest)
    VALUES($1,$2,'tv-1',1,1,'early-certified',89,'{}',repeat('1',64)),
          ($1,$2,'ranking-night',1,51,'recent-certified',80,'{}',repeat('2',64))`,[worldId,promotionId]);
   await tx.query(`INSERT INTO ppw_people(world_id,person_id,name,booking_division)
    SELECT $1,'rank-'||n,'International Championship Wrestler '||n,'MEN' FROM generate_series(1,20) n`,[worldId]);
   await tx.query(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
    SELECT $1,'ranking-night','bout-'||n,n,'MATCH',jsonb_build_object('matchType','SINGLES',
     'participants',jsonb_build_array(jsonb_build_object('personId','rank-'||(2*n-1)),
      jsonb_build_object('personId','rank-'||(2*n)))) FROM generate_series(1,10) n
    UNION ALL SELECT $1,'tv-1','early-match',1,'MATCH',
     '{"matchType":"SINGLES","participants":[{"personId":"aj-styles"},{"personId":"kurt-angle"}]}'::jsonb`,[worldId]);
   await tx.query(`INSERT INTO ppw_completed_show_matches(world_id,show_id,match_id,position,crowd_response,actual_finish,actual_winner_side)
    SELECT $1,draft_id,slot_id,position,90,'CLEAN_PIN','A' FROM ppw_card_slots
    WHERE world_id=$1 AND draft_id IN ('tv-1','ranking-night')`,[worldId]);
   await tx.query(`INSERT INTO ppw_completed_match_report_facts(world_id,show_id,match_id,rating_stars,execution_quality,chemistry_modifier,actual_minutes)
    SELECT $1,show_id,match_id,4.85,91,0,20 FROM ppw_completed_show_matches
    WHERE world_id=$1 AND show_id='ranking-night'`,[worldId]);
   await tx.query("UPDATE ppw_worlds SET week=52,phase='RESOLVING' WHERE world_id=$1",[worldId]);
   expect(await publishCertifiedWorldNews(tx,worldId,1,52)).toMatchObject({published:true});
   expect(await publishYearEndHallOfFame(tx,worldId,1,52)).toBe(0);
   await tx.query("UPDATE ppw_worlds SET year=2,week=1,phase='OPEN' WHERE world_id=$1",[worldId]);
  });
  await expect(withWorldTransaction(db.pool,tx=>publishCertifiedWorldNews(tx,worldId,1,1)))
   .rejects.toThrow("World news cannot precede certification");
  const archived=await readWorldHeritage(db.pool,{worldId,promotionId,playerId:managerId});
  expect(archived).toMatchObject({honours:[],hall:[]});
  const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),database,worldId);
  try{
   const evidence=process.env.PPW_M8_EVIDENCE,baseline=process.env.PPW_M8_BASELINE==="1";
   if(evidence)await mkdir(evidence,{recursive:true});
   await page.goto(host.origin+"/#/annual-awards");
   await page.getByRole("textbox",{name:"Player ID"}).fill(managerId);
   await page.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
   await page.getByRole("button",{name:"Sign in",exact:true}).click();
   await expect(page.locator(".ppw-shell-brand strong")).toHaveText("Crown Wrestling");
   const coverage=page.locator(".ppw-heritage-empty-spotlight");
   await expect(coverage).toContainText(baseline?"The first annual honours":"47 of 52 published weeks for Year 1");
   for(const width of [320,390,430]){
    await page.setViewportSize({width,height:844});
    await coverage.evaluate(node=>node.scrollIntoView({block:"center"}));
    if(evidence)await page.screenshot({path:join(evidence,"almanac-coverage-"+width+".png"),animations:"disabled"});
   }
   if(!baseline){
    expect(archived.seasonCoverage).toEqual([{year:2,publishedWeeks:0},{year:1,publishedWeeks:47}]);
    await page.getByRole("button",{name:/^Season · Year 1/}).click();
    await page.getByRole("dialog",{name:"Season",exact:true}).getByRole("button",{name:/Year 2/}).click();
    await expect(coverage).toContainText("The current season is still in progress");
    await page.goto(host.origin+"/#/hall-of-fame");
    await expect(page.locator(".ppw-hall-empty-wall")).toContainText("47 of 52 published weeks for Year 1");
   }
   await page.goto(host.origin+"/#/records");
   await page.getByRole("button",{name:/^Record scope ·/}).click();
   await page.getByRole("dialog",{name:"Record scope",exact:true})
    .getByRole("button",{name:"World Rankings",exact:true}).click();
   const ranks=page.locator(".ppw-industry-world-rank > strong");
   await expect(ranks).toHaveCount(20);
   const rank=ranks.nth(18);
   await expect(rank).toHaveText("#19");
   for(const width of [320,390,430]){
    await page.setViewportSize({width,height:844});
    await rank.evaluate(node=>node.scrollIntoView({block:"center"}));
    if(!baseline){
     for(const value of await ranks.evaluateAll(elements=>elements.slice(9,19).map(element=>{
      const text=document.createRange();text.selectNodeContents(element);
      return {lines:text.getClientRects().length,fits:text.getBoundingClientRect().right<=element.getBoundingClientRect().right+1};
     })))expect(value).toEqual({lines:1,fits:true});
     expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
    }
    if(evidence)await page.screenshot({path:join(evidence,"almanac-ranking-"+width+".png"),animations:"disabled"});
   }
   expect(host.providerRequests).toBe(0);
  }finally{await host.close();}
 }finally{await db.close();}
});

test("signed After the Bell gives Brick and Syble the certified crowd and manager calls",async({page})=>{
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const worldId="mpr85-debrief-"+randomUUID(),showId="tv-1",db=postgresPool(database);
 const keeper="aj-styles",opponent="kurt-angle",guide="ppw-manager-paul-heyman",runIn="fixture-regal";
 try{
  await seedMilestone8World(db.pool,worldId);
  const character=async(name:string)=>withWorldTransaction(db.pool,tx=>tx.query(`
   INSERT INTO ppw_right_hand_preferences(world_id,promotion_id,player_id,character)
   VALUES($1,$2,$3,$4) ON CONFLICT (world_id,promotion_id,player_id) DO UPDATE SET character=excluded.character
  `,[worldId,promotionId,managerId,name]));
  await character("BRICK");
  await saveRightHandGuidance(db.pool,worldId,managerId,promotionId,{enabled:false});
  // Synthetic certified-receipt fixture. No simulation or provider request is
  // needed to inspect the private reveal, projection and responsive controls.
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("SELECT ppw_seed_wrestling_managers($1)",[worldId]);
   await tx.query("INSERT INTO ppw_people(world_id,person_id,name) VALUES($1,$2,'William Regal')",[worldId,runIn]);
   await tx.query("UPDATE ppw_worlds SET week=2 WHERE world_id=$1",[worldId]);
   await tx.query("UPDATE ppw_booking_drafts SET status='SUBMITTED' WHERE world_id=$1 AND draft_id=$2",[worldId,showId]);
   const participants=[keeper,opponent].map(personId=>({personId,contractId:"deal-"+personId}));
   const match={matchType:"SINGLES",family:"INDIVIDUAL",participants,
    intent:"STORY",plannedFinish:"COUNT_OUT",plannedLengthMinutes:20,scriptedWinner:keeper,
    interference:{personId:runIn,aidedSide:"A",plannedOutcome:"THWARTED"}};
   const angle={kind:"INTERVIEW",participants:[participants[0],{personId:guide,contractId:"fixture-guide"}],
    actorIds:[keeper,guide],targetIds:[],outcome:"HAPPENS",durationMinutes:3,
    scene:{location:"INTERVIEW_AREA",visual:"NONE",purpose:"SET_UP_MATCH"},
    scriptedActions:[{action:"SPEAK",by:keeper,lineKind:"DIRECTION",
     line:"Styles talks about his number-one contender match."}]};
   const reaction={taste:"STORIES",reason:"HEEL_HEAT",investment:73,performers:[{personId:keeper,kind:"HEEL_CHEERS"}]};
   const receipt={worldId,promotionId,showId,year:1,week:1,resolutionId:"fixture-mpr85",crowdResponse:85,
    matches:[{matchId:"main",position:1,crowdResponse:87,actualFinish:"COUNT_OUT",actualWinnerSide:"A",audienceReaction:reaction}],
    segments:[{slotId:"interview",position:0,kind:"INTERVIEW",outcome:"HAPPENS",crowdResponse:83,ratingStars:4,
     managerSupport:{clientId:keeper,managerId:guide,impact:3.4}}]};
   const json=JSON.stringify(receipt);
   await tx.query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,
    crowd_response,receipt_json,receipt_digest) VALUES($1,$2,$3,1,1,$4,85,$5::jsonb,$6)`,
    [worldId,promotionId,showId,receipt.resolutionId,json,createHash("sha256").update(json).digest("hex")]);
   await tx.query(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
    VALUES($1,$2,'main',1,'MATCH',$3::jsonb),($1,$2,'interview',0,'SEGMENT',$4::jsonb)`,
    [worldId,showId,JSON.stringify(match),JSON.stringify(angle)]);
   await tx.query(`INSERT INTO ppw_completed_show_matches(world_id,show_id,match_id,position,crowd_response,actual_finish,actual_winner_side)
    VALUES($1,$2,'main',1,87,'COUNT_OUT','A')`,[worldId,showId]);
   await tx.query(`INSERT INTO ppw_completed_match_evidence(world_id,show_id,match_id,evidence_json)
    VALUES($1,$2,'main',$3::jsonb)`,[worldId,showId,JSON.stringify({
    matchId:"main",booking:{participants:[keeper,opponent],scriptedWinner:keeper,plannedFinish:"COUNT_OUT",
     interferencePlannedOutcome:"THWARTED"},resolution:{actualWinner:keeper,actualFinish:"COUNT_OUT",
      interference:{plannedOutcome:"THWARTED",actualOutcome:"THWARTED"}},
   })]);
   await tx.query(`INSERT INTO ppw_completed_match_report_facts(world_id,show_id,match_id,rating_stars,execution_quality,
    chemistry_modifier,actual_minutes) VALUES($1,$2,'main',4.25,87,-4,20)`,[worldId,showId]);
   await tx.query(`INSERT INTO ppw_completed_show_segments(world_id,show_id,slot_id,position,kind,authored_outcome,crowd_response)
    VALUES($1,$2,'interview',0,'INTERVIEW','HAPPENS',83)`,[worldId,showId]);
   const gorilla={staffName:"Fixture producer",policy:"STICK_TO_CARD",crowdAdjustment:1,
    incidents:[{matchId:"main",position:1,kind:"CROWD_SURGE",evidence:"Crowd picked up at the bell",
     choice:"STAY_WITH_PLAN",reason:"Keep the running order."}]};
   await tx.query(`INSERT INTO ppw_gorilla_show_logs(world_id,show_id,promotion_id,policy,staff_name,log_json)
    VALUES($1,$2,$3,'STICK_TO_CARD','Fixture producer',$4::jsonb)`,[worldId,showId,promotionId,JSON.stringify(gorilla)]);
  });
  const host=await startMilestone8Host(resolve("."),database,worldId);
  try{
   await page.goto(host.origin+"/#/results");
   await page.getByRole("textbox",{name:"Player ID"}).fill(managerId);
   await page.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
   await page.getByRole("button",{name:"Sign in",exact:true}).click();
   await expect(page.locator(".ppw-shell-brand strong")).toHaveText("Crown Wrestling");
   const evidence=process.env.PPW_M8_EVIDENCE;
   if(evidence)await mkdir(evidence,{recursive:true});
   for(const name of ["BRICK","SYBLE"] as const){
    if(name==="SYBLE"){
     await character(name);
     // The report and archive share #/results. The Tape Library control clears the report history state.
     await page.getByRole("button",{name:/^Tape Library/}).click();
    }
    await page.getByRole("button",{name:/Ascension.*Read ringside report/}).click();
    const review=page.getByRole("region",{name:"Post-show review"});
    if(name==="BRICK"){
     await expect(review).toHaveCount(0);
     await revealAllOwnedResults(page);
     await expect(page.locator(".ppw-result-angle")).toContainText("AJ Styles vs Kurt Angle later on the card as a bid");
     await expect(page.locator(".ppw-result-match")).toContainText("William Regal tried to interfere and was stopped.");
     await expect(page.locator(".ppw-result-match")).toContainText("The referee's count decided the match.");
     const lineup=page.getByLabel("Match competitors");
     for(const width of [320,390,430]){
      await page.setViewportSize({width,height:844});
      const portraits=await lineup.locator(".ppw-result-photo").evaluateAll(nodes=>
       nodes.map(node=>node.getBoundingClientRect().top));
      expect(Math.abs(portraits[0]!-portraits[1]!)).toBeLessThanOrEqual(1);
      if(evidence){
       await lineup.evaluate(node=>node.scrollIntoView({block:"center"}));
       await page.screenshot({path:join(evidence,"results-portraits-"+width+".png"),animations:"disabled"});
      }
     }
    }
    await page.getByRole("button",{name:"After the Bell"}).click();
    const heading=review.getByRole("heading",{name:"POST-SHOW MANAGEMENT BRIEF"});
    await expect(heading).toBeVisible();
    await expect(review).toContainText(name==="BRICK"?"Brick":"Syble");
    await expect(review.getByText(/They cheered AJ Styles/)).toBeVisible();
    await expect(review.getByText(/AJ Styles vs Kurt Angle recorded a negative chemistry signal/)).toBeVisible();
    await expect(review.getByText(/Paul Heyman added 3.4 points/)).toBeVisible();
    await expect(review.getByText(/Review curtain decisions/)).toHaveCount(0);
    await expect(page.getByText("Crew and Gorilla notes",{exact:true})).toBeVisible();
    await expect(page.getByText("Keep the running order.",{exact:false})).not.toBeVisible();
    for(const width of [320,390,430]){
     await page.setViewportSize({width,height:844});
     await heading.evaluate(node=>node.scrollIntoView({block:"center"}));
     expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
     if(evidence)await page.screenshot({path:join(evidence,"debrief-"+name.toLowerCase()+"-"+width+".png"),animations:"disabled"});
    }
   }
   expect(host.providerRequests).toBe(0);
  }finally{await host.close();}
 }finally{await db.close();}
});
