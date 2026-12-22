import {RETURN_ABSENCE_WEEKS,RETURN_LIFT,settleDarkMatch,type DarkMatchKind,type DarkMatchWrestler} from "../domain/dark-match.js";
import {strongestWant} from "../domain/contract-talk.js";
import {withSqlClient} from "./postgres.js";
import {onRoadSql} from "./backstage-incident-availability.js";
import {blockedSql,ownTalentSql} from "./territory-war.js";
import type {TransactionPool} from "./transaction.js";
import {applyWorldCommand} from "./world-commands.js";
import type {SqlRows} from "./world-operations.js";

type Scope={worldId:string;promotionId:string;playerId:string};
export interface DarkMatchPerson{personId:string;name:string;division:string|null;popularity:number|null}
export interface DarkMatchView{
 worldRevision:number;canAct:boolean;
 plan:{kind:DarkMatchKind;featured:DarkMatchPerson;opponent:DarkMatchPerson;winnerId:string}|null;
 /** How your last one went. Only you ever read it. */
 last:DarkMatchResult|null;
 /** Your own wrestlers with nothing on this week's cards. */
 roster:DarkMatchPerson[];
 /** Wrestlers nobody has signed. */
 unsigned:DarkMatchPerson[];
}
const resultJson=`jsonb_build_object('kind',dark.kind,'status',dark.status,'featured',f.name,'opponent',o.name,'crowd',dark.crowd,'report',dark.report)`;
const resultFrom=`ppw_dark_matches dark JOIN ppw_people f ON (f.world_id,f.person_id)=(dark.world_id,dark.featured_id)
 JOIN ppw_people o ON (o.world_id,o.person_id)=(dark.world_id,dark.opponent_id)`;
const index="((w.year-1)*52+w.week-1)";
/** Your show, this week, still open for changes. */
const showSql=`FROM ppw_worlds w
 JOIN ppw_promotion_controls c ON c.world_id=w.world_id AND c.promotion_id=$2 AND c.player_id=$3 AND c.active
 JOIN ppw_memberships m ON (m.world_id,m.player_id)=(c.world_id,c.player_id) AND m.status='ACTIVE'
 JOIN ppw_booking_drafts d ON d.world_id=w.world_id AND d.draft_id=$4 AND d.promotion_id=c.promotion_id
 WHERE w.world_id=$1`;
const thisWeekSql="(w.preparation_week IS NULL AND (d.year,d.week)=(w.year,w.week) AND d.status IN ('DRAFT','SUBMITTED'))";
/** Already on one of this promotion's cards for the week, in any part. */
const bookedSql=(person:string)=>`EXISTS(SELECT FROM ppw_booking_drafts card
 JOIN ppw_card_slots slot ON (slot.world_id,slot.draft_id)=(card.world_id,card.draft_id)
 WHERE card.world_id=${person}.world_id AND card.promotion_id=$2 AND (card.year,card.week)=(w.year,w.week)
  AND card.status IN ('DRAFT','SUBMITTED') AND position(to_jsonb(${person}.person_id)::text IN slot.payload::text)>0)`;
const otherDarkSql=(person:string)=>`EXISTS(SELECT FROM ppw_dark_matches dark WHERE dark.world_id=${person}.world_id
 AND dark.week_index=${index} AND dark.status='PLANNED' AND dark.show_id<>d.draft_id AND ${person}.person_id IN (dark.featured_id,dark.opponent_id))`;
const freeSql=(person:string)=>`NOT EXISTS(SELECT FROM ppw_contracts deal WHERE deal.world_id=${person}.world_id
 AND deal.person_id=${person}.person_id AND deal.status='SIGNED' AND deal.expires_week_index>=${index})`;
const wrestles=(person:string)=>`${person}.status='ACTIVE' AND NOT ${person}.manager_only`;
const personJson=(person:string)=>`jsonb_build_object('personId',${person}.person_id,'name',${person}.name,
 'division',${person}.booking_division,'popularity',${person}.popularity)`;
/** Everyone who can work this dark match. Rows carry whether they are yours. */
const choicesSql=`SELECT p.person_id,p.name,p.booking_division,p.popularity,own.mine
 FROM ppw_people p CROSS JOIN LATERAL (SELECT ${ownTalentSql("p","$2",index)} AS mine) own
 WHERE p.world_id=w.world_id AND ${wrestles("p")} AND (own.mine OR ${freeSql("p")})
  AND ${blockedSql("p","$2",index)} IS NULL AND NOT ${onRoadSql("p.world_id","p.person_id",index)} AND NOT ${otherDarkSql("p")}`;

