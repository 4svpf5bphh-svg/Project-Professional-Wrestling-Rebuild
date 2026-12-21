import {SEGMENT_KINDS,type SegmentKind} from "../simulation/legacy/show-segments.js";

/** Certified, as-of-show wrestling programme context. The joined activity
 * record is authoritative. Previous meetings are limited to the preceding
 * twelve World weeks, not future results or an inferred storyline outcome.
 */
export interface VerifiedProgrammeBroadcast{
 programmeId:string;sideA:string;sideB:string;
 programmeFormat?:"RIVALRY"|"SOLO"|"RELATIONSHIP"|"FACTION";
 precedingMatches:number;precedingAngles:number;
 previousWinner:"A"|"B"|null;previousMatchWeek:number|null;
 previousChapter?:{kind:"MATCH"|"SEGMENT";weekIndex:number;segmentKind:SegmentKind|null};
 currentWinner:"A"|"B"|null;
 finaleCrowd?:number;storyBeatLanded?:true;storyContinued?:true;goHome?:true;
}
type RawProgramme={
 programmeId?:unknown;sideA?:unknown;sideB?:unknown;programmeFormat?:unknown;
 precedingMatches?:unknown;precedingAngles?:unknown;
 previousWinner?:unknown;previousMatchWeek?:unknown;currentWinner?:unknown;
 previousChapter?:unknown;
 finaleCrowd?:unknown;storyBeatLanded?:unknown;storyContinued?:unknown;goHome?:unknown;
};
export function parseVerifiedProgrammeBroadcast(raw:unknown):VerifiedProgrammeBroadcast{
 if(raw===null||typeof raw!=="object"||Array.isArray(raw))
  throw new Error("Invalid settled programme context");
 const p=raw as RawProgramme;
 const name=(x:unknown)=>typeof x==="string"&&x.length>0&&x.length<=300;
 const count=(x:unknown)=>typeof x==="number"&&Number.isSafeInteger(x)&&x>=0&&x<=500;
 const side=(x:unknown)=>x===null||x===undefined||x==="A"||x==="B";
 const week=(x:unknown)=>x===null||x===undefined||
  (typeof x==="number"&&Number.isSafeInteger(x)&&x>=0);
 const format=p.programmeFormat??"RIVALRY";
 const previous=p.previousChapter&&typeof p.previousChapter==="object"?
  p.previousChapter as {kind?:unknown;weekIndex?:unknown;segmentKind?:unknown}:null;
 if(!["RIVALRY","SOLO","RELATIONSHIP","FACTION"].includes(String(format))||
  !name(p.programmeId)||!name(p.sideA)||
  (format==="RIVALRY"&&!name(p.sideB))||
  (format!=="RIVALRY"&&p.sideB!==""&&p.sideB!==undefined&&!name(p.sideB))||
  !count(p.precedingMatches)||!count(p.precedingAngles)||
  !side(p.previousWinner)||!side(p.currentWinner)||!week(p.previousMatchWeek))
  throw new Error("Invalid settled programme context");
 return {programmeId:p.programmeId as string,sideA:p.sideA as string,
  sideB:typeof p.sideB==="string"?p.sideB:"",
  programmeFormat:format as VerifiedProgrammeBroadcast["programmeFormat"],
  precedingMatches:p.precedingMatches as number,
  precedingAngles:p.precedingAngles as number,
  previousWinner:(p.previousWinner??null) as "A"|"B"|null,
  previousMatchWeek:(p.previousMatchWeek??null) as number|null,
  ...(previous&&(previous.kind==="MATCH"||previous.kind==="SEGMENT")&&
    typeof previous.weekIndex==="number"&&week(previous.weekIndex)?
   {previousChapter:{kind:previous.kind,weekIndex:previous.weekIndex,
    segmentKind:SEGMENT_KINDS.find(value=>value===previous.segmentKind)??null}}:{}),
  currentWinner:(p.currentWinner??null) as "A"|"B"|null,
  ...(p.goHome===true?{goHome:true as const}:{}),
  ...(p.storyContinued===true?{storyContinued:true as const}:{}),
  ...(p.storyBeatLanded===true?{storyBeatLanded:true as const}:{}),
  ...(typeof p.finaleCrowd==="number"&&Number.isFinite(p.finaleCrowd)&&
   p.finaleCrowd>=0&&p.finaleCrowd<=100?{finaleCrowd:p.finaleCrowd}:{})};
}
export function certifiedPreviousChapterLine(programme:VerifiedProgrammeBroadcast|undefined,currentWeek:number){
 const previous=programme?.previousChapter;
 if(!previous||previous.weekIndex>=currentWeek)return null;
 const chapter=previous.kind==="MATCH"?"match":
  previous.segmentKind==="ATTACK"||previous.segmentKind==="POST_MATCH_ASSAULT"?"attack":
  previous.segmentKind==="TURN"?"turn":previous.segmentKind==="RESCUE"?"rescue":
  previous.segmentKind==="CONFRONTATION"?"face-off":previous.segmentKind==="CHALLENGE"?"challenge":"on-air scene";
 const when=previous.weekIndex===currentWeek-1?"last week":"on an earlier show";
 return "The previous chapter was the "+chapter+" "+when+".";
}
export function certifiedPayoffLine(p:VerifiedProgrammeBroadcast):string|null{
 if(p.finaleCrowd===undefined)return null;
 const subject=p.sideB?p.sideA+" and "+p.sideB:p.sideA;
 return p.finaleCrowd>=70?"The crowd was with "+subject+" to the last chapter.":
  p.finaleCrowd<55?"The story reached its ending, but the crowd gave "+subject+
   " little back. Give their next programme an earlier turning point.":
   "The audience stayed with "+subject+" through the final chapter.";
}
const week=(index:number)=>"Year "+(Math.floor(index/52)+1)+
 ", Week "+(index%52+1);
