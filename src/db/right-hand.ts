import {unsuspendedSql} from "./world-access-authorization.js";
import {matchCastSql} from "./career-episodes.js";
import {lockerFriendsSql} from "./backstage-conversations.js";
import {randomUUID} from "node:crypto";
import {
 rightHandAdvice,rightHandContinuityCopy,rightHandSecondOpinion,
 type RightHandBrief,type RightHandCharacter,type RightHandContinuity,
 type RightHandEvidence,type RightHandPreference,
} from "../domain/right-hand.js";
import type {OpenAiIncentive} from "../domain/openai-incentive-policy.js";
import {rightHandEditorialSlots,rightHandEditorialRequest,validateRightHandEditorial,type RightHandEditorialCopy} from "../domain/right-hand-editorial.js";
import {requestOpenAiIncentiveEditorial} from "./openai-incentive-editorial.js";
import {withSqlClient,withSqlEffect} from "./postgres.js";
import type {TransactionPool} from "./transaction.js";
import type {SqlRows} from "./world-operations.js";

type Scope={worldId:string;promotionId:string;playerId:string};
type Week={worldId:string;year:number;week:number};
type PacketEvidence=Omit<RightHandEvidence,"RESULTS">&{RESULTS?:Record<string,RightHandEvidence["RESULTS"]>};
type PreferenceRow={character:RightHandCharacter;editorial_opt_in:boolean};
export type RightHandRow=PreferenceRow&{
 week_index:number;evidence:RightHandEvidence|null;continuity:RightHandContinuity|null;alternate_categories:string[]|null;
 editorial_copy?:Record<string,string|null>|null;
};

export async function saveRightHandPreference(pool:TransactionPool,scope:Scope,preference:RightHandPreference){
 return withSqlEffect(pool,async tx=>{
  const [saved]=await tx.query<PreferenceRow>(`
   INSERT INTO ppw_right_hand_preferences(world_id,promotion_id,player_id,character,editorial_opt_in)
   SELECT $1,$2,$3,$4,$5
   FROM ppw_promotion_controls c
   JOIN ppw_memberships m USING(world_id,player_id)
   JOIN ppw_promotions p USING(world_id,promotion_id)
   WHERE c.world_id=$1 AND c.promotion_id=$2 AND c.player_id=$3 AND c.active
    AND m.status='ACTIVE' AND p.lifecycle='ACTIVE'
   ON CONFLICT (world_id,promotion_id,player_id) DO UPDATE
    SET character=EXCLUDED.character,editorial_opt_in=EXCLUDED.editorial_opt_in
   RETURNING character,editorial_opt_in
  `,[scope.worldId,scope.promotionId,scope.playerId,preference.character,preference.editorialOptIn]);
  if(!saved)throw Error("Promotion control required");
  return {character:saved.character,editorialOptIn:saved.editorial_opt_in};
 });
}

export function rightHandBrief(row:RightHandRow,archived=false):RightHandBrief{
 const items=rightHandAdvice(row.evidence??{},row.character,row.week_index,row.alternate_categories??[],archived).map(item=>{
   const key=item.category==="RESULTS"?"RESULTS:"+item.id:item.category;
   const copy=row.editorial_copy?.[key];
   return typeof copy==="string"&&copy?{...item,copy}:item;
  });
 const second=archived?undefined:rightHandSecondOpinion(items,row.evidence??{},row.character,row.week_index);
 return {character:row.character,editorialOptIn:row.editorial_opt_in,weekIndex:row.week_index,items,
  continuity:rightHandContinuityCopy(row.continuity??undefined,row.character),...(archived?{archived}:{}),
  ...(second?{secondOpinion:second}:{}),
 };
}

/** Joined to the existing owner overview. Evidence checks run only for a
 * selected owner with a published current packet. Results stay in Ringside. */
