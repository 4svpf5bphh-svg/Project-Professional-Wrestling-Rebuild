import {randomUUID} from "node:crypto";
import {FORFEITS,isForfeit,type Forfeit} from "../domain/rival-night.js";
import {CHALLENGE_LABELS,isChallengeMetric,ratingsChallengePreview,type ChallengeMetric} from "../domain/ratings-challenge.js";
import {withSqlClient} from "./postgres.js";
import type {TransactionPool} from "./transaction.js";
import {applyWorldCommand} from "./world-commands.js";
import type {SqlRows} from "./world-operations.js";
import type {WorldNewsStory} from "./world-news.js";

type Scope={worldId:string;promotionId:string;playerId:string};
type ChallengeAction=
 |{kind:"INVITE";opponentId:string;metric:ChallengeMetric;preview:string;forfeit?:Forfeit|null}
 |{kind:"ACCEPT"|"DECLINE";challengeId:string;preview:string};
type ChallengeRow={
 id:string;challengerId:string;challenger:string;opponentId:string;opponent:string;
 metric:ChallengeMetric;preview:string;startWeek:number;endWeek:number;
 status:"INVITED"|"ACTIVE"|"DECLINED"|"EXPIRED"|"SETTLED"|"VOID";
 forfeit:Forfeit|null;
 challengerCount:number|null;opponentCount:number|null;challengerAverage:number|null;opponentAverage:number|null;
};
const partyJoins=`
 JOIN ppw_promotions a ON (a.world_id,a.promotion_id)=(c.world_id,c.challenger_id)
 JOIN ppw_promotions b ON (b.world_id,b.promotion_id)=(c.world_id,c.opponent_id)`;
const forClient=`c.challenge_id AS id,a.promotion_id AS "challengerId",a.name AS challenger,
 b.promotion_id AS "opponentId",b.name AS opponent,c.metric,c.preview,c.forfeit,c.start_week AS "startWeek",
 c.end_week AS "endWeek",c.status,c.challenger_count AS "challengerCount",c.opponent_count AS "opponentCount",
 c.challenger_average::float8 AS "challengerAverage",c.opponent_average::float8 AS "opponentAverage"`;

const readParties=(tx:SqlRows,scope:Scope)=>tx.query<{
 promotionId:string;name:string;worldRevision:number;year:number;week:number;canEdit:boolean;preparing:boolean;
 eligible:{id:string;name:string}[];
}>(`
 SELECT p.promotion_id AS "promotionId",p.name,w.revision::float8 AS "worldRevision",w.year,w.week,
  (w.phase='OPEN' AND w.preparation_week IS NULL AND w.next_lock_at>clock_timestamp()) AS "canEdit",
  w.preparation_week IS NOT NULL AS preparing,
  coalesce((
   SELECT jsonb_agg(jsonb_build_object('id',r.promotion_id,'name',r.name) ORDER BY r.name,r.promotion_id)
   FROM ppw_promotions r JOIN ppw_promotion_controls owner ON
    (owner.world_id,owner.promotion_id)=(r.world_id,r.promotion_id) AND owner.active
   JOIN ppw_memberships member ON (member.world_id,member.player_id)=(owner.world_id,owner.player_id)
    AND member.status='ACTIVE'
   WHERE r.world_id=w.world_id AND r.lifecycle='ACTIVE' AND r.promotion_id<>p.promotion_id
    AND owner.player_id<>c.player_id
  ),'[]'::jsonb) AS eligible
 FROM ppw_worlds w JOIN ppw_promotions p ON p.world_id=w.world_id AND p.promotion_id=$2 AND p.lifecycle='ACTIVE'
 JOIN ppw_promotion_controls c ON (c.world_id,c.promotion_id)=(p.world_id,p.promotion_id) AND c.active AND c.player_id=$3
 JOIN ppw_memberships member ON (member.world_id,member.player_id)=(c.world_id,c.player_id) AND member.status='ACTIVE'
 WHERE w.world_id=$1`,[scope.worldId,scope.promotionId,scope.playerId]);

