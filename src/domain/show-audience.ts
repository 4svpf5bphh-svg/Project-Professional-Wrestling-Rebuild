/** Deterministic show audience. A rating is the share of a modeled
 * 125-million household TV universe, NOT a viewer count; estimated viewers
 * are separate. Premium distribution is currently modeled as PPV. No money
 * or wrestler/popularity effects occur here.
 */
import {originalProductionCost,type EventType,type ShowTier} from "./legacy-show-economics.js";
export interface ShowAudienceInput{
 tier:ShowTier;eventType:EventType;mediaReach:number;awareness:number;
 liveStrength:number;loyalty:number;wrestlingInterest:number;
 expectedDemand:number;averageMatchRating:number;
 premiumBooking?:PremiumBookingDemand;
 audienceLossPercent?:number;
 /** MPR11.9: certified evidence of the show itself, for regular TV only. */
 tvForm?:TvShowForm;
}
export interface TvShowForm{
 averageStars:number;crowd:number;
 /** The promotion's own recent certified shows (up to six), if any. */
 recent:{averageStars:number;crowd:number;previousCrowd:number}|null;
}
/** MPR11.9 (owner, 19 Dec): TV ratings move with the show. Tonight's card
 * (match quality, and hot angles and star power through the crowd) is
 * compared with the promotion's OWN recent shows, plus last week's
 * momentum. Measuring against its own form keeps each promotion's average
 * rating, and so its average sponsor income, where it was: a great night
 * lifts the rating and a weak one drops it. Bounded to ±35%.
 */
export function tvFormMultiplier(f:TvShowForm):number{
 const r=f.recent;
 const values=[f.averageStars,f.crowd,...(r?[r.averageStars,r.crowd,r.previousCrowd]:[])];
 if(!values.every(Number.isFinite)||[f.averageStars,r?.averageStars??0].some(v=>v<0||v>5)||
  [f.crowd,r?.crowd??0,r?.previousCrowd??0].some(v=>v<0||v>100))
  throw new Error("Invalid TV show form evidence");
 if(!r)return 1;
 const form=1+.6*(f.averageStars-r.averageStars)+.025*(f.crowd-r.crowd)+
  .008*(r.previousCrowd-r.crowd);
 return cap(form,.65,1.35);
}
export interface PremiumBookingDemand{
 headliners:number;programmeHeat:number;titlePrestige:number;recentEvents:number;
}
/** Shared final-two-match billing for authorised forecasts and settlement. */
export function premiumBookingFromMatches(matches:readonly {
 talent:readonly {recognition:number;popularity:number;localFollowing?:number|null}[];
 programmeHeat?:number;titlePrestige?:number;
}[],recentEvents:number):PremiumBookingDemand{
 const lastTwo=matches.slice(-2);
 const attractions=lastTwo.map(bout=>Math.max(20,...bout.talent.map(person=>
  cap(person.recognition*.53+person.popularity*.47+cap(person.localFollowing??0,-3,3)*1.4,0,100))));
 return {headliners:attractions.length===2?attractions[1]!*.7+attractions[0]!*.3:attractions[0]??40,
  programmeHeat:Math.max(0,...lastTwo.map(bout=>bout.programmeHeat??0)),
  titlePrestige:Math.max(0,...lastTwo.map(bout=>bout.titlePrestige??0)),recentEvents};
}
export function premiumBookingMultiplier(event:PremiumBookingDemand):number{
 if([event.headliners,event.programmeHeat,event.titlePrestige].some(v=>!Number.isFinite(v)||v<0||v>100)||
  !Number.isSafeInteger(event.recentEvents)||event.recentEvents<0)
  throw Error("Invalid premium demand evidence");
 const hype=.58+event.headliners*.0047+Math.max(0,event.programmeHeat-35)*.0038+event.titlePrestige*.0018;
 const saturation=1-Math.min(.34,event.recentEvents*.105);
 return Math.max(.43,Math.min(1.48,hype*saturation));
}
export interface ShowAudienceReceipt{
 format:"TV"|"PPV";householdRating:number|null;
 estimatedViewers:number|null;ppvBuys:number|null;
}
const cap=(n:number,low:number,high:number)=>Math.max(low,Math.min(high,n));
const viewersPerRatingPoint=125_000_000*1.35/100;
export function estimateViewersForRating(rating:number):number{
 return Math.round(viewersPerRatingPoint*rating/1000)*1000;
}
export function tvAudienceContext(rating:number,viewers:number):string{
 const precision=rating<1?0.01:0.1;
 const expected=estimateViewersForRating(rating);
 if(Math.abs(viewers-expected)>estimateViewersForRating(precision/2)+1_000)
  return "This archive can carry an older rounded TV rating alongside the original viewer estimate.";
 return "TV rating measures household share. Estimated viewers count people and use the audience before display rounding.";
}
// The certified PPV simulation and genuine sponsor negotiations must use
// one baseline. Changing these tiers must not silently misprice sponsors.
export const PPV_TIER_BASE_BUYS:Readonly<Record<ShowTier,number>>={
 GLOBAL:740000,NATIONAL:210000,RISING:48000,INDEPENDENT:9000,LOCAL:900
};
/** Sponsor reach and distributor settlement share the same tier-relative
 * paid audience. Sponsors value buyers, independently of distributor costs. */
