/** Synthetic completed receipts. Exact historical workshop K is unavailable.
 * Use the real DB projection and leased publisher, with only HTTP substituted. */
import {createHash,randomUUID} from "node:crypto";
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import {withWorldTransaction,type TransactionPool} from "../../src/db/transaction.js";
import {readCompletedShowView} from "../../src/db/show-results-view.js";
import {canonicalCompletedShowReceipt,type CompletedShowReceipt} from "../../src/domain/completed-show-receipt.js";
import {loadRingsideCommentary,inspectRingsideFixture} from "../../src/db/ringside-commentary.js";
import {DEFAULT_RINGSIDE_SETTINGS} from "../../src/domain/ringside-settings.js";
import {creativeRingsideFieldValidator} from "../../src/domain/ringside-editorial.js";
import {openAiIncentiveModel} from "../../src/domain/openai-incentive-policy.js";
import {seedMilestone8World,managerId,promotionId,rivalManagerId,disposableDatabaseUrl} from "./milestone8-local-world.js";
import type {MatchBeat} from "../../src/domain/certified-match-beats.js";
import {readCanonicalMatchLayout} from "../../src/domain/match-sides.js";
const historicalPack="docs/development/mpr8-4-1";
export const pack="docs/development/mpr8-4-2";
export const ringsideCards=["classic","lottery","archive","week51"] as const;
type Bout={sides:string[][];minutes:number;stars:number;crowd:number;finish:string;title?:string;prior?:number;beats?:MatchBeat[]};
const omega:Bout={sides:[["Kenny Omega"],["MJF"]],minutes:27,stars:4.75,crowd:96,finish:"CLEAN_PIN",
 beats:[{kind:"SIGNATURE",person:"Kenny Omega",move:"One Winged Angel"},{kind:"NEAR_FALL",cover:"Kenny Omega",escape:"MJF"}]};
