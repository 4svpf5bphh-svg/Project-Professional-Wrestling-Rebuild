import {requireSignedEffect} from "./world-access-authorization.js";

/** One explicit shared weekly consultation. No page-load calls or World mutations. */
import {createHash} from "node:crypto";
import type {TransactionPool} from "./transaction.js";
import {withSqlClient,withSqlEffect} from "./postgres.js";
import {readStaffWorkspace} from "./staff-workspace.js";
import {readWorldMail,type WorldMail} from "./backstage-world-mail.js";
import {postShowVoiceEnabled} from "./postshow-voice-batches.js";
import {requestGroqEditorial} from "./groq-ai-director.js";
import {paidPreviewEnabled,requestOpenAiEditorialPreview} from "./openai-editorial-preview.js";
import {requestOpenAiIncentiveEditorial} from "./openai-incentive-editorial.js";
import {openAiIncentiveRoute,type OpenAiIncentive} from "../domain/openai-incentive-policy.js";
import {requestGeminiEditorial} from "./gemini-editorial.js";
import {geminiEditorialConfig,geminiStaffGroqBackupKey,type GeminiEditorialConfig} from "../domain/gemini-editorial-policy.js";
import {EditorialClaimLost,type EditorialDispatchFence} from "./editorial-dispatch-fence.js";
import {consultationMessages,consultationResponseFormat,validateConsultation,consultationCacheCopy,
 type ConsultationAnchor,type StaffConsultation} from "../domain/staff-consultation.js";
type Scope={worldId:string;promotionId:string;playerId:string};
type Office=Awaited<ReturnType<typeof readStaffWorkspace>>;
type Cached={week_index:number;digest:string;state:string;copy_json:unknown;expired:boolean};
const rank={ACTION:0,WATCH:1,CLEAR:2} as const;
export function consultationAnchors(office:Office,mails:readonly WorldMail[]):ConsultationAnchor[]{
 const staff=office.meetings.filter(m=>m.staffName&&m.personality&&m.urgency!=="CLEAR")
  .sort((a,b)=>rank[a.urgency]-rank[b.urgency]||a.role.localeCompare(b.role)).slice(0,3);
 const anchors:ConsultationAnchor[]=staff.map(m=>({
  key:"staff-"+m.role,role:m.role,staffName:m.staffName!,personality:m.personality!,
  specialism:m.specialism,observation:m.message.slice(0,340),nextStep:m.nextStep.slice(0,340),
  options:m.consultationOptions,target:m.target,
  ...(office.financialAdvice&&["TALENT_MANAGER","PRODUCTION","SCOUT"].includes(m.role)?{
   financialEvidence:{
    weeklyCommercialIncome:office.financialAdvice.weeklyIncome,
    weeklyCommittedCosts:office.financialAdvice.weeklyCosts,
    operatingRoomBeforeEvents:office.financialAdvice.operatingRoom
   }}:{})
 }));
 const debate=mails.find(m=>m.kind==="STAFF"&&m.canDisagree&&!m.disagreementResponse&&m.staffDebate);
 if(debate?.staffDebate)for(const [role,member] of [
  ["MEDICAL",debate.staffDebate.medical],["CREATIVE",debate.staffDebate.creative]] as const){
  anchors.push({key:"debate-"+role,role,staffName:member.name,personality:member.personality,
   specialism:null,observation:member.position.slice(0,340),nextStep:debate.body.slice(0,340),
   mailId:debate.id,target:role==="MEDICAL"?"roster":"programmes",
   options:role==="MEDICAL"?[
    "Review the actual fatigue warning and all existing clearance restrictions before physical booking.",
    "Consider a lighter schedule and non-physical presentation; reassess actual fatigue rather than assuming recovery."
   ]:[
    "Write a different, non-physical chapter for the existing programme that respects the Medical concern.",
    "Consider a meaningful ending or a fresh motive, without requiring another demanding match."
   ]});
 }
 return anchors;
}
type StaffProvider="GROQ"|"OPENAI"|"GEMINI"|"INCENTIVE";
/** Exactly one primary request and, only for explicitly opted-in Gemini
 * consultations, one bounded Groq backup. Reuse the same advisory validator. */
