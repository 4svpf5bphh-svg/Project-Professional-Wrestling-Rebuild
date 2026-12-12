/** Original main lifecycle.ts/growth.ts on the transactional relational World.
 * Human promotions are NEVER deactivated or taken from controllers. The
 * rebuilt World Lock currently requires lifecycle='ACTIVE' for playable cards:
 * preserve that even when a company is financially distressed.
 */
import type {SqlRows} from "./world-operations.js";
import {aiPromotionIdentity,type AiPromotionIdentity} from "../domain/ai-promotion-strategy.js";
import {originalSurvivalCounters,
 originalPromotionScaleScore,sustainableAnnualTier,annualExpansionTargets,ORIGINAL_ROSTER_TARGET,promotionOperatingScale,
 type PromotionTier} from "../domain/living-career.js";
import {STAFF_GRACE_WEEKS,tierRequiredSeatCount} from "../domain/staff-coverage.js";
type Distress="HEALTHY"|"WATCH"|"DISTRESSED"|"CRISIS";
type SurvivalRow={promotion_id:string;tier:PromotionTier;lifecycle:string;
 management_mode:string;human_controlled:boolean;cash:string|number;
 weekly_fixed_overhead:string|number|null;event_cadence_weeks:number|null;
 financial_distress:Distress|null;roster_count:number;
 baseline_weekly_fixed_overhead:string|number;
 baseline_event_cadence_weeks:number;stress_weeks:number;
 crisis_weeks:number;understaffed_weeks:number;healthy_weeks:number;
 restructuring_count:number;last_restructure_week_index:number|null;
};
export async function settleLivingPromotionSurvival(
 tx:SqlRows,worldId:string,year:number,week:number){
 const idx=(year-1)*52+week-1;
 if(!worldId||!Number.isSafeInteger(idx)||idx<0||week<1||week>52)
  throw new Error("Invalid promotion survival World");
 if(idx%4!==0)return {evaluated:0,restructured:0,dormant:0,recovered:0};
 await tx.query(`
 INSERT INTO ppw_promotion_survival(world_id,promotion_id,
  baseline_weekly_fixed_overhead,baseline_event_cadence_weeks)
 SELECT p.world_id,p.promotion_id,p.weekly_fixed_overhead,p.event_cadence_weeks
 FROM ppw_promotions p
 WHERE p.world_id=$1 AND p.weekly_fixed_overhead IS NOT NULL
  AND p.event_cadence_weeks IS NOT NULL
 ON CONFLICT DO NOTHING`,[worldId]);
 const rows=await tx.query<SurvivalRow>(`
 SELECT p.promotion_id,p.tier,p.lifecycle,p.management_mode,p.cash,
  p.weekly_fixed_overhead,p.event_cadence_weeks,p.financial_distress,
  EXISTS(SELECT 1 FROM ppw_promotion_controls control
   WHERE control.world_id=p.world_id AND control.promotion_id=p.promotion_id
    AND control.active) AS human_controlled,
  (SELECT count(DISTINCT c.person_id)::integer FROM ppw_contracts c
   JOIN ppw_people person ON person.world_id=c.world_id
    AND person.person_id=c.person_id AND person.status<>'RETIRED' AND NOT person.manager_only
   WHERE c.world_id=p.world_id AND c.promotion_id=p.promotion_id
    AND c.status='SIGNED' AND c.start_week_index<=$2
    AND c.expires_week_index>=$2) AS roster_count,
  s.baseline_weekly_fixed_overhead,s.baseline_event_cadence_weeks,
  s.stress_weeks,s.crisis_weeks,s.understaffed_weeks,
  s.healthy_weeks,s.restructuring_count,s.last_restructure_week_index
 FROM ppw_promotion_survival s JOIN ppw_promotions p
  ON p.world_id=s.world_id AND p.promotion_id=s.promotion_id
 WHERE p.world_id=$1 AND p.lifecycle NOT IN ('CLOSED','DORMANT')
 ORDER BY p.promotion_id LIMIT 129`,[worldId,idx]);
 if(rows.length>128)throw new Error("Promotion survival capacity exceeded");
 const changes=rows.flatMap(p=>{
  if(!p.financial_distress||!(p.tier in ORIGINAL_ROSTER_TARGET))return [];
  const minimum=Math.max(6,Math.ceil(ORIGINAL_ROSTER_TARGET[p.tier]*.35));
  const counters=originalSurvivalCounters({distress:p.financial_distress,
   healthyWeeks:p.healthy_weeks,stressWeeks:p.stress_weeks,
   crisisWeeks:p.crisis_weeks,understaffedWeeks:p.understaffed_weeks,
   minimumRoster:minimum,rosterCount:p.roster_count,interval:4});
  const stress=counters.stressWeeks>=8;
  const due=stress&&(p.last_restructure_week_index===null||
   idx-p.last_restructure_week_index>=12);
  const ai=p.management_mode==="AI"&&!p.human_controlled;
  const restructure=ai&&due;
  const recovered=ai&&counters.healthyWeeks>=8&&p.restructuring_count>0&&
   Number(p.weekly_fixed_overhead)!==Number(p.baseline_weekly_fixed_overhead);
  // Original has threshold 24 crisis and 12 insufficient staff. Human
  // managers retain their promotions; AI dormancy only after cash exhaustion.
  const dormant=ai&&p.financial_distress==="CRISIS"&&Number(p.cash)<=0&&
   counters.crisisWeeks>=24&&counters.understaffedWeeks>=12&&p.roster_count<6;
  return [{promotion_id:p.promotion_id,
   healthy_weeks:counters.healthyWeeks,stress_weeks:counters.stressWeeks,
   crisis_weeks:counters.crisisWeeks,understaffed_weeks:counters.understaffedWeeks,
   priorRestructures:p.restructuring_count,
   baseline:Number(p.baseline_weekly_fixed_overhead),
   cadence:p.baseline_event_cadence_weeks,crisis:p.financial_distress==="CRISIS",
   restructure:restructure&&!dormant,rawRestructure:restructure,
   dormant,recovered,rosterCount:p.roster_count,minimum}];
 });
 if(!changes.length)return {evaluated:0,restructured:0,dormant:0,recovered:0};
 const saved=await tx.query<{promotion_id:string}>(`
 UPDATE ppw_promotion_survival s SET
  healthy_weeks=x.healthy_weeks,stress_weeks=x.stress_weeks,
  crisis_weeks=x.crisis_weeks,understaffed_weeks=x.understaffed_weeks,
  restructuring_count=s.restructuring_count+
   CASE WHEN x.restructure THEN 1 ELSE 0 END,
  last_restructure_week_index=CASE WHEN x.restructure THEN $3
   ELSE s.last_restructure_week_index END,
  dormant_since_week_index=CASE WHEN x.dormant THEN $3
   ELSE s.dormant_since_week_index END
 FROM jsonb_to_recordset($2::jsonb) x(
  promotion_id text,healthy_weeks integer,stress_weeks integer,
  crisis_weeks integer,understaffed_weeks integer,restructure boolean,dormant boolean)
 WHERE s.world_id=$1 AND s.promotion_id=x.promotion_id
 RETURNING s.promotion_id`,[worldId,JSON.stringify(changes),idx]);
 if(saved.length!==changes.length)throw new Error("Promotion survival counters incomplete");
 const restructured=changes.filter(x=>x.restructure);
 if(restructured.length){
  await tx.query(`
   UPDATE ppw_promotions p SET
    weekly_fixed_overhead=greatest(1,round(x.baseline*
     CASE WHEN x.crisis THEN .68 ELSE .84 END)::bigint),
    event_cadence_weeks=least(4,x.cadence+1)
   FROM jsonb_to_recordset($2::jsonb) x(
    promotion_id text,baseline bigint,crisis boolean,cadence integer)
   WHERE p.world_id=$1 AND p.promotion_id=x.promotion_id
    AND p.management_mode='AI' AND p.lifecycle='ACTIVE'
    AND NOT EXISTS(SELECT 1 FROM ppw_promotion_controls control
     WHERE control.world_id=p.world_id AND control.promotion_id=p.promotion_id
      AND control.active)`,[worldId,JSON.stringify(restructured)]);
  // Original release expensive-first, never below minimum viable roster.
  // Capped at two contracts per promotion per evaluation.
  const releases=await tx.query<{promotion_id:string;person_id:string;
   contract_id:string;weekly_guarantee:string|number;crisis:boolean}>(`
   WITH candidates AS (
    SELECT c.promotion_id,c.person_id,c.contract_id,c.weekly_guarantee,
     x.crisis,row_number() OVER(PARTITION BY c.promotion_id
      ORDER BY c.weekly_guarantee DESC,c.appearance_fee DESC,c.contract_id) AS rank,
     x.roster_count,x.minimum
    FROM ppw_contracts c
    JOIN jsonb_to_recordset($2::jsonb) x(promotion_id text,
     crisis boolean,roster_count integer,minimum integer)
     ON x.promotion_id=c.promotion_id
    WHERE c.world_id=$1 AND c.status='SIGNED'
     AND c.family<>'ONE_OFF' AND c.start_week_index<=$3
     AND c.expires_week_index>=$3
   )
   SELECT promotion_id,person_id,contract_id,weekly_guarantee::text,crisis
   FROM candidates WHERE rank<=least(2,greatest(0,roster_count-minimum))
   ORDER BY promotion_id,rank`,[worldId,JSON.stringify(restructured),idx]);
  if(releases.length){
   const people=new Set<string>();
   // Multiple contracts of one wrestler to one company should not count twice.
   const ordered=releases.filter(x=>{
    const k=x.promotion_id+"|"+x.person_id;
    if(people.has(k))return false;
    people.add(k);return true;
   });
   const done=await tx.query<{contract_id:string}>(`
    UPDATE ppw_contracts c SET status='TERMINATED',revision=revision+1
    FROM jsonb_to_recordset($2::jsonb) x(contract_id text)
    WHERE c.world_id=$1 AND c.contract_id=x.contract_id
     AND c.status='SIGNED' RETURNING c.contract_id`,[
    worldId,JSON.stringify(ordered)]);
   if(done.length!==ordered.length)throw new Error("AI cutbacks conflicted with talent contracts");
   const settlements=ordered.map(x=>({
    ...x,payment:Number(x.weekly_guarantee)*(x.crisis?1:2)}));
   await tx.query(`
    UPDATE ppw_promotions p SET cash=cash-bill.amount,
     last_weekly_net=coalesce(last_weekly_net,0)-bill.amount
    FROM (SELECT promotion_id,sum(payment)::bigint AS amount
     FROM jsonb_to_recordset($2::jsonb) x(promotion_id text,payment bigint)
     GROUP BY promotion_id) bill
    WHERE p.world_id=$1 AND p.promotion_id=bill.promotion_id`,
    [worldId,JSON.stringify(settlements)]);
   await tx.query(`
    INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
    SELECT $1,$3,$4,'CONTRACT_TERMINATED_DURING_RESTRUCTURING',
     jsonb_build_object('promotionId',x.promotion_id,'personId',x.person_id,
      'contractId',x.contract_id,'settlement',x.payment)
    FROM jsonb_to_recordset($2::jsonb) x(
     promotion_id text,person_id text,contract_id text,payment bigint)`,
    [worldId,JSON.stringify(settlements),year,week]);
  }
  await tx.query(`
   INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
   SELECT $1,$3,$4,'PROMOTION_RESTRUCTURED',
    jsonb_build_object('promotionId',x.promotion_id,
     'overhead',greatest(1,round(x.baseline*
      CASE WHEN x.crisis THEN .68 ELSE .84 END)::bigint),
     'cadenceWeeks',least(4,x.cadence+1),
     'restructuringCount',x.priorRestructures+1,'significance',
     CASE WHEN x.crisis THEN 'MAJOR' ELSE 'NOTABLE' END)
   FROM jsonb_to_recordset($2::jsonb) x(promotion_id text,
    baseline bigint,crisis boolean,cadence integer,priorRestructures integer)`,
   [worldId,JSON.stringify(restructured),year,week]);
 }
 const recovered=changes.filter(x=>x.recovered&&!x.restructure);
 if(recovered.length){
  await tx.query(`UPDATE ppw_promotions p SET
   weekly_fixed_overhead=x.baseline,event_cadence_weeks=x.cadence
   FROM jsonb_to_recordset($2::jsonb) x(
    promotion_id text,baseline bigint,cadence integer)
   WHERE p.world_id=$1 AND p.promotion_id=x.promotion_id
    AND p.lifecycle='ACTIVE'`,[worldId,JSON.stringify(recovered)]);
  await tx.query(`INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
   SELECT $1,$3,$4,'PROMOTION_RECOVERED_FROM_DISTRESS',
    jsonb_build_object('promotionId',x.promotion_id,'significance','NOTABLE')
   FROM jsonb_to_recordset($2::jsonb) x(promotion_id text)`,
  [worldId,JSON.stringify(recovered),year,week]);
 }
 const dormant=changes.filter(x=>x.dormant);
 if(dormant.length){
  // Original dormancy pays one week's guarantee on release. The employer
  // settles its own terms, including contracts that serve an affiliate.
  const settled=await tx.query<{promotion_id:string}>(`
   WITH closing AS (
    SELECT p.promotion_id FROM ppw_promotions p
    WHERE p.world_id=$1 AND p.promotion_id=ANY($2::text[])
     AND p.management_mode='AI' AND p.lifecycle='ACTIVE'
     AND NOT EXISTS(SELECT 1 FROM ppw_promotion_controls control
      WHERE control.world_id=p.world_id AND control.promotion_id=p.promotion_id
       AND control.active)
   ), released AS (
    UPDATE ppw_contracts c SET status='TERMINATED',revision=revision+1
    FROM closing p WHERE c.world_id=$1 AND c.promotion_id=p.promotion_id
     AND c.status='SIGNED' AND c.expires_week_index>=$5
    RETURNING c.promotion_id,c.contract_id,c.person_id,c.weekly_guarantee
   ), released_ledger AS (
    INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
    SELECT $1,$3,$4,'CONTRACT_TERMINATED_DURING_RESTRUCTURING',
     jsonb_build_object('promotionId',promotion_id,'personId',person_id,
      'contractId',contract_id,'settlement',weekly_guarantee,'significance','ROUTINE')
    FROM released
   ), withdrawn AS (
    UPDATE ppw_contract_offers o SET status='WITHDRAWN',rejection_reason='promotion dormancy'
    FROM closing p WHERE o.world_id=$1 AND o.promotion_id=p.promotion_id AND o.status='PENDING'
   ), bills AS (
    SELECT promotion_id,sum(weekly_guarantee)::bigint AS amount,count(*) AS releases
    FROM released GROUP BY promotion_id
   ), closed AS (
    UPDATE ppw_promotions p SET lifecycle='DORMANT',weekly_fixed_overhead=0,
     cash=p.cash-coalesce(bills.amount,0),
     last_weekly_net=coalesce(p.last_weekly_net,0)-coalesce(bills.amount,0)
    FROM closing LEFT JOIN bills USING(promotion_id)
    WHERE p.world_id=$1 AND p.promotion_id=closing.promotion_id
    RETURNING p.promotion_id,p.cash,coalesce(bills.releases,0) AS releases
   )
   INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
   SELECT $1,$3,$4,'PROMOTION_ENTERED_DORMANCY',
    jsonb_build_object('promotionId',promotion_id,'cash',cash,
     'releasedContracts',releases,'significance','MAJOR') FROM closed
   RETURNING payload->>'promotionId' AS promotion_id`,
   [worldId,dormant.map(x=>x.promotion_id),year,week,idx]);
  if(settled.length!==dormant.length)throw new Error("Dormancy settlement conflicted with promotion control");
 }
 return {evaluated:changes.length,restructured:restructured.length,
  dormant:dormant.length,recovered:recovered.length};
}
type AnnualRow={promotion_id:string;tier:PromotionTier;financial_distress:Distress;
 media_reach:number;markets:unknown;show_performance:string|number|null;
 completed:number;certified_markets:string[]|null;already_changed:boolean;
 live_weeks:number;tv_weeks:number;late_live_weeks:number;late_tv_weeks:number;repeat_live_markets:number};
