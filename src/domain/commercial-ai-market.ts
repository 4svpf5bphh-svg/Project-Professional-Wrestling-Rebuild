/** Certified-audience auction for the World’s finite fictional commercial slots.
 * At most one AI broadcaster and one AI sponsor can sign per rollover. Existing
 * human and AI contracts remain protected; player negotiations remain manual.
 * No database access or random calls: equal bids use the World’s deterministic arbitration seed.
 */
import {seededPromotionRank,type ArbitrationContext} from "./resource-arbitration.js";
import {EXPANDED_COMMERCIAL_PARTNERS} from "./commercial-expansion.js";
import {commercialOffers,incumbentOpeningOffers,COMMERCIAL_COMPANIES,
 certifiedPremiumSponsorLift,certifiedCircuitSponsorLift,type CommercialEvidence,
 type CommercialKind,type CommercialOffer} from "./commercial-offers.js";

export type AiCommercialCandidate=CommercialEvidence&{
 promotion_id:string;active_kinds:readonly string[];
 /** Current real cash and next-week recurring obligations; no invented event receipts. */
 cashReserve?:number;weeklyCommittedCost?:number;
};
export type AiCommercialAward<T extends AiCommercialCandidate=AiCommercialCandidate>={
 promotion:T;offer:CommercialOffer;
};
const priorities:Readonly<Record<CommercialKind,readonly string[]>>={
 BROADCAST:["BROADCAST_GLOBAL","BROADCAST_TV","BROADCAST_GROWTH",
  "BROADCAST_ARCHIVE","BROADCAST_INDIE","BROADCAST_STABLE","BROADCAST_APEX_STREAM",
  "BROADCAST_METRO_CABLE","BROADCAST_CIRCUIT_ONE","BROADCAST_PULSE_STREAM",
  ...EXPANDED_COMMERCIAL_PARTNERS.filter(p=>p.kind==="BROADCAST").map(p=>p.code)],
 SPONSOR:["SPONSOR_LUXURY","SPONSOR_TECH","SPONSOR_PARTNER",
  "SPONSOR_GEAR","SPONSOR_FOOD","SPONSOR_LOCAL",
  ...EXPANDED_COMMERCIAL_PARTNERS.filter(p=>p.kind==="SPONSOR").map(p=>p.code)]
};
const tierRank:Readonly<Record<string,number>>={
 LOCAL:0,INDEPENDENT:1,RISING:2,NATIONAL:3,GLOBAL:4
};
/** Partners weigh certified audience differently, rather than choosing the
 * first alphabetically sorted promotion. No fictitious Hardcore evidence. */
export function commercialPartnerFit(p:CommercialEvidence,code:string):number{
 const crowd=Math.max(0,Math.min(100,p.averageCrowd??0));
 const shows=Math.max(0,Math.min(12,p.completedShows));
 const rating=p.recentTvEpisodes!==undefined&&p.recentTvEpisodes>=2&&
  typeof p.averageTvRating==="number"&&Number.isFinite(p.averageTvRating)?
   Math.max(0,Math.min(20,p.averageTvRating)):null;
 const style=COMMERCIAL_COMPANIES[code]?.style;
 // Sponsors value genuine PPV transactions, not planned or streaming buys.
 const premium=certifiedPremiumSponsorLift(p)/.12;
 const circuit=certifiedCircuitSponsorLift(p)*150;
 if(code.startsWith("BROADCAST_"))
  return (rating===null?0:80+rating*20)+crowd*.2+shows*.2;
 if(style==="DIGITAL")return crowd*.6+(rating??0)*25+shows*.5+
  premium*18+circuit;
 if(style==="PRESTIGE")return crowd+(tierRank[p.tier]??0)*8+
  (rating??0)*2+premium*30+circuit;
 if(style==="UTILITY")return crowd*.7+shows*1.6+premium*8+circuit;
 if(style==="SPORT")return crowd+shows*.5+(rating??0)*3+premium*12+circuit;
 return crowd+shows*.3+premium*8+circuit;
}
export function compareCommercialTie(context:ArbitrationContext,code:string,a:string,b:string){
 const rank=(promotionId:string)=>seededPromotionRank("ppw-sealed-market-v1",context,"COMMERCIAL",code,promotionId);
 const first=rank(a),second=rank(b);
 return first<second?-1:first>second?1:0;
}
/** Lower guarantees are legitimate distribution trade-offs, provided the
 * promotion can fund the deal and retain a full season's reserve at the
 * proposed recurring burn. This is a conservative AI decision test, not
 * a new income floor, expense, forecast or human offer restriction.
 * Current payroll and staff are held constant; future event revenue is
 * not assumed. A genuinely cancelled/zero-income business may recover. */