export async function readRatingsChallenges(pool:TransactionPool,scope:Scope){
 return withSqlClient(pool,async tx=>{
  const [owner]=await readParties(tx,scope);
  if(!owner)throw Error("Ratings War access denied");
  const rows=await tx.query<ChallengeRow>(`
   SELECT ${forClient} FROM ppw_ratings_challenges c ${partyJoins}
   JOIN ppw_worlds w ON w.world_id=c.world_id
   WHERE c.world_id=$1 AND (c.status='ACTIVE'
    OR (c.status IN ('SETTLED','VOID') AND c.closed_week<(w.year-1)*52+w.week-1
     AND (w.phase<>'UPDATING' OR c.closed_week<(w.year-1)*52+w.week-2))
    OR (c.status IN ('INVITED','DECLINED','EXPIRED')
     AND (c.challenger_player_id=$3 AND c.challenger_id=$2 OR c.opponent_player_id=$3 AND c.opponent_id=$2)))
   ORDER BY (c.status IN ('ACTIVE','INVITED')) DESC,c.invited_week DESC,c.challenge_id LIMIT 24`,
   [scope.worldId,scope.promotionId,scope.playerId]);
  return {...owner,rows};
 });
}

export async function changeRatingsChallenge(pool:TransactionPool,scope:Scope,input:{
 requestId:string;expectedRevision:number;action:unknown;
}){
 const action=input.action as ChallengeAction|null;
 const id=(x:unknown):x is string=>typeof x==="string"&&x.length>0&&x.length<=200;
 if(!action||typeof action.preview!=="string"||action.preview.length>900||
  (action.kind==="INVITE"?(!id(action.opponentId)||!isChallengeMetric(action.metric)||
   action.forfeit!=null&&!isForfeit(action.forfeit)):
   !["ACCEPT","DECLINE"].includes(action.kind)||!id(action.challengeId)))
  throw Error("Invalid Ratings War challenge");
 return applyWorldCommand(pool,{...scope,requestId:input.requestId,expectedRevision:input.expectedRevision,
  requiresOpenWeek:true,commandType:"CHANGE_RATINGS_CHALLENGE",
  execute:async tx=>{
   const [owner]=await readParties(tx,scope);
   if(!owner?.canEdit)throw Error("Ratings War challenges require your active promotion");
   const index=(owner.year-1)*52+owner.week-1;
   if(action.kind==="INVITE"){
    const opponent=owner.eligible.find(p=>p.id===action.opponentId);
    if(!opponent)throw Error("Choose another human-managed promotion");
    const text=ratingsChallengePreview(owner.name,opponent.name,action.metric,index,action.forfeit??null);
    if(action.preview!==text)throw Error("The challenge preview changed");
    const [added]=await tx.query<{id:string}>(`
     INSERT INTO ppw_ratings_challenges(world_id,challenge_id,challenger_id,opponent_id,
      challenger_player_id,opponent_player_id,metric,preview,invited_week,start_week,end_week,status,forfeit)
     SELECT $1,$7,$2,$4,$3,target.player_id,$5,$6,$8,$8+2,$8+5,'INVITED',$9
     FROM ppw_promotion_controls target
     WHERE target.world_id=$1 AND target.promotion_id=$4 AND target.active
      AND NOT EXISTS(SELECT FROM ppw_ratings_challenges c WHERE c.world_id=$1
       AND (c.challenger_id IN ($2,$4) OR c.opponent_id IN ($2,$4))
       AND (c.status IN ('INVITED','ACTIVE') OR c.closed_week>=$8-4))
     RETURNING challenge_id AS id`,[scope.worldId,scope.promotionId,scope.playerId,
      opponent.id,action.metric,text,randomUUID(),index,action.forfeit??null]);
    if(!added)throw Error("A promotion already has a challenge or is in its four-week cooldown");
    return {id:added.id,status:"INVITED"};
   }
   const [changed]=await tx.query<{id:string;status:string}>(`
    UPDATE ppw_ratings_challenges c SET status=$6,closed_week=CASE WHEN $6='DECLINED' THEN $7::integer END
    WHERE c.world_id=$1 AND c.opponent_id=$2 AND c.opponent_player_id=$3 AND c.challenge_id=$4
     AND c.preview=$5 AND c.status='INVITED' AND c.start_week>$7
     AND EXISTS(SELECT FROM ppw_promotion_controls challenger
      JOIN ppw_memberships membership ON (membership.world_id,membership.player_id)=(challenger.world_id,challenger.player_id)
       AND membership.status='ACTIVE'
      WHERE challenger.world_id=c.world_id AND challenger.promotion_id=c.challenger_id
       AND challenger.player_id=c.challenger_player_id AND challenger.active)
    RETURNING challenge_id AS id,status`,[scope.worldId,scope.promotionId,scope.playerId,
     action.challengeId,action.preview,action.kind==="ACCEPT"?"ACTIVE":"DECLINED",index]);
   if(!changed)throw Error("This invitation or its exact preview is no longer available");
   return changed;
  },
 });
}

