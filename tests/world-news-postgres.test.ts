import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {originalGenesisFixture} from "./fixtures/original-genesis.js";
import {importOriginalGenesis} from "../src/db/import-original-genesis.js";
import {joinWorld} from "../src/db/membership-operations.js";
import {submitPromotionClaim} from "../src/db/promotion-commands.js";
import {publishCertifiedWorldNews} from "../src/db/world-news.js";
import {publishLateAiSigningNews} from "../src/db/late-world-signing-news.js";
import {readIndustryWorldNews} from "../src/db/industry-news.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {readBusinessWorkspace} from "../src/db/business-workspace.js";
import {requestGroqEditorial} from "../src/db/groq-ai-director.js";
import {publishWeeklyWorldEditorial,readWeeklyWorldEditorialRuns,serializeWeeklyInspection} from "../src/db/weekly-world-editorial.js";
import {dispatchCardRpc} from "../src/web/card-rpc.js";
import {weeklyHotTagThread,weeklyRatingsStory} from "../src/domain/weekly-world-editorial.js";
import {openAiIncentiveModel} from "../src/domain/openai-incentive-policy.js";
const url=process.env.PPW_NEON_TEST_URL;
test("certified human and AI shows publish public awards, kept replay-safe and inaccessible to outsiders",{
 skip:!url?"No disposable PostgreSQL":false
},async()=>{
 const world="news-"+randomUUID(),owner="owner-"+randomUUID(),
  db=postgresPool(url!,3);
 try{
  await importOriginalGenesis(db.pool,originalGenesisFixture(world,96));
  assert.equal((await joinWorld(db.pool,{worldId:world,playerId:owner,
   requestId:"news-join",expectedRevision:0})).status,"APPLIED");
  assert.equal((await submitPromotionClaim(db.pool,{worldId:world,playerId:owner,
   promotionId:"promotion-0",requestId:"news-claim",expectedRevision:1})).status,"APPLIED");
  const roster=await withWorldTransaction(db.pool,tx=>tx.query<{
   person_id:string;name:string}>(`
   SELECT person_id,name FROM ppw_people WHERE world_id=$1
   ORDER BY person_id LIMIT 4`,[world]));
  assert.equal(roster.length,4);
  const [a,b,c,d]=roster.map(p=>p.person_id);
  const payload=(one:string,two:string)=>JSON.stringify({
   matchType:"SINGLES",scriptedWinner:one,
   participants:[{personId:one,contractId:"c1"},
    {personId:two,contractId:"c2"}],
   secretBookingNote:"PRIVATE FUTURE PLANS"
  });
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`
    INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,
     status,show_name,event_type,show_day)
    VALUES($1,'hshow','promotion-0',1,1,'SUBMITTED','Human Fight Night','REGULAR',2),
     ($1,'aishow','promotion-1',1,1,'SUBMITTED','AI Crown Night','MAJOR',4),
     ($1,'future','promotion-1',1,2,'DRAFT','PRIVATE FUTURE PLANS','MAJOR',4)`,[world]);
   for(const [show,match,one,two] of [
    ["hshow","hmatch",a!,b!],["aishow","aimatch",c!,d!]
   ]){
    await tx.query(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
     VALUES($1,$2,$3,1,'MATCH',$4::jsonb)`,
     [world,show,match,payload(one,two)]);
   }
   await tx.query(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
    VALUES($1,'aishow','angle',2,'SEGMENT',$2::jsonb)`,
    [world,JSON.stringify({kind:"TURN",actorIds:[c],targetIds:[d],
     hiddenCreativeDisagreement:"DO NOT PUBLISH THIS"})]);
   await tx.query(`INSERT INTO ppw_completed_shows(
    world_id,promotion_id,show_id,year,week,resolution_id,
    crowd_response,receipt_json,receipt_digest)
    VALUES($1,'promotion-0','hshow',1,1,'h-res',42,'{}',repeat('a',64)),
     ($1,'promotion-1','aishow',1,1,'ai-res',91,'{}',repeat('b',64))`,[world]);
   await tx.query(`INSERT INTO ppw_completed_show_matches(
    world_id,show_id,match_id,position,crowd_response,actual_finish,actual_winner_side)
    VALUES($1,'hshow','hmatch',1,83,'CLEAN_PIN','A'),
     ($1,'aishow','aimatch',1,96,'CLEAN_PIN','A')`,[world]);
   await tx.query(`INSERT INTO ppw_completed_match_evidence(world_id,show_id,match_id,evidence_json)
    VALUES($1,'hshow','hmatch',$2::jsonb)`,[world,JSON.stringify({
     narration:{v:1,beats:[{kind:"TECHNICAL_EXCHANGE"},{kind:"NEAR_FALL",cover:b,escape:a}]}
    })]);
   await tx.query(`INSERT INTO ppw_completed_match_report_facts(
    world_id,show_id,match_id,rating_stars,execution_quality,
    chemistry_modifier,actual_minutes)
    VALUES($1,'hshow','hmatch',4.00,80,0,15),
     ($1,'aishow','aimatch',4.75,93,1,18)`,[world]);
   await tx.query(`INSERT INTO ppw_completed_show_segments(
    world_id,show_id,slot_id,position,kind,authored_outcome,
    crowd_response,story_json)
    VALUES($1,'aishow','angle',2,'TURN','HAPPENS',92,$2::jsonb)`,
    [world,JSON.stringify({kind:"TURN",outcome:"HAPPENS",position:2,
     headline:"A change of allegiance",actorIds:[c],targetIds:[d],
     privateRumour:"HIDDEN CONTRACT TALKS"})]);
   await tx.query("UPDATE ppw_booking_drafts SET booking_origin='AI' WHERE world_id=$1 AND draft_id='aishow'",[world]);
   await tx.query(`INSERT INTO ppw_programmes(world_id,promotion_id,programme_id,status,heat,repetition,
    started_week_index,programme_format,ai_authored,creative_intent)
    VALUES($1,'promotion-0','human-rivalry','ACTIVE',72,0,0,'RIVALRY',false,
     '{"blueprintId":"BETRAYAL","motivation":"PRIVATE FUTURE PLANS"}'),
     ($1,'promotion-1','ai-rivalry','ACTIVE',82,0,0,'RIVALRY',true,
     '{"blueprintId":"RESPECT","motivation":"Earn a fair contest"}')`,[world]);
   await tx.query(`INSERT INTO ppw_programme_match_activities
    (world_id,promotion_id,programme_id,draft_id,slot_id,kind)
    VALUES($1,'promotion-0','human-rivalry','hshow','hmatch','MATCH'),
     ($1,'promotion-1','ai-rivalry','aishow','aimatch','MATCH')`,[world]);
   await tx.query(`INSERT INTO ppw_programme_resolved_activities
    (world_id,promotion_id,programme_id,show_id,slot_id,kind,week_index,signature,crowd_response,impact,winner_side)
    VALUES($1,'promotion-0','human-rivalry','hshow','hmatch','MATCH',0,'public-human-match',83,80,'A'),
     ($1,'promotion-1','ai-rivalry','aishow','aimatch','MATCH',0,'public-ai-match',96,90,'A')`,[world]);
   // An immutable settled title contest, not a drafted booking, identifies
   // a new singles champion. The World history story reuses this proof.
   await tx.query(`INSERT INTO ppw_championships(
    world_id,promotion_id,championship_id,name,division,status,prestige,current_reign_id)
    VALUES($1,'promotion-0','news-title','World Crown','SINGLES','ACTIVE',65,'news-reign')`,[world]);
   await tx.query(`INSERT INTO ppw_championship_reigns(
    world_id,promotion_id,championship_id,reign_id,holder_type,person_id,status,start_week_index)
    VALUES($1,'promotion-0','news-title','news-reign','PERSON',$2,'ACTIVE',0)`,[world,a]);
   await tx.query(`INSERT INTO ppw_championship_contests(
    world_id,promotion_id,championship_id,show_id,slot_id,
    prior_reign_id,winner_person_id,title_changed)
    VALUES($1,'promotion-0','news-title','hshow','hmatch',NULL,$2,true)`,[world,a]);
   // Only the already certified human final can generate a tournament story;
   // the AI draft and an unfinished cup remain private.
   await tx.query(`INSERT INTO ppw_tournaments(world_id,promotion_id,
    tournament_id,name,division,status,entrants_count,created_week_index,
    winner_person_id)
    VALUES($1,'promotion-0','cup-final','King''s Crown','MEN','COMPLETE',4,0,$2),
     ($1,'promotion-1','future-cup','Private Future Cup','MEN','ACTIVE',4,0,NULL)`,
     [world,a]);
   await tx.query(`INSERT INTO ppw_tournament_bouts(world_id,promotion_id,
    tournament_id,bout_no,person_a,person_b,show_id,slot_id,
    winner_person_id,resolved_week_index)
    VALUES($1,'promotion-0','cup-final',3,$2,$3,'hshow','hmatch',$2,0),
     ($1,'promotion-1','future-cup',1,$4,$5,NULL,NULL,NULL,NULL)`,
     [world,a,b,c,d]);
   // Only actually signed contracts count as public World contract news.
   // Pending/private negotiation terms are absent from the event payload.
   await tx.query(`INSERT INTO ppw_ledger_events
     (world_id,year,week,event_type,payload)
     VALUES ($1,1,1,'CONTRACT_SIGNED',$2::jsonb),
      ($1,1,1,'AI_STRATEGIC_TALENT_SIGNED',$3::jsonb)`,
     [world,JSON.stringify({personId:a,promotionId:"promotion-0",offerId:"accepted-public"}),
      JSON.stringify({personId:c,promotionId:"promotion-1",contractId:"ai-public"})]);
   await tx.query(`UPDATE ppw_worlds SET phase='RESOLVING' WHERE world_id=$1`,[world]);
  });
  await assert.rejects(withWorldTransaction(db.pool,tx=>
   publishCertifiedWorldNews(tx,world,1,1)),/certification/);
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`INSERT INTO ppw_week_resolution_seals(
    world_id,year,week,certified_promotions) VALUES($1,1,1,8)`,[world]);
  });
  const first=await withWorldTransaction(db.pool,tx=>publishCertifiedWorldNews(tx,world,1,1));
  assert.equal(first.published,true);
  assert.equal(first.awards,2);
  assert.ok(first.stories>=1);
  const replay=await withWorldTransaction(db.pool,tx=>publishCertifiedWorldNews(tx,world,1,1));
  assert.equal(replay.published,false);
  const result=await readIndustryWorldNews(db.pool,{
   worldId:world,promotionId:"promotion-0",playerId:owner});
  assert.deepEqual(result.latestEdition,{year:1,week:1},
   "This Week must cite a sealed edition, not the current open booking week");
  assert.equal(result.awards[0]!.kind,"MATCH");
  assert.deepEqual(result.annualAwards,[],"Year-end honours need a complete 52-week ledger");
  assert.equal(result.awards[0]!.promotionName,"Promotion 1");
  assert.equal(result.awards[0]!.rating,4.75);
  assert.ok(result.awards.some(x=>x.kind==="ANGLE"&&x.rating===92));
  assert.ok(result.stories.some(x=>x.desk==="DIRT"&&x.certainty==="SPECULATION"));
  const matchStory=result.stories.find(story=>story.id==="match:hshow:hmatch");
  assert.ok(matchStory?.summary.includes(roster[1]!.name+" got two. "+
   roster[0]!.name+" kicked out. The referee counted three. A clean pinfall settled the contest. "+roster[0]!.name+" took the decision."));
  const signed=result.stories.filter(x=>x.id.startsWith("signing:"));
  assert.equal(signed.length,2);
  assert.ok(signed.some(x=>x.title===roster[0]!.name+" signs with Promotion 0"));
  assert.ok(signed.some(x=>x.title===roster[2]!.name+" signs with Promotion 1"));
  assert.ok(signed.every(x=>x.desk==="OFFICIAL"&&x.certainty==="CONFIRMED"));
  assert.ok(signed.every(x=>!JSON.stringify(x).includes("accepted-public")),
   "Private offer references never become public news");
  assert.ok(signed.every(x=>x.showId===""),
   "Off-show signed deals must never pretend to belong to a completed card");
  const offShow=await withWorldTransaction(db.pool,tx=>
   tx.query<{story_key:string;show_id:string|null}>(`
    SELECT story_key,show_id FROM ppw_world_news_items
    WHERE world_id=$1 AND story_key LIKE 'signing:%'`,[world]));
  assert.equal(offShow.length,2);
  assert.ok(offShow.every(x=>x.show_id===null),
   "An official contract signing has no fabricated show foreign key");
  // Weekly recruitment happens after the main News snapshot in the actual
  // finance/World pipeline. Add a real AI signing after that seal, not before.
  await withWorldTransaction(db.pool,tx=>tx.query(`
   INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
   VALUES($1,1,1,'AI_STRATEGIC_TALENT_SIGNED',$2::jsonb)`,
   [world,JSON.stringify({personId:d,promotionId:"promotion-1",
    contractId:"signed-after-news"})]));
  const late=await withWorldTransaction(db.pool,tx=>
   publishLateAiSigningNews(tx,world,1,1));
  assert.equal(late,1,"A late signed AI wrestler gets a real official story");
  assert.equal(await withWorldTransaction(db.pool,tx=>
   publishLateAiSigningNews(tx,world,1,1)),0,
   "The same World event must never publish twice on replay");
  const afterLate=await readIndustryWorldNews(db.pool,{
   worldId:world,promotionId:"promotion-0",playerId:owner});
  assert.ok(afterLate.stories.some(x=>x.title===roster[3]!.name+
   " signs with Promotion 1"&&x.showId===""));
  const falseMoments=await withWorldTransaction(db.pool,tx=>
   tx.query<{moment_key:string}>(`
    SELECT moment_key FROM ppw_world_moments
    WHERE world_id=$1 AND moment_key LIKE 'signing:%'`,[world]));
  assert.deepEqual(falseMoments,[],
   "An off-show signing cannot create an invented match-event heritage entry");
  const crown=result.stories.find(x=>x.id==="tournament:cup-final");
  assert.equal(crown?.desk,"OFFICIAL");
  assert.equal(crown?.certainty,"CONFIRMED");
  assert.equal(crown?.sourceKind,"EVENT");
  assert.match(crown?.title??"",/King's Crown/);
  assert.match(crown?.summary??"",/4\.00 stars/);
  const champion=result.stories.find(x=>x.sourceKind==="TITLE");
  assert.equal(champion?.title,roster[0]!.name+" captures World Crown at Human Fight Night");
  assert.match(champion?.summary??"",/title was vacant heading into the contest/);
  const moments=await withWorldTransaction(db.pool,tx=>
   tx.query<{headline:string}>(`SELECT headline FROM ppw_world_moments
    WHERE world_id=$1 AND year=1 AND week=1 AND kind='TITLE'`,[world]));
  assert.ok(moments.some(m=>m.headline===champion?.title),
   "Historical World Moment uses the same confirmed named champion");
  assert.ok(!JSON.stringify(result.stories).includes("Private Future Cup"),
   "An unfinished tournament and future draft must not leak into public news");
  const publicText=JSON.stringify(result);
  assert.ok(!publicText.includes("PRIVATE FUTURE PLANS"));
  assert.ok(!publicText.includes("HIDDEN CONTRACT TALKS"));
  assert.ok(!publicText.includes("DO NOT PUBLISH"));
  const humanRivalry=result.stories.find(story=>story.id==="programme:official:human-rivalry");
  assert.equal(humanRivalry?.certainty,"CONFIRMED");
  assert.match(humanRivalry.summary,/Human Fight Night/);
  assert.ok(humanRivalry.summary.includes(roster[0]!.name+" took the decision"));
  assert.doesNotMatch(humanRivalry.title+" "+humanRivalry.summary,/betrayal|private/i);
  assert.ok(result.stories.some(story=>story.id==="programme:official:ai-rivalry"&&story.desk==="OFFICIAL"));
  const viaRpc=await dispatchCardRpc({pool:db.pool,actor:{playerId:owner}},
   "industryNews",{worldId:world,promotionId:"promotion-0",playerId:"outsider"});
  assert.ok(JSON.stringify(viaRpc).includes("AI Crown Night"));
  await assert.rejects(readIndustryWorldNews(db.pool,{
   worldId:world,promotionId:"promotion-0",playerId:"outsider"}),/access denied/);
  // The PPV press answer belongs to the previous published week. After the
  // next week's actual certified broadcast, World News can revisit the
  // public statement without ever reading the private future booking.
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`INSERT INTO ppw_world_news_items(
    world_id,year,week,story_key,desk,certainty,promotion_id,promotion_name,
    show_id,title,summary,source_kind)
    VALUES($1,1,1,'press:official:hshow','OFFICIAL','CONFIRMED',
     'promotion-0','Promotion 0','hshow',
     'Josh Robinson says no comment after Human Fight Night',
     'Manager said No comment after the completed premium event.','EVENT')`,[world]);
   await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,show_name,event_type,show_day)
    VALUES($1,'nextshow','promotion-0',1,2,'SUBMITTED','Next Broadcast','REGULAR',2)`,[world]);
   await tx.query(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
    VALUES($1,'nextshow','nextmatch',1,'MATCH',$2::jsonb)`,
    [world,payload(a!,b!)]);
   await tx.query(`INSERT INTO ppw_completed_shows(
    world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,
    receipt_json,receipt_digest)
    VALUES($1,'promotion-0','nextshow',1,2,'next-res',85,'{}',repeat('c',64))`,[world]);
   await tx.query(`INSERT INTO ppw_completed_show_matches(
    world_id,show_id,match_id,position,crowd_response,actual_finish,actual_winner_side)
    VALUES($1,'nextshow','nextmatch',1,90,'CLEAN_PIN','A')`,[world]);
   await tx.query(`INSERT INTO ppw_completed_match_report_facts(
    world_id,show_id,match_id,rating_stars,execution_quality,
    chemistry_modifier,actual_minutes)
    VALUES($1,'nextshow','nextmatch',4.5,82,1,17)`,[world]);
   await tx.query(`INSERT INTO ppw_championship_contests(
    world_id,promotion_id,championship_id,show_id,slot_id,
    prior_reign_id,winner_person_id,title_changed)
    VALUES($1,'promotion-0','news-title','nextshow','nextmatch','news-reign',$2,true)`,[world,b]);
   await tx.query("UPDATE ppw_worlds SET week=2 WHERE world_id=$1",[world]);
   await tx.query(`INSERT INTO ppw_week_resolution_seals(
    world_id,year,week,certified_promotions) VALUES($1,1,2,1)`,[world]);
  });
  const nextIssue=await withWorldTransaction(db.pool,tx=>
   publishCertifiedWorldNews(tx,world,1,2));
  assert.equal(nextIssue.published,true);
  const followup=await withWorldTransaction(db.pool,tx=>tx.query<{
   story_key:string;title:string;summary:string;show_id:string}>(`
    SELECT story_key,title,summary,show_id FROM ppw_world_news_items
    WHERE world_id=$1 AND year=1 AND week=2 AND story_key LIKE 'press:followup:%'`,
    [world]));
  assert.equal(followup.length,1);
  assert.equal(followup[0]!.show_id,"nextshow");
  assert.match(followup[0]!.summary,/Next Broadcast/);
  assert.match(followup[0]!.summary,/no comment/i);
  assert.doesNotMatch(JSON.stringify(followup),/PRIVATE FUTURE PLANS/);
  assert.equal((await withWorldTransaction(db.pool,tx=>
   publishCertifiedWorldNews(tx,world,1,2))).published,false);
  const arc=await withWorldTransaction(db.pool,async tx=>({
   cases:await tx.query(`SELECT case_key,chapter,last_followup_week_index,subject
    FROM ppw_world_rumour_cases WHERE world_id=$1`,[world]),
   stories:await tx.query<{story_key:string;summary:string;certainty:string}>(`
    SELECT story_key,summary,certainty FROM ppw_world_news_items
    WHERE world_id=$1 AND year=1 AND week=2
     AND (story_key LIKE 'followup:%' OR story_key LIKE 'rumour:title:%')`,[world])
  }));
  assert.deepEqual(arc.cases,[{case_key:"rumour:title:hshow:hmatch",chapter:1,
   last_followup_week_index:1,subject:{kind:"TITLE",championshipId:"news-title"}}]);
  assert.deepEqual(arc.stories.map(s=>[s.story_key,s.certainty]),[
   ["followup:rumour:title:hshow:hmatch:1:2","SPECULATION"]]);
  assert.match(arc.stories[0]!.summary,/captures World Crown at Next Broadcast/);

  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`INSERT INTO ppw_world_news_weeks(world_id,year,week)
    SELECT $1,1,generate_series(2,52) ON CONFLICT DO NOTHING`,[world]);
   await tx.query(`UPDATE ppw_worlds SET year=2,week=1 WHERE world_id=$1`,[world]);
  });
  const annual=await readIndustryWorldNews(db.pool,{
   worldId:world,promotionId:"promotion-0",playerId:owner});
  assert.deepEqual(annual.latestEdition,{year:1,week:52},
   "At New Year, the final previous-year issue remains This Week until a new edition certifies");
  assert.equal(annual.annualAwards.length,2);
  assert.equal(annual.annualAwards.find(a=>a.kind==="MATCH")?.rating,4.75);
  assert.equal(annual.annualAwards.find(a=>a.kind==="ANGLE")?.rating,92);
  assert.equal(annual.awards.length,0,"Older weekly awards leave the 13-week feed");

 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_world_moments",
    "ppw_world_news_items","ppw_world_news_awards",
    "ppw_world_news_weeks","ppw_programme_resolved_activities","ppw_programme_match_activities","ppw_programmes",
    "ppw_completed_match_report_facts","ppw_completed_match_evidence",
    "ppw_tournament_bouts","ppw_tournaments",
    "ppw_completed_show_segments","ppw_championship_contests",
    "ppw_championship_reigns","ppw_completed_show_matches",
    "ppw_completed_shows","ppw_card_slots","ppw_booking_drafts",
    "ppw_week_resolution_seals","ppw_ledger_events","ppw_command_receipts",
    "ppw_promotion_controls","ppw_memberships","ppw_contracts",
    "ppw_championships","ppw_people","ppw_venues",
    "ppw_promotion_market_states","ppw_promotions","ppw_markets"])
     await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[world]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=$1",[owner]);
   await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[world]);
  }).finally(()=>db.close());
 }
});


