/** Certified rivalry recap, projected from completed activity and its locked card.
 * Describes only recorded script and official match result, never inferred reactions.
 */
export interface CertifiedChapter{
 kind:string;weekIndex:number;storyContinued?:boolean;goHome?:boolean;certifiedReturn?:boolean;certifiedReveal?:boolean;winnerSide?:"A"|"B"|null;
 segmentKind?:string|null;sceneLocation?:string|null;
 sceneIntensity?:string|null;sceneVisual?:string|null;
 scenePurpose?:string|null;angleOutcome?:string|null;
 turnAlignment?:string|null;stableDecision?:string|null;
}
const words=(value:string)=>value.replaceAll("_"," ").toLowerCase()
 .replace(/(^|\s)\S/g,c=>c.toUpperCase());
export function describeProgrammeChapter(
 beat:CertifiedChapter,sideA:string,sideB:string,
 programmeFormat:"RIVALRY"|"SOLO"|"RELATIONSHIP"|"FACTION"="RIVALRY"
):{headline:string;detail:string;kind:"MATCH"|"ANGLE"}{
 if(beat.kind==="MATCH"){
  // A non-rivalry programme links a match because a character appeared.
  // Its A/B winner flag belongs to the CARD, not to a fictional opposing
  // programme side. The Show Result has the canonical actual winner.
  if(programmeFormat!=="RIVALRY")return {headline:"In-ring chapter",
   detail:"Story-linked match completed",kind:"MATCH"};
  const result=beat.winnerSide==="A"?sideA+" won":beat.winnerSide==="B"?
   sideB+" won":"Match completed";
  return {headline:result,detail:beat.storyContinued?"The rivalry is far from over.":
   "Official rivalry match result",kind:"MATCH"};
 }
 const type=beat.goHome?"Go-home face-off":beat.certifiedReveal?"Mystery attacker revealed":
  beat.scenePurpose==="MYSTERY_ATTACK"?"Mystery attack":
  beat.scenePurpose==="AUTHORITY_MAKES_MATCH"?"Authority makes the match":
  beat.certifiedReturn?"Return appearance":
  beat.scenePurpose==="REFUSED_HANDSHAKE"?"Handshake refused":
  beat.scenePurpose==="RESPECT_HANDSHAKE"?"Respect after the bell":words(beat.segmentKind??"On-screen angle");
 const parts:string[]=[];
 if(beat.sceneLocation)parts.push("at "+words(beat.sceneLocation));
 if(beat.sceneIntensity&&["ATTACK","POST_MATCH_ASSAULT"].includes(beat.segmentKind??""))
  parts.push(words(beat.sceneIntensity)+" attack");
 if(beat.sceneVisual&&beat.sceneVisual!=="NONE")
  parts.push(words(beat.sceneVisual)+" aftermath");
 if(beat.turnAlignment&&beat.segmentKind==="TURN")
  parts.push("alignment: "+words(beat.turnAlignment));
 if(beat.stableDecision&&["STABLE_INVITATION","STABLE_RECONCILIATION"].includes(beat.segmentKind??""))
  parts.push("decision: "+words(beat.stableDecision));
 if(beat.angleOutcome&&beat.angleOutcome!=="HAPPENS")
  parts.push("on-screen outcome: "+words(beat.angleOutcome));
 return {headline:type,detail:parts.length?parts.join(" · "):"On-screen chapter",kind:"ANGLE"};
}
