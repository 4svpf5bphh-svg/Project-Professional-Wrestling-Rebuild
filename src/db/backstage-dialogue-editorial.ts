import {unsuspendedSql} from "./world-access-authorization.js";
import {matchCastSql} from "./career-episodes.js";
import {withSqlClient} from "./postgres.js";
import type {TransactionPool} from "./transaction.js";
import {EditorialClaimLost,type EditorialDispatchFence} from "./editorial-dispatch-fence.js";
import {requestOpenAiIncentiveEditorial} from "./openai-incentive-editorial.js";
import type {OpenAiIncentive} from "../domain/openai-incentive-policy.js";
import {requestGeminiEditorial} from "./gemini-editorial.js";
import {GEMINI_DIALOGUE_MODEL,type GeminiEditorialConfig} from "../domain/gemini-editorial-policy.js";
import type {GroqUsage} from "../domain/ai-director.js";
import {careerAmbitionNotes,wrestlerCareerAmbition,wrestlerPersonality,wrestlerTraits,wrestlerTraitLabels}
 from "../domain/wrestler-personality.js";
import {managementWeek,type BackstageManagementContext} from "../domain/backstage-management-context.js";
import {backstageMessage,backstageReply,type BackstageDecision,type BackstageKind}
 from "../domain/backstage-conversations.js";
import {
 buildWrestlerCorrespondenceBatchPayload,
 complexWrestlerDialogue,
 validateWrestlerCorrespondenceBatch,
 correspondenceVoiceDirection,
 type WrestlerCorrespondenceItem,
 type WrestlerCorrespondenceMode,
 type WrestlerInterveningEvent
} from "../domain/wrestler-editorial-voice.js";

export type WeeklyCorrespondenceScope={
 worldId:string;year:number;week:number;
 promotionId:string;playerId:string;updateToken:string;
};

export type WeeklyCorrespondenceRoutes={
 routine?:GeminiEditorialConfig;
 complex?:OpenAiIncentive;
};

export type WeeklyCorrespondenceSummary={
 status:"READY"|"FALLBACK"|"SKIPPED";
 itemsClaimed:number;
 itemsAccepted:number;
 routineCalls:number;
 complexCalls:number;
 routineTokens:number;
 complexTokens:number;
};

const MAX_REPLIES_PER_PROMOTION=4;
const MAX_INCOMING_PER_PROMOTION=4;
const ROUTINE_TIMEOUT_MS=40_000;
const COMPLEX_TIMEOUT_MS=55_000;
const INVOCATION_BUDGET_MS=105_000;

type ClaimedRow={
 mode:WrestlerCorrespondenceMode;
 request_id:string;
 person_id:string;
 name:string;
 ring_name:string|null;
 gimmick:string|null;
 alignment:string|null;
 promotion_name:string;
 morale:number|null;
 recognition:number|null;
 fatigue:number|null;
 safety:number|null;
 career_stage:string|null;
 trust:number|null;
 kind:BackstageKind;
 decision:BackstageDecision|null;
 status:string;
 created_week_index:number;
 personality_bank?:boolean;
 due_week_index:number|null;
 partner_name:string|null;
 relevant_title:string|null;
 observed_match_shows:number|null;
 observed_featured_shows:number|null;
 observed_average_crowd:number|string|null;
 observed_absent_weeks:number|null;
 observed_losses:number|null;
 working_verified_shows:number|null;
 working_trust_delta:number|null;
 team_verified_matches:number|null;
 rival_verified_matches:number|null;
 rival_professional_trust:number|string|null;
 management_context:BackstageManagementContext|null;
 active_programme:{format:string;otherNames:string|null;heat:number|null}|null;
 previous:readonly {kind:string;decision:string|null;status:string}[];
 intervening_matches:readonly {show_name:string;crowd_response:number|null;won:boolean|null;draw:boolean;opponents:string[]|null;partners:string[]|null}[];
 intervening_segments:readonly {show_name:string;crowd_response:number|null;partners:string[]|null}[];
};

