export interface WeeklyBusinessCommitments {
 weekIndex:number;
 wrestlerWages:number;
 staffWages:number;
 plannedVenueHire:number;
 plannedBaseShowCosts?:number;
 featuredActCost?:number;
}

/** Cash scenario based on the terms already in force. A deal still pays in
 * its final week, as it does in the certified settlement. */
export function businessOutlook(input:{
 cash:number;media:number;sponsor:number;overhead:number;
 weeks:readonly WeeklyBusinessCommitments[];
 lastRemoteMerchandise?:number;
 deals:readonly {kind:"BROADCAST"|"SPONSOR";endWeekIndex:number;baselineIncome:number}[];
}){
 let balance=input.cash,afterPlannedShows=input.cash;
 return input.weeks.map((week,index)=>{
  const expired=input.deals.filter(deal=>deal.endWeekIndex<week.weekIndex);
  const media=expired.find(deal=>deal.kind==="BROADCAST")?.baselineIncome??input.media;
  const sponsor=expired.find(deal=>deal.kind==="SPONSOR")?.baselineIncome??input.sponsor;
  const merchandise=index<4?Math.round((input.lastRemoteMerchandise??0)*.68**(index+1)):0;
  const income=media+sponsor+merchandise;
  const outgoings=input.overhead+week.wrestlerWages+week.staffWages+(week.featuredActCost??0);
  balance+=income-outgoings;
  afterPlannedShows+=income-outgoings-week.plannedVenueHire-(week.plannedBaseShowCosts??0);
  return {...week,income,outgoings,balance,afterPlannedShows,...(merchandise?{merchandise}:{})};
 });
}
