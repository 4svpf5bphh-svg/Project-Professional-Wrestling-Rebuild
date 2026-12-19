import assert from "node:assert/strict";
import test from "node:test";
import {randomUUID} from "node:crypto";
import {postgresPool,withSqlClient} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {saveShowCardMatches} from "../src/db/show-card-editor.js";
import {consumeShowAppearances} from "../src/db/appearance-consumption.js";
import {resolveCanonicalShow} from "../src/db/resolve-canonical-show.js";
import {expireAndRetainAiContracts} from "../src/db/ai-contract-continuity.js";
import {publishChampionshipVacancyNews,settleDepartedChampions} from "../src/db/championship-vacancies.js";
import {readChampionshipHistory} from "../src/db/championship-history.js";
import {readPlayerWorldOverview} from "../src/db/player-world-overview.js";
import {saveRightHandPreference} from "../src/db/right-hand.js";
import {createTagTeam} from "../src/db/tag-team-workspace.js";
import {normalizeBookableMatch} from "../src/domain/bookable-match.js";
import {buildBookedSegmentPayload} from "../src/domain/segment-booking.js";
const buildBookedMatchPayload=(input:Record<string,unknown>)=>normalizeBookableMatch(input);

const url=process.env.PPW_NEON_TEST_URL;

type Fixture=Awaited<ReturnType<typeof createFavourWorld>>;

