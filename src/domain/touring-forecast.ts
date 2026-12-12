import {previewEventFinances,type EventFinanceContext} from "./event-financial-preview.js";
import {localShowPressure,type LocalShowVisit,type StarPull} from "./legacy-show-economics.js";

type TouringVenue=Pick<EventFinanceContext,"market"|"local"|"marketId"|"capacity"|"weeklyHireCost"|"away"> & {
 venueId:string;name:string;marketName:string;
};
type TouringEvent={
 weekIndex:number;eventType:EventFinanceContext["eventType"];premium:boolean;
 ticketStrategy:EventFinanceContext["ticketStrategy"];appearanceFees:number;participants:number;
};

const routes=[
 {name:"Home residency",away:(_slot:number)=>false},
 {name:"Regional circuit",away:(slot:number)=>slot%2===1},
 {name:"National touring",away:(slot:number)=>slot%4!==0},
] as const;

/** Compare the same scheduled dates and booking assumptions across routes.
 * Every venue competes on contribution after cost, before a booking is made. */
export function compareTouringStrategies(input:{
 context:Pick<EventFinanceContext,"tier"|"mediaReach"|"commercialSupport">;
 venues:TouringVenue[];events:TouringEvent[];visits:LocalShowVisit[];premiumWeeks:number[];
 people:readonly StarPull[];
}){
 if(!input.events.length||!input.venues.some(venue=>!venue.away))return [];
 return routes.map((route,routeIndex)=>{
  const visits=[...input.visits];
  const premiums=[...input.premiumWeeks];
  const destinations=new Set<string>();
  const booked=input.events.map((event,slot)=>{
   const eligible=input.venues.filter(venue=>venue.away===route.away(slot));
   if(!eligible.length)return null;
   const fresh=routeIndex===2?
    eligible.filter(venue=>venue.away&&!destinations.has(venue.marketId)):eligible;
   const quote=(venue:TouringVenue,gateDemandFactor:number)=>previewEventFinances({
    ...input.context,...venue,...event,
    recentPremiumEvents:premiums.filter(week=>week<event.weekIndex&&week>=event.weekIndex-6).length,
    localShowPressure:localShowPressure(visits,venue.marketId,event.weekIndex),
   },{people:input.people,participants:event.participants,appearanceFees:event.appearanceFees,gateDemandFactor});
   const ranked=(fresh.length?fresh:eligible).map(venue=>({venue,expected:quote(venue,1)}))
    .sort((a,b)=>b.expected.net-a.expected.net||a.venue.venueId.localeCompare(b.venue.venueId,"en"));
   const chosen=ranked[0]!;
   const cautious=quote(chosen.venue,.82);
   const strong=quote(chosen.venue,1.08);
   visits.push({marketId:chosen.venue.marketId,weekIndex:event.weekIndex,premium:event.premium});
   if(event.premium)premiums.push(event.weekIndex);
   if(chosen.venue.away)destinations.add(chosen.venue.marketId);
   return {venue:chosen.venue,expected:chosen.expected,cautious,strong};
  });
  const complete=booked.every(event=>event!==null);
  if(!complete)return {name:route.name,events:[],totals:null};
  const events=booked.filter(event=>event!==null);
  const sum=(scenario:"cautious"|"expected"|"strong")=>events.reduce((net,event)=>net+event[scenario].net,0);
  return {name:route.name,events,totals:{cautious:sum("cautious"),expected:sum("expected"),strong:sum("strong")}};
 });
}