export const currentRightHandSql=(world:string,promotion:string,player:string,category?:string)=>`
 SELECT option.character,option.editorial_opt_in,clock.idx AS week_index,
  CASE WHEN packet.week_index IS NOT NULL THEN (
   SELECT jsonb_object_agg(e.key,e.value) FROM jsonb_each(packet.evidence-'RESULTS') e
   WHERE e.value=(live.evidence->e.key) ${category?`AND e.key IN (${category})`:""}
  ) END AS evidence,packet.continuity,packet.alternate_categories,
  CASE WHEN packet.week_index IS NOT NULL THEN (
   SELECT jsonb_object_agg(e.key,packet.editorial_copy->e.key->>option.character)
   FROM jsonb_each(packet.evidence-'RESULTS') e
   WHERE e.value=(live.evidence->e.key) AND packet.editorial_copy ? e.key ${category?`AND e.key IN (${category})`:""}
  ) END AS editorial_copy
 FROM ppw_right_hand_preferences option
 CROSS JOIN LATERAL (SELECT (${world}.year-1)*52+${world}.week-1 AS idx) clock
 LEFT JOIN ppw_right_hand_packets packet ON NOT packet.handover_private AND packet.world_id=option.world_id
  AND packet.promotion_id=option.promotion_id AND packet.player_id=option.player_id
  AND packet.week_index=clock.idx AND ${world}.phase='OPEN'
  AND packet.editorial_state IN ('READY','FALLBACK')
 LEFT JOIN LATERAL (SELECT CASE WHEN packet.week_index IS NOT NULL THEN
   ppw_right_hand_evidence(${world}.world_id,option.promotion_id,${world}.year,${world}.week)
  END AS evidence OFFSET 0) live ON true
 WHERE option.world_id=${world}.world_id AND option.promotion_id=${promotion} AND option.player_id=${player}
`;

export function rightHandColumn(world:string,promotion:string,player:string,category:string,alias=true){
 return `(SELECT to_jsonb(advice) FROM (${currentRightHandSql(world,promotion,player,category)}) advice)${
  alias?" AS right_hand":""}`;
}

export function rightHandView(row:RightHandRow|null|undefined,showId?:string):{rightHand?:RightHandBrief}{
 if(!row)return {};
 const brief=rightHandBrief({...row,continuity:null});
 // Page-scoped briefs show only that page's items, so no second opinion.
 delete brief.secondOpinion;
 if(showId)brief.items=brief.items.filter(item=>item.category==="MEDICAL"||item.id===showId);
 return brief.items.length?{rightHand:brief}:{};
}

const scopeSql=`
 FROM ppw_worlds w
 JOIN ppw_promotion_controls c ON c.world_id=w.world_id AND c.promotion_id=$2 AND c.player_id=$3 AND c.active
 JOIN ppw_memberships m ON m.world_id=c.world_id AND m.player_id=c.player_id AND m.status='ACTIVE'
 JOIN ppw_promotions p ON p.world_id=c.world_id AND p.promotion_id=c.promotion_id AND p.lifecycle='ACTIVE'
`;

export function readRightHandHistory(pool:TransactionPool,scope:Scope){
 return withSqlClient(pool,async tx=>{
  const rows=await tx.query<RightHandRow>(`
   SELECT packet.character,option.editorial_opt_in,packet.week_index,packet.evidence-'RESULTS' AS evidence,
    packet.continuity,packet.alternate_categories,
    (SELECT jsonb_object_agg(e.key,e.value->>packet.character) FROM jsonb_each(packet.editorial_copy) e
     WHERE e.key NOT LIKE 'RESULTS:%') AS editorial_copy
   ${scopeSql}
   JOIN ppw_right_hand_preferences option ON option.world_id=c.world_id
    AND option.promotion_id=c.promotion_id AND option.player_id=c.player_id
   JOIN ppw_right_hand_packets packet ON NOT packet.handover_private AND packet.world_id=c.world_id
    AND packet.promotion_id=c.promotion_id AND packet.player_id=c.player_id
   WHERE w.world_id=$1 AND packet.week_index<(w.year-1)*52+w.week-1
    AND packet.editorial_state IN ('READY','FALLBACK') AND packet.evidence-'RESULTS'<>'{}'
   ORDER BY packet.week_index DESC LIMIT 6
  `,[scope.worldId,scope.promotionId,scope.playerId]);
  return rows.map(row=>rightHandBrief(row,true));
 });
}

export function hasRightHandResultsSql(show:string,player:string,promotion:string){
 return `CASE WHEN ${show}.promotion_id=${promotion} THEN EXISTS(
  SELECT 1 FROM ppw_right_hand_packets packet
  JOIN ppw_worlds w ON w.world_id=packet.world_id
  WHERE NOT packet.handover_private AND packet.world_id=${show}.world_id AND packet.promotion_id=${promotion}
   AND packet.player_id=${player} AND packet.week_index=(${show}.year-1)*52+${show}.week
   AND packet.evidence->'RESULTS' ? ${show}.show_id AND packet.editorial_state IN ('READY','FALLBACK')
   AND (packet.week_index<(w.year-1)*52+w.week-1 OR
    (packet.week_index=(w.year-1)*52+w.week-1 AND w.phase='OPEN'))
 ) END`;
}

