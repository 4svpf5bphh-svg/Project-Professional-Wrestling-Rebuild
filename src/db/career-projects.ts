import {isCareerApproach,type CareerApproach,type CareerObservation,type CareerProject} from "../domain/career-project.js";
import type {TransactionPool} from "./transaction.js";
import {applyWorldCommand} from "./world-commands.js";
import type {SqlRows} from "./world-operations.js";

type Scope={worldId:string;promotionId:string;playerId:string;personId:string};
export type CareerProjectEdit=Scope & {
 requestId:string;expectedRevision:number;
 action:"SET"|"PAUSE"|"RESUME"|"ABANDON";
 approach?:CareerApproach;
 mentorId?:string;
};
export type CareerMentor={id:string;name:string;trust:number|null;
 accepted:boolean;role:string;available:boolean};

export function saveCareerProject(pool:TransactionPool,input:CareerProjectEdit){
 const {worldId,promotionId,playerId,personId,action,approach,mentorId}=input;
 if(!["SET","PAUSE","RESUME","ABANDON"].includes(action)||
  (action==="SET"&&(!isCareerApproach(approach)||
   (approach==="MENTORSHIP")!==Boolean(mentorId)||personId===mentorId)))
  throw new Error("Choose a career approach and, for mentorship, a roster veteran.");
 return applyWorldCommand(pool,{worldId,playerId,requestId:input.requestId,
  expectedRevision:input.expectedRevision,commandType:"EDIT_CAREER_PROJECT",requiresOpenWeek:true,
  async execute(tx){
   const args=[worldId,promotionId,personId,playerId];
   const [auth]=await tx.query<{week_index:number}>(`
    SELECT (w.year-1)*52+w.week-1 AS week_index
    FROM ppw_worlds w
    JOIN ppw_promotion_controls c ON c.world_id=w.world_id AND c.promotion_id=$2
     AND c.player_id=$4 AND c.active
    JOIN ppw_memberships m ON m.world_id=c.world_id AND m.player_id=c.player_id AND m.status='ACTIVE'
    JOIN ppw_promotions p ON p.world_id=c.world_id AND p.promotion_id=c.promotion_id AND p.lifecycle='ACTIVE'
    WHERE w.world_id=$1 AND EXISTS(SELECT 1 FROM ppw_people
     WHERE world_id=w.world_id AND person_id=$3)`,args);
   if(!auth)throw new Error("Career project access denied");
   if(action==="ABANDON"){
    await tx.query("DELETE FROM ppw_career_projects WHERE world_id=$1 AND promotion_id=$2 AND person_id=$3",args.slice(0,3));
    return {action};
   }
   if(action==="PAUSE"||action==="RESUME"){
    const update=await tx.query(`
     UPDATE ppw_career_projects SET paused=$4
     WHERE world_id=$1 AND promotion_id=$2 AND person_id=$3
     RETURNING slot`,[...args.slice(0,3),action==="PAUSE"]);
    if(update.length!==1)throw new Error("This career project is no longer open");
    return {action};
   }
   const result=await tx.query(`
    WITH eligible AS (
     SELECT p.person_id FROM ppw_people p
     WHERE p.world_id=$1 AND p.person_id=$3 AND p.status IN ('ACTIVE','INJURED')
      AND EXISTS(SELECT 1 FROM ppw_contracts c WHERE c.world_id=$1
       AND c.promotion_id=$2 AND c.person_id=p.person_id AND c.status='SIGNED'
       AND $4 BETWEEN c.start_week_index AND c.expires_week_index
       AND coalesce(c.remaining_dates,1)>0)
      AND ($6::text IS NULL OR (p.career_stage IN ('PROSPECT','PRIME') AND EXISTS(
       SELECT 1 FROM ppw_people veteran JOIN ppw_contracts c USING(world_id,person_id)
       WHERE veteran.world_id=$1 AND veteran.person_id=$6 AND veteran.status IN ('ACTIVE','INJURED')
        AND veteran.career_stage IN ('VETERAN','SPECIAL_ATTRACTION')
        AND (veteran.booking_division IS NULL OR p.booking_division IS NULL OR veteran.booking_division=p.booking_division)
        AND c.promotion_id=$2 AND c.status='SIGNED'
        AND $4 BETWEEN c.start_week_index AND c.expires_week_index
        AND coalesce(c.remaining_dates,1)>0)))
    ), free_slot AS (
     SELECT n FROM generate_series(1,3) n WHERE NOT EXISTS(
      SELECT 1 FROM ppw_career_projects WHERE world_id=$1 AND promotion_id=$2 AND slot=n)
     ORDER BY n LIMIT 1
    )
    INSERT INTO ppw_career_projects AS project
     (world_id,promotion_id,person_id,slot,approach,mentor_id,started_week_index)
    SELECT $1,$2,$3,coalesce(
     (SELECT slot FROM ppw_career_projects WHERE world_id=$1 AND promotion_id=$2 AND person_id=$3),
     (SELECT n FROM free_slot)),$5,$6,$4
    FROM eligible
    WHERE EXISTS(SELECT 1 FROM free_slot) OR EXISTS(
     SELECT 1 FROM ppw_career_projects WHERE world_id=$1 AND promotion_id=$2 AND person_id=$3)
    ON CONFLICT(world_id,promotion_id,person_id) DO UPDATE SET
     approach=EXCLUDED.approach,mentor_id=EXCLUDED.mentor_id,
     started_week_index=CASE WHEN (project.approach,project.mentor_id)
      IS DISTINCT FROM (EXCLUDED.approach,EXCLUDED.mentor_id) THEN EXCLUDED.started_week_index ELSE project.started_week_index END,
     observations=CASE WHEN (project.approach,project.mentor_id)
      IS DISTINCT FROM (EXCLUDED.approach,EXCLUDED.mentor_id) THEN '[]'::jsonb ELSE project.observations END,
     paused=false
    RETURNING slot`,[worldId,promotionId,personId,auth.week_index,approach,mentorId??null]);
   if(result.length!==1)throw new Error("Check roster availability and the three career project slots.");
   return {action};
  }
 });
}

