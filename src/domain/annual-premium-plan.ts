/** A 52-week PPV commitment is a small list of identities and week numbers,
 * NOT 52 generated fixtures. Existing television recurrences remain untouched.
 * An absent plan means the old calendar is grandfathered until the manager
 * explicitly commits the year. AI planning uses the same tier policy.
 */
import {seriesDue,weekIndex,type ShowSeries} from "./show-calendar.js";
import type {StandingTier} from "./annual-promotion-standing.js";
export interface AnnualPremiumEvent {seriesId:string;week:number;
 /** An optional edition title, separate from the annually reusable series. */
 name?:string}
export interface AnnualPremiumPlan {year:number;events:AnnualPremiumEvent[]}
export type PremiumPlans=ReadonlyMap<number,readonly AnnualPremiumEvent[]>;
export interface PremiumPolicy {minimum:number;maximum:number;recommended:number;minGap:number}
const policies:Record<StandingTier,PremiumPolicy>={
 LOCAL:{minimum:0,maximum:2,recommended:0,minGap:8},
 INDEPENDENT:{minimum:0,maximum:4,recommended:1,minGap:8},
 RISING:{minimum:0,maximum:8,recommended:4,minGap:4},
 NATIONAL:{minimum:0,maximum:12,recommended:6,minGap:3},
 GLOBAL:{minimum:0,maximum:12,recommended:12,minGap:3}
};
export function premiumPolicy(tier:StandingTier):PremiumPolicy{
 if(!Object.hasOwn(policies,tier))throw new Error("Unknown promotion size");
 return policies[tier];
}
export function projectYearEvents(series:readonly ShowSeries[],
 year:number,plans?:PremiumPlans):AnnualPremiumEvent[]{
 if(!Number.isSafeInteger(year)||year<1||year>10000)
  throw new Error("Invalid PPW calendar year");
 const active=series.filter(s=>s.active&&s.eventType==="MAJOR");
 const overrides=plans?.get(year);
 if(overrides)return [...overrides].map(e=>({...e}))
   .sort((a,b)=>a.week-b.week||a.seriesId.localeCompare(b.seriesId));
 const first=weekIndex(year,1);
 return Array.from({length:52},(_,i)=>active.filter(s=>seriesDue(s,first+i))
  .map(s=>({seriesId:s.seriesId,week:i+1}))).flat()
  .sort((a,b)=>a.week-b.week||a.seriesId.localeCompare(b.seriesId));
}
export function scheduledSeriesOnWeek(series:readonly ShowSeries[],year:number,
 week:number,plans?:PremiumPlans):ShowSeries[]{
 if(!Number.isSafeInteger(week)||week<1||week>52)
  throw new Error("Invalid PPW calendar week");
 const index=weekIndex(year,week),plan=plans?.get(year);
 return series.flatMap(s=>{
  if(!s.active)return [];
  if(s.eventType==="REGULAR")return seriesDue(s,index)?[s]:[];
  if(plan===undefined)return seriesDue(s,index)?[s]:[];
  const edition=plan.find(e=>e.week===week&&e.seriesId===s.seriesId);
  if(!edition)return [];
  return [edition.name?{...s,name:edition.name}:s];
 });
}
export function spreadPremiumWeeks(count:number):number[]{
 if(!Number.isSafeInteger(count)||count<0||count>12)throw new Error("Invalid suggested PPV count");
 return Array.from({length:count},(_,i)=>Math.floor((i+.5)*52/count)+1);
}
export function suggestedAnnualPremiumEvents(series:readonly ShowSeries[],
 tier:StandingTier,year:number,promotionName:string,count?:number):AnnualPremiumEvent[]{
 const eligible=series.filter(s=>s.active&&s.eventType==="MAJOR");
 if(!eligible.length)return [];
 const policy=premiumPolicy(tier),legacy=projectYearEvents(series,year);
 const original=promotionName.trim().toUpperCase();
 const named=eligible.every(s=>s.seriesId.startsWith("calendar-default-ppv-")&&s.cadenceWeeks===52);
 if(count===undefined&&legacy.length<=policy.maximum&&
  (named||original==="WWE"||original==="AEW"))return legacy;
 const dates=spreadPremiumWeeks(Math.min(policy.maximum,count??policy.recommended));
 return dates.map((week,i)=>({week,seriesId:eligible[i%eligible.length]!.seriesId}));
}

export interface PremiumSeasonEvidence{
 cash:number;weeklyNet:number|null;fixedOverhead:number;distress:string|null;
 meanNet:number|null;meanDemand:number|null;availableTalent:number;
}
export function recommendedPremiumCount(tier:StandingTier,evidence:PremiumSeasonEvidence):number{
 const policy=premiumPolicy(tier);
 const runway=evidence.cash/Math.max(1,evidence.fixedOverhead,-(evidence.weeklyNet??0));
 const distressed=evidence.distress==="DISTRESSED"||evidence.distress==="CRISIS";
 if(distressed||runway<4)return Math.max(0,policy.recommended-2);
 if(evidence.meanNet!==null&&evidence.meanNet<0||runway<8)
  return Math.max(0,policy.recommended-1);
 return policy.recommended;
}

