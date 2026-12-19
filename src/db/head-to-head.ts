import {headToHeadNight,type HeadToHeadNight} from "../domain/head-to-head.js";
import {publishedRivalResultSql} from "./published-show-sql.js";
import {unsuspendedSql} from "./world-access-authorization.js";

/** MPR12 4.1 Head-to-Head Night. A correlated column for the owner's own
 * certified weekly show: the other human's weekly show from the same week and
 * broadcast day, once its edition is published. Public facts only (crowd per
 * card position and household rating); no extra query on a Results read.
 */
export function headToHeadSql(show:string,draft:string,economics:string,shared:string,player:string,promotion:string){
 return `(SELECT jsonb_build_object('promotionName',rp.name,
   'showName',coalesce(nullif(btrim(rd.show_name),''),'Weekly show'),
   'crowd',r.crowd_response,
   'rating',CASE WHEN re.audience_format='TV' AND ${economics}.audience_format='TV' THEN re.tv_household_rating END,
   'entries',(SELECT jsonb_agg(item.crowd_response ORDER BY item.position) FROM (
     SELECT m.position,m.crowd_response FROM ppw_completed_show_matches m
     WHERE m.world_id=r.world_id AND m.show_id=r.show_id
     UNION ALL SELECT g.position,g.crowd_response FROM ppw_completed_show_segments g
     WHERE g.world_id=r.world_id AND g.show_id=r.show_id) item))
  FROM ppw_completed_shows r
  JOIN ppw_booking_drafts rd ON rd.world_id=r.world_id AND rd.draft_id=r.show_id
   AND rd.promotion_id=r.promotion_id AND rd.booking_class='REGULAR' AND rd.show_day=${draft}.show_day
  JOIN ppw_promotion_controls rc ON rc.world_id=r.world_id AND rc.promotion_id=r.promotion_id
   AND rc.active AND rc.player_id<>${player}
  JOIN ppw_memberships rm ON rm.world_id=rc.world_id AND rm.player_id=rc.player_id AND rm.status='ACTIVE'
  JOIN ppw_promotions rp ON rp.world_id=r.world_id AND rp.promotion_id=r.promotion_id AND rp.lifecycle='ACTIVE'
  LEFT JOIN ppw_show_economics re ON re.world_id=r.world_id AND re.show_id=r.show_id AND re.promotion_id=r.promotion_id
  WHERE ${show}.promotion_id=${promotion} AND ${shared}.show_id IS NULL
   AND ${draft}.booking_class='REGULAR' AND ${draft}.show_day IS NOT NULL
   AND r.world_id=${show}.world_id AND r.year=${show}.year AND r.week=${show}.week
   AND r.promotion_id<>${show}.promotion_id
   AND NOT EXISTS(SELECT 1 FROM ppw_shared_supershows rs WHERE rs.world_id=r.world_id
    AND rs.show_id=r.show_id AND rs.status='CERTIFIED')
   AND ${unsuspendedSql("rc.world_id","rc.player_id")}
   AND ${publishedRivalResultSql("r")}
  ORDER BY r.promotion_id,r.show_id LIMIT 1)`;
}

type Row={promotionName:string;showName:string;crowd:number|string;rating:number|string|null;entries:(number|string)[]|null};
export function headToHeadView(row:Row|null|undefined,promotionName:string,showName:string,crowd:number,
 rating:number|null,entries:readonly {crowdResponse:number}[]):{headToHead?:HeadToHeadNight}{
 if(!row||!Array.isArray(row.entries))return {};
 const night=headToHeadNight(
  {promotionName,showName,crowd,rating,entries:entries.map(e=>e.crowdResponse)},
  {promotionName:row.promotionName,showName:row.showName,crowd:Number(row.crowd),
   rating:row.rating===null?null:Number(row.rating),entries:row.entries.map(Number)});
 return night?{headToHead:night}:{};
}