test("AI-only week: one shared paced public batch, ratings, both managers, replay and failures",{skip:!url?"No disposable PostgreSQL":false},async(t)=>{
 const world="weekly-editorial-"+randomUUID(),players=["editorial-a-"+randomUUID(),"editorial-b-"+randomUUID()],db=postgresPool(url!,4);
 const reset=()=>withWorldTransaction(db.pool,async tx=>{
  await tx.query("DELETE FROM ppw_groq_dispatch_gate WHERE id=1",[]);
  await tx.query("DELETE FROM ppw_groq_daily_usage WHERE usage_day=timezone('UTC',now())::date",[]);
  await tx.query("DELETE FROM ppw_openai_preview_daily_usage WHERE usage_day=timezone('UTC',now())::date",[]);
  await tx.query("DELETE FROM ppw_openai_preview_monthly_usage WHERE usage_month=date_trunc('month',timezone('UTC',now()))::date",[]);
 });
 try{
  await reset();
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:world,name:"Weekly editorial",seed:123,rulesetVersion:"test"});
   for(const [id,name] of [["human-a","Crown Wrestling"],["human-b","Rival Wrestling"],["ai","Titan Wrestling"]])
    await addPromotion(tx,world,{id:id!,name:name!,tier:"LOCAL"});
   await tx.query("UPDATE ppw_worlds SET phase='OPEN',next_lock_at=now()+interval '1 day' WHERE world_id=$1",[world]);
  });
  for(let i=0;i<players.length;i++){
   assert.equal((await joinWorld(db.pool,{worldId:world,playerId:players[i]!,requestId:"join-"+i,expectedRevision:i*2})).status,"APPLIED");
   assert.equal((await submitPromotionClaim(db.pool,{worldId:world,playerId:players[i]!,promotionId:i===0?"human-a":"human-b",requestId:"claim-"+i,expectedRevision:i*2+1})).status,"APPLIED");
  }
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("INSERT INTO ppw_world_news_weeks(world_id,year,week) VALUES($1,1,1),($1,1,2),($1,1,3)",[world]);
   await tx.query(`INSERT INTO ppw_world_news_items(world_id,year,week,story_key,desk,certainty,promotion_id,promotion_name,title,summary,source_kind)
    VALUES($1,1,1,'event:ai','OFFICIAL','CONFIRMED','ai','Titan Wrestling','Titan Wrestling draws strong crowd','The AI promotion held a televised event.','EVENT'),
    ($1,1,1,'wild:ai','DIRT','SPECULATION','ai','Titan Wrestling','Titan Wrestling faces questions','Could Titan Wrestling give its inflatable mascot an entrance?','EVENT'),
    ($1,1,2,'event:ai2','OFFICIAL','CONFIRMED','ai','Titan Wrestling','Titan Wrestling draws another crowd','The AI promotion held another public event.','EVENT')`,[world]);
   await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,booking_class,show_day,show_name,event_type)
    VALUES($1,'ai-tv','ai',1,1,'SUBMITTED','REGULAR',2,'Titan TV','REGULAR'),
    ($1,'private','human-a',1,4,'DRAFT','REGULAR',2,'PRIVATE FUTURE PLANS','REGULAR')`,[world]);
   await tx.query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
    VALUES($1,'ai','ai-tv',1,1,'ai-receipt',88,'{}',repeat('c',64))`,[world]);
   await tx.query(`INSERT INTO ppw_world_news_items(world_id,year,week,story_key,desk,certainty,
    promotion_id,promotion_name,show_id,title,summary,source_kind)
    SELECT $1,1,1,'title:routine:'||n,'OFFICIAL','CONFIRMED','ai','Titan Wrestling','ai-tv',
     'Titan Wrestling fills Trophy '||n,'The title was vacant heading into the contest.','TITLE'
    FROM generate_series(1,45) n`,[world]);
   await tx.query(`INSERT INTO ppw_show_economics(world_id,show_id,promotion_id,year,week,attendance,expected_demand,
    gate_revenue,venue_cost,production_cost,travel_cost,appearance_fees,total_cost,net_result,incremental_cash,
    audience_format,tv_household_rating,estimated_viewers)
    VALUES($1,'ai-tv','ai',1,1,1000,1000,100000,10000,10000,0,10000,30000,70000,70000,'TV',3.2,5392000)`,[world]);
   await tx.query("UPDATE ppw_worlds SET week=2 WHERE world_id=$1",[world]);
  });
  let calls=0;
  const transport:typeof fetch=async(_url,init)=>{
   calls++;
   const request=JSON.parse(String(init?.body));
   assert.equal(request.model,"openai/gpt-oss-20b");
   assert.doesNotMatch(JSON.stringify(request),/PRIVATE FUTURE PLANS/);
   const sources=JSON.parse(request.messages[1].content) as {key:string;promotion:string;title:string}[];
   assert.ok(sources.some(s=>s.title==="Titan Wrestling draws strong crowd"));
   assert.ok(!sources.some(s=>s.title.includes("TV watch")),"Routine ratings must not displace the main event.");
   const reply=Object.fromEntries(sources.map(s=>[s.key,s.title.includes("TV watch")?{
    headline:"Why "+s.promotion+" should chase the audience",
    commentary:"I think "+s.promotion+" should make television feel like a weekly occasion again.",
    fans:["I hope "+s.promotion+" gives me something worth watching on television.",
     "Why should "+s.promotion+" worry about loud opinions when ratings are what matter?",
     "Nah mate, I think you are being far too harsh."]
   }:s.title.includes("faces questions")?{
    headline:"Could "+s.promotion+" surprise the sceptics?",
    commentary:"I think "+s.promotion+" could make the discussion more interesting without giving everything away.",
    fans:["I think "+s.promotion+" could make that mascot the best part of the entrance.",
     "Maybe "+s.promotion+" should leave the inflatable mascot at the merchandise stand.",
     "That mascot might be fun if Titan Wrestling saves it for the entrance."]
   }:{
    headline:"Why "+s.promotion+" should make crowds care",
    commentary:"I hope "+s.promotion+" treats the audience as more than background noise.",
    fans:["I love how "+s.promotion+" made the crowd more than background noise.",
     "I think "+s.promotion+" still has plenty to prove.",
     "Background noise? That Titan Wrestling crowd made the whole event.",
     "Titan Wrestling needs to make the next event even more entertaining.",
     "I would rather see Titan Wrestling concentrate on its own audience."]
   }]));
   return new Response(JSON.stringify({choices:[{finish_reason:"stop",message:{content:JSON.stringify(reply)}}],usage:{prompt_tokens:900,completion_tokens:350}}));
  };
  const scope={worldId:world,year:1,week:1};
  assert.equal((await publishWeeklyWorldEditorial(db.pool,{...scope,week:2},"dummy",transport)).state,"SKIPPED");
  const batches=await Promise.all([publishWeeklyWorldEditorial(db.pool,scope,"dummy",transport),publishWeeklyWorldEditorial(db.pool,scope,"dummy",transport)]);
  assert.equal(calls,1);assert.ok(batches.some(b=>b.state==="READY"));
  assert.equal((await publishWeeklyWorldEditorial(db.pool,scope,"dummy",transport)).state,"SKIPPED");
  const metrics={queries:0,rows:0,bytes:0};
  const measuredPool={async connect(){
   const connection=await db.pool.connect();
   return {release:()=>connection.release(),
    async query<T extends Record<string,unknown>>(sql:string,params:readonly unknown[]){
     metrics.queries++;
     const result=await connection.query<T>(sql,params);
     metrics.rows+=result.length;
     metrics.bytes+=Buffer.byteLength(JSON.stringify(result));
     return result;
    }};
  }};
  const a=await readIndustryWorldNews(measuredPool,{worldId:world,promotionId:"human-a",playerId:players[0]!});
  assert.equal(metrics.queries,5);
  t.diagnostic("Two-manager public News read: "+JSON.stringify({...metrics,responseBytes:Buffer.byteLength(JSON.stringify(a))}));
  const lab=await readWeeklyWorldEditorialRuns(db.pool,world);
  assert.equal(lab[0]?.inspection?.model,"openai/gpt-oss-20b");
  assert.match(JSON.stringify(lab[0]?.inspection?.context),/Titan Wrestling draws strong crowd/);
  assert.doesNotMatch(JSON.stringify(lab),/PRIVATE FUTURE PLANS|dummy/);
  assert.equal(lab[0]?.provider_calls,1);
  assert.match(lab[0]?.diagnostic??"",/^ACCEPTED/);
  t.diagnostic("Synthetic weekly dispatch: "+JSON.stringify({
   bytes:lab[0]?.inspection?.promptBytes,inputTokens:lab[0]?.input_tokens,
   outputTokens:lab[0]?.output_tokens,diagnostic:lab[0]?.diagnostic
  }));
  const b=await readIndustryWorldNews(db.pool,{worldId:world,promotionId:"human-b",playerId:players[1]!});
  assert.deepEqual(a.stories,b.stories);
  assert.equal(a.stories.find(story=>story.week===1&&story.desk==="OFFICIAL")?.id,"event:ai");
  assert.equal(a.stories.filter(story=>story.id.startsWith("title:routine:")).length,45);
  assert.ok(a.stories.some(s=>s.sourceKind==="RATINGS"&&!s.editorial&&s.summary.includes("3.20")));
  assert.equal(a.stories.find(s=>s.id==="event:ai")?.editorial?.fans?.filter(Boolean).length,5);
  assert.ok(a.stories.some(s=>s.desk==="DIRT"&&s.editorial?.fans?.length===3));
  const business=await readBusinessWorkspace(db.pool,{worldId:world,promotionId:"human-a",playerId:players[0]!});
  assert.equal(business.ratingsEditorial?.headline,a.stories.find(s=>s.sourceKind==="RATINGS")?.editorial?.headline);
  assert.equal(calls,1);
  const paced=await requestGroqEditorial({task:"SHORT_NEWS",key:"dummy",pool:db.pool,pace:true,body:{max_completion_tokens:200,messages:[]},transport});
  assert.equal(paced.status,429);assert.equal(calls,1);
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_worlds SET week=3 WHERE world_id=$1",[world]);
   await tx.query("UPDATE ppw_groq_dispatch_gate SET next_allowed_at=clock_timestamp()-interval '1 second' WHERE id=1",[]);
  });
  const failed=await publishWeeklyWorldEditorial(db.pool,{...scope,week:2},"dummy",async(url)=>{
   assert.match(String(url),/api\.groq\.com/);
   calls++;return new Response("limit",{status:429,headers:{"retry-after":"180"}});
  },"terra-fixture");
  assert.equal(failed.state,"FAILED");assert.equal(failed.providerCalls,1);assert.equal(calls,2);
  const diagnostics=await withWorldTransaction(db.pool,tx=>tx.query<{state:string;diagnostic:string;provider_calls:number;input_tokens:number}>(`
   SELECT state,diagnostic,provider_calls,input_tokens FROM ppw_weekly_world_editorial WHERE world_id=$1 ORDER BY week`,[world]));
  assert.equal(diagnostics[0]?.input_tokens,900);assert.equal(diagnostics[1]?.diagnostic,"RATE_LIMITED / USAGE_UNKNOWN");
  const gate=await withWorldTransaction(db.pool,tx=>tx.query<{seconds:number}>(`
   SELECT extract(epoch from next_allowed_at-clock_timestamp())::integer AS seconds FROM ppw_groq_dispatch_gate WHERE id=1`,[]));
  assert.ok((gate[0]?.seconds??0)>120);
  const after=await readIndustryWorldNews(db.pool,{worldId:world,promotionId:"human-a",playerId:players[0]!});
  assert.ok(after.stories.some(s=>s.id==="event:ai2"&&!s.editorial));
  await withWorldTransaction(db.pool,tx=>tx.query("UPDATE ppw_worlds SET week=4 WHERE world_id=$1",[world]));
  assert.equal((await publishWeeklyWorldEditorial(db.pool,{...scope,week:3},"dummy",transport)).state,"EMPTY");
  assert.equal(calls,2);
  // Groq is still cooling down after the actual 429. Terra may fill the next
  // edition only if no Groq transport has been invoked for that edition.
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("INSERT INTO ppw_world_news_weeks(world_id,year,week) VALUES($1,1,4)",[world]);
   await tx.query(`INSERT INTO ppw_world_news_items(world_id,year,week,story_key,desk,certainty,promotion_id,promotion_name,title,summary,source_kind)
    VALUES($1,1,4,'event:terra','OFFICIAL','CONFIRMED','ai','Titan Wrestling','Titan Wrestling draws a crowd','A completed Titan Wrestling event.','EVENT'),
    ($1,1,4,'wild:paid','DIRT','SPECULATION','ai','Titan Wrestling','Could Titan Wrestling stage a mascot entrance?','The inflatable mascot is only a theory.','EVENT')`,[world]);
   await tx.query("UPDATE ppw_worlds SET week=5 WHERE world_id=$1",[world]);
   await tx.query("UPDATE ppw_groq_dispatch_gate SET next_allowed_at=clock_timestamp()+interval '5 minutes' WHERE id=1",[]);
  });
  let paidCalls=0;
  const paid:typeof fetch=async(url,init)=>{
   paidCalls++;assert.match(String(url),/api\.openai\.com/);
   const body=JSON.parse(String(init?.body));assert.equal(body.model,"gpt-6.1-terra");assert.equal(body.store,false);
   assert.doesNotMatch(JSON.stringify(body),/PRIVATE FUTURE PLANS|stage a mascot entrance/);
   return new Response(JSON.stringify({usage:{prompt_tokens:900,completion_tokens:350},choices:[{finish_reason:"stop",message:{content:JSON.stringify({s0:{headline:"Titan Wrestling gives fans a reason",commentary:"Titan Wrestling should keep the audience interested with a compelling follow-up to the event.",fan1:"Titan Wrestling has plenty of potential.",fan2:"I think Titan Wrestling can offer better wrestling.",reply:"Give them a chance to build on it.",fan3:"Titan Wrestling needs a compelling next chapter.",fan4:"I hope Titan Wrestling makes each show feel special.",wrestler:null}})}}]}));
  };
  const paidScope={...scope,week:4};
  const paidResult=await publishWeeklyWorldEditorial(db.pool,paidScope,"dummy",paid,"terra-fixture");
  assert.equal(paidResult.state,"READY");assert.equal(paidResult.providerCalls,1);assert.equal(paidCalls,1);
  assert.equal((await publishWeeklyWorldEditorial(db.pool,paidScope,"dummy",paid,"terra-fixture")).state,"SKIPPED");
  assert.equal(paidCalls,1);
  const paidRows=await withWorldTransaction(db.pool,tx=>tx.query<{diagnostic:string;provider_calls:number}>(
   "SELECT diagnostic,provider_calls FROM ppw_weekly_world_editorial WHERE world_id=$1 AND week=4",[world]));
  assert.match(paidRows[0]!.diagnostic,/^TERRA /);assert.equal(paidRows[0]!.provider_calls,1);
  const monthly=await withWorldTransaction(db.pool,tx=>tx.query<{calls:number;spent:string}>(
   "SELECT call_count AS calls,spent_micropounds::text AS spent FROM ppw_openai_preview_monthly_usage WHERE usage_month=date_trunc('month',timezone('UTC',now()))::date",[]));
  assert.deepEqual(monthly,[{calls:1,spent:"5300"}]);
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("INSERT INTO ppw_world_news_weeks(world_id,year,week) VALUES($1,1,5)",[world]);
   await tx.query(`INSERT INTO ppw_world_news_items(world_id,year,week,story_key,desk,certainty,promotion_id,promotion_name,title,summary,source_kind)
    VALUES($1,1,5,'event:timeout','OFFICIAL','CONFIRMED','ai','Titan Wrestling','Titan Wrestling draws another crowd','A completed Titan Wrestling event.','EVENT')`,[world]);
   await tx.query("UPDATE ppw_worlds SET week=6 WHERE world_id=$1",[world]);
   await tx.query("UPDATE ppw_groq_dispatch_gate SET next_allowed_at=clock_timestamp()-interval '1 second' WHERE id=1",[]);
  });
  const timedScope={...scope,week:5};
  const timedTransport:typeof fetch=async(_url,init)=>{
   assert.ok(init?.signal);
   calls++;
   throw new DOMException("Simulated elapsed provider deadline","TimeoutError");
  };
  assert.deepEqual(await publishWeeklyWorldEditorial(db.pool,timedScope,"dummy",timedTransport,"terra-fixture"),
   {state:"FAILED",providerCalls:1,accepted:0});
  assert.equal((await publishWeeklyWorldEditorial(db.pool,timedScope,"dummy",timedTransport)).state,"SKIPPED");
  assert.equal(calls,3);
  const timeout=await withWorldTransaction(db.pool,tx=>tx.query(
   "SELECT diagnostic,provider_calls FROM ppw_weekly_world_editorial WHERE world_id=$1 AND week=5",[world]));
  assert.deepEqual(timeout,[{diagnostic:"TIMEOUT / USAGE_UNKNOWN",provider_calls:1}]);
  const afterTimeout=await readWeeklyWorldEditorialRuns(db.pool,world);
  assert.equal(afterTimeout.find(run=>run.week===4)?.estimatedTerraUsd,0.00265);
  assert.equal(afterTimeout[0]?.inspection?.model,"openai/gpt-oss-20b");
  assert.equal(afterTimeout[0]?.accepted,null);
  assert.match(paidRows[0]!.diagnostic,/PARTIAL.*reply.REPLY_CONTEXT/);
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("INSERT INTO ppw_world_news_weeks(world_id,year,week) VALUES($1,1,6)",[world]);
   await tx.query(`INSERT INTO ppw_world_news_items(world_id,year,week,story_key,desk,certainty,promotion_id,promotion_name,title,summary,source_kind)
    VALUES($1,1,6,'broadcast:minor','OFFICIAL','CONFIRMED','ai','Titan Wrestling','Titan Wrestling holds steady','Another episode aired.','EVENT')`,[world]);
   await tx.query("UPDATE ppw_worlds SET week=7 WHERE world_id=$1",[world]);
  });
  const quietWeek=await publishWeeklyWorldEditorial(db.pool,{...scope,week:6},"dummy",timedTransport);
  assert.deepEqual(quietWeek,{state:"EMPTY",providerCalls:0,accepted:0});
  assert.equal(calls,3);
  const publicQuietWeek=await readIndustryWorldNews(db.pool,{worldId:world,promotionId:"human-a",playerId:players[0]!});
  assert.ok(publicQuietWeek.stories.some(story=>story.id==="broadcast:minor"&&!story.editorial));


 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_world_news_items","ppw_world_news_weeks","ppw_show_economics","ppw_completed_shows","ppw_booking_drafts",
    "ppw_ledger_events","ppw_command_receipts","ppw_promotion_controls","ppw_memberships","ppw_promotions"])
    await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[world]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=ANY($1::text[])",[players]);
   await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[world]);
  }).finally(()=>reset().finally(()=>db.close()));
 }
});