/** Called once by existing certified World publication. It cannot close a
 * challenge ahead of the final certified week or post more than one story. */
export async function settleRatingsChallenges(tx:SqlRows,worldId:string,index:number):Promise<WorldNewsStory[]>{
 const rows=await tx.query<ChallengeRow>(`
  WITH due AS MATERIALIZED (
   SELECT c.* FROM ppw_ratings_challenges c WHERE c.world_id=$1
    AND ((c.status='ACTIVE' AND c.end_week=$2) OR (c.status='INVITED' AND c.start_week=$2+1))
  ), scores AS (
   SELECT c.challenge_id,count(obs.score) FILTER(WHERE obs.promotion_id=c.challenger_id)::integer AS a_count,
    count(obs.score) FILTER(WHERE obs.promotion_id=c.opponent_id)::integer AS b_count,
    avg(obs.score) FILTER(WHERE obs.promotion_id=c.challenger_id) AS a_average,
    avg(obs.score) FILTER(WHERE obs.promotion_id=c.opponent_id) AS b_average
   FROM due c LEFT JOIN LATERAL (
    SELECT show.promotion_id,
     CASE c.metric WHEN 'TV' THEN CASE WHEN econ.audience_format='TV' THEN econ.tv_household_rating END
      WHEN 'CROWD' THEN show.crowd_response ELSE econ.attendance END AS score
    FROM ppw_completed_shows show
    JOIN ppw_week_resolution_seals seal USING(world_id,year,week)
    JOIN ppw_show_economics econ ON (econ.world_id,econ.show_id)=(show.world_id,show.show_id)
    JOIN ppw_booking_drafts draft ON (draft.world_id,draft.draft_id)=(show.world_id,show.show_id)
      AND draft.booking_class='REGULAR'
    WHERE c.status='ACTIVE' AND show.world_id=$1 AND show.promotion_id IN (c.challenger_id,c.opponent_id)
     AND (show.year,show.week) BETWEEN (c.start_week/52+1,c.start_week%52+1) AND (c.end_week/52+1,c.end_week%52+1)
   ) obs ON true GROUP BY c.challenge_id
  ), closed AS (
   UPDATE ppw_ratings_challenges c SET status=CASE WHEN c.status='INVITED' THEN 'EXPIRED'
     WHEN s.a_count<2 OR s.b_count<2 THEN 'VOID' ELSE 'SETTLED' END,
    closed_week=$2,challenger_count=s.a_count,opponent_count=s.b_count,
    challenger_average=round(s.a_average::numeric,2),opponent_average=round(s.b_average::numeric,2)
   FROM scores s WHERE c.world_id=$1 AND c.challenge_id=s.challenge_id
   RETURNING c.*
  )
  SELECT ${forClient} FROM closed c ${partyJoins} WHERE c.status IN ('SETTLED','VOID')`,[worldId,index]);
 return rows.map(row=>{
  const title=row.status==="VOID"?"Ratings War challenge ends without enough shows":
   row.challengerAverage===row.opponentAverage?"Ratings War challenge ends in a tie":
    (row.challengerAverage!>row.opponentAverage!?row.challenger:row.opponent)+" wins the Ratings War challenge";
  const format=(score:number|null,count:number|null)=>String(score??"—")+" across "+count+" certified shows";
  return {key:"ratings-challenge:"+row.id,desk:"OFFICIAL",certainty:"CONFIRMED",sourceKind:"EVENT",
   promotionId:row.challengerId,promotionName:row.challenger,showId:"",title,
   summary:CHALLENGE_LABELS[row.metric]+" · "+row.challenger+" "+format(row.challengerAverage,row.challengerCount)+
    " · "+row.opponent+" "+format(row.opponentAverage,row.opponentCount)+
    (row.forfeit&&row.status==="SETTLED"&&row.challengerAverage!==row.opponentAverage?" · "+FORFEITS[row.forfeit].clause:"")};
 });
}
