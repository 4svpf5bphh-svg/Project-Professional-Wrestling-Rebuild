import type {WorldStaffMember} from "./world-staff.js";
/** Small live-show presentation improvement from competent staff.
 * Commentators support the broadcast, Road Agents the card pacing, and
 * Referees assist on complex layouts. Not a replacement for match quality,
 * crowd, wrestler skill, finishes or any booked outcome.
 */
export function staffShowPresentationBonus(staff:readonly WorldStaffMember[],
 complexMatches:number):number{
 if(!Number.isSafeInteger(complexMatches)||complexMatches<0||complexMatches>100)
  throw new Error("Invalid card complexity for staff");
 const road=staff.find(s=>s.role==="ROAD_AGENT");
 const commentators=staff.filter(s=>s.role==="COMMENTATOR");
 const com1=commentators[0],com2=commentators[1];
 const ref=staff.find(s=>s.role==="REFEREE");
 const roadBonus=road?Math.max(0,road.craft-45)*0.022:0;
 const commentaryBonus=com1?Math.max(0,(com1.craft+com1.people)/2-45)*0.014:0;
 const duoBonus=com2?Math.min(0.75,Math.max(0.15,((com2.craft+com2.people)/2-40)*0.012)):0;
 const refereeBonus=ref&&complexMatches?
  Math.max(0,ref.reliability-48)*0.014*
   Math.min(1,complexMatches/2):0;
 const cap=com2?3.0:2.5;
 return Math.round(Math.min(cap,roadBonus+commentaryBonus+duoBonus+refereeBonus)*10)/10;
}
export function staffShowPresentationDelta(staff:readonly WorldStaffMember[],
 input:{complexMatches:number;segments?:number;coverageDrag?:number}):number{
 const base=staffShowPresentationBonus(staff,input.complexMatches);
 const creative=(input.segments??0)>0?staff.find(s=>s.role==="CREATIVE"):undefined;
 const creativeLift=creative?Math.min(0.45,Math.max(0.1,(creative.craft-45)*0.008)):0;
 const positive=Math.min(3.2,base+creativeLift);
 const drag=Math.min(1.2,Math.max(0,input.coverageDrag??0));
 return Math.round((positive-drag)*10)/10;
}
