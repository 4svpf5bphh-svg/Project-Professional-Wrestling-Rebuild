import type {PlayerWorldOverview} from "../../../src/db/player-world-overview.js";
import type {HostSection} from "../../../src/web/host-navigation.js";

export type FirstShowStep="business"|"roster"|"contracts"|"programmes";
export interface FirstShowProgress {
 start:number;
 visited:FirstShowStep[];
 done:boolean;
}

export function qualifiesForFirstShow(progress:FirstShowProgress,show:{year:number;week:number}){
 return !progress.done&&(show.year-1)*52+show.week>=progress.start;
}

export function guideStep(overview:PlayerWorldOverview,progress:FirstShowProgress){
 const {promotion,world}=overview;
 if(!promotion||progress.done)return null;
 const latest=promotion.latestShows?.find(show=>qualifiesForFirstShow(progress,show));
 if(latest)return {
  title:"Read your results",
  text:"See the certified finishes, crowd response and business receipts in Ringside.",
  label:"Open show results",showId:latest.showId,
 };
 if(world.phase!=="OPEN")return {
  title:"World Lock",
  text:"World Lock closes editing and settles shared dates and venues before publishing everyone’s results.",
  label:"World readiness",section:"admin" as const,
 };
 const shows=(promotion.upcomingShows??[]).filter(show=>show.year===world.year&&show.week===world.week);
 if(shows.length&&shows.every(show=>show.ready||show.status==="SUBMITTED"))return {
  title:"Your card is confirmed",
  text:"The operator starts World Lock manually. Check Home for publication, then open your certified results.",
  label:"World readiness",section:"admin" as const,
 };
 if(!progress.visited.includes("business"))return {
  title:"Get to know "+promotion.name,
  text:"Check your company standing, home market and financial outlook to decide what you can afford this week.",
  label:"Open Business Desk",section:"business" as const,
 };
 if(!progress.visited.includes("roster"))return {
  title:"Meet your roster",
  text:"Popularity reflects established appeal, recognition is how widely a wrestler is known, and overness is how strongly crowds respond now.",
  label:"View roster",section:"roster" as const,
 };
 if(!progress.visited.includes("contracts"))return {
  title:"Check contracts and availability",
  text:"Appearance fees are charged when a wrestler works. Guaranteed terms carry a wage commitment. Check remaining dates and medical clearance before booking.",
  label:"Open Contract Desk",section:"contracts" as const,
 };
 if(!progress.visited.includes("programmes")&&!promotion.attention?.programme)return {
  title:"Plan an optional programme",
  text:"A programme connects matches and angles across shows. Start one for a story you want to develop, or go straight to booking.",
  label:"Explore programmes",section:"programmes" as const,optional:true,
 };
 if(!shows.length)return {
  title:"Schedule your first show",
  text:"In Planner, pick an available date and venue. Then open the show to book your card.",
  label:"Open Planner",section:"planner" as const,
 };
 return {
  title:"Book and confirm your card",
  text:"Choose this week’s event, add participants and finishes to the running order, then confirm your card before World Lock.",
  label:"Open Booking Room",section:"book" as const,
 };
}

interface GuidePort {
 open(section:HostSection):void;
 results(showId:string):void;
 skipProgramme():void;
 dismiss():void;
 canCheckReadiness:boolean;
}

export function renderFirstShowGuide(
 root:HTMLElement,overview:PlayerWorldOverview,progress:FirstShowProgress,port:GuidePort,
){
 const step=guideStep(overview,progress);
 if(!step){root.remove();return;}
 const heading=document.createElement("h2");
 heading.textContent="Your first show · "+step.title;
 const guidance=document.createElement("p");
 guidance.textContent=step.text;
 const button=(label:string,action:()=>void,className:string)=>{
  const control=document.createElement("button");
  control.type="button";control.className=className;control.textContent=label;control.onclick=action;
  return control;
 };
 const dismiss=button("×",port.dismiss,"ppw-first-show-dismiss");
 dismiss.setAttribute("aria-label","Dismiss first show guide");
 root.className="ppw-first-show";
 root.setAttribute("aria-label","First show guide");
 root.replaceChildren(heading,guidance,dismiss);
 if(step.showId)root.append(button(step.label,()=>port.results(step.showId!),"ppw-first-show-action"));
 else if(step.section&&(step.section!=="admin"||port.canCheckReadiness)){
  const section=step.section;
  root.append(button(step.label,()=>port.open(section),"ppw-first-show-action"));
 }
 if(step.optional)root.append(button("Skip to booking",port.skipProgramme,"ppw-first-show-action ppw-first-show-skip"));
}
