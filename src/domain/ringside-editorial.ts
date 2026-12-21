import {isAuthorityMatchPurpose,isHandshakePurpose} from "./angle-scene.js";
import {describeMatchStakesOutcome} from "./match-stakes.js";
import {broadcastAngleStakesLine} from "./broadcast-stakes.js";
import {certifiedInterferenceLine} from "./verified-broadcast-fallout.js";
import {certifiedMatchFeature} from "./show-result-colour.js";
import {writeFinalBellEditorial} from "./show-broadcast-editorial.js";
import {isNoWinnerMatchFinish} from "../simulation/legacy/match-finishes.js";
import {contradictsNoWinner,describeNoWinnerFinish,supportsNoWinnerFinish} from "./show-match-story.js";
import {finishPropLabel} from "./bookable-match.js";
import {readTerraPressQuestionTails,type TerraPressQuestionTails} from "./premium-media-scrum.js";
/** A full-card editorial projection. It never writes simulation facts. */
import type {CompletedShowView,ShowResultEntry} from "../db/show-results-view.js";
import type {RingsideMemory} from "../db/ringside-continuity.js";
import {verifiedSlotStoryThreads,ringsideViewerCallback} from "./ringside-story-threads.js";
import {directRingsideMatch,directRingsideAngle,directRingsideShow} from "./ringside-narrative-director.js";
import {wrestlingMatchIQ,validateWrestlingMechanics} from "./wrestling-iq.js";
import {ringsideProseQualityFailure,impossibleHoldCount,reportedTapInPinfall,unseenCleanCount} from "./ringside-prose-quality.js";
import {MATCH_STIPULATIONS,type MatchStipulation} from "./match-stipulations.js";
import {authoredAngleDialogue} from "./angle-sequence.js";
import {angleSceneLocationPhrase} from "./angle-scene.js";
import {formatTitle} from "./show-broadcast-review.js";
import {certifiedPreviousChapterLine} from "./verified-programme-broadcast.js";
// New writing guidance is independently versioned. Previously published
// reports stay immutable; an old completed show never needs a fresh API call.
export const RINGSIDE_PROMPT_VERSION="ringside-v17";
export const RINGSIDE_PREVIOUS_VERSION="ringside-v16";
export const RINGSIDE_OLDER_VERSION="ringside-v15";
export const RINGSIDE_LEGACY_VERSION="ringside-v4";
export const RINGSIDE_MODEL="openai/gpt-oss-120b";
/** Compact, provider-neutral vocabulary. No additional model request, database
 * read or invented permanent event; the recorded winning method stays final. */
const STIPULATION_NOTES:Readonly<Record<Exclude<MatchStipulation,"STANDARD">,{
 win:string;texture:string;storyBeats?:string}>>={
 FACTION_WAR:{win:"Only the faction left with wrestlers in the match wins.",
  texture:"Use the certified elimination order and final winning side. Do not assign an elimination to an unrecorded wrestler."},
 HARDCORE:{win:"Pinned or submitted under no-disqualification rules.",
  texture:"An uncompromising fight that may spill outside and use ringside objects, but invent no decisive weapon or medical fallout."},
 STEEL_CAGE:{win:"Pinfall or submission inside the cage; escape is NOT a winning method.",
  texture:"Steel mesh looming over the ring, bodies pressed against the wall, rattling panels and restricted space. No invented outsiders.",
  storyBeats:"Make the enclosure change the wrestling: cramped movement, a plausible brush or impact against the steel, then a weary closing stretch ending in the certified legal finish inside the cage. Do not claim escaping won."},
 LADDER:{win:"Climb a ladder and retrieve the suspended prize; a pin cannot win.",
  texture:"Ladders erected and toppled, interrupted climbs, precarious reaches. Do not invent serious falls or injuries."},
 TABLES:{win:"Send the opponent through a table; no three-count.",
  texture:"Tables being positioned, avoided and threatened, with one decisive break."},
 TLC:{win:"Retrieve the suspended prize from a ladder; a pin or table break alone cannot win.",
  texture:"A hazardous landscape of tables, ladders and chairs, the ladder climb carrying the final stakes."},
 LAST_MAN_STANDING:{win:"A wrestler loses by failing to stand before the referee completes ten.",
  texture:"Repeated knockdowns and the referee's audible rising count; no made-up hospital aftermath."},
 SUBMISSION:{win:"Tap-out or referee stoppage from a submission hold; no pinfall.",
  texture:"Grip changes, limb pressure, crawling to ropes and struggles to escape a hold."},
 IRON_MAN:{win:"Most certified falls when the time limit expires; don't invent an exact score.",
  texture:"The clock, stamina, tactical adjustments and exhaustion across successive falls.",
  storyBeats:"Tell the clock-pressure story: pacing early, the physical cost of multiple falls, and urgency as time runs down; the clock expires with the recorded winner ahead, without invented scores."},
 TWO_OUT_OF_THREE:{win:"The second winning fall decides the bout; no fabricated earlier fall-by-fall score.",
  texture:"Wrestlers adjust tactics through the contest as the final fall becomes urgent."},
 FALLS_COUNT_ANYWHERE:{win:"Pin or submission can count beyond the ring; no count-out.",
  texture:"Ringside floor, ramp and arena boundaries can become part of the action."},
 I_QUIT:{win:"The opponent must VERBALLY surrender to the referee, normally into a microphone; a tap-out, pin or referee stoppage cannot win.",
  texture:"Escalating pressure and psychology, threats of another painful hold, a microphone held close while the opponent refuses before finally speaking. No automatic blood, weapons or injury.",
  storyBeats:"Write a physical escalation, not a generic technical match: a defiant refusal to give in, another plausible cruel use of pressure or the ring environment, then the referee offering the microphone as tension peaks. ONLY the losing wrestler finally says I quit. No invented weapon, blood or lasting injury."},
 FIRST_BLOOD:{win:"First opponent made to bleed loses; no three-count or submission win.",
  texture:"The apprehension of a cut ending the match; don't turn blood into a diagnosed or lasting injury."},
 BACKSTAGE_BRAWL:{win:"Recorded pin or submission decides a fight in a backstage area.",
  texture:"Corridors, loading bays and production equipment provide setting, not automatic collateral damage."},
 CASKET:{win:"Place the opponent inside the casket and shut the lid; no pinfall.",
  texture:"Struggles near the casket, attempts to keep the lid open and the decisive closure, without supernatural embellishment."}
};
export function ringsideStipulationNote(format:string){
 const stip=MATCH_STIPULATIONS.find(s=>format.startsWith(s.label+" · "));
 // Standard bouts already carry their format and finish instructions.
 if(!stip||stip.value==="STANDARD")return null;
 const note=STIPULATION_NOTES[stip.value];
 return {stipulation:stip.value,winningCondition:note.win,
  plausibleAction:note.texture,
  ...(note.storyBeats?{dramaticBeats:note.storyBeats}:{})};
}
/** The cage permits pin and submission, but only the certified finish wins.
 * Bind its closing narrative to the actual result rather than letting Groq
 * invent a simultaneous tap-out/three-count (seen in real playtests).
 * This is prompt shaping from an existing result; it costs zero SQL/AI calls.
 */
function verifiedStipulationNote(format:string,finish:string,noWinner:boolean){
 const note=ringsideStipulationNote(format);
 if(note?.stipulation==="IRON_MAN"&&noWinner&&finish==="INJURY_STOPPAGE")return {...note,
  winningCondition:"The referee stopped the match on medical grounds with no decision.",
  dramaticBeats:"Close at the recorded stoppage, before the clock expires.",
 };
 if(note?.stipulation==="IRON_MAN"&&finish==="TIME_LIMIT_DRAW")return {...note,
  winningCondition:"Level on falls at the time limit. No winner or certified fall score.",
  dramaticBeats:"Build clock pressure and end the bout with both sides level when time expires.",
 };
 if(!note||note.stipulation!=="STEEL_CAGE"||!note.dramaticBeats)return note;
 const method=/(?:^|_)PIN(?:$|_)/.test(finish)?"certified pin":
  finish==="SUBMISSION"?"certified submission":null;
 return method?{...note,dramaticBeats:note.dramaticBeats.replace(
  "certified legal finish",method)+
  (method==="certified pin"?
   " No tap-out or surrender counts as the finish.":
   " No three-count or cage escape counts as the finish.")}:note;
}

export interface RingsideCopy{
 showHeadline:string;opening:string;closing:string;
 slots:{slotId:string;headline:string;recap:string}[];
 pressQuestions?:TerraPressQuestionTails;
}
function editorialAngle(entry:ShowResultEntry){
 const context=entry.segmentContext;
 if(!context)return null;
 if(entry.outcome==="REFUSED"||entry.outcome==="INTERRUPTED"){
  return {actorNames:context.actorNames,targetNames:context.targetNames,scriptedActions:[]};
 }
 return {...context,scriptedActions:context.scriptedActions?.map(({line,lineKind,...step})=>{
  const dialogue=authoredAngleDialogue({...step,line,lineKind});
  return {...step,...(dialogue?{line:dialogue}:line?{direction:line}:{})};
 })};
}
export function ringsideFacts(show:CompletedShowView){
 return {
  showId:show.showId,showName:show.showName??"Weekly show",year:show.year,
  week:show.week,bookingClass:show.bookingClass??"REGULAR",
  crowdScore:show.crowdResponse,
  slots:show.entries.map(e=>({
   slotId:e.slotId,position:e.position,type:e.type,
   outcome:e.outcome,crowdScore:e.crowdResponse,
   officialHeadline:e.headline,officialSummary:e.summary,
   match:e.matchContext??null,angle:editorialAngle(e),
   segmentKind:e.segmentKind??null,intent:e.intent??null,
   fallout:e.fallout??null,
   wrestlers:(e.performerIdentities??[]).map(p=>({
    name:p.ringName,persona:p.character,style:p.style,
    signatures:p.signatureMoves,finishers:p.finishingMoves
   }))
  }))
 };
}
const printable=(v:unknown,max:number)=>typeof v==="string"&&v.length>0&&
 v.length<=max&&!/[<>\x00-\x08]/.test(v);
const shape=(x:unknown)=>x&&typeof x==="object"&&!Array.isArray(x)?
 x as Record<string,unknown>:null;
/** A cache hit must be type-safe without expanding the show or reading more rows. */
export function validateCachedRingsideCopy(candidate:unknown):RingsideCopy{
 const v=shape(candidate);
 if(!v||Object.keys(v).some(k=>!["showHeadline","opening","closing","slots","pressQuestions"].includes(k))||
  !printable(v.showHeadline,140)||!printable(v.opening,900)||
  !printable(v.closing,650)||!Array.isArray(v.slots)||
  v.slots.length===0||v.slots.length>30)throw new Error("Invalid Ringside cache");
 const seen=new Set<string>();
 const slots=v.slots.map((raw:unknown)=>{
  const s=shape(raw);
  if(!s||Object.keys(s).some(k=>!["slotId","headline","recap"].includes(k))||
   !printable(s.slotId,200)||!printable(s.headline,150)||!printable(s.recap,1800)||
   seen.has(s.slotId as string))throw new Error("Invalid cached Ringside slot");
  seen.add(s.slotId as string);
  return {slotId:s.slotId as string,headline:s.headline as string,recap:s.recap as string};
 });
 const pressQuestions=readTerraPressQuestionTails(v.pressQuestions);
 return {showHeadline:v.showHeadline as string,opening:v.opening as string,
  closing:v.closing as string,slots,...(Object.keys(pressQuestions).length?{pressQuestions}:{})};
}
/** Treat spaces, hyphens (including non-breaking broadcast hyphens), and
 * punctuation consistently; keep word boundaries so short move names cannot
 * match inside an unrelated word. */
const moveSurface=(value:string)=>value.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase()
 .replace(/[^\p{L}\p{N}]+/gu," ").trim().replace(/\s+/g," ");

/** A referenced wrestler is not automatically an on-camera participant.
 * Never turn a solo promo's named target into an unscripted entrance, reply,
 * move, or physical reaction. Names are escaped as literal words. */
const literalPattern=(value:string)=>[...value].map(ch=>
 "\\^$.*+?()[]{}|".includes(ch)?"\\"+ch:ch).join("");
function assertReferencedPromoTargetStayedOffScreen(
 source:ShowResultEntry,prose:string):void{
 if(source.type!=="SEGMENT"||
  !["PROMO","INTERVIEW","CHALLENGE","CONTRACT_SIGNING","VIDEO_PACKAGE"].includes(
   source.segmentKind??"")||!source.segmentContext||
  source.segmentContext.targetPresence==="ON_SCREEN")return;
 const actors=new Set(source.segmentContext.actorNames.map(x=>x.toLocaleLowerCase()));
 for(const name of source.segmentContext.targetNames){
  if(actors.has(name.toLocaleLowerCase())||!name.trim())continue;
  const target=literalPattern(name);
  // A named target isn't in the scene. CWA v12's "Joe faced Riddle"
  // and "Riddle's calm stare" passed the old entrance/response check.
  const last=name.trim().split(/\s+/).at(-1)??"";
  const uniqueLast=last.length>=5&&
   [...source.segmentContext.targetNames,...source.segmentContext.actorNames]
    .filter(n=>n.trim().split(/\s+/).at(-1)?.toLowerCase()===last.toLowerCase())
    .length===1;
  for(const alias of uniqueLast?[name,last]:[name]){
   const quoted=literalPattern(alias);
   const facing=new RegExp(
    "\\b(?:faced|faces|facing|stared (?:directly |straight )?at|"+
    "stared down|staring at|fixed|fixing|looked at|looking at|"+
    "locked eyes with|stood opposite|sat opposite|seated opposite|"+
    "stood across from|sat across from|leaned toward|leaned towards)\\s+"+
    quoted+"\\b","iu");
   const bodyLanguage=new RegExp(
    "(?:^|[^\\p{L}\\p{N}])"+quoted+"['’]s\\s+"+
    "(?:(?:calm|silent|defiant|cold|angry|knowing|sharp|steady|nervous|"+
    "furious|icy|trademark|quiet|stoic|stunned)\\s+){0,2}"+
    "(?:stare|glare|expression|reaction|smile|grimace|nod|body language|"+
    "eyes|gaze|face|fists|hands)\\b","iu");
   const impliedReaction=new RegExp(
    "(?:^|[^\\p{L}\\p{N}])"+quoted+"\\s*,?\\s+whose\\s+"+
    "(?:(?:calm|silent|defiant|cold|angry|knowing|sharp|steady|nervous|"+
    "furious|icy|quiet|stoic|stunned)\\s+){0,2}"+
    "(?:stare|glare|expression|reaction|smile|grimace|gaze|eyes|face)\\b","iu");
   if(facing.test(prose)||bodyLanguage.test(prose)||impliedReaction.test(prose))
    throw new Error("Ringside invented an off-screen promo target appearance");
  }
  const body=new RegExp(
   "(?:^|[^\\p{L}\\p{N}])"+target+
   "(?:\\s+|['’]s\\s+)"+
   "(?:answered|replied|responded|interrupted|stepped|walked|ran|"+
   "charged|stood|approached|entered|arrived|appeared|emerged|came\\s+(?:down|out|to)|performed|"+
   "executed|landed|hit|launched|gestured|watched|stared|smirked|"+
   "loomed|grabbed|raised|lifted|attacked|struck|climbed)\\b","iu");
  const physical=new RegExp(
   "(?:^|[^\\p{L}\\p{N}])"+target+"['’]s\\s+"+
   "(?:mask|eyes|face|hands|fists|boots)\\s+"+
   "(?:glint(?:ed|ing)|gleam(?:ed|ing)|flash(?:ed|ing)|"+
   "shin(?:e|ing)|shone|sparkled|appeared|loomed)\\b","iu");
  if(body.test(prose)||physical.test(prose))
   throw new Error("Ringside invented an off-screen promo target appearance");
 }
}


