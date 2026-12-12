export type CareerEpisode={week:number;kind:string;detail?:string;due?:number;delta?:number};
export type WorkingChange={week:number;delta:number;shows:number;team:boolean;strain:boolean};
const date=(week:number)=>"Y"+(1+Math.floor(week/52))+" W"+(1+week%52);
const signed=(n:number)=>(n>0?"+":"")+n;
const label=(value?:string)=>value?.toLowerCase().replaceAll("_"," ")??"";
export function careerLine(e:CareerEpisode){
 const detail=e.detail?" against "+e.detail:"";
 const action=e.kind==="WIN"?"Won"+detail:e.kind==="LOSS"?"Lost"+detail:
  e.kind==="NO_WINNER"?"No winner"+detail:e.kind==="MEDICAL_ABSENCE"?"Medical absence":
  e.kind==="REQUEST"?"Raised "+(e.detail==="LOSS_STREAK"?"a run of defeats":label(e.detail)):
  e.kind==="ANSWER"?"Manager · "+(e.detail==="TALK"?"listened":label(e.detail))+
   (e.due!=null?" · due "+date(e.due):""):
  "Commitment "+label(e.kind)+(e.detail?" · "+label(e.detail):"")+
   (e.delta?" · promotion trust "+signed(e.delta):"");
 return date(e.week)+" · "+action;
}
export function workingLine(c:WorkingChange){
 return date(c.week)+" · "+(c.team?"Teammates":"Opponents")+" · "+c.shows+
  (c.strain?" poor":" strong")+" outings · professional trust "+signed(c.delta);
}
export function lossReply(episodes:CareerEpisode[],week:number,decision:string,ambition?:string|null){
 const results=episodes.filter(e=>e.week===week&&["WIN","LOSS","NO_WINNER"].includes(e.kind));
 const last=results.at(-1);
 if(!last)return;
 const rival=last.detail?" against "+last.detail:"";
 const response=last.kind==="WIN"?"That win"+rival+" gives me something to build on.":
  last.kind==="LOSS"?"Another loss"+rival+". I need a way to turn this around.":
  "No decision"+rival+". I still want a clear result.";
 return (decision==="TALK"?"You heard me out. ":"")+response+
  (last.kind==="WIN"&&ambition==="CHAMPIONSHIP"?" I want to get into the title picture.":"");
}
