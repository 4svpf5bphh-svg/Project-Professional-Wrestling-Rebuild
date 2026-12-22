import {isRoadWeek} from "../domain/road-week.js";
import {groundState,isWarStipulation,lastWeekOfSeason,roadReason,seasonOf,seasonResult,seasonWeek,settleRoadTrips,
 WAR_STIPULATIONS,SEASON_WEEKS,type RoadTrip} from "../domain/territory-war.js";
import {stipulationLabel,type MatchStipulation} from "../domain/match-stipulations.js";
import type {WorldNewsStory} from "./world-news.js";
import {backstageHoldSql,onRoadSql} from "./backstage-incident-availability.js";
import {withSqlClient} from "./postgres.js";
import {humanScheduledOffWeekSql} from "./premium-only-week.js";
import type {TransactionPool} from "./transaction.js";
import {applyWorldCommand} from "./world-commands.js";
import type {SqlRows} from "./world-operations.js";

type Scope={worldId:string;promotionId:string;playerId:string};
export interface TerritoryView{
 marketId:string;name:string;home:string[];
 /** Whole points of ground gained this season, by promotion id. */
 gains:Record<string,number>;holder:string|null;contested:boolean;contenders:string[];
 /** How well known you are there today, 0 to 100. */
 known:number;
}
export interface RoadCandidate{personId:string;name:string;reason:string;unavailable:string|null}
export interface TerritoryWarView{
 worldRevision:number;season:number;week:number;weeks:number;canAct:boolean;
 you:{id:string;name:string};rivals:{id:string;name:string;decided:boolean}[];
 territories:TerritoryView[];held:Record<string,number>;
 roadWeek:boolean;
 /** You have a show this week as well, so whoever travels misses it. */
 hasShow:boolean;trip:{marketId:string;personId:string;name:string}|null;
 candidates:RoadCandidate[];
 stories:{weekIndex:number;promotionId:string;promotionName:string;personId:string;name:string;marketId:string;
  place:string;clash:"WON"|"LOST"|null;story:string}[];
 lastSeason:{season:number;winner:string|null;youWon:boolean;held:Record<string,number>;stipulation:string|null;
  choices:{value:string;label:string;summary:string}[]}|null;
}

const activeHumansSql=(world:string)=>`SELECT c.promotion_id,c.player_id FROM ppw_promotion_controls c
 JOIN ppw_memberships m ON (m.world_id,m.player_id)=(c.world_id,c.player_id) AND m.status='ACTIVE'
 JOIN ppw_promotions active ON (active.world_id,active.promotion_id)=(c.world_id,c.promotion_id) AND active.lifecycle='ACTIVE'
 WHERE c.world_id=${world} AND c.active`;
/** Nothing booked, and the calendar does not ask for a show. */
const quietWeekSql=(year:string,week:string)=>`(${humanScheduledOffWeekSql(year,week)} AND NOT EXISTS(
 SELECT FROM ppw_booking_drafts booked WHERE booked.world_id=p.world_id AND booked.promotion_id=p.promotion_id
  AND (booked.year,booked.week)=(${year},${week}) AND booked.status IN ('DRAFT','SUBMITTED'))
 AND NOT EXISTS(SELECT FROM ppw_shared_supershows joint WHERE joint.world_id=p.world_id
  AND (joint.year,joint.week)=(${year},${week}) AND joint.status<>'CANCELLED' AND p.promotion_id IN (joint.promotion_a,joint.promotion_b)))`;
/** One of your own signed wrestlers, not a borrowed guest or a manager. */
export const ownTalentSql=(person:string,promotion:string,index:string)=>`EXISTS(SELECT FROM ppw_contracts deal
 WHERE deal.world_id=${person}.world_id AND deal.person_id=${person}.person_id AND deal.promotion_id=${promotion}
  AND deal.status='SIGNED' AND deal.founding_home_contract_id IS NULL
  AND ${index} BETWEEN deal.start_week_index AND deal.expires_week_index)
 AND NOT EXISTS(SELECT FROM ppw_contracts other WHERE other.world_id=${person}.world_id AND other.person_id=${person}.person_id
  AND other.status='SIGNED' AND other.family='EXCLUSIVE' AND other.promotion_id<>${promotion}
  AND ${index} BETWEEN other.start_week_index AND other.expires_week_index)`;