/** Optimize opening dates once per season using settled evidence, not weekly noise. */
export function nextAiPremiumSeason(input:{
 tier:StandingTier;series:readonly ShowSeries[];current:readonly AnnualPremiumEvent[];
 lastDeliveredWeek?:number;reserve:readonly string[];evidence:PremiumSeasonEvidence;
}):AnnualPremiumEvent[]{
 const {tier,series,current,evidence}=input;
 const policy=premiumPolicy(tier);
 const eligible=series.filter(s=>s.active&&s.eventType==="MAJOR");
 if(!eligible.length)return [];
 const byId=new Map(eligible.map(s=>[s.seriesId,s]));
 const runway=evidence.cash/Math.max(1,evidence.fixedOverhead,-(evidence.weeklyNet??0));
 const insufficient=evidence.availableTalent<8;
 const distressed=evidence.distress==="DISTRESSED"||evidence.distress==="CRISIS"||runway<4;
 const struggling=insufficient||(evidence.meanNet!==null&&evidence.meanNet<0);
 const canExpand=evidence.distress==="HEALTHY"&&runway>=12&&
  evidence.meanNet!==null&&evidence.meanNet>0&&(evidence.meanDemand??0)>=.8&&
  evidence.availableTalent>=12;
 const target=Math.max(0,Math.min(policy.maximum,current.length+
  (distressed?-2:struggling?-1:canExpand?1:0)));
 const earliest=input.lastDeliveredWeek===undefined?1:
  Math.max(1,policy.minGap-(52-input.lastDeliveredWeek));
 const selected:AnnualPremiumEvent[]=[];
 const names=new Set<string>();
 const fits=(week:number)=>week>=earliest&&selected.every(e=>Math.abs(e.week-week)>=policy.minGap);
 const ordered=[...current].filter(e=>byId.has(e.seriesId)).sort((a,b)=>
  (byId.get(b.seriesId)?.importance??0)-(byId.get(a.seriesId)?.importance??0)||a.week-b.week);
 for(const e of ordered){
  const name=(e.name??byId.get(e.seriesId)!.name).toLowerCase();
  if(selected.length>=target)break;
  if(!fits(e.week)||names.has(name))continue;
  names.add(name);selected.push({...e});
 }
 const fallback=eligible[0]!;
 const generic=eligible.every(s=>s.cadenceWeeks!==52||!s.seriesId.startsWith("calendar-default-ppv-"));
 const reserve=generic&&input.reserve.length===0?
  [fallback.name,...["Anniversary","Spring Special","Summer Special","Autumn Special","Year End",
   "Invitational","Winter Special","Champions' Night","Homecoming","Season Premiere","Showcase"]
   .map(name=>fallback.name+" · "+name)]:input.reserve;
 for(const name of reserve){
  if(selected.length>=target)break;
  if(names.has(name.toLowerCase()))continue;
  const date=spreadPremiumWeeks(target).find(fits)??
   Array.from({length:52},(_,i)=>i+1).find(fits);
  if(date===undefined)break;
  names.add(name.toLowerCase());
  selected.push({seriesId:fallback.seriesId,week:date,...(name===fallback.name?{}:{name})});
 }
 return selected.sort((a,b)=>a.week-b.week);
}
export function validateAnnualPremiumEvents(input:{
 year:number;tier:StandingTier;events:readonly AnnualPremiumEvent[];
 series:readonly ShowSeries[];previous?:readonly AnnualPremiumEvent[];
 next?:readonly AnnualPremiumEvent[];existing?:readonly AnnualPremiumEvent[];
 grandfathered?:readonly {week:number;seriesId:string|null;name?:string|null}[];
 originalName?:string;
}):void{
 const {year,events,series}=input;
 if(!Number.isSafeInteger(year)||year<1||year>10000||
  !Array.isArray(events)||events.length>52)
  throw new Error("Invalid annual PPV plan");
 const policy=premiumPolicy(input.tier);
 const eligible=new Set(series.filter(s=>s.active&&s.eventType==="MAJOR")
  .map(s=>s.seriesId));
 const occupied=new Set<number>();
 for(const e of events){
  if(!e||typeof e.seriesId!=="string"||!eligible.has(e.seriesId)||
   !Number.isSafeInteger(e.week)||e.week<1||e.week>52)
   throw new Error("Choose an existing active premium event and World week");
  if(e.name!==undefined&&(typeof e.name!=="string"||
   !e.name.trim()||e.name.trim().length>80))
   throw new Error("Premium edition name must be 1–80 characters");
  if(occupied.has(e.week))throw new Error("Only one PPV or special per World week");
  occupied.add(e.week);
 }
 const locked=input.grandfathered??[];
 for(const e of locked){
  if(!Number.isSafeInteger(e.week)||e.week<1||e.week>52)
   throw new Error("Invalid existing show commitment");
  if(!events.some(x=>x.week===e.week&&
    (e.seriesId===null||x.seriesId===e.seriesId)&&
    (e.name===null||e.name===undefined||
     (x.name??series.find(s=>s.seriesId===x.seriesId)?.name)===e.name)))
   throw new Error("Booked or certified premium events cannot be cancelled, renamed or moved");
 }
 const seriesName=(e:AnnualPremiumEvent)=>e.name??series.find(s=>s.seriesId===e.seriesId)?.name;
 const unchanged=(a:AnnualPremiumEvent,b:AnnualPremiumEvent)=>
  a.week===b.week&&a.seriesId===b.seriesId&&seriesName(a)===seriesName(b);
 const isCommitted=(e:AnnualPremiumEvent)=>input.existing?.some(x=>unchanged(x,e))||
  locked.some(l=>l.week===e.week&&(l.seriesId===null||l.seriesId===e.seriesId)&&
   (l.name==null||l.name===seriesName(e)));
 if(events.length>policy.maximum&&!events.every(isCommitted))
  throw new Error("This promotion cannot schedule more than "+
   policy.maximum+" premium events per year");
 // An original official WWE/AEW anniversary date may be two weeks from the
 // next one. Preserve only the *unchanged* original landmarks, not arbitrary
 // newly added close-together dates.
 const original=(input.originalName??"").trim().toUpperCase();
 const protectedLegacy=(original==="WWE"||original==="AEW")?
  projectYearEvents(series,year):[];
 for(const e of events){
  const official=protectedLegacy.find(x=>x.seriesId===e.seriesId&&x.week===e.week);
  const seriesName=series.find(x=>x.seriesId===e.seriesId)?.name;
  if(official&&e.name!==undefined&&e.name!==seriesName)
   throw new Error("Official annual WWE/AEW event names cannot be rewritten");
 }
 const sorted=[...events].sort((a,b)=>a.week-b.week);
 for(let i=1;i<sorted.length;i++){
  const left=sorted[i-1]!,right=sorted[i]!;
  if(right.week-left.week<policy.minGap&&
    !((isCommitted(left)&&isCommitted(right))||
      (protectedLegacy.some(x=>unchanged(x,left))&&protectedLegacy.some(x=>unchanged(x,right)))))
   throw new Error("Leave at least "+policy.minGap+
    " weeks between premium events at this promotion size");
 }
 if(input.previous?.length&&sorted.length){
  const last=[...input.previous].sort((a,b)=>b.week-a.week)[0]!;
  const first=sorted[0]!;
  const gap=52-last.week+first.week;
  if(gap<policy.minGap&&!isCommitted(first))
   throw new Error("Leave at least "+policy.minGap+
    " weeks after the previous year's final PPV");
 }
 if(input.next?.length&&sorted.length){
  const first=[...input.next].sort((a,b)=>a.week-b.week)[0]!;
  const final=sorted.at(-1)!;
  if(52-final.week+first.week<policy.minGap&&!isCommitted(final))
   throw new Error("Leave at least "+policy.minGap+" weeks before next year's first PPV");
 }
}