export async function readDarkMatch(pool:TransactionPool,scope:Scope&{showId:string;search:string}):Promise<DarkMatchView>{
 return withSqlClient(pool,async tx=>{
  const [row]=await tx.query<{revision:number;open:boolean;plan:DarkMatchView["plan"];last:DarkMatchView["last"];roster:DarkMatchPerson[];unsigned:DarkMatchPerson[]}>(`
   SELECT w.revision::float8 AS revision,(w.phase='OPEN' AND w.next_lock_at>clock_timestamp() AND ${thisWeekSql}) AS open,
    (SELECT ${resultJson} FROM ${resultFrom} WHERE dark.world_id=w.world_id AND dark.promotion_id=$2 AND dark.status<>'PLANNED'
     AND dark.week_index<${index} ORDER BY dark.week_index DESC,dark.show_id LIMIT 1) AS last,
    (SELECT jsonb_build_object('kind',dark.kind,'featured',${personJson("f")},'opponent',${personJson("o")},'winnerId',dark.winner_id)
     FROM ppw_dark_matches dark JOIN ppw_people f ON (f.world_id,f.person_id)=(dark.world_id,dark.featured_id)
     JOIN ppw_people o ON (o.world_id,o.person_id)=(dark.world_id,dark.opponent_id)
     WHERE (dark.world_id,dark.show_id)=(w.world_id,d.draft_id)) AS plan,
    ${["mine","NOT mine"].map(side=>`(SELECT coalesce(jsonb_agg(${personJson("p")}),'[]') FROM (
      SELECT x.* FROM (${choicesSql}) x JOIN ppw_people p ON p.world_id=$1 AND p.person_id=x.person_id
      WHERE ${side==="mine"?`x.mine AND NOT ${bookedSql("p")}`:"NOT x.mine AND x.name ILIKE '%'||$5||'%'"}
      ORDER BY x.popularity DESC NULLS LAST,x.name,x.person_id LIMIT ${side==="mine"?80:40}) p)`).join(" AS roster,\n    ")} AS unsigned
   ${showSql}`,[scope.worldId,scope.promotionId,scope.playerId,scope.showId,scope.search.replace(/[\\%_]/g,"\\$&")]);
  if(!row)throw Error("Dark match access denied");
  return {worldRevision:row.revision,canAct:row.open,plan:row.plan,last:row.last,roster:row.roster,unsigned:row.unsigned};
 });
}

const valid=(value:unknown):value is string=>typeof value==="string"&&value.length>0&&value.length<=200;
type Command=Scope&{requestId:string;expectedRevision:number;showId:string};
export async function planDarkMatch(pool:TransactionPool,input:Command&{featuredId:unknown;opponentId:unknown;winnerId:unknown}){
 const {featuredId,opponentId,winnerId,showId}=input;
 const clearing=featuredId===null;
 if(!clearing&&(!valid(featuredId)||!valid(opponentId)||featuredId===opponentId||(winnerId!==featuredId&&winnerId!==opponentId)))
  throw Error("Choose two different wrestlers and a winner");
 return applyWorldCommand(pool,{...input,requiresOpenWeek:true,commandType:"PLAN_DARK_MATCH",
  execute:async tx=>{
   if(clearing){
    await tx.query(`DELETE FROM ppw_dark_matches dark USING ppw_promotion_controls c
     WHERE dark.world_id=$1 AND dark.promotion_id=$2 AND dark.show_id=$4 AND dark.status='PLANNED'
      AND (c.world_id,c.promotion_id,c.player_id)=(dark.world_id,dark.promotion_id,$3) AND c.active`,
     [input.worldId,input.promotionId,input.playerId,showId]);
    return {planned:false};
   }
   const [row]=await tx.query<{index:number;open:boolean;people:{id:string;mine:boolean;division:string|null}[]}>(`
    SELECT ${index} AS index,${thisWeekSql} AS open,
     (SELECT coalesce(jsonb_agg(jsonb_build_object('id',x.person_id,'mine',x.mine,'division',x.booking_division)),'[]')
      FROM (${choicesSql} AND p.person_id IN ($5,$6) AND NOT ${bookedSql("p")}) x) AS people
    ${showSql}`,[input.worldId,input.promotionId,input.playerId,showId,featuredId,opponentId]);
   if(!row)throw Error("Dark match access denied");
   if(!row.open)throw Error("Dark matches are booked in the week of the show");
   const featured=row.people.find(p=>p.id===featuredId),opponent=row.people.find(p=>p.id===opponentId);
   if(!featured||!opponent?.mine)throw Error("Choose wrestlers who are free this week");
   if(featured.division&&opponent.division&&featured.division!==opponent.division)
    throw Error("Choose two wrestlers from the same division");
   await tx.query(`INSERT INTO ppw_dark_matches(world_id,show_id,promotion_id,week_index,kind,featured_id,opponent_id,winner_id)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(world_id,show_id) DO UPDATE SET kind=excluded.kind,
     featured_id=excluded.featured_id,opponent_id=excluded.opponent_id,winner_id=excluded.winner_id,planned_at=clock_timestamp()`,
    [input.worldId,showId,input.promotionId,row.index,featured.mine?"RETURN":"TRYOUT",featuredId,opponentId,winnerId]);
   return {planned:true};
  }});
}

