import {announcedMainEvent,BANNER_WEEKS,crowdSignWords,forfeitShowName,isSignDesign,settleMainEventCall,
 type CallOutcome,type Forfeit,type RaisedSign} from "../domain/rival-night.js";
import {withSqlClient} from "./postgres.js";
import {publishedRivalResultSql,publishedShowSql} from "./published-show-sql.js";
import type {TransactionPool} from "./transaction.js";
import {applyWorldCommand} from "./world-commands.js";
import type {SqlRows} from "./world-operations.js";

type Scope={worldId:string;promotionId:string;playerId:string};
type SlotRow={slotId:string;position:number;payload:unknown};
type Announced={showId:string;showName:string|null;promotionId:string;promotionName:string;bookingClass:string;
 slots:SlotRow[];picked:string[]|null};
export interface RivalMainEvent{
 showId:string;showName:string;promotionName:string;slotId:string;
 sides:{people:string[];label:string}[];picked:number|null;
}
export interface RivalCallRecord{
 promotionId:string;promotionName:string;yours:{right:number;total:number};theirs:{right:number;total:number};
 latest:{showName:string;outcome:CallOutcome;by:"YOU"|"THEM"}|null;
}
export interface RivalForfeit{challengeId:string;kind:Forfeit;winner:string;loser:string;youWon:boolean;
 weeksLeft:number;name:string|null}
/** A banner to fly or a show to name. Home reads this with its overview, so
 * the full rival view loads on its own only when a forfeit is outstanding. */
export const forfeitDueSql=(world:string,promotion:string)=>`EXISTS(SELECT FROM ppw_ratings_challenges c
 WHERE c.world_id=${world}.world_id AND c.status='SETTLED' AND c.forfeit IS NOT NULL
  AND c.challenger_average<>c.opponent_average AND ${promotion} IN (c.challenger_id,c.opponent_id)
  AND c.closed_week BETWEEN (${world}.year-1)*52+${world}.week-1-${BANNER_WEEKS} AND (${world}.year-1)*52+${world}.week-2
  AND (${world}.phase<>'UPDATING' OR c.closed_week<(${world}.year-1)*52+${world}.week-2))`;
const signJson="jsonb_build_object('words',raised.sign,'design',raised.design)";
export interface RivalNightView{
 worldRevision:number;canCall:boolean;
 mainEvents:RivalMainEvent[];records:RivalCallRecord[];forfeits:RivalForfeit[];
 /** Last week's shows by other players, and the sign you held up at each. */
 lastShows:{showId:string;showName:string;promotionName:string;sign:RaisedSign|null}[];
 /** Signs other players held up at your shows last week. */
 signs:{promotionName:string;showName:string;sign:RaisedSign}[];
}
const slotsSql=(show:string)=>`(SELECT coalesce(jsonb_agg(jsonb_build_object(
 'slotId',s.slot_id,'position',s.position,'payload',s.payload)),'[]'::jsonb)
 FROM ppw_card_slots s WHERE (s.world_id,s.draft_id)=(${show}.world_id,${show}.draft_id) AND s.kind='MATCH')`;

/** Confirming a card announces its main event. Until then a rival sees nothing. */
const announcedSql=`SELECT d.draft_id AS "showId",d.show_name AS "showName",d.promotion_id AS "promotionId",
  p.name AS "promotionName",d.booking_class AS "bookingClass",${slotsSql("d")} AS slots,call.picked
 FROM ppw_booking_drafts d JOIN ppw_worlds w ON w.world_id=d.world_id
 JOIN ppw_promotions p ON (p.world_id,p.promotion_id)=(d.world_id,d.promotion_id) AND p.lifecycle='ACTIVE'
 JOIN ppw_promotion_controls rival ON (rival.world_id,rival.promotion_id)=(d.world_id,d.promotion_id)
  AND rival.active AND rival.player_id<>$3
 JOIN ppw_memberships m ON (m.world_id,m.player_id)=(rival.world_id,rival.player_id) AND m.status='ACTIVE'
 LEFT JOIN ppw_main_event_calls call ON (call.world_id,call.show_id,call.promotion_id)=(d.world_id,d.draft_id,$2)
 WHERE d.world_id=$1 AND (d.year,d.week)=(w.year,w.week) AND d.promotion_id<>$2
  AND (d.status='SUBMITTED' OR d.status='DRAFT' AND d.lock_ready_fingerprint IS NOT NULL)`;

