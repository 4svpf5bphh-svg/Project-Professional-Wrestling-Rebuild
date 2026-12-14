/** Matched authentic offline workload on a fresh loopback database per run.
 * World identity, seed, actors and fixtures are identical across populations.
 */
import assert from "node:assert/strict";
import {randomBytes} from "node:crypto";
import {resolve} from "node:path";
import {request,type APIRequestContext} from "@playwright/test";
import {postgresPool,withSqlClient} from "../src/db/postgres.js";
import {lockWorldWeek} from "../src/db/world-lock.js";
import {startMilestone8Host,type ApiSample} from "../tests/fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,rivalManagerId} from "../tests/fixtures/milestone8-local-world.js";
import {certifyAiWeeks,seedInvitedWorld} from "../tests/fixtures/mpr9-world.js";

const population=Number(process.argv[2]);
assert.ok(population===2||population===5,"Choose two or five manager seats");
assert.ok(process.env.PPW_MPR9_GENESIS,"Provide an authentic offline original-main export");
const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
const db=postgresPool(database,5),worldId="mpr9-original-seed-20261019";
const companies=await seedInvitedWorld(db.pool,worldId);
await certifyAiWeeks(db.pool,worldId,2);
const host=await startMilestone8Host(resolve("."),database,worldId,managerId,undefined,rivalManagerId,true);
const clients:APIRequestContext[]=[];
type Actor={http:APIRequestContext;csrf:string;promotionId:string};
type Result={status:string;revision:number;result?:{claimed?:boolean};activation?:string;blockers?:string[]};
const at=()=>host.samples.length;
function summary(samples:ApiSample[]){
 return {requests:samples.length,sql:samples.reduce((n,x)=>n+x.sqlStatements,0),
  rows:samples.reduce((n,x)=>n+x.sqlResultRows,0),changed:samples.reduce((n,x)=>n+x.sqlChangedRows,0),
  sqlBytes:samples.reduce((n,x)=>n+x.sqlResultBytes,0),httpBytes:samples.reduce((n,x)=>n+x.bytes,0),
  requestMs:Number(samples.reduce((n,x)=>n+x.milliseconds,0).toFixed(1))};
}
const readSession=async(http:APIRequestContext)=>{
 const response=await http.get("/api/session");
 assert.equal(response.status(),200);
 return response.json();
};
const newClient=async(credentials:Record<string,unknown>,promotionId:string)=>{
 const http=await request.newContext({baseURL:host.origin,ignoreHTTPSErrors:true,extraHTTPHeaders:{origin:host.origin}});
 clients.push(http);
 assert.equal((await http.post("/api/auth",{data:credentials})).status(),200);
 const session=await readSession(http);
 return {http,csrf:session.csrfToken as string,promotionId};
};
const post=async(actor:Actor,path:string,data:Record<string,unknown>)=>{
 const response=await actor.http.post(path,{headers:{"x-ppw-csrf":actor.csrf},data});
 const body=await response.json();
 assert.equal(response.status(),200,JSON.stringify({path,status:response.status(),error:body.error}));
 return body;
};
const card=(actor:Actor,method:string,fields:Record<string,unknown>={})=>
 post(actor,"/api/card",{worldId,promotionId:actor.promotionId,method,showId:"",...fields});
const clock=async()=>Number((await withSqlClient(db.pool,tx=>tx.query<{revision:string}>(
 "SELECT revision FROM ppw_worlds WHERE world_id=$1",[worldId])))[0]?.revision);
