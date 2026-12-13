import type {ProductionLevel} from "./staff-production.js";
import {previewEventFinances} from "./event-financial-preview.js";
import {localShowPressure,originalAiTicketStrategy,ticketStrategies,type EventType,type LocalAudience,type LocalShowVisit,
 type ShowMarket,type ShowTier,type StarPull} from "./legacy-show-economics.js";

type TouringMarket=LocalAudience&ShowMarket;
type Venue={venue_id:string;market_id:string|null;hire_cost:number|null;capacity:number|null};
type TourCompany={
 id:string;tier:ShowTier;home:string|null;reach:number;markets:Record<string,TouringMarket>;
 losingMarkets?:readonly string[];titlePrestige?:number;eventPrestige?:number;participants?:number;
 producer?:Parameters<typeof previewEventFinances>[1]["producer"];productionSurchargeRate?:number;
 caution:number;ambition:number;cash:number;overhead:number;support:number;healthy:boolean;
 recentTravel:number;recentRoadLoss:number;weeklyNet:number|null;homeUnderPressure:boolean;
};
type Cast=readonly (StarPull&{appearanceFee?:number})[];

export function commercialLevels(premium:boolean):readonly ProductionLevel[]{
 return premium?["STANDARD","LEAN","PREMIUM"]:["STANDARD","LEAN"];
}

/** Use the same sales scenarios and frozen production cost at route selection
 * and final preparation. Fixed expenses cancel only for same-market choices. */
export function commercialReturn(capacity:number,demand:number,yieldPerSeat:number,
 costs:number,financialCaution:number){
 const gate=(factor:number)=>Math.round(Math.min(capacity,Math.round(demand*factor))*yieldPerSeat);
 const typicalGate=gate(.94);
 const typical=typicalGate-costs;
 const downside=gate(.76)-costs;
 const caution=.2+financialCaution/200;
 return {typicalGate,typical,downside,value:typical*(1-caution)+downside*caution};
}

/** Select a market using recoverable cash exposure and the earning potential
 * of an accessible venue. All market growth still comes from settled shows. */
