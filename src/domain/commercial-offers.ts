/** Fictional commercial universe; terms come from certified shows, not client cash.
 * One live broadcaster and sponsor at a time. AI and players use this catalogue.
 */
import type {ShowTier} from "./legacy-show-economics.js";
import {PPV_TIER_BASE_BUYS,premiumMarketShare,projectShowAudience} from "./show-audience.js";
import type {BroadcasterMandate} from "./broadcaster-mandates.js";
import {EXPANDED_COMMERCIAL_PARTNERS} from "./commercial-expansion.js";
export type CommercialKind="BROADCAST"|"SPONSOR";
export type CommercialOffer={
 code:string;kind:CommercialKind;name:string;description:string;
 weeklyIncome:number;reachIncrease:number;termWeeks:13|26|52;
 obligation:string;mandateTarget?:number;tagline?:string;preference?:string;
 renewalConfidence?:"STRONG"|"LOW";
};
export type CommercialEvidence={
 tier:string;mediaReach:number|null;weeklyMediaIncome:number|null;
 weeklySponsorIncome:number|null;completedShows:number;averageCrowd:number|null;
 /** Server-owned quote references, never an actual posted guarantee. */
 foundingMediaReference?:number|null;foundingSponsorReference?:number|null;
 recentTvEpisodes?:number;averageTvRating?:number|null;
 // Only PPV-format, PREMIUM-class, completed shows count; not a calendar
 // reservation, TV/streamer audience or a future booking draft.
 recentPremiumShows?:number;averagePpvBuys?:number|null;
 currentWeekIndex?:number;
 renewingBroadcaster?:{offerCode:string;mandateProgress?:BroadcasterMandate|null};
 competition?:{
  ownShowCount:number;rivalShowCount:number;
  ownAvgAttendance:number|null;rivalAvgAttendance:number|null;
  reviewedWeekIndex:number;
 }|null;
};
export const COMMERCIAL_COMPANIES:Readonly<Record<string,{
 name:string;tagline:string;preference:string;
 mark:string;voice:string;style:"SPORT"|"DIGITAL"|"PRESTIGE"|"INDIE"|"CHAOS"|"UTILITY";
 preferredDay:number;airtime:string;ratingPressure:number;window?:"PRIME"|"OFF_PEAK"}>>={
 BROADCAST_STABLE:{name:"GrappleGrid TV",tagline:"Every bell. Every week.",
  preference:"Established schedules and reliable weekly programming",mark:"GG",voice:"If you can deliver on schedule, we can build a habit together.",style:"SPORT",preferredDay:6,airtime:"19:00",ratingPressure:0.7},
 BROADCAST_GROWTH:{name:"VibeFlix",tagline:"Stream the spectacle.",
  preference:"Fresh faces, ambitious shows and audience growth",mark:"V▶",voice:"We follow momentum, not reputations. Show us the viewers.",style:"DIGITAL",preferredDay:5,airtime:"20:00",ratingPressure:0.9},
 BROADCAST_TV:{name:"BBS Sports",tagline:"The home of the big fight.",
  preference:"Established promoters and consistently impressive cards",mark:"BBS",voice:"Our prime slot is earned. The numbers have to stand up.",style:"SPORT",preferredDay:6,airtime:"20:00",ratingPressure:1.25},
 BROADCAST_INDIE:{name:"RingWave Live",tagline:"All wrestling. No waiting.",
  preference:"Lively regional events and distinctive wrestling",mark:"RW",voice:"Your wrestling, your crowd, our cameras. Keep it loud.",style:"INDIE",preferredDay:5,airtime:"21:00",ratingPressure:0.75},
 BROADCAST_ARCHIVE:{name:"VaultVision+",tagline:"Build a legacy worth replaying.",
  preference:"Regular shows and a strong library of broadcasts",mark:"V+",voice:"Bring us episodes worth revisiting and we'll keep the lights on.",style:"PRESTIGE",preferredDay:7,airtime:"18:00",ratingPressure:0.8},
 BROADCAST_GLOBAL:{name:"Titan Prime",tagline:"The whole world is watching.",
  preference:"Major events and international visibility",mark:"T★",voice:"We expect tentpole television that defines the week.",style:"PRESTIGE",preferredDay:6,airtime:"20:00",ratingPressure:1.45},
 BROADCAST_CIRCUIT_ONE:{name:"CircuitOne",tagline:"Own Wednesday night.",
  preference:"Regional and national shows ready to compete head to head",mark:"C1",
  voice:"Bring a Wednesday show that can hold the audience.",style:"SPORT",
  preferredDay:3,airtime:"20:00",ratingPressure:1.1,window:"PRIME"},
 BROADCAST_PULSE_STREAM:{name:"PulseStream",tagline:"Wrestling before the weekend is out.",
  preference:"Dependable early evening shows that keep subscribers coming back",mark:"PS",
  voice:"Sunday viewers come back when they know they can count on you.",style:"DIGITAL",
  preferredDay:7,airtime:"17:00",ratingPressure:.65,window:"OFF_PEAK"},
 BROADCAST_METRO_CABLE:{name:"MetroCable",tagline:"Friday starts at the bell.",
  preference:"Established television shows that can take on Friday competition",mark:"MC",
  voice:"Friday viewers have choices. Give them a reason to stay with you.",style:"SPORT",
  preferredDay:5,airtime:"20:00",ratingPressure:1.15,window:"PRIME"},
 BROADCAST_APEX_STREAM:{name:"Apex Stream",tagline:"The Wednesday main event.",
  preference:"Established national and worldwide audiences",mark:"AS",
  voice:"We sell Wednesday on the strength of your headliners. Deliver them.",style:"PRESTIGE",
  preferredDay:3,airtime:"20:00",ratingPressure:1.32,window:"PRIME"},
 SPONSOR_LOCAL:{name:"Jack's Crematorium",tagline:"You bring 'em, we grill 'em!",
  preference:"Rowdy wrestling and spectacular brawls",mark:"J☄",voice:"More chaos, more customers. Keep the audience talking.",style:"CHAOS",preferredDay:6,airtime:"19:00",ratingPressure:0.8},
 SPONSOR_PARTNER:{name:"Warpath Energy",tagline:"No quit. No mercy.",
  preference:"Hard-hitting wrestling and high-energy events",mark:"W!",voice:"Intensity sells. We want fighters, not filler.",style:"SPORT",preferredDay:5,airtime:"20:00",ratingPressure:0.9},
 SPONSOR_GEAR:{name:"Ironclad Workwear",tagline:"Built for the bump.",
  preference:"Reliable, gritty promotions that keep showing up",mark:"IW",voice:"Consistency beats hype. Keep showing up.",style:"UTILITY",preferredDay:5,airtime:"19:00",ratingPressure:0.75},
 SPONSOR_FOOD:{name:"Knuckle Sandwich Deli",tagline:"Fresh subs. Stiff shots.",
  preference:"Good-natured chaos and the independent circuit",mark:"KS",voice:"Put on a show people talk about over lunch.",style:"CHAOS",preferredDay:6,airtime:"20:00",ratingPressure:0.85},
 SPONSOR_TECH:{name:"PixelPiledriver",tagline:"Level up your entrance.",
  preference:"Strong digital audiences and character-led wrestling",mark:"PX",voice:"That social reaction looks promising. Show us the audience.",style:"DIGITAL",preferredDay:5,airtime:"20:00",ratingPressure:1.1},
 SPONSOR_LUXURY:{name:"Black Crown Watches",tagline:"Every second is a main event.",
  preference:"Prestige events and highly polished presentation",mark:"BC",voice:"Prestige is earned on the card. Keep it that way.",style:"PRESTIGE",preferredDay:6,airtime:"21:00",ratingPressure:1.3}
 ,...Object.fromEntries(EXPANDED_COMMERCIAL_PARTNERS.map(p=>[p.code,p.identity]))
};
export function commercialCompanyName(code:string):string{
 return COMMERCIAL_COMPANIES[code]?.name??code.replaceAll("_"," ");
}
const good=(n:number|null):n is number=>n!==null&&Number.isFinite(n)&&n>0;
const term=(base:number,percent:number)=>Math.round(base*(1+percent));
 /** Premium audiences only strengthen new sponsors; never change an
 * existing contract, ticket income, PPV buys or TV household ratings.
 */