const cards:Record<string,Bout[]>={
 classic:[
  {sides:[["Bron Breakker"],["Leo Finch"]],minutes:4,stars:1.75,crowd:72,finish:"CLEAN_PIN",beats:[{kind:"FINISHER",person:"Bron Breakker",move:"Spear"}]},
  {sides:[["The Undertaker"],["Gunther"]],minutes:5,stars:4,crowd:87,finish:"INTERVIEW"},
  {sides:[["The Miz"],["Baron Corbin"]],minutes:16,stars:1.25,crowd:29,finish:"CLEAN_PIN"},
  {sides:[["Dax Harwood","Cash Wheeler"],["Austin Gunn","Colten Gunn"]],minutes:18,stars:3.75,crowd:82,finish:"CLEAN_PIN",beats:[{kind:"HOT_TAG",out:"Dax Harwood",in:"Cash Wheeler"}]},
  {sides:[["AJ Styles"],["Gunther"]],minutes:21,stars:4.25,crowd:89,finish:"DISQUALIFICATION",title:"CWA World Championship",prior:1},omega],
 lottery:[
  {sides:[["Konosuke Takeshita"],["Matt Riddle"],["Mr. Perfect"]],minutes:17,stars:4,crowd:85,finish:"CLEAN_PIN",title:"CWA Open Championship"},
  {sides:[["Místico"],["William Regal"]],minutes:13,stars:3.75,crowd:74,finish:"CLEAN_PIN",beats:[{kind:"NEAR_FALL",cover:"William Regal",escape:"Místico"}]},
  {sides:[["Mayu Iwatani"],["Maki Itoh"]],minutes:19,stars:4.25,crowd:91,finish:"SUBMISSION",title:"CWA Women's Championship",prior:1},
  {sides:[["The Undertaker"],["Samoa Joe"]],minutes:24,stars:4.5,crowd:94,finish:"RETRIEVAL",title:"CWA World Championship"}],
 archive:[omega],
 week51:[
  {sides:[["Austin Gunn","Colten Gunn"],["Chris Sabin","Yoshiki Inamura"]],minutes:15,stars:3.5,crowd:78,finish:"CLEAN_PIN",
   beats:[{kind:"HOT_TAG",out:"Austin Gunn",in:"Colten Gunn"}]},
  {sides:[["Mr. Perfect"],["Matt Riddle"]],minutes:12,stars:3.25,crowd:73,finish:"SUBMISSION",
   beats:[{kind:"NEAR_FALL",cover:"Matt Riddle",escape:"Mr. Perfect"},{kind:"SIGNATURE",person:"Matt Riddle",move:"Floating Bro"}]},
  {sides:[["Místico"],["William Regal"]],minutes:13,stars:3.75,crowd:74,finish:"CLEAN_PIN",
   beats:[{kind:"NEAR_FALL",cover:"William Regal",escape:"Místico"}]}
 ]
};
export async function publishFixture(pool:TransactionPool,kind:string,raw:string,finishReason="stop"){
 disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL);
 const worldId="parity-"+randomUUID(),showId="lab-"+kind,token=randomUUID(),playerId=managerId;
 const scope={worldId,promotionId,showId,playerId};
 await seedMilestone8World(pool,worldId,{commercial:true,secondManager:true});
 const bouts=cards[kind]!,regular=kind==="archive"||kind==="week51";
 const receipt:CompletedShowReceipt={worldId,promotionId,showId,year:1,week:3,resolutionId:"lab",crowdResponse:85,
  matches:bouts.flatMap(({finish,crowd},position)=>finish==="INTERVIEW"?[]:[{matchId:"slot-"+position,position,crowdResponse:crowd,actualFinish:finish,actualWinnerSide:"A"}]),
  segments:kind==="classic"?[{slotId:"slot-1",position:1,kind:"INTERVIEW",outcome:"HAPPENS",crowdResponse:87,ratingStars:4}]:[]};
 const json=canonicalCompletedShowReceipt(receipt);
 await withWorldTransaction(pool,async tx=>{
  const args=[worldId,promotionId,showId];
  await tx.query("UPDATE ppw_worlds SET week=4,phase='UPDATING' WHERE world_id=$1",[worldId]);
  await tx.query(`INSERT INTO ppw_booking_drafts(world_id,promotion_id,draft_id,year,week,status,show_day,booking_class,event_type,show_name)
   VALUES($1,$2,$3,1,3,'SUBMITTED',7,$4,$5,$6)`,[...args,regular?"REGULAR":"PREMIUM",regular?"REGULAR":"MAJOR",kind==="week51"?"CWA Ascension":regular?"CWA Weekly":"The Lottery"]);
  if(kind==="lottery"){
   await tx.query("UPDATE ppw_booking_drafts SET show_series_id='lottery-series' WHERE world_id=$1 AND draft_id=$2",[worldId,showId]);
   await tx.query("INSERT INTO ppw_kp_series_posters(world_id,promotion_id,series_id,player_id,style) VALUES($1,$2,'lottery-series',$3,'AFTERSHOCK')",[worldId,promotionId,managerId]);
  }
  await tx.query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
   VALUES($1,$2,$3,1,3,'lab',85,$4,$5)`,[...args,json,createHash("sha256").update(json).digest("hex")]);
  for(const name of new Set(bouts.flatMap(b=>b.sides.flat())))
   await tx.query("INSERT INTO ppw_people(world_id,person_id,name) VALUES($1,$2,$2)",[worldId,name]);
  for(const [i,b] of bouts.entries()){
   const id="slot-"+i,angle=b.finish==="INTERVIEW",tag=b.sides[0]!.length>1,dq=b.finish==="DISQUALIFICATION";
   const sides=b.sides.map((names,n)=>({sideId:"ABC"[n],participants:names.map(personId=>({personId,contractId:"lab-"+personId}))}));
   const people=b.sides.flat(),participants=sides.flatMap(s=>s.participants);
   const payload=angle?{participants,kind:"INTERVIEW",actorIds:people.slice(0,1),targetIds:people.slice(1),targetPresence:"MENTIONED",
    plannedLengthMinutes:5,scriptedActions:[{action:"SPEAK",by:people[0],lineKind:"DIALOGUE",line:"One Last Ride cannot last forever. I want to earn my chance at Gunther’s title."},
     {action:"WARN",by:people[0],lineKind:"DIRECTION",line:"PRIVATE-CANARY"}]}:
    {participants,sides,family:tag?"TEAMS":"INDIVIDUAL",matchType:tag?"TAG":"SINGLES",scriptedWinnerSide:"A",plannedFinish:b.finish,
     plannedLengthMinutes:b.minutes,stipulation:b.finish==="RETRIEVAL"?"LADDER":"STANDARD",championshipId:b.title?id:undefined,finishProp:dq?"STEEL_CHAIR":undefined};
   await tx.query("INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload) VALUES($1,$2,$3,$4,$5,$6)",
    [worldId,showId,id,i,angle?"SEGMENT":"MATCH",JSON.stringify(payload)]);
   if(angle)continue;
   readCanonicalMatchLayout(payload);
   const row=[worldId,showId,id];
   await tx.query("INSERT INTO ppw_completed_show_matches(world_id,show_id,match_id,position,crowd_response,actual_finish,actual_winner_side) VALUES($1,$2,$3,$4,$5,$6,'A')",[...row,i,b.crowd,b.finish]);
   const injuries=kind==="lottery"&&!i?[{person_id:people[1],injury_severity:"MODERATE",injury_weeks_out:3}]:[];
   await tx.query("INSERT INTO ppw_completed_match_report_facts(world_id,show_id,match_id,actual_minutes,rating_stars,execution_quality,chemistry_modifier,finish_cheater_person_id,injuries_json) VALUES($1,$2,$3,$4,$5,75,0,$6,$7)",[...row,b.minutes,b.stars,dq?people[1]:null,JSON.stringify(injuries)]);
   if(b.beats){
    const booking=tag?{family:"TEAMS",sides:b.sides.map((participants,j)=>({sideId:"AB"[j],participants})),scriptedWinnerSide:"A"}:{participants:people,scriptedWinner:people[0]};
    const evidence={matchId:id,booking:{...booking,plannedFinish:b.finish},resolution:{actualFinish:b.finish,...(tag?{actualWinnerSide:"A"}:{actualWinner:people[0]})},narration:{v:1,beats:b.beats}};
    await tx.query("INSERT INTO ppw_completed_match_evidence(world_id,show_id,match_id,evidence_json) VALUES($1,$2,$3,$4)",[...row,JSON.stringify(evidence)]);
   }
   if(b.title){
    await tx.query("INSERT INTO ppw_championships(world_id,promotion_id,championship_id,name,division,status,prestige) VALUES($1,$2,$3,$4,'SINGLES','ACTIVE',80)",[worldId,promotionId,id,b.title]);
    await tx.query("INSERT INTO ppw_championship_reigns(world_id,promotion_id,championship_id,reign_id,holder_type,person_id,status,start_week_index) VALUES($1,$2,$3,$3,'PERSON',$4,'ACTIVE',0)",[worldId,promotionId,id,people[b.prior??0]]);
    await tx.query("INSERT INTO ppw_championship_contests(world_id,promotion_id,show_id,championship_id,slot_id,prior_reign_id,winner_person_id,title_changed) VALUES($1,$2,$3,$4,$4,$4,$5,$6)",[...args,id,people[0],b.prior===1&&!dq]);
   }
  }
  await tx.query("INSERT INTO ppw_world_update_runs(world_id,year,week,state,public_state) VALUES($1,1,3,'ACTIVE','WAITING')",[worldId]);
  await tx.query("INSERT INTO ppw_world_update_jobs(world_id,promotion_id,show_id,year,week,player_id,show_day,state,claim_token,claim_until) VALUES($1,$2,$3,1,3,$4,7,'PROCESSING',$5,now()+interval '5 minutes')",[...args,playerId,token]);
 });
 const show=await readCompletedShowView(pool,scope,false);
 const inspected=inspectRingsideFixture(show,DEFAULT_RINGSIDE_SETTINGS,"SOL");
 assert.ok("wireRequest" in inspected);
 const request=inspected.wireRequest;
 const stats=()=>({statements:0,rows:0,resultBytes:0});
 const generation=stats(),cache=stats();
 const measured=(totals:ReturnType<typeof stats>):TransactionPool=>({async connect(){
  const client=await pool.connect();
  return {release:()=>client.release(),async query<T extends Record<string,unknown>>(sql:string,args:readonly unknown[]){
   const rows=await client.query<T>(sql,args);
   if(!/^(BEGIN|COMMIT|ROLLBACK)/i.test(sql.trim())){
    totals.statements++;totals.rows+=rows.length;totals.resultBytes+=Buffer.byteLength(JSON.stringify(rows));
   }
   return rows;
  }};
 }});
 let calls=0;
 const result=await loadRingsideCommentary(measured(generation),scope,undefined,async(_url,init)=>{
  calls++;
  assert.deepEqual(JSON.parse(String(init?.body)),request);
  assert.doesNotMatch(String(init?.body),/PRIVATE-CANARY/);
  return Response.json({choices:[{finish_reason:finishReason,message:{content:raw}}],usage:{prompt_tokens:1,completion_tokens:1,total_tokens:2}});
 },"OPENAI","UPDATE",token,undefined,{...openAiIncentiveModel("RESULTS"),key:"fixture",dailyCap:200000,validThrough:Date.now()+60000});
 assert.equal(calls,1);
 assert.deepEqual(await loadRingsideCommentary(pool,scope,undefined),{status:"pending"});
 const diagnostics=await withWorldTransaction(pool,async tx=>{
  await tx.query("UPDATE ppw_world_update_jobs SET state='READY',claim_until=null,claim_token=null WHERE world_id=$1",[worldId]);
  await tx.query("UPDATE ppw_world_update_runs SET state='COMPLETE',public_state='READY',finished_at=now() WHERE world_id=$1",[worldId]);
  await tx.query("UPDATE ppw_worlds SET phase='OPEN' WHERE world_id=$1",[worldId]);
  const [saved]=await tx.query<{report_json:unknown;editorial_diagnostics:{fields:string;details?:string}[]}>(
   "SELECT report_json,editorial_diagnostics FROM ppw_ringside_reports WHERE world_id=$1",[worldId]);
  assert.doesNotMatch(JSON.stringify(saved),/PRIVATE-CANARY|REJECTED-DRAFT-CANARY/);
  if(result.status!=="ready")assert.equal(saved!.report_json,null);
  return saved!.editorial_diagnostics[0]!;
 });
 const cached=await loadRingsideCommentary(measured(cache),scope,undefined,async()=>{
  throw new Error("A cached read must not dispatch");
 });
 await assert.rejects(loadRingsideCommentary(pool,{...scope,playerId:rivalManagerId},undefined),
  /unavailable to this controller/);
 if(result.status!=="ready"){
  assert.equal(cached.status,"unavailable");
  return {generation,cache,worldId,show,request,reasons:[],diagnostics,review:null};
 }
 assert.deepEqual(cached,result);
 const validate=creativeRingsideFieldValidator(show);
 const reasons=show.entries.map((_,slotIndex)=>{try{validate({slotIndex,field:"recap"},JSON.parse(raw).slots["card_"+slotIndex]?.recap);return null;}catch(e){return (e as Error).message;}});
 return {generation,cache,worldId,show,request,reasons,diagnostics,review:result.review};
}
export const sample=(name:string)=>readFileSync((name==="week51"?pack:historicalPack)+"/"+name+".raw.json","utf8");
