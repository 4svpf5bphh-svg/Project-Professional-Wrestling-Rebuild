import {applyWorldCommand,canonicalCommandFingerprint} from "./world-commands.js";
import {unsuspendedSql} from "./world-access-authorization.js";
import type {TransactionPool} from "./transaction.js";
import type {SqlRows} from "./world-operations.js";

export const BOARD_OBJECTIVES=["OPERATING_SURPLUS","AUDIENCE"] as const;
export type BoardObjective=typeof BOARD_OBJECTIVES[number];
export type BoardSeason={
 year:number;objective:BoardObjective;status:"ACTIVE"|"TURNAROUND"|"ACHIEVED"|"MISSED"|"WITHDRAWN";
 startedWeek:number;targetWeeks:number;qualifiedWeeks:number;audienceFloor:number;confidence:number;
};

export const boardCrowdFormSql=`SELECT avg(sample.crowd_response)::double precision FROM (
 SELECT done.crowd_response FROM ppw_booking_drafts d JOIN ppw_completed_shows done
  ON (done.world_id,done.show_id)=(d.world_id,d.draft_id)
 WHERE (d.world_id,d.promotion_id)=(p.world_id,p.promotion_id)
  AND (d.year,d.week) BETWEEN
   (greatest(0,(w.year-1)*52+w.week-14)/52+1,greatest(0,(w.year-1)*52+w.week-14)%52+1)
   AND (w.year,w.week) AND (d.year,d.week)<(w.year,w.week)
 ORDER BY d.year DESC,d.week DESC,d.draft_id LIMIT 13
) sample`;
export function boardMandateTerms(week:number,tier:string,distress:string|null,audience:number|null){
 const remaining=53-week;
 const stretch=distress==="HEALTHY"?(tier==="GLOBAL"?.72:tier==="NATIONAL"?.67:.61):.5;
 return {targetWeeks:Math.ceil(remaining*stretch),
  audienceFloor:Math.round(Math.min(86,Math.max(54,audience??65))*10)/10};
}

export function setBoardMandate(pool:TransactionPool,input:{
 worldId:string;promotionId:string;playerId:string;requestId:string;expectedRevision:number;
 objective:BoardObjective|null;
}){
 if(input.objective!==null&&!BOARD_OBJECTIVES.includes(input.objective))throw new Error("Choose a board mandate");
 return applyWorldCommand(pool,{...input,commandType:"SET_BOARD_MANDATE",requiresOpenWeek:true,
  requestFingerprint:canonicalCommandFingerprint([input.promotionId,input.objective]),
  execute:async tx=>{
   const [owner]=await tx.query<{year:number;week:number;tier:string;distress:string|null;
    prior_confidence:number|null;audience:number|null}>(`
    SELECT w.year,w.week,p.tier,p.financial_distress AS distress,
     prior.confidence AS prior_confidence,form.audience
    FROM ppw_worlds w
    JOIN ppw_promotion_controls c ON c.world_id=w.world_id AND c.active
     AND c.promotion_id=$2 AND c.player_id=$3
    JOIN ppw_memberships m ON m.world_id=c.world_id AND m.player_id=c.player_id AND m.status='ACTIVE'
    JOIN ppw_promotions p ON p.world_id=c.world_id AND p.promotion_id=c.promotion_id AND p.lifecycle='ACTIVE'
    LEFT JOIN ppw_board_seasons prior
     ON (prior.world_id,prior.promotion_id,prior.year)=(p.world_id,p.promotion_id,w.year-1)
    CROSS JOIN LATERAL (SELECT (${boardCrowdFormSql}) AS audience) form
    WHERE w.world_id=$1 AND ${unsuspendedSql("c.world_id","c.player_id")}`,
    [input.worldId,input.promotionId,input.playerId]);
   if(!owner)throw new Error("Only your promotion can choose its board mandate");
   if(input.objective===null){
    const withdrew=await tx.query(`UPDATE ppw_board_seasons SET status='WITHDRAWN'
     WHERE (world_id,promotion_id,year)=($1,$2,$3) AND status IN ('ACTIVE','TURNAROUND')
     RETURNING year`,[input.worldId,input.promotionId,owner.year]);
    if(!withdrew.length)throw new Error("There is no active mandate to withdraw");
    return {year:owner.year,status:"WITHDRAWN"};
   }
   if(owner.week>39)throw new Error("Board mandates require at least 14 weeks left in the season");
   const {targetWeeks,audienceFloor:floor}=boardMandateTerms(owner.week,owner.tier,owner.distress,owner.audience);
   const confidence=owner.prior_confidence==null?60:Math.round((owner.prior_confidence+60)/2);
   const result=await tx.query(`INSERT INTO ppw_board_seasons(world_id,promotion_id,year,objective,
    status,started_week,target_weeks,audience_floor,confidence) VALUES($1,$2,$3,$4,'ACTIVE',$5,$6,$7,$8)
    ON CONFLICT DO NOTHING RETURNING year`,
   [input.worldId,input.promotionId,owner.year,input.objective,owner.week,targetWeeks,floor,confidence]);
   if(!result.length)throw new Error("This promotion already chose a board mandate for the season");
   return {year:owner.year,status:"ACTIVE"};
  }});
}