export function certifiedPremiumSponsorLift(e:CommercialEvidence):number{
 const tier=e.tier as keyof typeof PPV_TIER_BASE_BUYS;
 const count=e.recentPremiumShows??0,buys=e.averagePpvBuys;
 if(!Object.hasOwn(PPV_TIER_BASE_BUYS,tier)||!Number.isSafeInteger(count)||count<1||
  typeof buys!=="number"||!Number.isFinite(buys)||buys<=0)return 0;
 return Math.max(0,Math.min(.12,(premiumMarketShare(tier,buys)-.55)*.14));
}
/** Small promotions earn fractional household audiences: network expectations
 * must be reachable on sensible regional reach, while national and global\n * prestige requirements remain demanding and unchanged.
 */
export const COMMERCIAL_TIER_RATING_TARGET:Readonly<Record<string,number>>={
 LOCAL:.10,INDEPENDENT:.14,RISING:.38,NATIONAL:1.35,GLOBAL:3.1
};
/** A national or global promotion is big enough for weekly television, and a
 * new network agreement asks for it. Smaller promotions keep their own calendar. */
export const networkExpectsWeeklyTv=(tier:string)=>tier==="NATIONAL"||tier==="GLOBAL";
export function broadcasterRatingTarget(code:string,tier:string,reach?:number|null):number{
 const base=COMMERCIAL_TIER_RATING_TARGET[tier]??.25;
 const target=Math.round(base*(COMMERCIAL_COMPANIES[code]?.ratingPressure??1)*100)/100;
 if((tier!=="LOCAL"&&tier!=="INDEPENDENT")||reach==null||!Number.isFinite(reach)||reach<0||reach>100)
  return target;
 // A network cannot demand more households than its own distribution
 // can deliver. Preserve its ordinary tier target wherever it is reachable.
 const ceiling=projectShowAudience({tier,eventType:"REGULAR",mediaReach:reach,
  awareness:100,liveStrength:100,loyalty:100,wrestlingInterest:100,
  expectedDemand:0,averageMatchRating:5}).householdRating!;
 return Math.min(target,ceiling);
}
/** Preserve useful scale below one Nielsen point. */
export const formatTvRating=(rating:number):string=>rating<1?
 rating.toFixed(2):rating.toFixed(1);
