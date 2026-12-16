import type {WorldNewsStory} from "../db/world-news.js";
export type Veracity="SUBSTANTIATED"|"DISTORTED"|"FABRICATED";
export type RumourSubject=
 |{kind:"TITLE";championshipId:string}
 |{kind:"ANGLE"|"MATCH";personIds:readonly string[]};
export interface RumourCase extends Record<string,unknown>{
 case_key:string;origin_week_index:number;last_followup_week_index:number|null;
 chapter:number;veracity:Veracity;promotion_id:string;promotion_name:string;
 show_id:string;headline:string;subject:RumourSubject|null
}
export function rumourCaseVeracity(key:string):Veracity{
 let h=2166136261;for(const c of key){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}
 return (["SUBSTANTIATED","DISTORTED","FABRICATED"] as const)[(h>>>0)%3]!;
}
export function coversRumourSubject(evidence:RumourSubject,subject:RumourSubject):boolean{
 if(evidence.kind==="TITLE"&&subject.kind==="TITLE")
  return evidence.championshipId===subject.championshipId;
 return evidence.kind!=="TITLE"&&subject.kind!=="TITLE"&&
  evidence.kind===subject.kind&&subject.personIds.every(id=>evidence.personIds.includes(id));
}
export function publicRumourDevelopment(c:RumourCase,stories:readonly WorldNewsStory[]):WorldNewsStory|undefined{
 const subject=c.subject;
 if(!subject)return undefined;
 return stories.find(s=>s.desk==="OFFICIAL"&&s.certainty==="CONFIRMED"&&
  s.promotionId===c.promotion_id&&s.showId!==c.show_id&&s.sourceKind===subject.kind&&
  s.rumourSubject&&coversRumourSubject(s.rumourSubject,subject));
}
export function rumourFollowup(c:RumourCase,year:number,week:number,evidence:WorldNewsStory):WorldNewsStory{
 const final=c.chapter>0;
 const title=final?"The gossip desk revisits "+evidence.promotionName:
  "A fresh twist for the "+evidence.promotionName+" rumour mill";
 const angle=final?
  "The desk is retiring its earlier theory. The latest story stands on its own.":
  "The earlier theory is still speculation.";
 const framing:Record<Veracity,string>={
  SUBSTANTIATED:"The public result gives the desk a reason to revisit its theory.",
  DISTORTED:"The desk may have read too much into the first story.",
  FABRICATED:"The desk is treating its earlier pitch as fantasy booking."
 };
 return {key:"followup:"+c.case_key+":"+year+":"+week,desk:"DIRT",
  certainty:"SPECULATION",promotionId:c.promotion_id,promotionName:c.promotion_name,
  showId:evidence.showId,sourceKind:evidence.sourceKind,title:title.slice(0,240),
  summary:(evidence.title+". "+framing[c.veracity]+" "+angle+
   " The earlier rumour was “"+c.headline+"”").slice(0,600)};
}

/** Alternate premise groups between editions so the same premise cannot lead twice in a row. */
export function weeklyRumourPremise(seed:number,count:number,weekIndex?:number):number{
 if(weekIndex===undefined||count<2)return seed%count;
 const parity=weekIndex%2;
 return parity+2*(seed%Math.floor((count+1-parity)/2));
}
