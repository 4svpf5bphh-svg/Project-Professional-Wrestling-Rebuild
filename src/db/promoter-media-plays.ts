import {createHash} from "node:crypto";
import {approvedPromoterCharacter} from "../domain/universe-content-mapping.js";
import {aiPromotionIdentity} from "../domain/ai-promotion-strategy.js";
import {fallbackPromoterLine,type PromoterStatement,type PromoterTopic} from "../domain/promoter-dialogue.js";
import {promoterMediaOptions,type PressOption,type PressOwner,type PressHistory} from "../domain/promoter-media-plays.js";
import {fictionalPromotionOwner} from "./owner-identities.js";
import {weekDateRangeSql} from "./week-date-sql.js";
import type {SqlRows} from "./world-operations.js";

export type PressSnapshot={
 index:number;authors:PressOwner[];history:PressHistory[];replies:PromoterStatement[];
 used:boolean;recentAuthors:string[];aiPublished:boolean;
 relationships:{name:string;score:number;interactions:number}[];
};
type PressReceipt=Omit<PressOption,"parent"> & {
 statementId:string;parentId?:string;authorTenure:string|null;targetTenure:string|null;
};

export async function readPromoterMedia(tx:SqlRows,worldId:string,promotionId:string|null){
 const [snapshot]=await tx.query<PressSnapshot>(`
  WITH clock AS (
   SELECT w.world_id,w.year,w.week,w.seed,
    CASE WHEN w.preparation_week IS NULL THEN (w.year-1)*52+w.week-1 ELSE -1 END AS index
   FROM ppw_worlds w WHERE w.world_id=$1
  ), owners AS (
   SELECT p.promotion_id AS id,p.name,coalesce(profile.display_name,'Promotion owner') AS author,
    coalesce(c.public_owner_id::text,p.promotion_id) AS "ownerId",c.player_id AS "playerId",c.tenure_id::text AS tenure,
    (p.management_mode='AI' AND c.player_id IS NULL) AS ai,
    coalesce(p.ai_risk_tolerance,50) AS risk,coalesce(p.ai_match_quality_preference,50) AS work,
    coalesce(p.ai_star_preference,50) AS stars,coalesce(s.prestige,0)::float8 AS prestige,
    EXISTS(SELECT FROM ppw_commercial_deals deal WHERE deal.world_id=p.world_id
     AND deal.promotion_id=p.promotion_id AND deal.kind='BROADCAST' AND deal.status='ACTIVE'
     AND clock.index BETWEEN deal.start_week_index AND deal.end_week_index) AS broadcast,
    -- The due-range constraint puts every open promise in this indexed window.
    EXISTS(SELECT FROM ppw_media_plays m WHERE (m.world_id,m.promotion_id)=(p.world_id,p.promotion_id)
     AND m.outcome IS NULL AND m.due_week>=clock.index
     AND m.played_week BETWEEN clock.index-6 AND clock.index
     AND (m.kind IN ('SURPRISE','CHALLENGE','MYSTERY_DEBUT','TV_TITLE','TV_SHOWCASE') OR m.press?'promise')) AS "pendingPromise",
    (SELECT series.name FROM ppw_show_series series WHERE series.world_id=p.world_id
     AND series.promotion_id=p.promotion_id AND series.active AND series.event_type='REGULAR'
     AND (clock.index<0 OR mod(clock.index-series.anchor_week,series.cadence_weeks)=0)
     ORDER BY series.series_id LIMIT 1) AS series,
    recent.fact AS latest,
    CASE WHEN p.promotion_id=$2 THEN (
     SELECT jsonb_build_object('id',n.person_id,'name',n.name)
     FROM ppw_card_slots slot CROSS JOIN LATERAL jsonb_array_elements(
      CASE WHEN jsonb_typeof(slot.payload->'participants')='array' THEN slot.payload->'participants'
       ELSE '[]'::jsonb END) participant
     JOIN ppw_people n ON n.world_id=p.world_id AND n.person_id=participant->>'personId'
     WHERE (slot.world_id,slot.draft_id)=(p.world_id,recent.fact->>'id') AND slot.kind='MATCH'
      AND (n.status='ACTIVE' OR n.status='INJURED') AND EXISTS(
       SELECT FROM ppw_contracts c WHERE (c.world_id,c.promotion_id,c.person_id)=(p.world_id,p.promotion_id,n.person_id)
        AND c.status='SIGNED' AND clock.index BETWEEN c.start_week_index AND c.expires_week_index)
     ORDER BY slot.position DESC,n.person_id LIMIT 1) END AS spotlight,
    CASE WHEN p.promotion_id=$2 THEN (
     SELECT jsonb_build_object('id',n.person_id,'name',n.name)
     FROM ppw_contracts c JOIN ppw_people n USING(world_id,person_id)
     WHERE c.world_id=p.world_id AND c.promotion_id=p.promotion_id AND c.status='SIGNED'
     AND clock.index BETWEEN c.start_week_index AND c.expires_week_index
     AND c.expires_week_index>=clock.index+6 AND (c.family='EXCLUSIVE' OR c.remaining_dates>0)
     AND n.status='ACTIVE' AND n.career_stage='PROSPECT' AND NOT n.manager_only
     ORDER BY n.popularity DESC NULLS LAST,n.person_id LIMIT 1) END AS prospect,
    CASE WHEN p.promotion_id=$2 THEN (
     SELECT jsonb_build_object('id',draft.draft_id,'name',draft.show_name,'capacity',v.capacity)
     FROM ppw_booking_drafts draft JOIN ppw_venues v USING(world_id,venue_id)
     WHERE draft.world_id=p.world_id AND draft.promotion_id=p.promotion_id AND draft.year=clock.year
     AND draft.week=clock.week AND draft.status IN ('DRAFT','SUBMITTED') AND draft.show_name IS NOT NULL
     ORDER BY draft.booking_class,draft.draft_id LIMIT 1) END AS event
   FROM clock JOIN ppw_promotions p USING(world_id)
   LEFT JOIN ppw_promotion_standings s USING(world_id,promotion_id)
   LEFT JOIN ppw_promotion_controls c ON (c.world_id,c.promotion_id)=(p.world_id,p.promotion_id) AND c.active
   LEFT JOIN ppw_player_profiles profile ON profile.player_id=c.player_id
   LEFT JOIN LATERAL (
    SELECT jsonb_build_object('id',done.show_id,'name',coalesce(draft.show_name,'Weekly wrestling'),
     'tv',e.tv_household_rating,'quality',e.average_match_rating,'crowd',done.crowd_response,
     'week',(done.year-1)*52+done.week-1) AS fact
    FROM ppw_completed_shows done JOIN ppw_world_news_weeks edition USING(world_id,year,week)
    JOIN ppw_booking_drafts draft ON draft.world_id=done.world_id AND draft.draft_id=done.show_id
    LEFT JOIN ppw_show_economics e ON (e.world_id,e.show_id)=(done.world_id,done.show_id)
    WHERE done.world_id=p.world_id AND done.promotion_id=p.promotion_id AND draft.booking_class='REGULAR'
     AND ${weekDateRangeSql("done","greatest(0,clock.index-3)","clock.index-1")}
    ORDER BY done.year DESC,done.week DESC,done.show_id LIMIT 1
   ) recent ON true
   WHERE p.lifecycle='ACTIVE'
   ORDER BY p.promotion_id LIMIT 24
  )
  SELECT clock.index,coalesce((SELECT jsonb_agg(to_jsonb(o)) FROM owners o),'[]') AS authors,
   coalesce((SELECT jsonb_agg(h.fact) FROM (
    SELECT jsonb_build_object('text',press->>'text','category',press->>'category','targetName',press->>'targetName',
     'playedWeek',played_week,'dueWeek',due_week,'outcome',outcome,'promise',press#>>'{promise,label}') AS fact
    FROM ppw_media_plays WHERE world_id=$1 AND promotion_id=$2 AND kind='PRESS'
     AND (played_week>=greatest(-1,clock.index-12) OR outcome IS NULL)
    ORDER BY played_week DESC LIMIT 8) h),'[]') AS history,
   coalesce((SELECT jsonb_agg(r.statement) FROM (
    SELECT s.statement FROM ppw_promoter_statements s
    WHERE s.world_id=$1 AND s.state='PUBLISHED' AND (s.statement->>'targetId'=$2 OR $2 IS NULL)
     AND ${weekDateRangeSql("s","greatest(0,clock.index-4)","greatest(0,clock.index)")}
     AND (s.media_week IS NOT NULL OR (s.year,s.week)<(clock.year,clock.week))
     AND NOT EXISTS(SELECT FROM ppw_promoter_statements reply WHERE reply.world_id=s.world_id
      AND reply.state='PUBLISHED' AND reply.statement->'parent'<>'null'::jsonb
      AND reply.statement#>>'{parent,id}'=s.statement_id)
    ORDER BY s.year DESC,s.week DESC,s.statement_id LIMIT 12) r),'[]') AS replies,
   (EXISTS(SELECT FROM ppw_media_plays m WHERE m.world_id=$1 AND m.promotion_id=$2 AND m.played_week=clock.index)
    OR EXISTS(SELECT FROM ppw_promoter_statements s WHERE s.world_id=$1 AND s.promotion_id=$2
     AND (s.year,s.week)=(clock.year,clock.week) AND s.media_week IS NULL AND s.author_player_id IS NOT NULL
     AND s.state IN ('PENDING','PUBLISHED'))) AS used,
   ARRAY(SELECT DISTINCT promotion_id FROM ppw_media_plays WHERE world_id=$1 AND kind='PRESS'
    AND played_week BETWEEN clock.index-2 AND clock.index) AS "recentAuthors",
   EXISTS(SELECT FROM ppw_media_plays WHERE world_id=$1 AND kind='PRESS'
    AND played_week=clock.index AND press->>'authorTenure' IS NULL) AS "aiPublished",
   coalesce((SELECT jsonb_agg(to_jsonb(pair)) FROM (
    SELECT rival.name,count(*)::int AS interactions,
     greatest(-5,least(5,sum(CASE press.press->>'category' WHEN 'SHOT' THEN -1 WHEN 'BRIDGES' THEN 1 ELSE 0 END)))::int AS score
    FROM ppw_media_plays press
    JOIN ppw_promotions rival ON rival.world_id=press.world_id AND rival.promotion_id=
     CASE WHEN press.promotion_id=$2 THEN press.press->>'targetId' ELSE press.promotion_id END
    WHERE $2 IS NOT NULL AND press.world_id=$1 AND press.kind='PRESS' AND rival.promotion_id<>$2
     AND (press.promotion_id=$2 OR press.press->>'targetId'=$2)
     AND press.played_week BETWEEN clock.index-12 AND clock.index
    GROUP BY rival.promotion_id,rival.name ORDER BY count(*) DESC,rival.promotion_id LIMIT 5
   ) pair),'[]') AS relationships
  FROM clock`,[worldId,promotionId]);
 if(!snapshot)throw Error("Promoter Relations unavailable");
 return snapshot;
}

