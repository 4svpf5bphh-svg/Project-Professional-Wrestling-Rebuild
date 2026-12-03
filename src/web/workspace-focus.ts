import type {CardSessionScope} from "./card-client.js";
import {hostSectionHash} from "./host-navigation.js";

// Ephemeral next-route focus; never expose player or wrestler IDs in a URL.
let pendingProgrammeFocusPersonId:string|null=null;
// Keep a booker-approved two-person idea private to this browser session,
// and consume it exactly once for the same World and promotion.
type BackstageRivalryFocus={worldId:string;promotionId:string;
 personId:string;opponentId:string};
let pendingBackstageRivalryFocus:BackstageRivalryFocus|null=null;
/** An earned story reply opens exactly the Programme that produced it.
 * One-use and promotion-scoped; no public hash identity and no new query.
 */
type ProgrammeDeskFocus={worldId:string;promotionId:string;programmeId:string;lane?:"PLAN"};
let pendingBackstageStoryFocus:ProgrammeDeskFocus|null=null;
export function queueBackstageStoryFocus(focus:ProgrammeDeskFocus){
 if(![focus.worldId,focus.promotionId,focus.programmeId].every(x=>
  typeof x==="string"&&x.length>0&&x.length<=200))return;
 pendingBackstageStoryFocus=focus;
}
export function consumeBackstageStoryFocus(worldId:string,promotionId:string){
 const focus=pendingBackstageStoryFocus;
 pendingBackstageStoryFocus=null;
 return focus&&focus.worldId===worldId&&focus.promotionId===promotionId?focus:null;
}
let pendingContractFocus:{worldId:string;promotionId:string;personId:string;contractId?:string}|null=null;
export function openFocusedContracts(scope:CardSessionScope,personId?:string,contractId?:string){
 pendingContractFocus=personId?{worldId:scope.worldId,promotionId:scope.promotionId,personId,contractId}:null;
 window.location.hash=hostSectionHash("contracts");
}
/** A single private route handoff to the *existing* recruitment editor.
 * No wrestler ID in a public hash or localStorage; consume only for the
 * exact World and promotion. Server verifies person and offer eligibility.
 */
type BackstageRecruitmentFocus={worldId:string;promotionId:string;
 personId:string;name:string};
let pendingBackstageRecruitmentFocus:BackstageRecruitmentFocus|null=null;
export function queueBackstageRecruitmentFocus(focus:BackstageRecruitmentFocus){
 if(![focus.worldId,focus.promotionId,focus.personId,focus.name].every(
  x=>typeof x==="string"&&!!x&&x.length<=200))return;
 pendingBackstageRecruitmentFocus=focus;
}
export function consumeBackstageRecruitmentFocus(worldId:string,promotionId:string){
 const focus=pendingBackstageRecruitmentFocus;
 pendingBackstageRecruitmentFocus=null;
 return focus&&focus.worldId===worldId&&focus.promotionId===promotionId?focus:null;
}
export function queueBackstageRivalryFocus(focus:BackstageRivalryFocus){
 if(!focus.worldId||!focus.promotionId||!focus.personId||!focus.opponentId||
  focus.personId===focus.opponentId) return;
 pendingProgrammeFocusPersonId=null;
 pendingBackstageRivalryFocus=focus;
}
export function consumeBackstageRivalryFocus(worldId:string,promotionId:string){
 const focus=pendingBackstageRivalryFocus;
 pendingBackstageRivalryFocus=null;
 return focus&&focus.worldId===worldId&&focus.promotionId===promotionId?focus:null;
}
/** A Programme → Planner click is a real host navigation, not a silent
 * view swap that leaves the browser on #/programmes. Keep the optional
 * story focus private and one-use, scoped to exactly one manager's company.
 * Planner still discovers a real editable show; no draft is fabricated.
 */
export type ProgrammeBookingFocus={worldId:string;promotionId:string;
 programmeId:string;ideaKind?:string;
 blueprintBeat?:{blueprintId:string;beatId:string};
 bookedDraft?:{draftId:string;year:number;week:number}};
