/** Full deterministic fallback commentary for PPW Ringside.
 * The review is always available even with no AI key, service or network.
 * The editorial tone may vary; every event claim comes from the locked
 * card, resolved receipt, verified medical evidence or title contest ledger.
 */
import type {ShowResultEntry} from "../db/show-results-view.js";
import {angleSceneLabel,angleSceneLocationPhrase} from "./angle-scene.js";
import {audienceResponseNote,audienceTasteLabel} from "./audience-reaction.js";
import {isMatchIntent,type MatchIntent} from "../simulation/legacy/types.js";
export type BroadcastTone="RED_HOT"|"OVER"|"MIXED"|"FLAT";
export interface BroadcastReview{
 tone:BroadcastTone;reaction:string;recap:string;verdict:string;
 tag:string;headline:string;
 /** Structured paragraphs permit future optional AI prose without changing
  * the read model, headline cards or server-authoritative consequences. */
 paragraphs:readonly string[];
 /** Short confirmed consequences, not imagined play-by-play. */
 bulletins:readonly string[];
}
function pick(options:readonly string[],key:string,salt:number):string{
 let hash=(2166136261^salt)>>>0;
 for(const char of key){hash^=char.charCodeAt(0);hash=Math.imul(hash,16777619);}
 return options[(hash>>>0)%options.length]!;
}
export function broadcastTone(score:number):BroadcastTone{
 if(score>=80)return "RED_HOT";
 if(score>=65)return "OVER";
 if(score>=45)return "MIXED";
 return "FLAT";
}
function reaction(score:number,key:string):string{
 if(score>=80)return pick(["The building was buzzing.","The crowd was all in.",
  "That got the place on its feet.","The room came alive for this one."],key,4);
 if(score>=65)return pick(["A healthy reaction from the crowd.",
  "The audience got behind the moment.","The room was with them.",
  "The crowd had plenty to cheer."],key,5);
 if(score>=45)return pick(["A mixed reaction in the building.",
  "Some of the crowd bought in; others stayed quiet.",
  "A respectable but uneven reception."],key,6);
 return pick(["The room went cold.","The fans were hard to win over.",
  "Not much noise from the audience."],key,7);
}
function verdict(tone:BroadcastTone,key:string,isAngle:boolean):string{
 const lines:Record<BroadcastTone,string[]>=isAngle?{
  RED_HOT:["That angle got people talking.","A cracking piece of television.",
   "A highlight for the creative team."],
  OVER:["Good business that moved the show along.",
   "A worthwhile beat in the bigger picture."],
  MIXED:["Not every angle catches fire.","It played out, but the reaction was divided."],
  FLAT:["The segment fell flat.","That beat failed to connect with the room."],
 }:{
  RED_HOT:["They tore the house down.","Now THAT was wrestling.",
   "A match worth putting on the highlight reel.","That is how you leave an impression."],
  OVER:["A solid night at the office.","A good shift between the ropes.",
   "That was proper wrestling business."],
  MIXED:["A match with its moments.","A serviceable contest, nothing more."],
  FLAT:["One to forget.","The bout never found its audience.",
   "Back to the drawing board for this one."],
 };
 return pick(lines[tone],key,8);
}
function intentOpening(intent:string,key:string):string{
 const lines:Record<MatchIntent,string[]>={
  TECHNICAL:["A technical contest was the brief.",
   "The card called for mat craft rather than spectacle."],
  HIGH_RISK:["High-risk wrestling was the booking.",
   "The creative plan asked the competitors to push the risk dial up."],
  STORY:["The story between the wrestlers was the focus of the booking.",
   "The promotion pitched this one as a chapter in a bigger story."],
  EPIC:["An epic was the ambition, with plenty to live up to.",
   "Big-match drama was what the booker ordered."],
  SHOWCASE:["A chance to put someone in the shop window.",
   "The booking gave the competitors a chance to seize the spotlight."],
  DOMINANT:["The booking was designed to make a statement.",
   "Dominance was the creative brief."],
  PROTECTIVE:["The creative plan put a premium on protecting reputations.",
   "This was booked as a careful balancing act."],
  COMPETITIVE:["Bragging rights were the premise.",
   "A straightforward contest was the booking."],
 };
 return pick(lines[isMatchIntent(intent)?intent:"COMPETITIVE"],key,10);
}
export function formatTitle(format:string,certified?:{format:string;stipulation:string}):string{
 // Older views encode the stipulated rules and format together. Parse the
 // format token independently so a cage or ladder never implies tag rules.
 const parts=format.split(" · ");
 const rules=certified?.stipulation??(parts.length>1?parts[0]:null);
 const base=certified?.format??parts.at(-1)??"";
 const label=base==="BATTLE ROYAL"?"Battle royal":
  base==="SINGLES"?"Singles match":
  /^\d+-WAY$/.test(base)?base.toLowerCase()+" match":
  /^(?:\d+-team )?[2-5]v[2-5]$/.test(base)?base.toLowerCase()+" tag match":"Match";
 return rules?rules+" · "+label:label;
}
function finishColour(outcome:string,key:string):string{
 const lines:Record<string,string[]>={
  CLEAN_PIN:["The referee counted three to make it official.",
   "A clean pinfall provided the final decision."],
  FLASH_PIN:["A flash pin made all the difference.",
   "The official result came from a sudden flash pin."],
  SUBMISSION:["The bout ended when the submission was recorded.",
   "The tap-out decided the contest."],
  DISQUALIFICATION:["The referee had seen enough and called the disqualification.",
   "The contest was decided by disqualification, not a clean fall."],
  FOREIGN_OBJECT:["A foreign object tainted the result.",
   "The record shows an illicit object helped decide the contest."],
  PROTECTED_FINISH:["Outside involvement left the finish anything but clean.",
   "The official decision came by a protected finish."],
  INJURY_STOPPAGE:["The referee stopped the contest for medical reasons.",
   "An injury brought the contest to a premature end."],
  OVER_THE_TOP_ROPE:["The final over-the-top-rope elimination settled the field.",
   "The battle royal ended with one entrant left standing."],
 };
 return pick(lines[outcome]??["The official finish is on the record."],key,12);
}
function falloutLines(entry:ShowResultEntry,includeResultFacts:boolean):string[]{
 const f=entry.fallout;
 if(!f)return [];
 const lines:string[]=[];
 if(f.interference&&(includeResultFacts||f.interference.outcome==="ABORTED")){
  const actor=f.interference.personName??"The scheduled outside participant";
  if(f.interference.outcome==="SUCCESS")
   lines.push(actor+" carried out the booked run-in. Outside help affected the presentation of the finish.");
  else if(f.interference.outcome==="THWARTED")
   lines.push(actor+"'s attempted run-in was thwarted; the scripted decision remained intact.");
  else lines.push(actor+"'s scheduled interference did not materialise.");
 }
 if(f.eliminations.length)
  lines.push("Recorded elimination order: "+f.eliminations.join(" → ")+".");
 if(f.title&&includeResultFacts){
  const t=f.title;
  if(t.changed)lines.push("NEW CHAMPION: "+t.winnerName+" captured the "+
   t.name+(t.priorHolderName?" from "+t.priorHolderName:"")+".");
  else if(t.winnerName===null)lines.push(t.priorHolderName?
   t.priorHolderName+" retained the "+t.name+".":
   "The "+t.name+" remains vacant.");
  else if(t.priorHolderName===t.winnerName)
   lines.push(t.winnerName+" successfully defended the "+t.name+".");
  else lines.push("The "+t.name+" did not change hands"+
   (t.priorHolderName?"; "+t.priorHolderName+" remained champion":"")+
   ". The official match winner and title holder are not necessarily the same.");
 }
 for(const injury of f.injuries){
  lines.push(injury.personName+" sustained a "+injury.severity.toLowerCase()+
   " injury"+(injury.weeksOut!==null?
    " (recorded absence: "+injury.weeksOut+" PPW "+
    (injury.weeksOut===1?"week":"weeks")+")":"")+
   (injury.stoppage?"; the referee stopped the match":"")+".");
 }
 return lines;
}

