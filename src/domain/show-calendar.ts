/** Calendar recurrence from the original PPW: one normal show slot per week,
 * independently recurring premium/special events. Projection is pure and
 * bounded; it never stores per-week occurrences or advances the World.
 */
export type ShowRole="FLAGSHIP"|"SECONDARY"|"DEVELOPMENTAL"|"SPECIAL"|"PREMIUM";
export type ShowKind="REGULAR"|"MAJOR";
export interface ShowSeries {
 seriesId:string;name:string;role:ShowRole;eventType:ShowKind;
 cadenceWeeks:number;anchorWeek:number;importance:number;active:boolean;
 /** Earned only by certified completed editions; never editable importance. */
 earnedPrestige?:number;celebratedEditions?:number;
 lastCelebratedWeekIndex?:number|null;
 posterStyle?:string|null;
}
export const weekIndex=(year:number,week:number)=>(year-1)*52+week-1;
export function dateAt(index:number){
 return {year:Math.floor(index/52)+1,week:index%52+1};
}
export function seriesDue(series:ShowSeries,index:number){
 return series.active&&index>=series.anchorWeek&&
  (index-series.anchorWeek)%series.cadenceWeeks===0;
}
/** Adapted from the original real-show-series roster. PPW compresses
 * WWE/AEW A/B television into alternating weeks rather than two normal
 * cards every week; special and crown PPVs retain separate identities.
 */
type AnnualPpv={slug:string;name:string;week:number;importance:number;marquee?:boolean};
type Profile={regular:{name:string;role:"FLAGSHIP"|"SECONDARY";every:number;
 anchor:number;importance:number}[];special:string;crown:string;crownImportance:number;
 annualPpvs?:readonly AnnualPpv[]};
