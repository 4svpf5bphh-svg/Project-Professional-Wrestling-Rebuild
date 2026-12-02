/** Version 1 match action. These events are resolved with the card, never
 * derived from an editorial article or from a wrestlers' current repertoire. */
export type MatchBeat =
 | {kind:"TECHNICAL_EXCHANGE"|"MOMENTUM_SHIFT"}
 | {kind:"NEAR_FALL";cover:string;escape:string}
 | {kind:"HOT_TAG";out:string;in:string}
 | {kind:"SIGNATURE"|"FINISHER";person:string;move:string}
 | {kind:"REFEREE_DECISION";spot:"DISTRACTED"|"REF_BUMP"};

export interface CertifiedMatchBeats {v:1;beats:MatchBeat[]}

export function validateCertifiedMatchBeats(
 narration:CertifiedMatchBeats,participants:readonly string[],
 sides:readonly (readonly string[])[],finish:string,winners:readonly string[]
){
 if(narration.v!==1||!Array.isArray(narration.beats)||narration.beats.length>5||
   new Set(narration.beats.map(x=>x.kind)).size!==narration.beats.length)
  throw new Error("Invalid certified match beats");
 const roster=new Set(participants);
 for(const beat of narration.beats){
  switch(beat.kind){
   case "TECHNICAL_EXCHANGE":case "MOMENTUM_SHIFT":break;
   case "NEAR_FALL":
    if(participants.length!==2||beat.cover===beat.escape||
     !roster.has(beat.cover)||!roster.has(beat.escape)||
     !["CLEAN_PIN","FLASH_PIN","SUBMISSION","TIME_LIMIT_DRAW"].includes(finish))
     throw new Error("Invalid certified near fall");
    break;
   case "HOT_TAG":
    if(sides.length!==2||!sides.every(s=>s.length===2)||beat.out===beat.in||
     !sides.some(s=>s.includes(beat.out)&&s.includes(beat.in))||finish==="INJURY_STOPPAGE")
     throw new Error("Invalid certified hot tag");
    break;
   case "SIGNATURE":case "FINISHER":
    if(!roster.has(beat.person)||typeof beat.move!=="string"||!beat.move.trim()||
     beat.move.length>80||/[<>\u0000-\u001f]/.test(beat.move)||
     (beat.kind==="FINISHER"&&(participants.length!==2||!winners.includes(beat.person)||
      !["CLEAN_PIN","SUBMISSION"].includes(finish))))
     throw new Error("Invalid certified move");
    break;
   case "REFEREE_DECISION":
    if(!["DISTRACTED","REF_BUMP"].includes(beat.spot)||
     !["FOREIGN_OBJECT","PROTECTED_FINISH"].includes(finish))
     throw new Error("Invalid certified referee decision");
    break;
   default:throw new Error("Unrecognized match beat");
  }
 }
 return narration;
}

export function narrateCertifiedMatchBeats(narration:CertifiedMatchBeats,name:(id:string)=>string){
 return narration.beats.map(beat=>{
  switch(beat.kind){
   case "TECHNICAL_EXCHANGE":return {kind:beat.kind,line:"The early exchanges belonged to the mat wrestlers."};
   case "MOMENTUM_SHIFT":return {kind:beat.kind,line:"Control changed hands as the match opened up."};
   case "NEAR_FALL":return {kind:beat.kind,line:name(beat.cover)+" got two. "+name(beat.escape)+" kicked out."};
   case "HOT_TAG":return {kind:beat.kind,line:name(beat.out)+" made the tag and "+name(beat.in)+" came in fresh."};
   case "SIGNATURE":return {kind:beat.kind,move:beat.move,line:name(beat.person)+" landed "+beat.move+"."};
   case "FINISHER":return {kind:beat.kind,move:beat.move,line:name(beat.person)+" went to "+beat.move+" for the finish."};
   case "REFEREE_DECISION":return {kind:beat.kind,line:beat.spot==="REF_BUMP"?
    "The referee was knocked down before the finish.":
    "The referee's attention was elsewhere during the decisive opening."};
  }
 });
}
export type NarratedMatchBeat=ReturnType<typeof narrateCertifiedMatchBeats>[number];
