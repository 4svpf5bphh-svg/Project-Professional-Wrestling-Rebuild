import {BOOKERS_CHALLENGES} from "../domain/bookers-challenge.js";

/** MPR12 4.2: whether a promotion met that week's Booker's Challenge, from
 * certified results only. Pass hard-coded SQL identifiers/placeholders. The
 * CASE order must match BOOKERS_CHALLENGES and bookersChallengeIndex.
 */
export function bookersChallengeMetSql(world:string,promotion:string,year:string,week:string){
 const shows=`FROM ppw_completed_shows bc WHERE bc.world_id=${world} AND bc.promotion_id=${promotion}
  AND bc.year=${year} AND bc.week=${week}`;
 const items=(alias:string)=>`(SELECT m.position,m.crowd_response FROM ppw_completed_show_matches m
   WHERE m.world_id=${alias}.world_id AND m.show_id=${alias}.show_id
  UNION ALL SELECT g.position,g.crowd_response FROM ppw_completed_show_segments g
   WHERE g.world_id=${alias}.world_id AND g.show_id=${alias}.show_id)`;
 const checks:Record<typeof BOOKERS_CHALLENGES[number]["id"],string>={
  MAIN_EVENT_FOUR:`EXISTS(SELECT 1 ${shows} AND EXISTS(
   SELECT 1 FROM ppw_completed_show_matches m JOIN ppw_completed_match_report_facts f
    ON f.world_id=m.world_id AND f.show_id=m.show_id AND f.match_id=m.match_id
   WHERE m.world_id=bc.world_id AND m.show_id=bc.show_id AND f.rating_stars>=4
    AND m.position=(SELECT max(x.position) FROM ${items("bc")} x)))`,
  HOT_CROWD:`EXISTS(SELECT 1 ${shows} AND bc.crowd_response>=80)`,
  NO_COLD_SPOTS:`EXISTS(SELECT 1 ${shows} AND (SELECT count(*)>=4 AND min(x.crowd_response)>=60 FROM ${items("bc")} x))`,
  TALK_IS_MONEY:`EXISTS(SELECT 1 ${shows} AND EXISTS(SELECT 1 FROM ppw_completed_show_segments g
   WHERE g.world_id=bc.world_id AND g.show_id=bc.show_id AND g.kind<>'VIDEO_PACKAGE'
    AND g.authored_outcome IN ('HAPPENS','INTERRUPTED') AND g.crowd_response>=75))`,
  TWO_GOOD_MATCHES:`EXISTS(SELECT 1 ${shows} AND (SELECT count(*) FROM ppw_completed_match_report_facts f
   WHERE f.world_id=bc.world_id AND f.show_id=bc.show_id AND f.rating_stars>=3.5)>=2)`,
  STRONG_OPENER:`EXISTS(SELECT 1 ${shows} AND (SELECT x.crowd_response FROM ${items("bc")} x ORDER BY x.position LIMIT 1)>=70)`,
 };
 const n=BOOKERS_CHALLENGES.length;
 return `(CASE mod(((${year}::integer-1)*52+${week}::integer-1)*5+2,${n})
  ${BOOKERS_CHALLENGES.map((c,i)=>`WHEN ${i} THEN ${checks[c.id]}`).join("\n  ")} ELSE false END)`;
}
