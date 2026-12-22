import {createDarkMatchPanel,type DarkMatchPort} from "./dark-match.js";
import {isHandshakePurpose,needsSourceBout} from "../domain/angle-scene.js";
import {angleSceneFit} from "../domain/angle-scene-fit.js";
import {MATCH_STORY_INTENTS,type MatchStoryIntent} from "../domain/match-story-intent.js";
import {HEAD_BOOKER_TONES,HEAD_BOOKER_TONE_LABELS,type HeadBookerTone} from "../domain/booker-note.js";
import {stipulationAllowsRunIn,stipulationLabel} from "../domain/match-stipulations.js";
import {characterManagerScene} from "../domain/character-managers.js";
import {createAnimatedEventPoster} from "./animated-event-poster.js";
import {openNotebook} from "./bookers-notebook.js";
import {storyLabel,storySummary,type ContenderStakes,type StoryClause} from "../domain/story-commitment.js";
import {MATCH_STAKES_KINDS,matchStakesLabel,type MatchStakesKind,type StakesRiskSide} from "../domain/match-stakes.js";
import {shortBroadcastLoss} from "../domain/show-delivery.js";
import type {readBookingSkeletons,changeBookingSkeleton} from "../db/booking-skeletons.js";
import type {SkeletonSlot} from "../domain/booking-skeleton.js";
import {activeRightHandCharacter,appendRightHand,rightHandLabel,rightHandName} from "./right-hand.js";
import {bookersChallenge,BOOKERS_CHALLENGE_BONUS} from "../domain/bookers-challenge.js";
import {challengeChoice,openChallengePrompt,shouldOfferChallenge} from "./bookers-challenge-prompt.js";
import {bookingPacingStyle,evaluateArchivedMatchPacing,type ShowFlowReasonCode}
 from "../simulation/legacy/show-pacing.js";
import {MATCH_INTENTS,type MatchIntent} from "../simulation/legacy/types.js";
import {MATCH_TEMPOS,MATCH_DIRECTIVES,THREE_WAY_DIRECTIVES,AFTER_BELL,acceptsDirective,afterBellMinutes,
 type MatchTempo,type MatchDirective,type AfterBell} from "../domain/booking-psychology.js";
import {FINISH_PROPS,REFEREE_SPOTS,type FinishProp,type RefereeSpot} from "../domain/bookable-match.js";
import {formatDollars} from "./money-format.js";
/** Mobile-first PWA card editor, with no new runtime/framework dependency.
 * Host supplies authenticated RPC methods; browser cannot supply playerId.
 * Draws on the original PPW card's compact, expandable running-order design.
 */
import {newEditorMatch,restoreEditorMatch,assignPerformer,changeWinner,
 resizeMatch,moveElimination,buildBookedMatch,assignedIds,assignBookedTeam,
 editorMatchStyle,changeMatchIntent,changeMatchStyle,changeMatchStipulation,editorStyleLoad,bookedMatchHeadline,
 bookedStyleReadiness,bookedConditionReport,type ConditionSnapshot,
 FORMATS,GUIDED_MATCH_INTENT_LABELS,type EditorMatch,type Format,type PersonPick}
 from "./card-editor-model.js";
import {ANGLE_TYPES,VIDEO_PURPOSES,REQUIRED_TARGETS,LIMITED_ACTORS,newEditorSegment,
 restoreEditorSegment,addSegmentPerson,buildEditorSegment,liveSegmentPersonIds,type EditorSegment}
 from "./card-segment-model.js";
import {ANGLE_STORY_GOALS,STORY_ANGLES,storyAngleFor,angleGoalFor,anglesForGoal,firstAngleFor,angleDirection,
 type AngleGoal} from "./angle-story-goals.js";
import type {readShowCardEditor,readBookableCardTalent,
 saveShowCardMatches} from "../db/show-card-editor.js";
import type {markPreparedShowReady} from "../db/ready-prepared-show.js";
import {createChoiceDialog} from "./choice-dialog.js";
import {createWrestlerCard} from "./wrestler-card.js";
import {createTalentFilterFrame} from "./talent-filter-controls.js";
import {SEGMENT_BOOKING_RULES} from "../domain/segment-booking.js";
import {HERITAGE_RULES} from "../domain/championship-heritage-rule.js";
import {isTournamentBlockBout,tournamentBoutLabel,type TournamentBoutNo} from "../domain/tournament-bracket.js";
import {matchCastingReadiness,matchCastStageReadiness,angleCastingReadiness,angleCastStageReadiness,reservedPickerPeople} from "./card-booking-readiness.js";
import {confirmAction} from "./confirm-action.js";
import {isNoWinnerMatchFinish,MATCH_FINISH_LABELS} from "../simulation/legacy/match-finishes.js";
import {MATCH_STYLE_DIMENSIONS,type MatchStyleDimension} from "../simulation/legacy/match-style.js";
import {MATCH_STIPULATIONS,compatibleStipulations,
 permittedStipulationFinishes,stipulationInjuryRisk,
 stipulationMinimumMinutes,type MatchStipulation}
 from "../domain/match-stipulations.js";
import {storyDirectionHint} from "./story-direction-hint.js";
import {initialCreativeBeat,supportsCreativeBeat,type SegmentCreativeBeat}
 from "../domain/segment-creative-beats.js";
import {creativeFields,creativeSummary} from "./segment-creative-options.js";
import {SPECIAL_MOMENTS,specialMomentBySku} from "../domain/special-moments.js";
import {type AngleScene,initialAngleScene,ANGLE_LOCATION_AREAS,ANGLE_VISUALS,ANGLE_INTENSITIES,angleLocationsFor,anglePurposesFor,angleLocationArea,angleSceneLabel} from "../domain/angle-scene.js";
import {recommendProgrammeAngles,type ProgrammeAngleIdea} from "../domain/programme-angle-recommendations.js";
import {creativeForSlot,consentRebookingAdvice} from "./card-creative-review.js";
import {previewMatchCreativeTerms} from "./card-creative-term-preview.js";
import {forecastBookingAirtime} from "./card-airtime-preview.js";
import {bookingChoiceAdvice,applyBookingAdjustment} from "../domain/booking-choice-advice.js";
import {hasConcurrentCardChange} from "./card-draft-conflict.js";
import {forecastCardAppearanceFees,forecastIncrementalAppearanceFees} from "../domain/card-appearance-forecast.js";
import {bookingFinanceBrief} from "../domain/booking-financial-brief.js";
import {previewEventFinances} from "../domain/event-financial-preview.js";
import {premiumBookingFromMatches} from "../domain/show-audience.js";
import type {MerchandisePerformer} from "../domain/merchandise.js";
import {matchStaffNotes,angleStaffNotes,showWorkloadNotes,crossShowWorkloadNotes,matchPartnershipNotes,type StaffNote,type AdvisorPerson} from "../domain/staff-context-advice.js";
import type {StaffRole} from "../domain/world-staff.js";
import {broadcastPackageClass} from "../domain/broadcast-packages.js";
import {reconcileDraftAgreements} from "./card-contract-reconciliation.js";
import {moveLinkedRunningOrder,dropLinkedRunningOrder,attachPostMatchAngle} from "./card-running-order.js";
import {isQuickBookField} from "./quick-book.js";
import {programmeAngleIdeaStarter,programmeAngleCastStarter,
 programmeStoryLeadStarter}
 from "./programme-booking-starter.js";
import {ppvPosterUrl} from "../domain/custom-ppv-poster.js";
import {createStandardEventGraphic} from "./standard-event-graphic.js";
import {inferProgrammeMatchLinks} from "../domain/programme-match-links.js";
import "./booking-room.css";
import {STORY_BLUEPRINTS,storyBlueprintFamily,type BlueprintFamily}
 from "../domain/story-blueprints.js";
import {startBlueprintBeatBooking} from "./story-blueprint-starter.js";
import {createAngleSequenceEditor,createAngleSequenceReview}
 from "./angle-sequence-editor.js";
import {isAuthoredAngleSequence} from "../domain/angle-sequence.js";
import {eligibleProgrammePayoffs,PROGRAMME_PAYOFFS,type ProgrammePayoff}
 from "../domain/programme-finales.js";
type View=Awaited<ReturnType<typeof readShowCardEditor>>;
type TalentPage=Awaited<ReturnType<typeof readBookableCardTalent>>;
type SaveResult=Awaited<ReturnType<typeof saveShowCardMatches>>;
type ReadyResult=Awaited<ReturnType<typeof markPreparedShowReady>>;
const WEEKLY_OUTLINE=[
 {label:"Opener",minutes:12},
 {label:"Feature match",minutes:16},
 {label:"Main event",minutes:22},
] as const;
export interface CardEditorPort{
 load():Promise<View>;
 skeletons?():ReturnType<typeof readBookingSkeletons>;
 changeSkeleton?(input:Parameters<typeof changeBookingSkeleton>[2]):ReturnType<typeof changeBookingSkeleton>;
 notebookKey?:string;
 /** Transient on-page focus from the Programme Desk, not a saved game command. */
 focusProgrammeId?:string;
 focusProgrammeIdeaKind?:ProgrammeAngleIdea["kind"];
 focusBlueprintBeat?:{blueprintId:string;beatId:string};
 /** One-shot dossier route. Must re-check signed rights for the selected show. */
 focusWrestler?:{personId:string;name:string;promiseSlot?:"MATCH"|"ANGLE"};
 focusTitleChallenge?:{championshipId:string;holderId:string;holderName:string;
  challengerId:string;challengerName:string;source?:"PROMISE";titleOpportunityId?:string;titleOpportunityDefence?:true};
 talent(search:string,cursor:TalentPage["cursor"]):Promise<TalentPage>;
 save(input:{requestId:string;expectedRevision:number;
  matches:{slotId:string;payload:unknown;programmeId?:string|null}[];
  segments:{slotId:string;payload:unknown}[];runningOrder:string[]}):Promise<SaveResult>;
 confirmReady?(input:{requestId:string;expectedRevision:number}):Promise<ReadyResult>;
 requestCreativeConsent?(input:{requestId:string;expectedRevision:number;
  slotId:string;personId:string;proposedMatch?:unknown}):Promise<unknown>;
 /** A separate, revision-checked owner decision on an existing saved scene. */
 planFinale?(input:{requestId:string;expectedRevision:number;
  programmeId:string;showId:string;slotId:string;payoff:ProgrammePayoff}):Promise<unknown>;
 /** Notify the host only when the active editor has locally unsaved authorship. */
 onDraftChange?(dirty:boolean):void;
 back?():void;
 openPlanner?():void;
 openProgrammes?():void;
 openChampionships?():void;
 openTagTeams?():void;
 openContracts?():void;
 openRoster?():void;
 openMarket?():void;
 openBusiness?():void;
 openStaff?():void;
 openDelegation?():void;
 darkMatch?:DarkMatchPort;
 previewHeadBooker?(input:{requestId:string;expectedRevision:number;tone?:HeadBookerTone|null}):
  ReturnType<typeof import("../db/head-booker.js").previewHeadBooker>;
 notebook?:()=>ReturnType<typeof import("../db/bookers-notebook-sql.js").readNotebook>;
 notebookProfile?:(id:string)=>void;
 openGorilla?(showId:string,refresh:()=>void):void;
 openIndustry?():void;
 openStables?():void;
 openWorkingConnections?():void;
 openPersona?():void;
 openProfile?(personId:string,holder:HTMLElement,onClose:()=>void):void;
 specialMoments?():Promise<readonly string[]>;
 openKayfabe?():void;
 stableChoices?():Promise<{stableId:string;name:string;members?:{
  personId:string;contractId:string;name:string}[]}[]>;
}
const el=(tag:string,className="",label?:string):HTMLElement=>{
 const node=document.createElement(tag);
 if(className)node.className=className;
 if(label!==undefined)node.textContent=label;
 return node;
};
function button(label:string,callback:()=>void,disabled=false,className=""){
 const b=el("button",className,label) as HTMLButtonElement;
 b.type="button";b.disabled=disabled;b.onclick=callback;return b;
}
function option(value:string,label:string,selected=false){
 const o=document.createElement("option");
 o.value=value;o.textContent=label;o.selected=selected;return o;
}
function selector(value:string,choices:readonly string[][],
 change:(value:string)=>void|false,disabled=false){
 const select=document.createElement("select");select.disabled=disabled;
 // The surrounding field supplies the label. Standalone selects are named individually.
 for(const [v,label] of choices)select.append(option(v,label,v===value));
 select.value=value;
 select.onchange=()=>{
  if(change(select.value)===false)select.value=value;
 };
 return select;
}
function numberField(value:number,min:number,max:number,
 change:(value:number)=>void,disabled=false){
 const input=document.createElement("input");
 input.type="number";input.inputMode="numeric";input.min=String(min);
 input.max=String(max);input.value=String(value);input.disabled=disabled;
 input.onchange=()=>{const n=Number(input.value);
  if(Number.isInteger(n)&&n>=min&&n<=max)change(n);
  else input.value=String(value);};
 return input;
}
function field(label:string,control:HTMLElement){
 // Explicit accessible name survives nested option text and re-rendered iPhone dialogs.
 control.setAttribute("aria-label",label);
 const wrapper=el("label","ppw-field");
 wrapper.append(el("span","",label),control);return wrapper;
}
function nice(value:string){return MATCH_FINISH_LABELS[value]??value.replaceAll("_"," ").toLowerCase()
 .replace(/(^|\s)\S/g,x=>x.toUpperCase());}
