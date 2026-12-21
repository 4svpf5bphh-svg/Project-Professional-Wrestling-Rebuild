import {normalizeBookedSegment} from "./segment-booking.js";
import {specialMomentNarrative,specialMomentBySku} from "./special-moments.js";
import {angleSceneLocationPhrase,initialAngleScene,angleSceneLabel,isAuthorityMatchPurpose,isHandshakePurpose,isMysteryAttackPurpose} from "./angle-scene.js";
import {hidesMysteryActor,type CertifiedMysteryReveal} from "./segment-mystery.js";
import type {CertifiedSegmentReturn} from "./segment-return.js";
import {describeAngleSequenceStep,reportAngleSequenceStep} from "./angle-sequence.js";
import type {AuthoredSegment} from "../simulation/legacy/show-segments.js";
import type {SegmentKind,SegmentOutcome} from "../simulation/legacy/show-segments.js";
export interface SegmentResult{
 slotId:string;position:number;kind:SegmentKind;outcome:SegmentOutcome;
 headline:string;summary:string;actorIds:readonly string[];targetIds:readonly string[];
 scenePurpose?:NonNullable<AuthoredSegment["scene"]>["purpose"];
 certifiedReturn?:CertifiedSegmentReturn;
 certifiedReveal?:CertifiedMysteryReveal;
 authorityName?:string;
 specialMoment?:import("./special-moments.js").SpecialMomentSku;
 stableId?:string;stableDecision?:"ACCEPTED"|"REJECTED";
 stableDeparture?:"WALKOUT"|"EXPULSION_SCENE"|"PUBLIC_DENUNCIATION"|"BEATDOWN";
}
/** Narrative is a deterministic presentation of the author's locked decision.
 * No random success, rejection, membership change or alignment change.
 */
