import {withSqlClient} from "./postgres.js";
import type {TransactionPool} from "./transaction.js";
import type {EditorialDispatchFence} from "./editorial-dispatch-fence.js";
import {requestOpenAiIncentiveEditorial} from "./openai-incentive-editorial.js";
import type {OpenAiIncentive} from "../domain/openai-incentive-policy.js";
import {wrestlerTraits} from "../domain/wrestler-personality.js";
import {backstageReplyTones,wrestlerVoiceDirection} from "../domain/wrestler-editorial-voice.js";

type Scope={worldId:string;promotionId:string;playerId:string;conversationId:string;revision:number};
type DialogueContext={person_id:string;name:string;character:string|null;morale:number|null;
 career_stage:string|null;trust:number|null;kind:string;
 previous:readonly {kind:string;decision:string;status:string}[]};

/** Called only after applying the existing Talk decision. The extra voice
 * does not create a reply, promise, effect, state transition or new action. */
export async function enrichBackstageDialogue(pool:TransactionPool,scope:Scope,
 config:OpenAiIncentive,transport:typeof fetch=fetch){
 const params=[scope.worldId,scope.promotionId,scope.playerId,scope.conversationId,scope.revision];
 const active= `
   FROM ppw_worlds w JOIN ppw_promotion_controls c ON c.world_id=w.world_id
    AND c.promotion_id=$2 AND c.player_id=$3 AND c.active
   JOIN ppw_memberships m ON m.world_id=c.world_id AND m.player_id=c.player_id AND m.status='ACTIVE'
   WHERE w.world_id=$1 AND w.phase='OPEN' AND w.revision=$5 AND w.next_lock_at>clock_timestamp()`;
 const claim=await withSqlClient(pool,db=>db.query<DialogueContext&Record<string,unknown>>(`
  WITH claimed AS (
   UPDATE ppw_backstage_requests SET editorial_reply_tone=-1
   WHERE world_id=$1 AND promotion_id=$2 AND request_id=$4
    AND personality_voice AND decision='TALK' AND status='ANSWERED'
    AND editorial_reply_tone IS NULL AND EXISTS(SELECT 1 ${active}
     AND responded_week_index=(w.year-1)*52+w.week-1)
   RETURNING person_id,kind,responded_week_index
  )
  SELECT p.person_id,p.name,p.morale,p.career_stage,reply.kind,t.trust,
   persona.persona->>'gimmickId' AS character,
   coalesce((SELECT jsonb_agg(earlier ORDER BY earlier.created_week_index DESC,earlier.request_id DESC)
    FROM (SELECT kind,decision,status,created_week_index,request_id FROM ppw_backstage_requests
     WHERE world_id=$1 AND promotion_id=$2 AND person_id=reply.person_id
      AND responded_week_index<reply.responded_week_index
      AND (settled_week_index<reply.responded_week_index OR status IN ('ANSWERED','DECLINED'))
     ORDER BY created_week_index DESC,request_id DESC LIMIT 3) earlier),'[]'::jsonb) AS previous
  FROM claimed reply JOIN ppw_people p ON p.world_id=$1 AND p.person_id=reply.person_id
  LEFT JOIN ppw_portable_personas persona ON persona.world_id=p.world_id AND persona.person_id=p.person_id
  LEFT JOIN ppw_backstage_promotion_trust t ON t.world_id=$1 AND t.promotion_id=$2 AND t.person_id=p.person_id`,params));
 const facts=claim[0];
 if(!facts)return;
 const fence:EditorialDispatchFence=async(db,lock)=>(await db.query(`
  SELECT 1 FROM ppw_backstage_requests request
  WHERE request.world_id=$1 AND request.promotion_id=$2 AND request.request_id=$4
   AND request.decision='TALK' AND request.status='ANSWERED' AND request.editorial_reply_tone=-1
   AND EXISTS(SELECT 1 ${active}) ${lock?"FOR UPDATE OF request":""}`,params)).length===1;
 const context={
  name:facts.name,voice:wrestlerVoiceDirection(facts.person_id,facts.name,facts.character),
  careerStage:facts.career_stage,morale:facts.morale,professionalTraits:wrestlerTraits(facts.person_id),
  trust:facts.trust,topic:facts.kind,decision:"TALK",
  previous:facts.previous.map(({kind,decision,status})=>({kind,decision,status})),
  options:backstageReplyTones
 };
 const body={
  max_completion_tokens:320,
  messages:[{role:"system",content:"Choose the closing inflection that best fits this fictional wrestler's tone and the documented decision to talk. Respect settled promises and unresolved discussions. The options are indexed from zero. Return only {tone: integer}; the manager's decision and wrestler's reply are already fixed."},
   {role:"user",content:JSON.stringify(context)}],
  response_format:{type:"json_schema",json_schema:{name:"ppw_backstage_reply_tone",strict:true,
   schema:{type:"object",additionalProperties:false,required:["tone"],properties:{tone:{type:"integer",enum:[0,1,2]}}}}}
 };
 const response=await requestOpenAiIncentiveEditorial({config,body,pool,transport,fence,
  signal:AbortSignal.timeout(8000)});
 if(!response.ok)return;
 const raw=await response.text();
 if(raw.length>8000)return;
 const answer=JSON.parse(raw)?.choices?.[0];
 if(answer?.finish_reason!=="stop"||typeof answer.message?.content!=="string"||
  answer.message.content.length>80)return;
 const output=JSON.parse(answer.message.content);
 if(!output||Object.keys(output).length!==1||![0,1,2].includes(output.tone))return;
 await withSqlClient(pool,db=>db.query(`
  UPDATE ppw_backstage_requests SET editorial_reply_tone=$6
  WHERE world_id=$1 AND promotion_id=$2 AND request_id=$4 AND editorial_reply_tone=-1
   AND status='ANSWERED' AND decision='TALK' AND EXISTS(SELECT 1 ${active})`,[...params,output.tone]));
}