async function owner(tx:SqlRows,scope:Scope){
 const [row]=await tx.query<{revision:number;index:number;open:boolean}>(`
  SELECT w.revision::float8 AS revision,(w.year-1)*52+w.week-1 AS index,
   (w.phase='OPEN' AND w.preparation_week IS NULL AND w.next_lock_at>clock_timestamp()) AS open
  FROM ppw_worlds w JOIN ppw_promotion_controls c ON c.world_id=w.world_id AND c.promotion_id=$2
   AND c.player_id=$3 AND c.active
  JOIN ppw_memberships m ON (m.world_id,m.player_id)=(c.world_id,c.player_id) AND m.status='ACTIVE'
  WHERE w.world_id=$1`,[scope.worldId,scope.promotionId,scope.playerId]);
 if(!row)throw Error("Rival night access denied");
 return row;
}

type CallRow={mine:boolean;rivalId:string;rivalName:string;showName:string|null;weekIndex:number;
 picked:string[];slots:SlotRow[];receipt:Parameters<typeof settleMainEventCall>[2]};
type ForfeitRow={id:string;kind:Forfeit;challengerId:string;challenger:string;opponentId:string;opponent:string;
 challengerAverage:number;opponentAverage:number;closedWeek:number;name:string|null};

/** One bounded round trip, asked for only when another player runs a promotion. */
export async function readRivalNight(pool:TransactionPool,scope:Scope):Promise<RivalNightView>{
 return withSqlClient(pool,async tx=>{
  const [row]=await tx.query<{revision:number;index:number;open:boolean;announced:Announced[];
   calls:CallRow[];forfeits:ForfeitRow[];last_shows:RivalNightView["lastShows"];signs:RivalNightView["signs"];names:Record<string,string>}>(`
   WITH me AS (
    SELECT w.*,(w.year-1)*52+w.week-1 AS week_index FROM ppw_worlds w
    JOIN ppw_promotion_controls c ON c.world_id=w.world_id AND c.promotion_id=$2 AND c.player_id=$3 AND c.active
    JOIN ppw_memberships m ON (m.world_id,m.player_id)=(c.world_id,c.player_id) AND m.status='ACTIVE'
    WHERE w.world_id=$1
   ), announced AS (${announcedSql} ORDER BY p.name,d.draft_id LIMIT 4),
   calls AS (
    SELECT call.promotion_id=$2 AS mine,rival.promotion_id AS "rivalId",rival.name AS "rivalName",
     d.show_name AS "showName",call.week_index AS "weekIndex",call.picked,${slotsSql("d")} AS slots,
     show.receipt_json AS receipt
    FROM ppw_main_event_calls call
    JOIN ppw_completed_shows show ON (show.world_id,show.show_id)=(call.world_id,call.show_id)
    JOIN ppw_booking_drafts d ON (d.world_id,d.draft_id)=(call.world_id,call.show_id)
    JOIN ppw_promotions rival ON rival.world_id=call.world_id AND rival.promotion_id=
     CASE WHEN call.promotion_id=$2 THEN call.target_promotion_id ELSE call.promotion_id END
    JOIN me w ON w.world_id=call.world_id
    WHERE call.world_id=$1 AND (call.promotion_id=$2 OR call.target_promotion_id=$2)
     AND ${publishedShowSql("show","w")} AND ${publishedRivalResultSql("show")}
    ORDER BY call.week_index DESC,call.show_id LIMIT 104
   ), forfeits AS (
    SELECT c.challenge_id AS id,c.forfeit AS kind,a.promotion_id AS "challengerId",a.name AS challenger,
     b.promotion_id AS "opponentId",b.name AS opponent,c.challenger_average::float8 AS "challengerAverage",
     c.opponent_average::float8 AS "opponentAverage",c.closed_week AS "closedWeek",c.forfeit_name AS name
    FROM ppw_ratings_challenges c JOIN me w ON w.world_id=c.world_id
    JOIN ppw_promotions a ON (a.world_id,a.promotion_id)=(c.world_id,c.challenger_id)
    JOIN ppw_promotions b ON (b.world_id,b.promotion_id)=(c.world_id,c.opponent_id)
    WHERE c.world_id=$1 AND c.status='SETTLED' AND c.forfeit IS NOT NULL
     AND c.challenger_average<>c.opponent_average AND (c.challenger_id=$2 OR c.opponent_id=$2)
     AND c.closed_week<w.week_index AND (w.phase<>'UPDATING' OR c.closed_week<w.week_index-1)
     AND c.closed_week>=w.week_index-$4
    ORDER BY c.closed_week DESC,c.challenge_id LIMIT 4
   ), last_shows AS (
    SELECT show.show_id AS "showId",coalesce(nullif(btrim(d.show_name),''),'Last week''s show') AS "showName",p.name AS "promotionName",
     (SELECT ${signJson} FROM ppw_crowd_signs raised WHERE (raised.world_id,raised.show_id,raised.promotion_id)=(show.world_id,show.show_id,$2)) AS sign
    FROM ppw_completed_shows show JOIN me w ON w.world_id=show.world_id
    JOIN ppw_booking_drafts d ON (d.world_id,d.draft_id)=(show.world_id,show.show_id)
    JOIN ppw_promotions p ON (p.world_id,p.promotion_id)=(show.world_id,show.promotion_id)
    JOIN ppw_promotion_controls rival ON (rival.world_id,rival.promotion_id)=(show.world_id,show.promotion_id) AND rival.active AND rival.player_id<>$3
    WHERE show.world_id=$1 AND show.promotion_id<>$2 AND (show.year-1)*52+show.week-1=w.week_index-1
     AND ${publishedShowSql("show","w")} AND ${publishedRivalResultSql("show")} ORDER BY p.name,show.show_id LIMIT 8
   ), signs AS (
    SELECT holder.name AS "promotionName",coalesce(nullif(btrim(d.show_name),''),'your show') AS "showName",${signJson} AS sign
    FROM ppw_crowd_signs raised JOIN me w ON w.world_id=raised.world_id
    JOIN ppw_completed_shows show ON (show.world_id,show.show_id)=(raised.world_id,raised.show_id) AND show.promotion_id=$2
    JOIN ppw_booking_drafts d ON (d.world_id,d.draft_id)=(show.world_id,show.show_id)
    JOIN ppw_promotions holder ON (holder.world_id,holder.promotion_id)=(raised.world_id,raised.promotion_id)
    WHERE raised.world_id=$1 AND (show.year-1)*52+show.week-1=w.week_index-1 ORDER BY raised.raised_at,holder.promotion_id LIMIT 16
   ), people AS (
    SELECT DISTINCT p->>'personId' AS id FROM announced a CROSS JOIN LATERAL jsonb_array_elements(a.slots) s
    CROSS JOIN LATERAL jsonb_array_elements(coalesce(s->'payload'->'sides','[]'::jsonb)) side
    CROSS JOIN LATERAL jsonb_array_elements(coalesce(side->'participants','[]'::jsonb)) p LIMIT 200
   )
   SELECT me.revision::float8 AS revision,me.week_index AS index,
    (me.phase='OPEN' AND me.preparation_week IS NULL AND me.next_lock_at>clock_timestamp()) AS open,
    coalesce((SELECT jsonb_agg(to_jsonb(x)) FROM announced x),'[]') AS announced,
    coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY x."weekIndex" DESC) FROM calls x),'[]') AS calls,
    coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY x."closedWeek" DESC) FROM forfeits x),'[]') AS forfeits,
    coalesce((SELECT jsonb_agg(to_jsonb(x)) FROM last_shows x),'[]') AS last_shows,
    coalesce((SELECT jsonb_agg(to_jsonb(x)) FROM signs x),'[]') AS signs,
    coalesce((SELECT jsonb_object_agg(person.person_id,person.name) FROM ppw_people person
     JOIN people ON people.id=person.person_id WHERE person.world_id=$1),'{}') AS names
   FROM me`,[scope.worldId,scope.promotionId,scope.playerId,BANNER_WEEKS]);
  if(!row)throw Error("Rival night access denied");
  const label=(people:readonly string[])=>people.map(id=>row.names[id]??"Unknown wrestler").join(" & ");
  const mainEvents=row.open?row.announced.flatMap(show=>{
   const main=announcedMainEvent(show.slots);
   if(!main)return [];
   const index=show.picked?main.sides.findIndex(side=>side.join("\n")===show.picked!.join("\n")):-1;
   return [{showId:show.showId,showName:show.showName?.trim()||(show.bookingClass==="PREMIUM"?"Premium event":"This week's show"),
    promotionName:show.promotionName,slotId:main.slotId,
    sides:main.sides.map(people=>({people,label:label(people)})),picked:index<0?null:index}];
  }):[];
  const records=new Map<string,RivalCallRecord>();
  for(const call of row.calls){
   const record=records.get(call.rivalId)??{promotionId:call.rivalId,promotionName:call.rivalName,
    yours:{right:0,total:0},theirs:{right:0,total:0},latest:null};
   records.set(call.rivalId,record);
   const outcome=settleMainEventCall(call.picked,call.slots,call.receipt);
   record.latest??={showName:call.showName?.trim()||"Last show",outcome,by:call.mine?"YOU":"THEM"};
   if(outcome==="VOID")continue;
   const tally=call.mine?record.yours:record.theirs;
   tally.total++;if(outcome==="RIGHT")tally.right++;
  }
  return {worldRevision:row.revision,canCall:row.open,mainEvents,records:[...records.values()],
   lastShows:row.last_shows,signs:row.signs,
   forfeits:row.forfeits.map(item=>{
    const challengerWon=item.challengerAverage>item.opponentAverage;
    return {challengeId:item.id,kind:item.kind,winner:challengerWon?item.challenger:item.opponent,
     loser:challengerWon?item.opponent:item.challenger,
     youWon:(challengerWon?item.challengerId:item.opponentId)===scope.promotionId,
     weeksLeft:Math.max(1,item.closedWeek+BANNER_WEEKS+1-row.index),name:item.name};
   })};
 });
}