export function partnerResponse(code:string,input:{
 tier:string;reach?:number|null;averageTvRating?:number|null;crowd?:number|null;
 current:boolean;heldBy?:string|null;
}):string{
 const partner=COMMERCIAL_COMPANIES[code];
 if(!partner)return "We review every offer on its own merits.";
 if(input.heldBy)return "Our exclusive slot belongs to "+input.heldBy+
  ". We'll talk when that agreement ends.";
 const rating=input.averageTvRating;
 if(code.startsWith("BROADCAST_")&&typeof rating==="number"&&Number.isFinite(rating)){
  const target=broadcasterRatingTarget(code,input.tier,input.reach);
  if(rating>=target*1.2)return "Your "+formatTvRating(rating)+" rating beats our "+
   formatTvRating(target)+" target. Let's talk about a stronger deal.";
  if(rating<target*.8)return "The "+formatTvRating(rating)+" rating is below "+
   "our "+formatTvRating(target)+" target. We need to see improvement.";
 }
 // Sponsors have different standards and respond only to completed-show
 // evidence. Public statements never disclose hidden acceptance odds.
 const crowd=input.crowd;
 if(code.startsWith("SPONSOR_")&&typeof crowd==="number"&&Number.isFinite(crowd)){
  if(crowd>=79)return (partner.style==="CHAOS"?
   "Those fans were on their feet. ":
   partner.style==="PRESTIGE"?"That was a premium-level presentation. ":
   partner.style==="DIGITAL"?"Those numbers are worth talking about. ":
   "Keep performances like that coming. ")+partner.voice;
  if(crowd<56)return (partner.style==="CHAOS"?
   "Even chaos needs an audience. ":
   partner.style==="PRESTIGE"?"Our board expects a stronger presentation. ":
   "We need a more consistent crowd reaction. ")+partner.voice;
 }
 return input.current?"Our deal runs until the final contracted week. "+
  partner.voice:partner.voice;
}
/** Earned offers stay grounded in recent certified performance.
 * Expanded choices are optional; they never demand a weekly checklist.
 * Growth partners trade guarantee for reach; prestige demands reputation.
 */
