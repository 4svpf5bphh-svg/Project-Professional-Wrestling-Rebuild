import {applyWorldCommand} from "./world-commands.js";
import type {SqlRows} from "./world-operations.js";
import type {TransactionPool} from "./transaction.js";

export interface CurveballReplyInput{
 worldId:string;promotionId:string;playerId:string;mailId:string;
 requestId:string;expectedRevision:number;decision:"COMMIT"|"PASS";
}

export function replyToBackstageCurveball(pool:TransactionPool,input:CurveballReplyInput){
 if(!/^backstage-world:[a-f0-9]{32}$/.test(input.mailId)||
  !["COMMIT","PASS"].includes(input.decision))throw new Error("Invalid curveball reply");
 return applyWorldCommand(pool,{
  worldId:input.worldId,playerId:input.playerId,requestId:input.requestId,
  expectedRevision:input.expectedRevision,requiresOpenWeek:true,commandType:"BACKSTAGE_CURVEBALL_REPLY",
  execute:async tx=>{
   const status=input.decision==="COMMIT"?"COMMITTED":"DECLINED";
   const [receipt]=await tx.query<{due_week_index:number}>(`
    UPDATE ppw_backstage_curveballs c SET status=$5,
     responded_week_index=(w.year-1)*52+w.week-1
    FROM ppw_worlds w JOIN ppw_promotion_controls owner ON owner.world_id=w.world_id
     AND owner.promotion_id=$2 AND owner.player_id=$3 AND owner.active
    JOIN ppw_memberships member ON member.world_id=w.world_id AND member.player_id=$3 AND member.status='ACTIVE'
    JOIN ppw_promotions promo ON promo.world_id=w.world_id AND promo.promotion_id=$2 AND promo.lifecycle='ACTIVE'
    WHERE w.world_id=$1 AND c.world_id=w.world_id AND c.promotion_id=$2
     AND c.curveball_id=$4 AND c.status='PENDING' AND w.next_lock_at>clock_timestamp()
     AND (w.year-1)*52+w.week-1 BETWEEN c.opened_week_index AND
      CASE WHEN c.kind IN ('TRAVEL','WELLNESS') THEN c.opened_week_index ELSE c.due_week_index END
     AND (c.kind<>'TRAVEL' OR $5='COMMITTED')
     AND (c.kind<>'WELLNESS' OR $5='COMMITTED' OR EXISTS(
      SELECT 1 FROM ppw_contracts deal WHERE deal.world_id=c.world_id AND deal.contract_id=c.fine_contract_id
       AND deal.person_id=c.person_id AND deal.promotion_id=c.promotion_id AND deal.status='SIGNED'
       AND c.opened_week_index BETWEEN deal.start_week_index AND deal.expires_week_index
       AND deal.weekly_guarantee>=c.fine_amount))
    RETURNING CASE WHEN c.kind IN ('TRAVEL','WELLNESS') THEN c.opened_week_index ELSE c.due_week_index END AS due_week_index`,
   [input.worldId,input.promotionId,input.playerId,input.mailId,status]);
   if(!receipt)throw new Error("This Backstage decision is no longer available");
   return {mailId:input.mailId,status,dueWeekIndex:receipt.due_week_index};
  },
 });
}

const completedWeekSql=`
 SELECT sh.show_id,sh.promotion_id,sh.crowd_response,res.appearance_person_ids
 FROM ppw_completed_shows sh
 JOIN ppw_show_resolutions res ON res.world_id=sh.world_id AND res.show_id=sh.show_id
  AND res.promotion_id=sh.promotion_id AND res.resolved_week_index=$4
 WHERE sh.world_id=$1 AND (sh.year,sh.week)=($2,$3)
`;

/** Select at most one offer from each promotion's certified evidence, with a
 * seeded gate and a six-week common cooldown. OPEN replies are owner scoped.
 * The AI uses the same commitment, deadline and evidence rules on its own shows.
 */
