/** Use this promotion's certified working-pair appearances, with a rolling
 * twelve-week window and one vote per week. No hidden compatibility is read. */
export const bookersNotebookSql=`
 WITH own_shows AS MATERIALIZED (
  SELECT done.world_id,done.show_id,done.receipt_json,draft.market_id
  FROM ppw_completed_shows done
  JOIN ppw_booking_drafts draft ON draft.world_id=done.world_id AND draft.draft_id=done.show_id
  WHERE done.world_id=p.world_id AND done.promotion_id=$2
   AND (done.year,done.week) BETWEEN
    (greatest(0,$4::int-12)/52+1,greatest(0,$4::int-12)%52+1)
    AND (greatest(0,$4::int-1)/52+1,greatest(0,$4::int-1)%52+1)
   AND $4::int>0
   AND NOT EXISTS(SELECT 1 FROM ppw_world_update_runs unfinished
    WHERE unfinished.world_id=done.world_id AND unfinished.year=done.year
     AND unfinished.week=done.week AND unfinished.state='ACTIVE')
  ORDER BY done.year DESC,done.week DESC,done.show_id LIMIT 36
 ), appearances AS (
  SELECT done.show_id,done.market_id,done.receipt_json,
   'TAG' AS context,a.match_id,a.week_index,a.execution_quality,
   CASE WHEN a.person_a_id=p.person_id THEN a.person_b_id ELSE a.person_a_id END AS other_id
  FROM own_shows done JOIN ppw_tag_working_pair_appearances a
   ON a.world_id=done.world_id AND a.show_id=done.show_id
   AND (a.person_a_id=p.person_id OR a.person_b_id=p.person_id)
  UNION ALL
  SELECT done.show_id,done.market_id,done.receipt_json,
   'SINGLES',a.match_id,a.week_index,a.execution_quality,
   CASE WHEN a.person_a_id=p.person_id THEN a.person_b_id ELSE a.person_a_id END
  FROM own_shows done JOIN ppw_singles_working_pair_appearances a
   ON a.world_id=done.world_id AND a.show_id=done.show_id
   AND (a.person_a_id=p.person_id OR a.person_b_id=p.person_id)
 ), weeks AS (
  SELECT DISTINCT ON(other_id,context,week_index) *
  FROM appearances
  ORDER BY other_id,context,week_index,show_id,match_id
 ), observations AS (
  SELECT other_id,context,count(*)::int AS weeks,
   count(*) FILTER(WHERE execution_quality>=68)::int AS strong,
   count(*) FILTER(WHERE execution_quality<=48)::int AS weak,
   max(week_index) AS last_week
  FROM weeks GROUP BY other_id,context
  ORDER BY max(week_index) DESC,count(*) DESC,other_id,context LIMIT 6
 )
 SELECT jsonb_agg(jsonb_build_object('otherId',notes.other_id,'name',left(other.name,100),
  'context',notes.context,'weeks',notes.weeks,'strong',notes.strong,'weak',notes.weak,
  'market',market.name,'taste',reaction.taste)
  ORDER BY notes.last_week DESC,notes.weeks DESC,notes.other_id,notes.context) AS notebook
 FROM observations notes
 JOIN ppw_people other ON other.world_id=p.world_id AND other.person_id=notes.other_id
 JOIN weeks sample ON sample.other_id=notes.other_id AND sample.context=notes.context
  AND sample.week_index=notes.last_week
 LEFT JOIN ppw_markets market ON market.world_id=p.world_id AND market.market_id=sample.market_id
 LEFT JOIN LATERAL (
  SELECT jsonb_path_query_first(sample.receipt_json,'$.matches[*] ? (
   @.matchId == $match && @.crowdResponse >= 60 &&
   @.audienceReaction.reason == "STYLE_FIT").audienceReaction.taste',
   jsonb_build_object('match',sample.match_id)) #>> '{}' AS taste
 ) reaction ON TRUE
`;