/** Factual colour for the original 14 authored angle categories. There is no
 * move log, spoken dialogue, automatic contract signing or simulated consent.
 * Never use HAPPENS-only material for a refused or interrupted booking. */
export function confirmedAngleColour(entry:ShowResultEntry,showId:string):string|null{
 if(entry.type!=="SEGMENT"||entry.outcome!=="HAPPENS")return null;
 const kind=entry.segmentKind??"";
 const ctx=entry.segmentContext;
 const who=ctx?.actorNames.join(" & ")||"The featured talent";
 const whom=ctx?.targetNames.join(" & ")||"their intended opposition";
 const key=showId+":"+entry.slotId;
 switch(kind){
  case "PROMO":return pick([
   who+" held the microphone and took centre stage for a moment away from the matches.",
   "The microphone belonged to "+who+", with the spotlight moving from the wrestling to the promo.",
  ],key,51);
  case "INTERVIEW":return pick([
   who+" faced the interview spotlight, taking a turn in front of the cameras away from the matches.",
   "The interview gave "+who+" a moment of their own on the broadcast, with the focus on the featured talent.",
  ],key,52);
  case "CONFRONTATION":return who+" came face-to-face with "+whom+
   ". For this moment, the focus of the broadcast was squarely on their confrontation.";
  case "CHALLENGE":return who+" issued a challenge to "+whom+
   ". The challenge put their issue in front of the audience.";
  case "CELEBRATION":return who+" took the celebration spot. "+
   "The celebration took centre stage before the show moved on.";
  case "ATTACK":{
   const place=ctx?.scene?.location?angleSceneLocationPhrase(ctx.scene.location):"at the scene";
   const aftermath=ctx?.scene?.visual==="BLOODIED"?
    " "+whom+" was left bloodied.":
    ctx?.scene?.visual==="LEFT_LYING"?" "+whom+" was left lying.":"";
   if(ctx?.mysteryAttack){
    return "A masked assailant ambushed "+whom+" "+place+
     ". Nobody got a clear look at who was behind the attack before they slipped away."+aftermath;
   }
   const opening=ctx?.scene?.location?
    who+" attacked "+whom+" "+place+".":who+" launched an assault on "+whom+".";
   return opening+" The cameras caught the incident as it unfolded, with "+
    who+" unmistakably the aggressor and "+whom+" on the receiving end."+
    aftermath;
  }
  case "POST_MATCH_ASSAULT":if(ctx?.mysteryAttack){
   return "A masked assailant blindsided "+whom+
    " after the bell, escaping before anyone could identify who was responsible.";
  }return null;
  case "TURN":return who+" changed allegiance on screen"+
   (ctx?.turnTargetAlignment?" toward a "+ctx.turnTargetAlignment.toLowerCase()+" presentation":"")+
   ". The turn marked a new chapter in their on-screen story.";
  case "CONTRACT_SIGNING":return "The signing scene involving "+who+
   " took centre stage on television, with the signing ceremony itself the focus of the segment.";
  case "INTERFERENCE":return who+" interfered against "+
   whom+". The outside involvement became part of the story on screen.";
  case "DEBUT":return who+" made their live debut, taking the spotlight with an appearance in front of the audience.";
  case "VIDEO_PACKAGE":{
   const subjects:Record<string,string>={
    DEBUT_HYPE:"an upcoming debut",RETURN_HYPE:"a return",
    WRESTLER_HYPE:"the featured wrestler",FEUD_RECAP:"an ongoing feud",
    EVENT_PROMO:"the event"};
   const topic=ctx?.videoPurpose?subjects[ctx.videoPurpose]:undefined;
   return "The video package spotlighted "+(topic??who)+
    ". The package put that subject in the spotlight without leaving the video presentation.";
  }
  case "STABLE_INVITATION":return ctx?.stableDecision==="ACCEPTED"?
   whom+" accepted the faction invitation on camera, setting the stage for the next chapter of the story.":
   ctx?.stableDecision==="REJECTED"?
    whom+" rejected the faction's approach, turning down the opportunity to stand alongside them.":
    who+" invited "+whom+" to the faction, leaving the question of an alliance open.";
  case "STABLE_EXIT":return who+" played out the faction departure on television, bringing the on-screen association into focus.";
  case "STABLE_RECONCILIATION":return ctx?.stableDecision==="ACCEPTED"?
   "The attempted reconciliation between "+who+" and "+whom+" was accepted on screen.":
   ctx?.stableDecision==="REJECTED"?
    whom+" rebuffed the overture from "+who+", leaving the attempted reconciliation unresolved.":
    who+" tried to reconcile with "+whom+", leaving the outcome of the overture open.";
  default:return null;
 }
}