export const blockedSql=(person:string,promotion:string,index:string)=>`CASE
 WHEN EXISTS(SELECT FROM ppw_medical_absences med WHERE med.world_id=${person}.world_id AND med.person_id=${person}.person_id
  AND med.status='ACTIVE' AND med.cleared_week_index>${index}) THEN 'INJURED'
 WHEN EXISTS(SELECT FROM ppw_rivalry_exiles ex WHERE ex.world_id=${person}.world_id AND ex.person_id=${person}.person_id
  AND ex.promotion_id=${promotion} AND ex.returned_show_id IS NULL AND ex.until_week_index>=${index}) THEN 'EXILED'
 WHEN ${backstageHoldSql(person+".world_id",person+".person_id",index)} THEN 'AWAY' END`;
/** On any card in the World this week: your own, a rival's or a supershow.
 * A supershow only becomes an ordinary card at World Lock, so its shared
 * matches are read from the joint card before then. */
const onCardSql=(person:string,year:string,week:string)=>`EXISTS(SELECT FROM ppw_booking_drafts card
 JOIN ppw_card_slots slot ON (slot.world_id,slot.draft_id)=(card.world_id,card.draft_id)
 WHERE card.world_id=${person}.world_id AND (card.year,card.week)=(${year},${week}) AND card.status IN ('DRAFT','SUBMITTED')
  AND position(to_jsonb(${person}.person_id)::text IN slot.payload::text)>0)
 OR EXISTS(SELECT FROM ppw_shared_supershows joint JOIN ppw_shared_supershow_slots slot
  ON (slot.world_id,slot.show_id)=(joint.world_id,joint.show_id)
 WHERE joint.world_id=${person}.world_id AND (joint.year,joint.week)=(${year},${week}) AND joint.status<>'CANCELLED'
  AND position(to_jsonb(${person}.person_id)::text IN slot.shared_match::text)>0)`;
const inDarkMatchSql=(person:string,index:string)=>`EXISTS(SELECT FROM ppw_dark_matches dark WHERE dark.world_id=${person}.world_id
 AND dark.week_index=${index} AND dark.status='PLANNED' AND ${person}.person_id IN (dark.featured_id,dark.opponent_id))`;
const travelBlockSql=(person:string,promotion:string,index:string,year:string,week:string)=>`coalesce(${blockedSql(person,promotion,index)},
 CASE WHEN (${onCardSql(person,year,week)}) OR ${inDarkMatchSql(person,index)} THEN 'BOOKED' END)`;
const blockedText:Record<string,string>={INJURED:"Injured",EXILED:"Lost a Loser Leaves Town match",AWAY:"Not available this week",BOOKED:"Booked on a show this week"};