export function readRightHandResults(pool:TransactionPool,scope:Scope,showId:string){
 return withSqlClient(pool,async tx=>{
  const [row]=await tx.query<RightHandRow>(`
   SELECT CASE WHEN packet.week_index=(w.year-1)*52+w.week-1 THEN option.character ELSE packet.character END AS character,
    option.editorial_opt_in,packet.week_index,jsonb_build_object('RESULTS',packet.evidence->'RESULTS'->$4::text) AS evidence,
    NULL::jsonb AS continuity,packet.alternate_categories,
    jsonb_build_object('RESULTS:'||$4::text,packet.editorial_copy->('RESULTS:'||$4::text)->>
     (CASE WHEN packet.week_index=(w.year-1)*52+w.week-1 THEN option.character ELSE packet.character END)) AS editorial_copy
   ${scopeSql}
   JOIN ppw_right_hand_preferences option ON option.world_id=c.world_id
    AND option.promotion_id=c.promotion_id AND option.player_id=c.player_id
   JOIN ppw_completed_shows s ON s.world_id=c.world_id AND s.promotion_id=c.promotion_id AND s.show_id=$4
   JOIN ppw_right_hand_packets packet ON NOT packet.handover_private AND packet.world_id=c.world_id AND packet.promotion_id=c.promotion_id
    AND packet.player_id=c.player_id AND packet.week_index=(s.year-1)*52+s.week
   WHERE w.world_id=$1 AND packet.evidence->'RESULTS' ? $4 AND (
    packet.week_index<(w.year-1)*52+w.week-1 OR
    (packet.week_index=(w.year-1)*52+w.week-1 AND w.phase='OPEN'))
    AND packet.editorial_state IN ('READY','FALLBACK')
  `,[scope.worldId,scope.promotionId,scope.playerId,showId]);
  return row?rightHandBrief(row):null;
 });
}

/** Insert immutable snapshots alongside the week-completed ledger event.
 * $2/$3 are the certified year/week. $5 indicates deferred publication. */
