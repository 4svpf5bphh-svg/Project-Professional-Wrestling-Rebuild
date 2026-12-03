import {INTERIM_ABSENCE_WEEKS,UNIFICATION_WINDOW_WEEKS} from "../domain/interim-championship.js";
import {applyWorldCommand} from "./world-commands.js";
import type {TransactionPool} from "./transaction.js";
import type {SqlRows} from "./world-operations.js";

export type InterimCycleAction="OPEN"|"CANCEL";
export interface InterimCycleInput{
 worldId:string;promotionId:string;championshipId:string;playerId:string;
 requestId:string;expectedRevision:number;action:InterimCycleAction;
}

/** Title state is read from active pointers; no historical scan in booking. */
export const activeInterimJoin=`
 LEFT JOIN ppw_interim_title_cycles cycle
  ON (cycle.world_id,cycle.promotion_id,cycle.championship_id)=(c.world_id,c.promotion_id,c.championship_id)
  AND cycle.closed_week_index IS NULL
 LEFT JOIN ppw_championship_reigns interim
  ON (interim.world_id,interim.promotion_id,interim.championship_id,interim.reign_id)=
     (c.world_id,c.promotion_id,c.championship_id,cycle.interim_reign_id)
  AND interim.reign_kind='INTERIM' AND interim.status='ACTIVE'
`;

export function reignPeopleSql(alias:"r"|"interim"){
 return `CASE WHEN ${alias}.person_id IS NOT NULL THEN ARRAY[${alias}.person_id] ELSE
 ARRAY(SELECT m.person_id FROM ppw_tag_team_members m JOIN ppw_tag_teams team USING(world_id,team_id)
  WHERE m.world_id=${alias}.world_id AND m.team_id=${alias}.team_id AND m.active AND team.status='ACTIVE'
  ORDER BY m.person_id) END`;
}

/** Eligibility comes from the positive match-injury record, attached to the
 * current holder (or an active member of the exact reigning team). */
export function qualifyingInjurySql(weekSql:string){
 return `SELECT max(a.injured_week_index) FROM ppw_medical_absences a
  WHERE a.world_id=c.world_id AND a.person_id=ANY(${reignPeopleSql("r")})
   AND a.status='ACTIVE' AND a.weeks_out>=${INTERIM_ABSENCE_WEEKS}
   AND a.injured_week_index<${weekSql} AND a.cleared_week_index>${weekSql}`;
}

export async function changeInterimTitleCycle(pool:TransactionPool,input:InterimCycleInput){
 if(input.action!=="OPEN"&&input.action!=="CANCEL")throw new Error("Choose an interim championship action");
 return applyWorldCommand(pool,{...input,commandType:"INTERIM_TITLE_"+input.action,requiresOpenWeek:true,
  execute:async tx=>{
   const rows=await tx.query<{week_index:number;reign_id:string;injury_week:number|null}>(`
    SELECT (w.year-1)*52+w.week-1 AS week_index,c.current_reign_id AS reign_id,
     (${qualifyingInjurySql("((w.year-1)*52+w.week-1)")}) AS injury_week
    FROM ppw_championships c JOIN ppw_worlds w USING(world_id)
    JOIN ppw_championship_reigns r ON (r.world_id,r.promotion_id,r.championship_id,r.reign_id)=
     (c.world_id,c.promotion_id,c.championship_id,c.current_reign_id) AND r.status='ACTIVE'
    WHERE (c.world_id,c.promotion_id,c.championship_id)=($1,$2,$3) AND c.status='ACTIVE'
    AND EXISTS(SELECT FROM ppw_promotion_controls pc JOIN ppw_memberships m USING(world_id,player_id)
     JOIN ppw_promotions p USING(world_id,promotion_id)
     WHERE (pc.world_id,pc.promotion_id,pc.player_id)=(c.world_id,c.promotion_id,$4)
      AND pc.active AND m.status='ACTIVE' AND p.lifecycle='ACTIVE')
    AND NOT EXISTS(SELECT FROM ppw_booking_drafts d JOIN ppw_card_slots s
     ON (s.world_id,s.draft_id)=(d.world_id,d.draft_id)
     WHERE (d.world_id,d.promotion_id)=(c.world_id,c.promotion_id) AND (d.year,d.week)>=(w.year,w.week)
      AND (d.status='SUBMITTED' OR (d.status='DRAFT' AND d.lock_ready_fingerprint IS NOT NULL))
      AND s.kind='MATCH' AND s.payload->>'championshipId'=c.championship_id)
    AND NOT EXISTS(SELECT FROM ppw_shared_supershows j JOIN ppw_shared_supershow_slots s USING(world_id,show_id)
     WHERE j.world_id=c.world_id AND j.year=w.year
      AND j.week>=w.week AND j.status IN ('NEGOTIATING','SUBMITTED')
      AND j.confirmed_a=j.card_version AND j.confirmed_b=j.card_version
      AND s.shared_match->>'titlePromotionId'=c.promotion_id
      AND s.shared_match->'match'->>'championshipId'=c.championship_id)
    FOR UPDATE OF c`,[input.worldId,input.promotionId,input.championshipId,input.playerId]);
   const title=rows[0];
   if(!title)throw new Error("Choose a held title in your promotion without a confirmed championship match");
   if(input.action==="CANCEL"){
    if(!await closeInterimTitleCycle(tx,input,title.week_index,"CANCELLED"))
     throw new Error("This title has no open interim cycle");
   }else{
    if(title.injury_week===null)throw new Error("The champion must have a certified absence of at least four weeks");
    const opened=await tx.query(`
     INSERT INTO ppw_interim_title_cycles(world_id,promotion_id,championship_id,
       lineal_reign_id,injury_week_index,opened_week_index)
     VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING RETURNING championship_id`,
     [input.worldId,input.promotionId,input.championshipId,title.reign_id,title.injury_week,title.week_index]);
    if(opened.length!==1)throw new Error("This injury has already opened an interim cycle or a cycle is active");
   }
   return {championshipId:input.championshipId,action:input.action};
  }});
}