export function describeAuthoredSegment(payload:AuthoredSegment,
 names:ReadonlyMap<string,string>,editorial=false,
 certifiedReturn:CertifiedSegmentReturn|null=null,
 certifiedReveal:CertifiedMysteryReveal|null=null,
 authorityName:string|null=null):SegmentResult{
 const segment=normalizeBookedSegment(payload,new Set([...payload.actorIds,...payload.targetIds]));
 const mystery=isMysteryAttackPurpose(segment.scene?.purpose);
 const hiddenActor=hidesMysteryActor(segment.scene?.purpose,
  segment.outcome==="HAPPENS"?certifiedReveal:null);
 if(hiddenActor&&!mystery)return {slotId:segment.slotId,position:segment.position,kind:segment.kind,
  outcome:segment.outcome,headline:"Mystery attacker remains unidentified",
  summary:"The identity of the mystery attacker remains unconfirmed.",
  actorIds:[],targetIds:[...segment.targetIds],scenePurpose:segment.scene?.purpose};
 const displayNames=mystery?new Map([...names.entries()].map(([id,label])=>
  [id,segment.actorIds.includes(id)?"a mystery attacker":label])):names;
 const actors=mystery?["A mystery attacker"]:segment.actorIds.map(id=>displayNames.get(id)??"Unknown wrestler");
 const targets=segment.targetIds.map(id=>displayNames.get(id)??"Unknown wrestler");
 const subject=actors.join(" & ")||"The promotion";
 const object=targets.join(" & ");
 const labels:Record<SegmentKind,string>={
 PROMO:"Promo",INTERVIEW:"Interview",CONFRONTATION:"Face to face",
 CHALLENGE:"Challenge issued",CELEBRATION:"Celebration",
 ATTACK:"Ambush / assault",INTERRUPTION:"Unexpected interruption",
 RESCUE:"A timely rescue",POST_MATCH_ASSAULT:"Post-match assault",
 TURN:"A change of allegiance",
 CONTRACT_SIGNING:"Contract signing",INTERFERENCE:"Outside interference",
 DEBUT:"A new arrival",VIDEO_PACKAGE:"Video package",
 STABLE_INVITATION:"Stable invitation",STABLE_EXIT:"Stable tension",STABLE_RECONCILIATION:"Stable reconciliation"};
 const purpose=segment.videoPurpose?segment.videoPurpose.replaceAll("_"," ").toLowerCase():"";
 const planned:Record<SegmentKind,string>={
 PROMO:`${subject} delivers a promo${object?" aimed at "+object:""}`,
 INTERVIEW:`${subject} is interviewed${object?" about "+object:""}`,
 CONFRONTATION:`${subject} confronts ${object}`,
 CHALLENGE:`${subject} challenges ${object}`,
 CELEBRATION:`${subject} stages a celebration`,
 ATTACK:mystery?`A masked assailant ambushes ${object}`:`${subject} attacks ${object}`,
 INTERRUPTION:`${subject} interrupts ${object}`,
 RESCUE:`${actors[0]??"An attacker"} assaults ${object} before ${actors[1]??"a rescuer"} intervenes`,
 POST_MATCH_ASSAULT:mystery?`A masked assailant ambushes ${object} after their bout`:`${subject} attacks ${object} after their bout`,
 TURN:actors.length>1?
   `${subject} turn${object?" on "+object:""}${segment.turnTargetAlignment?
    " and become "+(segment.turnTargetAlignment==="FACE"?"faces":segment.turnTargetAlignment==="HEEL"?"heels":"tweeners"):""}`:
   `${subject} turns${object?" on "+object:""}${segment.turnTargetAlignment?
    " and adopts a "+segment.turnTargetAlignment.toLowerCase()+" alignment":""}`,
 CONTRACT_SIGNING:`${subject} meets for a contract signing`,
 INTERFERENCE:`${subject} interferes against ${object}`,
 DEBUT:`${subject} makes an in-person debut`,
 VIDEO_PACKAGE:`A ${purpose} package features ${subject}`,
 STABLE_INVITATION:`${subject} invites ${object} to join the stable${segment.stableDecision===
   "ACCEPTED"?", and the invitation is accepted":
   segment.stableDecision==="REJECTED"?", but the invitation is rejected":""}`,
 STABLE_EXIT:segment.creativeBeat?.kind==="STABLE_EXIT"&&
  ["EXPULSION_SCENE","BEATDOWN"].includes(segment.creativeBeat.departure)?
   `${object} is expelled from the stable by ${subject}`:
   `${subject} leaves the stable`,
 STABLE_RECONCILIATION:`${subject} attempts to reconcile with ${object}${segment.stableDecision===
   "ACCEPTED"?", and the reconciliation succeeds":
   segment.stableDecision==="REJECTED"?", but the offer is rejected":""}`};
 const scene=segment.scene;
 const located=scene?(segment.kind==="VIDEO_PACKAGE"?
  scene.location==="VIDEO_SCREEN"?" on the arena screens":
   " with footage filmed "+angleSceneLocationPhrase(scene.location):
  " "+angleSceneLocationPhrase(scene.location)):"";
 const visual=scene&&segment.outcome==="HAPPENS"?
  scene.visual==="BLOODIED"?(object||"The victim")+" was left bloodied.":
  scene.visual==="LEFT_LYING"?(object||"The victim")+" was left sprawled on the floor.":
  scene.visual==="OFFICIALS_SEPARATE"?"Officials rushed in to break it up.":
  scene.visual==="DRIVEN_OFF"?(mystery?"The masked assailant":subject||"The attacker")+" was driven away.":
  "":"";
 const severity=scene&&segment.outcome==="HAPPENS"?
  scene.intensity==="BRUTAL"?" The assault was especially vicious.":
  scene.intensity==="WARNING"?" The exchange was brief but pointed.":"":"";
 const handshake=isHandshakePurpose(scene?.purpose);
 const authority=isAuthorityMatchPurpose(scene?.purpose);
 const authoritySpeaker=authority?(authorityName?.trim()||"Management"):"";
 const verifiedReturn=segment.outcome==="HAPPENS"&&certifiedReturn?certifiedReturn:null;
 const verifiedReveal=segment.outcome==="HAPPENS"&&certifiedReveal?certifiedReveal:null;
 const returner=verifiedReturn?(displayNames.get(verifiedReturn.personId)??(segment.kind==="RESCUE"?actors[1]??subject:subject)):"";
 const absenceText=verifiedReturn?(verifiedReturn.basis==="CLEARED_INJURY"?
  "after recovering from injury":verifiedReturn.basis==="EXILE"?
  "early from exile":"after "+verifiedReturn.weeksAway+" weeks away"):"";
 const returnBase=verifiedReturn?(segment.kind==="INTERRUPTION"?
  `${returner} returns ${absenceText} to interrupt ${object}`:
  segment.kind==="ATTACK"?`${returner} returns ${absenceText} to attack ${object}`:
  segment.kind==="RESCUE"?`${actors[0]??"An attacker"} assaults ${object} before ${returner} returns ${absenceText} to make the save`:
  planned[segment.kind]):null;
 const revealAttacker=verifiedReveal?(displayNames.get(verifiedReveal.attackerId)??subject):"";
 const revealVictim=verifiedReveal?(displayNames.get(verifiedReveal.victimId)??(object||"their rival")):"";
 const revealTwist=verifiedReveal?.meaningfulReason==="ALLY_OR_STABLEMATE"?
  " — exposing a betrayal from a trusted ally":
  verifiedReveal?.meaningfulReason==="HISTORY"?" — reigniting unfinished history between them":
  verifiedReveal?.meaningfulReason==="RIVALRY"?" — escalating the rivalry into the open":"";
 const revealBase=verifiedReveal?
  `${revealAttacker} is revealed as the mystery attacker behind the ambush on ${revealVictim}${revealTwist}`:null;
 const authorityPair=object?`${subject} and ${object}`:subject;
 const authorityBase=authority?
  `${authoritySpeaker} steps in to make the match official ${object?"between "+authorityPair:"for "+subject}`:null;
 const base=(handshake?(scene?.purpose==="RESPECT_HANDSHAKE"?
  subject+" and "+object+" shake hands after the match":
  object+" refuses "+subject+"’s offered handshake after the match"):
  revealBase??returnBase??authorityBase??planned[segment.kind])+located;
 // The authored on-screen ending changes the write-up, not simulation
 // facts. A failed rescue must never read like the attacker was beaten.
 const beat=segment.creativeBeat;
 let ending="";
 if(segment.outcome==="HAPPENS"&&beat&&!handshake){
  switch(beat.kind){
   case "PROMO":
    ending=beat.purpose==="BOAST"?"The speech was an unapologetic boast.":
     beat.purpose==="RALLY_FANS"?"The message was an appeal to the fans.":
     beat.purpose==="AIR_GRIEVANCE"?"The grievances were laid bare.":
     beat.purpose==="ISSUE_WARNING"?"The promo ended on a warning.":
     beat.purpose==="PROMISE_VICTORY"?"A victory was boldly promised.":
     beat.purpose==="TAUNT_RIVALS"?"The competition came in for ridicule.":
     beat.purpose==="EXPLAIN_ACTIONS"?"They offered an explanation for recent actions.":
     beat.purpose==="CALL_OUT_RIVAL"?"A rival was called out by name.":
     beat.purpose==="REVEAL_SECRET"?"A secret was aired in front of everyone.":
     "The wrestler set out their intentions.";break;
   case "INTERVIEW": {
    const topics:Record<typeof beat.topic,string>={
     CAREER_STORY:"their career",RIVALRY_PRESSURE:"rivalry pressure",
     RECENT_FORM:"recent performances",NEXT_STEPS:"what comes next",
     TITLE_AMBITIONS:"title ambitions",FACTION_FUTURE:"the faction's future",
     ADDRESS_ALLEGATION:"an allegation"};
    const responses:Record<typeof beat.response,string>={
     CANDID:"spoke candidly",EVASIVE:"dodged the difficult questions",
     DEFIANT:"refused to back down",WALKOUT:"walked out of the interview",
     EMOTIONAL:"became visibly emotional",SARCASTIC:"answered with sarcasm"};
    ending="The conversation focused on "+topics[beat.topic]+". "+subject+
     " "+responses[beat.response]+".";break;
   }
   case "CELEBRATION":{
    const occasions:Record<typeof beat.occasion,string>={
     FAN_APPRECIATION:"thanking the fans",SELF_CORONATION:"a self-coronation",
     RIVALRY_TAUNT:"mocking a rival",FACTION_UNITY:"a show of faction unity",
     PERSONAL_MILESTONE:"a personal milestone"};
    const ends:Record<typeof beat.ending,string>={
     SALUTE_CROWD:"saluted the crowd",POSE:"struck a pose",
     TAUNT_RIVALS:"taunted the competition",WALK_OFF:"walked away"};
    ending="The occasion was "+occasions[beat.occasion]+". They "+
     ends[beat.ending]+".";break;
   }
   case "CONFRONTATION":
    ending=beat.ending==="STAREDOWN"?"Neither side broke the stare.":
     beat.ending==="INITIATOR_BACKS_DOWN"?subject+" backed away.":
     beat.ending==="TARGET_BACKS_DOWN"?(object||"The rival")+" backed away.":
     beat.ending==="RELUCTANT_HANDSHAKE"?"An uneasy handshake ended the encounter.":
     beat.ending==="VERBAL_WARNING"?"A pointed verbal warning was delivered.":
     "The confrontation turned into a shoving match.";break;
   case "DEBUT":
    ending=beat.presentation==="SURPRISE_REVEAL"?
     "The arrival caught the crowd by surprise.":
     "The newcomer was formally introduced.";break;
   case "INTERRUPTION":
    ending=beat.ending==="VERBAL_EXCHANGE"?"Both sides traded words.":
     beat.ending==="INTERRUPTER_PREVAILS"?subject+" got the last word.":
     beat.ending==="SPEAKER_PREVAILS"?(object||"The interrupted speaker")+" got the last word.":
     "The exchange erupted into a brawl.";break;
   case "RESCUE":
    ending=beat.ending==="RESCUER_STANDS_TALL"?(actors[1]??"The rescuer")+" stood tall.":
     beat.ending==="ATTACKER_ESCAPES"?subject+" escaped before justice could be served.":
     "The rescue was overwhelmed.";break;
   case "POST_MATCH_ASSAULT":
    ending=beat.ending==="ATTACKER_STANDS_TALL"?(mystery?"The masked assailant":subject)+" stood tall.":
     beat.ending==="VICTIM_FIGHTS_BACK"?(object||"The victim")+" fought back.":
     "Officials rushed in to separate them.";break;
   case "CHALLENGE":
    ending=beat.response==="ACCEPTED"?"The challenge was accepted.":
     beat.response==="REFUSED"?"The challenge was refused.":
     "No answer was given yet.";break;
   case "CONTRACT_SIGNING":
    ending=beat.ending==="SIGNED"?"The on-screen agreement was signed.":
     beat.ending==="REJECTED"?"The proposed on-screen signing was rejected.":
     beat.ending==="WALKOUT"?"The signing ended with a walkout.":
     "The signing erupted into a brawl.";break;
   case "INTERFERENCE":
    ending=beat.presentation==="DISTRACTION"?
     "A distraction disrupted the action.":
     beat.presentation==="REFEREE_DIVERSION"?
      "The referee's attention was diverted.":"The interference came from ringside.";break;
   case "TURN":
    ending=beat.presentation==="REJECT_OLD_SELF"?"They publicly rejected their old identity.":
     beat.presentation==="TAUNT_CROWD"?"The crowd got a hostile response.":
     beat.presentation==="NEW_ATTITUDE"?"Their change in attitude was plain to see.":
     beat.presentation==="BETRAY_PARTNER"?"A partner was betrayed in plain sight.":
     beat.presentation==="SAVE_ENEMY"?"A former enemy received an unexpected rescue.":
     beat.presentation==="ATTACK_ALLY"?"A trusted ally was attacked.":
     beat.presentation==="REFUSE_HELP"?"An ally was left to fend for themselves.":
     "They made their position clear.";break;
   case "VIDEO_PACKAGE":
    ending=beat.presentation==="DARK_TEASER"?"The footage left more questions than answers.":
     beat.presentation==="SPOKEN_MESSAGE"?"A direct-to-camera message carried the package.":
     beat.presentation==="BACKSTAGE_FOOTAGE"?"Backstage footage drove the story.":
     beat.presentation==="FEUD_HIGHLIGHTS"?"The rivals' history was the focus.":
     "Career highlights filled the screen.";break;
   case "STABLE_INVITATION":
    ending=beat.approach==="HARD_ULTIMATUM"?"The offer came with an ultimatum.":
     beat.approach==="BACKSTAGE_PITCH"?"The pitch was made behind the scenes.":
     "The offer was made in full view of the crowd.";break;
   case "STABLE_EXIT":
    ending=beat.departure==="EXPULSION_SCENE"?"The expulsion was staged for the cameras.":
     beat.departure==="BEATDOWN"?"The split ended in a vicious beatdown.":
     beat.departure==="PUBLIC_DENUNCIATION"?"The split was denounced in public.":
     "The departure played out as a walkout.";break;
   case "STABLE_RECONCILIATION":
    ending=beat.approach==="PUBLIC_APOLOGY"?"The apology was public.":
     beat.approach==="PRIVATE_MEETING"?"The conversation took place away from the crowd.":
     "An olive branch was extended.";break;
   case "ATTACK":
    ending=beat.presentation==="PULL_APART_BRAWL"?
     "Officials had to pull the wrestlers apart.":
     beat.presentation==="BLINDSIDE"?"The strike came from behind. ":
     beat.presentation==="PREMEDITATED_AMBUSH"?"The ambush had clearly been planned. ":
     beat.presentation==="FACE_TO_FACE_ASSAULT"?"The attack came face to face. ":
     beat.presentation==="SURPRISE_RUN_IN"?"A surprise run-in sparked the assault.":
     beat.presentation==="TARGETED_BEATDOWN"?"The assailant singled out their victim for targeted punishment.":
     beat.presentation==="WEAPON_ASSAULT"?"A weapon was used in the assault.":
     "The beatdown was sustained.";break;
  }
 }
 const intentDescription=scene?.purpose==="ELEVATE_INITIATOR"?
  "make the aggressor look dangerous":scene?.purpose==="BUILD_CHARACTER"?
   "show another side of the performer":scene?.purpose==="BUILD_RIVALRY"?
    "raise tensions between the rivals":scene?angleSceneLabel(scene.purpose).toLowerCase():"";
 const intention=scene&&!verifiedReturn&&!verifiedReveal&&!mystery&&!authority&&scene.purpose!==initialAngleScene(segment.kind).purpose?
  " The intention was to "+intentDescription.replace(/[.!]$/,"")+".":"";
 const repeatedSeparation=scene?.visual==="OFFICIALS_SEPARATE"&&
  ((beat?.kind==="POST_MATCH_ASSAULT"&&beat.ending==="OFFICIALS_SEPARATE")||
   (beat?.kind==="ATTACK"&&beat.presentation==="PULL_APART_BRAWL"));
 const spectacle=segment.specialMoment?specialMomentBySku(segment.specialMoment):null;
 const spectacular=segment.outcome==="HAPPENS"&&spectacle?
  " "+specialMomentNarrative(spectacle.sku,mystery?"A masked assailant":subject,object):"";
 const screenplay=segment.outcome==="HAPPENS"&&!mystery&&segment.scriptedActions?.length?
  " The action unfolded: "+segment.scriptedActions.map((step,index)=>
   (index+1)+". "+describeAngleSequenceStep(step,displayNames)+".").join(" "):"";
 let headline=handshake?(scene?.purpose==="RESPECT_HANDSHAKE"?
  "Respect after the bell":"Handshake refused"):
  mystery?"Mystery attack":
  verifiedReveal?"Mystery attacker revealed":
  authority?"Authority makes the match":
  verifiedReturn?"A surprise return":labels[segment.kind];
 let summary=segment.outcome==="HAPPENS"?base+"."+screenplay+
  (ending?" "+ending:"")+spectacular+severity+
  (!repeatedSeparation&&visual?" "+visual:"")+
  (mystery?" The attacker escaped before anyone could identify them.":"")+intention:
  segment.outcome==="REFUSED"?`The planned moment does not happen: ${base}.`:
  `The moment is interrupted before completion: ${base}.`;
 if(editorial){
  const verbs:Record<SegmentKind,string>={
   PROMO:object?`addresses ${object}`:"takes the microphone",
   INTERVIEW:"opens up in an interview",CONFRONTATION:`comes face to face with ${object}`,
   CHALLENGE:`lays down a challenge to ${object}`,CELEBRATION:"takes a moment to celebrate",
   ATTACK:`ambushes ${object}`,INTERRUPTION:`cuts off ${object}`,
   RESCUE:`is caught in a rescue involving ${object}`,POST_MATCH_ASSAULT:`goes after ${object} after the bell`,
   TURN:object?`turns on ${object}`:"shows a different side",CONTRACT_SIGNING:"meet at the signing table",
   INTERFERENCE:`gets involved against ${object}`,DEBUT:"makes a debut",VIDEO_PACKAGE:"takes the spotlight on screen",
   STABLE_INVITATION:`offers ${object} a place in the faction`,STABLE_EXIT:"at the centre of a faction split",
   STABLE_RECONCILIATION:`extends an olive branch to ${object}`};
  const sequence=mystery?[]:(segment.scriptedActions??[]);
  const first=sequence[0];
  const brawl=beat?.kind==="INTERRUPTION"&&beat.ending==="BRAWL";
  const retiring=segment.kind==="PROMO"&&sequence.some(step=>
   /\bcareer\b.{0,65}\b(?:slowing down|final chapter|coming to an end|not have much time)\b/i.test(step.line??""));
  const betrayal=sequence.find(step=>step.action==="BETRAY");
  const vacating=scene?.purpose==="VACATE_CHAMPIONSHIP"&&Boolean(segment.vacatedChampionshipId);
  if(segment.outcome==="HAPPENS"){
   headline=vacating?`${subject} vacates a championship`:
    mystery?`A mystery attacker ambushes ${object}`:
    verifiedReveal?`${revealAttacker} is revealed as the mystery attacker`:
    authority?`${authoritySpeaker} makes ${authorityPair}'s match official`:
    verifiedReturn?(segment.kind==="INTERRUPTION"?`${returner} returns to interrupt ${object}`:
     segment.kind==="ATTACK"?`${returner} returns to ambush ${object}`:
     `${returner} returns to rescue ${object}`):
    brawl?`${subject} and ${object} erupt into a brawl`:
    retiring?`${subject} weighs the final chapter`:
    betrayal&&betrayal.to?`${displayNames.get(betrayal.by)??subject} betrays ${displayNames.get(betrayal.to)??object}`:
    `${subject} ${verbs[segment.kind]}`;
   const opening=first&&(segment.kind==="PROMO"||segment.kind==="ATTACK")&&!verifiedReturn&&!verifiedReveal&&!mystery&&!authority?"":
    segment.kind==="INTERRUPTION"&&!verifiedReturn&&!verifiedReveal&&!authority?`${subject} cut in on ${object}${located}.`:base+".";
   const action=sequence.map(step=>reportAngleSequenceStep(step,displayNames)).join(" ");
   const consequence=vacating?`${subject} formally relinquished the championship on air.`:
    mystery?"The assailant remained unidentified and slipped away before being unmasked.":
    (scene?.purpose==="ELEVATE_INITIATOR"||scene?.purpose==="ASSERT_DOMINANCE")&&object?
    `${subject} was looking to make a statement.`:"";
   summary=[opening,action,ending,spectacular.trim(),severity.trim(),
    repeatedSeparation?"":visual,consequence].filter(Boolean).join(" ");
  }else{
   const failedSubject=mystery?`The mystery ${labels[segment.kind].toLowerCase()} on ${object}`:`${subject}'s ${labels[segment.kind].toLowerCase()}`;
   headline=segment.outcome==="REFUSED"?`${failedSubject} falls through`:
    `${failedSubject} cut short`;
   summary=segment.outcome==="REFUSED"?`The ${labels[segment.kind].toLowerCase()} involving ${mystery?object:subject} did not go ahead.`:
    `An interruption cut short the ${labels[segment.kind].toLowerCase()} involving ${mystery?object:subject}.`;
  }
 }
 if(handshake&&segment.outcome==="HAPPENS")headline=scene?.purpose==="RESPECT_HANDSHAKE"?
  subject+" and "+object+" shake hands":object+" refuses "+subject+"’s handshake";
 return {slotId:segment.slotId,position:segment.position,kind:segment.kind,
  outcome:segment.outcome,headline,summary,
  ...((handshake||mystery||authority)&&scene?{scenePurpose:scene.purpose}:{}),
  ...(authority?{authorityName:authoritySpeaker}:{}),
  ...(verifiedReturn?{certifiedReturn:verifiedReturn}:{}),
  ...(verifiedReveal?{certifiedReveal:verifiedReveal}:{}),
  actorIds:mystery?[]:[...segment.actorIds],targetIds:[...segment.targetIds],
  ...(segment.specialMoment?{specialMoment:segment.specialMoment}:{}),
  ...(segment.stableId?{stableId:segment.stableId}:{}),
  ...(segment.stableDecision?{stableDecision:segment.stableDecision}:{}),
  ...(segment.creativeBeat?.kind==="STABLE_EXIT"?
   {stableDeparture:segment.creativeBeat.departure}:{})};
}
export function describeShowSegments(
 segments:readonly AuthoredSegment[],names:ReadonlyMap<string,string>,
):SegmentResult[]{
 if(segments.length>100)throw new Error("Too many segments");
 const seen=new Set<string>();
 return [...segments].sort((a,b)=>a.position-b.position).map(s=>{
  if(seen.has(s.slotId))throw new Error("Duplicate segment slot");
  seen.add(s.slotId);
  return describeAuthoredSegment(s,names);
 });
}