function crowdBand(score:number|null|undefined):WrestlerInterveningEvent["crowdBand"]{
 if(typeof score!=="number"||!Number.isFinite(score))return undefined;
 if(score>=80)return "HOT";
 if(score>=65)return "SOLID";
 if(score>=45)return "MIXED";
 return "QUIET";
}

function buildItem(row:ClaimedRow,key:string):WrestlerCorrespondenceItem{
 const traits=wrestlerTraits(row.person_id);
 const personality=wrestlerPersonality(row.person_id);
 const ambition=wrestlerCareerAmbition(traits,{
  stage:row.career_stage,recognition:row.recognition,fatigue:row.fatigue
 });
 const speaker={personId:row.person_id,name:row.name,character:row.gimmick};
 const prior=row.previous[0];
 const canonicalFallback=row.mode==="INCOMING"
  ?backstageMessage(row.kind,{
    observedMatchShows:row.observed_match_shows,
    averageCrowd:row.observed_average_crowd===null?null:Number(row.observed_average_crowd),
    partnerName:row.partner_name??undefined,
    verifiedSinglesShows:row.rival_verified_matches,
    professionalTrust:row.rival_professional_trust===null?null:Number(row.rival_professional_trust),
    verifiedTagShows:row.team_verified_matches,
    workingVerifiedShows:row.working_verified_shows,
    workingTrustDelta:row.working_trust_delta,
    observedAbsentWeeks:row.observed_absent_weeks,
    observedLosses:row.observed_losses,
    relevantTitle:row.relevant_title,
    managementContext:row.management_context,
    careerStage:row.career_stage as "PROSPECT"|"PRIME"|"VETERAN"|"SPECIAL_ATTRACTION"|null,
    createdWeekIndex:row.created_week_index,
    personality,
    ...(row.personality_bank?{personalityBank:true}:{})
   },row.request_id,speaker)
  :(row.status==="PROMISED"&&row.due_week_index!==null
    ?`I'll look for it on the card by ${managementWeek(row.due_week_index)}.`
    :backstageReply(row.decision!,row.status,row.kind,speaker));

 const events:WrestlerInterveningEvent[]=[];
 if(row.mode==="REPLY"){
  for(const m of (row.intervening_matches??[]).slice(0,2)){
   events.push({
    showName:m.show_name,kind:"MATCH",
    ...(m.opponents?.length?{opponents:m.opponents.slice(0,4)}:{}),
    ...(m.partners?.length?{partners:m.partners.slice(0,3)}:{}),
    result:m.draw?"DRAW":m.won===true?"WON":m.won===false?"LOST":"FEATURED",
    crowdBand:crowdBand(m.crowd_response)
   });
  }
  for(const s of (row.intervening_segments??[]).slice(0,Math.max(0,2-events.length))){
   events.push({
    showName:s.show_name,kind:"SEGMENT",
    ...(s.partners?.length?{partners:s.partners.slice(0,4)}:{}),
    result:"FEATURED",
    crowdBand:crowdBand(s.crowd_response)
   });
  }
 }
 return {
  key,requestId:row.request_id,mode:row.mode,personId:row.person_id,
  name:row.name,ringName:row.ring_name,gimmick:row.gimmick,alignment:row.alignment,
  promotionName:row.promotion_name,
  voiceDirection:correspondenceVoiceDirection(row.person_id,row.name,row.ring_name,row.gimmick),
  personality,
  traits:traits.map(t=>wrestlerTraitLabels[t]),
  careerStage:row.career_stage,
  careerAmbition:ambition?careerAmbitionNotes[ambition].label:null,
  morale:row.morale!==null?Math.round(row.morale):null,
  trust:row.trust!==null?Math.round(row.trust):50,
  // Safety is a ring-work stat, not a person's professionalism. Do not mislabel it.
  professionalism:null,
  kind:row.kind,decision:row.decision,status:row.status,
  dueWeekLabel:row.status==="PROMISED"&&row.due_week_index!==null?managementWeek(row.due_week_index):null,
  partnerName:row.partner_name,relevantTitle:row.relevant_title,
  evidence:{
   observedMatchShows:row.observed_match_shows,
   observedFeaturedShows:row.observed_featured_shows,
   averageCrowd:row.observed_average_crowd===null?null:Number(row.observed_average_crowd),
   observedAbsentWeeks:row.observed_absent_weeks,
   observedLosses:row.observed_losses,
   workingVerifiedShows:row.working_verified_shows,
   verifiedSinglesShows:row.rival_verified_matches,
   verifiedTagShows:row.team_verified_matches,
   merchandiseGross:row.management_context?.merchandiseGross??null,
   strongMatches:row.management_context?.strongMatches??null,
   remainingDates:row.management_context?.remainingDates??null
  },
  activeProgramme:row.active_programme,
  interveningEvents:events,
  previous:prior?row.previous.slice(0,4).map(({kind,decision,status})=>({kind,decision,status})):[],
  canonicalFallback
 };
}