export function mediaChoices(snapshot:PressSnapshot,owner:PressOwner){
 return snapshot.used?[]:promoterMediaOptions(owner,snapshot.authors,snapshot.index,snapshot.replies,!owner.pendingPromise);
}

export async function recordPromoterMedia(tx:SqlRows,worldId:string,own:PressOwner,option:PressOption,
 target:PressOwner,index:number,text=option.text){
 const week=Math.max(0,index),year=Math.floor(week/52)+1,period=week%52+1;
 const id="media:"+index+":"+own.id;
 const {parent,...choice}=option;
 const receipt:PressReceipt={...choice,text,statementId:id,authorTenure:own.tenure,targetTenure:target.tenure,
  ...(parent&&{parentId:parent.id})};
 const character=approvedPromoterCharacter(own.id,own.name,"AI",!own.ai);
 const source:PromoterTopic={id,year,week:period,promotionId:target.id,promotionName:target.name,
  desk:option.category==="SPECULATION"?"DIRT":"OFFICIAL",title:option.label,summary:option.evidence,showId:null};
 const statement:PromoterStatement={id,year,week:period,threadId:parent?.threadId??id,
  authorType:own.ai?"AI":"HUMAN",ownerId:character?.id??own.ownerId,promotionId:own.id,promotionName:own.name,
  authorName:own.ai?(character?.name??fictionalPromotionOwner(own.id)):own.author,targetId:target.id,targetName:target.name,
  parent:parent?{id:parent.id,text:parent.text,authorName:parent.authorName}:null,source,text,stance:option.label};
 const outcome=option.promise?null:"SUBSTANTIATED";
 const written=await tx.query(`
  WITH receipt AS (
   INSERT INTO ppw_media_plays(world_id,promotion_id,kind,played_week,due_week,press,outcome,effect_week,demand_effect)
   VALUES($1,$2,'PRESS',$3,$4,$5::jsonb,$10::text,CASE WHEN $10::text IS NOT NULL THEN greatest(0,$3) END,
    CASE WHEN $10::text IS NOT NULL THEN 0 END) ON CONFLICT DO NOTHING RETURNING 1
  )
  INSERT INTO ppw_promoter_statements(world_id,statement_id,year,week,promotion_id,author_player_id,state,statement,media_week)
  SELECT $1,$6,$7,$8,$2,$9,'PUBLISHED',$11::jsonb,$3 FROM receipt RETURNING statement_id`,
  [worldId,own.id,index,option.promise?.due??index,JSON.stringify(receipt),id,year,period,
   own.playerId,outcome,JSON.stringify(statement)]);
 if(!written.length)throw Error("Your promotion already used this period’s Media Play");
 return {id,text,year,week:period,playedWeek:index,dueWeek:option.promise?.due??index};
}