export async function generateStaffConsultationItems(anchors:readonly ConsultationAnchor[],input:{
 provider:StaffProvider;key:string;pool:TransactionPool;transport:typeof fetch;
 gemini?:GeminiEditorialConfig;incentive?:OpenAiIncentive;groqBackupKey?:string;fence:EditorialDispatchFence;
 now?:()=>number
}):Promise<StaffConsultation["items"]>{
 if(anchors.length===0||!input.key.trim())return [];
 const {pool,transport,fence}=input,now=input.now??Date.now,start=now();
 const body={temperature:0.55,reasoning_effort:"low",
  max_completion_tokens:input.provider==="INCENTIVE"?2200:900,
  response_format:consultationResponseFormat(anchors),messages:consultationMessages(anchors,input.provider==="INCENTIVE")};
 const groq=(key:string)=>requestGroqEditorial({task:"STAFF_ADVICE",key,pool,transport,fence,
  signal:AbortSignal.timeout(12000),body:{...body,reasoning_format:"hidden",max_completion_tokens:650}});
 async function accepted(response:Response){
  if(!response.ok)return [];
  const raw=await response.text();
  if(raw.length>12000)return [];
  try{
   const choices=JSON.parse(raw)?.choices;
   const message=choices?.[0];
   if(input.provider==="INCENTIVE"&&(!Array.isArray(choices)||choices.length!==1||message?.finish_reason!=="stop"))return [];
   if(message?.finish_reason==="length"||typeof message?.message?.content!=="string"||
    message.message.content.length>3600)return [];
   return validateConsultation(anchors,JSON.parse(message.message.content),input.provider==="INCENTIVE");
  }catch{return [];}
 }
 try{
  const response=input.provider==="INCENTIVE"&&input.incentive?
   await requestOpenAiIncentiveEditorial({config:input.incentive,pool,transport,fence,
    signal:AbortSignal.timeout(45000),body}):
   input.provider==="GEMINI"&&input.gemini?
   await requestGeminiEditorial({config:input.gemini,pool,transport,fence,
    signal:AbortSignal.timeout(30000),body}):
   input.provider==="OPENAI"?await requestOpenAiEditorialPreview({key:input.key,enabled:true,pool,transport,fence,
    signal:AbortSignal.timeout(30000),body,feature:"STAFF_CONSULTATION"}):
   input.provider==="GROQ"?await groq(input.key):null;
  const items=response?await accepted(response):[];
  if(items.length)return items; // Never repeat an accepted consultation, even partial.
 }catch(error){if(error instanceof EditorialClaimLost)return [];}
 if(input.provider!=="GEMINI"||!input.gemini||!input.groqBackupKey||now()-start>24000)return [];
 try{return await accepted(await groq(input.groqBackupKey));}catch{return [];}
}
export async function readStaffConsultation(pool:TransactionPool,scope:Scope,
 config:{enabled?:boolean;key?:string;transport?:typeof fetch;provider?:"GROQ"|"OPENAI"|"GEMINI";gemini?:GeminiEditorialConfig}={}):Promise<StaffConsultation>{
 const office=await readStaffWorkspace(pool,scope);
 const result=(status:StaffConsultation["status"],items:StaffConsultation["items"]=[])=>({
  status,year:office.year,week:office.week,revision:office.worldRevision,items});
 const gemini=config.gemini??geminiEditorialConfig(process.env,scope.worldId,"STAFF_CONSULTATION");
 const selection=config.provider===undefined&&config.enabled===undefined?
  openAiIncentiveRoute(process.env,scope.worldId,"STAFF"):undefined;
 const provider:StaffProvider=selection?.selected?"INCENTIVE":
  config.provider??(config.enabled===undefined?(gemini?"GEMINI":"OPENAI"):"GROQ");
 const enabled=config.enabled??(provider==="INCENTIVE"?!!selection?.config:provider==="GEMINI"?!!gemini:provider==="OPENAI"?paidPreviewEnabled(process.env)&&process.env.PPW_AI_BENCHMARK_PREVIEW!=="YES":postShowVoiceEnabled(process.env,scope.worldId));
 if(!office.canEdit||!enabled)return result("UNAVAILABLE");
 // Only the explicit consultation action calls this function. The existing
 // per-promotion/week claim is shared by Staff and Backstage. Routine page
 // reads and deterministic reports remain free.
 const key=config.key??(provider==="INCENTIVE"?selection?.config?.key:provider==="GEMINI"?gemini?.key:provider==="OPENAI"?process.env.OPENAI_API_KEY:process.env.GROQ_API_KEY);
 if(!key||(provider==="GEMINI"&&!gemini))return result("UNAVAILABLE");
 const mail=await withSqlClient(pool,tx=>readWorldMail(tx,scope));
 const anchors=consultationAnchors(office,mail);
 if(!anchors.length)return result("FALLBACK");
 const week=(office.year-1)*52+office.week-1;
 const digest=createHash("sha256").update(JSON.stringify({
  anchors,employees:office.employees.map(e=>e.employmentId).sort()
 })).digest("hex");
 const params=[scope.worldId,scope.promotionId,scope.playerId,week,digest,office.worldRevision];
 const cached=await withSqlClient(pool,tx=>tx.query<Cached&Record<string,unknown>>(`
  SELECT s.week_index,s.digest,s.state,s.copy_json,
   s.claimed_at < clock_timestamp()-interval '45 seconds' AS expired
  FROM ppw_staff_consultations s JOIN ppw_worlds w ON w.world_id=s.world_id
  JOIN ppw_promotion_controls c ON c.world_id=s.world_id AND c.promotion_id=s.promotion_id
   AND c.player_id=s.player_id AND c.active
  JOIN ppw_memberships m ON m.world_id=s.world_id AND m.player_id=s.player_id AND m.status='ACTIVE'
  WHERE s.world_id=$1 AND s.promotion_id=$2 AND s.player_id=$3
   AND w.revision=$4 AND w.phase='OPEN' AND w.next_lock_at>clock_timestamp()`,
  [...params.slice(0,3),office.worldRevision]));
 const existing=cached[0];
 if(existing&&existing.week_index>=week){
  if(existing.week_index!==week||existing.digest!==digest)return result("FALLBACK");
  if(existing.state==="PENDING")return result(existing.expired?"FALLBACK":"PENDING");
  const items=validateConsultation(anchors,existing.copy_json,true);
  return result(existing.state==="READY"&&items.length?"READY":"FALLBACK",items);
 }
 // Atomic claim, once per game week across both screens and devices.
 const claims=await withSqlEffect(pool,tx=>tx.query<{week_index:number}>(`
  INSERT INTO ppw_staff_consultations(world_id,promotion_id,player_id,week_index,digest,state)
  SELECT w.world_id,c.promotion_id,c.player_id,$4,$5,'PENDING'
  FROM ppw_worlds w JOIN ppw_promotion_controls c ON c.world_id=w.world_id
   AND c.promotion_id=$2 AND c.player_id=$3 AND c.active
  JOIN ppw_memberships m ON m.world_id=w.world_id AND m.player_id=c.player_id AND m.status='ACTIVE'
  WHERE w.world_id=$1 AND w.phase='OPEN' AND w.next_lock_at>clock_timestamp()
   AND (w.year-1)*52+w.week-1=$4 AND w.revision=$6
  ON CONFLICT(world_id,promotion_id,player_id) DO UPDATE
   SET week_index=EXCLUDED.week_index,digest=EXCLUDED.digest,state='PENDING',copy_json=NULL,
    claimed_at=clock_timestamp()
   WHERE ppw_staff_consultations.week_index<EXCLUDED.week_index
  RETURNING week_index`,params));
 if(claims.length!==1)return result("PENDING");
 const fence:EditorialDispatchFence=async(db,lock)=>{
  const active=await db.query(`
   SELECT 1 FROM ppw_staff_consultations s JOIN ppw_worlds w ON w.world_id=s.world_id
   JOIN ppw_promotion_controls c ON c.world_id=s.world_id AND c.promotion_id=s.promotion_id
    AND c.player_id=s.player_id AND c.active
   JOIN ppw_memberships m ON m.world_id=s.world_id AND m.player_id=s.player_id AND m.status='ACTIVE'
   WHERE s.world_id=$1 AND s.promotion_id=$2 AND s.player_id=$3
    AND s.week_index=$4 AND s.digest=$5 AND s.state='PENDING'
    AND s.claimed_at>clock_timestamp()-interval '45 seconds'
    AND w.revision=$6 AND w.phase='OPEN' AND w.next_lock_at>clock_timestamp()
   ${lock?"FOR UPDATE OF s":""}`,params);
  return active.length===1;
 };
 const items=await generateStaffConsultationItems(anchors,{provider,key,pool,gemini,incentive:selection?.config,
  transport:async(...args)=>{
   await requireSignedEffect(pool);
   return (config.transport??fetch)(...args);
  },fence,
  groqBackupKey:provider==="GEMINI"?geminiStaffGroqBackupKey(process.env,scope.worldId):undefined});
 const copy=items.length?JSON.stringify(consultationCacheCopy(anchors,items)):null;
 try{
  const settled=await withSqlEffect(pool,tx=>tx.query<{week_index:number}>(`
   UPDATE ppw_staff_consultations s SET state=$6,copy_json=$7::jsonb
   WHERE s.world_id=$1 AND s.promotion_id=$2 AND s.player_id=$3
    AND s.week_index=$4 AND s.digest=$5 AND s.state='PENDING'
    AND s.claimed_at>clock_timestamp()-interval '45 seconds'
    AND EXISTS(SELECT 1 FROM ppw_worlds w JOIN ppw_promotion_controls c ON c.world_id=w.world_id
     AND c.promotion_id=s.promotion_id AND c.player_id=s.player_id AND c.active
     JOIN ppw_memberships m ON m.world_id=w.world_id AND m.player_id=c.player_id AND m.status='ACTIVE'
     WHERE w.world_id=s.world_id AND w.revision=$8 AND w.phase='OPEN'
      AND w.next_lock_at>clock_timestamp())
   RETURNING week_index`,[...params.slice(0,5),copy?"READY":"FAILED",copy,office.worldRevision]));
  return settled.length===1?result(items.length?"READY":"FALLBACK",items):result("FALLBACK");
 }catch{return result("FALLBACK");}
}