export const rightHandRolloverSql=`
 WITH period AS (
  SELECT ($2::integer-1)*52+$3::integer AS idx,
   CASE WHEN $3::integer=52 THEN $2::integer+1 ELSE $2::integer END AS yr,
   CASE WHEN $3::integer=52 THEN 1 ELSE $3::integer+1 END AS wk
 ), owners AS MATERIALIZED (
  SELECT f.*,period.idx,period.yr,period.wk,
   ppw_right_hand_snapshot(f.world_id,f.promotion_id,period.yr,period.wk) AS evidence
  FROM ppw_right_hand_preferences f CROSS JOIN period
  JOIN ppw_promotion_controls c USING(world_id,promotion_id,player_id)
  JOIN ppw_memberships m USING(world_id,player_id)
  JOIN ppw_promotions p USING(world_id,promotion_id)
  WHERE f.world_id=$1 AND c.active AND m.status='ACTIVE' AND p.lifecycle='ACTIVE'
 ), retained AS (
  DELETE FROM ppw_right_hand_packets old USING period
  WHERE old.world_id=$1 AND old.week_index<period.idx-12
 ), snapshots AS (
  INSERT INTO ppw_right_hand_packets(world_id,promotion_id,player_id,week_index,evidence,character,continuity,editorial_state)
  SELECT o.world_id,o.promotion_id,o.player_id,o.idx,o.evidence,o.character,
   CASE WHEN base.fact IS NULL OR base.fact->>'category'='BACKSTAGE' THEN base.fact
    ELSE base.fact||jsonb_build_object('record',jsonb_build_object(
     'taken',track.taken+(base.fact->>'state' IN ('SIGNED','DEVELOPED','FILLED'))::integer,
     'ignored',track.ignored+(base.fact->>'state' IN ('STILL_OPEN','REPEATED'))::integer)) END,
   CASE WHEN $5::boolean AND o.editorial_opt_in
    AND o.evidence ?| array['CONTRACT','BOOK','VENUE','PROGRAMME','FINANCE','RESULTS']
    THEN 'WAITING' ELSE 'FALLBACK' END
  FROM owners o
  LEFT JOIN LATERAL (
   SELECT jsonb_build_object('category','BACKSTAGE','state','FOLLOW_UP','name',left(person.name,80),
    'decision',r.decision,'status',r.status,'result',result.verdict,'due',r.due_week_index) AS fact
   FROM ppw_backstage_requests r JOIN ppw_people person USING(world_id,person_id)
   LEFT JOIN LATERAL (
    SELECT CASE WHEN m.actual_winner_side IS NULL THEN 'NO_WINNER'
     WHEN member.side=m.actual_winner_side THEN 'WIN' ELSE 'LOSS' END AS verdict
    FROM ppw_completed_shows sh JOIN ppw_completed_show_matches m USING(world_id,show_id)
    JOIN ppw_card_slots s ON s.world_id=m.world_id AND s.draft_id=m.show_id AND s.slot_id=m.match_id
    LEFT JOIN ppw_booking_drafts d ON d.world_id=sh.world_id AND d.draft_id=sh.show_id
    CROSS JOIN LATERAL (${matchCastSql("s")}) member
    WHERE sh.world_id=o.world_id AND sh.promotion_id=o.promotion_id AND sh.year=$2 AND sh.week=$3
     AND member.person=r.person_id
    ORDER BY d.show_day DESC NULLS LAST,sh.show_id DESC,m.position DESC LIMIT 1
   ) result ON TRUE
   WHERE r.world_id=o.world_id AND r.promotion_id=o.promotion_id AND r.kind='LOSS_STREAK'
    AND r.decision IN ('TALK','PROMISE_APPEARANCE') AND r.responded_week_index BETWEEN o.idx-3 AND o.idx-1
    AND (r.responded_week_index=o.idx-1 OR r.settled_week_index=o.idx-1 OR result.verdict IS NOT NULL)
   ORDER BY r.responded_week_index DESC,r.request_id LIMIT 1
  ) follow ON TRUE
  LEFT JOIN ppw_right_hand_packets prior ON NOT prior.handover_private AND prior.world_id=o.world_id AND prior.promotion_id=o.promotion_id
   AND prior.player_id=o.player_id AND prior.week_index=o.idx-1
  -- MPR11.9 3.6b: a promise broken last week cooled the wrestler's friends too.
  LEFT JOIN LATERAL (
   SELECT jsonb_build_object('category','BACKSTAGE','state','RIPPLE','name',left(person.name,80),
    'friends',(SELECT coalesce(jsonb_agg(left(f.name,80)),'[]'::jsonb) FROM (${lockerFriendsSql("o.world_id","o.promotion_id","r.person_id","o.idx-1")}) f)) AS fact
   FROM ppw_backstage_requests r JOIN ppw_people person USING(world_id,person_id)
   WHERE r.world_id=o.world_id AND r.promotion_id=o.promotion_id AND r.status='BROKEN'
    AND r.trust_delta<0 AND r.settled_week_index=o.idx-1
   ORDER BY r.request_id LIMIT 1
  ) ripple ON TRUE
  LEFT JOIN LATERAL (SELECT
   CASE
     WHEN follow.fact IS NOT NULL THEN follow.fact
     WHEN jsonb_array_length(coalesce(ripple.fact->'friends','[]'::jsonb))>0 THEN ripple.fact
     WHEN prior.evidence ? 'CONTRACT' AND EXISTS(
      SELECT 1 FROM ppw_signed_service_windows service WHERE service.world_id=o.world_id
       AND service.promotion_id=o.promotion_id AND service.person_id=prior.evidence->'CONTRACT'->>'person'
       AND service.status='SIGNED' AND service.family<>'ONE_OFF'
       AND (service.remaining_dates>0 OR service.family='EXCLUSIVE')
       AND service.start_week_index<=o.idx+4
       AND service.expires_week_index>(prior.evidence->'CONTRACT'->>'expires')::integer
       AND (service.is_renewal OR service.start_week_index>=prior.week_index)
     ) THEN '{"category":"CONTRACT","state":"SIGNED"}'::jsonb
     WHEN (prior.evidence->'PROGRAMME'->>'repetition')::numeric>=2
      AND prior.evidence->'PROGRAMME'->>'id'=o.evidence->'PROGRAMME'->>'id'
      AND (o.evidence->'PROGRAMME'->>'repetition')::numeric>=2
      AND (o.evidence->'PROGRAMME'->>'activities')::integer>(prior.evidence->'PROGRAMME'->>'activities')::integer
      THEN '{"category":"PROGRAMME","state":"REPEATED"}'::jsonb
     WHEN prior.evidence ? 'PROGRAMME' AND EXISTS(
      SELECT 1 FROM ppw_programmes story WHERE story.world_id=o.world_id AND story.promotion_id=o.promotion_id
       AND story.programme_id=prior.evidence->'PROGRAMME'->>'id'
       AND story.activity_count>(prior.evidence->'PROGRAMME'->>'activities')::integer
     ) THEN '{"category":"PROGRAMME","state":"DEVELOPED"}'::jsonb
     WHEN prior.evidence ? 'STAFF' AND EXISTS(
      SELECT 1 FROM ppw_staff_employments staff WHERE staff.world_id=o.world_id AND staff.promotion_id=o.promotion_id
       AND staff.status='ACTIVE' AND staff.start_week_index BETWEEN prior.week_index AND o.idx
     ) THEN '{"category":"STAFF","state":"FILLED"}'::jsonb
     WHEN prior.evidence->'CONTRACT'->>'id'=o.evidence->'CONTRACT'->>'id'
      THEN jsonb_build_object('category','CONTRACT','state','STILL_OPEN','name',left(o.evidence->'CONTRACT'->>'name',80),
       'weeks',CASE WHEN prior.continuity->>'state'='STILL_OPEN' AND prior.continuity->>'category'='CONTRACT'
        THEN coalesce((prior.continuity->>'weeks')::integer,1)+1 ELSE 1 END)
    END AS fact) base ON TRUE
  -- The adviser's track record: follow-ups acted on or left alone across retained packets.
  CROSS JOIN LATERAL (
   SELECT count(*) FILTER (WHERE h.continuity->>'state' IN ('SIGNED','DEVELOPED','FILLED'))::integer AS taken,
    count(*) FILTER (WHERE h.continuity->>'state' IN ('STILL_OPEN','REPEATED'))::integer AS ignored
   FROM ppw_right_hand_packets h WHERE NOT h.handover_private AND h.world_id=o.world_id
    AND h.promotion_id=o.promotion_id AND h.player_id=o.player_id AND h.week_index BETWEEN o.idx-12 AND o.idx-1
  ) track
  WHERE o.evidence<>'{}'
  ON CONFLICT DO NOTHING
 )
 INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
 VALUES($1,$2,$3,'WORLD_WEEK_COMPLETED',$4::jsonb)
`;