const seeded=(...parts:(string|number)[])=>createHash("sha256").update(JSON.stringify(parts)).digest().readUInt32BE(0);
export async function publishAiMediaPlays(tx:SqlRows,worldId:string,seed:string,index:number){
 const snapshot=await readPromoterMedia(tx,worldId,null);
 if(snapshot.index!==index||snapshot.aiPublished)return;
 const eligible=snapshot.authors.filter(p=>p.ai&&!snapshot.recentAuthors.includes(p.id))
  .sort((a,b)=>seeded(seed,index,a.id)-seeded(seed,index,b.id));
 const speakerCount=index<0?2:index%3===1?0:1;
 for(const own of eligible.slice(0,speakerCount)){
  const variation=seeded(seed,index,own.id);
  const opts=promoterMediaOptions(own,snapshot.authors,index,snapshot.replies.filter(r=>r.targetId===own.id),!own.pendingPromise);
  const replies=opts.filter(o=>o.parent);
  const selection=opts.filter(o=>o.category===(["PROMOTE","SHOT","BRIDGES","PROMISE","SPECULATION"] as const)[variation%5]);
  const pool=replies.length&&variation%2===0?replies:selection.length?selection:opts;
  const option=pool[variation%pool.length];
  if(!option)continue;
  const target=snapshot.authors.find(p=>p.id===option.targetId)!;
  const identity=aiPromotionIdentity({riskTolerance:own.risk,matchQualityPreference:own.work,starPreference:own.stars});
  const character=approvedPromoterCharacter(own.id,own.name,"AI",false);
  const topic:PromoterTopic={id:"media:choice",year:1,week:1,promotionId:target.id,promotionName:target.name,
   desk:option.category==="SPECULATION"?"DIRT":"OFFICIAL",title:option.label,summary:option.evidence,showId:null};
  const ownVoice=character?.opinions[variation%character.opinions.length]??
   fallbackPromoterLine(identity,target.name,topic,option.parent??null,variation);
  const text=ownVoice&&!option.promise?option.text+" "+ownVoice:option.text;
  await recordPromoterMedia(tx,worldId,own,option,target,index,text);
 }
}

