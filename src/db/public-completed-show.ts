import type {CrowdSign} from "../domain/rival-night.js";
import {seriesNight} from "../domain/show-calendar.js";
import {stipulationLabel,readMatchStipulation} from "../domain/match-stipulations.js";
import {publishedRivalResultSql,publishedShowSql} from "./published-show-sql.js";
import { publicStoryBlueprintName } from "../domain/story-blueprints.js";
/** Spectator read of verified results from another promotion.
 * Only certified outcomes and public match information; no future booking,
 * contracts, staff notes, private backstage data or Groq commentary.
 */
import type {TransactionPool} from "./transaction.js";
import {withSqlClient} from "./postgres.js";
import {readCardParticipants} from "../domain/card-participants.js";
import {readCanonicalMatchLayout,requireSupportedScoringLayout} from "../domain/match-sides.js";
import {certifiedTeamNames,matchSideBillings,matchWinnerBilling} from "../domain/show-match-story.js";
import {validateCompletedShowReceipt,type CompletedShowReceipt}
 from "../domain/completed-show-receipt.js";
export interface PublicShowEntry{
 slotId:string;position:number;type:"MATCH"|"SEGMENT";headline:string;
 outcome:string;winner:string|null;ratingStars:number|null;crowdResponse:number;programme?:string;
}
export interface PublicCompletedShow{
 broadcastDate?:string;
 showId:string;promotionName:string;showName:string;year:number;week:number;
 bookingClass:"REGULAR"|"PREMIUM";
 audienceFormat:"TV"|"PPV"|null;
 householdRating:number|null;
 ppvBuys:number|null;
 crowdResponse:number;entries:PublicShowEntry[];
 /** Present only when another player runs this promotion. */
 sign?:CrowdSign|null;
}
export async function readPublicCompletedShow(pool:TransactionPool,input:{
 worldId:string;playerId:string;viewerPromotionId:string;
 targetPromotionId:string;showId:string
}):Promise<PublicCompletedShow>{
 if(!Object.values(input).every(s=>typeof s==="string"&&s.trim()&&s.length<=200)||
  input.viewerPromotionId===input.targetPromotionId)
  throw new Error("A rival's completed show must be selected");
 return withSqlClient(pool,async tx=>{
  const shows=await tx.query<{receipt_json:unknown;show_name:string|null;booking_class:string;show_day:number|null;show_series_id:string|null;network_day:number|null;
   promotion_name:string;year:number;week:number;crowd_response:number|string;
   audience_format:string|null;tv_household_rating:string|null;ppv_buys:string|number|null;human:boolean;sign:CrowdSign|null}>([
   "SELECT c.receipt_json,d.show_name,d.booking_class,p.name AS promotion_name,",
   "d.show_day,d.show_series_id,(e.programme_delivery->>'networkDay')::integer AS network_day,",
   "c.year,c.week,c.crowd_response,e.audience_format,e.tv_household_rating::text,e.ppv_buys,",
   "EXISTS(SELECT FROM ppw_promotion_controls rival WHERE (rival.world_id,rival.promotion_id)=(c.world_id,c.promotion_id)",
   "AND rival.active AND rival.player_id<>$2) AS human,",
   "(SELECT raised.sign FROM ppw_crowd_signs raised WHERE (raised.world_id,raised.show_id,raised.promotion_id)=(c.world_id,c.show_id,$3)) AS sign",
   "FROM ppw_completed_shows c",
   "JOIN ppw_worlds w ON w.world_id=c.world_id",
   "JOIN ppw_booking_drafts d ON d.world_id=c.world_id AND d.draft_id=c.show_id",
   "JOIN ppw_promotions p ON p.world_id=c.world_id AND p.promotion_id=c.promotion_id",
   "LEFT JOIN ppw_show_economics e ON (e.world_id,e.show_id)=(c.world_id,c.show_id)",
   "AND e.promotion_id=c.promotion_id AND (e.year,e.week)=(c.year,c.week)",
   "JOIN ppw_promotion_controls viewer ON viewer.world_id=c.world_id",
   "AND viewer.player_id=$2 AND viewer.promotion_id=$3 AND viewer.active",
   "JOIN ppw_memberships member ON member.world_id=c.world_id",
   "AND member.player_id=$2 AND member.status='ACTIVE'",
   "WHERE c.world_id=$1 AND c.promotion_id=$4 AND c.show_id=$5",
   `AND ${publishedShowSql("c","w")}`,
   `AND ${publishedRivalResultSql("c")} LIMIT 1`
  ].join(" "),[input.worldId,input.playerId,input.viewerPromotionId,
   input.targetPromotionId,input.showId]);
  if(shows.length!==1)throw new Error("Rival completed results unavailable");
  const show=shows[0]!;
  const result=validateCompletedShowReceipt(show.receipt_json as CompletedShowReceipt);
  if(result.worldId!==input.worldId||result.promotionId!==input.targetPromotionId||
   result.showId!==input.showId||result.year!==show.year||result.week!==show.week)
   throw new Error("Completed World receipt does not match the selected show");
  const slots=await tx.query<{slot_id:string;kind:string;position:number;
   payload:unknown;rating_stars:number|string|null;story_json:unknown|null;blueprint_id:string|null;payoff:string|null;team_names:unknown;story_continued:boolean}>([
   "SELECT slot.slot_id,slot.kind,slot.position,slot.payload,",
   "facts.rating_stars,angle.story_json,story.blueprint_id,story.payoff,evidence.evidence_json->'teamNames' AS team_names,",
   "EXISTS(SELECT 1 FROM ppw_programme_resolved_activities activity",
   "WHERE activity.world_id=slot.world_id AND activity.show_id=slot.draft_id",
   "AND activity.promotion_id=$3 AND activity.slot_id=slot.slot_id AND activity.story_continued) AS story_continued",
   "FROM ppw_card_slots slot",
   "LEFT JOIN ppw_completed_match_evidence evidence ON (evidence.world_id,evidence.show_id,evidence.match_id)=",
   "(slot.world_id,slot.draft_id,slot.slot_id)",
   "LEFT JOIN LATERAL (SELECT coalesce(p.certified_blueprint_id,p.creative_intent->>'blueprintId') AS blueprint_id,f.payoff",
   "FROM ppw_programme_match_activities l JOIN ppw_programmes p",
   "ON (p.world_id,p.promotion_id,p.programme_id)=(l.world_id,l.promotion_id,l.programme_id)",
   "AND p.ai_authored JOIN ppw_programme_resolved_activities a",
   "ON (a.world_id,a.promotion_id,a.programme_id,a.show_id,a.slot_id)=",
   "(l.world_id,l.promotion_id,l.programme_id,l.draft_id,l.slot_id)",
   "LEFT JOIN ppw_programme_finales f ON (f.world_id,f.promotion_id,f.programme_id,f.show_id,f.slot_id)=",
   "(a.world_id,a.promotion_id,a.programme_id,a.show_id,a.slot_id) AND f.resolved_week_index IS NOT NULL",
   "WHERE l.world_id=slot.world_id AND l.draft_id=slot.draft_id AND l.slot_id=slot.slot_id",
   "ORDER BY l.programme_id LIMIT 1) story ON true",
   "LEFT JOIN ppw_completed_match_report_facts facts ON",
   "facts.world_id=slot.world_id AND facts.show_id=slot.draft_id",
   "AND facts.match_id=slot.slot_id",
   "LEFT JOIN ppw_completed_show_segments angle ON",
   "angle.world_id=slot.world_id AND angle.show_id=slot.draft_id",
   "AND angle.slot_id=slot.slot_id",
   "WHERE slot.world_id=$1 AND slot.draft_id=$2",
   "ORDER BY slot.position LIMIT 101"
  ].join(" "),[input.worldId,input.showId,input.targetPromotionId]);
  if(slots.length>100||slots.length!==result.matches.length+result.segments.length)
   throw new Error("Completed World card and result count differ");
  const ids=[...new Set(slots.flatMap(x=>readCardParticipants(x.payload)
   .map(p=>p.personId)))];
  if(ids.length>200)throw new Error("Spectator result talent limit exceeded");
  const people=ids.length?await tx.query<{person_id:string;name:string}>(
   "SELECT person_id,name FROM ppw_people WHERE world_id=$1"+
   " AND person_id=ANY($2::text[])",[input.worldId,ids]):[];
  const names=new Map(people.map(p=>[p.person_id,p.name]));
  const name=(id:string)=>names.get(id)??"Unknown wrestler";
  const bySlot=new Map(slots.map(s=>[s.slot_id,s]));
  const entries:PublicShowEntry[]=[];
  const chapter=(slot:typeof slots[number])=>{
   const title=slot.blueprint_id&&publicStoryBlueprintName(slot.blueprint_id);
   if(slot.story_continued)return {programme:title?title+" · Rivalry continues":"Rivalry continues"};
   return title?{programme:title+(slot.payoff?" · Finale":"")}:{};
  };
  for(const match of result.matches){
   const slot=bySlot.get(match.matchId);
   if(!slot||slot.kind!=="MATCH"||slot.position!==match.position)
    throw new Error("Completed match was altered");
   const layout=readCanonicalMatchLayout(slot.payload);
   const format=requireSupportedScoringLayout(layout);
   const stipulation=readMatchStipulation((slot.payload as {stipulation?:unknown}).stipulation,format);
   const billing=format==="BATTLE_ROYAL"?layout.participants.length+"-person battle royal · ":
    stipulation!=="STANDARD"?stipulationLabel(stipulation)+" · ":layout.ruleset==="ELIMINATION"?"Elimination · ":"";
   const sides=layout.sides.map(side=>side.participants.map(p=>name(p.personId)));
   const winningSide=layout.sides.find(side=>side.sideId===match.actualWinnerSide);
   const teams=layout.family==="TEAMS"?certifiedTeamNames(slot.team_names,sides):undefined;
   const billingContext={sides,winnerNames:winningSide?.participants.map(p=>name(p.personId))??[],teamNames:teams};
   const winner=matchWinnerBilling(billingContext)||null;
   const rating=slot.rating_stars===null?null:Number(slot.rating_stars);
   if(rating!==null&&(!Number.isFinite(rating)||rating<0||rating>5))
    throw new Error("Invalid public match rating");
   entries.push({slotId:match.matchId,position:match.position,type:"MATCH",
    headline:billing+matchSideBillings(billingContext).join(" vs "),outcome:match.actualFinish,
    winner,ratingStars:rating,crowdResponse:match.crowdResponse,...chapter(slot)});
  }
  for(const angle of result.segments){
   const slot=bySlot.get(angle.slotId);
   if(!slot||slot.kind!=="SEGMENT"||slot.position!==angle.position)
    throw new Error("Completed segment was altered");
   const story=slot.story_json&&typeof slot.story_json==="object"&&!Array.isArray(slot.story_json)?
    slot.story_json as {headline?:unknown}:null;
   entries.push({slotId:angle.slotId,position:angle.position,type:"SEGMENT",
    headline:typeof story?.headline==="string"?story.headline:
     angle.kind.replaceAll("_"," ").toLowerCase(),
    outcome:angle.outcome,winner:null,ratingStars:null,crowdResponse:angle.crowdResponse,...chapter(slot)});
  }
  entries.sort((a,b)=>a.position-b.position);
  const bookingClass=show.booking_class==="PREMIUM"?"PREMIUM" as const:"REGULAR" as const;
  const audienceFormat=show.audience_format==="TV"?"TV" as const:show.audience_format==="PPV"?"PPV" as const:null;
  const householdRating=bookingClass==="REGULAR"&&audienceFormat==="TV"&&show.tv_household_rating!==null
   ?Number(show.tv_household_rating):null;
  const ppvBuys=bookingClass==="PREMIUM"&&audienceFormat==="PPV"&&show.ppv_buys!==null
   ?Number(show.ppv_buys):null;
  const normal=seriesNight(show.promotion_name,show.show_series_id);
  const day=show.show_day;
  const weekdays=["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
  const broadcastDate=day&&bookingClass==="REGULAR"&&audienceFormat==="TV"?
   weekdays[day-1]+(show.network_day&&day!==show.network_day?" · outside agreed slot":
    show.network_day&&normal&&day!==normal?" · network slot replaces "+weekdays[normal-1]:""):undefined;
  return {showId:input.showId,promotionName:show.promotion_name,...(broadcastDate?{broadcastDate}:{}),
   showName:show.show_name?.trim()||(bookingClass==="PREMIUM"?"Premium event":"Completed show"),
   year:show.year,week:show.week,bookingClass,audienceFormat,householdRating,ppvBuys,
   crowdResponse:Number(show.crowd_response),entries,...(show.human?{sign:show.sign}:{})};
 });
}
