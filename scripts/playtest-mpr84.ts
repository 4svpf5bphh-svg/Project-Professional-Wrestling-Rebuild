/** Signed offline rehearsal. Requires an explicit original-main export and loopback DB. */
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {readFile} from "node:fs/promises";
import {request} from "@playwright/test";
import {importOriginalGenesis} from "../src/db/import-original-genesis.js";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {startMilestone8Host} from "../tests/fixtures/milestone8-local-host.js";
import {managerId,rivalManagerId,promotionId,rivalPromotionId,accessCode,disposableDatabaseUrl} from "../tests/fixtures/milestone8-local-world.js";
import {readCanonicalMatchLayout,requireSupportedScoringLayout} from "../src/domain/match-sides.js";
import type {ShowSeries} from "../src/domain/show-calendar.js";
import type {readBookableCardTalent} from "../src/db/show-card-editor.js";
const weeks=Number(process.env.PPW_MPR84_WEEKS??12);
assert.ok(Number.isInteger(weeks)&&weeks>=1&&weeks<=12);
const url=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
const db=postgresPool(url);
const fixture=JSON.parse(await readFile(process.env.PPW_MPR84_GENESIS!,"utf8"));
assert.equal(fixture.promotions.length,13);
// Pin the tie-break identity only for a matched replay into another empty database.
const worldId=process.env.PPW_MPR84_REPLAY_ID??"mpr84-"+randomUUID();
assert.match(worldId,/^mpr84-[0-9a-f-]{36}$/);
console.log(worldId);
await importOriginalGenesis(db.pool,JSON.parse(JSON.stringify(fixture).replaceAll(fixture.world.id,worldId)));
const host=await startMilestone8Host(".",url,worldId);
const sessions:Awaited<ReturnType<typeof login>>[]=[];
async function login(playerId:string,company:string){
 const client=await request.newContext({baseURL:host.origin,ignoreHTTPSErrors:true,extraHTTPHeaders:{origin:host.origin}});
 assert.ok((await client.post("/api/auth",{data:{playerId,accessCode}})).ok());
 const session=async()=>{
  const response=await client.get("/api/session");
  assert.ok(response.ok());
  return response.json();
 };
 const signed=await session();
 async function post(path:string,data:Record<string,unknown>){
  const state=path==="playtest-week"?signed:await session();
  const send=()=>client.post("/api/"+path,{headers:{"x-ppw-csrf":state.csrfToken},
   data:path==="playtest-week"?data:{...data,expectedRevision:state.overview.world.revision,requestId:randomUUID()}});
  let response=await send();
  for(let retry=0;response.status()===429&&retry<11;retry++){
   console.log("Rate limit · waiting one minute",path);
   await new Promise(resolve=>setTimeout(resolve,60_000));
   response=await send();
  }
  const text=await response.text();
  assert.ok(response.ok(),path+" "+data.method+" "+response.status()+" "+text.slice(0,500));
  const result=JSON.parse(text);
  if(result.status==="STALE"||result.status==="REJECTED")throw Error(text);
  return result;
 }
 const card=(method:string,data:Record<string,unknown>={})=>post("card",{worldId,promotionId:company,method,...data});
 await post("join",{});
 await post("claim",{promotionId:company});
 return {client,session,card,post};
}
try{
 const a=await login(managerId,promotionId);sessions.push(a);
 const b=await login(rivalManagerId,rivalPromotionId);sessions.push(b);
 for(const human of [a,b]){
  const planner=await human.card("planner");

  const regular=planner.weeks[0].scheduled.find((s:ShowSeries)=>s.eventType==="REGULAR");
  await human.card("saveCalendar",{series:{...regular,cadenceWeeks:1}});
 }
 const calendar=await a.card("calendar");

 const ppv=calendar.series.find((s:ShowSeries)=>s.eventType==="MAJOR");
 await a.card("saveAnnualPremium",{year:1,events:[{seriesId:ppv.seriesId,week:5,name:"Crossroads"},{seriesId:ppv.seriesId,week:30}]});
 const pair=await withWorldTransaction(db.pool,tx=>tx.query<{person_id:string}>(`
  SELECT c.person_id FROM ppw_contracts c JOIN ppw_people p USING(world_id,person_id)
  WHERE c.world_id=$1 AND c.promotion_id=$2 AND c.status='SIGNED' AND p.booking_division='MEN'
   AND NOT p.manager_only AND c.creative_control='NONE' ORDER BY p.popularity DESC,c.person_id LIMIT 2`,[worldId,promotionId]));
 const side=(i:number)=>[{kind:"PERSON",refId:pair[i]!.person_id}];
 await a.card("startProgramme",{sideA:side(0),sideB:side(1)});
 if(process.env.PPW_MPR84_ESTABLISHED_TEAMS==="1"){
  const byName=new Map<string,string>(fixture.people.map((p:{name:string;id:string})=>[p.name,p.id]));
  for(const [name,first,second] of [
   ["Ironclad Technicians","Josh Alexander","Kyle O'Reilly"],
   ["Ironclad Strikers","Kota Ibushi","Myron Reed"],
   ["Ironclad Brawlers","Eddie Kingston","Tommaso Ciampa"],
  ]){
   assert.equal((await a.card("createTagTeam",{name,personIds:[byName.get(first!),byName.get(second!)]})).status,"APPLIED");
  }
 }
 const opt=await a.card("setStaffContinuity",{allowUnfinishedFallback:false,aiHeadBooker:true,
  allowLogisticsFallback:false,permittedDays:[],permittedVenueIds:[]});
 assert.equal(opt.status,"APPLIED");
 for(let week=1;week<=weeks;week++){
  if(week===5||week===9){
   const [ask]=await withWorldTransaction(db.pool,tx=>tx.query<{request_id:string}>(`
    SELECT request_id FROM ppw_backstage_requests WHERE world_id=$1 AND promotion_id=$2
     AND status='PENDING' AND kind IN ('MORALE','MOMENTUM','MOMENTUM_OPPORTUNITY','BOOKING_OMISSION')
     ORDER BY request_id LIMIT 1`,[worldId,promotionId]));
   if(ask)await a.card("backstageDecision",{conversationId:ask.request_id,decision:"PROMISE_APPEARANCE"});
  }
  const p=await b.card("planner");
  const venue=p.venues.find((v:{home:boolean})=>v.home)??p.venues[0];
  const weekly=p.weeks[0].scheduled.find((s:ShowSeries)=>s.eventType==="REGULAR");
  const show=await b.card("planShow",{year:1,week,day:p.broadcastSlot?.day??5,marketId:venue.marketId,venueId:venue.venueId,
   ticketStrategy:"STANDARD",eventType:"REGULAR",showSeriesId:weekly.seriesId});
  const showId=show.result.draftId;
  const picker:Awaited<ReturnType<typeof readBookableCardTalent>>=await b.card("talent",{showId});
  const talent=picker.talent.filter(x=>x.available&&!["PROTECTED_FINISHES","FULL_APPROVAL"].includes(x.creativeControl??""));
  const first=talent[week%talent.length]!;
  const second=talent.find(x=>x.division===first.division&&x.personId!==first.personId)!;
  const pair=[first,second].map(({contractId,personId})=>({personId,contractId}));
  const match={matchType:"SINGLES",family:"INDIVIDUAL",participants:pair,
   sides:[{sideId:"A",participants:[pair[0]]},{sideId:"B",participants:[pair[1]]}],
   scriptedWinnerSide:"A",plannedFinish:"CLEAN_PIN",intent:"COMPETITIVE",plannedLengthMinutes:18};
  await b.card("save",{showId,matches:[{slotId:"main",payload:match}],segments:[],runningOrder:["main"]});
  await b.card("ready",{showId});
  const start=host.samples.length;
  for(let step=0;step<40;step++){
   const result=await a.post("playtest-week",{confirm:"ADVANCE_SHARED_WORLD",year:1,week});
   if(result.status==="PUBLISHED")break;
   assert.equal(result.status,"LIMIT_REACHED",JSON.stringify(result));
  }
  const samples=host.samples.slice(start).filter(x=>x.path.includes("playtest-week"));
  const stats=await withWorldTransaction(db.pool,tx=>tx.query(`SELECT w.week,d.show_name,d.show_day,
    count(*) FILTER (WHERE s.kind='MATCH') matches,count(*) FILTER (WHERE s.kind='SEGMENT') angles,p.cash
    FROM ppw_worlds w JOIN ppw_booking_drafts d USING(world_id) JOIN ppw_card_slots s USING(world_id,draft_id)
    JOIN ppw_promotions p ON p.world_id=w.world_id AND p.promotion_id=d.promotion_id
    WHERE w.world_id=$1 AND d.week=$2 AND d.promotion_id=$3 GROUP BY 1,2,3,p.cash`,[worldId,week,promotionId]));
  const traffic=samples.reduce((t,s)=>[t[0]!+s.sqlStatements,t[1]!+s.sqlResultRows,t[2]!+s.sqlChangedRows,
   t[3]!+s.sqlResultBytes,t[4]!+s.bytes],[0,0,0,0,0]);
  const certified=await withWorldTransaction(db.pool,tx=>tx.query<{payload:unknown}&Record<string,unknown>>(`SELECT d.show_name,d.venue_id,d.ticket_strategy,
   d.production_level,s.payload->>'stipulation' stipulation,s.payload->>'championshipId' title,s.payload
   FROM ppw_completed_shows c JOIN ppw_booking_drafts d ON d.world_id=c.world_id AND d.draft_id=c.show_id
   JOIN ppw_completed_show_matches m ON m.world_id=c.world_id AND m.show_id=c.show_id
   JOIN ppw_card_slots s ON s.world_id=m.world_id AND s.draft_id=m.show_id AND s.slot_id=m.match_id
   WHERE c.world_id=$1 AND c.week=$2 AND c.promotion_id=$3 ORDER BY c.show_id,m.position`,[worldId,week,promotionId]));
  console.log(JSON.stringify({week,stats,traffic,certified:certified.map(({payload,...record})=>{
   const layout=readCanonicalMatchLayout(payload);
   return {...record,format:requireSupportedScoringLayout(layout),sides:layout.sides};
  })}));
  assert.equal(stats[0]?.week,week+1);
  assert.equal(stats.length,week===5?2:1);
  if(week===5)assert.ok(stats.some(s=>s.show_name==="Crossroads"));
 }
 const notebook=await a.card("notebook");
 assert.ok(Array.isArray(notebook)&&notebook.length<=120);
 console.log("notebook",notebook.length,host.samples.at(-1));
 assert.equal(host.providerRequests,0);
 const facts=await withWorldTransaction(db.pool,tx=>tx.query(`SELECT
  (SELECT count(*) FROM ppw_week_resolution_seals WHERE world_id=$1) AS seals,
  (SELECT count(*) FROM ppw_world_news_weeks WHERE world_id=$1) AS editions,
  (SELECT count(*) FROM ppw_programme_resolved_activities WHERE world_id=$1 AND promotion_id=$2) AS chapters,
  (SELECT count(*) FROM ppw_completed_shows WHERE world_id=$1 AND promotion_id=$2) AS shows,
  (SELECT count(*) FROM ppw_completed_shows WHERE world_id=$1 AND promotion_id=$3) AS manual,
  (SELECT count(*) FROM ppw_backstage_requests WHERE world_id=$1 AND promotion_id=$2 AND status='FULFILLED') AS kept
  `,[worldId,promotionId,rivalPromotionId]));
 console.log(facts);
 assert.equal(Number(facts[0]?.seals),weeks);
 assert.equal(Number(facts[0]?.editions),weeks);
 assert.equal(Number(facts[0]?.manual),weeks);
 assert.equal(Number(facts[0]?.shows),weeks+Number(weeks>=5));
}finally{
 for(const s of sessions)await s.client.dispose();
 await host.close();await db.close();
}
