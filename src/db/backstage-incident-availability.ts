import type {SqlRows} from "./world-operations.js";
import {appearancesFromSlots} from "../domain/card-participants.js";
const holds=(alias:string)=>`(${alias}.kind='TRAVEL' OR (${alias}.kind='WELLNESS' AND ${alias}.status<>'DECLINED')
 OR (${alias}.kind='MEDIA_APPEARANCE' AND ${alias}.response='COMMIT' AND ${alias}.status='COMMITTED'))`;
/** Trusted SQL expressions only. Travel and suspension last exactly the opened
 * World week; a recorded fine election releases the disciplinary hold.
 * The reason is private. Other employers see generic unavailability. */
export function incidentRestrictedSql(world:string,person:string,week:string){
 return `(${backstageHoldSql(world,person,week)} OR ${onRoadSql(world,person,week)})`;
}
/** Away on a Territory War road trip, so not available to any show that week. */
export function onRoadSql(world:string,person:string,week:string){
 return `EXISTS(SELECT 1 FROM ppw_road_trips road
  WHERE road.world_id=${world} AND road.person_id=${person}
   AND road.week_index=(${week}) AND road.status<>'CALLED_OFF')`;
}
/** The backstage reasons alone. */
export function backstageHoldSql(world:string,person:string,week:string){
 return `EXISTS(SELECT 1 FROM ppw_backstage_curveballs incident
  WHERE incident.world_id=${world} AND incident.person_id=${person}
   AND incident.opened_week_index=(${week})
   AND ${holds("incident")})`;
}
export function worldIncidentExistsSql(world:string,week:string){
 return `EXISTS(SELECT 1 FROM ppw_backstage_curveballs incident
  WHERE incident.world_id=${world} AND incident.opened_week_index=(${week})
   AND ${holds("incident")})`;
}
/** SQL counterpart to appearancesFromSlots for validated saved cards.
 * Prerecorded material and off-screen subjects do not consume live dates.
 * Contracted run-ins do, even when the interferer is not a competitor. */
export function incidentLiveAppearanceSql(payload:string,person:string){
 const slot=`(${payload})`,actor=`(${person})`;
 return `coalesce(
  coalesce(${slot}->>'kind','')<>'VIDEO_PACKAGE' AND (
   ((${slot}->'participants' @> jsonb_build_array(jsonb_build_object('personId',${actor})))
    AND NOT (coalesce(${slot}->>'kind','') IN ('PROMO','INTERVIEW','CHALLENGE')
     AND coalesce(${slot}->>'targetPresence','')<>'ON_SCREEN'
     AND coalesce(jsonb_typeof(${slot}->'targetIds')='array' AND (${slot}->'targetIds' ? ${actor}),false)))
   OR (${slot}->'interference'->>'personId'=${actor}
    AND jsonb_typeof(${slot}->'interference'->'contractId')='string'
    AND nullif(${slot}->'interference'->>'contractId','') IS NOT NULL)
  ),false)`;
}
export async function assertIncidentAvailability(tx:SqlRows,worldId:string,weekIndex:number,payloads:readonly unknown[]){
 const people=[...new Set(appearancesFromSlots(payloads).map(p=>p.personId))];
 if(!people.length)return;
 const rows=await tx.query<{person_id:string}>(`
 SELECT person_id FROM ppw_people p WHERE p.world_id=$1 AND p.person_id=ANY($2::text[])
 AND ${incidentRestrictedSql("p.world_id","p.person_id","$3")} LIMIT 1`,[worldId,people,weekIndex]);
 if(rows.length)throw Error("A booked wrestler is temporarily unavailable. Review the lineup for this week.");
}
/** Run before the lock command changes phase. Do not reopen or rewrite a card. */
export async function assertWorldIncidentCards(tx:SqlRows,worldId:string,year:number,week:number){
 const rows=await tx.query<{draft_id:string;payload:unknown}>(`
 SELECT d.draft_id,slot.payload FROM ppw_booking_drafts d
 JOIN ppw_card_slots slot ON slot.world_id=d.world_id AND slot.draft_id=d.draft_id
 JOIN ppw_promotions p ON p.world_id=d.world_id AND p.promotion_id=d.promotion_id AND p.lifecycle='ACTIVE'
 WHERE d.world_id=$1 AND (d.year,d.week)=($2,$3) AND d.status IN ('DRAFT','SUBMITTED')
 AND EXISTS(SELECT 1 FROM ppw_backstage_curveballs i
  WHERE i.world_id=d.world_id AND i.opened_week_index=(($2::integer-1)*52+$3::integer-1)
   AND ${holds("i")}
   AND ${incidentLiveAppearanceSql("slot.payload","i.person_id")})
 AND NOT EXISTS(SELECT 1 FROM ppw_playtest_dark_weeks dark
  WHERE dark.world_id=d.world_id AND dark.promotion_id=d.promotion_id AND dark.year=d.year AND dark.week=d.week)
 ORDER BY d.draft_id,slot.position LIMIT 20001`,[worldId,year,week]);
 if(rows.length>20000)throw Error("Incident card preflight exceeds bound");
 const people=await tx.query<{person_id:string}>(`
 SELECT DISTINCT person_id FROM ppw_backstage_curveballs i
 WHERE world_id=$1 AND opened_week_index=$2 AND ${holds("i")}`,[worldId,(year-1)*52+week-1]);
 const blocked=new Set(people.map(row=>row.person_id));
 for(const row of rows)if(appearancesFromSlots([row.payload]).some(p=>blocked.has(p.personId)))
  throw Error("An affected show needs a revised lineup before advancing the World. Review Backstage and the current card.");
}
