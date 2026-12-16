import {applyWorldCommand} from "./world-commands.js";
import type {SqlRows} from "./world-operations.js";
import type {TransactionPool} from "./transaction.js";

export const titleVacancyReasons=["VOLUNTARY","UNABLE_TO_DEFEND","PROMOTION_DECISION"] as const;
type ManualReason=typeof titleVacancyReasons[number];
export interface VacateChampionshipInput{
 worldId:string;promotionId:string;championshipId:string;playerId:string;
 requestId:string;expectedRevision:number;reason:ManualReason;
}

export async function vacatePromotionChampionship(pool:TransactionPool,input:VacateChampionshipInput){
 if(!titleVacancyReasons.includes(input.reason))throw new Error("Choose why the reign is ending");
 return applyWorldCommand(pool,{...input,commandType:"VACATE_CHAMPIONSHIP",requiresOpenWeek:true,
  execute:async tx=>{
   const rows=await tx.query<{reign_id:string}>(`
    WITH closing AS (
     UPDATE ppw_championship_reigns r
     SET status='ENDED',ended_week_index=(w.year-1)*52+w.week-1,end_reason=$5
     FROM ppw_championships c JOIN ppw_worlds w USING(world_id)
     WHERE c.world_id=$1 AND c.promotion_id=$2 AND c.championship_id=$3
      AND r.world_id=c.world_id AND r.promotion_id=c.promotion_id
      AND r.championship_id=c.championship_id AND r.reign_id=c.current_reign_id
      AND r.status='ACTIVE' AND c.status='ACTIVE' AND w.next_lock_at>clock_timestamp()
      AND EXISTS(SELECT FROM ppw_promotion_controls control
       JOIN ppw_memberships m USING(world_id,player_id)
       JOIN ppw_promotions p USING(world_id,promotion_id)
       WHERE control.world_id=c.world_id AND control.promotion_id=c.promotion_id AND control.active
        AND control.player_id=$4 AND m.status='ACTIVE' AND p.lifecycle='ACTIVE')
      AND NOT EXISTS(SELECT FROM ppw_booking_drafts d
       JOIN ppw_card_slots s ON s.world_id=d.world_id AND s.draft_id=d.draft_id
       WHERE d.world_id=c.world_id AND d.promotion_id=c.promotion_id
        AND (d.year,d.week)>=(w.year,w.week)
        AND (d.status='SUBMITTED' OR (d.status='DRAFT' AND d.lock_ready_fingerprint IS NOT NULL))
        AND s.kind='MATCH' AND s.payload->>'championshipId'=c.championship_id)
     RETURNING r.reign_id,w.year,w.week
    ), vacant AS (
     UPDATE ppw_championships c SET current_reign_id=NULL
     FROM closing WHERE c.world_id=$1 AND c.promotion_id=$2 AND c.championship_id=$3
     RETURNING closing.*
    ), cycle AS (
     UPDATE ppw_interim_title_cycles i SET closed_week_index=(v.year-1)*52+v.week-1,
      close_reason='LINEAL_VACANCY' FROM vacant v
     WHERE (i.world_id,i.promotion_id,i.championship_id)=($1,$2,$3) AND i.closed_week_index IS NULL
     RETURNING i.interim_reign_id,i.closed_week_index
    ), interim_ended AS (
     UPDATE ppw_championship_reigns r SET status='ENDED',ended_week_index=cycle.closed_week_index
     FROM cycle WHERE (r.world_id,r.promotion_id,r.championship_id,r.reign_id)=($1,$2,$3,cycle.interim_reign_id)
      AND r.status='ACTIVE'
    )
    INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
    SELECT $1,year,week,'CHAMPIONSHIP_VACATED',jsonb_build_object(
     'promotionId',$2::text,'championshipId',$3::text,'reignId',reign_id,'reason',$5::text)
    FROM vacant RETURNING payload->>'reignId' AS reign_id
   `,[input.worldId,input.promotionId,input.championshipId,input.playerId,input.reason]);
   if(rows.length!==1)throw new Error("Choose a held title without a confirmed championship match in your promotion");
   return {championshipId:input.championshipId,endedReignId:rows[0]!.reign_id};
  }});
}

/** Certified rollover, after accepted renewals and retirement. An injury
 * alone never ends a reign. A legal remaining nonexclusive date counts. */
