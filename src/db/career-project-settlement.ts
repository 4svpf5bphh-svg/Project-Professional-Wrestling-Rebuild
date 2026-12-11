import {careerReviewWeeks,earnedCareerDevelopment,type CareerApproach,type CareerObservation} from "../domain/career-project.js";
import type {SqlRows} from "./world-operations.js";

type Evidence=CareerObservation & Record<string,unknown> & {promotionId:string;personId:string;observations:CareerObservation[];approach:CareerApproach;execution:number|null};

/** Runs against the sealed card in the existing locked World rollover.
 * One observed opportunity per project and one lesson per wrestler per week. */
export async function settleCareerProjects(tx:SqlRows,worldId:string,year:number,week:number){
 const weekIndex=(year-1)*52+week-1;
 const evidence=await tx.query<Evidence>(`
  WITH active AS MATERIALIZED (
   SELECT p.* FROM ppw_career_projects p
   JOIN ppw_promotions promo USING(world_id,promotion_id)
   JOIN ppw_people person USING(world_id,person_id)
   WHERE p.world_id=$1 AND promo.lifecycle='ACTIVE' AND person.status<>'RETIRED'
    AND NOT p.paused AND p.started_week_index<=$4
    AND coalesce((p.observations->-1->>'weekIndex')::integer,-1)<$4
  )
  SELECT active.promotion_id AS "promotionId",active.person_id AS "personId",
   active.observations,active.approach,$4::integer AS "weekIndex",opportunity.*
  FROM active JOIN LATERAL (
   SELECT sh.show_id AS "showId",coalesce(d.show_name,'Weekly show') AS "showName",
    played.slot_id AS "slotId",played.kind,played.crowd,played.stars,played.result,played.execution,
    CASE WHEN played.crowd>=67 AND (played.stars IS NULL OR played.stars>=2.75)
      THEN 'CONNECTED'
     WHEN played.crowd<50 OR played.stars<1.75 THEN 'COOL'
     ELSE 'MIXED' END AS response,
    coalesce(active.approach='MENTORSHIP' AND trainee.career_stage IN ('PROSPECT','PRIME') AND played.execution>=65 AND played.stars>=2.75
     AND played.crowd>=57 AND relationship.professional_trust>=58
     AND relationship.familiarity>=2 AND mentor.match_craft>=trainee.match_craft+8,false)
     AS "matchCraftLesson"
   FROM ppw_completed_shows sh
   JOIN ppw_booking_drafts d ON d.world_id=sh.world_id AND d.draft_id=sh.show_id
   LEFT JOIN ppw_show_economics broadcast ON broadcast.world_id=sh.world_id
    AND broadcast.promotion_id=sh.promotion_id AND broadcast.show_id=sh.show_id
   JOIN ppw_people trainee ON trainee.world_id=sh.world_id AND trainee.person_id=active.person_id
   LEFT JOIN ppw_people mentor ON mentor.world_id=sh.world_id AND mentor.person_id=active.mentor_id
   LEFT JOIN ppw_wrestler_relationships relationship ON relationship.world_id=sh.world_id
    AND relationship.person_a_id=least(active.person_id,active.mentor_id)
    AND relationship.person_b_id=greatest(active.person_id,active.mentor_id)
    AND active.mentor_id IS NOT NULL
   JOIN LATERAL (
    SELECT m.match_id AS slot_id,'MATCH'::text AS kind,m.crowd_response::float8 AS crowd,
     fact.rating_stars::float8 AS stars,fact.execution_quality::float8 AS execution,
     CASE WHEN winner.side IS NULL THEN NULL
      WHEN winner.side->'participants' @> jsonb_build_array(jsonb_build_object('personId',active.person_id))
       THEN 'WIN' ELSE 'LOSS' END AS result
    FROM ppw_completed_show_matches m
    JOIN ppw_completed_match_report_facts fact USING(world_id,show_id,match_id)
    JOIN ppw_card_slots slot ON slot.world_id=m.world_id AND slot.draft_id=m.show_id AND slot.slot_id=m.match_id
    LEFT JOIN LATERAL (
     SELECT side FROM jsonb_array_elements(
      CASE WHEN jsonb_typeof(slot.payload->'sides')='array' THEN slot.payload->'sides' ELSE '[]'::jsonb END
     ) side WHERE side->>'sideId'=m.actual_winner_side LIMIT 1
    ) winner ON TRUE
    WHERE m.world_id=sh.world_id AND m.show_id=sh.show_id
     AND slot.payload->'participants' @> jsonb_build_array(jsonb_build_object('personId',active.person_id))
     AND CASE active.approach
      WHEN 'TELEVISION' THEN broadcast.audience_format='TV'
      WHEN 'MENTORSHIP' THEN slot.payload->'participants' @>
       jsonb_build_array(jsonb_build_object('personId',active.mentor_id))
      WHEN 'PROVING_GROUND' THEN
       jsonb_array_length(slot.payload->'participants')=2 AND EXISTS(
        SELECT 1 FROM jsonb_array_elements(slot.payload->'participants') member
        JOIN ppw_people rival ON rival.world_id=m.world_id AND rival.person_id=member->>'personId'
        WHERE rival.person_id<>active.person_id
         AND (rival.career_stage IN ('VETERAN','SPECIAL_ATTRACTION')
          OR rival.recognition>=greatest(45,coalesce(trainee.recognition,0)+12)))
      ELSE false END
    UNION ALL
    SELECT a.slot_id,'ANGLE',a.crowd_response::float8,
     (jsonb_path_query_first(sh.receipt_json,'$.segments[*] ? (@.slotId == $slot).ratingStars',
      jsonb_build_object('slot',a.slot_id)) #>> '{}')::float8,NULL::float8,NULL::text
    FROM ppw_completed_show_segments a
    JOIN ppw_card_slots slot ON slot.world_id=a.world_id AND slot.draft_id=a.show_id AND slot.slot_id=a.slot_id
    WHERE a.world_id=sh.world_id AND a.show_id=sh.show_id
     AND a.authored_outcome='HAPPENS' AND a.kind IN ('PROMO','INTERVIEW','CONFRONTATION','CHALLENGE','TURN','DEBUT','CELEBRATION')
     AND slot.payload->'actorIds' @> jsonb_build_array(active.person_id)
     AND (active.approach='CHARACTER' OR (active.approach='TELEVISION' AND broadcast.audience_format='TV'))
   ) played ON true
   WHERE sh.world_id=$1 AND sh.year=$2 AND sh.week=$3 AND sh.promotion_id=active.promotion_id
   ORDER BY "matchCraftLesson" DESC,
    (active.approach='PROVING_GROUND' AND played.result='LOSS' AND played.crowd>=60
     AND played.stars>=2.75 AND played.execution>=64) DESC NULLS LAST,
    CASE WHEN played.crowd>=67 AND (played.stars IS NULL OR played.stars>=2.75) THEN 0 ELSE 1 END,
    played.crowd DESC,played.stars DESC NULLS LAST,sh.show_id,played.slot_id
   LIMIT 1
  ) opportunity ON true
  ORDER BY active.promotion_id,active.person_id`,[worldId,year,week,weekIndex]);
 const lessons=new Map<string,CareerApproach>();
 for(const row of [...evidence].sort((a,b)=>(b.stars??0)-(a.stars??0)||b.crowd-a.crowd)){
  const earned=earnedCareerDevelopment(row.approach,row,row.execution);
  if(!earned||lessons.has(row.personId)){
   row.matchCraftLesson=false;
   continue;
  }
  lessons.set(row.personId,earned);
  if(earned!=="MENTORSHIP")row.development=earned;
 }
 if(evidence.length)await tx.query(`
  UPDATE ppw_career_projects p SET observations=x.observations
  FROM jsonb_to_recordset($2::jsonb) x("promotionId" text,"personId" text,observations jsonb)
  WHERE p.world_id=$1 AND p.promotion_id=x."promotionId" AND p.person_id=x."personId"`,
  [worldId,JSON.stringify(evidence.map(({promotionId,personId,observations,approach,execution,...observation})=>({
   promotionId,personId,observations:[...observations.filter(o=>o.weekIndex>weekIndex-careerReviewWeeks),observation]
  })))]);
 return lessons;
}

