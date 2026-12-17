import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import test from "node:test";
import {readBusinessWorkspace} from "../src/db/business-workspace.js";
import {importOriginalGenesis} from "../src/db/import-original-genesis.js";
import {readPromoterAchievementWorkspace} from "../src/db/kayfabe-points.js";
import {recordContestedRecruitment,settleMultiplayerRivalry} from "../src/db/multiplayer-rivalry.js";
import {postgresPool,withSqlClient} from "../src/db/postgres.js";
import {publishAiMediaPlays,settlePromoterMediaPromises} from "../src/db/promoter-media-plays.js";
import {readStrategicMedia,submitMediaPlay} from "../src/db/strategic-media.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {originalGenesisFixture} from "./fixtures/original-genesis.js";

const url=process.env.PPW_NEON_TEST_URL;
test("typed public plays, certified rivalry outcomes, five managers and tenure isolation",{
 skip:!url?"Requires disposable PostgreSQL":false,
},async()=>{
 const worldId="mpr115-rivalry-"+randomUUID(),db=postgresPool(url!);
 const scopes=Array.from({length:5},(_,i)=>({worldId,playerId:worldId+"-owner-"+i,promotionId:"promotion-"+i}));
 const [a,b]=scopes;
 const q=(sql:string,args:unknown[]=[])=>withSqlClient(db.pool,tx=>tx.query(sql,[worldId,...args]));
 try{
  await importOriginalGenesis(db.pool,originalGenesisFixture(worldId,72));
  for(const s of scopes){
   await q("INSERT INTO ppw_players(player_id) SELECT $2 WHERE $1::text IS NOT NULL",[s.playerId]);
   await q("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[s.playerId]);
   await q("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id) VALUES($1,$2,$3)",[s.playerId,s.promotionId]);
  }
  await q(`UPDATE ppw_worlds SET preparation_week=1,next_lock_at=clock_timestamp()+interval '7 days' WHERE world_id=$1`);
  const press=async(scope:typeof a,choice:string,changes:Record<string,unknown>={})=>{
   const view=await readStrategicMedia(db.pool,scope);
   const option=view.press.options.find(x=>x.id===choice);
   assert.ok(option,choice);
   return {requestId:randomUUID(),expectedRevision:view.revision,kind:"PRESS",
    pressOption:option.id,preview:option.text,...changes};
  };
  const pitch=await press(a,"rivalry:"+b.promotionId);
  assert.equal((await readStrategicMedia(db.pool,a)).press.index,-1);
  assert.equal((await readStrategicMedia(db.pool,a)).press.options.some(choice=>choice.category==="PROMISE"),false);
  await assert.rejects(submitMediaPlay(db.pool,{...a,...pitch,preview:"Invented new signing"}),/current public option/);
  await assert.rejects(submitMediaPlay(db.pool,{...b,...pitch,promotionId:a.promotionId}),/active human/);
  assert.equal((await submitMediaPlay(db.pool,{...a,...pitch})).status,"APPLIED");
  assert.equal((await submitMediaPlay(db.pool,{...a,...pitch})).status,"REPLAYED");
  await assert.rejects(submitMediaPlay(db.pool,{...a,...pitch,requestId:randomUUID(),expectedRevision:pitch.expectedRevision+1}),/already used/);
  const state=()=>q("SELECT revision,week,preparation_week FROM ppw_worlds WHERE world_id=$1");
  assert.equal((await state())[0]!.preparation_week,1);
  assert.equal((await readPromoterAchievementWorkspace(db.pool,a)).earnedCount,0);
  await q(`UPDATE ppw_worlds SET preparation_week=NULL WHERE world_id=$1`);
  const rebuttal=(await readStrategicMedia(db.pool,b)).press.options.find(choice=>choice.id.startsWith("reply:"))!;
  assert.ok(rebuttal);
  assert.equal((await submitMediaPlay(db.pool,{...b,...await press(b,rebuttal.id)})).status,"APPLIED");
  const assertPublic=await q("SELECT statement FROM ppw_promoter_statements WHERE world_id=$1");
  assert.ok(!JSON.stringify(assertPublic).includes(a.playerId));
  assert.equal((await submitMediaPlay(db.pool,{...a,...await press(a,"ambition:"+a.promotionId)})).status,"APPLIED");
  assert.deepEqual(await q("SELECT played_week FROM ppw_media_plays WHERE world_id=$1 AND promotion_id='promotion-0' ORDER BY played_week"),
   [{played_week:-1},{played_week:0}]);
  await q(`INSERT INTO ppw_commercial_deals(world_id,deal_id,promotion_id,kind,offer_code,status,baseline_income,agreed_income,
   start_week_index,end_week_index,source,exclusive_rights)
   VALUES($1,'press-tv-a','promotion-0','BROADCAST','BROADCAST_STABLE','ACTIVE',3000,4000,0,25,'HUMAN',true),
    ($1,'press-tv-b','promotion-1','BROADCAST','BROADCAST_INDIE','ACTIVE',3000,4000,0,25,'HUMAN',true)`);
  await withWorldTransaction(db.pool,tx=>recordContestedRecruitment(tx,worldId,0,[{offer:"certified-contest",winner:a.promotionId,rival:b.promotionId}]));
  await q(`INSERT INTO ppw_show_series(world_id,promotion_id,series_id,name,role,event_type,cadence_weeks,anchor_week,importance)
   VALUES($1,'promotion-0','weekly-a','Weekly A','FLAGSHIP','REGULAR',1,0,70),
    ($1,'promotion-1','weekly-b','Weekly B','FLAGSHIP','REGULAR',1,0,70)`);
  const show=async(scope:typeof a,week:number,rating:number,crowd:number,quality:number,premium=false)=>{
   const id=scope.promotionId+(premium?"-premium-":"-certified-")+week;
   await q(`WITH draft AS (
    INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,booking_class,show_day,show_name,event_type)
    VALUES($1,$2,$3,1,$4,'SUBMITTED',$8,2,'Rivalry TV',$9)
   ), completed AS (
    INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
    VALUES($1,$3,$2,1,$4,'verified',$6,'{}',repeat('a',64))
   )
   INSERT INTO ppw_show_economics(world_id,show_id,promotion_id,year,week,attendance,expected_demand,
    gate_revenue,venue_cost,production_cost,travel_cost,appearance_fees,total_cost,net_result,incremental_cash,
    audience_format,tv_household_rating,estimated_viewers,average_match_rating,ppv_buys)
   VALUES($1,$2,$3,1,$4,$10,900,10000,2000,1000,0,1000,4000,6000,6000,$11,$5,CASE WHEN $11='TV' THEN 10000 END,$7,CASE WHEN $11='PPV' THEN 250 END)`,
   [id,scope.promotionId,week,premium?null:rating,crowd,quality,premium?"PREMIUM":"REGULAR",
    premium?"MAJOR":"REGULAR",premium?crowd*10:500,premium?"PPV":"TV"]);
  };
  for(let week=1;week<=10;week++){
   await q("UPDATE ppw_worlds SET week=$2 WHERE world_id=$1",[week]);
   if(week===2||week===7){
    const p=await press(a,"ratings:"+b.promotionId);
    assert.equal((await submitMediaPlay(db.pool,{...a,...p})).status,"APPLIED");
   }
   if(week===3){
    assert.equal((await submitMediaPlay(db.pool,{...b,...await press(b,"critique:"+a.promotionId)})).status,"APPLIED");
    await show(a,week,0,84,4,true);
    await show(b,week,0,71,3,true);
   }
   if(week===4){
    await q("UPDATE ppw_promotion_standings SET prestige=CASE promotion_id WHEN $2 THEN 45 ELSE 40 END WHERE world_id=$1",
     [a.promotionId]);
    assert.equal((await submitMediaPlay(db.pool,{...b,...await press(b,"overtake:"+a.promotionId)})).status,"APPLIED");
   }
   if(week===5){
    assert.ok((await readStrategicMedia(db.pool,a)).press.options.some(option=>option.category==="PROMISE"));
    assert.ok(!(await readStrategicMedia(db.pool,b)).press.options.some(option=>option.category==="PROMISE"));
   }
   if(week===7)assert.equal((await submitMediaPlay(db.pool,{...b,...await press(b,"rivalry:"+a.promotionId)})).status,"APPLIED");
   if(week!==7){
    await show(a,week,week===6?1:2,85,4);
    await show(b,week,1,65,3);
   }else await show(a,week,2,85,4);
   await withWorldTransaction(db.pool,async tx=>{
    await settlePromoterMediaPromises(tx,worldId,1,week);
    await settleMultiplayerRivalry(tx,worldId,1,week);
    assert.deepEqual(await settleMultiplayerRivalry(tx,worldId,1,week),[]);
   });
   await q("INSERT INTO ppw_world_news_weeks(world_id,year,week) VALUES($1,1,$2)",[week]);
   await q("UPDATE ppw_worlds SET week=$2 WHERE world_id=$1",[week+1]);
   await withWorldTransaction(db.pool,tx=>publishAiMediaPlays(tx,worldId,"72",week));
  }
  assert.deepEqual(await q(`SELECT outcome,demand_effect FROM ppw_media_plays
   WHERE world_id=$1 AND promotion_id='promotion-0' AND press?'promise' ORDER BY played_week`),
   [{outcome:"DELIVERED",demand_effect:1},{outcome:"VOID",demand_effect:0}]);
  const prizes=(await readPromoterAchievementWorkspace(db.pool,a)).achievements.filter(t=>t.category==="MULTIPLAYER"&&t.earned);
  for(const key of ["FIRST_SHOT","RATINGS_WAR","PEOPLES_CHOICE","HOTTER_THAN_YOU","ANYTHING_YOU_CAN_DO","BACK_IT_UP","BOX_OFFICE_BATTLE","SILENCED_THE_CRITICS"])
   assert.ok(prizes.some(trophy=>trophy.key===key),key);
  const rivalPrizes=(await readPromoterAchievementWorkspace(db.pool,b)).achievements;
  assert.ok(rivalPrizes.find(t=>t.key==="WAR_OF_WORDS")?.earned);
  assert.ok(rivalPrizes.find(t=>t.key==="PUBLIC_ENEMY")?.earned);
  const records=(await readBusinessWorkspace(db.pool,a)).humanRatings!;
  assert.equal(records.length,4);
  assert.ok(records.some(r=>r.wins===8&&r.draws===1&&r.losses===0&&r.streak===3));
  assert.equal(records.filter(r=>r.wins===0&&r.losses===0&&r.draws===0).length,3);
  await q(`UPDATE ppw_promotion_controls SET tenure_id=gen_random_uuid() WHERE world_id=$1 AND promotion_id='promotion-1'`);
  assert.ok((await readBusinessWorkspace(db.pool,a)).humanRatings!.every(r=>r.wins===0));
  assert.deepEqual((await readPromoterAchievementWorkspace(db.pool,a)).achievements.filter(t=>t.category==="MULTIPLAYER"&&t.earned),prizes);
 }finally{await db.close();}
});

test("season rivalry rewards require certified participation, standing and the authentic founder tenure",{
 skip:!url?"Requires disposable PostgreSQL":false,
},async()=>{
 const worldId="mpr115-rivalry-season-"+randomUUID(),db=postgresPool(url!);
 const founders=[0,1,2].map(i=>({worldId,playerId:worldId+"-owner-"+i,promotionId:"promotion-"+i}));
 const [a,b,c]=founders;
 const q=(sql:string,args:unknown[]=[])=>withSqlClient(db.pool,tx=>tx.query(sql,[worldId,...args]));
 try{
  await importOriginalGenesis(db.pool,originalGenesisFixture(worldId,72));
  for(const {playerId,promotionId} of founders){
   await q("INSERT INTO ppw_players(player_id) SELECT $2 WHERE $1::text IS NOT NULL",[playerId]);
   await q("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[playerId]);
   await q("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id) VALUES($1,$2,$3)",[playerId,promotionId]);
  }
  await q(`INSERT INTO ppw_founding_promotions(world_id,promotion_id,grants,recruitment_bonus,guests,player_id,tenure_id)
   SELECT world_id,promotion_id,to_jsonb(array_fill('grant'::text,ARRAY[16])),0,
    to_jsonb(array_fill('guest'::text,ARRAY[4])),player_id,tenure_id
   FROM ppw_promotion_controls WHERE world_id=$1 AND promotion_id=ANY($2::text[])`,[founders.map(f=>f.promotionId)]);
  await q("UPDATE ppw_promotions SET tier='INDEPENDENT' WHERE world_id=$1 AND promotion_id=ANY($2::text[])",
   [founders.map(f=>f.promotionId)]);
  await q(`UPDATE ppw_promotion_standings SET prestige=CASE promotion_id WHEN $2 THEN 40 WHEN $3 THEN 42 ELSE 45 END
   WHERE world_id=$1 AND promotion_id=ANY($4::text[])`,[a.promotionId,b.promotionId,founders.map(f=>f.promotionId)]);
  await q(`WITH cards AS (
   INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,booking_class,show_day,show_name,event_type)
   SELECT $1,'season-'||n||'-'||promotion_id,promotion_id,1,n,'SUBMITTED','REGULAR',3,name,'REGULAR'
   FROM ppw_promotions CROSS JOIN generate_series(1,52) n
   WHERE world_id=$1 AND (promotion_id IN($2,$3) OR (promotion_id=$4 AND n<>1)) RETURNING *
  ), finished AS (
   INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
   SELECT world_id,promotion_id,draft_id,year,week,'certified',80,'{}',repeat('b',64) FROM cards
  )
  INSERT INTO ppw_show_economics(world_id,show_id,promotion_id,year,week,attendance,expected_demand,gate_revenue,venue_cost,
   production_cost,travel_cost,appearance_fees,total_cost,net_result,incremental_cash)
  SELECT world_id,draft_id,promotion_id,year,week,600,600,12000,2000,1000,0,1000,4000,8000,8000 FROM cards`,
  [a.promotionId,b.promotionId,c.promotionId]);
  const prizes=async(scope:typeof a)=>new Set((await readPromoterAchievementWorkspace(db.pool,scope))
   .achievements.filter(t=>t.earned&&t.category==="MULTIPLAYER").map(t=>t.key));
  for(let week=1;week<=52;week++){
   await q("UPDATE ppw_worlds SET week=$2 WHERE world_id=$1",[week]);
   if(week===14)await q("UPDATE ppw_promotion_standings SET prestige=49 WHERE world_id=$1 AND promotion_id=$2",[a.promotionId]);
   if(week===52){
    await q("UPDATE ppw_promotions SET tier='GLOBAL' WHERE world_id=$1 AND promotion_id=$2",[a.promotionId]);
    await q(`INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
     VALUES($1,1,52,'PROMOTION_TIER_CHANGED',jsonb_build_object('promotionId',$2::text,'fromTier','NATIONAL','toTier','GLOBAL'))`,[a.promotionId]);
   }
   await withWorldTransaction(db.pool,tx=>settleMultiplayerRivalry(tx,worldId,1,week));
   if(week===13)assert.ok(!(await prizes(a)).has("THE_COMEBACK"));
   if(week===14)assert.ok((await prizes(a)).has("THE_COMEBACK"));
   if(week===25)assert.ok(!(await prizes(a)).has("KING_OF_THE_INDIES"));
   if(week===26)assert.ok((await prizes(a)).has("KING_OF_THE_INDIES"));
   if(week===51)assert.ok(!(await prizes(a)).has("BRAGGING_RIGHTS"));
  }
  const earned=await prizes(a);
  assert.ok(earned.has("BRAGGING_RIGHTS"));
  assert.ok(earned.has("CONQUER_THE_WORLD"));
  assert.ok(!(await prizes(c)).has("BRAGGING_RIGHTS"));
  assert.ok(!(await prizes(b)).has("CONQUER_THE_WORLD"));
  assert.deepEqual(await withWorldTransaction(db.pool,tx=>settleMultiplayerRivalry(tx,worldId,1,52)),[]);
 }finally{await db.close();}
});
