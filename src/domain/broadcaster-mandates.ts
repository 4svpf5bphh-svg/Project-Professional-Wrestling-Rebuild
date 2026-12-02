export const MANDATE_WINDOW=13;
export type MandateStage="ON_TRACK"|"WARNING"|"PROBATION"|"NOTICE"|"CANCELLED";
export interface BroadcasterMandate {
 stage:MandateStage;
 scheduled:number;
 delivered:number;
 assessedWeek:number;
 missedReviews:number;
 noticeWeek?:number;
 originalEndWeek?:number;
}
export function reviewBroadcasterMandate(input:{
 current:BroadcasterMandate|null;week:number;start:number;end:number;scheduled:boolean;delivered:boolean;
}):BroadcasterMandate|null{
 const {current,week,start,end,scheduled,delivered}=input;
 if((current?.assessedWeek??-1)>=week||week<start||week>end)return null;
 const next:BroadcasterMandate={stage:current?.stage??"ON_TRACK",
  scheduled:(current?.scheduled??0)+Number(scheduled),
  delivered:(current?.delivered??0)+Number(delivered),
  missedReviews:current?.missedReviews??0,assessedWeek:week,
  ...(current?.noticeWeek!==undefined?{noticeWeek:current.noticeWeek}:{})};
 const meetsTarget=next.delivered*4>=next.scheduled*3;
 if(next.stage==="NOTICE"&&week>=(next.noticeWeek??week)+4&&next.scheduled>=2){
  return meetsTarget?{...next,stage:"ON_TRACK",scheduled:0,delivered:0,missedReviews:0}:
   {...next,stage:"CANCELLED",originalEndWeek:end};
 }
 if((week-start+1)%MANDATE_WINDOW!==0||next.stage==="NOTICE")return next;
 if(next.scheduled>=3){
  next.missedReviews=meetsTarget?0:next.missedReviews+1;
  next.stage=meetsTarget?"ON_TRACK":next.missedReviews===1?"WARNING":"PROBATION";
  if(next.missedReviews>=3&&week+4<end){
   next.stage="NOTICE";
   next.noticeWeek=week;
  }
 }
 return {...next,scheduled:0,delivered:0};
}
export const probationPay=(agreed:number,baseline:number,stage:MandateStage)=>
 stage==="PROBATION"||stage==="NOTICE"?agreed-Math.floor(Math.max(0,agreed-baseline)/2):agreed;