/** How the crowd met a match that played to its taste: tied to the actual
 * response so two matches on one card do not read the same. */
function tasteFitLine(entry:ShowResultEntry,taste:NonNullable<ShowResultEntry["audienceReaction"]>["taste"]):string{
 const label=audienceTasteLabel[taste];
 const key=entry.slotId+":"+taste;
 if(entry.crowdResponse>=75)return pick([
  "This crowd came for "+label+", and this gave them plenty of it.",
  "Exactly the "+label+" this crowd pays to see, and they let everyone know.",
  "The "+label+" played straight into this crowd's hands."],key,21);
 if(entry.crowdResponse>=50)return pick([
  "The "+label+" suited this crowd.",
  "This crowd likes "+label+", and the match kept them with it.",
  "A sensible fit for a crowd that leans toward "+label+"."],key,22);
 return pick([
  "This crowd usually responds to "+label+", but this one did not win them over.",
  "Even a crowd that likes "+label+" stayed quiet for this.",
  "The "+label+" was right for this crowd, but it never caught fire."],key,23);
}
function tasteFits(entry:ShowResultEntry):boolean{
 const response=entry.audienceReaction;
 if(!response||response.reason!=="STYLE_FIT")return false;
 if(entry.type==="MATCH"){
  const intent=entry.matchContext?.intent;
  return intent==="TECHNICAL"&&response.taste==="TECHNIQUE"||
   intent==="HIGH_RISK"&&response.taste==="SPECTACLE"||
   intent==="STORY"&&response.taste==="STORIES";
 }
 return entry.outcome==="HAPPENS"&&response.taste==="STORIES"&&!!entry.segmentContext?.scene?.purpose&&
  !!entry.programmeChapters?.length;
}