type Claimed={promotion_id:string;player_id:string;evidence:PacketEvidence;continuity:RightHandContinuity|null;
 editorial_state:string;retry_after:number;eligible:boolean;token:string};

export async function claimRightHandEditorial(tx:SqlRows,scope:Week){
 const weekIndex=(scope.year-1)*52+scope.week;
 const [job]=await tx.query<Omit<Claimed,"token">>(`
  WITH queue AS (
   SELECT h.promotion_id,h.player_id,h.evidence,h.continuity,h.editorial_state,
    greatest(0,ceil(extract(epoch FROM h.claim_until-clock_timestamp())))::integer AS retry_after,
    f.editorial_opt_in AND c.active AND m.status='ACTIVE' AND p.lifecycle='ACTIVE' AS eligible,
    row_number() OVER (ORDER BY h.promotion_id,h.player_id) AS turn,count(*) OVER () AS total
   FROM ppw_right_hand_packets h JOIN ppw_right_hand_preferences f USING(world_id,promotion_id,player_id)
   JOIN ppw_promotion_controls c USING(world_id,promotion_id,player_id)
   JOIN ppw_memberships m USING(world_id,player_id)
   JOIN ppw_promotions p USING(world_id,promotion_id)
   WHERE h.world_id=$1 AND h.week_index=$2 AND h.editorial_state IN ('WAITING','PROCESSING')
  )
  SELECT selected.promotion_id,selected.player_id,
    CASE WHEN creative.context IS NOT NULL THEN jsonb_set(selected.evidence,'{PROGRAMME,editorialContext}',creative.context)
     ELSE selected.evidence END AS evidence,
    selected.continuity,selected.editorial_state,selected.retry_after,selected.eligible
   FROM (SELECT * FROM queue ORDER BY (editorial_state='PROCESSING') DESC,mod(turn+$2::bigint-2,total),promotion_id,player_id LIMIT 1) selected
   LEFT JOIN LATERAL (
    SELECT jsonb_build_object('blueprint',left(s.creative_intent->>'blueprintId',80),
     'format',s.programme_format,'cast',coalesce((
      SELECT jsonb_agg(to_jsonb(cast_member)) FROM (
       SELECT left(p.name,100) AS name,r.side
       FROM ppw_programme_participants r JOIN ppw_people p USING(world_id,person_id)
       WHERE r.world_id=s.world_id AND r.promotion_id=s.promotion_id AND r.programme_id=s.programme_id
       ORDER BY r.side,r.person_id LIMIT 8
      ) cast_member),'[]'::jsonb)) AS context
    FROM ppw_programmes s
    WHERE selected.eligible AND s.world_id=$1 AND s.promotion_id=selected.promotion_id
     AND s.programme_id=selected.evidence->'PROGRAMME'->>'id'
   ) creative ON true
 `,[scope.worldId,weekIndex]);
 if(!job)return null;
 const token=randomUUID();
 if(job.editorial_state!=="PROCESSING"||job.retry_after<=0){
  await tx.query(`UPDATE ppw_right_hand_packets SET editorial_state='PROCESSING',claim_token=$5,
   claim_until=clock_timestamp()+interval '65 seconds'
   WHERE world_id=$1 AND week_index=$2 AND promotion_id=$3 AND player_id=$4
  `,[scope.worldId,weekIndex,job.promotion_id,job.player_id,token]);
 }
 return {...job,token};
}

