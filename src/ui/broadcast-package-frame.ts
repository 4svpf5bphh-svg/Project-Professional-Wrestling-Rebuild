/** Actual PPW broadcast graphic, reusable in KP preview and completed shows.
 * Text is always DOM textContent, never generated images or unsafe HTML. */
import {broadcastPackageByStyle} from "../domain/broadcast-packages.js";
import "./broadcast-packages.css";
import "./broadcast-opening.css";
const OPENING_CAPTIONS = {
 primetime:"The next chapter starts here",
 territory:"From the ringside cameras",
 midnight:"After dark · on air",
 prizefight:"The main attraction",
 renegade:"No rules. No apologies.",
 prestige:"The spotlight is yours.",
 booker:"The next generation is on air.",
 strongstyle:"Fighting spirit. Pure wrestling.",
 luchafiesta:"The spirit of lucha libre",
} as const;

export interface BroadcastPackageFrameInput{
 style:string|null|undefined;kind:"OPEN"|"MATCH"|"SEGMENT";
 promotion:string;show:string;sideA?:string;sideB?:string;
 segmentPerson?:string;segmentLabel?:string;compact?:boolean;televised?:boolean;
 period?:{year:number;week:number};
}
const el=(tag:string,cls:string,content="")=>{
 const x=document.createElement(tag);x.className=cls;x.textContent=content;return x;
};
export function createBroadcastPackageFrame(input:BroadcastPackageFrameInput):HTMLElement|null{
 const identity=broadcastPackageByStyle(input.style);
 if(!identity)return null;
 const style=identity.key;
 const televised=input.televised??true;
 const frame=el("section","ppw-tv-frame");
 frame.dataset.broadcastPackage=style;
 frame.dataset.kind=input.kind.toLowerCase();
 frame.dataset.compact=String(!!input.compact);
 frame.setAttribute("aria-label",input.kind==="OPEN"?
  input.show+" opening titles":input.kind==="MATCH"?
   "Match introduction "+(input.sideA??"TBC")+" versus "+(input.sideB??"TBC"):
   "On-screen segment graphic "+(input.segmentPerson??""));
 const motion=el("div","ppw-tv-motion");motion.setAttribute("aria-hidden","true");
 const top=el("div","ppw-tv-top");
 top.append(el("strong","ppw-tv-promotion",input.promotion),
  el("span","ppw-tv-broadcast-label",televised?"PPW TELEVISION":"PPW EVENTS"));
 const centre=el("div","ppw-tv-centre");
 if(input.kind==="OPEN"){
  centre.append(el("span","ppw-tv-red-label",televised?"LIVE BROADCAST":"LIVE EVENT"),
   el("strong","ppw-tv-title",input.show),
   el("span","ppw-tv-stripe"),
   el("span","ppw-tv-caption",OPENING_CAPTIONS[style]));
 }else if(input.kind==="MATCH"){
  centre.append(el("span","ppw-tv-red-label","UP NEXT · MATCH"));
  const fight=el("div","ppw-tv-fighters");
  fight.append(el("strong","ppw-tv-fighter",input.sideA||"TO BE ANNOUNCED"),
   el("b","ppw-tv-vs","VS"),el("strong","ppw-tv-fighter",input.sideB||"TO BE ANNOUNCED"));
  centre.append(fight);
 }else{
  centre.append(el("span","ppw-tv-red-label",input.segmentLabel||"IN-RING SEGMENT"));
  const lower=el("div","ppw-tv-lower");
  lower.append(el("strong","ppw-tv-lower-name",input.segmentPerson||"TO BE ANNOUNCED"),
   el("small","ppw-tv-lower-show",input.show));
  centre.append(lower);
 }
 const footer=el("div","ppw-tv-footer");
 footer.append(el("span","",input.kind==="OPEN"?identity.label:input.show),
  el("span","",input.kind==="OPEN"&&input.period?
   "Y"+input.period.year+" · W"+input.period.week:televised?"PPW / ON AIR":"PPW / LIVE EVENTS"));
 frame.append(motion,top,centre,footer);
 return frame;
}
