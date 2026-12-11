import {previewEventFinances} from "./event-financial-preview.js";
import {localShowPressure,originalAiTicketStrategy,ticketStrategies,type EventType,type LocalAudience,type LocalShowVisit,
 type ShowMarket,type ShowTier,type StarPull} from "./legacy-show-economics.js";

type TouringMarket=LocalAudience&ShowMarket;
type Venue={venue_id:string;market_id:string|null;hire_cost:number|null;capacity:number|null};
type TourCompany={
 id:string;tier:ShowTier;home:string|null;reach:number;markets:Record<string,TouringMarket>;
 caution:number;ambition:number;cash:number;overhead:number;support:number;healthy:boolean;
 recentTravel:number;recentRoadLoss:number;weeklyNet:number|null;homeUnderPressure:boolean;
};
type Cast=readonly (StarPull&{appearanceFee?:number})[];

/** Select a market using recoverable cash exposure and the earning potential
 * of an accessible venue. All market growth still comes from settled shows. */
export function preferredAiTouringVenues(company:TourCompany,venues:readonly Venue[],
 visits:readonly LocalShowVisit[],cast:Cast,eventType:EventType,premium:boolean,weekIndex:number){
 const local=company.tier==="LOCAL"||company.tier==="INDEPENDENT"||company.tier==="RISING";
 const appetite=(.55+company.ambition/120)*(1.13-company.caution/160);
 const interval=Math.round((local?7:4)+company.caution/28-company.ambition/45);
 const offset=[...company.id].reduce((sum,letter)=>sum+letter.charCodeAt(0),0);
 const considerRoad=company.healthy&&(premium||(weekIndex+offset)%interval===0);
 const participants=Math.min(cast.length,premium?16:company.tier==="LOCAL"?6:10);
 const fees=Math.round(cast.reduce((sum,person)=>sum+(person.appearanceFee??0),0)/Math.max(1,cast.length)*participants);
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
   ticketStrategy,recentPremiumEvents,localShowPressure:localShowPressure(visits,marketId,weekIndex)};
  const options={people:cast.slice(0,100),participants,appearanceFees:fees,gateDemandFactor:.96};
  // Compare the same ticket choices that are available at the actual venue.
  const offers=[ticketStrategy,...ticketStrategies.filter(strategy=>strategy!==ticketStrategy)].map(strategy=>{
   const scenario={...context,ticketStrategy:strategy};
   return {venue,market,context:scenario,options,away,quote:previewEventFinances(scenario,options)};
  });
  return [offers.reduce((best,offer)=>offer.quote.net>best.quote.net?offer:best)];
 });
 const home=ranked.filter(x=>!x.away).sort((a,b)=>b.quote.net-a.quote.net)[0];
 if(!home)return undefined;
 const homeMargin=Math.max(0,home.quote.net);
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
  const development=Math.max(0,1-market.awareness/80);
  const gain=(local?6:4)*development;
  const nextMarket={awareness:Math.min(100,market.awareness+gain),
   liveStrength:Math.min(100,market.liveStrength+gain*.68),loyalty:market.loyalty};
  const future=previewEventFinances({...context,local:nextMarket,localShowPressure:0},options);
  const upside=Math.max(0,future.gate-quote.gate)*Math.min(2.5,(local?2.1:1.6)*appetite);
  const marketValue=Math.min(homeMargin*.55+quote.travel*.32,upside)*(visit?.67:1);
  const opportunity=homeMargin-quote.net;
  const allowance=Math.min(remainingTravel,homeMargin*(premium?.81:local?.47:.55)+marketValue)*homePressure;
  const loss=Math.max(0,-quote.net);
  if(quote.travel+loss>remainingTravel||opportunity>allowance||
   loss>lossRoom||loss>marketValue||loss>0&&(visit||future.net<0))return [];
  return [{entry,score:quote.net+marketValue}];
 });
 const road=candidates.sort((a,b)=>b.score-a.score||
  a.entry.venue.venue_id.localeCompare(b.entry.venue.venue_id,"en"))[0]?.entry;
 return road?candidates.filter(({entry})=>entry.venue.market_id===road.venue.market_id)
  .map(({entry})=>entry.venue.venue_id):ranked.filter(entry=>!entry.away).map(entry=>entry.venue.venue_id);
}