/** Certifiable local-circuit advantage; a small capped change in new sponsor
 * terms, never an automatic recurring payment or made-up TV rating.
 */
export function certifiedCircuitSponsorLift(e:CommercialEvidence):number{
 const c=e.competition;
 if(!c||c.ownShowCount<2||c.rivalShowCount<2||
  c.ownAvgAttendance===null||c.rivalAvgAttendance===null||
  !Number.isFinite(c.ownAvgAttendance)||!Number.isFinite(c.rivalAvgAttendance)||
  c.rivalAvgAttendance<=0)return 0;
 if(typeof e.currentWeekIndex==="number"&&
  (c.reviewedWeekIndex>e.currentWeekIndex||
   e.currentWeekIndex-c.reviewedWeekIndex>10))return 0;
 return Math.max(-.04,Math.min(.06,
  (c.ownAvgAttendance-c.rivalAvgAttendance)/
   Math.max(100,c.rivalAvgAttendance)*.13));
}
export const commercialEntryRequirements:Readonly<Record<string,{
 shows:number;crowd:number;tiers?:readonly string[];ratingRatio?:number;
}>>={
 BROADCAST_STABLE:{shows:3,crowd:48},
 BROADCAST_GROWTH:{shows:3,crowd:48},
 BROADCAST_INDIE:{shows:6,crowd:60},
 BROADCAST_ARCHIVE:{shows:8,crowd:65},
 BROADCAST_TV:{shows:9,crowd:72,tiers:["NATIONAL","GLOBAL"],ratingRatio:.75},
 BROADCAST_GLOBAL:{shows:12,crowd:80,tiers:["GLOBAL"],ratingRatio:.9},
 BROADCAST_CIRCUIT_ONE:{shows:6,crowd:57,ratingRatio:.55},
 BROADCAST_PULSE_STREAM:{shows:6,crowd:52},
 BROADCAST_METRO_CABLE:{shows:8,crowd:65,tiers:["RISING","NATIONAL","GLOBAL"],ratingRatio:.68},
 BROADCAST_APEX_STREAM:{shows:10,crowd:74,tiers:["NATIONAL","GLOBAL"],ratingRatio:.8},
 SPONSOR_LOCAL:{shows:3,crowd:48},
 SPONSOR_GEAR:{shows:3,crowd:55},
 SPONSOR_FOOD:{shows:6,crowd:60},
 SPONSOR_PARTNER:{shows:6,crowd:60},
 SPONSOR_TECH:{shows:10,crowd:70,tiers:["RISING","NATIONAL","GLOBAL"],ratingRatio:.7},
 SPONSOR_LUXURY:{shows:10,crowd:76,tiers:["NATIONAL","GLOBAL"],ratingRatio:.8}
 ,...Object.fromEntries(EXPANDED_COMMERCIAL_PARTNERS.map(p=>[p.code,p.entry]))
};

/** Offline founding negotiation proposal. The caller must separately authorize
 * the two competitive founders and their preparation window, and re-use the
 * normal finite sealed partner inventory. References are quote inputs, never
 * booked media or sponsor income. No certified show is fabricated. */