const expansionEvidence=JSON.stringify(Object.entries(annualExpansionTargets)
 .map(([tier,{attendance,tvRating}])=>({tier,attendance,tv_rating:tvRating})));
const scaleEventFieldsSql=`completed.week,booked.market_id,
 eco.attendance>=rules.attendance AS paid_draw,
 eco.audience_format='TV' AND eco.tv_household_rating>=rules.tv_rating AS tv_draw`;
const scaleCertifiedEventsSql=`JOIN ppw_show_economics eco ON eco.world_id=completed.world_id
 AND eco.show_id=completed.show_id`;
const scaleBookedEventSql=`LEFT JOIN ppw_booking_drafts booked ON booked.world_id=completed.world_id
 AND booked.promotion_id=completed.promotion_id AND booked.draft_id=completed.show_id
 AND booked.status='SUBMITTED'`;
const scaleAudienceCountsSql=`count(DISTINCT week) FILTER(WHERE paid_draw)::integer AS live_weeks,
 count(DISTINCT week) FILTER(WHERE tv_draw)::integer AS tv_weeks,
 count(DISTINCT week) FILTER(WHERE paid_draw AND week>26)::integer AS late_live_weeks,
 count(DISTINCT week) FILTER(WHERE tv_draw AND week>26)::integer AS late_tv_weeks`;
