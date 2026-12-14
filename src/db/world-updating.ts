import {finalizePendingHandovers} from "./promotion-handover.js";
import {randomUUID} from "node:crypto";
import type {SqlRows} from "./world-operations.js";
import {withWorldTransaction,type TransactionPool} from "./transaction.js";
import {withSqlClient} from "./postgres.js";
import {loadRingsideCommentary} from "./ringside-commentary.js";
import type {GeminiEditorialConfig} from "../domain/gemini-editorial-policy.js";
import {publishWeeklyWorldEditorial} from "./weekly-world-editorial.js";
import {processPromotionWeeklyCorrespondence} from "./backstage-dialogue-editorial.js";

import {claimRightHandEditorial,finishRightHandEditorial} from "./right-hand.js";
import type {OpenAiIncentive} from "../domain/openai-incentive-policy.js";

type Scope={worldId:string;year:number;week:number};
type ShowJob={show_id:string;promotion_id:string;player_id:string;state:string;retry_after:number};
type DialogueJob={promotion_id:string;player_id:string;state:string;retry_after:number};
type Claim={kind:"SHOW";scope:Scope;job:ShowJob;token:string}|
 {kind:"DIALOGUE";scope:Scope;job:DialogueJob;token:string}|
 {kind:"ADVICE";scope:Scope;job:NonNullable<Awaited<ReturnType<typeof claimRightHandEditorial>>>}|
 {kind:"PUBLIC";scope:Scope;token:string}|
 {kind:"WAIT";retryAfterSeconds?:number}|{kind:"DONE"|"NONE"};
const outcome=(status:"PUBLISHED"|"LIMIT_REACHED"|"BLOCKED",action?:string,blockers:string[]=[],
 editorial?:{state:"PROCESSING"|"RECOVERED"|"FALLBACK"|"READY";retryAfterSeconds?:number})=>({
 status,steps:action?[{action,status:"EXECUTED"}]:[],blockers,...(editorial?{editorial}:{})
});
const processing=(retryAfterSeconds?:number)=>outcome("BLOCKED",undefined,["WORLD_UPDATE_IN_PROGRESS"],
 {state:"PROCESSING",retryAfterSeconds});
