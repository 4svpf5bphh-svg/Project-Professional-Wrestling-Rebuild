/** Stable, non-sensitive corrections for rejected booking actions.
 * Do not return arbitrary exception strings to a browser: they may include
 * contract values, private promotions, SQL diagnostics or server internals.
 */
export type BookingErrorCode=
 "DEADLINE"|"SCHEDULE"|"VENUE"|"TALENT"|"MATCH"|"ANGLE"|"PROGRAMME"|"CONSENT"|"DIVISION"|"ORDER"|"TITLE"|"BUDGET"|"CONFIRMED"|"CAREER_ANNOUNCEMENT"|"MANAGER_MATCH"|"GUEST_SCHEDULE"|"GUEST_DATES"|"GUEST_CONTENT"|"CAST_TAKEN";
const messages:Readonly<Record<BookingErrorCode,string>>={
 DEADLINE:"The booking deadline has passed. Your show is now read-only.",
 GUEST_SCHEDULE:"A wrestler has a confirmed booking or needs a travel day. Choose another date or replace them in the card.",
 GUEST_DATES:"The guest agreement is unavailable or all its dates are used or reserved. Change the card or release a previously confirmed date.",
 GUEST_CONTENT:"Talent on loan can work non-title matches and promotional angles. After-bell attacks, turns, run-ins and tournament bouts need an invasion agreement. Change the segment or replace them.",
 CAST_TAKEN:"A wrestler on this card is already on another confirmed show that day, or has reached their weekly limit. Swap them or move the show, then confirm.",
 SCHEDULE:"This show conflicts with its calendar or an existing booking. Refresh Planner and review the week.",
 VENUE:"That venue or market is unavailable for this show. Choose another location or day.",
 TALENT:"One of your selected wrestlers is unavailable, out of dates or not eligible. Review the roster and booking card.",
 MATCH:"Review the match participants, format, finish and scripted winner before saving.",
 MANAGER_MATCH:"Wrestling managers can appear in angles. Select wrestlers for this match.",
 ANGLE:"Review this segment's performers, targets and required storyline choices.",
 PROGRAMME:"The linked rivalry or creative agreement is not eligible for this booking. Check rivalry participants and permissions.",
 CONSENT:"A wrestler's contractual creative agreement is required or could not be recorded for this match. Review the match details and ask the wrestler before confirming.",
 DIVISION:"This bout mixes men’s and women’s booking divisions. Choose opponents from the same division.",
 ORDER:"Your running order is incomplete or has conflicting slots. Check the order of matches and angles.",
 TITLE:"A championship match must use the correct division, include its reigning champion and book the title once.",
 BUDGET:"Your matches and angles exceed the 120-minute TV slot. Shorten a match or angle before saving.",
 CAREER_ANNOUNCEMENT:"Use a solo promo or interview with a wrestler who has an agreed Backstage title opportunity. Each promotion can have one live announcement.",
 CONFIRMED:"This card is already locked or no longer editable. Refresh Planner before changing its lineup."
};
export function bookingErrorMessage(code:unknown):string|null{
 return typeof code==="string"&&Object.prototype.hasOwnProperty.call(messages,code)?
  messages[code as BookingErrorCode]:null;
}
export function bookingErrorCode(message:string):BookingErrorCode|null{
 if(/already on another confirmed show that day/.test(message))return "CAST_TAKEN";
 if(/has a confirmed booking or needs a travel day/.test(message))return "GUEST_SCHEDULE";
 if(/^(All available guest dates are used or reserved\.|The guest agreement or its dates are unavailable\.)/.test(message))return "GUEST_DATES";
 if(/^(Guest dates support non-title matches|The founding guest agreement covers live appearances only)/.test(message))return "GUEST_CONTENT";
 if(/World booking deadline passed|planning is closed|bookings? (?:are|is) closed|deadline.*passed|world lock.*closed/i.test(message))
  return "DEADLINE";
 if(/show must be planned|scheduled for the chosen week|already has a planned show|different show identity|too many weekly card drafts|weekly show and PPV|show type must match|show is no longer editable/i.test(message))
  return "SCHEDULE";
 if(/choose an available venue|venue.*market|venue.*not available|market.*not available|invalid venue|venue.*contested/i.test(message))
  return "VENUE";
 if(/wrestler.*unavailable|contract.*(?:dates|active|valid|expiry|expired|eligible|rights|lookup)|not enough.*(?:contract|dates)|exclusive elsewhere|appearance.*(?:rights|dates)|person.*inactive|lacks current contract rights|multiple contracts.*booked|incomplete contract lookup/i.test(message))
  return "TALENT";
 if(/^Wrestling managers can appear in angles\./i.test(message))return "MANAGER_MATCH";
 if(/mixed or missing booking division|same booking division|Proposed match divisions do not match/i.test(message))return "DIVISION";
 if(/running order|duplicate card slot|card slot capacity|incomplete segment running order|incomplete match card write|incomplete segment write|incomplete automatic rivalry match links|duplicate match slot/i.test(message))return "ORDER";
 if(/one wrestler in a completed promo|open Backstage title promise/i.test(message))return "CAREER_ANNOUNCEMENT";
 if(/title.*(?:requires|champion|contested|division)|championship.*(?:requires|champion|division)|title stakes have changed|title opportunity has expired/i.test(message))return "TITLE";
 if(/120.minutes|airtime|running.time|show.*duration|TV slot/i.test(message))return "BUDGET";
 if(/not an editable (?:current.week )?draft|not open for wrestler agreements|show is not editable|already confirmed/i.test(message))return "CONFIRMED";
 if(/A wrestler's creative agreement is required|Save the complete match first|No contractual approval is needed|Use the currently signed creative-control contract|Wrestler is not part of the proposed match|Creative agreement already recorded|Wrestler creative rights require a complete personnel record/i.test(message))return "CONSENT";
 if(/match.*(?:participants|format|winner|finish|sides|booked|invalid)|invalid match|scripted winner|book at least one match|match card|one wrestler cannot be in two matches|wrestler may appear in only one match|unsupported scoring layout|missing match family|individual bout|invalid canonical.*layout/i.test(message))
  return "MATCH";
 if(/programme.*(?:rivalry|participants|link|active)|linked rivalry|creative consent|creative agreement|rivalry.*(?:participants|consent)/i.test(message))
  return "PROGRAMME";
 if(/angle|segment|stable before|faction|scripted angle|role capacity|authored segment|invalid segment|wrestler.*two roles|invalid.*role|invalid.*scene/i.test(message))
  return "ANGLE";
 return null;
}

/** Never expose raw SQL or exception text. Use a small, stable error vocabulary. */
export function cardActionDomain(method:string):
 "booking"|"kayfabe"|"legends"|"business"|"contracts"|"general"{
 if(["save","ready","load","talent","results","creativeConsent",
  "planner","planShow","calendar","saveCalendar","archiveCalendar",
   "saveAnnualPremium"].includes(method))
  return "booking";
 if(method.startsWith("kp")||method==="kpWorkspace")return "kayfabe";
 if(["setContractExpiryInstruction","renewContract","submitContractOffer","requestContractDates","withdrawContractRenewal",
  "withdrawContractOffer","cancelContractDates"].includes(method))return "contracts";
 if(["legendsVault","legendSeen"].includes(method))return "legends";
 if(["business","signCommercial","previewRestructure","restructurePromotion"].includes(method))
  return "business";
 return "general";
}
export type DeskErrorCode="DARK_WEEK"|"DARK_CHOICE"|"DARK_DIVISION"|"SHARED_WAR_RULE"|"ROAD_WEEK"|"ROAD_BOOKED"|"ROAD_CHOICE"|"WAR_RULES"|"RIVAL_CALL"|"RIVAL_SIGN"|"FORFEIT_NAME"|"FORFEIT_DONE"|"FORFEIT_WAIT"|"CHALLENGE_PREPARATION"|"CHALLENGE_UNAVAILABLE"|"CONTRACT_PREPARATION"|"KP_RETIRED"|"KP_BALANCE"|"ALREADY_OWNED"|"ART_PENDING"|"LEGEND_LOCKED"|
 "FAVOUR_UNAVAILABLE"|"FAVOUR_FINAL"|"RENEWAL_ARRANGED"|"RENEWAL_VETO"|"RENEWAL_MANUAL"|"CONTRACT_EXPIRED"|"STORY_CHANGED"|
 "OFFER_PENDING"|"OFFER_OVERLAP"|"OFFER_MINIMUM"|"OFFER_START"|
 "OFFER_CAPACITY"|"OFFER_TERMS"|"RENEWAL_SOURCE"|"CAREER_PROJECT"|
 "SHARED_COST"|"SHARED_CARD"|"SHARED_APPROVAL"|"SHARED_CONSENT"|"TALENT_PACT_TERMS"|"MEDIA_PLAY_LIMIT"|"MEDIA_PLAY_EVIDENCE"|
 "TOURNAMENT_SHARED_ENTRANT"|"TAG_TEAM_TITLE"|"TAG_TEAM_TOURNAMENT"|"TAG_TEAM_SUBMITTED"|"TAG_TEAM_CONTROL"|
 "PROGRAMME_ACTION"|"PROGRAMME_CLOSED"|"PROGRAMME_ACCESS"|"PROMOTER_TOPIC"|"PROMOTER_PENDING"|"PROMOTER_CLOSED";
export function deskErrorCode(message:string,method:string):DeskErrorCode|null{
 const domain=cardActionDomain(method);
 if(method==="callMainEvent"&&/main event|World booking deadline passed/i.test(message))return "RIVAL_CALL";
 if(method==="raiseCrowdSign"&&/sign/i.test(message))return "RIVAL_SIGN";
 if(method==="planDarkMatch"){
  if(/^That show is no longer open/.test(message))return "DARK_WEEK";
  if(/^Choose two wrestlers from the same/.test(message))return "DARK_DIVISION";
  if(/^Choose (wrestlers who|two different)/.test(message))return "DARK_CHOICE";
 }
 if(method==="planRoadTrip"){
  if(/^The next road trips/.test(message))return "ROAD_WEEK";
  if(/^They are booked on a show/.test(message))return "ROAD_BOOKED";
  if(/^Choose someone available|^Choose a wrestler and/.test(message))return "ROAD_CHOICE";
 }
 if(method==="chooseWarStipulation"&&/^Only the last season|^Choose one of the listed/.test(message))return "WAR_RULES";
 if(method==="nameForfeitShow"){
  if(/^Use 3 to 40/.test(message))return "FORFEIT_NAME";
  if(/^This forfeit has already/.test(message))return "FORFEIT_DONE";
  if(/^They have no regular show/.test(message))return "FORFEIT_WAIT";
 }
 if(method==="changeRatingsChallenge"){
  if(message==="Competitive play opens when preparation closes.")return "CHALLENGE_PREPARATION";
  if(/^(Ratings War challenges require|World booking deadline passed|Choose another human-managed promotion|The challenge preview changed|This invitation or its exact preview|A promotion already has a challenge)/.test(message))
   return "CHALLENGE_UNAVAILABLE";
 }
 if(domain==="contracts"&&/^(Existing contract negotiations reopen|Competitive play opens when preparation closes)/.test(message))
  return "CONTRACT_PREPARATION";
 if(method==="callInFavour"&&/^(This guest is no longer available|Choose your Right Hand and an available founding guest|Check guest availability and your signing budget)/.test(message))
  return "FAVOUR_UNAVAILABLE";
 if(domain==="contracts"){
  if(/^(The founding guest agreement|Negotiate a new contract for further guest dates)/.test(message))return "FAVOUR_FINAL";
  if(/clear the let-expire instruction/i.test(message))return "RENEWAL_VETO";
  if(/renewal already arranged|renewal already reserved|next term is already signed or agreed/i.test(message))return "RENEWAL_ARRANGED";
  if(/manual negotiation required/i.test(message))return "RENEWAL_MANUAL";
  if(/contract already expired/i.test(message))return "CONTRACT_EXPIRED";
  if(/offer to this wrestler is already pending/i.test(message))return "OFFER_PENDING";
  if(/exclusive offer overlaps|exclusive contract blocks outside work|overlapping signed agreement/i.test(message))return "OFFER_OVERLAP";
  if(/exclusive guarantee below/i.test(message))return "OFFER_MINIMUM";
  if(/Recruitment offer must start|offer start has passed|Renewal must start after/i.test(message))return "OFFER_START";
  if(/service capacity exceeded/i.test(message))return "OFFER_CAPACITY";
  if(/invalid contract terms|exclusive employment has unlimited|purchased appearances cannot exceed|one-off agreements|renewal must be an exclusive|changing contract family|invalid contract offer/i.test(message))return "OFFER_TERMS";
  if(/renewal source is no longer available|contract not found|invalid renewal source/i.test(message))return "RENEWAL_SOURCE";
  return null;
 }
 if(["programmes","startProgramme","endProgramme","saveProgrammeCreativeIntent",
  "planProgrammeFinale","chooseProgrammeDirection","standingProgrammeConsent"].includes(method)){
  if(/not accessible|rivalry is not available/i.test(message))return "PROGRAMME_ACCESS";
  if(/window closed|booking closed|reopen after the deadline|World booking deadline passed/i.test(message))return "PROGRAMME_CLOSED";
  if(/Invalid (?:rivalry|programme|finale|creative|standing|Programme)|Select a valid booked finale|Only active rivalries|Only an active promotion rivalry|Book this match or angle|next six weeks|doesn't support this payoff|finale has already been delivered|Only a current rivalry participant|no standing match-approval right|already considered different terms|active story already exists|current roster|same active|valid story blueprint|active Programme owned|latest completed rivalry match|rivalry is no longer active/i.test(message))
   return "PROGRAMME_ACTION";
 }
 if(method==="disbandTagTeam"){
  if(/^Vacate the team/.test(message))return "TAG_TEAM_TITLE";
  if(/^This team has an active tournament commitment/.test(message))return "TAG_TEAM_TOURNAMENT";
  if(/^This team is booked on a submitted card/.test(message))return "TAG_TEAM_SUBMITTED";
  if(/^Only the controlling promotion/.test(message))return "TAG_TEAM_CONTROL";
 }
 if(method==="sharedSupershowAction"){
  // MPR11.8: name the exact step still missing before a joint confirm.
  if(/Territory War winner has set/.test(message))return "SHARED_WAR_RULE";
  if(/approve every partner match before confirming/i.test(message))return "SHARED_APPROVAL";
  if(/required wrestler approvals|refusal requires a different script/i.test(message))return "SHARED_CONSENT";
  if(/budget|funds|combined cost/i.test(message))return "SHARED_COST";
  if(/choose one of your|wrestler|shared match|running order|confirmin|title.*eligible/i.test(message))return "SHARED_CARD";
 }
 if(method==="talentPact"&&/reciprocal exchange|lacks eligible dates|paid loan/i.test(message))
  return "TALENT_PACT_TERMS";
 if(method==="confirmPromoterStatement"){
  if(message==="You already confirmed a public statement this week")return "PROMOTER_PENDING";
  if(message==="World booking deadline passed")return "PROMOTER_CLOSED";
  if(/^(This public topic has expired|This public reply is unavailable|Choose a published story about that rival|The public preview changed|Owner permission required)$/.test(message))return "PROMOTER_TOPIC";
 }
 if(method==="mediaPlay"){
  if(/already made|earlier promise/i.test(message))return "MEDIA_PLAY_LIMIT";
  if(/published rival|certified result/i.test(message))return "MEDIA_PLAY_EVIDENCE";
 }
 if((method==="createTournament"||method==="replaceTournamentEntrant")&&
  message==="Each wrestler can represent only one team in a tournament draw")return "TOURNAMENT_SHARED_ENTRANT";
 if(method==="saveCareerProject"&&/career approach|career project slots|project is no longer open/i.test(message))return "CAREER_PROJECT";
 if(method==="chooseBackstageStoryFollowUp"&&/story chapter can no longer|already received a reply|storyline has already/i.test(message))return "STORY_CHANGED";
 if(domain!=="kayfabe"&&domain!=="legends")return null;
 if(message==="Kayfabe receipt was retired by the beta KP reset")return "KP_RETIRED";
 if(/not enough Kayfabe Points/i.test(message))return "KP_BALANCE";
 if(/already own.*(?:card|style)|already own this legend/i.test(message))return "ALREADY_OWNED";
 if(/artwork.*cleared|card is not yet available/i.test(message))return "ART_PENDING";
 if(/legend.*(?:enter your World|not unlocked)/i.test(message))return "LEGEND_LOCKED";
 return null;
}
export function deskErrorMessage(code:unknown):string|null{
 const map:Record<DeskErrorCode,string>={
  KP_RETIRED:"This transaction belongs to the previous KP balance. Open your wallet for the current balance.",
  KP_BALANCE:"Not enough Kayfabe Points. Earn more from shows and try again.",
  ALREADY_OWNED:"You already own this collectible or style. Check your personal collection.",
  ART_PENDING:"This collectible is awaiting approved artwork and cannot be purchased yet.",
  LEGEND_LOCKED:"This legend has not entered the shared World yet. Check the Vault clues.",
  RIVAL_CALL:"That main event has changed or the call has closed. Reopen Home to see the latest match.",
  RIVAL_SIGN:"Signs can only go up at another player's finished show.",
  DARK_WEEK:"That show is closed, so its dark match can't be changed.",
  DARK_CHOICE:"One of them isn't free this week any more. Choose again.",
  DARK_DIVISION:"Choose two wrestlers from the same division.",
  ROAD_WEEK:"Road trips leave every other week. The next ones go next week.",
  ROAD_BOOKED:"They're booked on a show this week. Take them off the card first.",
  ROAD_CHOICE:"That wrestler or territory isn't available now. Choose again.",
  WAR_RULES:"Only the last season's winner can choose, and only before the supershow card is confirmed.",
  FORFEIT_NAME:"Use 3 to 40 letters, numbers and ordinary punctuation.",
  FORFEIT_DONE:"This forfeit has already been claimed or has run out.",
  FORFEIT_WAIT:"They have no regular show planned yet. Try again once they do.",
  CHALLENGE_PREPARATION:"Promoter challenges open in competitive Week 1, when preparation closes.",
  CHALLENGE_UNAVAILABLE:"That challenge is unavailable. Refresh Promoter Relations to check the booking window, invitations and cooldown.",
  CONTRACT_PREPARATION:"Existing contract negotiations reopen in competitive Week 1. You can still make new recruitment offers in Talent Market.",
  FAVOUR_UNAVAILABLE:"Check your preparation window, guest availability and signing budget. Refresh Home before choosing again.",
  FAVOUR_FINAL:"The founding agreement ends after its original term. Further appearances require a separate contract.",
  RENEWAL_VETO:"Open the current contract and clear the expiry instruction before making a renewal offer.",
  RENEWAL_ARRANGED:"A renewal is already accepted. Reload Contracts to see the next agreement.",
  RENEWAL_MANUAL:"These renewal terms need a negotiated offer. Review the duration and payment before submitting.",
  CONTRACT_EXPIRED:"This agreement has expired. Review the wrestler’s availability in the Talent Market.",
  OFFER_PENDING:"You already have an offer awaiting this wrestler. Open Contract Desk → Offers before sending another.",
  OFFER_OVERLAP:"These terms conflict with an existing exclusive contract. Try a shorter or later agreement.",
  OFFER_MINIMUM:"The exclusive weekly wage is below the wrestler’s minimum. Review the guarantee.",
  OFFER_START:"The offer cannot begin in that week. Reopen the offer and review its dates.",
  OFFER_CAPACITY:"That wrestler cannot commit to this many appearances alongside their other contracts. Reduce purchased dates or try an exclusive agreement when available.",
  OFFER_TERMS:"Those terms are not valid for this contract type. Review its length, dates, wage and appearance fee.",
  RENEWAL_SOURCE:"The current agreement is no longer eligible for renewal. Refresh Contract Desk and review the wrestler's latest contract.",
  CAREER_PROJECT:"Check the wrestler’s current deal, your three available project slots and the chosen veteran’s roster availability.",
  SHARED_WAR_RULE:"The Territory War winner chose the main event rules. Put a match with those rules last in the running order.",
  SHARED_COST:"Review the combined budget, venue and appearance fees. Both promotions must be able to pay their shares.",
  SHARED_APPROVAL:"Not ready to confirm yet. Each promotion must share at least one match, and both managers must approve every partner match first.",
  SHARED_CONSENT:"A wrestler on a shared match has not given their creative approval. Share the exact match again to ask, or change the script if they refused.",
  SHARED_CARD:"Review the shared participants, finish, title and running order. Both managers must approve the exact card.",
  TALENT_PACT_TERMS:"Check the wrestler’s signed availability and the duration. A one-way loan needs a fee.",
  MEDIA_PLAY_LIMIT:"Review your current media play or wait for the open promise to settle.",
  PROMOTER_TOPIC:"This story or reply has changed. Reopen the edition and choose a current topic.",
 PROMOTER_PENDING:"You already confirmed a public statement this week.",
 PROMOTER_CLOSED:"Public statements can be confirmed while booking is open.",
 MEDIA_PLAY_EVIDENCE:"Choose a recent, public PPV result from the press desk.",
  TAG_TEAM_TITLE:"Vacate the team’s current title in Championships before disbanding.",
  TAG_TEAM_TOURNAMENT:"This team has an active tournament commitment. Resolve it before disbanding.",
  TAG_TEAM_SUBMITTED:"This team is booked on a submitted card. Resolve that booking before disbanding.",
  TAG_TEAM_CONTROL:"Disbanding requires team control and both partners on your active roster.",
  TOURNAMENT_SHARED_ENTRANT:"Each wrestler can represent only one team in a tournament draw. Choose a team with different members.",
  STORY_CHANGED:"That chapter is no longer awaiting a decision. Reopen Backstage to review the latest story.",
  PROGRAMME_ACTION:"This storyline action isn't valid for the selected rivalry or chapter. Refresh Rivalries and review your selection.",
  PROGRAMME_CLOSED:"Rivalry changes reopen with the next booking window.",
  PROGRAMME_ACCESS:"This rivalry is not accessible to your active promotion."
 };
 return typeof code==="string"&&Object.prototype.hasOwnProperty.call(map,code)?
  map[code as DeskErrorCode]:null;
}
export function actionStatusMessage(method:string,status:number):string{
 const domain=cardActionDomain(method);
 const subject=domain==="kayfabe"?"Kayfabe Points":
  domain==="legends"?"Legends Vault":
  domain==="business"?"Business office":
  domain==="contracts"?"Contracts desk":
  domain==="booking"?"Booking":"This action";
 if(status===401)return "Please sign in again.";
 if(status===403)return "Your session cannot perform this action. Refresh and sign in again.";
 if(status===409)return "The World has changed. Refresh this screen before trying again.";
 if(status===429)return "Too many requests. Try again shortly.";
 if(status>=500)return domain==="booking"?
  "Booking request failed. The server could not confirm this change; retry the same saved action.":
  subject+" is temporarily unavailable. Please try again.";
 return domain==="booking"?"Booking request failed. Review the card and try again.":
  subject+" request could not be completed. Review the selection and try again.";
}