/** MPR11.9 (owner decision 19 Dec): when a season starts without a confirmed
 * PPV plan, as Year 1 does for founders, the owner may add ONE own PPV in the
 * second half of that year, at least four weeks ahead. Dates already
 * scheduled stay protected. */
export const LATE_OWN_PPV_FIRST_WEEK=27;
export const LATE_OWN_PPV_NOTICE_WEEKS=4;
export function lateOwnPpvWindow(currentWeek:number):{from:number;to:number}|null{
 const from=Math.max(LATE_OWN_PPV_FIRST_WEEK,currentWeek+LATE_OWN_PPV_NOTICE_WEEKS);
 return from<=52?{from,to:52}:null;
}
/** A plan confirmed after its year's first week is a late own-PPV plan. */
export function isLateYearPlan(year:number,confirmedWeekIndex:number){
 return confirmedWeekIndex>(year-1)*52;
}
export function validateLateOwnPpv(input:{currentWeek:number;
 events:readonly AnnualPremiumEvent[];existing?:readonly AnnualPremiumEvent[]}){
 if(input.events.length>1)throw new Error("Add one PPV of your own this year");
 const event=input.events[0];
 if(!event)return;
 if(input.existing?.some(x=>x.week===event.week&&x.seriesId===event.seriesId&&x.name===event.name))return;
 const window=lateOwnPpvWindow(input.currentWeek);
 if(!window||event.week<window.from||event.week>window.to)
  throw new Error(window?"Choose a week from "+window.from+" to "+window.to+" for this year's PPV":
   "It's too late in the year to add a PPV");
}