export const AI_BROADCAST_RESERVE_WEEKS=52;
export function acceptableAiCommercialOffer(p:CommercialEvidence&{
 cashReserve?:number;weeklyCommittedCost?:number;
},offer:CommercialOffer):boolean{
 if(offer.kind!=="BROADCAST"||p.weeklyMediaIncome===null||
  offer.weeklyIncome>=p.weeklyMediaIncome)return true;
 const {cashReserve,weeklyCommittedCost,weeklySponsorIncome}=p;
 if(typeof cashReserve!=="number"||!Number.isFinite(cashReserve)||
  typeof weeklyCommittedCost!=="number"||!Number.isFinite(weeklyCommittedCost)||
  weeklyCommittedCost<0||typeof weeklySponsorIncome!=="number"||
  !Number.isFinite(weeklySponsorIncome)||weeklySponsorIncome<0)return false;
 const burn=Math.max(0,weeklyCommittedCost-weeklySponsorIncome-offer.weeklyIncome);
 return cashReserve>=burn*(offer.termWeeks+AI_BROADCAST_RESERVE_WEEKS);
}

export function awardAiCommercialPartners<T extends AiCommercialCandidate>(
 candidates:readonly T[],occupied:ReadonlySet<string>,context:ArbitrationContext,opening=false
):AiCommercialAward<T>[]{
 const qualified=candidates.map(p=>({promotion:p,offers:opening?incumbentOpeningOffers(p):commercialOffers(p)}));
 const awards:AiCommercialAward<T>[]=[];
 for(const kind of ["BROADCAST","SPONSOR"] as const){
  for(const code of priorities[kind]){
   if(occupied.has(code))continue;
   const bidders=qualified.flatMap(({promotion,offers})=>{
    if(promotion.active_kinds.includes(kind))return [];
    const offer=offers.find(o=>o.code===code&&acceptableAiCommercialOffer(promotion,o));
    return offer?[{promotion,offer,score:opening?
     (tierRank[promotion.tier]??0)*100+(promotion.mediaReach??0):commercialPartnerFit(promotion,code)}]:[];
   });
   if(!bidders.length)continue;
   bidders.sort((a,b)=>b.score-a.score||
    compareCommercialTie(context,code,a.promotion.promotion_id,b.promotion.promotion_id));
   awards.push({promotion:bidders[0]!.promotion,offer:bidders[0]!.offer});
   break;
  }
 }
 return awards;
}

/** Shared sealed human bid adjudication. Preserves the existing auction ordering
 * and occupied inventory, with a defensive one-kind-per-promotion guard.
 * The SQL caller remains responsible for membership and date eligibility. */
export function awardSealedCommercialBids<T extends {
 offer_code:string;promotion_id:string;kind:CommercialKind;audience_fit:number;eligible:boolean;
}>(pending:readonly T[],taken:Set<string>,
 aiBids:ReadonlyMap<string,{score:number;promotionId:string}>,context:ArbitrationContext):T[]{
 const claimedKinds=new Set<string>();
 return pending.filter(offer=>offer.eligible).sort((a,b)=>
  a.offer_code.localeCompare(b.offer_code)||b.audience_fit-a.audience_fit||
  compareCommercialTie(context,a.offer_code,a.promotion_id,b.promotion_id)).filter(offer=>{
  const kind=offer.promotion_id+":"+offer.kind;
  if(taken.has(offer.offer_code)||claimedKinds.has(kind))return false;
  const rival=aiBids.get(offer.offer_code);
  if(rival&&(rival.score>offer.audience_fit||
   (rival.score===offer.audience_fit&&compareCommercialTie(context,offer.offer_code,rival.promotionId,offer.promotion_id)<0)))return false;
  taken.add(offer.offer_code);claimedKinds.add(kind);
  return true;
 });
}
