import {weekDateRangeSql} from "./week-date-sql.js";
/** Trusted SQL expressions only; indexed, six-week certified PPV history. */
export function recentPremiumHistorySql(world:string,promotion:string,target:string){
 return `SELECT (history.year-1)*52+history.week-1 AS week_index
 FROM ppw_completed_shows history
 JOIN ppw_show_economics pay ON pay.world_id=history.world_id AND pay.show_id=history.show_id
 WHERE history.world_id=${world} AND history.promotion_id=${promotion} AND pay.audience_format='PPV'
 AND ${weekDateRangeSql("history","greatest(0,("+target+")-6)","("+target+")-1")}`;
}
export function recentPremiumCountSql(world:string,promotion:string,target:string){
 return `CASE WHEN (${target})>0 THEN
 (SELECT count(*)::int FROM (${recentPremiumHistorySql(world,promotion,target)}) recent)
 ELSE 0 END`;
}