export const careerProjectProfileSql=`
 LEFT JOIN ppw_career_projects project ON project.world_id=p.world_id
  AND project.promotion_id=$2 AND project.person_id=p.person_id
 LEFT JOIN ppw_people mentor ON mentor.world_id=project.world_id AND mentor.person_id=project.mentor_id
 LEFT JOIN LATERAL (
  SELECT jsonb_agg(to_jsonb(candidate) ORDER BY candidate.accepted DESC,
   candidate.trust DESC NULLS LAST,candidate.name,candidate.id) AS options
  FROM (
   SELECT veteran.person_id AS id,veteran.name,rel.professional_trust AS trust,
    veteran.status='ACTIVE' AS available,coalesce(deal.role_expectation,'REGULAR') AS role,
    EXISTS(SELECT 1 FROM ppw_backstage_requests r
     WHERE r.world_id=p.world_id AND r.promotion_id=$2 AND r.person_id=veteran.person_id
      AND r.related_person_id=p.person_id AND r.kind='MENTORSHIP_PITCH'
      AND r.decision='EXPLORE_MENTORSHIP' AND r.responded_week_index BETWEEN greatest(0,$4-26) AND $4
    ) AS accepted
   FROM ppw_people veteran
   JOIN LATERAL (
    SELECT c.role_expectation FROM ppw_contracts c
    WHERE c.world_id=veteran.world_id AND c.person_id=veteran.person_id AND c.promotion_id=$2
     AND c.status='SIGNED' AND $4 BETWEEN c.start_week_index AND c.expires_week_index
     AND coalesce(c.remaining_dates,1)>0
    ORDER BY c.expires_week_index DESC,c.contract_id LIMIT 1
   ) deal ON TRUE
   LEFT JOIN ppw_wrestler_relationships rel ON rel.world_id=p.world_id
    AND rel.person_a_id=least(p.person_id,veteran.person_id)
    AND rel.person_b_id=greatest(p.person_id,veteran.person_id)
   WHERE veteran.world_id=p.world_id AND veteran.person_id<>p.person_id
    AND veteran.status IN ('ACTIVE','INJURED') AND veteran.career_stage IN ('VETERAN','SPECIAL_ATTRACTION')
    AND p.career_stage IN ('PROSPECT','PRIME')
    AND (veteran.booking_division IS NULL OR p.booking_division IS NULL OR veteran.booking_division=p.booking_division)
    AND EXISTS(SELECT 1 FROM ppw_contracts own WHERE own.world_id=p.world_id
     AND own.promotion_id=$2 AND own.person_id=p.person_id AND own.status='SIGNED'
     AND $4 BETWEEN own.start_week_index AND own.expires_week_index)
   ORDER BY (veteran.person_id=project.mentor_id) DESC NULLS LAST,
    accepted DESC,available DESC,trust DESC NULLS LAST,veteran.name,veteran.person_id LIMIT 8
  ) candidate
 ) mentors ON TRUE`;

export const careerProjectProfileFields=`
 CASE WHEN project.slot IS NOT NULL THEN jsonb_build_object(
  'approach',project.approach,'paused',project.paused,'startedWeekIndex',project.started_week_index,
  'mentorId',project.mentor_id,'mentorName',mentor.name,'observations',project.observations
 ) END AS career_project,
 coalesce(mentors.options,'[]'::jsonb) AS career_mentors,
 (SELECT count(*)::integer FROM ppw_career_projects cp
  WHERE cp.world_id=p.world_id AND cp.promotion_id=$2) AS career_project_count,
 (SELECT jsonb_build_object('year',e.year,'week',e.week,'showName',e.payload->>'showName',
  'promotion',promo.name,'yours',promo.promotion_id=$2)
  FROM ppw_ledger_events e JOIN ppw_promotions promo ON promo.world_id=e.world_id
   AND promo.promotion_id=e.payload->>'promotionId'
  WHERE e.world_id=p.world_id AND e.event_type='CAREER_BREAKTHROUGH'
   AND e.payload->>'personId'=p.person_id LIMIT 1) AS career_breakthrough
`;
export type CareerProjectProfile={
 career_project:CareerProject|null;career_mentors:CareerMentor[];career_project_count:number;
 career_breakthrough:{year:number;week:number;showName:string;promotion:string;yours:boolean}|null;
};