const text=(value:unknown):value is string=>typeof value==="string"&&value.length>0&&value.length<=200;

export async function callMainEvent(pool:TransactionPool,scope:Scope,input:{
 requestId:string;expectedRevision:number;showId:string;picked:unknown}){
 const picked=Array.isArray(input.picked)&&input.picked.length>0&&input.picked.length<=12&&input.picked.every(text)?
  [...input.picked as string[]].sort():null;
 if(!picked||!text(input.showId))throw Error("Choose a side in the main event");
 return applyWorldCommand(pool,{...scope,requestId:input.requestId,expectedRevision:input.expectedRevision,
  requiresOpenWeek:true,commandType:"CALL_MAIN_EVENT",
  execute:async tx=>{
   const me=await owner(tx,scope);
   if(!me.open)throw Error("Main event calls close at World Lock");
   const [show]=await tx.query<Announced>(`${announcedSql} AND d.draft_id=$4`,
    [scope.worldId,scope.promotionId,scope.playerId,input.showId]);
   const main=show&&announcedMainEvent(show.slots);
   if(!show||!main||!main.sides.some(side=>side.join("\n")===picked.join("\n")))
    throw Error("That main event has changed");
   await tx.query(`INSERT INTO ppw_main_event_calls(world_id,show_id,promotion_id,player_id,target_promotion_id,
     week_index,slot_id,picked) VALUES($1,$2,$3,$4,$5,$6,$7,$8::text[])
    ON CONFLICT(world_id,show_id,promotion_id) DO UPDATE SET picked=excluded.picked,slot_id=excluded.slot_id,
     player_id=excluded.player_id,called_at=clock_timestamp()`,
    [scope.worldId,show.showId,scope.promotionId,scope.playerId,show.promotionId,me.index,main.slotId,picked]);
   return {showId:show.showId,picked};
  }});
}