export async function finishRightHandEditorial(pool:TransactionPool,scope:Week,job:Claimed,
 config:OpenAiIncentive,transport:typeof fetch){
 const weekIndex=(scope.year-1)*52+scope.week;
 const params=[scope.worldId,weekIndex,job.promotion_id,job.player_id,job.token];
 let editorial:RightHandEditorialCopy={};
 const slots=rightHandEditorialSlots(job.evidence);
 if(job.eligible&&job.editorial_state==="WAITING"&&slots.length){
  try{
   const response=await requestOpenAiIncentiveEditorial({config,pool,transport,
    signal:AbortSignal.timeout(40_000),
    fence:async(db,lock)=>(await db.query(`
     SELECT 1 FROM ppw_right_hand_packets h
     JOIN ppw_right_hand_preferences f USING(world_id,promotion_id,player_id)
     JOIN ppw_promotion_controls c USING(world_id,promotion_id,player_id)
     JOIN ppw_memberships m USING(world_id,player_id)
     JOIN ppw_promotions p USING(world_id,promotion_id)
     JOIN ppw_worlds w USING(world_id)
     JOIN ppw_world_update_runs run ON run.world_id=h.world_id AND (run.year-1)*52+run.week=h.week_index
      AND run.state='ACTIVE' AND run.public_state='WAITING'
     WHERE h.world_id=$1 AND h.week_index=$2 AND h.promotion_id=$3 AND h.player_id=$4
      AND h.claim_token=$5 AND h.editorial_state='PROCESSING' AND h.claim_until>clock_timestamp()
      AND w.phase='UPDATING' AND (w.year-1)*52+w.week-1=$2
      AND f.editorial_opt_in AND c.active AND m.status='ACTIVE' AND p.lifecycle='ACTIVE'
      AND ${unsuspendedSql("h.world_id","h.player_id")}
     ${lock?"FOR UPDATE OF h":""}`,params)).length===1,
    body:rightHandEditorialRequest(slots,job.continuity),
   });
   if(response.ok){
    const packet=await response.json() as {choices?:{finish_reason?:string;message?:{content?:string}}[]};
    const first=packet.choices?.[0],content=first?.message?.content;
    if(first?.finish_reason==="stop"&&typeof content==="string"&&content.length<=20000){
     editorial=validateRightHandEditorial(slots,JSON.parse(content));
    }
   }
  }catch{/* The deterministic packet is already durable. */}
 }
 const state=Object.keys(editorial).length?"READY":"FALLBACK";
 const saved=await withSqlEffect(pool,db=>db.query(`
  UPDATE ppw_right_hand_packets SET editorial_state=$6,editorial_copy=$7::jsonb,alternate_categories='{}',
   claim_token=NULL,claim_until=NULL
  WHERE world_id=$1 AND week_index=$2 AND promotion_id=$3 AND player_id=$4 AND claim_token=$5
   AND editorial_state='PROCESSING' AND claim_until>clock_timestamp() RETURNING week_index
 `,[...params,state,JSON.stringify(editorial)]));
 return saved.length?state:null;
}
