import type {DeliveryStatus} from "./show-delivery.js";
/** Partner obligations from certified episodes, not private booking plans.
 * Guaranteed weekly pay remains in force; only performance bonuses and the
 * broadcaster's published opinion respond to delivery and ratings.
 */
import {broadcasterRatingTarget,COMMERCIAL_COMPANIES} from "./commercial-offers.js";
export type BroadcastDelivery="ON_TARGET"|"WATCH"|"BELOW_TARGET"|"OFF_SLOT"|"NO_TV"|"LEGACY"|"OFF_WEEK"|"SHORT_PROGRAMME"|"SLOT_OVERRUN";
export type BroadcastMilestone="WARNING"|"FINAL_WARNING"|"RECOVERED"|null;
export interface BroadcastNetworkTerms{
 dealId:string;offerCode:string;tier:string;startWeekIndex:number;endWeekIndex:number;
 airingDay:number|null;airingHour:number|null;agreedReach?:number|null;
 /** Contracted regular-show recurrence (same rows used by the PPW calendar). */
 regularSchedule?:readonly {cadenceWeeks:number;anchorWeek:number}[];
}
export interface CertifiedNetworkWeek{
 weekIndex:number;showId:string;showDay:number|null;
 audienceFormat:"TV"|"PPV"|null;rating:number|null;
 gainedAudience?:boolean;
 programmeStatus?:DeliveryStatus|null;
}
export interface BroadcastNetworkReview{
 dealId:string;offerCode:string;reviewWeekIndex:number;
 target:number;rating:number|null;showId:string|null;status:BroadcastDelivery;
 missedConsecutively:number;previousMisses:number;milestone:BroadcastMilestone;
 slotWinStreak?:number;
 bonusEligible:boolean;
 programmeStatus?:DeliveryStatus;
}
/** Human wording for the very same regular TV series that drive reviews. */
export function broadcastScheduleLabel(series:BroadcastNetworkTerms["regularSchedule"]|null){
 if(!series?.length)return "Weekly TV";
 if(series.length>1)return "Multiple TV series";
 const cadence=series[0]!.cadenceWeeks;
 return cadence===1?"Weekly TV":cadence===2?"Every other week":
  "Every "+cadence+" weeks";
}
const missed=(s:BroadcastDelivery)=>s==="BELOW_TARGET"||s==="OFF_SLOT"||s==="NO_TV"||s==="SHORT_PROGRAMME"||s==="SLOT_OVERRUN";
export function broadcastWeekScheduled(series:BroadcastNetworkTerms["regularSchedule"],index:number){
 // Legacy deals without imported show series retain original weekly rules.
 return !series?.length||series.some(s=>index>=s.anchorWeek&&
  (index-s.anchorWeek)%s.cadenceWeeks===0);
}
function delivery(terms:BroadcastNetworkTerms,e:CertifiedNetworkWeek|undefined,
 target:number,weekIndex:number):BroadcastDelivery{
 if(!broadcastWeekScheduled(terms.regularSchedule,weekIndex))return "OFF_WEEK";
 if(!e||e.audienceFormat==="PPV")return "NO_TV";
 if(terms.airingDay!==null&&e.showDay!==terms.airingDay)return "OFF_SLOT";
 if(e.audienceFormat===null||e.rating===null)return "LEGACY";
 if(e.programmeStatus==="SHORT")return "SHORT_PROGRAMME";
 if(e.programmeStatus==="OVERRUN")return "SLOT_OVERRUN";
 if(e.rating<target*.8-1e-9)return "BELOW_TARGET";
 return e.rating<target-1e-9?"WATCH":"ON_TARGET";
}
export function assessBroadcastNetwork(terms:BroadcastNetworkTerms,
 episodes:readonly CertifiedNetworkWeek[],reviewWeekIndex:number):BroadcastNetworkReview|null{
 if(!terms.dealId||!terms.offerCode||
  !Number.isSafeInteger(reviewWeekIndex)||reviewWeekIndex<0||
  !Number.isSafeInteger(terms.startWeekIndex)||
  !Number.isSafeInteger(terms.endWeekIndex)||
  terms.startWeekIndex>terms.endWeekIndex||
  (terms.airingDay!==null&&(!Number.isInteger(terms.airingDay)||
   terms.airingDay<1||terms.airingDay>7))||
  (terms.airingHour!==null&&(!Number.isInteger(terms.airingHour)||
   terms.airingHour<0||terms.airingHour>23))||
  (terms.regularSchedule!==undefined&&(!Array.isArray(terms.regularSchedule)||
   terms.regularSchedule.length>16||terms.regularSchedule.some(s=>
    !Number.isSafeInteger(s.cadenceWeeks)||s.cadenceWeeks<1||s.cadenceWeeks>260||
    !Number.isSafeInteger(s.anchorWeek)||s.anchorWeek<0))))
  throw new Error("Invalid broadcast obligations");
 if(reviewWeekIndex<terms.startWeekIndex||reviewWeekIndex>terms.endWeekIndex)return null;
 const target=broadcasterRatingTarget(terms.offerCode,terms.tier,terms.agreedReach);
 const evidence=new Map<number,CertifiedNetworkWeek>();
 for(const e of episodes){
  if(!Number.isSafeInteger(e.weekIndex)||!e.showId||
   e.showId.length>200||e.weekIndex<terms.startWeekIndex||
   e.weekIndex>reviewWeekIndex||e.weekIndex<reviewWeekIndex-52||
   (e.showDay!==null&&(!Number.isInteger(e.showDay)||
    e.showDay<1||e.showDay>7))||
   (e.rating!==null&&(!Number.isFinite(e.rating)||e.rating<0||e.rating>10))||
   evidence.has(e.weekIndex))throw new Error("Invalid or duplicate certified network evidence");
  evidence.set(e.weekIndex,e);
 }
 const streak=(at:number,matches:(status:BroadcastDelivery,e?:CertifiedNetworkWeek)=>boolean)=>{
  let n=0;
  // Count scheduled TV deliveries, not empty calendar weeks; at most five
  // due episodes over the last year. The DB remains bounded to five receipts.
  for(let w=at;w>=Math.max(terms.startWeekIndex,at-52)&&n<5;w--){
   if(!broadcastWeekScheduled(terms.regularSchedule,w))continue;
   const e=evidence.get(w);
   if(!matches(delivery(terms,e,target,w),e))break;
   n++;
  }
  return n;
 };
 const current=evidence.get(reviewWeekIndex);
 const status=delivery(terms,current,target,reviewWeekIndex);
 const missedConsecutively=streak(reviewWeekIndex,missed);
 const previousMisses=reviewWeekIndex===terms.startWeekIndex?0:
  streak(reviewWeekIndex-1,missed);
 const slotWinStreak=streak(reviewWeekIndex,(status,e)=>
  !!e?.gainedAudience&&(status==="ON_TARGET"||status==="WATCH"||status==="BELOW_TARGET"));
 const milestone:BroadcastMilestone=status==="OFF_WEEK"?null:
  missedConsecutively===3&&previousMisses<3?"WARNING":
  missedConsecutively===5&&previousMisses<5?"FINAL_WARNING":
  status==="ON_TARGET"&&previousMisses>=3?"RECOVERED":null;
 return {dealId:terms.dealId,offerCode:terms.offerCode,reviewWeekIndex,
  target,rating:["LEGACY","NO_TV","OFF_WEEK"].includes(status)?null:current?.rating??null,
  showId:current?.showId??null,status,missedConsecutively,previousMisses,slotWinStreak,
  ...(current?.programmeStatus?{programmeStatus:current.programmeStatus}:{}),
  milestone,bonusEligible:["ON_TARGET","WATCH","LEGACY"].includes(status)};
}
const voices:Record<string,{strong:string;low:string;slot:string;warning:string;return:string}>={
 BROADCAST_STABLE:{strong:"Consistency delivers. That's a schedule we can build around.",
  low:"Reliability is half the story. The audience has to follow.",
  slot:"Our viewers know when to tune in. Honour the agreed night.",
  warning:"Three disappointing weeks demand an immediate correction.",
  return:"That's the return to form we wanted to see."},
 BROADCAST_GROWTH:{strong:"That momentum is exactly why we wanted this show.",
  low:"Viewers can stream anything. Win back their attention.",
  slot:"A surprise schedule change is how viewers lose the thread.",
  warning:"The trend is going the wrong way. Find a new spark.",
  return:"Now that's the trajectory we signed up for."},
 BROADCAST_TV:{strong:"The audience delivered. Prime time was earned tonight.",
  low:"Prime time is a privilege. Our ratings desk wants answers.",
  slot:"Our prime-time slot is not optional. Put the show where it belongs.",
  warning:"Three misses. The board expects a credible turnaround.",
  return:"That is the prime-time result we demand."},
 BROADCAST_INDIE:{strong:"That's the crowd we know. Keep it loud.",
  low:"We love wrestling, but the numbers still matter.",
  slot:"The fans deserve to know when you're on the air.",
  warning:"This is your warning bell. Give the crowd a reason to return.",
  return:"Now that's more like it. Good wrestling finds its people."},
 BROADCAST_ARCHIVE:{strong:"A strong episode people will come back to.",
  low:"A library needs episodes people actually want to watch.",
  slot:"The agreed premiere night matters to our subscribers.",
  warning:"We need stronger premieres, not just a fuller catalogue.",
  return:"A proper addition to the archive. Keep that standard."},
 BROADCAST_GLOBAL:{strong:"A global audience expects landmark television. You delivered.",
  low:"The numbers are beneath the reach of this platform.",
  slot:"We do not move the world's appointment without an agreement.",
  warning:"Our global slot has missed expectations three weeks running.",
  return:"That is the global-level performance we signed for."}
};
export function broadcasterReaction(r:BroadcastNetworkReview):string{
 const p=voices[r.offerCode]??{
  strong:COMMERCIAL_COMPANIES[r.offerCode]?.voice??"We will review the confirmed audience and schedule.",
  return:"That's the audience recovery we were looking for.",
  warning:"The last run of broadcasts missed our expectations. We need a turnaround.",
  slot:"Our audience expects the agreed time. Keep the next broadcast in its slot.",
  low:"We need stronger audience figures from the next broadcast."
 };
 return r.status==="OFF_WEEK"?"No broadcast was due under our agreed schedule. We'll review the next scheduled episode.":
  r.milestone==="RECOVERED"?p.return:
  r.milestone==="WARNING"||r.milestone==="FINAL_WARNING"?p.warning:
  r.status==="OFF_SLOT"?p.slot:
  r.status==="SHORT_PROGRAMME"?"The episode finished well short of the agreed programme. We need a fuller next broadcast.":
  r.status==="SLOT_OVERRUN"?"The episode materially overran the agreed slot. Leave room for the broadcast to finish on time.":
  r.programmeStatus==="MARGINAL"?"The episode ran close to its timing allowance. Review the running order before the next broadcast.":
  r.status==="BELOW_TARGET"||r.status==="NO_TV"?p.low:
  r.status==="LEGACY"?"We will judge the next fully reported broadcast.":p.strong;
}
