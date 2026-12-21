export type CareerEpisode={week:number;kind:string;detail?:string;due?:number;delta?:number};
export type WorkingChange={week:number;delta:number;shows:number;team:boolean;strain:boolean};
const date=(week:number)=>"Y"+(1+Math.floor(week/52))+" W"+(1+week%52);
const signed=(n:number)=>(n>0?"+":"")+n;
const label=(value?:string)=>value?.toLowerCase().replaceAll("_"," ")??"";
export function careerLine(e:CareerEpisode){
 if(e.kind==="TITLE_WON")return date(e.week)+" · Won the "+e.detail;
 if(e.kind.startsWith("LAST_CHANCE")||e.kind.startsWith("RETURN_MATCH")||e.kind.startsWith("NUMBER_ONE_CONTENDER")){
  const story=e.kind.startsWith("LAST_CHANCE")?"Last chance":
   e.kind.startsWith("NUMBER_ONE_CONTENDER")?"No. 1 contender":"Return match";
  const status=e.kind.startsWith("NUMBER_ONE_CONTENDER")?e.kind.split("_")[3]:e.kind.split("_")[2];
  return date(e.week)+" · "+story+" · "+e.detail+(e.due!=null?" through "+date(e.due):" · "+label(status))+
   (e.delta?" · promotion trust "+signed(e.delta):"");
 }
 const detail=e.detail?" against "+e.detail:"";
 const action=e.kind==="WIN"?"Won"+detail:e.kind==="LOSS"?"Lost"+detail:
  e.kind==="NO_MATCH"?"No match that week":e.kind==="NO_WINNER"?"No winner"+detail:e.kind==="MEDICAL_ABSENCE"?"Medical absence":
  e.kind==="REQUEST"?"Raised "+(e.detail==="LOSS_STREAK"?"a run of defeats":label(e.detail)):
  e.kind==="ANSWER"?"Manager · "+(e.detail==="TALK"?"listened":label(e.detail))+
   (e.due!=null?" · due "+date(e.due):""):
  "Commitment "+label(e.kind)+(e.detail?" · "+label(e.detail):"")+
   (e.delta?" · promotion trust "+signed(e.delta):"");
 return date(e.week)+" · "+action;
}
export function workingLine(c:WorkingChange){
 return date(c.week)+" · "+(c.team?"Teammates":"Opponents")+" · "+c.shows+
  (c.strain?" poor":" strong")+" outings · professional trust "+(c.delta?signed(c.delta):"unchanged");
}
export function lossReply(episodes:CareerEpisode[],week:number,decision:string,ambition?:string|null){
 const results=episodes.filter(e=>e.week===week&&["WIN","LOSS","NO_WINNER","NO_MATCH"].includes(e.kind));
 const last=results.at(-1);
 if(!last)return;
 if(last.kind==="NO_MATCH")return "You listened, but I didn’t get a match. When can I turn this around?";
 const rival=last.detail?" against "+last.detail:"";
 const title=episodes.find(e=>e.week===week&&e.kind==="TITLE_WON");
 // A weekly title memory cannot identify which of multiple matches paid off.
 if(title&&results.length===1&&last.kind==="WIN")return "You heard me out. That win"+rival+" put the "+title.detail+" in my hands. Now I have to hold on to it.";
 const response=last.kind==="WIN"?"That win"+rival+" gives me something to build on.":
  last.kind==="LOSS"?"Another loss"+rival+". I need a way to turn this around.":
  "No decision"+rival+". I still want a clear result.";
 return (decision==="TALK"?"You heard me out. ":"")+response+
  (last.kind==="WIN"&&ambition==="CHAMPIONSHIP"?" I want to keep proving I belong at the top.":
   ambition==="STABILITY"?" I need a steady run.":ambition==="HEADLINE"?" Give me a chance to close the show.":"");
}