export async function settlePromoterMediaPromises(tx:SqlRows,worldId:string,year:number,week:number){
 const index=(year-1)*52+week-1;
 return tx.query<{promotion_id:string;played_week:number;outcome:string}>(`
  WITH due AS (
   SELECT m.*,m.press#>>'{promise,metric}' AS metric,m.press->>'targetId' AS rival,
    (m.press->>'authorTenure') IS NOT DISTINCT FROM owner.tenure_id::text AS owner_matches,
    (m.press->>'targetTenure') IS NOT DISTINCT FROM rival.tenure_id::text AS rival_matches
   FROM ppw_media_plays m LEFT JOIN ppw_promotion_controls owner
    ON (owner.world_id,owner.promotion_id)=(m.world_id,m.promotion_id) AND owner.active
   LEFT JOIN ppw_promotion_controls rival ON rival.world_id=m.world_id AND rival.promotion_id=m.press->>'targetId' AND rival.active
   WHERE m.world_id=$1 AND m.kind='PRESS' AND m.outcome IS NULL AND m.due_week=$4
    AND m.played_week BETWEEN $4-6 AND $4

  ), results AS (
   SELECT DISTINCT ON (e.promotion_id) e.promotion_id,e.audience_format,e.tv_household_rating,e.average_match_rating
   FROM ppw_show_economics e JOIN ppw_completed_shows done USING(world_id,show_id,promotion_id,year,week)
   JOIN ppw_booking_drafts draft ON draft.world_id=e.world_id AND draft.draft_id=e.show_id
   WHERE e.world_id=$1 AND e.year=$2 AND e.week=$3 AND draft.booking_class='REGULAR' AND draft.status='SUBMITTED'
   ORDER BY e.promotion_id,e.show_id
  ), judged AS (
   SELECT DISTINCT ON(m.promotion_id,m.played_week) m.promotion_id,m.played_week,CASE
    WHEN NOT m.owner_matches OR NOT m.rival_matches THEN 'VOID'
    WHEN m.metric='SELLOUT' THEN CASE WHEN event.attendance>0 AND event.attendance>=greatest((m.press#>>'{promise,capacity}')::integer,venue.capacity) THEN 'DELIVERED' ELSE 'MISSED' END
    WHEN m.metric='STAR' THEN CASE WHEN EXISTS (
     SELECT FROM ppw_completed_shows complete
     JOIN ppw_completed_match_report_facts fact USING(world_id,show_id)
     JOIN ppw_card_slots slot ON (slot.world_id,slot.draft_id,slot.slot_id)=(fact.world_id,fact.show_id,fact.match_id)
     WHERE complete.world_id=m.world_id AND complete.promotion_id=m.promotion_id
      AND ${weekDateRangeSql("complete","m.played_week","m.due_week")}
      AND fact.rating_stars>=4 AND slot.payload->'participants' @>
       jsonb_build_array(jsonb_build_object('personId',m.press#>>'{promise,personId}'))
      AND NOT EXISTS(SELECT FROM ppw_card_slots later WHERE later.world_id=slot.world_id
       AND later.draft_id=slot.draft_id AND later.kind='MATCH' AND later.position>slot.position)
     ) THEN 'DELIVERED' ELSE 'MISSED' END
    WHEN other.promotion_id IS NULL OR (m.metric='TV' AND (other.audience_format<>'TV' OR other.tv_household_rating IS NULL)) THEN 'VOID'
    WHEN own.promotion_id IS NULL THEN 'MISSED'
    WHEN m.metric='TV' THEN CASE WHEN own.audience_format='TV' AND own.tv_household_rating>other.tv_household_rating
     THEN 'DELIVERED' ELSE 'MISSED' END
    WHEN m.metric='QUALITY' THEN CASE WHEN own.audience_format<>other.audience_format OR other.average_match_rating IS NULL THEN 'VOID'
     WHEN own.average_match_rating>other.average_match_rating THEN 'DELIVERED' ELSE 'MISSED' END
    WHEN m.metric='STANDING' THEN CASE WHEN standing.prestige>other_standing.prestige THEN 'DELIVERED' ELSE 'MISSED' END
    ELSE 'VOID' END AS outcome
   FROM due m LEFT JOIN results own ON own.promotion_id=m.promotion_id
   LEFT JOIN results other ON other.promotion_id=m.rival
   LEFT JOIN ppw_promotion_standings standing ON (standing.world_id,standing.promotion_id)=(m.world_id,m.promotion_id)
   LEFT JOIN ppw_promotion_standings other_standing ON (other_standing.world_id,other_standing.promotion_id)=(m.world_id,m.rival)
   LEFT JOIN ppw_show_economics event ON (event.world_id,event.show_id,event.promotion_id)=(m.world_id,m.press#>>'{promise,showId}',m.promotion_id)
    AND (event.year,event.week)=($2,$3)
   LEFT JOIN ppw_booking_drafts draft ON (draft.world_id,draft.draft_id)=(event.world_id,event.show_id)
   LEFT JOIN ppw_venues venue ON (venue.world_id,venue.venue_id)=(draft.world_id,draft.venue_id)
   ORDER BY m.promotion_id,m.played_week
  )
  , stamped AS (
   UPDATE ppw_media_plays play SET outcome=j.outcome,effect_week=$4+1,
    demand_effect=CASE j.outcome WHEN 'DELIVERED' THEN 1 WHEN 'MISSED' THEN -1 ELSE 0 END
   FROM judged j WHERE play.world_id=$1 AND (play.promotion_id,play.played_week)=(j.promotion_id,j.played_week)
    AND play.outcome IS NULL RETURNING play.promotion_id,play.played_week,play.outcome,play.press
  ), published AS (
   INSERT INTO ppw_world_news_items(world_id,year,week,story_key,desk,certainty,
    promotion_id,promotion_name,show_id,title,summary,source_kind)
   SELECT $1,$2,$3,'media:promise:'||m.promotion_id||':'||m.played_week,'OFFICIAL','CONFIRMED',
    m.promotion_id,p.name,NULL,
    p.name||CASE m.outcome WHEN 'DELIVERED' THEN ' backs up its public promise'
     WHEN 'MISSED' THEN ' misses its public promise' ELSE ' sees its promise ruled void' END,
    left((m.press#>>'{promise,label}')||CASE m.outcome WHEN 'DELIVERED' THEN ' The certified record met the promise.'
     WHEN 'MISSED' THEN ' The certified record fell short.' ELSE ' There was no eligible comparison.' END,600),'EVENT'
   FROM stamped m JOIN ppw_promotions p ON (p.world_id,p.promotion_id)=($1,m.promotion_id)
   WHERE EXISTS(SELECT FROM ppw_world_news_weeks edition WHERE (edition.world_id,edition.year,edition.week)=($1,$2,$3))
   ON CONFLICT DO NOTHING
  )
  SELECT promotion_id,played_week,outcome FROM stamped
 `,[worldId,year,week,index]);
}