export function programmeBroadcastRecap(
 p:VerifiedProgrammeBroadcast,kind:"MATCH"|"SEGMENT",
):string{
 if(p.programmeFormat&&p.programmeFormat!=="RIVALRY"){
  const chapter=p.programmeFormat==="SOLO"?"character journey":
   p.programmeFormat==="RELATIONSHIP"?"relationship story":"faction story";
  const prior=p.precedingMatches+p.precedingAngles;
  return p.sideA+"'s "+chapter+" "+
   (kind==="SEGMENT"?"continued with an on-screen scene.":"featured a match chapter.")+
   (prior?" There were "+prior+" earlier recorded chapters.":" This was its first recorded chapter.");
 }
 const pairing=p.sideA+" vs "+p.sideB;
 const history=p.precedingMatches;
 const past=history?(
  " They had already met "+history+" "+
  (history===1?"time":"times")+" in the previous twelve weeks"+
  (p.previousMatchWeek!==null?
   "; the latest was "+week(p.previousMatchWeek):"")+
  (p.previousWinner==="A"?", won by "+p.sideA:
   p.previousWinner==="B"?", won by "+p.sideB:"")+"."
 ):" They had no previous recorded match in the last twelve weeks.";
 if(kind==="SEGMENT"){
  return "A new on-screen chapter in "+pairing+"."+
   past+" The scene is confirmed, but its intended confrontation is not automatically a match result.";
 }
 const outcome=p.currentWinner==="A"?" This chapter went to "+p.sideA+".":
  p.currentWinner==="B"?" This chapter went to "+p.sideB+".":
  " This chapter has no confirmed winning side.";
 const other=p.precedingAngles?" "+p.precedingAngles+
  (p.precedingAngles===1?" on-screen chapter":" on-screen chapters")+
  " also developed the issue in that period.":"";
 return pairing+" renewed their rivalry."+past+other+outcome+
  (p.storyContinued?" The rivalry is far from over.":"");
}
export function programmeManagementNote(
 programmes:readonly VerifiedProgrammeBroadcast[],
):string|null{
 if(!programmes.length)return null;
 const distinct=[...new Map(programmes.filter(p=>!p.programmeFormat||
  p.programmeFormat==="RIVALRY").map(p=>[p.programmeId,p])).values()];
 if(!distinct.length)return null;
 const established=distinct.filter(p=>p.precedingMatches>0||p.precedingAngles>0);
 if(!established.length)
  return distinct.length===1?
   "One rivalry had its first recorded chapter tonight. Give the audience a reason to remember its next one.":
   "Several rivalries began new chapters tonight. A clear next step for each will matter more than repeating the same scene.";
 if(established.length===1){
  const p=established[0]!;
  return p.sideA+" and "+p.sideB+
   " have history behind tonight's chapter. Review the actual finish or angle before deciding their next confrontation.";
 }
 return String(established.length)+" ongoing rivalries moved on tonight. Keep their next beats distinct rather than giving every feud another straight rematch.";
}