type Season={season:number;winner:string|null;winner_id:string|null;held:Record<string,number>;stipulation:string|null;used:boolean};
/** Everything the map needs, in one round trip, for one of the World's players. */
export async function readTerritoryWar(pool:TransactionPool,scope:Scope):Promise<TerritoryWarView>{
 return withSqlClient(pool,async tx=>{
  const [row]=await tx.query<{revision:number;index:number;open:boolean;preparing:boolean;
   humans:{id:string;name:string;player:string;quiet:boolean;decided:boolean}[];
   markets:{id:string;name:string;home:string[];awareness:Record<string,number>;baseline:Record<string,number>}[];
   trip:{marketId:string;personId:string;name:string}|null;
   people:{personId:string;name:string;popularity:number|null;inRingQuality:number|null;blocked:string|null}[];
   stories:TerritoryWarView["stories"];season:Season|null}>(`
   WITH me AS (
    SELECT w.world_id,w.year,w.week,w.phase,w.revision,w.preparation_week,w.next_lock_at,(w.year-1)*52+w.week-1 AS index
    FROM ppw_worlds w JOIN ppw_promotion_controls c ON c.world_id=w.world_id AND c.promotion_id=$2 AND c.player_id=$3 AND c.active
    JOIN ppw_memberships m ON (m.world_id,m.player_id)=(c.world_id,c.player_id) AND m.status='ACTIVE'
    WHERE w.world_id=$1
   ), humans AS (
    SELECT p.promotion_id AS id,p.name,h.player_id AS player,
     CASE WHEN p.promotion_id=$2 THEN ${quietWeekSql("me.year","me.week")} END AS quiet,
     EXISTS(SELECT FROM ppw_road_trips t WHERE (t.world_id,t.promotion_id,t.week_index)=(p.world_id,p.promotion_id,me.index)) AS decided
    FROM me JOIN (${activeHumansSql("$1")}) h ON true
    JOIN ppw_promotions p ON (p.world_id,p.promotion_id)=(me.world_id,h.promotion_id)
    ORDER BY p.promotion_id LIMIT 40
   )
   SELECT me.revision::float8 AS revision,me.index,
    (me.phase='OPEN' AND me.preparation_week IS NULL AND me.next_lock_at>clock_timestamp()) AS open,me.preparation_week IS NOT NULL AS preparing,
    (SELECT coalesce(jsonb_agg(to_jsonb(h)),'[]') FROM humans h) AS humans,
    (SELECT coalesce(jsonb_agg(jsonb_build_object('id',k.market_id,'name',k.name,
      'home',(SELECT coalesce(jsonb_agg(local.name ORDER BY local.name),'[]') FROM ppw_promotions local
       WHERE local.world_id=k.world_id AND local.home_market_id=k.market_id AND local.lifecycle='ACTIVE'),
      'awareness',(SELECT coalesce(jsonb_object_agg(s.promotion_id,s.awareness),'{}') FROM ppw_promotion_market_states s
       JOIN humans h ON h.id=s.promotion_id WHERE (s.world_id,s.market_id)=(k.world_id,k.market_id)),
      'baseline',(SELECT coalesce(jsonb_object_agg(b.promotion_id,b.awareness),'{}') FROM ppw_territory_baselines b
       WHERE (b.world_id,b.market_id,b.season)=(k.world_id,k.market_id,me.index/$4))) ORDER BY k.market_id),'[]')
     FROM (SELECT * FROM ppw_markets WHERE world_id=$1 ORDER BY market_id LIMIT 40) k) AS markets,
    (SELECT jsonb_build_object('marketId',t.market_id,'personId',t.person_id,'name',person.name)
     FROM ppw_road_trips t JOIN ppw_people person USING(world_id,person_id)
     WHERE (t.world_id,t.promotion_id,t.week_index)=($1,$2,me.index)) AS trip,
    CASE WHEN me.preparation_week IS NULL AND me.index%2=1 THEN (
     SELECT coalesce(jsonb_agg(to_jsonb(x)),'[]') FROM (
      SELECT person.person_id AS "personId",person.name,person.popularity,person.in_ring_quality AS "inRingQuality",
       ${travelBlockSql("person","$2","me.index","me.year","me.week")} AS blocked
      FROM ppw_people person WHERE person.world_id=$1 AND person.status IN ('ACTIVE','INJURED')
       AND ${ownTalentSql("person","$2","me.index")}
      ORDER BY person.popularity DESC NULLS LAST,person.name,person.person_id LIMIT 60) x) ELSE '[]'::jsonb END AS people,
    (SELECT coalesce(jsonb_agg(to_jsonb(x)),'[]') FROM (
      SELECT t.week_index AS "weekIndex",t.promotion_id AS "promotionId",p.name AS "promotionName",t.person_id AS "personId",
       person.name,t.market_id AS "marketId",k.name AS place,t.clash,t.story
      FROM ppw_road_trips t JOIN ppw_promotions p USING(world_id,promotion_id) JOIN ppw_people person USING(world_id,person_id)
      JOIN ppw_markets k USING(world_id,market_id)
      WHERE t.world_id=$1 AND t.status='DONE' AND t.week_index<me.index
      ORDER BY t.week_index DESC,t.promotion_id LIMIT 8) x) AS stories,
    (SELECT to_jsonb(x) FROM (
      SELECT s.season,s.winner_promotion_id AS winner_id,p.name AS winner,s.held,s.stipulation,
       EXISTS(SELECT FROM ppw_shared_supershows j WHERE j.world_id=s.world_id AND j.status='CERTIFIED'
        AND s.winner_promotion_id IN (j.promotion_a,j.promotion_b) AND (j.year-1)*52+j.week-1>s.closed_week) AS used
      FROM ppw_territory_seasons s LEFT JOIN ppw_promotions p ON (p.world_id,p.promotion_id)=(s.world_id,s.winner_promotion_id)
      WHERE s.world_id=$1 ORDER BY s.season DESC LIMIT 1) x) AS season
   FROM me`,[scope.worldId,scope.promotionId,scope.playerId,SEASON_WEEKS]);
  const you=row?.humans.find(h=>h.id===scope.promotionId);
  if(!row||!you)throw Error("Territory War access denied");
  const ids=row.humans.map(h=>h.id),raw=row.markets.map(market=>Object.fromEntries(ids.map(id=>[id,
   market.awareness[id]===undefined||market.baseline[id]===undefined?0:market.awareness[id]!-market.baseline[id]!])));
  return {worldRevision:row.revision,season:seasonOf(row.index)+1,week:seasonWeek(row.index),weeks:SEASON_WEEKS,canAct:row.open,
   you:{id:you.id,name:you.name},
   rivals:row.humans.filter(h=>h!==you).map(h=>({id:h.id,name:h.name,decided:h.decided})),
   territories:row.markets.map((market,i)=>({marketId:market.id,name:market.name,home:market.home,
    gains:Object.fromEntries(Object.entries(raw[i]!).map(([id,gain])=>[id,Math.max(0,Math.round(gain))])),
    ...groundState(raw[i]!),known:Math.round(market.awareness[you.id]??0)})),
   held:seasonResult(raw,ids).held,roadWeek:isRoadWeek(row.index)&&!row.preparing,hasShow:!you.quiet,trip:row.trip,
   candidates:row.people.map((p,turn)=>({personId:p.personId,name:p.name,reason:roadReason(p,turn),
    unavailable:p.blocked?blockedText[p.blocked]??blockedText.AWAY!:null})),
   stories:row.stories,
   lastSeason:row.season&&{season:row.season.season+1,winner:row.season.winner,held:row.season.held,
    youWon:row.season.winner_id===you.id,
    stipulation:row.season.stipulation?stipulationLabel(row.season.stipulation as MatchStipulation):null,
    choices:row.season.winner_id===you.id&&!row.season.used?WAR_STIPULATIONS.map(({value,label,summary})=>({value,label,summary})):[]}};
 });
}