test("oversized UTF-8 inspection data is omitted before editorial settlement",()=>{
 assert.equal(serializeWeeklyInspection({instructions:"🎤".repeat(4000)}),null);
 assert.equal(serializeWeeklyInspection({instructions:"123"}),'{"instructions":"123"}');
});

import {readIndustryWorldHub} from "../src/db/industry-world-hub.js";
import {MeasuredQuerySession} from "../src/db/query-meter.js";
import type {TransactionPool} from "../src/db/transaction.js";

test("MPR5 Section B: Legend arrivals respect per-player reveal boundaries and breakthroughs outrank repetitive strong matches within query budgets",{
 skip:!url?"No disposable PostgreSQL":false
},async()=>{
 const world="mpr5-news-"+randomUUID(),ownerA="owner-a-"+randomUUID(),ownerB="owner-b-"+randomUUID(),
  db=postgresPool(url!,3);
 const wrapMeter=(meter:MeasuredQuerySession):TransactionPool=>({
  async connect(){
   const raw=await db.pool.connect();
   return {
    query<T extends Record<string,unknown>>(sql:string,params:readonly unknown[]){
     return meter.execute(()=>raw.query<T>(sql,params));
    },
    release(){raw.release();},
   };
  }
 });
 try{
  await importOriginalGenesis(db.pool,originalGenesisFixture(world,96));
  assert.equal((await joinWorld(db.pool,{worldId:world,playerId:ownerA,
   requestId:"mpr5-join-a",expectedRevision:0})).status,"APPLIED");
  assert.equal((await submitPromotionClaim(db.pool,{worldId:world,playerId:ownerA,
   promotionId:"promotion-0",requestId:"mpr5-claim-a",expectedRevision:1})).status,"APPLIED");
  assert.equal((await joinWorld(db.pool,{worldId:world,playerId:ownerB,
   requestId:"mpr5-join-b",expectedRevision:2})).status,"APPLIED");
  assert.equal((await submitPromotionClaim(db.pool,{worldId:world,playerId:ownerB,
   promotionId:"promotion-1",requestId:"mpr5-claim-b",expectedRevision:3})).status,"APPLIED");

  const roster=await withWorldTransaction(db.pool,tx=>tx.query<{person_id:string;name:string}>(`
   SELECT person_id,name FROM ppw_people WHERE world_id=$1 ORDER BY person_id LIMIT 8`,[world]));
  assert.equal(roster.length,8);
  const [p0,p1,p2,p3,p4,p5,p6,p7]=roster.map(r=>r.person_id);
  const matchPayload=(a:string,b:string)=>JSON.stringify({
   matchType:"SINGLES",scriptedWinner:a,
   participants:[{personId:a,contractId:"c1"},{personId:b,contractId:"c2"}],
  });

  await withWorldTransaction(db.pool,async tx=>{
   // Rename p6 to Hank Walker and p7 to Dean Malenko so fixture reproduces both scenarios
   await tx.query(`UPDATE ppw_people SET name='Hank Walker' WHERE world_id=$1 AND person_id=$2`,[world,p6]);
   await tx.query(`UPDATE ppw_people SET name='Dean Malenko' WHERE world_id=$1 AND person_id=$2`,[world,p7]);
   await tx.query(`
    INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,show_name,event_type,show_day)
    VALUES($1,'show-a','promotion-0',1,1,'SUBMITTED','Crown Weekly','REGULAR',2),
     ($1,'show-b','promotion-1',1,1,'SUBMITTED','Titan Showcase','REGULAR',4)`,[world]);
   await tx.query(`INSERT INTO ppw_completed_shows(
    world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
    VALUES($1,'promotion-0','show-a',1,1,'res-a',86,'{}',repeat('a',64)),
     ($1,'promotion-1','show-b',1,1,'res-b',89,'{}',repeat('b',64))`,[world]);
   // Three repetitive 4.60-4.75 star matches on show-a to test routine match diversification
   for(const [slot,pos,a,b,stars,crowd] of [
    ["m-a1",1,p0!,p1!,4.75,88],
    ["m-a2",2,p2!,p3!,4.60,85],
    ["m-a3",3,p4!,p5!,4.55,84],
   ] as const){
    await tx.query(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
     VALUES($1,'show-a',$2,$3,'MATCH',$4::jsonb)`,[world,slot,pos,matchPayload(a,b)]);
    await tx.query(`INSERT INTO ppw_completed_show_matches(
     world_id,show_id,match_id,position,crowd_response,actual_finish,actual_winner_side)
     VALUES($1,'show-a',$2,$3,$4,'CLEAN_PIN','A')`,[world,slot,pos,crowd]);
    await tx.query(`INSERT INTO ppw_completed_match_report_facts(
     world_id,show_id,match_id,rating_stars,execution_quality,chemistry_modifier,actual_minutes)
     VALUES($1,'show-a',$2,$3,88,1,16)`,[world,slot,stars]);
   }
   await tx.query(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
    VALUES($1,'show-b','m-b1',1,'MATCH',$2::jsonb)`,[world,matchPayload(p6!,p7!)]);
   await tx.query(`INSERT INTO ppw_completed_show_matches(
    world_id,show_id,match_id,position,crowd_response,actual_finish,actual_winner_side)
    VALUES($1,'show-b','m-b1',1,91,'CLEAN_PIN','A')`,[world]);
   await tx.query(`INSERT INTO ppw_completed_match_report_facts(
    world_id,show_id,match_id,rating_stars,execution_quality,chemistry_modifier,actual_minutes)
    VALUES($1,'show-b','m-b1',4.25,84,1,15)`,[world]);

   // Certified Legend arrival (Dean Malenko) + Hank Walker career breakthrough
   await tx.query(`INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
    VALUES($1,1,1,'LEGEND_ARRIVED',$2::jsonb),
     ($1,1,1,'CAREER_BREAKTHROUGH',$3::jsonb)`,[
    world,
    JSON.stringify({legendId:"dean-malenko",personId:p7,name:"Dean Malenko",tier:"LEGEND"}),
    JSON.stringify({personId:p6,personName:"Hank Walker",promotionId:"promotion-1",showId:"show-b",showName:"Titan Showcase"}),
   ]);
   await tx.query(`INSERT INTO ppw_week_resolution_seals(world_id,year,week,certified_promotions)
    VALUES($1,1,1,2)`,[world]);
   await tx.query(`UPDATE ppw_worlds SET phase='RESOLVING' WHERE world_id=$1`,[world]);
  });

  const published=await withWorldTransaction(db.pool,tx=>publishCertifiedWorldNews(tx,world,1,1));
  assert.equal(published.published,true);

  // Add Hank Walker breakthrough item (matches real career settlement pipeline key breakthrough:<personId>)
  // and record Dean Malenko unlock seen only by ownerA (not ownerB)
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`UPDATE ppw_worlds SET phase='OPEN' WHERE world_id=$1`,[world]);
   await tx.query(`
    INSERT INTO ppw_world_news_items(world_id,year,week,story_key,desk,certainty,promotion_id,promotion_name,show_id,title,summary,source_kind)
    VALUES($1,1,1,$2,'OFFICIAL','CONFIRMED','promotion-1','Promotion 1','show-b',
     'Hank Walker breaks through at Titan Showcase',
     'Hank Walker delivered a certified career breakthrough after consecutive strong weeks.','EVENT')
    ON CONFLICT (world_id,year,week,story_key) DO NOTHING`,[world,"breakthrough:"+p6]);
   await tx.query(`INSERT INTO ppw_legend_processed_weeks(world_id,year,week) VALUES($1,1,1)`,[world]);
   await tx.query(`INSERT INTO ppw_world_legend_unlocks(
    world_id,legend_id,year,week,metric,evidence_value,person_ids,ai_eligible_from_week_index)
    VALUES($1,'dean-malenko',1,1,'TECHNICAL_CLASSIC',1,ARRAY[$2]::text[],2)`,[world,p7]);
   await tx.query(`INSERT INTO ppw_legend_reveals_seen(world_id,player_id,legend_id)
    VALUES($1,$2,'dean-malenko')`,[world,ownerA]);
  });

  // Metered hub read for ownerA (has seen Malenko reveal) vs ownerB (has NOT seen Malenko reveal)
  const hubMeterA=new MeasuredQuerySession("mpr5-hub-a");
  const hubA=await readIndustryWorldHub(wrapMeter(hubMeterA),{worldId:world,promotionId:"promotion-0",playerId:ownerA});
  assert.ok(hubMeterA.sample().queryCount<=4,"Hub read stays within 4-query budget");
  assert.equal(hubA.headlines[0]?.kind,"LEGEND_ARRIVED","Revealed Legend arrival leads World headlines");
  assert.equal(hubA.headlines[0]?.personName,"Dean Malenko");
  assert.equal(hubA.headlines[0]?.legendId,"dean-malenko");
  assert.ok(hubA.headlines.some(h=>h.kind==="CAREER_BREAKTHROUGH"&&h.personName==="Hank Walker"));

  const hubMeterB=new MeasuredQuerySession("mpr5-hub-b");
  const hubB=await readIndustryWorldHub(wrapMeter(hubMeterB),{worldId:world,promotionId:"promotion-1",playerId:ownerB});
  assert.ok(hubMeterB.sample().queryCount<=4,"Hub read stays within 4-query budget");
  assert.equal(hubB.headlines.some(h=>h.kind==="LEGEND_ARRIVED"&&h.legendId==="dean-malenko"),false,
   "Unseen Legend discovery must remain hidden for a manager who has not seen the reveal");
  assert.equal(hubB.headlines[0]?.kind,"CAREER_BREAKTHROUGH","Breakthrough leads headlines when Legend is unseen");

  // Metered news read verifies breakthrough outranks routine strong matches & routine matches are diversified
  const newsMeter=new MeasuredQuerySession("mpr5-news-a");
  const news=await readIndustryWorldNews(wrapMeter(newsMeter),{worldId:world,promotionId:"promotion-0",playerId:ownerA});
  assert.ok(newsMeter.sample().queryCount<=5,"News read stays within 5-query budget");
  const officialStories=news.stories.filter(s=>s.desk==="OFFICIAL");
  const breakthroughIndex=officialStories.findIndex(s=>s.id==="breakthrough:"+p6);
  const strongMatchIndex=officialStories.findIndex(s=>s.id==="match:show-a:m-a1");
  assert.ok(breakthroughIndex>=0,"Breakthrough story is published");
  assert.ok(strongMatchIndex>=0,"Top match story from promotion-0 is published");
  assert.ok(breakthroughIndex<strongMatchIndex,"Career breakthrough ranks ahead of routine 4.75-star match");

  // Routine match diversification: promotion-0 had 3 routine 4.55-4.75 star matches; only 1 routine match story published
  const promo0Matches=officialStories.filter(s=>s.promotionId==="promotion-0"&&s.id.startsWith("match:"));
  assert.equal(promo0Matches.length,1,"Routine matches per promotion per week are diversified to avoid repetitive walls");
  assert.ok(news.stories.some(s=>s.desk==="DIRT"&&s.certainty==="SPECULATION"),
   "Colourful harmless Dirt Sheets rumours remain preserved");
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_legend_reveals_seen","ppw_world_legend_unlocks","ppw_legend_processed_weeks",
    "ppw_world_moments","ppw_world_news_items",
    "ppw_world_news_awards","ppw_world_news_weeks","ppw_completed_match_report_facts",
    "ppw_completed_show_matches","ppw_completed_shows","ppw_card_slots","ppw_booking_drafts",
    "ppw_ledger_events","ppw_week_resolution_seals","ppw_command_receipts",
    "ppw_promotion_controls","ppw_memberships","ppw_contracts","ppw_championships",
    "ppw_people","ppw_venues","ppw_promotion_market_states","ppw_promotions","ppw_markets"])
    await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[world]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=ANY($1::text[])",[[ownerA,ownerB]]);
   await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[world]);
  }).finally(()=>db.close());
 }
});


