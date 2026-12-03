import type {SqlRows} from "./world-operations.js";

/** Finalise original PPW finances ONCE, during the World-locked rollover.
 *
 * A bounded four-week ledger window measures cash runway across the
 * operating cadence. The displayed weekly net is still the exact current week. Reads no historical shows, whole World blobs or per-wrestler rows.
 * Player-owned queries subsequently read p.last_weekly_net/runway_weeks.
 * World-command rollback/replay makes the changes atomic and exactly once.
 */
export async function settleWeeklyPromotionHealth(
 tx:SqlRows,worldId:string,year:number,week:number,
):Promise<{evaluated:number;distressChanges:number}>{
 const index=(year-1)*52+week-1;
 const first=Math.max(0,index-3);
 const rows=await tx.query<{evaluated:number;distress_changes:number}>(`
  WITH weekly_events AS (
   SELECT (payload->>'promotionId')::text AS promotion_id,
    year,week,sum(CASE WHEN event_type IN ('CONTRACT_SIGNED','CONTRACT_EXTRA_DATES_ACCEPTED',
      'CONTRACT_TERMINATED_DURING_RESTRUCTURING','STAFF_BUYOUT') THEN
       CASE event_type
        WHEN 'CONTRACT_SIGNED' THEN COALESCE((payload->>'signingBonus')::bigint,0)
        WHEN 'CONTRACT_EXTRA_DATES_ACCEPTED' THEN COALESCE((payload->>'additionalPayment')::bigint,0)
        WHEN 'CONTRACT_TERMINATED_DURING_RESTRUCTURING' THEN COALESCE((payload->>'settlement')::bigint,0)
        ELSE COALESCE((payload->>'amount')::bigint,0) END
      ELSE 0 END) AS nonrecurring_cost,
    sum(CASE event_type
      WHEN 'CONTRACT_SIGNED' THEN -COALESCE((payload->>'signingBonus')::bigint,0)
      WHEN 'CONTRACT_EXTRA_DATES_ACCEPTED' THEN -COALESCE((payload->>'additionalPayment')::bigint,0)
      WHEN 'TALENT_SHARING_FEE' THEN COALESCE((payload->>'amount')::bigint,0)
      WHEN 'CONTRACT_APPEARANCE_FEES' THEN -COALESCE((payload->>'amount')::bigint,0)
      WHEN 'CONTRACT_GUARANTEE_PAID' THEN -COALESCE((payload->>'amount')::bigint,0)
      WHEN 'CONTRACT_TERMINATED_DURING_RESTRUCTURING'
       THEN -COALESCE((payload->>'settlement')::bigint,0)
      WHEN 'STAFF_BUYOUT' THEN -COALESCE((payload->>'amount')::bigint,0)
      WHEN 'COMMERCIAL_PERFORMANCE_BONUS' THEN COALESCE((payload->>'amount')::bigint,0)
      WHEN 'DISCIPLINARY_FINE' THEN COALESCE((payload->>'amount')::bigint,0)
      WHEN 'DOJO_STIPEND_PAID' THEN -COALESCE((payload->>'amount')::bigint,0)
      WHEN 'PROMOTION_RECURRING_FINANCES' THEN COALESCE((payload->>'net')::bigint,0)
      WHEN 'SHOW_EVENT_ECONOMICS' THEN COALESCE((payload->>'incrementalCash')::bigint,0)
      ELSE 0::bigint END)::bigint AS weekly_net
   FROM ppw_ledger_events
   WHERE world_id=$1 AND (year,week) BETWEEN ($4::integer,$5::integer) AND ($2::integer,$3::integer)
     AND event_type IN ('CONTRACT_SIGNED','CONTRACT_EXTRA_DATES_ACCEPTED',
      'TALENT_SHARING_FEE','CONTRACT_APPEARANCE_FEES','CONTRACT_GUARANTEE_PAID',
      'CONTRACT_TERMINATED_DURING_RESTRUCTURING',
      'PROMOTION_RECURRING_FINANCES','SHOW_EVENT_ECONOMICS','STAFF_BUYOUT',
      'COMMERCIAL_PERFORMANCE_BONUS','DISCIPLINARY_FINE','DOJO_STIPEND_PAID')
   GROUP BY payload->>'promotionId',year,week
  ), operating AS (
  SELECT promotion_id,
   COALESCE(sum(weekly_net) FILTER(WHERE year=$2 AND week=$3),0)::bigint AS net,
   avg(weekly_net) AS cycle_net,
   sum(weekly_net+nonrecurring_cost) FILTER(WHERE year=$2 AND week=$3) AS current_operating,
   avg(weekly_net+nonrecurring_cost) AS cycle_operating,
   count(*) AS reported_weeks
  FROM weekly_events GROUP BY promotion_id
 ), base AS (
   SELECT p.promotion_id,p.cash,p.financial_distress AS old_distress,
    COALESCE(e.net,0::bigint) AS net,
    p.administration_since_week AS old_administration,p.administration_loss_weeks AS old_losses,
    p.administration_recovery_weeks AS old_recovery,
    (p.administration_assessed_week IS NULL OR p.administration_assessed_week<$6) AND
     p.lifecycle='ACTIVE' AND EXISTS(SELECT FROM ppw_promotion_controls owner
      JOIN ppw_memberships m ON m.world_id=owner.world_id AND m.player_id=owner.player_id AND m.status='ACTIVE'
      WHERE owner.world_id=p.world_id AND owner.promotion_id=p.promotion_id AND owner.active) AS assess_administration,
    e.reported_weeks>=4 AND p.cash<=0 AND e.current_operating<0 AND e.cycle_operating<0 AS insolvent,
    e.reported_weeks>=4 AND p.cash>0 AND e.current_operating>=0 AND e.cycle_operating>=0 AS recovering,
    CASE WHEN e.net<0 AND p.cash<=2*abs(e.net) THEN
      least(e.net,coalesce(e.cycle_net,e.net))
     ELSE coalesce(e.cycle_net,0) END AS assessment_net
   FROM ppw_promotions p
   LEFT JOIN operating e ON e.promotion_id=p.promotion_id
   WHERE p.world_id=$1 AND p.lifecycle NOT IN ('DORMANT','CLOSED')
     AND p.financial_distress IS NOT NULL
     AND p.weekly_media_income IS NOT NULL
     AND p.weekly_sponsor_income IS NOT NULL
     AND p.weekly_fixed_overhead IS NOT NULL
  ), computed AS (
   SELECT b.*,
    CASE WHEN b.assessment_net>=0 THEN NULL::double precision
     WHEN b.cash<=0 THEN 0::double precision
     ELSE round(b.cash::numeric/abs(b.assessment_net)::numeric,1)::double precision
    END AS runway
   FROM base b
  ), assessed AS (
   SELECT c.*,
    CASE WHEN c.cash<=0 THEN 'CRISIS'
     WHEN c.assessment_net>=0 THEN 'HEALTHY'
     WHEN c.runway>20 THEN 'HEALTHY'
     WHEN c.runway>8 THEN 'WATCH'
     WHEN c.runway>2 THEN 'DISTRESSED'
     ELSE 'CRISIS' END AS new_distress
   FROM computed c
  ), streaks AS (
   SELECT a.*,
    CASE WHEN NOT assess_administration THEN old_losses
     WHEN insolvent THEN least(6,old_losses+1) ELSE 0 END AS losses,
    CASE WHEN NOT assess_administration THEN old_recovery
     WHEN old_administration IS NOT NULL AND recovering THEN least(3,old_recovery+1)
     ELSE 0 END AS recovery
   FROM assessed a
  ), decisions AS (
   SELECT a.*,CASE WHEN NOT assess_administration THEN old_administration
    WHEN recovery>=3 THEN NULL WHEN losses>=6 THEN coalesce(old_administration,$6)
    ELSE old_administration END AS administration
   FROM streaks a
  ), updated AS (
   UPDATE ppw_promotions p SET
    last_weekly_net=a.net,runway_weeks=a.runway,
    financial_distress=a.new_distress,
    administration_since_week=a.administration,
    administration_loss_weeks=a.losses,
    administration_recovery_weeks=a.recovery,
    administration_assessed_week=CASE WHEN a.assess_administration THEN $6 ELSE p.administration_assessed_week END
   FROM decisions a WHERE p.world_id=$1 AND p.promotion_id=a.promotion_id
   RETURNING p.promotion_id,p.cash,a.net,a.runway,
    a.old_distress,a.new_distress,a.old_administration,a.administration,a.old_losses,a.losses
  ), changes AS (
   INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
   SELECT $1,$2,$3,'FINANCIAL_DISTRESS_CHANGED',
    jsonb_build_object('promotionId',promotion_id,'from',old_distress,
     'to',new_distress,'cash',cash,'weeklyNet',net,'runwayWeeks',runway)
   FROM updated WHERE old_distress IS DISTINCT FROM new_distress
   RETURNING event_id
  ), administration_notices AS (
   INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
   SELECT $1,$2,$3,CASE
    WHEN administration IS NULL AND old_administration IS NOT NULL THEN 'FINANCIAL_ADMINISTRATION_RECOVERED'
    WHEN old_administration IS NULL AND administration IS NOT NULL THEN 'FINANCIAL_ADMINISTRATION_STARTED'
    ELSE 'FINANCIAL_ADMINISTRATION_WARNING' END,
    jsonb_build_object('promotionId',promotion_id,'lossWeeks',losses,'cash',cash)
   FROM updated WHERE old_administration IS DISTINCT FROM administration
    OR (old_administration IS NULL AND losses=3 AND old_losses<3)
  )
  SELECT (SELECT count(*)::integer FROM updated) AS evaluated,
   (SELECT count(*)::integer FROM changes) AS distress_changes
 `,[worldId,year,week,Math.floor(first/52)+1,first%52+1,index]);
 if(rows.length!==1)throw new Error("Weekly finance health settlement failed");
 return {evaluated:rows[0]!.evaluated,distressChanges:rows[0]!.distress_changes};
}