export function premiumMarketShare(tier:ShowTier,buys:number){
 return buys/PPV_TIER_BASE_BUYS[tier];
}
export function projectShowAudience(x:ShowAudienceInput):ShowAudienceReceipt{
 const stats=[x.mediaReach,x.awareness,x.liveStrength,x.loyalty,x.wrestlingInterest];
 if(!stats.every(v=>Number.isFinite(v)&&v>=0&&v<=100)||
 !Number.isFinite(x.averageMatchRating)||x.averageMatchRating<.5||
 x.averageMatchRating>5||!Number.isSafeInteger(x.expectedDemand)||
 x.expectedDemand<0)throw new Error("Invalid certified broadcast audience evidence");
 const tier:Record<ShowTier,number>={GLOBAL:1,NATIONAL:.52,
  RISING:.20,INDEPENDENT:.075,LOCAL:.02};
 if(!(x.tier in tier)||!["REGULAR","MAJOR"].includes(x.eventType))
  throw new Error("Unsupported broadcast audience category");
 const strength=tier[x.tier],reach=cap(x.mediaReach/100,0,1);
 const fan=cap(.48+x.awareness/195+x.liveStrength/470+x.loyalty/740,.38,1.23);
 const interest=cap(.75+x.wrestlingInterest/390,.75,1.04);
 const quality=cap(.65+x.averageMatchRating*.105,.70,1.18);
 if(x.eventType==="REGULAR"){
  const loss=x.audienceLossPercent??0;
  if(!Number.isInteger(loss)||loss<0||loss>65)throw Error("Invalid TV delivery loss");
  const rating=(1-loss/100)*cap(.04+4.75*strength*Math.pow(reach,1.28)*
   fan*quality*interest,.01,5.5*strength+.07)*(x.tvForm?tvFormMultiplier(x.tvForm):1);
  // Local audiences can sit on either side of a network's fractional target.
  const precision=rating<1?100:10;
  return {format:"TV",householdRating:Math.round(rating*precision)/precision,
   estimatedViewers:estimateViewersForRating(rating),ppvBuys:null};
 }
 const base=PPV_TIER_BASE_BUYS;
 const demand=cap(.6+Math.sqrt(x.expectedDemand/36000)*.15,.63,1.27);
 const buys=Math.round(base[x.tier]*(0.30+0.70*reach)*fan*
  interest*quality*demand*(x.premiumBooking?premiumBookingMultiplier(x.premiumBooking):1)/10)*10;
 return {format:"PPV",householdRating:null,estimatedViewers:null,
  ppvBuys:cap(buys,0,x.tier==="GLOBAL"?1600000:base[x.tier]*2)};
}

/** The model sells a PPV alongside the separate local ticket gate. The
 * distributor pays a sliding net rate as larger bundles clear at lower rates.
 * Marginal payout remains positive and does not depend on event spending. */
export function distributorNetPpvRevenue(tier:ShowTier,buys:number|null,legacy=false):number{
 if(buys===null)return 0;
 if(!Number.isSafeInteger(buys)||buys<0||!Object.hasOwn(PPV_TIER_BASE_BUYS,tier))
  throw new Error("Invalid pay-per-view settlement");
 const netPerBuy={GLOBAL:1.4,NATIONAL:1.35,RISING:1.3,INDEPENDENT:1.2,LOCAL:1.1}[tier];
 const share=premiumMarketShare(tier,buys);
 // A distributor contributes towards premium production as orders clear.
 // At normal sales this covers a quarter of the tier's standard upgrade.
 // Never reimburse actual spending or pay an advance for an empty show.
 const upgrade=originalProductionCost(tier,"MAJOR")-originalProductionCost(tier,"REGULAR");
 return Math.round((buys*netPerBuy+(legacy?0:upgrade*.5*share))/(1+share));
}