/** Part of the existing World Lock read, so weeks without one cost nothing. */
export const darkMatchWorkSql=(week:string)=>`EXISTS(SELECT FROM ppw_dark_matches dark
 WHERE dark.world_id=$1 AND dark.week_index=${week} AND dark.status='PLANNED')`;

const stats=(person:string)=>`jsonb_build_object('name',${person}.name,'popularity',${person}.popularity,'inRingQuality',${person}.in_ring_quality,
 'matchCraft',${person}.match_craft,'presentation',${person}.presentation,'stamina',${person}.stamina)`;
/** Runs once inside the certified World publication. A match whose show never
 * ran, or whose wrestlers were needed or hurt elsewhere, is simply called off. */
export async function settleDarkMatches(tx:SqlRows,worldId:string,week:number){
 const worked=(person:string)=>`EXISTS(SELECT FROM ppw_show_resolutions night WHERE night.world_id=dark.world_id
  AND night.resolved_week_index=dark.week_index AND night.appearance_person_ids ? ${person}.person_id)`;
 const fit=(person:string)=>`(${person}.status='ACTIVE' AND ${blockedSql(person,"dark.promotion_id","dark.week_index")} IS NULL AND NOT ${worked(person)})`;
 const rows=await tx.query<{show_id:string;seed:string;kind:DarkMatchKind;featured:DarkMatchWrestler;opponent:DarkMatchWrestler;
  featured_wins:boolean;priorities:unknown;fit:boolean}>(`
  SELECT dark.show_id,w.seed::text AS seed,dark.kind,${stats("f")} AS featured,${stats("o")} AS opponent,
   dark.winner_id=dark.featured_id AS featured_wins,f.contract_priorities AS priorities,
   (${fit("f")} AND ${fit("o")} AND ${ownTalentSql("o","dark.promotion_id","dark.week_index")}
    AND EXISTS(SELECT FROM ppw_completed_shows show WHERE (show.world_id,show.show_id)=(dark.world_id,dark.show_id))) AS fit
  FROM ppw_dark_matches dark JOIN ppw_worlds w USING(world_id)
  JOIN ppw_people f ON (f.world_id,f.person_id)=(dark.world_id,dark.featured_id)
  JOIN ppw_people o ON (o.world_id,o.person_id)=(dark.world_id,dark.opponent_id)
  WHERE dark.world_id=$1 AND dark.week_index=$2 AND dark.status='PLANNED' ORDER BY dark.show_id LIMIT 60`,[worldId,week]);
 if(!rows.length)return 0;
 const results=rows.map(row=>({show:row.show_id,...(row.fit?settleDarkMatch(row.seed+":"+row.show_id,{kind:row.kind,featured:row.featured,
  opponent:row.opponent,featuredWins:row.featured_wins,wants:row.kind==="TRYOUT"?strongestWant(row.priorities):null}):{crowd:null,report:null})}));
 await tx.query(`
  WITH done AS (SELECT * FROM jsonb_to_recordset($3::jsonb) x(show text,crowd text,report text)),
  settled AS (UPDATE ppw_dark_matches dark SET status=CASE WHEN done.report IS NULL THEN 'CALLED_OFF' ELSE 'DONE' END,
    crowd=done.crowd,report=done.report FROM done WHERE dark.world_id=$1 AND dark.show_id=done.show AND dark.status='PLANNED'
   RETURNING dark.*)
  UPDATE ppw_people p SET morale=least(100,p.morale+$4) FROM settled
  WHERE p.world_id=$1 AND p.person_id=settled.featured_id AND settled.status='DONE' AND settled.kind='RETURN'
   AND NOT EXISTS(SELECT FROM ppw_show_resolutions seen WHERE seen.world_id=$1
    AND seen.resolved_week_index BETWEEN $2::integer-$5::integer+1 AND $2 AND seen.appearance_person_ids ? p.person_id)
   AND NOT EXISTS(SELECT FROM ppw_dark_matches last WHERE last.world_id=$1 AND last.featured_id=p.person_id
    AND last.status='DONE' AND last.week_index BETWEEN $2-3 AND $2-1)`,
  [worldId,week,JSON.stringify(results),RETURN_LIFT,RETURN_ABSENCE_WEEKS]);
 return results.filter(r=>r.report).length;
}

export interface DarkMatchResult{kind:DarkMatchKind;status:"DONE"|"CALLED_OFF";featured:string;opponent:string;
 crowd:"LOUD"|"WARM"|"QUIET"|null;report:string|null}