export async function publishBackstageCurveballs(tx:SqlRows,worldId:string,year:number,week:number,seed:string){
 const index=(year-1)*52+week-1;
 const opened=index+1;
 await tx.query(`
 WITH finished AS MATERIALIZED (${completedWeekSql}), available AS MATERIALIZED (
  SELECT finished.*,EXISTS(
   SELECT 1 FROM ppw_promotion_controls control JOIN ppw_memberships member
    ON member.world_id=control.world_id AND member.player_id=control.player_id AND member.status='ACTIVE'
   WHERE control.world_id=$1 AND control.promotion_id=finished.promotion_id AND control.active
  ) AS human
  FROM finished JOIN ppw_promotions promo ON promo.world_id=$1
   AND promo.promotion_id=finished.promotion_id AND promo.lifecycle='ACTIVE'
  WHERE NOT EXISTS(SELECT 1 FROM ppw_backstage_curveballs recent
   WHERE recent.world_id=$1 AND recent.promotion_id=finished.promotion_id
    AND recent.opened_week_index BETWEEN greatest(1,$5-5) AND $5)
 ), evidence AS (
  SELECT a.*,source.kind,source.person_id,source.partner_id,source.deal_id,
   md5(jsonb_build_array($6::text,a.promotion_id,$5::integer,source.kind,
    a.show_id,source.person_id,source.partner_id)::text) AS draw
  FROM available a CROSS JOIN LATERAL (
   (SELECT 'CHANT'::text AS kind,person.person_id,NULL::text AS partner_id,NULL::text AS deal_id
    FROM ppw_completed_show_matches match
    JOIN ppw_card_slots slot ON slot.world_id=match.world_id AND slot.draft_id=match.show_id
     AND slot.slot_id=match.match_id
    CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(slot.payload->'participants')='array'
     THEN slot.payload->'participants' ELSE '[]'::jsonb END) performer
    JOIN ppw_people person ON person.world_id=match.world_id AND person.person_id=performer->>'personId'
    WHERE match.world_id=$1 AND match.show_id=a.show_id AND match.crowd_response>=82
     AND person.recognition<70 AND person.status='ACTIVE'
    ORDER BY match.crowd_response DESC,person.recognition,match.match_id,person.person_id LIMIT 1)
   UNION ALL
   (SELECT 'MENTOR',project.person_id,project.mentor_id,NULL
    FROM ppw_career_projects project
    JOIN ppw_people trainee ON trainee.world_id=project.world_id AND trainee.person_id=project.person_id
    JOIN ppw_people mentor ON mentor.world_id=project.world_id AND mentor.person_id=project.mentor_id
    WHERE project.world_id=$1 AND project.promotion_id=a.promotion_id
     AND NOT project.paused AND project.approach='MENTORSHIP'
     AND project.started_week_index<=$4 AND trainee.status='ACTIVE' AND mentor.status='ACTIVE'
     AND trainee.career_stage IN ('PROSPECT','PRIME') AND mentor.career_stage IN ('VETERAN','SPECIAL_ATTRACTION')
     AND mentor.match_craft>=trainee.match_craft+8
     AND a.appearance_person_ids ? project.person_id AND a.appearance_person_ids ? project.mentor_id
    ORDER BY project.person_id LIMIT 1)
   UNION ALL
   (SELECT CASE WHEN a.crowd_response>=70 THEN 'SPONSOR_OFFER' ELSE 'SPONSOR_CONFLICT' END,
     NULL,NULL,deal.deal_id
    FROM ppw_show_economics broadcast JOIN ppw_commercial_deals deal ON deal.world_id=broadcast.world_id
     AND deal.promotion_id=broadcast.promotion_id AND deal.kind='SPONSOR' AND deal.status='ACTIVE'
     AND $5 BETWEEN deal.start_week_index AND deal.end_week_index
    WHERE broadcast.world_id=$1 AND broadcast.show_id=a.show_id AND broadcast.audience_format='TV'
     AND (a.crowd_response>=70 OR a.crowd_response<55)
    ORDER BY deal.deal_id LIMIT 1)
   UNION ALL
   (SELECT 'AVAILABILITY',medical.person_id,NULL,NULL
    FROM jsonb_array_elements_text(coalesce(a.appearance_person_ids,'[]')) appeared(person_id)
    JOIN ppw_medical_absences medical ON medical.world_id=$1 AND medical.person_id=appeared.person_id
    WHERE medical.show_id=a.show_id AND medical.injured_week_index=$4
     AND medical.cleared_week_index>$5
    ORDER BY medical.person_id LIMIT 1)
   UNION ALL
   (SELECT 'TAG_BREAKOUT',pair.person_a_id,pair.person_b_id,NULL
    FROM ppw_tag_working_pair_appearances pair JOIN ppw_completed_show_matches match
     ON match.world_id=pair.world_id AND match.show_id=pair.show_id AND match.match_id=pair.match_id
    WHERE pair.world_id=$1 AND pair.show_id=a.show_id AND pair.execution_quality>=78 AND match.crowd_response>=75
    ORDER BY match.crowd_response DESC,pair.person_a_id,pair.person_b_id LIMIT 1)
   UNION ALL
   (SELECT CASE WHEN coalesce(alignment.alignment,person.default_alignment)='HEEL' AND segment.crowd_response>=82 THEN 'HEEL_BUZZ' ELSE 'MIC_BREAKOUT' END,
     person.person_id,NULL,NULL
    FROM ppw_completed_show_segments segment JOIN ppw_card_slots slot
     ON slot.world_id=segment.world_id AND slot.draft_id=segment.show_id AND slot.slot_id=segment.slot_id
    CROSS JOIN LATERAL jsonb_array_elements_text(CASE WHEN jsonb_typeof(slot.payload->'actorIds')='array' THEN slot.payload->'actorIds' ELSE '[]'::jsonb END) actor(person_id)
    JOIN ppw_people person ON person.world_id=segment.world_id AND person.person_id=actor.person_id AND person.status='ACTIVE'
    LEFT JOIN ppw_promotion_wrestler_alignments alignment ON alignment.world_id=person.world_id AND alignment.person_id=person.person_id
     AND alignment.promotion_id=a.promotion_id
    WHERE segment.world_id=$1 AND segment.show_id=a.show_id AND segment.authored_outcome='HAPPENS'
     AND segment.kind IN ('PROMO','INTERVIEW') AND segment.crowd_response>=80
     AND (person.recognition<75 OR coalesce(alignment.alignment,person.default_alignment)='HEEL')
    ORDER BY segment.crowd_response DESC,person.person_id LIMIT 1)
   UNION ALL
   (SELECT 'VETERAN_OFFER',trainee.person_id,mentor.person_id,NULL
    FROM jsonb_array_elements_text(coalesce(a.appearance_person_ids,'[]')) first_person(person_id)
    JOIN ppw_people trainee ON trainee.world_id=$1 AND trainee.person_id=first_person.person_id
     AND trainee.status='ACTIVE' AND trainee.career_stage='PROSPECT'
    CROSS JOIN LATERAL jsonb_array_elements_text(coalesce(a.appearance_person_ids,'[]')) second_person(person_id)
    JOIN ppw_people mentor ON mentor.world_id=$1 AND mentor.person_id=second_person.person_id
     AND mentor.status='ACTIVE' AND mentor.career_stage IN ('VETERAN','SPECIAL_ATTRACTION')
    WHERE mentor.person_id<>trainee.person_id AND mentor.match_craft>=trainee.match_craft+8
     AND a.crowd_response>=65
     AND NOT EXISTS(SELECT 1 FROM ppw_career_projects project WHERE project.world_id=$1
      AND project.promotion_id=a.promotion_id AND project.person_id=trainee.person_id AND NOT project.paused)
    ORDER BY mentor.match_craft DESC,trainee.person_id,mentor.person_id LIMIT 1)
   UNION ALL
   (SELECT 'TRAVEL',person.person_id,NULL,NULL
    FROM ppw_booking_drafts draft JOIN ppw_promotions promo
     ON promo.world_id=draft.world_id AND promo.promotion_id=draft.promotion_id
    CROSS JOIN LATERAL jsonb_array_elements_text(coalesce(a.appearance_person_ids,'[]')) appeared(person_id)
    JOIN ppw_people person ON person.world_id=$1 AND person.person_id=appeared.person_id AND person.status='ACTIVE'
    WHERE draft.world_id=$1 AND draft.draft_id=a.show_id AND draft.market_id IS NOT NULL
     AND promo.home_market_id IS NOT NULL AND draft.market_id<>promo.home_market_id
     AND NOT EXISTS(SELECT 1 FROM ppw_backstage_curveballs recent WHERE recent.world_id=$1
      AND recent.person_id=person.person_id AND recent.kind='TRAVEL' AND recent.opened_week_index>=$5-26)
    ORDER BY md5(jsonb_build_array($6::text,$5::integer,person.person_id)::text),person.person_id LIMIT 1)
   UNION ALL
   (SELECT 'WELLNESS',person.person_id,NULL,NULL
    FROM jsonb_array_elements_text(coalesce(a.appearance_person_ids,'[]')) appeared(person_id)
    JOIN ppw_people person ON person.world_id=$1 AND person.person_id=appeared.person_id AND person.status='ACTIVE'
    JOIN ppw_contracts deal ON deal.world_id=person.world_id AND deal.person_id=person.person_id
     AND deal.promotion_id=a.promotion_id AND deal.status='SIGNED' AND deal.family='EXCLUSIVE'
     AND $5 BETWEEN deal.start_week_index AND deal.expires_week_index AND deal.weekly_guarantee>=10
    JOIN ppw_promotions promo ON promo.world_id=deal.world_id AND promo.promotion_id=deal.promotion_id AND promo.cash IS NOT NULL
    WHERE NOT EXISTS(SELECT 1 FROM ppw_backstage_curveballs recent WHERE recent.world_id=$1
     AND recent.person_id=person.person_id AND recent.kind='WELLNESS' AND recent.opened_week_index>=$5-52)
    ORDER BY md5(jsonb_build_array($6::text,$5::integer,person.person_id)::text),person.person_id LIMIT 1)
   UNION ALL
   (SELECT 'TENSION',change.person_a_id,change.person_b_id,NULL
    FROM ppw_tag_working_pair_appearances pair
    JOIN ppw_wrestler_relationship_changes change ON change.world_id=pair.world_id
     AND change.person_a_id=pair.person_a_id AND change.person_b_id=pair.person_b_id
     AND change.week_index=pair.week_index AND change.show_id=pair.show_id
    WHERE pair.world_id=$1 AND pair.show_id=a.show_id AND change.change_type='STRAIN'
    ORDER BY change.person_a_id,change.person_b_id LIMIT 1)
  ) source
  WHERE (source.person_id IS NULL OR EXISTS(
   SELECT 1 FROM ppw_contracts own WHERE own.world_id=$1 AND own.promotion_id=a.promotion_id
    AND own.person_id=source.person_id AND own.status='SIGNED'
    AND $5 BETWEEN own.start_week_index AND own.expires_week_index
    AND (source.kind='AVAILABILITY' OR own.family='EXCLUSIVE' OR own.remaining_dates>0)))
  AND (source.partner_id IS NULL OR EXISTS(
   SELECT 1 FROM ppw_contracts own WHERE own.world_id=$1 AND own.promotion_id=a.promotion_id
    AND own.person_id=source.partner_id AND own.status='SIGNED'
    AND $5 BETWEEN own.start_week_index AND own.expires_week_index
    AND (own.family='EXCLUSIVE' OR own.remaining_dates>0)))
 ), selected AS (
  SELECT DISTINCT ON (promotion_id) * FROM evidence
  WHERE left(draw,2)<=CASE kind WHEN 'WELLNESS' THEN '02' WHEN 'TRAVEL' THEN '08' ELSE '45' END
  ORDER BY promotion_id,CASE WHEN kind IN ('WELLNESS','TRAVEL') THEN 0 ELSE 1 END,
   (SELECT count(*) FROM ppw_backstage_curveballs prior
    WHERE prior.world_id=$1 AND prior.promotion_id=evidence.promotion_id AND prior.kind=evidence.kind
     AND prior.opened_week_index BETWEEN greatest(1,$5-26) AND $5-1),
   draw,show_id,kind
 ), inserted AS (
 INSERT INTO ppw_backstage_curveballs(world_id,promotion_id,curveball_id,kind,
  opened_week_index,due_week_index,source_show_id,person_id,partner_id,commercial_deal_id,
  status,responded_week_index,fine_contract_id,fine_amount)
 SELECT $1,promotion_id,'backstage-world:'||md5('curveball:'||draw),kind,
  $5,$5+1,show_id,person_id,partner_id,deal_id,
  CASE WHEN human THEN 'PENDING'
   WHEN kind='WELLNESS' AND right(draw,1)<'8' THEN 'DECLINED'
   WHEN kind IN ('AVAILABILITY','SPONSOR_OFFER','SPONSOR_CONFLICT','MENTOR','TENSION',
    'TRAVEL','WELLNESS','TAG_BREAKOUT','MIC_BREAKOUT','HEEL_BUZZ','VETERAN_OFFER') THEN 'COMMITTED'
   WHEN kind='CHANT' AND EXISTS(
    SELECT 1 FROM ppw_completed_show_segments segment
    JOIN ppw_card_slots slot ON slot.world_id=segment.world_id AND slot.draft_id=segment.show_id AND slot.slot_id=segment.slot_id
    WHERE segment.world_id=$1 AND segment.show_id=selected.show_id
     AND segment.authored_outcome='HAPPENS' AND segment.kind IN ('PROMO','INTERVIEW')
     AND segment.crowd_response>=62 AND slot.payload->'actorIds' ? selected.person_id
   ) THEN 'COMMITTED'
   ELSE 'DECLINED' END,
  CASE WHEN NOT human THEN $5 END,
  fine.contract_id,fine.amount
 FROM selected LEFT JOIN LATERAL (
  SELECT deal.contract_id,least(250,floor(deal.weekly_guarantee/10))::integer AS amount
  FROM ppw_contracts deal WHERE selected.kind='WELLNESS' AND deal.world_id=$1
   AND deal.person_id=selected.person_id AND deal.promotion_id=selected.promotion_id
   AND deal.status='SIGNED' AND deal.family='EXCLUSIVE' AND $5 BETWEEN deal.start_week_index AND deal.expires_week_index
   AND deal.weekly_guarantee>=10 ORDER BY deal.contract_id LIMIT 1
 ) fine ON true
 ON CONFLICT DO NOTHING RETURNING person_id,kind,status
 )
 UPDATE ppw_booking_drafts d SET lock_ready_fingerprint=NULL,lock_ready_by_player_id=NULL,
  booking_expected_demand=NULL,booking_ticket_yield=NULL,booking_snapshot_fingerprint=NULL,revision=d.revision+1
 WHERE d.world_id=$1 AND (d.year,d.week)=((($5::integer/52)+1),($5::integer%52)+1)
  AND d.status='DRAFT' AND d.lock_ready_fingerprint IS NOT NULL
  AND EXISTS(SELECT 1 FROM inserted incident JOIN ppw_card_slots slot
   ON slot.world_id=d.world_id AND slot.draft_id=d.draft_id
   WHERE (incident.kind='TRAVEL' OR (incident.kind='WELLNESS' AND incident.status<>'DECLINED'))
    AND (slot.payload->'participants' @> jsonb_build_array(jsonb_build_object('personId',incident.person_id))
     OR slot.payload->'interference'->>'personId'=incident.person_id))`,[worldId,year,week,index,opened,seed]);
}