export function aiTouringPlan(company:TourCompany,venues:readonly Venue[],
 visits:readonly LocalShowVisit[],cast:Cast,eventType:EventType,premium:boolean,weekIndex:number){
 const local=company.tier==="LOCAL"||company.tier==="INDEPENDENT"||company.tier==="RISING";
 const appetite=(.55+company.ambition/120)*(1.13-company.caution/160);
 const interval=Math.round((local?7:4)+company.caution/28-company.ambition/45);
 const offset=[...company.id].reduce((sum,letter)=>sum+letter.charCodeAt(0),0);
 // Reconsider an uninterrupted home stand when local demand has softened.
 const residency=company.home&&localShowPressure(visits,company.home,weekIndex)>=4;
 const considerRoad=company.healthy&&(premium||residency||(weekIndex+offset)%interval===0);
 const participants=company.participants??cast.length;
 const fees=cast.reduce((sum,person)=>sum+(person.appearanceFee??0),0);
 const ticketStrategy=originalAiTicketStrategy(company.tier,eventType,company.caution);
 const recentPremiumEvents=visits.filter(visit=>visit.premium).length;
 const ranked=venues.flatMap(venue=>{
  const marketId=venue.market_id;
  const market=marketId?company.markets[marketId]:undefined;
  if(!marketId||!market||venue.hire_cost===null||venue.capacity===null)return [];
  const away=marketId!==company.home;
  if(away&&!considerRoad)return [];
  const context={tier:company.tier,marketId,mediaReach:company.reach,commercialSupport:company.support,
   capacity:venue.capacity,weeklyHireCost:venue.hire_cost,market,local:market,away,eventType,premium,
   titlePrestige:company.titlePrestige,eventPrestige:company.eventPrestige,
   ticketStrategy,recentPremiumEvents,localShowPressure:localShowPressure(visits,marketId,weekIndex)};
  const options={people:cast,participants,appearanceFees:fees,gateDemandFactor:.94,
   producer:company.producer,productionSurchargeRate:company.productionSurchargeRate};
  const offers=[ticketStrategy,...ticketStrategies.filter(strategy=>strategy!==ticketStrategy)].flatMap(strategy=>
   commercialLevels(premium).flatMap(productionLevel=>{
    const scenario={...context,ticketStrategy:strategy,productionLevel};
    const quote=previewEventFinances(scenario,options);
    const result=commercialReturn(scenario.capacity,quote.demand,quote.ticketYield,quote.costs-quote.ppv,company.caution);
    if(productionLevel==="PREMIUM"&&(company.cash<4*quote.production||result.downside<=0))return [];
    return [{venue,market,context:scenario,options,away,quote,...result}];
   }));
  return offers.sort((a,b)=>b.value-a.value).slice(0,1);
 }).sort((a,b)=>b.value-a.value||a.venue.venue_id.localeCompare(b.venue.venue_id,"en"));
 const home=ranked.find(x=>!x.away);
 if(!home)return undefined;
 const homeMargin=Math.max(0,home.value);
 // Value one avoided repeat only where the same card can actually sell
 // additional seats. No prospective market growth is booked as income.
 const rested=previewEventFinances({...home.context,
  localShowPressure:Math.max(0,home.context.localShowPressure-1)},home.options);
 const relief=Math.max(0,rested.net-home.quote.net);
 const recentMargin=Math.max(0,company.weeklyNet??0);
 const discretionary=Math.max(0,company.cash-10*company.overhead-home.quote.costs);
 const travelRoom=discretionary*(local?.11:.15)*appetite+recentMargin*.8;
 const remainingTravel=Math.max(0,travelRoom-company.recentTravel-company.recentRoadLoss);
 const lossRoom=Math.min(discretionary*.035,recentMargin*.22+homeMargin*.12)*appetite;
 const homePressure=company.homeUnderPressure&&!premium?.79:1;
 const candidates=ranked.flatMap(entry=>{
  if(!entry.away)return [];
  const {quote,market,context,options}=entry;
  const visit=visits.some(previous=>previous.marketId===context.marketId);
  // A losing regular circuit must stand on current demand before returning.
  const losing=!premium&&company.losingMarkets?.includes(context.marketId);
  if(losing&&entry.value<=0)return [];
  const development=Math.max(0,1-market.awareness/80);
  const gain=(local?6:4)*development;
  const nextMarket={awareness:Math.min(100,market.awareness+gain),
   liveStrength:Math.min(100,market.liveStrength+gain*.68),loyalty:market.loyalty};
  const future=previewEventFinances({...context,local:nextMarket,localShowPressure:0},options);
  const upside=Math.max(0,future.gate-quote.gate)*Math.min(2.5,(local?2.1:1.6)*appetite);
  const marketValue=losing||visit?0:Math.min(homeMargin*.55+quote.travel*.32,upside);
  // Foregone home profit and out-of-pocket losses have separate limits.
  const opportunity=homeMargin-Math.max(0,quote.net);
  const allowance=Math.min(remainingTravel,homeMargin*(premium?.81:local?.47:.55)+marketValue+relief)*homePressure;
  const loss=Math.max(0,-quote.net);
  if(quote.costs>company.cash-10*company.overhead||
   quote.travel+Math.max(0,-entry.downside)>remainingTravel||opportunity>allowance||
   loss>lossRoom||loss>marketValue||loss>0&&(visit||future.net<0))return [];
  return [{entry,score:entry.value+marketValue}];
 });
 const road=candidates.sort((a,b)=>b.score-a.score||
  a.entry.venue.venue_id.localeCompare(b.entry.venue.venue_id,"en"))[0]?.entry;
 const selected=road??home;
 return {venueId:selected.venue.venue_id,ticketStrategy:selected.context.ticketStrategy,
  productionLevel:selected.context.productionLevel,costs:selected.quote.costs};
}

export function preferredAiTouringVenues(...args:Parameters<typeof aiTouringPlan>){
 const plan=aiTouringPlan(...args);
 return plan?[plan.venueId]:undefined;
}