/** Generate weekly incoming messages and replies for ONE human promotion during
 * World Updating. Never spans a DB transaction across network I/O, never mixes
 * promotions, and always falls back cleanly to deterministic copy. */
export async function processPromotionWeeklyCorrespondence(
 pool:TransactionPool,
 scope:WeeklyCorrespondenceScope,
 routes:WeeklyCorrespondenceRoutes,
 transport:typeof fetch=fetch,
 now:()=>number=Date.now
):Promise<WeeklyCorrespondenceSummary>{
 const {worldId,year,week,promotionId,playerId,updateToken}=scope;
 const completedWeek=(year-1)*52+week-1;
 const publishWeek=completedWeek+1;
 const empty=(status:"READY"|"FALLBACK"|"SKIPPED"):WeeklyCorrespondenceSummary=>({
  status,itemsClaimed:0,itemsAccepted:0,routineCalls:0,complexCalls:0,routineTokens:0,complexTokens:0
 });
 if(!routes.routine&&!routes.complex)return empty("FALLBACK");

 const fence:EditorialDispatchFence=async(db,lock)=>(await db.query(`
  SELECT 1 FROM ppw_world_update_dialogue_jobs j
  JOIN ppw_world_update_runs r USING(world_id,year,week)
  WHERE j.world_id=$1 AND j.year=$2 AND j.week=$3 AND j.promotion_id=$4
   AND j.player_id=$5 AND j.state='PROCESSING' AND j.claim_token=$6
   AND j.claim_until>clock_timestamp() AND r.state='ACTIVE'
   AND ${unsuspendedSql("j.world_id","j.player_id")}
  ${lock?"FOR UPDATE OF j":""}`,[worldId,year,week,promotionId,playerId,updateToken])).length===1;

 // Atomically claim ONLY this promotion's eligible weekly incoming messages
 // and unresolved replies, and hydrate bounded promotion-scoped evidence in one
 // indexed read. Never scan the whole roster or touch rival promotions.
 const claimed=await withSqlClient(pool,db=>db.query<ClaimedRow&Record<string,unknown>>(`
  WITH active_job AS (
   SELECT 1 FROM ppw_world_update_dialogue_jobs j
   JOIN ppw_world_update_runs r USING(world_id,year,week)
   WHERE j.world_id=$1 AND j.year=$3 AND j.week=$4 AND j.promotion_id=$2
    AND j.player_id=$5 AND j.state='PROCESSING' AND j.claim_token=$6
    AND j.claim_until>clock_timestamp() AND r.state='ACTIVE'
   AND ${unsuspendedSql("j.world_id","j.player_id")}
  ), reply_targets AS (
   SELECT r.request_id FROM ppw_backstage_requests r
   WHERE EXISTS(SELECT 1 FROM active_job)
    AND r.world_id=$1 AND r.promotion_id=$2 AND r.personality_voice AND NOT r.handover_private
    AND (
     (r.responded_week_index=$7 AND r.decision IS NOT NULL AND r.editorial_reply_state IS NULL)
     OR (r.settled_week_index=$7 AND r.status IN ('FULFILLED','BROKEN','EXCUSED')
      AND (r.editorial_reply_week_index IS NULL OR r.editorial_reply_week_index<$8)
      AND r.editorial_reply_state IS DISTINCT FROM 'PENDING')
    )
   ORDER BY (r.settled_week_index=$7) DESC,r.created_week_index DESC,r.request_id DESC
   LIMIT ${MAX_REPLIES_PER_PROMOTION}
  ), claimed_replies AS (
   UPDATE ppw_backstage_requests r SET editorial_reply_state='PENDING'
   FROM reply_targets t
   WHERE r.world_id=$1 AND r.promotion_id=$2 AND r.request_id=t.request_id
   RETURNING 'REPLY'::text AS mode,r.*
  ), incoming_targets AS (
   SELECT r.request_id FROM ppw_backstage_requests r
   WHERE EXISTS(SELECT 1 FROM active_job)
    AND r.world_id=$1 AND r.promotion_id=$2 AND r.personality_voice AND NOT r.handover_private
    AND r.created_week_index=$8 AND r.editorial_message_state IS NULL
   ORDER BY r.request_id DESC
   LIMIT ${MAX_INCOMING_PER_PROMOTION}
  ), claimed_incoming AS (
   UPDATE ppw_backstage_requests r SET editorial_message_state='PENDING'
   FROM incoming_targets t
   WHERE r.world_id=$1 AND r.promotion_id=$2 AND r.request_id=t.request_id
   RETURNING 'INCOMING'::text AS mode,r.*
  ), all_claimed AS (
   SELECT * FROM claimed_replies UNION ALL SELECT * FROM claimed_incoming
  ), week_shows AS MATERIALIZED (
   SELECT sh.show_id,coalesce(d.show_name,promo.name) AS show_name
   FROM ppw_completed_shows sh
   JOIN ppw_promotions promo ON promo.world_id=sh.world_id AND promo.promotion_id=sh.promotion_id
   LEFT JOIN ppw_booking_drafts d ON d.world_id=sh.world_id AND d.draft_id=sh.show_id
   WHERE sh.world_id=$1 AND sh.promotion_id=$2 AND sh.year=$3 AND sh.week=$4
  )
  SELECT c.mode,c.request_id,c.person_id,p.name,
   persona.persona->>'personaName' AS ring_name,
   coalesce(persona.persona->>'gimmickId',p.portable_gimmick_id) AS gimmick,
   coalesce(persona.persona->>'alignment',p.default_alignment) AS alignment,
   promo.name AS promotion_name,
   p.morale,p.recognition,p.fatigue,p.safety,
   coalesce(c.career_stage_at_request,p.career_stage) AS career_stage,
   t.trust,c.kind,c.decision,c.status,c.created_week_index,c.personality_bank,c.due_week_index,
   rel.name AS partner_name,c.relevant_title,
   c.observed_match_shows,c.observed_featured_shows,c.observed_average_crowd,
   c.observed_absent_weeks,c.observed_losses,c.working_verified_shows,c.working_trust_delta,
   c.team_verified_matches,c.rival_verified_matches,c.rival_professional_trust,
   c.management_context,
   (SELECT jsonb_build_object(
     'format',coalesce(prog.programme_format,'RIVALRY'),
     'heat',round(prog.heat::numeric)::integer,
     'otherNames',(SELECT string_agg(coalesce(op.name,ot.name),', ' ORDER BY ref.position)
      FROM ppw_programme_side_refs ref
      LEFT JOIN ppw_people op ON op.world_id=ref.world_id AND ref.ref_kind='PERSON' AND op.person_id=ref.ref_id
      LEFT JOIN ppw_tag_teams ot ON ot.world_id=ref.world_id AND ref.ref_kind='TEAM' AND ot.team_id=ref.ref_id
      WHERE ref.world_id=prog.world_id AND ref.promotion_id=prog.promotion_id
       AND ref.programme_id=prog.programme_id AND ref.side<>mem.side)
    )
    FROM ppw_programme_participants mem
    JOIN ppw_programmes prog USING(world_id,promotion_id,programme_id)
    WHERE mem.world_id=$1 AND mem.promotion_id=$2 AND mem.person_id=c.person_id
     AND prog.status='ACTIVE'
    ORDER BY prog.heat DESC NULLS LAST,prog.programme_id LIMIT 1) AS active_programme,
   coalesce((SELECT jsonb_agg(earlier ORDER BY earlier.created_week_index DESC,earlier.request_id DESC)
    FROM (SELECT r2.kind,r2.decision,r2.status,r2.created_week_index,r2.request_id
     FROM ppw_backstage_requests r2
     WHERE r2.world_id=$1 AND r2.promotion_id=$2 AND r2.person_id=c.person_id
      AND r2.request_id<>c.request_id AND r2.created_week_index<=$7 AND NOT r2.handover_private
     ORDER BY r2.created_week_index DESC,r2.request_id DESC LIMIT 4) earlier),'[]'::jsonb) AS previous,
   coalesce((SELECT jsonb_agg(jsonb_build_object(
     'show_name',ws.show_name,'crowd_response',m.crowd_response,
     'draw',m.actual_winner_side IS NULL,
     'won',CASE WHEN m.actual_winner_side IS NULL THEN NULL
       ELSE (self_part.side)=m.actual_winner_side END,
     'opponents',(SELECT jsonb_agg(op.name ORDER BY op.name)
      FROM (${matchCastSql('slot')}) other
      JOIN ppw_people op ON op.world_id=$1 AND op.person_id=other.person
      WHERE other.person<>c.person_id
       AND coalesce(other.side,'')<>coalesce(self_part.side,'')),
     'partners',(SELECT jsonb_agg(pt.name ORDER BY pt.name)
      FROM (${matchCastSql('slot')}) other
      JOIN ppw_people pt ON pt.world_id=$1 AND pt.person_id=other.person
      WHERE other.person<>c.person_id
       AND coalesce(other.side,'')=coalesce(self_part.side,''))
    ) ORDER BY m.position DESC)
    FROM week_shows ws
    JOIN ppw_completed_show_matches m ON m.world_id=$1 AND m.show_id=ws.show_id
    JOIN ppw_card_slots slot ON slot.world_id=$1 AND slot.draft_id=ws.show_id AND slot.slot_id=m.match_id
    CROSS JOIN LATERAL (${matchCastSql('slot')}) self_part
    WHERE c.mode='REPLY' AND self_part.person=c.person_id),'[]'::jsonb) AS intervening_matches,
   coalesce((SELECT jsonb_agg(jsonb_build_object(
     'show_name',ws.show_name,'crowd_response',seg.crowd_response,
     'partners',(SELECT jsonb_agg(pt.name ORDER BY pt.name)
      FROM jsonb_array_elements_text(
       CASE WHEN jsonb_typeof(slot.payload->'actorIds')='array' THEN slot.payload->'actorIds' ELSE '[]'::jsonb END
      ) actor_id
      JOIN ppw_people pt ON pt.world_id=$1 AND pt.person_id=actor_id
      WHERE actor_id<>c.person_id)
    ) ORDER BY seg.position DESC)
    FROM week_shows ws
    JOIN ppw_completed_show_segments seg ON seg.world_id=$1 AND seg.show_id=ws.show_id
     AND seg.authored_outcome='HAPPENS'
    JOIN ppw_card_slots slot ON slot.world_id=$1 AND slot.draft_id=ws.show_id AND slot.slot_id=seg.slot_id
    WHERE c.mode='REPLY'
     AND jsonb_typeof(slot.payload->'actorIds')='array'
     AND slot.payload->'actorIds' ? c.person_id),'[]'::jsonb) AS intervening_segments
  FROM all_claimed c
  JOIN ppw_people p ON p.world_id=$1 AND p.person_id=c.person_id
  JOIN ppw_promotions promo ON promo.world_id=$1 AND promo.promotion_id=$2
  LEFT JOIN ppw_portable_personas persona ON persona.world_id=$1 AND persona.person_id=c.person_id
  LEFT JOIN ppw_backstage_promotion_trust t ON t.world_id=$1 AND t.promotion_id=$2 AND t.person_id=c.person_id
  LEFT JOIN ppw_people rel ON rel.world_id=$1 AND rel.person_id=c.related_person_id
 `,[worldId,promotionId,year,week,playerId,updateToken,completedWeek,publishWeek]));

 if(!claimed.length)return empty("SKIPPED");

 const items:WrestlerCorrespondenceItem[]=claimed.map((row,i)=>
  buildItem(row,(row.mode==="REPLY"?"r":"m")+i));
 const routineItems:WrestlerCorrespondenceItem[]=[];
 const complexItems:WrestlerCorrespondenceItem[]=[];
 for(const item of items){
  const isComplex=complexWrestlerDialogue({
   kind:item.kind,status:item.status,trust:item.trust,morale:item.morale,
   managementCase:!!claimed.find(r=>r.request_id===item.requestId&&r.mode===item.mode)?.management_context,
   previous:item.previous
  });
  if(isComplex)complexItems.push(item);
  else routineItems.push(item);
 }

 const started=now();
 const acceptedByKey=new Map<string,{text:string;model:string}>();
 let routineCalls=0,complexCalls=0,routineTokens=0,complexTokens=0;
 let lostClaim=false;

 async function runBatch(batch:readonly WrestlerCorrespondenceItem[],tier:"ROUTINE"|"COMPLEX"){
  if(!batch.length||lostClaim)return;
  const remaining=INVOCATION_BUDGET_MS-(now()-started);
  if(remaining<5_000)return;
  const timeout=Math.min(tier==="ROUTINE"?ROUTINE_TIMEOUT_MS:COMPLEX_TIMEOUT_MS,remaining);
  const body=buildWrestlerCorrespondenceBatchPayload(batch);
  const signal=AbortSignal.timeout(timeout);
  let observed:GroqUsage|null=null;
  let response:Response|null=null;
  const model=tier==="ROUTINE"?GEMINI_DIALOGUE_MODEL:"gpt-6.1-sol";
  try{
   if(tier==="ROUTINE"){
    if(routes.routine?.model!==GEMINI_DIALOGUE_MODEL)return;
    routineCalls++;
    response=await requestGeminiEditorial({
     config:routes.routine,body,pool,transport,fence,signal,
     observeUsage:u=>{observed=u;}
    });
   }else{
    if(!routes.complex)return;
    complexCalls++;
    response=await requestOpenAiIncentiveEditorial({
     config:routes.complex,body,pool,transport,fence,signal,
     observeUsage:u=>{observed=u;}
    });
   }
  }catch(error){
   if(error instanceof EditorialClaimLost){lostClaim=true;return;}
   return;
  }
  if(observed){
   const total=(observed as GroqUsage).inputTokens+(observed as GroqUsage).outputTokens;
   if(tier==="ROUTINE")routineTokens+=total;
   else complexTokens+=total;
  }
  if(!response||!response.ok)return;
  const raw=await response.text();
  if(raw.length>24000)return;
  try{
   const envelope=JSON.parse(raw);
   const choices=envelope?.choices;
   if(!Array.isArray(choices)||choices.length!==1||choices[0]?.finish_reason!=="stop"||
    typeof choices[0].message?.content!=="string")return;
   const content=choices[0].message.content.trim();
   const fenced=content.match(/^```(?:json)?[ \t]*\r?\n([\s\S]+?)\r?\n```$/i);
   const decoded=JSON.parse(fenced?.[1]??content);
   const validated=validateWrestlerCorrespondenceBatch(batch,decoded);
   for(const [k,text] of Object.entries(validated.accepted))acceptedByKey.set(k,{text,model});
  }catch{/* Malformed JSON preserves deterministic fallback. */}
 }

 await runBatch(routineItems,"ROUTINE");
 await runBatch(complexItems,"COMPLEX");
 if(lostClaim)return {
  status:"SKIPPED",itemsClaimed:items.length,itemsAccepted:0,
  routineCalls,complexCalls,routineTokens,complexTokens
 };

 // Persist accepted editorial copy and close unaccepted/unconfigured claims
 // in bounded, lease-fenced updates (at most 1 write per mode).
 const replyUpdates=items.filter(i=>i.mode==="REPLY").map(i=>{
  const hit=acceptedByKey.get(i.key);
  return {request_id:i.requestId,text:hit?.text??null,model:hit?.model??null,state:hit?"READY":"FAILED"};
 });
 const incomingUpdates=items.filter(i=>i.mode==="INCOMING").map(i=>{
  const hit=acceptedByKey.get(i.key);
  return {request_id:i.requestId,text:hit?.text??null,model:hit?.model??null,state:hit?"READY":"FAILED"};
 });

 await withSqlClient(pool,async db=>{
  if(replyUpdates.length){
   await db.query(`
    UPDATE ppw_backstage_requests r SET
     editorial_reply_text=u.text,
     editorial_reply_model=u.model,
     editorial_reply_state=u.state,
     editorial_reply_week_index=CASE WHEN u.text IS NOT NULL THEN $8::integer ELSE NULL END
    FROM jsonb_to_recordset($7::jsonb) AS u(request_id text,text text,model text,state text)
    WHERE r.world_id=$1 AND r.promotion_id=$2 AND r.request_id=u.request_id
     AND r.editorial_reply_state='PENDING'
     AND EXISTS(SELECT 1 FROM ppw_world_update_dialogue_jobs j
      JOIN ppw_world_update_runs run USING(world_id,year,week)
      WHERE j.world_id=$1 AND j.year=$3 AND j.week=$4 AND j.promotion_id=$2
       AND j.player_id=$5 AND j.state='PROCESSING' AND j.claim_token=$6
       AND j.claim_until>clock_timestamp() AND run.state='ACTIVE')
   `,[worldId,promotionId,year,week,playerId,updateToken,JSON.stringify(replyUpdates),publishWeek]);
  }
  if(incomingUpdates.length){
   await db.query(`
    UPDATE ppw_backstage_requests r SET
     editorial_message_text=u.text,
     editorial_message_model=u.model,
     editorial_message_state=u.state
    FROM jsonb_to_recordset($7::jsonb) AS u(request_id text,text text,model text,state text)
    WHERE r.world_id=$1 AND r.promotion_id=$2 AND r.request_id=u.request_id
     AND r.editorial_message_state='PENDING'
     AND EXISTS(SELECT 1 FROM ppw_world_update_dialogue_jobs j
      JOIN ppw_world_update_runs run USING(world_id,year,week)
      WHERE j.world_id=$1 AND j.year=$3 AND j.week=$4 AND j.promotion_id=$2
       AND j.player_id=$5 AND j.state='PROCESSING' AND j.claim_token=$6
       AND j.claim_until>clock_timestamp() AND run.state='ACTIVE')
   `,[worldId,promotionId,year,week,playerId,updateToken,JSON.stringify(incomingUpdates)]);
  }
 });

 return {
  status:acceptedByKey.size>0?"READY":"FALLBACK",
  itemsClaimed:items.length,
  itemsAccepted:acceptedByKey.size,
  routineCalls,complexCalls,routineTokens,complexTokens
 };
}