const valid=(value:unknown):value is string=>typeof value==="string"&&value.length>0&&value.length<=200;
type Command=Scope&{requestId:string;expectedRevision:number};

export async function planRoadTrip(pool:TransactionPool,input:Command&{marketId:unknown;personId:unknown}){
 const {marketId,personId}=input;
 // Calling a trip off frees the wrestler for this week's card.
 if(marketId===null&&personId===null)return applyWorldCommand(pool,{...input,requiresOpenWeek:true,commandType:"PLAN_ROAD_TRIP",
  execute:async tx=>{
   await tx.query(`DELETE FROM ppw_road_trips t USING ppw_worlds w,(${activeHumansSql("$1")}) h
    WHERE w.world_id=$1 AND (t.world_id,t.promotion_id,t.week_index)=(w.world_id,$2,(w.year-1)*52+w.week-1) AND t.status='PLANNED'
     AND h.promotion_id=t.promotion_id AND h.player_id=$3`,[input.worldId,input.promotionId,input.playerId]);
   return {marketId,personId};
  }});
 if(!valid(marketId)||!valid(personId))throw Error("Choose a wrestler and a territory");
 return applyWorldCommand(pool,{...input,requiresOpenWeek:true,commandType:"PLAN_ROAD_TRIP",
  execute:async tx=>{
   const [row]=await tx.query<{preparing:boolean;index:number;market:boolean;mine:boolean;blocked:string|null}>(`
    SELECT (w.year-1)*52+w.week-1 AS index,w.preparation_week IS NOT NULL AS preparing,
     EXISTS(SELECT FROM ppw_promotion_market_states s WHERE (s.world_id,s.promotion_id,s.market_id)=(w.world_id,p.promotion_id,$4)) AS market,
     person.person_id IS NOT NULL AND ${ownTalentSql("person","p.promotion_id","((w.year-1)*52+w.week-1)")} AS mine,
     ${travelBlockSql("person","p.promotion_id","((w.year-1)*52+w.week-1)","w.year","w.week")} AS blocked
    FROM ppw_worlds w JOIN (${activeHumansSql("$1")}) h ON h.promotion_id=$2 AND h.player_id=$3
    JOIN ppw_promotions p ON (p.world_id,p.promotion_id)=(w.world_id,h.promotion_id)
    LEFT JOIN ppw_people person ON (person.world_id,person.person_id)=(w.world_id,$5) AND person.status='ACTIVE'
    WHERE w.world_id=$1`,[input.worldId,input.promotionId,input.playerId,marketId,personId]);
   if(!row)throw Error("Territory War access denied");
   if(row.preparing||!isRoadWeek(row.index))throw Error("The next road trips leave next week");
   if(row.blocked==="BOOKED")throw Error("They are booked on a show this week. Take them off the card first");
   if(!row.market||!row.mine||row.blocked)throw Error("Choose someone available and a territory on the map");
   await tx.query(`INSERT INTO ppw_road_trips(world_id,promotion_id,week_index,player_id,market_id,person_id)
    VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(world_id,promotion_id,week_index) DO UPDATE SET
     player_id=excluded.player_id,market_id=excluded.market_id,person_id=excluded.person_id,planned_at=clock_timestamp()`,
    [input.worldId,input.promotionId,row.index,input.playerId,marketId,personId]);
   return {marketId,personId};
  }});
}

