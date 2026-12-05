import {applyWorldCommand} from "./world-commands.js";
import type {SqlRows} from "./world-operations.js";
import type {TransactionPool} from "./transaction.js";
import {incidentLiveAppearanceSql} from "./backstage-incident-availability.js";
import type {BackstageCurveballResponse} from "../domain/backstage-curveballs.js";

export interface CurveballReplyInput{
 worldId:string;promotionId:string;playerId:string;mailId:string;
 requestId:string;expectedRevision:number;decision:BackstageCurveballResponse;
}

export function replyToBackstageCurveball(pool:TransactionPool,input:CurveballReplyInput){
 if(!/^backstage-world:[a-f0-9]{32}$/.test(input.mailId)||
  !["COMMIT","PASS","NEGOTIATE"].includes(input.decision))throw new Error("Invalid curveball reply");
 return applyWorldCommand(pool,{
  worldId:input.worldId,playerId:input.playerId,requestId:input.requestId,
  expectedRevision:input.expectedRevision,requiresOpenWeek:true,commandType:"BACKSTAGE_CURVEBALL_REPLY",
  execute:async tx=>{
   const [receipt]=await tx.query<{status:"DECLINED"|"COMMITTED";due_week_index:number}>(`
    UPDATE ppw_backstage_curveballs c SET
     status=CASE WHEN $5='PASS' OR (c.kind='WELLNESS' AND $5='NEGOTIATE')
      THEN 'DECLINED' ELSE 'COMMITTED' END,response=$5,
     responded_week_index=(w.year-1)*52+w.week-1
    FROM ppw_worlds w JOIN ppw_promotion_controls owner ON owner.world_id=w.world_id
     AND owner.promotion_id=$2 AND owner.player_id=$3 AND owner.active
    JOIN ppw_memberships member ON member.world_id=w.world_id AND member.player_id=$3 AND member.status='ACTIVE'
    JOIN ppw_promotions promo ON promo.world_id=w.world_id AND promo.promotion_id=$2 AND promo.lifecycle='ACTIVE'
    WHERE w.world_id=$1 AND c.world_id=w.world_id AND c.promotion_id=$2
     AND c.curveball_id=$4 AND c.status='PENDING' AND w.next_lock_at>clock_timestamp()
     AND (w.year-1)*52+w.week-1 BETWEEN c.opened_week_index AND
      CASE WHEN c.kind IN ('TRAVEL','WELLNESS','MEDIA_APPEARANCE') THEN c.opened_week_index ELSE c.due_week_index END
     AND ($5<>'NEGOTIATE' OR c.kind IN ('SPONSOR_OFFER','SPONSOR_CONFLICT','MEDIA_APPEARANCE','TENSION','WELLNESS'))
     AND (c.kind<>'MEDIA_APPEARANCE' OR $5='PASS' OR EXISTS(
      SELECT 1 FROM ppw_contracts deal JOIN ppw_people person USING(world_id,person_id)
      WHERE deal.world_id=c.world_id AND deal.promotion_id=c.promotion_id AND deal.person_id=c.person_id
       AND deal.status='SIGNED' AND deal.family='EXCLUSIVE' AND person.status='ACTIVE'
       AND c.opened_week_index BETWEEN deal.start_week_index AND deal.expires_week_index))
     AND (c.kind<>'MEDIA_APPEARANCE' OR $5<>'COMMIT' OR NOT EXISTS(
      SELECT 1 FROM ppw_booking_drafts draft JOIN ppw_card_slots slot ON (slot.world_id,slot.draft_id)=(draft.world_id,draft.draft_id)
      WHERE draft.world_id=c.world_id AND (draft.year,draft.week)=(w.year,w.week)
       AND draft.status IN ('DRAFT','SUBMITTED') AND ${incidentLiveAppearanceSql("slot.payload","c.person_id")}))
     AND (c.kind<>'TRAVEL' OR $5='COMMIT')
     AND (c.kind<>'WELLNESS' OR $5='COMMIT'
      OR ($5='NEGOTIATE' AND c.terms_version=2 AND c.fine_amount IS NULL AND c.discipline_repeats=0)
      OR ($5='PASS' AND EXISTS(
      SELECT 1 FROM ppw_contracts deal WHERE deal.world_id=c.world_id AND deal.contract_id=c.fine_contract_id
       AND deal.person_id=c.person_id AND deal.promotion_id=c.promotion_id AND deal.status='SIGNED'
       AND c.opened_week_index BETWEEN deal.start_week_index AND deal.expires_week_index
       AND deal.weekly_guarantee>=c.fine_amount)))
    RETURNING c.status,CASE WHEN c.kind IN ('TRAVEL','WELLNESS','MEDIA_APPEARANCE') THEN c.opened_week_index ELSE c.due_week_index END AS due_week_index`,
   [input.worldId,input.promotionId,input.playerId,input.mailId,input.decision]);
   if(!receipt)throw new Error("This Backstage decision is no longer available");
   return {mailId:input.mailId,status:receipt.status,dueWeekIndex:receipt.due_week_index,response:input.decision};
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
   (SELECT 'MEDIA_APPEARANCE',person.person_id,NULL,NULL
    FROM jsonb_array_elements_text(coalesce(a.appearance_person_ids,'[]')) appeared(person_id)
    JOIN ppw_people person ON person.world_id=$1 AND person.person_id=appeared.person_id
    WHERE person.status='ACTIVE' AND person.recognition BETWEEN 60 AND 95
     AND person.presentation>=65 AND a.crowd_response>=72
     AND NOT EXISTS(SELECT 1 FROM ppw_backstage_curveballs recent WHERE recent.world_id=$1
      AND recent.person_id=person.person_id AND recent.kind='MEDIA_APPEARANCE' AND recent.opened_week_index>=$5-26)
    ORDER BY person.presentation DESC,person.person_id LIMIT 1)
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
     AND mentor.booking_division=trainee.booking_division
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
     AND $5 BETWEEN deal.start_week_index AND deal.expires_week_index
    JOIN ppw_promotions promo ON promo.world_id=deal.world_id AND promo.promotion_id=deal.promotion_id AND promo.cash IS NOT NULL
    WHERE NOT EXISTS(SELECT 1 FROM ppw_backstage_curveballs recent WHERE recent.world_id=$1
     AND recent.person_id=person.person_id AND recent.kind='WELLNESS' AND recent.opened_week_index>=$5-52)
    AND NOT EXISTS(SELECT 1 FROM ppw_booking_drafts draft JOIN ppw_card_slots slot
     ON (slot.world_id,slot.draft_id)=(draft.world_id,draft.draft_id)
     WHERE draft.world_id=$1 AND draft.status='SUBMITTED'
      AND (draft.year,draft.week)=(($5::integer/52)+1,($5::integer%52)+1)
      AND ${incidentLiveAppearanceSql("slot.payload","person.person_id")})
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
    AND (source.kind<>'MEDIA_APPEARANCE' OR own.family='EXCLUSIVE')
    AND (source.kind='AVAILABILITY' OR own.family='EXCLUSIVE' OR own.remaining_dates>0)))
  AND (source.partner_id IS NULL OR EXISTS(
   SELECT 1 FROM ppw_contracts own WHERE own.world_id=$1 AND own.promotion_id=a.promotion_id
    AND own.person_id=source.partner_id AND own.status='SIGNED'
    AND $5 BETWEEN own.start_week_index AND own.expires_week_index
    AND (own.family='EXCLUSIVE' OR own.remaining_dates>0)))
 ), selected AS (
  SELECT DISTINCT ON (promotion_id) * FROM evidence
  WHERE left(draw,2)<=CASE kind WHEN 'WELLNESS' THEN '02' WHEN 'TRAVEL' THEN '08'
   WHEN 'MEDIA_APPEARANCE' THEN '24' ELSE '45' END
  ORDER BY promotion_id,CASE WHEN kind IN ('WELLNESS','TRAVEL') THEN 0 ELSE 1 END,
   (SELECT count(*) FROM ppw_backstage_curveballs prior
    WHERE prior.world_id=$1 AND prior.promotion_id=evidence.promotion_id AND prior.kind=evidence.kind
     AND prior.opened_week_index BETWEEN greatest(1,$5-26) AND $5-1),
   draw,show_id,kind
 ), inserted AS (
 INSERT INTO ppw_backstage_curveballs(world_id,promotion_id,curveball_id,kind,
  opened_week_index,due_week_index,source_show_id,person_id,partner_id,commercial_deal_id,
  status,responded_week_index,fine_contract_id,fine_amount,offered_amount,response,terms_version,discipline_repeats)
 SELECT $1,selected.promotion_id,'backstage-world:'||md5('curveball:'||draw),selected.kind,
  $5,$5+1,selected.show_id,selected.person_id,selected.partner_id,selected.deal_id,
  CASE WHEN human THEN 'PENDING'
   WHEN discipline.choice IN ('PASS','NEGOTIATE') THEN 'DECLINED'
   WHEN followup.pass THEN 'DECLINED'
   WHEN selected.kind IN ('AVAILABILITY','SPONSOR_OFFER','SPONSOR_CONFLICT','MENTOR','TENSION',
    'TRAVEL','WELLNESS','TAG_BREAKOUT','MIC_BREAKOUT','HEEL_BUZZ','VETERAN_OFFER','MEDIA_APPEARANCE') THEN 'COMMITTED'
   WHEN selected.kind='CHANT' THEN 'COMMITTED'
   ELSE 'DECLINED' END,
  CASE WHEN NOT human THEN $5 END,
  fine.contract_id,fine.amount,
  CASE WHEN sponsor.deal_id IS NOT NULL THEN least(7500,greatest(600,
   round(coalesce(sponsor.agreed_income,0)*.16+coalesce(box.gate_revenue,0)*.02)))::integer END,
  CASE WHEN NOT human AND selected.kind='WELLNESS' THEN discipline.choice
   WHEN NOT human AND followup.pass THEN 'PASS'
   WHEN NOT human AND selected.kind='MEDIA_APPEARANCE' THEN
    CASE WHEN coalesce(media_person.recognition,100)<82
      AND ($5+1)%coalesce(world_cfg.major_event_interval_weeks,13)<>0
      AND NOT EXISTS(SELECT 1 FROM ppw_championship_reigns reign
       WHERE reign.world_id=$1 AND reign.promotion_id=selected.promotion_id
        AND reign.status='ACTIVE' AND reign.person_id=selected.person_id)
      AND (SELECT count(DISTINCT deal.person_id) FROM ppw_contracts deal
       JOIN ppw_people talent ON talent.world_id=deal.world_id AND talent.person_id=deal.person_id
       WHERE deal.world_id=$1 AND deal.promotion_id=selected.promotion_id
        AND deal.status='SIGNED' AND talent.status='ACTIVE'
        AND $5 BETWEEN deal.start_week_index AND deal.expires_week_index
        AND (deal.family='EXCLUSIVE' OR deal.remaining_dates>0))>=10
     THEN 'COMMIT' ELSE 'NEGOTIATE' END
   WHEN NOT human AND selected.kind IN ('SPONSOR_OFFER','SPONSOR_CONFLICT') THEN
    CASE WHEN coalesce(box.net_result,0)<0
      OR (coalesce(home_market.loyalty,0)>=65 AND selected.crowd_response>=74)
     THEN 'COMMIT' ELSE 'NEGOTIATE' END END,2,coalesce(prior.repeat_count,0)
 FROM selected
 JOIN ppw_worlds world_cfg ON world_cfg.world_id=$1
 JOIN ppw_promotions company ON company.world_id=$1 AND company.promotion_id=selected.promotion_id
 LEFT JOIN ppw_promotion_market_states home_market ON home_market.world_id=$1
  AND home_market.promotion_id=selected.promotion_id AND home_market.market_id=company.home_market_id
 LEFT JOIN ppw_people media_person ON selected.kind='MEDIA_APPEARANCE'
  AND media_person.world_id=$1 AND media_person.person_id=selected.person_id
 LEFT JOIN LATERAL (
  SELECT least(2,count(*))::smallint AS repeat_count
  FROM ppw_backstage_curveballs i WHERE selected.kind='WELLNESS' AND i.world_id=$1
   AND i.kind='WELLNESS' AND i.person_id=selected.person_id AND i.promotion_id=selected.promotion_id
   AND i.opened_week_index BETWEEN $5-156 AND $5-1 AND i.responded_week_index IS NOT NULL
 ) prior ON selected.kind='WELLNESS'
 LEFT JOIN LATERAL (
  SELECT deal.contract_id,least(5000,floor(deal.weekly_guarantee*
   CASE prior.repeat_count WHEN 0 THEN .10 WHEN 1 THEN .20 ELSE .25 END))::integer AS amount
  FROM ppw_contracts deal WHERE selected.kind='WELLNESS' AND deal.world_id=$1
   AND deal.person_id=selected.person_id AND deal.promotion_id=selected.promotion_id
   AND deal.status='SIGNED' AND deal.family='EXCLUSIVE' AND $5 BETWEEN deal.start_week_index AND deal.expires_week_index
  AND floor(deal.weekly_guarantee*CASE prior.repeat_count WHEN 0 THEN .10 WHEN 1 THEN .20 ELSE .25 END)>=1
  ORDER BY deal.weekly_guarantee DESC,deal.contract_id LIMIT 1
 ) fine ON true
 LEFT JOIN LATERAL (
  SELECT CASE WHEN prior.repeat_count=0 AND fine.amount IS NULL THEN 'NEGOTIATE'
   WHEN prior.repeat_count=0 AND fine.amount IS NOT NULL AND EXISTS(
    SELECT 1 FROM ppw_championship_reigns reign WHERE reign.world_id=$1
     AND reign.promotion_id=selected.promotion_id AND reign.person_id=selected.person_id AND reign.status='ACTIVE')
   THEN 'PASS' ELSE 'COMMIT' END AS choice
 ) discipline ON selected.kind='WELLNESS' AND NOT selected.human
 LEFT JOIN LATERAL (
  SELECT (selected.kind IN ('CHANT','MIC_BREAKOUT','HEEL_BUZZ') AND coalesce(subject.fatigue,0)>55)
   OR (selected.kind='TENSION' AND relationship.professional_trust<42) AS pass
  FROM ppw_people subject
  LEFT JOIN ppw_wrestler_relationships relationship ON relationship.world_id=$1
   AND relationship.person_a_id=least(selected.person_id,selected.partner_id)
   AND relationship.person_b_id=greatest(selected.person_id,selected.partner_id)
  WHERE subject.world_id=$1 AND subject.person_id=selected.person_id
 ) followup ON NOT selected.human
 LEFT JOIN ppw_commercial_deals sponsor ON sponsor.world_id=$1 AND sponsor.deal_id=selected.deal_id
 LEFT JOIN ppw_show_economics box ON box.world_id=$1 AND box.show_id=selected.show_id
 ON CONFLICT DO NOTHING RETURNING person_id,kind,status
 )
 UPDATE ppw_booking_drafts d SET lock_ready_fingerprint=NULL,lock_ready_by_player_id=NULL,
  booking_expected_demand=NULL,booking_ticket_yield=NULL,booking_snapshot_fingerprint=NULL,revision=d.revision+1
 WHERE d.world_id=$1 AND (d.year,d.week)=((($5::integer/52)+1),($5::integer%52)+1)
  AND d.status='DRAFT' AND d.lock_ready_fingerprint IS NOT NULL
  AND EXISTS(SELECT 1 FROM inserted incident JOIN ppw_card_slots slot
   ON slot.world_id=d.world_id AND slot.draft_id=d.draft_id
   WHERE (incident.kind='TRAVEL' OR (incident.kind='WELLNESS' AND incident.status<>'DECLINED'))
    AND ${incidentLiveAppearanceSql("slot.payload","incident.person_id")})`,[worldId,year,week,index,opened,seed]);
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
   AND (kind NOT IN ('WELLNESS','TRAVEL','MEDIA_APPEARANCE') OR opened_week_index=$4)
 ), offsite AS MATERIALIZED (
  SELECT c.curveball_id FROM due c WHERE c.response='COMMIT'
   AND c.status='COMMITTED' AND NOT EXISTS(SELECT 1 FROM finished sh WHERE sh.appearance_person_ids ? c.person_id)
   AND ((c.kind='WELLNESS' AND c.terms_version=2)
    OR (c.kind='MEDIA_APPEARANCE' AND EXISTS(SELECT 1 FROM ppw_contracts deal WHERE deal.world_id=$1 AND deal.promotion_id=c.promotion_id
    AND deal.person_id=c.person_id AND deal.family='EXCLUSIVE' AND deal.status='SIGNED'
    AND $4 BETWEEN deal.start_week_index AND deal.expires_week_index)))
 ), delivery AS (
  SELECT c.promotion_id,c.curveball_id,c.kind,c.person_id,c.partner_id,c.commercial_deal_id,c.status,
   proof.show_id,offsite.curveball_id IS NOT NULL AS filmed_offsite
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
      SELECT 1 FROM finished other WHERE (c.terms_version=2 OR other.promotion_id=c.promotion_id)
       AND other.appearance_person_ids ? c.person_id)
     WHEN 'MEDIA_APPEARANCE' THEN c.response='NEGOTIATE' AND EXISTS(
      SELECT 1 FROM ppw_completed_show_segments segment JOIN ppw_card_slots slot
       ON (slot.world_id,slot.draft_id,slot.slot_id)=(segment.world_id,segment.show_id,segment.slot_id)
      JOIN ppw_show_economics broadcast ON (broadcast.world_id,broadcast.show_id)=(segment.world_id,segment.show_id)
      WHERE segment.world_id=$1 AND segment.show_id=finished.show_id AND broadcast.audience_format='TV'
       AND segment.kind='INTERVIEW' AND segment.authored_outcome='HAPPENS'
       AND segment.crowd_response>=62 AND slot.payload->'actorIds' ? c.person_id)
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
      SELECT 1 FROM ppw_tag_working_pair_appearances tag WHERE c.response IS DISTINCT FROM 'NEGOTIATE' AND tag.world_id=$1
       AND tag.show_id=finished.show_id AND tag.person_a_id=least(c.person_id,c.partner_id)
       AND tag.person_b_id=greatest(c.person_id,c.partner_id) AND tag.execution_quality>=68)
      OR (c.response='NEGOTIATE' AND finished.appearance_person_ids ? c.person_id
       AND finished.appearance_person_ids ? c.partner_id AND NOT EXISTS(
        SELECT 1 FROM ppw_completed_match_report_facts bout JOIN ppw_card_slots slot
         ON (slot.world_id,slot.draft_id,slot.slot_id)=(bout.world_id,bout.show_id,bout.match_id)
        WHERE bout.world_id=$1 AND bout.show_id=finished.show_id AND slot.payload->'participants' @>
         jsonb_build_array(jsonb_build_object('personId',c.person_id),jsonb_build_object('personId',c.partner_id))))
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
       AND segment.crowd_response>=CASE WHEN c.response='NEGOTIATE' THEN 58
        WHEN c.offered_amount IS NOT NULL THEN 68 ELSE CASE c.kind WHEN 'CHANT' THEN 62 WHEN 'MIC_BREAKOUT' THEN 62
        WHEN 'HEEL_BUZZ' THEN 65 WHEN 'SPONSOR_CONFLICT' THEN 68 ELSE 55 END END
       AND CASE WHEN c.kind IN ('CHANT','MIC_BREAKOUT','HEEL_BUZZ') THEN slot.payload->'actorIds' ? c.person_id
        ELSE EXISTS(SELECT 1 FROM ppw_show_economics broadcast JOIN ppw_commercial_deals deal
         ON deal.world_id=broadcast.world_id AND deal.promotion_id=broadcast.promotion_id
         AND deal.deal_id=c.commercial_deal_id AND deal.kind='SPONSOR'
         AND $4 BETWEEN deal.start_week_index AND deal.end_week_index AND deal.status='ACTIVE'
         WHERE broadcast.world_id=$1 AND broadcast.show_id=segment.show_id AND broadcast.audience_format='TV') END
     ) END
   ORDER BY finished.show_id LIMIT 1
  ) proof ON true LEFT JOIN offsite ON offsite.curveball_id=c.curveball_id
  WHERE proof.show_id IS NOT NULL OR c.due_week_index=$4 OR c.kind IN ('TRAVEL','WELLNESS','MEDIA_APPEARANCE')
 ), reactions AS (
  SELECT delivery.*,CASE
   WHEN c.terms_version<>2 OR delivery.show_id IS NULL OR c.kind IN ('WELLNESS','TRAVEL','MEDIA_APPEARANCE','TENSION')
    THEN NULL
   WHEN c.kind IN ('CHANT','MIC_BREAKOUT','HEEL_BUZZ') AND EXISTS(
    SELECT 1 FROM ppw_backstage_requests promise WHERE promise.world_id=$1
     AND promise.promotion_id=c.promotion_id AND promise.person_id=c.person_id
     AND promise.status='PROMISED' AND promise.decision='PROMISE_SEGMENT'
     AND promise.management_context->>'managerId' IS NULL
     AND promise.responded_week_index<=$4 AND promise.due_week_index>=$4
     AND EXISTS(SELECT 1 FROM ppw_completed_show_segments seg JOIN ppw_card_slots slot
      ON (slot.world_id,slot.draft_id,slot.slot_id)=(seg.world_id,seg.show_id,seg.slot_id)
      WHERE seg.world_id=$1 AND seg.show_id=delivery.show_id AND seg.authored_outcome='HAPPENS'
       AND slot.payload->'participants' @> jsonb_build_array(jsonb_build_object('personId',c.person_id))))
    THEN 'BOOKING_PROMISE'
   WHEN assurance.status='BROKEN' AND coalesce(trust.trust,50)<50 THEN 'PROMISE_STRAIN'
   WHEN c.kind IN ('CHANT','MIC_BREAKOUT','HEEL_BUZZ') AND subject.career_stage='PROSPECT'
    AND coalesce(subject.recognition,100)<65
    AND CASE WHEN jsonb_typeof(subject.contract_priorities->'exposure')='number'
     THEN (subject.contract_priorities->>'exposure')::numeric>=60 ELSE false END THEN 'EMERGING_PROFILE'
   WHEN c.kind IN ('CHANT','MIC_BREAKOUT','HEEL_BUZZ') AND subject.career_stage IN ('VETERAN','SPECIAL_ATTRACTION')
    AND subject.recognition>=75 THEN 'ESTABLISHED_PROFILE'
   WHEN c.kind IN ('MENTOR','VETERAN_OFFER') AND EXISTS(
    SELECT 1 FROM ppw_backstage_requests pitch WHERE pitch.world_id=$1 AND pitch.promotion_id=c.promotion_id
     AND pitch.person_id=c.partner_id AND pitch.related_person_id=c.person_id AND pitch.kind='MENTORSHIP_PITCH'
     AND pitch.decision='EXPLORE_MENTORSHIP' AND pitch.status='ANSWERED'
     AND pitch.responded_week_index BETWEEN $4-8 AND $4) THEN 'MENTORSHIP'
   WHEN c.kind='AVAILABILITY' AND subject.fatigue>=45 THEN 'RECOVERY'
   WHEN coalesce(trust.trust,0)>=62
    AND CASE WHEN jsonb_typeof(subject.contract_priorities->'loyalty')='number'
     THEN (subject.contract_priorities->>'loyalty')::numeric>=65 ELSE false END THEN 'LOYALTY'
   END AS reason
  FROM delivery JOIN due c USING(promotion_id,curveball_id)
  LEFT JOIN ppw_people subject ON subject.world_id=$1 AND subject.person_id=c.person_id
  LEFT JOIN ppw_backstage_promotion_trust trust ON trust.world_id=$1 AND trust.promotion_id=c.promotion_id
   AND trust.person_id=c.person_id
  LEFT JOIN LATERAL (
   SELECT promise.status FROM ppw_backstage_requests promise
   WHERE c.terms_version=2 AND delivery.show_id IS NOT NULL AND promise.world_id=$1
    AND promise.promotion_id=c.promotion_id AND promise.person_id=c.person_id
    AND promise.status IN ('FULFILLED','BROKEN') AND promise.settled_week_index BETWEEN $4-6 AND $4-1
   ORDER BY promise.settled_week_index DESC,promise.request_id DESC LIMIT 1
  ) assurance ON true
 ), settled AS (
  UPDATE ppw_backstage_curveballs c
  SET status=CASE WHEN delivery.show_id IS NOT NULL OR delivery.filmed_offsite THEN 'DELIVERED'
   WHEN delivery.status='PENDING' THEN 'EXPIRED' ELSE 'MISSED' END,
   delivery_show_id=delivery.show_id,reaction_reason=delivery.reason
  FROM reactions delivery WHERE c.world_id=$1 AND c.promotion_id=delivery.promotion_id
   AND c.curveball_id=delivery.curveball_id AND c.status=delivery.status
  RETURNING c.*
 ), reward_targets AS (
  SELECT c.person_id,
   CASE WHEN c.kind='MEDIA_APPEARANCE' OR c.reaction_reason='BOOKING_PROMISE' THEN 0 WHEN c.terms_version=1 THEN 1
    WHEN c.kind='TENSION' THEN CASE WHEN c.response='NEGOTIATE' THEN 1.75 ELSE .75 END
    ELSE greatest(0,effect.morale+CASE c.reaction_reason WHEN 'PROMISE_STRAIN' THEN -.50
     WHEN 'EMERGING_PROFILE' THEN .40 WHEN 'LOYALTY' THEN .45 ELSE 0 END) END AS morale,
   CASE WHEN c.kind='MEDIA_APPEARANCE' THEN CASE c.response WHEN 'COMMIT' THEN 1.25 ELSE .45 END
    WHEN c.terms_version=2 THEN effect.recognition*CASE WHEN c.reaction_reason='ESTABLISHED_PROFILE' THEN .5 ELSE 1 END
    ELSE 0 END AS recognition,
   CASE WHEN c.terms_version=2 THEN effect.momentum ELSE 0 END AS momentum,
   CASE WHEN c.terms_version=2 THEN effect.reception ELSE 0 END AS reception,
   CASE WHEN c.terms_version=2 AND c.kind='AVAILABILITY'
    THEN CASE WHEN c.reaction_reason='RECOVERY' THEN 3 ELSE 2 END ELSE 0 END AS rest,
   CASE WHEN c.terms_version=2 AND c.kind='VETERAN_OFFER'
    AND NOT EXISTS(SELECT 1 FROM ppw_career_projects project WHERE project.world_id=$1
     AND project.person_id=c.person_id AND NOT project.paused AND project.started_week_index<=$4)
    AND NOT EXISTS(SELECT 1 FROM ppw_dojo_enrolments dojo WHERE dojo.world_id=$1
     AND dojo.person_id=c.person_id AND dojo.opened_week_index<=$4
     AND (dojo.closed_week_index IS NULL OR dojo.closed_week_index>=$4))
    THEN .6 ELSE 0 END AS craft
  FROM settled c JOIN (VALUES
   ('CHANT',1.5,.80,.70,0),('MENTOR',2,0,0,0),('AVAILABILITY',2,0,0,0),
   ('TAG_BREAKOUT',1.5,0,.70,0),('MIC_BREAKOUT',1,.50,0,1.25),('HEEL_BUZZ',.75,0,.50,1.75),
   ('VETERAN_OFFER',2,0,0,0),('TENSION',0,0,0,0),('MEDIA_APPEARANCE',0,0,0,0)
  ) effect(kind,morale,recognition,momentum,reception) USING(kind)
  WHERE c.status='DELIVERED' AND c.person_id IS NOT NULL
  UNION ALL SELECT partner_id,
   CASE WHEN terms_version=1 THEN 1 WHEN kind='TENSION' AND response='NEGOTIATE' THEN 1.75
    WHEN kind='TENSION' THEN .75 WHEN kind='TAG_BREAKOUT' THEN 1.5
    WHEN reaction_reason='MENTORSHIP' THEN 1.75 ELSE 1.25 END,
   0,CASE WHEN terms_version=2 AND kind='TAG_BREAKOUT' THEN .70 ELSE 0 END,0,0,0
  FROM settled WHERE status='DELIVERED' AND (kind IN ('TENSION','TAG_BREAKOUT')
   OR terms_version=2 AND kind IN ('MENTOR','VETERAN_OFFER'))
 ), benefits AS (
  SELECT person_id,least(3,sum(morale)) AS morale,max(recognition) AS recognition,
   max(momentum) AS momentum,max(reception) AS reception,max(rest) AS rest,max(craft) AS craft
  FROM reward_targets GROUP BY person_id
 ), rewarded AS (
  UPDATE ppw_people person SET
   morale=CASE WHEN person.morale<95 THEN least(95,person.morale+reward.morale) ELSE person.morale END,
   recognition=CASE WHEN person.recognition IS NOT NULL THEN least(100,person.recognition+reward.recognition) END,
   momentum=CASE WHEN person.momentum IS NOT NULL THEN least(100,person.momentum+reward.momentum) END,
   gimmick_reception=CASE WHEN person.gimmick_reception IS NOT NULL
    THEN least(100,person.gimmick_reception+reward.reception) END,
   fatigue=CASE WHEN person.fatigue IS NOT NULL THEN greatest(0,person.fatigue-reward.rest) END,
   match_craft=CASE WHEN person.match_craft IS NOT NULL THEN least(100,person.match_craft+reward.craft) END
  FROM benefits reward
  WHERE person.world_id=$1 AND person.status<>'RETIRED'
   AND person.person_id=reward.person_id
   AND ((reward.morale>0 AND person.morale<95) OR (reward.recognition>0 AND person.recognition<100)
    OR (reward.momentum>0 AND person.momentum<100) OR (reward.reception>0 AND person.gimmick_reception<100)
    OR (reward.rest>0 AND person.fatigue>0) OR (reward.craft>0 AND person.match_craft<100))
 ), separated AS (
  UPDATE ppw_wrestler_relationships relationship SET professional_trust=least(100,professional_trust+1.25)
  WHERE relationship.world_id=$1 AND relationship.professional_trust<100 AND EXISTS(
   SELECT 1 FROM settled c WHERE c.kind='TENSION' AND c.status='DELIVERED' AND c.terms_version=2
    AND c.response='NEGOTIATE' AND relationship.person_a_id=least(c.person_id,c.partner_id)
    AND relationship.person_b_id=greatest(c.person_id,c.partner_id))
 ), credit AS MATERIALIZED (
  SELECT promotion_id,commercial_deal_id,delivery_show_id,curveball_id,
   CASE WHEN response='NEGOTIATE' THEN round(coalesce(offered_amount,250)*.5)::integer
    ELSE coalesce(offered_amount,CASE kind WHEN 'SPONSOR_OFFER' THEN 750 ELSE 250 END) END AS amount,
   CASE WHEN response='COMMIT' AND offered_amount IS NOT NULL THEN .8 ELSE 0 END AS loyalty_cost
  FROM settled WHERE status='DELIVERED' AND commercial_deal_id IS NOT NULL
 ), branded AS (
  UPDATE ppw_promotion_market_states market SET loyalty=greatest(0,market.loyalty-credit.loyalty_cost)
  FROM credit JOIN ppw_promotions company ON company.world_id=$1 AND company.promotion_id=credit.promotion_id
  WHERE market.world_id=$1 AND market.promotion_id=credit.promotion_id AND market.market_id=company.home_market_id
   AND credit.loyalty_cost>0
 ), fines AS (
  UPDATE ppw_backstage_curveballs c SET fine_settled_amount=coalesce((
   SELECT least(c.fine_amount,deal.weekly_guarantee)::integer FROM ppw_contracts deal
   WHERE deal.world_id=c.world_id AND deal.contract_id=c.fine_contract_id AND deal.person_id=c.person_id
    AND deal.promotion_id=c.promotion_id AND deal.status='SIGNED' AND $4 BETWEEN deal.start_week_index AND deal.expires_week_index
    AND EXISTS(SELECT 1 FROM ppw_ledger_events ledger WHERE ledger.world_id=$1
     AND (ledger.year,ledger.week)=($2,$3) AND ledger.event_type='CONTRACT_GUARANTEE_PAID'
     AND ledger.payload->>'promotionId'=c.promotion_id
     AND (ledger.payload->>'amount')::bigint>=deal.weekly_guarantee)
  ),0)
  WHERE c.world_id=$1 AND c.kind='WELLNESS' AND c.status='DECLINED'
   AND c.opened_week_index=$4 AND c.fine_amount IS NOT NULL AND c.fine_settled_amount IS NULL
  RETURNING c.promotion_id,c.curveball_id,c.fine_settled_amount AS amount
 ), movements AS (
  SELECT promotion_id,curveball_id,amount,'COMMERCIAL_PERFORMANCE_BONUS'::text AS event_type,
   jsonb_build_object('promotionId',promotion_id,'dealId',commercial_deal_id,'showId',delivery_show_id,
    'curveballId',curveball_id,'amount',amount)||CASE WHEN loyalty_cost>0
     THEN jsonb_build_object('loyaltyCost',loyalty_cost) ELSE '{}'::jsonb END AS payload FROM credit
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