/** STYLE_FIT is the simulation's default reason, even on low-affinity angles.
 * Pass the card's earlier entries so the crowd's standing taste is named once
 * per show rather than repeated under every match that suits it. */
export function certifiedAudienceFeedback(entry:ShowResultEntry,earlier:readonly ShowResultEntry[]=[]):string|null{
 const response=entry.audienceReaction;
 if(!response)return null;
 const fit=tasteFits(entry)&&!earlier.some(other=>other.slotId!==entry.slotId&&
  other.audienceReaction?.taste===response.taste&&tasteFits(other));
 if(entry.type==="MATCH"){
  if(response.reason!=="STYLE_FIT")return audienceResponseNote(response);
  return fit?tasteFitLine(entry,response.taste):null;
 }
 if(entry.outcome!=="HAPPENS")return null;
 const purpose=entry.segmentContext?.scene?.purpose;
 const kind=entry.segmentKind?.toLowerCase().replaceAll("_"," ")??"angle";
 if(!purpose)return response.reason==="PACED_CARD"?audienceResponseNote(response):null;
 const reception=entry.crowdResponse>=75?"strong":entry.crowdResponse<45?"muted":"moderate";
 const observed="The "+kind+" drew a "+reception+" live response. The booked aim was to "+
  angleSceneLabel(purpose).toLowerCase()+".";
 return fit?observed+" This audience tends to respond to ongoing stories.":observed;
}

