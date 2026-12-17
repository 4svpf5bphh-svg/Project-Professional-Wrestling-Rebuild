import {humanCalendarOffWeekSql} from "./premium-only-week.js";
import {unsuspendedSql} from "./world-access-authorization.js";
import type {SqlRows} from "./world-operations.js";

type RecruitmentWin={offer:string;winner:string;rival:string};
export async function recordContestedRecruitment(tx:SqlRows,worldId:string,index:number,wins:RecruitmentWin[]){
 if(!wins.length)return;
 await tx.query(`
  INSERT INTO ppw_multiplayer_recruitment_wins(world_id,winner_id,winner_tenure,rival_id,rival_tenure,offer_id,week_index)
  SELECT $1,w.promotion_id,w.tenure_id,r.promotion_id,r.tenure_id,x.offer,$2
  FROM jsonb_to_recordset($3::jsonb) AS x(offer text,winner text,rival text)
  JOIN ppw_promotion_controls w ON w.world_id=$1 AND w.promotion_id=x.winner AND w.active
  JOIN ppw_promotion_controls r ON r.world_id=$1 AND r.promotion_id=x.rival AND r.active AND r.player_id<>w.player_id
  JOIN ppw_memberships wm ON (wm.world_id,wm.player_id)=(w.world_id,w.player_id) AND wm.status='ACTIVE'
  JOIN ppw_memberships rm ON (rm.world_id,rm.player_id)=(r.world_id,r.player_id) AND rm.status='ACTIVE'
  WHERE ${unsuspendedSql("w.world_id","w.player_id")} AND ${unsuspendedSql("r.world_id","r.player_id")}
  ON CONFLICT DO NOTHING`,[worldId,index,JSON.stringify(wins)]);
}