/** Uses certified shows and the already settled operating result. A
 * turnaround reviews the remaining weeks without changing administration. */
export async function settleBoardWeek(tx:SqlRows,worldId:string,year:number,week:number){
 await tx.query(`
  WITH form AS (
   SELECT b.world_id,b.promotion_id,b.year,b.objective,b.status,b.started_week,b.target_weeks,
    b.qualified_weeks+CASE WHEN result.qualified AND NOT calendar.dark THEN 1 ELSE 0 END AS qualified,
    greatest(0,least(100,b.confidence+CASE WHEN calendar.dark THEN 0 WHEN result.qualified THEN 2 ELSE -2 END)) AS confidence
   FROM ppw_board_seasons b JOIN ppw_promotions p USING(world_id,promotion_id)
   CROSS JOIN LATERAL (SELECT CASE WHEN b.objective='OPERATING_SURPLUS' THEN
    p.last_weekly_net>=0 AND p.cash>0 AND EXISTS(
     SELECT FROM ppw_booking_drafts d JOIN ppw_completed_shows done ON (done.world_id,done.show_id)=(d.world_id,d.draft_id)
     WHERE (d.world_id,d.promotion_id,d.year,d.week)=(b.world_id,b.promotion_id,b.year,$3))
    ELSE EXISTS(
     SELECT FROM ppw_booking_drafts d JOIN ppw_completed_shows done ON (done.world_id,done.show_id)=(d.world_id,d.draft_id)
     WHERE (d.world_id,d.promotion_id,d.year,d.week)=(b.world_id,b.promotion_id,b.year,$3)
      AND done.crowd_response>=b.audience_floor)
    END AS qualified) result
   CROSS JOIN LATERAL (SELECT EXISTS(SELECT FROM ppw_playtest_dark_weeks off
    WHERE (off.world_id,off.promotion_id,off.year,off.week)=(b.world_id,b.promotion_id,b.year,$3)) AS dark) calendar
   WHERE (b.world_id,b.year)=($1,$2) AND b.status IN ('ACTIVE','TURNAROUND')
    AND b.started_week<=$3 AND b.reviewed_week<$3
  ), review AS (
   SELECT *, $3=39 AND qualified<target_weeks*0.55 AND qualified+7<target_weeks AS turnaround
   FROM form
  ), saved AS (
   UPDATE ppw_board_seasons b SET qualified_weeks=r.qualified,confidence=r.confidence,reviewed_week=$3,
    target_weeks=CASE WHEN r.turnaround THEN r.qualified+7 ELSE r.target_weeks END,
    status=CASE WHEN $3=52 THEN
     CASE WHEN r.qualified>=r.target_weeks THEN 'ACHIEVED' ELSE 'MISSED' END
     WHEN r.turnaround THEN 'TURNAROUND' ELSE r.status END
   FROM review r WHERE (b.world_id,b.promotion_id,b.year)=(r.world_id,r.promotion_id,r.year)
   RETURNING b.world_id,b.promotion_id,b.status
  )
  UPDATE ppw_promotion_standings s SET business_reputation=least(100,s.business_reputation+1.5)
  FROM saved b WHERE (s.world_id,s.promotion_id)=(b.world_id,b.promotion_id)
   AND b.status='ACHIEVED'`,[worldId,year,week]);
}