/** The season's winner sets the rules of the next supershow main event. */
export async function chooseWarStipulation(pool:TransactionPool,input:Command&{stipulation:unknown}){
 const {stipulation}=input;
 if(!isWarStipulation(stipulation))throw Error("Choose one of the listed match rules");
 return applyWorldCommand(pool,{...input,requiresOpenWeek:true,commandType:"CHOOSE_WAR_STIPULATION",
  execute:async tx=>{
   const saved=await tx.query(`UPDATE ppw_territory_seasons s SET stipulation=$4
    WHERE s.world_id=$1 AND s.winner_promotion_id=$2
     AND s.season=(SELECT max(season) FROM ppw_territory_seasons WHERE world_id=$1)
     AND EXISTS(SELECT FROM (${activeHumansSql("$1")}) h WHERE h.promotion_id=$2 AND h.player_id=$3)
     AND NOT EXISTS(SELECT FROM ppw_shared_supershows j WHERE j.world_id=$1 AND $2 IN (j.promotion_a,j.promotion_b) AND (j.status IN ('SUBMITTED','CERTIFIED')
      OR j.status='NEGOTIATING' AND (j.confirmed_a IS NOT NULL OR j.confirmed_b IS NOT NULL))
      AND (j.year-1)*52+j.week-1>s.closed_week) RETURNING s.season`,
    [input.worldId,input.promotionId,input.playerId,stipulation]);
   if(!saved.length)throw Error("Only the last season's winner can choose, and only before the supershow card is confirmed");
   return {stipulation};
  }});
}

/** The rules a supershow main event must use, if a winner chose any. The prize
 * is for the winner's own next supershow, so one between two other promotions
 * is left alone. */
export const warRuleSql=(world:string,a:string,b:string)=>`(SELECT jsonb_build_object('stipulation',s.stipulation,'winner',p.name) FROM ppw_territory_seasons s
 JOIN ppw_promotions p ON (p.world_id,p.promotion_id)=(s.world_id,s.winner_promotion_id)
 WHERE s.world_id=${world} AND s.stipulation IS NOT NULL AND s.winner_promotion_id IN (${a},${b})
  AND s.season=(SELECT max(season) FROM ppw_territory_seasons WHERE world_id=${world})
  AND NOT EXISTS(SELECT FROM ppw_shared_supershows used WHERE used.world_id=${world} AND used.status='CERTIFIED' AND s.winner_promotion_id IN (used.promotion_a,used.promotion_b)
   AND (used.year-1)*52+used.week-1>s.closed_week))`;