export function reviewCompletedEntry(entry:ShowResultEntry,showId:string,includeResultFacts=true):BroadcastReview{
 const key=showId+":"+entry.slotId;
 const tone=broadcastTone(entry.crowdResponse);
 const isAngle=entry.type==="SEGMENT";
 const tag=isAngle?(entry.segmentKind??"ANGLE").replaceAll("_"," "):
  formatTitle(entry.matchContext?.format??"SINGLES",entry.matchContext?.stipulatedRules);
 let headline=entry.headline;
 const reactionText=reaction(entry.crowdResponse,key);
 const opinion=verdict(tone,key,isAngle);
 let paragraphs:string[]=[];
 const bulletins=falloutLines(entry,includeResultFacts);
 if(isAngle){
  if(entry.outcome==="REFUSED")headline="Didn't go to plan: "+entry.headline;
  else if(entry.outcome==="INTERRUPTED")headline="Cut short: "+entry.headline;
  const performed=confirmedAngleColour(entry,showId);
  paragraphs=[entry.summary,
   entry.outcome==="REFUSED"?
    "The planned moment was refused; the advertised action did not take place.":
    entry.outcome==="INTERRUPTED"?
    "The planned moment was interrupted before completion; the full booked action was not performed.":
    performed??"The segment went ahead on the broadcast.",
   reactionText+" "+opinion+
    (entry.segmentRatingStars===undefined?"":
     entry.segmentRatingStars*20>=entry.crowdResponse+15?
      " The performers delivered more than the live crowd gave back.":
     entry.crowdResponse>=entry.segmentRatingStars*20+15?
      " The crowd reaction outstripped the segment's execution.":"")];
 }else{
  const context=entry.matchContext;
  const billing=context?.sides.map((side,i)=>context.teamNames?.[i]??side.join(" & ")).join(" vs ");
  const opening=intentOpening(context?.intent??"COMPETITIVE",key);
  const stakes=(context?.championshipContested?" A championship was on the line.":
   context?.contenderStakes?" A No. 1 contender spot for the "+context.contenderStakes.championshipName+" was on the line.":"")+
   (context?.matchStakes?" "+context.matchStakes.label+" stakes were on the line.":"");
  const format=context?formatTitle(context.format,context.stipulatedRules):"match";
  const minutes=entry.fallout?.actualMinutes;
  const rating=entry.fallout?.ratingStars;
  const execution=entry.fallout?.executionQuality;
  const chemistry=entry.fallout?.chemistryModifier;
  const measured=minutes!==undefined?
   " Official running time: "+minutes+" minutes.":"";
  const critics=rating!==undefined?
   " The official match rating was "+rating.toFixed(2)+" out of 5 stars.":"";
  const delivery=execution!==undefined?
   execution>=85?" The wrestlers barely put a foot wrong between the bells.":
   execution>=70?" The wrestling held together when it mattered.":
   execution>=50?" There were good ideas here, even if the timing sometimes wobbled.":
   " There were too many rough edges between the bells.":
   "";
  const chemistryRead=chemistry!==undefined&&chemistry>=1.5?
   " Their in-ring chemistry made the exchanges feel natural.":
   chemistry!==undefined&&chemistry<=-1.5?
   " Their timing worked against them when they needed it most.":
   "";
  const chapter=entry.programmeChapters?.find(p=>p.sideB&&(!p.programmeFormat||p.programmeFormat==="RIVALRY"));
  const rivalry=chapter?(()=>{
   const history=chapter.precedingMatches;
   const prior=chapter.previousWinner==="A"?chapter.sideA:
    chapter.previousWinner==="B"?chapter.sideB:null;
   const who=chapter.sideA+" and "+chapter.sideB;
   if(history>0)return who+" had already shared "+history+
    (history===1?" match":" matches")+" in the previous twelve weeks."+
    (prior?" "+prior+" had won their most recent meeting.":"")+
    (chapter.precedingAngles?" There had been "+chapter.precedingAngles+
     (chapter.precedingAngles===1?" on-screen chapter":" on-screen chapters")+
     " along the way.":"");
   if(chapter.precedingAngles>0)return who+" had "+chapter.precedingAngles+
    (chapter.precedingAngles===1?" on-screen chapter":" on-screen chapters")+
    " behind them before this encounter.";
   return who+" had no earlier recorded rivalry meeting in the last twelve weeks.";
  })():entry.fallout?.linkedProgrammes&&!entry.programmeChapters?.length?(
   "This contest was part of an ongoing rivalry. "+
   (entry.fallout.programmeSignal==="PROGRAMME_REPETITION"?
    "Repeated meetings had started to test the audience's patience.":
    entry.fallout.programmeSignal==="HOT_PROGRAMME"?
    "The story gave the crowd something to care about.":
    entry.fallout.programmeSignal==="COOL_PROGRAMME"?
    "The issue still needed to win the crowd over.":
    "The next chapter belongs to the wrestlers and their booker.")
  ):null;
  const contrast=rating!==undefined&&rating>=3.75&&entry.crowdResponse<50?
   " Technically well-rated wrestling met a stubborn crowd.":
   rating!==undefined&&rating<2.5&&entry.crowdResponse>=78?
   " The spectators enjoyed it more than the critical rating suggested.":"";
  paragraphs=[
   (billing?billing+" met in a "+format+". ":"The contest took place. ")+opening+stakes+measured,
   ...(rivalry?[rivalry]:[]),
   finishColour(entry.outcome,key)+" "+entry.summary+
    (entry.programmeChapters?.some(chapter=>chapter.storyContinued)?" The rivalry is far from over.":""),
   reactionText+critics+delivery+chemistryRead+contrast+" "+
    pick(tone==="RED_HOT"?[
    "One of the night's loudest moments.",
    "The audience had plenty to talk about afterwards."]:tone==="FLAT"?[
    "They never quite got the room onside.",
    "The audience wanted more than it got."]:[
    "There was plenty to pick apart once the bell rang.",
    "The debate will outlast the final bell."],key,14),
  ];
  if(entry.outcome==="INJURY_STOPPAGE")headline="The referee waves it off";
  else if(entry.fallout?.title?.changed)headline="NEW CHAMPION: "+
   entry.fallout.title.winnerName;
  else if(entry.outcome==="FOREIGN_OBJECT")headline="A win with an asterisk";
  else if(entry.outcome==="DISQUALIFICATION")headline="The referee has seen enough";
  else if(entry.outcome==="OVER_THE_TOP_ROPE")headline="Last wrestler standing";
 }
 return {tone,tag,headline,paragraphs,bulletins,
  recap:[...paragraphs,...bulletins].join(" "),reaction:reactionText,verdict:opinion};
}
/** Fully receipt-derived show overview; never a second database fetch. */
export function broadcastShowPulse(entries:readonly ShowResultEntry[]){
 let top:ShowResultEntry|null=null,hot=0,cold=0;
 for(const entry of entries){
  if(!top||entry.crowdResponse>top.crowdResponse)top=entry;
  if(entry.crowdResponse>=80)hot++;
  if(entry.crowdResponse<45)cold++;
 }
 return {topSlotId:top?.slotId??null,hotMoments:hot,coldMoments:cold};
}