let serial=0;
const command=async()=>({requestId:"mpr9-meter-"+ ++serial,expectedRevision:await clock()});
const apply=async(promise:Promise<Result>)=>{
 const result=await promise;assert.equal(result.status,"APPLIED");return result;
};
const admission=async(actor:Actor)=>{
 await apply(post(actor,"/api/join",await command()));
 assert.equal((await apply(post(actor,"/api/claim",{...await command(),promotionId:actor.promotionId}))).result?.claimed,true);
};
const cover=async(actor:Actor,enabled=true)=>apply(card(actor,"setStaffContinuity",{
 ...await command(),aiHeadBooker:enabled,allowUnfinishedFallback:false,allowLogisticsFallback:false,
 permittedDays:[],permittedVenueIds:[],
}));
const settle=async(owner:Actor,week:number,blocked=false)=>{
 for(let step=0;step<12;step++){
  const result:Result=await post(owner,"/api/playtest-week",{year:1,week,confirm:"ADVANCE_SHARED_WORLD"});
  if(result.status==="PUBLISHED"||result.status==="BLOCKED"){
   assert.equal(result.status,blocked?"BLOCKED":"PUBLISHED",result.blockers?.join(","));
   return;
  }
 }
 assert.fail("World did not complete the measured lock stage");
};
try{
 const owner=await newClient({playerId:managerId,accessCode},companies[0]!.id);
 const rival=await newClient({playerId:rivalManagerId,accessCode},companies[1]!.id);
 const actors=[owner,rival];
 const signups=at();
 await admission(owner);await admission(rival);
 const initialAdmission=summary(host.samples.slice(signups));
 const expand=at();
 if(population===5){
  await apply(post(owner,"/api/join?membership=manage",{...await command(),action:"CAPACITY",capacity:5}));
  for(let i=2;i<5;i++){
   const invitation=await apply(post(owner,"/api/join?membership=manage",{
    ...await command(),action:"INVITE",label:"Matched guest "+i}));
   const actor=await newClient({activationCode:invitation.activation,accessCode:randomBytes(32).toString("hex")},companies[i]!.id);
   await admission(actor);actors.push(actor);
  }
 }
 const expansion=summary(host.samples.slice(expand));
 for(const actor of actors)await cover(actor);
 const privateStart=at();
 for(const actor of actors)await card(actor,"contracts");
 const privateReads=summary(host.samples.slice(privateStart));
 const publicStart=at();
 for(const actor of actors)await card(actor,"industryNews");
 const publicReads=summary(host.samples.slice(publicStart));
 const homeStart=at();
 for(const actor of actors)await readSession(actor.http);
 const homeReads=summary(host.samples.slice(homeStart));

 // Two independent private programme commands use the same observed World
 // revision. The loser reads the scoped desk and explicitly resubmits.
 const [first,second]=await Promise.all([card(owner,"programmes"),card(rival,"programmes")]);
 const expectedRevision=await clock();
 const cast=(desk:{people:{refId:string}[]})=>({
  sideA:[{kind:"PERSON",refId:desk.people[0]?.refId}],
  sideB:[{kind:"PERSON",refId:desk.people[1]?.refId}],
 });
 const revisionRace=at();
 const race=await Promise.all([
  card(owner,"startProgramme",{requestId:"mpr9-meter-race-first",expectedRevision,...cast(first)}),
  card(rival,"startProgramme",{requestId:"mpr9-meter-race-second",expectedRevision,...cast(second)}),
 ]);
 assert.deepEqual(race.map(result=>result.status).sort(),["APPLIED","STALE"]);
 const loser=race[0].status==="STALE"?owner:rival;
 const latest=await card(loser,"programmes");
 await apply(card(loser,"startProgramme",{requestId:"mpr9-meter-explicit-retry",
  expectedRevision:latest.worldRevision,...cast(latest)}));
 const concurrent=summary(host.samples.slice(revisionRace));

 const lockStart=at();
 await settle(owner,3);
 const normalLock=summary(host.samples.slice(lockStart));
 const afterLock=await withSqlClient(db.pool,tx=>tx.query(`
  SELECT (SELECT count(*) FROM ppw_completed_shows WHERE world_id=$1 AND week=3)::integer AS shows,
   (SELECT count(*) FROM ppw_world_news_weeks WHERE world_id=$1 AND week=3)::integer AS editions,
   (SELECT count(*) FROM ppw_promotions WHERE world_id=$1 AND lifecycle='ACTIVE')::integer AS promotions`,[worldId]));
 assert.equal(afterLock[0]?.editions,1);assert.equal(afterLock[0]?.promotions,13);

 // Force a single regular TV obligation into the same otherwise scheduled
 // off-week in both replicas. Remove only the affected manager's delegation.
 await cover(owner,false);
 await withSqlClient(db.pool,tx=>tx.query(`
  UPDATE ppw_promotions SET event_cadence_weeks=1 WHERE world_id=$1 AND promotion_id=$2`,[worldId,owner.promotionId]));
 const preLock=await lockWorldWeek(db.pool,{worldId,requestId:"mpr9-meter-disposable-lock-boundary",
  expectedRevision:await clock(),manualPreview:true});
 assert.equal(preLock.status,"APPLIED");
 const recoveryStart=at();
 await settle(owner,4,true);
 for(const actor of actors)await apply(card(actor,"setSharedDarkWeek",{
  ...await command(),targetPromotionId:owner.promotionId,approve:true}));
 await settle(owner,4);
 const recovery=summary(host.samples.slice(recoveryStart));
 const storage=await withSqlClient(db.pool,tx=>tx.query(`
  SELECT
   (SELECT coalesce(sum(pg_column_size(a)),0)::integer FROM ppw_world_access a WHERE a.world_id=$1) AS access_bytes,
   (SELECT coalesce(sum(pg_column_size(c)),0)::integer FROM ppw_promotion_controls c WHERE c.world_id=$1) AS control_bytes,
   (SELECT coalesce(sum(pg_column_size(a)),0)::integer FROM ppw_shared_dark_week_consents a WHERE a.world_id=$1) AS consent_bytes,
   (SELECT coalesce(sum(pg_column_size(n)),0)::integer FROM ppw_world_news_items n WHERE n.world_id=$1 AND n.week=3) AS public_news_bytes`,[worldId]));
 assert.equal(host.providerRequests,0);
 assert.equal(host.overlappingSqlQueries,0);
 console.log(JSON.stringify({population,initialAdmission,expansion,privateReads,publicReads,homeReads,
  concurrent,normalLock,afterLock:afterLock[0],recovery,storage:storage[0],providerRequests:host.providerRequests,
  overlappingSqlQueries:host.overlappingSqlQueries,staleCommands:1},null,2));
}finally{
 await Promise.all(clients.map(client=>client.dispose()));
 await host.close();await db.close();
}
