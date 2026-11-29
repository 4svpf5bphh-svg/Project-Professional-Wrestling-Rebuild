import type {SqlRows} from "./world-operations.js";
import type {WorldNewsStory} from "./world-news.js";

const eligibleTitlePromise=`
 r.status='PROMISED' AND r.decision='PROMISE_TITLE_MATCH'
 AND r.title_announcement IS NULL AND r.responded_week_index<=$4
 AND r.due_week_index>$4 AND title.status='ACTIVE'
 AND NOT EXISTS(SELECT 1 FROM ppw_backstage_requests announced
  WHERE announced.world_id=r.world_id AND announced.promotion_id=r.promotion_id
  AND announced.status='PROMISED' AND announced.title_announcement IS NOT NULL)
`;
export async function validatePublicCareerAnnouncement(tx:SqlRows,worldId:string,
 promotionId:string,personId:string,weekIndex:number){
 const offers=await tx.query<{request_id:string}>(`
  SELECT r.request_id FROM ppw_backstage_requests r
  JOIN ppw_championships title ON title.world_id=r.world_id AND title.promotion_id=r.promotion_id
   AND title.championship_id=r.promised_championship_id
  WHERE r.world_id=$1 AND r.promotion_id=$2 AND r.person_id=$3 AND ${eligibleTitlePromise}
  ORDER BY r.responded_week_index DESC,r.request_id LIMIT 1`,[worldId,promotionId,personId,weekIndex]);
 if(!offers.length)throw new Error("Announcing this opportunity requires an open Backstage title promise and a free public announcement slot.");
 return offers[0]!.request_id;
}

export async function recordPublicCareerAnnouncements(tx:SqlRows,worldId:string,year:number,week:number,
 showIds:readonly string[]):Promise<WorldNewsStory[]>{
 if(!showIds.length)return [];
 const results=await tx.query<{promotion_id:string;promotion_name:string;person_name:string;
  title_name:string;due_week_index:number;show_id:string;slot_id:string}>(`
  WITH announcements AS (
   SELECT DISTINCT ON (sh.promotion_id) sh.promotion_id,a.show_id,a.slot_id,r.request_id
   FROM ppw_completed_shows sh
   JOIN ppw_completed_show_segments a USING(world_id,show_id)
   JOIN ppw_card_slots slot ON slot.world_id=a.world_id AND slot.draft_id=a.show_id AND slot.slot_id=a.slot_id
   JOIN ppw_backstage_requests r ON r.world_id=sh.world_id AND r.promotion_id=sh.promotion_id
    AND r.person_id=slot.payload->'actorIds'->>0 AND r.request_id=slot.payload->>'announcedTitlePromiseId'
   JOIN ppw_championships title ON title.world_id=r.world_id AND title.promotion_id=r.promotion_id
    AND title.championship_id=r.promised_championship_id
   WHERE sh.world_id=$1 AND sh.year=$2 AND sh.week=$3 AND sh.show_id=ANY($5::text[])
    AND a.authored_outcome='HAPPENS' AND a.kind IN ('PROMO','INTERVIEW')
    AND slot.payload->'scene'->>'purpose'='ANNOUNCE_TITLE_OPPORTUNITY'
    AND ${eligibleTitlePromise}
   ORDER BY sh.promotion_id,sh.show_id,a.position,r.responded_week_index DESC,r.request_id
  )
  UPDATE ppw_backstage_requests r SET title_announcement=jsonb_build_object(
   'showId',a.show_id,'slotId',a.slot_id,'weekIndex',$4::integer)
  FROM announcements a,ppw_promotions promo,ppw_people person,ppw_championships title
  WHERE r.world_id=$1 AND r.request_id=a.request_id
   AND promo.world_id=r.world_id AND promo.promotion_id=r.promotion_id
   AND person.world_id=r.world_id AND person.person_id=r.person_id
   AND title.world_id=r.world_id AND title.promotion_id=r.promotion_id
   AND title.championship_id=r.promised_championship_id
  RETURNING r.promotion_id,promo.name AS promotion_name,person.name AS person_name,
   title.name AS title_name,r.due_week_index,a.show_id,a.slot_id`,
  [worldId,year,week,(year-1)*52+week-1,showIds]);
 return results.map(row=>({
  key:"career-opportunity:"+row.show_id+":"+row.slot_id,
  desk:"OFFICIAL",certainty:"CONFIRMED",
  promotionId:row.promotion_id,promotionName:row.promotion_name,showId:row.show_id,sourceKind:"ANGLE",
  title:row.person_name+" announces a match for the "+row.title_name,
  summary:"The title opportunity was announced on air for Year "+
   (Math.floor(row.due_week_index/52)+1)+" Week "+(row.due_week_index%52+1)+" or earlier."
 }));
}

/** Public only when an actual announcement was certified. The private
 * medical, employment and trust reasons stay in the Backstage report. */
export async function publishCareerAnnouncementOutcomes(tx:SqlRows,worldId:string,weekIndex:number,
 requestIds:readonly string[]){
 if(!requestIds.length)return;
 await tx.query(`
  INSERT INTO ppw_world_news_items(world_id,year,week,story_key,desk,certainty,
   promotion_id,promotion_name,show_id,title,summary,source_kind)
  SELECT r.world_id,$2,$3,'career-opportunity-result:'||
   (r.title_announcement->>'showId')||':'||(r.title_announcement->>'slotId'),
   'OFFICIAL','CONFIRMED',r.promotion_id,promo.name,
   CASE WHEN r.status='FULFILLED' THEN (
    SELECT sh.show_id FROM ppw_completed_shows sh
    JOIN ppw_championship_contests contest ON contest.world_id=sh.world_id
     AND contest.promotion_id=sh.promotion_id AND contest.show_id=sh.show_id
     AND contest.championship_id=r.promised_championship_id
    JOIN ppw_card_slots slot ON slot.world_id=sh.world_id AND slot.draft_id=sh.show_id
     AND slot.slot_id=contest.slot_id
    WHERE sh.world_id=r.world_id AND sh.promotion_id=r.promotion_id AND sh.year=$2 AND sh.week=$3
     AND slot.payload->'participants' @> jsonb_build_array(jsonb_build_object('personId',r.person_id))
    ORDER BY sh.show_id LIMIT 1) ELSE r.title_announcement->>'showId' END,
   CASE r.status WHEN 'FULFILLED' THEN person.name||' gets the announced title match'
    WHEN 'EXCUSED' THEN person.name||'''s advertised title match will need a new window'
    ELSE person.name||'''s announced title opportunity passes without a match' END,
   CASE r.status WHEN 'FULFILLED' THEN 'The certified results include the announced championship opportunity.'
    WHEN 'EXCUSED' THEN 'The title match did not take place in the advertised window. A replacement date has not been announced.'
    ELSE 'The advertised deadline has passed and the title match is absent from the certified results.' END,
   'EVENT'
  FROM ppw_backstage_requests r
  JOIN ppw_people person ON person.world_id=r.world_id AND person.person_id=r.person_id
  JOIN ppw_promotions promo ON promo.world_id=r.world_id AND promo.promotion_id=r.promotion_id
  WHERE r.world_id=$1 AND r.request_id=ANY($4::text[]) AND r.title_announcement IS NOT NULL
   AND r.status IN ('FULFILLED','EXCUSED','BROKEN') AND r.settled_week_index=$5
  ON CONFLICT DO NOTHING`,
  [worldId,Math.floor(weekIndex/52)+1,weekIndex%52+1,requestIds,weekIndex]);
}
