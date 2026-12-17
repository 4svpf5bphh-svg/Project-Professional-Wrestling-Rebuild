import {signCommercialDeal} from "../src/db/commercial-deals.js";
import {submitManualContractOffer,readContractCandidate} from "../src/db/manual-contract-offers.js";
import {marketWeeklyValue} from "../src/domain/contract-economics.js";
import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import type {OriginalGenesisSource} from "../src/domain/original-genesis-projection.js";
import {createHash,randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {type TransactionPool,withWorldTransaction} from "../src/db/transaction.js";
import {advancePreparation} from "../src/db/founding-preparation.js";
import {joinWorld} from "../src/db/membership-operations.js";
import {submitPromotionClaim} from "../src/db/promotion-commands.js";
import {setStaffContinuity} from "../src/db/staff-continuity.js";
import {importFoundingGenesis,importOriginalGenesis} from "../src/db/import-original-genesis.js";
import {originalGenesisFixture} from "./fixtures/original-genesis.js";
import {lockWorldWeek} from "../src/db/world-lock.js";
import {driveWorldResolution} from "../src/db/world-resolution-pipeline.js";
import {MeasuredQuerySession} from "../src/db/query-meter.js";
import {captureBalanceSnapshot} from "./fixtures/world-balance-snapshot.js";
import {createCertifiedOvernessRecorder} from "./fixtures/certified-overness-snapshot.js";
import {applyLivingWorldTierFixture} from "./fixtures/living-world-tier-genesis.js";
import {captureFoundationsInputs,captureFoundationsSeason} from "./fixtures/living-world-season-evidence.js";
import {captureRatingsInjurySeason} from "./fixtures/ratings-injury-season-evidence.js";
import {captureMpr1Season} from "./fixtures/mpr1-season-evidence.js";
import {captureMpr6BookingEvidence} from "./fixtures/mpr6-booking-evidence.js";
import {captureMpr8Year,captureIndustryReceipts} from "./fixtures/mpr8-annual-evidence.js";
import {captureMpr7Quarter} from "./fixtures/mpr7-commercial-evidence.js";
import {applyRecklessManagement} from "./fixtures/mpr8-management-policy.js";
import {authenticShowSeries} from "../src/domain/show-calendar.js";
import {premiumPolicy,projectYearEvents,type AnnualPremiumEvent} from "../src/domain/annual-premium-plan.js";
import type {StandingTier} from "../src/domain/annual-promotion-standing.js";
import {commercialOffers} from "../src/domain/commercial-offers.js";
const url=process.env.PPW_NEON_TEST_URL;
const normalSeed=process.env.PPW_BALANCE_SEED;

// An authentic multi-week World Lock replay, unlike separate financial
// scenarios: real AI books every card, original result simulation scores
// every match, and certification and rollover settle each company. No
// fabricated result, receipt, direct payroll fixture or live scheduler.
test("eight AI promotions sustain a genuine three-year certified World Lock and career market",{
 skip:!url?"Disposable PostgreSQL required":false,timeout:process.env.PPW_BALANCE_WEEKS==="260"?2400000:1200000,
},async t=>{
 const blockedFetch=t.mock.method(globalThis,"fetch",()=>{
  throw new Error("Certified balance simulations cannot call live providers");
 });
 const seed=normalSeed===undefined?null:Number(normalSeed);
 const weeks=Number(process.env.PPW_BALANCE_WEEKS??156),started=Date.now();
 assert.ok(seed===null||Number.isSafeInteger(seed)&&seed>=0);
 const mpr7=process.env.PPW_BALANCE_MPR7==="1";
 const policy=process.env.PPW_BALANCE_MPR8_POLICY;
 assert.ok(policy===undefined||mpr7&&seed===7241&&weeks===260&&["adaptive","reckless"].includes(policy),
  "The matched five-year replay uses the eight-company tier fixture and seed 7241");
 const mpr8Shock=process.env.PPW_BALANCE_MPR8_SHOCK==="1";
 assert.ok(seed===null?weeks===156:(mpr7?[13,52,65,156,260]:[13,52,156]).includes(weeks));
 const stockCompanies=Number(process.env.PPW_BALANCE_COMPANIES??8);
 assert.ok(stockCompanies===2||stockCompanies===8);
 const originalPath=process.env.PPW_BALANCE_GENESIS;
 const founding=process.env.PPW_BALANCE_FOUNDING==="1";
 if(founding)assert.ok(originalPath&&weeks===52,"Founding comparison requires the reviewed Genesis and one complete year");
 const foundations=process.env.PPW_BALANCE_FOUNDATIONS;
 const mpr1Mature=process.env.PPW_BALANCE_MPR1_MATURE==="1";
 const ratingsInjury=process.env.PPW_BALANCE_RATINGS_INJURY==="1";
 assert.ok(!ratingsInjury||foundations==="tiers","Rating and injury evidence uses the matched tier fixture");
 assert.ok(foundations===undefined||
  (["stock","tiers"].includes(foundations)&&seed!==null&&(weeks===52||mpr7)&&stockCompanies===8&&!originalPath),
  "Foundations evidence requires a named synthetic eight-company run");
 assert.ok(!mpr7||foundations==="tiers","MPR7 comparison requires the matched tier fixture");
 assert.ok(!mpr8Shock||mpr7&&weeks===52,"The star and television loss probe uses a named 52-week tier fixture");
 const original=originalPath?JSON.parse(await readFile(originalPath,"utf8")) as OriginalGenesisSource:null;
 if(original){
  assert.equal(original.world.seed,seed,"Match the original-main export seed");
  assert.ok(original.ruleset.injuryRateMultiplier>0);
  assert.ok(original.promotions.every(p=>p.lifecycle==="ACTIVE"&&p.controllerType==="AI"));
 }
 assert.ok(!mpr1Mature||original&&weeks===13,
  "The MPR1 mature probe uses thirteen weeks of authentic original Genesis identities");
 const calendarOffset=mpr1Mature?35:0;
 // Some match and booking tie-breaks incorporate World identity.
 const world=original?.world.id??
  (seed===null?"phase17-three-year-"+randomUUID():"milestone5-balance-"+seed);
 const db=postgresPool(url!,4);
 const recordOverness=process.env.PPW_BALANCE_OVERNESS==="1"?
  createCertifiedOvernessRecorder(db.pool,world):undefined;
 let ownsWorld=false;
 const profileQueries=process.env.PPW_BALANCE_SQL_PROFILE==="1";
 const activeMeter:{session?:MeasuredQuerySession;writes:number;profile:Map<string,{
  count:number;milliseconds:number;statement:string;
 }>}= {writes:0,profile:new Map()};
 const pool:TransactionPool={async connect(){
  const connection=await db.pool.connect();
  return {
   release:()=>connection.release(),
   query<T extends Record<string,unknown>>(sql:string,params:readonly unknown[]){
    const meter=activeMeter.session;
    if(!meter)return connection.query<T>(sql,params);
    if(/\b(?:INSERT INTO|UPDATE|DELETE FROM)\s+ppw_\w+\b/i.test(sql))activeMeter.writes++;
    if(!profileQueries)return meter.execute(()=>connection.query<T>(sql,params));
    const source=sql.trim().replace(/\s+/g," ");
    const key=createHash("sha256").update(source).digest("hex").slice(0,16);
    const sample=activeMeter.profile.get(key)??{count:0,milliseconds:0,statement:source.slice(0,140)};
    activeMeter.profile.set(key,sample);
    const started=performance.now();
    return meter.execute(()=>connection.query<T>(sql,params)).finally(()=>{
     sample.count++;
     sample.milliseconds+=performance.now()-started;
    });
   },
  };
 }};
 // stderr is streamed even if node:test aborts without flushing console.log.
 const diagnostic=(event:string,detail:Record<string,number|string>={})=>
  process.stderr.write("[three-year world] "+JSON.stringify({
   event,elapsedSeconds:Math.round((Date.now()-started)/1000),...detail
  })+"\n");
 const mutations=async()=>withWorldTransaction(db.pool,async tx=>{
  await tx.query("SELECT pg_stat_force_next_flush()",[]);
  await tx.query("SELECT pg_stat_clear_snapshot()",[]);
  const [stats]=await tx.query<{inserted:number;updated:number;deleted:number}>(`
   SELECT coalesce(sum(n_tup_ins),0)::int AS inserted,
    coalesce(sum(n_tup_upd),0)::int AS updated,coalesce(sum(n_tup_del),0)::int AS deleted
   FROM pg_stat_user_tables`,[]);
  return stats!;
 });
 const initialCpu=process.cpuUsage();
 const snapshots:Array<{week:number;shows:number;completed:number;
  certified:number;matches:number;cash:string;weeklyLedger:number}>=[];
 try{
  diagnostic("seeding genesis");
  const fixture=original??originalGenesisFixture(world);
  const foundingPair=["promotion-009","promotion-010"] as const;
  if(!original&&seed!==null){
   fixture.world.seed=seed;
   if(stockCompanies===2){
    const allowed=new Set(fixture.promotions.slice(0,2).map(p=>p.id));
    fixture.promotions=fixture.promotions.filter(p=>allowed.has(p.id));
    fixture.contracts=fixture.contracts.filter(c=>allowed.has(c.promotionId));
    fixture.promotionStandings=fixture.promotionStandings?.filter(p=>allowed.has(p.promotionId));
    fixture.promotionMarketStates=fixture.promotionMarketStates.filter(m=>allowed.has(m.promotionId));
   }
   fixture.people.forEach((person,index)=>{
    const age={PROSPECT:20,PRIME:28,VETERAN:38,SPECIAL_ATTRACTION:45}[person.careerStage];
    person.biologicalAge=age+index%7;
    person.careerExperience=person.biologicalAge-18;
    person.developmentAptitude=30+index%61;
   });
  }
  if(foundations==="tiers")applyLivingWorldTierFixture(fixture);
  const financeFixture=founding?(await import("../scripts/preview-founding-genesis.mjs"))
   .deriveFoundingGenesis(fixture,foundingPair).source:fixture;
  if(founding){
   const pair=foundingPair;
   await importFoundingGenesis(db.pool,fixture,pair,"CREATE_FRESH_FOUNDING_WORLD");
   ownsWorld=true;
   const revision=async()=>withWorldTransaction(db.pool,async tx=>Number((await tx.query(
    "SELECT revision FROM ppw_worlds WHERE world_id=$1",[world]))[0]!.revision));
   const command=async(promotionId:string)=>({worldId:world,promotionId,playerId:"annual:"+promotionId,
    requestId:randomUUID(),expectedRevision:await revision()});
   for(const promotionId of pair){
    assert.equal((await joinWorld(db.pool,await command(promotionId))).status,"APPLIED");
    assert.equal((await submitPromotionClaim(db.pool,await command(promotionId))).status,"APPLIED");
   }
   const prospects=await withWorldTransaction(db.pool,tx=>tx.query<{person_id:string}>(`
    SELECT p.person_id FROM ppw_people p WHERE p.world_id=$1 AND p.status='ACTIVE' AND p.booking_division='MEN'
     AND NOT p.manager_only AND p.popularity BETWEEN 48 AND 66 AND NOT EXISTS(
      SELECT FROM ppw_contracts c WHERE c.world_id=p.world_id AND c.person_id=p.person_id AND c.status='SIGNED')
    ORDER BY p.match_craft DESC,p.person_id LIMIT 8`,[world]));
   assert.equal(prospects.length,8);
   for(const [i,prospect] of prospects.entries()){
    const promotionId=pair[Math.floor(i/4)]!;
    const {person}=await withWorldTransaction(db.pool,tx=>readContractCandidate(tx,world,prospect.person_id));
    const price=marketWeeklyValue(person);
    const bid=await submitManualContractOffer(db.pool,{...await command(promotionId),personId:prospect.person_id,
     terms:{family:"LIMITED_NON_EXCLUSIVE",roleExpectation:"MID_CARD",creativeControl:"NONE",startWeekIndex:0,
      termWeeks:52,dateEntitlement:26,weeklyGuarantee:Math.round(price*.6),appearanceFee:Math.round(price),
      signingBonus:Math.round(price)}});
    assert.equal(bid.status,"APPLIED");
   }
   for(const [i,promotionId] of pair.entries()){
    for(const codes of [["BROADCAST_STABLE","BROADCAST_GROWTH"],["SPONSOR_LOCAL","SPONSOR_GEAR"]])
     assert.equal((await signCommercialDeal(db.pool,{...await command(promotionId),offerCode:codes[i]!})).status,"APPLIED");
   }
   assert.equal((await advancePreparation(db.pool,world,1,await revision())).status,"APPLIED");
   for(const promotionId of pair)assert.equal((await setStaffContinuity(db.pool,{
    ...await command(promotionId),aiHeadBooker:true,allowUnfinishedFallback:false,
   })).status,"APPLIED");
   const opening=await withWorldTransaction(db.pool,tx=>tx.query(`
    SELECT p.promotion_id,p.cash::text,p.weekly_media_income::text,p.weekly_sponsor_income::text,
     ARRAY(SELECT offer_code FROM ppw_commercial_deals d WHERE d.world_id=p.world_id AND d.promotion_id=p.promotion_id
      AND d.start_week_index=0 ORDER BY kind) AS opening_partners
    FROM ppw_promotions p WHERE p.world_id=$1 ORDER BY p.promotion_id`,[world]));
   console.log("Founding opening accounts",JSON.stringify(opening));
  }else{
   await importOriginalGenesis(db.pool,fixture);
   ownsWorld=true;
  }
  if(mpr1Mature)await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_worlds SET week=$2+1 WHERE world_id=$1",[world,calendarOffset]);
   await tx.query(`UPDATE ppw_contracts SET expires_week_index=expires_week_index+$2
    WHERE world_id=$1 AND status='SIGNED'`,[world,calendarOffset]);
   await tx.query(`
    WITH stars AS (
     SELECT c.person_id,row_number() OVER (PARTITION BY c.promotion_id
      ORDER BY p.match_craft+p.in_ring_quality DESC,p.person_id) AS rank
     FROM ppw_contracts c JOIN ppw_people p USING(world_id,person_id)
     WHERE c.world_id=$1 AND c.status='SIGNED' AND NOT p.manager_only
    )
    UPDATE ppw_people p
    SET popularity=greatest(popularity,96),recognition=greatest(recognition,96),
     momentum=greatest(momentum,96),overness=greatest(coalesce(overness,0),96),
     in_ring_quality=greatest(in_ring_quality,94),match_craft=greatest(match_craft,94)
    FROM stars WHERE p.world_id=$1 AND p.person_id=stars.person_id AND stars.rank<=4
   `,[world]);
  });
  diagnostic("genesis seeded");
  const population=await withWorldTransaction(db.pool,tx=>tx.query<{
   talent:number;free_agents:number
  }>(["SELECT count(*)::integer AS talent,",
     "count(*) FILTER(WHERE NOT EXISTS(SELECT 1 FROM ppw_contracts c",
     "WHERE c.world_id=p.world_id AND c.person_id=p.person_id",
     "AND c.status='SIGNED'))::integer AS free_agents",
     "FROM ppw_people p WHERE p.world_id=$1"].join(" "),[world]));
  if(!original)assert.deepEqual(population,[{talent:643,free_agents:643-fixture.contracts.length}],
   "Real Genesis depth matters; an all-contracted synthetic market cannot recruit");
  // Use the real company identities; the named premium calendar
  // belongs to WWE and AEW, not to anonymous Genesis fixture labels.
  if(!original)await withWorldTransaction(db.pool,async tx=>{
   await tx.query(["UPDATE ppw_promotions SET name=CASE",
    "WHEN promotion_id='promotion-0' THEN 'WWE'",
    "WHEN promotion_id='promotion-1' THEN 'AEW' ELSE name END",
    "WHERE world_id=$1"].join(" "),[world]);
   if(seed===null)await tx.query("UPDATE ppw_worlds SET injury_rate_multiplier=0 WHERE world_id=$1",
    [world]);
  });
  const lostStar=mpr8Shock?await withWorldTransaction(db.pool,async tx=>{
   const [star]=await tx.query<{person_id:string;contract_id:string}>(`
    SELECT c.person_id,c.contract_id FROM ppw_contracts c JOIN ppw_people p USING(world_id,person_id)
    WHERE c.world_id=$1 AND c.promotion_id='promotion-2' AND c.status='SIGNED'
     AND c.role_expectation='MAIN_EVENT' AND NOT p.manager_only
    ORDER BY p.recognition+p.popularity DESC,c.person_id LIMIT 1`,[world]);
   assert.ok(star,"The disrupted promotion must have an established star to lose");
   await tx.query("UPDATE ppw_contracts SET status='TERMINATED' WHERE world_id=$1 AND contract_id=$2",[world,star.contract_id]);
   await tx.query("UPDATE ppw_people SET status='RETIRED' WHERE world_id=$1 AND person_id=$2",[world,star.person_id]);
   await tx.query(`UPDATE ppw_promotions SET weekly_media_income=0,media_reach=30
    WHERE world_id=$1 AND promotion_id='promotion-2'`,[world]);
   console.log("MPR8 shock opening",JSON.stringify({lostPerson:star.person_id,promotion:"promotion-2",
    lostWeeklyMedia:80_000,previousReach:60,openingReach:30,incumbent:"promotion-0"}));
   return star.person_id;
  }):null;
  if(seed!==null)console.log("Balance snapshot",JSON.stringify(
   await captureBalanceSnapshot(db.pool,world,0)));
  if(foundations)console.log("Foundations inputs",JSON.stringify(captureFoundationsInputs(fixture)));
  if(mpr7)console.log("MPR7 quarter",JSON.stringify(await captureMpr7Quarter(db.pool,fixture,0)));
  await recordOverness?.(0);
  const initialMutations=mpr7?await mutations():null;
  const management:NonNullable<Awaited<ReturnType<typeof applyRecklessManagement>>>[]=[];
  const weeklyEconomics:unknown[]=[];
  for(let week=1;week<=weeks;week++){
   const calendarYear=Math.floor((week-1+calendarOffset)/52)+1;
   const calendarWeek=(week-1+calendarOffset)%52+1;
   const weekStart=Date.now();
   if(week===1||week%8===0)diagnostic("week started",{week});
   const state=await withWorldTransaction(db.pool,tx=>tx.query<{
    year:number;week:number;phase:string;revision:string;active:number
   }>("SELECT year,week,phase,revision::text,(SELECT count(*)::integer FROM ppw_promotions WHERE world_id=$1 AND lifecycle='ACTIVE') AS active FROM ppw_worlds WHERE world_id=$1",[world]));
   assert.equal(state[0]?.year,calendarYear);
   assert.equal(state[0]?.week,calendarWeek);
   assert.equal(state[0]?.phase,"OPEN");
   await withWorldTransaction(db.pool,tx=>tx.query(
    "UPDATE ppw_worlds SET next_lock_at=clock_timestamp()-interval '1 second' WHERE world_id=$1",
    [world]));
   diagnostic("lock-request",{week});
   if(seed!==null&&[1,13,52,65,104,156,260].includes(week)){
    activeMeter.session=new MeasuredQuerySession("certified-week");
    activeMeter.writes=0;
   }
   const locked=await lockWorldWeek(pool,{
    worldId:world,requestId:"phase13-lock-"+week,
    expectedRevision:Number(state[0]!.revision)});
   assert.equal(locked.status,"APPLIED","Week "+week+" must lock authoritatively");
   diagnostic("lock-applied",{week});
   const trace:string[]=[];
   let published=false;
   if(policy==="reckless"&&week>52&&week<=156){
    for(let stage=0;stage<6;stage++){
     const run=await driveWorldResolution(pool,{
      worldId:world,resolutionId:"phase13-resolution",maxStages:1,manualRecovery:true,
     });
     assert.equal(run.status,"LIMIT_REACHED");
     trace.push(...run.steps.map(step=>step.action));
     if(run.steps[0]?.action==="GENERATE_STAFF_AND_AI_CARDS")break;
    }
    assert.ok(trace.includes("GENERATE_STAFF_AND_AI_CARDS"));
    const acted=await applyRecklessManagement(db.pool,world,calendarYear,calendarWeek);
    if(acted)management.push(acted);
   }
   for(let attempt=0;attempt<4;attempt++){
    diagnostic("resolution-request",{week,attempt});
    const run=await driveWorldResolution(pool,{
     worldId:world,resolutionId:"phase13-resolution",maxStages:16,
     manualRecovery:true,
    });
    trace.push(...run.steps.map(s=>s.action));
    diagnostic("resolution-status",{week,status:run.status});
    if(run.status==="PUBLISHED"){published=true;break;}
    if(run.status==="BLOCKED"){
     const unfilled=await withWorldTransaction(db.pool,tx=>tx.query(
      "SELECT payload->'unfilled' AS unfilled FROM ppw_ledger_events "+
      "WHERE world_id=$1 AND year=$2 AND week=$3 AND event_type='STAFF_FALLBACK_CARDS_CREATED'",
      [world,calendarYear,calendarWeek]));
     diagnostic("blocked booking", {week,unfilled:JSON.stringify(unfilled)});
    }
    assert.equal(run.status,"LIMIT_REACHED",
     "Unexpected blocker in real Week "+week+": "+JSON.stringify(run));
   }
   if(activeMeter.session){
    console.log("Balance SQL",JSON.stringify({seed,week,...activeMeter.session.sample(),
     writeStatements:activeMeter.writes}));
    if(profileQueries){
     const statements=[...activeMeter.profile].map(([key,sample])=>({key,...sample,milliseconds:Math.round(sample.milliseconds*10)/10}));
     console.log("Balance SQL profile",JSON.stringify({seed,week,statements}));
     activeMeter.profile.clear();
    }
    delete activeMeter.session;
   }
   if(seed!==null&&week%13===0)console.log("Balance snapshot",JSON.stringify(
    await captureBalanceSnapshot(db.pool,world,week)));
   assert.equal(published,true,"World did not publish Week "+week+": "+trace.join(", "));
   if(mpr7&&week%13===0)console.log("MPR7 quarter",JSON.stringify(
    await captureMpr7Quarter(db.pool,fixture,week)));
   if(mpr7&&week%52===0)console.log("MPR8 annual",JSON.stringify(
    await captureMpr8Year(db.pool,world,week/52)));
   await recordOverness?.(week);
   for(const step of ["ASSESS_CONTINUITY","FINALIZE_PREPARED_SHOWS","BEGIN_RESOLUTION",
    "GENERATE_STAFF_AND_AI_CARDS",
    "CLEAR_RESOURCES",
    "CERTIFY_WEEK","PUBLISH_WEEK"])
    assert.ok(trace.includes(step),"Week "+week+" skipped "+step);
   const facts=await withWorldTransaction(db.pool,tx=>tx.query<{
    shows:number;completed:number;certified:number;booked:number;
    matches:number;cash:string;weekly_ledger:number;payroll:number;accounts:unknown
   }>([
    "SELECT",
    "(SELECT count(*)::integer FROM ppw_booking_drafts d",
    "WHERE d.world_id=$1 AND d.year=$3 AND d.week=$2 AND d.status='SUBMITTED') AS shows,",
    "(SELECT count(*)::integer FROM ppw_completed_shows s",
    "WHERE s.world_id=$1 AND s.year=$3 AND s.week=$2) AS completed,",
    "(SELECT certified_promotions FROM ppw_week_resolution_seals s",
    "WHERE s.world_id=$1 AND s.year=$3 AND s.week=$2) AS certified,",
    "(SELECT count(DISTINCT d.promotion_id)::integer FROM ppw_booking_drafts d",
    "WHERE d.world_id=$1 AND d.year=$3 AND d.week=$2 AND d.status='SUBMITTED') AS booked,",
    "(SELECT count(*)::integer FROM ppw_completed_show_matches m",
    "JOIN ppw_completed_shows s ON s.world_id=m.world_id AND s.show_id=m.show_id",
    "WHERE s.world_id=$1 AND s.year=$3 AND s.week=$2) AS matches,",
    "(SELECT sum(cash)::text FROM ppw_promotions WHERE world_id=$1) AS cash,",
    "(SELECT jsonb_agg(jsonb_build_array(promotion_id,cash,financial_distress,tier) ORDER BY promotion_id)",
    " FROM ppw_promotions WHERE world_id=$1) AS accounts,",
    "(SELECT count(*)::integer FROM ppw_ledger_events e",
    "WHERE e.world_id=$1 AND e.year=$3 AND e.week=$2",
    "AND e.event_type='WORLD_WEEK_COMPLETED') AS weekly_ledger,",
    "(SELECT count(*)::integer FROM ppw_ledger_events e",
    "WHERE e.world_id=$1 AND e.year=$3 AND e.week=$2",
    "AND e.event_type='CONTRACT_GUARANTEE_PAID') AS payroll"
   ].join(" "),[world,calendarWeek,calendarYear]));
   assert.equal(facts.length,1);
   const f=facts[0]!;
   if(mpr7)weeklyEconomics.push({week,accounts:f.accounts});
   assert.ok(f.booked<=f.certified,"Each booked company must be in the seal");
   assert.equal(f.certified,state[0]!.active,"All companies must be certified once");
   assert.equal(f.completed,f.shows,"Every submitted card must have real results");
   assert.ok(f.matches>=f.completed,"Each completed event has at least one real match");
   if(f.shows>0){
    for(const step of ["PREPARE_AI_AND_STAFF_COMMERCE","RESOLVE_LEGACY_SHOWS","RESOLVE_DETAILED_SHOWS"])
     assert.ok(trace.includes(step),"Week "+week+" skipped "+step);
   }
   assert.equal(f.weekly_ledger,1,"World should publish only once per week");
   if(original||foundations==="tiers")assert.ok(f.payroll>0&&f.payroll<=f.certified,
    "A varied fixture may include promotions without direct payroll");
   else assert.equal(f.payroll,stockCompanies,"Every company pays its actual weekly contracts");
   if(week===1||week%8===0)diagnostic("week certified",{
    week,matches:f.matches,completed:f.completed,certified:f.certified
   });
   snapshots.push({week,shows:f.shows,completed:f.completed,
    certified:f.certified,matches:f.matches,cash:f.cash,
    weeklyLedger:f.weekly_ledger});
   if(week===1||week%4===0||week===weeks)
    console.log("World-year verification progress",JSON.stringify({
     week,of:weeks,elapsedSeconds:Math.round((Date.now()-started)/1000),
     lastWeekSeconds:Math.round((Date.now()-weekStart)/1000),
     bookedShows:f.shows,certifiedPromotions:f.certified,matches:f.matches
    }));
   const retry=await driveWorldResolution(db.pool,{
    worldId:world,resolutionId:"phase13-resolution",maxStages:2,
    manualRecovery:true,
   });
   assert.equal(retry.status,"BLOCKED","Publishing cannot replay");
   const clock=await withWorldTransaction(db.pool,tx=>tx.query<{
    year:number;week:number;phase:string
   }>("SELECT year,week,phase FROM ppw_worlds WHERE world_id=$1",[world]));
   assert.deepEqual(clock,[{
    year:Math.floor((week+calendarOffset)/52)+1,week:(week+calendarOffset)%52+1,phase:"OPEN"
   }]);
  }
  diagnostic("all weeks certified",{weeks});
  const curveballs=await withWorldTransaction(db.pool,tx=>tx.query<{
   kind:string;status:string;total:number;minimum_interval:number|null;
  }>(`
   WITH intervals AS (
    SELECT kind,status,opened_week_index-lag(opened_week_index) OVER (
     PARTITION BY promotion_id ORDER BY opened_week_index
    ) AS interval
    FROM ppw_backstage_curveballs WHERE world_id=$1
   )
   SELECT kind,status,count(*)::integer AS total,min(interval)::integer AS minimum_interval
   FROM intervals GROUP BY kind,status ORDER BY kind,status`,[world]));
  assert.ok(curveballs.every(row=>row.minimum_interval===null||row.minimum_interval>=6),
   "A promotion must have at least six weeks between certified curveballs");
  const [credits]=await withWorldTransaction(db.pool,tx=>tx.query<{count:number;amount:number}>(`
   SELECT count(*)::integer AS count,coalesce(sum((payload->>'amount')::integer),0)::integer AS amount
   FROM ppw_ledger_events WHERE world_id=$1 AND event_type='COMMERCIAL_PERFORMANCE_BONUS'
    AND payload ? 'curveballId'`,[world]));
  console.log("Phase 2 curveballs",JSON.stringify({curveballs,credits}));
  if(foundations&&weeks===52){
   const season=await captureFoundationsSeason(db.pool,world,fixture);
   if(foundations==="tiers")console.log("MPR6 certified booking",JSON.stringify(await captureMpr6BookingEvidence(db.pool,world)));
   console.log("Foundations season",JSON.stringify(season));
   assert.ok(season.finance.every(row=>row.unreconciled_events===0&&row.cash_residual===0),
    "Certified event costs and recorded cash movements must reconcile");
   assert.deepEqual(season.receipts,{event_merchandise_errors:0,remote_receipt_errors:0,curveball_receipt_errors:0},
    "Commercial choices, live shares and remote sales must reconcile once");
   assert.ok(season.managers.some(row=>row.helped>0),
    "At least one AI promotion uses a suitable managed scene in this named fixture");
   console.log("Foundations provider requests",blockedFetch.mock.callCount());
   if(ratingsInjury)console.log("Ratings and injury season",JSON.stringify(
    await captureRatingsInjurySeason(db.pool,world)));
  }
  if(mpr7){
   if(profileQueries)console.log("MPR8 industry",JSON.stringify(await captureIndustryReceipts(db.pool,world,weeks)));
   console.log("MPR8 weekly accounts",JSON.stringify({seed,policy:policy??"adaptive",weeklyEconomics,management}));
   if(policy==="reckless")assert.ok(management.some(action=>action.road)&&management.length>=26);
   assert.equal(blockedFetch.mock.callCount(),0,"No provider requests during commercial replay");
   if(profileQueries&&weeks===13)console.log("MPR8 short probe",JSON.stringify(await captureMpr8Year(db.pool,world,1)));
   console.log("MPR7 booking",JSON.stringify(await captureMpr6BookingEvidence(db.pool,world,true)));
   const final=await mutations();
   console.log("MPR7 workload",JSON.stringify({seed,weeks,providerRequests:blockedFetch.mock.callCount(),
    cpu:process.cpuUsage(initialCpu),mutations:{inserted:final.inserted-initialMutations!.inserted,
     updated:final.updated-initialMutations!.updated,deleted:final.deleted-initialMutations!.deleted}}));
  }
  if(lostStar){
   const recovery=await withWorldTransaction(db.pool,tx=>tx.query<{
    promotion_id:string;cash:number;debt:number;shows:number;tier:string;current_network:string|null;
    active_contracts:number;networks_signed:number;weekly_media:number;media_reach:number;
    recent_count:number;recent_crowd:number;pulse_holder:string|null;
   }>(`
    SELECT p.promotion_id,p.cash::float8,p.debt::float8,p.financial_distress,p.tier,p.media_reach,
     p.weekly_media_income::float8 AS weekly_media,recent.crowd AS recent_crowd,recent.shows AS recent_count,
     (SELECT d.promotion_id FROM ppw_commercial_deals d WHERE d.world_id=p.world_id
      AND d.offer_code='BROADCAST_PULSE_STREAM' AND d.status='ACTIVE') AS pulse_holder,
     (SELECT count(*)::int FROM ppw_completed_shows s WHERE (s.world_id,s.promotion_id)=(p.world_id,p.promotion_id)) AS shows,
     (SELECT count(*)::int FROM ppw_contracts c WHERE (c.world_id,c.promotion_id)=(p.world_id,p.promotion_id)
      AND c.status='SIGNED') AS active_contracts,
     (SELECT count(*)::int FROM ppw_commercial_deals d WHERE (d.world_id,d.promotion_id)=(p.world_id,p.promotion_id)
      AND d.kind='BROADCAST') AS networks_signed,
     (SELECT offer_code FROM ppw_commercial_deals d WHERE (d.world_id,d.promotion_id)=(p.world_id,p.promotion_id)
      AND d.kind='BROADCAST' AND d.status='ACTIVE') AS current_network
    FROM ppw_promotions p CROSS JOIN LATERAL (
     SELECT count(*)::int AS shows,avg(crowd_response)::float8 AS crowd FROM (
      SELECT s.crowd_response FROM ppw_completed_shows s
      WHERE (s.world_id,s.promotion_id)=(p.world_id,p.promotion_id)
      ORDER BY s.year DESC,s.week DESC,s.show_id DESC LIMIT 12
     ) last_shows
    ) recent WHERE p.world_id=$1 AND p.promotion_id IN ('promotion-0','promotion-2')
    ORDER BY p.promotion_id`,[world]));
   const [incumbent,disrupted]=recovery;
   console.log("MPR8 shock recovery",JSON.stringify(recovery));
   assert.ok(incumbent&&disrupted&&disrupted.shows>=26&&disrupted.active_contracts>=10,
    "A disrupted competitor should maintain a viable certified schedule and working roster");
   if(disrupted.networks_signed===0){
    const market=commercialOffers({tier:disrupted.tier,mediaReach:disrupted.media_reach,
     weeklyMediaIncome:disrupted.weekly_media,weeklySponsorIncome:null,completedShows:disrupted.recent_count,
     averageCrowd:disrupted.recent_crowd});
    assert.equal(market.find(offer=>offer.kind==="BROADCAST")?.code,"BROADCAST_PULSE_STREAM");
    assert.ok(disrupted.pulse_holder&&disrupted.pulse_holder!==disrupted.promotion_id,
     "An eligible challenger can be denied a network slot held by a rival");
   }
   assert.ok(incumbent.cash>disrupted.cash,"Recovery must preserve the strong incumbent's advantage");
  }
  if(founding){
   const season=await captureFoundationsSeason(db.pool,world,financeFixture);
   console.log("Founding matched annual finance",JSON.stringify(season.finance));
   console.log("Founding matched annual booking",JSON.stringify(await captureMpr6BookingEvidence(db.pool,world)));
   assert.ok(season.finance.every(row=>row.unreconciled_events===0&&row.cash_residual===0));
   assert.equal(blockedFetch.mock.callCount(),0);
  }
  if(process.env.PPW_BALANCE_MPR1==="1"){
   console.log("MPR1 season",JSON.stringify(await captureMpr1Season(db.pool,world)));
   if(original)console.log("Ratings and injury season",JSON.stringify(
    await captureRatingsInjurySeason(db.pool,world)));
  }
  assert.equal(snapshots.length,weeks);
  assert.notEqual(snapshots[weeks-1]!.cash,snapshots[0]!.cash);
  if(weeks>=52){
   const [renewal]=await withWorldTransaction(db.pool,tx=>tx.query<{
    target:number|null;active:number;active_legends:number;retired:number;generated:number;generated_women:number;
    generated_men:number;intake_seasons:number;breakthroughs:number;mean_craft:number;
   }>(`
    SELECT w.talent_population_target AS target,
     count(*) FILTER(WHERE p.status<>'RETIRED')::integer AS active,
     count(*) FILTER(WHERE p.status<>'RETIRED' AND p.person_id LIKE 'legend:%')::integer AS active_legends,
     count(*) FILTER(WHERE p.status='RETIRED')::integer AS retired,
     count(*) FILTER(WHERE p.generated_talent)::integer AS generated,
     count(*) FILTER(WHERE p.generated_talent AND p.booking_division='WOMEN')::integer AS generated_women,
     count(*) FILTER(WHERE p.generated_talent AND p.booking_division='MEN')::integer AS generated_men,
     count(DISTINCT p.debut_week_index/52) FILTER(WHERE p.generated_talent
      AND p.debut_week_index>=0)::integer AS intake_seasons,
     round(avg(p.match_craft)::numeric,2)::float8 AS mean_craft,
     (SELECT count(*)::integer FROM ppw_ledger_events e WHERE e.world_id=w.world_id
      AND e.event_type='CAREER_BREAKTHROUGH') AS breakthroughs
    FROM ppw_worlds w JOIN ppw_people p USING(world_id)
    WHERE w.world_id=$1 GROUP BY w.world_id`,[world]));
   console.log("Milestone 11 talent renewal",JSON.stringify(renewal));
   if(!original){
    assert.ok(renewal?.target);
    assert.ok(renewal.active-renewal.active_legends<=renewal.target+8,
     "The regular career population must stay within the seasonal intake reserve");
    assert.ok(renewal.generated_women>0&&renewal.generated_men>0,"Both divisions gain fresh prospects");
    assert.ok(renewal.intake_seasons>=Math.floor(weeks/52),"First seasons must renew even before vacancies");
   }
   console.log("Milestone 11 career distribution",JSON.stringify(await captureBalanceSnapshot(db.pool,world,weeks)));
  }
  if(original&&weeks===52){
   const season=await captureFoundationsSeason(db.pool,world,financeFixture);
   const calendar=await withWorldTransaction(db.pool,tx=>tx.query<{
    promotion_id:string;regular:number;premium:number;editions:[number,string,string][];
    next_season:AnnualPremiumEvent[]|null;
   }>(`
    SELECT c.promotion_id,
     count(*) FILTER(WHERE d.booking_class='REGULAR')::integer AS regular,
     count(*) FILTER(WHERE d.booking_class='PREMIUM')::integer AS premium,
     coalesce(jsonb_agg(jsonb_build_array(c.week,d.show_name,d.show_series_id)
      ORDER BY c.week) FILTER(WHERE d.booking_class='PREMIUM'),'[]') AS editions,
     (SELECT events FROM ppw_annual_premium_plans plan
      WHERE (plan.world_id,plan.promotion_id,plan.year)=(c.world_id,c.promotion_id,2)) AS next_season
    FROM ppw_completed_shows c JOIN ppw_booking_drafts d
     ON (d.world_id,d.draft_id)=(c.world_id,c.show_id)
    WHERE c.world_id=$1 AND c.year=1 GROUP BY c.world_id,c.promotion_id ORDER BY c.promotion_id
   `,[world]));
   assert.ok(season.finance.every(row=>row.unreconciled_events===0&&row.cash_residual===0),
    "Authentic annual show accounts and cash reconcile to the ledger");
   assert.equal(blockedFetch.mock.callCount(),0);
   for(const row of calendar){
    if(founding&&["promotion-009","promotion-010"].includes(row.promotion_id)){
     assert.equal(row.regular,26,"The founders retain their certified fortnightly schedule");
     assert.equal(row.next_season,null,"The AI planner does not write a human company’s next season");
     continue;
    }
    const promotion=fixture.promotions.find(p=>p.id===row.promotion_id)!;
    const series=authenticShowSeries(promotion.id,promotion.name,promotion.eventCadenceWeeks,
     fixture.ruleset.majorEventIntervalWeeks)!;
    const planned=projectYearEvents(series,1).map(e=>[e.week,e.seriesId]);
    assert.deepEqual(row.editions.map(([week,,id])=>[week,id]),planned,
     promotion.name+" must certify its distinct year-one PPVs on the correct weeks");
    assert.equal(new Set(row.editions.map(([,name])=>name)).size,row.premium);
    assert.ok(row.next_season,"The real World rollover must commit the next AI season");
    const closing=season.finance.find(p=>p.promotion_id===row.promotion_id)! as {tier?:StandingTier};
    assert.ok(closing.tier&&row.next_season.length<=premiumPolicy(closing.tier).maximum,
     "Year Two AI commitment must fit the settled tier");
   }
   console.log("MPR10.1 authentic annual",JSON.stringify({finance:season.finance,
    receipts:season.receipts,calendar,providerRequests:blockedFetch.mock.callCount()}));
  }
  if(original&&seed===131225&&weeks===13)console.log("MPR82 evidence",JSON.stringify(
   await (await import("./fixtures/mpr82-evidence.js")).captureAuthenticity(db.pool,original)));
  if(original||foundations==="tiers"||weeks<52)return;
  const ppvs=await withWorldTransaction(db.pool,tx=>tx.query<{
   promotion_id:string;name:string|null;week:number;series:string;finish:string;eliminations:number|null
  }>(["SELECT d.promotion_id,d.show_name AS name,d.week,d.show_series_id AS series,",
     "headline.actual_finish AS finish,headline.eliminations FROM ppw_booking_drafts d",
     "LEFT JOIN LATERAL (SELECT m.actual_finish,jsonb_array_length(v.evidence_json->'resolution'->'completedEliminationOrder') AS eliminations",
     "FROM ppw_completed_show_matches m JOIN ppw_completed_match_evidence v USING(world_id,show_id,match_id)",
     "WHERE m.world_id=d.world_id AND m.show_id=d.draft_id ORDER BY m.position DESC LIMIT 1) headline ON true",
     "WHERE world_id=$1 AND year=1 AND week<=52",
     "AND booking_class='PREMIUM' AND status='SUBMITTED'",
     "ORDER BY promotion_id,week"].join(" "),[world]));
  // Verify the original scheduled identity AND the replacement actually certified.
  const chamber=ppvs.find(p=>p.series==="calendar-default-ppv-elimination-chamber"&&p.week===9);
  assert.equal(chamber?.name,"Four-way elimination special · Chamber unavailable");
  assert.equal(chamber?.eliminations,3);
  const rumble=ppvs.find(p=>p.series==="calendar-default-ppv-royal-rumble"&&p.week===5);
  assert.equal(rumble?.finish,"OVER_THE_TOP_ROPE");
  assert.ok((rumble?.eliminations??0)>=5);
  assert.equal(ppvs.find(p=>p.series==="calendar-default-ppv-money-in-the-bank"&&p.week===41)?.finish,"RETRIEVAL");
  for(const expected of ["Royal Rumble","Revolution","WrestleMania","Backlash","Double or Nothing","Night of Champions","Forbidden Door","SummerSlam","Money in the Bank","Survivor Series","All In","All Out","Full Gear","Worlds End"])
   assert.ok(ppvs.some(p=>p.name===expected),
    "Actual WWE/AEW named premium event missing from its scheduled week: "+expected);
  const usage=await withWorldTransaction(db.pool,tx=>tx.query<{
   promotion_id:string;unique_talent:number
  }>(["SELECT d.promotion_id,count(DISTINCT x.person->>'personId')::integer AS unique_talent",
     "FROM ppw_card_slots slot JOIN ppw_booking_drafts d",
     "ON d.world_id=slot.world_id AND d.draft_id=slot.draft_id",
     "CROSS JOIN LATERAL jsonb_array_elements(slot.payload->'participants') x(person)",
     "WHERE slot.world_id=$1 AND slot.kind='MATCH'",
     "AND d.year=1 AND d.week<=52",
     "GROUP BY d.promotion_id ORDER BY d.promotion_id"].join(" "),[world]));
  assert.equal(usage.length,stockCompanies);
  assert.ok(usage.every(x=>x.unique_talent>=10),
   "Every AI company must involve real roster depth across the first year");
  const companies=await withWorldTransaction(db.pool,tx=>tx.query<{
   promotion_id:string;name:string;tier:string;lifecycle:string;
   cash:string;debt:string;financial_distress:string|null;
   active_contracts:number;total_contracts:number;completed_shows:number
  }>([
   "SELECT p.promotion_id,p.name,p.tier,p.lifecycle,",
   "p.cash::text,p.debt::text,p.financial_distress,",
   "(SELECT count(*)::integer FROM ppw_contracts c WHERE c.world_id=p.world_id",
   "AND c.promotion_id=p.promotion_id AND c.status='SIGNED'",
   "AND c.expires_week_index>=$2) AS active_contracts,",
   "(SELECT count(*)::integer FROM ppw_contracts c WHERE c.world_id=p.world_id",
   "AND c.promotion_id=p.promotion_id) AS total_contracts,",
   "(SELECT count(*)::integer FROM ppw_completed_shows x",
   "WHERE x.world_id=p.world_id AND x.promotion_id=p.promotion_id)",
   "AS completed_shows",
   "FROM ppw_promotions p WHERE p.world_id=$1 ORDER BY p.promotion_id"
  ].join(" "),[world,weeks-1]));
  assert.equal(companies.length,stockCompanies,"All AI companies must retain identity");
  assert.ok(companies.every(p=>p.completed_shows>=Math.floor(weeks/4)),
   "Each rival must remain active throughout the replay");
  console.log("Phase 17 three-year company survival:",JSON.stringify(companies));
  console.log("Phase 17 three-year World Lock diagnostics:",
   JSON.stringify(snapshots));
 }finally{
  diagnostic("disposable cleanup started");
  // Topological world-scoped deletion keeps this disposable fixture isolated
  // from other test Worlds, even as new World-bound PPW tables are introduced.
  try{
   if(ownsWorld)await withWorldTransaction(db.pool,async tx=>{
    const names=await tx.query<{name:string;parent:string|null}>([
     "SELECT child.relname AS name,parent.relname AS parent",
     "FROM pg_class child JOIN pg_namespace ns ON ns.oid=child.relnamespace",
     "JOIN pg_attribute a ON a.attrelid=child.oid AND a.attname='world_id'",
     "AND NOT a.attisdropped",
     "LEFT JOIN pg_constraint con ON con.conrelid=child.oid AND con.contype='f'",
     "LEFT JOIN pg_class parent ON parent.oid=con.confrelid",
     "WHERE ns.nspname=current_schema() AND child.relkind='r'",
     "AND child.relname LIKE 'ppw_%'"
    ].join(" "),[]);
    const parents=new Map<string,Set<string>>();
    for(const r of names){
     if(!parents.has(r.name))parents.set(r.name,new Set());
     if(r.parent&&r.parent!==r.name)parents.get(r.name)!.add(r.parent);
    }
    const order:string[]=[],seen=new Set<string>(),active=new Set<string>();
    const visit=(id:string)=>{
     if(seen.has(id))return;
     if(active.has(id))throw new Error("Cyclic PPW cleanup dependency "+id);
     active.add(id);
     for(const parent of parents.get(id)??[])if(parents.has(parent))visit(parent);
     active.delete(id);seen.add(id);order.push(id);
    };
    for(const name of parents.keys())visit(name);
    for(const name of order.reverse())await tx.query(
     "DELETE FROM "+name+" WHERE world_id=$1",[world]);
   });
  }finally{
   await db.close();
   diagnostic("disposable cleanup finished");
   assert.equal(blockedFetch.mock.callCount(),0);
  }
 }
});