export async function settleMultiplayerRivalry(tx:SqlRows,worldId:string,year:number,week:number){
 const index=(year-1)*52+week-1;
 return tx.query(`
  WITH active AS MATERIALIZED (
   SELECT p.promotion_id,c.player_id,c.tenure_id,c.public_owner_id,p.tier,s.prestige,
    ${humanCalendarOffWeekSql()} AS scheduled_off,
    f.player_id=c.player_id AND f.tenure_id=c.tenure_id AS original_founder
   FROM ppw_promotions p JOIN ppw_promotion_controls c USING(world_id,promotion_id)
   JOIN ppw_memberships m ON (m.world_id,m.player_id)=(c.world_id,c.player_id) AND m.status='ACTIVE'
   LEFT JOIN ppw_promotion_standings s ON (s.world_id,s.promotion_id)=(p.world_id,p.promotion_id)
   LEFT JOIN ppw_founding_promotions f ON (f.world_id,f.promotion_id)=(p.world_id,p.promotion_id)
   WHERE p.world_id=$1 AND p.lifecycle='ACTIVE' AND c.active AND ${unsuspendedSql("c.world_id","c.player_id")}
   ORDER BY p.promotion_id LIMIT 5
  ), shows AS (
   SELECT done.promotion_id,d.booking_class,done.show_id,done.crowd_response,
    e.attendance,e.audience_format,e.tv_household_rating,e.average_match_rating,
    row_number() OVER(PARTITION BY done.promotion_id,d.booking_class ORDER BY done.show_id) AS ordinal
   FROM ppw_completed_shows done JOIN active a USING(promotion_id)
   JOIN ppw_booking_drafts d ON (d.world_id,d.draft_id)=(done.world_id,done.show_id) AND d.status='SUBMITTED'
   JOIN ppw_show_economics e ON (e.world_id,e.show_id)=(done.world_id,done.show_id)
   WHERE done.world_id=$1 AND done.year=$2 AND done.week=$3
  ), contenders AS (
   SELECT a.*,regular.show_id AS regular,regular.audience_format AS format,regular.crowd_response AS crowd,
    regular.tv_household_rating AS tv,regular.average_match_rating AS quality,
    CASE WHEN premium.audience_format='PPV' AND premium.attendance>0 THEN premium.attendance END AS premium
   FROM active a LEFT JOIN shows regular ON regular.promotion_id=a.promotion_id AND regular.booking_class='REGULAR' AND regular.ordinal=1
   LEFT JOIN shows premium ON premium.promotion_id=a.promotion_id AND premium.booking_class='PREMIUM' AND premium.ordinal=1
  ), recorded AS (
   INSERT INTO ppw_multiplayer_rivalry_records(world_id,promotion_id,tenure_id,rival_id,rival_tenure_id,
    week_index,tv,crowd,quality,premium,standing,season_eligible,independent_leader)
   SELECT $1,a.promotion_id,a.tenure_id,b.promotion_id,b.tenure_id,$4,
    CASE WHEN a.format='TV' AND b.format='TV' THEN sign(a.tv-b.tv) END,
    CASE WHEN a.format IS NOT DISTINCT FROM b.format THEN sign(a.crowd-b.crowd) END,
    CASE WHEN a.format IS NOT DISTINCT FROM b.format THEN sign(a.quality-b.quality) END,
    sign(a.premium-b.premium),
    CASE WHEN a.regular IS NOT NULL AND b.regular IS NOT NULL THEN sign(a.prestige-b.prestige) END,
    coalesce((a.regular IS NOT NULL OR a.scheduled_off) AND (b.regular IS NOT NULL OR b.scheduled_off),false),
    coalesce(a.tier='INDEPENDENT' AND b.tier='INDEPENDENT' AND a.regular IS NOT NULL AND b.regular IS NOT NULL
     AND a.prestige>b.prestige AND NOT EXISTS(SELECT FROM contenders third
      WHERE third.promotion_id<>a.promotion_id AND third.tier='INDEPENDENT' AND third.regular IS NOT NULL
       AND third.prestige>=a.prestige),false)
   FROM contenders a CROSS JOIN contenders b WHERE a.player_id<>b.player_id
   ON CONFLICT DO NOTHING RETURNING *
  ), totals AS (
   INSERT INTO ppw_multiplayer_ratings_totals AS existing(world_id,promotion_id,tenure_id,rival_id,rival_tenure_id,
    wins,losses,draws,streak,last_week,quality_wins)
   SELECT world_id,promotion_id,tenure_id,rival_id,rival_tenure_id,
    coalesce((tv=1)::integer,0),coalesce((tv=-1)::integer,0),coalesce((tv=0)::integer,0),coalesce(tv,0),
    CASE WHEN tv IS NOT NULL THEN week_index END,coalesce((quality=1)::integer,0)
   FROM recorded WHERE tv IS NOT NULL OR quality=1
   ON CONFLICT(world_id,promotion_id,tenure_id,rival_id,rival_tenure_id) DO UPDATE SET
    wins=existing.wins+excluded.wins,losses=existing.losses+excluded.losses,draws=existing.draws+excluded.draws,
    streak=CASE WHEN excluded.last_week IS NULL THEN existing.streak
     WHEN sign(existing.streak)=excluded.streak THEN existing.streak+excluded.streak ELSE excluded.streak END,
    last_week=coalesce(excluded.last_week,existing.last_week),quality_wins=existing.quality_wins+excluded.quality_wins
   RETURNING *
  ), independent AS (
   INSERT INTO ppw_multiplayer_independent_progress AS progress(world_id,player_id,tenure_id,eligible_weeks)
   SELECT DISTINCT $1,a.player_id,a.tenure_id,1 FROM recorded r JOIN active a USING(promotion_id,tenure_id)
   WHERE r.independent_leader
   ON CONFLICT(world_id,player_id,tenure_id) DO UPDATE SET eligible_weeks=least(13,progress.eligible_weeks+1)
   RETURNING player_id,tenure_id,eligible_weeks
  ), form AS (
   SELECT old.* FROM ppw_multiplayer_rivalry_records old JOIN active a USING(promotion_id,tenure_id)
   JOIN active b ON (b.promotion_id,b.tenure_id)=(old.rival_id,old.rival_tenure_id)
   WHERE old.world_id=$1 AND old.week_index BETWEEN greatest(0,$4-51) AND $4-1
   UNION ALL SELECT * FROM recorded
  ), current_form AS (
   SELECT a.*,
    total.streak,
    ARRAY(SELECT prior.standing FROM ppw_multiplayer_rivalry_records prior WHERE
     (prior.world_id,prior.promotion_id,prior.tenure_id,prior.rival_id,prior.rival_tenure_id)=
     (a.world_id,a.promotion_id,a.tenure_id,a.rival_id,a.rival_tenure_id)
     AND prior.standing IS NOT NULL AND prior.week_index<$4 ORDER BY prior.week_index DESC LIMIT 13) AS trailing,
    (SELECT count(*) FROM form f WHERE (f.promotion_id,f.rival_id)=(a.promotion_id,a.rival_id)
     AND f.season_eligible AND f.week_index BETWEEN ($2-1)*52 AND $4) AS weeks_certified,
    total.quality_wins
   FROM recorded a LEFT JOIN totals total USING(world_id,promotion_id,tenure_id,rival_id,rival_tenure_id)
  ), verdicts AS (
   SELECT a.player_id,key FROM current_form f JOIN active a USING(promotion_id,tenure_id)
   JOIN active b ON (b.promotion_id,b.tenure_id)=(f.rival_id,f.rival_tenure_id)
   CROSS JOIN LATERAL (VALUES
    ('FIRST_SHOT', EXISTS(SELECT FROM ppw_multiplayer_recruitment_wins win
     WHERE win.world_id=$1 AND win.winner_id=f.promotion_id AND win.winner_tenure=f.tenure_id
     AND win.rival_id=f.rival_id AND win.rival_tenure=f.rival_tenure_id AND win.week_index<=$4)
     AND (f.standing IS NOT NULL OR f.premium IS NOT NULL)),
    ('RATINGS_WAR',f.tv=1),
    ('PEOPLES_CHOICE',f.crowd=1),
    ('HOTTER_THAN_YOU',f.streak>=4),
    ('BOX_OFFICE_BATTLE',f.premium=1),
    ('ANYTHING_YOU_CAN_DO',f.quality_wins>=5),
    ('KING_OF_THE_INDIES',EXISTS(SELECT FROM independent i WHERE (i.player_id,i.tenure_id)=(a.player_id,a.tenure_id)
     AND i.eligible_weeks>=13)),
    ('BRAGGING_RIGHTS',$3=52 AND f.weeks_certified=52 AND a.prestige>b.prestige),
    ('THE_COMEBACK',f.standing=1 AND f.trailing=array_fill(-1::smallint,ARRAY[13])),
    ('CONQUER_THE_WORLD',$3=52 AND f.weeks_certified=52 AND a.original_founder AND b.original_founder
     AND a.tier='GLOBAL' AND b.tier<>'GLOBAL' AND EXISTS(SELECT FROM ppw_ledger_events e
      WHERE e.world_id=$1 AND e.year=$2 AND e.week=$3 AND e.event_type='PROMOTION_TIER_CHANGED'
       AND e.payload->>'promotionId'=a.promotion_id AND e.payload->>'toTier'='GLOBAL')
     AND NOT EXISTS(SELECT FROM ppw_ledger_events e
      WHERE e.world_id=$1 AND e.year<=$2 AND e.event_type='PROMOTION_TIER_CHANGED'
       AND e.payload->>'promotionId'=b.promotion_id AND e.payload->>'toTier'='GLOBAL')),
    ('WAR_OF_WORDS',EXISTS(SELECT FROM ppw_promoter_statements reply
     JOIN ppw_promoter_statements parent ON (parent.world_id,parent.statement_id)=
      (reply.world_id,reply.statement#>>'{parent,id}')
     WHERE reply.world_id=$1 AND reply.promotion_id=a.promotion_id AND parent.promotion_id=b.promotion_id
      AND (reply.year,reply.week)=($2,$3) AND reply.state='PUBLISHED' AND parent.state='PUBLISHED'
      AND reply.statement->>'ownerId'=a.public_owner_id::text AND parent.statement->>'ownerId'=b.public_owner_id::text)),
    ('BACK_IT_UP',EXISTS(SELECT FROM ppw_media_plays press WHERE press.world_id=$1 AND press.kind='PRESS'
     AND press.promotion_id=a.promotion_id AND press.press->>'targetId'=b.promotion_id
     AND press.press->>'authorTenure'=a.tenure_id::text AND press.press->>'targetTenure'=b.tenure_id::text
     AND press.outcome='DELIVERED' AND press.due_week=$4 AND press.press#>>'{promise,metric}' IN ('TV','QUALITY','STANDING'))),
    ('PUBLIC_ENEMY',EXISTS(SELECT FROM ppw_media_plays press WHERE press.world_id=$1 AND press.kind='PRESS'
     AND press.promotion_id=a.promotion_id AND press.press->>'targetId'=b.promotion_id
     AND press.press->>'authorTenure'=a.tenure_id::text AND press.press->>'targetTenure'=b.tenure_id::text
     AND press.played_week BETWEEN greatest(0,$4-12) AND $4 AND press.press->>'category'='SHOT'
     AND EXISTS(SELECT FROM ppw_media_plays reply WHERE reply.world_id=$1 AND reply.kind='PRESS'
      AND reply.promotion_id=b.promotion_id AND reply.press->>'targetId'=a.promotion_id
      AND reply.press->>'authorTenure'=b.tenure_id::text AND reply.press->>'targetTenure'=a.tenure_id::text
      AND reply.played_week BETWEEN greatest(0,$4-12) AND $4)
     GROUP BY press.promotion_id HAVING count(DISTINCT split_part(press.press->>'id',':',1))>=3 AND max(press.played_week)-min(press.played_week)>=6)),
    ('SILENCED_THE_CRITICS',f.crowd=1 AND EXISTS(SELECT FROM ppw_media_plays press
     WHERE press.world_id=$1 AND press.kind='PRESS' AND press.promotion_id=b.promotion_id
      AND press.press->>'targetId'=a.promotion_id AND press.press->>'authorTenure'=b.tenure_id::text
      AND press.press->>'targetTenure'=a.tenure_id::text AND press.press->>'factual'='true'
      AND press.played_week BETWEEN greatest(0,$4-4) AND $4))
   ) awards(key,earned)
   WHERE awards.earned
  )
  INSERT INTO ppw_multiplayer_rivalry_trophies(world_id,player_id,trophy_key,earned_week_index)
  SELECT DISTINCT $1,player_id,key,$4 FROM verdicts ON CONFLICT DO NOTHING RETURNING trophy_key
 `,[worldId,year,week,index]);
}