type TitleScope={worldId:string;promotionId:string;championshipId:string};
type CycleEnd="UNIFIED"|"CANCELLED"|"LINEAL_VACANCY"|"INTERIM_DEPARTURE"|"DEADLINE";

export async function closeInterimTitleCycle(tx:SqlRows,scope:TitleScope,
 weekIndex:number,reason:CycleEnd){
 const rows=await tx.query(`
  WITH closed AS (
   UPDATE ppw_interim_title_cycles
   SET closed_week_index=$4,close_reason=$5
   WHERE (world_id,promotion_id,championship_id)=($1,$2,$3) AND closed_week_index IS NULL
   RETURNING world_id,promotion_id,championship_id,interim_reign_id
  ), ended AS (
   UPDATE ppw_championship_reigns r SET status='ENDED',ended_week_index=$4
   FROM closed c WHERE (r.world_id,r.promotion_id,r.championship_id,r.reign_id)=
    (c.world_id,c.promotion_id,c.championship_id,c.interim_reign_id)
    AND r.status='ACTIVE'
  )
  SELECT championship_id FROM closed`,
  [scope.worldId,scope.promotionId,scope.championshipId,weekIndex,reason]);
 return rows.length===1;
}

/** Called once per lock after medical recovery, departures and retirements. */
export async function settleInterimTitleCycles(tx:SqlRows,worldId:string,nextWeek:number){
 // Longer absences at established belts give AI time to crown and defend.
 // Shorter ones retain the existing hold decision and ordinary vacancy rules.
 await tx.query(`
  INSERT INTO ppw_interim_title_cycles(world_id,promotion_id,championship_id,lineal_reign_id,
   injury_week_index,opened_week_index)
  SELECT c.world_id,c.promotion_id,c.championship_id,r.reign_id,injury.week_index,$2
  FROM ppw_championships c JOIN ppw_promotions p USING(world_id,promotion_id)
  JOIN ppw_championship_reigns r ON (r.world_id,r.promotion_id,r.championship_id,r.reign_id)=
   (c.world_id,c.promotion_id,c.championship_id,c.current_reign_id)
  CROSS JOIN LATERAL (${qualifyingInjurySql("$2")}) injury(week_index)
  WHERE c.world_id=$1 AND c.status='ACTIVE' AND r.status='ACTIVE' AND c.prestige>=55
   AND p.management_mode='AI' AND p.lifecycle='ACTIVE'
   AND injury.week_index IS NOT NULL AND EXISTS(SELECT FROM ppw_medical_absences a
    WHERE a.world_id=c.world_id AND a.person_id=ANY(${reignPeopleSql("r")})
     AND a.injured_week_index=injury.week_index AND a.cleared_week_index-$2>=5 AND a.status='ACTIVE')
   AND NOT EXISTS(SELECT FROM ppw_promotion_controls pc JOIN ppw_memberships m USING(world_id,player_id)
    WHERE (pc.world_id,pc.promotion_id)=(p.world_id,p.promotion_id) AND pc.active AND m.status='ACTIVE')
  ON CONFLICT DO NOTHING`,[worldId,nextWeek]);
 await tx.query(`
  WITH decisions AS (
   SELECT cycle.world_id,cycle.promotion_id,cycle.championship_id,cycle.interim_reign_id,
    CASE WHEN c.current_reign_id IS DISTINCT FROM cycle.lineal_reign_id THEN 'LINEAL_VACANCY'
     WHEN cycle.interim_reign_id IS NOT NULL AND (
      cardinality(${reignPeopleSql("interim")})<>CASE WHEN c.division='TAG' THEN 2 ELSE 1 END
      OR EXISTS(SELECT FROM ppw_people p
       WHERE p.world_id=c.world_id AND p.person_id=ANY(${reignPeopleSql("interim")})
       AND (p.status='RETIRED' OR NOT EXISTS(SELECT FROM ppw_contracts k
        WHERE (k.world_id,k.person_id,k.promotion_id)=(p.world_id,p.person_id,c.promotion_id)
         AND k.status='SIGNED' AND $2 BETWEEN k.start_week_index AND k.expires_week_index
         AND (k.family='EXCLUSIVE' OR k.remaining_dates>0))))
     ) THEN 'INTERIM_DEPARTURE'
     WHEN cycle.unify_by_week_index<$2 AND NOT health.lineal_out THEN 'DEADLINE'
    END AS close_reason,
    CASE WHEN health.lineal_out THEN NULL
     ELSE COALESCE(cycle.unify_by_week_index,$2+${UNIFICATION_WINDOW_WEEKS - 1}) END AS deadline
   FROM ppw_interim_title_cycles cycle
   JOIN ppw_championships c USING(world_id,promotion_id,championship_id)
   JOIN ppw_championship_reigns r ON (r.world_id,r.promotion_id,r.championship_id,r.reign_id)=
    (c.world_id,c.promotion_id,c.championship_id,cycle.lineal_reign_id)
   LEFT JOIN ppw_championship_reigns interim ON
    (interim.world_id,interim.promotion_id,interim.championship_id,interim.reign_id)=
    (c.world_id,c.promotion_id,c.championship_id,cycle.interim_reign_id)
   CROSS JOIN LATERAL (SELECT EXISTS(
    SELECT FROM ppw_medical_absences a WHERE a.world_id=c.world_id
     AND a.person_id=ANY(${reignPeopleSql("r")}) AND a.status='ACTIVE'
     AND a.injured_week_index<$2 AND a.cleared_week_index>$2
   ) AS lineal_out) health
   WHERE cycle.world_id=$1 AND cycle.closed_week_index IS NULL
  ), changed AS (
   UPDATE ppw_interim_title_cycles cycle SET unify_by_week_index=d.deadline,
    closed_week_index=CASE WHEN d.close_reason IS NULL THEN NULL ELSE $2 END,
    close_reason=d.close_reason
   FROM decisions d WHERE
    (cycle.world_id,cycle.promotion_id,cycle.championship_id)=(d.world_id,d.promotion_id,d.championship_id)
    AND cycle.closed_week_index IS NULL
    AND (d.close_reason IS NOT NULL OR cycle.unify_by_week_index IS DISTINCT FROM d.deadline)
   RETURNING cycle.*
  )
  UPDATE ppw_championship_reigns r SET status='ENDED',ended_week_index=$2
   FROM changed c WHERE (r.world_id,r.promotion_id,r.championship_id,r.reign_id)=
    (c.world_id,c.promotion_id,c.championship_id,c.interim_reign_id)
    AND c.closed_week_index IS NOT NULL AND r.status='ACTIVE'`,[worldId,nextWeek]);
}