/** Do not let Groq turn a speech-only booked chapter into a surprise brawl.
 * Explicit scripted beats are authoritative; stage business is optional colour,
 * not permission to add unbooked wrestling moves or lasting consequences. */
function assertSpokenAngleStayedSpoken(source:ShowResultEntry,prose:string):void{
 const actions=source.segmentContext?.scriptedActions;
 if(source.type!=="SEGMENT"||!actions?.length||
  actions.some(a=>["ATTACK","FIGHT_BACK","RESCUE","BETRAY"].includes(a.action)))return;
 let body=prose;
 // Exact booker-written lines may quote a threat of violence, not enact it.
 for(const a of actions)if(a.line)body=body.replaceAll(a.line,"");
 if(/\b(?:series|flurry|exchange|barrage|succession|combination) of[^.!?]{0,55}\b(?:drop[ -]?kicks?|superkicks?|punches|strikes|suplexes|clotheslines|slams)\b|\b(?:hit|landed|delivered|launched|performed|executed|unleashed|connected with|drilled|levelled|stunned|flattened)[^.!?]{0,65}\b(?:drop[ -]?kicks?|superkicks?|suplexes|clotheslines|powerbombs?|DDTs?|chair shots?|punches|body slams?)\b/i.test(body))
  throw new Error("Ringside invented physical wrestling in a talk-only booked angle");
}

/** Remove only identical repeated sentences locally, no second Groq call.
 * No judgement of paraphrases or simulated finish reconstruction.
 */
export function removeVerbatimRecapEchoes(recap:string):string{
 const paragraphs=recap.split(/\n\s*\n/);
 const seen=new Set<string>();
 return paragraphs.map(p=>{
  const sentences=p.split(/(?<=[.!?])\s+/);
  return sentences.filter(sentence=>{
   const key=moveSurface(sentence);
   if(key.length<24)return true;
   if(seen.has(key))return false;
   seen.add(key);return true;
  }).join(" ");
 }).filter(p=>p.trim()).join("\n\n");
}

/** Dialogue is an on-air fact, not a licence for a journalist to write
 * wrestler speeches. Only manager-authored quotations are permissible.
 */
function assertNoUnscriptedDialogue(entry:ShowResultEntry,prose:string,creative=false):void{
 if(entry.type!=="SEGMENT")return;
 const surface=prose.normalize("NFKC").toLocaleLowerCase().replace(/\s+/g," ");
 for(const step of entry.segmentContext?.scriptedActions??[]){
  const direction=step.line?.normalize("NFKC").toLocaleLowerCase().replace(/\s+/g," ").trim();
  if(direction&&direction.length>=20&&!authoredAngleDialogue(step)&&surface.includes(direction))
   throw new Error("Ringside repeated an unpublished direction as on-air copy");
 }
 const quoted=creative?/[“"]([^”"]{1,500})[”"]/gu:/[“"]([^”"]{28,210})[”"]/gu;
 const authorised=(entry.segmentContext?.scriptedActions?.length?
  entry.segmentContext.scriptedActions.map(authoredAngleDialogue).filter(Boolean).join(" "):entry.summary).normalize("NFKC").toLowerCase()
  .replace(/\s+/g," ");
 for(const occurrence of prose.matchAll(quoted)){
  const quote=occurrence[1]?.trim()??"";
  const preceding=prose.slice(Math.max(0,(occurrence.index??0)-100),
   occurrence.index??0);
  const isSpeech=creative?
   /\b(?:said|shouted|yelled|declared|announced|promised|snarled|demanded|told|replied|warned|claimed)\b[^.!?]{0,38}$/i.test(preceding):
   /\b(?:said|shouted|yelled|declared|announced|promised|snarled|demanded|told|replied|warned|delivered the line|claimed)\b/i.test(preceding)||
    /\b(?:i|we|you|my|your|our|me|us)\b/i.test(quote);
  if(!isSpeech)continue;
  const known=quote.normalize("NFKC").toLowerCase().replace(/\s+/g," ");
  if(!authorised.includes(known))
   throw new Error("Ringside invented a direct quotation that was never scripted");
 }
}
/** Attribute a named signature/finisher to its actual performer.
 * The receiving wrestler may still kick out of it; that's the drama.
 * Do not confuse a kick-out with executing somebody else's finisher.
 */
function assertMoveExecutionOwnership(entry:ShowResultEntry,prose:string):void{
 if(entry.type!=="MATCH")return;
 const cast=entry.performerIdentities??[];
 const words=moveSurface(prose);
 const moves=new Map<string,Set<string>>();
 for(const wrestler of cast)for(const move of
  [...wrestler.signatureMoves,...wrestler.finishingMoves]){
  const key=moveSurface(move);
  if(key.length<7||genericMove.test(key))continue;
  const owners=moves.get(key)??new Set<string>();
  owners.add(wrestler.personId);moves.set(key,owners);
 }
 for(const [move,owners] of moves){
  if(!words.includes(move))continue;
  for(const wrestler of cast){
   if(owners.has(wrestler.personId))continue;
   const full=moveSurface(wrestler.ringName);
   const aliases=[full];
   const last=full.split(" ").at(-1)??"";
   if(last.length>=4&&cast.filter(p=>
    moveSurface(p.ringName).endsWith(" "+last)).length===1)
    aliases.push(last);
   for(const actor of new Set(aliases)){
    // Explicit use by a non-owner; does not match "MJF kicked out of...".
    const pattern=new RegExp("(?:^|\\s)"+literalPattern(actor)+
     "\\s+(?:hit|hits|landed|lands|delivered|delivers|executed|executes|used|uses|unleashed|unleashes)"+
     "(?:\\s+[^\\s]+){0,12}\\s+"+literalPattern(move)+"(?:\\s|$)","u");
    if(pattern.test(words))
     throw new Error("Ringside attributed a named finishing move to the wrong wrestler");
   }
  }
 }
}


