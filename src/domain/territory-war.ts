import {MATCH_STIPULATIONS,compatibleStipulations,type MatchStipulation} from "./match-stipulations.js";
import {DeterministicRng,deterministicSeedFromText} from "../simulation/legacy/rng.js";

/** The Territory War: twelve weeks, scored on ground gained since the season
 * began, so the better-known promotion has no head start. */
export const SEASON_WEEKS=12;
export const seasonOf=(weekIndex:number)=>Math.floor(weekIndex/SEASON_WEEKS);
export const seasonWeek=(weekIndex:number)=>weekIndex%SEASON_WEEKS+1;
export const lastWeekOfSeason=(weekIndex:number)=>seasonWeek(weekIndex)===SEASON_WEEKS;

/** A lead smaller than this is still anybody's. */
const CLEAR_LEAD=1;
export type GroundState={holder:string|null;contested:boolean;
 /** Everyone still in a close fight. Empty when somebody holds it or nobody has moved. */
 contenders:string[]};
/** Works for any number of promotions: the leader has to be clear of second. */
export function groundState(gains:Readonly<Record<string,number>>):GroundState{
 const [first,second]=Object.entries(gains).sort((a,b)=>b[1]-a[1]);
 if(!first||first[1]<.5)return {holder:null,contested:false,contenders:[]};
 if(first[1]-Math.max(0,second?.[1]??0)>=CLEAR_LEAD)return {holder:first[0],contested:false,contenders:[]};
 const contenders=Object.entries(gains).filter(([,gain])=>gain>=.5&&first[1]-gain<CLEAR_LEAD).map(([id])=>id).sort();
 return {holder:null,contested:contenders.length>1,contenders:contenders.length>1?contenders:[]};
}
/** Most territories wins. Level at the top is a draw. */
export function seasonResult(territories:readonly Readonly<Record<string,number>>[],promotions:readonly string[]){
 const held=Object.fromEntries(promotions.map(id=>[id,0])) as Record<string,number>;
 for(const gains of territories){
  const {holder}=groundState(gains);
  if(holder!==null)held[holder]=(held[holder]??0)+1;
 }
 const [first,second]=Object.entries(held).sort((a,b)=>b[1]-a[1]);
 return {held,winner:first&&first[1]>0&&first[1]>(second?.[1]??0)?first[0]:null};
}

export interface RoadTrip{
 promotionId:string;promotionName:string;personId:string;personName:string;
 marketId:string;marketName:string;popularity:number|null;inRingQuality:number|null;
 /** The promotion's current standing there, before the trip. */
 awareness:number;
 /** They were in the same place on their previous trip. */
 repeat:boolean;
}
export interface RoadResult{trip:RoadTrip;ground:number;clash:"WON"|"LOST"|null;story:string}

const reasons={
 star:["Fans will queue to meet them","Sells out a small hall on the name alone","The local paper will want a photograph","People will drive two hours to be there","Gets stopped for a selfie at every service station","Puts your name on every poster in town"],
 worker:["Wins people over once the bell rings","Nobody leaves early when they're on","Makes strangers care by the third minute","Will steal the night from the local hero"],
 known:["A face people know","Good company at a signing table","Someone's dad will swear he saw them years ago","Reliable, friendly and always on time"],
 hungry:["Hungry, and glad of the chance","Will put the ring up and take it down again","Nothing to lose and plenty to prove","Would sleep in the van to be on the poster"],
} as const;
/** The group says how big a draw they are. The turn keeps a list from repeating itself. */
export function roadReason(person:{popularity:number|null;inRingQuality:number|null},turn=0):string{
 const popularity=person.popularity??0;
 const lines=popularity>=70?reasons.star:(person.inRingQuality??0)>=75?reasons.worker:popularity>=50?reasons.known:reasons.hungry;
 return lines[turn%lines.length]!;
}
const pull=(trip:RoadTrip)=>(trip.popularity??40)>=70?5:(trip.popularity??40)>=50?4:3;

