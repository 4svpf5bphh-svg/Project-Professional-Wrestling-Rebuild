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

import {withSqlClient} from "./postgres.js";
import type {TransactionPool} from "./transaction.js";
import {matchCastSql} from "./career-episodes.js";
import {weekDateRangeSql} from "./week-date-sql.js";
import {bookingObservation,type NotebookEvidence} from "../domain/bookers-notebook.js";
import {careerLine} from "../domain/career-episodes.js";

type Entry=NotebookEvidence & {id:string;first:string;last:number;
 contextKind:"TAG"|"SINGLES"|"FORM"|"COMMITMENT"|"REQUEST";detail:string;due:number|null};
const when=(i:number)=>"Y"+(1+Math.floor(i/52))+" W"+(1+i%52);

/** Same one-vote-per-week sample as the dossier. Work across the selected
 * promotion's recent shows once, never run a dossier query per wrestler. */
export async function readNotebook(pool:TransactionPool,scope:{worldId:string;playerId:string;promotionId:string}){
 const [page]=await withSqlClient(pool,tx=>tx.query<{now:number;entries:Entry[]}>(`
 WITH owner AS MATERIALIZED (
  SELECT w.world_id,(w.year-1)*52+w.week-1 AS now
  FROM ppw_worlds w JOIN ppw_promotion_controls c ON c.world_id=w.world_id AND c.active
  JOIN ppw_memberships m ON m.world_id=w.world_id AND m.player_id=c.player_id AND m.status='ACTIVE'
  JOIN ppw_promotions p ON p.world_id=w.world_id AND p.promotion_id=c.promotion_id AND p.lifecycle='ACTIVE'
  WHERE w.world_id=$1 AND c.promotion_id=$2 AND c.player_id=$3 AND w.phase='OPEN'
 ), roster AS MATERIALIZED (
  SELECT DISTINCT c.person_id,p.name FROM owner o JOIN ppw_contracts c USING(world_id)
  JOIN ppw_people p USING(world_id,person_id)
  WHERE c.promotion_id=$2 AND c.status='SIGNED' AND o.now BETWEEN c.start_week_index AND c.expires_week_index
   AND NOT p.manager_only ORDER BY c.person_id LIMIT 550
 ), shows AS MATERIALIZED (
  SELECT sh.world_id,sh.show_id,sh.receipt_json,d.market_id,(sh.year-1)*52+sh.week-1 AS idx
  FROM owner o JOIN ppw_completed_shows sh USING(world_id)
  JOIN ppw_week_resolution_seals seal USING(world_id,year,week)
  JOIN ppw_booking_drafts d ON (d.world_id,d.draft_id)=(sh.world_id,sh.show_id)
  WHERE sh.promotion_id=$2 AND ${weekDateRangeSql("sh","greatest(0,o.now-12)","o.now-1")}
  ORDER BY sh.year DESC,sh.week DESC,sh.show_id LIMIT 36
 ), pairs AS (
  ${(["tag","singles"] as const).map(kind=>`SELECT a.person_a_id id,a.person_b_id peer,'${kind.toUpperCase()}' kind,
   a.week_index idx,a.execution_quality quality,a.show_id,a.match_id FROM shows
   JOIN ppw_${kind}_working_pair_appearances a USING(world_id,show_id)`).join(" UNION ALL ")}
 ), votes AS (
  SELECT DISTINCT ON(id,peer,kind,idx) * FROM pairs ORDER BY id,peer,kind,idx,show_id,match_id
 ), observations AS (
  SELECT id,peer,kind,max(idx) last,count(*) weeks,count(*) FILTER(WHERE quality>=68) strong,
   count(*) FILTER(WHERE quality<=48) weak FROM votes GROUP BY id,peer,kind
 ), episodes AS (
  SELECT own.person id,sh.idx,own.side=m.actual_winner_side won
  FROM shows sh JOIN ppw_completed_show_matches m USING(world_id,show_id)
  JOIN ppw_card_slots s ON (s.world_id,s.draft_id,s.slot_id)=(m.world_id,m.show_id,m.match_id)
  CROSS JOIN LATERAL (${matchCastSql("s")}) own WHERE own.side IS NOT NULL
 ), notes AS (
  SELECT obs.*,market.name market,
   jsonb_path_query_first(sh.receipt_json,'$.matches[*] ? (@.matchId == $match && @.crowdResponse >= 60 &&
    @.audienceReaction.reason == "STYLE_FIT").audienceReaction.taste',jsonb_build_object('match',v.match_id)) #>> '{}' taste,
   null::text detail,null::int due
  FROM observations obs JOIN votes v USING(id,peer,kind)
  JOIN shows sh ON sh.show_id=v.show_id LEFT JOIN ppw_markets market ON market.world_id=$1 AND market.market_id=sh.market_id
  WHERE v.idx=obs.last
  UNION ALL SELECT id,null,'FORM',max(idx),count(*),count(*) FILTER(WHERE won),0,null,null,null,null
   FROM episodes GROUP BY id HAVING count(*)>=2
  UNION ALL SELECT r.person_id,null,CASE WHEN r.status='PROMISED' THEN 'COMMITMENT' ELSE 'REQUEST' END,
   coalesce(r.responded_week_index,r.created_week_index),1,0,0,null,null,coalesce(r.decision,r.kind),r.due_week_index
   FROM owner o JOIN ppw_backstage_requests r USING(world_id)
   WHERE r.promotion_id=$2 AND r.status IN ('PENDING','PROMISED') AND r.created_week_index>=o.now-12
  UNION ALL SELECT a.person_id,null,'COMMITMENT',a.made,1,0,0,null,null,a.kind||' · '||t.name,a.due
   FROM owner o JOIN ppw_story_commitments a USING(world_id) JOIN ppw_championships t USING(world_id,promotion_id,championship_id)
   WHERE a.promotion_id=$2 AND a.status='PROMISED'
 )
 SELECT o.now,coalesce((SELECT jsonb_agg(n) FROM (
  SELECT a.id,p.name AS first,a.peer AS "otherId",q.name,a.kind AS "contextKind",a.kind AS context,
   a.last,a.weeks,a.strong,a.weak,a.market,a.taste,a.detail,a.due
  FROM notes a JOIN roster p ON p.person_id=a.id LEFT JOIN roster q ON q.person_id=a.peer
  WHERE a.peer IS NULL OR q.person_id IS NOT NULL
  ORDER BY a.last DESC,a.due NULLS LAST,a.weeks DESC,a.kind,a.id,a.peer,a.detail LIMIT 120
 ) n),'[]') AS entries FROM owner o`,[scope.worldId,scope.promotionId,scope.playerId]));
 if(!page)throw Error("Notebook unavailable for this promotion or week.");
 return page.entries.map(e=>{
  const type=e.contextKind;
  const people=[{personId:e.id,name:e.first},...(e.otherId?[{personId:e.otherId,name:e.name}]:[])];
  const base={type,people,age:page.now-e.last,date:when(e.last)};
  if(type==="TAG"||type==="SINGLES"){
   const note=bookingObservation(e);
   return {...base,confidence:note.confidence+" · "+e.weeks+(e.weeks===1?" week":" weeks"),
    observation:note.observation,market:note.marketNote,next:note.next,book:true};
  }
  const descriptions:Record<string,string>={PROMISE_APPEARANCE:"Match promised",PROMISE_SEGMENT:"Segment promised",PROMISE_TITLE_MATCH:"Title match promised",AGREE_REST:"Rest agreed",PROMISE_FEATURED:"Featured role promised",MORALE:"Morale concern"};
  if(type==="FORM")return {...base,confidence:e.weeks>=3?"Established":"Early impression",
   observation:e.strong+" wins in "+e.weeks+" recorded matches.",market:null,
   next:e.strong*2>e.weeks?"Consider a step up in opposition.":"Review their latest match before choosing an opponent.",book:true};
  const title=e.detail.split(" · ");
  return {...base,confidence:type==="REQUEST"?"Awaiting a response":"Agreed",market:null,
   observation:title[1]?careerLine({kind:title[0]!,week:e.last,due:e.due??undefined,detail:title[1]}):
    (descriptions[e.detail]??e.detail.toLowerCase().replaceAll("_"," "))+(e.due!=null?" · due "+when(e.due):""),
   next:type==="REQUEST"?"Review the conversation in Backstage.":"Check the terms in Promises before booking.",book:false};
 });
}
