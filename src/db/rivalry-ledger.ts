import type {TransactionPool} from "./transaction.js";
import {withSqlClient} from "./postgres.js";
import {publishedShowSql} from "./published-show-sql.js";
import {broadcastHourSql} from "./broadcast-slot-sql.js";
import type {WorldRecordsScope} from "./world-records.js";

interface RivalrySeason {
 ownName:string;rivalName:string;year:number;currentYear:number;
 headToHead:{wins:number;losses:number;draws:number};
 promotions:{promotionId:string;name:string;shows:number;attendance:number|null;
  stars:number|null;buys:number|null}[];
 shared:{showId:string;name:string;week:number;crowd:number;attendance:number|null;buys:number|null}[];
 honours:{name:string;category:string;promotionId:string}[];
}

/** Public season records for one pair, requested only from the Record Book. */
export async function readRivalryLedger(pool:TransactionPool,scope:WorldRecordsScope,
 rivalId:string,year:number):Promise<RivalrySeason>{
 if(![...Object.values(scope),rivalId].every(id=>typeof id==="string"&&id.trim()&&id.length<=200)||
  rivalId===scope.promotionId||!Number.isSafeInteger(year)||year<1)
  throw new Error("Choose a rival promotion and World year");
 const rows=await withSqlClient(pool,tx=>tx.query<{season:RivalrySeason}>(`
  WITH viewer AS (
   SELECT w.world_id,w.year,w.week,w.phase,own.name AS own_name,rival.name AS rival_name
   FROM ppw_worlds w
   JOIN ppw_promotion_controls control ON control.world_id=w.world_id
    AND control.player_id=$2 AND control.promotion_id=$3 AND control.active
   JOIN ppw_memberships member ON member.world_id=w.world_id
    AND member.player_id=$2 AND member.status='ACTIVE'
   JOIN ppw_promotions own ON own.world_id=w.world_id AND own.promotion_id=$3 AND own.lifecycle='ACTIVE'
   JOIN ppw_promotions rival ON rival.world_id=w.world_id AND rival.promotion_id=$4
   WHERE w.world_id=$1 AND $5<=w.year
  ), shows AS MATERIALIZED (
   SELECT c.world_id,c.show_id,c.promotion_id,c.year,c.week,c.crowd_response,
    econ.audience_format,econ.attendance,econ.ppv_buys,econ.tv_household_rating,
    econ.ratings_war_opponents,draft.show_day,
    CASE WHEN econ.ratings_war_opponents>0 THEN
     ${broadcastHourSql("draft","(c.year-1)*52+c.week-1")} END AS hour
   FROM viewer w JOIN ppw_completed_shows c ON c.world_id=w.world_id
    AND c.year=$5 AND c.promotion_id IN($3,$4)
   JOIN ppw_booking_drafts draft ON draft.world_id=c.world_id AND draft.draft_id=c.show_id
   LEFT JOIN ppw_show_economics econ ON econ.world_id=c.world_id AND econ.show_id=c.show_id
   WHERE ${publishedShowSql("c","w")}
  ), comparisons AS (
   SELECT count(*) FILTER(WHERE own.tv_household_rating>rival.tv_household_rating)::integer AS wins,
    count(*) FILTER(WHERE own.tv_household_rating<rival.tv_household_rating)::integer AS losses,
    count(*) FILTER(WHERE own.tv_household_rating=rival.tv_household_rating)::integer AS draws
   FROM shows own JOIN shows rival ON rival.promotion_id=$4
    AND (rival.week,rival.show_day,rival.hour)=(own.week,own.show_day,own.hour)
   WHERE own.promotion_id=$3 AND own.ratings_war_opponents>0 AND rival.ratings_war_opponents>0
  ), marks AS (
   SELECT show.promotion_id,max(facts.rating_stars) AS stars
   FROM shows show JOIN ppw_completed_match_report_facts facts USING(world_id,show_id)
   GROUP BY show.promotion_id
  ), totals AS (
   SELECT show.promotion_id,count(*)::integer AS shows,max(show.attendance) AS attendance,
    max(show.ppv_buys) AS buys
   FROM shows show GROUP BY show.promotion_id
  )
  SELECT jsonb_build_object('ownName',w.own_name,'rivalName',w.rival_name,
   'year',$5,'currentYear',w.year,'headToHead',to_jsonb(comparisons),
   'promotions',(SELECT jsonb_agg(jsonb_build_object('promotionId',p.promotion_id,'name',p.name,
    'shows',coalesce(t.shows,0),'attendance',t.attendance,'stars',marks.stars,'buys',t.buys)
    ORDER BY p.promotion_id=$3 DESC)
    FROM ppw_promotions p LEFT JOIN totals t USING(promotion_id) LEFT JOIN marks USING(promotion_id)
    WHERE p.world_id=w.world_id AND p.promotion_id IN($3,$4)),
   'shared',coalesce((SELECT jsonb_agg(jsonb_build_object('showId',event.show_id,
    'name',event.name,'week',event.week,'crowd',show.crowd_response,
    'attendance',show.attendance,'buys',show.ppv_buys) ORDER BY event.week)
    FROM ppw_shared_supershows event JOIN shows show USING(world_id,show_id)
    WHERE event.world_id=w.world_id AND event.year=$5 AND event.status='CERTIFIED'
     AND event.promotion_a IN($3,$4) AND event.promotion_b IN($3,$4)),'[]'::jsonb),
   'honours',coalesce((SELECT jsonb_agg(jsonb_build_object('name',h.subject_name,
    'category',h.category,'promotionId',h.promotion_id) ORDER BY h.category)
    FROM ppw_world_year_honours h WHERE h.world_id=w.world_id AND h.year=$5
     AND h.promotion_id IN($3,$4)
     AND EXISTS (SELECT 1 FROM ppw_world_news_weeks edition
      WHERE edition.world_id=w.world_id AND (edition.year,edition.week)=(h.year,52)
       AND ${publishedShowSql("edition","w")})),'[]'::jsonb)
   ) AS season
   FROM viewer w CROSS JOIN comparisons
  `,[scope.worldId,scope.playerId,scope.promotionId,rivalId,year]));
 if(rows.length!==1)throw new Error("Rivalry record is unavailable");
 return rows[0]!.season;
}