/** Inside the authoritative rollover transaction, after all certified settlement. */
export async function startWorldUpdating(tx:SqlRows,scope:Scope){
 const p=[scope.worldId,scope.year,scope.week];
 const completedWeek=(scope.year-1)*52+scope.week-1;
 const publishWeek=completedWeek+1;
 await tx.query(`
  WITH run AS (
   INSERT INTO ppw_world_update_runs(world_id,year,week,state,public_state)
   VALUES($1,$2,$3,'ACTIVE','WAITING') RETURNING world_id,year,week
  )
  INSERT INTO ppw_world_update_jobs(world_id,year,week,show_id,promotion_id,player_id,show_day,state)
  SELECT c.world_id,c.year,c.week,c.show_id,c.promotion_id,p.player_id,coalesce(d.show_day,7),'WAITING'
  FROM run r JOIN ppw_completed_shows c USING(world_id,year,week)
  JOIN ppw_promotion_controls p ON p.world_id=c.world_id AND p.promotion_id=c.promotion_id AND p.active
  JOIN ppw_memberships m ON m.world_id=p.world_id AND m.player_id=p.player_id AND m.status='ACTIVE'
  JOIN ppw_booking_drafts d ON d.world_id=c.world_id AND d.draft_id=c.show_id
  WHERE NOT EXISTS(SELECT 1 FROM ppw_shared_supershows shared
   WHERE shared.world_id=c.world_id AND shared.show_id=c.show_id AND shared.status='CERTIFIED')
 `,p);
 // Queue at most one isolated correspondence job per active human promotion
 // that actually has new incoming messages or unresolved replies/settlements.
 await tx.query(`
  INSERT INTO ppw_world_update_dialogue_jobs(world_id,year,week,promotion_id,player_id,state)
  SELECT DISTINCT ON (c.promotion_id) $1,$2,$3,c.promotion_id,c.player_id,'WAITING'
  FROM ppw_promotion_controls c
  JOIN ppw_memberships m ON m.world_id=c.world_id AND m.player_id=c.player_id AND m.status='ACTIVE'
  JOIN ppw_promotions promo ON promo.world_id=c.world_id AND promo.promotion_id=c.promotion_id
   AND promo.lifecycle='ACTIVE'
  WHERE c.world_id=$1 AND c.active
   AND EXISTS(
    SELECT 1 FROM ppw_backstage_requests r
    WHERE r.world_id=$1 AND r.promotion_id=c.promotion_id AND r.personality_voice
     AND (
      (r.created_week_index=$5 AND r.editorial_message_state IS NULL)
      OR (r.responded_week_index=$4 AND r.decision IS NOT NULL AND r.editorial_reply_state IS NULL)
      OR (r.settled_week_index=$4 AND r.status IN ('FULFILLED','BROKEN','EXCUSED')
       AND (r.editorial_reply_week_index IS NULL OR r.editorial_reply_week_index<$5))
     )
   )
  ORDER BY c.promotion_id,c.player_id
 `,[$1(scope.worldId),scope.year,scope.week,completedWeek,publishWeek]);
 const moved=await tx.query(`UPDATE ppw_worlds SET phase='UPDATING' WHERE world_id=$1 AND phase='OPEN' RETURNING world_id`,[scope.worldId]);
 if(moved.length!==1)throw Error("World updating could not be started");
}
const $1=(v:string)=>v;
type SelectedIncentive=ReturnType<typeof import("../domain/openai-incentive-policy.js").openAiIncentiveRoute>;
type Dependencies={terraKey?:string;groqKey?:string;transport?:typeof fetch;gemini?:GeminiEditorialConfig;
 resultsIncentive?:SelectedIncentive;mediaIncentive?:SelectedIncentive;
 dialogueRoutine?:GeminiEditorialConfig;dialogueComplex?:SelectedIncentive;advice?:OpenAiIncentive;
 generate?:typeof loadRingsideCommentary;
 dialogue?:typeof processPromotionWeeklyCorrespondence;
 publish?:typeof publishWeeklyWorldEditorial};
/** One invocation, one provider stage. No transaction spans a provider call.
 * Claims are fenced; an expired paid attempt is never automatically repeated. */