/** An optional response uses actual bookings and the ordinary sponsor cash
 * ledger. No effect is credited on reply, draft, expiry, or duplicate delivery.
 */
export async function settleBackstageCurveballs(tx:SqlRows,worldId:string,year:number,week:number){
 const index=(year-1)*52+week-1;
 await tx.query(`
 WITH finished AS MATERIALIZED (${completedWeekSql}), due AS MATERIALIZED (
  SELECT * FROM ppw_backstage_curveballs
  WHERE world_id=$1 AND status IN ('PENDING','COMMITTED')
   AND due_week_index BETWEEN $4 AND $4+1 AND opened_week_index<=$4
   AND (kind NOT IN ('WELLNESS','TRAVEL') OR opened_week_index=$4)
 ), delivery AS (
  SELECT c.promotion_id,c.curveball_id,c.kind,c.person_id,c.partner_id,c.commercial_deal_id,c.status,
   proof.show_id
  FROM due c LEFT JOIN LATERAL (
   SELECT finished.show_id FROM finished WHERE finished.promotion_id=c.promotion_id
    AND c.status='COMMITTED' AND CASE c.kind
     WHEN 'TRAVEL' THEN NOT EXISTS(
      SELECT 1 FROM finished other WHERE other.promotion_id=c.promotion_id
       AND other.appearance_person_ids ? c.person_id)
     WHEN 'WELLNESS' THEN NOT EXISTS(
      SELECT 1 FROM finished other WHERE other.promotion_id=c.promotion_id
       AND other.appearance_person_ids ? c.person_id)
     WHEN 'AVAILABILITY' THEN NOT EXISTS(
      SELECT 1 FROM finished other WHERE other.promotion_id=c.promotion_id
       AND other.appearance_person_ids ? c.person_id)
     WHEN 'TAG_BREAKOUT' THEN EXISTS(
      SELECT 1 FROM ppw_tag_working_pair_appearances tag WHERE tag.world_id=$1
       AND tag.show_id=finished.show_id AND tag.person_a_id=least(c.person_id,c.partner_id)
       AND tag.person_b_id=greatest(c.person_id,c.partner_id) AND tag.execution_quality>=68)
     WHEN 'VETERAN_OFFER' THEN EXISTS(
      SELECT 1 FROM ppw_completed_match_report_facts match JOIN ppw_card_slots slot
       ON slot.world_id=match.world_id AND slot.draft_id=match.show_id AND slot.slot_id=match.match_id
      WHERE match.world_id=$1 AND match.show_id=finished.show_id AND match.execution_quality>=68
       AND slot.payload->'participants' @> jsonb_build_array(
        jsonb_build_object('personId',c.person_id),jsonb_build_object('personId',c.partner_id)))
     WHEN 'TENSION' THEN EXISTS(
      SELECT 1 FROM ppw_tag_working_pair_appearances tag WHERE tag.world_id=$1
       AND tag.show_id=finished.show_id AND tag.person_a_id=least(c.person_id,c.partner_id)
       AND tag.person_b_id=greatest(c.person_id,c.partner_id) AND tag.execution_quality>=68)
     WHEN 'MENTOR' THEN EXISTS(
      SELECT 1 FROM ppw_completed_match_report_facts match JOIN ppw_card_slots slot
       ON slot.world_id=match.world_id AND slot.draft_id=match.show_id AND slot.slot_id=match.match_id
      WHERE match.world_id=$1 AND match.show_id=finished.show_id AND match.execution_quality>=68
       AND slot.payload->'participants' @> jsonb_build_array(
        jsonb_build_object('personId',c.person_id),jsonb_build_object('personId',c.partner_id)))
     ELSE EXISTS(
      SELECT 1 FROM ppw_completed_show_segments segment
      JOIN ppw_card_slots slot ON slot.world_id=segment.world_id
       AND slot.draft_id=segment.show_id AND slot.slot_id=segment.slot_id
      WHERE segment.world_id=$1 AND segment.show_id=finished.show_id
       AND segment.authored_outcome='HAPPENS' AND (segment.kind IN ('PROMO','INTERVIEW')
        OR (c.kind='MIC_BREAKOUT' AND segment.kind='VIDEO_PACKAGE'))
       AND segment.crowd_response>=CASE c.kind WHEN 'CHANT' THEN 62 WHEN 'MIC_BREAKOUT' THEN 62
        WHEN 'HEEL_BUZZ' THEN 65 WHEN 'SPONSOR_CONFLICT' THEN 68 ELSE 55 END
       AND CASE WHEN c.kind IN ('CHANT','MIC_BREAKOUT','HEEL_BUZZ') THEN slot.payload->'actorIds' ? c.person_id
        ELSE EXISTS(SELECT 1 FROM ppw_show_economics broadcast JOIN ppw_commercial_deals deal
         ON deal.world_id=broadcast.world_id AND deal.promotion_id=broadcast.promotion_id
         AND deal.deal_id=c.commercial_deal_id AND deal.kind='SPONSOR'
         AND $4 BETWEEN deal.start_week_index AND deal.end_week_index AND deal.status='ACTIVE'
         WHERE broadcast.world_id=$1 AND broadcast.show_id=segment.show_id AND broadcast.audience_format='TV') END
     ) END
   ORDER BY finished.show_id LIMIT 1
  ) proof ON true
  WHERE proof.show_id IS NOT NULL OR c.due_week_index=$4 OR c.kind IN ('TRAVEL','WELLNESS')
 ), settled AS (
  UPDATE ppw_backstage_curveballs c
  SET status=CASE WHEN delivery.show_id IS NOT NULL THEN 'DELIVERED'
   WHEN delivery.status='PENDING' THEN 'EXPIRED' ELSE 'MISSED' END,
   delivery_show_id=delivery.show_id
  FROM delivery WHERE c.world_id=$1 AND c.promotion_id=delivery.promotion_id
   AND c.curveball_id=delivery.curveball_id AND c.status=delivery.status
  RETURNING c.*
 ), reward_targets AS (
  SELECT person_id FROM settled WHERE status='DELIVERED' AND person_id IS NOT NULL AND kind NOT IN ('WELLNESS','TRAVEL')
  UNION SELECT partner_id FROM settled WHERE status='DELIVERED' AND kind IN ('TENSION','TAG_BREAKOUT')
 ), rewarded AS (
  UPDATE ppw_people person SET morale=least(95,person.morale+1)
  FROM reward_targets reward
  WHERE person.world_id=$1 AND person.status<>'RETIRED' AND person.morale<95
   AND person.person_id=reward.person_id
 ), credit AS MATERIALIZED (
  SELECT promotion_id,commercial_deal_id,delivery_show_id,curveball_id,
   CASE kind WHEN 'SPONSOR_OFFER' THEN 750 ELSE 250 END AS amount
  FROM settled WHERE status='DELIVERED' AND commercial_deal_id IS NOT NULL
 ), fines AS (
  UPDATE ppw_backstage_curveballs c SET fine_settled_amount=coalesce((
   SELECT least(c.fine_amount,deal.weekly_guarantee)::integer FROM ppw_contracts deal
   WHERE deal.world_id=c.world_id AND deal.contract_id=c.fine_contract_id AND deal.person_id=c.person_id
    AND deal.promotion_id=c.promotion_id AND deal.status='SIGNED' AND $4 BETWEEN deal.start_week_index AND deal.expires_week_index
    AND EXISTS(SELECT 1 FROM ppw_ledger_events ledger WHERE ledger.world_id=$1
     AND (ledger.year,ledger.week)=($2,$3) AND ledger.event_type='CONTRACT_GUARANTEE_PAID'
     AND ledger.payload->>'promotionId'=c.promotion_id)
  ),0)
  WHERE c.world_id=$1 AND c.kind='WELLNESS' AND c.status='DECLINED'
   AND c.opened_week_index=$4 AND c.fine_settled_amount IS NULL
  RETURNING c.promotion_id,c.curveball_id,c.fine_settled_amount AS amount
 ), movements AS (
  SELECT promotion_id,curveball_id,amount,'COMMERCIAL_PERFORMANCE_BONUS'::text AS event_type,
   jsonb_build_object('promotionId',promotion_id,'dealId',commercial_deal_id,'showId',delivery_show_id,
    'curveballId',curveball_id,'amount',amount) AS payload FROM credit
  UNION ALL SELECT promotion_id,curveball_id,amount,'DISCIPLINARY_FINE',
   jsonb_build_object('promotionId',promotion_id,'curveballId',curveball_id,'amount',amount) FROM fines WHERE amount>0
 ), totals AS (
  SELECT promotion_id,sum(amount) AS amount FROM movements GROUP BY promotion_id
 ), paid AS (
  UPDATE ppw_promotions promo SET cash=promo.cash+totals.amount
  FROM totals WHERE promo.world_id=$1 AND promo.promotion_id=totals.promotion_id AND promo.cash IS NOT NULL
  RETURNING promo.promotion_id
 )
 INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
 SELECT $1,$2,$3,movement.event_type,movement.payload FROM movements movement JOIN paid USING(promotion_id)`,[worldId,year,week,index]);
}
