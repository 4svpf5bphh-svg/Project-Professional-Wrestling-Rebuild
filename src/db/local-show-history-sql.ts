import {LOCAL_SHOW_PRESSURE_WEEKS} from "../domain/legacy-show-economics.js";
import {weekDateRangeSql} from "./week-date-sql.js";

/** Compact certified paid events scoped to one promotion and the quoted date. */
export function localShowHistorySql(world:string,promotion:string,week:string,market?:string){
 return `SELECT d.market_id,(d.year-1)*52+d.week-1 AS week_index,
   d.booking_class='PREMIUM' AS premium
  FROM ppw_booking_drafts d JOIN ppw_show_economics e
   ON e.world_id=d.world_id AND e.show_id=d.draft_id AND e.attendance>0
  WHERE d.world_id=${world} AND d.promotion_id=${promotion}
   AND d.status='SUBMITTED' AND d.market_id IS NOT NULL
   ${market?`AND d.market_id=${market}`:""}
   AND ${weekDateRangeSql("d",`(${week})-${LOCAL_SHOW_PRESSURE_WEEKS}`,`(${week})-1`)}`;
}

export function localShowPressureSql(world:string,promotion:string,week:string,market:string){
 return `(SELECT coalesce(sum(CASE WHEN recent.premium THEN 1.4 ELSE 1 END),0)::float8
  FROM (${localShowHistorySql(world,promotion,week,market)}) recent)`;
}