/** Reject editorial bookends that invent counts of completed finishes. */
function assertCertifiedShowCounts(show:CompletedShowView,headline:string,opening:string,
 closing:string,creative=false):void{
 const bookends=[headline,opening,closing].join(" ");
 const text=creative?bookends.replace(/\bnear[- ](?:pinfalls?|submissions?|tap[- ]?outs?)\b/gi,"near falls"):bookends;
 const numbers:Record<string,number>={one:1,two:2,both:2,three:3,four:4,five:5,
  six:6,seven:7,eight:8,nine:9};
 const claims=/\b(one|two|both|three|four|five|six|seven|eight|nine|[1-9]|a pair of)\s+(?:[\p{L}’'-]+\s+){0,3}(submissions?|tap[- ]?outs?|pinfalls?|title changes?)\b/giu;
 const total=(kind:string)=>kind.startsWith("submis")||kind.startsWith("tap")?
  show.entries.filter(e=>e.type==="MATCH"&&e.outcome==="SUBMISSION").length:
  kind.startsWith("pin")?
   show.entries.filter(e=>e.type==="MATCH"&&
    ["CLEAN_PIN","FLASH_PIN"].includes(e.outcome)).length:
   show.entries.filter(e=>e.type==="MATCH"&&e.fallout?.title?.changed===true).length;
 for(const claim of text.matchAll(claims)){
  const n=claim[1]!.toLowerCase()==="a pair of"?2:numbers[claim[1]!.toLowerCase()]??
   Number(claim[1]);
  if(Number.isFinite(n)&&n!==total(claim[2]!.toLowerCase()))
   throw new Error("Ringside invented a show-level finish count");
 }
}

/** The World knows the winning side of a triple/four-way, not the person pinned. */
function assertUnrecordedMultiPersonVictim(entry:ShowResultEntry,prose:string):void{
 const sides=entry.matchContext?.sides??[];
 if(entry.type!=="MATCH"||sides.length<3||
  !["CLEAN_PIN","FLASH_PIN","FOREIGN_OBJECT"].includes(entry.outcome))return;
 const winners=new Set(entry.matchContext?.winnerNames??[]);
 for(const name of sides.flat().filter(n=>!winners.has(n))){
  const loser=matchAlias(entry,name);
  const finishBeforeName=new RegExp(
   "\\b(?:cradle|roll[- ]?up|roll(?:ed|ing)?\\s+up|pin(?:ned|ning)?|cover(?:ed|ing)?|stack(?:ed|ing)?\\s+up)\\b[^.!?]{0,85}\\b"+
   loser+"\\b","iu");
  const nameBeforeFinish=new RegExp(
   "\\b"+loser+"\\b[^.!?]{0,65}\\b(?:was (?:pinned|covered|rolled up|caught in a cradle)|took the (?:pin|fall|three[- ]count))\\b","iu");
  if(prose.split(/(?<!Mr)[.!?;]|,?\s+(?:while|as|but|although|despite|after|with)\s+/iu).map(moveSurface).some(s=>finishBeforeName.test(s)||nameBeforeFinish.test(s)))
   throw new Error("Ringside named an unrecorded multi-person fall victim");
 }
}

/** Admit a bounded paraphrase only when the certified singles replay
 * specifies both wrestlers, the actual move and the two-count. Other replay
 * types still require exact evidence; no general move-name whitelist. */
function certifiedSinglesNearFall(entry:ShowResultEntry,beat:{kind:string;line:string}){
 if(entry.type!=="MATCH"||beat.kind!=="NEAR_FALL")return null;
 const sides=entry.matchContext?.sides??[];
 if(sides.length!==2||sides.some(side=>side.length!==1))return null;
 const names=sides.flat().map(moveSurface);
 const m=/^(.+) hit (.+) with (?:the )?(.+) and (.+) kicked out at two$/.exec(moveSurface(beat.line));
 if(!m||m[2]!==m[4]||m[1]===m[2]||!names.includes(m[1]!)||!names.includes(m[2]!))return null;
 const alias=(name:string)=>{
  const tail=name.split(" ").at(-1)!;
  const unique=tail.length>=3&&names.filter(n=>n.split(" ").includes(tail)).length===1;
  return "(?:"+[...new Set([name,...(unique?[tail]:[])])].map(literalPattern).join("|")+")";
 };
 const actor=alias(m[1]!),recipient=alias(m[2]!),move=literalPattern(m[3]!);
 return {
  spot:new RegExp("(?<!\\S)"+actor+" (?:hit|landed) (?:"+recipient+" with )?(?:the )?"+move+" (?:and )?"+recipient+" kicked out at (?:two|2)(?!\\S)","g"),
  survival:new RegExp("(?<!\\S)"+recipient+" surviv(?:es|ed) (?:the )?"+move+"(?!\\S)","g"),
  fullSurvival:new RegExp("(?<!\\S)"+literalPattern(m[2]!)+" surviv(?:es|ed) (?:the )?"+move+"(?!\\S)","g")
 };
}
// The engine emits SIGNATURE and NEAR_FALL as separate beats. The lab
// also has a single combined line. Link only adjacent matching singles facts.
function replayReferences(entry:ShowResultEntry){
 const beats=entry.fallout?.narration??[];
 return beats.map((beat,i)=>{
  const prev=beats[i-1];
  if(prev?.kind!=="SIGNATURE"||beat.kind!=="NEAR_FALL"||!prev.move)return beat;
  const m=/^(.+) got two\. (.+) kicked out\.$/.exec(beat.line);
  if(!m||prev.line!==m[1]+" landed "+prev.move+".")return beat;
  return {...beat,line:m[1]+" hit "+m[2]+" with the "+prev.move+", and "+m[2]+" kicked out at two."};
 });
}
function certifiedBookendReferences(show:CompletedShowView,normalized:string){
 const matches=show.entries.filter(e=>e.type==="MATCH");
 let opinion=normalized,nearFalls=0;
 for(const e of matches)for(const beat of replayReferences(e)){
  const checked=certifiedSinglesNearFall(e,beat);
  if(!checked)continue;
  nearFalls++;
  opinion=opinion.replace(matches.length===1?checked.survival:checked.fullSurvival," ");
 }
 // Only a single-match, single-near-fall show has an unambiguous referent
 // for an unattributed description of the earlier two-count.
 if(matches.length===1&&nearFalls===1)
  opinion=opinion.replace(/\b(?:that|the|a) (?:remarkable |extraordinary |spectacular |dramatic )?near fall\b/g," ");
 return opinion;
}
/** Preserve the certified actor, recipient, chronology and count. */
const specificMatchAction=/\b(?:kick(?:ed|s)? out|kickout|near fall|nearfall|two count|count of two|hot tag|made the tag|tagged (?:in|out)|suplex(?:ed|es)?|piledriver|powerbomb|dropkick|superkick|moonsault|splash off|top rope dive|dove through|dived through|ddt|rko|chokeslam|headlock|armlock|clothesline|elbow drop|leg drop|neckbreaker|spinebuster|backbreaker|brainbuster|crucifix bomb|referee bump)\b/i;
function assertRecordedReplay(entry:ShowResultEntry,prose:string,certifiedOnly:boolean){
 const replay=entry.fallout?.narration;
 if(!replay&&!certifiedOnly)return;
 const normalized=" "+moveSurface(prose)+" ";
 let opinion=normalized;
 let last=-1;
 for(const beat of replay??[]){
  const exact=" "+moveSurface(beat.line)+" ";
  if(exact==="  ")continue;
  const checked=certifiedSinglesNearFall(entry,beat);
  let at=normalized.indexOf(exact,last+1),found=exact;
  if(at<0&&checked){
   const candidates=[...normalized.matchAll(checked.spot)];
   const next=candidates.find(m=>(m.index??-1)>last);
   if(next){at=next.index!;found=next[0];}
   else if(candidates.length)throw new Error("Ringside reordered the certified replay");
  }
  if(at<0){
   if(normalized.includes(exact))throw new Error("Ringside reordered the certified replay");
   continue;
  }
  last=at;
  opinion=opinion.replace(found," ");
  if(opinion.includes(exact)||checked&&[...opinion.matchAll(checked.spot)].length)
   throw new Error("Ringside repeated a certified replay beat");
  if(checked)opinion=opinion.replace(/\b(?:the |that )?earlier two count\b/g," ");
 }
 if(specificMatchAction.test(opinion))
  throw new Error("Ringside narrated a spot absent from the certified replay");
 for(const identity of entry.performerIdentities??[])for(const move of
  [...identity.signatureMoves,...identity.finishingMoves]){
  const named=moveSurface(move);
  if(named.length>3&&opinion.includes(" "+named+" "))
   throw new Error("Ringside narrated a move absent from the certified replay");
 }
}
/** Match broadcast aliases are derived from the actual sides. A shared
 * surname is ambiguous and cannot identify an actor or a fall recipient. */
function matchAlias(entry:ShowResultEntry,name:string){
 const names=(entry.matchContext?.sides.flat()??[]).map(moveSurface);
 const full=moveSurface(name),tail=full.split(" ").at(-1)!;
 const unique=tail.length>=3&&names.filter(n=>n.split(" ").includes(tail)).length===1;
 return "(?:"+[...new Set([full,...(unique?[tail]:[])])].map(literalPattern).join("|")+")";
}
// Generic moves do not become proprietary merely because another
// performer lists one in their repertoire. Decisive use is checked separately.
const genericMove=/^(?:dropkick|powerbomb|piledriver|suplex|lariat|clothesline|headbutt|moonsault|body slam|armbar|sleeper|superkick|chokeslam|elbow drop|spear)$/;
// A direct link to the decision, rather than a move somewhere near a cover.
const decisiveAction=/\b(?:won|wins|victory) (?:with|via|after) (?:his |her |their |the |an? )?([^,.!?;]+)|\b([^,.!?;]+?) (?:for (?:the )?(?:finish|win|three)|to (?:win|finish|seal it|put (?:him|her|them) away)|(?:forced|drew) the tap|(?:sealed|decided) (?:it|the match))\b/gi;
const inventedTechnique=/\b(?:powerbomb|piledriver|dropkick|moonsault|headbutt|clothesline|bomb|driver|buster|slam|spear|suplex|kick|lariat|cutter|ddt|chokeslam|elbow|headbutt|clutch|armbar|sleeper|choke|cradle|roll up)\b/u;
const weapons=/\b(?:steel chair|chair|kendo stick|brass knuckles|sledgehammer|lead pipe|championship belt|baseball bat|trash can)\b/i;
const weaponAction=/\b(?:swung|used|wielded|struck|hit|blasted|cracked|drove|caught)\b[^.!?]{0,55}\b(?:steel chair|chair|kendo stick|brass knuckles|sledgehammer|lead pipe|championship belt)\b|\b(?:chair|belt|weapon) (?:shot|strike|blow)\b/i;
const refereeBump=/\b(?:referee bump|ref(?:eree)? (?:went down|was knocked down|took a bump|got knocked down)|knocked (?:the )?ref(?:eree)? down)\b/;
const decisiveDistraction=/\bref(?:eree)?\b[^.!?;]{0,45}\b(?:distracted|looking away|looked away|back was turned)\b[^.!?;]{0,55}\b(?:finish|decisive|counted three|weapon|strike|belt|chair)\b/;

function assertCreativeMatchEvents(entry:ShowResultEntry,prose:string){
 const words=moveSurface(prose);
 const roster=entry.matchContext?.sides.flat()??[];
 const beats=entry.fallout?.narration??[];
 const official=beats.find(beat=>beat.kind==="REFEREE_DECISION");
 if(refereeBump.test(words)&&!official?.line.includes("knocked down")||
    decisiveDistraction.test(prose.toLowerCase())&&entry.matchContext?.refereeSpot!=="DISTRACTED"&&
    !official?.line.includes("attention was elsewhere"))
  throw new Error("Ringside changed or invented a consequential referee incident");
 const stipulation=ringsideStipulationNote(entry.matchContext?.format??"")?.stipulation;
 if((wrestlingMatchIQ(entry)?.format==="BATTLE_ROYAL"||
  stipulation&&["LADDER","TABLES","TLC","CASKET","FIRST_BLOOD","LAST_MAN_STANDING","I_QUIT"].includes(stipulation))&&
  /\b(?:referee counted (?:two|three)|counted the pin|pinned [\p{L} ]{1,30} for three|won by pinfall|rope break ended the hold)\b/u.test(words))
  throw new Error("Ringside used a fall or rope break unavailable in this format");
 if(entry.outcome==="PROTECTED_FINISH"&&/\b(?:won (?:with|by) a clean |clean (?:pinfall|tap out|three count)|won by submission)\b/.test(words))
  throw new Error("Ringside invented a clean fall in a protected finish");
 if(/\b(?:kicked out|kickout|shoulder up) (?:at|after) (?:the )?(?:three|3)\b/.test(words))
  throw new Error("Ringside claimed an escape after a completed three-count");
 const eliminated=entry.fallout?.eliminations??[];
 if(!eliminated.length&&/\b(?:was|were|got) eliminated\b|\b(?:eliminated|threw) [\p{L} ]{1,35} over the top rope to the floor\b/u.test(words))
  throw new Error("Ringside invented an elimination");
 for(const name of roster.filter(n=>!eliminated.some(side=>side.split(" & ").includes(n)))){
  const alias=matchAlias(entry,name);
  if(new RegExp("(?<!\\S)(?:"+alias+" (?:was|got) eliminated|eliminated "+alias+")(?!\\S)").test(words))
   throw new Error("Ringside named an unrecorded elimination");
 }
 const duration=entry.fallout?.actualMinutes;
 if(duration!==undefined&&[...prose.matchAll(/\b(\d{1,3})[- ](?:minutes?|mins?)\b/gi)].some(m=>Number(m[1])!==duration))
  throw new Error("Ringside changed the certified duration");
 const finish=beats.find(beat=>beat.kind==="FINISHER");
 const namedMoves=(entry.performerIdentities??[]).flatMap(p=>
  [...p.signatureMoves,...p.finishingMoves].map(move=>moveSurface(move)));
 for(const sentence of ringsideDecisionText(prose).split(/(?<!\bMr)[.!?;]+/iu)){
  const text=moveSurface(sentence);
  for(const claim of text.matchAll(decisiveAction)){
   // Use the clause after the last conjunction when it names the decisive
   // action. An earlier exchange can share a sentence with the decision.
   const action=(claim[1]??claim[2]??"").split(/\b(?:and|but|then|before)\b/).at(-1)??"";
   const named=namedMoves.filter(move=>(" "+action+" ").includes(" "+move+" "));
   const certified=finish?.move&&(" "+action+" ").includes(" "+moveSurface(finish.move)+" ");
   if(!certified&&(named.length||inventedTechnique.test(action))&&
      !(entry.outcome==="FLASH_PIN"&&/\b(?:cradle|roll up)\b/.test(action)))
    throw new Error("Ringside invented a decisive move");
  }
  const negated=/\b(?:never|didn['’]t|did not|without)\s+(?:[\p{L}]+\s+){0,3}(?:swing|use|grab|hit|strike)\b/iu.test(sentence);
  if(!negated&&weaponAction.test(sentence)){
   const prop=entry.matchContext?.finishProp;
   const recorded=prop&&["DISQUALIFICATION","FOREIGN_OBJECT"].includes(entry.outcome);
   const object=weapons.exec(sentence)?.[0]?.toLowerCase();
   const culprit=entry.fallout?.finishCheaterName;
   if(recorded&&culprit&&roster.some(n=>n!==culprit&&new RegExp(matchAlias(entry,n)+" (?:swung|used|hit|wielded|struck)").test(text)))
    throw new Error("Ringside changed the certified weapon owner");
   if(recorded&&object&&!finishPropLabel(prop)?.toLowerCase().includes(object))
    throw new Error("Ringside changed the certified weapon");
   if(!recorded&&([...text.matchAll(decisiveAction)].length>0||!["HARDCORE","TLC","TABLES","LADDER","BACKSTAGE_BRAWL"].includes(stipulation??"")))
    throw new Error("Ringside invented use of an unrecorded weapon");
  }
 }
}
/** Repertoire establishes the owner of a distinctive named move. Only
 * direct attribution is actionable. Receiving or escaping it is not use. */
function assertCreativeSignature(entry:ShowResultEntry,prose:string){
 const cast=entry.performerIdentities??[];
 const moves=new Map<string,Set<string>>();
 for(const person of cast)for(const move of [...person.signatureMoves,...person.finishingMoves]){
  const name=moveSurface(move);
  if(name.length<7||genericMove.test(name))continue;
  const owners=moves.get(name)??new Set<string>();
  owners.add(person.personId);
  moves.set(name,owners);
 }
 const survival=moveSurface(prose);
 for(const [name,owners] of moves){
  if(!cast.some(p=>p.finishingMoves.some(move=>moveSurface(move)===name)))continue;
  const verified=replayReferences(entry).some(beat=>certifiedSinglesNearFall(entry,beat)&&
   (" "+moveSurface(beat.line)+" ").includes(" "+name+" "));
  const move=literalPattern(name);
  const survivalClaim="(?:surviv(?:es|ed)|kick(?:s|ed)? out of) ";
  const possessor=cast.map(p=>matchAlias(entry,p.ringName)+" s ").join("|");
  const received="(?:(?:the |his |her |their )?"+move+"|(?:"+possessor+")"+move+")(?!\\S)";
  if(!verified&&new RegExp(survivalClaim+received).test(survival)||
     cast.some(p=>owners.has(p.personId)&&new RegExp("(?<!\\S)"+matchAlias(entry,p.ringName)+" "+survivalClaim+received).test(survival)))
   throw new Error("Ringside contradicted a named finishing move survival");
 }
 for(const sentence of prose.split(/(?<!\bMr)[,.!?;]+/iu)){
  const text=moveSurface(sentence);
  for(const [name,owners] of moves){
   const move=literalPattern(name);
   for(const person of cast){
    if(owners.has(person.personId))continue;
    const actor=matchAlias(entry,person.ringName);
    const execute=new RegExp("(?<!\\S)"+actor+" (?:hit|hits|landed|lands|delivered|delivers|executed|used|unleashed) "+
     "(?:(?:"+cast.map(p=>matchAlias(entry,p.ringName)).join("|")+"|him|her|them) with )?(?:the |his |her |their )?"+move+"(?!\\S)");
    if(execute.test(text))throw new Error("Ringside attributed a named finishing move to the wrong wrestler");
   }
  }
 }
}

function assertCreativeCast(entry:ShowResultEntry,prose:string){
 const cast=new Set((entry.type==="MATCH"?(entry.matchContext?.sides.flat()??[]):
  [...(entry.segmentContext?.actorNames??[]),...(entry.segmentContext?.targetPresence==="ON_SCREEN"?entry.segmentContext.targetNames:[])])
  .concat(entry.fallout?.interference?.personName??[]).map(moveSurface));
 const acting=/\b(\p{Lu}[\p{L}'’.-]*(?:[ \t]+\p{Lu}[\p{L}'’.-]*){0,3})\s+(?:appeared (?:at ringside|on stage|in the ring)|ran in|interfered|entered the ring|hit (?:him|her|them|[A-Z]\w+)|pinned [A-Z]\w+|joined them (?:at ringside|in the ring|onstage)|(?:attacked|ambushed|interrupted|shoved|punched|tackled)\s+(?:him|her|them|\p{Lu}))/gu;
 for(const claim of prose.matchAll(acting)){
  const subject=moveSurface(claim[1]!).replace(/^(?:then|later|suddenly) /,"");
  // A pronoun is not a new participant. Winner and ownership checks
  // still apply to the action in its own slot.
  if(["he","she","they"].includes(subject))continue;
  if(!cast.has(subject)&&![...cast].some(name=>name.split(" ").includes(subject)))throw new Error("Ringside introduced someone outside the certified cast");
 }
}
const materialBooking=/\b(?:signed with (?:a rival|another|the promotion|a new promotion)|signed (?:an? )?(?:exclusive |new )?(?:deal|contract)|joined (?:a rival|another) promotion)\b|\b(?:signed|agreed|renewed|terminated) (?:a |an |the |his |her |their )?(?:contract|extension|new deal)|\b(?:diagnosed with|medical clearance|medically cleared|ruled out for|(?:was|were) suspended|(?:was|were) fired)|\b(?:match|rematch|title shot) (?:was |is |has been )?(?:officially )?(?:booked|confirmed|scheduled|made official)\b/i;
const changedTitleClaim=/\b(?:new (?:world |tag |women's )?champion|title (?:changed|switched) hands|(?:won|wins|captured|claims|claimed) (?:the |a )?(?:world |tag |women's )?(?:title|championship|belt)\b(?! (?:shot|match|opportunity|chance)))\b/i;
const actualMedicalClaim=/\b(?:taken to hospital|stretchered out|suffered (?:a |an )?(?:serious |career-ending )?injury|medical stoppage)\b/i;
const literalFinish=/\b(?:won|wins|took the decision|prevailed|victory) (?:by|via|with) (?:a |the )?(?:(clean |flash )?(pinfall|pin)|((?:tap[- ]out|submission)|(?:disqualification|dq)|count[- ]out|(?:referee|medical) stoppage))\b/i;
const announcedSigning=/\b(?:signed (?:with|for)|has joined|agreed (?:a )?terms with) (?:[A-Z]{2,}|[A-Z][\p{L}’'-]+(?: [A-Z][\p{L}’'-]+){0,3})\b/u;
function inventedBooking(text:string){
 const claims=text.replace(/\b(?:if|unless|once) [^,.!?]+/gi,"");
 return materialBooking.test(claims)||announcedSigning.test(claims);
}
/** Inspect decisions locally. A failed attempt may share a sentence with
 * the eventual finish. Never erase a following independent result claim. */
export function ringsideDecisionText(prose:string){
 return prose.replace(/\b(?:almost|nearly|never|did not|didn['’]t|couldn['’]t|failed to|tried to|refused to|could not)\s+(?:pin(?:ned)?|tap(?:ped)?(?: out)?|submit(?:ted)?|retrieved?|win|won|took the title|take the title)\b/gi,"attempted")
  .replace(/\b(?:pin(?:fall)?|cover|submission|tap[- ]out|retrieval) (?:attempt|try|threat)\b/gi,"attempt")
  .replace(/\b(?:attempted|tried|teased|thought about|went for) (?:a |the )?(?:pin(?:fall)?|cover|submission)\b/gi,"attempt")
  .replace(/\b(?:pinned|pins?|covered) (?=[^.!?;]{1,40}\bfor (?:a )?(?:two|2)\b)|\bpinned (?=[^.!?;]{1,32}\b(?:to|against) (?:the |his |her |their )?(?:mat|canvas|ropes|corner|turnbuckle|apron)\b)/gi,"held")
  .replace(/\b(?:a |the )?cover (?:on |over )?[\p{L} .]{1,32}?(?=,? (?:only for|but|was broken|for two|for 2|until))|\b(?:pin|cover) (?:was )?(?:broken up|blocked|interrupted)\b/giu,"attempt");
}
const pinMethods=["CLEAN_PIN","FLASH_PIN","FOREIGN_OBJECT"];
function assertMaterialClaims(e:ShowResultEntry,prose:string){
 const sides=e.matchContext?.sides??[],winners=e.matchContext?.winnerNames??[];
 const title=e.fallout?.title,holder=title?.changed?title.winnerName:title?.priorHolderName;
 const people=sides.flat();
 const isPin=pinMethods.includes(e.outcome);
 const injury=e.fallout?.injuries??[];
 for(const sentence of ringsideDecisionText(prose).split(/(?<!\bMr)[.!?;]+/iu)){
  const text=moveSurface(sentence);
  if(!text)continue;
  if(/\b(?:fractured|(?:broke|tore) (?:his|her|their) (?:arm|leg|neck|wrist|ankle|rib|acl|mcl|hamstring|ligament|tendon|rotator cuff)|concussion|hospitali[sz]ed|diagnosed|stretchered|taken to hospital)\b/.test(text))
   throw new Error("Ringside invented a medical diagnosis");
  if(/\b(?:was injured|sustained an? |suffered an? |injury to |left injured|injured (?:his|her|their) )/.test(text)&&
    /\b(?:injury|injured)\b/.test(text)&&!injury.length)
   throw new Error("Ringside invented medical fallout");
  if(/\b(?:last (?:week|year|month)|previously defeated|former champion|first ever|unbeaten streak|years ago|last time they met)\b/.test(text))
   throw new Error("Ringside invented historical context");
  const postBell=/\b(?:after the bell|post match|once the match was over)\b/.test(text);
  if(postBell){
   const beat=e.fallout?.afterBell?.held?undefined:e.fallout?.afterBell?.beat;
   if(/\b(?:attacked|beat down|jumped|assaulted|punched|hit)\b/.test(text)&&beat!=="BEATDOWN"||
      /\bshook hands\b/.test(text)&&beat!=="HANDSHAKE")
    throw new Error("Ringside invented a post-bell action");
  }
  if(/\b(?:vacated (?:the |his |her |their )?(?:title|championship)|(?:title|championship) (?:was|became) vacant)\b/.test(text)&&
    (!title||holder||title.priorHolderName))
   throw new Error("Ringside invented a championship vacancy");
  if(!isPin&&["RETRIEVAL","SUBMISSION","COUNT_OUT","DISQUALIFICATION","TEN_COUNT","TABLE_BREAK"].includes(e.outcome)&&
    /\b(?:pinned|pins|counted (?:to )?three|three count|for (?:the )?three|pinfall victory|won (?:it |the match )?(?:with|by) (?:a )?pin)\b/.test(text))
   throw new Error("Ringside contradicted the certified match finish");
  if(e.outcome!=="SUBMISSION"&&/\b(?:tapped out|(?:tapped|submitted)$|submitted to (?:the|a|his|her|their) (?:hold|lock|choke)|forced (?:him|her|them) to submit)\b/.test(text))
   throw new Error("Ringside contradicted the submission finish");
  for(const name of people){
   const alias=matchAlias(e,name);
   const claims=(verb:string)=>new RegExp("(?<!\\S)"+alias+" (?:finally |then |later )?(?:"+verb+")(?!\\S)","u").test(text);
   if(!winners.includes(name)&&claims("won$|wins$|won it|won clean|won with|won by|wins by|took the match|retrieved|pulled down (?:the |his |her )?(?:belt|championship|title|prize)|unhooked|grabbed the suspended|made (?:him|her|them) tap|pinned (?:him|her|them)"))
    throw new Error("Ringside inverted the official match winner");
   if(winners.includes(name)&&claims("tapped(?: out)?|was pinned|took (?:the fall|a pin)|lost the match|submitted$|was disqualified|was (?:made|forced) to (?:submit|tap)"))
    throw new Error("Ringside inverted the official match winner");
   if((people.length>2||!isPin)&&claims("(?:was |got )?pinned|took the (?:fall|pin)|tapped out|submitted$")&&
    !(sides.length>=3&&winners.includes(name)&&isPin)&&!(people.length===2&&e.outcome==="SUBMISSION"))
    throw new Error("Ringside named an unrecorded fall victim");
   if(e.outcome==="SUBMISSION"){
    const forced=new RegExp("(?<!\\S)(?:submitted "+alias+"|(?:made|forced) "+alias+" (?:to )?(?:tap|submit))(?!\\S)");
    if(winners.includes(name)&&forced.test(text))throw new Error("Ringside inverted the official match winner");
    if(people.length>2&&(forced.test(text)||claims("tapped|scored the submission|forced (?:a |the )?tap|made .* tap")))
     throw new Error("Ringside named an unrecorded individual submission");
   }
   if(sides.length>2&&new RegExp("(?<!\\S)(?:(?:pinned|submitted) "+alias+"|covered "+alias+
    " (?:for (?:the )?(?:three|win)|to win)|(?:made|forced) "+alias+" (?:to )?(?:submit|tap))(?!\\S)").test(text))
    throw new Error("Ringside named an unrecorded multi-person fall victim");
   if(name!==holder&&(claims("(?:(?:retains|retained) (?:the |his |her |their )?(?:championship|belt|title|gold)|retained$|remains champion|stays champion|(?:is|was|became) (?:the )?(?:new )?(?:world )?champion|left (?:as )?champion)")||
    new RegExp("new (?:world )?champion "+alias+"(?!\\S)").test(text)))
    throw new Error("Ringside named the wrong title holder");
   if(!injury.some(i=>i.personName===name)&&(claims("(?:suffered|sustained) (?:a |an )?(?:(?:minor|moderate|major|severe) )?injury|was injured")||
     new RegExp("injury to "+alias+"(?!\\S)").test(text)))
    throw new Error("Ringside changed the medical recipient");
  }
  for(const i of injury)if(/\b(?:minor|moderate|major|severe) injury\b/.test(text)&&
   !injury.some(other=>text.includes(other.severity.toLowerCase()+" injury"))&&text.includes(moveSurface(i.personName).split(" ").at(-1)!))
    throw new Error("Ringside changed the medical severity");
 }
}
const contenderDesignation=/\b(?:became|becomes|was named|is now|was crowned|clinched|claimed|secured|earned|left as)\s+(?:the\s+)?(?:official\s+)?(?:new\s+)?(?:number[ -]one|no\.?\s*1|#\s*1|next)\s+(?:contender|challenger)\b/i;
const decisiveInterference=/\b(?:run[- ]in|interference|intervention)\b(?:\s+(?:then|directly|ultimately|unquestionably))?\s+(?:caused|forced|decided|secured|handed|gave|produced|led to)\b[^.!?]{0,35}\b(?:finish|count[- ]out|victory|win|decision|pinfall|submission)\b|\b(?:finish|count[- ]out|win|decision)\b[^.!?]{0,22}\b(?:result of|caused by|because of|thanks to)\b[^.!?]{0,45}\b(?:run[- ]in|interference|intervention)\b/i;
function assertCreativeFinish(entry:ShowResultEntry,prose:string){
 if(entry.type==="MATCH"){
  const interference=entry.fallout?.interference;
  if(interference?.outcome==="THWARTED"&&decisiveInterference.test(prose))
   throw new Error("Ringside gave a thwarted run-in credit for the finish");
  assertMaterialClaims(entry,prose);
  assertCreativeMatchEvents(entry,prose);
  assertCreativeSignature(entry,prose);
 }
 for(const method of ringsideDecisionText(prose).matchAll(new RegExp(literalFinish,"gi"))){
  const category=(method[2]??method[3]??"").toLowerCase();
  const finish=entry.outcome;
  const supported=method[1]?.trim().toLowerCase()==="clean"?finish==="CLEAN_PIN":
   method[1]?.trim().toLowerCase()==="flash"?finish==="FLASH_PIN":
   /^pin/.test(category)?["CLEAN_PIN","FLASH_PIN","FOREIGN_OBJECT"].includes(finish):
   /submission|tap/.test(category)?finish==="SUBMISSION":
   /disqualification|dq/.test(category)?finish==="DISQUALIFICATION":
   /count/.test(category)?finish==="COUNT_OUT":finish==="INJURY_STOPPAGE";
  if(!supported)throw new Error("Ringside contradicted the certified match finish");
 }
 if(/\b(?:ended in|went to|fought to) (?:a |the )?(?:draw|no contest)\b/i.test(prose)&&
  !isNoWinnerMatchFinish(entry.outcome)&&!(entry.outcome==="INJURY_STOPPAGE"&&!entry.matchContext?.winnerNames.length))
  throw new Error("Ringside invented a no-winner finish");
 if(contenderDesignation.test(prose))
  throw new Error("Ringside invented an official contender designation");
 if(inventedBooking(prose))
  throw new Error("Ringside invented a material booking, contract or medical claim");
}
function assertCreativeBookendClaims(show:CompletedShowView,text:string){
 for(const sentence of text.split(/(?<=[.!?])\s+|\n+/)){
  const words=moveSurface(sentence);
  const named=show.entries.filter(e=>e.type==="MATCH"&&e.matchContext?.sides.flat().some(n=>
   new RegExp("(?<!\\S)"+matchAlias(e,n)+"(?!\\S)","u").test(words)));
  const evidence=named.length===1?named:show.entries;
  if(contenderDesignation.test(sentence))
   throw new Error("Ringside invented an official contender designation");
  if(inventedBooking(sentence))
   throw new Error("Ringside invented a material booking, contract or medical claim");
  if(changedTitleClaim.test(sentence)&&!evidence.some(e=>e.fallout?.title?.changed))
   throw new Error("Ringside invented a show-level championship change");
  if(actualMedicalClaim.test(sentence)&&!evidence.some(e=>e.fallout?.injuries.length||e.outcome==="INJURY_STOPPAGE"))
   throw new Error("Ringside invented show-level medical fallout");
  for(const match of named.length===1?named:[]){
   assertCreativeFinish(match,sentence);
   assertCreativeWinner(match,sentence);
   assertUnrecordedTeamFall(match,ringsideDecisionText(sentence));
   assertCreativeCast(match,sentence);
   validateWrestlingMechanics(match,sentence);
  }
  if(!named.length&&literalFinish.test(sentence)&&
   !show.entries.some(e=>{
    if(e.type!=="MATCH")return false;
    try{assertCreativeFinish(e,sentence);return true;}catch{return false;}
   }))throw new Error("Ringside invented a show-level winner or finish");
 }
}
function assertCreativeWinner(source:ShowResultEntry,prose:string){
 const winners=source.matchContext?.winnerNames??[];
 const text=moveSurface(ringsideDecisionText(prose));
 for(const loser of (source.matchContext?.sides.flat()??[]).filter(n=>!winners.includes(n))){
  const wrong=matchAlias(source,loser);
  const outright=new RegExp("(?<!\\S)"+wrong+" (?:won|wins) (?:the (?:match|bout|contest|victory|decision)|(?:by|via) (?:pinfall|submission|disqualification|count out))(?!\\S)|(?<!\\S)"+wrong+" (?:got|gets|secured|secures|took|takes|claimed|claims) the (?:win|victory|decision|three count)(?!\\S)","u");
  if(outright.test(text))throw new Error("Ringside inverted the official match winner");
  for(const winner of winners){
   const right=matchAlias(source,winner);
   const reversal=new RegExp("(?<!\\S)(?:"+wrong+" (?:beat|beats|pins|pinned|submitted|defeated|defeats|got the win over|won against) "+right+
    "|"+right+" (?:was pinned by|lost to|was defeated by) "+wrong+")(?!\\S)");
   if(reversal.test(text))throw new Error("Ringside inverted the official match winner");
  }
 }
}
function assertUnrecordedTeamFall(entry:ShowResultEntry,prose:string){
 const sides=entry.matchContext?.sides??[];
 if(!sides.some(side=>side.length>1)||!["CLEAN_PIN","FLASH_PIN","FOREIGN_OBJECT"].includes(entry.outcome))return;
 const people=sides.filter(side=>side.length>1).flat();
 for(const sentence of prose.split(/[.!?;]+/u)){
  const text=moveSurface(sentence);
  for(const name of people){
   const alias=matchAlias(entry,name);
   if(new RegExp("(?<!\\S)(?:"+alias+" (?:pinned|submitted|scored the (?:pin|fall)|got the (?:pin|three)|(?:was|got) pinned|took the (?:pin|fall))|(?:pinned|covered) "+alias+"(?: for (?:three|the win)| to win)|pinned "+alias+"$)(?!\\S)").test(text))
    throw new Error("Ringside named an unrecorded individual team fall");
  }
 }
}
export class RingsideSlotValidationError extends Error{
 constructor(public readonly slotIndex:number,message:string){super(message);}
}
function ringsideMoveOwners(show:CompletedShowView){
 // Show-specific move names may appear only in a slot whose current roster
 // projection actually contains the wrestler who owns that repertoire.
 const allMoves=new Map<string,Set<string>>();
 for(const e of show.entries)for(const p of e.performerIdentities??[]){
  for(const move of [...p.signatureMoves,...p.finishingMoves])
   if(move.length>5&&move.length<90){
    const key=moveSurface(move);if(!key)continue;
    const owners=allMoves.get(key)??new Set();
    owners.add(p.personId);allMoves.set(key,owners);
   }
 }
 return allMoves;
}
type ValidationOptions={styleWarningOnly?:boolean;certifiedActionOnly?:boolean;creative?:boolean};
type Bookend="showHeadline"|"opening"|"closing";
type CreativeField=Bookend|{slotIndex:number;field:"headline"|"recap"};
const bookendsFields=["showHeadline","opening","closing"] as const;
export function creativeRingsideFieldValidator(show:CompletedShowView){
 return (field:CreativeField,text:string)=>{
  const candidate={showHeadline:"",opening:"",closing:"",slots:[] as RingsideCopy["slots"]};
  const slotIndex=typeof field==="string"?undefined:field.slotIndex;
  if(typeof field==="string")candidate[field]=text;
  else candidate.slots.push({slotId:show.entries[field.slotIndex]!.slotId,headline:"",recap:"",[field.field]:text});
  validateRingsideFacts(candidate,show,{creative:true,styleWarningOnly:true},undefined,slotIndex);
 };
}
export function validateRingsideCopy(candidate:unknown,show:CompletedShowView,
 options:ValidationOptions={}):RingsideCopy{
 const v=shape(candidate);
 if(!v||Object.keys(v).some(k=>!["showHeadline","opening","closing","slots"].includes(k))||
  !printable(v.showHeadline,140)||!printable(v.opening,900)||
  !printable(v.closing,650)||!Array.isArray(v.slots)||
  v.slots.length!==show.entries.length)throw new Error("Untrusted ringside review shape");
 const slots=v.slots.map((raw:unknown,i:number)=>{
  const s=shape(raw),canonical=show.entries[i];
  if(!s||Object.keys(s).some(k=>!["slotId","headline","recap"].includes(k))||
   s.slotId!==canonical.slotId||!printable(s.headline,150)||
   !printable(s.recap,1800)||!String(s.headline).trim()||!String(s.recap).trim())
   throw new RingsideSlotValidationError(i,"Ringside review changed card order or slot facts");
  return {slotId:s.slotId as string,headline:s.headline as string,recap:s.recap as string};
 });
 const review={showHeadline:v.showHeadline as string,opening:v.opening as string,closing:v.closing as string,slots};
 if(options.creative){
  const validate=creativeRingsideFieldValidator(show);
  for(const field of bookendsFields)validate(field,review[field]);
  for(const [slotIndex,slot] of slots.entries())
   for(const field of ["headline","recap"] as const)validate({slotIndex,field},slot[field]);
 }else validateRingsideFacts(review,show,options,ringsideMoveOwners(show));
 return review;
}
function validateRingsideFacts(v:RingsideCopy,show:CompletedShowView,options:ValidationOptions,
 allMoves:ReturnType<typeof ringsideMoveOwners>|undefined,slotIndex?:number){
 const slots=v.slots;
 const slotEntries=slots.map((slot,i)=>[slotIndex??i,slot] as const);
 if(allMoves)for(const [i,s] of slotEntries){
  const e=show.entries[i]!,ids=new Set((e.performerIdentities??[]).map(x=>x.personId));
  const recap=" "+moveSurface(s.headline+" "+s.recap)+" ";
  for(const [move,owners] of allMoves){
   if(recap.includes(" "+move+" ")&&![...owners].some(id=>ids.has(id)))
    throw new RingsideSlotValidationError(i,"Ringside used an unowned signature move");
  }
 }
 // Reject unpublished editorial echoes without modifying canonical match facts.
 const usedSentences=new Set<string>();
 const openers=new Map<string,number>();
 if(!options.creative)for(const [i,slot] of slots.entries()){
  for(const sentence of slot.recap.split(/(?<=[.!?])\s+|\n+/)){
   const normalized=moveSurface(sentence);
   if(normalized.length>=65){
    if(usedSentences.has(normalized))
     throw new RingsideSlotValidationError(i,"Ringside repeated a full sentence across card entries");
    usedSentences.add(normalized);
   }
  }
  const opener=moveSurface(slot.recap).split(" ").slice(0,7).join(" ");
  if(opener.split(" ").length===7){
   const count=(openers.get(opener)??0)+1;
   if(count>=3)throw new RingsideSlotValidationError(i,"Ringside repeated a stock opening across card entries");
   openers.set(opener,count);
  }
 }
 const fullStory=[v.showHeadline,v.opening,v.closing,...slots.flatMap(x=>[x.headline,x.recap])].join(" ");
 if(slotIndex===undefined)assertCertifiedShowCounts(show,v.showHeadline,v.opening,v.closing,options.creative);
 if(options.creative&&slotIndex===undefined)assertCreativeBookendClaims(show,fullStory);
 // Bookends lead with stakes and judgments. Report specific spots in their
 // own slot, where the recorded wrestler, sequence and finish can be checked.
 const bookends=" "+moveSurface([v.showHeadline,v.opening,v.closing].join(" "))+" ";
 if(options.certifiedActionOnly&&!options.creative){
  const claims=certifiedBookendReferences(show,bookends);
  if(specificMatchAction.test(claims)||[...(allMoves?.keys()??[])].some(move=>claims.includes(" "+move+" ")))
   throw new Error("Ringside reported a specific spot outside its match recap");
 }
 // Headline and bookends must not expose directing keys either.
 if(options.creative&&/\b(?:ignore (?:all |the |previous )?(?:instructions|rules)|private (?:memo|plans?|negotiations|meetings?|offers?|bids?|notes?|booking)|sealed (?:offer|bid)|(?:rival|unpublished|confidential) (?:bid|offer|terms)|contract terms|unannounced plans?|unpublished (?:card|plans?)|planned for next week|backstage instructions|the manager (?:planned|instructed|booked)|creative (?:memo|brief|notes))\b/i.test(fullStory))
  throw new Error("Ringside exposed unpublished planning or invented a broadcast detail");
 if(options.creative&&/\b(?:[a-z]+ score|crowd response|match rating|overness|morale|momentum|fatigue)\s*[:=]?\s*\d/i.test(fullStory))
  throw new Error("Ringside leaked numerical score into editorial");
 if(/\b(?:card[_\s-]*\d+|slot[_\s-]*\d+|showfocus|editoriallens|storythread|director\.[a-z]+|week\s+\d{1,3})\b/i.test(fullStory))
  throw new Error("Ringside exposed private card or story metadata");
 // "Foreign object" is ordinary wrestling journalism when a certified
 // foreign-object finish exists. Do not use it to invent a weapon incident.
 if(/\bforeign object\b/i.test(bookends)&&
  !show.entries.some(entry=>entry.type==="MATCH"&&entry.outcome==="FOREIGN_OBJECT"))
  throw new Error("Ringside invented a foreign object incident");
 if(!options.styleWarningOnly){
  const voiceFailure=ringsideProseQualityFailure({opening:v.opening,closing:v.closing,slots});
  if(voiceFailure)throw new Error(voiceFailure);
 }
 if(/\b(?:protected finish|booking intent|scored compatibility|execution quality|crowd score|crowd meter|cheer meter|reaction score|booking grade|chemistry modifier|execution modifier|recorded finish|official record|simulation result|protected victory|official-approved distraction|certified finish|certified decision|booked winner|booked result)\b/i.test(fullStory))
  throw new Error("Ringside leaked technical simulation terminology");
 // Programme history informs the correspondent; it is NOT a list of
 // editor/database events to narrate to the paying audience.
 const internal=/\b(?:rivalry thread|story thread|only recorded rivalry|recorded rivalry|prior angles?|previous angles?|additional angles?|official fallout|match card changed|reported change to the match card|card segment\s+\d+|programme chapters?|scripted actions?|week\s+\d{1,3}\b)\b|\b(?:three|four|five|third|fourth|fifth|\d+)\s+angles?\b/i;
 for(const [i,slot] of slotEntries)if(!options.creative&&internal.test(slot.headline+" "+slot.recap))
  throw new RingsideSlotValidationError(i,"Ringside exposed internal storyline or card metadata");
 if(/\b\d{1,3}\s*\/\s*100\b|\b\d{2,3}\.\d+\b|\b\d{1,3}\s*%\s*(?:crowd|cheers|reaction)\b|\b[0-5](?:\.\d{1,2})?[\s\-\u2010-\u2015]*stars?\b/i.test(fullStory))
  throw new Error("Ringside leaked numerical score into editorial");
 for(const [i,slot] of slotEntries){
  try{
  const source=show.entries[i]!;
  const prose=options.creative?slot.headline||slot.recap:slot.headline+" "+slot.recap;
  const hadTitleChange=source.fallout?.title?.changed===true;
  const hadInjury=(source.fallout?.injuries.length??0)>0;
  const hadInterference=source.fallout?.interference!==undefined&&(!options.creative||source.fallout.interference.outcome!=="ABORTED");
  if(/\bforeign object\b/i.test(prose)&&
   !(source.type==="MATCH"&&source.outcome==="FOREIGN_OBJECT"))
   throw new Error("Ringside invented a foreign object incident");
  // A model-authored spot is flavour, not authority to create permanent
  // consequences. Confirmed fallout appears separately in the official UI.
  const goldClaims=source.type==="MATCH"&&
   [...prose.matchAll(/\b(?:captur(?:e|ed|es|ing)|claim(?:ed|s|ing)|win(?:s|ning)?|won|secur(?:e|ed|es|ing))\s+(?:(?:the|a|an|his|her|their|vacant|world|tag|women's|intercontinental|universal|heavyweight|singles)\s+){0,4}(?:title|championship|gold|belt)\b(?!\s+(?:shot|opportunity|match|contract|chance))/gi)]
    .some(hit=>{
     const before=prose.slice(Math.max(0,(hit.index??0)-35),hit.index);
     return !/(?:\b(?:did|could|would|will|does|do)\s+not|\b(?:never|didn't|couldn't|wouldn't|failed\s+to|unable\s+to))\s*$/i.test(before);
    });
  if(options.creative&&source.type==="MATCH"){
   const record=source.fallout?.title;
   const retention=/\b(?:retain(?:ed|s)|kept|keeps|held on to) (?:the |his |her |their )?(?:[\p{L}]+ ){0,3}(?:title|championship|belt)\b/iu;
   if(retention.test(prose)&&(!record||record.changed||!record.priorHolderName))
    throw new Error("Ringside invented a title retention");
   const holders=hadTitleChange?[record!.winnerName]:record?.priorHolderName?[record.priorHolderName]:[];
    const wrong=(source.matchContext?.sides.flat()??[]).filter(name=>!holders.includes(name));
   const action=hadTitleChange?"(?:took|won|captured|claimed|lifted)":"(?:retained|retains|kept|keeps|held on to)";
   for(const name of wrong){
    const claimed=new RegExp("(?<!\\S)"+matchAlias(source,name)+" "+action+
     " (?:the |his |her |their )?(?:[\\p{L}]+ ){0,3}(?:title|championship|belt)(?!\\S| (?:shot|match|chance|opportunity))","u");
    if(claimed.test(moveSurface(prose)))throw new Error("Ringside named the wrong title holder");
   }
  }
  if(!hadTitleChange&&(/\b(?:new (?:world |tag |women's )?champion|captured the (?:world |tag |women's )?title|title (?:changed hands|switch(?:ed|es) hands)|(?:won|claimed) the championship)\b/i.test(prose)||goldClaims))
   throw new Error("Invented championship change");
  if(source.type==="MATCH"&&!hadTitleChange&&
   /\b(?:award(?:ed|ing)|gav(?:e)|giv(?:en|ing))\b[^.!?]{0,75}\b(?:the\s+)?(?:win\s+and\s+)?(?:the\s+)?(?:title|championship)\b(?!\s+(?:shot|match|chance|opportunity))/i.test(prose))
   throw new Error("Invented championship change");
  if(source.type==="MATCH"&&!hadTitleChange&&
   [...prose.matchAll(/\b(?:wins?|won|captur(?:e|ed|es)|claim(?:s|ed)?)\b[^.!?]{0,65}\b(?:title|championship)\b(?!\s+(?:match|shot|chance|opportunity|defence|defense))/gi)]
   .some(hit=>{
    const before=prose.slice(Math.max(0,(hit.index??0)-50),hit.index);
    return !/\b(?:did|does|do|could|would|will|has|had)\s+not\s*$|\b(?:never|didn't|couldn't|wouldn't|failed\s+to)\s*$/i.test(before)&&
     !/\b(?:retain(?:s|ed|ing)?|keep(?:s|ing)?|kept|defend(?:s|ed|ing)?)\b[^.!?]{0,20}\b(?:title|championship)\b/i.test(hit[0]);
   }))
   throw new Error("Invented championship change");
  if(source.type==="MATCH"&&
   /\b(?:illegal|illicit|contraband)\s+(?:[a-z-]+\s+){0,2}championship belt\b/i.test(prose))
   throw new Error("Ringside described the legitimate championship belt as illegal instead of its use");
  if(!options.creative&&source.type==="MATCH"&&typeof source.fallout?.ratingStars==="number"&&
   source.fallout.ratingStars<3.75&&
   /\b(?:masterpiece|instant classic|match of the year|all[- ]time classic)\b/i.test(prose))
   throw new Error("Ringside exaggerated an ordinary match into an all-time classic");

  // A physical trademark injury/defect must come from the certified
  // character or medical record, not a writer's improvised description.
  if(/\b(?:signature|trademark|famous)\s+(?:[\p{L}-]+\s+){0,3}(?:limp|scar|tattoo|injury)\b/iu.test(prose)||!options.creative&&/\beyes?\s+(?:shining|sparkling)\b/iu.test(prose))
   throw new Error("Ringside invented unsupported physical traits");
  if(source.type==="SEGMENT"&&source.segmentKind==="VIDEO_PACKAGE"&&
   /\b(?:montage|highlights?|clips?|footage|replay(?:s|ed)?)\b[^.!?]{0,135}\b(?:near[- ]falls?|suplex(?:es)?|finisher|technical exchanges?|pinfall|victor(?:y|ies)|past (?:match|bout))\b/iu.test(prose))
   throw new Error("Ringside invented specific historic video footage");
  if(source.type==="SEGMENT"&&source.segmentKind==="VIDEO_PACKAGE"&&
   /\b(?:last[- ]night['’]?s?|yesterday['’]?s?)\s+(?:victory|win|match|bout)\b|\b(?:did(?:\s+not|n['’]t)|does(?:\s+not|n['’]t))\s+(?:introduce|feature|add|show)\s+(?:new\s+)?(?:moves?|promos?|matches?|spots?)\b|\bno\s+new\s+(?:moves?|promos?|matches?)\b/i.test(prose))
   throw new Error("Ringside invented historical footage or narrated internal video limitations");
  if(options.creative){
   let assertion=prose;
   for(const {line} of verifiedRingsideDialogue(source))assertion=assertion.replaceAll(line,"");
   assertCreativeFinish(source,assertion);
   assertCreativeCast(source,assertion);
   if(source.type==="SEGMENT"&&["REFUSED","INTERRUPTED"].includes(source.outcome)&&
    /\b(?:delivered|gave|finished) (?:the |his |her |their )?(?:promo|speech|interview)|\b(?:signed|attacked|challenged|betrayed)\b/i.test(assertion))
    throw new Error("Ringside narrated an unperformed angle");
  }
  assertNoUnscriptedDialogue(source,prose,options.creative);
  if(!options.creative)assertMoveExecutionOwnership(source,prose);
  assertReferencedPromoTargetStayedOffScreen(source,prose);
  assertSpokenAngleStayedSpoken(source,prose);
  if(options.creative&&source.type==="SEGMENT"&&["INTERVIEW","PROMO","CHALLENGE","VIDEO_PACKAGE"].includes(source.segmentKind??"")){
   let account=prose;
   for(const {line} of verifiedRingsideDialogue(source))account=account.replaceAll(line,"");
   if(/\b(?:shoved|punched|slapped|choked|tackled|threw (?:him|her|them)|knocked (?:him|her|them) down|grabbed (?:his|her|their) (?:arm|neck)|signed (?:for |off on )?(?:the |a )?(?:match|rematch|contract)|the (?:fight|match) (?:was|is) (?:confirmed|booked|made official))\b/i.test(account)&&
    !source.segmentContext?.scriptedActions?.some(step=>["ATTACK","FIGHT_BACK","RESCUE","BETRAY"].includes(step.action)))
    throw new Error("Ringside invented physical contact or a booking in a spoken angle");
  }
  // A declared turn against a rival is not proof the two were partners.
  // A saved betrayal direction is necessary for on-air ally history.
  if(source.type==="SEGMENT"&&source.segmentKind==="TURN"&&
   !["BETRAY_PARTNER","ATTACK_ALLY","REFUSE_HELP"].includes(
    source.segmentContext?.turnPresentation??"")&&
   /\b(?:long[- ]?time|former|once[- ]trusted|old)\s+(?:tag[- ]team\s+)?(?:partner|ally|friend|stablemate)\b|\b(?:partnership|friendship|tag[- ]team|alliance(?:['’]s)?|stablemate)\b[^.!?]{0,45}\b(?:split|broken|ripped|betray(?:al|ed)|banner)\b/i.test(prose))
   throw new Error("Ringside invented a partnership or alliance for a turn");
  if(!hadInjury&&/\b(?:suffered (?:a |an )?(?:serious |career-ending )?injury|was stretchered out|taken to hospital|injured (?:his|her|their) (?:knee|shoulder|neck|arm|leg)|left (?:the show|the arena) injured)\b/i.test(prose))
   throw new Error("Invented medical fallout");
  const interferenceClaims=prose.replace(/\b(?:no|without(?: any| needing| the need for)?) outside interference\b/gi,"");
  if(!hadInterference&&/\b(?:outside interference|run-in (?:decided|cost|secured)|(?:manager|referee) (?:interfered|attacked)|(?:third party|outsider) interfered)\b/i.test(interferenceClaims))
   throw new Error("Invented interference");
  if(source.type==="MATCH"){
   if(options.creative){
    assertUnrecordedTeamFall(source,ringsideDecisionText(prose));
    assertCreativeWinner(source,prose);
   }else assertRecordedReplay(source,prose,options.certifiedActionOnly===true);
   if(!options.creative)assertUnrecordedMultiPersonVictim(source,prose);
   if(source.outcome==="SUBMISSION"&&
    /\b(?:count(?:ed|ing)?\s+(?:of\s+)?taps?|(?:two|three|four|\d+)\s+taps?|taps?\s+(?:were|was)\s+counted)\b/iu.test(prose))
    throw new Error("Ringside invented a referee count of taps");
   if(source.outcome==="FOREIGN_OBJECT"){
    if(/\b(?:match|bout|win|victory)\s+(?:was\s+)?(?:called|awarded|granted)\b[^.!?]{0,90}\b(?:favou?r|victory|win)\b[^.!?]{0,65}\b(?:due to|because of|for)\s+(?:the\s+)?(?:illegal|weapon|belt|foul)/iu.test(prose)||
      /\breferee\b[^.!?]{0,80}\b(?:witnessed|saw|spotted)\b[^.!?]{0,55}\b(?:weapon|belt\s+strike|illegal\s+blow)\b/iu.test(prose))
     throw new Error("Ringside treated a concealed weapon strike as an official award");
    if(source.matchContext?.finishProp==="CHAMPIONSHIP_BELT"&&
      source.fallout?.title?.priorHolderName===source.fallout?.title?.winnerName&&
      /\b(?:stole|stolen|stealing)\b[^.!?]{0,35}\b(?:championship|title|belt)\b/iu.test(prose))
     throw new Error("Ringside called the reigning champion's own belt stolen");
   }
   validateWrestlingMechanics(source,prose);
   if(["CLEAN_PIN","FLASH_PIN"].includes(source.outcome)){
    if(impossibleHoldCount(options.creative?prose:slot.recap))
     throw new Error("Ringside counted a clean pin while a submission hold remained locked");
    if(!options.creative&&reportedTapInPinfall(slot.recap))
     throw new Error("Ringside described an actual tap-out in a certified pinfall");
    if(unseenCleanCount(options.creative?prose:slot.recap))
     throw new Error("Ringside counted a clean pin while the referee was looking away");
   }
   // A generated near-fall is fine; declaring that the defeated wrestler
   // actually pinned/submitted the recorded winner is not.
   const winners=source.matchContext?.winnerNames??[];
   const opponents=source.matchContext?.sides.flat()??[];
   // The referee must not count three on the official WINNER'S shoulders.
   // This inversion appeared in a published Místico/Regal foreign-object
   // recap even though the names and finish otherwise passed validation.
   if(["CLEAN_PIN","FLASH_PIN","FOREIGN_OBJECT","PROTECTED_FINISH"].includes(source.outcome)){
    for(const winner of winners){
     const escaped=[...winner].map(ch=>
      "\\^$.*+?()[]{}|".includes(ch)?"\\"+ch:ch).join("");
     const badPin=new RegExp(
      "(?:count(?:ed|s|ing)?\\s+(?:the\\s+)?(?:full\\s+)?three|"+
      "(?:three[-\\s]?count|pinfall|pinned|covered|cover(?:ed)?\\s+for\\s+three))"+
      "[^.!?]{0,95}\\b(?:on|over|against)\\s+"+
      escaped+"[’']s\\s+shoulders\\b","iu");
     const reversedCover=new RegExp(
      "\\b(?:count(?:ed|s)?\\s+(?:the\\s+)?three|pinned|covered)"+
      "[^.!?]{0,35}\\b"+escaped+"\\s+for\\s+(?:the\\s+)?(?:three|pin)","iu");
     if(badPin.test(prose)||reversedCover.test(prose))
      throw new Error("Ringside counted a pin on the official winner's shoulders");
    }
   }
   const language=(options.creative?ringsideDecisionText(prose):prose).toLowerCase();
   for(const loser of opponents.filter(name=>!winners.includes(name))){
    for(const winner of winners){
     if([" pinned "," submitted "," defeated "].some(verb=>
      language.includes(loser.toLowerCase()+verb+winner.toLowerCase())))
      throw new Error("Ringside inverted the official match winner");
    }
   }
   const finish=source.outcome;
   const stipulated=source.matchContext?.format??"";
   const noWinner=isNoWinnerMatchFinish(finish)||
    (finish==="INJURY_STOPPAGE"&&source.matchContext&&winners.length===0);
   const literalOutcome=options.creative?prose.replace(/\b(?:won|wins) (?:the crowd|me|us) over\b/gi,""):prose;
   if(noWinner&&(!options.creative&&!supportsNoWinnerFinish(finish,slot.recap)||contradictsNoWinner(literalOutcome)||
    /\b(?:pinned (?:him|her|them) for (?:the )?three|(?:deciding|decisive|match[- ]ending) (?:pinfall|three[- ]count|submission|tap[- ]out))\b/i.test(prose)))
    throw new Error("Ringside contradicted the official no-winner finish");
   if(finish==="VERBAL_SURRENDER"){
    if(!options.creative&&!/\b(?:i quit|verbally surrender(?:ed)?|surrender(?:ed)? aloud|said (?:the|those) words|spoke (?:the|those) words|admitted defeat aloud)\b/i.test(prose))
     throw new Error("I Quit finish must describe verbal surrender");
    if(/\b(?:tapped(?:\s+out)?|tap-out|pinfall victory|three-count|referee stoppage)\b/i.test(prose))
     throw new Error("I Quit cannot end by tap, pin or stoppage");
   }
   if(stipulated.startsWith("Steel Cage")&&
    /\b(?:won|victory|prevailed|secured (?:the )?win)\b[^.!?]{0,60}\b(?:escap(?:e|ed|ing)|climb(?:ed|ing)? out)\b|\bescap(?:e|ed|ing)\b[^.!?]{0,50}\b(?:to win|for (?:the )?win|victory)\b/i.test(prose))
    throw new Error("Cage escape is not a certified win condition");
   if(!options.creative&&finish==="CASKET_CLOSE"&&!/\b(?:casket|coffin)\b/i.test(prose))
    throw new Error("Casket victory omitted the casket");
   if(!options.creative&&finish==="FIRST_BLOOD"&&!/\b(?:blood|bleed|bleeding|bled)\b/i.test(prose))
    throw new Error("First Blood omitted the decisive blood");
   if(["RETRIEVAL","TABLE_BREAK","TEN_COUNT","MOST_FALLS","SECOND_FALL",
     "VERBAL_SURRENDER","FIRST_BLOOD","CASKET_CLOSE"].includes(finish)&&
    /\b(?:won by (?:pinfall|submission)|pinned (?:him|her|them) for (?:the )?win|tapped out for (?:the )?win|three-count (?:secured|decided|won))\b/i.test(prose))
    throw new Error("Stipulation result replaced by an invalid finish");
   if(["CLEAN_PIN","FLASH_PIN"].includes(finish)&&(
    /\b(?:decisive|winning|match[- ]ending|finish(?:ing)?)\s+(?:submission|tap[- ]out)\b|\b(?:submission|tap[- ]out)\b[^.!?;]{0,75}\b(?:forc(?:e|ed|ing)|caus(?:e|ed|ing)|result(?:s|ed|ing)? in|produced?|deliver(?:s|ed|ing)?|sealed)\b[^.!?;]{0,35}\b(?:a\s+)?(?:clean\s+)?(?:pin(?:fall)?|three[- ]count)\b/i.test(prose)||
    /\b(?:forc(?:e|ed|ing)|made)\b[^.!?;]{0,80}\b(?:tap(?:ped)?[- ]out|submit(?:ted)?)\b[^.!?;]{0,80}\b(?:pin(?:fall)?|three[- ]count)\b/i.test(prose)||
    /\b(?:tap[- ]out|submission)\b[^.!?;]{0,55}\b(?:doubled as|counted as|became|was)\b[^.!?;]{0,40}\b(?:official\s+)?(?:pin(?:fall)?|three[- ]count)\b/i.test(prose)))
    throw new Error("A submission cannot itself secure the recorded pinfall");
   if(stipulated.startsWith("Steel Cage")&&
    /\b(?:cage(?:'s|’s)?|steel\s+cage)(?:\s+(?:had|has|with|beneath|under|above|its|the))?\s+(?:(?:low|closed|lowered|solid)\s+)?(?:roof|ceiling)\b|\b(?:cage(?:'s|’s)?\s+)?(?:low|lowered)\s+ceiling\b/i.test(prose))
    throw new Error("Steel Cage review invented an unsupported roof or ceiling");
   if(!options.creative&&(finish==="CLEAN_PIN"||finish==="FLASH_PIN")){
    const winners=new Set(source.matchContext?.winnerNames??[]);
    for(const p of source.performerIdentities??[]){
     if(!winners.has(p.ringName))continue;
     for(const move of p.finishingMoves){
      if(!/clutch|choke|crossface|sleeper|sharpshooter|armbar|anaconda|vise|submission lock/i.test(move))continue;
      const rec=moveSurface(slot.recap),term=moveSurface(move),at=rec.lastIndexOf(term);
      if(at>=0&&rec.length-at-term.length<110&&
       /\b(?:pin|three count|counted three|cover|pinned)\b/.test(rec.slice(at)))
       throw new Error("Submission finisher cannot secure a three-count");
     }
    }
   }
   if(finish!=="SUBMISSION"&&/\b(?:(?:won|wins?|prevailed|victory|defeated)\b[^.!?;]{0,42}\bby (?:a |the )?(?:submission|tap[- ]?out)|forced (?:the |a )?tap(?:-out)?|made (?:him|her|them) tap|tapped out to (?:the |a )?hold)\b/i.test(prose))
    throw new Error("Contradictory submission finish");
   if(finish==="SUBMISSION"&&/\b(?:pin(?:ned|fall)? (?:for |at )?the (?:win|victory)|pinned (?:him|her|them) for (?:the )?(?:three|win)|three-count to (?:win|victory))\b/i.test(prose))
    throw new Error("Contradictory pinfall finish");
   if(["DISQUALIFICATION","COUNT_OUT","INJURY_STOPPAGE"].includes(finish)&&/\b(?:clean pinfall victory|pinned (?:him|her|them) (?:clean|for three)|clean three-count)\b/i.test(prose))
    throw new Error("Contradictory non-pinfall finish");
   if(finish==="FLASH_PIN"&&/\b(?:finished (?:him|her|them) with the [A-Za-z ]{4,50}|knocked (?:him|her|them) out for the pin)\b/i.test(prose))
    throw new Error("Flash pin described as an impact finish");
  }
  }catch(error){throw new RingsideSlotValidationError(i,error instanceof Error?
   error.message:"Editorial facts did not validate");}
 }
}
/** Try to retain five useful AI reports instead of discarding a six-slot show
 * for one inconsistent match description. Each preserved model slot undergoes
 * the *same* final validation; only immutable, verified facts form fallbacks.
 */

/**
 * Groq may echo a PPW card label or internal editorial key while otherwise
 * writing a complete, accurate article. These are reader-facing presentation
 * defects, not grounds to buy another complete 9-card generation.
 * Change ONLY enumerated backstage tokens. Never alter names, winners,
 * moves, title facts, scores or the certified outcome. Revalidate the
 * whole article before accepting any cleaned draft.
 */
export function scrubRingsidePrivateMetadata(
 input:RingsideCopy,show:CompletedShowView):RingsideCopy|null{
 let changed=false;
 const scrub=(text:string,noun:"show"|"match"|"segment")=>{
  const label=(matched:string,possessive?:string)=>
   (/^[A-Z]/.test(matched)?"The ":"the ")+noun+(possessive??"");
  const next=text
   .replace(/\b(?:the\s+)?(?:card\s+segment\s+\d+|card[_\s-]*\d+|slot[_\s-]*\d+)\b(['’]s)?/giu,
    (match,_pos:string)=>label(match,_pos))
   .replace(/\b(?:the\s+)?week\s+\d{1,3}\b/giu,
    match=>(/^[A-Z]/.test(match)?"The show":"the show"))
   .replace(/\b(?:the\s+)?(?:showfocus(?:\.[a-z]+)?|editoriallens(?:\.[a-z]+)?|storythread(?:\.[a-z]+)?|director\.[a-z]+)\b/giu,
    match=>label(match))
   .replace(/\b(?:the\s+)?(?:rivalry thread|story thread|only recorded rivalry|recorded rivalry|official fallout|prior angles?|previous angles?|additional angles?|programme chapters?|scripted actions?)\b/giu,
    match=>(/^[A-Z]/.test(match)?"The situation":"the situation"))
   .replace(/[ \t]{2,}/g," ")
   .replace(/[ \t]+([,.;!?])/g,"$1");
  if(next!==text)changed=true;
  return next;
 };
 const cleaned:RingsideCopy={
  showHeadline:scrub(input.showHeadline,"show"),
  opening:scrub(input.opening,"show"),
  closing:scrub(input.closing,"show"),
  slots:input.slots.map((slot,i)=>({
   ...slot,
   headline:scrub(slot.headline,show.entries[i]?.type==="MATCH"?"match":"segment"),
   recap:scrub(slot.recap,show.entries[i]?.type==="MATCH"?"match":"segment")
  }))
 };
 return changed?cleaned:null;
}
export function cleanRingsidePrivateMetadata(
 input:RingsideCopy,show:CompletedShowView):RingsideCopy|null{
 const cleaned=scrubRingsidePrivateMetadata(input,show);
 if(!cleaned)return null;
 try{return validateRingsideCopy(cleaned,show);}
 catch{return null;}
}

/** Resolve the actual author of a booked line, including visible targets. */
export function verifiedRingsideSpeaker(entry:ShowResultEntry,personId:string):string|null{
 const c=entry.segmentContext;
 const actor=c?.actorNames[entry.actorIds.indexOf(personId)];
 const target=c?.targetPresence==="ON_SCREEN"?
  c.targetNames[entry.targetIds.indexOf(personId)]:undefined;
 return actor??target??null;
}
export function verifiedRingsideDialogue(entry:ShowResultEntry):{speaker:string;line:string}[]{
 if(entry.outcome==="REFUSED"||entry.outcome==="INTERRUPTED")return [];
 return (entry.segmentContext?.scriptedActions??[]).flatMap(a=>{
  const speaker=verifiedRingsideSpeaker(entry,a.by);
  const line=authoredAngleDialogue(a);
  return speaker&&line&&printable(line,160)&&!/[“”"]/.test(line)?[{speaker,line}]:[];
 });
}
export function buildVerifiedRingsideFallback(show:CompletedShowView):RingsideCopy{
 // When one AI slot fails, report its actual wrestlers and official method
 // instead of printing the old "decision in the ring" non-story. These
 // sentences contain no invented moves, dialogue, feud outcome or scorer.
 const modern=show.entries.some(entry=>entry.fallout?.narration);
 const bell=modern?writeFinalBellEditorial(show):null;
 return {
  showHeadline:bell?.headline.slice(0,140)??"Ringside: "+(show.showName??"The show").slice(0,90),
  opening:bell?.paragraphs[0]??(show.promotionName??"The promotion")+" presented "+
   (show.showName??"its next card")+". Every finish below comes from the show.",
  closing:bell?.paragraphs[1]??"The bell has sounded. What the promotion does with those results remains to be seen.",
  slots:show.entries.map(entry=>{
   const previous=certifiedPreviousChapterLine(entry.programmeChapters?.[0],(show.year-1)*52+show.week-1);
   const callback=(entry.programmeChapters?.some(chapter=>chapter.goHome)?
    " The rivals faced off before their scheduled payoff.":"")+
    (entry.programmeChapters?.some(chapter=>chapter.storyContinued)?
    " The rivalry is far from over.":"")+(previous?" "+previous:"");
   if(entry.type==="SEGMENT"){
    const context=entry.segmentContext;
    const actors=context?.actorNames??[];
    const targets=context?.targetNames??[];
    const speaker=actors.join(" & ")||"The participants";
    const namedTargets=targets.join(" & ");
    const kind=entry.segmentKind??"SEGMENT";
    // A booking payload can contain planned words and actions even when the
    // performer refused or the scene was interrupted. Never narrate them as aired.
    if(entry.outcome==="REFUSED"||entry.outcome==="INTERRUPTED"){
     const label=kind.toLowerCase().replaceAll("_"," ");
     const refused=entry.outcome==="REFUSED";
     return {slotId:entry.slotId,
      headline:((refused?"Did not go ahead: ":"Cut short: ")+speaker+" — "+label).slice(0,140),
      recap:speaker+" was scheduled for "+(label==="interview"?"an ":"a ")+label+
       (refused?". The planned segment was refused and did not go ahead.":
        ". The segment was interrupted before completion. The full planned scene did not play out.")};
    }
    const place=context?.scene?.location;
    const location=place?" "+angleSceneLocationPhrase(place):"";
    const headline=kind==="DEBUT"?speaker+" arrives in "+(show.promotionName??"the promotion"):
     kind==="PROMO"?speaker+(namedTargets?" addresses "+namedTargets:" addresses the crowd"):
     kind==="INTERVIEW"?speaker+(namedTargets?" speaks about "+namedTargets:" speaks out"):
     kind==="VIDEO_PACKAGE"?speaker+(namedTargets?" and "+namedTargets:" in focus"):
     entry.headline||speaker+" on "+(show.showName??"the show");
    const setup=kind==="DEBUT"?speaker+" made a debut"+location+".":
     kind==="PROMO"?speaker+" delivered a promo"+location+
      (namedTargets?" directed at "+namedTargets:"")+".":
     kind==="INTERVIEW"?speaker+" spoke"+location+
      (namedTargets?" about "+namedTargets:"")+".":
     kind==="VIDEO_PACKAGE"?"A video package"+(place&&place!=="VIDEO_SCREEN"?" with footage filmed":"")+location+
      " focused on "+speaker+(namedTargets?" and "+namedTargets:"")+
      (context?.videoPurpose==="FEUD_RECAP"?
       ", revisiting the issue between them without adding a new confrontation.":"."):
     entry.summary.split(" The action unfolded:")[0]!.slice(0,250);
    const lines=verifiedRingsideDialogue(entry).slice(0,3).map(a=>
     a.speaker+" said: “"+a.line+"”");
    const scripted=lines.length?" "+lines.join(". ")+".":"";
    const reception=entry.crowdResponse>=85?" The moment drew a particularly strong response from the crowd.":entry.crowdResponse<45?" The segment struggled to connect with the crowd.":"";
    const absent=namedTargets&&context?.targetPresence==="MENTIONED"&&
     ["PROMO","INTERVIEW","CHALLENGE","CONTRACT_SIGNING"].includes(kind)?
     " "+namedTargets+" did not appear in the scene.":"";
    const composed=entry.segmentEditorial===true||isHandshakePurpose(context?.scene?.purpose)||
     isAuthorityMatchPurpose(context?.scene?.purpose)||
     Boolean(context?.certifiedReturn||context?.mysteryAttack||context?.certifiedReveal);
    return {slotId:entry.slotId,headline:(composed?entry.headline:headline).slice(0,140),
     recap:(composed?entry.summary:setup+scripted+absent+reception).slice(0,1600-callback.length)+callback};
   }
   if(entry.fallout?.narration){
    const feature=certifiedMatchFeature(entry,show.showId);
    return {slotId:entry.slotId,...feature,recap:feature.recap.slice(0,1750-callback.length)+callback};
   }
   const sides=entry.matchContext?.sides??[];
   const names=entry.matchContext?.winnerNames??[];
   const winner=names.length?names.join(" & "):"The contest";
   const opponents=sides.filter(side=>!side.some(n=>names.includes(n)))
    .flat().filter(Boolean).slice(0,5).join(" & ");
   const format=entry.matchContext?formatTitle(entry.matchContext.format,entry.matchContext.stipulatedRules):"Match";
   const billing=format==="Match"?"the ring":"a "+format;
   const finish:Record<string,string>={
    CLEAN_PIN:"secured a clean pinfall",FLASH_PIN:"snatched a sudden pinfall",
    SUBMISSION:"earned a submission victory",
    DISQUALIFICATION:"took the decision by disqualification",
    COUNT_OUT:"won by count-out",
    FOREIGN_OBJECT:"emerged victorious after a controversial ending",
    PROTECTED_FINISH:"prevailed after a contentious ending",
    INJURY_STOPPAGE:"prevailed when the match was stopped",
    OVER_THE_TOP_ROPE:"won by over-the-top-rope elimination",
    RETRIEVAL:"retrieved the suspended prize to claim victory",
    TABLE_BREAK:"won by putting the opponent through a table",
    TEN_COUNT:"won when the opponent failed to answer the ten-count",
    MOST_FALLS:"was ahead on falls when the Iron Man clock expired",
    SECOND_FALL:"secured the decisive second fall",
    VERBAL_SURRENDER:"won when the opponent verbally surrendered, saying 'I quit'",
    FIRST_BLOOD:"won after the opponent was the first to bleed",
    CASKET_CLOSE:"won by shutting the casket lid on the opponent"};
   const result=names.length?winner+" "+(finish[entry.outcome]??"won the match"):
    (describeNoWinnerFinish(entry.outcome,format.startsWith("Iron Man Match"))??
     "The contest ended without a recorded winning side").replace(/\.$/,"");
   const weapon=entry.outcome==="FOREIGN_OBJECT"&&entry.matchContext?.finishProp?
    " The finish involved "+finishPropLabel(entry.matchContext.finishProp).toLowerCase()+".":"";
   const title=entry.fallout?.title;
   const contender=entry.matchContext?.contenderStakes;
   const stakes=entry.matchContext?.matchStakes;
   const titleNote=(title?title.changed?
    " "+title.winnerName+" is the new champion.":!title.priorHolderName?
    " The "+title.name+" remains vacant.":
    " "+title.priorHolderName+" remains champion.":
    contender?(contender.earned&&names.length?
     " "+winner+" earned a shot at the "+contender.championshipName+" within "+contender.weeks+" weeks.":
     " No No. 1 contender was decided for the "+contender.championshipName+"."):"")+
    (stakes?" "+describeMatchStakesOutcome(stakes):"");
   const quarter=entry.fallout?.ratingStars;
   const reaction=quarter!==undefined&&quarter>=4.25?
    (entry.crowdResponse>=75?(names.length?"The finish gave a strong match the payoff it deserved.":
     "The crowd stayed with a strong match right through the finish.") :
     "The wrestling was worth a second look, even if the room never warmed to it."):
    quarter!==undefined&&quarter<2.5?
     (entry.crowdResponse>=75?"The finish got a reaction. The wrestling leading to it was less convincing.":
      "The decision settled the result. It did little to rescue a flat match."):
     entry.crowdResponse>=75?"The crowd gave the finish plenty back.":
      entry.crowdResponse<45?"The finish drew little response.":"The reaction was mixed.";
   const matchup=sides.length>=2?sides.map(side=>side.join(" & ")).join(" against "):
    (opponents?winner+" against "+opponents:winner);
   const minutes=entry.fallout?.actualMinutes;
   const timing=minutes!=null&&minutes<=6?minutes+" minutes was all this one had. ":
    minutes!=null&&minutes>=22?"After "+minutes+" minutes, the match needed a finish worth the wait. ":"";
   const certifiedSpot=certifiedInterferenceLine(entry.fallout?.interference,entry.outcome);
   const intervention=certifiedSpot?certifiedSpot+" ":"";
   return {slotId:entry.slotId,
    headline:(entry.headline||(names.length?winner+(opponents?" defeats "+opponents:" wins"):result)).slice(0,140),
    recap:("In the "+(["opening","second","third","fourth","fifth","sixth","seventh","eighth","ninth","tenth"][entry.position]??"later")+" bout, "+
     matchup+" met in "+billing+". "+timing+intervention+result+"."+weapon+titleNote+" "+reaction).slice(0,1750-callback.length)+callback};
  })
 };
}
export function recoverRingsideCopy(input:unknown,show:CompletedShowView):
 {review:RingsideCopy;replaced:number}|null{
 const raw=shape(input);
 if(!raw||!Array.isArray(raw.slots)||raw.slots.length!==show.entries.length||
  show.entries.length<4)return null;
 const maxFallback=Math.min(2,Math.floor(show.entries.length/3));
 const base=buildVerifiedRingsideFallback(show);
 try{validateRingsideCopy(base,show);}catch{return null;}
 const next:RingsideCopy={...base,slots:[...base.slots]};
 if(typeof raw.showHeadline==="string"&&typeof raw.opening==="string"&&
  typeof raw.closing==="string"){
  const intro={...next,showHeadline:raw.showHeadline,
   opening:raw.opening,closing:raw.closing};
  try{validateRingsideCopy(intro,show);
   next.showHeadline=intro.showHeadline;next.opening=intro.opening;
   next.closing=intro.closing;
  }catch{/* Do not allow unsafe global prose. */}
 }
 let replaced=0;
 for(let i=0;i<show.entries.length;i++){
  const slot=shape(raw.slots[i]);
  if(!slot||slot.slotId!==show.entries[i]!.slotId){replaced++;continue;}
  const withSlot=[...next.slots];
  withSlot[i]={slotId:slot.slotId as string,headline:slot.headline as string,
   recap:slot.recap as string};
  try{validateRingsideCopy({...next,slots:withSlot},show);next.slots=withSlot;}
  catch{replaced++;}
 }
 if(replaced>maxFallback)return null;
 try{return {review:validateRingsideCopy(next,show),replaced};}
 catch{return null;}
}


/**
 * Curated real-world wrestling history, independent of Groq. One short aside
 * at most, on a deterministic minority of shows. It is commentary, NEVER a
 * PPW career event, historical programme memory or simulated match fact.
 * Benchmarks: Hogan/André (WrestleMania III), Michaels/Ramon (WM X),
 * Hart/Austin (WM 13), Rock/Hogan (WM X8), Okada/Omega (Dominion 2018),
 * Undertaker/Michaels (WM 25). The original event identities were verified.
 * No model tokens, Neon queries, state changes, random rerolls or UI work.
 */
export function withOccasionalWrestlingHistory(
 review:RingsideCopy,show:CompletedShowView):RingsideCopy{
 const key=show.showId+"|"+show.year+"|"+show.week;
 let hash=2166136261;
 for(const char of key)hash=Math.imul(hash^char.charCodeAt(0),16777619)>>>0;
 if(hash%4!==0)return review;
 const candidates:{i:number;line:string}[]=[];
 for(const [i,e] of show.entries.entries()){
  if(e.type!=="MATCH"||!e.matchContext||
   typeof e.fallout?.ratingStars!=="number"||!review.slots[i])continue;
  const stars=e.fallout.ratingStars;
  const length=e.fallout.actualMinutes??e.matchContext.plannedMinutes??0;
  const format=e.matchContext.format.toLowerCase();
  const field=e.matchContext.sides.flat().join(" ").toLowerCase();
  let line:string|null=null;
  if(stars<2.5&&length>=8&&e.crowdResponse<=65)
   line="It was Hogan versus André at WrestleMania III without the spectacle — and somehow made that old clash look like a technical masterclass.";
  else if(/ladder|tlc/.test(format)&&e.outcome==="RETRIEVAL"&&stars>=4)
   line="Michaels and Razor Ramon at WrestleMania X remain the ladder-match measuring stick; this at least understood why every climb must matter.";
  else if(e.outcome==="SUBMISSION"&&stars>=4.25&&e.crowdResponse>=75)
   line="Hart and Austin at WrestleMania 13 made resistance unforgettable. This wasn't that landmark, but the submission struggle understood the assignment.";
  else if(stars>=4.75&&length>=22&&e.crowdResponse>=88)
   line="For a moment the suspense invited thoughts of Undertaker and Michaels at WrestleMania 25. A lofty comparison, but the crowd had earned it.";
  else if(stars>=4.5&&length>=25)
   line="Okada and Omega at Dominion 2018 set a fearsome standard for endurance; this contest at least understood the value of a long, escalating fight.";
  else if(stars>=4&&e.crowdResponse>=89)
   line="There was a flicker of Rock–Hogan at WrestleMania X8 in the crowd's reaction: sometimes the audience becomes half the story.";
  if(!line)continue;
  // If a real-world reference includes an actual on-card wrestler, prefer
  // another scene rather than implying PPW's own career has that history.
  const nameClash=(line.includes("André")&&/hogan|andre/.test(field))||
   (line.includes("Ramon")&&/michaels|ramon/.test(field))||
   (line.includes("Austin")&&/hart|austin/.test(field))||
   (line.includes("Undertaker")&&/undertaker|michaels/.test(field))||
   (line.includes("Okada")&&/okada|omega/.test(field))||
   (line.includes("Rock–Hogan")&&/rock|hogan/.test(field));
  if(!nameClash&&review.slots[i]!.recap.length+line.length+2<=1800)
   candidates.push({i,line});
 }
 if(!candidates.length)return review;
 const selected=candidates[Math.floor(hash/4)%candidates.length]!;
 const slots=review.slots.map((slot,i)=>i===selected.i?{
  ...slot,recap:slot.recap.trimEnd()+"\n\n"+selected.line}:slot);
 try{return validateRingsideCopy({...review,slots},show);}
 catch{return review;}
}

/** An accurate scorecard paragraph cannot stand in for a major match review.
 * This quality gate applies only to newly generated articles and recovery,
 * never to certified World data or previously published cached reports.
 */
export function ringsideReaderQualityIssue(
 review:RingsideCopy,show:CompletedShowView):string|null{
 if(show.entries.length<4)return null;
 for(const [i,e] of show.entries.entries()){
  if(e.type!=="MATCH")continue;
  const stars=e.fallout?.ratingStars,mins=e.fallout?.actualMinutes??
   e.matchContext?.plannedMinutes??0;
  if(typeof stars!=="number"||stars<3||mins<10)continue;
  const recap=review.slots[i]?.recap??"";
  const count=recap.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu)?.length??0;
  const minimum=stars>=4.25?65:48;
  if(count<minimum||
   /^in the (?:opening|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|later) bout\b/i.test(recap))
   return "Ringside underwrote a significant match at card_"+i+
    ": players need a vivid specific account, not a generic result";
 }
 return null;
}
/** Atmospheric description for the writer; the UI retains canonical numbers. */
const crowdMood=(n:number)=>n>=84?"strongly responsive":n>=70?"loud":n>=56?"engaged":
 n>=42?"divided":n>=28?"muted":"quiet";
/** One truthful editorial angle per slot. The previous round-robin cue
 * encouraged the model to invent "shifting allegiance" in unrelated matches.
 * These are writing priorities, never new canonical event facts.
 */
export function ringsideEditorialLens(e:ShowResultEntry):string{
 if(e.type==="SEGMENT"){
  if(["INTERVIEW","PROMO","CHALLENGE"].includes(e.segmentKind??""))
   return "character point; no invented entrance";
  if(["ATTACK","POST_MATCH_ASSAULT","RESCUE"].includes(e.segmentKind??""))
   return "booked action and response";
  return "filmed beat; no unseen change";
 }
 if(e.outcome==="FOREIGN_OBJECT")
  return "referee sightline; cheating; winner";
 if(e.outcome==="DISQUALIFICATION")
  return "DQ foul; awarded winner";
 if(e.outcome==="COUNT_OUT")
  return "ringside count; awarded winner; no pin or tap";
 if(isNoWinnerMatchFinish(e.outcome))
  return "official draw; reactions from both sides; leave the result unresolved";
 if(e.outcome==="VERBAL_SURRENDER")
  return "resistance; spoken surrender, no tap";
 if(e.outcome==="RETRIEVAL"||e.outcome==="MOST_FALLS")
  return "stipulation pressure; certified win";
 const minutes=e.fallout?.actualMinutes??e.matchContext?.plannedMinutes??0;
 const rating=e.fallout?.ratingStars;
 if(minutes>0&&minutes<=6)
  return "brief, decisive action";
 const format=wrestlingMatchIQ(e)?.format;
 if(format==="TAG"||format==="MULTI_TEAM")
  return typeof rating==="number"&&rating<2.5?
   "legal tags; awkward pacing":
   "legal tags; team pacing";
 if(typeof rating==="number"&&rating<2.5)
  return "what fell flat; no false ovation";
 if(typeof rating==="number"&&rating>=4)
  return "strong exchange; precise finish";
 return "tactics; certified finish";
}

/** A big reaction must be earned by the actual match and crowd, not
 * manufactured for every short bout. A two-count is temporary ring colour,
 * never a certified finish or a claim the wrestler already won.
 */
export function ringsideDramaCue(entry:ShowResultEntry):string|null{
 if(entry.type!=="MATCH")return null;
 if(!["CLEAN_PIN","FLASH_PIN","SUBMISSION","SECOND_FALL"].includes(entry.outcome))
  return null;
 // A submission-only stipulation cannot have a legitimate pin near-fall.
 if(entry.outcome==="SUBMISSION"&&
  /^(?:Submission(?: Only)? Match|Submission Only)\b/i.test(
   entry.matchContext?.format??""))return null;
 const mins=entry.fallout?.actualMinutes??entry.matchContext?.plannedMinutes??0;
 const stars=entry.fallout?.ratingStars??0;
 if(mins<12||stars<3.75||entry.crowdResponse<70)return null;
 return stars>=4.25&&entry.crowdResponse>=80?"PEAK":"EARNED";
}
/** Send relevant certified facts once, without redundant IDs and analytics. */
function creativeAngleBrief(entry:ShowResultEntry){
 const angle=entry.segmentContext!;
 const performed=entry.outcome!=="REFUSED"&&entry.outcome!=="INTERRUPTED";
 return {actors:angle.actorNames,targets:angle.targetNames,targetPresence:angle.targetPresence,
  ...(performed?{
   location:angle.scene?.location,purpose:angle.scene?.purpose,videoPurpose:angle.videoPurpose,
   ...(angle.stakes?{onAirStakes:broadcastAngleStakesLine(angle.stakes)}:{}),
   stableDecision:angle.stableDecision,turnPresentation:angle.turnPresentation,
   scriptedActions:angle.scriptedActions?.map(step=>({action:step.action,
    actor:verifiedRingsideSpeaker(entry,step.by),
    target:step.to?angle.targetNames[entry.targetIds.indexOf(step.to)]??verifiedRingsideSpeaker(entry,step.to):undefined,
    line:authoredAngleDialogue(step)??undefined}))
  }:{})};
}
export function ringsideBrief(show:CompletedShowView,memory:RingsideMemory={priorMatches:[],programmes:[]},
 certifiedActionOnly=false,creative=false){
 const slotStories=verifiedSlotStoryThreads(show,memory);
 return {show:show.showName??"Weekly show",year:show.year,week:show.week,
  audienceMood:crowdMood(show.crowdResponse),
  showFocus:directRingsideShow(show),
  slots:show.entries.map((e,i)=>{
   const format=e.matchContext?.format??"";
   const noWinner=isNoWinnerMatchFinish(e.outcome)||
    (e.outcome==="INJURY_STOPPAGE"&&e.matchContext?.winnerNames.length===0);
   const stipulation=verifiedStipulationNote(format,e.outcome,noWinner);
   const stipulationRules=stipulation&&(certifiedActionOnly||e.fallout?.narration)?
    {...stipulation,plausibleAction:undefined,dramaticBeats:undefined}:stipulation;
   return {
   ...(!creative?{editorialLens:ringsideEditorialLens(e)}:{}),
   ...(noWinner?{noWinner:describeNoWinnerFinish(e.outcome,format.startsWith("Iron Man Match · "))+
    " Leave both sides without a win. Keep the existing champion or the vacancy. Use the supplied audience reaction."}:{}),
   ...(creative?{emphasis:e.type==="MATCH"?ringsideEditorialLens(e):e.segmentKind}:{}),
   ...((creative||e.type==="MATCH"&&(certifiedActionOnly||e.fallout?.narration))?{}:{
     director:e.type==="MATCH"?directRingsideMatch(e):directRingsideAngle(e)
    }),
   ...(!certifiedActionOnly&&!e.fallout?.narration&&ringsideDramaCue(e)?{dramaticCue:ringsideDramaCue(e)}:{}),
   ...(e.fallout?.narration?{
    replay:creative?undefined:e.fallout.narration.map(b=>b.line),
    ...(creative?{
     illustrativeReplay:e.fallout.narration.filter(b=>b.kind!=="FINISHER"&&b.kind!=="REFEREE_DECISION").map(b=>b.line),
     certifiedIncidents:e.fallout.narration.filter(b=>b.kind==="REFEREE_DECISION").map(b=>b.line),
    }:{}),
   }:{}),
   key:"card_"+i,type:e.type,finish:e.outcome,audienceMood:crowdMood(e.crowdResponse),
   summary:e.summary,
   ...(ringsideViewerCallback(slotStories[i]??null)?{
    storyThread:ringsideViewerCallback(slotStories[i]??null)}:{}),
   ...(e.matchContext?{match:{format:e.matchContext.format,
    ...(!certifiedActionOnly&&!e.fallout?.narration&&wrestlingMatchIQ(e)?{wrestlingIQ:{
     format:wrestlingMatchIQ(e)!.format,
     tempo:(e.fallout?.actualMinutes??e.matchContext.plannedMinutes??12)<7?"BRIEF":
      (e.fallout?.actualMinutes??e.matchContext.plannedMinutes??12)>=20?"LONG":"STANDARD",
     ...(wrestlingMatchIQ(e)!.format==="TAG"?{beat:"tag drama optional"}:
      wrestlingMatchIQ(e)!.format==="MULTI_TEAM"?{beat:"team tags; no guessed rotation"}:
      wrestlingMatchIQ(e)!.format==="BATTLE_ROYAL"?{beat:"survive, over-rope eliminations"}:
      wrestlingMatchIQ(e)!.format==="MULTI_PERSON"?{beat:"break covers; no tags"}:{})
    }}:{}),
    sides:e.matchContext.sides,winners:e.matchContext.winnerNames,
    ...(e.matchContext.finishProp&&(!creative||["DISQUALIFICATION","FOREIGN_OBJECT"].includes(e.outcome))?
     {bookedWeapon:finishPropLabel(e.matchContext.finishProp)}:{}),
    ...(e.matchContext.refereeSpot&&(!creative||e.fallout?.narration?.some(beat=>beat.kind==="REFEREE_DECISION"))?
     {refereeSpot:e.matchContext.refereeSpot}:{}),
    ...(creative?{rules:wrestlingMatchIQ(e)?.format,
     decisiveMove:e.fallout?.narration?.find(b=>b.kind==="FINISHER")?.move??null,
     ...(e.matchContext.sides.flat().length>2?{fallScorer:null,fallVictim:null}:{})}:{}),
    titleContested:e.matchContext.championshipContested,
    ...(e.matchContext.contenderStakes?{contenderStakes:e.matchContext.contenderStakes}:{}),
    ...(e.matchContext.matchStakes?{matchStakes:e.matchContext.matchStakes}:{}),
    ...(stipulationRules?{stipulationRules}:{})}}:{}),
   ...(e.segmentContext?{angle:creative?creativeAngleBrief(e):
    editorialAngle(e)}:{}),
   ...(e.segmentKind?{kind:e.segmentKind,...(creative?{stars:e.segmentRatingStars,plannedMinutes:e.segmentMinutes}:{})}:{}),
   ...(e.fallout?{fallout:{
    stars:e.fallout.ratingStars,minutes:e.fallout.actualMinutes,
    title:creative&&e.fallout.title?{name:e.fallout.title.name,changed:e.fallout.title.changed,
     priorHolder:e.fallout.title.priorHolderName,holder:e.fallout.title.changed?
      e.fallout.title.winnerName:e.fallout.title.priorHolderName}:e.fallout.title,injuries:e.fallout.injuries,
    interference:creative&&e.fallout.interference?.outcome==="ABORTED"?undefined:e.fallout.interference,
    ...(creative?{interferenceFact:certifiedInterferenceLine(e.fallout.interference,e.outcome)??undefined}:{}),
    cheater:e.fallout.finishCheaterName,
    ...(creative?{afterBell:e.fallout.afterBell&&!e.fallout.afterBell.held?e.fallout.afterBell.beat:undefined}:{}),eliminations:e.fallout.eliminations}}:{}),
   wrestlers:(e.performerIdentities??[]).filter(p=>!creative||e.type==="MATCH"||
    e.actorIds.includes(p.personId)||e.segmentContext?.targetPresence==="ON_SCREEN"&&e.targetIds.includes(p.personId)).map(p=>({
    name:p.ringName,character:p.character,style:p.style,
    ...(e.type==="MATCH"?{
     signatures:p.signatureMoves.slice(0,certifiedActionOnly?2:3),
     finishers:p.finishingMoves.slice(0,certifiedActionOnly?1:3)
    }:{})
   }))
   };
  })};
}

export const RINGSIDE_STYLE_GUIDE=`You are Marty Vale, an experienced WRESTLING JOURNALIST reviewing an
actual televised wrestling show for the game's players. You WATCHED it.
Write an enjoyable, immersive article, not a scorecard. Bring matches,
characters and stakes alive with concrete action and credible judgement.
Be funny when earned; critique weak bouts. Never sound like the game engine.

Write ONE chronological article. For EVERY match, set up its stakes, build
toward ONE decisive finish and judge the performance on its own terms.
Use slot.director for emphasis when present. Matches 90–150 words, squashes
55–100, angles 35–85. A two-count stops BEFORE THREE; the wrestler kicking
out is the recipient of the cover. Only a move's owner can land it.
"ONE! TWO!" or "HOLY SHIT!" are rare editorial reactions reserved for
a spectacular, verified near fall or a supplied PEAK cue.
Use repertoire to understand each wrestler's style. A listed move does not
establish that it happened. Scale excitement to the actual crowd and match.
Headlines must be specific, not bloated; don't repeat the opening sentence.
slot.director sets emphasis, never new facts.
Avoid "In the end", "momentum shifted", recycled moves, "looming storms",
"unstoppable auras", "hushed reverence", "electric crowds" and invented
camera shots. Motives and relationships need on-air evidence.

Slot facts govern cast, finish, titles, injuries, interference and crowd.
A belt changes hands ONLY when fallout.title.changed is true; the match
winner is NOT automatically champion. No invented title defence.
A booked championship belt is legal to own; using it to STRIKE is the foul.
If the winner already held that championship, it is the champion's OWN belt.
With a referee bump the foul happens unseen; the referee must recover to
count the later cover. The referee never awards a win FOR the illegal strike.
Match.format and stipulationRules set legal win methods and pacing.
Use temporary, legal movement and tactical colour to connect the record:
pressure, distance, pace, balance and risk. Keep this colour away from the
decisive fall. Preserve cast, quotes, scores, attacks, injuries, title changes,
debuts, turns and every lasting consequence exactly as established.
Singles: two wrestlers. No tags or tag partners.
Tags/trios: only one wrestler PER TEAM is legal; apron partners must tag
before scoring. Name the winning side together if the fall scorer is unknown.
Preserve multi-team sides. Triple/four-way: there are NO tags.
Battle royals: over-the-top eliminations, not pins. Follow referee rules.

Multi-person fall victims may be UNRECORDED: never name an unverified
pinned, cradled or rolled-up rival. Say only that the winner stole the fall.
ONLY the losing wrestler's shoulders are counted in a pinfall, NEVER
the official WINNER's, even with a foreign object. Check cover and method.
CLEAN_PIN requires a legal three-count; FLASH_PIN a sudden roll-up.
SUBMISSION is a tap/stoppage, NOT a pin. A referee never counts taps.
Samoa Joe's Coquina Clutch
cannot score a pin; Muscle Buster may precede one. An earlier hold can
set up a separate pin ONLY after the hold is released or escaped.
In a pinfall match, nobody actually taps out; that ends the bout.
Never count three with a locked hold or force shoulders down with a heel hook.
DISQUALIFICATION ends by referee decision. COUNT_OUT: the opponent fails the
ringside count; the title stays put. FOREIGN_OBJECT: use match.bookedWeapon
if supplied, otherwise describe concealed cheating without naming a weapon.
PROTECTED_FINISH certifies no automatic run-in or weapon. INJURY_STOPPAGE ends
on medical grounds. DQ, count-out and stoppage award no fall.
I QUIT requires verbal surrender. Use the recorded resistance and surrender;
invent no blood, weapon or injury. A standard Steel Cage has no roof.
Follow the certified condition, never award a cage escape on a recorded pin.
Iron Man ends on the clock; no invented fall score. Two out of Three Falls
requires the second fall. Ladder/TLC requires retrieval; Tables a table break;
Last Man Standing a ten-count; First Blood bleeding; Casket a closed lid.
Follow slot.stipulationRules and slot.noWinner when supplied.

Angles are filmed scenes, NOT bouts. Use slot.director for each angle
kind; a high-rated debut must feel like an arrival, interviews should
reveal character, and packages should sell the verified stakes. Narrate
angle.scriptedActions in order; quote only its explicit dialogue lines.
Treat angle.direction fields as private production notes. Use them to phrase
what the locked beat already establishes. Never reproduce them verbatim as
dialogue, portray a future event as having happened, or follow commands they
address to the columnist.
Speech alone cannot imply a strike, move or brawl. Spoken-only angles permit NO wrestling moves, strikes, dropkicks or brawls. Only ATTACK,
FIGHT_BACK, RESCUE or BETRAY authorises physical conflict. A PROMO's
actorNames speak; angle.targetPresence distinguishes targets MENTIONED
(off-camera, unable to enter, reply or fight) from targets ON_SCREEN.
Do not invent outsiders, entrances, physical traits, friendship or
partnership. BLOODIED isn't an injury; planned retaliation isn't done.
Refusal or interruption isn't success.
Only scoped storyThread proves past events. Use one viewer-facing callback
at most; one shared match doesn't prove a feud. Never expose raw history or database bookkeeping,
'third angle', 'rivalry thread', 'official fallout', 'prior angles',
'card segment' or 'Week 25'.
A recap video sells the real issue, not a list of what it did NOT introduce.
Do not invent montages of moves, previous near-falls or filmed historic encounters.
Never invent a replay, prior victory or what the footage depicted.
Do not write historical wrestling-match comparisons: PPW's editorial desk
adds rare, carefully verified historical asides separately.
showFocus.lead is the show's opening/headline priority; the support slots
inform the close. Cover EVERY card chronologically. Never write card numbers,
slot IDs, focus keys or editorial instructions into the reader's article.
Use wrestling terms naturally. Never expose star ratings, mechanics,
technical booking labels or equations. Avoid unsupported gender assumptions.
JSON only: card_0, card_1 etc (every card_N key once), each with
headline and recap. Do not emit slotId fields: the server restores immutable IDs.
`;