async function createFavourWorld(tag:string){
 const worldId=`mpr116-${tag}-${randomUUID()}`;
 const db=postgresPool(url!,4);
 const pool=db.pool;
 const crownId="promo-crown";
 const nleId="promo-nle";
 const homeId="promo-home";
 const crownPlayer="player-crown-"+randomUUID();
 const nlePlayer="player-nle-"+randomUUID();
 const venueCrown="venue-crown",venueNle="venue-nle";
 const omega="person-omega",rivalA="person-ace",rivalB="person-braw",woman="person-star",partner="person-tag";
 const omegaHomeContract="home-omega";
 const omegaFavourContract=`favour:${crownId}:${omega}`;
 const worldTitle="title-crown-world";
 const womenTitle="title-crown-women";
 const tagTitle="title-crown-tag";

 await withWorldTransaction(pool,async tx=>{
  await createWorld(tx,{id:worldId,name:"MPR11.6 Rehearsal",seed:42,rulesetVersion:"test"});
  await tx.query("UPDATE ppw_worlds SET year=1,week=1,day=1,phase='OPEN',injury_rate_multiplier=1,next_lock_at=clock_timestamp()+interval '1 day',show_economics_enabled=false WHERE world_id=$1",[worldId]);
  await addPromotion(tx,worldId,{id:crownId,name:"Crown Pro",tier:"LOCAL"});
  await addPromotion(tx,worldId,{id:nleId,name:"Next Level Entertainment",tier:"LOCAL"});
  await addPromotion(tx,worldId,{id:homeId,name:"AEW Home",tier:"NATIONAL"});
  await tx.query("UPDATE ppw_promotions SET cash=5000000,media_reach=60 WHERE world_id=$1",[worldId]);
  await tx.query(`INSERT INTO ppw_players(player_id) VALUES($1),($2)`,[crownPlayer,nlePlayer]);
  await tx.query(`INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE'),($1,$3,'ACTIVE')`,
   [worldId,crownPlayer,nlePlayer]);
  await tx.query(`INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id,active)
   VALUES($1,$2,$3,true),($1,$4,$5,true)`,[worldId,crownPlayer,crownId,nlePlayer,nleId]);
  await tx.query(`INSERT INTO ppw_venues(world_id,venue_id,name,capacity,weekly_hire_cost,status)
   VALUES($1,$2,'Crown Hall',1500,5000,'ACTIVE'),($1,$3,'NLE Arena',1500,5000,'ACTIVE')`,
   [worldId,venueCrown,venueNle]);
  await tx.query(`INSERT INTO ppw_people(world_id,person_id,name,booking_division,status,popularity,recognition,in_ring_quality,match_craft,presentation,stamina,safety,fatigue,wear,momentum,morale,biological_age,overness,default_alignment)
   VALUES
    ($1,$2,'Kenny Omega','MEN','ACTIVE',92,90,95,94,91,88,90,5,5,75,80,34,90,'FACE'),
    ($1,$3,'Ace Mercer','MEN','ACTIVE',74,70,78,76,74,80,82,5,5,65,75,29,72,'HEEL'),
    ($1,$4,'Cole Vance','MEN','ACTIVE',72,68,76,75,72,80,82,5,5,65,75,28,70,'FACE'),
    ($1,$5,'Lyra Vance','WOMEN','ACTIVE',76,72,80,78,76,82,84,5,5,68,78,27,74,'FACE'),
    ($1,$6,'Dex Sterling','MEN','ACTIVE',73,69,77,74,72,81,83,5,5,65,75,30,71,'FACE')`,
   [worldId,omega,rivalA,rivalB,woman,partner]);
  // Omega's exclusive home contract + Crown Pro's Right Hand favour agreement (3 dates, Weeks 1..10 -> indices 0..9)
  await tx.query(`INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,family,status,
    remaining_dates,start_week_index,expires_week_index,date_entitlement,weekly_guarantee,appearance_fee,
    signing_bonus,role_expectation,creative_control,founding_home_contract_id)
   VALUES
    ($1,$2,$3,$4,'EXCLUSIVE','SIGNED',NULL,0,51,NULL,25000,0,0,'MAIN_EVENT','NONE',NULL),
    ($1,$5,$3,$6,'LIMITED_NON_EXCLUSIVE','SIGNED',3,0,9,3,0,15000,0,'SPECIAL_ATTRACTION','NONE',$2),
    ($1,'c-ace',$7,$6,'EXCLUSIVE','SIGNED',NULL,0,51,NULL,4000,0,0,'MAIN_EVENT','NONE',NULL),
    ($1,'c-cole',$8,$6,'EXCLUSIVE','SIGNED',NULL,0,51,NULL,4000,0,0,'UPPER_CARD','NONE',NULL),
    ($1,'c-lyra',$9,$6,'EXCLUSIVE','SIGNED',NULL,0,51,NULL,4000,0,0,'MAIN_EVENT','NONE',NULL),
    ($1,'c-dex',$10,$6,'EXCLUSIVE','SIGNED',NULL,0,51,NULL,4000,0,0,'UPPER_CARD','NONE',NULL),
    ($1,'c-nle-ace',$7,$11,'LIMITED_NON_EXCLUSIVE','SIGNED',10,0,51,10,0,1000,0,'MAIN_EVENT','NONE',NULL)`,
   [worldId,omegaHomeContract,omega,homeId,omegaFavourContract,crownId,rivalA,rivalB,woman,partner,nleId]);
  // Founding promotion row so readPlayerWorldOverview surfaces Right Hand guest + advice
  await tx.query(`INSERT INTO ppw_founding_promotions(world_id,promotion_id,player_id,tenure_id,grants,recruitment_bonus,guests,guest_id)
   SELECT $1,$2,$3,pc.tenure_id,$5::jsonb,0,$6::jsonb,$4
   FROM ppw_promotion_controls pc WHERE pc.world_id=$1 AND pc.promotion_id=$2 AND pc.player_id=$3`,
   [worldId,crownId,crownPlayer,omega,JSON.stringify(Array.from({length:16},(_,i)=>`grant-${i}`)),JSON.stringify([omega,rivalA,rivalB,partner])]);
  // Championships: World (held by Ace), Women's (held by Lyra), Tag (vacant)
  await tx.query(`INSERT INTO ppw_championships(world_id,promotion_id,championship_id,name,division,booking_division,status,prestige,current_reign_id)
   VALUES
    ($1,$2,$3,'Crown World Championship','SINGLES','MEN','ACTIVE',90,'reign-ace-0'),
    ($1,$2,$4,'Crown Women’s Championship','SINGLES','WOMEN','ACTIVE',85,'reign-lyra-0'),
    ($1,$2,$5,'Crown Tag Team Championship','TAG','MEN','ACTIVE',82,NULL)`,
   [worldId,crownId,worldTitle,womenTitle,tagTitle]);
  await tx.query(`INSERT INTO ppw_championship_reigns(world_id,promotion_id,championship_id,reign_id,holder_type,person_id,status,start_week_index)
   VALUES
    ($1,$2,$3,'reign-ace-0','PERSON',$4,'ACTIVE',0),
    ($1,$2,$5,'reign-lyra-0','PERSON',$6,'ACTIVE',0)`,
   [worldId,crownId,worldTitle,rivalA,womenTitle,woman]);
 });

 await saveRightHandPreference(pool,{worldId,promotionId:crownId,playerId:crownPlayer},{character:"BRICK",editorialOptIn:false});

 const rev=async()=>Number((await withSqlClient(pool,tx=>tx.query<{revision:string}>(
  "SELECT revision FROM ppw_worlds WHERE world_id=$1",[worldId])))[0]!.revision);

 const createDraft=async(showId:string,week:number,day=4,promotionId=crownId,venueId=venueCrown)=>{
  await withWorldTransaction(pool,async tx=>{
   await tx.query("UPDATE ppw_worlds SET year=1,week=$2,phase='OPEN',next_lock_at=clock_timestamp()+interval '1 day' WHERE world_id=$1",[worldId,week]);
   await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,show_day,venue_id,show_name,event_importance)
    VALUES($1,$2,$3,1,$4,'DRAFT',$5,$6,$7,60) ON CONFLICT (world_id,draft_id) DO NOTHING`,
    [worldId,showId,promotionId,week,day,venueId,`Crown Show W${week}`]);
  });
 };

 const certifyShow=async(showId:string,week:number,resolutionId=`res-${showId}`)=>{
  await withWorldTransaction(pool,async tx=>{
   await tx.query("UPDATE ppw_worlds SET year=1,week=$2,phase='RESOLVING' WHERE world_id=$1",[worldId,week]);
   await tx.query("UPDATE ppw_booking_drafts SET status='SUBMITTED' WHERE world_id=$1 AND draft_id=$2",[worldId,showId]);
   await tx.query(`INSERT INTO ppw_week_resource_clearances(world_id,year,week,eligible_promotions,inspected_slots,command_request_id)
    VALUES($1,1,$2,1,1,$3) ON CONFLICT (world_id,year,week) DO NOTHING`,[worldId,week,`clear-${showId}`]);
  });
  await consumeShowAppearances(pool,{
   worldId,playerId:"system",promotionId:crownId,showId,
   requestId:`consume-${showId}`,expectedRevision:await rev(),
  });
  const outcome=await resolveCanonicalShow(pool,{
   worldId,promotionId:crownId,showId,year:1,week,resolutionId,
  });
  return outcome;
 };

 const rolloverWeek=async(week:number)=>{
  return withWorldTransaction(pool,async tx=>{
   await tx.query(`INSERT INTO ppw_world_news_weeks(world_id,year,week)
    VALUES($1,1,$2) ON CONFLICT DO NOTHING`,[worldId,week]);
   await expireAndRetainAiContracts(tx,worldId,1,week);
   const vacated=await settleDepartedChampions(tx,worldId,1,week);
   const news=await publishChampionshipVacancyNews(tx,worldId,1,week);
   await tx.query("UPDATE ppw_worlds SET week=$2,phase='OPEN',next_lock_at=clock_timestamp()+interval '1 day' WHERE world_id=$1",[worldId,week+1]);
   return {vacated,news};
  });
 };

 return {
  worldId,db,pool,crownId,nleId,homeId,crownPlayer,nlePlayer,venueCrown,venueNle,
  omega,rivalA,rivalB,woman,partner,omegaHomeContract,omegaFavourContract,
  worldTitle,womenTitle,tagTitle,rev,createDraft,certifyShow,rolloverWeek,
 };
}

test("1-4, 7, 10 & 11: Favour wrestler wins, defends, loses championship, triggers concise Right Hand advice, enforces ordinary rules and multiplayer isolation",{
 skip:!url?"No disposable PostgreSQL":false,
},async()=>{
 const f=await createFavourWorld("lifecycle");
 try{
  // (1) Favour wrestler is eligible for a championship match; ordinary division rules still apply!
  await f.createDraft("show-w1",1,4);
  // Men's favour wrestler cannot challenge for Women's Championship (no special exemptions)
  await assert.rejects(saveShowCardMatches(f.pool,{
   worldId:f.worldId,promotionId:f.crownId,playerId:f.crownPlayer,showId:"show-w1",
   expectedRevision:await f.rev(),requestId:randomUUID(),
   matches:[{slotId:"m-invalid",payload:buildBookedMatchPayload({
    participants:[{personId:f.omega,contractId:f.omegaFavourContract},{personId:f.woman,contractId:"c-lyra"}],
    matchType:"SINGLES",championshipId:f.womenTitle,scriptedWinner:f.omega,plannedFinish:"CLEAN_PIN",
   })}],
   runningOrder:["m-invalid"],
  }),/Mixed or missing booking division|booking division/i);

  // (10) Rival multiplayer manager (NLE) CANNOT book Crown Pro's favour wrestler
  await f.createDraft("nle-w1",1,4,f.nleId,f.venueNle);
  await assert.rejects(saveShowCardMatches(f.pool,{
   worldId:f.worldId,promotionId:f.nleId,playerId:f.nlePlayer,showId:"nle-w1",
   expectedRevision:await f.rev(),requestId:randomUUID(),
   matches:[{slotId:"m-steal",payload:buildBookedMatchPayload({
    participants:[{personId:f.omega,contractId:f.omegaFavourContract},{personId:f.rivalA,contractId:"c-nle-ace"}],
    matchType:"SINGLES",scriptedWinner:f.omega,plannedFinish:"CLEAN_PIN",
   })}],
   runningOrder:["m-steal"],
  }),/lacks current contract rights/i);

  // MPR11.8 owner rule: a founding guest may work any match and any angle,
  // including an after-bell beatdown, during the temporary term.
  const beatdown=await saveShowCardMatches(f.pool,{
   worldId:f.worldId,promotionId:f.crownId,playerId:f.crownPlayer,showId:"show-w1",
   expectedRevision:await f.rev(),requestId:randomUUID(),
   matches:[{slotId:"m-w1",payload:buildBookedMatchPayload({
    participants:[{personId:f.rivalA,contractId:"c-ace"},{personId:f.omega,contractId:f.omegaFavourContract}],
    matchType:"SINGLES",scriptedWinner:f.omega,plannedFinish:"CLEAN_PIN",afterBell:"BEATDOWN",
   })}],
   runningOrder:["m-w1"],
  });
  assert.equal(beatdown.status,"APPLIED");

  // (1 & 2) Favour wrestler challenges for & wins Crown World Championship in Week 1
  const w1Save=await saveShowCardMatches(f.pool,{
   worldId:f.worldId,promotionId:f.crownId,playerId:f.crownPlayer,showId:"show-w1",
   expectedRevision:await f.rev(),requestId:randomUUID(),
   matches:[{slotId:"m-w1",payload:buildBookedMatchPayload({
    participants:[{personId:f.rivalA,contractId:"c-ace"},{personId:f.omega,contractId:f.omegaFavourContract}],
    matchType:"SINGLES",championshipId:f.worldTitle,scriptedWinner:f.omega,plannedFinish:"CLEAN_PIN",
   })}],
   runningOrder:["m-w1"],
  });
  assert.equal(w1Save.status,"APPLIED");
  assert.equal(await f.certifyShow("show-w1",1),"RECORDED");
  const r1=await f.rolloverWeek(1);
  assert.equal(r1.vacated.length,0,"Valid favour agreement with 2 remaining dates must NOT vacate title");

  // Verify Omega is champion, contract NOT auto-extended, remaining_dates decremented to 2 (not increased)
  const [afterWin]=await withSqlClient(f.pool,tx=>tx.query<{person_id:string;defenses:number;remaining_dates:number;expires_week_index:number}>(`
   SELECT r.person_id,r.defenses,c.remaining_dates,c.expires_week_index
   FROM ppw_championships t
   JOIN ppw_championship_reigns r ON (r.world_id,r.promotion_id,r.championship_id,r.reign_id)=(t.world_id,t.promotion_id,t.championship_id,t.current_reign_id)
   JOIN ppw_contracts c ON c.world_id=t.world_id AND c.contract_id=$2
   WHERE t.world_id=$1 AND t.championship_id=$3`,[f.worldId,f.omegaFavourContract,f.worldTitle]));
  assert.deepEqual(afterWin,{person_id:f.omega,defenses:0,remaining_dates:2,expires_week_index:9});

  // Right Hand advice fires concisely in Week 2 (newly crowned) and NOT in quiet Week 3
  const ovW2=await readPlayerWorldOverview(f.pool,f.worldId,f.crownPlayer);
  assert.equal(ovW2?.promotion?.foundingGuest?.remaining,2);
  assert.equal(ovW2?.promotion?.foundingGuest?.titles?.[0]?.championshipId,f.worldTitle);
  assert.ok(ovW2?.promotion?.rightHand?.items.some(i=>i.copy.includes("Crown World Championship")),
   "Brick should give newly crowned favour champion advice in Week 2");

  // (3) Favour wrestler successfully defends in Week 4 -> remaining_dates becomes 1, defenses = 1
  await f.createDraft("show-w4",4,4);
  await saveShowCardMatches(f.pool,{
   worldId:f.worldId,promotionId:f.crownId,playerId:f.crownPlayer,showId:"show-w4",
   expectedRevision:await f.rev(),requestId:randomUUID(),
   matches:[{slotId:"m-w4",payload:buildBookedMatchPayload({
    participants:[{personId:f.omega,contractId:f.omegaFavourContract},{personId:f.rivalB,contractId:"c-cole"}],
    matchType:"SINGLES",championshipId:f.worldTitle,scriptedWinner:f.omega,plannedFinish:"CLEAN_PIN",
   })}],
   runningOrder:["m-w4"],
  });
  assert.equal(await f.certifyShow("show-w4",4),"RECORDED");
  const r4=await f.rolloverWeek(4);
  assert.equal(r4.vacated.length,0,"Valid favour agreement with 1 remaining date must NOT vacate title");

  // Right Hand advice fires in Week 5 warning Omega only has 1 appearance left!
  const ovW5=await readPlayerWorldOverview(f.pool,f.worldId,f.crownPlayer);
  assert.ok(ovW5?.promotion?.rightHand?.items.some(i=>/only got one appearance left/i.test(i.copy)),
   "Brick should warn when favour champion drops to one remaining appearance");

  // (4 & 8) Final available appearance (Week 6) includes a championship change -> Omega loses belt to Cole Vance
  await f.createDraft("show-w6",6,4);
  await saveShowCardMatches(f.pool,{
   worldId:f.worldId,promotionId:f.crownId,playerId:f.crownPlayer,showId:"show-w6",
   expectedRevision:await f.rev(),requestId:randomUUID(),
   matches:[{slotId:"m-w6",payload:buildBookedMatchPayload({
    participants:[{personId:f.omega,contractId:f.omegaFavourContract},{personId:f.rivalB,contractId:"c-cole"}],
    matchType:"SINGLES",championshipId:f.worldTitle,scriptedWinner:f.rivalB,plannedFinish:"CLEAN_PIN",
   })}],
   runningOrder:["m-w6"],
  });
  assert.equal(await f.certifyShow("show-w6",6),"RECORDED");
  const r6=await f.rolloverWeek(6);
  // (7 & 8) Final appearance was processed BEFORE rollover -> Cole Vance is champion, NO vacancy triggered!
  assert.equal(r6.vacated.length,0);

  // (10) Omega now has 0 dates left -> cannot be booked again in Week 7!
  await f.createDraft("show-w7",7,4);
  await assert.rejects(saveShowCardMatches(f.pool,{
   worldId:f.worldId,promotionId:f.crownId,playerId:f.crownPlayer,showId:"show-w7",
   expectedRevision:await f.rev(),requestId:randomUUID(),
   matches:[{slotId:"m-w7",payload:buildBookedMatchPayload({
    participants:[{personId:f.omega,contractId:f.omegaFavourContract},{personId:f.rivalA,contractId:"c-ace"}],
    matchType:"SINGLES",scriptedWinner:f.rivalA,plannedFinish:"CLEAN_PIN",
   })}],
   runningOrder:["m-w7"],
  }),/All available guest dates are used|lacks current contract rights/i);

  // (7) Week 10 deadline expires -> agreement expires after title already lost; Cole Vance keeps title cleanly
  const r10=await f.rolloverWeek(10);
  assert.equal(r10.vacated.length,0);

  // (11) Championship history preserves all 3 reigns accurately (Ace -> Omega with 1 defense -> Cole active)
  const history=await readChampionshipHistory(f.pool,f.worldId,f.crownPlayer,f.crownId,f.crownId,f.worldTitle,null);
  assert.equal(history.reigns.length,3);
  assert.equal(history.reigns[0]!.holderId,f.rivalB);
  assert.equal(history.reigns[0]!.isCurrent,true);
  assert.equal(history.reigns[1]!.holderId,f.omega);
  assert.equal(history.reigns[1]!.defenses,1);
  assert.equal(history.reigns[1]!.status,"ENDED");
  assert.equal(history.reigns[1]!.endReason,undefined,"Match loss should not carry a vacancy endReason");
 }finally{await f.db.close();}
});

test("5: Favour champion voluntarily vacates championship through a certified promo (not on draft save) and new champion can be crowned",{
 skip:!url?"No disposable PostgreSQL":false,
},async()=>{
 const f=await createFavourWorld("promo-vacate");
 try{
  // Omega wins title in Week 1
  await f.createDraft("show-w1",1,4);
  await saveShowCardMatches(f.pool,{
   worldId:f.worldId,promotionId:f.crownId,playerId:f.crownPlayer,showId:"show-w1",
   expectedRevision:await f.rev(),requestId:randomUUID(),
   matches:[{slotId:"m-w1",payload:buildBookedMatchPayload({
    participants:[{personId:f.rivalA,contractId:"c-ace"},{personId:f.omega,contractId:f.omegaFavourContract}],
    matchType:"SINGLES",championshipId:f.worldTitle,scriptedWinner:f.omega,plannedFinish:"CLEAN_PIN",
   })}],
   runningOrder:["m-w1"],
  });
  await f.certifyShow("show-w1",1);
  await f.rolloverWeek(1);

  // Week 2: Book explicit VACATE_CHAMPIONSHIP promo for Kenny Omega
  await f.createDraft("show-w2",2,4);
  const saved=await saveShowCardMatches(f.pool,{
   worldId:f.worldId,promotionId:f.crownId,playerId:f.crownPlayer,showId:"show-w2",
   expectedRevision:await f.rev(),requestId:randomUUID(),
   matches:[{slotId:"m-undercard",payload:buildBookedMatchPayload({
    participants:[{personId:f.rivalA,contractId:"c-ace"},{personId:f.rivalB,contractId:"c-cole"}],
    matchType:"SINGLES",scriptedWinner:f.rivalA,plannedFinish:"CLEAN_PIN",
   })}],
   segments:[{slotId:"seg-vacate",payload:buildBookedSegmentPayload({
    slotId:"seg-vacate",position:1,kind:"PROMO",actorIds:[f.omega],targetIds:[],
    outcome:"HAPPENS",scene:{location:"IN_RING",visual:"NONE",purpose:"VACATE_CHAMPIONSHIP"},
    vacatedChampionshipId:f.worldTitle,
   },[{personId:f.omega,contractId:f.omegaFavourContract}])}],
   runningOrder:["m-undercard","seg-vacate"],
  });
  assert.equal(saved.status,"APPLIED");

  // CRITICAL: Saving draft MUST NOT vacate the championship yet!
  const beforeCert=await readChampionshipHistory(f.pool,f.worldId,f.crownPlayer,f.crownId,f.crownId,f.worldTitle,null);
  assert.equal(beforeCert.reigns[0]!.isCurrent,true,"Title must remain held until segment is certified");

  // Certify Week 2 show -> voluntary vacancy takes effect!
  assert.equal(await f.certifyShow("show-w2",2),"RECORDED");
  // Retry resolveCanonicalShow with same resolutionId -> IDENTICAL_RETRY, no duplicate vacancy!
  assert.equal(await resolveCanonicalShow(f.pool,{
   worldId:f.worldId,promotionId:f.crownId,showId:"show-w2",year:1,week:2,resolutionId:"res-show-w2",
  }),"IDENTICAL_RETRY");
  await f.rolloverWeek(2);

  const afterCert=await readChampionshipHistory(f.pool,f.worldId,f.crownPlayer,f.crownId,f.crownId,f.worldTitle,null);
  assert.equal(afterCert.reigns[0]!.isCurrent,false);
  assert.equal(afterCert.reigns[0]!.holderId,f.omega);
  assert.equal(afterCert.reigns[0]!.endReason,"VOLUNTARY");

  // Visible in PPW Wire official news (and only once!)
  const news=await withSqlClient(f.pool,tx=>tx.query<{title:string;story_key:string}>(`
   SELECT title,story_key FROM ppw_world_news_items
   WHERE world_id=$1 AND year=1 AND week=2 AND story_key LIKE 'title-vacated:%'`,[f.worldId]));
  assert.equal(news.length,1);
  assert.match(news[0]!.title,/Kenny Omega vacates Crown World Championship/);

  // New champion can now be crowned for the vacant belt in Week 3
  await f.createDraft("show-w3",3,4);
  await saveShowCardMatches(f.pool,{
   worldId:f.worldId,promotionId:f.crownId,playerId:f.crownPlayer,showId:"show-w3",
   expectedRevision:await f.rev(),requestId:randomUUID(),
   matches:[{slotId:"m-crown",payload:buildBookedMatchPayload({
    participants:[{personId:f.rivalA,contractId:"c-ace"},{personId:f.rivalB,contractId:"c-cole"}],
    matchType:"SINGLES",championshipId:f.worldTitle,scriptedWinner:f.rivalB,plannedFinish:"CLEAN_PIN",
   })}],
   runningOrder:["m-crown"],
  });
  await f.certifyShow("show-w3",3);
  const crowned=await readChampionshipHistory(f.pool,f.worldId,f.crownPlayer,f.crownId,f.crownId,f.worldTitle,null);
  assert.equal(crowned.reigns[0]!.holderId,f.rivalB);
  assert.equal(crowned.reigns[0]!.isCurrent,true);
 }finally{await f.db.close();}
});

test("6 & 9: Agreement expiry (deadline & exhausted dates, singles & tag) vacates title cleanly once, preserves history, publishes news, and survives retry",{
 skip:!url?"No disposable PostgreSQL":false,
},async()=>{
 const f=await createFavourWorld("expiry-vacate");
 try{
  // Form a tag team with Omega + Dex Sterling and crown Omega as BOTH World Champion and Tag Champion!
  await createTagTeam(f.pool,{
   worldId:f.worldId,promotionId:f.crownId,playerId:f.crownPlayer,
   requestId:randomUUID(),expectedRevision:await f.rev(),
   name:"Golden Alliance",personIds:[f.omega,f.partner],
  });
  // Week 1: Omega wins World Championship (2 dates left)
  await f.createDraft("show-w1",1,4);
  await saveShowCardMatches(f.pool,{
   worldId:f.worldId,promotionId:f.crownId,playerId:f.crownPlayer,showId:"show-w1",
   expectedRevision:await f.rev(),requestId:randomUUID(),
   matches:[{slotId:"m-w1",payload:buildBookedMatchPayload({
    participants:[{personId:f.rivalA,contractId:"c-ace"},{personId:f.omega,contractId:f.omegaFavourContract}],
    matchType:"SINGLES",championshipId:f.worldTitle,scriptedWinner:f.omega,plannedFinish:"CLEAN_PIN",
   })}],
   runningOrder:["m-w1"],
  });
  await f.certifyShow("show-w1",1);
  assert.equal((await f.rolloverWeek(1)).vacated.length,0);

  // Week 2: Golden Alliance (Omega & Dex) wins vacant Crown Tag Team Championship (1 date left)
  await f.createDraft("show-w2",2,4);
  await saveShowCardMatches(f.pool,{
   worldId:f.worldId,promotionId:f.crownId,playerId:f.crownPlayer,showId:"show-w2",
   expectedRevision:await f.rev(),requestId:randomUUID(),
   matches:[{slotId:"m-tag",payload:buildBookedMatchPayload({
    matchType:"TAG",family:"TEAMS",
    participants:[
     {personId:f.omega,contractId:f.omegaFavourContract},{personId:f.partner,contractId:"c-dex"},
     {personId:f.rivalA,contractId:"c-ace"},{personId:f.rivalB,contractId:"c-cole"},
    ],
    sides:[
     {sideId:"A",participants:[{personId:f.omega,contractId:f.omegaFavourContract},{personId:f.partner,contractId:"c-dex"}]},
     {sideId:"B",participants:[{personId:f.rivalA,contractId:"c-ace"},{personId:f.rivalB,contractId:"c-cole"}]},
    ],
    championshipId:f.tagTitle,scriptedWinnerSide:"A",plannedFinish:"CLEAN_PIN",
   })}],
   runningOrder:["m-tag"],
  });
  await f.certifyShow("show-w2",2);
  assert.equal((await f.rolloverWeek(2)).vacated.length,0,"With 1 date left before Week 10, neither singles nor tag title vacates");

  // Jump to Week 10 rollover (deadline expires with 1 unused appearance remaining!) -> BOTH titles vacate cleanly with FAVOUR_EXPIRED!
  const r10=await f.rolloverWeek(10);
  assert.equal(r10.vacated.length,2,"Both singles and tag titles held by expired favour wrestler vacate cleanly");
  assert.ok(r10.vacated.every(v=>v.reason==="FAVOUR_EXPIRED"));
  assert.equal(r10.news,2,"Both vacancies publish official PPW Wire news");

  // (9) Retry settlement + news publication -> zero duplicate vacancies, zero duplicate ledger events, zero duplicate news items!
  const retry=await withWorldTransaction(f.pool,async tx=>{
   const again=await settleDepartedChampions(tx,f.worldId,1,10);
   const newsAgain=await publishChampionshipVacancyNews(tx,f.worldId,1,10);
   return {again,newsAgain};
  });
  assert.equal(retry.again.length,0);
  assert.equal(retry.newsAgain,0);

  const ledgerCount=await withSqlClient(f.pool,tx=>tx.query<{count:string}>(`
   SELECT count(*)::text AS count FROM ppw_ledger_events
   WHERE world_id=$1 AND event_type='CHAMPIONSHIP_VACATED'`,[f.worldId]));
  assert.equal(Number(ledgerCount[0]!.count),2);

  // Verify championship history & authoritative state for both singles & tag titles
  const singlesHist=await readChampionshipHistory(f.pool,f.worldId,f.crownPlayer,f.crownId,f.crownId,f.worldTitle,null);
  assert.equal(singlesHist.reigns[0]!.holderId,f.omega);
  assert.equal(singlesHist.reigns[0]!.isCurrent,false);
  assert.equal(singlesHist.reigns[0]!.endReason,"FAVOUR_EXPIRED");

  const tagHist=await readChampionshipHistory(f.pool,f.worldId,f.crownPlayer,f.crownId,f.crownId,f.tagTitle,null);
  assert.equal(tagHist.reigns[0]!.isCurrent,false);
  assert.equal(tagHist.reigns[0]!.endReason,"FAVOUR_EXPIRED");

  // Verify authoritative ppw_championships.current_reign_id is NULL (no partial ownership) and contract is EXPIRED
  const state=await withSqlClient(f.pool,tx=>tx.query<{championship_id:string;current_reign_id:string|null}>(`
   SELECT championship_id,current_reign_id FROM ppw_championships
   WHERE world_id=$1 AND championship_id IN ($2,$3) ORDER BY championship_id`,[f.worldId,f.worldTitle,f.tagTitle]));
  assert.deepEqual(state.map(s=>s.current_reign_id),[null,null]);

  const [contract]=await withSqlClient(f.pool,tx=>tx.query<{status:string;remaining_dates:number}>(`
   SELECT status,remaining_dates FROM ppw_contracts WHERE world_id=$1 AND contract_id=$2`,
   [f.worldId,f.omegaFavourContract]));
  assert.deepEqual(contract,{status:"EXPIRED",remaining_dates:1});

  // Verify expired favour wrestler cannot be booked in Week 11
  await f.createDraft("show-w11",11,4);
  await assert.rejects(saveShowCardMatches(f.pool,{
   worldId:f.worldId,promotionId:f.crownId,playerId:f.crownPlayer,showId:"show-w11",
   expectedRevision:await f.rev(),requestId:randomUUID(),
   matches:[{slotId:"m-expired",payload:buildBookedMatchPayload({
    participants:[{personId:f.omega,contractId:f.omegaFavourContract},{personId:f.rivalA,contractId:"c-ace"}],
    matchType:"SINGLES",championshipId:f.worldTitle,scriptedWinner:f.rivalA,plannedFinish:"CLEAN_PIN",
   })}],
   runningOrder:["m-expired"],
  }),/lacks current contract rights/i);

  // Verify new champion CAN be crowned for the vacated singles title in Week 11
  await saveShowCardMatches(f.pool,{
   worldId:f.worldId,promotionId:f.crownId,playerId:f.crownPlayer,showId:"show-w11",
   expectedRevision:await f.rev(),requestId:randomUUID(),
   matches:[{slotId:"m-new-champ",payload:buildBookedMatchPayload({
    participants:[{personId:f.rivalA,contractId:"c-ace"},{personId:f.rivalB,contractId:"c-cole"}],
    matchType:"SINGLES",championshipId:f.worldTitle,scriptedWinner:f.rivalA,plannedFinish:"CLEAN_PIN",
   })}],
   runningOrder:["m-new-champ"],
  });
  await f.certifyShow("show-w11",11);
  const recrowned=await readChampionshipHistory(f.pool,f.worldId,f.crownPlayer,f.crownId,f.crownId,f.worldTitle,null);
  assert.equal(recrowned.reigns[0]!.holderId,f.rivalA);
  assert.equal(recrowned.reigns[0]!.isCurrent,true);
 }finally{await f.db.close();}
});

test("6b: Exhausting all 3 favour appearances while still champion vacates title at that rollover with FAVOUR_EXPIRED",{
 skip:!url?"No disposable PostgreSQL":false,
},async()=>{
 const f=await createFavourWorld("exhausted-dates");
 try{
  // Week 1: Omega wins World Championship (2 dates left)
  await f.createDraft("show-w1",1,4);
  await saveShowCardMatches(f.pool,{
   worldId:f.worldId,promotionId:f.crownId,playerId:f.crownPlayer,showId:"show-w1",
   expectedRevision:await f.rev(),requestId:randomUUID(),
   matches:[{slotId:"m-w1",payload:buildBookedMatchPayload({
    participants:[{personId:f.rivalA,contractId:"c-ace"},{personId:f.omega,contractId:f.omegaFavourContract}],
    matchType:"SINGLES",championshipId:f.worldTitle,scriptedWinner:f.omega,plannedFinish:"CLEAN_PIN",
   })}],
   runningOrder:["m-w1"],
  });
  await f.certifyShow("show-w1",1);
  assert.equal((await f.rolloverWeek(1)).vacated.length,0);

  // Week 2: Omega defends & retains (1 date left)
  await f.createDraft("show-w2",2,4);
  await saveShowCardMatches(f.pool,{
   worldId:f.worldId,promotionId:f.crownId,playerId:f.crownPlayer,showId:"show-w2",
   expectedRevision:await f.rev(),requestId:randomUUID(),
   matches:[{slotId:"m-w2",payload:buildBookedMatchPayload({
    participants:[{personId:f.omega,contractId:f.omegaFavourContract},{personId:f.rivalB,contractId:"c-cole"}],
    matchType:"SINGLES",championshipId:f.worldTitle,scriptedWinner:f.omega,plannedFinish:"CLEAN_PIN",
   })}],
   runningOrder:["m-w2"],
  });
  await f.certifyShow("show-w2",2);
  assert.equal((await f.rolloverWeek(2)).vacated.length,0);

  // Week 3: Omega defends & retains on his 3rd & final appearance (0 dates left!)
  await f.createDraft("show-w3",3,4);
  await saveShowCardMatches(f.pool,{
   worldId:f.worldId,promotionId:f.crownId,playerId:f.crownPlayer,showId:"show-w3",
   expectedRevision:await f.rev(),requestId:randomUUID(),
   matches:[{slotId:"m-w3",payload:buildBookedMatchPayload({
    participants:[{personId:f.omega,contractId:f.omegaFavourContract},{personId:f.rivalA,contractId:"c-ace"}],
    matchType:"SINGLES",championshipId:f.worldTitle,scriptedWinner:f.omega,plannedFinish:"CLEAN_PIN",
   })}],
   runningOrder:["m-w3"],
  });
  await f.certifyShow("show-w3",3);
  const r3=await f.rolloverWeek(3);
  assert.equal(r3.vacated.length,1,"Exhausted favour dates with no other contract must vacate title cleanly");
  assert.equal(r3.vacated[0]!.reason,"FAVOUR_EXPIRED");
  assert.equal(r3.news,1);

  // Both defences from Weeks 2 & 3 were preserved on the closed reign!
  const hist=await readChampionshipHistory(f.pool,f.worldId,f.crownPlayer,f.crownId,f.crownId,f.worldTitle,null);
  assert.equal(hist.reigns[0]!.holderId,f.omega);
  assert.equal(hist.reigns[0]!.defenses,2);
  assert.equal(hist.reigns[0]!.endReason,"FAVOUR_EXPIRED");
  assert.equal(hist.reigns[0]!.isCurrent,false);
 }finally{await f.db.close();}
});