/** A sign goes up after the show, at another player's published event. */
export async function raiseCrowdSign(pool:TransactionPool,scope:Scope,input:{
 requestId:string;expectedRevision:number;showId:string;sign:unknown;design:unknown}){
 const words=crowdSignWords(input.sign),design=input.design??"CARD";
 if(!words||!isSignDesign(design)||!text(input.showId))throw Error("A sign needs 2 to 40 characters and no links");
 return applyWorldCommand(pool,{...scope,requestId:input.requestId,expectedRevision:input.expectedRevision,
  requiresOpenWeek:true,commandType:"RAISE_CROWD_SIGN",
  execute:async tx=>{
   await owner(tx,scope);
   const [raised]=await tx.query<{sign:string}>(`
    INSERT INTO ppw_crowd_signs(world_id,show_id,promotion_id,player_id,sign,design)
    SELECT show.world_id,show.show_id,$2,$3,$5,$6 FROM ppw_completed_shows show JOIN ppw_worlds w USING(world_id)
    WHERE show.world_id=$1 AND show.show_id=$4 AND show.promotion_id<>$2
     AND ${publishedShowSql("show","w")} AND ${publishedRivalResultSql("show")}
     AND EXISTS(SELECT FROM ppw_promotion_controls rival WHERE (rival.world_id,rival.promotion_id)=
      (show.world_id,show.promotion_id) AND rival.active AND rival.player_id<>$3)
    ON CONFLICT(world_id,show_id,promotion_id) DO UPDATE SET sign=excluded.sign,design=excluded.design,raised_at=clock_timestamp()
    RETURNING sign`,[scope.worldId,scope.promotionId,scope.playerId,input.showId,words,design]);
   if(!raised)throw Error("Signs can only go up at another player's show");
   return {words,design};
  }});
}