function containDialogFocus(sheet:HTMLElement,event:KeyboardEvent){
 if(event.key!=="Tab")return;
 const focusable=[...sheet.querySelectorAll<HTMLElement>(
  "button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),summary,[tabindex='0']")]
  .filter(node=>node.tabIndex>=0&&node.getClientRects().length>0&&!node.closest("[aria-hidden='true']"));
 const first=focusable[0],last=focusable.at(-1);
 if(first&&last&&event.shiftKey&&(!focusable.includes(document.activeElement as HTMLElement)||document.activeElement===first)){
  event.preventDefault();last.focus();
 }else if(first&&document.activeElement===last&&!event.shiftKey){
  event.preventDefault();first.focus();
 }
}
export function mountCardEditor(root:HTMLElement,port:CardEditorPort){
 let view:View|null=null;
 let darkMatch:HTMLElement|null=null;
 let matches=new Map<string,EditorMatch>();
 let segments=new Map<string,EditorSegment>();
 let order:string[]=[];
 let roster=new Map<string,{personId:string;contractId:string;name:string|null;primaryStyle?:string|null;momentum?:number|null;
  division:string|null;alignment?:string|null;available:boolean;reason:string;appearanceFee?:number|null;creativeControl?:string|null;
  popularity?:number|null;recognition?:number|null;localFollowing?:number;merchandise?:MerchandisePerformer;
  workingConnections?:AdvisorPerson["workingConnections"]}&Partial<ConditionSnapshot>>();
 let expanded:string|null=null;
 const selectedFinalePayoffs=new Map<string,ProgrammePayoff>();
 const finaleRequests=new Map<string,{fingerprint:string;requestId:string}>();
 let picker:{slotId:string;side:number;member:number;role?:"actors"|"targets"|"RUN_IN";
  query:string;searchDraft?:string;searching?:boolean;cursor:TalentPage["cursor"];items:TalentPage["talent"];
  sort:"POPULARITY"|"MOMENTUM"|"IN_RING"|"PRESENTATION"|"DATES"|"NAME";
  division:"ALL"|"MEN"|"WOMEN";showOther?:boolean;
  source?:"ALL"|"FEUDS"|"TEAMS"|"TRIOS"|"FACTIONS";
  sourceId?:string;showFilters?:boolean;chipsBySide?:Map<number,Set<string>>;
  divisionBySide?:Map<number,"ALL"|"MEN"|"WOMEN">}|null=null;
 let loading=false,saving=false,dirty=false,error="",success="",filterBookmarks=false;
 let skeletons:Awaited<ReturnType<typeof readBookingSkeletons>>|null=null;
 let skeletonOpen=false,skeletonBusy=false,skeletonError="";
 let skeletonRequest:{key:string;id:string}|null=null;
 const draftConsentFeedback=new Map<string,{name:string;text:string;failed:boolean}>();
 let talentRequestSequence=0;
 const pairingNotes=new Map<string,NonNullable<TalentPage["pairings"]>[number]>();
 const pairingKey=(a:string,b:string)=>JSON.stringify([a,b].sort());
 const bookmarks=new Set<string>();
 if(port.notebookKey)try{
  const saved:unknown=JSON.parse(localStorage.getItem(port.notebookKey)??"[]");
  if(Array.isArray(saved))for(const id of saved.slice(0,20))
   if(typeof id==="string"&&id.length>0&&id.length<=200)bookmarks.add(id);
 }catch{/* The current booking remains usable without device storage. */}
 const openStyleTuning=new Set<string>();
 function toggleBookmark(id:string){
  if(bookmarks.has(id)){bookmarks.delete(id);if(!bookmarks.size)filterBookmarks=false;}
  else{
   if(bookmarks.size>=20)bookmarks.delete(bookmarks.values().next().value!);
   bookmarks.add(id);
  }
  if(port.notebookKey)try{localStorage.setItem(port.notebookKey,JSON.stringify([...bookmarks]));}
  catch{/* The bookmark is available for this visit. */}
  render();
 }
 // One short-lived first-page read per mounted, show-scoped editor. Share
 // in-flight requests too; never reuse named eligibility checks or later pages.
 let firstTalentPage:{promise:Promise<TalentPage>;expiresAt:number}|null=null;
 function initialTalentPage(){
  if(firstTalentPage&&firstTalentPage.expiresAt>Date.now())return firstTalentPage.promise;
  const entry={promise:port.talent("",null),expiresAt:Date.now()+30_000};
  firstTalentPage=entry;
  void entry.promise.catch(()=>{if(firstTalentPage===entry)firstTalentPage=null;});
  return entry.promise;
 }
 let pendingRequestId:string|null=null;
 let pendingConfirmation:{requestId:string;revision:number}|null=null;
 let needsRevisionRefresh=false;
 let stableChoices:{stableId:string;name:string;members?:{
  personId:string;contractId:string;name:string}[]}[]|null=null;
 let stableChoicesLoading=false;
 let specialOwned:readonly string[]|null=null,specialBusy=false;
 let focusedPerson=port.focusWrestler??null,focusBusy=false;
 let focusedChallenge=port.focusTitleChallenge??null;
 let initialProgrammeFocusDone=false;
 const openStyles=new Set<string>();
 const openRunIns=new Set<string>();
 const quickSlots=new Set<string>();
 const explicitlyScripted=new Set<string>();
 const outlineSlots=new Map<string,number>();
 let nextOutlineSlot:number|null=null;
 const slotBookingSteps=new Map<string,"SETUP"|"CAST"|"OUTCOME"|"REVIEW">();
 const guidedPickerSlots=new Set<string>();
 const blueprintStakesPitches=new Map<string,string>();
 // Both views edit the same slot. Opening the step-by-step view for a
 // blueprint leaves the presentation of the other slots alone.
 const stepByStep=new Map<string,boolean>();
 let defaultGuided=false;
 try{defaultGuided=localStorage.getItem("ppw.booking.editorMode")==="guided";}catch{}
 const guidedFor=(slotId:string)=>stepByStep.get(slotId)??defaultGuided;
 const changeEditorMode=(slotId:string,guided:boolean)=>{
  stepByStep.set(slotId,guided);
  resetGuideScroll=true;render();
 };
 let editBaseline:{slotId:string;matches:Map<string,EditorMatch>;segments:Map<string,EditorSegment>;order:string[];dirty:boolean;requestId:string|null;revision:number|undefined;openRunIns:Set<string>}|null=null;
 // A new booking is only added to the working card at the final step.
 // Closing earlier discards this wizard's local slot and restores the
 // existing unsaved-card state. Already saved slots are never discarded.
 const inProgressWizards=new Map<string,{wasDirty:boolean}>();
 const openQuickExtras=new Set<string>();
 const blueprintPickerOpen=new Set<string>();
 const blueprintFamilies=new Map<string,BlueprintFamily>();
 const blueprintChoices=new Map<string,string>();
 let resetGuideScroll=false;
 const selectedName=(pick:PersonPick|null)=>!pick?"Choose wrestler":
  roster.get(pick.personId)?.name??pick.personId;
 const mutable=()=>view?.canEdit===true&&!saving;
 const errorText=(e:unknown)=>e instanceof Error?e.message:"Unable to load booking";
 const eligibleTeams=()=>view?.bookableTeams??[];
 const eligibleTrios=()=>view?.bookableTrios??[];
 const namedTagSide=(side:EditorMatch["teams"][number])=>{
  if(side.length!==2||side.some(p=>!p))return undefined;
  const matching=eligibleTeams().filter(team=>team.members.length===2&&
   team.members.every(member=>side.some(p=>p?.personId===member.personId)));
  return matching.length===1?matching[0]:undefined;
 };
 const matchLabel=(m:EditorMatch)=>bookedMatchHeadline(m,selectedName,side=>namedTagSide(side)?.name);
 const team=()=>new Set<StaffRole>((view?.advisers??[]).map(x=>x.role as StaffRole));
 const advisorPeople=():AdvisorPerson[]=>[...roster.values()].map(x=>({
  personId:x.personId,name:x.name??x.personId,inRingQuality:x.inRingQuality,
  matchCraft:x.matchCraft,presentation:x.presentation,stamina:x.stamina,
  safety:x.safety,fatigue:x.fatigue,wear:x.wear,
  workingConnections:x.workingConnections
 }));
 function slotNotes(slotId:string):StaffNote[]{
  const match=matches.get(slotId),segment=segments.get(slotId);
  if(!match&&!segment)return [];
  // Count completed tickets plus the booking being edited. Other unfinished
  // wizards are not yet on the card and cannot create false staff warnings.
  const activeMatches=[...matches.values()].filter(m=>
   m.slotId===slotId||!inProgressWizards.has(m.slotId));
  const activeSegments=[...segments.values()].filter(s=>
   s.slotId===slotId||!inProgressWizards.has(s.slotId));
  const people=advisorPeople(),staffed=team();
  const workload=showWorkloadNotes(slotId,(match??segment)!,activeMatches,
   activeSegments,people,staffed);
  const otherWeek=crossShowWorkloadNotes((match??segment)!,
   view?.otherShowWorkloads??[],people,staffed);
  if(match){
   const agent=view?.advisers?.find(member=>member.role==="ROAD_AGENT");
   const all=[...otherWeek,...workload,...matchStaffNotes(match,people,staffed,agent),
    ...matchPartnershipNotes(match,people,staffed)];
   return [...all.filter(n=>n.level==="WATCH"),...all.filter(n=>n.level==="INFO")].slice(0,6);
  }
  const cast=view?.programmes.find(p=>p.programmeId===segment!.programmeId)?.cast??[];
  return [...otherWeek,...workload,...angleStaffNotes(segment!,people,staffed,
   cast.map(p=>p.personId))].slice(0,5);
 }
 /** One optional next action at a time, using the same locally authored
  * card and already-loaded named crew. Reopen/revision re-evaluates it.
  * A staff suggestion never applies by itself or calls Neon.
  */
 function bookingChoicePanel(slotId:string):HTMLElement|null{
  const current=matches.get(slotId)??segments.get(slotId);
  if(!current)return null;
  const programme="teams" in current?null:
   view?.programmes.find(p=>p.programmeId===current.programmeId);
  const suggestion=bookingChoiceAdvice(current,advisorPeople(),team(),{
   programmeCast:programme?.cast?.map(p=>p.personId)??[],
   hasProgrammes:Boolean(view?.programmes.length)
  });
  if(!suggestion)return null;
  const colleague=view?.advisers?.find(p=>p.role===suggestion.role);
  const rh=activeRightHandCharacter(view?.rightHand);
  const sourceLabel=colleague?.name?
   "from "+colleague.name+" ("+nice(suggestion.role)+")":
   suggestion.role==="HOUSE"?"House safety":nice(suggestion.role);
  const panel=el("section","ppw-booking-choice-panel");
  panel.dataset.level=suggestion.level.toLowerCase();
  panel.append(el("span","ppw-booking-choice-role",
   rightHandLabel(rh,sourceLabel)),
   el("strong","",suggestion.title),
   el("p","",suggestion.message));
  panel.append(button(suggestion.actionLabel,()=>{
   if(!mutable())return;
   if(suggestion.adjustment.kind==="BACK_TO_CAST"){
    slotBookingSteps.set(slotId,"CAST");
    resetGuideScroll=true;render();return;
   }
   const latest=matches.get(slotId)??segments.get(slotId);
   if(!latest)return;
   try{
    const updated=applyBookingAdjustment(latest,suggestion.adjustment);
    if("teams" in updated)setMatch(slotId,updated);
    else editSegment(latest as EditorSegment,updated);
   }catch(e){error=errorText(e);render();}
  },!mutable(),"ppw-booking-choice-action"));
  return panel;
 }
 function selectTrioForMatch(match:EditorMatch,side:number,trioId:string){
  const trio=eligibleTrios().find(t=>t.trioId===trioId);
  if(!trio||match.format!=="TRIOS")return;
  const occupied=new Set([...matches.values()].filter(m=>m.slotId!==match.slotId)
   .flatMap(assignedIds));
  if(trio.members.some(m=>occupied.has(m.personId))){
   error="One or more trio partners already have a match on this card";render();return;
  }
  try{setMatch(match.slotId,assignBookedTeam(match,side,trio.members));}
  catch(e){error=errorText(e);render();}
 }
 function selectTeamForMatch(match:EditorMatch,side:number,teamId:string){
  const team=eligibleTeams().find(x=>x.teamId===teamId);
  if(!team)return;
  const otherMatches=[...matches.values()].filter(x=>x.slotId!==match.slotId);
  const occupied=new Set(otherMatches.flatMap(assignedIds));
  if(team.members.some(x=>occupied.has(x.personId))){
   error="One or more team members already have a match on this card";render();return;
  }
  try{setMatch(match.slotId,assignBookedTeam(match,side,team.members));}
  catch(e){error=errorText(e);render();}
 }
 function castAssignedManager(segment:EditorSegment){
  if(!characterManagerScene(segment.kind)||segment.actors.length>=20||
   segment.scene?.purpose==="ANNOUNCE_TITLE_OPPORTUNITY"||
   segment.scene?.purpose==="VACATE_CHAMPIONSHIP")return null;
  const live=new Set(liveSegmentPersonIds(segment));
  const listed=new Set([...segment.actors,...segment.targets].map(p=>p.personId));
  const available=(view?.characterManagers??[]).filter(p=>live.has(p.clientId)&&!listed.has(p.personId));
  if(!available.length)return null;
  const choices=el("div","ppw-guide-feud-cast-buttons");
  for(const person of new Map(available.map(guide=>[guide.personId,guide])).values()){
   const label="Add "+person.name+(person.appearanceFee?" · "+formatDollars(person.appearanceFee)+"/appearance":"");
   choices.append(button(label,()=>{
    const prior=roster.get(person.personId);
    const member={personId:person.personId,contractId:prior?.contractId||person.contractId};
    try{
     const next=addSegmentPerson(segment,"actors",member);
     if(!prior?.contractId)roster.set(person.personId,{...prior,...member,name:person.name,
      division:null,available:true,reason:"AVAILABLE",creativeControl:person.creativeControl,
      appearanceFee:person.appearanceFee});
     editSegment(segment,{actors:next.actors});
    }catch(err){error=errorText(err);render();}
   },!mutable(),"ppw-guide-feud-cast-button"));
  }
  return choices;
 }
 function castAngleGroup(segment:EditorSegment,role:"actors"|"targets",choice:string){
  const groups=[
   ...(view?.bookableTeams??[]).map(t=>({id:"team:"+t.teamId,members:t.members})),
   ...(view?.bookableTrios??[]).map(t=>({id:"trio:"+t.trioId,members:t.members})),
   ...(stableChoices??[]).map(t=>({id:"stable:"+t.stableId,members:t.members??[]}))
  ];
  const group=groups.find(g=>g.id===choice);
  if(!group||!group.members.length)return;
  try{
   let next=segment;
   for(const member of group.members){
    if(next[role].some(p=>p.personId===member.personId))continue;
    next=addSegmentPerson(next,role,{personId:member.personId,contractId:member.contractId});
    if(!roster.has(member.personId))
     roster.set(member.personId,{personId:member.personId,contractId:member.contractId,
      name:member.name,division:null,available:true,reason:"AVAILABLE"});
   }
   editSegment(segment,{[role]:next[role]});
  }catch(err){error=errorText(err);render();}
 }
 function selectTeamForTurn(segment:EditorSegment,teamId:string){
  const team=eligibleTeams().find(x=>x.teamId===teamId);
  if(!team)return;
  if(team.members.some(p=>segment.targets.some(t=>t.personId===p.personId))){
   error="A turning wrestler cannot also be a target";render();return;
  }
  editSegment(segment,{actors:team.members.map(p=>({...p}))});
 }
 const matchSubtitle=(m:EditorMatch)=>{
  const fmt=FORMATS.find(x=>x.value===m.format)?.label??"Match";
  const cast=assignedIds(m).length;
  const needed=m.teams.reduce((a,s)=>a+s.length,0);
  return [m.stipulation&&m.stipulation!=="STANDARD"?fmt:null,
   cast<needed?cast+" / "+needed+" cast":null,nice(m.plannedFinish)].filter(Boolean).join(" · ");
 };
 function handshakeOpponents(match:EditorMatch,segment:EditorSegment){
  const initiator=segment.actors[0];
  const side=match.teams.findIndex(team=>team.some(p=>p?.personId===initiator?.personId));
  const actor=(side>=0?initiator:match.teams[0]?.[0])??null;
  const target=match.teams.find((team,index)=>index!==(side>=0?side:0)&&team.some(Boolean))?.find(Boolean);
  return {actors:actor?[actor]:[],targets:target?[target]:[]};
 }
 function applyBlueprintBooking(slotId:string,
  booking:NonNullable<ReturnType<typeof startBlueprintBeatBooking>>){
  blueprintStakesPitches.delete(slotId);
  if(booking.type==="MATCH"){
   if(booking.stakesPitch)blueprintStakesPitches.set(slotId,booking.stakesPitch);
   segments.delete(slotId);
   matches.set(slotId,booking.match);
   guidedPickerSlots.add(slotId);
  }else{
   const angle=booking.angle;
   const end=order.indexOf(slotId);
   const source=isHandshakePurpose(angle.scene?.purpose)&&angle.actors.length&&angle.targets.length?
    order.slice(0,end<0?order.length:end).reverse().map(id=>matches.get(id)).find(match=>
     match&&matchCastStageReadiness(match).complete&&match.afterBell!=="HANDSHAKE"&&
     match.teams.findIndex(team=>team.some(p=>p?.personId===angle.actors[0]!.personId))>=0&&
     match.teams.some(team=>team.some(p=>p?.personId===angle.targets[0]!.personId)&&
      !team.some(p=>p?.personId===angle.actors[0]!.personId))):undefined;
   segments.set(slotId,source?{...angle,sourceMatchSlotId:source.slotId}:angle);
   blueprintFamilies.set(slotId,booking.blueprint.family);
   blueprintChoices.set(slotId,booking.blueprint.id);
  }
 }
 function sceneFitLine(segment:EditorSegment){
  if(!segment.scene)return null;
  const leadPick=segment.actors[segment.kind==="RESCUE"?1:0];
  const lead=leadPick?roster.get(leadPick.personId):undefined;
  const linked=view?.programmes.find(p=>p.programmeId===segment.programmeId);
  const fit=angleSceneFit({kind:segment.kind,scene:segment.scene,
   heat:linked?.heat??50,blueprintId:linked?.blueprintId,lead});
  const line=el("p","ppw-booking-hint ppw-angle-scene-fit");
  line.append(el("strong","",fit.label),document.createTextNode(" · "+fit.reason));
  return line;
 }
 function markDirty(){dirty=true;pendingRequestId=null;error="";success="";
  port.onDraftChange?.(true);}
 function startWizard(slotId:string){
  inProgressWizards.set(slotId,{wasDirty:dirty});
  markDirty();render();
 }
 function endWizard(slotId:string){
  editBaseline=null;
  if(matches.has(slotId)||!guidedFor(slotId))slotBookingSteps.delete(slotId);
  inProgressWizards.delete(slotId);
  const outlineIndex=outlineSlots.get(slotId);
  if(outlineIndex!==undefined){
   nextOutlineSlot=outlineIndex+1<WEEKLY_OUTLINE.length?outlineIndex+1:null;
   outlineSlots.delete(slotId);
  }
  quickSlots.delete(slotId);explicitlyScripted.delete(slotId);
  expanded=null;render();
  // On iPhone, new running-order slots usually appear below the fold.
  // Bring the exact completed ticket into view *after* the wizard closes;
  // never scroll a cancelled booking or change saved World state.
  const ticket=[...root.querySelectorAll<HTMLElement>(
   ".ppw-card[data-booking-slot-id]")].find(node=>node.dataset.bookingSlotId===slotId);
  ticket?.scrollIntoView({block:"center",inline:"nearest",behavior:"auto"});
  ticket?.querySelector<HTMLElement>(".ppw-card-open-zone")?.focus({preventScroll:true});
 }
 const suggestedCasts=new Map<string,EditorSegment>();
 function closeWizard(slotId:string,discardConfirmed=false){
  const pending=inProgressWizards.get(slotId);
  if(!pending){
   if(discardConfirmed&&editBaseline?.slotId===slotId&&editBaseline.revision===view?.worldRevision){
    matches=editBaseline.matches;segments=editBaseline.segments;order=editBaseline.order;
    dirty=editBaseline.dirty;pendingRequestId=editBaseline.requestId;
    openRunIns.clear();for(const id of editBaseline.openRunIns)openRunIns.add(id);
    port.onDraftChange?.(dirty);error="";success="";
   }
   editBaseline=null;if(matches.has(slotId)||!guidedFor(slotId))slotBookingSteps.delete(slotId);expanded=null;render();[...root.querySelectorAll<HTMLElement>(".ppw-card[data-booking-slot-id]")].find(node=>node.dataset.bookingSlotId===slotId)?.querySelector<HTMLElement>(".ppw-card-open-zone")?.focus({preventScroll:true});return;
  }
  const match=matches.get(slotId),angle=segments.get(slotId);
  // A suggestion's own pre-filled cast (MPR11.9) is not the player's work,
  // so cancelling it untouched needs no discard confirmation.
  const untouchedSuggestion=angle!==undefined&&suggestedCasts.get(slotId)===angle;
  const hasParticipants=match?assignedIds(match).length>0:
   !untouchedSuggestion&&Boolean(angle?.actors.length||angle?.targets.length);
  if(hasParticipants&&!discardConfirmed){
   const kind=match?"match":"angle";
   void confirmAction("This "+kind+" is still being edited. Discard its participants and script?",{
    title:"Discard unfinished "+kind+"?",confirm:"Discard "+kind,destructive:true,
   }).then(accepted=>{if(accepted&&expanded===slotId)closeWizard(slotId,true);});
   return;
  }
  matches.delete(slotId);segments.delete(slotId);suggestedCasts.delete(slotId);
  order=order.filter(id=>id!==slotId);
  inProgressWizards.delete(slotId);
  quickSlots.delete(slotId);explicitlyScripted.delete(slotId);outlineSlots.delete(slotId);
  blueprintPickerOpen.delete(slotId);
  blueprintFamilies.delete(slotId);
  blueprintChoices.delete(slotId);
  stepByStep.delete(slotId);
  slotBookingSteps.delete(slotId);
  guidedPickerSlots.delete(slotId);
  dirty=pending.wasDirty;pendingRequestId=null;error="";success="";
  port.onDraftChange?.(dirty);expanded=null;render();root.querySelector<HTMLElement>(match?".ppw-action-match":".ppw-action-angle")?.focus({preventScroll:true});
 }
 function setMatch(slotId:string,next:EditorMatch,redraw=true){
  if(next.championshipId!==matches.get(slotId)?.championshipId||next.championshipContest||
   JSON.stringify(next.teams)!==JSON.stringify(matches.get(slotId)?.teams)){
   next={...next,storyOverride:undefined,storyClause:undefined};
  }
  if(next.contenderStakes){
   const individual=["SINGLES","TRIPLE_THREAT","FOUR_WAY","BATTLE_ROYAL"].includes(next.format);
   const target=view?.championships.find(c=>c.championshipId===next.contenderStakes!.championshipId);
   const ids=assignedIds(next);
   if(!individual||next.championshipId||next.tournamentId||next.titleOpportunityId||
    (target?.holderId&&ids.includes(target.holderId)))
    next={...next,contenderStakes:undefined};
  }
  if(next.matchStakes){
   if(next.format!=="SINGLES"||next.tournamentId||next.titleOpportunityId||
    next.championshipContest||next.storyClause||next.contenderStakes)
    next={...next,matchStakes:undefined};
  }
  if(next.elimination||next.format!=="SINGLES"&&next.format!=="TAG"&&next.format!=="TRIPLE_THREAT")
   next={...next,tempo:undefined,directive:undefined,afterBell:undefined};
  if(next.directive&&!acceptsDirective(next.directive,next.plannedFinish))next={...next,directive:undefined};
  if(next.afterBell==="TITLE_STAREDOWN"&&!next.championshipId||
   next.afterBell==="BEATDOWN"&&isNoWinnerMatchFinish(next.plannedFinish))next={...next,afterBell:undefined};
  for(const key of draftConsentFeedback.keys())if(key.startsWith(slotId+":"))draftConsentFeedback.delete(key);
  matches.set(slotId,next);markDirty();
  if(redraw)render();
 }
 const openMatchPsychology=new Set<string>();
 function matchPsychologyControls(m:EditorMatch){
  const triple=m.format==="TRIPLE_THREAT";
  if(m.elimination||m.format!=="SINGLES"&&m.format!=="TAG"&&!triple)return null;
  const psychology=el("div","ppw-guide-extra-content");
  const choices=Object.entries(triple?THREE_WAY_DIRECTIVES:MATCH_DIRECTIVES).filter(([key])=>
   acceptsDirective(key as MatchDirective,m.plannedFinish));
  const beats=Object.entries(AFTER_BELL).filter(([key])=>
   (key!=="TITLE_STAREDOWN"||Boolean(m.championshipId))&&
   (key!=="BEATDOWN"||!isNoWinnerMatchFinish(m.plannedFinish)));
  const pick=(label:string,value:string,items:readonly (readonly [string,string])[],change:(value:string)=>void)=>{
    const field=createChoiceDialog(label,value,items.map(([value,label])=>({value,label})),change,!mutable());
    field.classList.add("ppw-psychology-choice");return field;
   };
   psychology.append(
    pick("Pacing",m.tempo??"BALANCED",Object.entries(MATCH_TEMPOS),
     value=>edit(m,{tempo:value as MatchTempo})),
    pick("Directive",m.directive??"",[["","None"],...choices],
     value=>edit(m,{directive:value?value as MatchDirective:undefined})),
    ...triple?[el("p","ppw-angle-guidance",m.directive==="TECHNICAL_SHOWCASE"?"In-ring skill drives the three-way exchanges.":
     m.directive==="UNDERNEATH"?"A temporary pairing puts the third wrestler under pressure. Chemistry and presentation matter.":
     m.directive==="PROTECT_LOSER"?"A well-timed steal protects the losing side. Match craft matters.":
     "Choose a three-way direction. Flash pins and protected finishes also allow an opportunistic win.")]:[pick("After the bell",m.afterBell??"",[["","None"],...beats.map(([key,beat])=>
     [key,beat.label+" · "+beat.minutes+" min"] as const)],
     value=>edit(m,{afterBell:value?value as AfterBell:undefined}))],
    el("p","ppw-angle-guidance",m.tempo==="CAR_CRASH"?"More exertion and medical risk. Short, well-conditioned matches handle the pace best.":
    m.tempo==="SLOW_BURN"?"Rewards craft and longer matches. A short slot can leave the crowd waiting.":
    m.tempo==="SPRINT"?"Favors stamina and a short slot. Trying to hold the pace for longer can hurt execution.":
    triple?"Pacing affects execution and crowd response.":"Pacing and direction shape the performance. Choose a post-match beat to reserve one or two minutes."));
  if(m.afterBell)psychology.append(el("p","ppw-angle-guidance",
   afterBellMinutes(m.afterBell)+" minute"+(m.afterBell==="BEATDOWN"?"s":"")+" reserved after the bell."));
  return psychology;
 }
 function scriptWinner(match:EditorMatch,side:number){
  explicitlyScripted.add(match.slotId);
  setMatch(match.slotId,changeWinner(matches.get(match.slotId)??match,side));
 }
 function changeMatchFormat(match:EditorMatch,format:Format){
  if(format===match.format)return;
  const apply=()=>{
   if(!mutable()||matches.get(match.slotId)!==match)return;
   explicitlyScripted.delete(match.slotId);
   resetGuideScroll=true;
   setMatch(match.slotId,newEditorMatch(match.slotId,format));
  };
  if(assignedIds(match).length){
   void confirmAction("Changing match size will clear your selected wrestlers.",{
    title:"Change match size?",confirm:"Change size",
   }).then(accepted=>{if(accepted)apply();});
  }else apply();
 }
 function setStipulation(match:EditorMatch,stipulation:MatchStipulation){
  if((match.stipulation??"STANDARD")===stipulation)return;
  const next=changeMatchStipulation(match,stipulation);
  const changes:string[]=[];
  if(next.plannedFinish!==match.plannedFinish&&assignedIds(match).length)
   changes.push("change the finish to "+nice(next.plannedFinish));
  if(match.interference&&!next.interference)
   changes.push("remove the booked run-in because "+stipulationLabel(stipulation)+" does not allow outside interference");
  if(next.plannedLengthMinutes!==match.plannedLengthMinutes&&assignedIds(match).length)
   changes.push("extend the match to "+next.plannedLengthMinutes+" minutes");
  if(next.elimination&&!match.elimination&&assignedIds(match).length)
   changes.push("use elimination rules");
  if(changes.length){
   void confirmAction("These match rules will "+changes.join(", ")+".",{
    title:"Change match rules?",confirm:"Change rules",
   }).then(accepted=>{
    if(accepted&&mutable()&&matches.get(match.slotId)===match)setMatch(match.slotId,next);
   });
   return false;
  }
  setMatch(match.slotId,next);
 }
 function changeSize(match:EditorMatch,count:number,size?:number){
  try{setMatch(match.slotId,resizeMatch(match,count,size));}
  catch(e){error=errorText(e);render();}
 }
 function addSkeletonSlot(slot:SkeletonSlot){
  if(!mutable()||expanded!==null)return;
  const id=(slot.kind==="MATCH"?"match-":"angle-")+crypto.randomUUID();
  if(slot.kind==="MATCH"){
   matches.set(id,{...newEditorMatch(id,slot.format),plannedLengthMinutes:slot.minutes,winnerSide:null});
   guidedPickerSlots.add(id);
  }else{
   const previous=slot.afterMatchIndex===undefined?null:order[slot.afterMatchIndex]??null;
   segments.set(id,{...newEditorSegment(id,slot.format),durationMinutes:slot.minutes,
    sourceMatchSlotId:previous&&matches.has(previous)?previous:null});
  }
  slotBookingSteps.set(id,"SETUP");
  order.push(id);
  expanded=id;
  startWizard(id);
 }
 async function loadSkeletons(){
  if(!port.skeletons||skeletonBusy)return;
  skeletonBusy=true;skeletonError="";render();
  try{skeletons=await port.skeletons();}
  catch(error){skeletonError=errorText(error);}
  finally{skeletonBusy=false;render();}
 }
 async function updateSkeleton(action:unknown){
  if(!view||!skeletons||!port.changeSkeleton||!mutable()||dirty||skeletonBusy)return;
  skeletonBusy=true;skeletonError="";render();
  try{
   const key=JSON.stringify(action);
   if(skeletonRequest?.key!==key)skeletonRequest={key,id:crypto.randomUUID()};
   const reply=await port.changeSkeleton({action,requestId:skeletonRequest.id,expectedRevision:skeletons.revision});
   skeletonRequest=null;
   if(reply.status==="STALE")skeletonError="The draft changed. Check the saved card and try again.";
   else await load();
   if(port.skeletons)skeletons=await port.skeletons();
  }catch(error){skeletonError=errorText(error);}
  finally{skeletonBusy=false;render();}
 }
 let delegateOpen=false,suggestionVisible=false;
 let bookerTone:HeadBookerTone|null=null;
 let bookerNoteText:{adviser:"BRICK"|"SYBLE";text:string}|null=null;
 // MPR11.9 3.2c: an optional tone for this card replaces the adviser's default style.
 function toneChoices(blocked:boolean){
  const group=el("div","ppw-booker-tones");
  group.setAttribute("role","group");group.setAttribute("aria-label","Booking approach");
  const options:[HeadBookerTone|null,string][]=[[null,rightHandName(activeRightHandCharacter(view?.rightHand))==="Your Right Hand"?
   "Their own style":rightHandName(activeRightHandCharacter(view?.rightHand))+"’s own style"],
   ...HEAD_BOOKER_TONES.map(tone=>[tone,HEAD_BOOKER_TONE_LABELS[tone]] as [HeadBookerTone,string])];
  for(const [tone,label] of options){
   const pick=button(label,()=>{bookerTone=tone;render();},blocked||saving);
   pick.classList.add("ppw-booker-tone");
   pick.setAttribute("aria-pressed",String(bookerTone===tone));
   group.append(pick);
  }
  return group;
 }
 async function suggestCard(){
  if(!view||!mutable()||view.ready||order.length||dirty||!port.previewHeadBooker)return;
  const origin=view,requestId=crypto.randomUUID();
  saving=true;error="";render();
  try{
   const draft=await port.previewHeadBooker({requestId,expectedRevision:origin.worldRevision,tone:bookerTone});
   if(suspended||view!==origin||draft.requestId!==requestId||draft.showId!==origin.showId||
     draft.revision!==view.worldRevision||dirty||order.length||!root.isConnected)return;
   if(draft.reason!==undefined){error=draft.reason;return;}
   const bouts=draft.matches.map(m=>restoreEditorMatch(m.slotId,m.payload));
   const angles=draft.segments.map(a=>({...restoreEditorSegment(a.slotId,a.payload),programmeId:a.programmeId}));
   // MPR11.9: keep any loaded drawing details and add the suggestion's own,
   // so the box office forecast shows on an unsaved AI card too.
   for(const p of draft.selected)roster.set(p.personId,{...roster.get(p.personId),...p,available:true,reason:"AVAILABLE"});
   for(const m of bouts){matches.set(m.slotId,m);explicitlyScripted.add(m.slotId);}
   for(const a of angles)segments.set(a.slotId,a);
   order=draft.runningOrder;
   markDirty();delegateOpen=false;suggestionVisible=true;
   bookerNoteText=draft.note&&draft.adviser?{adviser:draft.adviser,text:draft.note}:null;
   success=rightHandName(activeRightHandCharacter(view?.rightHand))+" · Unsaved suggestion for your roster and "+draft.target+" min slot. "+
    draft.minutes+" min planned. "+(draft.approvals?draft.approvals+" approval(s) to review after saving. ":"")+
    (draft.unmet?draft.unmet+" commitment(s) still to cover. ":"")+"Edit or save to review.";
  }catch(e){error=errorText(e);}
  finally{saving=false;render();}
 }
 async function load(){
  firstTalentPage=null;
  loading=true;render();
  try{
   view=await port.load();
   stableChoices=null;
   specialOwned=null;
   firstTalentPage=null;
    // A new World week may activate signed renewals; discard stale contract IDs.
    roster.clear();
    matches=new Map();segments=new Map();
   quickSlots.clear();explicitlyScripted.clear();outlineSlots.clear();
   nextOutlineSlot=null;
   order=view.slots.map(x=>x.slotId);
   for(const slot of view.slots){
    if(slot.kind==="MATCH")
     matches.set(slot.slotId,{...restoreEditorMatch(slot.slotId,slot.payload),
       programmeId:(()=>{
       const linkedId=(view.matchProgrammeLinks??[])
        .find(x=>x.slotId===slot.slotId)?.programmeId;
       return view.programmes.find(p=>p.programmeId===linkedId&&
        (p.programmeFormat??"RIVALRY")!=="RIVALRY")?.programmeId??null;
      })()});
    else segments.set(slot.slotId,{
     ...restoreEditorSegment(slot.slotId,slot.payload),
     programmeId:view.programmeLinks.find(x=>x.slotId===slot.slotId)?.programmeId??null,
    });
   }
   // Selecting an established team must show actual wrestler names without
   // two extra talent queries; the canonical card continues storing IDs.
   for(const team of [...(view.bookableTeams??[]),...(view.bookableTrios??[])]){
    for(const member of team.members){
     const old=roster.get(member.personId);
     roster.set(member.personId,{...old,personId:member.personId,
      contractId:member.contractId,name:member.name,
      division:old?.division??null,available:true,reason:"AVAILABLE",
      appearanceFee:member.appearanceFee,creativeControl:member.creativeControl,
      workingConnections:member.workingConnections??old?.workingConnections});
    }
   }
   for(const bout of view.tournamentBouts??[]){
    for(const side of bout.teams?.flatMap(team=>team.members)??[bout.personA,bout.personB]){
     const old=roster.get(side.personId);
     roster.set(side.personId,{...old,personId:side.personId,
      contractId:side.contractId,name:side.name,
      division:old?.division??null,available:true,reason:"AVAILABLE",
      appearanceFee:side.appearanceFee,creativeControl:side.creativeControl});
    }
   }
   // Rights were verified for this show week by the existing programme read.
   // Reuse them in the editor; never invent a contract for an unavailable rival.
   for(const feud of view.programmes??[]){
    for(const person of feud.cast??[]){
     if(!person.contractId)continue;
     const prior=roster.get(person.personId);
     roster.set(person.personId,{...prior,personId:person.personId,
      name:person.name,contractId:person.contractId,
      division:prior?.division??null,available:true,reason:"AVAILABLE",
      alignment:person.alignment??prior?.alignment,
      primaryStyle:person.primaryStyle??prior?.primaryStyle,
      presentation:person.presentation??prior?.presentation,
      momentum:person.momentum??prior?.momentum,
      appearanceFee:person.appearanceFee??prior?.appearanceFee??null,
      creativeControl:person.creativeControl??prior?.creativeControl??null});
    }
   }
   for(const p of view.selectedPeople){
    const prior=roster.get(p.personId);
    roster.set(p.personId,{...prior,personId:p.personId,name:p.name,
     division:p.division,alignment:p.alignment??prior?.alignment??null,
     primaryStyle:p.primaryStyle??prior?.primaryStyle,momentum:p.momentum??prior?.momentum,
     contractId:p.contractId??prior?.contractId??"",appearanceFee:p.appearanceFee,
     creativeControl:p.creativeControl,
     available:prior?.available??false,reason:prior?.reason??"BOOKED",
     inRingQuality:p.inRingQuality,matchCraft:p.matchCraft,presentation:p.presentation,
     popularity:p.popularity??prior?.popularity,recognition:p.recognition??prior?.recognition,
     localFollowing:p.localFollowing??prior?.localFollowing,
     merchandise:p.merchandise,
     stamina:p.stamina,safety:p.safety,fatigue:p.fatigue,wear:p.wear,
     workingConnections:p.workingConnections??prior?.workingConnections});
   }
   expanded=null;dirty=false;needsRevisionRefresh=false;suggestionVisible=false;delegateOpen=false;
   pendingRequestId=null;error="";success="";
   port.onDraftChange?.(false);
   if(!initialProgrammeFocusDone){
    initialProgrammeFocusDone=true;
    const selected=view.programmes.find(p=>p.programmeId===port.focusProgrammeId);
    const booking=selected&&view.canEdit&&port.focusBlueprintBeat?
     startBlueprintBeatBooking("beat-"+crypto.randomUUID(),port.focusBlueprintBeat,selected,
      new Set([...matches.values()].flatMap(assignedIds))):null;
    if(booking){
     const slotId=booking.type==="MATCH"?booking.match.slotId:booking.angle.slotId;
     applyBlueprintBooking(slotId,booking);
     slotBookingSteps.set(slotId,"CAST");
     order.push(slotId);expanded=slotId;startWizard(slotId);
    }else if(selected&&view.canEdit&&port.focusProgrammeIdeaKind){
     const recommended=recommendProgrammeAngles(selected).find(idea=>
      idea.kind===port.focusProgrammeIdeaKind);
     if(recommended){
      const slotId="angle-"+crypto.randomUUID();
      segments.set(slotId,programmeAngleIdeaStarter(selected,slotId,recommended));
      slotBookingSteps.set(slotId,"CAST");
      order.push(slotId);expanded=slotId;startWizard(slotId);
     }
    }
   }
   return true;
  }catch(e){error=errorText(e);return false;}
  finally{loading=false;render();}
 }
 async function findTalent(query:string,append=false){
  if(!picker)return;
  const request=picker;
  const sequence=++talentRequestSequence;
  const cursor=append?request.cursor:null;
  if(!append)request.searchDraft=query;
  request.searching=true;error="";render();
  try{
   const page=await (!query&&!append?initialTalentPage():port.talent(query,cursor));
   if(picker!==request||sequence!==talentRequestSequence)return;
   picker.query=query;picker.items=append?[...picker.items,...page.talent]:page.talent;
   picker.cursor=page.cursor;
   for(const p of page.talent)roster.set(p.personId,{...p});
   for(const pair of page.pairings??[]){
    if(pairingNotes.size>=320)pairingNotes.delete(pairingNotes.keys().next().value!);
    pairingNotes.set(pairingKey(pair.person_id,pair.other_id),pair);
   }
  }catch(e){
   if(picker===request&&sequence===talentRequestSequence)error=errorText(e);
  }finally{
   if(picker===request&&sequence===talentRequestSequence){request.searching=false;render();}
  }
 }
 function pickFor(slotId:string,side:number,member:number){
  pickerOpener="CAST:"+side+":"+member;
  picker={slotId,side,member,query:"",cursor:null,items:[],sort:"POPULARITY",division:"ALL"};
  render();
  void findTalent("");
 }
 function startQuickMatch(outlineIndex?:number){
  if(!mutable()||expanded!==null)return;
  const id="match-"+crypto.randomUUID();
  const match=newEditorMatch(id,"SINGLES");
  if(outlineIndex!==undefined){
   match.plannedLengthMinutes=WEEKLY_OUTLINE[outlineIndex]!.minutes;
   outlineSlots.set(id,outlineIndex);
  }
  matches.set(id,match);
  guidedPickerSlots.add(id);quickSlots.add(id);
  slotBookingSteps.set(id,"CAST");
  order.push(id);expanded=id;
  startWizard(id);
  pickFor(id,0,0);
 }
 async function startFocusedBooking(kind:"MATCH"|"ANGLE"){
  if(!focusedPerson||!view?.canEdit||saving||focusBusy)return;
  const person=focusedPerson;
  focusBusy=true;error="";render();
  try{
   // A dossier describes today's World, not necessarily the show's week.
   // The canonical show-scoped talent RPC verifies exact signed rights.
   const result=await port.talent(person.name,null);
   const eligible=result.talent.find(p=>p.personId===person.personId);
   if(!eligible||!eligible.available){
    error=person.name+" cannot be booked for this show's week. Check "+
     "contract dates, medical clearance and the show schedule.";
    return;
   }
   if(kind==="MATCH"&&[...matches.values()].some(m=>
    assignedIds(m).includes(person.personId))){
    error=person.name+" is already in a match on this card.";
    return;
   }
   const pick={personId:eligible.personId,contractId:eligible.contractId};
   roster.set(eligible.personId,{...eligible});
   const id=(kind==="MATCH"?"match-":"angle-")+crypto.randomUUID();
   if(kind==="MATCH"){
    matches.set(id,assignPerformer(newEditorMatch(id,"SINGLES"),0,0,pick));
    guidedPickerSlots.add(id);
   }else{
    // A promo starts with a verified speaker; the booker still scripts it.
    segments.set(id,addSegmentPerson(newEditorSegment(id,"PROMO"),"actors",pick));
   }
   focusedPerson=null;order.push(id);expanded=id;
   slotBookingSteps.set(id,"CAST");
   resetGuideScroll=true;startWizard(id);
  }catch(e){error=errorText(e);}
  finally{focusBusy=false;render();}
 }
 async function startEarnedTitleChallenge(){
  if(!focusedChallenge||!view?.canEdit||saving||focusBusy)return;
  const focus=focusedChallenge;focusBusy=true;error="";render();
  try{
   const title=view.championships.find(t=>
    t.championshipId===focus.championshipId&&t.division==="SINGLES");
   if(!title||!focus.titleOpportunityDefence&&(title.vacant||title.holderId!==focus.holderId)){
    error="The championship holder changed. Reopen My Champions to "+
     "check the real current challenger and title status.";
    return;
   }
   if([focus.holderId,focus.challengerId].some(personId=>
     [...matches.values()].some(m=>assignedIds(m).includes(personId)))){
    error="One of these wrestlers is already in a match on this card.";
    return;
   }
   // A ranking never grants booking rights. Revalidate the actual signed
   // agreements and medical clearance for this selected show's week.
   const pages=await Promise.all([focus.holderName,focus.challengerName]
    .map(name=>port.talent(name,null)));
   const ids=[focus.holderId,focus.challengerId];
   const selected=pages.map((page,i)=>page.talent.find(x=>
    x.personId===ids[i]&&x.available));
   if(selected.some(x=>!x)){
    error="The champion or challenger is unavailable for this show's week. "+
     "Check contract dates and medical clearance.";
    return;
   }
   const [champ,challenger]=selected;
   if(!champ||!challenger||champ.division!==challenger.division||
      title.bookingDivision&&title.bookingDivision!==champ.division){
    error="These wrestlers cannot challenge for the same championship division.";
    return;
   }
   roster.set(champ.personId,{...champ});
   roster.set(challenger.personId,{...challenger});
   const id="match-"+crypto.randomUUID();
   let match=newEditorMatch(id,"SINGLES");
   match=assignPerformer(match,0,0,{personId:champ.personId,contractId:champ.contractId});
   match=assignPerformer(match,1,0,{personId:challenger.personId,contractId:challenger.contractId});
   matches.set(id,{...match,championshipId:focus.titleOpportunityDefence?undefined:focus.championshipId,
    titleOpportunityId:focus.titleOpportunityId,titleOpportunityDefence:focus.titleOpportunityDefence});
   guidedPickerSlots.add(id);
   focusedChallenge=null;order.push(id);expanded=id;
   slotBookingSteps.set(id,"CAST");resetGuideScroll=true;startWizard(id);
   // Only the manager's final confirmation and Save may persist this match.
  }catch(e){error=errorText(e);}
  finally{focusBusy=false;render();}
 }
 function wrongBookingDivision(candidate:TalentPage["talent"][number],match:EditorMatch,side:number,member:number){
  // The same match division rule applies to every canonical match family.
  if(candidate.division!=="MEN"&&candidate.division!=="WOMEN")return "No booking division";
  const titleDivision=view?.championships.find(title=>title.championshipId===match.championshipId)?.bookingDivision;
  if(titleDivision&&titleDivision!==candidate.division)return "Championship division mismatch";
  const partners=match.teams.flatMap((team,sideIndex)=>team.flatMap((pick,memberIndex)=>
   pick&&(side!==sideIndex||member!==memberIndex)?[roster.get(pick.personId)?.division]:[]));
  const divisions=new Set(partners.filter(value=>value==="MEN"||value==="WOMEN"));
  return divisions.size===1&&!divisions.has(candidate.division)?"Match division mismatch":null;
 }
 function chooseTalent(p:TalentPage["talent"][number]){
  if(!picker||!p.available)return;
  if(picker.role==="RUN_IN"){
   const match=matches.get(picker.slotId);
   if(!match||match.winnerSide===null||isNoWinnerMatchFinish(match.plannedFinish))return;
   if(assignedIds(match).includes(p.personId)){
    error="A run-in needs someone outside the match.";render();return;
   }
   setMatch(match.slotId,{...match,interference:{
    personId:p.personId,contractId:p.contractId,
    aidedSide:match.winnerSide===0?"A":"B",plannedOutcome:"SUCCESS"
   }});
   picker=null;render();return;
  }
  if(picker.role){
   const current=segments.get(picker.slotId);
   if(!current)return;
   try{
    segments.set(current.slotId,addSegmentPerson(current,picker.role,{
     personId:p.personId,contractId:p.contractId}));
    picker=null;markDirty();render();
   }catch(e){error=errorText(e);render();}
   return;
  }
  const target=matches.get(picker.slotId);
  if(!target)return;
  if(wrongBookingDivision(p,target,picker.side,picker.member))return;
  const current=target.teams[picker.side]?.[picker.member];
  const used=[...matches.values()].flatMap(m=>assignedIds(m));
  if(used.includes(p.personId)&&current?.personId!==p.personId){
   error="A wrestler can only compete in one match per show";render();return;
  }
  let resetSearch=false;
  try{
   const updated=assignPerformer(target,picker.side,picker.member,{
    personId:p.personId,contractId:p.contractId});
   if(guidedPickerSlots.has(picker.slotId)){
    // The WGM-inspired selector stays open while the booker fills both
    // sides; switching tabs never reloads the same bounded roster page.
    const next=updated.teams.flatMap((team,side)=>team.map((member,index)=>
     member?null:{side,index})).find(x=>x!==null);
    if(next){
     picker.side=next.side;picker.member=next.index;
     resetSearch=Boolean(picker.query||picker.searchDraft||picker.searching);
     if(resetSearch){picker.query="";picker.searchDraft="";picker.cursor=null;picker.items=[];}
    }
    else{
     if(quickSlots.has(target.slotId)){
      slotBookingSteps.set(target.slotId,"OUTCOME");resetGuideScroll=true;
     }
     picker=null;
    }
   }else picker=null;
   if(current?.personId!==p.personId)explicitlyScripted.delete(target.slotId);
   matches.set(target.slotId,updated);markDirty();
   if(resetSearch)void findTalent("");else render();
  }catch(e){error=errorText(e);render();}
 }
 function chooseRunInTalent(slotId:string){
  pickerOpener="RUN_IN";
  picker={slotId,side:0,member:0,role:"RUN_IN",query:"",cursor:null,items:[],
   sort:"POPULARITY",division:"ALL"};
  render();void findTalent("");
 }
 function chooseSegmentTalent(slotId:string,role:"actors"|"targets"){
  pickerOpener=role;
  picker={slotId,side:role==="actors"?0:1,member:0,role,query:"",cursor:null,
   items:[],sort:"POPULARITY",division:"ALL"};
  const linked=view?.programmes.find(p=>p.programmeId===segments.get(slotId)?.programmeId);
  // A SOLO story contains no programme opponent. When a scene really
  // needs a target, open the full eligible roster instead of trapping the
  // picker inside the sole protagonist's storyline cast.
  const outsideStory=role==="targets"&&linked?.programmeFormat!=="RIVALRY";
  picker.showOther=!linked||!linked.cast?.length||outsideStory;
  render();if(picker.showOther)void findTalent("");
 }
 async function loadStableChoices(){
  if(stableChoices!==null||stableChoicesLoading||!port.stableChoices)return;
  stableChoicesLoading=true;
  try{
   stableChoices=await port.stableChoices();
   for(const stable of stableChoices)for(const member of stable.members??[]){
    const old=roster.get(member.personId);
    roster.set(member.personId,{...old,personId:member.personId,
     name:member.name,contractId:member.contractId,
     division:old?.division??null,available:true,reason:"AVAILABLE"});
   }
  }catch(e){error=errorText(e);stableChoices=[];}
  finally{stableChoicesLoading=false;render();}
 }
 async function loadSpecialMoments(){
  if(specialOwned!==null||specialBusy||!port.specialMoments)return;
  specialBusy=true;render();
  try{specialOwned=await port.specialMoments();error="";}
  catch(e){error=errorText(e);}
  finally{specialBusy=false;render();}
 }
 function editSegment(s:EditorSegment,patch:Partial<EditorSegment>){
  segments.set(s.slotId,{...s,...patch});markDirty();render();
 }
 function edit(match:EditorMatch,patch:Partial<EditorMatch>){
  setMatch(match.slotId,{...(matches.get(match.slotId)??match),...patch});
 }
 async function save(alsoConfirm=false){
  if(!mutable()||!view||needsRevisionRefresh)return;
  let savedRevision:number|null=null;
  try{
   if(inProgressWizards.size)
    throw new Error("Complete or cancel the open booking before saving the running order.");
   const incomplete=order.map((slotId,index)=>({index,slotId,match:matches.get(slotId),angle:segments.get(slotId)}))
    .find(x=>x.match&&!matchCastingReadiness(x.match).complete||
     x.angle&&!angleCastingReadiness(x.angle).complete);
   if(incomplete){
    throw new Error("Slot "+(incomplete.index+1)+": "+
     (incomplete.match?matchCastingReadiness(incomplete.match).hint:
      angleCastingReadiness(incomplete.angle!).hint));
   }
   const segmentPayloads=[...segments.values()].map(s=>{
    try{return {slotId:s.slotId,payload:buildEditorSegment(s),programmeId:s.programmeId};}
    catch(e){throw new Error("Slot "+(order.indexOf(s.slotId)+1)+" (angle): "+errorText(e));}
   });
   const payloads=[...matches.values()].map(m=>{
    try{return {slotId:m.slotId,payload:buildBookedMatch(m),
       programmeId:m.programmeId??null};}
    catch(e){throw new Error("Slot "+(order.indexOf(m.slotId)+1)+" (match): "+errorText(e));}
   });
   if(!payloads.length)throw new Error("Book at least one match");
   const usedMinutes=payloads.reduce((n,m)=>n+m.payload.plannedLengthMinutes+afterBellMinutes(m.payload.afterBell),0)+
    segmentPayloads.reduce((n,a)=>n+(a.payload.durationMinutes??5),0);
   const limit=view.programme?view.programme.limitMinutes:view.bookingClass==="REGULAR"?120:null;
   if(limit!==null&&usedMinutes>limit)
    throw new Error("Your card needs "+usedMinutes+" minutes but only has "+limit+". Reduce match or angle durations.");
   const all=payloads.flatMap(m=>m.payload.participants.map(p=>p.personId));
   if(new Set(all).size!==all.length)
    throw new Error("One wrestler cannot be in two matches");
   saving=true;error="";success="";render();
   const requestId=pendingRequestId??(pendingRequestId=crypto.randomUUID());
   const result=await port.save({requestId,expectedRevision:view.worldRevision,
    matches:payloads,segments:segmentPayloads,runningOrder:order});
   if(result.status==="STALE"){
    // World revision is shared between promotions. Never discard a player's
    // locally authored card just because a rival negotiated a contract.
    pendingRequestId=null;
    needsRevisionRefresh=true;
    await refreshRevisionKeepingDraft();
    return;
   }
   if(result.status!=="APPLIED"&&result.status!=="REPLAYED")
    throw new Error("The booking command was not confirmed. Keep your draft and retry.");
   const previous=result.status;
   if(await load()){
    savedRevision=result.revision;
    success=previous==="REPLAYED"?"Booking already saved":"Show card saved";
   }else
    error="The booking was accepted, but its refreshed card could not load. Retry without changing your selections.";
  }catch(e){error=errorText(e);}
  finally{saving=false;render();}
  if(alsoConfirm&&savedRevision!==null){
   // Another tab can replace the saved card before the refresh returns.
   // Confirm only the exact World revision returned by this save receipt.
   if(view?.worldRevision!==savedRevision){
    error="Draft saved. The World has changed. Review the current card before confirming.";
    render();
   }else await confirm(true);
  }
 }
 /** Finales are only authoritatively planned after this exact angle is saved
  * and linked to an active Programme. A failed network response replays the
  * original command receipt; no accidental second ledger write or finale.
  */
 async function planStorylineFinale(slotId:string,programmeId:string,payoff:ProgrammePayoff){
  if(!view||dirty||saving||!view.canEdit||!port.planFinale)return;
  if(!view.slots.some(s=>s.slotId===slotId&&s.kind==="SEGMENT")||
   !view.programmeLinks.some(x=>x.slotId===slotId&&x.programmeId===programmeId)){
   error="Save this angle with its active storyline before choosing the ending.";
   render();return;
  }
  const fingerprint=JSON.stringify({slotId,programmeId,payoff});
  const prior=finaleRequests.get(slotId);
  const requestId=prior?.fingerprint===fingerprint?
   prior.requestId:crypto.randomUUID();
  finaleRequests.set(slotId,{fingerprint,requestId});
  saving=true;error="";success="";render();
  try{
   const result=await port.planFinale({requestId,expectedRevision:view.worldRevision,
    programmeId,showId:view.showId,slotId,payoff}) as {status?:string};
   if(result.status==="STALE"){
    finaleRequests.delete(slotId);
    await load();
    error="Another manager changed the World. Review this saved scene before setting its ending.";
    return;
   }
   if(result.status!=="APPLIED"&&result.status!=="REPLAYED")
    throw new Error("The storyline finale was not confirmed. Retry with your saved choice.");
   finaleRequests.delete(slotId);
   if(await load())
    success="Rivalry ending planned. Only the on-air scene can finish this story.";
   else
    error="The ending was planned, but the refreshed card could not load. Reload the card.";
  }catch(e){error=errorText(e);}
  finally{saving=false;render();}
 }
 async function refreshRevisionKeepingDraft(){
  if(!view||!dirty||!needsRevisionRefresh)return;
  const prior=view;
  firstTalentPage=null;
  try{
   const fresh=await port.load();
   const changed=hasConcurrentCardChange(prior,fresh);
   view=fresh;
   firstTalentPage=null;
   for(const person of fresh.selectedPeople){
    const existing=roster.get(person.personId);
    roster.set(person.personId,{...existing,personId:person.personId,
     name:person.name,division:person.division,alignment:person.alignment??existing?.alignment??null,
     contractId:person.contractId??existing?.contractId??"",
     appearanceFee:person.appearanceFee??existing?.appearanceFee,
     creativeControl:person.creativeControl??existing?.creativeControl,
     available:existing?.available??false,
     reason:existing?.reason??"BOOKED",
     inRingQuality:person.inRingQuality,matchCraft:person.matchCraft,
     popularity:person.popularity??existing?.popularity,recognition:person.recognition??existing?.recognition,
     localFollowing:person.localFollowing??existing?.localFollowing,
     merchandise:person.merchandise,
     presentation:person.presentation,stamina:person.stamina,
     safety:person.safety,fatigue:person.fatigue,wear:person.wear});
   }
   needsRevisionRefresh=false;
   error=changed?
    "This show's saved card changed elsewhere. Your unsaved booking is still here. Review it before choosing Save card to replace the latest version.":
    "Another manager changed the World. Your unsaved booking is preserved. Review it and choose Save card again.";
   port.onDraftChange?.(true);
  }catch(e){
   error="Could not check the new World revision. Your unsaved booking is preserved. "+
    errorText(e);
  }finally{render();}
 }
 async function requestAgreement(slotId:string,personId:string){
  if(!mutable()||!view||dirty||view.ready||!port.requestCreativeConsent)return;
  saving=true;error="";success="";render();
  try{
   const response=await port.requestCreativeConsent({
    slotId,personId,requestId:crypto.randomUUID(),
    expectedRevision:view.worldRevision
   }) as {status?:string;result?:{decision?:string}};
   const current=await load();
   if(response.status==="STALE")
    error="The card has changed. Review the latest terms before asking again.";
   else if(!current)
    error="Consent reply received but the card could not be refreshed. Reload before proceeding.";
   else if(response.status!=="APPLIED"&&response.status!=="REPLAYED")
    error="Consent was not confirmed. Review the latest terms.";
   else success=response.result?.decision==="DECLINED"?
    "The wrestler declined these terms. You can change the proposed match.":
    "The wrestler has agreed to the match as written.";
  }catch(e){error=errorText(e);}
  finally{saving=false;render();}
 }
 async function requestDraftAgreement(m:EditorMatch,personId:string){
  const feedbackKey=m.slotId+":"+personId;
  const name=roster.get(personId)?.name??personId;
  const record=(text:string,failed:boolean)=>{
   draftConsentFeedback.set(feedbackKey,{name,text,failed});
   error="";success="";render();
  };
  if(!view||!dirty||!mutable()||view.ready||!port.requestCreativeConsent){
   error="The draft cannot be discussed now. Review the current card and try again.";
   record(error,true);return;
  }
  if(!matchCastingReadiness(m).complete){
   error="Complete the match before requesting approval.";record(error,true);return;
  }
  let proposedMatch:ReturnType<typeof buildBookedMatch>;
  try{proposedMatch=buildBookedMatch(m);}
  catch(e){error=errorText(e);record(error,true);return;}
  draftConsentFeedback.delete(feedbackKey);
  saving=true;error="";success="";render();
  try{
   const response=await port.requestCreativeConsent({
    slotId:m.slotId,personId,proposedMatch,requestId:crypto.randomUUID(),
    expectedRevision:view.worldRevision
   }) as {status?:string;result?:{decision?:string}};
   // The consent command advances the World revision. Preserve the complete
   // unsaved booking, including unrelated segments, on a revision refresh.
   needsRevisionRefresh=true;await refreshRevisionKeepingDraft();
   if(response.status==="STALE")
    error="The World changed. Your draft is intact; review before asking again.";
   else if(response.status!=="APPLIED"&&response.status!=="REPLAYED")
    error="Agreement was not confirmed. Your draft is preserved.";
   else{
    error="";
    success=response.result?.decision==="DECLINED"?
     "Wrestler declined this exact script. Try another finish or opponent.":
     "Wrestler agreed to this draft. Save the exact match to keep approval.";
   }
  }catch(e){error=errorText(e);}
  finally{
   saving=false;
   const response=error||success||"Consent was not confirmed. Review the match.";
   record(response,Boolean(error)||response.toLowerCase().includes("declined"));
  }
 }
 async function confirm(draftSaved=false){
  if(!mutable()||!view||dirty||view.ready||!port.confirmReady)return;
  saving=true;error="";success="";render();
  try{
   const revision=view.worldRevision;
   if(pendingConfirmation?.revision!==revision)
    pendingConfirmation={requestId:crypto.randomUUID(),revision};
   const response=await port.confirmReady({
    requestId:pendingConfirmation.requestId,expectedRevision:revision,
   });
   const loaded=await load();
   if(response.status==="STALE"){
    pendingConfirmation=null;
    error="The show has changed. Review the latest lineup and confirm again.";
   }else if(!loaded)
    error="Confirmation response received but the card could not refresh. Reload and verify readiness.";
   else if(response.status==="APPLIED"||response.status==="REPLAYED"){
    pendingConfirmation=null;
    success="Your card is confirmed for the weekly deadline";
   }else{
    pendingConfirmation=null;
    error="The show was not confirmed. Review and try again.";
   }
  }catch(e){error=errorText(e);}
  finally{
   if(draftSaved&&error)error="Draft saved. "+error;
   saving=false;render();
  }
 }
 let pickerOpener:string|null=null;
 let activeEditShade:HTMLElement|null=null;
 let activePickerShade:HTMLElement|null=null;
 let suspended=false;
 let editScroll=0;
 function suspend(){
  suspended=true;
  const editor=activeEditShade?.querySelector<HTMLElement>(".ppw-card-edit-sheet");
  editScroll=editor?.querySelector<HTMLElement>(".ppw-v22-editor-scroll")?.scrollTop??editor?.scrollTop??0;
  activeEditShade?.remove();activePickerShade?.remove();
  activeEditShade=activePickerShade=null;
  root.inert=false;
 }
 function render(){
  if(suspended)return;
  // Keep one modal per mounted editor. Foreground sheets are portalled out
  // of the scrolling card and its animated containing block.
  const priorModal=activeEditShade?.querySelector<HTMLElement>(".ppw-card-edit-sheet")??null;
  const previousPicker=activePickerShade?.querySelector<HTMLElement>(".ppw-sheet")??null;
  const activeElement=document.activeElement as HTMLElement|null;
  const previousPickerFocus=activeElement&&previousPicker?.contains(activeElement)?activeElement:null;
  const previousEditorFocus=activeElement&&priorModal?.contains(activeElement)?activeElement:null;
  const previousPickerRole=previousPicker?.dataset.castingPosition;
  const previousPickerScroll=previousPicker?.scrollTop??0;
  const searchWasFocused=previousPickerFocus instanceof HTMLInputElement&&previousPickerFocus.type==="search";
  const selection=searchWasFocused?[previousPickerFocus.selectionStart,previousPickerFocus.selectionEnd] as const:null;
  const restoreFocus=(container:HTMLElement,previous:HTMLElement|null,fallback:HTMLElement|null)=>{
   const label=previous?.getAttribute("aria-label")??previous?.textContent;
   const replacement=label?[...container.querySelectorAll<HTMLElement>(
    "button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),summary")]
    .find(node=>node.tagName===previous?.tagName&&
     (node.getAttribute("aria-label")??node.textContent)===label&&node.getClientRects().length>0):null;
   (replacement??fallback)?.focus({preventScroll:true});
  };
  const previousScroll=resetGuideScroll?0:priorModal?.querySelector<HTMLElement>(".ppw-v22-editor-scroll")?.scrollTop??priorModal?.scrollTop??editScroll;
  editScroll=0;
  resetGuideScroll=false;
  activeEditShade?.remove();activeEditShade=null;
  activePickerShade?.remove();activePickerShade=null;
  root.inert=false;root.replaceChildren();
  root.classList.add("ppw-editor","ppw-card-booking");
  root.dataset.broadcastPackage=broadcastPackageClass(view?.broadcastPackage);
  root.classList.toggle("ppw-editing-card",expanded!==null);
  if(!expanded)editBaseline=null;
  const top=el("header","ppw-top ppw-v22-booking-top");
  const bookingNav=el("div","ppw-v22-booking-nav");
  const heading=el("div","ppw-v22-booking-heading");
  const title=el("h1","","Booking Room");title.setAttribute("aria-label","The Card");
  heading.append(el("span","ppw-pulse-booking-kicker","CREATIVE / SHOW PRODUCTION"),title);
  bookingNav.append(heading);
  if(port.back||port.openPlanner)bookingNav.append(button(port.back?"← Back":"← Planner",
   ()=> (port.back??port.openPlanner)?.(),saving,"ppw-card-back"));
  top.append(bookingNav);
  if(dirty&&needsRevisionRefresh&&!saving)
   top.append(button("Refresh booking status (keep edits)",()=>{
    void refreshRevisionKeepingDraft();
   },false,"ppw-card-retry-status"));
  if(dirty&&!saving){
   const actions=document.createElement("details");
   actions.className="ppw-card-edit-actions";
   actions.append(el("summary","","Card actions"),button("Discard unsaved edits",async()=>{
    if(await confirmAction("The last saved version of the show will reopen.",{
     title:"Discard unsaved edits?",confirm:"Discard edits",destructive:true,
    }))void load();
   },false,"ppw-card-discard"));
   top.append(actions);
  }

  const headline=el("p","ppw-muted",loading?"Loading your show…":
   view?"Year "+view.year+" · Week "+view.week+" · "+
    (view.canEdit?"Booking open":"Read only"):"Your next show");
  if(!view)top.append(headline);
  if(view){
   const spotlight=el("div","ppw-card-show-identity");
   const marquee=el("div","ppw-card-show-copy");
   const premium=view.bookingClass==="PREMIUM";
   const showName=view.showName??(premium?"Premium event":"Weekly show");
   const promotionName=view.promotionName??"PPW";
   const eventKind=premium?"PPV":view.programme?.format==="TV"?"TV":"LIVE";
   const standardArt=()=>createStandardEventGraphic({
    eventName:showName,
    promotionName,
    kind:eventKind,
    variant:"booking",
   });
   const custom=premium&&view.customArt;
   const edition=premium?createAnimatedEventPoster({style:view.posterStyle,eventName:showName,
    promotionName:view.promotionName??"PPW",compact:true}):null;
   let visual:HTMLElement;
   if(custom){
    const art=el("img","ppw-booking-event-art") as HTMLImageElement;
    art.src=ppvPosterUrl(custom.promotionId,view.showId,custom.id);
    art.style.objectFit=custom.fit==="fit"?"contain":"cover";
    art.alt="";art.decoding="async";
    art.onerror=()=>{
     if(edition){
      spotlight.dataset.edition="true";
      edition.querySelector("img")?.addEventListener("error",()=>{
       delete spotlight.dataset.edition;
       edition.replaceWith(standardArt());
      },{once:true});
      art.replaceWith(edition);
     }else art.replaceWith(standardArt());
    };
    visual=art;
   }else if(edition){
    spotlight.dataset.edition="true";
    edition.querySelector("img")?.addEventListener("error",()=>{
     delete spotlight.dataset.edition;
     edition.replaceWith(standardArt());
    },{once:true});
    visual=edition;
   }else{
    visual=standardArt();
   }
   marquee.append(el("span","ppw-eyebrow","SELECTED SHOW · "+(premium?"PPV":view.programme?.format==="TV"?"TV":"LIVE EVENT")),
    el("strong","",showName));
   const location=el("div","ppw-card-show-location");
   location.append(el("span","",(view.day===null?"Show day pending":
     ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"][view.day-1]??"Show day pending")+" · Y"+view.year+" W"+view.week),
    el("span","",view.venueName??"Venue not selected"),
    el("span","",view.marketName??"Market to be confirmed"));
   spotlight.dataset.bookingClass=view.bookingClass??"REGULAR";
   const flag=el("span","ppw-pulse-card-state",view.ready?"Prepared for World Lock":view.canEdit?"Booking open · Draft":"Read only");
   flag.dataset.ready=String(view.ready);
   spotlight.append(visual,marquee,location,flag);
   top.append(spotlight);
  }
  root.append(top);
  if(error&&expanded===null)root.append(el("p","ppw-alert ppw-error",error));
  if(success&&expanded===null)root.append(el("p","ppw-alert ppw-success",success));
  if(!view){
   if(!loading)root.append(button("Retry",()=>{void load();}));
   return;
  }

  // A wizard is not on the card until Complete. Its provisional selections
  // must not silently change visible slot counts, show-time or payroll.
  const committedOrder=order.filter(id=>!inProgressWizards.has(id));
  const committedMatches=committedOrder.flatMap(id=>
   matches.has(id)?[matches.get(id)!]:[]);
  const committedSegments=committedOrder.flatMap(id=>
   segments.has(id)?[segments.get(id)!]:[]);
  const programmeMembers=view.programmes.flatMap(p=>(p.cast??[]).flatMap(member=>
   member.side==="A"||member.side==="B"?[{programmeId:p.programmeId,
    personId:member.personId,side:member.side}]:[]));
  const automaticStoryLinks=dirty&&programmeMembers.length<=600&&committedMatches.length<=100?inferProgrammeMatchLinks(
   committedMatches.flatMap(m=>!m.tournamentId&&m.teams.length===2&&matchCastingReadiness(m).complete?[{
    slotId:m.slotId,sideA:m.teams[0]!.flatMap(member=>member?[member.personId]:[]),
    sideB:m.teams[1]!.flatMap(member=>member?[member.personId]:[])
   }]:[]),programmeMembers):[];
  const savedStories=new Map<string,string[]>();
  for(const link of (dirty?automaticStoryLinks:view.matchProgrammeLinks??automaticStoryLinks)){
   const stories=savedStories.get(link.slotId)??[];
   stories.push(link.programmeId);savedStories.set(link.slotId,stories);
  }
  const concerns=view.creativeConcerns??[];
  const approvals=concerns.filter(c=>c.requiresConsent&&c.decision!=="APPROVED");
  const participation=[...committedMatches.flatMap(match=>[
   ...assignedIds(match),...(match.interference?[match.interference.personId]:[])]),
   ...committedSegments.flatMap(liveSegmentPersonIds)];
  const bookedPeople=new Set(participation);
  const inactiveCast=new Set(view.selectedPeople.filter(person=>
   bookedPeople.has(person.personId)&&person.contractId===null&&
   !roster.get(person.personId)?.available).map(person=>person.personId));
  const airtimeEstimate=forecastBookingAirtime(null,null,
   committedMatches,committedSegments,view.bookingClass,view.programme);
  const castReady=committedMatches.filter(x=>matchCastingReadiness(x).complete).length+
   committedSegments.filter(x=>angleCastingReadiness(x).complete).length;
  // The run-down already shows match/angle minutes. Repeating six pill counters
  // adds noise on an iPhone. Show only the state that affects the next action.
  const state=el("p","ppw-card-status-line");
  const missing=Math.max(0,committedOrder.length-castReady);
  const schedulePending=view.day===null||!view.venueId;
  state.dataset.state=dirty?"UNSAVED":view.ready?"CONFIRMED":
   missing||inactiveCast.size||!committedMatches.length||airtimeEstimate.overBy||schedulePending||approvals.length?
    "NEEDS_ATTENTION":"READY";
  state.append(el("strong","",dirty?"Unsaved changes":
   view.ready?"Show confirmed":
   !committedOrder.length?"Start building your card":
   missing?missing+" slot"+(missing===1?" needs":"s need")+" attention":
   inactiveCast.size?"Review unavailable wrestlers on this card":
   !committedMatches.length?"Book a match to complete this card":
   airtimeEstimate.overBy?"Card exceeds its airtime limit":
   schedulePending?"Complete the event schedule in Planner":
   approvals.length?"Creative approval required":
   view.canEdit?"Card saved · confirm when ready":"Card closed for editing"));
  if(dirty||missing)state.append(el("span","",dirty&&missing?
   " · "+missing+" slot"+(missing===1?" needs":"s need")+" attention":
   dirty?" · Save before confirming":" · Finish casting to continue"));
  if(committedOrder.length>=5&&mutable())state.append(button("Review save and confirm",()=>{
   const actions=root.querySelector<HTMLElement>('.ppw-save');
   actions?.scrollIntoView({block:"end",behavior:"instant"});
   actions?.focus({preventScroll:true});
  },false,"ppw-card-review-actions"));
  root.append(state);
  // Signed renewals can become effective after a future show was drafted.
  // The manager must explicitly update local picks and save again; no hidden
  // World command or change to a certified historical card is permitted.
  const currentRights=reconcileDraftAgreements([...matches.values()],
   [...segments.values()],view.selectedPeople);
  if(currentRights.changedPersonIds.length&&view.canEdit&&!view.ready){
   const notice=el("section","ppw-card-contract-refresh");
   notice.append(el("strong","","Updated signed agreements"),
    el("p","",currentRights.changedPersonIds.length+" wrestler"+
     (currentRights.changedPersonIds.length===1?" has":"s have")+
     " a different eligible agreement for this show's week."));
   notice.append(button("Use current signed agreements",()=>{
    for(const match of currentRights.matches)matches.set(match.slotId,match);
    for(const segment of currentRights.segments)segments.set(segment.slotId,segment);
    for(const personId of currentRights.changedPersonIds){
     const selected=view?.selectedPeople.find(p=>p.personId===personId);
     const previous=roster.get(personId);
     if(selected?.contractId&&previous)roster.set(personId,{
      ...previous,contractId:selected.contractId,
      appearanceFee:selected.appearanceFee??previous.appearanceFee,
      creativeControl:selected.creativeControl??previous.creativeControl});
    }
    markDirty();render();
   },saving||needsRevisionRefresh,"ppw-primary ppw-refresh-agreements"));
   notice.append(el("small","","Your opponents, finishes and angles stay the same. Save the card to commit these changes; any creative approval must be rechecked."));
   root.append(notice);
  }
  if(focusedPerson){
   const focus=el("section","ppw-card-wrestler-focus");
   const promise=focusedPerson.promiseSlot;
   focus.append(el("span","ppw-eyebrow",promise?"BACKSTAGE PROMISE":"FROM THE WRESTLER DOSSIER"),
    el("strong","",focusedPerson.name),
    el("p","",promise?
     "Start with the promised "+(promise==="ANGLE"?"promo":"match")+
      ". The wrestler must be available and the appearance must air.":
     "Choose a match or a promo. The wrestler's actual show-week "+
      "availability is checked before creating an unsaved slot."));
   const actions=el("div","ppw-card-wrestler-actions");
   const match=button(focusBusy&&promise!=="ANGLE"?"Checking wrestler…":"Start a match",()=>{
    void startFocusedBooking("MATCH");
   },!mutable()||focusBusy,promise==="ANGLE"?"":"ppw-primary");
   const promo=button(focusBusy&&promise==="ANGLE"?"Checking wrestler…":"Start a promo",
    ()=>void startFocusedBooking("ANGLE"),!mutable()||focusBusy,promise==="ANGLE"?"ppw-primary":"");
   actions.append(...(promise==="ANGLE"?[promo,match]:[match,promo]));
   focus.append(actions);root.append(focus);
  }
  if(focusedChallenge){
   const choice=focusedChallenge;
   const focus=el("section","ppw-card-wrestler-focus ppw-card-title-focus");
   focus.append(el("span","ppw-eyebrow",choice.source==="PROMISE"?"PROMISED TITLE MATCH":"EARNED TITLE CHALLENGE"),
    el("strong","",choice.holderName+" vs "+choice.challengerName),
    el("p","","The title and signed match rights will be checked for this "+
     "show. You script the finish and choose when to save."));
   const actions=el("div","ppw-card-wrestler-actions");
   actions.append(button(focusBusy?"Checking booking rights…":"Start title match",
    ()=>void startEarnedTitleChallenge(),!mutable()||focusBusy,"ppw-primary"),
    button("Not now",()=>{focusedChallenge=null;render();},focusBusy));
   focus.append(actions);root.append(focus);
  }
  // Staff advice lives in the final booking briefing, not on the running order.
  const agreements=concerns.filter(c=>c.requiresConsent);
  if(agreements.length){
   const desk=el("section","ppw-card-creative");
   desk.append(el("span","ppw-eyebrow","WRESTLER AGREEMENTS"),
    el("h3","",approvals.length?
     approvals.length+" match approval"+(approvals.length===1?"":"s")+" to resolve":
     "Your wrestlers' creative terms"));
   if(dirty)desk.append(el("p","ppw-card-creative-advice",
    "These creative decisions apply to the last saved version. Save the revised card to reassess them."));
   for(const c of agreements){
    const box=el("div","ppw-card-creative-item");
    const reason=c.reason==="MATCH_APPROVAL"?
     "Contractual say over this match":
     c.reason==="PROTECTED_LOSS"?
      matches.get(c.slotId)?.afterBell==="BEATDOWN"?"A loss with a beatdown needs agreement":
      "A clean or submission loss needs agreement":
      "The wrestler has asked to be consulted";
    const label=dirty?"RECHECK AFTER SAVE":
     c.decision==="APPROVED"?"AGREED":
     c.decision==="DECLINED"?"DECLINED":
     c.requiresConsent?"AWAITING ANSWER":"CONSULTATION";
    const wrestler=el("strong","",c.name);
    const state=el("span","ppw-card-creative-state",label);
    state.dataset.status=dirty?"NOT_REQUESTED":c.decision;
    box.append(wrestler,state,el("p","",reason));
    const match=matches.get(c.slotId);
    const slotNumber=order.indexOf(c.slotId)+1;
    box.append(el("small","ppw-card-creative-match-ref",
     (slotNumber>0?"Slot "+slotNumber+" · ":"")+
     (match?matchLabel(match):"Previously saved match")));
    if(!dirty&&c.decision==="APPROVED"&&c.approvalSource==="STANDING_PROGRAMME")
     box.append(el("small","","Covered by an active rivalry agreement."));
    if(!dirty&&c.decision==="APPROVED"&&c.approvalSource==="EXACT_MATCH")
     box.append(el("small","","Approved for the exact saved match."));
    if(match)box.append(button("Edit this match",()=>{
     if(expanded!==c.slotId&&!inProgressWizards.has(c.slotId))
      editBaseline={slotId:c.slotId,matches:new Map(matches),segments:new Map(segments),order:[...order],dirty,requestId:pendingRequestId,revision:view?.worldRevision,openRunIns:new Set(openRunIns)};
     slotBookingSteps.set(c.slotId,"OUTCOME");
     expanded=c.slotId;render();
    },false,"ppw-card-creative-edit"));
    if(!dirty&&c.requiresConsent&&c.decision==="NOT_REQUESTED"&&
     port.requestCreativeConsent&&view.canEdit&&!view.ready)
     box.append(button("Ask "+c.name,()=>void requestAgreement(c.slotId,c.personId),
      saving,"ppw-card-creative-ask"));
    if(!dirty&&c.discussion)box.append(el("p","ppw-card-creative-advice",c.discussion));
    if(!dirty&&c.alternatives?.length)box.append(el("small","","Open Edit this match to review protected finishes with the same winner."));
    if(c.decision==="DECLINED")
     box.append(el("small","",
      "They won't agree to this version. Reconsider the finish, opponents or assignment."));
    desk.append(box);
   }
   root.append(desk);
  }
  // Authored match and angle minutes count towards the TV ceiling. Entrances
  // and commentary may need some of the remaining time.
  const matchMinutes=committedMatches.reduce((n,m)=>n+m.plannedLengthMinutes,0);
  const angleMinutes=committedSegments.reduce((n,a)=>n+a.durationMinutes,0)+
   committedMatches.reduce((n,m)=>n+afterBellMinutes(m.afterBell),0);
  const usedMinutes=airtimeEstimate.total;
  const limit=airtimeEstimate.limit;
  const airtime=el("section","ppw-card-airtime ppw-card-airtime-strip");
  const outlook=el("section","ppw-card-airtime ppw-card-outlook");
  outlook.append(el("h3","","Running time and pacing"));
  const clock=el("div","ppw-card-airtime-heading");
  clock.append(el("span","ppw-eyebrow","Show airtime"),
   el("strong","",limit===null?usedMinutes+" min":usedMinutes+" / "+limit+" min"));
  airtime.append(clock);
  if(limit!==null){
   const track=el("div","ppw-card-airtime-track");
   track.setAttribute("role","progressbar");
   track.setAttribute("aria-label","Booked minutes against the weekly running time limit");
   track.setAttribute("aria-valuemin","0");track.setAttribute("aria-valuemax",String(limit));
   track.setAttribute("aria-valuenow",String(Math.min(limit,usedMinutes)));
   const progress=el("span","ppw-card-airtime-fill");
   progress.style.width=Math.min(100,usedMinutes/limit*100)+"%";
   if(airtimeEstimate.overBy){
    track.classList.add("ppw-card-airtime-overrun");
    track.setAttribute("aria-valuetext",usedMinutes+" minutes booked, "+
     airtimeEstimate.overBy+" over the "+limit+" minute limit");
   }
   const breakdown=el("span","ppw-pulse-airtime-breakdown");
   breakdown.setAttribute("aria-hidden","true");
   const mainId=committedOrder.slice().reverse().find(id=>matches.has(id));
   const mainMinutes=mainId?matches.get(mainId)?.plannedLengthMinutes??0:0;
   for(const [kind,minutes] of [["match",Math.max(0,matchMinutes-mainMinutes)],["angle",angleMinutes],["main",mainMinutes]] as const){
    const part=el("span","ppw-pulse-airtime-part");part.dataset.kind=kind;
    part.style.flexGrow=String(minutes);part.hidden=minutes===0;breakdown.append(part);
   }
   track.append(progress,breakdown);
   breakdown.style.width=progress.style.width;
   airtime.append(track);
   const legend=el("div","ppw-pulse-airtime-legend");
   for(const [kind,label] of [["match","Matches"],["angle","Angles"],["main","Main event"]] as const){
    const item=el("span","",label);item.dataset.kind=kind;legend.append(item);
   }
   outlook.append(legend);
  }
  outlook.append(el("small","",matchMinutes+" min matches · "+angleMinutes+" min angles"+
   (limit===null?"":" · "+airtimeEstimate.remaining+" min unallocated")));
  if(view.programme){
   const programme=view.programme;
   outlook.append(el("small","",(programme.slotMinutes===null?
    "Programme expectation":programme.slotMinutes+" min TV slot · programme expectation")+
    " "+programme.targetMinutes+" min"));
  }
  if(limit!==null&&airtimeEstimate.remaining!<=10)
   airtime.append(el("small","ppw-card-time-warning",airtimeEstimate.overBy?
    "Shorten this card by "+airtimeEstimate.overBy+" min before saving.":
    "Very little time left for entrances, breaks and commentary."));
  if(committedMatches.length>1){
   const pace=evaluateArchivedMatchPacing(committedMatches.map(match=>({
    matchId:match.slotId,position:committedOrder.indexOf(match.slotId),
    intent:match.intent as MatchIntent,
    style:bookingPacingStyle(match.intent as MatchIntent,
     match.style===undefined?undefined:editorMatchStyle(match),match.stipulation??"STANDARD",match.tempo),
    // The original order/intensity model is also used at certification.
    // Use neutral crowd here so this preview cannot predict a result.
    crowdResponse:50,
   })));
   const categories:Partial<Record<ShowFlowReasonCode,string>>={
    REPEATED_INTENT:"Similar style",REPEATED_STYLE:"Similar style",BREATHER:"Breather",
    BACK_TO_BACK_INTENSITY:"Demanding stretch",HIGH_INTENSITY_STREAK:"Demanding stretch",
    PACE_CONTRAST:"Change of pace",INTENSITY_BUILD:"Builds pace",FLAT_CLOSER:"Quiet closer",BIG_CLOSER:"Big finish",
   };
   const ribbon=el("div","ppw-booking-pacing");
   ribbon.setAttribute("role","group");ribbon.setAttribute("aria-label","Pacing outlook");
   ribbon.append(el("strong","","Pacing outlook"));
   const beats=el("ol","ppw-booking-pacing-list");
   pace.matches.slice(0,8).forEach((match,index)=>{
    const item=el("li","",categories[match.pacingReason!]??"Steady");
    item.dataset.pace=match.pacingModifier<0?"watch":"steady";
    item.title="Match "+(index+1)+": "+matchLabel(committedMatches[index]!);
    item.setAttribute("aria-label",item.title+" · "+item.textContent);
    beats.append(item);
   });
   if(pace.matches.length>8)beats.append(el("li","","+"+(pace.matches.length-8)+" matches"));
   ribbon.append(beats);
   const dense=pace.matches.some(m=>m.pacingReason==="HIGH_INTENSITY_STREAK"||m.pacingReason==="BACK_TO_BACK_INTENSITY");
   const flatter=pace.matches.at(-1)?.pacingReason==="FLAT_CLOSER";
   ribbon.append(el("small","",dense?"Consider moving a lower-intensity match between the hardest bouts.":
    flatter?"Try a stronger closing pace or bring the quieter match forward.":"The running order and booked pace shape this outlook. Crowd response is uncertain."));
   outlook.append(ribbon);
  }
  if(port.openGorilla&&committedMatches.length){
   outlook.append(button("Tactical audibles",()=>port.openGorilla?.(view!.showId,()=>void load()),
    dirty||saving||loading,"ppw-card-audibles"));
   if(dirty)outlook.append(el("small","","Save the card to authorise tactical calls."));
  }
  root.append(airtime);
  // MPR15: the card comes first. Tools, ideas and the detailed outlook follow it.
  const desk=el("div","ppw-booking-desk");
   const financialRail=el("section","ppw-v22-booking-financial-rail");
   const feeEstimate=forecastCardAppearanceFees(participation,roster);
   const finance=bookingFinanceBrief(view.bookingFinancials,feeEstimate,
    (view.year-1)*52+view.week-1);
   const eventContext=view.eventFinance;
   if(eventContext&&feeEstimate.performers<=100){
    const dollars=formatDollars;
    const count=(value:number)=>value.toLocaleString("en-GB");
    const drawIds=new Set([...committedMatches.flatMap(assignedIds),
     ...committedSegments.flatMap(segment=>[...segment.actors,...segment.targets].map(p=>p.personId))]);
    const merchandiseIds=new Set([...committedMatches.flatMap(assignedIds),
     ...committedSegments.filter(segment=>segment.outcome!=="REFUSED").flatMap(liveSegmentPersonIds)]);
    const people=[...drawIds].flatMap(id=>{
     const person=roster.get(id);
     return person?.recognition!=null&&person.popularity!=null&&person.presentation!=null?
      [{recognition:person.recognition,popularity:person.popularity,presentation:person.presentation}]:[];
    });
    const frozen=!dirty&&view.ready&&eventContext.frozenDemand!=null;
    const bookedTitles=new Set(committedMatches.map(match=>match.championshipId));
    const titlePrestige=Math.max(0,...view.championships
     .filter(title=>bookedTitles.has(title.championshipId)).map(title=>title.prestige??0));
    const premiumBooking=(eventContext.premium??eventContext.eventType==="MAJOR")&&committedMatches.length?premiumBookingFromMatches(
     committedMatches.slice(-2).map(match=>{
      const stories=new Set([...(savedStories.get(match.slotId)??[]),...(match.programmeId?[match.programmeId]:[])]);
      return {talent:assignedIds(match).flatMap(id=>{
       const person=roster.get(id);
       return person?.recognition!=null&&person.popularity!=null?[{recognition:person.recognition,
        popularity:person.popularity,localFollowing:person.localFollowing}]:[];
      }),programmeHeat:Math.max(0,...view!.programmes.filter(story=>stories.has(story.programmeId)).map(story=>story.heat??50)),
       titlePrestige:view!.championships.find(title=>title.championshipId===match.championshipId)?.prestige??0};
     }),eventContext.recentPremiumEvents??0):undefined;
    const quote=previewEventFinances({...eventContext,titlePrestige,
     legacyProductionBudget:frozen&&eventContext.legacyProductionBudget},{people:people.length<=100?people:[],participants:feeEstimate.performers,
     premiumBooking,
     ...(merchandiseIds.size&&merchandiseIds.size<=100?{merchandisePerformers:[...merchandiseIds].flatMap(id=>{
      const merchandise=roster.get(id)?.merchandise;
      return merchandise?[merchandise]:[];
     })}:{}),
     appearanceFees:feeEstimate.amount,producer:eventContext.producer,
     frozenDemand:frozen?eventContext.frozenDemand:null,
     frozenTicketYield:frozen?eventContext.frozenTicketYield:null});
    const complete=(frozen||people.length===drawIds.size&&drawIds.size<=100)&&feeEstimate.complete;
    const forecast=el("section","ppw-card-box-office");
    forecast.append(el("h3","","Box office forecast"));
    if(complete){
     const key=el("div","ppw-card-box-office-lead");
     key.append(el("strong",quote.net<0?"ppw-negative":"ppw-positive",dollars(quote.net)),
      el("span","",quote.net<0?"Estimated loss":quote.net>0?"Estimated profit":"Estimated break-even"));
     forecast.append(key);
     const figures=el("dl","ppw-card-box-office-grid");
     const occupancy=Math.round(quote.attendance/eventContext.capacity*100);
     for(const [label,value] of [["Expected attendance",count(quote.attendance)],
      ["Venue occupancy",occupancy+"%"],["Tickets to break even",count(quote.breakEven)],
      ["Ticket revenue",dollars(quote.gate)],
      ...((eventContext.premium??eventContext.eventType==="MAJOR")?[["Estimated PPV buys",(quote.buys??0).toLocaleString("en-GB")],["Estimated PPV distribution",dollars(quote.ppv)]]:[]),
      ...(quote.merchandise?[["Estimated merchandise sales",dollars(quote.merchandise.gross)]]:[]),
      ["Event costs",dollars(quote.costs)]]){
      const tile=el("div","");tile.append(el("dt","",label),el("dd","",value));figures.append(tile);
     }
     forecast.append(figures);
    }
    const panel=el("details","ppw-card-appearance-cost ppw-card-event-finance") as HTMLDetailsElement;
    panel.append(el("summary","","Forecast assumptions and costs"));
    const add=(label:string,value:string)=>{
     const row=el("div","ppw-card-financial-line");
     row.append(el("span","",label),el("strong","",value));panel.append(row);
    };
    if(complete){
     add(frozen?"Confirmed ticket demand":"Ticket demand before competition",count(quote.demand));
     add("Venue capacity",count(eventContext.capacity));
     if(premiumBooking){
      add("Final-two-match billing",Math.round(premiumBooking.headliners)+" / 100");
      add("Linked rivalry heat",Math.round(premiumBooking.programmeHeat)+" / 100");
      add("Title stakes",Math.round(premiumBooking.titlePrestige)+" / 100");
      add("PPVs in prior six weeks",String(premiumBooking.recentEvents));
      panel.append(el("p","","PPV estimate uses the current card and 2.5-star match quality. Future bookings, changing form and competition may alter the final receipt."));
     }
    }else panel.append(el("p","","Some drawing or fee information is missing. Save the card to refresh booked talent details."));
    add("Venue hire",dollars(eventContext.weeklyHireCost));
    add("Production",dollars(quote.production));
    add("Travel",dollars(quote.travel));
    add("Appearance fees",dollars(feeEstimate.amount)+(feeEstimate.complete?"":" + unknown"));
    if(quote.merchandise)add("Merchandise fulfilment",dollars(quote.merchandise.cost));
    if(quote.breakEven>eventContext.capacity||complete&&quote.net<0)
     panel.append(el("p","ppw-card-financial-warning",quote.breakEven>eventContext.capacity?
      "A sellout would still leave an event loss.":"Estimated event income falls short of event costs."));
    const financials=view.bookingFinancials;
    if(financials&&quote.costs>Math.max(0,financials.cash-(financials.cashReserve??0)))
     panel.append(el("p","ppw-card-financial-warning","Paying these event costs before ticket income would put pressure on your cash reserve."));
    panel.append(el("p","","Recognition, popularity and presentation among the strongest draws shape demand. Rival shows and attendance variation affect the gate. Network and sponsor guarantees are weekly income. Bonuses depend on results."));
    forecast.append(panel);financialRail.append(forecast);
   }
   if(feeEstimate.performers||finance){
    const money=(n:number)=>"$"+Math.round(n).toLocaleString("en-GB");
    const costs=el("details","ppw-card-appearance-cost") as HTMLDetailsElement;
    costs.append(el("summary","","Show talent fees · "+money(feeEstimate.amount)+
     (feeEstimate.complete?" estimated":" + unknown")));
    costs.append(el("p","",feeEstimate.performers+" wrestlers · "+
     (feeEstimate.complete?"All fees known":feeEstimate.unknown+" fees unknown")+
     ". Live match, angle and run-in appearances count once per show."));
    if(finance){
     const briefing=el("div","ppw-card-financial-baseline");
     const row=(title:string,value:string)=>{
      const line=el("div","ppw-card-financial-line");
      line.append(el("span","",title),el("strong","",value));return line;
     };
     if(finance.talentLimit!==null)
      briefing.append(row("Show talent limit",money(finance.talentLimit)));
     briefing.append(row("Wages + staff / week",money(finance.weeklyGuaranteedOutgoings)));
     if(finance.weeklyFixedMargin!==null){
      briefing.append(row("4-week baseline",money(finance.fourWeeks!)),
       row("8-week baseline",money(finance.eightWeeks!)));
     }
     if(finance.breachesTalentLimit)
      briefing.append(el("p","ppw-card-financial-warning",
       "Known fees exceed the show talent limit. Review the cast or the spending plan in Finances."));
     else if(finance.mayBreachTalentLimit)
      briefing.append(el("p","ppw-card-financial-warning",
       "An unknown appearance fee could exceed the show talent limit."));
     if(finance.projectedBelowReserve)
      briefing.append(el("p","ppw-card-financial-warning",
       "Known show fees would leave less than the selected cash reserve before ticket income."));
     briefing.append(el("small","",
      "Scenario, not a cash forecast: current balance, flat income, wages, staff and overhead. "+
      "This card's fees count once within its show week. "+
      "Excludes tickets, venues, production, travel, other shows and future contract changes."));
     costs.append(briefing);
    }
    financialRail.append(costs);
   }
  const toolbar=el("div","ppw-toolbar");
  const tools=el("div","ppw-booking-tools");
  if(port.openPlanner)tools.append(button("Plan",port.openPlanner,saving));
  // MPR12.1: the player's Right Hand books delegated cards, so the button
  // carries their name; it opens the approach choice in place.
  const bookerName=rightHandName(activeRightHandCharacter(view.rightHand));
  if(port.openDelegation)tools.append(button(bookerName==="Your Right Hand"?"Ask your Right Hand":"Ask "+bookerName,
   port.previewHeadBooker?()=>{delegateOpen=!delegateOpen;render();}:port.openDelegation,saving||dirty));
  if(port.notebook&&port.notebookProfile){
   const date="Y"+view.year+" W"+view.week;
   tools.append(button("Notebook",()=>openNotebook(root,port.notebook!,port.notebookProfile!,
    mutable()&&!view?.ready?person=>{focusedPerson=person;void startFocusedBooking("MATCH");}:undefined,
    approvals.map(c=>({date,age:0,people:[{personId:c.personId,name:c.name}],book:false,
     type:"REQUEST",confidence:c.decision==="DECLINED"?"Declined":"Approval needed",
     observation:c.reason==="PROTECTED_LOSS"?"Protected finish on this card.":"Match agreement on this card.",
     market:null,next:"Review the match in Wrestler agreements."}))),saving||dirty));
  }
  if(tools.childElementCount)desk.append(tools);
  // 21 Dec: the Booker's Challenge lives only here, offered once per show as a
  // pop-up. Accepted challenges stay pinned; otherwise a small chip reopens it.
  if(!view.ready&&mutable()){
   const challenge=bookersChallenge(view.year,view.week);
   const showId=view.showId;
   const choice=challengeChoice(showId);
   if(choice==="ACCEPTED"){
    const note=el("section","ppw-card-challenge");
    note.setAttribute("aria-label","The Booker's Challenge");
    note.append(el("span","ppw-card-challenge-kicker","CHALLENGE ACCEPTED · +"+BOOKERS_CHALLENGE_BONUS+" KP"),
     el("strong","",challenge.title),el("p","",challenge.line));
    desk.append(note);
   }else{
    const chip=button("Booker's Challenge · +"+BOOKERS_CHALLENGE_BONUS+" KP",
     ()=>openChallengePrompt(showId,challenge,()=>render()),false,"ppw-card-challenge-chip");
    desk.append(chip);
    if(shouldOfferChallenge(showId))queueMicrotask(()=>{
     if(view?.showId===showId&&chip.isConnected)openChallengePrompt(showId,challenge,()=>render());
    });
   }
  }
  if(delegateOpen&&port.openDelegation){
   const panel=el("section","ppw-card-creative");
   const blocked=!mutable()||view.ready||order.length>0||dirty||!!view.skeletonPlan;
   // A started card is the player's own: one line, not a page of disabled choices.
   if(blocked&&!saving)panel.append(el("p","",bookerName+" can only book an empty, unconfirmed show. Your card is safe."),
    button("Ongoing delegation",port.openDelegation,saving||dirty));
   else panel.append(el("h3","",bookerName==="Your Right Hand"?"Your Right Hand books this show":bookerName+" books this show"),
    el("p","",
     "Pick an approach, then preview one editable card. Nothing is saved or confirmed until you decide."),
    el("strong","ppw-booker-tones-label","Approach"),
    toneChoices(blocked),
    button(saving?"Preparing…":bookerName==="Your Right Hand"?"Let your Right Hand book this show":"Let "+bookerName+" book this show",
     ()=>void suggestCard(),blocked),
    el("p","","For missing shows at World Lock, turn ongoing booking on or off in Staff Office."),
    button("Ongoing delegation",port.openDelegation,saving||dirty));
   desk.append(panel);
  }
  // MPR11.9: Brick or Syble presents the AI card in their own voice.
  if(suggestionVisible&&dirty&&bookerNoteText){
   const note=el("section","ppw-booker-note");
   note.dataset.adviser=bookerNoteText.adviser;
   note.append(el("strong","",(bookerNoteText.adviser==="BRICK"?"Brick":"Syble")+"’s booking note"),
    el("p","",bookerNoteText.text));
   desk.append(note);
  }
  if(suggestionVisible&&dirty)desk.append(button("Discard AI draft",async()=>{
   if(await confirmAction("Discard this suggestion and any unsaved edits?",{
    title:"Discard AI draft?",confirm:"Discard edits",destructive:true
   }))void load();
  },saving));
  if(!dirty&&!loading&&!saving&&expanded===null)appendRightHand(desk,view.rightHand,"Booker’s notes");
  if(mutable()&&!expanded&&view.programmes.length){
   const stories=el("section","ppw-booking-continue");
   stories.append(el("h3","","Continue a rivalry"));
   const onCard=new Set([
    ...committedSegments.flatMap(s=>s.programmeId&&angleCastingReadiness(s).complete?[s.programmeId]:[]),
    ...committedMatches.flatMap(m=>matchCastingReadiness(m).complete?
     [...(m.programmeId?[m.programmeId]:[]),...(savedStories.get(m.slotId)??[])]:[])
   ]);
   const unfinished=view.programmes.filter(story=>!onCard.has(story.programmeId));
   for(const story of unfinished.slice(0,2)){
    const idea=recommendProgrammeAngles(story)[0];
    if(!idea)continue;
    const next=button("",()=>{
     const slotId="angle-"+crypto.randomUUID();
     let started=programmeAngleIdeaStarter(story,slotId,idea);
     // MPR11.9: a rivalry suggestion arrives cast with Side A initiating, so
     // one tap gives a valid angle. The player can still switch sides.
     if((story.programmeFormat??"RIVALRY")==="RIVALRY"&&story.cast?.some(x=>x.side==="A")&&
      story.cast.some(x=>x.side==="B")&&!started.actors.length&&!started.targets.length){
      const cast=programmeAngleCastStarter(story,started,"A");
      if(cast.ok){started={...started,actors:cast.value.actors,targets:cast.value.targets};suggestedCasts.set(slotId,started);}
     }
     segments.set(slotId,started);
     slotBookingSteps.set(slotId,"CAST");
     order.push(slotId);expanded=slotId;startWizard(slotId);
    });
    next.append(el("strong","",story.label),el("small","",idea.title+" · "+idea.minutes+" min ›"));
    stories.append(next);
   }
   if(unfinished.length>2&&port.openProgrammes)stories.append(button("All rivalries",port.openProgrammes));
   if(stories.childElementCount>1)desk.append(stories);
  }
  // Match size and rules belong to the first guided screen, not a dropdown
  // taking up room above the actual running order.
  // One authoritative booking editor. There are no competing Quick/Advanced forms.
  const actions=el("div","ppw-experience-actions");
  if(mutable()&&expanded===null){
   const outlineIndex=nextOutlineSlot??(!committedOrder.length&&view.bookingClass==="REGULAR"?0:null);
   const fast=el("div","ppw-booking-fast");
   if(outlineIndex!==null){
    const slot=WEEKLY_OUTLINE[outlineIndex]!;
    fast.append(button(outlineIndex===0?"Build a weekly card":"Book "+slot.label.toLowerCase(),
     ()=>startQuickMatch(outlineIndex),false,"ppw-primary ppw-booking-outline"));
    fast.append(el("small","",outlineIndex===0?"Opener, feature and main event. You cast each bout and choose the finish.":
     slot.minutes+" minutes suggested · Use any match format via Advanced booking."));
   }
   fast.append(button("Quick singles",()=>startQuickMatch(),false,
    outlineIndex===null?"ppw-primary ppw-booking-quick":"ppw-booking-quick"));
   const outline=view.skeletonPlan;
   const next=outline?.slots[order.length];
   if(next){
    const name=(next.kind==="MATCH"?FORMATS:ANGLE_TYPES).find(format=>format.value===next.format)?.label??next.format;
    fast.append(button("Book "+name+" · "+next.minutes+" min",()=>addSkeletonSlot(next),
     false,"ppw-booking-quick"));
   }
   toolbar.append(fast);
  }
  actions.append(button("+ Add match",()=>{
   const id="match-"+crypto.randomUUID();
   matches.set(id,newEditorMatch(id,"SINGLES"));
   guidedPickerSlots.add(id);
   slotBookingSteps.set(id,"SETUP");
   order.push(id);expanded=id;startWizard(id);
  },!mutable(),"ppw-primary ppw-action-match"),
   button("+ Add angle",()=>{
    const id="angle-"+crypto.randomUUID();
    segments.set(id,newEditorSegment(id));
    slotBookingSteps.set(id,"SETUP");
    blueprintPickerOpen.add(id);
    order.push(id);expanded=id;startWizard(id);
    if(specialOwned===null&&port.specialMoments)void loadSpecialMoments();
   },!mutable(),"ppw-add-angle ppw-action-angle"));
  if(port.skeletons&&port.changeSkeleton&&mutable()&&expanded===null){
   const panel=el("section","ppw-booking-skeleton");
   tools.prepend(button(skeletonOpen?"Close skeletons":"Skeletons",()=>{
    skeletonOpen=!skeletonOpen;
    if(skeletonOpen)void loadSkeletons();else render();
   },dirty||skeletonBusy));
   if(view.skeletonPlan)panel.append(el("p","",view.skeletonPlan.name+" · "+
    Math.min(order.length,view.skeletonPlan.slots.length)+" / "+view.skeletonPlan.slots.length+" planned slots booked"));
   if(skeletonOpen){
    if(skeletonError)panel.append(el("p","ppw-error",skeletonError));
    if(skeletonBusy)panel.append(el("p","ppw-muted","Checking saved skeletons…"));
    if(view.skeletonPlan)panel.append(button("Clear outline",()=>void updateSkeleton({kind:"CLEAR"}),skeletonBusy||dirty));
    if(skeletons&&view.slots.length){
     const label=el("label","","Skeleton name");
     const title=document.createElement("input");title.type="text";title.maxLength=48;
     label.append(title);
     panel.append(label,button("Save skeleton from draft",()=>void updateSkeleton({kind:"SAVE",name:title.value}),skeletonBusy||dirty));
    }
    for(const saved of skeletons?.skeletons??[]){
     const row=el("div","ppw-booking-skeleton-row");
     row.append(el("strong","",saved.name),el("span","",saved.slots.length+" slots · "+
      saved.slots.reduce((minutes,slot)=>minutes+slot.minutes,0)+" min"));
     if(!view.slots.length&&!view.skeletonPlan)row.append(button("Apply "+saved.name,()=>{
      void updateSkeleton({kind:"APPLY",id:saved.id});
     },skeletonBusy||dirty));
     row.append(button("Remove "+saved.name,async()=>{
      if(await confirmAction("Remove the saved template. Applied outlines stay with their drafts.",
       {title:"Remove skeleton?",confirm:"Remove skeleton",destructive:true}))
       void updateSkeleton({kind:"DELETE",id:saved.id});
     },skeletonBusy||dirty));
     panel.append(row);
    }
   }
   if(!tools.parentNode)desk.append(tools);
   if(skeletonOpen&&!skeletonBusy&&!skeletonError&&!view.slots.length&&!skeletons?.skeletons.length)
    panel.append(el("small","","Save a draft with a match to create your first private skeleton."));
   if(panel.childElementCount)tools.after(panel);
  }
  toolbar.append(actions);
  const tournamentFixtures=(view.tournamentBouts??[]).filter(b=>
   ![...matches.values()].some(m=>m.tournamentId===b.tournamentId&&
    m.tournamentBoutNo===b.boutNo));
  if(tournamentFixtures.length&&mutable()){
   const tournament=el("section","ppw-card-tournament");
   const heading=el("div","ppw-card-tournament-heading");
   heading.append(el("strong","","Tournament fixtures"),
    el("span","",tournamentFixtures.length+" ready to book"));
   tournament.append(heading);
   for(const bout of tournamentFixtures){
    const row=el("div","ppw-card-tournament-fixture");
    const label=el("div","ppw-card-tournament-names");
    const sides=bout.teams?.map(team=>team.members)??[[bout.personA],[bout.personB]];
    label.append(el("small","",bout.tournamentName+" · "+(bout.round&&bout.format==="ROUND_ROBIN"?
     "Block round "+bout.round:tournamentBoutLabel(bout.entrantsCount,bout.boutNo,bout.format))),
     el("strong","",(bout.teams?.map(team=>team.name)??[bout.personA.name,bout.personB.name]).join(" vs ")));
    row.append(label,button("Book bout",()=>{
     const people=new Set(sides.flat().map(person=>person.personId));
     if([...matches.values()].some(m=>assignedIds(m).some(id=>people.has(id)))){
      error="These tournament wrestlers are already booked on the card.";render();return;
     }
     const id="match-"+crypto.randomUUID();
     matches.set(id,{...newEditorMatch(id,bout.teams?"TAG":"SINGLES"),
      teams:sides.map(side=>side.map(({personId,contractId})=>({personId,contractId}))),
      tournamentId:bout.tournamentId,
      tournamentBoutNo:bout.boutNo as TournamentBoutNo,tournamentFormat:bout.format,
      ...(bout.championshipId?{championshipId:bout.championshipId,championshipContest:bout.championshipContest??undefined}:{})});
     order.push(id);expanded=id;slotBookingSteps.set(id,"OUTCOME");startWizard(id);
    },!mutable(),"ppw-card-tournament-book"));
    tournament.append(row);
   }
   desk.append(tournament);
  }
  // Blueprint scene options live in the Programme Desk, not on the show card.
  const list=el("section","ppw-card-list ppw-booking-run-sheet");
  list.setAttribute("aria-label","Show running order");
  const runSheet=el("div","ppw-booking-run-heading");
  const runTitle=el("h2","","Running order");runTitle.setAttribute("aria-label","Run sheet");
  runSheet.append(runTitle,el("span","",committedOrder.length+
   (committedOrder.length===1?" slot":" slots")+" · "+(view.ready?"Prepared":dirty?"Unsaved":"Draft")));
  if(!committedOrder.length)list.append(el("p","ppw-booking-empty","Your show has no matches or angles yet."));
  const linked=[...segments.values()].map(s=>({slotId:s.slotId,
   kind:s.kind,sourceMatchSlotId:s.sourceMatchSlotId}));
  let editShade:HTMLElement|null=null;
  let elapsedMinutes=0;
  for(const [i,slotId] of order.entries()){
   const m=matches.get(slotId);
   const segment=segments.get(slotId);
   const card=el("article","ppw-card "+(m?"ppw-match-card":"ppw-angle-card"));
   card.dataset.slot=String(i+1).padStart(2,"0");
   card.dataset.bookingSlotId=slotId;
   const slotMinutes=m?m.plannedLengthMinutes+afterBellMinutes(m.afterBell):segment?.durationMinutes??0;
   const clock=el("div","ppw-booking-slot-clock");
   const hours=Math.floor(elapsedMinutes/60);
   const minutes=elapsedMinutes%60;
   clock.append(el("span","",String(hours).padStart(2,"0")+":"+String(minutes).padStart(2,"0")),
    el("small","",slotMinutes+" min"));
   if(!inProgressWizards.has(slotId))elapsedMinutes+=slotMinutes;
   const bar=el("div","ppw-card-bar");
   const label=el("div","");
   if(m&&committedOrder.slice(committedOrder.indexOf(slotId)+1)
    .every(id=>!matches.has(id)))card.classList.add("ppw-main-event");
   const angleName=segment?storyAngleFor(segment)?.label??(segment.kind==="INTERFERENCE"?"Ringside disruption":
    ANGLE_TYPES.find(x=>x.value===segment.kind)?.label??"Angle"):"";
   const anglePeople=segment?[
    segment.actors.length?
     (segment.kind==="RESCUE"?"Attacker / rescuer: ":
      ["ATTACK","POST_MATCH_ASSAULT"].includes(segment.kind)?"Attacker: ":
      segment.kind==="INTERRUPTION"?"Interrupter: ":"Featuring: ")+
      segment.actors.map(selectedName).join(", "):"",
    segment.targets.length?
     (segment.kind==="RESCUE"?"Rescued: ":
      ["ATTACK","POST_MATCH_ASSAULT"].includes(segment.kind)?"Victim: ":
      segment.kind==="INTERRUPTION"?"Interrupted: ":
      segment.kind==="CHALLENGE"?"Challenged: ":
      segment.kind==="STABLE_INVITATION"?"Invited: ":
      segment.kind==="STABLE_RECONCILIATION"?"Reconciliation with: ":
      segment.kind==="INTERFERENCE"?"Affected wrestler: ":"Target: ")+
      segment.targets.map(selectedName).join(", "):""
   ].filter(Boolean).join(" · "):"";
   const selectedSpectacle=segment?.specialMoment?
    specialMomentBySku(segment.specialMoment):null;
   const angleDetails=segment?[
    ...(selectedSpectacle?["SPECIAL · "+selectedSpectacle.label]:[]),
    creativeSummary(segment.creativeBeat)].filter(Boolean).join(" · "):"";
   const headline=m?(m.stipulation&&m.stipulation!=="STANDARD"?
    MATCH_STIPULATIONS.find(s=>s.value===m.stipulation)?.label??"Match":
    FORMATS.find(f=>f.value===m.format)?.label??"Match"):angleName;
   label.append(el("span","ppw-eyebrow",String(i+1)+" · "+(m?"MATCH":"ANGLE")),
    el("strong","",headline),
    ...(m&&card.classList.contains("ppw-main-event")?[el("span","ppw-main-event-flag","MAIN EVENT")]:[]));
   const lineup=el("small","ppw-card-lineup");
   if(m)lineup.append(el("span","ppw-card-lineup-context",matchSubtitle(m)));
   else{
    lineup.append(el("span","ppw-card-lineup-names",
     anglePeople||"Choose the wrestlers for this moment"));
    lineup.append(el("span","ppw-card-lineup-context",[
     segment?.scene?angleSceneLabel(segment.scene.location):"",
     segment?.scene?angleSceneLabel(segment.scene.purpose):"",
     ...angleDetails.split(" · ").filter(Boolean)
    ].filter(Boolean).join(" · ")));
   }
   label.append(lineup);
   const status=m?matchCastingReadiness(m):segment?angleCastingReadiness(segment):null;
   if(status&&!status.complete){
    const indicator=el("span","ppw-booking-readiness",status.label);
    indicator.dataset.complete=String(status.complete);
    indicator.title=status.hint;
    label.append(indicator);
   }
   const slotPeople=m?[...assignedIds(m),...(m.interference?[m.interference.personId]:[])]:
    segment?liveSegmentPersonIds(segment):[];
   const unavailable=slotPeople.filter(personId=>inactiveCast.has(personId));
   if(unavailable.length&&view.canEdit){
    const names=unavailable.slice(0,2).map(personId=>roster.get(personId)?.name??personId);
    label.append(el("small","ppw-booking-cast-warning","Unavailable · "+names.join(", ")+
     (unavailable.length>2?" +"+(unavailable.length-2):"")));
   }
   if(m){
    const review=creativeForSlot(slotId,concerns,dirty);
    if(review.required){
     const badge=el("span","ppw-card-match-creative",review.label);
     badge.dataset.state=review.needsSavedReview?"UNSAVED":
      review.declined?"DECLINED":review.unanswered?"REQUIRED":
      review.required?"APPROVED":"CONSULTATION";
     label.append(badge);
    }
   }
   const toggleBooking=()=>{
    if(expanded!==slotId&&!inProgressWizards.has(slotId))editBaseline={slotId,matches:new Map(matches),segments:new Map(segments),order:[...order],dirty,requestId:pendingRequestId,revision:view?.worldRevision,openRunIns:new Set(openRunIns)};
    if(m)slotBookingSteps.set(slotId,"SETUP");
    else if(unavailable.length)slotBookingSteps.set(slotId,"CAST");
    expanded=expanded===slotId?null:slotId;render();
    if(segment&&expanded===slotId&&specialOwned===null&&port.specialMoments)
     void loadSpecialMoments();
   };
   // The full text summary is a touch target: players should not have to
   // hit a tiny chevron to edit the completed match or angle.
   label.classList.add("ppw-card-open-zone");
   label.setAttribute("role","button");
   label.setAttribute("tabindex","0");
   label.setAttribute("aria-label","Edit "+(m?"match":"angle")+" in slot "+(i+1)+
    " · "+headline);
   label.onclick=toggleBooking;
   label.onkeydown=event=>{
    if(event.key==="Enter"||event.key===" "){
     event.preventDefault();toggleBooking();
    }
   };
   const expand=button(expanded===slotId?"▴":"▾",toggleBooking,false,"ppw-expand");
   expand.setAttribute("aria-label","Open "+(m?"match":"angle")+" in slot "+(i+1));
   bar.append(expand,label,clock);
   const arrows=el("div","ppw-actions");
   arrows.setAttribute("role","group");
   arrows.setAttribute("aria-label","Reorder "+(m?"match":"angle")+" in slot "+(i+1));
   const up=moveLinkedRunningOrder(order,slotId,-1,linked);
   const down=moveLinkedRunningOrder(order,slotId,1,linked);
   const move=(next:string[]|null)=>{
    if(!next||!mutable())return;
    const active=arrows.contains(document.activeElement)?document.activeElement as HTMLElement:null;
    order=next;markDirty();render();
    if(active){
     const moved=root.querySelector<HTMLElement>('[data-booking-slot-id="'+CSS.escape(slotId)+'"]');
     const same=moved?.querySelector<HTMLElement>('[data-move="'+active.dataset.move+'"]:not(:disabled)');
     (same??moved?.querySelector<HTMLElement>(".ppw-card-grip"))?.focus();
    }
   };
   const earlier=button("↑",()=>move(up),!mutable()||!up,"ppw-reorder-accessible");
   const later=button("↓",()=>move(down),!mutable()||!down,"ppw-reorder-accessible");
   earlier.setAttribute("aria-label","Move "+(m?"match":"angle")+" in slot "+(i+1)+" earlier");
   later.setAttribute("aria-label","Move "+(m?"match":"angle")+" in slot "+(i+1)+" later");
   earlier.title="Move earlier";earlier.dataset.move="earlier";
   later.title="Move later";later.dataset.move="later";
   // Touch/Pen/Mouse drag handle, while labelled arrows remain the accessible
   // keyboard alternative. No item moves or saves until pointer release.
   const grip=el("span","ppw-card-grip","");
   grip.dataset.position=card.dataset.slot;
   grip.title="Drag to change running order. Keyboard: focus handle then use Up or Down.";
   grip.setAttribute("role","button");
   grip.setAttribute("tabindex","0");
   grip.setAttribute("aria-label","Reorder "+(m?"match":"angle")+" in slot "+(i+1)+
    " with Up and Down arrow keys");
   grip.onkeydown=event=>{
    if(!mutable())return;
    if(event.key==="ArrowUp"&&up){event.preventDefault();move(up);}
    if(event.key==="ArrowDown"&&down){event.preventDefault();move(down);}
   };
   let dragPointer:number|null=null,dragStartY=0,dragging=false,dropId=slotId;
   let pointerY=0,edgeSpeed=0,edgeFrame=0;
   const chooseTarget=()=>{
    // Coordinate hit testing remains reliable during pointer capture, even
    // when an iPhone browser has lifted the dragged grip above other elements.
    const candidate=[...root.querySelectorAll<HTMLElement>(
     ".ppw-card[data-booking-slot-id]")].find(node=>{
      const box=node.getBoundingClientRect();
      // The dragged handle is narrower than the ticket on mobile. Hit-test
      // vertically against the entire ticket rather than requiring its X span.
      return pointerY>=box.top&&pointerY<=box.bottom;
     });
    const id=candidate?.dataset.bookingSlotId;
    if(!id||id===dropId)return;
    root.querySelector(".ppw-card-drop-target")?.classList.remove("ppw-card-drop-target");
    dropId=id;
    if(dropId!==slotId)candidate?.classList.add("ppw-card-drop-target");
   };
   // Continuous edge scroll exists only while a touch is held near a boundary.
   // It works on long iPhone cards without scrolling or mutating saved World data.
   const edgeStep=()=>{
    edgeFrame=0;
    if(!dragging||dragPointer===null||edgeSpeed===0||!grip.isConnected)return;
    window.scrollBy(0,edgeSpeed);chooseTarget();
    edgeFrame=window.requestAnimationFrame(edgeStep);
   };
   const clearDrag=()=>{
    if(edgeFrame)window.cancelAnimationFrame(edgeFrame);
    edgeFrame=0;edgeSpeed=0;
    root.querySelector(".ppw-card-drop-target")?.classList.remove("ppw-card-drop-target");
    grip.classList.remove("ppw-card-grip-active");
    document.removeEventListener("pointermove",dragMove);
    document.removeEventListener("pointerup",dragFinish);
    document.removeEventListener("pointercancel",clearDrag);
    const pointer=dragPointer;
    dragPointer=null;dragging=false;
    if(pointer!==null&&grip.hasPointerCapture(pointer))grip.releasePointerCapture(pointer);
   };
   grip.onpointerdown=event=>{
    if(!mutable()||event.button!==0||dragPointer!==null)return;
    event.preventDefault();dragPointer=event.pointerId;dragStartY=event.clientY;
    dropId=slotId;pointerY=event.clientY;
    grip.setPointerCapture(event.pointerId);
    document.addEventListener("pointermove",dragMove);
    document.addEventListener("pointerup",dragFinish);
    document.addEventListener("pointercancel",clearDrag);
   };
   const dragMove=(event:PointerEvent)=>{
    if(dragPointer!==event.pointerId)return;
    pointerY=event.clientY;
    if(!dragging&&Math.abs(event.clientY-dragStartY)<9)return;
    dragging=true;grip.classList.add("ppw-card-grip-active");
    chooseTarget();
    const bottom=window.innerHeight-125;
    edgeSpeed=event.clientY<78?-12:event.clientY>bottom?12:0;
    if(edgeSpeed&&!edgeFrame)edgeFrame=window.requestAnimationFrame(edgeStep);
    else if(!edgeSpeed&&edgeFrame){
     window.cancelAnimationFrame(edgeFrame);edgeFrame=0;
    }
   };
   const dragFinish=(event:PointerEvent)=>{
    if(dragPointer!==event.pointerId)return;
    const target=dropId,wasDragging=dragging;
    clearDrag();
    if(!wasDragging||target===slotId||!mutable())return;
    move(dropLinkedRunningOrder(order,slotId,target,linked));
   };
   grip.onlostpointercapture=event=>{if(event.pointerId===dragPointer)clearDrag();};
   arrows.append(grip,earlier,later);
   if(segment?.sourceMatchSlotId&&
    order[i-1]===segment.sourceMatchSlotId)
    label.append(el("small","ppw-card-linked","Follows its match · moves together"));
   if(mutable()&&(up||down))bar.append(arrows);
   card.append(bar);
   if(m&&m.teams.flat().some(Boolean)){
    const matchup=el("div","ppw-card-matchup");
    if(m.teams.length<=2)for(const [sideIndex,side] of m.teams.entries()){
     if(sideIndex)matchup.append(el("span","ppw-card-versus","VS"));
     const group=el("div","ppw-card-matchup-side");
     const namedTeam=namedTagSide(side);
     // A trio is short enough to name all its wrestlers. Larger squads stay
     // condensed rather than creating an endless running-order ticket.
     if(namedTeam)group.append(el("span","ppw-card-person",namedTeam.name));
     else for(const person of side.slice(0,3))if(person)group.append(cardIdentity(person));
     if(side.length>3)group.append(el("span","ppw-card-extra-people",
      "+"+(side.length-3)+" more"));
     if(!side.some(Boolean))group.append(el("span","ppw-muted","Choose wrestlers"));
     matchup.append(group);
    }else{
     const entrants=m.teams.map(side=>side.filter((p):p is PersonPick=>p!==null)
      .map(selectedName).join(" & ")).filter(Boolean);
     matchup.append(el("span","ppw-card-multi-lineup",
      m.format==="BATTLE_ROYAL"?
       entrants.slice(0,4).join(" · ")+
        (entrants.length>4?" · +"+(entrants.length-4)+" more entrants":""):
       entrants.join("  VS  ")));
    }
    card.append(matchup);
   }
   if((m&&matchCastingReadiness(m).complete)||
    (segment&&angleCastingReadiness(segment).complete&&Boolean(segment.programmeId))){
    const facts=el("div","ppw-card-booked-facts");
    if(m){
     const winnerSide=m.winnerSide===null?null:m.teams[m.winnerSide];
     const winner=winnerSide&&(namedTagSide(winnerSide)?.name??winnerSide.filter(
      (person):person is PersonPick=>person!==null).map(selectedName).join(" & "));
     if(isNoWinnerMatchFinish(m.plannedFinish))facts.append(el("span","","No winner · "+nice(m.plannedFinish)));
     if(winner)facts.append(el("span","","Planned winner · "+winner));
     if(m.championshipId){
      const title=view.championships.find(c=>c.championshipId===m.championshipId);
      const stakes=m.titleOpportunityId?"Title opportunity":m.championshipContest==="INTERIM"?"Interim title":
       m.championshipContest==="UNIFICATION"?"Title unification":"Title match";
      facts.append(el("span","",stakes+" · "+(title?.name??"Championship")));
      if(m.storyClause)facts.append(el("span","",storyLabel(m.storyClause.kind)+" · "+m.storyClause.weeks+" weeks after a clean title loss"));
      if(title?.story)facts.append(el("span","",storySummary(title.story)+(m.storyOverride?" · Override · −1 trust on delivery":"")));
     }
     if(m.contenderStakes){
      const contenderTitle=view.championships.find(c=>c.championshipId===m.contenderStakes!.championshipId);
      facts.append(el("span","","No. 1 contender · "+(contenderTitle?.name??"Championship")+" · "+m.contenderStakes.weeks+" weeks"));
     }
     if(m.matchStakes){
      const status=m.matchStakes.kind==="CAREER_ON_THE_LINE"?
       (m.matchStakes.confirmed?" · Retirement confirmed":" · Confirmation required"):"";
      facts.append(el("span","",matchStakesLabel(m.matchStakes.kind)+status));
     }
     if(m.titleOpportunityDefence)facts.append(el("span","","Title opportunity defence"));
     if(m.titleOpportunityAfterSlotId)facts.append(el("span","","Post-match cash-in"));
     if(m.tournamentId)facts.append(el("span","","Tournament bout"));
      const storyIds=m.programmeId?[m.programmeId]:savedStories.get(slotId)??[];
      for(const storyId of storyIds){
       const story=view.programmes.find(p=>p.programmeId===storyId);
       if(story)facts.append(el("span","","Rivalry · "+story.label));
      }
    }
    if(segment?.programmeId){
     const feud=view.programmes.find(x=>x.programmeId===segment.programmeId);
     if(feud)facts.append(el("span","","Rivalry · "+feud.label));
    }
    const terms=[...facts.children].filter(x=>!x.textContent?.startsWith("Planned winner")&&!x.textContent?.startsWith("No winner"));
    if(terms.length){
     const details=document.createElement("details");
     const labels=[m?.championshipId?"Title":null,m?.matchStakes?"Stakes":null,m?.storyClause||m?.contenderStakes||view.championships.some(t=>t.championshipId===m?.championshipId&&t.story)?"Commitment":null,
      segment?.programmeId||m?.programmeId||savedStories.get(slotId)?.length?"Story":null,m?.tournamentId?"Tournament":null];
     details.append(el("summary","",labels.filter(Boolean).join(" · ")||"Stakes"),...terms);
     facts.append(details);
    }
    if(facts.childElementCount)card.append(facts);
   }
   if(segment&&expanded===slotId){
    const body=el("div","ppw-card-body");
    const readiness=angleCastingReadiness(segment);
    body.append(el("p","ppw-booking-hint",readiness.hint));
    const controls=el("div","ppw-control-grid ppw-angle-controls");
    const story=storyAngleFor(segment);
    const angleChange=(kind:EditorSegment["kind"]):Partial<EditorSegment>=>{
     if(["STABLE_INVITATION","STABLE_EXIT","STABLE_RECONCILIATION"].includes(kind))
      void loadStableChoices();
     return {kind,
      creativeBeat:segment.kind===kind?segment.creativeBeat:
       initialCreativeBeat(kind),
      scene:segment.kind===kind?(story&&segment.scene?{...segment.scene,purpose:initialAngleScene(kind).purpose}:segment.scene):initialAngleScene(kind),
      specialMoment:null,
      scriptedActions:segment.kind===kind?segment.scriptedActions:[],
      sourceMatchSlotId:segment.kind===kind&&!story?segment.sourceMatchSlotId:null,
      stableId:["STABLE_INVITATION","STABLE_EXIT","STABLE_RECONCILIATION"].includes(kind)?
       segment.stableId:null,
      stableDecision:["STABLE_INVITATION","STABLE_RECONCILIATION"].includes(kind)?
       segment.stableDecision:null,
      targetPresence:segment.kind===kind?segment.targetPresence:"MENTIONED",
      actors:LIMITED_ACTORS.has(kind)?segment.actors.slice(0,1):
       (kind==="RESCUE"||kind==="TURN")?segment.actors.slice(0,2):segment.actors,
      targets:["CELEBRATION","CONTRACT_SIGNING","DEBUT"].includes(kind)?
       []:["INTERRUPTION","RESCUE","POST_MATCH_ASSAULT"].includes(kind)?
        segment.targets.slice(0,1):segment.targets};
    };
    const setAngle=(kind:EditorSegment["kind"])=>editSegment(segment,angleChange(kind));
    const purposeChange=(from:EditorSegment,why:AngleScene["purpose"]):Partial<EditorSegment>=>{
     const beat=from.creativeBeat;
     const creativeBeat=beat?.kind==="ATTACK"?{...beat,objective:
       (why==="BUILD_TARGET_SYMPATHY"?"BUILD_SYMPATHY":
        why==="BUILD_RIVALRY"?"ESCALATE_RIVALRY":"GENERATE_HEAT") as
         typeof beat.objective}:
       beat?.kind==="DEBUT"?{...beat,objective:
        (why==="BUILD_ANTICIPATION"?"BUILD_EXCITEMENT":
         why==="UNSETTLE_RIVAL"?"UNSETTLE_RIVAL":
         why==="INTRODUCE_WRESTLER"?"ESTABLISH_STAR":"CREATE_MYSTERY") as
          typeof beat.objective}:beat;
      const source=isHandshakePurpose(why)?
       [...order.slice(0,order.indexOf(slotId))].reverse().map(id=>matches.get(id))
        .find(match=>match&&matchCastingReadiness(match).complete&&match.afterBell!=="HANDSHAKE"&&
         (!from.actors.length||assignedIds(match).includes(from.actors[0]!.personId))):null;
      return {scene:{...from.scene!,purpose:why},creativeBeat,
       sourceMatchSlotId:from.kind==="POST_MATCH_ASSAULT"?from.sourceMatchSlotId:source?.slotId??null,
       ...(source?handshakeOpponents(source,from):{}),
       vacatedChampionshipId:why==="VACATE_CHAMPIONSHIP"?from.vacatedChampionshipId:null};
    };
    const goal=story?.goal??angleGoalFor(segment.kind);
    controls.append(el("h3","ppw-angle-workflow-title","2 · What happens?"));
    controls.append(field("Creative direction",selector(goal,
     ANGLE_STORY_GOALS.map(x=>[x.value,x.label]),value=>
      setAngle(firstAngleFor(value as AngleGoal)),!mutable())));
    // Unlocked special moments live alongside ordinary angle types.
    const usual=ANGLE_TYPES.filter(x=>anglesForGoal(goal).includes(x.value));
    const unlocked=SPECIAL_MOMENTS.filter(x=>specialOwned?.includes(x.sku)&&
     anglesForGoal(goal).includes(x.kind));
    if(usual.length||unlocked.length){
     const options:[string,string][]=[...usual.map(x=>[x.value,x.label] as [string,string]),
      ...STORY_ANGLES.filter(x=>x.goal===goal).map(x=>[x.value,x.label] as [string,string]),
      ...unlocked.map(x=>[x.sku,"★ "+x.label] as [string,string])];
     controls.append(field("Angle type",selector(segment.specialMoment??story?.value??segment.kind,
      options,value=>{
       const moment=specialMomentBySku(value);
       if(moment){const scene=segment.kind===moment.kind?
        segment.scene??initialAngleScene(moment.kind):initialAngleScene(moment.kind);
        editSegment(segment,{kind:moment.kind,specialMoment:moment.sku,
         scene:{...scene,location:moment.locations[0]},
         creativeBeat:initialCreativeBeat(moment.kind)});
       }else{
        const chosen=STORY_ANGLES.find(x=>x.value===value);
        if(!chosen)setAngle(value as EditorSegment["kind"]);
        else{
         const change=angleChange(chosen.kind);
         editSegment(segment,{...change,...purposeChange({...segment,...change},chosen.purpose)});
        }
       }
      },!mutable())));
    }
     controls.append(field("Angle duration (minutes)",selector(String(segment.durationMinutes),
     [2,3,4,5,6,8,10,12,15,20,25,30].map(n=>[String(n),n+" min"]),
     value=>editSegment(segment,{durationMinutes:Number(value)}),!mutable())));
    if(supportsCreativeBeat(segment.kind)){
     const beat=segment.creativeBeat??initialCreativeBeat(segment.kind)!;
     for(const option of creativeFields(segment.kind)){
      if(segment.kind==="ATTACK"&&option.name==="objective")continue;
      const value=(beat as unknown as Record<string,string>)[option.name]??"";
      controls.append(field(option.label,selector(value,
       option.options.map(x=>[x.value,x.label]),
       next=>editSegment(segment,{creativeBeat:{
        ...beat,[option.name]:next
       } as SegmentCreativeBeat}),!mutable())));
     }
    }
    if(["STABLE_INVITATION","STABLE_EXIT","STABLE_RECONCILIATION"].includes(segment.kind)){
     if(stableChoices===null&&!stableChoicesLoading)void loadStableChoices();
     controls.append(field("Faction",selector(segment.stableId??"",
      [["",stableChoicesLoading?"Loading stables…":"Choose a stable"],
       ...(stableChoices??[]).map(x=>[x.stableId,x.name])],
      v=>editSegment(segment,{stableId:v||null}),!mutable()||stableChoices===null)));
    }
    if(["STABLE_INVITATION","STABLE_RECONCILIATION"].includes(segment.kind))
     controls.append(field(segment.kind==="STABLE_INVITATION"?
      "Invitation decision":"Reconciliation decision",
      selector(segment.stableDecision??"",
      [["","Choose scripted decision"],["ACCEPTED",
       segment.kind==="STABLE_INVITATION"?"Joins faction":"Reconciles"],
       ["REJECTED",segment.kind==="STABLE_INVITATION"?"Rejects invitation":"Rebuffs the offer"]],
      v=>editSegment(segment,{stableDecision:
       v?v as "ACCEPTED"|"REJECTED":null}),!mutable())));
    if(segment.kind==="TURN"&&eligibleTeams().length){
     const selectedTeam=eligibleTeams().find(t=>t.members.length===segment.actors.length&&
      t.members.every(p=>segment.actors.some(a=>a.personId===p.personId)));
     controls.append(field("Turn a complete tag team",selector(selectedTeam?.teamId??"",
      [["","Choose an established team"],...eligibleTeams().map(t=>[t.teamId,t.name])],
      id=>selectTeamForTurn(segment,id),!mutable())));
    }
    if(segment.kind==="TURN")
     controls.append(field("New alignment",selector(segment.turnTargetAlignment??"",
      [["","No alignment change"],["FACE","Face"],["HEEL","Heel"],
       ["TWEENER","Tweener"]],
      v=>editSegment(segment,{turnTargetAlignment:
       v?v as "FACE"|"HEEL"|"TWEENER":null}),!mutable())));
    if(segment.kind==="VIDEO_PACKAGE")
     controls.append(field("Video purpose",selector(segment.videoPurpose,
      VIDEO_PURPOSES.map(v=>[v,nice(v)]),
      v=>editSegment(segment,{videoPurpose:v as EditorSegment["videoPurpose"]}),!mutable())));
    if(needsSourceBout(segment.kind,segment.scene?.purpose)){
     const handshake=isHandshakePurpose(segment.scene?.purpose);
     const eligible=order.flatMap(matchSlot=>{
      const match=matches.get(matchSlot);
      if(!match||handshake&&(!matchCastingReadiness(match).complete||match.afterBell==="HANDSHAKE"))return [];
      return [[matchSlot,matchLabel(match)] as [string,string]];
     });
     controls.append(field("After which match?",selector(segment.sourceMatchSlotId??"",
      [["",eligible.length?"Choose the match":"Add a match for this angle"],
       ...eligible],value=>{
        const next=value?attachPostMatchAngle(order,slotId,value):null;
        const selected=value?matches.get(value):null;
        const candidates=new Set(selected?.teams.flat().flatMap(p=>p?[p.personId]:[])??[]);
        const handshakeCast=selected&&handshake?handshakeOpponents(selected,segment):null;
        segments.set(slotId,{...segment,sourceMatchSlotId:value||null,
         ...(handshakeCast??{targets:value?segment.targets.filter(p=>candidates.has(p.personId)):
          segment.targets})});
        if(next)order=next;
        markDirty();render();
       },!mutable())));
      controls.append(el("p","ppw-angle-guidance",
       handshake?"Use two wrestlers who faced each other in that match.":
        "Selecting a match moves this angle immediately after it. If the victim did not compete in that match, choose a new victim."));
     if(!handshake&&!eligible.some(([id])=>id===segment.sourceMatchSlotId))
      controls.append(el("p","ppw-angle-guidance",
       "Choose a wrestler who appeared in the selected match."));
    }
    if(segment.scene){
     const scene=segment.scene;
     // Interview presentation follows its actual stage rather than exposing a
     // second contradictory "Interview setting" picker under What.
     const moveScene=(place:typeof scene.location)=>{
      const beat=segment.creativeBeat;
      const nextBeat=segment.kind==="INTERVIEW"&&beat?.kind==="INTERVIEW"?{
       ...beat,format:(place==="IN_RING"?"IN_RING":
        ["OFFICE","HOTEL_LOBBY"].includes(place)?"SIT_DOWN":"BACKSTAGE") as typeof beat.format
      }:beat;
      editSegment(segment,{scene:{...scene,location:place},creativeBeat:nextBeat});
     };
     controls.append(el("h3","ppw-angle-workflow-title","3 · Where does it happen?"));
     // New scenes use appropriate places. Previously saved locations stay
     // available to edit; changing the angle type starts a fresh scene.
     const selectedSpecial=segment.specialMoment?
      specialMomentBySku(segment.specialMoment):null;
     const suggestedLocations=selectedSpecial?.locations??angleLocationsFor(segment.kind);
     const permitted=(suggestedLocations as readonly string[]).includes(scene.location)?
      suggestedLocations:[...suggestedLocations,scene.location];
     const areas=Object.keys(ANGLE_LOCATION_AREAS).filter(area=>
      permitted.some(place=>angleLocationArea(place)===area)) as
       (keyof typeof ANGLE_LOCATION_AREAS)[];
     if(segment.kind==="VIDEO_PACKAGE"&&scene.location==="VIDEO_SCREEN")
      controls.append(el("p","ppw-angle-guidance ppw-angle-direct-target",
       "Broadcast on the arena screens and television. Select the footage style under What."));
     else controls.append(field("Area",
      selector(angleLocationArea(scene.location),
       areas.map(area=>[area,angleSceneLabel(area)]),
       value=>{
        const area=value as keyof typeof ANGLE_LOCATION_AREAS;
        const first=permitted.find(place=>angleLocationArea(place)===area)!;
        moveScene(first);
       },!mutable())));
     if(segment.kind!=="VIDEO_PACKAGE"||scene.location!=="VIDEO_SCREEN")
      controls.append(field("Exact location",selector(scene.location,
      permitted.filter(place=>angleLocationArea(place)===
       angleLocationArea(scene.location)).map(place=>[place,angleSceneLabel(place)]),
      value=>moveScene(value as typeof scene.location),!mutable())));
     if(segment.kind==="ATTACK"||segment.kind==="POST_MATCH_ASSAULT"){
      controls.append(field("Attack intensity",selector(scene.intensity??"BEATDOWN",
       ANGLE_INTENSITIES.map(v=>[v,angleSceneLabel(v)]),
       value=>{
        const intensity=value as NonNullable<typeof scene.intensity>;
        editSegment(segment,{scene:{...scene,intensity,
         visual:intensity==="WARNING"&&scene.visual==="BLOODIED"?"NONE":scene.visual}});
       },!mutable())));
      controls.append(field("Visible aftermath",selector(scene.visual,
       ANGLE_VISUALS.filter(v=>scene.intensity!=="WARNING"||v!=="BLOODIED")
        .map(v=>[v,angleSceneLabel(v)]),
       value=>editSegment(segment,{scene:{...scene,
        visual:value as typeof scene.visual}}),!mutable())));
     }
     controls.append(el("h3","ppw-angle-workflow-title","4 · Why is this on the show?"));
     const suggestedPurposes=anglePurposesFor(segment.kind);
     const purposes=suggestedPurposes.includes(scene.purpose)?suggestedPurposes:
      [...suggestedPurposes,scene.purpose];
     controls.append(field("Storytelling purpose",selector(scene.purpose,
      purposes.map(v=>[v,angleSceneLabel(v)]),
      value=>{
       editSegment(segment,purposeChange(segment,value as AngleScene["purpose"]));
      },!mutable())));
     if(scene.purpose==="ANNOUNCE_TITLE_OPPORTUNITY")
      controls.append(el("p","ppw-angle-guidance","Cast the wrestler alone. A promo or interview can announce their agreed Backstage title opportunity."));
     if(scene.purpose==="SURPRISE_RETURN")
      controls.append(el("p","ppw-angle-guidance","Earns a return pop when the returning wrestler is back from a cleared injury or four or more weeks off your shows. If they appear sooner, the scene still airs normally. Injured wrestlers remain unavailable until cleared."));
     if(scene.purpose==="MYSTERY_ATTACK")
      controls.append(el("p","ppw-angle-guidance","Cast one real attacker privately. Results, commentary, Wire, Hot Tag and World News keep their identity hidden until you book a reveal scene."));
     if(scene.purpose==="REVEAL_ATTACKER")
      controls.append(el("p","ppw-angle-guidance","Cast the wrestler who carried out an unrevealed mystery attack. Revealing an ally, stablemate, rival or champion earns extra impact."));
     if(scene.purpose==="AUTHORITY_MAKES_MATCH")
      controls.append(el("p","ppw-angle-guidance","Management or your promotion owner steps in to make the match official. Book the match later on the same card to carry the ruling straight into the broadcast stakes."));
     if(scene.purpose==="VACATE_CHAMPIONSHIP"){
      const actorIds=new Set(segment.actors.map(p=>p.personId));
      const heldTitles=view.championships.filter(c=>!c.vacant);
      const matchingTitles=actorIds.size?heldTitles.filter(c=>
       (c.holderPeople??(c.holderId?[c.holderId]:[])).some(id=>actorIds.has(id))||
       [...matches.values()].some(m=>m.championshipId===c.championshipId&&
        assignedIds(m).some(id=>actorIds.has(id)))):heldTitles;
      const options=matchingTitles.length?matchingTitles:heldTitles;
      controls.append(field("Championship to vacate",selector(segment.vacatedChampionshipId??"",
       [["","Choose a championship"],...options.map(c=>[c.championshipId,c.name+(c.holderName?" · "+c.holderName:"")] as [string,string])],
       value=>editSegment(segment,{vacatedChampionshipId:value||null}),!mutable())));
      controls.append(el("p","ppw-angle-guidance",
       "Explicit booking decision: the selected champion voluntarily vacates this championship when the segment airs on the show (not when saving a draft)."));
     }
     controls.append(el("p","ppw-angle-guidance ppw-angle-purpose-disclaimer",
      "This is the booker's intention, not a guaranteed reaction or result."));
    }
    if(view.programmes.length)
     body.append(field("Rivalry (optional)",selector(segment.programmeId??"",
      [["","None"],...view.programmes.map(p=>[
       p.programmeId,p.label+" · Heat "+(p.heat??"—")])],
      v=>editSegment(segment,{programmeId:v||null}),!mutable())));
    const linked=view.programmes.find(p=>p.programmeId===segment.programmeId);

    if(linked?.latestFollowUp){
     const followUp=el("p","ppw-card-angle-continuity",
      storyDirectionHint(linked.latestFollowUp,"SEGMENT"));
     body.append(followUp);
    }
    if(!SEGMENT_BOOKING_RULES[segment.kind].allowTargets)
     body.append(el("p","ppw-angle-guidance ppw-angle-direct-target",
      "To address someone directly, choose Challenge or Confrontation and select a target."));

    body.append(el("h3","ppw-angle-workflow-title","1 · Who is involved?"));
    for(const role of ["actors","targets"] as const){
     if(role==="targets"&&!SEGMENT_BOOKING_RULES[segment.kind].allowTargets)continue;
     const section=el("div","ppw-side");
     const specialist=segment.kind==="RESCUE";
     const heading=specialist?role==="actors"?
      "Attacker first · rescuer second":"Wrestler being rescued":
      segment.kind==="INTERRUPTION"?role==="actors"?"Interrupter":"Speaker interrupted":
      segment.kind==="POST_MATCH_ASSAULT"?role==="actors"?"Attacker":"Victim from the match":
      role==="actors"?segment.kind==="INTERVIEW"?"Speaker":
       ["ATTACK","POST_MATCH_ASSAULT"].includes(segment.kind)?"Attacker":
       segment.kind==="CHALLENGE"?"Challenger":"Who appears":
       segment.kind==="STABLE_EXIT"&&segment.creativeBeat?.kind==="STABLE_EXIT"&&
        ["EXPULSION_SCENE","BEATDOWN"].includes(segment.creativeBeat.departure)?
         "Member being expelled":
       segment.kind==="INTERVIEW"?"Subject (optional)":
       segment.kind==="PROMO"?"Wrestler being discussed (optional)":
       ["ATTACK","POST_MATCH_ASSAULT"].includes(segment.kind)?
        "Target / victim":"Other person involved";
     section.append(el("h3","",heading));
     for(const person of segment[role]){
      const line=el("div","ppw-elimination-row");
      line.append(el("span","",selectedName(person)),
       button("×",()=>editSegment(segment,{[role]:segment[role].filter(p=>p.personId!==person.personId)}),
        !mutable()));
      section.append(line);
     }
     const targetAllowed=SEGMENT_BOOKING_RULES[segment.kind].allowTargets;
     if(role==="actors"||targetAllowed)
      section.append(button("+ Add "+(role==="actors"?
       specialist?(segment.actors.length?"rescuer":"attacker"):
        segment.kind==="INTERRUPTION"?"interrupter":
        ["ATTACK","POST_MATCH_ASSAULT"].includes(segment.kind)?"attacker":
        segment.kind==="INTERVIEW"?"speaker":"wrestler":
       specialist?"person being rescued":
        segment.kind==="INTERRUPTION"?"speaker":
        segment.kind==="POST_MATCH_ASSAULT"?"wrestler from the match":
        segment.kind==="INTERVIEW"?"subject":"target"),()=>{
       chooseSegmentTalent(slotId,role);
      },!mutable()||segment.actors.length+segment.targets.length>=30||
       (role==="actors"&&segment.actors.length>=SEGMENT_BOOKING_RULES[segment.kind].maxActors)||
       (role==="targets"&&["RESCUE","POST_MATCH_ASSAULT"].includes(segment.kind)&&
        segment.targets.length>=1),"ppw-angle-cast-button"));
     section.querySelector<HTMLElement>(".ppw-angle-cast-button")?.setAttribute("data-picker-opener",role);
     // Existing 2v2/3v3 units are already available from the card projection.
     // Faction members are looked up once, only if the user requests them.
     // Whole-unit shortcuts are for ensemble scenes, not individual
     // membership commands: faction invitation/exit/reconciliation settle
     // one authored wrestler per story beat.
     const ensemble=!["STABLE_INVITATION","STABLE_EXIT",
      "STABLE_RECONCILIATION"].includes(segment.kind);
     const groupRole=ensemble&&(role==="actors"?
      SEGMENT_BOOKING_RULES[segment.kind].maxActors>=3||segment.kind==="TURN":
      !["RESCUE","POST_MATCH_ASSAULT"].includes(segment.kind));
     if(groupRole){
      const groups=[
       ...(view.bookableTeams??[]).map(t=>["team:"+t.teamId,"Team · "+t.name]),
       ...(segment.kind==="TURN"&&role==="actors"?[]:
        (view.bookableTrios??[]).map(t=>["trio:"+t.trioId,"Trio · "+t.name])),
       ...(segment.kind==="TURN"&&role==="actors"?[]:
        (stableChoices??[]).filter(t=>(t.members?.length??0)>0)
         .map(t=>["stable:"+t.stableId,"Faction · "+t.name]))
      ];
      if(groups.length)section.append(field(segment.kind==="TURN"&&role==="targets"?
       "Cast a target group":"Cast a team, trio or faction",
       selector("",[["","Choose a group"],...groups],v=>
        castAngleGroup(segment,role,v),!mutable())));
      if(stableChoices===null&&port.stableChoices&&
       !(segment.kind==="TURN"&&role==="actors"))
       section.append(button(stableChoicesLoading?"Loading factions…":
        "+ Include factions",()=>void loadStableChoices(),!mutable()||stableChoicesLoading,
        "ppw-angle-cast-faction"));
     }
     if(role==="targets"&&segment.targets.length&&
       ["PROMO","INTERVIEW","CHALLENGE"].includes(segment.kind))
      section.append(field("Target participation",selector(segment.targetPresence,
       [["MENTIONED","Spoken about · not appearing"],
        ["ON_SCREEN","Appears on screen · paid appearance"]],
       v=>editSegment(segment,{targetPresence:v as "MENTIONED"|"ON_SCREEN"}),!mutable())));
     if(role==="targets"&&REQUIRED_TARGETS.has(segment.kind)&&segment.targets.length===0)
      section.append(el("p","ppw-muted","This angle needs a target."));
     body.append(section);
    }
    body.append(controls);
    body.append(button("Remove angle",()=>{
     segments.delete(slotId);order=order.filter(x=>x!==slotId);
     inProgressWizards.delete(slotId);
     expanded=null;markDirty();render();
    },!mutable(),"ppw-remove"));
    card.append(body);
   }else if(m&&expanded===slotId){
    const body=el("div","ppw-card-body");
    const readiness=matchCastingReadiness(m);
    body.append(el("p","ppw-booking-hint",readiness.hint));
    if(m.tournamentId){
     const bracket=view.tournamentBouts?.find(b=>
      b.tournamentId===m.tournamentId&&b.boutNo===m.tournamentBoutNo);
     const tag=el("div","ppw-tournament-match-note");
     tag.append(el("strong","","Tournament · "+(bracket?.tournamentName??"Bracket")+
      " · "+(bracket?.round&&bracket.format==="ROUND_ROBIN"?"Block round "+bracket.round:tournamentBoutLabel(bracket?.entrantsCount??4,m.tournamentBoutNo??0,bracket?.format))),
      el("small","","The wrestlers must match the bracket; the selected winner remains yours to script."));
     if(mutable())tag.append(button("Make this a regular match",()=>{
      edit(m,{tournamentId:undefined,tournamentBoutNo:undefined,tournamentFormat:undefined,
       championshipId:undefined,championshipContest:undefined});
     }));
     body.append(tag);
    }
    const matchConcerns=concerns.filter(x=>x.slotId===slotId);
    if(matchConcerns.length){
     const review=el("section","ppw-card-match-consents");
     review.append(el("h3","","Creative agreement for this match"));
     if(dirty)review.append(el("p","ppw-card-creative-advice",
      "The current agreements apply to the last saved version. Save to check these edits."));
     for(const issue of matchConcerns){
      const row=el("p","ppw-card-match-consent");
      const status=dirty?"Recheck needed":
       issue.reason==="CONSULTATION_REQUESTED"?"Consultation only":
       issue.decision==="APPROVED"?
        issue.approvalSource==="STANDING_PROGRAMME"?"Rivalry agreement":
         "Exact match agreed":
       issue.decision==="DECLINED"?"Declined":
       "Approval needed";
      row.append(el("strong","",issue.name+" · "),el("span","",status));
      review.append(row);
      if(!dirty&&issue.requiresConsent&&issue.decision==="NOT_REQUESTED"&&
       port.requestCreativeConsent&&view.canEdit&&!view.ready)
       review.append(button("Ask "+issue.name,()=>{
        expanded=null;void requestAgreement(slotId,issue.personId);
       },saving,"ppw-card-creative-ask"));
      if(!dirty&&issue.decision==="DECLINED"){
       const advice=consentRebookingAdvice(issue,m.plannedFinish);
       if(advice)review.append(el("p","ppw-card-creative-advice",advice));
       if(issue.discussion)review.append(el("p","",issue.discussion));
       if(issue.alternatives?.length&&mutable()&&!view.ready&&!needsRevisionRefresh){
        review.append(el("p","","Keep your winner and change only the finish. Save to recheck every agreement. Full approval still applies."));
        for(const plannedFinish of issue.alternatives)
         review.append(button(plannedFinish==="FLASH_PIN"?"Use a flash pin":"Try a protected finish",
          ()=>edit(m,{plannedFinish}),saving,"ppw-card-creative-edit"));
       }
      }
     }
     body.append(review);
    }
    // A fully cast draft can be discussed before Save Card. No approval
    // is assumed: the server checks the contract, proposed slot and signature.
    if(dirty&&view.canEdit&&!view.ready&&port.requestCreativeConsent&&
      matchCastingReadiness(m).complete){
     const actions=el("section","ppw-card-match-consents ppw-card-draft-consents");
     actions.append(el("h3","","Creative control decisions"));
     const buttons=el("div","ppw-card-consent-buttons");
     const replies=el("div","ppw-card-consent-replies");
     replies.setAttribute("aria-live","polite");
     const offered=new Set<string>();
     for(const [sideNo,side] of m.teams.entries())for(const wrestler of side){
      if(!wrestler||offered.has(wrestler.personId))continue;
      const person=roster.get(wrestler.personId);
      const loses=!isNoWinnerMatchFinish(m.plannedFinish)&&m.winnerSide!==null&&sideNo!==m.winnerSide;
      const requires=person?.creativeControl==="FULL_APPROVAL"||
       person?.creativeControl==="PROTECTED_FINISHES"&&loses&&
       (["CLEAN_PIN","SUBMISSION"].includes(m.plannedFinish)||m.afterBell==="BEATDOWN");
      if(!requires)continue;
      offered.add(wrestler.personId);
      const name=person?.name??wrestler.personId;
      buttons.append(button("Ask "+name+" about this draft",
       ()=>void requestDraftAgreement(m,wrestler.personId),saving,"ppw-card-creative-ask"));
      const feedback=draftConsentFeedback.get(m.slotId+":"+wrestler.personId);
      if(feedback){
       const item=el("p","ppw-card-consent-response",feedback.name+" · "+feedback.text);
       item.dataset.level=feedback.failed?"error":"confirmed";
       item.setAttribute("role",feedback.failed?"alert":"status");
       replies.append(item);
      }
     }
     if(offered.size){
      actions.append(buttons);
      if(replies.childElementCount)actions.append(replies);
      body.append(actions);
     }
    }
     const controls=el("div","ppw-control-grid");
    const noWinner=isNoWinnerMatchFinish(m.plannedFinish);
    const needsWinnerPick=inProgressWizards.has(slotId)&&!explicitlyScripted.has(slotId);
    const winnerPicker=el("fieldset","ppw-winner-picker");
    winnerPicker.append(el("legend","","Choose winner"));
    if(m.teams.length>6){
     winnerPicker.append(createChoiceDialog("Choose winner",needsWinnerPick||m.winnerSide===null?"":String(m.winnerSide),
      [{value:"",label:"Choose winner",disabled:true},...m.teams.map((side,index)=>({value:String(index),
       label:side.filter((p):p is PersonPick=>p!==null).map(selectedName).join(" & ")||
       "Entrant "+(index+1)}))],v=>scriptWinner(m,Number(v)),!mutable()));
    }else for(const [sideIndex,side] of m.teams.entries()){
     const names=side.filter((p):p is PersonPick=>p!==null).map(selectedName);
     const label=names.join(" & ")||(m.format==="BATTLE_ROYAL"?
      "Entrant "+(sideIndex+1):"Side "+sideLabel(sideIndex));
     const active=sideIndex===m.winnerSide&&!needsWinnerPick;
     const choice=button(label,()=>scriptWinner(m,sideIndex),
      !mutable(),"ppw-winner-choice"+(active?" ppw-winner-selected":""));
     choice.setAttribute("aria-pressed",String(active));
     winnerPicker.append(choice);
    }
    if(noWinner)controls.append(el("p","ppw-angle-guidance ppw-winner-picker","No winner will be recorded."));
    else controls.append(winnerPicker);
    // A solo/relationship/faction storyline is linked explicitly, never
    // inferred from a wrestler's mere appearance in an unrelated match.
    // The server rechecks active story ownership and actual match cast.
    const matchPeople=new Set(assignedIds(m));
    const stories=view.programmes.filter(p=>
     (p.programmeFormat??"RIVALRY")!=="RIVALRY"&&
     (p.cast.some(member=>matchPeople.has(member.personId))||
      p.programmeId===m.programmeId));
    if(stories.length&&!m.tournamentId)
     controls.append(field("Rivalry (optional)",selector(m.programmeId??"",
      [["","None"],...stories.map(p=>[p.programmeId,p.label])],
      v=>edit(m,{programmeId:v||null}),!mutable())));
    controls.append(field("Intent",selector(m.intent,
     MATCH_INTENTS.map(x=>[x,nice(x)]),
      v=>setMatch(slotId,changeMatchIntent(matches.get(slotId)??m,v)),!mutable())));
    const simFormat=m.format==="MULTI_TEAM"?"MULTI_TEAM":
     ["TRIOS","FOUR_V_FOUR","FIVE_V_FIVE"].includes(m.format)?"LARGE_TEAM":m.format;
    controls.append(field("Stipulation",selector(m.stipulation??"STANDARD",
     compatibleStipulations(simFormat).filter(code=>code!=="FACTION_WAR"||
      ["TRIOS","FOUR_V_FOUR"].includes(m.format)).map(code=>[
      code,MATCH_STIPULATIONS.find(x=>x.value===code)!.label]),
     v=>setStipulation(m,v as MatchStipulation),!mutable())));
    const stip=m.stipulation??"STANDARD";
    const impact=stip==="STANDARD"?null:(()=>{
     const detail=MATCH_STIPULATIONS.find(x=>x.value===stip)!;
     const safety=stipulationInjuryRisk(stip);
     const risk=safety>=1.3?"HIGH":safety>=1.15?"ELEVATED":"MODERATE";
     const note=el("p","ppw-angle-guidance ppw-stipulation-impact",
      detail.summary+" · "+risk+" injury exposure"+
      " · Performance depends on wrestler suitability, fitness and match length. No automatic star bonus.");
     return note;
    })();
    controls.append(field("Finish",selector(m.plannedFinish,
     permittedStipulationFinishes(m.stipulation??"STANDARD",simFormat,{
      elimination:m.elimination,tournament:Boolean(m.tournamentId),
      block:isTournamentBlockBout(m.tournamentFormat,m.tournamentBoutNo),
     }).map(x=>[x,nice(x)]),
      v=>{
       if(v===m.plannedFinish)return;
       const leavesNoWinner=isNoWinnerMatchFinish(v);
       const apply=()=>{
        if(!mutable()||matches.get(slotId)!==m)return;
        if(leavesNoWinner){
         explicitlyScripted.delete(slotId);
         openRunIns.delete(slotId);
        }
        edit(m,{plannedFinish:v,cheatingWrestlerId:undefined,
         finishProp:undefined,refereeSpot:undefined,
         ...(leavesNoWinner?{winnerSide:null,interference:undefined}:{})});
       };
       const consequences=[];
       if(m.cheatingWrestlerId||m.finishProp||m.refereeSpot)
        consequences.push("Changing the finish will clear the scripted cheating, weapon and referee details.");
       if(leavesNoWinner&&m.interference)consequences.push("This finish removes the scripted run-in.");
       if(consequences.length){
        void confirmAction(consequences.join(" "),{title:"Change the finish?",confirm:"Change finish"})
         .then(accepted=>{if(accepted)apply();});
        return false;
       }
       apply();
      },!mutable())));
    if(m.plannedFinish==="FOREIGN_OBJECT")
     controls.append(field("Weapon used",selector(m.finishProp??"",
      [["","Choose the object"],...FINISH_PROPS.map(x=>[x.value,x.label])],
      v=>edit(m,{finishProp:v?v as FinishProp:undefined}),!mutable())));
    if(["FOREIGN_OBJECT","PROTECTED_FINISH"].includes(m.plannedFinish))
     controls.append(field("Referee spot",selector(m.refereeSpot??"",
      [["","Standard officiating"],...REFEREE_SPOTS.map(x=>[x.value,x.label])],
      v=>edit(m,{refereeSpot:v?v as RefereeSpot:undefined}),!mutable())));
    const cheatingSide=m.plannedFinish==="FOREIGN_OBJECT"?m.winnerSide:
     m.plannedFinish==="DISQUALIFICATION"&&m.winnerSide!==null?1-m.winnerSide:-1;
    if(m.format==="SINGLES"&&cheatingSide!==null&&cheatingSide>=0){
     const cheaters=m.teams[cheatingSide]!.filter((p):p is PersonPick=>p!==null);
     controls.append(field(m.plannedFinish==="DISQUALIFICATION"?
      "Who gets caught cheating?":"Who uses the foreign object?",
      selector(m.cheatingWrestlerId??"",
       [["","Choose wrestler"],...cheaters.map(p=>[p.personId,selectedName(p)])],
       v=>edit(m,{cheatingWrestlerId:v||undefined}),!mutable())));
    }
    const titleDivision=["SINGLES","TRIPLE_THREAT","FOUR_WAY"].includes(m.format)?
     "SINGLES":m.format==="TAG"||
      m.format==="MULTI_TEAM"&&m.teams.every(team=>team.length===2)?"TAG":null;
    if(titleDivision){
     const choices:[string,string][]=[["","Non-title match"],
      ...view.championships.filter(c=>{
        if(c.division!==titleDivision)return false;
        const people=m.teams.flat().filter((x):x is PersonPick=>x!==null);
        const picked=new Set(people.map(x=>roster.get(x.personId)?.division));
        return !c.bookingDivision||!people.length||
         picked.size===1&&picked.has(c.bookingDivision);
       })
       .flatMap((c):[string,string][]=>{
        if(!c.interim)return [[c.championshipId,c.name+
         (c.vacant?" · VACANT":c.holderName?" · "+c.holderName:"")]];
        if(!c.interim.currentWeek||m.teams.length!==2||m.elimination)return [];
        return [[JSON.stringify(["INTERIM",c.championshipId]),"Interim "+c.name+
         " · "+(c.interim.holderName??"Vacant")],
         ...(c.interim.unificationOpen&&c.interim.holderName?
          [[JSON.stringify(["UNIFICATION",c.championshipId]),c.name+" · Unification"] as [string,string]]:[])];
       })];
     const rule=view.championships.find(title=>title.championshipId===m.championshipId)?.heritageRule;
     if(rule)controls.append(el("p","ppw-booking-hint",HERITAGE_RULES[rule].description));
     const titleChoice=m.championshipContest?JSON.stringify([m.championshipContest,m.championshipId]):
      m.championshipId??"";
     controls.append(createChoiceDialog("Championship",titleChoice,
      choices.map(([value,label])=>({value,label})),
      value=>{
       const title=view!.championships.find(c=>c.championshipId===value);
       if(!value||title)edit(m,{championshipId:value||undefined,championshipContest:undefined,
        titleOpportunityId:value===m.championshipId?m.titleOpportunityId:undefined,
        titleOpportunityDefence:value?undefined:m.titleOpportunityDefence,
        titleOpportunityAfterSlotId:value===m.championshipId?m.titleOpportunityAfterSlotId:undefined});
       else{
        const [championshipContest,championshipId]=JSON.parse(value) as ["INTERIM"|"UNIFICATION",string];
        edit(m,{championshipContest,championshipId,titleOpportunityId:undefined,titleOpportunityDefence:undefined,titleOpportunityAfterSlotId:undefined});
       }
      },!mutable()));
    }else if(m.championshipId){
     controls.append(el("p","ppw-alert ppw-error",
      "Championships require 2–4 singles wrestlers or teams of two in a tag match. Remove the title before saving."));
    }
    if(m.titleOpportunityId&&!m.titleOpportunityDefence){
     const previous=order[order.indexOf(m.slotId)-1];
     if(previous&&matches.has(previous))controls.append(createChoiceDialog("Opportunity timing",
      m.titleOpportunityAfterSlotId??"",[{value:"",label:"Announced title match"},
       {value:previous,label:"Cash in after the preceding match"}],
      value=>edit(m,{titleOpportunityAfterSlotId:value||undefined}),!mutable()));
    }
    controls.append(field("Minutes",numberField(m.plannedLengthMinutes,
     stipulationMinimumMinutes(m.stipulation??"STANDARD"),60,
     // Native change fires as the player taps the next control. Keep that
     // control mounted until its click, using the updated draft immediately.
     v=>{
      const latest=matches.get(slotId);
      if(latest&&latest.plannedLengthMinutes!==v)
       setMatch(slotId,{...latest,plannedLengthMinutes:v},false);
     },!mutable())));
    if(impact)controls.append(impact);
    body.append(controls);
    // One direct run-in choice in Script, never another nested accordion.
    // An existing authored run-in always exposes its fields on reopening.
    if(!noWinner&&(m.format==="SINGLES"||m.format==="TAG")&&stipulationAllowsRunIn(m.stipulation??"STANDARD")){
     const run=el("section","ppw-run-in");
     const active=Boolean(m.interference)||openRunIns.has(slotId);
     const heading=el("div","ppw-run-in-header");
     heading.append(el("strong","","Match run-in"));
     if(!active)heading.append(button("+ Add run-in",()=>{
      openRunIns.add(slotId);render();
     },!mutable(),"ppw-run-in-toggle"));
     else if(!m.interference)heading.append(button("Cancel",()=>{
      openRunIns.delete(slotId);render();
     },false,"ppw-run-in-toggle"));
     run.append(heading);
     if(active){
      run.append(button(m.interference?
       "Change wrestler · "+(roster.get(m.interference.personId)?.name??"Selected wrestler"):
       "Choose run-in wrestler",()=>chooseRunInTalent(slotId),!mutable(),"ppw-run-in-person"));
      if(m.interference){
       const spot=m.interference;
       const support=el("div","ppw-run-in-choices");
       support.setAttribute("role","group");
       support.setAttribute("aria-label","Which side?");
       for(const [value,label] of [["A","Help Side A"],["B","Help Side B"]] as const){
        const action=button(label,()=>edit(m,{interference:{...spot,
         aidedSide:value,plannedOutcome:value===(m.winnerSide===0?"A":"B")?
          spot.plannedOutcome:"THWARTED"}}),!mutable(),"ppw-run-in-option");
        action.setAttribute("aria-pressed",String(spot.aidedSide===value));
        support.append(action);
       }
       run.append(el("strong","ppw-run-in-subhead","Supports"),support);
       const result=el("div","ppw-run-in-choices");
       result.setAttribute("role","group");
       result.setAttribute("aria-label","What happens?");
       for(const [value,label] of [["SUCCESS","Run-in succeeds"],
        ["THWARTED","Run-in thwarted"]] as const){
        const action=button(label,()=>edit(m,{interference:{...spot,
         plannedOutcome:value,
         aidedSide:value==="SUCCESS"?(m.winnerSide===0?"A":"B"):spot.aidedSide
        }}),!mutable(),"ppw-run-in-option");
        action.setAttribute("aria-pressed",String(spot.plannedOutcome===value));
        result.append(action);
       }
       run.append(el("strong","ppw-run-in-subhead","Run-in result"),result);
       run.append(button("Remove run-in",()=>{
        openRunIns.delete(slotId);edit(m,{interference:undefined});
       },!mutable(),"ppw-run-in-clear"));
      }
     }
     body.append(run);
    }else if(!noWinner&&(m.format==="SINGLES"||m.format==="TAG")){
     body.append(el("p","ppw-angle-guidance","Outside run-ins are available under Standard and Hardcore / No DQ rules."));
    }
    if(m.format!=="SINGLES"){
     const snapshots=new Map<string,ConditionSnapshot>();
     for(const [personId,profile] of roster)
      snapshots.set(personId,{inRingQuality:profile.inRingQuality??null,
       matchCraft:profile.matchCraft??null,presentation:profile.presentation??null,
       stamina:profile.stamina??null,safety:profile.safety??null,
       fatigue:profile.fatigue??null,wear:profile.wear??null});
     const condition=bookedConditionReport(m,snapshots);
     if(condition.length){
      const sheet=document.createElement("details");
      sheet.className="ppw-match-style";
      sheet.append(el("summary","","Wrestler condition · all competitors"));
      sheet.append(el("p","ppw-match-style-fineprint",
       "Review the current condition of every booked wrestler. These figures do not confirm medical clearance or creative approval."));
      for(const person of condition){
       const line=el("p","ppw-match-style-fitness-row");
       line.append(el("strong","",roster.get(person.personId)?.name??person.personId),
        el("span","",person.known?
         "Stamina "+person.stamina+" · Safety "+person.safety+
         " · Fatigue "+person.fatigue+" · Wear "+person.wear:
         "Current condition unavailable"));
       sheet.append(line);
      }
      body.append(sheet);
     }
    }
    if(m.format==="SINGLES"){
     const sheet=el("section","ppw-match-style");
     sheet.append(el("h4","","Detailed match direction"));
     const style=editorMatchStyle(m),load=editorStyleLoad(m);
     const dims=el("div","ppw-match-style-grid");
     const names:Record<MatchStyleDimension,string>={
      competitiveness:"Competition",technical:"Technical wrestling",
      story:"Storytelling",intensity:"Intensity",risk:"Risk",epic:"Big-match spectacle"};
     for(const key of MATCH_STYLE_DIMENSIONS){
      const label=el("label","ppw-match-style-control");
      const top=el("span","ppw-match-style-control-top");
      top.append(el("strong","",names[key]),el("output","",String(style[key])));
      const range=document.createElement("input");
      range.type="range";range.min="0";range.max="100";range.step="1";
      range.value=String(style[key]);range.disabled=!mutable();
      range.setAttribute("aria-label",names[key]);
      range.onchange=()=>setMatch(slotId,changeMatchStyle(matches.get(slotId)??m,key,Number(range.value)));
      label.append(top,range);dims.append(label);
     }
     // The match intent already sets these. They stay available, one tap away.
     const tune=el("details","ppw-match-style-tune") as HTMLDetailsElement;
     tune.open=openStyleTuning.has(slotId);
     tune.ontoggle=()=>{if(tune.open)openStyleTuning.add(slotId);else openStyleTuning.delete(slotId);};
     tune.append(el("summary","","Fine tune the style"),
      el("p","ppw-match-style-fineprint",m.style===undefined?"Set by your match intent. Move a slider only if you want something different.":"You have adjusted this match."),dims);
     sheet.append(tune);
     const workload=el("p","ppw-match-style-load");
     workload.dataset.load=load.band;
     workload.append(el("strong","","Expected workload · "+nice(load.band)),
      el("span","","Physical "+Math.round(load.physical)+" · Creative "+Math.round(load.creative)));
     sheet.append(workload);
     body.append(sheet);
    }
    if(m.format==="BATTLE_ROYAL"||m.format==="MULTI_TEAM"){
     const sizing=el("div","ppw-sizing");
     sizing.append(field(m.format==="BATTLE_ROYAL"?"Entrants":"Teams",
      numberField(m.teams.length,m.format==="BATTLE_ROYAL"?6:3,
       m.format==="BATTLE_ROYAL"?30:6,
       value=>changeSize(m,value),!mutable())));
     if(m.format==="MULTI_TEAM")
      sizing.append(field("Wrestlers per team",
       numberField(m.teams[0]!.length,2,5,
        value=>changeSize(m,m.teams.length,value),!mutable())));
     body.append(sizing);
    }
    for(let side=0;side<m.teams.length;side++){
     const sideCard=el("div","ppw-side");
     sideCard.append(el("h3","",m.format==="BATTLE_ROYAL"?
      "Entrant "+(side+1):"Side "+sideLabel(side)));
     if(m.format==="TRIOS"&&m.teams[side]!.length===3&&eligibleTrios().length){
      const booked=eligibleTrios().find(t=>
       t.members.every(p=>m.teams[side]!.some(chosen=>chosen?.personId===p.personId)));
      sideCard.append(field("Choose trio",selector(booked?.trioId??"",
       [["","Select a complete trio"],...eligibleTrios().map(t=>[t.trioId,t.name])],
       id=>selectTrioForMatch(m,side,id),!mutable())));
     }
     if(m.teams[side]!.length===2&&eligibleTeams().length){
      const booked=namedTagSide(m.teams[side]!);
      if(booked)sideCard.querySelector("h3")!.textContent=booked.name;
      sideCard.append(field("Choose tag team",selector(booked?.teamId??"",
       [["","Select a complete team"],...eligibleTeams().map(t=>[t.teamId,t.name])],
       id=>selectTeamForMatch(m,side,id),!mutable())));
     }
     for(let member=0;member<m.teams[side]!.length;member++){
      const picked=m.teams[side]![member];
      const choose=button(selectedName(picked),()=>{pickFor(slotId,side,member);},!mutable(),"ppw-picker-button");choose.dataset.pickerOpener="CAST:"+side+":"+member;choose.setAttribute("aria-label",selectedName(picked));sideCard.append(choose);
     }
     body.append(sideCard);
    }
    const elimination=el("div","ppw-elimination");
    if(m.format!=="BATTLE_ROYAL"){
     const label=el("label","ppw-check");
     const check=document.createElement("input");
     check.type="checkbox";check.checked=m.elimination;check.disabled=!mutable()||noWinner||m.stipulation==="FACTION_WAR";
     check.onchange=()=>edit(m,{elimination:check.checked});
     label.append(check,el("span","","Elimination rules"));
     elimination.append(label);
    }
    if(m.elimination){
     const fold=el("details","ppw-elimination-details");
     const header=document.createElement("summary");
     header.textContent="Elimination order · "+m.eliminationOrder.length+" sides";
     fold.append(header);
     for(const [index,side] of m.eliminationOrder.entries()){
      const line=el("div","ppw-elimination-row");
      line.append(el("span","","#"+(index+1)+" · "+
       (m.format==="BATTLE_ROYAL"?selectedName(m.teams[side]?.[0]??null):
        "Side "+sideLabel(side))));
      line.append(button("↑",()=>setMatch(slotId,moveElimination(m,index,-1)),
       !mutable()||index===0),
       button("↓",()=>setMatch(slotId,moveElimination(m,index,1)),
       !mutable()||index===m.eliminationOrder.length-1));
      fold.append(line);
     }
     elimination.append(fold);
    }
    body.append(elimination);
    body.append(button("Remove match",()=>{
     matches.delete(slotId);order=order.filter(x=>x!==slotId);
     inProgressWizards.delete(slotId);
     for(const [angleId,angle] of segments){
      if(angle.sourceMatchSlotId===slotId)
       segments.set(angleId,{...angle,sourceMatchSlotId:null,targets:[]});
     }
     expanded=null;markDirty();render();
    },!mutable(),"ppw-remove"));
    card.append(body);
   }
   // The original running order stays compact: move only its *existing*
   // match/angle editor into a foreground sheet, never build a second form.
   if(expanded===slotId){
    const body=card.querySelector<HTMLElement>(":scope > .ppw-card-body");
    if(body){
     // Both booking approaches edit the same typed models and submit through
     // the existing save, World revision, eligibility and consent pipeline.
     const readiness=m?matchCastingReadiness(m):angleCastingReadiness(segment!);
     const matchCast=m?matchCastStageReadiness(m):null;
     const stage=slotBookingSteps.get(slotId)??(m?"SETUP":(readiness.complete?"OUTCOME":"CAST"));
     const quick=Boolean(m&&quickSlots.has(slotId));
     const hasOutcome=!m||isNoWinnerMatchFinish(m.plannedFinish)||
      m.winnerSide!==null&&(!inProgressWizards.has(slotId)||explicitlyScripted.has(slotId));
     const castReadiness=matchCast??(stage==="CAST"?
      angleCastStageReadiness(segment!):readiness);
     const matchEditor=Boolean(m);
     const matchStage:1|2|3=stage==="OUTCOME"?2:stage==="REVIEW"?3:1;
     const fullEditor=!m&&!guidedFor(slotId)&&stage!=="REVIEW";
     const useBottomSheet=matchEditor||fullEditor;
     const activeView=view;
     const buildStaffBriefing=(view:typeof activeView)=>{
      const brief=el("section","ppw-guide-staff-review");
      const overview=el("div","ppw-guide-booking-summary");
      if(m){
       overview.append(el("strong","",matchLabel(m)),
        el("p","",nice(m.plannedFinish)+" · "+
         MATCH_STIPULATIONS.find(s=>s.value===(m.stipulation??"STANDARD"))!.label+
         " · "+m.plannedLengthMinutes+" min"),
        el("p","",m.winnerSide===null?"No winner":
         "Winner · "+m.teams[m.winnerSide]!
          .filter((p):p is PersonPick=>p!==null).map(selectedName).join(" & ")));
       if(m.championshipId){
        const title=view.championships.find(c=>c.championshipId===m.championshipId);
        overview.append(el("p","","Championship · "+(title?.name??"Selected championship")));
       }
      }else{
       overview.append(el("strong","",angleName),
        el("p","",segment!.actors.map(selectedName).join(", ")+
         (segment!.targets.length?" with "+segment!.targets.map(selectedName).join(", "):"")),
        el("p","",segment!.durationMinutes+" min"+
         (segment!.scene?" · "+angleSceneLabel(segment!.scene.location)+
          " · "+angleSceneLabel(segment!.scene.purpose):"")));
      }
      brief.append(overview);
      if(segment){
       const sequenceReview=createAngleSequenceReview(segment,
        id=>selectedName([...segment.actors,...segment.targets]
         .find(p=>p.personId===id)??null));
       if(sequenceReview)brief.append(sequenceReview);
      }
      const projected=forecastBookingAirtime(slotId,(m??segment)!,
       committedMatches,committedSegments,view.bookingClass,view.programme);
      const airtime=el("p","ppw-guide-airtime-note",
       "Show airtime with this booking · "+projected.total+
       (projected.limit===null?" min":" / "+projected.limit+" min")+
       (projected.overBy?
        " · Over by "+projected.overBy+
        " min. Shorten this or another slot before saving.":
        projected.limit!==null&&projected.remaining!<=10?
        " · Very little time left for entrances and breaks.":""));
      if(projected.overBy)airtime.dataset.level="watch";
      brief.append(airtime);
      const staff=slotNotes(slotId);
      const rh=activeRightHandCharacter(view.rightHand);
      const slotLiveRisks=(match:typeof m,angle:typeof segment)=>{
       const risks:{level:"watch"|"action";title:string;message:string}[]=[];
       if(match&&match.format==="SINGLES"){
        const snapshots=new Map<string,ConditionSnapshot>();
        for(const [id,person] of roster)snapshots.set(id,{inRingQuality:person.inRingQuality??null,
         matchCraft:person.matchCraft??null,presentation:person.presentation??null,
         stamina:person.stamina??null,safety:person.safety??null,
         fatigue:person.fatigue??null,wear:person.wear??null});
        for(const report of bookedStyleReadiness(match,snapshots).reports){
         if(report.status==="COMFORTABLE")continue;
         const name=roster.get(report.personId)?.name??report.personId;
         risks.push({level:report.status==="CONCERNED"?"watch":"action",
          title:name+(report.status==="CONCERNED"?" has concerns about this match":" is likely to refuse this match"),
          message:(report.reasons.length?report.reasons.map(nice).join(" · ")+". ":"")+
           "Change the style, length or opponent, or expect a weaker performance."});
        }
       }
       const ids=[...new Set(match?assignedIds(match):angle?[...angle.actors,...angle.targets].map(p=>p.personId):[])];
       for(const id of ids){
        const p=roster.get(id);
        if(!p)continue;
        const tired=typeof p.fatigue==="number"&&p.fatigue>=65,worn=typeof p.wear==="number"&&p.wear>=72;
        if(tired||worn)risks.push({level:"watch",title:(p.name??id)+" is "+(tired&&worn?"tired and worn down":tired?"tired":"worn down"),
         message:"High "+(tired&&worn?"fatigue and wear":tired?"fatigue":"wear")+" raises the injury risk and can drag the match down."});
       }
       return risks;
      };
      brief.append(el("h4","",rightHandLabel(rh,"Booking brief")));
      if(staff.length){
       for(const finding of staff){
        const item=el("div","ppw-guide-review-note");
        item.dataset.level=finding.level.toLowerCase();
        const colleague=view.advisers?.find(x=>x.role===finding.role);
        const source=finding.role==="HOUSE"?"House safety":
         (colleague?.name?"from "+colleague.name+" ("+nice(finding.role)+")":nice(finding.role));
        item.append(el("span","",rightHandLabel(rh,source)),
         el("strong","",finding.title),
         el("p","",finding.message));
        brief.append(item);
       }
      }
      // MPR11.8: the Right Hand brief must not say "no concerns" while the
      // readiness or condition readings below raise them.
      const liveRisks=slotLiveRisks(m,segment);
      for(const risk of liveRisks){
       const item=el("div","ppw-guide-review-note");
       item.dataset.level=risk.level;
       item.append(el("span","",rightHandLabel(rh,"Right Hand")),
        el("strong","",risk.title),el("p","",risk.message));
       brief.append(item);
      }
      if(!staff.length&&!liveRisks.length)brief.append(el("p","ppw-guide-reviewed-clear",
       "No specific booking concerns flagged on this slot."));
      // Keep the direct fix next to its staff diagnosis, above the statistics.
      const decision=bookingChoicePanel(slotId);
      if(decision)brief.append(decision);
      // The review must show the *actual* selected wrestlers' condition
      // readings, not only a generic staff warning. This uses the same
      // show-week talent snapshot already loaded by the booking editor.
      const reviewedIds=[...new Set(m?assignedIds(m):
       [...segment!.actors,...segment!.targets].map(p=>p.personId))];
      const conditions=reviewedIds.map(id=>roster.get(id))
       .filter((p):p is NonNullable<typeof p>=>Boolean(p))
       .map(p=>({
        person:p,
        readings:([
         ["Fatigue",p.fatigue],["Wear",p.wear],
         ["Stamina",p.stamina],["Safety",p.safety]
        ] as const).filter(([,value])=>typeof value==="number"&&Number.isFinite(value)),
        watch:typeof p.fatigue==="number"&&p.fatigue>=65||
         typeof p.wear==="number"&&p.wear>=72
       })).filter(item=>item.readings.length>0)
       .sort((a,b)=>Number(b.watch)-Number(a.watch)||
        Math.max(b.person.fatigue??0,b.person.wear??0)-
        Math.max(a.person.fatigue??0,a.person.wear??0));
      if(conditions.length){
       brief.append(el("h4","","Wrestler condition"));
       const makeCondition=(item:typeof conditions[number])=>{
        const line=el("div","ppw-guide-condition-row");
        line.dataset.level=item.watch?"watch":"normal";
        line.append(el("strong","",item.person.name??item.person.personId),
         el("span","",item.readings.map(([name,value])=>
          name+" "+Math.round(Number(value))+"/100").join(" · ")));
        return line;
       };
       const visible=el("div","ppw-guide-condition-list");
       for(const item of conditions.slice(0,4))visible.append(makeCondition(item));
       brief.append(visible);
       if(conditions.length>4){
        const more=document.createElement("details");
        more.className="ppw-guide-more-conditions";
        more.append(el("summary","","Show "+(conditions.length-4)+
         " more wrestler"+(conditions.length===5?"":"s")));
        const rest=el("div","ppw-guide-condition-list");
        for(const item of conditions.slice(4))rest.append(makeCondition(item));
        more.append(rest);brief.append(more);
       }
      }
      if(m&&m.format==="SINGLES"){
       const snapshots=new Map<string,ConditionSnapshot>();
       for(const [id,person] of roster){
        snapshots.set(id,{inRingQuality:person.inRingQuality??null,
         matchCraft:person.matchCraft??null,presentation:person.presentation??null,
         stamina:person.stamina??null,safety:person.safety??null,
         fatigue:person.fatigue??null,wear:person.wear??null});
       }
       const styleReadiness=bookedStyleReadiness(m,snapshots);
       if(styleReadiness.reports.length){
        brief.append(el("h4","","Performer readiness"));
        const reports=el("div","ppw-guide-readiness");
        for(const report of styleReadiness.reports){
         const item=el("div","ppw-guide-readiness-person");
         item.dataset.status=report.status;
         item.append(el("strong","",roster.get(report.personId)?.name??report.personId),
          el("span","",report.status==="COMFORTABLE"?"Ready":
           report.status==="CONCERNED"?"Has concerns":"Likely to refuse"));
         if(report.reasons.length)item.append(el("small","",
          report.reasons.map(nice).join(" · ")));
         reports.append(item);
        }
        brief.append(reports);
       }
      }
      if(m){
       const ids=new Set(assignedIds(m));
       const worked=view.programmes.filter(p=>{
        const cast=p.cast??[];
        return cast.some(x=>x.side==="A"&&ids.has(x.personId))&&
         cast.some(x=>x.side==="B"&&ids.has(x.personId));
       });
       brief.append(el("h4","","Relationships & concerns"));
       const contractTerms=previewMatchCreativeTerms(m,roster);
       for(const term of contractTerms.slice(0,3))
        brief.append(el("p","ppw-guide-creative-alert",term.message));
       if(contractTerms.length>3)
        brief.append(el("p","ppw-guide-creative-alert",
         "+"+(contractTerms.length-3)+" more contract terms need review."));
       if(worked.length)
        brief.append(el("p","",worked.map(p=>"Active rivalry · "+p.label).join(" · ")));
       else brief.append(el("p","","No active rivalry between these opponents."));
       const relevant=concerns.filter(c=>c.slotId===slotId);
       for(const issue of relevant)
        brief.append(el("p","ppw-guide-creative-alert",
         issue.name+" · "+(dirty?"Creative permission must be rechecked after saving":
          issue.decision==="APPROVED"?"Agreed to the saved version":
          issue.decision==="DECLINED"?"Declined this booking":
          "Creative approval requires attention")));
      }else if(segment?.programmeId){
       const story=view.programmes.find(p=>p.programmeId===segment.programmeId);
       if(story){
        brief.append(el("h4","","Rivalry connection"));
        const members=new Set((story.cast??[]).map(p=>p.personId));
        const involved=reviewedIds.filter(id=>members.has(id));
        brief.append(el("p","",story.label+" · "+
         (involved.length?involved.length+" feud participant"+
          (involved.length===1?"":"s")+" in this scene":
          "none of the listed feud's participants is cast in this scene")));
       }
      }
      // Count appearance costs once per completed show, not once per
      // booking screen. Match participants and run-ins are live; videos
      // are pre-recorded. Other unfinished wizards aren't on the card.
      const ids=m?[...assignedIds(m),...(m.interference?[m.interference.personId]:[])]:
       liveSegmentPersonIds(segment!);
      const existingAppearances=[
       ...[...matches.values()].filter(other=>other.slotId!==slotId&&
        !inProgressWizards.has(other.slotId)).flatMap(other=>
        [...assignedIds(other),...(other.interference?[other.interference.personId]:[])]),
       ...[...segments.values()].filter(other=>other.slotId!==slotId&&
        !inProgressWizards.has(other.slotId))
        .flatMap(liveSegmentPersonIds)
      ];
      const fees=forecastIncrementalAppearanceFees(ids,existingAppearances,roster);
      const allFees=forecastCardAppearanceFees([...existingAppearances,...ids],roster);
      const cash=bookingFinanceBrief(view.bookingFinancials,allFees,
       (view.year-1)*52+view.week-1);
      if(cash&&(cash.breachesTalentLimit||cash.mayBreachTalentLimit||
       cash.projectedBelowReserve)){
       brief.append(el("p","ppw-guide-financial-warning",
        cash.breachesTalentLimit?
         "Known show talent fees exceed your spending cap. Review the cast or update Finances.":
        cash.mayBreachTalentLimit?
         "One or more appearance fees are unknown. The show cap cannot be confirmed.":
         "Known fees would place the chosen cash reserve at risk before ticket income."));
      }
      if(segment?.kind==="VIDEO_PACKAGE")
       brief.append(el("p","ppw-guide-fee-note",
        "Pre-recorded video · No live appearance fees for this segment."));
      // A Blueprint's exact saved scene is a legitimate finale without a
      // forced attack, turn or match. Never write this while the card is
      // unsaved: the existing canonical Programme command verifies the
      // owner, active story, slot association and World revision.
      if(segment?.programmeId&&port.planFinale){
       const story=view.programmes.find(p=>p.programmeId===segment.programmeId);
       if(story){
        const panel=el("section","ppw-guide-finale");
        panel.append(el("strong","ppw-guide-section-label","Final chapter?"),
         el("p","ppw-guide-finale-explain",
          "This scene can be the last chapter of "+story.label+
          ". The story only closes after this exact angle actually airs."));
        const choices=el("div","ppw-guide-finale-choices");
        choices.setAttribute("role","group");
        choices.setAttribute("aria-label","Choose storyline ending");
        const payoffs=eligibleProgrammePayoffs("SEGMENT",{kind:segment.kind});
        const selected=selectedFinalePayoffs.get(slotId)??"FINAL_CHAPTER";
        for(const payoff of payoffs){
         const pick=button(PROGRAMME_PAYOFFS[payoff],()=>{
          selectedFinalePayoffs.set(slotId,payoff);render();
         },!mutable(),"ppw-guide-finale-choice");
         pick.setAttribute("aria-pressed",String(selected===payoff));
         choices.append(pick);
        }
        panel.append(choices);
        const saved=!dirty&&view.slots.some(s=>s.slotId===slotId&&
         s.kind==="SEGMENT")&&view.programmeLinks.some(link=>
         link.slotId===slotId&&link.programmeId===segment.programmeId);
        if(!saved)panel.append(el("small","ppw-guide-finale-note",
         "Finish and save this card first. Then reopen the angle to confirm its ending."));
        panel.append(button("Plan this storyline ending",()=>{
         void planStorylineFinale(slotId,story.programmeId,selected);
        },!mutable()||!saved,"ppw-guide-finale-confirm"));
        brief.append(panel);
       }
      }
      else if(segment?.targets.length&&
       ["PROMO","INTERVIEW","CHALLENGE"].includes(segment.kind)&&
       segment.targetPresence!=="ON_SCREEN")
       brief.append(el("p","ppw-guide-fee-note",
        "Referenced opponents do not appear or incur an appearance fee."));
      else if(fees.performers)
       brief.append(el("p","ppw-guide-fee-note",
        "Additional appearance fees · $"+fees.amount.toLocaleString("en-GB")+
        (fees.complete?"":" known, with "+fees.unknown+
         " additional fee"+(fees.unknown===1?"":"s")+" not yet known")+
        " · "+fees.performers+" new wrestler"+(fees.performers===1?"":"s")+
        (fees.alreadyBooked?" · "+fees.alreadyBooked+
         " already counted on the card":"")+
        ". Each wrestler incurs at most one appearance fee for the show."));
      else if(fees.alreadyBooked)
       brief.append(el("p","ppw-guide-fee-note",
        "No additional appearance fees · "+fees.alreadyBooked+
        " wrestler"+(fees.alreadyBooked===1?" is":"s are")+
        " already counted on this show's live card."));
      const requiresReview=staff.some(note=>note.level==="WATCH")||
       decision?.dataset.level==="watch"||conditions.some(item=>item.watch)||
       Boolean(projected.overBy||cash?.breachesTalentLimit||cash?.mayBreachTalentLimit||
        cash?.projectedBelowReserve||concerns.some(c=>c.slotId===slotId&&c.requiresConsent&&c.decision!=="APPROVED"));
      return {brief,requiresReview};
     };
     const angleReview=segment&&(fullEditor||stage==="OUTCOME"||stage==="REVIEW")?
      buildStaffBriefing(activeView):null;
     const reviewAngle=()=>{
      slotBookingSteps.set(slotId,"REVIEW");resetGuideScroll=true;render();
     };
     const angleReady=Boolean(segment&&readiness.complete&&
      (!segment.scriptedActions.length||isAuthoredAngleSequence(segment.scriptedActions,{
       kind:segment.kind,actorIds:segment.actors.map(p=>p.personId),targetIds:segment.targets.map(p=>p.personId),
       targetPresence:segment.targetPresence
      })));
     let stepNav:HTMLElement|null=null;
     if(matchEditor&&m){
      // Adapted 3-step guided match editor: one authoritative editor reusing
      // every live validated control and the existing mobile bottom sheet.
      const form=el("div","ppw-v22-editor-scroll");
      form.dataset.step=String(matchStage);
      const block=(title:string,...children:HTMLElement[])=>{
       const section=el("section","ppw-v22-edit-block");
       section.append(el("h3","",title),...children);form.append(section);return section;
      };
      const grid=(...children:(HTMLElement|null|undefined)[])=>{
       const row=el("div","ppw-v22-edit-pair");for(const child of children)if(child)row.append(child);return row;
      };
      const controlGrid=body.querySelector<HTMLElement>(":scope > .ppw-control-grid")!;
      const cast=[...body.querySelectorAll<HTMLElement>(":scope > .ppw-side")];
      const originalField=(label:string)=>controlGrid.querySelector<HTMLElement>('[aria-label="'+label+'"]')?.closest<HTMLElement>(".ppw-field")??null;
      const popout=(node:HTMLElement|null,label?:string):HTMLElement|null=>{
       if(!node)return null;
       const select=node.querySelector<HTMLSelectElement>("select");
       if(!select)return node;
       const name=label??select.getAttribute("aria-label")??"Choose";
       const next=createChoiceDialog(name,select.value,[...select.options].map(x=>({value:x.value,label:x.textContent??x.value,disabled:x.disabled})),value=>{
        select.value=value;select.dispatchEvent(new Event("change",{bubbles:true}));
       },select.disabled);
       node.remove();return next;
      };
      const take=(label:string,display?:string)=>popout(originalField(label),display);
      const takeNode=(selector:string)=>{const n=body.querySelector<HTMLElement>(selector);if(n)n.remove();return n;};
      if(!quick){
       const nav=el("nav","ppw-guide-progress ppw-match-step-bar");
       nav.setAttribute("aria-label","Match booking steps");
       const steps:readonly [1|2|3,"SETUP"|"OUTCOME"|"REVIEW",string,boolean][]=[
        [1,"SETUP","Participants",true],
        [2,"OUTCOME","Creative",castReadiness.complete],
        [3,"REVIEW","Psychology",readiness.complete&&hasOutcome]
       ];
       for(const [num,target,name,allowed] of steps){
        const dot=document.createElement("button");
        dot.type="button";dot.className="ppw-guide-progress-dot";
        dot.disabled=!allowed;
        dot.dataset.done=String(num<matchStage);
        dot.dataset.current=String(num===matchStage);
        if(num===matchStage)dot.setAttribute("aria-current","step");
        dot.onclick=()=>{
         if(!allowed||num===matchStage)return;
         slotBookingSteps.set(slotId,target);resetGuideScroll=true;render();
        };
        dot.append(el("b","",String(num)),el("small","",name));
        nav.append(dot);
       }
       stepNav=nav;
      }
      if(inProgressWizards.has(slotId)&&(quick||m.format==="SINGLES")&&matchStage<=2){
       const mode=el("div","ppw-booking-mode-control");
       mode.append(button(quick?"Advanced booking":"Quick singles",()=>{
        if(quick){quickSlots.delete(slotId);slotBookingSteps.set(slotId,"SETUP");}
        else{
         quickSlots.add(slotId);
         slotBookingSteps.set(slotId,castReadiness.complete?"OUTCOME":"CAST");
        }
        resetGuideScroll=true;render();
       },false,"ppw-booking-mode-switch"));
       form.append(mode);
      }
      if(error||success){
       const notice=el("p","ppw-guide-consent-response"+(error?" ppw-error":" ppw-success"),error||success);
       notice.setAttribute("role",error?"alert":"status");
       form.append(notice);
      }
      const noWinner=isNoWinnerMatchFinish(m.plannedFinish);
      if(matchStage===1){
       const family=createChoiceDialog("Match format",m.format,
        FORMATS.map(x=>({value:x.value,label:x.label})),
        value=>{changeMatchFormat(m,value as Format);},!mutable()||!!m.tournamentId);
       const setup=block("Match setup",grid(family,take("Stipulation")));
       const spec=MATCH_STIPULATIONS.find(x=>x.value===(m.stipulation??"STANDARD"))!;
       if(spec.value!=="STANDARD"){
        const risk=stipulationInjuryRisk(spec.value);
        const brief=el("div","ppw-guide-rules-brief");
        brief.dataset.level=risk>=1.25?"watch":"info";
        brief.append(el("strong","",risk>=1.25?"Higher physical risk":
         risk>1?"Elevated physical risk":"Standard physical risk"),
         el("p","",spec.summary));
        setup.append(brief);
       }
       const championship=controlGrid.querySelector<HTMLElement>('[data-choice-label="Championship"]');
       const heritage=controlGrid.querySelector<HTMLElement>(".ppw-booking-hint");
       const titleAlert=controlGrid.querySelector<HTMLElement>(".ppw-alert.ppw-error");
       const opportunity=controlGrid.querySelector<HTMLElement>('[data-choice-label="Opportunity timing"]');
       if(championship)setup.append(championship);
       if(heritage)setup.append(heritage);
       if(opportunity)setup.append(opportunity);
       if(titleAlert)setup.append(titleAlert);
       const elimination=takeNode(":scope > .ppw-elimination");
       if(elimination&&elimination.childElementCount)setup.append(elimination);
       const sizing=takeNode(":scope > .ppw-sizing");
       if(sizing)setup.append(sizing);

       const participantsBlock=block("Participants");
       const tournamentNote=takeNode(":scope > .ppw-tournament-match-note");
       if(tournamentNote)participantsBlock.append(tournamentNote);
       if(!castReadiness.complete)
        participantsBlock.append(el("p","ppw-booking-hint",castReadiness.hint));
       const castGrid=el("div",m.format==="SINGLES"?"ppw-v22-edit-pair ppw-v22-singles":"ppw-v22-cast-stack");
       for(const [index,side] of cast.entries()){
        const title=side.querySelector("h3");
        if(title&&m.format==="SINGLES")title.textContent="Wrestler "+sideLabel(index);
        for(const choose of [...side.querySelectorAll<HTMLElement>(".ppw-field:has(select)")]){
         const replacement=popout(choose);
         if(replacement)side.insertBefore(replacement,side.querySelector(".ppw-picker-button"));
        }
        castGrid.append(side);
       }
       participantsBlock.append(castGrid);
       const removal=takeNode(":scope > .ppw-remove");
       if(removal&&!inProgressWizards.has(slotId))form.append(removal);
      }else if(matchStage===2){
       if(view.programmes.some(p=>
        p.cast?.some(x=>x.side==="A")&&p.cast.some(x=>x.side==="B")&&
        p.cast.every(x=>assignedIds(m).includes(x.personId))))
        form.append(el("p","ppw-guide-feud-warning",
         "Rivalry cast selected · You still choose the winner."));
       const finishBlock=block("Finish & winner");
       const finishChoice=take("Finish");
       if(finishChoice)finishBlock.append(finishChoice);
       const winnerNode=controlGrid.querySelector<HTMLElement>(".ppw-winner-picker");
       if(winnerNode){
        if(noWinner)winnerNode.classList.add("ppw-v22-no-winner");
        finishBlock.append(winnerNode);
       }
       const finishExtras=grid(take("Weapon used"),take("Referee spot"),
        take("Who gets caught cheating?"),take("Who uses the foreign object?"));
       if(finishExtras.childElementCount)finishBlock.append(finishExtras);

       const direction=el("div","ppw-guide-direction");
       direction.append(el("span","ppw-v22-edit-label","Match intent"));
       const choices=el("div","ppw-guide-direction-tiles");
       for(const [value,name] of Object.entries(GUIDED_MATCH_INTENT_LABELS)){
        const pick=button(name,()=>setMatch(slotId,
         changeMatchIntent(matches.get(slotId)??m,value)),!mutable(),
         "ppw-guide-direction-tile");
        pick.setAttribute("aria-pressed",String(m.intent===value));
        choices.append(pick);
       }
       direction.append(choices);
       const minutesField=originalField("Minutes");
       if(minutesField){
        const input=minutesField.querySelector<HTMLElement>('[aria-label="Minutes"]');
        if(input)input.setAttribute("aria-label","Duration (minutes)");
        const span=minutesField.querySelector("span");
        if(span)span.textContent="Duration (minutes)";
       }
       const storylineField=take("Rivalry (optional)");
       const detailsBlock=block("Direction & duration",direction,grid(minutesField,storylineField));
       const blueprintStakesPitch=blueprintStakesPitches.get(m.slotId);
       if(blueprintStakesPitch)detailsBlock.append(el("p","ppw-booking-hint",blueprintStakesPitch));
       const linkedRivalry=programmeMembers.length<=600&&m.teams.length===2&&matchCastingReadiness(m).complete&&
        inferProgrammeMatchLinks([{slotId,sideA:m.teams[0]!.map(person=>person!.personId),
         sideB:m.teams[1]!.map(person=>person!.personId)}],programmeMembers).length>0;
       if(!m.tournamentId&&(m.programmeId||linkedRivalry)){
        const storyIntent=createChoiceDialog("Rivalry direction",m.storyIntent??"SETTLE",
         Object.entries(MATCH_STORY_INTENTS).map(([value,label])=>({value,label})),
         value=>edit(m,{storyIntent:value as MatchStoryIntent}),!mutable());
        detailsBlock.append(storyIntent);
        if(m.storyIntent==="KEEP_GOING")
         detailsBlock.append(el("p","ppw-booking-hint",
          "A disputed finish can build towards another chapter. Choose Settle it to make this match the payoff."));
       }
       const title=view.championships.find(c=>c.championshipId===m.championshipId);
       const ids=assignedIds(m);
       const challenger=ids.find(id=>id!==title?.holderId);
       const active=title?.story&&title.story.due>=(view.year-1)*52+view.week-1?title.story:null;
       if(active&&!m.championshipContest){
        detailsBlock.append(el("p","ppw-booking-hint",storySummary(active)));
        if(active.kind==="LAST_CHANCE"&&ids.includes(active.personId)){
         const accepted=m.storyOverride===active.id;
         detailsBlock.append(el("p","ppw-card-creative-advice","An early rematch breaks your word. Promotion trust with "+active.name+" falls by one."),
          button(accepted?"Withdraw override":"Override last chance · −1 trust",
           ()=>edit(m,{storyOverride:accepted?undefined:active.id,storyClause:undefined}),!mutable(),"ppw-card-creative-edit"));
        }
       }else if(title?.holderId&&challenger&&ids.includes(title.holderId)&&m.format==="SINGLES"&&
          !title.interim&&!m.tournamentId&&!m.titleOpportunityId){
        const stories=view.programmes.filter(p=>(p.programmeFormat??"RIVALRY")==="RIVALRY"&&
         (!p.storyTitle||p.storyTitle===title.championshipId)&&
         p.cast?.some(c=>c.side==="A"&&ids.includes(c.personId))&&p.cast.some(c=>c.side==="B"&&ids.includes(c.personId)));
        const choices:StoryClause[]=stories.flatMap(p=>(["LAST_CHANCE","RETURN_MATCH"] as const)
         .flatMap(kind=>([2,4] as const).map(weeks=>({kind,weeks,championId:title.holderId!,challengerId:challenger,programmeId:p.programmeId}))));
        if(choices.length||m.storyClause){
         const name=roster.get(challenger)?.name??"the challenger";
         const key=(c:StoryClause)=>JSON.stringify([c.programmeId,c.kind,c.weeks]);
         detailsBlock.append(createChoiceDialog("Title condition",m.storyClause?key(m.storyClause):"",
          [{value:"",label:"No commitment"},...choices.map(c=>({value:key(c),label:storyLabel(c.kind)+" · "+c.weeks+" weeks"+
           (stories.length>1?" · "+stories.find(p=>p.programmeId===c.programmeId)?.label:"")}))],
          value=>edit(m,{storyClause:choices.find(c=>key(c)===value),storyOverride:undefined}),!mutable()),
          el("p","ppw-booking-hint","Only if "+name+" loses by clean pin or submission. Last chance keeps them out of this title match. A return promises another shot. The window starts next week and ends if the reign changes. A missed return costs three trust points if both could work. A draw counts as a return. No contests and injury stoppages do not."));
        }
       }
       if((m.storyClause||m.storyOverride)&&!active)detailsBlock.append(button("Clear story terms",
        ()=>edit(m,{storyClause:undefined,storyOverride:undefined}),!mutable(),"ppw-card-creative-edit"));
       const individualFormat=["SINGLES","TRIPLE_THREAT","FOUR_WAY","BATTLE_ROYAL"].includes(m.format);
       if(!m.championshipId&&!m.tournamentId&&!m.titleOpportunityId&&individualFormat){
        const currentWeekIdx=(view.year-1)*52+view.week-1;
        const bookedDivs=new Set(ids.map(id=>roster.get(id)?.division).filter(Boolean));
        const eligibleTitles=view.championships.filter(c=>
         c.division==="SINGLES"&&!c.vacant&&c.holderId&&!c.interim&&
         !(c.story&&c.story.due>=currentWeekIdx)&&
         !ids.includes(c.holderId)&&
         (!c.bookingDivision||bookedDivs.size===0||(bookedDivs.size===1&&bookedDivs.has(c.bookingDivision))));
        const contenderChoices:ContenderStakes[]=eligibleTitles.flatMap(c=>
         ([4,8] as const).map(weeks=>({championshipId:c.championshipId,weeks})));
        if(contenderChoices.length||m.contenderStakes){
         const cKey=(c:ContenderStakes)=>JSON.stringify([c.championshipId,c.weeks]);
         detailsBlock.append(createChoiceDialog("No. 1 contender stakes",m.contenderStakes?cKey(m.contenderStakes):"",
          [{value:"",label:"Not a contender match"},...contenderChoices.map(c=>({
           value:cKey(c),
           label:(eligibleTitles.find(t=>t.championshipId===c.championshipId)?.name??"Championship")+" · "+c.weeks+" weeks"
          }))],
          value=>edit(m,{contenderStakes:contenderChoices.find(c=>cKey(c)===value),matchStakes:value?undefined:m.matchStakes}),!mutable()),
          el("p","ppw-booking-hint","A decisive winner becomes the certified No. 1 contender and earns a promised championship match within the selected window during this reign."));
        }
       }
       if(m.format==="SINGLES"&&!m.tournamentId&&!m.titleOpportunityId&&!m.championshipContest&&!m.storyClause&&!m.contenderStakes){
        const sideAId=m.teams[0]?.[0]?.personId;
        const sideBId=m.teams[1]?.[0]?.personId;
        const sideAName=(sideAId?roster.get(sideAId)?.name:undefined)??"Side A";
        const sideBName=(sideBId?roster.get(sideBId)?.name:undefined)??"Side B";
        detailsBlock.append(createChoiceDialog("Special stakes",m.matchStakes?.kind??"",
         [{value:"",label:"Standard stakes"},...MATCH_STAKES_KINDS.map(kind=>({value:kind,label:matchStakesLabel(kind)}))],
         value=>{
          if(!value){edit(m,{matchStakes:undefined});return;}
          const kind=value as MatchStakesKind;
          if(kind==="CAREER_ON_THE_LINE")
           edit(m,{matchStakes:{kind,atRiskSide:m.matchStakes?.atRiskSide??"BOTH"}});
          else edit(m,{matchStakes:{kind}});
         },!mutable()));
        if(m.matchStakes){
         const hint=m.matchStakes.kind==="LOSER_LEAVES_TOWN"?
          "Exclusive roster wrestlers only (no uncontested promotion title). A decisive loser leaves the promotion for 12 weeks.":
          m.matchStakes.kind==="CAREER_ON_THE_LINE"?
           "Exclusive veteran wrestlers only (no uncontested promotion title or rival human contract). A decisive loss permanently retires the wrestler from in-ring competition.":
          m.matchStakes.kind==="MASK_VS_MASK"?
           "Exclusive masked wrestlers only (no rival human contract). A decisive loser permanently unmasks.":
           "A decisive loser loses their hair in the aftermath.";
         detailsBlock.append(el("p","ppw-booking-hint",hint));
         if(m.matchStakes.kind==="CAREER_ON_THE_LINE"){
          const risk=m.matchStakes.atRiskSide??"BOTH";
          detailsBlock.append(createChoiceDialog("Career on the line for",risk,
           [{value:"BOTH",label:"Both careers ("+sideAName+" & "+sideBName+")"},
            {value:"A",label:sideAName+"'s career"},
            {value:"B",label:sideBName+"'s career"}],
           value=>edit(m,{matchStakes:{kind:"CAREER_ON_THE_LINE",atRiskSide:value as StakesRiskSide}}),!mutable()));
          const confirmWrap=el("label","ppw-check");
          const confirmBox=document.createElement("input");
          confirmBox.type="checkbox";
          confirmBox.checked=m.matchStakes.confirmed===true;
          confirmBox.disabled=!mutable();
          confirmBox.onchange=()=>edit(m,{matchStakes:{
           kind:"CAREER_ON_THE_LINE",atRiskSide:risk,
           ...(confirmBox.checked?{confirmed:true as const}:{})}});
          confirmWrap.append(confirmBox,el("span","","Confirm permanent in-ring retirement risk on a decisive loss"));
          detailsBlock.append(confirmWrap);
         }
        }
       }
       if(view.programmes.some(p=>p.cast?.length&&
        p.cast.every(person=>assignedIds(m).includes(person.personId))))
        detailsBlock.append(el("p","ppw-guide-winner-reminder",
         "The default winner is not a creative recommendation. Choose who wins."));
       for(const consent of [...body.querySelectorAll<HTMLElement>(":scope > .ppw-card-match-consents")])
        form.append(consent);
       if(quick){
        const notes=slotNotes(slotId);
        const warning=notes.find(note=>note.level==="WATCH");
        const forecast=forecastBookingAirtime(slotId,m,committedMatches,committedSegments,view.bookingClass,view.programme);
        const fees=forecastIncrementalAppearanceFees(
         [...assignedIds(m),...(m.interference?[m.interference.personId]:[])],
         [...committedMatches.filter(match=>match.slotId!==slotId).flatMap(match=>[
          ...assignedIds(match),...(match.interference?[match.interference.personId]:[])]),
          ...committedSegments.flatMap(liveSegmentPersonIds)],roster);
        const summary=el("div","ppw-booking-quick-summary");
        summary.append(el("span","",forecast.total+" min on the run sheet"+
         (forecast.overBy?" · "+forecast.overBy+" min over the limit":"")),
         el("span","","Additional talent fees · $"+Math.round(fees.amount).toLocaleString("en-GB")+
          (fees.complete?" estimated":" + unknown")));
        if(warning)summary.append(el("strong","",warning.title));
        if(hasOutcome)for(const term of previewMatchCreativeTerms(m,roster))
         summary.append(el("span","",term.message));
        form.append(summary);
       }
       if(!inProgressWizards.has(slotId))
        form.append(button("Cancel",()=>closeWizard(slotId,true),false,"ppw-v22-editor-alt"));
      }else{
       const psychSection=block("Match psychology");
       psychSection.classList.add("ppw-booking-psychology");
       const psychology=matchPsychologyControls(m);
       if(psychology)psychSection.append(psychology);
       else psychSection.append(el("p","ppw-guide-context",
        "Pacing, directive and after-the-bell beats apply to standard Singles and Tag matches."));
       const run=takeNode(":scope > .ppw-run-in");
       if(run)block("Interference",run);
       const style=takeNode(":scope > .ppw-match-style");
       if(style&&m.format==="SINGLES"){
        const styleBlock=block("Match style",style);
        styleBlock.classList.add("ppw-match-style-block");
       }
       block("Staff briefing",buildStaffBriefing(activeView).brief);
       const removal=takeNode(":scope > .ppw-remove");
       if(!inProgressWizards.has(slotId)){
        form.append(button("Cancel",()=>closeWizard(slotId,true),false,"ppw-v22-editor-alt"));
        if(removal)form.append(removal);
       }
      }
      const actions=el("div","ppw-v22-editor-actions"+(quick&&matchStage===2?" ppw-v22-editor-actions-quick":""));
      if(matchStage===1){
       actions.append(
        button("Cancel",()=>closeWizard(slotId,!inProgressWizards.has(slotId)),false,"ppw-v22-editor-cancel"),
        button("Next · Creative",()=>{slotBookingSteps.set(slotId,"OUTCOME");resetGuideScroll=true;render();},
         !mutable()||!castReadiness.complete,"ppw-v22-editor-primary"));
      }else if(matchStage===2){
       actions.append(
        button("← Participants",()=>{slotBookingSteps.set(slotId,"SETUP");resetGuideScroll=true;render();},
         false,"ppw-v22-editor-cancel"));
       if(quick){
        actions.append(
         button("Psychology & staff",()=>{slotBookingSteps.set(slotId,"REVIEW");resetGuideScroll=true;render();},
          !mutable()||!readiness.complete||!hasOutcome,"ppw-v22-editor-cancel"),
         button("Add match to card",()=>endWizard(slotId),
          !mutable()||!readiness.complete||!hasOutcome,"ppw-v22-editor-primary ppw-booking-done"));
       }else{
        actions.append(
         button("Next · Psychology",()=>{slotBookingSteps.set(slotId,"REVIEW");resetGuideScroll=true;render();},
          !mutable()||!readiness.complete||!hasOutcome,"ppw-v22-editor-primary"));
       }
      }else{
       actions.append(
        button("← Creative",()=>{slotBookingSteps.set(slotId,"OUTCOME");resetGuideScroll=true;render();},
         false,"ppw-v22-editor-cancel"),
        button("Complete match",()=>endWizard(slotId),
         !mutable()||!readiness.complete||!hasOutcome,"ppw-v22-editor-primary ppw-booking-done"));
      }
      body.classList.add("ppw-v22-editor-form");
      body.replaceChildren(...(stepNav?[stepNav]:[]),form,actions);
     }else if(fullEditor&&segment){
      // The approved angle form reuses each live validated control, not a second draft.
      const form=el("div","ppw-v22-editor-scroll");
      const block=(title:string,...children:HTMLElement[])=>{
       const section=el("section","ppw-v22-edit-block");
       section.append(el("h3","",title),...children);form.append(section);return section;
      };
      const grid=(...children:(HTMLElement|null|undefined)[])=>{
       const row=el("div","ppw-v22-edit-pair");for(const child of children)if(child)row.append(child);return row;
      };
      const controlGrid=body.querySelector<HTMLElement>(":scope > .ppw-control-grid")!;
      const cast=[...body.querySelectorAll<HTMLElement>(":scope > .ppw-side")];
      const native=(label:string)=>controlGrid.querySelector<HTMLSelectElement>('select[aria-label="'+label+'"]');
      const originalField=(label:string)=>controlGrid.querySelector<HTMLElement>('[aria-label="'+label+'"]')?.closest<HTMLElement>(".ppw-field")??null;
      const popout=(node:HTMLElement|null,label?:string):HTMLElement|null=>{
       if(!node)return null;
       const select=node.querySelector<HTMLSelectElement>("select");
       if(!select)return node;
       const name=label??select.getAttribute("aria-label")??"Choose";
       const next=createChoiceDialog(name,select.value,[...select.options].map(x=>({value:x.value,label:x.textContent??x.value,disabled:x.disabled})),value=>{
        select.value=value;select.dispatchEvent(new Event("change",{bubbles:true}));
       },select.disabled);
       node.remove();return next;
      };
      const take=(label:string,display?:string)=>popout(originalField(label),display);
      const pickButtons=(select:HTMLSelectElement|null,cls:string,labels?:Record<string,string>)=>{
       const row=el("div",cls);
       if(select)for(const option of [...select.options]){
        const b=button(labels?.[option.value]??option.textContent??option.value,()=>{
         select.value=option.value;select.dispatchEvent(new Event("change",{bubbles:true}));
        },select.disabled||option.disabled,"ppw-v22-edit-tile");
        b.setAttribute("aria-pressed",String(select.value===option.value));row.append(b);
       }
       select?.closest(".ppw-field")?.remove();return row;
      };
      if(error||success){const notice=el("p",error?"ppw-error":"ppw-success",error||success);notice.setAttribute("role",error?"alert":"status");form.append(notice);}
      const goals=native("Creative direction"),types=native("Angle type");
      const names:Record<AngleGoal,string>={CHARACTER:"Promos & interviews",RIVALRY:"Conflict & attacks",CHALLENGE:"Challenges",FACTION:"Alliances",TURN:"Turns",ARRIVAL:"Debuts & comebacks",VIDEO:"Video packages"};
      block("Choose your angle",pickButtons(goals,"ppw-v22-angle-categories",names),el("span","ppw-v22-edit-label","Choose the scene"),pickButtons(types,"ppw-v22-angle-types",{"INTERFERENCE":"Ringside disruption"}));
      const location=segment.scene?(()=>{const current=segment.scene!;const moment=segment.specialMoment?specialMomentBySku(segment.specialMoment):null;const available=moment?.locations??angleLocationsFor(segment.kind);const choices=(available as readonly string[]).includes(current.location)?available:[...available,current.location];return createChoiceDialog("Location",current.location,choices.map(x=>({value:x,label:angleSceneLabel(x)})),value=>{const place=value as typeof current.location;const beat=segment.creativeBeat;const creativeBeat=segment.kind==="INTERVIEW"&&beat?.kind==="INTERVIEW"?{...beat,format:(place==="IN_RING"?"IN_RING":["OFFICE","HOTEL_LOBBY"].includes(place)?"SIT_DOWN":"BACKSTAGE") as typeof beat.format}:beat;editSegment(segment,{scene:{...current,location:place},creativeBeat});},!mutable());})():null;
      originalField("Exact location")?.remove();originalField("Area")?.remove();
      const scene=block("Set the scene",grid(location,take("Angle duration (minutes)","Duration (minutes)")));
      const purpose=take("Storytelling purpose","Purpose");if(purpose)scene.append(purpose);
      const fit=sceneFitLine(segment);if(fit)scene.append(fit);
      for(const child of [...controlGrid.children]){
       if(child.classList.contains("ppw-field")){const moved=popout(child as HTMLElement);if(moved)scene.append(moved);}
       else if(child.classList.contains("ppw-angle-guidance"))scene.append(child);
      }
      const participants=block("Participants");
      const storyline=body.querySelector<HTMLElement>(':scope > .ppw-field:has([aria-label="Rivalry (optional)"])');const story=popout(storyline,"Rivalry (optional)");if(story)participants.append(story);
      const feud=view.programmes.find(p=>p.programmeId===segment.programmeId);
      if(feud?.cast?.length){
       const quickCast=el("div","ppw-v22-edit-pair");
       if((feud.programmeFormat??"RIVALRY")==="RIVALRY"&&feud.cast.some(x=>x.side==="A")&&feud.cast.some(x=>x.side==="B")){
        for(const side of ["A","B"] as const)quickCast.append(button("Side "+side+" initiates",()=>{const result=programmeAngleCastStarter(feud,segment,side);if(result.ok)editSegment(segment,{actors:result.value.actors,targets:result.value.targets});else{error=result.reason;render();}},!mutable(),"ppw-v22-edit-tile"));
       }else for(const member of feud.cast.filter(x=>x.side==="A"))quickCast.append(button(member.name+" leads",()=>{const result=programmeStoryLeadStarter(feud,segment,member.personId);if(result.ok)editSegment(segment,{actors:result.value.actors,targets:result.value.targets});else{error=result.reason;render();}},!mutable()||!member.contractId,"ppw-v22-edit-tile"));
       if(quickCast.childElementCount)participants.append(quickCast);
      }
      for(const [index,side] of cast.entries()){
       if(index===0&&!segment.actors.length){const title=side.querySelector("h3");if(title&&segment.kind==="PROMO")title.textContent="Initiator";const field=el("div","ppw-choice-field");const choose=button("Select wrestler",()=>chooseSegmentTalent(slotId,"actors"),!mutable(),"ppw-picker-button");choose.setAttribute("aria-label","Select wrestler");choose.dataset.pickerOpener="actors";field.append(el("span","","Initiator 1"),choose);side.prepend(field);}
       for(const choice of [...side.querySelectorAll<HTMLElement>(".ppw-field:has(select)")]){const next=popout(choice);if(next)side.append(next);}
       participants.append(side);
      }
      const assignedManagers=castAssignedManager(segment);
      if(assignedManagers)participants.append(assignedManagers);
      const sequence=createAngleSequenceEditor(segment,id=>selectedName([...segment.actors,...segment.targets].find(p=>p.personId===id)??null),mutable(),(change,redraw)=>{
       const current=segments.get(slotId);if(!current)return;const scriptedActions=change(current.scriptedActions);
       if(redraw)editSegment(current,{scriptedActions});else{segments.set(slotId,{...current,scriptedActions});markDirty();}
      });
      for(const field of [...sequence.querySelectorAll<HTMLElement>(".ppw-angle-sequence-field:has(select)")]){const select=field.querySelector("select")!;if(field.isConnected)continue;const parent=field.parentElement;if(!parent)continue;const next=popout(field,select.getAttribute("aria-label")??"Choose");if(next)parent.append(next);}
      block("Creative sequence",sequence);
      form.append(button("Browse Story Blueprints",()=>{blueprintPickerOpen.add(slotId);slotBookingSteps.set(slotId,"SETUP");changeEditorMode(slotId,true);},!mutable(),"ppw-v22-editor-alt"));
      for(const child of [...body.children])if(child!==controlGrid&&!cast.includes(child as HTMLElement)&&
       !child.classList.contains("ppw-angle-workflow-title")&&!child.classList.contains("ppw-booking-hint")&&!child.classList.contains("ppw-remove"))form.append(child);
      const removal=body.querySelector<HTMLElement>(":scope > .ppw-remove");
      if(removal&&!inProgressWizards.has(slotId))form.append(removal);
      form.append(button("Step-by-step booking",()=>{slotBookingSteps.set(slotId,"SETUP");changeEditorMode(slotId,true);},false,"ppw-v22-editor-alt"));
      const actions=el("div","ppw-v22-editor-actions");
      actions.append(button("Cancel",()=>closeWizard(slotId,!inProgressWizards.has(slotId)),false,"ppw-v22-editor-cancel"));
      if(!readiness.complete&&segment.actors.length)form.append(el("p","ppw-v22-edit-validation",readiness.hint));
      if(!angleReview?.requiresReview)actions.append(button("Review booking",reviewAngle,
       !mutable()||!angleReady,"ppw-v22-editor-alt"));
      actions.append(button(angleReview?.requiresReview?"Next · Staff briefing":
       inProgressWizards.has(slotId)?"Add to card":"Save changes",
       angleReview?.requiresReview?reviewAngle:()=>endWizard(slotId),
       !mutable()||!angleReady,"ppw-v22-editor-primary"));
      body.classList.add("ppw-v22-editor-form");body.replaceChildren(form,actions);
     }else{
     const guide=el("section","ppw-guide-booking");
     guide.dataset.step=stage;
     const stepIndex=stage==="SETUP"?1:stage==="CAST"?2:stage==="OUTCOME"?3:4;
     const stepCount=stage==="REVIEW"||angleReview?.requiresReview?4:3;
     guide.append(el("span","ppw-eyebrow",
      "STEP "+stepIndex+" OF "+stepCount+" · "+(stage==="SETUP"?"SETUP":
       stage==="CAST"?"CAST":stage==="OUTCOME"?"SCRIPT":"REVIEW")));
     const progress=el("div","ppw-guide-progress");
     progress.setAttribute("role","progressbar");
     progress.setAttribute("aria-label","Booking step");
     progress.setAttribute("aria-valuemin","1");
     progress.setAttribute("aria-valuemax",String(stepCount));
     progress.setAttribute("aria-valuenow",String(stepIndex));
     for(const [index,name] of ["Setup","Cast","Script","Review"].slice(0,stepCount).entries()){
      const dot=el("span","ppw-guide-progress-dot");
      dot.dataset.done=String(index+1<=stepIndex);
      dot.dataset.current=String(index+1===stepIndex);
      dot.append(el("b","",String(index+1)),el("small","",name));progress.append(dot);
     }
     guide.append(progress);
     if(error||success){
      const response=el("p","ppw-guide-consent-response"+(error?" ppw-error":""),
       error||success);
      response.setAttribute("role",error?"alert":"status");
      guide.append(response);
     }
     guide.append(el("h3","",stage==="SETUP"?"What kind of scene?":
      stage==="CAST"?"Who is involved?":
      stage==="OUTCOME"?"Set the scene and outcome":
      "Staff briefing · Review the booking"));
      const cast=[...body.children].filter(node=>node.classList.contains("ppw-side")||
       node.classList.contains("ppw-sizing"));
      const controlGrid=body.querySelector<HTMLElement>(":scope > .ppw-control-grid");
      const essentials=el("div","ppw-control-grid ppw-guide-essentials");
      if(controlGrid)for(const child of [...controlGrid.children])essentials.append(child);
      const storyline=[...body.children].find(node=>
       node.querySelector("[aria-label='Rivalry (optional)']"));
      const remove=body.querySelector<HTMLElement>(":scope > .ppw-remove");
      const other=[...body.children].filter(node=>node!==controlGrid&&
       node!==remove&&node!==storyline&&!cast.includes(node)&&
       !node.classList.contains("ppw-angle-workflow-title"));
      const extraContent=el("div","ppw-guide-extra-content");
      for(const node of other)if(!node.classList.contains("ppw-card-match-consents")&&
       !node.classList.contains("ppw-card-advisor-notes"))extraContent.append(node);
      if(stage==="SETUP"){
        const angleSetup=el("div","ppw-guide-angle-setup");
        // The Blueprint is an optional creative starting point. It is
        // deliberately not a booked outcome, a new ledger or invented feud.
        const blueprintPanel=el("section","ppw-story-blueprint-panel");
        const blueprintHead=el("div","ppw-story-blueprint-heading");
        blueprintHead.append(el("strong","","What story are you telling?"),
         button(blueprintPickerOpen.has(slotId)?"Use custom angle":"Browse Story Blueprints",()=>{
          if(blueprintPickerOpen.has(slotId))blueprintPickerOpen.delete(slotId);
          else blueprintPickerOpen.add(slotId);
          render();
         },!mutable(),"ppw-story-blueprint-toggle"));
        blueprintPanel.append(blueprintHead);
        if(blueprintPickerOpen.has(slotId)){
         const families=el("div","ppw-story-blueprint-families");
         const familyLabels:Record<BlueprintFamily,string>={
          RISE:"The Rise",FALL:"The Fall",
          RELATIONSHIPS:"Relationships",CONFLICT:"Conflict"
         };
         const family=blueprintFamilies.get(slotId)??"RISE";
         for(const [key,label] of Object.entries(familyLabels)){
          const choice=button(label,()=>{
           blueprintFamilies.set(slotId,key as BlueprintFamily);
           blueprintChoices.delete(slotId);render();
          },!mutable(),"ppw-story-blueprint-family");
          choice.setAttribute("aria-pressed",String(family===key));
          families.append(choice);
         }
         blueprintPanel.append(families);
         const choices=el("div","ppw-story-blueprint-options");
         const selectedId=blueprintChoices.get(slotId);
         for(const blueprint of storyBlueprintFamily(family)){
          const pick=button("",()=>{
           blueprintChoices.set(slotId,blueprint.id);render();
          },!mutable(),"ppw-story-blueprint-option");
          pick.append(el("strong","",blueprint.name),
           el("small","",blueprint.description));
          pick.setAttribute("aria-pressed",String(selectedId===blueprint.id));
          choices.append(pick);
         }
         blueprintPanel.append(choices);
         const selected=STORY_BLUEPRINTS.find(x=>x.id===selectedId);
         if(selected){
          blueprintPanel.append(el("p","ppw-story-blueprint-intention",
           "Why: "+selected.motivation+" · Audience: "+selected.desiredFeeling));
          if(view!.programmes.length){
           const storyLinks=el("div","ppw-story-blueprint-links");
           storyLinks.append(el("strong","","Connect an active rivalry (optional)"));
           const linkChoices=el("div","ppw-story-blueprint-link-chips");
           for(const [id,name] of [[null,"Standalone angle"] as const,
            ...view!.programmes.map(p=>[p.programmeId,p.label] as const)]){
            const link=button(name,()=>{
             editSegment(segment!,{programmeId:id});
            },!mutable(),"ppw-story-blueprint-link");
            link.setAttribute("aria-pressed",String((segment?.programmeId??null)===id));
            linkChoices.append(link);
           }
           storyLinks.append(linkChoices);blueprintPanel.append(storyLinks);
          }
          const beats=el("div","ppw-story-blueprint-beats");
          beats.append(el("strong","","Choose the next beat — any order"));
          for(const beat of selected.beats){
           const action=button("",()=>{
            const story=view?.programmes.find(p=>p.programmeId===segment!.programmeId);
            const booking=startBlueprintBeatBooking(slotId,{blueprintId:selected.id,beatId:beat.id},story,
             new Set([...matches.values()].flatMap(assignedIds)));
            if(!booking)return;
            applyBlueprintBooking(slotId,booking);
            markDirty();
            slotBookingSteps.set(slotId,"CAST");
            resetGuideScroll=true;render();
           },!mutable(),"ppw-story-blueprint-beat");
           action.append(el("strong","",beat.title),
            el("small","",beat.pitch));
           beats.append(action);
          }
          blueprintPanel.append(beats);
         }
        }
        angleSetup.append(blueprintPanel);
        // Preserve the original validated selectors as handlers, but show
        // only tappable categories and scene choices to the player.
        const goalSelect=essentials.querySelector<HTMLSelectElement>(
         '[aria-label="Creative direction"]');
        const typeSelect=essentials.querySelector<HTMLSelectElement>(
         '[aria-label="Angle type"]');
        const goal=storyAngleFor(segment!)?.goal??angleGoalFor(segment!.kind);
        const categories=el("div","ppw-angle-category-tiles");
        const categoryLabels:Record<AngleGoal,string>={
         CHARACTER:"Promos & interviews",RIVALRY:"Conflict & attacks",
         CHALLENGE:"Challenges",FACTION:"Alliances",TURN:"Turns",
         ARRIVAL:"Debuts & comebacks",VIDEO:"Video packages"
        };
        for(const category of ANGLE_STORY_GOALS){
         const tile=button(categoryLabels[category.value],()=>{
          if(!goalSelect||category.value===goal)return;
          goalSelect.value=category.value;
          goalSelect.dispatchEvent(new Event("change",{bubbles:true}));
         },!mutable(),"ppw-angle-category-tile");
         tile.setAttribute("aria-pressed",String(category.value===goal));
         categories.append(tile);
        }
        angleSetup.append(categories);
        if(typeSelect){
         const tiles=el("div","ppw-angle-type-tiles");
         for(const item of [...typeSelect.options]){
          const choice=button(item.value==="INTERFERENCE"?"Ringside disruption":
           item.textContent??item.value,()=>{
           typeSelect.value=item.value;
           typeSelect.dispatchEvent(new Event("change",{bubbles:true}));
          },!mutable(),"ppw-angle-type-tile");
          choice.setAttribute("aria-pressed",String(item.value===
           (segment!.specialMoment??storyAngleFor(segment!)?.value??segment!.kind)));
          tiles.append(choice);
         }
         angleSetup.append(el("strong","ppw-guide-section-label",
          "Choose a scene"),tiles);
        }
        guide.append(angleSetup);
       guide.append(button("Continue · Select wrestlers",()=>{
        slotBookingSteps.set(slotId,"CAST");resetGuideScroll=true;render();
       },!mutable(),"ppw-primary ppw-guide-next"));
      }else if(stage==="CAST"){
        // The player already made the What choice on screen one. Show a
        // concise reminder instead of repeating those dropdowns.
        const context=el("div","ppw-guide-angle-context");
        context.append(el("strong","",angleName));
        guide.append(context);
        const castingOptions=el("div","ppw-control-grid ppw-guide-casting-options");
        for(const candidate of [...essentials.children]){
         const label=candidate.querySelector("[aria-label]")?.getAttribute("aria-label");
         if(["Turn a complete tag team","After which match?","Faction"].includes(label??""))
          castingOptions.append(candidate);
        }
        if(storyline)castingOptions.append(storyline);
        if(castingOptions.childElementCount)guide.append(castingOptions);
        const linkedFeud=view.programmes.find(p=>p.programmeId===segment?.programmeId);
        const linkedRivalry=(linkedFeud?.programmeFormat??"RIVALRY")==="RIVALRY";
        if(linkedFeud&&linkedRivalry&&
         linkedFeud.cast?.some(x=>x.side==="A")&&
         linkedFeud.cast.some(x=>x.side==="B")){
         const fastCast=el("section","ppw-guide-feud-cast");
         fastCast.append(el("strong","","CAST YOUR RIVALRY"),
          el("p","",linkedFeud.label+
           " · Choose which side initiates the scene. This does not decide the result."));
         const castActions=el("div","ppw-guide-feud-cast-buttons");
         for(const [side,label] of [["A","Side A initiates"],["B","Side B initiates"]] as const){
          const control=button(label,()=>{
           const started=programmeAngleCastStarter(linkedFeud,segment!,side);
           if(!started.ok){error=started.reason;render();return;}
           editSegment(segment!,{
            actors:started.value.actors,targets:started.value.targets
           });
          },!mutable(),"ppw-guide-feud-cast-button");
          castActions.append(control);
         }
         fastCast.append(castActions);
         guide.append(fastCast);
        }
        if(linkedFeud&&!linkedRivalry&&linkedFeud.cast?.length){
         const characters=el("section","ppw-guide-feud-cast");
         characters.append(el("strong","","CAST YOUR STORY"),
          el("p","",linkedFeud.label+
           " · Choose the character leading this scene. You can add other speakers and targets, or change the outcome manually."));
         const leads=el("div","ppw-guide-feud-cast-buttons");
         for(const member of linkedFeud.cast.filter(x=>x.side==="A")){
          const action=button(member.name+" leads",()=>{
           const result=programmeStoryLeadStarter(linkedFeud,segment!,member.personId);
           if(!result.ok){error=result.reason;render();return;}
           editSegment(segment!,{actors:result.value.actors,targets:result.value.targets});
          },!mutable()||!member.contractId,"ppw-guide-feud-cast-button");
          if(!member.contractId)action.title="Unavailable for this show. Check contract and medical status.";
          leads.append(action);
         }
         characters.append(leads);guide.append(characters);
        }
       const hint=el("p","ppw-booking-hint",castReadiness.hint);
       guide.append(hint,...cast);
       const assignedManagers=segment&&castAssignedManager(segment);
       if(assignedManagers)guide.append(assignedManagers);
       guide.append(button("← Match or scene type",()=>{
        slotBookingSteps.set(slotId,"SETUP");resetGuideScroll=true;render();
       },false,"ppw-guide-back"));
       guide.append(button("Next · Script outcome",()=>{
        slotBookingSteps.set(slotId,"OUTCOME");
        resetGuideScroll=true;render();
       },!mutable()||!castReadiness.complete,"ppw-primary ppw-guide-next"));
      }else if(stage==="OUTCOME"){
        // The original angle fields and server-validated callbacks are
        // preserved, but no longer appear as one undifferentiated form.
        // What and Who were chosen earlier. This screen is Where, Why
        // and how the scripted scene plays out.
        const existing=!inProgressWizards.has(slotId);
        const what=el("section","ppw-guide-angle-section ppw-control-grid");
        const where=el("section","ppw-guide-angle-section ppw-control-grid");
        const why=el("section","ppw-guide-angle-section ppw-control-grid");
        const how=el("section","ppw-guide-angle-section ppw-control-grid");
        if(existing)what.append(el("h4","","What is the scene?"));
        where.append(el("h4","","Where does it happen?"));
        why.append(el("h4","","Why is this on the show?"));
        how.append(el("h4","","How does it unfold?"));
        // Keep original validated event handlers; both new and reopened angles
        // present their Where/Why/How choices as one-tap iPhone tiles.
        const tileFields=new Set(["Area","Exact location","Attack style",
         "Attack intensity","Visible aftermath","Storytelling purpose",
         "How it ends","New alignment","How the turn is shown","The message"]);
        const asTileField=(child:Element,label:string):Element=>{
         if(!tileFields.has(label))return child;
         const select=child.querySelector<HTMLSelectElement>("select");
         if(!select||select.options.length<2||select.options.length>16)return child;
         const panel=el("section","ppw-guide-script-choice");
         panel.dataset.field=label;
         panel.append(el("strong","ppw-guide-section-label",label));
         const grid=el("div","ppw-guide-script-tiles");
         grid.setAttribute("role","group");
         grid.setAttribute("aria-label",label+" choices");
         for(const option of [...select.options]){
          if(option.disabled||option.hidden)continue;
          const tile=button(option.textContent??option.value,()=>{
           select.value=option.value;
           select.dispatchEvent(new Event("change",{bubbles:true}));
          },!mutable(),"ppw-guide-script-tile");
          tile.dataset.value=option.value;
          tile.setAttribute("aria-pressed",String(option.value===select.value));
          grid.append(tile);
         }
         if(!grid.childElementCount)return child;
         panel.append(grid);
         const native=el("div","ppw-guide-native-choice");
         // An invisible native change-dispatcher is not a second screen-reader
         // control competing with the visible, keyboard-operable tile group.
         native.setAttribute("aria-hidden","true");
         select.tabIndex=-1;
         native.append(child);panel.append(native);
         return panel;
        };
        for(const child of [...essentials.children]){
         const label=child.querySelector("[aria-label]")?.getAttribute("aria-label")??"";
         if(label==="Creative direction"||label==="Angle type")continue;
         if(["Turn a complete tag team","After which match?","Faction"].includes(label)){
          if(label==="After which match?"&&isHandshakePurpose(segment!.scene?.purpose))where.append(child);
          else if(existing)what.append(child);
          continue;
         }
         const control=asTileField(child,label);
         if(["Area","Exact location","Attack intensity","Visible aftermath"].includes(label))
          where.append(control);
         else if(label==="Storytelling purpose"||child.classList.contains("ppw-angle-purpose-disclaimer"))
          why.append(control);
         else if(!child.classList.contains("ppw-angle-workflow-title"))
          how.append(control);
        }
        if(segment!.programmeId){
         const linked=view.programmes.find(p=>p.programmeId===segment!.programmeId);
         if(linked)why.append(el("p","ppw-guide-angle-feud",
          "Continuing "+linked.label));
        }
        const fit=sceneFitLine(segment!);
        if(fit)why.append(fit);
        for(const block of [what,where,why,how]){
         if(block.childElementCount>1)guide.append(block);
        }
        guide.append(createAngleSequenceEditor(segment!,
         id=>selectedName([...segment!.actors,...segment!.targets]
          .find(p=>p.personId===id)??null),
         mutable(),(change,redraw)=>{
          const current=segments.get(slotId);
          if(!current)return;
          const scriptedActions=change(current.scriptedActions);
          if(redraw)editSegment(current,{scriptedActions});
          else{
           segments.set(slotId,{...current,scriptedActions});
           markDirty();
          }
         }));
       if(extraContent.childElementCount){
        // No generic Additional Options trap for authored angles.
        guide.append(extraContent);
       }
       const actions=el("div","ppw-guide-actions");
       actions.append(button("← Change cast",()=>{
        slotBookingSteps.set(slotId,"CAST");
        resetGuideScroll=true;render();
       },false,"ppw-guide-back"));
       if(!angleReview?.requiresReview)actions.append(button("Review booking",reviewAngle,
        !mutable()||!angleReady,"ppw-guide-back"));
       actions.append(button(angleReview?.requiresReview?"Next · Staff briefing":"Complete angle",
        angleReview?.requiresReview?reviewAngle:()=>endWizard(slotId),!mutable()||!angleReady,
       "ppw-primary ppw-booking-done"));
       guide.append(actions);
      }else{
       guide.append(angleReview!.brief);
       const actions=el("div","ppw-guide-actions");
       actions.append(button("← Revise script",()=>{
        slotBookingSteps.set(slotId,"OUTCOME");resetGuideScroll=true;render();
       },false,"ppw-guide-back"));
       actions.append(button("Complete angle",()=>{
        endWizard(slotId);
       },!mutable()||!angleReady,"ppw-primary ppw-booking-done"));
       guide.append(actions);
      }
      if(remove)guide.append(remove);
      if(stage!=="REVIEW")guide.append(button("Full editor",()=>changeEditorMode(slotId,false),false,"ppw-v22-editor-alt"));
      body.replaceChildren(guide);
     }
     body.remove();
     const shade=el("div","ppw-card-edit-shade");
     const sheet=el("section","ppw-card-edit-sheet ppw-pulse-booking-sheet");
     sheet.dataset.slotKind=m?"match":"angle";
     if(useBottomSheet)sheet.classList.add("ppw-v22-full-editor");
     if(matchEditor)sheet.classList.add("ppw-match-guided-sheet");
     sheet.setAttribute("role","dialog");
     sheet.setAttribute("aria-modal","true");
     sheet.setAttribute("aria-label",m?"Edit match":"Edit angle");
     const head=el("header","ppw-card-edit-head");
     const label=el("div","ppw-card-edit-label");
     if(matchEditor&&m){
      label.append(
       el("span","ppw-eyebrow",quick?"QUICK SINGLES":
        "STEP "+matchStage+" OF 3 · "+(matchStage===1?"PARTICIPANTS":matchStage===2?"CREATIVE":"PSYCHOLOGY")),
       el("strong","",assignedIds(m).length?matchLabel(m):"Add match"));
     }else if(fullEditor){
      label.append(el("strong","",(inProgressWizards.has(slotId)?"Add ":"Edit ")+"angle"));
     }else{
      label.append(el("span","ppw-eyebrow","SLOT "+(i+1)+" / ANGLE"),el("strong","",angleName));
      label.append(el("small","ppw-pulse-editor-show",(view.showName??"Weekly show")+" · Y"+view.year+" W"+view.week));
     }
     head.append(label,button("×",()=>closeWizard(slotId),
      false,"ppw-card-edit-close"));
     const close=head.querySelector<HTMLButtonElement>(".ppw-card-edit-close");
     close?.setAttribute("aria-label","Close card editor");
     sheet.append(head,body);
     sheet.scrollTop=previousScroll;
     sheet.onkeydown=event=>{
      if(event.key==="Escape"){
       if(picker)return;
       event.preventDefault();closeWizard(slotId);return;
      }
      containDialogFocus(sheet,event);
     };
     shade.append(sheet);
     shade.onclick=event=>{
      if(event.target===shade)closeWizard(slotId);
     };
     editShade=shade;
    }
   }
   // Incomplete wizard slots are intentionally absent from the running
   // order until Complete is pressed. Modal remains mounted independently.
   if(!inProgressWizards.has(slotId))list.append(card);
  }
  root.append(runSheet);
  if(port.darkMatch){
   // First on the night, so it opens the running order. Its own change moves the
   // shared revision on by one. The card has not changed.
   darkMatch??=createDarkMatchPanel(port.darkMatch,revision=>{
    if(view&&revision===view.worldRevision+1)view={...view,worldRevision:revision};
   });
   root.append(darkMatch);
  }
  root.append(list,toolbar);
  if(mutable()&&!expanded){
   const quick=el("div","ppw-draft-actions");
   const review=button("Review card",()=>{
    const target=financialRail.childElementCount?financialRail:foot;
    target.tabIndex=-1;target.focus({preventScroll:true});target.scrollIntoView({block:"start"});
   },saving);
   quick.append(button("Save draft",()=>void save(),saving||needsRevisionRefresh||!committedMatches.length||inProgressWizards.size>0||(!dirty&&view.ready)),review);
   root.append(quick);
  }
  root.append(desk);
  if(outlook.childElementCount)root.append(outlook);
  if(financialRail.childElementCount)root.append(financialRail);
  const foot=el("div","ppw-save");
  foot.setAttribute("role","group");
  foot.setAttribute("aria-label","Save and confirm show");
  foot.tabIndex=-1;
  const needsMatch=committedMatches.length===0;
  const wizardOpen=inProgressWizards.size>0;
  const actionsRow=el("div","ppw-save-buttons");
  actionsRow.append(button(saving?"Saving…":dirty?"Save changes":"Save card",()=>{void save();},
    !mutable()||needsRevisionRefresh||needsMatch||wizardOpen||(!dirty&&view.ready),"ppw-primary"));
  for(const m of committedMatches){
   const title=view.championships.find(t=>t.championshipId===m.championshipId);
   if(m.storyClause)foot.append(el("small","ppw-booking-hint",storyLabel(m.storyClause.kind)+" · "+title?.name+
     " · "+m.storyClause.weeks+" weeks if "+roster.get(m.storyClause.challengerId)?.name+" loses by clean pin or submission."));
   if(title?.story)foot.append(el("small","ppw-booking-hint",storySummary(title.story)+
    (m.storyOverride?" · Early rematch costs one trust point once it airs.":"")));
   if(m.contenderStakes){
    const cTitle=view.championships.find(t=>t.championshipId===m.contenderStakes!.championshipId);
    foot.append(el("small","ppw-booking-hint","No. 1 contender · "+(cTitle?.name??"Championship")+
     " · winner earns a promised title shot within "+m.contenderStakes.weeks+" weeks."));
   }
   if(m.matchStakes){
    foot.append(el("small","ppw-booking-hint",matchStakesLabel(m.matchStakes.kind)+
     (m.matchStakes.kind==="CAREER_ON_THE_LINE"&&!m.matchStakes.confirmed?
      " · confirm permanent retirement risk inside the match before saving.":
      " · high-stakes stipulation settles on a decisive finish.")));
   }
  }
  if(port.confirmReady)actionsRow.append(button(
   dirty?"Save & confirm show":view.ready?"Confirmed":"Confirm show",
   ()=>{if(dirty)void save(true);else void confirm();},
   !mutable()||needsRevisionRefresh||(!dirty&&(view.ready||approvals.length>0))||needsMatch||wizardOpen,"ppw-confirm"));
  if(view.programme&&!view.ready&&!needsMatch&&usedMinutes<view.programme.targetMinutes){
   const short=view.programme.targetMinutes-usedMinutes;
   const loss=view.programme.contracted?shortBroadcastLoss(usedMinutes,view.programme.targetMinutes):0;
   foot.append(el("small","ppw-card-time-warning",short+" min below the programme expectation. "+
    (short>view.programme.targetMinutes*.18?
     loss?"At this length, expect "+loss+"% less TV audience, no network bonus and weaker repeat demand.":
     "A short show can reduce repeat demand"+(view.programme.format==="TV"?" and affect your broadcaster review.":"."):
     "A small shortfall may draw a delivery warning.")+(!approvals.length&&!inactiveCast.size&&!schedulePending?" You can still confirm.":"")));
  }
  if(needsMatch&&committedSegments.length){
   const guidance=el("small","ppw-card-save-hint",
    "Add and complete a match to enable saving. An angle-only show cannot be submitted.");
   foot.append(guidance);
  }
  if(error){
   const notice=el("small","ppw-save-status ppw-save-error",error);
   notice.setAttribute("role","alert");
   foot.append(notice);
  }else if(dirty||!approvals.length)foot.append(el("small","ppw-save-status",dirty?"Save changes to keep a draft. Confirm when you’re ready.":
   view.ready?"Show confirmed for Week "+view.week:
   needsMatch?"Complete a match to save this card.":"Saved draft · confirm to mark your show ready"));
  const blockers=[needsRevisionRefresh?"Reload before saving changes.":null,
   wizardOpen?"Complete or cancel the open booking.":null,
   !dirty&&approvals.length?"Resolve creative approvals before confirmation.":null,
   airtimeEstimate.overBy?"Overrun · "+airtimeEstimate.overBy+" min. Review the running order.":null,
   inactiveCast.size?"Unavailable talent · review the highlighted slots.":null,
   schedulePending?"Confirm the day and venue in Planner.":null];
  if(!view.ready&&blockers.some(Boolean))foot.append(el("small","ppw-card-time-warning",blockers.filter(Boolean).join(" ")));
  foot.append(actionsRow);
  root.append(foot);
  if(editShade){
   activeEditShade=editShade;
   // Controlled form changes redraw the same sheet. Keep its scroll and
   // skip the opening animation; only genuinely opening a card animates.
   if(priorModal)editShade.classList.add("ppw-card-edit-retained");
   (root.isConnected?document.body:root).append(editShade);
   if(root.isConnected&&!root.contains(editShade))root.inert=true;
   if(picker){editShade.inert=true;editShade.setAttribute("aria-hidden","true");editShade.querySelector(".ppw-card-edit-sheet")?.removeAttribute("aria-modal");}
   if(priorModal){
    const scroll=editShade.querySelector<HTMLElement>(".ppw-card-edit-sheet");
    if(scroll){
     (scroll.querySelector<HTMLElement>(".ppw-v22-editor-scroll")??scroll).scrollTop=previousScroll;
     if(!picker){const opener=previousPicker&&pickerOpener?[...scroll.querySelectorAll<HTMLElement>("[data-picker-opener]")].find(node=>node.dataset.pickerOpener===pickerOpener&&!(node instanceof HTMLButtonElement&&node.disabled)):null;if(opener)opener.focus({preventScroll:true});else restoreFocus(scroll,previousEditorFocus,scroll.querySelector<HTMLElement>(".ppw-card-edit-close"));pickerOpener=null;}
    }
   }else editShade.querySelector<HTMLButtonElement>(".ppw-card-edit-close")?.focus();
  }
  if(picker){
   const current=picker;
   const shade=el("div","ppw-sheet-shade");
   shade.onclick=e=>{if(e.target===shade){picker=null;render();}};
   const sheet=el("div","ppw-sheet ppw-v22-cast-picker");
   sheet.setAttribute("role","dialog");sheet.setAttribute("aria-modal","true");
   sheet.setAttribute("aria-label","Choose wrestler");
   const quickPicker=quickSlots.has(current.slotId)&&!current.role;
   sheet.classList.toggle("ppw-quick-talent-sheet",quickPicker);
   sheet.dataset.castingPosition=(current.role??"CAST")+":"+current.side+":"+current.member;
   const heading=el("div","ppw-sheet-head");
   const title=el("h2","",current.role==="RUN_IN"?"Choose a run-in wrestler":
    quickPicker?current.side===0?"Choose the first wrestler":"Choose their opponent":"Choose wrestler");
   title.tabIndex=-1;
   const close=button("‹ Back",()=>{picker=null;render();},false,"ppw-v22-picker-close");
   close.setAttribute("aria-label","Close wrestler picker");
   heading.append(close,title);
   sheet.append(heading);
   sheet.onkeydown=event=>{
    if(event.target instanceof Element&&event.target.closest(".ppw-profile-overlay"))return;
    if(event.key==="Escape"){event.preventDefault();picker=null;render();return;}
    containDialogFocus(sheet,event);
   };
   const pickerFilters=el("details","ppw-booking-picker-filters") as HTMLDetailsElement;
   pickerFilters.open=Boolean(current.showFilters);
   const filterSummary=el("summary","","Roster filters and groups");
   filterSummary.onclick=()=>{current.showFilters=!pickerFilters.open;};
   pickerFilters.append(filterSummary);
   const focusedStory=(current.role==="actors"||current.role==="targets")?
    view?.programmes.find(x=>x.programmeId===segments.get(current.slotId)?.programmeId):null;
   if(focusedStory?.programmeFormat==="SOLO"&&current.role==="targets")
    sheet.append(el("p","ppw-picker-storyline-note",
     "Solo stories have no Side B. Choose a real opponent or guest from your available roster."));
   if(focusedStory&&!current.showOther){
    const storyBox=el("section","ppw-picker-storyline");
    storyBox.append(el("strong","","CAST FROM YOUR RIVALRY"),
     el("p","ppw-muted","Choose a name to check their availability for this show's date."));
    for(const person of [...(focusedStory.cast??[])].sort((a,b)=>a.name.localeCompare(b.name)))
     storyBox.append(button(person.name,()=>void findTalent(person.name),false,"ppw-picker-story-person"));
    storyBox.append(button("Search everyone instead",()=>{
     current.showOther=true;void findTalent("");
    },false,"ppw-picker-story-other"));
    sheet.append(storyBox);
   }
   const matchPicker=matches.get(current.slotId);
   const anglePicker=(current.role==="actors"||current.role==="targets")?
    segments.get(current.slotId):undefined;
   if(anglePicker){
    const roles=el("div","ppw-picker-side-tabs");
    roles.setAttribute("role","group");
    roles.setAttribute("aria-label","Select angle role");
    const options=(SEGMENT_BOOKING_RULES[anglePicker.kind].allowTargets?
     ["actors","targets"]:["actors"]) as ("actors"|"targets")[];
    for(const role of options){
     const assigned=anglePicker[role].length;
     // Keep the visible role short enough for the smallest iPhone. The
     // detailed cast headings provide the angle-specific responsibilities.
     const roleName=role==="targets"?"Target":
      anglePicker.kind==="RESCUE"?"Actors":
      SEGMENT_BOOKING_RULES[anglePicker.kind].allowTargets?"Initiator":"Featured";
     const tab=button(roleName+" · "+assigned,()=>{
      current.role=role;current.side=role==="actors"?0:1;render();
     },false,"ppw-picker-side-tab");
     tab.title=role==="targets"?"Target / recipient wrestler":
      anglePicker.kind==="RESCUE"?"Attacker first, rescuer second":
      "Initiator / featured wrestler";
     tab.setAttribute("aria-pressed",String(current.role===role));roles.append(tab);
    }
    sheet.append(roles);
    const sources=el("div","ppw-picker-source-tabs");
    for(const [key,title] of [
     ["ALL","Roster"],["FEUDS","Feuds"],["TEAMS","Teams"],
     ["TRIOS","Trios"],["FACTIONS","Factions"]
    ] as const){
     const tab=button(title,()=>{
      current.source=key;current.sourceId=undefined;
      if(key==="FACTIONS")void loadStableChoices();
      render();
     },false,"ppw-picker-source-tab");
     tab.setAttribute("aria-pressed",String((current.source??"ALL")===key));
     sources.append(tab);
    }
    pickerFilters.append(sources);
    const source=current.source??"ALL";
    if(source!=="ALL"){
     const units=el("div","ppw-picker-unit-list");
     const options=source==="FEUDS"?
      (view?.programmes??[]).filter(p=>p.cast?.length)
       .map(p=>[p.programmeId,p.label] as const):
      source==="TEAMS"?eligibleTeams().map(t=>[t.teamId,t.name] as const):
      source==="TRIOS"?eligibleTrios().map(t=>[t.trioId,t.name] as const):
      (stableChoices??[]).map(t=>[t.stableId,t.name] as const);
     for(const [id,name] of options){
      const option=button(name,()=>{
       current.sourceId=current.sourceId===id?undefined:id;render();
      },false,"ppw-picker-unit");
      option.setAttribute("aria-pressed",String(current.sourceId===id));
      units.append(option);
     }
     if(!options.length)units.append(el("p","ppw-muted",
      source==="FACTIONS"&&stableChoices===null?
       "Loading factions only when requested…":
       "No eligible "+source.toLowerCase()+" are available to filter by."));
     pickerFilters.append(units);
    }
   }
   if(matchPicker&&!current.role){
    const sides=el("div","ppw-picker-side-tabs");
    sides.setAttribute("role","group");
    sides.setAttribute("aria-label","Select booking side");
    for(const [side,members] of matchPicker.teams.entries()){
     const complete=members.filter(Boolean).length;
     const tab=button((matchPicker.format==="BATTLE_ROYAL"?"Entrant ":"Side ")+
      sideLabel(side)+" · "+complete+"/"+members.length,()=>{
      current.side=side;
      const next=members.findIndex(x=>x===null);
      current.member=next<0?0:next;render();
     },false,"ppw-picker-side-tab");
     tab.setAttribute("aria-pressed",String(current.side===side));
     sides.append(tab);
    }
    if(matchPicker.teams.length<=6)sheet.append(sides);
    const sources=el("div","ppw-picker-source-tabs");
    const source=current.source??"ALL";
    for(const [key,label] of [
     ["ALL","Roster"],["FEUDS","Feuds"],["TEAMS","Teams"],
     ["TRIOS","Trios"],["FACTIONS","Factions"]
    ] as const){
     const tab=button(label,()=>{
      current.source=key;current.sourceId=undefined;render();
      if(key==="FACTIONS")void loadStableChoices();
     },false,"ppw-picker-source-tab");
     tab.setAttribute("aria-pressed",String(source===key));sources.append(tab);
    }
    const sourceTarget=pickerFilters;
    sourceTarget.append(sources);
    if(source==="FEUDS"){
     const groups=el("div","ppw-picker-unit-list");
     for(const feud of view?.programmes??[]){
      if(!feud.cast?.length)continue;
      const item=button(feud.label,()=>{
       current.sourceId=current.sourceId===feud.programmeId?
        undefined:feud.programmeId;render();
      },false,"ppw-picker-unit");
      item.setAttribute("aria-pressed",String(current.sourceId===feud.programmeId));
      groups.append(item);
     }
     if(!groups.childElementCount)groups.append(el("p","ppw-muted",
      "No active feuds have a bookable cast on this show."));
     sourceTarget.append(groups);
    }
    if(source==="TEAMS"||source==="TRIOS"){
     const groups=el("div","ppw-picker-unit-list");
     const requestedSize=matchPicker.teams[current.side]?.length??0;
     const eligible=source==="TEAMS"?eligibleTeams():eligibleTrios();
     for(const group of eligible){
      const canUse=group.members.length===requestedSize&&requestedSize>=2&&
       matchPicker.format!=="BATTLE_ROYAL";
      const item=button(group.name+" · "+group.members.map(p=>p.name).join(" & "),()=>{
       if(!canUse)return;
       if("teamId" in group)
        selectTeamForMatch(matchPicker,current.side,group.teamId);
       else selectTrioForMatch(matchPicker,current.side,group.trioId);
       // Completion in the same sheet; the existing group-assign functions
       // check match/card duplicates and retain the actual contract IDs.
       const newest=matches.get(matchPicker.slotId)!;
       const next=newest.teams.findIndex((members,index)=>
        index!==current.side&&members.some(p=>p===null));
       if(next>=0){current.side=next;current.member=
        Math.max(0,newest.teams[next]!.findIndex(p=>p===null));}
       else if(newest.teams.every(m=>m.every(Boolean)))picker=null;
       render();
      },!canUse,"ppw-picker-unit");
      groups.append(item);
     }
     if(!groups.childElementCount)groups.append(el("p","ppw-muted",
      "No established, eligible groups are available for this show."));
     sourceTarget.append(groups);
    }
    if(source==="FACTIONS"){
     const groups=el("div","ppw-picker-unit-list");
     if(stableChoices===null)groups.append(el("p","ppw-muted",
      "Loading factions on request…"));
     for(const unit of stableChoices??[]){
      const item=button(unit.name,()=>{
       current.sourceId=current.sourceId===unit.stableId?
        undefined:unit.stableId;render();
      },false,"ppw-picker-unit");
      item.setAttribute("aria-pressed",String(current.sourceId===unit.stableId));
      groups.append(item);
     }
     sourceTarget.append(groups);
    }
   }
   const form=document.createElement("form");form.className="ppw-search";
   const search=document.createElement("input");
   search.type="search";search.placeholder="Search your roster";
   // Keep draft text when the initial roster response redraws this sheet.
   // Pagination still uses the query that produced the loaded results.
   search.value=current.searchDraft??current.query;
   search.setAttribute("aria-label","Search wrestlers");
   search.oninput=()=>{current.searchDraft=search.value;};
   form.append(search);
   if(search.value){
    form.classList.add("ppw-search-has-clear");
    const clear=button("Clear",()=>void findTalent(""),false,"ppw-picker-clear-search");
    clear.setAttribute("aria-label","Clear wrestler search");form.append(clear);
   }
   const submit=document.createElement("button");submit.type="submit";
   submit.textContent="Search";form.append(submit);
   form.onsubmit=e=>{e.preventDefault();void findTalent(search.value.trim());};
   const tools=el("div","ppw-picker-filters");
   const sort=selector(current.sort,[
    ["POPULARITY","Popularity"],["MOMENTUM","Momentum"],["IN_RING","In-ring"],
    ["PRESENTATION","Presentation"],["DATES","Dates left"],["NAME","Name"]],
    value=>{current.sort=value as typeof current.sort;render();});
   sort.setAttribute("aria-label","Sort loaded wrestlers");
   // Each side remembers its own roster filters. A heel selected for Side A
   // must not leave Side B accidentally restricted to heels too.
   const matchDivision=Boolean((matchPicker&&!current.role)||anglePicker);
   const currentDivision=matchDivision?
    current.divisionBySide?.get(current.side)??"ALL":current.division;
   const setDivision=(value:"ALL"|"MEN"|"WOMEN")=>{
    if(matchDivision){
     const bySide=current.divisionBySide??new Map<number,"ALL"|"MEN"|"WOMEN">();
     bySide.set(current.side,value);current.divisionBySide=bySide;
    }else current.division=value;
    render();
   };
   const division=selector(currentDivision,[
    ["ALL","All divisions"],["MEN","Men"],["WOMEN","Women"]],
    value=>setDivision(value as "ALL"|"MEN"|"WOMEN"));
   division.setAttribute("aria-label","Filter loaded wrestlers by division");
   tools.append(sort,division);
   const chips=el("div","ppw-picker-chips");
   if((matchPicker&&!current.role)||anglePicker){
    const flags=current.chipsBySide?.get(current.side)??new Set<string>();
    for(const [key,label,conflict] of [
     ["AVAILABLE","Available",""],
     ["MEN","Men","WOMEN"],["WOMEN","Women","MEN"],
     ["FACE","Face","HEEL"],["HEEL","Heel","FACE"],
     ["RESTED","Rested","FATIGUED"],["FATIGUED","Fatigued 65+","RESTED"],
     ["POPULAR","Popular 75+",""],["DATES","Has dates",""]
    ] as const){
     const chip=button(label,()=>{
      if(key==="MEN"||key==="WOMEN"){
       setDivision(currentDivision===key?"ALL":key);
       return;
      }
      const currentFlags=new Set(current.chipsBySide?.get(current.side)??[]);
      if(currentFlags.has(key))currentFlags.delete(key);
      else{currentFlags.add(key);if(conflict)currentFlags.delete(conflict);}
      const bySide=current.chipsBySide??new Map<number,Set<string>>();
      bySide.set(current.side,currentFlags);current.chipsBySide=bySide;render();
     },false,"ppw-picker-filter-chip");
     chip.setAttribute("aria-pressed",String(key==="MEN"||key==="WOMEN"?
      currentDivision===key:flags.has(key)));chips.append(chip);
    }
   }
   if(port.notebookKey&&bookmarks.size){
    const saved=button("Bookmarked",()=>{filterBookmarks=!filterBookmarks;render();},false,"ppw-picker-filter-chip");
    saved.setAttribute("aria-pressed",String(filterBookmarks));chips.append(saved);
   }
   const filterFrame=createTalentFilterFrame(form,tools,chips);
   pickerFilters.append(tools,chips);filterFrame.append(pickerFilters);
   sheet.append(filterFrame);

   const matchForPicker=matches.get(current.slotId);
   const chosen=current.role==="RUN_IN"?null:
    matchForPicker?.teams[current.side]?.[current.member]??null;
   if(chosen)sheet.append(button("Clear position",()=>{
    const item=matches.get(current.slotId)!;
    explicitlyScripted.delete(current.slotId);
    setMatch(current.slotId,assignPerformer(item,current.side,current.member,null));
    picker=null;render();
   }));
   const rows=el("div","ppw-talent-rows");
   const sceneForPicker=segments.get(current.slotId);
   const takenIds=reservedPickerPeople(current.role,
    [...matches.values()].flatMap(m=>assignedIds(m)),
    matchForPicker?assignedIds(matchForPicker):[],
    sceneForPicker?[...sceneForPicker.actors,...sceneForPicker.targets].map(p=>p.personId):[]);
   const source=current.source??"ALL";
   const selectedProgramme=view?.programmes.find(p=>p.programmeId===current.sourceId);
   const selectedFaction=stableChoices?.find(p=>p.stableId===current.sourceId);
   const groupMembers=new Set<string>(source==="FEUDS"?
    (selectedProgramme?.cast??view?.programmes.flatMap(p=>p.cast??[])??[])
     .map(p=>p.personId):
    source==="TEAMS"?eligibleTeams().filter(t=>!current.sourceId||
     t.teamId===current.sourceId).flatMap(t=>t.members.map(p=>p.personId)):
    source==="TRIOS"?eligibleTrios().filter(t=>!current.sourceId||
     t.trioId===current.sourceId).flatMap(t=>t.members.map(p=>p.personId)):
    source==="FACTIONS"?(selectedFaction?.members??stableChoices?.flatMap(x=>x.members??[])??[])
     .map(p=>p.personId):[]);
   const flags=current.chipsBySide?.get(current.side)??new Set<string>();
   const contextualReasons=new Map(current.items.map(candidate=>[candidate.personId,
    matchForPicker&&!current.role?wrongBookingDivision(candidate,matchForPicker,current.side,current.member):null]));
   const sorted=current.items
    .filter(p=>(!p.managerOnly||anglePicker)&&(!focusedStory||current.showOther||
     focusedStory.cast?.some(member=>member.personId===p.personId))&&
     (!filterBookmarks||bookmarks.has(p.personId))&&
     (currentDivision==="ALL"||p.division===currentDivision)&&
     (source==="ALL"||groupMembers.has(p.personId))&&
     (!flags.has("AVAILABLE")||p.available)&&
     (!flags.has("FACE")||p.alignment==="FACE")&&
     (!flags.has("HEEL")||p.alignment==="HEEL")&&
     (!flags.has("RESTED")||typeof p.fatigue==="number"&&p.fatigue<35)&&
     (!flags.has("FATIGUED")||typeof p.fatigue==="number"&&p.fatigue>=65)&&
     (!flags.has("POPULAR")||typeof p.popularity==="number"&&p.popularity>=75)&&
     (!flags.has("DATES")||(p.remainingDates??1)>0))
    .sort((a,b)=>{
     const unavailable=(p:TalentPage["talent"][number])=>
      Number(!p.available||Boolean(contextualReasons.get(p.personId))||takenIds.has(p.personId)&&
       chosen?.personId!==p.personId);
     if(unavailable(a)!==unavailable(b))return unavailable(a)-unavailable(b);
     const measure=(p:TalentPage["talent"][number])=>
      current.sort==="MOMENTUM"?p.momentum??-1:
      current.sort==="IN_RING"?p.inRingQuality??-1:
      current.sort==="PRESENTATION"?p.presentation??-1:
      current.sort==="DATES"?p.remainingDates??9999:p.popularity??-1;
     return current.sort==="NAME"?
      (a.name??"").localeCompare(b.name??""):
      measure(b)-measure(a)||(a.name??"").localeCompare(b.name??"");
    });
   const searchStatus=el("p","ppw-picker-note",current.searching?"Searching your roster…":
    error||sorted.length+" shown · Search your full roster");
   searchStatus.setAttribute("role",error?"alert":"status");
   sheet.append(searchStatus);
   rows.setAttribute("aria-busy",String(Boolean(current.searching)));
   if(!sorted.length&&!current.searching)rows.append(el("p","ppw-muted",current.cursor?
    "No match yet. Load more to search additional wrestlers.":
    "No wrestlers match the current selection."));
   const unavailableLabels:Record<string,string>={
    NOT_SIGNED:"No signed agreement",NOT_STARTED:"Agreement starts after this show",
    EXPIRED:"Agreement ends before this show",NO_DATES:"No contracted dates left",
    INVALID_CONTRACT:"Contract terms unavailable",INACTIVE:"Wrestler is inactive",
    ON_THE_ROAD:"On a road trip this week. Call it off in the Territory War to book them.",
    TEMPORARILY_UNAVAILABLE:"Unavailable for live appearances this week",
    FOUNDING_GUEST_CONFLICT:"Confirmed booking or travel conflict. Try another date.",
    EXCLUSIVE_ELSEWHERE:"Exclusive to another promotion"
   };
   const otherWorkloads=new Map<string,Set<string>>();
   for(const booking of view?.otherShowWorkloads??[]){
    const shows=otherWorkloads.get(booking.personId)??new Set<string>();
    shows.add(booking.showName);otherWorkloads.set(booking.personId,shows);
   }
   for(const candidate of sorted){
    const taken=takenIds.has(candidate.personId)&&
     chosen?.personId!==candidate.personId;
    const contextReason=contextualReasons.get(candidate.personId);
    const label=candidate.reason==="INJURED"?
     candidate.medicalWeeksRemaining==null?"Injured · clearance date unavailable":
      "Injured · "+candidate.medicalWeeksRemaining+
       (candidate.medicalWeeksRemaining===1?" week":" weeks")+" to clearance":
     candidate.available?
      contextReason??(candidate.invitedRunIn?"Invited appearance · run-in agreed":
       candidate.guest?"Guest appearance · talent pact":candidate.foundingGuest?
       "Right Hand guest · "+candidate.remainingDates+" dates left · confirm to reserve":candidate.remainingDates===null?"Unlimited dates":
       candidate.remainingDates===undefined?"Signed agreement":candidate.remainingDates+" dates remaining"):
      unavailableLabels[candidate.reason]??nice(candidate.reason);
    const entry=el("div","ppw-picker-wrestler");
    entry.append(createWrestlerCard({...candidate,name:candidate.name??candidate.personId,
     status:label},{
     context:"BOOKING",compact:true,label:taken?
      (current.role==="actors"||current.role==="targets"?"ALREADY IN SCENE":
       current.role==="RUN_IN"?"IN THIS MATCH":"ALREADY BOOKED"):label,
     disabled:!candidate.available||taken||Boolean(contextReason),onSelect:()=>chooseTalent(candidate)}));
    if(matchForPicker&&!current.role&&candidate.available&&!taken){
     const counterparts=matchForPicker.teams.flatMap((side,index)=>index===current.side?[]:side.filter(Boolean));
     const observations=counterparts.flatMap(other=>{
      const note=pairingNotes.get(pairingKey(candidate.personId,other!.personId));
      return note?[{other:other!,note}]:[];
     }).sort((a,b)=>b.note.last_week-a.note.last_week);
     const paired=observations[0];
     if(paired){
      const when=Math.max(1,((view!.year-1)*52+view!.week-1)-paired.note.last_week);
      const quality=paired.note.average_execution>=68?"Strong work together":
       paired.note.average_execution<=48?"Uneven work together":"Worked together";
      entry.append(el("small","ppw-picker-pairing",quality+" · "+selectedName(paired.other)+
       " · "+(when===1?"Last week":when+" weeks ago")));
     }else if(counterparts.some(other=>candidate.workingConnections?.some(pair=>pair.personId===other!.personId))){
      entry.append(el("small","ppw-picker-pairing","Known working relationship"));
     }
    }
    const otherShows=otherWorkloads.get(candidate.personId);
    if(otherShows?.size)entry.append(el("small","ppw-picker-other-show",
     "Also on this week’s card · "+[...otherShows].join(", ")));
    if(anglePicker&&candidate.available&&!taken){
     // Scene casting is intentionally allowed after a match. Make that
     // freedom clear before the user selects the performer, without
     // inventing another fee or silently removing an existing booking.
     const inMatch=[...matches.values()].some(m=>
      !inProgressWizards.has(m.slotId)&&
      [...assignedIds(m),...(m.interference?[m.interference.personId]:[])]
       .includes(candidate.personId));
     const inScene=[...segments.values()].some(s=>s.slotId!==anglePicker.slotId&&
      !inProgressWizards.has(s.slotId)&&s.kind!=="VIDEO_PACKAGE"&&
      [...s.actors,...s.targets].some(p=>p.personId===candidate.personId));
     if(inMatch||inScene)
      entry.append(el("p","ppw-picker-overlap",
       inMatch?"Already in a match on this card · Can also work this scene. "+
        "Appearance fee counted once; physical workload reviewed by staff.":
        "Already in another live scene · You can book another scene; "+
        "physical workload will be reviewed by staff."));
    }
    if(port.notebookKey||port.openProfile){
     const itemActions=el("div","ppw-picker-wrestler-actions");
     if(port.notebookKey){
      const pinned=bookmarks.has(candidate.personId);
      const pin=button(pinned?"Bookmarked":"Bookmark",()=>toggleBookmark(candidate.personId),false,"ppw-picker-bookmark");
      pin.setAttribute("aria-label",(pinned?"Remove bookmark for ":"Bookmark ")+(candidate.name??candidate.personId));
      pin.setAttribute("aria-pressed",String(pinned));itemActions.append(pin);
     }
     if(port.openProfile)itemActions.append(button("View wrestler profile & Notebook",()=>{
      const overlay=el("div","ppw-profile-overlay");
      overlay.setAttribute("role","dialog");
      overlay.setAttribute("aria-modal","true");
      overlay.setAttribute("aria-label","Wrestler profile");
      shade.append(overlay);
      port.openProfile?.(candidate.personId,overlay,()=>overlay.remove());
     },false,"ppw-picker-profile"));
     entry.append(itemActions);
    }
    rows.append(entry);

   }
   sheet.append(rows);
   if(current.cursor)sheet.append(button("Load more",()=>{void findTalent(current.query,true);},Boolean(current.searching)));
   shade.append(sheet);
   activePickerShade=shade;
   (root.isConnected?document.body:root).append(shade);
   const samePosition=previousPickerRole===sheet.dataset.castingPosition;
   if(samePosition)sheet.scrollTop=previousPickerScroll;
   restoreFocus(sheet,samePosition?previousPickerFocus:null,title);
   if(samePosition&&selection&&selection[0]!==null&&selection[1]!==null&&document.activeElement===search)
    search.setSelectionRange(selection[0],selection[1]);
  }
 }
 function cardIdentity(pick:PersonPick):HTMLElement{
  // The booking card is an editable running order, not the Ringside results.
  // Keep the full name legible instead of competing miniature portraits.
  return el("span","ppw-card-person",selectedName(pick));
 }
 function sideLabel(index:number){return String.fromCharCode(65+index);}
 void load();
 return {reload:load,suspend,resume:()=>{suspended=false;render();},destroy:()=>{
  suspend();
  root.inert=false;root.replaceChildren();delete root.dataset.broadcastPackage;
   root.classList.remove("ppw-editor","ppw-card-booking");
 }};
}