const scaleRepeatMarketsSql=(byPromotion:boolean)=>`SELECT ${byPromotion?"promotion_id,":""}market_id
 FROM season WHERE market_id IS NOT NULL AND paid_draw
 GROUP BY ${byPromotion?"promotion_id,":""}market_id HAVING count(DISTINCT week)>=2`;

export type SeasonAudienceProgress={liveWeeks:number;tvWeeks:number;lateLiveWeeks:number;
 lateTvWeeks:number;repeatLiveMarkets:number};
/** Owner projection of the same certified audience tests used at annual settlement. */
export const seasonAudienceProgressSql=`CASE WHEN p.tier<>'GLOBAL' THEN (
 WITH season AS (
  SELECT ${scaleEventFieldsSql}
  FROM ppw_completed_shows completed
  ${scaleCertifiedEventsSql}
  JOIN jsonb_to_recordset('${expansionEvidence}'::jsonb) rules(tier text,attendance integer,tv_rating numeric)
   ON rules.tier=p.tier
  ${scaleBookedEventSql}
  WHERE completed.world_id=p.world_id AND completed.promotion_id=p.promotion_id
   AND completed.year=w.year AND completed.week<w.week
 ), audience AS (
  SELECT ${scaleAudienceCountsSql} FROM season
 )
 SELECT jsonb_build_object('liveWeeks',live_weeks,'tvWeeks',tv_weeks,'lateLiveWeeks',late_live_weeks,
  'lateTvWeeks',late_tv_weeks,'repeatLiveMarkets',(SELECT count(*) FROM (${scaleRepeatMarketsSql(false)}) markets))
 FROM audience
) END`;