/** The winner of a challenge puts their own name on one of the loser's shows. */
export async function nameForfeitShow(pool:TransactionPool,scope:Scope,input:{
 requestId:string;expectedRevision:number;challengeId:string;name:unknown}){
 const name=forfeitShowName(input.name);
 if(!name||!text(input.challengeId))throw Error("Use 3 to 40 letters, numbers and ordinary punctuation");
 return applyWorldCommand(pool,{...scope,requestId:input.requestId,expectedRevision:input.expectedRevision,
  requiresOpenWeek:true,commandType:"NAME_FORFEIT_SHOW",
  execute:async tx=>{
   const me=await owner(tx,scope);
   const [claim]=await tx.query<{loser:string}>(`
    SELECT CASE WHEN challenger_average>opponent_average THEN opponent_id ELSE challenger_id END AS loser
    FROM ppw_ratings_challenges WHERE world_id=$1 AND challenge_id=$2 AND status='SETTLED' AND forfeit='NAME_SHOW'
     AND forfeit_name IS NULL AND challenger_average<>opponent_average
     AND CASE WHEN challenger_average>opponent_average THEN challenger_id ELSE opponent_id END=$3
     AND closed_week<$4::integer AND closed_week>=$4::integer-$5::integer FOR UPDATE`,
    [scope.worldId,input.challengeId,scope.promotionId,me.index,BANNER_WEEKS]);
   if(!claim)throw Error("This forfeit has already been claimed or has run out");
   const [show]=await tx.query<{id:string;year:number;week:number}>(`
    UPDATE ppw_booking_drafts d SET show_name=$4 WHERE d.world_id=$1 AND d.draft_id=(
     SELECT next.draft_id FROM ppw_booking_drafts next WHERE next.world_id=$1 AND next.promotion_id=$2
      AND next.status='DRAFT' AND next.booking_class='REGULAR' AND (next.year-1)*52+next.week-1>=$3
     ORDER BY next.year,next.week,next.draft_id LIMIT 1)
    RETURNING d.draft_id AS id,d.year,d.week`,[scope.worldId,claim.loser,me.index,name]);
   if(!show)throw Error("They have no regular show planned yet. Try again once they do");
   await tx.query(`UPDATE ppw_ratings_challenges SET forfeit_name=$3,forfeit_show_id=$4
    WHERE world_id=$1 AND challenge_id=$2`,[scope.worldId,input.challengeId,name,show.id]);
   return {name,year:show.year,week:show.week};
  }});
}