export interface WarRule{stipulation:MatchStipulation;label:string;winner:string}
export function readWarRule(row:{stipulation:string;winner:string}|null|undefined):WarRule|null{
 return row&&isWarStipulation(row.stipulation)?{stipulation:row.stipulation,label:stipulationLabel(row.stipulation),winner:row.winner}:null;
}
export async function supershowWarRule(tx:SqlRows,worldId:string,parties:readonly [string,string]){
 const [row]=await tx.query<{rule:{stipulation:string;winner:string}|null}>(`SELECT ${warRuleSql("$1","$2::text","$3::text")} AS rule`,[worldId,...parties]);
 return readWarRule(row?.rule);
}

/** True when the closing week has a trip to settle or a season to open.
 * Part of the existing World Lock read, so quiet weeks cost nothing extra. */
export const territoryWorkSql=(index:string)=>`(EXISTS(SELECT FROM ppw_road_trips t WHERE t.world_id=$1 AND t.week_index=${index} AND t.status='PLANNED')
 OR EXISTS(SELECT FROM (${activeHumansSql("$1")}) h
  JOIN ppw_promotion_market_states s ON s.world_id=$1 AND s.promotion_id=h.promotion_id
  WHERE NOT EXISTS(SELECT FROM ppw_territory_baselines b WHERE (b.world_id,b.season,b.promotion_id)=($1,${index}/${SEASON_WEEKS},h.promotion_id))))`;

const openSeason=(tx:SqlRows,worldId:string,season:number)=>tx.query(`
 INSERT INTO ppw_territory_baselines(world_id,season,promotion_id,market_id,awareness)
 SELECT s.world_id,$2,s.promotion_id,s.market_id,s.awareness FROM ppw_promotion_market_states s
 JOIN (${activeHumansSql("$1")}) h ON h.promotion_id=s.promotion_id
 WHERE s.world_id=$1 AND NOT EXISTS(SELECT FROM ppw_territory_baselines b
  WHERE (b.world_id,b.season,b.promotion_id)=($1,$2,s.promotion_id))
 ON CONFLICT DO NOTHING`,[worldId,season]);

/** Runs once inside the certified World publication, before that week's shows
 * move the local audiences, so the first week of a season counts in full. */
export async function settleTerritoryWeek(tx:SqlRows,worldId:string,index:number):Promise<WorldNewsStory[]>{
 await openSeason(tx,worldId,seasonOf(index));
 const rows=await tx.query<Pick<RoadTrip,keyof RoadTrip>&{seed:string;fit:boolean}>(`
  SELECT w.seed::text AS seed,t.promotion_id AS "promotionId",p.name AS "promotionName",t.person_id AS "personId",person.name AS "personName",
   t.market_id AS "marketId",k.name AS "marketName",person.popularity::float8 AS popularity,
   person.in_ring_quality::float8 AS "inRingQuality",s.awareness::float8 AS awareness,
   coalesce((SELECT last.market_id=t.market_id FROM ppw_road_trips last WHERE last.world_id=t.world_id
    AND last.promotion_id=t.promotion_id AND last.status='DONE' AND last.week_index BETWEEN $2-4 AND $2-1
    ORDER BY last.week_index DESC LIMIT 1),false) AS repeat,
   (person.status='ACTIVE' AND ${ownTalentSql("person","t.promotion_id","$2::integer")} AND ${blockedSql("person","t.promotion_id","$2::integer")} IS NULL
    AND NOT EXISTS(SELECT FROM ppw_show_resolutions night WHERE night.world_id=t.world_id
     AND night.resolved_week_index=$2 AND night.appearance_person_ids ? t.person_id)) AS fit
  FROM ppw_road_trips t JOIN ppw_worlds w USING(world_id) JOIN ppw_promotions p USING(world_id,promotion_id)
  JOIN ppw_people person USING(world_id,person_id) JOIN ppw_markets k USING(world_id,market_id)
  JOIN ppw_promotion_market_states s USING(world_id,promotion_id,market_id)
  WHERE t.world_id=$1 AND t.week_index=$2 AND t.status='PLANNED' ORDER BY t.promotion_id LIMIT 40`,[worldId,index]);
 if(!rows.length)return [];
 const results=settleRoadTrips(rows[0]!.seed+":"+index,rows.filter(row=>row.fit));
 await tx.query(`
  WITH done AS (SELECT * FROM jsonb_to_recordset($3::jsonb) x(promotion text,ground double precision,clash text,story text)),
  settled AS (
   UPDATE ppw_road_trips t SET status=CASE WHEN done.promotion IS NULL THEN 'CALLED_OFF' ELSE 'DONE' END,
    ground=coalesce(done.ground,0),clash=done.clash,story=done.story
   FROM ppw_road_trips planned LEFT JOIN done ON done.promotion=planned.promotion_id
   WHERE planned.world_id=$1 AND planned.week_index=$2 AND planned.status='PLANNED'
    AND (t.world_id,t.promotion_id,t.week_index)=(planned.world_id,planned.promotion_id,planned.week_index)
   RETURNING t.promotion_id,t.market_id,t.ground,t.status
  )
  UPDATE ppw_promotion_market_states s SET awareness=least(100,s.awareness+settled.ground) FROM settled
  WHERE s.world_id=$1 AND s.promotion_id=settled.promotion_id AND s.market_id=settled.market_id AND settled.status='DONE'`,
  [worldId,index,JSON.stringify(results.map(r=>({promotion:r.trip.promotionId,ground:r.ground,clash:r.clash,story:r.story})))]);
 // A clash is one story told by its winner, not two versions of one night.
 return results.filter(r=>r.clash!=="LOST").map(({trip,clash,story})=>({key:"road:"+index+":"+trip.promotionId,desk:"OFFICIAL",
  certainty:"CONFIRMED",sourceKind:"EVENT",promotionId:trip.promotionId,promotionName:trip.promotionName,showId:"",
  title:clash?trip.promotionName+" win the night in "+trip.marketName:trip.personName+" takes "+trip.promotionName+" to "+trip.marketName,
  summary:story}));
}

