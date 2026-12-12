import type {PlannerView} from "../db/planner-workspace.js";
import {previewEventFinances} from "../domain/event-financial-preview.js";
import {localShowPressure} from "../domain/legacy-show-economics.js";
import {PRODUCTION_LEVELS,productionMultipliers,type ProductionLevel} from "../domain/staff-production.js";
import type {compareTouringStrategies} from "../domain/touring-forecast.js";
import {factRows,disclosure} from "./talent-facts.js";

const money=(amount:number)=>amount.toLocaleString("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0});
const title=(word:string)=>word[0]!.toUpperCase()+word.slice(1).toLowerCase();
const node=<K extends keyof HTMLElementTagNameMap>(tag:K,text="")=>{
 const el=document.createElement(tag);el.textContent=text;return el;
};
function option(label:string,onClick:()=>void){
 const control=node("button",label);
 control.className="ppw-business-action";control.type="button";control.onclick=onClick;
 return control;
}
function select(controls:HTMLButtonElement[],index:number){
 controls.forEach((button,i)=>button.setAttribute("aria-pressed",String(i===index)));
}

export function productionCards(load:(()=>Promise<PlannerView>)|undefined,revision:number){
 const root=node("div"),options=node("div"),detail=node("section"),context=node("p");
 options.className="ppw-event-options";
 detail.setAttribute("aria-live","polite");
 let level:ProductionLevel="STANDARD";
 let plan:PlannerView|undefined;
 const paint=()=>{
  select(buttons,PRODUCTION_LEVELS.indexOf(level));
  const show=plan?.weeks.flatMap(w=>w.shows).find(s=>s.status==="DRAFT"&&s.venueId&&s.ticketStrategy);
  const venue=plan?.venues.find(v=>v.venueId===show?.venueId);
  const economics=plan?.eventFinance;
  if(!show||!venue||!economics||!show.ticketStrategy){
   detail.replaceChildren(node("p",plan?"No draft with a venue and ticket quote. Choose them in Planner.":
    "Compare the same draft before cast, staff savings and rival demand. Only Planner changes your show."));
   return;
  }
  const target=(show.year-1)*52+show.week-1;
  context.textContent=show.showName+" · Y"+show.year+" W"+show.week+" · "+venue.name+" · "+
   title(show.ticketStrategy)+" tickets · saved "+title(show.productionLevel??"STANDARD");
  const quote=previewEventFinances({...economics,market:venue,local:venue,marketId:venue.marketId,
   weeklyHireCost:venue.weeklyHireCost,capacity:venue.capacity,away:!venue.home,premium:show.bookingClass==="PREMIUM",
   productionLevel:level,eventType:show.eventType,ticketStrategy:show.ticketStrategy,
   recentPremiumEvents:economics.recentPremiumWeeks?.filter(i=>i<target&&i>=target-6).length??0,
   localShowPressure:localShowPressure(economics.recentLocalShows??[],venue.marketId,target)},
   {people:[],participants:0,appearanceFees:0});
  detail.replaceChildren(factRows([title(level)+" production",money(quote.production)],["Expected gate",money(quote.gate)],
   ["Tickets to break even",String(quote.breakEven)],["Before talent",money(quote.net)]),
   node("small","Current venue rates before cast, staff adjustments and rival demand. Premium income includes estimated PPV. Existing bookings stay unchanged."));
 };
 const buttons=PRODUCTION_LEVELS.map(value=>{
  const button=option(title(value),()=>{level=value;paint();});
  button.append(node("small",Math.round(100*productionMultipliers[value])+"% of base"));
  options.append(button);return button;
 });
 root.append(options,context,detail);
 if(load){
  const request=option("Compare next draft",async()=>{
   request.disabled=true;
   try{
    const result=await load();
    if(result.worldRevision!==revision)throw Error("Schedule changed. Refresh Finance before comparing.");
    plan=result;paint();request.remove();
   }catch(e){context.textContent=e instanceof Error?e.message:"Quote unavailable.";request.disabled=false;}
  });
  root.append(request);
 }
 paint();return root;
}

type Routes=ReturnType<typeof compareTouringStrategies>;
export function touringCards(routes:Routes,dates:{weekIndex:number;appearanceFees:number;premium:boolean;ticketStrategy:string}[]){
 const root=node("section"),choices=node("div"),scenarios=node("div"),details=node("div");
 scenarios.className="ppw-event-options";
 choices.className="ppw-route-options";
 details.setAttribute("aria-live","polite");
 const cases=["cautious","expected","strong"] as const;
 let routeIndex=0,scenario:typeof cases[number]="expected";
 const paint=()=>{
  select(controls,routeIndex);select(toggles,cases.indexOf(scenario));
  const route=routes[routeIndex]!;
  controls.forEach((control,i)=>{
   const total=routes[i]!.totals?.[scenario];
   control.querySelector("strong")!.textContent=total==null?"Unavailable":money(total);
  });
  scenarios.hidden=!route.totals;
  if(!route.totals){
   details.replaceChildren(node("p","No eligible venue for one or more dates. This route requires a suitable away market."));
   return;
  }
  const total=route.totals[scenario];
  const sum=(field:"gate"|"costs"|"ppv")=>route.events.reduce((n,e)=>n+e[scenario][field],0);
  details.replaceChildren(factRows(["Gate + PPV",money(sum("gate")+sum("ppv"))],["Event costs",money(sum("costs"))],
   [title(scenario)+" net",money(total)]),node("h4","Itinerary"));
  route.events.forEach((event,i)=>{
   const date=dates[i]!,quote=event[scenario],venue=event.venue;
   const dateLabel="Y"+(Math.floor(date.weekIndex/52)+1)+" W"+(date.weekIndex%52+1)+(date.premium?" · PPV":" · TV");
   const row=disclosure(dateLabel+" · "+venue.marketName+" · "+venue.name+" · "+money(quote.net),
    factRows(["Ticket strategy",title(date.ticketStrategy)],["Attendance",quote.attendance+" / "+venue.capacity],
     ["Break-even tickets",String(quote.breakEven)],["Gate",money(quote.gate)],["PPV",money(quote.ppv)],
     ["Venue",money(venue.weeklyHireCost)],["Production",money(quote.production)],["Travel",money(quote.travel)],
     ["Appearance estimate",money(date.appearanceFees)],["Total costs",money(quote.costs)]));
   row.open=i===0;details.append(row);
  });
 };
 const controls=routes.map((route,i)=>{
  const card=node("article"),heading=node("h3",route.name);
  const control=option("",()=>{routeIndex=i;paint();});
  control.setAttribute("aria-label",route.name);
  const away=route.events.filter(e=>e.venue.away).length;
  control.append(node("small",route.totals?(route.events.length-away)+" home · "+away+" away":"Missing quote"),node("strong"));
  card.append(heading,control);choices.append(card);return control;
 });
 const toggles=cases.map(key=>{
  const button=option(title(key),()=>{scenario=key;paint();});
  button.append(node("small",key==="cautious"?"82% demand":key==="expected"?"Base demand":"108% demand"));
  scenarios.append(button);return button;
 });
 root.append(choices,scenarios,details);paint();return root;
}