export async function settleAnnualPromotionScale(
 tx:SqlRows,worldId:string,year:number,week:number){
 if(week!==52)return {evaluated:0,changed:0};
 const rows=await tx.query<AnnualRow>(`
 WITH locals AS (
  SELECT s.promotion_id,jsonb_agg(jsonb_build_object(
   'marketId',s.market_id,'liveStrength',s.live_strength,'awareness',s.awareness,
   'loyalty',s.loyalty) ORDER BY s.market_id) AS markets
  FROM ppw_promotion_market_states s WHERE s.world_id=$1
  GROUP BY s.promotion_id
 ), season AS (
  SELECT completed.promotion_id,${scaleEventFieldsSql},
   completed.crowd_response*.55+
    least(100,greatest(0,eco.attendance::double precision/
     greatest(1,eco.expected_demand)*75))*.45 AS performance
  FROM ppw_completed_shows completed
  JOIN ppw_promotions promotion ON (promotion.world_id,promotion.promotion_id)=
   (completed.world_id,completed.promotion_id)
  ${scaleCertifiedEventsSql}
  LEFT JOIN jsonb_to_recordset($3::jsonb) rules(tier text,attendance integer,tv_rating numeric)
   ON rules.tier=promotion.tier
  ${scaleBookedEventSql}
  WHERE completed.world_id=$1 AND (completed.year,completed.week)
   BETWEEN ($2::integer,1) AND ($2::integer,52)
 ), events AS (
  SELECT promotion_id,count(*)::integer AS completed,avg(performance) AS show_performance,
   array_agg(DISTINCT market_id) FILTER(WHERE market_id IS NOT NULL) AS certified_markets,
   ${scaleAudienceCountsSql}
  FROM season GROUP BY promotion_id
 ), touring AS (
  SELECT promotion_id,count(*)::integer AS markets FROM (
   ${scaleRepeatMarketsSql(true)}
  ) repeat_draws GROUP BY promotion_id
 )
 SELECT p.promotion_id,p.tier,p.financial_distress,p.media_reach,
  locals.markets,events.show_performance,events.certified_markets,coalesce(events.completed,0) AS completed,
  coalesce(events.live_weeks,0) AS live_weeks,coalesce(events.tv_weeks,0) AS tv_weeks,
  coalesce(events.late_live_weeks,0) AS late_live_weeks,coalesce(events.late_tv_weeks,0) AS late_tv_weeks,
  coalesce(touring.markets,0) AS repeat_live_markets,
  EXISTS(SELECT 1 FROM ppw_ledger_events change
   WHERE change.world_id=p.world_id AND change.year=$2 AND change.week=52
    AND change.event_type='PROMOTION_TIER_CHANGED'
    AND change.payload->>'promotionId'=p.promotion_id) AS already_changed
 FROM ppw_promotions p LEFT JOIN locals ON locals.promotion_id=p.promotion_id
 LEFT JOIN events ON events.promotion_id=p.promotion_id
 LEFT JOIN touring ON touring.promotion_id=p.promotion_id
 WHERE p.world_id=$1 AND p.lifecycle NOT IN ('DORMANT','CLOSED')
 ORDER BY p.promotion_id LIMIT 129`,[worldId,year,expansionEvidence]);
 if(rows.length>128)throw new Error("Annual promotion scale capacity exceeded");
 const eligible=rows.flatMap(x=>{
  if(!x.financial_distress||x.media_reach===null||!x.markets||
   (x.completed>0&&x.show_performance===null))return [];
  const local=x.markets as {marketId:string;liveStrength:number;awareness:number;loyalty:number}[];
  if(!Array.isArray(local)||local.length>128||
   !local.every(m=>[m.liveStrength,m.awareness,m.loyalty].every(Number.isFinite)))
   throw new Error("Annual company lacks verified local market evidence");
  const performance=x.completed>0?Number(x.show_performance):45;
  const evidence={localMarkets:local,showPerformance:performance,
   mediaReach:x.media_reach,financialDistress:x.financial_distress};
  const score=originalPromotionScaleScore(evidence);
  // Preserve existing retention rules. An expansion bid only gets breadth
  // credit for territories that hosted a certified show this season.
  const markets=new Set(x.certified_markets??[]);
  const expansionScore=originalPromotionScaleScore({...evidence,
   localMarkets:local.map(m=>({...m,certifiedShow:markets.has(m.marketId)}))});
  const audience={liveWeeks:x.live_weeks,tvWeeks:x.tv_weeks,repeatLiveMarkets:x.repeat_live_markets,
   lateLiveWeeks:x.late_live_weeks,lateTvWeeks:x.late_tv_weeks};
  const next=x.already_changed?x.tier:sustainableAnnualTier(x.tier,score,x.financial_distress,expansionScore,audience);
  return [{promotion_id:x.promotion_id,from_tier:x.tier,to_tier:next,
   score,expansionScore,audience,cadence:{GLOBAL:1,NATIONAL:1,RISING:2,INDEPENDENT:2,LOCAL:3}[next]}];
 });
 const changed=eligible.filter(x=>x.from_tier!==x.to_tier).map(x=>({
  ...x,
  grantGrace:tierRequiredSeatCount(x.to_tier)>tierRequiredSeatCount(x.from_tier),
 }));
 // Store an unrounded basis once. Future moves price from that basis
 // and recovery always uses the same baseline as the recurring accounts.
 const operating=eligible.map(x=>({
  promotion_id:x.promotion_id,from_units:promotionOperatingScale[x.from_tier].units,
  to_units:promotionOperatingScale[x.to_tier].units,
  adjustment:promotionOperatingScale[x.from_tier].firstReviewIncrease,
 }));
 if(operating.length)await tx.query(`
  WITH rated AS (
   SELECT s.world_id,s.promotion_id,s.baseline_weekly_fixed_overhead AS previous,
    coalesce(s.overhead_scale_basis,
     (s.baseline_weekly_fixed_overhead+x.adjustment)::numeric/x.from_units) AS basis,
    x.to_units
   FROM jsonb_to_recordset($2::jsonb) x(
    promotion_id text,from_units integer,to_units integer,adjustment integer)
   JOIN ppw_promotion_survival s ON s.world_id=$1 AND s.promotion_id=x.promotion_id
   JOIN ppw_worlds w ON w.world_id=s.world_id AND w.show_economics_enabled
   WHERE (s.overhead_scale_basis IS NULL OR x.from_units<>x.to_units)
    AND s.baseline_weekly_fixed_overhead>0
  ), scaled AS (
   UPDATE ppw_promotion_survival s
   SET overhead_scale_basis=rated.basis,
    baseline_weekly_fixed_overhead=round(rated.basis*rated.to_units)
   FROM rated WHERE (s.world_id,s.promotion_id)=(rated.world_id,rated.promotion_id)
   RETURNING s.world_id,s.promotion_id,rated.previous,s.baseline_weekly_fixed_overhead AS cost
  )
  UPDATE ppw_promotions p SET weekly_fixed_overhead=CASE
   WHEN p.weekly_fixed_overhead=scaled.previous THEN scaled.cost
   WHEN p.weekly_fixed_overhead=round(scaled.previous*.68) THEN greatest(1,round(scaled.cost*.68))
   WHEN p.weekly_fixed_overhead=round(scaled.previous*.84) THEN greatest(1,round(scaled.cost*.84))
   ELSE greatest(1,round(p.weekly_fixed_overhead::numeric*scaled.cost/scaled.previous)) END
  FROM scaled WHERE (p.world_id,p.promotion_id)=(scaled.world_id,scaled.promotion_id)
 `,[worldId,JSON.stringify(operating)]);
 if(changed.length){
  const nextGraceUntil=(year-1)*52+week+STAFF_GRACE_WEEKS;
  // Tier modifies all companies' scale, but never steals a human manager's
  // chosen calendar cadence or overrides authored weekly cards.
  await tx.query(`
   UPDATE ppw_promotions p SET tier=x.to_tier,
    staff_grace_until_week_index=CASE WHEN x."grantGrace"
     THEN GREATEST(COALESCE(p.staff_grace_until_week_index,0),$3)
     ELSE p.staff_grace_until_week_index END,
    event_cadence_weeks=CASE WHEN p.management_mode='AI' AND
     NOT EXISTS(SELECT 1 FROM ppw_promotion_controls c
      WHERE c.world_id=p.world_id AND c.promotion_id=p.promotion_id
       AND c.active) THEN least(4,x.cadence+CASE WHEN EXISTS (
      SELECT FROM ppw_promotion_survival s WHERE s.world_id=p.world_id
       AND s.promotion_id=p.promotion_id AND p.event_cadence_weeks>s.baseline_event_cadence_weeks
     ) THEN 1 ELSE 0 END) ELSE p.event_cadence_weeks END
   FROM jsonb_to_recordset($2::jsonb) x(
    promotion_id text,to_tier text,cadence integer,"grantGrace" boolean)
   WHERE p.world_id=$1 AND p.promotion_id=x.promotion_id
    AND p.tier<>x.to_tier`,[worldId,JSON.stringify(changed),nextGraceUntil]);
  await tx.query(`
   UPDATE ppw_promotion_survival s SET baseline_event_cadence_weeks=x.cadence
   FROM jsonb_to_recordset($2::jsonb) x(promotion_id text,cadence integer)
   WHERE s.world_id=$1 AND s.promotion_id=x.promotion_id`,
  [worldId,JSON.stringify(changed)]);
  await tx.query(`
   INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
   SELECT $1,$3,$4,'PROMOTION_TIER_CHANGED',
    jsonb_build_object('promotionId',x.promotion_id,'fromTier',x.from_tier,
     'toTier',x.to_tier,'scaleScore',x.score,'expansionScore',x."expansionScore",
     'audienceEvidence',x.audience,'normalCadenceWeeks',x.cadence,'significance','NOTABLE')
   FROM jsonb_to_recordset($2::jsonb) x(promotion_id text,from_tier text,
    to_tier text,score double precision,"expansionScore" double precision,audience jsonb,cadence integer)`,
   [worldId,JSON.stringify(changed),year,week]);
 }
 return {evaluated:eligible.length,changed:changed.length};
}

