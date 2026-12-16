import type {SqlRows} from "./world-operations.js";

/** Public career and industry developments, including viewer-scoped Legend reveals. */
const industryHeadlinesSql=`
   SELECT e.event_id::text,e.year,e.week,e.event_type,
    coalesce(e.payload->>'personId',e.payload->'personIds'->>0) AS person_id,
    coalesce(person.name,e.payload->>'name') AS person_name,
    e.payload->>'promotionId' AS promotion_id,promotion.name AS promotion_name,
    e.payload->>'fromTier' AS from_tier,e.payload->>'toTier' AS to_tier,
    e.payload->>'to' AS career_stage,e.payload->>'from' AS from_stage,
    e.payload->>'significance' AS significance,
    e.payload->>'legendId' AS legend_id,
    e.payload->>'tier' AS legend_tier
   FROM ppw_ledger_events e
   LEFT JOIN ppw_people person ON person.world_id=e.world_id
    AND person.person_id=coalesce(e.payload->>'personId',e.payload->'personIds'->>0)
   LEFT JOIN ppw_promotions promotion ON promotion.world_id=e.world_id
    AND promotion.promotion_id=e.payload->>'promotionId'
   WHERE e.world_id=$1 AND (e.year,e.week)>=($2::integer,$3::integer)
    AND (e.year,e.week)<=($4::integer,$5::integer)
    AND e.event_type IN ('WRESTLER_RETIRED','WRESTLER_DEBUTED','CAREER_BREAKTHROUGH',
     'LEGEND_ARRIVED','CAREER_STAGE_CHANGED','PROMOTION_TIER_CHANGED','PROMOTION_RESTRUCTURED',
     'PROMOTION_ENTERED_DORMANCY','PROMOTION_RECOVERED_FROM_DISTRESS')
    AND (e.event_type<>'CAREER_STAGE_CHANGED' OR
     e.payload->>'significance'='NOTABLE')
    AND (e.event_type<>'LEGEND_ARRIVED' OR EXISTS (
     SELECT 1 FROM ppw_legend_reveals_seen seen
     WHERE seen.world_id=e.world_id
      AND seen.legend_id=e.payload->>'legendId'
      AND seen.player_id=$6
    ))
   ORDER BY e.year DESC,e.week DESC,
    CASE WHEN e.event_type='LEGEND_ARRIVED' THEN 3
     WHEN e.event_type='CAREER_BREAKTHROUGH' THEN 2
     WHEN e.payload->>'significance'='MAJOR' THEN 1 ELSE 0 END DESC,
    e.event_id DESC LIMIT 12`;

type IndustryHeadlineRow={event_id:string|number;year:number;week:number;
   event_type:string;person_id:string|null;person_name:string|null;
   promotion_id:string|null;promotion_name:string|null;from_tier:string|null;
   to_tier:string|null;career_stage:string|null;from_stage:string|null;
   significance:string|null;legend_id:string|null;legend_tier:string|null};

function industryHeadline(s:IndustryHeadlineRow){
 return {
  id:String(s.event_id),kind:s.event_type,year:s.year,week:s.week,
  personId:s.person_id,personName:s.person_name,
  promotionId:s.promotion_id,promotionName:s.promotion_name,
  fromTier:s.from_tier,toTier:s.to_tier,careerStage:s.career_stage,
  fromStage:s.from_stage,significance:s.significance,
  ...(s.legend_id?{legendId:s.legend_id}:{}),
  ...(s.legend_tier?{legendTier:s.legend_tier}:{})
 };
}
export async function readIndustryHeadlines(tx:SqlRows,params:readonly unknown[]){
 return (await tx.query<IndustryHeadlineRow>(industryHeadlinesSql,params)).map(industryHeadline);
}
