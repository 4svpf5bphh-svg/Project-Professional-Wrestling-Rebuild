import {promoterAchievementCountersSql} from "../../src/db/promoter-achievement-sql.js";
import {withWorldTransaction,type TransactionPool} from "../../src/db/transaction.js";
import {derivePromoterAchievements,type AchievementMetric,type PromoterAchievementCounters}
 from "../../src/domain/promoter-achievements.js";
import {LEGEND_TIER_EARLIEST_WEEK} from "../../src/domain/legend-release-cadence.js";
import {LIVE_LEGENDS,legendUnlockEligible} from "../../src/domain/legends-catalogue.js";

interface CertifiedBout extends Record<string,unknown>{
 promotion_id:string;booking_class:string;family:string;division:string;role:string;
 quarter:string;execution_band:string;crowd_band:string;programme:string;rating:number;
}

export async function captureRatingsInjurySeason(pool:TransactionPool,world:string){
 return withWorldTransaction(pool,async tx=>{
  await tx.query("SET TRANSACTION READ ONLY",[]);
  const bouts=await tx.query<CertifiedBout>(`
   WITH bouts AS (
    SELECT s.promotion_id,d.booking_class,m.position,((s.week-1)/13+1)::text AS quarter,
     row_number() OVER (PARTITION BY s.show_id ORDER BY m.position) AS bout_number,
     count(*) OVER (PARTITION BY s.show_id) AS card_matches,
     CASE WHEN b.evidence_json->'booking'->>'family'='TEAMS' THEN 'Teams'
      WHEN jsonb_array_length(b.evidence_json->'booking'->'participants')>2 THEN 'Multi-individual'
      ELSE 'Singles' END AS family,
     CASE WHEN field.divisions=1 AND field.women THEN 'Women'
      WHEN field.divisions=1 AND field.men THEN 'Men' ELSE 'Mixed/unknown' END AS division,
     CASE WHEN f.execution_quality>=96 THEN '96+' WHEN f.execution_quality>=85 THEN '85–<96'
      ELSE '<85' END AS execution_band,
     CASE WHEN m.crowd_response>=88 THEN '88+' WHEN m.crowd_response>=76 THEN '76–<88'
      ELSE '<76' END AS crowd_band,
     CASE WHEN EXISTS(
       SELECT 1 FROM ppw_programme_finales a WHERE (a.world_id,a.show_id,a.slot_id)=(s.world_id,s.show_id,m.match_id)
        AND a.kind='MATCH' AND a.resolved_week_index IS NOT NULL
      ) THEN 'Certified finale'
      WHEN f.linked_programmes>0 THEN 'Linked programme'
      ELSE 'Unlinked' END AS programme,
     f.rating_stars::float8 AS rating
    FROM ppw_completed_shows s JOIN ppw_completed_show_matches m USING(world_id,show_id)
    JOIN ppw_completed_match_report_facts f USING(world_id,show_id,match_id)
    JOIN ppw_completed_match_evidence b USING(world_id,show_id,match_id)
    JOIN ppw_booking_drafts d ON (d.world_id,d.draft_id)=(s.world_id,s.show_id)
    JOIN LATERAL (
     SELECT count(DISTINCT p.booking_division) AS divisions,
      bool_and(p.booking_division='WOMEN') AS women,bool_and(p.booking_division='MEN') AS men
     FROM ppw_card_slots slot
     CROSS JOIN LATERAL jsonb_array_elements(slot.payload->'participants') field(person)
     JOIN ppw_people p ON p.world_id=slot.world_id AND p.person_id=field.person->>'personId'
     WHERE (slot.world_id,slot.draft_id,slot.slot_id)=(s.world_id,s.show_id,m.match_id)
    ) field ON true
    WHERE s.world_id=$1 AND s.year=1
   )
   SELECT promotion_id,quarter,booking_class,family,division,execution_band,crowd_band,programme,rating,
    CASE WHEN bout_number=card_matches THEN 'Main' WHEN bout_number=1 THEN 'Opener'
     ELSE 'Undercard' END AS role
   FROM bouts ORDER BY promotion_id,booking_class,family,division,role,execution_band,crowd_band,programme,rating
  `,[world]);
  const ratings:Record<string,Record<string,number[]>>={};
  for(const bout of bouts){
   const bin=bout.rating===5?4:bout.rating===4.75?3:bout.rating>=4?2:bout.rating>3?1:0;
   for(const [dimension,group] of [
    ["all","All"],["quarter",bout.quarter],["event/family",bout.booking_class+"/"+bout.family],["division",bout.division],
    ["role",bout.role],["execution",bout.execution_band],["crowd",bout.crowd_band],
    ["programme",bout.programme],["promotion",bout.promotion_id],
   ] as const){
    const bins=((ratings[dimension]??={})[group]??=[0,0,0,0,0]);
    bins[bin]=bins[bin]!+1;
   }
  }
  const achievements=[];
  for(const promotionId of [...new Set(bouts.map(bout=>bout.promotion_id))]){
   const [row]=await tx.query<Record<AchievementMetric,string>>(
    promoterAchievementCountersSql("$1","$2"),[world,promotionId]);
   const stats=Object.fromEntries(Object.entries(row!).map(([key,value])=>
    [key,Number(value)])) as PromoterAchievementCounters;
   const summary=derivePromoterAchievements(stats);
   achievements.push({promotionId,stats,earned:summary.earnedCount,
    matchAwards:summary.achievements.filter(item=>item.category==="MATCHES"&&item.earned)
     .map(item=>item.key)});
  }
  const metrics=Object.fromEntries((await tx.query<{metric:string;value:number}>(
   "SELECT metric,value FROM ppw_legend_metrics WHERE world_id=$1 ORDER BY metric",[world]))
   .map(({metric,value})=>[metric,value]));
  const unlocks=await tx.query<{legend_id:string;year:number;week:number;metric:string;evidence_value:number}>(`
   SELECT legend_id,year,week,metric,evidence_value FROM ppw_world_legend_unlocks
   WHERE world_id=$1 ORDER BY year,week,legend_id
  `,[world]);
  const eligibleAtYearEnd=LIVE_LEGENDS.filter(legend=>
   legendUnlockEligible(legend,metrics)&&LEGEND_TIER_EARLIEST_WEEK[legend.tier]<=51&&
   !unlocks.some(event=>event.legend_id===legend.id)).map(legend=>legend.id);
  const availability=await tx.query(`
   WITH injuries AS (
    SELECT l.week,i->>'personId' AS person_id,(i->>'weeksOut')::int AS weeks_out
    FROM ppw_ledger_events l CROSS JOIN LATERAL jsonb_array_elements(l.payload->'injuries') i
    WHERE l.world_id=$1 AND l.year=1 AND l.event_type='WRESTLER_INJURED'
   )
   SELECT count(DISTINCT person_id)::int AS injured_wrestlers,
    count(*)::int AS settled_injuries,
    (SELECT count(*)::int FROM ppw_completed_show_matches
     JOIN ppw_completed_shows s USING(world_id,show_id)
     WHERE world_id=$1 AND s.year=1 AND actual_finish='INJURY_STOPPAGE') AS stoppages,
    coalesce(sum(least(52-week,weeks_out-1)),0)::int AS scheduled_unavailable_weeks_in_year,
    count(*) FILTER(WHERE EXISTS(
     SELECT 1 FROM ppw_championship_reigns r WHERE r.world_id=$1
     AND week-1 BETWEEN r.start_week_index AND coalesce(r.ended_week_index,52)
     AND (r.person_id=injuries.person_id OR EXISTS(
      SELECT 1 FROM ppw_tag_team_members member WHERE (member.world_id,member.team_id,member.person_id)=
       (r.world_id,r.team_id,injuries.person_id)
     ))
    ))::int AS injuries_overlapping_title_reign
   FROM injuries
  `,[world]);
  return {ratings,achievements,legends:{metrics,unlocks,eligibleAtYearEnd},availability:availability[0]};
 });
}