/** Emergency signings from original main lifecycle.ts: a distressed AI
 * promotion can rescue its working roster with short, cheap free-agent deals.
 * This is a certified-week-only batched write: no background negotiation,
 * polling, human control, or player authority. Never poach contracted talent.
 */
import {DeterministicRng,deterministicSeedFromText} from "../simulation/legacy/rng.js";
type EmergencyCandidate={
 person_id:string;career_stage:"PROSPECT"|"PRIME"|"VETERAN"|"SPECIAL_ATTRACTION";
 recognition:number;popularity:number;in_ring_quality:number;
 match_craft:number;presentation:number;contract_priorities:{
  money:number;role:number;exposure:number;prestige:number;
  schedule:number;loyalty:number
 };
 booking_division?:"MEN"|"WOMEN"|null;
 manager_only?:boolean;
 legend_id?:string|null;
 legend_members?:string[]|null;
};
export function originalEmergencyAcceptance(seed:string|number,index:number,
 promotionId:string,personId:string,priority:EmergencyCandidate["contract_priorities"]){
 const rng=new DeterministicRng(deterministicSeedFromText(
  String(seed)+":"+index+":"+promotionId+":"+personId+":survival-signing"));
 const chance=Math.min(.9,.42+priority.exposure/450+
  (100-priority.money)/600+priority.role/900);
 return rng.chance(chance);
}
function originalMarketWeeklyValue(p:EmergencyCandidate):number{
 const avg=(p.in_ring_quality+p.match_craft+p.presentation)/3;
 const mult=p.career_stage==="SPECIAL_ATTRACTION"?1.35:
  p.career_stage==="VETERAN"?1.1:p.career_stage==="PROSPECT"?.75:1;
 return Math.round((500+p.recognition*50+p.popularity*30+avg*25)*mult);
}
export async function recruitDistressedAiRosters(
 tx:SqlRows,worldId:string,year:number,week:number,
){
 const index=(year-1)*52+week-1;
 if(index%4!==0)return {eligible:0,signed:0};
 const seedRows=await tx.query<{seed:string|number}>(`
  SELECT seed FROM ppw_worlds WHERE world_id=$1`,[worldId]);
 if(seedRows.length!==1)throw new Error("Missing emergency roster World");
 const rosters=await tx.query<{promotion_id:string;tier:PromotionTier;
  roster_size:number}>(`
  SELECT p.promotion_id,p.tier,
   (SELECT count(DISTINCT c.person_id)::integer
    FROM ppw_contracts c JOIN ppw_people person
     ON person.world_id=c.world_id AND person.person_id=c.person_id
    WHERE c.world_id=p.world_id AND c.promotion_id=p.promotion_id
     AND c.status='SIGNED' AND person.status='ACTIVE' AND NOT person.manager_only
     AND c.start_week_index<=$2 AND c.expires_week_index>=$2) AS roster_size
  FROM ppw_promotions p
  WHERE p.world_id=$1 AND p.lifecycle='ACTIVE' AND p.management_mode='AI'
   AND p.financial_distress IN ('DISTRESSED','CRISIS')
   AND NOT EXISTS(SELECT 1 FROM ppw_promotion_controls c
    WHERE c.world_id=p.world_id AND c.promotion_id=p.promotion_id
     AND c.active)
  ORDER BY p.promotion_id LIMIT 129`,[worldId,index]);
 if(rosters.length>128)throw new Error("AI promotion population exceeds World limit");
 const under=rosters.filter(p=>{
  const minimum=Math.max(6,Math.ceil(ORIGINAL_ROSTER_TARGET[p.tier]*.35));
  return p.roster_size<Math.max(minimum,Math.ceil(ORIGINAL_ROSTER_TARGET[p.tier]*.55));
 });
 if(!under.length)return {eligible:0,signed:0};
 const candidates=await tx.query<EmergencyCandidate>(`
 SELECT person_id,career_stage,recognition,popularity,
  in_ring_quality,match_craft,presentation,contract_priorities
 FROM ppw_people p
 WHERE p.world_id=$1 AND p.status='ACTIVE' AND NOT p.manager_only AND
  p.career_stage IS NOT NULL AND p.recognition IS NOT NULL AND
  p.popularity IS NOT NULL AND p.in_ring_quality IS NOT NULL AND
  p.match_craft IS NOT NULL AND p.presentation IS NOT NULL AND
  p.contract_priorities IS NOT NULL
  AND NOT EXISTS(SELECT 1 FROM ppw_contract_offers o
   WHERE o.world_id=p.world_id AND o.person_id=p.person_id AND o.status='PENDING')
  AND NOT EXISTS(SELECT 1 FROM ppw_contracts c
   WHERE c.world_id=p.world_id AND c.person_id=p.person_id
    AND c.status='SIGNED' AND c.expires_week_index>=$2)
  -- Allow human promoters one OPEN World week to pursue new legends.
  AND NOT EXISTS(SELECT 1 FROM ppw_world_legend_unlocks legend
   WHERE legend.world_id=p.world_id AND p.person_id=ANY(legend.person_ids)
    AND legend.ai_eligible_from_week_index>$2)
  -- Emergency recruitment is an individual rescue offer. It must not split
  -- an established two-person Legend team; only the strategic, bundled
  -- recruitment pass can evaluate and fund both partners together.
  AND NOT EXISTS(SELECT 1 FROM ppw_world_legend_unlocks legend
   WHERE legend.world_id=p.world_id AND p.person_id=ANY(legend.person_ids)
    AND cardinality(legend.person_ids)>1)
 ORDER BY ((500+p.recognition*50+p.popularity*30+
   (p.in_ring_quality+p.match_craft+p.presentation)/3*25)*
   CASE p.career_stage WHEN 'SPECIAL_ATTRACTION' THEN 1.35
    WHEN 'VETERAN' THEN 1.1 WHEN 'PROSPECT' THEN .75 ELSE 1 END) ASC,
  (p.in_ring_quality+p.match_craft+p.presentation) DESC,p.person_id
 LIMIT 256`,[worldId,index]);
 if(candidates.length>256)throw new Error("Unbounded emergency candidate pool");
 const used=new Set<string>();
 const signings:{id:string;promotion:string;person:string;family:string;
  expiry:number;guarantee:number;appearance:number;role:string}[]=[];
 for(const roster of under){
  const minimum=Math.max(6,Math.ceil(ORIGINAL_ROSTER_TARGET[roster.tier]*.35));
  const floor=Math.max(minimum,Math.ceil(ORIGINAL_ROSTER_TARGET[roster.tier]*.55));
  const needed=Math.min(2,floor-roster.roster_size);
  for(const person of candidates){
   if(signings.filter(x=>x.promotion===roster.promotion_id).length>=needed)break;
   if(used.has(person.person_id))continue;
   const priority=person.contract_priorities;
   if(!priority||!["money","role","prestige","schedule","loyalty","exposure"]
    .every(k=>Number.isFinite(priority[k as keyof typeof priority])&&
     priority[k as keyof typeof priority]>=0&&priority[k as keyof typeof priority]<=100))
    continue;
   if(!originalEmergencyAcceptance(seedRows[0]!.seed,index,
    roster.promotion_id,person.person_id,priority))continue;
   const market=originalMarketWeeklyValue(person);
   used.add(person.person_id);
   signings.push({
    id:"survival:"+index+":"+roster.promotion_id+":"+person.person_id,
    promotion:roster.promotion_id,person:person.person_id,
    family:"LIMITED_NON_EXCLUSIVE",expiry:index+12,
    guarantee:Math.round(market*.1),
    appearance:Math.round(market*.95),
    role:person.career_stage==="PROSPECT"?"DEVELOPMENTAL":"LOWER_CARD"
   });
  }
 }
 if(!signings.length)return {eligible:under.length,signed:0};
 const inserted=await tx.query<{contract_id:string}>(`
 INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,
  family,status,remaining_dates,date_entitlement,start_week_index,
  expires_week_index,weekly_guarantee,appearance_fee,signing_bonus,
  role_expectation,creative_control)
 SELECT $1,x.id,x.person,x.promotion,'LIMITED_NON_EXCLUSIVE','SIGNED',5,5,
  $3,x.expiry,x.guarantee,x.appearance,0,x.role,'NONE'
 FROM jsonb_to_recordset($2::jsonb) x(id text,person text,
  promotion text,expiry integer,guarantee bigint,appearance bigint,role text)
 WHERE NOT EXISTS(SELECT 1 FROM ppw_contracts c
  WHERE c.world_id=$1 AND c.person_id=x.person AND c.status='SIGNED'
   AND c.expires_week_index>=$3)
 RETURNING contract_id`,[worldId,JSON.stringify(signings),index]);
 if(inserted.length!==signings.length)
  throw new Error("Emergency signing conflicted; rolling back certified World week");
 await tx.query(`
 INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
 SELECT $1,$3,$4,'EMERGENCY_TALENT_SIGNED',jsonb_build_object(
  'promotionId',x.promotion,'personId',x.person,'contractId',x.id,
  'weeklyGuarantee',x.guarantee,'appearanceFee',x.appearance,
  'dates',5,'significance','ROUTINE')
 FROM jsonb_to_recordset($2::jsonb) x(id text,promotion text,
  person text,guarantee bigint,appearance bigint)`,
 [worldId,JSON.stringify(signings),year,week]);
 return {eligible:under.length,signed:signings.length};
}