export const rivalryTrophySql=(world:string,player:string)=>`
 (SELECT jsonb_object_agg(t.trophy_key,1) FROM ppw_multiplayer_rivalry_trophies t
  WHERE t.world_id=${world} AND t.player_id=${player})`;

export type HumanRatingsRivalry={
 name:string;wins:number;losses:number;draws:number;streak:number;lastWeek:number|null;
};

export const humanRatingsRivalrySql=(world:string,promotion:string,player:string)=>`
 SELECT jsonb_agg(to_jsonb(record) ORDER BY record.name) FROM (
  SELECT rival.name,coalesce(r.wins,0) AS wins,coalesce(r.losses,0) AS losses,coalesce(r.draws,0) AS draws,
   r.last_week AS "lastWeek",coalesce(r.streak,0) AS streak
  FROM ppw_promotion_controls own JOIN ppw_promotion_controls other ON other.world_id=own.world_id
   AND other.active AND other.player_id<>own.player_id
  JOIN ppw_promotions rival ON (rival.world_id,rival.promotion_id)=(other.world_id,other.promotion_id)
  LEFT JOIN ppw_multiplayer_ratings_totals r ON
   (r.world_id,r.promotion_id,r.tenure_id,r.rival_id,r.rival_tenure_id)=
    (own.world_id,own.promotion_id,own.tenure_id,other.promotion_id,other.tenure_id)
  WHERE own.world_id=${world} AND own.promotion_id=${promotion} AND own.player_id=${player} AND own.active
   AND rival.lifecycle='ACTIVE'
  ORDER BY rival.name LIMIT 4
 ) record`;