export type FoundingCommercialReference={
 mediaReach:number;weeklyMediaReference:number;weeklySponsorReference:number;
};
const foundingCodes=new Set([
 "BROADCAST_STABLE","BROADCAST_GROWTH","BROADCAST_INDIE","BROADCAST_PULSE_STREAM",
 "SPONSOR_LOCAL","SPONSOR_GEAR","SPONSOR_FOOD",
 ...EXPANDED_COMMERCIAL_PARTNERS.filter(p=>p.founding).map(p=>p.code),
]);
export function foundingCommercialOffers(input:FoundingCommercialReference):CommercialOffer[]{
 if(!Number.isFinite(input.mediaReach)||input.mediaReach<=0||input.mediaReach>100||
  !Number.isSafeInteger(input.weeklyMediaReference)||input.weeklyMediaReference<=0||
  !Number.isSafeInteger(input.weeklySponsorReference)||input.weeklySponsorReference<=0)
  throw new Error("Invalid founding commercial reference");
 return buildCommercialOffers({
  tier:"INDEPENDENT",mediaReach:input.mediaReach,
  weeklyMediaIncome:input.weeklyMediaReference,weeklySponsorIncome:input.weeklySponsorReference,
  completedShows:0,averageCrowd:null,
 },true);
}
export const foundingRecoveryNetworks=["BROADCAST_BUFFER","BROADCAST_FIGHTLOCAL","BROADCAST_404"] as const;
export function isFoundingBroadcastRecovery(e:Pick<CommercialEvidence,"weeklyMediaIncome"|"foundingMediaReference">){
 return e.weeklyMediaIncome===0&&good(e.foundingMediaReference??null);
}
export function commercialRequiredShows(code:string,founderRecovery=false){
 return founderRecovery&&foundingRecoveryNetworks.some(network=>network===code)?3:commercialEntryRequirements[code]?.shows;
}
export function commercialOffers(e:CommercialEvidence):CommercialOffer[]{
 return buildCommercialOffers(e,false);
}
/** Opening market for established incumbents with inherited recurring rights.
 * These two long-term partners are outside the founding offer catalogue. */