/** One financially responsible recruitment opportunity per solvent AI company
 * every 13 completed weeks. The distressed emergency recruitment above stays
 * unchanged. No timer, polling, human booking or automatic legend privilege.
 * Contract rights, available talent and the owner-private finances decide.
 */
export function strategicTalentFit(p:EmergencyCandidate,identity:AiPromotionIdentity){
 const base=identity==="WORKRATE"?
   p.in_ring_quality*.46+p.match_craft*.46+p.presentation*.08:
  identity==="SPECTACLE"?
   p.in_ring_quality*.35+p.match_craft*.20+p.presentation*.45:
  identity==="STAR_POWER"?
   p.popularity*.32+p.recognition*.27+p.presentation*.41:
   p.match_craft*.36+p.presentation*.46+p.in_ring_quality*.18;
 // Prefer authentic potential over simply bidding most for a famous veteran.
 return base+(p.career_stage==="PROSPECT"?8:0);
}
/** A company recruits for gaps, not merely because an unlocked Legend exists.
 * Existing elite divisions can pass; deep rosters never hoard indefinitely.
 */
export function strategicRosterNeed(
 candidate:Pick<EmergencyCandidate,"booking_division"|"popularity">,
 roster:{size:number;target:number;women:number;topPopularity:number},
):number{
 if(roster.size>=roster.target)return -100;
 const womenFloor=Math.max(3,Math.ceil(roster.target*.18));
 const divisionNeed=candidate.booking_division==="WOMEN"&&roster.women<womenFloor;
 const headlineNeed=roster.topPopularity<76&&
  candidate.popularity>=roster.topPopularity+8;
 const depthNeed=roster.size<Math.ceil(roster.target*.80);
 if(!divisionNeed&&!headlineNeed&&!depthNeed)return -100;
 return (divisionNeed?20:0)+(headlineNeed?15:0)+
  (depthNeed?Math.min(12,roster.target-roster.size):0);
}
export async function recruitStrategicAiRosters(
 tx:SqlRows,worldId:string,year:number,week:number
):Promise<{eligible:number;signed:number}>{
 const index=(year-1)*52+week-1;
 if(!worldId||!Number.isSafeInteger(index)||index<0||week<1||week>52)
  throw new Error("Invalid strategic AI recruitment week");
 if(index<13||index%13!==0)return {eligible:0,signed:0};
 const promotions=await tx.query<{
  promotion_id:string;tier:PromotionTier;cash:string;
  weekly_media_income:string;weekly_sponsor_income:string;
  weekly_fixed_overhead:string;talent_guarantees:string;staff_payroll:string;
  roster_size:number;womens_roster:number;highest_popularity:number;
  manager_count:number;screen_clients:number;manager_market:boolean;
  ai_risk_tolerance:number;
  ai_match_quality_preference:number;ai_star_preference:number;
 }>(`
 SELECT p.promotion_id,p.tier,p.cash::text,
  p.weekly_media_income::text,p.weekly_sponsor_income::text,
  p.weekly_fixed_overhead::text,
  coalesce((SELECT sum(c.weekly_guarantee) FROM ppw_contracts c
   WHERE c.world_id=p.world_id AND c.promotion_id=p.promotion_id
    AND c.status='SIGNED' AND c.start_week_index<=$2+1
    AND c.expires_week_index>=$2+1),0)::text AS talent_guarantees,
  coalesce((SELECT sum(e.weekly_salary) FROM ppw_staff_employments e
   WHERE e.world_id=p.world_id AND e.promotion_id=p.promotion_id
    AND e.status='ACTIVE' AND e.start_week_index<=$2+1
    AND e.expires_week_index>=$2+1),0)::text AS staff_payroll,
  p.ai_risk_tolerance,p.ai_match_quality_preference,p.ai_star_preference,
  roster.roster_size,roster.womens_roster,roster.highest_popularity,roster.manager_count,roster.screen_clients,
  EXISTS(SELECT 1 FROM ppw_people guide WHERE guide.world_id=$1 AND guide.status='ACTIVE' AND guide.manager_only
   AND NOT EXISTS(SELECT 1 FROM ppw_contracts agreement WHERE agreement.world_id=$1
    AND agreement.person_id=guide.person_id AND agreement.status='SIGNED' AND agreement.expires_week_index>=$2+1)
   AND NOT EXISTS(SELECT 1 FROM ppw_contract_offers offer WHERE offer.world_id=$1
    AND offer.person_id=guide.person_id AND offer.status='PENDING')) AS manager_market
 FROM ppw_promotions p
 LEFT JOIN LATERAL (
  SELECT count(DISTINCT c.person_id) FILTER(WHERE NOT person.manager_only)::integer AS roster_size,
   count(DISTINCT c.person_id) FILTER (
    WHERE person.booking_division='WOMEN')::integer AS womens_roster,
   coalesce(max(person.popularity) FILTER(WHERE NOT person.manager_only),0)::integer AS highest_popularity,
   count(DISTINCT c.person_id) FILTER(WHERE person.manager_only)::integer AS manager_count,
   count(DISTINCT c.person_id) FILTER(WHERE NOT person.manager_only AND person.presentation<=68
    AND person.momentum>=43)::integer AS screen_clients
  FROM ppw_contracts c
  JOIN ppw_people person ON person.world_id=c.world_id
   AND person.person_id=c.person_id AND person.status='ACTIVE'
  WHERE c.world_id=p.world_id AND c.promotion_id=p.promotion_id
   AND c.status='SIGNED' AND c.start_week_index<=$2+1
   AND c.expires_week_index>=$2+1
 ) roster ON TRUE
 WHERE p.world_id=$1 AND p.management_mode='AI' AND p.lifecycle='ACTIVE'
  AND p.financial_distress='HEALTHY' AND p.last_weekly_net>=0
  AND p.weekly_media_income IS NOT NULL AND p.weekly_sponsor_income IS NOT NULL
  AND p.weekly_fixed_overhead IS NOT NULL AND p.ai_risk_tolerance IS NOT NULL
  AND p.ai_match_quality_preference IS NOT NULL AND p.ai_star_preference IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM ppw_promotion_controls control
   WHERE control.world_id=p.world_id AND control.promotion_id=p.promotion_id
    AND control.active)
  AND NOT EXISTS (SELECT 1 FROM ppw_contracts c WHERE c.world_id=p.world_id
   AND c.promotion_id=p.promotion_id
   AND c.contract_id LIKE ('strategic:'||$2::text||':'||p.promotion_id||':%'))
 ORDER BY p.promotion_id LIMIT 129`,[worldId,index]);
 if(promotions.length>128)throw new Error("AI recruitment promotion bound exceeded");
 const targets=promotions.flatMap(p=>{
  const target=ORIGINAL_ROSTER_TARGET[p.tier];
  const surplus=Number(p.weekly_media_income)+Number(p.weekly_sponsor_income)-
   Number(p.weekly_fixed_overhead)-Number(p.talent_guarantees)-
   Number(p.staff_payroll);
  if(target===undefined||surplus<=1000||Number(p.cash)<=Number(p.weekly_fixed_overhead)*16)return [];
  const recruitWrestler=p.roster_size<target&&(p.roster_size<Math.ceil(target*.8)||
   p.womens_roster<Math.max(3,Math.ceil(target*.18))||p.highest_popularity<76);
  const recruitManager=p.manager_market&&p.roster_size>=Math.ceil(target*.8)&&p.manager_count===0&&p.screen_clients>=2;
  return recruitWrestler||recruitManager?[{...p,target,surplus,recruitWrestler,recruitManager}]:[];
 });
 if(!targets.length)return {eligible:0,signed:0};
 const people=await tx.query<EmergencyCandidate>(`
  SELECT p.person_id,p.career_stage,p.booking_division,p.recognition,p.popularity,
   p.in_ring_quality,p.match_craft,p.presentation,p.contract_priorities,p.manager_only,
   legend.legend_id,legend.person_ids AS legend_members
  FROM ppw_people p
  LEFT JOIN ppw_world_legend_unlocks legend ON legend.world_id=p.world_id
   AND p.person_id=ANY(legend.person_ids)
   AND legend.ai_eligible_from_week_index<=$2
  WHERE p.world_id=$1 AND p.status='ACTIVE' AND p.career_stage IS NOT NULL AND ($3 OR NOT p.manager_only)
   AND p.recognition IS NOT NULL AND p.popularity IS NOT NULL
   AND p.in_ring_quality IS NOT NULL AND p.match_craft IS NOT NULL
   AND p.presentation IS NOT NULL AND p.contract_priorities IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM ppw_contracts c WHERE c.world_id=p.world_id
    AND c.person_id=p.person_id AND c.status='SIGNED'
    AND c.expires_week_index>=$2+1)
   AND (NOT p.manager_only OR NOT EXISTS(SELECT 1 FROM ppw_contract_offers offer
    WHERE offer.world_id=p.world_id AND offer.person_id=p.person_id AND offer.status='PENDING'))
   AND NOT EXISTS (SELECT 1 FROM ppw_world_legend_unlocks legend
    WHERE legend.world_id=p.world_id AND p.person_id=ANY(legend.person_ids)
    AND legend.ai_eligible_from_week_index>$2)
  -- Scout known available Legends first, not solely the least-popular prospects.
  -- This affects consideration, never forces a signing or bypasses contract fit.
  ORDER BY CASE WHEN p.manager_only THEN 0 WHEN legend.legend_id IS NOT NULL THEN 1 ELSE 2 END,
   (p.in_ring_quality+p.match_craft+p.presentation+p.popularity+p.recognition)
    DESC,p.person_id LIMIT (CASE WHEN $3 THEN 264 ELSE 256 END)`,[worldId,index,targets.some(p=>p.recruitManager)]);
 if(people.length>264)throw new Error("AI free agent scouting batch exceeded bounds");
 const used=new Set<string>(),signings:{
  id:string;promotion:string;person:string;expiry:number;
  guarantee:number;appearance:number;role:string;
 }[]=[];
 for(const promotion of targets){
  const identity=aiPromotionIdentity({
   riskTolerance:promotion.ai_risk_tolerance,
   matchQualityPreference:promotion.ai_match_quality_preference,
   starPreference:promotion.ai_star_preference});
  const {target,surplus}=promotion;
  const roster={size:promotion.roster_size,target,
   women:promotion.womens_roster,topPopularity:promotion.highest_popularity};
  const score=(p:EmergencyCandidate)=>strategicTalentFit(p,identity)+
   strategicRosterNeed(p,roster);
  const candidates=people.filter(p=>!used.has(p.person_id)&&
   (p.manager_only?promotion.recruitManager:promotion.recruitWrestler&&strategicRosterNeed(p,roster)>=0))
   .sort((a,b)=>Number(!!b.manager_only)-Number(!!a.manager_only)||score(b)-score(a)||
    originalMarketWeeklyValue(a)-originalMarketWeeklyValue(b)||
    a.person_id.localeCompare(b.person_id));
  for(const p of candidates){
   const groupIds=p.legend_members?.length&&p.legend_members.length>1?
    p.legend_members:[p.person_id];
   // Existing named tag teams enter and remain together. Don't create
   // a contract for one Road Warrior and silently leave the other behind.
   if(groupIds.length>2)continue;
   const bundle=groupIds.map(id=>people.find(person=>person.person_id===id));
   if(bundle.some(member=>!member||used.has(member.person_id)))continue;
   const members=bundle as EmergencyCandidate[];
   if(!p.manager_only&&roster.size+members.length>target)continue;
   if(members.some(member=>!member.contract_priorities||
    !["money","role","prestige","schedule","loyalty","exposure"].every(k=>
     Number.isFinite(member.contract_priorities[k as keyof typeof member.contract_priorities])&&
     member.contract_priorities[k as keyof typeof member.contract_priorities]>=0&&
     member.contract_priorities[k as keyof typeof member.contract_priorities]<=100)))continue;
   const offers=members.map(member=>{
    const price=originalMarketWeeklyValue(member);
    return {person:member,guarantee:Math.round(price*.1),
     appearance:Math.round(price*.8)};
   });
   const totalGuarantee=offers.reduce((sum,x)=>sum+x.guarantee,0);
   const totalAppearance=offers.reduce((sum,x)=>sum+x.appearance,0);
   // Bundle costs must fit together, never each in isolation.
   if(totalGuarantee>surplus*.15||Number(promotion.cash)<totalAppearance*3)continue;
   if(!members.every(member=>originalEmergencyAcceptance(String(index),index,
    promotion.promotion_id,member.person_id,member.contract_priorities)))continue;
   for(const offer of offers){
    const member=offer.person;
    signings.push({id:"strategic:"+index+":"+promotion.promotion_id+":"+member.person_id,
     promotion:promotion.promotion_id,person:member.person_id,expiry:index+26,
     guarantee:offer.guarantee,appearance:offer.appearance,
     role:member.manager_only?"MID_CARD":member.career_stage==="PROSPECT"?"DEVELOPMENTAL":
      member.popularity>=78?"UPPER_CARD":"LOWER_CARD"});
    used.add(member.person_id);
   }
   break;
  }
 }
 if(!signings.length)return {eligible:targets.length,signed:0};
 const recorded=await tx.query<{contract_id:string}>(`
  INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,
   family,status,remaining_dates,date_entitlement,start_week_index,
   expires_week_index,weekly_guarantee,appearance_fee,signing_bonus,
   role_expectation,creative_control)
  SELECT $1,x.id,x.person,x.promotion,'LIMITED_NON_EXCLUSIVE',
   'SIGNED',8,8,$3+1,x.expiry,x.guarantee,x.appearance,0,x.role,'NONE'
  FROM jsonb_to_recordset($2::jsonb) x(id text,person text,
   promotion text,expiry integer,guarantee bigint,appearance bigint,role text)
  WHERE NOT EXISTS(SELECT 1 FROM ppw_contracts c
   WHERE c.world_id=$1 AND c.person_id=x.person AND c.status='SIGNED'
    AND c.expires_week_index>=$3+1)
  RETURNING contract_id`,[worldId,JSON.stringify(signings),index]);
 if(recorded.length!==signings.length)
  throw new Error("AI free agent signing conflict; rolling back certified week");
 await tx.query(`
  INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
  SELECT $1,$3,$4,'AI_STRATEGIC_TALENT_SIGNED',
   jsonb_build_object('promotionId',x.promotion,'personId',x.person,
    'contractId',x.id,'weeklyGuarantee',x.guarantee,
    'appearanceFee',x.appearance,'significance','ROUTINE')
  FROM jsonb_to_recordset($2::jsonb) x(id text,promotion text,
   person text,guarantee bigint,appearance bigint)`,
  [worldId,JSON.stringify(signings),year,week]);
 return {eligible:targets.length,signed:signings.length};
}