/** After the final week's shows have moved their audiences: count the map,
 * crown the winner and start the next season from today's standing. */
export async function closeTerritorySeason(tx:SqlRows,worldId:string,index:number){
 if(!lastWeekOfSeason(index))return null;
 const season=seasonOf(index);
 const rows=await tx.query<{promotion_id:string;name:string;market_id:string;gain:number}>(`
  SELECT b.promotion_id,p.name,b.market_id,(s.awareness-b.awareness)::float8 AS gain FROM ppw_territory_baselines b
  JOIN (${activeHumansSql("$1")}) h ON h.promotion_id=b.promotion_id
  JOIN ppw_promotions p ON (p.world_id,p.promotion_id)=(b.world_id,b.promotion_id)
  JOIN ppw_promotion_market_states s ON (s.world_id,s.promotion_id,s.market_id)=(b.world_id,b.promotion_id,b.market_id)
  WHERE b.world_id=$1 AND b.season=$2 ORDER BY b.market_id,b.promotion_id LIMIT 1600`,[worldId,season]);
 const names=new Map(rows.map(row=>[row.promotion_id,row.name]));
 if(names.size>1){
  const markets=new Map<string,Record<string,number>>();
  for(const row of rows)markets.set(row.market_id,{...markets.get(row.market_id),[row.promotion_id]:row.gain});
  const {held,winner}=seasonResult([...markets.values()],[...names.keys()]);
  const score=Object.entries(held).sort((a,b)=>b[1]-a[1]).map(([id,count])=>names.get(id)+" "+count).join(", ");
  const lead=winner??[...names.keys()][0]!;
  await tx.query(`
   WITH closed AS (INSERT INTO ppw_territory_seasons(world_id,season,closed_week,held,winner_promotion_id)
    VALUES($1,$2,$3,$4::jsonb,$5) ON CONFLICT DO NOTHING RETURNING world_id)
   INSERT INTO ppw_world_news_items(world_id,year,week,story_key,desk,certainty,promotion_id,promotion_name,title,summary,source_kind)
   SELECT $1,$3/52+1,$3%52+1,'territory-war:'||$2,'OFFICIAL','CONFIRMED',$6,$7,$8,$9,'EVENT' FROM closed ON CONFLICT DO NOTHING`,
   [worldId,season,index,JSON.stringify(held),winner,lead,names.get(lead),
    winner?names.get(winner)+" win the Territory War":"The Territory War ends level",
    "Territories held after twelve weeks: "+score+"."+(winner?" "+names.get(winner)+" choose the main event rules for their next supershow.":"")]);
 }
 await openSeason(tx,worldId,season+1);
 return season;
}