export async function settleDepartedChampions(tx:SqlRows,worldId:string,year:number,week:number){
 const current=(year-1)*52+week-1;
 await tx.query(`
  WITH invalid AS (
   SELECT r.world_id,r.promotion_id,r.championship_id,r.reign_id,
    CASE WHEN r.holder_type='TEAM' AND count(holder.person_id)<2 THEN 'TEAM_DISSOLVED'
     WHEN bool_or(holder.status='RETIRED') THEN 'RETIRED'
     WHEN bool_or(holder.departed) THEN 'EXCLUSIVE_DEPARTURE' END AS reason
   FROM ppw_championships c
   JOIN ppw_championship_reigns r ON (r.world_id,r.promotion_id,r.championship_id,r.reign_id)=
    (c.world_id,c.promotion_id,c.championship_id,c.current_reign_id)
   JOIN ppw_promotions booking ON (booking.world_id,booking.promotion_id)=(r.world_id,r.promotion_id)
   LEFT JOIN LATERAL (
    SELECT p.person_id,p.status,
     NOT EXISTS(SELECT FROM ppw_contracts live
      WHERE live.world_id=r.world_id AND live.person_id=p.person_id
       AND live.status='SIGNED'
       AND $2+1 BETWEEN live.start_week_index AND live.expires_week_index
       AND (
        -- A direct home agreement can still have dates after a rival signing.
        (live.promotion_id=r.promotion_id AND (live.family='EXCLUSIVE' OR live.remaining_dates>0))
        OR (live.promotion_id=booking.parent_promotion_id
         AND (live.remaining_dates>0 OR (live.family='EXCLUSIVE' AND live.remaining_dates IS NULL))
         AND EXISTS(SELECT FROM ppw_wrestler_promotion_affiliations a
          WHERE a.world_id=r.world_id AND a.person_id=p.person_id
           AND a.promotion_id=r.promotion_id AND a.basis='PARENT_COMPANY')
         AND NOT EXISTS(SELECT FROM ppw_contracts conflict
          WHERE conflict.world_id=live.world_id AND conflict.person_id=live.person_id
           AND conflict.promotion_id<>live.promotion_id AND conflict.family='EXCLUSIVE'
           AND conflict.status='SIGNED' AND $2+1 BETWEEN conflict.start_week_index AND conflict.expires_week_index))
       ))
     AND EXISTS(SELECT FROM ppw_contracts gone
      WHERE gone.world_id=r.world_id AND gone.person_id=p.person_id
       AND gone.family='EXCLUSIVE'
       AND (((gone.promotion_id=r.promotion_id OR
        (gone.promotion_id=booking.parent_promotion_id AND EXISTS(
         SELECT FROM ppw_wrestler_promotion_affiliations a
         WHERE a.world_id=r.world_id AND a.person_id=p.person_id
          AND a.promotion_id=r.promotion_id AND a.basis='PARENT_COMPANY')))
        AND gone.expires_week_index=$2)
        OR (gone.promotion_id<>r.promotion_id AND gone.status='SIGNED'
         AND $2+1 BETWEEN gone.start_week_index AND gone.expires_week_index))) AS departed
    FROM ppw_people p
    WHERE p.world_id=r.world_id AND (p.person_id=r.person_id OR EXISTS(
     SELECT FROM ppw_tag_team_members t JOIN ppw_tag_teams team USING(world_id,team_id)
     WHERE t.world_id=r.world_id AND t.team_id=r.team_id AND t.person_id=p.person_id
      AND t.active AND team.status='ACTIVE'))
   ) holder ON true
   WHERE c.world_id=$1 AND c.status='ACTIVE' AND r.status='ACTIVE'
   GROUP BY r.world_id,r.promotion_id,r.championship_id,r.reign_id,r.holder_type
  ), ended AS (
   UPDATE ppw_championship_reigns r SET status='ENDED',ended_week_index=$2,end_reason=i.reason
   FROM invalid i WHERE i.reason IS NOT NULL
    AND (r.world_id,r.promotion_id,r.championship_id,r.reign_id)=
    (i.world_id,i.promotion_id,i.championship_id,i.reign_id)
   RETURNING r.promotion_id,r.championship_id,r.reign_id,r.end_reason
  ), vacant AS (
   UPDATE ppw_championships c SET current_reign_id=NULL FROM ended e
   WHERE (c.world_id,c.promotion_id,c.championship_id)=($1,e.promotion_id,e.championship_id)
   RETURNING e.*
  )
  INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
  SELECT $1,$3,$4,'CHAMPIONSHIP_VACATED',jsonb_build_object(
   'promotionId',promotion_id,'championshipId',championship_id,'reignId',reign_id,'reason',end_reason)
  FROM vacant
 `,[worldId,current,year,week]);
}