test("sealed Terra edition dispatches the same public bytes with different private plans and correspondence",{
 skip:!url?"No disposable PostgreSQL":false
},async t=>{
 const db=postgresPool(url!,4),suffix=randomUUID();
 const worlds=["public-editorial-a-"+suffix,"public-editorial-b-"+suffix];
 const players=["editorial-owner-a-"+suffix,"editorial-owner-b-"+suffix];
 const publicKey="title:public-show:main";
 const bodies:string[]=[];
 const metrics:Array<{queries:number;rows:number;bytes:number;responseBytes:number}>=[];
 const sourceRows=[
  ["match:royal:main","royal","owner-b","Global Wrestling Federation","Nova and Morrow light up Royal Weekly","Nova beat Morrow by submission in a 4.75-star match at Royal Weekly.","MATCH"],
  ["match:arena:main","arena","ai-a","Arena Pro","Lopez and Vale deliver at Arena Hour","Lopez beat Vale in a 4.50-star match at Arena Hour. The referee counted three.","MATCH"],
  ["event:stadium","stadium","ai-b","Stadium Pro","Stadium Final closes with Flynn vs West","Stadium Pro held Stadium Final, with Flynn vs West as the main event. Flynn won by count-out.","EVENT"],
  ["programme:official:routine","routine","ai-c","Frontier Pro","Watson has unfinished business","A routine match at Frontier Weekly ended without a clean decision.","MATCH"]
 ] as const;
 const route={...openAiIncentiveModel("MEDIA"),key:"synthetic-terra",dailyCap:2_000_000,validThrough:Date.now()+3_600_000};
 try{
  for(const [index,world] of worlds.entries()){
   const token="synthetic-lease-"+index;
   const canary="PRIVATE-CANARY-"+index;
   await withWorldTransaction(db.pool,async tx=>{
    await createWorld(tx,{id:world,name:"Public editorial evidence",seed:31,rulesetVersion:"test"});
    await addPromotion(tx,world,{id:"owner-a",name:"Chaotic Wrestling Alliance",tier:"REGIONAL"});
    await addPromotion(tx,world,{id:"owner-b",name:"Global Wrestling Federation",tier:"REGIONAL"});
    for(const [i,player] of players.entries()){
     await tx.query("INSERT INTO ppw_players(player_id) VALUES($1) ON CONFLICT DO NOTHING",[player]);
     await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[world,player]);
     await tx.query("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id,active) VALUES($1,$2,$3,true)",[world,player,i?"owner-b":"owner-a"]);
    }
    await tx.query("INSERT INTO ppw_people(world_id,person_id,name) VALUES($1,'same-name-a','Gunther'),($1,'same-name-b','Gunther')",[world]);
    await tx.query(`INSERT INTO ppw_backstage_requests(world_id,request_id,promotion_id,person_id,kind,created_week_index,status,relevant_title)
     VALUES($1,'private-mail','owner-b','same-name-b','TITLE_AMBITION',1,'PENDING',$2)`,[world,canary]);
    await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,show_day,booking_class,show_name)
     VALUES($1,'unpublished','owner-b',1,2,'DRAFT',5,'REGULAR',$2),($1,'public-show','owner-a',1,1,'SUBMITTED',5,'REGULAR','The Lottery')`,[world,canary]);
    await tx.query("INSERT INTO ppw_world_news_weeks(world_id,year,week) VALUES($1,1,1)",[world]);
    await tx.query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
     VALUES($1,'owner-a','public-show',1,1,'pub-result',87,'{}'::jsonb,repeat('a',64))`,[world]);
    await tx.query(`INSERT INTO ppw_world_news_items(world_id,year,week,story_key,desk,certainty,promotion_id,promotion_name,show_id,title,summary,source_kind)
      VALUES($1,1,1,$2,'OFFICIAL','CONFIRMED','owner-a','Chaotic Wrestling Alliance','public-show',
      'The Undertaker wins the CWA World Championship at The Lottery',
      'The Undertaker pinned Gunther in 17 minutes at The Lottery to capture the CWA World Championship.','TITLE')`,[world,publicKey]);
    for(const [key,show,promotion,name,title,summary,kind] of sourceRows){
     if(promotion.startsWith("ai-"))await addPromotion(tx,world,{id:promotion,name,tier:"REGIONAL"});
     await tx.query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
      VALUES($1,$2,$3,1,1,$3,84,'{}'::jsonb,repeat('a',64))`,[world,promotion,show]);
     await tx.query(`INSERT INTO ppw_world_news_items(world_id,year,week,story_key,desk,certainty,promotion_id,promotion_name,show_id,title,summary,source_kind)
      VALUES($1,1,1,$2,'OFFICIAL','CONFIRMED',$3,$4,$5,$6,$7,$8)`,[world,key,promotion,name,show,title,summary,kind]);
    }
    await tx.query(`INSERT INTO ppw_world_news_items(world_id,year,week,story_key,desk,certainty,promotion_id,promotion_name,show_id,title,summary,source_kind)
     VALUES($1,1,1,'wild:arena','DIRT','SPECULATION','ai-a','Arena Pro','arena',
      'Could Vale put an arrow on a shirt?','The desk’s theory after Arena Hour is an enormous arrow pointing at the wearer.','EVENT')`,[world]);
    await tx.query("UPDATE ppw_worlds SET week=2,phase='UPDATING' WHERE world_id=$1",[world]);
    await tx.query(`INSERT INTO ppw_world_update_runs(world_id,year,week,state,public_state,public_claim_token,public_claim_until)
     VALUES($1,1,1,'ACTIVE','PROCESSING',$2,clock_timestamp()+interval '5 minutes')`,[world,token]);
   });
   const started=performance.now();
   const transport:typeof fetch=async(_url,init)=>{
    const body=String(init?.body);
    bodies.push(body);
    assert.doesNotMatch(body,/PRIVATE-CANARY|same-name|unpublished|private-mail|synthetic-lease/);
    const request=JSON.parse(body);
    assert.equal(request.model,route.model);
    assert.equal(request.max_completion_tokens,4400);
    const anchors=JSON.parse(request.messages[1].content);
    assert.deepEqual(anchors.map((a:{desk:string})=>a.desk),["OFFICIAL","OFFICIAL","OFFICIAL","OFFICIAL","DIRT"]);
    assert.match(request.messages[1].content,/4\.75-star match at Royal Weekly/);
    assert.match(request.messages[1].content,/main event. Flynn won by count-out/);
    assert.doesNotMatch(request.messages[1].content,/Watson|Frontier Weekly/);
    return new Response(JSON.stringify({choices:[{finish_reason:"stop",message:{content:JSON.stringify({
     s0:{headline:"Undertaker dethrones Gunther",commentary:"The Undertaker beat Gunther at The Lottery. That gives this title picture some room to breathe.",
      fan1:"Gunther signed a new contract at The Lottery.",fan2:'He looked like a different wrestler when it mattered. That was "big match" stuff.',
      reply:"Leave the belt alone a week. Give him a rematch after that.",
      fan3:"Christ, that woke me up.",fan4:"Unrelated: the weather at my house is lovely.",wrestler:null},
     s1:{headline:"Leave room for Flynn",commentary:"Stadium Final made a stronger case for its main event than any poster could.",
      fan1:"Flynn needs someone who can make him chase.",fan2:"Count-outs drive me up the wall.",reply:"Fair. Still made me sit up.",wrestler:null},
     s2:{headline:"Nova finds a way through",commentary:"Nova beat Morrow at Royal Weekly. That was a proper test.",
      fan1:"Give them a rematch.",fan2:"Lovely bit of wrestling that.",reply:"Only if they can make it feel that tense again.",wrestler:null},
     s3:{headline:"Lopez leaves a big impression",commentary:"Lopez beat Vale at Arena Hour. I wanted another minute of it.",
      fan1:"My favourite part of the night.",fan2:"My favourite part of the night.",reply:"I wanted it to keep going.",wrestler:null},
     s4:{headline:'What about that "point here" shirt?',commentary:"Imagine the arrow doing more work than the wrestler. They would need a pose to match.",
      fan1:"Compact fridge energy.",fan2:"The arrow better be enormous.",reply:"I'd buy it in yellow.",wrestler:null}
    })}}],usage:{prompt_tokens:1800,completion_tokens:920,total_tokens:2720}}),{status:200});
   };
   const scope={worldId:world,year:1,week:1};
   assert.equal((await publishWeeklyWorldEditorial(db.pool,scope,"",transport,undefined,token,route)).state,"READY");
   assert.equal((await publishWeeklyWorldEditorial(db.pool,scope,"",transport,undefined,token,route)).state,"SKIPPED");
   const args={worldId:world,promotionId:"owner-a",playerId:players[0]!};
   assert.deepEqual((await readIndustryWorldNews(db.pool,args)).stories,[]);
   await withWorldTransaction(db.pool,tx=>tx.query("UPDATE ppw_worlds SET phase='OPEN' WHERE world_id=$1",[world]));
   const meter={queries:0,rows:0,bytes:0,responseBytes:0};
   const measuredPool={async connect(){
    const connection=await db.pool.connect();
    return {release:()=>connection.release(),async query<T extends Record<string,unknown>>(sql:string,params:readonly unknown[]){
     meter.queries++;
     const rows=await connection.query<T>(sql,params);
     meter.rows+=rows.length;
     meter.bytes+=Buffer.byteLength(JSON.stringify(rows));
     return rows;
    }};
   }};
   const owner=await readIndustryWorldNews(measuredPool,args);
   const rival=await readIndustryWorldNews(db.pool,{...args,promotionId:"owner-b",playerId:players[1]!});
   assert.equal(JSON.stringify(owner),JSON.stringify(rival));
   assert.equal(meter.queries,5);
   meter.responseBytes=Buffer.byteLength(JSON.stringify(owner));
   metrics.push(meter);
   const lead=owner.stories.find(s=>s.id===publicKey)!;
   assert.equal(lead.editorial?.headline,"Undertaker dethrones Gunther");
   const thread=weeklyHotTagThread(lead,lead.editorial);
   assert.equal(thread.length,5);
   assert.ok(thread.some(p=>p.text.includes('"big match"')));
   assert.ok(thread.some(p=>p.text==="Leave the belt alone a week. Give him a rematch after that."&&!p.replyTo));
   assert.ok(!thread.some(p=>/signed|weather/.test(p.text)));
   const dirt=owner.stories.find(s=>s.id==="wild:arena")!;
   assert.equal(dirt.editorial?.commentary,"Imagine the arrow doing more work than the wrestler. They would need a pose to match.");
   assert.ok(weeklyHotTagThread(dirt,dirt.editorial).some(p=>p.text==="Compact fridge energy."));
   const evidence=(await readWeeklyWorldEditorialRuns(db.pool,world))[0]!;
   assert.equal(evidence.provider_calls,1);
   assert.equal(evidence.input_tokens,1800);
   assert.equal(evidence.output_tokens,920);
   assert.equal(evidence.inspection?.anchors?.length,5);
   t.diagnostic(JSON.stringify({elapsedMs:Math.round(performance.now()-started),estimate:evidence.estimated_tokens,
    bytes:evidence.inspection?.promptBytes,anchors:evidence.inspection?.anchors,diagnostic:evidence.diagnostic}));
  }
  assert.equal(bodies.length,2);
  assert.equal(bodies[0],bodies[1]);
  assert.deepEqual(metrics[0],metrics[1]);
  t.diagnostic("Phase A expanded public read: "+JSON.stringify(metrics[0]));
  t.diagnostic("Terra public wire bytes: "+Buffer.byteLength(bodies[0]!));
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_weekly_world_editorial","ppw_world_news_items","ppw_world_news_weeks","ppw_backstage_requests",
    "ppw_completed_shows","ppw_booking_drafts","ppw_people","ppw_promotion_controls","ppw_memberships","ppw_promotions","ppw_worlds"])
    await tx.query("DELETE FROM "+table+" WHERE world_id=ANY($1::text[])",[worlds]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=ANY($1::text[])",[players]);
  });
  await db.close();
 }
});

test("Business TV Watch waits for publication and keeps a partial headline",{
 skip:!url?"No disposable PostgreSQL":false
},async()=>{
 const db=postgresPool(url!,3),worldId="tv-watch-"+randomUUID(),playerId="manager-"+worldId,promotionId="regional";
 const story=weeklyRatingsStory(1,43,[{promotionId,promotionName:"Regional Pro",rating:0.51,humanManaged:true}])!;
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"TV Watch disclosure",seed:1,rulesetVersion:"test"});
   await addPromotion(tx,worldId,{id:promotionId,name:"Regional Pro",tier:"REGIONAL"});
   await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[playerId]);
   await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[worldId,playerId]);
   await tx.query("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id,active) VALUES($1,$2,$3,true)",[worldId,playerId,promotionId]);
   await tx.query("INSERT INTO ppw_world_news_weeks(world_id,year,week) VALUES($1,1,43)",[worldId]);
   await tx.query("UPDATE ppw_worlds SET week=44,phase='UPDATING' WHERE world_id=$1",[worldId]);
   await tx.query(`INSERT INTO ppw_world_update_runs(world_id,year,week,state,public_state,public_claim_token,public_claim_until)
    VALUES($1,1,43,'ACTIVE','PROCESSING','synthetic-tv',clock_timestamp()+interval '5 minutes')`,[worldId]);
   await tx.query(`INSERT INTO ppw_weekly_world_editorial(world_id,year,week,state,copy_json,rating_story)
    VALUES($1,1,43,'READY',$2::jsonb,$3::jsonb)`,[worldId,JSON.stringify({[story.id]:{headline:"Regional Pro on the dial"}}),JSON.stringify(story)]);
  });
  const scope={worldId,playerId,promotionId};
  assert.equal((await readBusinessWorkspace(db.pool,scope)).ratingsEditorial,undefined);
  await withWorldTransaction(db.pool,tx=>tx.query("UPDATE ppw_worlds SET phase='OPEN' WHERE world_id=$1",[worldId]));
  const editorial=(await readBusinessWorkspace(db.pool,scope)).ratingsEditorial;
  assert.equal(editorial?.headline,"Regional Pro on the dial");
  assert.equal(editorial?.commentary,undefined);
  assert.equal(editorial?.summary,story.summary);
 }finally{await db.close();}
});

test("Terra keeps a quiet week on deterministic Wire without reserving a request",{
 skip:!url?"No disposable PostgreSQL":false
},async()=>{
 const db=postgresPool(url!,3),worldId="quiet-public-"+randomUUID(),token="quiet-public";
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Quiet public week",seed:1,rulesetVersion:"test"});
   await addPromotion(tx,worldId,{id:"regional",name:"Regional Pro",tier:"REGIONAL"});
   await tx.query("INSERT INTO ppw_world_news_weeks(world_id,year,week) VALUES($1,1,43)",[worldId]);
   await tx.query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
    VALUES($1,'regional','quiet',1,43,'quiet',65,'{}'::jsonb,repeat('a',64))`,[worldId]);
   await tx.query(`INSERT INTO ppw_world_news_items(world_id,year,week,story_key,desk,certainty,promotion_id,promotion_name,show_id,title,summary,source_kind)
    VALUES($1,1,43,'programme:official:quiet','OFFICIAL','CONFIRMED','regional','Regional Pro','quiet',
     'Reed and Vale have unfinished business','Their match on Regional Weekly ended without a clean decision.','MATCH')`,[worldId]);
   await tx.query("UPDATE ppw_worlds SET week=44,phase='UPDATING' WHERE world_id=$1",[worldId]);
   await tx.query(`INSERT INTO ppw_world_update_runs(world_id,year,week,state,public_state,public_claim_token,public_claim_until)
    VALUES($1,1,43,'ACTIVE','PROCESSING',$2,clock_timestamp()+interval '5 minutes')`,[worldId,token]);
  });
  const mock:typeof fetch=async()=>{assert.fail("Quiet weeks must make zero provider requests");};
  const route={...openAiIncentiveModel("MEDIA"),key:"synthetic-terra",dailyCap:2_000_000,validThrough:Date.now()+60_000};
  assert.deepEqual(await publishWeeklyWorldEditorial(db.pool,{worldId,year:1,week:43},"",mock,undefined,token,route),
   {state:"EMPTY",providerCalls:0,accepted:0});
  const evidence=(await readWeeklyWorldEditorialRuns(db.pool,worldId))[0]!;
  assert.equal(evidence.estimated_tokens,0);
  assert.match(evidence.diagnostic,/NO_SUBSTANTIAL_PUBLIC_STORY/);
 }finally{await db.close();}
});