export async function processWorldUpdate(pool:TransactionPool,requested:Scope,deps:Dependencies){
 if(!requested.worldId||!Number.isSafeInteger(requested.year)||requested.year<1||!Number.isSafeInteger(requested.week)||requested.week<1||requested.week>52)throw Error("Invalid World update scope");
 const hasDialogueProvider=Boolean(deps.dialogue||deps.dialogueRoutine||deps.dialogueComplex?.config);
 const claim=await withWorldTransaction<Claim>(pool,async tx=>{
  const worlds=await tx.query<{year:number;week:number;phase:string}>(
   "SELECT year,week,phase FROM ppw_worlds WHERE world_id=$1 FOR UPDATE",[requested.worldId]);
  const w=worlds[0];if(!w)return {kind:"NONE"};
  const next=(requested.year-1)*52+requested.week+1,current=(w.year-1)*52+w.week;
  if(w.phase!=="UPDATING"){
   if(current===next){
    const done=await tx.query("SELECT 1 FROM ppw_world_update_runs WHERE world_id=$1 AND year=$2 AND week=$3 AND state='COMPLETE'",
     [requested.worldId,requested.year,requested.week]);
    if(done.length)return {kind:"DONE"};
   }
   return {kind:"NONE"};
  }
  if(current!==next)return {kind:"WAIT"};
  const runs=await tx.query<{year:number;week:number;public_state:string;retry_after:number}>(`
   SELECT year,week,public_state,greatest(0,ceil(extract(epoch FROM public_claim_until-clock_timestamp())))::integer AS retry_after
   FROM ppw_world_update_runs WHERE world_id=$1 AND state='ACTIVE'`,[requested.worldId]);
  const run=runs[0];if(!run)throw Error("Active World update is missing");
  if(run.year!==requested.year||run.week!==requested.week)return {kind:"WAIT"};
  const scope={worldId:requested.worldId,year:run.year,week:run.week},p=[scope.worldId,scope.year,scope.week];
  // An in-flight lease keeps its place. New claims give each promotion a
  // turn before second cards, rotating the first turn by certified week.
  const jobs=await tx.query<ShowJob>(`
   WITH ranked AS (
    SELECT show_id,promotion_id,player_id,state,
     greatest(0,ceil(extract(epoch FROM claim_until-clock_timestamp())))::integer AS retry_after,
     row_number() OVER (PARTITION BY promotion_id ORDER BY show_day,show_id) AS promotion_turn,
     dense_rank() OVER (ORDER BY promotion_id) AS promotion_order
    FROM ppw_world_update_jobs WHERE world_id=$1 AND year=$2 AND week=$3
   ), queue AS (
    SELECT ranked.*,max(promotion_order) OVER () AS promotions FROM ranked
   )
   SELECT show_id,promotion_id,player_id,state,retry_after FROM queue
   WHERE state IN ('WAITING','PROCESSING')
   ORDER BY (state='PROCESSING') DESC,promotion_turn,
    mod(promotion_order+($2::bigint-1)*52+$3::bigint-2,promotions),show_id LIMIT 1`,p);
  const job=jobs[0],token=randomUUID();
  if(job){
   if(job.state==="PROCESSING"&&job.retry_after>0)return {kind:"WAIT",retryAfterSeconds:job.retry_after};
   await tx.query(`UPDATE ppw_world_update_jobs SET state='PROCESSING',claim_token=$5,
    claim_until=clock_timestamp()+interval '210 seconds'
    WHERE world_id=$1 AND year=$2 AND week=$3 AND show_id=$4`,[...p,job.show_id,token]);
   return {kind:"SHOW",scope,job,token};
  }
  const dialogueJobs=await tx.query<DialogueJob>(`
   WITH ranked AS (
    SELECT promotion_id,player_id,state,
     greatest(0,ceil(extract(epoch FROM claim_until-clock_timestamp())))::integer AS retry_after,
     dense_rank() OVER (ORDER BY promotion_id) AS promotion_order
    FROM ppw_world_update_dialogue_jobs WHERE world_id=$1 AND year=$2 AND week=$3
   ), queue AS (
    SELECT ranked.*,max(promotion_order) OVER () AS promotions FROM ranked
   )
   SELECT promotion_id,player_id,state,retry_after FROM queue
   WHERE state IN ('WAITING','PROCESSING')
   ORDER BY (state='PROCESSING') DESC,
    mod(promotion_order+($2::bigint-1)*52+$3::bigint-2,promotions),promotion_id LIMIT 1`,p);
  const dialogueJob=dialogueJobs[0];
  if(dialogueJob){
   if(dialogueJob.state==="PROCESSING"&&dialogueJob.retry_after>0)
    return {kind:"WAIT",retryAfterSeconds:dialogueJob.retry_after};
   if(dialogueJob.state==="PROCESSING"||hasDialogueProvider){
    await tx.query(`UPDATE ppw_world_update_dialogue_jobs SET state='PROCESSING',claim_token=$5,
     claim_until=clock_timestamp()+interval '120 seconds'
     WHERE world_id=$1 AND year=$2 AND week=$3 AND promotion_id=$4`,[...p,dialogueJob.promotion_id,token]);
    return {kind:"DIALOGUE",scope,job:dialogueJob,token};
   }
   // No dialogue provider is enabled; keep deterministic fallback without adding an empty round-trip.
   await tx.query(`UPDATE ppw_world_update_dialogue_jobs SET state='FALLBACK',claim_token=NULL,claim_until=NULL
    WHERE world_id=$1 AND year=$2 AND week=$3 AND state='WAITING'`,p);
  }
  if(run.public_state==="PROCESSING"&&run.retry_after>0)return {kind:"WAIT",retryAfterSeconds:run.retry_after};
  if(deps.advice&&run.public_state==="WAITING"){
   const advice=await claimRightHandEditorial(tx,scope);
   if(advice){
    if(advice.editorial_state==="PROCESSING"&&advice.retry_after>0)
     return {kind:"WAIT",retryAfterSeconds:advice.retry_after};
    return {kind:"ADVICE",scope,job:advice};
   }
  }
  await tx.query(`UPDATE ppw_world_update_runs SET public_state='PROCESSING',public_claim_token=$4,
   public_claim_until=clock_timestamp()+interval '90 seconds'
   WHERE world_id=$1 AND year=$2 AND week=$3 AND state='ACTIVE'`,[...p,token]);
  return {kind:"PUBLIC",scope,token};
 });
 if(claim.kind==="NONE")return null;
 if(claim.kind==="DONE")return outcome("PUBLISHED");
 if(claim.kind==="WAIT")return processing(claim.retryAfterSeconds);
 if(claim.kind==="SHOW"){
  const {scope,job,token}=claim;
  let state="FALLBACK";
  try{
   const result=await (deps.generate??loadRingsideCommentary)(pool,{worldId:scope.worldId,
    promotionId:job.promotion_id,playerId:job.player_id,showId:job.show_id},
    deps.resultsIncentive?.selected?undefined:deps.terraKey,deps.transport??fetch,"OPENAI","UPDATE",token,
    deps.resultsIncentive?.selected&&!deps.resultsIncentive.config?undefined:deps.gemini,deps.resultsIncentive?.config);
   if(result.status==="ready")state="READY";
  }catch{/* Official certified result remains the fallback. */}
  const saved=await withWorldTransaction(pool,async tx=>{
   const jobs=await tx.query(`UPDATE ppw_world_update_jobs SET state=$6,claim_token=NULL,claim_until=NULL
    WHERE world_id=$1 AND year=$2 AND week=$3 AND show_id=$4 AND claim_token=$5 AND state='PROCESSING'
    RETURNING show_id`,[scope.worldId,scope.year,scope.week,job.show_id,token,state]);
   if(jobs.length&&state==="FALLBACK"){
    // Close an interrupted nested claim. A stale worker's fenced write
    // cannot replace the certified fallback after the World reopens.
    await tx.query(`UPDATE ppw_ringside_reports SET state='FAILED',claim_until=least(claim_until,clock_timestamp()),updated_at=now(),
     editorial_diagnostics=(CASE WHEN jsonb_array_length(editorial_diagnostics)>=4
       THEN editorial_diagnostics-0 ELSE editorial_diagnostics END)||
      jsonb_build_array(jsonb_build_object('model',model,'outcome','FAILED','reason','INTERRUPTED',
       'elapsedMs',NULL,'providerCalls',NULL,'inputTokens',NULL,'outputTokens',NULL))
     WHERE world_id=$1 AND promotion_id=$2 AND show_id=$3 AND state='PENDING'`,
     [scope.worldId,job.promotion_id,job.show_id]);
   }
   return jobs.length>0;
  });
  return saved?outcome("LIMIT_REACHED","PREPARE_SHOW_ARTICLE",[],
   {state:state==="FALLBACK"?"FALLBACK":job.state==="PROCESSING"?"RECOVERED":"READY"}):processing();
 }
 if(claim.kind==="DIALOGUE"){
  const {scope,job,token}=claim;
  let state:"READY"|"FALLBACK"="FALLBACK";
  if(hasDialogueProvider){
   try{
    const result=await (deps.dialogue??processPromotionWeeklyCorrespondence)(pool,{
     worldId:scope.worldId,year:scope.year,week:scope.week,
     promotionId:job.promotion_id,playerId:job.player_id,updateToken:token
    },{routine:deps.dialogueRoutine,complex:deps.dialogueComplex?.config},deps.transport??fetch);
    if(result.status==="READY")state="READY";
   }catch{/* Deterministic wrestler correspondence remains available. */}
  }
  const saved=await withWorldTransaction(pool,async tx=>{
   const jobs=await tx.query(`UPDATE ppw_world_update_dialogue_jobs SET state=$6,claim_token=NULL,claim_until=NULL
    WHERE world_id=$1 AND year=$2 AND week=$3 AND promotion_id=$4 AND claim_token=$5 AND state='PROCESSING'
    RETURNING promotion_id`,[scope.worldId,scope.year,scope.week,job.promotion_id,token,state]);
   if(jobs.length){
    // Close any interrupted pending correspondence claims for this promotion
    // so deterministic fallback publishes cleanly and late workers are fenced out.
    await tx.query(`UPDATE ppw_backstage_requests SET
      editorial_reply_state=CASE WHEN editorial_reply_state='PENDING' THEN 'FAILED' ELSE editorial_reply_state END,
      editorial_reply_text=CASE WHEN editorial_reply_state='PENDING' THEN NULL ELSE editorial_reply_text END,
      editorial_reply_model=CASE WHEN editorial_reply_state='PENDING' THEN NULL ELSE editorial_reply_model END,
      editorial_reply_week_index=CASE WHEN editorial_reply_state='PENDING' THEN NULL ELSE editorial_reply_week_index END,
      editorial_message_state=CASE WHEN editorial_message_state='PENDING' THEN 'FAILED' ELSE editorial_message_state END,
      editorial_message_text=CASE WHEN editorial_message_state='PENDING' THEN NULL ELSE editorial_message_text END,
      editorial_message_model=CASE WHEN editorial_message_state='PENDING' THEN NULL ELSE editorial_message_model END
     WHERE world_id=$1 AND promotion_id=$2
      AND (editorial_reply_state='PENDING' OR editorial_message_state='PENDING')`,
     [scope.worldId,job.promotion_id]);
   }
   return jobs.length>0;
  });
  return saved?outcome("LIMIT_REACHED","PREPARE_WRESTLER_CORRESPONDENCE",[],
   {state:state==="FALLBACK"?"FALLBACK":job.state==="PROCESSING"?"RECOVERED":"READY"}):processing();
 }
 if(claim.kind==="ADVICE"){
  const state=await finishRightHandEditorial(pool,claim.scope,claim.job,deps.advice!,deps.transport??fetch);
  return state?outcome("LIMIT_REACHED","PREPARE_RIGHT_HAND",[],{state}):processing();
 }
 if(claim.kind!=="PUBLIC")throw Error("Unknown World update stage");
 const {scope,token}=claim,p=[scope.worldId,scope.year,scope.week];
 let state="FALLBACK";
 if(deps.mediaIncentive?.selected?deps.mediaIncentive.config:deps.groqKey||deps.terraKey){
  try{
   const result=await (deps.publish??publishWeeklyWorldEditorial)(pool,scope,deps.mediaIncentive?.selected?"":deps.groqKey??"",deps.transport??fetch,
    deps.mediaIncentive?.selected?undefined:deps.terraKey,token,deps.mediaIncentive?.config);
   if(result.state==="READY"||result.state==="EMPTY")state="READY";
   else if(result.state==="SKIPPED"){
    const existing=await withSqlClient(pool,db=>db.query<{state:string}>(
     "SELECT state FROM ppw_weekly_world_editorial WHERE world_id=$1 AND year=$2 AND week=$3",p));
    if(["READY","EMPTY"].includes(existing[0]?.state??""))state="READY";
   }
  }catch{/* Certified public news remains available. */}
 }
 return withWorldTransaction(pool,async tx=>{
  await tx.query("SELECT world_id FROM ppw_worlds WHERE world_id=$1 FOR UPDATE",[scope.worldId]);
  const saved=await tx.query(`
   WITH finished AS (
    UPDATE ppw_world_update_runs SET state='COMPLETE',public_state=$5,
   public_claim_token=NULL,public_claim_until=NULL,finished_at=clock_timestamp()
   WHERE world_id=$1 AND year=$2 AND week=$3 AND public_claim_token=$4 AND state='ACTIVE'
   AND NOT EXISTS(SELECT 1 FROM ppw_world_update_jobs j WHERE j.world_id=$1 AND j.year=$2 AND j.week=$3
    AND j.state IN ('WAITING','PROCESSING'))
   AND NOT EXISTS(SELECT 1 FROM ppw_world_update_dialogue_jobs d WHERE d.world_id=$1 AND d.year=$2 AND d.week=$3
    AND d.state IN ('WAITING','PROCESSING')) RETURNING world_id
   ), fallback AS (
    UPDATE ppw_right_hand_packets h SET editorial_state='FALLBACK',claim_token=NULL,claim_until=NULL
    FROM finished f WHERE h.world_id=f.world_id AND h.week_index=($2::integer-1)*52+$3::integer
     AND h.editorial_state IN ('WAITING','PROCESSING')
   )
   SELECT world_id FROM finished`,[...p,token,state]);
  if(!saved.length)return processing();
  await tx.query(`UPDATE ppw_weekly_world_editorial SET state='FAILED',diagnostic='INTERRUPTED',
   completed_at=clock_timestamp() WHERE world_id=$1 AND year=$2 AND week=$3 AND state='PENDING'`,p);
  await tx.query(`UPDATE ppw_backstage_requests SET
    editorial_reply_state=CASE WHEN editorial_reply_state='PENDING' THEN 'FAILED' ELSE editorial_reply_state END,
    editorial_message_state=CASE WHEN editorial_message_state='PENDING' THEN 'FAILED' ELSE editorial_message_state END
   WHERE world_id=$1 AND (editorial_reply_state='PENDING' OR editorial_message_state='PENDING')`,[scope.worldId]);
  // Reopen the private message receipt only at the atomic weekly publication.
  // Applies to both accepted editorial text and deterministic fallback replies.
  const completedWeek=(scope.year-1)*52+scope.week-1;
  await tx.query(`UPDATE ppw_backstage_requests SET read_week_index=NULL
   WHERE world_id=$1 AND personality_voice AND responded_week_index=$2
    AND decision IS NOT NULL AND read_week_index IS NOT NULL`,[scope.worldId,completedWeek]);
  const [opened]=await tx.query<{pending:boolean}>(`
   UPDATE ppw_worlds SET phase='OPEN',revision=revision+1 WHERE world_id=$1 AND phase='UPDATING'
   RETURNING EXISTS(SELECT FROM ppw_account_suspensions s WHERE s.world_id=$1 AND s.transfer_pending) AS pending`,
   [scope.worldId]);
  if(!opened)throw Error("World update could not reopen booking");
  if(opened.pending){
   await tx.query("SAVEPOINT pending_handover",[]);
   try{await finalizePendingHandovers(tx,scope.worldId);}
   catch{
    await tx.query("ROLLBACK TO SAVEPOINT pending_handover",[]);
    console.warn("PPW suspended account handover is pending");
   }
   await tx.query("RELEASE SAVEPOINT pending_handover",[]);
  }
  return outcome("PUBLISHED","PUBLISH_WORLD_EDITION",[],{state:state==="READY"?"READY":"FALLBACK"});
 });
}
