import type {OpeningStory} from "./opening-night.js";
import {readIndustryHeadlines} from "./industry-headlines.js";
import {publicPromoterStatementSql} from "./promoter-dialogue.js";
import {promoterWeek,type PromoterStatement} from "../domain/promoter-dialogue.js";
import {weekDateRangeSql} from "./week-date-sql.js";
import {publishedShowSql} from "./published-show-sql.js";
import {weeklyNewsPrioritySql} from "./weekly-news-priority.js";
/** One on-demand public news read: cached snapshots, never draft cards or private
 * backstage/contract data. Access is tied to an authenticated active manager.
 */
import type {TransactionPool} from "./transaction.js";
import {withSqlClient} from "./postgres.js";
import {projectHotTagNewsWrestlerPost} from "../domain/hot-tag-wrestler-voice.js";
import {validateWeeklyStoryCopy,type WeeklyStoryCopy} from "../domain/weekly-world-editorial.js";
export type NewsEdition={year:number;week:number};
export type NewsRequest={edition?:NewsEdition;desk?:"OFFICIAL"|"DIRT";page?:number};
const storyPageSize=16;

export async function readIndustryWorldNews(pool:TransactionPool,input:{
 worldId:string;promotionId:string;playerId:string
}&NewsRequest){
 const {worldId,promotionId,playerId,edition,desk,page=1}=input;
 if((edition!==undefined&&(!edition||!Number.isSafeInteger(edition.year)||edition.year<1||edition.year>1_000_000||
    !Number.isSafeInteger(edition.week)||edition.week<1||edition.week>52))||
  (desk!==undefined&&desk!=="OFFICIAL"&&desk!=="DIRT")||!Number.isSafeInteger(page)||page<1||page>100)
  throw new Error("Invalid news edition");
 const single=desk!==undefined||edition!==undefined;
 if(![worldId,promotionId,playerId].every(s=>typeof s==="string"&&s.length>0&&s.length<=200))
  throw new Error("Invalid World News viewer");
 return withSqlClient(pool,async tx=>{
  const auth=await tx.query<{year:number;week:number;
   published_year:number|null;published_week:number|null;edition_year:number|null;edition_week:number|null;revision:string;open:boolean;
   opening_news:OpeningStory[]|null;own_show_ids:string[];promoters:PromoterStatement[];pending:{id:string;text:string;year:number;week:number}|null}>(`
   SELECT w.year,w.week,latest.year AS published_year,
    latest.week AS published_week,
    CASE WHEN w.year=1 AND w.week=1 AND latest.week IS NULL AND $4::integer IS NULL
      THEN w.opening_news END AS opening_news,issue.year AS edition_year,issue.week AS edition_week,w.revision::text,
    (w.phase='OPEN' AND w.next_lock_at>clock_timestamp()) AS open,
    ARRAY(SELECT c.show_id FROM ppw_completed_shows c
     WHERE c.world_id=w.world_id AND c.promotion_id=$3 AND (c.year,c.week)=(issue.year,issue.week)
      AND ${publishedShowSql("c","w")}
     ORDER BY c.show_id LIMIT 16) AS own_show_ids,
    coalesce((SELECT jsonb_agg(recent.statement ORDER BY recent.year DESC,recent.week DESC,recent.statement_id)
     FROM (
      SELECT s.year,s.week,s.statement_id,${publicPromoterStatementSql("s","b")} AS statement
      FROM ppw_promoter_statements s
      LEFT JOIN ppw_weekly_world_editorial b ON b.world_id=s.world_id AND b.year=s.year AND b.week=s.week
      WHERE s.world_id=w.world_id AND s.state='PUBLISHED'
       ${single?"AND ((s.year,s.week)=(issue.year,issue.week) OR ($4::int IS NULL AND s.media_week IS NOT NULL AND (s.year,s.week)=(w.year,w.week)))":
        "AND ("+weekDateRangeSql("s","greatest(0,(w.year-1)*52+w.week-13)","(latest.year-1)*52+latest.week-1")+
        " OR (s.media_week IS NOT NULL AND (s.year,s.week)=(w.year,w.week)))"}
      ORDER BY s.year DESC,s.week DESC,s.statement_id LIMIT 48
     ) recent),'[]') AS promoters,
    (SELECT jsonb_build_object('id',s.statement_id,'text',s.statement->>'text','year',s.year,'week',s.week)
     FROM ppw_promoter_statements s
     WHERE s.world_id=w.world_id AND s.author_player_id=$2 AND s.promotion_id=$3
      AND ${weekDateRangeSql("s","greatest(0,(w.year-1)*52+w.week-2)","(w.year-1)*52+w.week-1")}
      AND (s.state='PENDING' OR
       s.state='PUBLISHED' AND (s.year,s.week)>(coalesce(latest.year,0),coalesce(latest.week,0)))
     ORDER BY s.year DESC,s.week DESC LIMIT 1) AS pending
   FROM ppw_worlds w
   LEFT JOIN LATERAL (
    SELECT year,week FROM ppw_world_news_weeks y
    WHERE y.world_id=w.world_id AND (y.year,y.week)<=(w.year,w.week)
     AND NOT EXISTS(SELECT 1 FROM ppw_world_update_runs r
      WHERE w.phase='UPDATING' AND r.world_id=y.world_id AND r.year=y.year AND r.week=y.week AND r.state='ACTIVE')
    ORDER BY year DESC,week DESC LIMIT 1
   ) latest ON true
   LEFT JOIN ppw_world_news_weeks issue ON issue.world_id=w.world_id
    AND (issue.year,issue.week)=(coalesce($4::integer,latest.year),coalesce($5::integer,latest.week))
    AND (issue.year,issue.week)<=(latest.year,latest.week)
    AND (w.phase<>'UPDATING' OR NOT EXISTS(
     SELECT FROM ppw_world_update_runs r WHERE r.world_id=w.world_id AND r.year=issue.year
      AND r.week=issue.week AND r.state='ACTIVE'))
   JOIN ppw_promotion_controls c ON c.world_id=w.world_id
    AND c.promotion_id=$3 AND c.player_id=$2 AND c.active
   JOIN ppw_memberships m ON m.world_id=w.world_id AND m.player_id=$2
    AND m.status='ACTIVE'
   JOIN ppw_promotions p ON p.world_id=w.world_id
    AND p.promotion_id=$3 AND p.lifecycle='ACTIVE'
   WHERE w.world_id=$1`,[worldId,playerId,promotionId,edition?.year??null,edition?.week??null]);
  if(auth.length!==1)throw new Error("World News access denied");
  const index=(auth[0]!.year-1)*52+auth[0]!.week-1;
  const cutoff=Math.max(0,index-12);
  const selected=auth[0]!.edition_year&&auth[0]!.edition_week?
   {year:auth[0]!.edition_year!,week:auth[0]!.edition_week!}:null;
  const params=single?[worldId,selected?.year??0,selected?.week??0,selected?.year??0,selected?.week??0]:
   [worldId,Math.floor(cutoff/52)+1,cutoff%52+1,auth[0]!.published_year??0,auth[0]!.published_week??0];
  const awards=desk==="DIRT"?[]:await tx.query<{year:number;week:number;kind:"MATCH"|"ANGLE";
    promotion_id:string;promotion_name:string;show_id:string;
    show_name:string;slot_id:string;title:string;
    people_names:string[];person_ids:string[];rating:string|number;
    rating_unit:"STARS"|"CROWD";public_results:boolean}>(`
    SELECT aw.year,aw.week,aw.kind,aw.promotion_id,aw.promotion_name,aw.show_id,aw.show_name,
     aw.slot_id,aw.title,aw.people_names,aw.person_ids,aw.rating,aw.rating_unit,
     EXISTS(SELECT FROM ppw_completed_shows c JOIN ppw_worlds w USING (world_id)
      WHERE c.world_id=aw.world_id AND c.promotion_id=aw.promotion_id AND c.show_id=aw.show_id
       AND (c.year,c.week)=(aw.year,aw.week) AND ${publishedShowSql("c","w")}) AS public_results
    FROM ppw_world_news_awards aw
    WHERE world_id=$1 AND (year,week)>=($2::integer,$3::integer)
     AND (year,week)<=($4::integer,$5::integer)
    ORDER BY year DESC,week DESC,kind DESC LIMIT 26`,params);
  const items=await tx.query<{year:number;week:number;story_key:string;desk:"OFFICIAL"|"DIRT";
    certainty:"CONFIRMED"|"SPECULATION";promotion_id:string;
    promotion_name:string;show_id:string;show_name:string|null;title:string;summary:string;
    source_kind:string;editorial:unknown;priority:number}>(`
    SELECT * FROM (
    SELECT i.year,i.week,i.story_key,i.desk,i.certainty,i.promotion_id,i.promotion_name,
     coalesce(i.show_id,'') AS show_id,d.show_name,i.title,i.summary,i.source_kind,
     b.copy_json->i.story_key AS editorial,(${weeklyNewsPrioritySql}) AS priority
    FROM ppw_world_news_items i
    LEFT JOIN ppw_weekly_world_editorial b ON b.world_id=i.world_id
     AND b.year=i.year AND b.week=i.week AND b.state='READY'
    LEFT JOIN ppw_booking_drafts d ON d.world_id=i.world_id AND d.draft_id=i.show_id
     AND d.promotion_id=i.promotion_id AND d.status='SUBMITTED'
    WHERE i.world_id=$1 AND (i.year,i.week)>=($2::integer,$3::integer)
     AND (i.year,i.week)<=($4::integer,$5::integer) AND ($6::text IS NULL OR i.desk=$6)
    UNION ALL
    SELECT b.year,b.week,b.rating_story->>'id','OFFICIAL','CONFIRMED',
     b.rating_story->>'promotionId',b.rating_story->>'promotionName','',NULL::text,
     b.rating_story->>'title',b.rating_story->>'summary','RATINGS',
     b.copy_json->(b.rating_story->>'id'),10
    FROM ppw_weekly_world_editorial b WHERE b.world_id=$1 AND b.rating_story IS NOT NULL
     AND ($6::text IS NULL OR $6='OFFICIAL')
     AND (b.year,b.week)>=($2::integer,$3::integer) AND (b.year,b.week)<=($4::integer,$5::integer)
    ) issue ORDER BY year DESC,week DESC,priority DESC,story_key COLLATE "C",desk LIMIT $7 OFFSET $8`,
    [...params,desk??null,single?storyPageSize+1:130,single?(page-1)*storyPageSize:0]);
  // Annual best-of can be certified only after every one of the 52 World
  // weeks has a durable publication checkpoint. Existing midyear saves
  // must not award a title using incomplete history.
  const annual=single?[]:await tx.query<{year:number;week:number;kind:"MATCH"|"ANGLE";
    promotion_id:string;promotion_name:string;show_id:string;
    show_name:string;slot_id:string;title:string;rating:string|number;
    rating_unit:"STARS"|"CROWD"}>(`
    WITH finished_years AS (
     SELECT y.year FROM ppw_world_news_weeks y
     WHERE y.world_id=$1 AND y.year<$2 AND y.year>=greatest(1,$2-4)
     GROUP BY y.year HAVING count(*)=52
    ), candidates AS (
     SELECT a.year,a.week,a.kind,a.promotion_id,a.promotion_name,
      a.show_id,a.show_name,a.slot_id,a.title,a.rating,a.rating_unit,
      row_number() OVER(PARTITION BY a.year,a.kind
       ORDER BY a.rating DESC,a.week ASC,a.promotion_id ASC,
        a.show_id ASC,a.slot_id ASC) AS place
     FROM finished_years y
     JOIN ppw_world_news_awards a ON a.world_id=$1 AND a.year=y.year
    )
    SELECT year,week,kind,promotion_id,promotion_name,show_id,show_name,
     slot_id,title,rating,rating_unit FROM candidates WHERE place=1
    ORDER BY year DESC,kind DESC LIMIT 8`,[worldId,auth[0]!.year]);
  // Owner-only accepted shortform news: no provider call, draft-card access
  // or per-story follow-up. One bounded indexed read for the News menu.
  const voices=desk==="DIRT"?[]:await tx.query<{year:number;week:number;show_id:string;show_name:string;
    headline:string;summary:string;promotion_name:string}>(`
    SELECT c.year,c.week,c.show_id,d.show_name,
     v.copy_json#>>'{news,headline}' AS headline,
     v.copy_json#>>'{news,summary}' AS summary,
     p.name AS promotion_name
    FROM ppw_postshow_voice_batches v
    JOIN ppw_completed_shows c ON c.world_id=v.world_id
     AND c.promotion_id=v.promotion_id AND c.show_id=v.show_id
     AND c.receipt_digest=v.receipt_digest
    JOIN ppw_booking_drafts d ON d.world_id=c.world_id AND d.draft_id=c.show_id
    JOIN ppw_promotions p ON p.world_id=c.world_id AND p.promotion_id=c.promotion_id
    WHERE v.world_id=$1 AND v.player_id=$6 AND v.promotion_id=$7
     AND v.state='READY' AND v.copy_json->'news' IS NOT NULL
     AND v.copy_json->'news'<>'null'::jsonb
     AND (c.year,c.week)>=($2::integer,$3::integer)
     AND (c.year,c.week)<=($4::integer,$5::integer)
    ORDER BY c.year DESC,c.week DESC,c.show_id LIMIT 26`,
    [...(single?params:[...params.slice(0,3),auth[0]!.year,auth[0]!.week]),playerId,promotionId]);
  const headlines=single&&desk!=="DIRT"&&page===1&&selected?
   await readIndustryHeadlines(tx,[...params,playerId]):[];
  return {headlines,...(page===1&&auth[0]!.opening_news?{openingEdition:auth[0]!.opening_news.filter(story=>!desk||story.desk===desk)}:{}),ownShowIds:single?auth[0]!.own_show_ids:[],selectedEdition:edition??selected,hasNextPage:single&&items.length>storyPageSize,
   promoters:auth[0]!.promoters,publicStatementWindow:{
    open:auth[0]!.open,revision:Number(auth[0]!.revision),bookingWeek:promoterWeek(auth[0]!.year,auth[0]!.week),
    pending:auth[0]!.pending,
   },latestEdition:auth[0]!.published_year!==null&&
    auth[0]!.published_week!==null?{
      year:auth[0]!.published_year!,week:auth[0]!.published_week!
    }:null,
   voices:voices.filter(v=>typeof v.headline==="string"&&
   v.headline.length<=145&&typeof v.summary==="string"&&v.summary.length<=480)
   .map(v=>({year:v.year,week:v.week,showId:v.show_id,
    showName:v.show_name,promotionName:v.promotion_name,
    headline:v.headline,summary:v.summary})),
   annualAwards:annual.map(a=>({
   year:a.year,week:a.week,kind:a.kind,promotionId:a.promotion_id,
   promotionName:a.promotion_name,showId:a.show_id,showName:a.show_name,
   slotId:a.slot_id,title:a.title,rating:Number(a.rating),ratingUnit:a.rating_unit
  })),awards:awards.map(a=>({
   year:a.year,week:a.week,kind:a.kind,promotionId:a.promotion_id,
   promotionName:a.promotion_name,showId:a.show_id,showName:a.show_name,
   slotId:a.slot_id,title:a.title,peopleNames:a.people_names,
   personIds:a.person_ids,rating:Number(a.rating),ratingUnit:a.rating_unit,publicResults:a.public_results
  })),stories:(single?items.slice(0,storyPageSize):items).map(s=>{
   const story={year:s.year,week:s.week,id:s.story_key,desk:s.desk,certainty:s.certainty,
    promotionId:s.promotion_id,promotionName:s.promotion_name,
    showId:s.show_id,showName:s.show_name,title:s.title,summary:s.summary,sourceKind:s.source_kind,priority:s.priority};
   const speaker=projectHotTagNewsWrestlerPost(story,awards.map(a=>({year:a.year,week:a.week,kind:a.kind,
    promotionId:a.promotion_id,showId:a.show_id,slotId:a.slot_id,personIds:a.person_ids,peopleNames:a.people_names})));
   const copy=validateWeeklyStoryCopy(story,s.editorial,speaker);
   const editorial:{editorial?:WeeklyStoryCopy}=copy?{editorial:copy}:{};
   return {...story,...editorial};
  })};
 });
}
