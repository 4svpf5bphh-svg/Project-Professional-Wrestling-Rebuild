/** A wrestler's own private, verified promotion rivalry chapters.
 * The projection may only originate from settled programme activities;
 * it is read-only and cannot turn a scene into a victory or feud promise.
 */
import {PROGRAMME_HEAT_BANDS} from "./programme-signals.js";
export interface WrestlerRivalryMemory{
 kind:"RIVALRY_MATCH"|"RIVALRY_ANGLE";
 relatedName:string;
 ownSide:"A"|"B";
 winnerSide:"A"|"B"|null;
 weekIndex:number;
}
export function describeWrestlerRivalryMemory(m:WrestlerRivalryMemory):string{
 if(!Number.isSafeInteger(m.weekIndex)||m.weekIndex<0||
  !["A","B"].includes(m.ownSide)||!["A","B",null].includes(m.winnerSide)||
  !m.relatedName.trim()||m.relatedName.length>300||
  !["RIVALRY_MATCH","RIVALRY_ANGLE"].includes(m.kind))
  throw new Error("Invalid verified wrestler rivalry memory");
 if(m.kind==="RIVALRY_ANGLE")
  return "A rivalry chapter with "+m.relatedName+" played out on screen";
 if(m.winnerSide===null)
  return "A rivalry match with "+m.relatedName+" ended without a confirmed winning side";
 if(m.winnerSide===m.ownSide)
  return "They won a recorded rivalry match against "+m.relatedName;
 return "They lost a recorded rivalry match against "+m.relatedName;
}
export interface StaffRivalryEvidence{
 sideA:string;sideB:string;heat:number|null;
 programmeFormat?:"RIVALRY"|"SOLO"|"RELATIONSHIP"|"FACTION";
 lastKind:"MATCH"|"SEGMENT"|null;lastWeekIndex:number|null;
 lastWinnerSide:"A"|"B"|null;
 lastMatchWinnerSide:"A"|"B"|null;
 lastMatchWeekIndex:number|null;
 directionChoice:"PURSUE_REMATCH"|"PLAN_RETALIATION"|"LET_STAND"|null;
 directionWeekIndex:number|null;
 laterMatch:boolean;laterAngle:boolean;
}
export function deriveStaffRivalryObservations(story:StaffRivalryEvidence|null):{
 creative:string|null;commentary:string|null;roadAgent:string|null;
 priority:string|null;
}{
 if(!story)return {creative:null,commentary:null,roadAgent:null,priority:null};
 const format=story.programmeFormat??"RIVALRY";
 if(!["RIVALRY","SOLO","RELATIONSHIP","FACTION"].includes(format)||
  !story.sideA.trim()||(format==="RIVALRY"&&!story.sideB.trim())||
  !["MATCH","SEGMENT",null].includes(story.lastKind)||
  !["A","B",null].includes(story.lastWinnerSide)||
  ![null,"PURSUE_REMATCH","PLAN_RETALIATION","LET_STAND"].includes(story.directionChoice)||
  !Number.isFinite(story.heat??0))
  throw new Error("Invalid staff rivalry evidence");
 if(format!=="RIVALRY"){
  // Character, relationship and faction stories are not rivalries and have
  // no canonical B side. An ordinary match winner cannot establish one.
  const label=format==="SOLO"?"character":format==="RELATIONSHIP"?
   "relationship":"faction";
  const cast=story.sideA;
  const last=story.lastKind==="MATCH"?
   "a match linked to this story":story.lastKind==="SEGMENT"?
   "a recorded on-screen scene":"no completed on-screen chapter yet";
  const observation=cast+" has "+last+" in the "+label+" story.";
  return {
   creative:observation+" I'd give the next appearance a different reason to happen; "+
    "we don't need to invent an opponent.",
   commentary:observation+" Commentary should call what actually aired, "+
    "not pretend this is already a feud.",
   roadAgent:observation+" We can fit a new beat around the next real card "+
    "without inventing a rivalry match.",
   priority:null
  };
 }
 const pairing=story.sideA+" and "+story.sideB;
 const last=story.lastKind==="MATCH"?
  "Their last recorded rivalry chapter was a match"+
   (story.lastWinnerSide==="A"?", won by "+story.sideA:
    story.lastWinnerSide==="B"?", won by "+story.sideB:"")+". ":
  story.lastKind==="SEGMENT"?"Their latest chapter was an on-screen angle. "+
   (story.lastMatchWeekIndex!==null?
    "Their previous recorded match"+
    (story.lastMatchWinnerSide==="A"?" went to "+story.sideA:
     story.lastMatchWinnerSide==="B"?" went to "+story.sideB:" had no confirmed winner")+
    ". ":""):
  "This rivalry has not yet had a completed chapter. ";
 const unresolved=story.directionChoice==="PURSUE_REMATCH"&&!story.laterMatch?
  "A return bout was requested but has not been completed.":
  story.directionChoice==="PLAN_RETALIATION"&&!story.laterAngle?
  "The booker considered retaliation, but no later rivalry angle has been completed.":
  null;
 const active=unresolved?
  "Don't assume that direction has already played out. ":
  "Build on what actually happened; the next finish remains the booker's decision. ";
 return {
  creative:"On "+pairing+": "+last+(unresolved??active),
  // Lowercase only the sentence opening, NEVER proper names such as FTR,
  // NJPW, Samoa Joe or branded tag teams in the rest of the evidence.
  commentary:"When we call "+pairing+", "+last[0]!.toLowerCase()+last.slice(1)+
   "Give the next segment an honest link to that record, not a promised result.",
  roadAgent:"The recent story to keep straight is "+pairing+". "+last+
   "We can build the next show around a clear follow-up without repeating the same match by default.",
  priority:unresolved&&story.heat!==null&&story.heat>=PROGRAMME_HEAT_BANDS.personalMemory?
   pairing+": "+unresolved:null
 };
}
