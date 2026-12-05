import assert from "node:assert/strict";
import {resolve} from "node:path";
import {request} from "@playwright/test";
import {postgresPool,withSqlClient} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {startMilestone8Host} from "../tests/fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId,seedMilestone8World}
 from "../tests/fixtures/milestone8-local-world.js";

const [root=".",size="2",replicate="1"]=process.argv.slice(2);
assert.ok(["2","8","13"].includes(size));
assert.match(replicate,/^[a-z0-9]{1,12}$/);
const companies=Number(size);
const commercial=process.env.PPW_M8_COMMERCIAL==="1";
const tactics=process.env.PPW_M16_TACTICS;
assert.ok(tactics===undefined||tactics==="CONTROL"||tactics==="EXTEND");
const url=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
const worldId="m8-benchmark-"+size+"-"+replicate;
const db=postgresPool(url);
const measurePhysicalWrites=process.env.PPW_M17_MEASURE_WRITES==="1";
type PhysicalWrites={inserted:number;updated:number;deleted:number};
async function physicalWrites(){
 return withSqlClient(db.pool,async tx=>{
  await tx.query("SELECT pg_stat_clear_snapshot()",[]);
  const [writes]=await tx.query<PhysicalWrites>(`
   SELECT coalesce(sum(n_tup_ins),0)::int AS inserted,
     coalesce(sum(n_tup_upd),0)::int AS updated,
     coalesce(sum(n_tup_del),0)::int AS deleted
   FROM pg_stat_user_tables`,[]);
  return writes!;
 });
}
try{
 await seedMilestone8World(db.pool,worldId,{companies,benchmark:true,commercial});
 if(commercial)await withWorldTransaction(db.pool,tx=>tx.query(`
  UPDATE ppw_promotions SET weekly_media_income=30000,weekly_sponsor_income=2500
  WHERE world_id=$1`,[worldId]));
 if(tactics)await withWorldTransaction(db.pool,tx=>tx.query(`
  UPDATE ppw_people SET in_ring_quality=94,match_craft=94,presentation=96,popularity=97,
   recognition=92,momentum=91
  WHERE world_id=$1 AND person_id IN('samoa-joe','will-ospreay')`,[worldId]));
 if(measurePhysicalWrites){
  await withSqlClient(db.pool,tx=>tx.query("SELECT pg_stat_force_next_flush()",[]));
  // Let every seeding backend close before taking the initial counters.
  await new Promise(resolve=>setTimeout(resolve,5500));
 }
 const beforeWrites=measurePhysicalWrites?await physicalWrites():undefined;
 const host=await startMilestone8Host(resolve(root),url,worldId);
 const browser=await request.newContext({baseURL:host.origin,ignoreHTTPSErrors:true,
  extraHTTPHeaders:{origin:host.origin}});
 try{
  assert.equal((await browser.post("/api/auth",{data:{playerId:managerId,accessCode}})).status(),200);
  async function body(response:Awaited<ReturnType<typeof browser.get>>){
   const text=await response.text();
   assert.ok(response.ok(),response.status()+": "+text);
   return JSON.parse(text);
  }
  const session=await body(await browser.get("/api/session"));
  const home=host.samples.at(-1);
  const headers={"x-ppw-csrf":session.csrfToken};
  const card=(method:string,options:Record<string,unknown>={})=>
   browser.post("/api/card",{headers,data:{method,worldId,promotionId,showId:"tv-1",...options}});
  const terms=await body(await card("business"));
  if(commercial)assert.equal(terms.weeklyMediaIncome,30000);
  const forecastWeeks=terms.outlook?.length??0;
  const business=host.samples.at(-1);
  await body(await card("planner"));
  const planner=host.samples.at(-1);
  let edit=await body(await card("load"));
  const booking=host.samples.at(-1);
  let careerProjectSample;
  if(process.env.PPW_M11_BENCHMARK_PROJECTS==="1"){
   const profile=await body(await card("wrestlerProfile",{personId:"will-ospreay"}));
   const before=host.samples.at(-1);
   const set=await body(await card("saveCareerProject",{personId:"will-ospreay",action:"SET",
    approach:"TELEVISION",expectedRevision:profile.worldRevision,requestId:"bench-career-project"}));
   assert.equal(set.status,"APPLIED");
   const save=host.samples.at(-1);
   await body(await card("wrestlerProfile",{personId:"will-ospreay"}));
   careerProjectSample={profile:before,save,activeProfile:host.samples.at(-1)};
   edit=await body(await card("load"));
  }
  const participant=(personId:string)=>({personId,contractId:"deal-"+personId});
  const pair=[participant("samoa-joe"),participant("will-ospreay")];
  const match={matchType:"SINGLES",family:"INDIVIDUAL",participants:pair,
   sides:[{sideId:"A",participants:[pair[0]]},{sideId:"B",participants:[pair[1]]}],
   scriptedWinnerSide:"B",plannedFinish:"CLEAN_PIN",intent:"COMPETITIVE",plannedLengthMinutes:18};
  const saved=await body(await card("save",{requestId:"measure-save",expectedRevision:edit.worldRevision,
   matches:[{slotId:"main",payload:match}],segments:[],runningOrder:["main"]}));
  assert.equal(saved.status,"APPLIED");
  const plan=tactics==="EXTEND"?await body(await card("saveGorillaShow",{
   targetShowId:"tv-1",requestId:"measure-audible",expectedRevision:saved.revision,
   matches:[{matchId:"main",protectScript:false,crowdChoice:"DELEGATE",
    timingChoice:"DELEGATE",audible:"EXTEND_HOT_MATCH"}]
  })):null;
  if(plan)assert.equal(plan.status,"APPLIED");
  const ready=await body(await card("ready",{requestId:"measure-ready",expectedRevision:plan?.revision??saved.revision,
   confirmReadyToRun:true}));
  assert.equal(ready.status,"APPLIED");
  const preparation=host.samples.slice(-2);
  let published=false;
  const from=host.samples.length,started=performance.now();
  for(let batch=0;batch<18;batch++){
   const result=await body(await browser.post("/api/playtest-week",{headers,data:{
    confirm:"ADVANCE_SHARED_WORLD",year:1,week:1}}));
   if(result.status==="PUBLISHED"){published=true;break;}
   assert.equal(result.status,"LIMIT_REACHED",JSON.stringify(result));
  }
  assert.ok(published,"Exact production operator route must publish a real week");
  const milliseconds=Number((performance.now()-started).toFixed(2));
  const weekly=host.samples.slice(from).reduce((total,row)=>({
   requests:total.requests+1,bytes:total.bytes+row.bytes,
   sqlStatements:total.sqlStatements+row.sqlStatements,sqlResultRows:total.sqlResultRows+row.sqlResultRows,
   sqlChangedRows:total.sqlChangedRows+row.sqlChangedRows,sqlResultBytes:total.sqlResultBytes+row.sqlResultBytes,
  }),{requests:0,bytes:0,sqlStatements:0,sqlResultRows:0,sqlChangedRows:0,sqlResultBytes:0});
  const [facts]=await withWorldTransaction(db.pool,tx=>tx.query<{certified:number;shows:number;week:number}>(`
   SELECT certified_promotions AS certified,w.week,
    (SELECT count(*)::integer FROM ppw_completed_shows c WHERE c.world_id=w.world_id AND c.week=1) AS shows
   FROM ppw_worlds w JOIN ppw_week_resolution_seals s ON s.world_id=w.world_id
   WHERE w.world_id=$1 AND s.year=1 AND s.week=1`,[worldId]));
  assert.equal(facts?.certified,companies);
  assert.equal(facts?.week,2);
  await body(await card("business"));
  const settledBusiness=host.samples.at(-1);
  const recapResponse=await body(await card("overview"));
  const publishedHome=host.samples.at(-1);
  const resultResponse=await body(await card("results"));
  const publishedResults=host.samples.at(-1);
  await body(await card("wrestlerProfile",{personId:"will-ospreay"}));
  const dossier=host.samples.at(-1);
  const [storage]=await withWorldTransaction(db.pool,tx=>tx.query<{matches:number;angles:number;evidenceBytes:number}>(`
   SELECT count(*)::int AS matches,
    (SELECT count(*)::int FROM ppw_completed_show_segments WHERE world_id=$1) AS angles,
    coalesce(sum(pg_column_size(evidence_json)),0)::int AS "evidenceBytes"
   FROM ppw_completed_match_evidence WHERE world_id=$1`,[worldId]));
  const measuredDecision=tactics?{
   policy:tactics,audible:resultResponse.gorillaLog?.audibles?.[0]??null,
   crowd:resultResponse.crowdResponse,finish:resultResponse.entries[0]?.outcome,
   winners:resultResponse.entries[0]?.matchContext?.winnerNames,
   minutes:resultResponse.entries[0]?.fallout?.actualMinutes,
   fatigue:await withWorldTransaction(db.pool,tx=>tx.query(`
    SELECT person_id, before_stats->'fatigue' AS before,after_stats->'fatigue' AS after
    FROM ppw_individual_field_career_effects
    WHERE world_id=$1 AND show_id='tv-1' AND match_id='main' ORDER BY person_id`,[worldId]))
  }:undefined;
  assert.equal(host.providerRequests,0);
  console.log(JSON.stringify({companies,replicate,home,business,forecastWeeks,planner,booking,preparation,settledBusiness,
   weekly:{...weekly,milliseconds},facts,publishedHome,publishedResults,dossier,storage,
   recapShows:recapResponse.promotion?.weeklyRecap?.shows.length??0,
   resultSlots:resultResponse.entries.length,...(measuredDecision?{measuredDecision}:{}),
   ...(careerProjectSample?{careerProject:careerProjectSample}:{}),providerRequests:host.providerRequests}));
 }finally{
  await browser.dispose();
  await host.close();
 }
 if(beforeWrites){
  // Sample after the isolated host's PostgreSQL clients have idled and
  // flushed their cumulative counters, outside the measured requests.
  await new Promise(resolve=>setTimeout(resolve,5500));
  const after=await physicalWrites();
  const physical={
   inserted:after.inserted-beforeWrites.inserted,
   updated:after.updated-beforeWrites.updated,
   deleted:after.deleted-beforeWrites.deleted,
  };
  console.log(JSON.stringify({companies,replicate,physical}));
 }
}finally{await db.close();}
