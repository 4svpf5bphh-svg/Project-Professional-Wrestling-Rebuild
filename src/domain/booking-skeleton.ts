import {readCanonicalMatchLayout} from "./match-sides.js";
import {SEGMENT_BOOKING_RULES} from "./segment-booking.js";
import type {SegmentKind} from "../simulation/legacy/show-segments.js";

type MatchFormat="SINGLES"|"TRIPLE_THREAT"|"FOUR_WAY"|"TAG"|"TRIOS"|"FOUR_V_FOUR"|"FIVE_V_FIVE"|"MULTI_TEAM"|"BATTLE_ROYAL";
export type SkeletonSlot=
 |{kind:"MATCH";format:MatchFormat;minutes:number}
 |{kind:"SEGMENT";format:SegmentKind;minutes:number;afterMatchIndex?:number};
export type BookingSkeletonPlan={name:string;slots:SkeletonSlot[]};

export function bookingSkeletonSlots(rows:readonly {slot_id:string;kind:string;payload:unknown}[]):SkeletonSlot[]{
 if(rows.length<1||rows.length>24)throw Error("A skeleton needs one to 24 saved matches and angles");
 return rows.map((row,index)=>{
  const payload=row.payload as Record<string,unknown>;
  if(row.kind==="MATCH"){
   const layout=readCanonicalMatchLayout(row.payload);
   const sides=layout.sides.length;
   const size=layout.sides[0]?.participants.length??1;
   const format=layout.family==="INDIVIDUAL"?
    sides===2?"SINGLES":sides===3?"TRIPLE_THREAT":sides===4?"FOUR_WAY":"BATTLE_ROYAL":
    sides>2?"MULTI_TEAM":size===2?"TAG":size===3?"TRIOS":size===4?"FOUR_V_FOUR":"FIVE_V_FIVE";
   const minutes=Number(payload.plannedLengthMinutes??18);
   if(!Number.isSafeInteger(minutes)||minutes<3||minutes>120)throw Error("A saved match has invalid timing");
   return {kind:"MATCH",format,minutes};
  }
  if(row.kind==="SEGMENT"&&typeof payload.kind==="string"&&Object.hasOwn(SEGMENT_BOOKING_RULES,payload.kind)){
   const minutes=Number(payload.durationMinutes??5);
   if(!Number.isSafeInteger(minutes)||minutes<1||minutes>30)throw Error("A saved angle has invalid timing");
   const parent=rows.findIndex((candidate,i)=>i<index&&candidate.kind==="MATCH"&&candidate.slot_id===payload.sourceMatchSlotId);
   return {kind:"SEGMENT",format:payload.kind as SegmentKind,minutes,...(parent<0?{}:{afterMatchIndex:parent})};
  }
  throw Error("A saved slot type cannot be reused in a skeleton");
 });
}