test("edition reads are bounded and can page across many seasons",{
 skip:!url?"No disposable PostgreSQL":false
},async()=>{
 const worldId="archive-"+randomUUID(),playerId="reader-"+randomUUID(),promotionId="archive-reader";
 const db=postgresPool(url!,2),who={worldId,playerId,promotionId,desk:"OFFICIAL" as const};
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("INSERT INTO ppw_worlds(world_id,name,seed,ruleset_version,year,week) VALUES($1,'Archive',81,'test',21,1)",[worldId]);
   await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[playerId]);
   await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[worldId,playerId]);
   await tx.query("INSERT INTO ppw_promotions(world_id,promotion_id,name,tier) VALUES($1,$2,'Archive Reader','LOCAL')",[worldId,promotionId]);
   await tx.query("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id) VALUES($1,$2,$3)",[worldId,playerId,promotionId]);
   await tx.query(`INSERT INTO ppw_world_news_weeks(world_id,year,week)
    SELECT $1,y,w FROM generate_series(1,20) y CROSS JOIN generate_series(1,52) w`,[worldId]);
   await tx.query(`INSERT INTO ppw_world_news_items(world_id,year,week,story_key,desk,certainty,
    promotion_id,promotion_name,title,summary,source_kind)
    SELECT $1,year,week,'story-'||item,'OFFICIAL','CONFIRMED',$2,'Archive Reader','Title '||item,'Public fact '||item,'EVENT'
    FROM ppw_world_news_weeks CROSS JOIN generate_series(1,33) item
    WHERE world_id=$1 AND ((year,week)=(1,52) OR (year,week)=(20,52))`,[worldId,promotionId]);
  });
  const latest=await readIndustryWorldNews(db.pool,who);
  assert.deepEqual(latest.selectedEdition,{year:20,week:52});
  assert.equal(latest.stories.length,16);
  assert.equal(latest.hasNextPage,true);
  const old={...who,edition:{year:1,week:52}};
  const archive=await Promise.all([1,2,3].map(page=>readIndustryWorldNews(db.pool,{...old,page})));
  assert.deepEqual(archive.map(({stories,hasNextPage})=>[stories.length,hasNextPage]),[[16,true],[16,true],[1,false]]);
  assert.equal(new Set(archive.flatMap(edition=>edition.stories.map(story=>story.id))).size,33);
  assert.ok(archive.every(edition=>edition.stories.every(story=>story.year===1&&story.week===52)));
  const quiet=await readIndustryWorldNews(db.pool,{...who,edition:{year:2,week:1}});
  assert.deepEqual(quiet.selectedEdition,{year:2,week:1});
  assert.deepEqual(quiet.stories,[]);
  await assert.rejects(readIndustryWorldNews(db.pool,{...who,edition:{year:2,week:53}}),/Invalid news edition/);
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_world_news_items","ppw_world_news_weeks","ppw_promotion_controls","ppw_memberships","ppw_promotions","ppw_worlds"])
    await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=$1",[playerId]);
  }).finally(()=>db.close());
 }
});