const solo=[
 (t:RoadTrip)=>`${t.personName} stayed two hours past closing time to sign for everyone in the queue. ${t.marketName} will remember that.`,
 (t:RoadTrip)=>`A small hall, a loud crowd and ${t.personName} on the microphone. By the end ${t.marketName} was chanting ${t.promotionName}.`,
 (t:RoadTrip)=>`${t.personName} took on the local champion as a favour and won the room over. The promoter has already asked when ${t.promotionName} is coming back.`,
 (t:RoadTrip)=>`The van broke down an hour outside ${t.marketName}. ${t.personName} walked in with the merchandise boxes and got the biggest cheer of the night.`,
 (t:RoadTrip)=>`${t.personName} spent the morning at a school and the evening in the ring. Half of ${t.marketName} seems to have a photograph.`,
 (t:RoadTrip)=>`${t.personName} went on local radio for five minutes and stayed for an hour. The phones at ${t.promotionName} have not stopped.`,
] as const;
const again=[
 (t:RoadTrip)=>`${t.personName} worked hard, but ${t.marketName} saw ${t.promotionName} only last time. A good night, with a few empty seats at the back.`,
 (t:RoadTrip)=>`The regulars in ${t.marketName} came out again for ${t.personName}. There were not many new faces.`,
] as const;
const won=[
 (t:RoadTrip,o:RoadTrip)=>`Two vans pulled into ${t.marketName} on the same night. ${t.personName} drew the crowd, and ${o.personName} of ${o.promotionName} finished to the sound of chairs being stacked.`,
 (t:RoadTrip,o:RoadTrip)=>`${t.personName} found out ${o.personName} was working across the street, opened the doors and turned the music up. ${t.marketName} belongs to ${t.promotionName} this week.`,
] as const;
const lost=[
 (t:RoadTrip,o:RoadTrip)=>`${t.personName} gave ${t.marketName} everything. ${o.personName} was across the street for ${o.promotionName} and drew the bigger crowd.`,
 (t:RoadTrip,o:RoadTrip)=>`Wrong night to be in ${t.marketName}. ${o.promotionName} sent ${o.personName}, and ${t.personName} spent the evening hearing the cheers through the wall.`,
] as const;

const names=(trips:readonly RoadTrip[])=>trips.map(o=>`${o.personName} of ${o.promotionName}`).join(", ").replace(/, ([^,]*)$/," and $1");
/** Three or more promotions in one place. */
const crowded=[
 (t:RoadTrip,o:readonly RoadTrip[])=>`${t.marketName} has never had a night like it. ${names(o)} were all in town, and ${t.personName} still had the longest queue.`,
 (t:RoadTrip,o:readonly RoadTrip[])=>`Every hall in ${t.marketName} was booked on the same night. ${names(o)} put up a fight, but the crowd went home talking about ${t.personName}.`,
] as const;

/** Settle one week of trips. Same-place trips clash, however many arrive: the
 * best night counts double and every other counts half. The same week always settles the same way. */
export function settleRoadTrips(seed:string,trips:readonly RoadTrip[]):RoadResult[]{
 const draws=new Map([...trips].sort((a,b)=>a.promotionId<b.promotionId?-1:1).map(trip=>{
  const rng=new DeterministicRng(deterministicSeedFromText(seed+":road:"+trip.promotionId+":"+trip.personId));
  return [trip,{swing:rng.next(),night:rng.next(),line:rng.next()}] as const;
 }));
 const night=(trip:RoadTrip)=>(trip.popularity??40)*.5+(trip.inRingQuality??40)*.3+draws.get(trip)!.night*40;
 return trips.map(trip=>{
  const {swing,line}=draws.get(trip)!;
  const others=trips.filter(other=>other!==trip&&other.marketId===trip.marketId);
  const best=[trip,...others].sort((a,b)=>night(b)-night(a)||(a.promotionId<b.promotionId?-1:1))[0]!;
  const clash=!others.length?null:best===trip?"WON" as const:"LOST" as const;
  const rival=clash==="LOST"?best:others[0];
  // Little is left to win where everyone already knows the promotion.
  const room=1-Math.max(0,Math.min(100,trip.awareness))/140;
  const ground=(pull(trip)-.5+swing)*room*(trip.repeat?.5:1)*(clash==="WON"?2:clash==="LOST"?.5:1);
  const pick=<T>(bank:readonly T[])=>bank[Math.min(bank.length-1,Math.floor(line*bank.length))]!;
  const story=clash?(clash==="WON"&&others.length>1?pick(crowded)(trip,others):pick(clash==="WON"?won:lost)(trip,rival!)):pick(trip.repeat?again:solo)(trip);
  return {trip,ground:Math.round(Math.min(100-trip.awareness,ground)*100)/100,clash,story};
 });
}

/** Match rules the season's winner may put on the next supershow main event.
 * Every one works for both singles and tag, so it can never block the card. */
export const WAR_STIPULATIONS=MATCH_STIPULATIONS.filter(({value})=>value!=="STANDARD"&&value!=="FACTION_WAR"&&
 compatibleStipulations("SINGLES").includes(value)&&compatibleStipulations("TAG").includes(value));
export const isWarStipulation=(value:unknown):value is MatchStipulation=>WAR_STIPULATIONS.some(item=>item.value===value);