export function incumbentOpeningOffers(e:CommercialEvidence):CommercialOffer[]{
 if(!["RISING","NATIONAL","GLOBAL"].includes(e.tier)||!good(e.mediaReach))return [];
 return buildCommercialOffers(e,false,true).filter(offer=>
  offer.kind==="BROADCAST"?good(e.weeklyMediaIncome):good(e.weeklySponsorIncome));
}
const incumbentOpeningCodes=new Set(["BROADCAST_ARCHIVE","SPONSOR_PARTNER"]);
function buildCommercialOffers(e:CommercialEvidence,founding:boolean,incumbentOpening=false):CommercialOffer[]{
 const count=e.completedShows,crowd=e.averageCrowd??0,reach=e.mediaReach;
 // A zero-income founding company can earn replacement offers from its fixed
 // original negotiation reference, not from the previous signed premium.
 // Three certified shows can unlock alternative regional partners for an
 // unsigned founder. No cancellation bypass, altered quote or booked income.
 const founderRecovery=!founding&&isFoundingBroadcastRecovery(e);
 const historical=e.weeklyMediaIncome===0&&good(e.foundingMediaReference??null)?
  e.foundingMediaReference!:e.weeklyMediaIncome;
 const sponsorBase=e.weeklySponsorIncome===0&&good(e.foundingSponsorReference??null)?
  e.foundingSponsorReference!:e.weeklySponsorIncome;
 const sample=(e.recentTvEpisodes??0)>=2&&typeof e.averageTvRating==="number"&&
  Number.isFinite(e.averageTvRating)&&e.averageTvRating>0;
 const tier=(e.tier in COMMERCIAL_TIER_RATING_TARGET?e.tier:"LOCAL") as ShowTier;
 const target=COMMERCIAL_TIER_RATING_TARGET[tier]!;
 const ratio=sample?Math.max(0,Math.min(2.2,e.averageTvRating!/target)):1;
 // The audience premium is additional guaranteed weekly income and remains
 // deliberately capped; it does not invent or post revenue before signing.
 const earnedPremium=sample?Math.max(-.06,Math.min(.24,(ratio-1)*.17)):0;
 const verifiedPpvLift=certifiedPremiumSponsorLift(e);
 const circuitLift=certifiedCircuitSponsorLift(e);
 const offers:CommercialOffer[]=[];
 const add=(code:string,kind:CommercialKind,base:number,percent:number,
  reachPercent:number,termWeeks:13|26|52,description:string,obligation:string)=>{
  const entry=commercialEntryRequirements[code]!;
  if(incumbentOpening?!incumbentOpeningCodes.has(code):founding?!foundingCodes.has(code):
   count<(commercialRequiredShows(code,founderRecovery)??entry.shows)||crowd<entry.crowd||entry.tiers&&!entry.tiers.includes(e.tier)||
   entry.ratingRatio!==undefined&&(!sample||ratio<entry.ratingRatio))return;
  const company=COMMERCIAL_COMPANIES[code]!;
  const progress=e.renewingBroadcaster?.offerCode===code&&kind==="BROADCAST"?
   e.renewingBroadcaster.mandateProgress:null;
  const confidence=progress&&e.currentWeekIndex!==undefined&&progress.assessedWeek===e.currentWeekIndex-1?
   progress.stage!=="ON_TRACK"?"LOW":
   progress.scheduled>=3&&progress.delivered*5>=progress.scheduled*4?"STRONG":undefined:undefined;
  const tierBand=sample&&count>=8?{LOCAL:0,INDEPENDENT:0,RISING:.01,NATIONAL:.025,GLOBAL:.04}[tier]:0;
  // Identity copy lives in the already-shipped client catalogue; do not
  // transfer it repeatedly in every Business workspace RPC.
  const reachIncrease=Math.max(0,Math.min(100-Math.min(100,reach??0),
   Math.round(Math.min(100,reach??0)*reachPercent)));
  const offeredReach=Math.min(100,(reach??0)+reachIncrease);
  const mandateTarget=kind==="BROADCAST"?Number(Math.min(
   broadcasterRatingTarget(code,e.tier,offeredReach)*.8,
   sample?Math.max(.01,e.averageTvRating!*.86):Infinity,
   projectShowAudience({tier,eventType:"REGULAR",mediaReach:offeredReach,
    awareness:65,liveStrength:60,loyalty:55,wrestlingInterest:65,
    expectedDemand:0,averageMatchRating:3.5}).householdRating??.04
  ).toFixed(2)):undefined;
  const renewalAdjustment=confidence==="STRONG"?.02:confidence==="LOW"?-.02:0;
  const marketIncome=Math.round(term(base,percent)*(1+tierBand+earnedPremium*
   (kind==="BROADCAST"?1:.4)+
   (kind==="SPONSOR"?verifiedPpvLift+circuitLift:0)+renewalAdjustment));
  // Regional offers replace an existing weekly package. A small household
  // rating does not erase the value of the rights already earning that
  // guarantee. Keep each network's distinct premium and any higher quote.
  const inherited=historical??0;
  const regionalReplacement=kind==="BROADCAST"&&(tier==="LOCAL"||tier==="INDEPENDENT")&&inherited>0?
   term(inherited,percent+renewalAdjustment):0;
  offers.push({code,kind,name:company.name,
   description:kind==="SPONSOR"?
    description+(verifiedPpvLift>0?
     " Certified PPV buyers strengthen these new sponsor terms.":"")+
    (circuitLift>0?" Outdrawing your rival improves our offer.":
     circuitLift<0?" Your rival's stronger gate limits the terms.":""):
    description,
   weeklyIncome:Math.max(regionalReplacement,marketIncome),
   // Reach is a percentage-sized, 0–100 audience index. New TV terms
   // may improve distribution but never put the World above its valid cap.
   reachIncrease,termWeeks,obligation,...(mandateTarget&&{mandateTarget}),
   ...(confidence&&{renewalConfidence:confidence})});
 };
 if(historical!==null&&historical>=0&&good(reach)&&(historical>0||sample)){
  // Monetisation varies with the distribution market. A small former deal
  // must not cap the value of an established new audience.
  const audienceValue=sample?e.averageTvRating!*{
   LOCAL:26000,INDEPENDENT:32000,RISING:38000,NATIONAL:45000,GLOBAL:45000
  }[tier]:0;
  const base=sample?Math.max(historical*.35,
   Math.min(Math.max(historical*1.15,audienceValue*.8),audienceValue)):historical;
  add("BROADCAST_STABLE","BROADCAST",base,.12,.05,26,
   "Conventional television distribution with dependable payments.",
   "A regular broadcast schedule; no automatic renewal.");
  add("BROADCAST_GROWTH","BROADCAST",base,.04,.17,26,
   "Smaller guarantee, much wider streaming distribution.",
   "Maintain regular shows and grow the audience.");
  add("BROADCAST_INDIE","BROADCAST",base,.09,.12,13,
    "An indie-friendly short-term deal with flexible programming.",
    "Keep delivering lively shows; no exclusivity beyond this agreement.");
  add("BROADCAST_ARCHIVE","BROADCAST",base,.11,.11,52,
    "Build a season-long streaming library and distribution reach.",
    "Produce regular broadcasts through the contracted year.");
  add("BROADCAST_TV","BROADCAST",base,.2,.2,52,
    "Top-flight weekly television and a long exclusive commitment.",
    "Keep delivering major-event calibre shows.");
  add("BROADCAST_GLOBAL","BROADCAST",base,.23,.24,52,
    "Prime-time global distribution with demanding prestige expectations.",
    "A full year of major-scale shows and an exclusive broadcast slot.");
  add("BROADCAST_CIRCUIT_ONE","BROADCAST",base,.14,.16,26,
   "Wednesday prime time offers greater reach and head-to-head competition.",
   "Hold the Wednesday slot and sustain the contracted audience.");
  add("BROADCAST_PULSE_STREAM","BROADCAST",base,.06,.08,13,
   "Early Sunday offers a shorter commitment and a lower audience target.",
   "Keep a dependable Sunday schedule.");
  add("BROADCAST_METRO_CABLE","BROADCAST",base,.17,.18,26,
   "Friday prime time pairs a larger guarantee with a tougher audience target.",
   "Keep Friday broadcasts on schedule and hold your audience against rivals.");
  add("BROADCAST_APEX_STREAM","BROADCAST",base,.21,.21,26,
   "A high-reach Wednesday offer for established promotions.",
   "Maintain national-calibre ratings in a contested time slot.");
  for(const p of EXPANDED_COMMERCIAL_PARTNERS)if(p.kind==="BROADCAST")
   add(p.code,p.kind,base,p.percent,p.reachPercent,p.termWeeks,p.identity.preference,
    "Deliver regular broadcasts throughout the agreed term.");
 }else if(e.weeklyMediaIncome===0&&good(reach)){
  // A promotion with a documented zero-income TV baseline can earn the
  // existing off-peak slot from live results. Missing league terms still
  // qualify for nothing, and established TV packages keep their terms.
  const liveFootprint=Math.min(3500,Math.round(reach*55));
  add("BROADCAST_PULSE_STREAM","BROADCAST",liveFootprint,.06,.08,13,
   "A short streaming deal earned through consistent live shows.",
   "Keep a dependable Sunday schedule.");
 }
 if(good(sponsorBase)){
  const base=sponsorBase;
  add("SPONSOR_LOCAL","SPONSOR",base,.08,0,13,
   "An eccentric local outfit happy to put its name on the ring apron.",
   "Keep staging shows. A taste for hardcore wrestling is a preference, not a requirement.");
  add("SPONSOR_GEAR","SPONSOR",base,.09,0,26,
    "Blue-collar support for the hard-working regional circuit.",
    "Keep promoting dependable events.");
  add("SPONSOR_FOOD","SPONSOR",base,.12,0,13,
    "A memorable independent sponsor with an appetite for big moments.",
    "Remain active and keep the audience entertained.");
  add("SPONSOR_PARTNER","SPONSOR",base,.16,0,52,
    "A principal sponsor backing athletic spectacle for a full year.",
    "Maintain a strong profile across the contracted year.");
  add("SPONSOR_TECH","SPONSOR",base,.18,0,26,
    "Digital-first sponsorship for a growing and engaged fanbase.",
    "Sustain consistent shows and a distinctive on-screen identity.");
  add("SPONSOR_LUXURY","SPONSOR",base,.2,0,52,
    "Prestige partnership for an established, polished promotion.",
    "Present major shows with broadcast-quality consistency.");
  for(const p of EXPANDED_COMMERCIAL_PARTNERS)if(p.kind==="SPONSOR")
   add(p.code,p.kind,base,p.percent,0,p.termWeeks,p.identity.preference,
    "Maintain a consistent programme of live entertainment.");
 }
 return offers;
}