export type BreakthroughCandidate={
 personId:string;personName:string;promotionId:string;promotionName:string;
 showId:string;showName:string;slotId:string;
};

/** The final bout must follow two well-received performances in distinct
 * certified weeks for this promotion. Human and AI cards use the same rule. */
export async function recordCareerBreakthroughs(tx:SqlRows,worldId:string,year:number,
 week:number,candidates:readonly BreakthroughCandidate[]){
 if(!candidates.length)return [];
 const previous=(year-1)*52+week-2;
 if(previous<1)return [];
 const earliest=Math.max(0,previous+1-careerReviewWeeks);
 const inserted=await tx.query<{person_id:string;show_id:string}>(`
  WITH candidate AS (
   SELECT x.* FROM jsonb_to_recordset($4::jsonb) x(
    "personId" text,"promotionId" text,"showId" text,"showName" text,"slotId" text)
   WHERE NOT EXISTS(SELECT 1 FROM ppw_ledger_events seen
    WHERE seen.world_id=$1 AND seen.event_type='CAREER_BREAKTHROUGH'
     AND seen.payload->>'personId'=x."personId")
  ), earned AS (
   SELECT DISTINCT ON (c."personId") c.* FROM candidate c
   WHERE (SELECT count(*) FROM (
    SELECT DISTINCT s.year,s.week
    FROM ppw_completed_shows s
    JOIN ppw_completed_show_matches m USING(world_id,show_id)
    JOIN ppw_completed_match_report_facts f USING(world_id,show_id,match_id)
    JOIN ppw_card_slots slot ON slot.world_id=m.world_id AND slot.draft_id=m.show_id
     AND slot.slot_id=m.match_id
    WHERE s.world_id=$1 AND s.promotion_id=c."promotionId"
     AND (s.year,s.week) BETWEEN ($5::integer,$6::integer) AND ($7::integer,$8::integer)
     AND m.crowd_response>=64 AND f.rating_stars>=2.75 AND f.actual_minutes>=6
     AND m.actual_finish NOT IN ('INJURY_STOPPAGE','NO_CONTEST','DOUBLE_DQ','DOUBLE_COUNT_OUT')
     AND (jsonb_array_length(slot.payload->'participants')=2 OR
      jsonb_path_exists(s.receipt_json,'$.matches[*] ? (@.matchId == $match).audienceReaction.performers[*] ? (
       @.personId == $person && (@.kind == "RALLY" || @.kind == "HEEL_CHEERS"))',
       jsonb_build_object('match',m.match_id,'person',c."personId")))
     AND slot.payload->'participants' @> jsonb_build_array(jsonb_build_object('personId',c."personId"))
    LIMIT 2
   ) prior)=2
   ORDER BY c."personId",c."promotionId",c."showId",c."slotId"
  )
  INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
  SELECT $1,$2,$3,'CAREER_BREAKTHROUGH',
   jsonb_build_object('personId',"personId",'promotionId',"promotionId",'showId',"showId",
    'showName',"showName",'slotId',"slotId",'significance','NOTABLE')
  FROM earned ON CONFLICT DO NOTHING
  RETURNING payload->>'personId' AS person_id,payload->>'showId' AS show_id`,
  [worldId,year,week,JSON.stringify(candidates),Math.floor(earliest/52)+1,earliest%52+1,
   Math.floor(previous/52)+1,previous%52+1]);
 return inserted.flatMap(row=>{
  const c=candidates.find(c=>c.personId===row.person_id&&c.showId===row.show_id);
  return c?[c]:[];
 });
}