let pendingProgrammeBookingFocus:ProgrammeBookingFocus|null=null;
export function queueProgrammeBookingFocus(focus:ProgrammeBookingFocus){
 if(![focus.worldId,focus.promotionId,focus.programmeId]
  .every(x=>typeof x==="string"&&x.trim().length>0&&x.length<=200))return;
 if(focus.blueprintBeat&&![focus.blueprintBeat.blueprintId,focus.blueprintBeat.beatId]
  .every(x=>typeof x==="string"&&x.trim().length>0&&x.length<=80))return;
 if(focus.bookedDraft&&(
  typeof focus.bookedDraft.draftId!=="string"||
  !focus.bookedDraft.draftId.trim()||focus.bookedDraft.draftId.length>200||
  !Number.isSafeInteger(focus.bookedDraft.year)||focus.bookedDraft.year<1||
  !Number.isSafeInteger(focus.bookedDraft.week)||focus.bookedDraft.week<1||
  focus.bookedDraft.week>52))return;
 pendingProgrammeBookingFocus=focus;
}
export function consumeProgrammeBookingFocus(worldId:string,promotionId:string){
 const pending=pendingProgrammeBookingFocus;
 pendingProgrammeBookingFocus=null;
 return pending&&pending.worldId===worldId&&pending.promotionId===promotionId?
  pending:null;
}
/** One-use, private contender-to-booking route. The selected show must still
 * verify the actual contracted champion, challenger and legal title match.
 */
export type TitleChallengeFocus={worldId:string;promotionId:string;
 championshipId:string;holderId:string;holderName:string;
 challengerId:string;challengerName:string;source?:"PROMISE";titleOpportunityId?:string;titleOpportunityDefence?:true};
let pendingTitleChallenge:TitleChallengeFocus|null=null;
export function clearTitleChallengeFocus(){pendingTitleChallenge=null;}
export function queueTitleChallengeFocus(focus:TitleChallengeFocus){
 const {titleOpportunityDefence,...identity}=focus;
 if(Object.values(identity).some(x=>typeof x!=="string"||!x.trim()||x.length>200)||
  focus.holderId===focus.challengerId||titleOpportunityDefence&& !focus.titleOpportunityId)return;
 pendingTitleChallenge=focus;
}
export function consumeTitleChallengeFocus(worldId:string,promotionId:string):
 Omit<TitleChallengeFocus,"worldId"|"promotionId">|null{
 const focus=pendingTitleChallenge;pendingTitleChallenge=null;
 return focus&&focus.worldId===worldId&&focus.promotionId===promotionId?{
  championshipId:focus.championshipId,holderId:focus.holderId,
  holderName:focus.holderName,challengerId:focus.challengerId,
  challengerName:focus.challengerName,source:focus.source,titleOpportunityId:focus.titleOpportunityId,titleOpportunityDefence:focus.titleOpportunityDefence
 }:null;
}
// Private, one-use route from a wrestler dossier to a genuine unfinished card.
// No show ID is guessed and no booking permission is assumed from the dossier.
export type FocusedBookingWrestler={personId:string;name:string;promiseSlot?:"MATCH"|"ANGLE"};
let pendingBookingFocus:({worldId:string;promotionId:string}&FocusedBookingWrestler)|null=null;
export function clearBookingFocus(){pendingBookingFocus=null;}
export function consumeBookingFocus(worldId:string,promotionId:string):FocusedBookingWrestler|null{
 const focus=pendingBookingFocus;
 pendingBookingFocus=null;
 return focus&&focus.worldId===worldId&&focus.promotionId===promotionId?
  {personId:focus.personId,name:focus.name,promiseSlot:focus.promiseSlot}:null;
}
export function consumeProgrammeFocus():string|null{
 const focus=pendingProgrammeFocusPersonId;
 pendingProgrammeFocusPersonId=null;
 return focus;
}

export function setProgrammeFocus(personId:string|null){
 pendingProgrammeFocusPersonId=personId;
}
export function queueBookingFocus(scope:CardSessionScope,focus:FocusedBookingWrestler){
 pendingBookingFocus={worldId:scope.worldId,promotionId:scope.promotionId,...focus};
}
export function consumeContractFocus(worldId:string,promotionId:string){
 const focus=pendingContractFocus;
 pendingContractFocus=null;
 return focus&&focus.worldId===worldId&&focus.promotionId===promotionId?
  focus:undefined;
}