const profiles:Record<string,Profile>={
 WWE:{regular:[
  {name:"Monday Night Raw",role:"FLAGSHIP",every:2,anchor:0,importance:76},
  {name:"Friday Night SmackDown",role:"SECONDARY",every:2,anchor:1,importance:75}],
  special:"WWE Premium Live Event",crown:"WrestleMania",crownImportance:100,
  annualPpvs:[
   {slug:"royal-rumble",name:"Royal Rumble",week:5,importance:96,marquee:true},
   {slug:"elimination-chamber",name:"Elimination Chamber",week:9,importance:89},
   {slug:"wrestlemania",name:"WrestleMania",week:16,importance:100,marquee:true},
   {slug:"backlash",name:"Backlash",week:19,importance:86},
   {slug:"clash-in-italy",name:"Clash in Italy",week:22,importance:85},
   {slug:"night-of-champions",name:"Night of Champions",week:26,importance:89},
   {slug:"summerslam",name:"SummerSlam",week:31,importance:98,marquee:true},
   {slug:"money-in-the-bank",name:"Money in the Bank",week:41,importance:94},
   {slug:"crown-jewel",name:"Crown Jewel",week:45,importance:91},
   {slug:"survivor-series",name:"Survivor Series",week:48,importance:97,marquee:true},
   {slug:"wrestlepalooza",name:"Wrestlepalooza",week:50,importance:86}
  ]},
 AEW:{regular:[
  {name:"AEW Dynamite",role:"FLAGSHIP",every:2,anchor:0,importance:72},
  {name:"AEW Collision",role:"SECONDARY",every:2,anchor:1,importance:66}],
  special:"AEW PPV",crown:"All In",crownImportance:97,
  annualPpvs:[
   {slug:"revolution",name:"Revolution",week:11,importance:94,marquee:true},
   {slug:"dynasty",name:"Dynasty",week:15,importance:88},
   {slug:"double-or-nothing",name:"Double or Nothing",week:21,importance:95,marquee:true},
   {slug:"forbidden-door",name:"Forbidden Door",week:26,importance:90},
   {slug:"redemption",name:"Redemption",week:30,importance:87},
   {slug:"all-in",name:"All In",week:35,importance:99,marquee:true},
   {slug:"all-out",name:"All Out",week:39,importance:96,marquee:true},
   {slug:"wrestledream",name:"WrestleDream",week:42,importance:91},
   {slug:"full-gear",name:"Full Gear",week:46,importance:95,marquee:true},
   {slug:"worlds-end",name:"Worlds End",week:51,importance:92}
  ]},
 NJPW:{regular:[{name:"NJPW Road Series",role:"FLAGSHIP",every:1,anchor:0,importance:68}],
  special:"NJPW Major Event",crown:"Wrestle Kingdom",crownImportance:99},
 NXT:{regular:[{name:"NXT",role:"FLAGSHIP",every:1,anchor:0,importance:63}],
  special:"NXT Special Event",crown:"NXT Stand & Deliver",crownImportance:93},
 TNA:{regular:[{name:"TNA iMPACT!",role:"FLAGSHIP",every:1,anchor:0,importance:64}],
  special:"TNA Special Event",crown:"Bound For Glory",crownImportance:94},
 CMLL:{regular:[{name:"CMLL Super Viernes",role:"FLAGSHIP",every:1,anchor:0,importance:66}],
  special:"CMLL Major Event",crown:"CMLL Anniversary Show",crownImportance:96},
 ROH:{regular:[{name:"ROH Wrestling",role:"FLAGSHIP",every:1,anchor:0,importance:60}],
  special:"ROH Special Event",crown:"ROH Supercard of Honor",crownImportance:92},
 STARDOM:{regular:[{name:"STARDOM Live",role:"FLAGSHIP",every:1,anchor:0,importance:64}],
  special:"STARDOM Major Event",crown:"STARDOM Dream Queendom",crownImportance:95}
};
export function defaults(name:string,cadence:number,majorInterval:number):ShowSeries[]{
 const regular=Math.max(1,Math.floor(cadence||1));
 const interval=Math.max(2,Math.floor(majorInterval||4));
 const profile=profiles[name.trim().toUpperCase()==="TNA WRESTLING"?
  "TNA":name.trim().toUpperCase()];
 if(profile){
  const specialEvery=regular*interval;
  return [
   ...profile.regular.map((show,i):ShowSeries=>({
    seriesId:i===0?"calendar-default-flagship":"calendar-default-secondary-"+i,
    name:show.name,role:show.role,eventType:"REGULAR",
    cadenceWeeks:regular*show.every,anchorWeek:show.anchor,
    importance:show.importance,active:true
   })),
   ...(profile.annualPpvs?
    profile.annualPpvs.map((ppv):ShowSeries=>({
     seriesId:"calendar-default-ppv-"+ppv.slug,name:ppv.name,
     role:ppv.marquee?"PREMIUM":"SPECIAL",eventType:"MAJOR",
     cadenceWeeks:52,anchorWeek:ppv.week-1,
     importance:ppv.importance,active:true
    })):
    [{seriesId:"calendar-default-special",name:profile.special,role:"SPECIAL",
      eventType:"MAJOR",cadenceWeeks:specialEvery,
      anchorWeek:Math.min(specialEvery-1,regular*3),
      importance:87,active:true} as ShowSeries,
     {seriesId:"calendar-default-crown",name:profile.crown,role:"PREMIUM",
      eventType:"MAJOR",cadenceWeeks:52,anchorWeek:13,
      importance:profile.crownImportance,active:true} as ShowSeries])
  ];
 }
 return [
  {seriesId:"calendar-default-flagship",name:name+" Flagship",role:"FLAGSHIP",
   eventType:"REGULAR",cadenceWeeks:regular,anchorWeek:0,importance:58,active:true},
  {seriesId:"calendar-default-premium",name:name+" Premium",role:"PREMIUM",
   eventType:"MAJOR",cadenceWeeks:regular*interval,
   anchorWeek:regular*(interval-1),importance:85,active:true}
 ];
}
export function validateSeries(series:ShowSeries){
 if(!series.seriesId||series.seriesId.length>200||
  !series.name.trim()||series.name.trim().length>80)
  throw new Error("Show calendar identity or name is invalid");
 if(!["FLAGSHIP","SECONDARY","DEVELOPMENTAL","SPECIAL","PREMIUM"].includes(series.role))
  throw new Error("Invalid show calendar role");
 if(series.eventType!==(regularRole(series.role)?"REGULAR":"MAJOR"))
  throw new Error("Regular and premium show roles cannot be mixed");
 if(!Number.isSafeInteger(series.cadenceWeeks)||series.cadenceWeeks<1||
  series.cadenceWeeks>260||!Number.isSafeInteger(series.anchorWeek)||
  series.anchorWeek<0||series.anchorWeek>=series.cadenceWeeks||
  !Number.isFinite(series.importance)||series.importance<1||
  series.importance>100)throw new Error("Invalid show recurrence or importance");
}
export function regularRole(role:ShowRole){
 return role==="FLAGSHIP"||role==="SECONDARY"||role==="DEVELOPMENTAL";
}
function gcd(a:number,b:number):number{
 while(b){const r=a%b;a=b;b=r;}return a;
}
/** Exact modular-collision test, not an unreliable six-week sample. */
export function validateSchedule(series:readonly ShowSeries[]){
 const active=series.filter(x=>x.active);
 if(active.length>16)throw new Error("Calendar has too many active series");
 for(const s of active)validateSeries(s);
 if(active.filter(s=>s.role==="FLAGSHIP").length!==1)
  throw new Error("Each promotion must retain exactly one flagship");
 const names=new Set<string>();
 for(const s of active){
  const key=s.name.trim().toLocaleLowerCase("en-GB");
  if(names.has(key))throw new Error("Duplicate show names are not allowed");
  names.add(key);
 }
 for(const [kind,shows] of [
  ["normal",active.filter(s=>regularRole(s.role))],
  ["premium",active.filter(s=>!regularRole(s.role))]
 ] as const){
  for(let i=0;i<shows.length;i++)for(let j=i+1;j<shows.length;j++){
   const a=shows[i]!,b=shows[j]!;
   if(Math.abs(a.anchorWeek-b.anchorWeek)%gcd(a.cadenceWeeks,b.cadenceWeeks)===0)
    throw new Error(kind==="normal"?
     "Only one normal A/B show may run per PPW week":
     "Only one additional PPV or special may run per PPW week");
  }
 }
}
export function occurrences(series:readonly ShowSeries[],start:number,weeks:number){
 if(!Number.isSafeInteger(weeks)||weeks<1||weeks>52)
  throw new Error("Invalid calendar horizon");
 return Array.from({length:weeks},(_,offset)=>{
  const index=start+offset;
  return {...dateAt(index),offset,
   shows:series.filter(s=>seriesDue(s,index)).sort((a,b)=>
    Number(regularRole(b.role))-Number(regularRole(a.role))||
    b.importance-a.importance||a.name.localeCompare(b.name))};
 });
}

/** World days run Monday (1) to Sunday (7). Original profiles supplied
 * cadence and identity, but no numeric weekday. These are defaults for the
 * stock series only. An agreement always wins, including on alternating TV. */
export function seriesNight(promotion:string,seriesId:string|null|undefined):number|undefined{
 const key=promotion.trim().toUpperCase();
 if(seriesId==="calendar-default-secondary-1")return key==="WWE"?5:key==="AEW"?6:undefined;
 if(seriesId!=="calendar-default-flagship")return;
 return ({WWE:1,AEW:3,NXT:2,CMLL:5} as Record<string,number>)[key];
}
export function regularNight(promotion:string,seriesId:string|null|undefined,
 signedDay?:number|null,previous?:Record<string,number>|null){
 return signedDay??seriesNight(promotion,seriesId)??previous?.[seriesId??""]??previous?.[""]??null;
}
