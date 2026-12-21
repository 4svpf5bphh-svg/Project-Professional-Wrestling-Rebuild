/** Archived PPW booking.ts / matches.ts adapted for the current singles-
 * capable resolver. Card depth follows programme length, tier and the
 * available budget, subject to genuine scheduled talent and venue rights.
 */
import {PROGRAMME_HEAT_BANDS} from "./programme-signals.js";
import {stageAttraction,type Attraction} from "./ai-attractions.js";
import type {InterimContestKind} from "./interim-championship.js";
import {createHash} from "node:crypto";
import {DeterministicRng,deterministicSeedFromText} from "../simulation/legacy/rng.js";
import {foundingTravelConflict,staffFallbackSchedules,type ExistingShowBooking,type StaffScheduleChoice} from "./staff-show-schedule.js";
import type {StaffWrestlerCandidate} from "./staff-fallback-card.js";
import type {ShowProgramme} from "./show-delivery.js";
import type {EventType,ShowTier} from "./legacy-show-economics.js";
import type {AiPromotionStrategy} from "./ai-promotion-strategy.js";
import {rankEarnedContenders,type CertifiedContenderResult} from "./earned-contenders.js";
import {aiTagPairKey,bookAiProgrammeAngle,type AiProgrammeAngle,type AiProgrammeBeat} from "./ai-programmes.js";
import type {BackstageCurveballKind} from "./backstage-curveballs.js";
import {buildBookedSegmentPayload,type BookedSegmentPayload} from "./segment-booking.js";
import {aiBookingHistory,aiLineupKey,type AiCertifiedLineup} from "./ai-booking-history.js";
import type {ProgrammePayoff} from "./programme-finales.js";
export interface AiRosterCandidate extends StaffWrestlerCandidate{
 momentum:number;popularity:number;recognition:number;presentation:number;matchCraft:number;
 fatigue?:number;safety?:number;localFollowing?:number;
 careerStage?:string|null;contractExpires?:number;remainingDates?:number|null;appearanceFee?:number;
 roleExpectation?:string;ownContract?:boolean;screenManagerId?:string|null;managedClients?:number;
}
export interface AiCardInput{
 /** Existing human commitments can claim a legal pair within the same fee and runtime limits. */
 promisedPeople?:readonly string[];
 worldId:string;worldSeed:string;year:number;week:number;promotionId:string;showId:string;
 roster:readonly AiRosterCandidate[];bookedShows:readonly ExistingShowBooking[];
 preferredVenueIds?:readonly string[];
 activeVenues:readonly string[];eventType:EventType;appearanceRoom?:number;
 /** Signed weekly programme night (including grandfathered MAJOR-labelled TV).
  * Actual PPVs omit this; the event rating alone never makes TV flexible. */
 contractedDay?:number|null;
 programme?:ShowProgramme;
 tier?:ShowTier;
 cadence?:number;
 excludedDays?:readonly number[];
 riskTolerance:number;matchQualityPreference:number;starPreference:number;
 strategy?:AiPromotionStrategy;
 recentPairs?:readonly string[];
 certifiedLineups?:readonly AiCertifiedLineup[];
 protectedProgrammePair?:readonly [string,string];
 protectedProgrammePairs?:readonly (readonly [string,string])[];
 /** Exact opposing sides reserved for a confirmed premium payoff. */
 reservedPayoffs?:readonly {a:readonly string[];b:readonly string[]}[];
 premiumPayoffs?:readonly {a:readonly string[];b:readonly string[]}[];
 creative?:AiProgrammeBeat|null;
 incident?:{kind:BackstageCurveballKind;personId:string|null;partnerId:string|null}|null;
 // A delegated card can book owner-established teams and use compact
 // contender fields within its sustainable cast budget.
 delegated?:boolean;
 allowMultiWay?:boolean;attraction?:Attraction;
 /** MPR12.1: a player's delegated Head Booker mixes in a triple threat on
  * roughly half its cards, not only to break up a repeated pairing. AI
  * promotions never set this, so their booking is unchanged. */
 variety?:boolean;
 recentResults?:readonly CertifiedContenderResult[];
 establishedPartners?:readonly {aId:string;bId:string}[];
 separatedTagPairs?:ReadonlySet<string>;
 establishedTeams?:readonly {teamId:string;aId:string;bId:string}[];
 tagTitles?:readonly {championshipId:string;holderTeamId:string|null;heat:number;bookingDivision?:"MEN"|"WOMEN"|null;
  championshipContest?:InterimContestKind;unificationOpponentTeamId?:string;excludedPeople?:readonly string[]}[];
 featuredPairs?:readonly {aId:string;bId:string;kind:"PROGRAMME"|"SINGLES_TITLE"|"VACANT_SINGLES_TITLE";
  programmeId?:string;championshipId?:string;holderId?:string;heat:number;championshipContest?:InterimContestKind}[];
}
export type AiCardMatch={
 participants:{personId:string;contractId:string}[];
 matchType?:"SINGLES"|"TAG"|"MULTI_PERSON"|"BATTLE_ROYAL";
 ruleset?:"ELIMINATION";eliminationOrder?:string[];stipulation?:"LADDER"|"SUBMISSION"|"TWO_OUT_OF_THREE";family?:"TEAMS"|"INDIVIDUAL";
 sides?:readonly {sideId:string;participants:{personId:string;contractId:string}[]}[];
 scriptedWinnerSide?:string;
 scriptedWinner:string;bookingDivision:"MEN"|"WOMEN";
 intent:"COMPETITIVE"|"STORY"|"PROTECTIVE"|"SHOWCASE"|"TECHNICAL"|"HIGH_RISK"|"EPIC";
 plannedFinish:"CLEAN_PIN"|"OVER_THE_TOP_ROPE"|"RETRIEVAL"|"SECOND_FALL"|"SUBMISSION"|"FLASH_PIN"|"PROTECTED_FINISH";
 plannedLengthMinutes:number;mainEvent:boolean;
 programmeId?:string;championshipId?:string;
 championshipContest?:InterimContestKind;
 creativePayoff?:ProgrammePayoff;supportingProgrammeId?:string;storyIntent?:"KEEP_GOING";
};
export type AiCardResult=
 |{status:"READY";schedule:{day:number;venueId:string};matches:AiCardMatch[];angle?:AiProgrammeAngle;incidentPromo?:BookedSegmentPayload}
 |{status:"UNFILLED";reason:"NO_ELIGIBLE_PAIR"|"NO_VENUE_OR_DAY"};
const push=(p:AiRosterCandidate)=>p.momentum*.4+p.popularity*.3+
 p.recognition*.2+p.presentation*.1;
const rank=(p:AiRosterCandidate)=>p.recognition+p.popularity+p.momentum+p.matchCraft+
 Math.min(9,Math.max(-9,(p.localFollowing??0)*3));
const key=(a:string,b:string)=>a<b?a+":"+b:b+":"+a;
const hash=(parts:unknown[])=>createHash("sha256").update(JSON.stringify(parts)).digest("hex");
const isStat=(x:number)=>typeof x==="number"&&Number.isFinite(x)&&x>=0&&x<=100;
const best=(a:AiRosterCandidate,b:AiRosterCandidate)=>
 rank(b)-rank(a)||a.personId.localeCompare(b.personId,"en");

export type AiScreenGuide=Pick<AiRosterCandidate,"personId"|"contractId"|"presentation"|"matchCraft"|
 "recognition"|"managedClients"|"screenManagerId"|"ownContract"> & {managerOnly?:true};
export function chooseAiManagedPromo(input:{seed:string;promotionId:string;weekIndex:number;
 matches:readonly AiCardMatch[];roster:readonly AiRosterCandidate[];dedicated?:readonly AiScreenGuide[]}){
 // Group by promotion and week so a biweekly calendar gets opportunities too.
 const draw=deterministicSeedFromText(`${input.seed}:${input.promotionId}:${input.weekIndex}:managed-promo`);
 if(draw%4!==0)return null;
 const matchByPerson=new Map(input.matches.flatMap((match,index)=>match.participants.map(person=>
  [person.personId,{index,contractId:person.contractId}] as const)));
 const cast=input.roster.filter(person=>person.ownContract&&matchByPerson.get(person.personId)?.contractId===person.contractId);
 const guides=[...cast,...input.dedicated??[]].filter(guide=>guide.ownContract&&guide.presentation>=78&&guide.recognition>=48)
  .sort((a,b)=>(b.presentation+b.matchCraft*.3)-(a.presentation+a.matchCraft*.3)||a.personId.localeCompare(b.personId,"en"));
 const clients=cast.filter(person=>person.presentation<=78&&person.momentum>=43)
  .sort((a,b)=>Number(Boolean(b.screenManagerId))-Number(Boolean(a.screenManagerId))||
   b.momentum-a.momentum||a.personId.localeCompare(b.personId,"en"));
 for(const client of clients){
  const guide=guides.find(person=>person.personId!==client.personId&&
   matchByPerson.get(person.personId)?.index!==matchByPerson.get(client.personId)!.index&&
   person.presentation-client.presentation>=10&&(client.screenManagerId?client.screenManagerId===person.personId:
    person.screenManagerId!==client.personId&&(person.managedClients??0)<3));
  if(!guide)continue;
  const scene=buildBookedSegmentPayload({slotId:"ai-managed-promo",position:Math.max(0,input.matches.length-1),
   kind:"PROMO",actorIds:[guide.personId,client.personId],targetIds:[],outcome:"HAPPENS",durationMinutes:3},
  [guide,client].map(({personId,contractId})=>({personId,contractId})));
  return {scene,managerId:guide.personId,clientId:client.personId};
 }
 return null;
}

function plannedLength(intent:AiCardMatch["intent"],main:boolean){
 const base={EPIC:28,TECHNICAL:20,HIGH_RISK:17,SHOWCASE:11,
  PROTECTIVE:12,STORY:14,COMPETITIVE:15}[intent];
 return base+(main&&intent!=="EPIC"?4:0);
}
function finish(intent:AiCardMatch["intent"],roll:number):AiCardMatch["plannedFinish"]{
 switch(intent){
  case"TECHNICAL":return roll<.45?"SUBMISSION":"CLEAN_PIN";
  case"PROTECTIVE":return roll<.55?"PROTECTED_FINISH":roll<.8?"FLASH_PIN":"CLEAN_PIN";
  case"STORY":return roll<.45?"PROTECTED_FINISH":roll<.72?"FLASH_PIN":"CLEAN_PIN";
  case"SHOWCASE":return roll<.7?"CLEAN_PIN":roll<.88?"SUBMISSION":"FLASH_PIN";
  case"EPIC":return roll<.58?"CLEAN_PIN":roll<.9?"SUBMISSION":"FLASH_PIN";
  case"HIGH_RISK":return roll<.55?"CLEAN_PIN":roll<.78?"FLASH_PIN":"PROTECTED_FINISH";
  case"COMPETITIVE":return roll<.56?"CLEAN_PIN":roll<.8?"SUBMISSION":"FLASH_PIN";
 }
}
function style(input:AiCardInput,order:number,isMain:boolean):AiCardMatch["intent"]{
 if(isMain&&input.eventType==="MAJOR")return "EPIC";
 if(isMain&&input.strategy?.focus==="PAY_OFF_RIVALRIES")return "STORY";
 if(isMain&&input.strategy?.focus==="SHOWCASE_HEADLINERS")return "SHOWCASE";
 // Keep a recognisable signature bout even if the seeded rolls differ;
 // other contests still vary and major main events retain EPIC priority.
 if(!isMain&&order===1&&input.strategy){
  const signature={WORKRATE:"TECHNICAL",SPECTACLE:"HIGH_RISK",
   STAR_POWER:"SHOWCASE",STORYTELLING:"STORY"} as const;
  return signature[input.strategy.identity];
 }
 const rng=new DeterministicRng(deterministicSeedFromText(
  `${input.worldSeed}:${input.showId}:intent:${order}`));
 if(input.strategy?.identity==="WORKRATE"&&rng.chance(.62))return "TECHNICAL";
 if(input.strategy?.identity==="SPECTACLE"&&rng.chance(.55))return "HIGH_RISK";
 if(input.strategy?.identity==="STAR_POWER"&&rng.chance(.55))return "SHOWCASE";
 if(input.strategy?.identity==="STORYTELLING"&&rng.chance(.6))return "STORY";
 if(input.riskTolerance>=72&&rng.chance(.18))return "HIGH_RISK";
 if(input.matchQualityPreference>=70&&rng.chance(.35))return "TECHNICAL";
 if(input.starPreference>=70&&rng.chance(.3))return "SHOWCASE";
 return rng.pick(["COMPETITIVE","STORY","PROTECTIVE"] as const);
}
/** AI-only: rotate credible title opponents without extra reads or saved state. */
export function chooseAiTitleChallenger(input:{
 roster:readonly AiRosterCandidate[];holderId:string;championshipId:string;
 worldSeed:string;promotionId:string;year:number;week:number;
 recentPairs?:readonly string[];
 certifiedLineups?:readonly AiCertifiedLineup[];
 protectedProgrammePair?:readonly [string,string];
 creative?:AiProgrammeBeat|null;
 recentResults?:readonly CertifiedContenderResult[];
}):AiRosterCandidate|null{
 if(!input.holderId||!input.championshipId||!input.worldSeed||!input.promotionId||
  !Number.isSafeInteger(input.year)||input.year<1||
  !Number.isInteger(input.week)||input.week<1||input.week>52)
  throw new Error("Invalid AI championship challenger context");
 // Contract renewals may leave two legitimate active deal records for
 // the same wrestler in one AI World batch. An identity is still one entrant.
 const byPerson=new Map<string,AiRosterCandidate>();
 for(const person of input.roster){
  const previous=byPerson.get(person.personId);
  if(!previous||person.contractId<previous.contractId)
   byPerson.set(person.personId,person);
 }
 const unique=[...byPerson.values()];
 const champion=byPerson.get(input.holderId);
 if(!champion)return null;
 const strength=(p:AiRosterCandidate)=>p.popularity+p.momentum+p.recognition;
 const candidates=unique.filter(p=>p.personId!==input.holderId&&
  p.bookingDivision===champion.bookingDivision)
  .sort((a,b)=>strength(b)-strength(a)||a.personId.localeCompare(b.personId,"en"));
 if(!candidates.length)return null;
 // A confirmed recent winner earns a challenge ahead of an unproven star.
 // New Worlds without certified form still use the original deterministic
 // star-led fallback, never a fabricated 1–5 contender ranking.
 const earned=rankEarnedContenders({
  candidates:unique.map(p=>({id:p.personId,name:p.personId,
   format:"SINGLES" as const,division:p.bookingDivision,
   momentum:p.momentum,popularity:p.popularity})),
  results:input.recentResults??[],
  currentWeekIndex:(input.year-1)*52+input.week-1,
  format:"SINGLES",division:champion.bookingDivision,
  championId:input.holderId,limit:24
 }).filter(x=>x.wins>0);
 const byId=new Map(candidates.map(p=>[p.personId,p]));
 const worthy=earned.slice(0,6).map(x=>byId.get(x.id))
  .filter((x):x is AiRosterCandidate=>x!==undefined);
 const peak=strength(candidates[0]!);
 const shortlist=worthy.length?worthy:
  candidates.filter(p=>peak-strength(p)<=24).slice(0,4);
 const offset=parseInt(hash(["ppw-ai-title-v1",input.worldSeed,input.promotionId,
  input.championshipId]).slice(0,8),16)%shortlist.length;
 const starting=(offset+Math.floor(((input.year-1)*52+input.week-1)/4))%shortlist.length;
 const history=aiBookingHistory(input.certifiedLineups??[],(input.year-1)*52+input.week-1);
 const recent=new Set(input.recentPairs??[]);
 for(let i=0;i<shortlist.length;i++){
  const candidate=shortlist[(starting+i)%shortlist.length]!;
  if(!recent.has(key(input.holderId,candidate.personId))&&history.repeat([[input.holderId],[candidate.personId]])<.75)return candidate;
 }
 return shortlist[starting]!;
}
/** Resting the premium cast is a preference within the regular show's
 * normal scheduling pass. Both attempts use the same live reservations. */
export function chooseAiTelevisionCard(
 eligible: AiRosterCandidate[], premiumCast: ReadonlySet<string>,
 book: (roster: AiRosterCandidate[]) => AiCardResult,
 programme?:ShowProgramme,
): AiCardResult {
 if (premiumCast.size) {
  const rested = eligible.filter(wrestler => !premiumCast.has(wrestler.personId));
  if (rested.length >= 8 && rested.length < eligible.length) {
   const preferred = book(rested);
   if (preferred.status === "READY" && (!programme||
    preferred.matches.reduce((minutes,match)=>minutes+match.plannedLengthMinutes,0)>=programme.targetMinutes*.8))
    return preferred;
   if(preferred.status==="READY"){
    const deeper=book(eligible);
    return deeper.status==="READY"&&deeper.matches.length>preferred.matches.length?deeper:preferred;
   }
  }
 }
 return book(eligible);
}

export function chooseAiWorldCard(input:AiCardInput):AiCardResult{
 if(!input.worldId||!input.showId||!input.promotionId||!input.worldSeed||
  !Number.isSafeInteger(input.year)||input.year<1||
  !Number.isInteger(input.week)||input.week<1||input.week>52||
  !["REGULAR","MAJOR"].includes(input.eventType)||
  ![input.riskTolerance,input.matchQualityPreference,input.starPreference].every(isStat)||
  input.roster.length>256||input.activeVenues.length>256||
  input.bookedShows.length>256||(input.recentPairs?.length??0)>1024||
  (input.featuredPairs?.length??0)>256||
  (input.recentResults?.length??0)>4096||
  (input.establishedPartners?.length??0)>512||
  (input.establishedTeams?.length??0)>512||
  (input.tagTitles?.length??0)>256||
  (input.contractedDay!==undefined&&input.contractedDay!==null&&
   (!Number.isInteger(input.contractedDay)||input.contractedDay<1||input.contractedDay>7)))
   throw new Error("Invalid World AI card context");
 const used=new Map<string,number>();
 for(const x of input.bookedShows)if(x.day>=1&&x.day<=7)for(const id of new Set(x.personIds))
  used.set(id,(used.get(id)??0)+1);
 const unique=new Map<string,AiRosterCandidate>();
 for(const p of input.roster){
  if(!p.personId||!p.contractId||!["MEN","WOMEN"].includes(p.bookingDivision)||
    !Number.isInteger(p.weeklyCapacity)||p.weeklyCapacity<1||p.weeklyCapacity>7||
    ![p.momentum,p.popularity,p.recognition,p.presentation,p.matchCraft].every(isStat))
   throw new Error("Invalid original AI wrestler profile");
  if((p.remainingDates??1)<=0||(used.get(p.personId)??0)>=p.weeklyCapacity)continue;
  const prior=unique.get(p.personId);
  if(!prior||p.contractId<prior.contractId)unique.set(p.personId,p);
 }
 const eligible=[...unique.values()];
 if(!["MEN","WOMEN"].some(division=>eligible.filter(p=>p.bookingDivision===division).length>=2))
  return {status:"UNFILLED",reason:"NO_ELIGIBLE_PAIR"};
 const occupiedByDay=new Map<number,Set<string>>();
 for(const show of input.bookedShows){
  const people=occupiedByDay.get(show.day)??new Set<string>();
  for(const id of show.personIds)people.add(id);
  occupiedByDay.set(show.day,people);
 }
 // Keep the existing seeded order and try each date once. Another venue
 // on the same day cannot change who is available to wrestle.
 const travelBookings=input.bookedShows.filter(show=>show.foundingGuestPeople?.size);
 const schedules=staffFallbackSchedules({
  worldId:input.worldId,worldSeed:input.worldSeed,year:input.year,week:input.week,
  promotionId:input.promotionId,showId:input.showId,
  preferredDay:input.contractedDay??null,
  preferredVenueId:null,personIds:[],
  excludedDays:input.excludedDays,
  preferredDays:input.eventType==="MAJOR"?[6,7]:undefined,
  availableVenueIds:input.activeVenues,preferredVenueIds:input.preferredVenueIds,bookedShows:input.bookedShows});
 const triedDays=new Set<number>();
 for(const schedule of schedules){
  if(triedDays.has(schedule.day))continue;
  triedDays.add(schedule.day);
  const available=eligible.filter(p=>!occupiedByDay.get(schedule.day)?.has(p.personId)&&
   !travelBookings.some(show=>foundingTravelConflict(show,schedule.day,input.promotionId,p.personId)));
  const card=buildAiCard(input,schedule,available);
  if(card.status==="READY")return card;
 }
 return {status:"UNFILLED",reason:triedDays.size?"NO_ELIGIBLE_PAIR":"NO_VENUE_OR_DAY"};
}

function buildAiCard(input:AiCardInput,schedule:StaffScheduleChoice,
 available:AiRosterCandidate[]):AiCardResult{
 const rotationWeek=(input.year-1)*52+input.week-1;
 const history=aiBookingHistory(input.certifiedLineups??[],rotationWeek);
 const recent=new Set(input.recentPairs??[]);
 const singlesRepeat=(a:string,b:string)=>history.repeat([[a],[b]])+Number(recent.has(key(a,b)));
 const lineup=(people:AiRosterCandidate[],tag:boolean)=>tag?
  [people.slice(0,2).map(p=>p.personId),people.slice(2).map(p=>p.personId)]:people.map(p=>[p.personId]);
 // Star-building still operates within the wrestlers eligible on this date.
 const opportunity=(p:AiRosterCandidate)=>input.strategy?.focus==="BUILD_STARS"&&
  p.popularity<60&&p.momentum>=45&&p.matchCraft>=40?16:0;
 available.sort((a,b)=>rank(b)+opportunity(b)-rank(a)-opportunity(a)||
  a.personId.localeCompare(b.personId,"en"));
 const men=available.filter(p=>p.bookingDivision==="MEN"),women=available.filter(p=>p.bookingDivision==="WOMEN");
 if(men.length<2&&women.length<2)return {status:"UNFILLED",reason:"NO_ELIGIBLE_PAIR"};
 // Original booking ranks the appearances; give both divisions a reasonable
 // showcase when roster allows, even if men's absolute ranking dominates.
 const featured=(input.featuredPairs??[]).filter(f=>
   f.aId&&f.bId&&f.aId!==f.bId&&isStat(f.heat)&&
   (f.kind==="PROGRAMME"?!!f.programmeId:
    f.kind==="SINGLES_TITLE"?!!f.championshipId&&f.holderId===f.aId:
     f.kind==="VACANT_SINGLES_TITLE"&&!!f.championshipId&&!f.holderId));
 if(featured.length!==(input.featuredPairs?.length??0))
  throw new Error("Invalid canonical featured programme or title");
 const byId=new Map(available.map(p=>[p.personId,p]));
 const matchesPayoff=(a:readonly string[],b:readonly string[],
  payoffs:AiCardInput["reservedPayoffs"])=>
  (payoffs??[]).some(payoff=>{
   const exact=(side:readonly string[],reserved:readonly string[])=>
    side.length===reserved.length&&side.every(id=>reserved.includes(id));
   return exact(a,payoff.a)&&exact(b,payoff.b)||exact(a,payoff.b)&&exact(b,payoff.a);
  });
 const protectsPayoff=(a:readonly string[],b:readonly string[])=>matchesPayoff(a,b,input.reservedPayoffs);
 const priority=[...featured].filter(f=>
   byId.has(f.aId)&&byId.has(f.bId)&&
   !protectsPayoff([f.aId],[f.bId])&&
   byId.get(f.aId)!.bookingDivision===byId.get(f.bId)!.bookingDivision)
  .sort((a,b)=>
   Number(b.championshipContest==="UNIFICATION")-Number(a.championshipContest==="UNIFICATION")||
   (a.kind!=="PROGRAMME"?0:1)-(b.kind!=="PROGRAMME"?0:1)||
   b.heat-a.heat||a.aId.localeCompare(b.aId,"en"));
 const beat=input.creative?.kind==="MATCH"?input.creative:null;
 const lead=beat&&byId.get(beat.leadId);
 const cast=beat?new Set([...beat.programme.sideA,...beat.programme.sideB]):null;
 const opponent=lead&&(beat.opponentId?byId.get(beat.opponentId):
  [...available].filter(p=>p.bookingDivision===lead.bookingDivision&&!cast!.has(p.personId))
   .sort((a,b)=>singlesRepeat(lead.personId,a.personId)-singlesRepeat(lead.personId,b.personId)||
    Math.abs(push(lead)-push(a))-Math.abs(push(lead)-push(b))||best(a,b))[0]);
 const creativePair:NonNullable<AiCardInput["featuredPairs"]>[number]|null=beat&&lead&&opponent&&!beat.tagPartnerId&&
  lead.bookingDivision===opponent.bookingDivision&&
  !protectsPayoff([lead.personId],[opponent.personId])&&
  (beat.payoff||!priority[0])?
  {aId:lead.personId,bId:opponent.personId,kind:"PROGRAMME" as const,
   programmeId:beat.programme.programmeId,championshipId:beat.programme.championshipId??undefined,
   heat:0}:null;
 const reserve=creativePair??priority[0]??null;
 const protectedPairs=input.protectedProgrammePairs??(input.protectedProgrammePair?[input.protectedProgrammePair]:[]);
 const compatibleOpponents=(a:AiRosterCandidate,b:AiRosterCandidate)=>a.bookingDivision===b.bookingDivision&&
  !protectedPairs.some(pair=>pair.includes(a.personId)&&pair.includes(b.personId));
 const canMeet=(a:AiRosterCandidate,b:AiRosterCandidate)=>compatibleOpponents(a,b)&&
  !protectsPayoff([a.personId],[b.personId]);
 const canTeam=(a:string,b:string)=>!input.separatedTagPairs?.has(aiTagPairKey(a,b));
 const establishedTagCandidates:(readonly {
  teamId:string;aId:string;bId:string;a:AiRosterCandidate|undefined;
  b:AiRosterCandidate|undefined;provisional:boolean}[]) =
  (input.establishedTeams??[]).map(t=>{
   if(!t.teamId||!t.aId||!t.bId||t.aId===t.bId)
    throw new Error("Invalid established tag team");
   return {...t,a:byId.get(t.aId),b:byId.get(t.bId),provisional:false};
  }).filter(t=>t.a&&t.b&&t.a.bookingDivision===t.b.bookingDivision && canTeam(t.aId,t.bId) &&
   ![t.aId,t.bId].some(id=>id===reserve?.aId||id===reserve?.bId));
 const titleCandidates=(input.tagTitles??[]).filter(t=>{
  if(!t.championshipId||(t.holderTeamId!==null&&!t.holderTeamId)||!isStat(t.heat)||
    (t.bookingDivision!=null&&!["MEN","WOMEN"].includes(t.bookingDivision)))
   throw new Error("Invalid tag championship context");
  return true;
 }).sort((a,b)=>Number(b.championshipContest==="UNIFICATION")-
  Number(a.championshipContest==="UNIFICATION")||b.heat-a.heat||
  a.championshipId.localeCompare(b.championshipId,"en"));
 // A hot feud keeps its weekly headline. Only an inaugural TV title bout
 // or a major tag title match may ask an unestablished pair to team up.
 const hotProgramme=(input.featuredPairs??[]).some(f=>
  f.kind==="PROGRAMME"&&f.heat>=PROGRAMME_HEAT_BANDS.protectMainEvent);
 const inauguralWeek=((input.year-1)*52+input.week-1)%4===0&&!hotProgramme;
 const titleOpportunity=(input.eventType==="MAJOR"||inauguralWeek)&&
  titleCandidates.some(t=>input.eventType==="MAJOR"||t.holderTeamId===null);
 // Genesis can have real contracted wrestlers but ZERO established teams.
 // Without a booking-only partnership, all AI tag belts stay vacant forever.
 // These candidates are not saved as World teams. ONLY a certified winning
 // result may create an authentic team via settleCanonicalTagTitleContests.
 const namedMembers=new Set(establishedTagCandidates.flatMap(t=>[t.aId,t.bId]));
 const provisionalTagCandidates:(typeof establishedTagCandidates[number])[]=[];
 if(titleOpportunity&&!input.delegated){
  for(const division of ["MEN","WOMEN"] as const){
   const free=available.filter(p=>p.bookingDivision===division&&
    !namedMembers.has(p.personId)&&
    p.personId!==reserve?.aId&&p.personId!==reserve?.bId).sort(best);
   // Two pairs per division suffice for an inaugural title or a defense.
   // Keep their identities transient; no tag name or contract is invented.
   let pairs=0;
   while(pairs<2&&free.length>=2){
    const a=free.shift()!;
    const partner=free.findIndex(b=>canTeam(a.personId,b.personId));
    if(partner<0)continue;
    const b=free.splice(partner,1)[0]!;
    provisionalTagCandidates.push({
     teamId:"__draft_tag_"+division+"_"+pairs*2,aId:a.personId,bId:b.personId,
     a,b,provisional:true});
    pairs++;
   }
  }
 }
 // Established partnerships retain priority; the first successful
 // title-winning makeshift team is then persisted by canonical settlement.
 const tagCandidates=[...establishedTagCandidates,...provisionalTagCandidates]
  .sort((a,b)=>Number(a.provisional)-Number(b.provisional)||
   push(b.a!)+push(b.b!)-push(a.a!)-push(a.b!)||
   a.teamId.localeCompare(b.teamId,"en"));
  const eligibleTeams=(title:typeof titleCandidates[number])=>tagCandidates.filter(team=>
   (!title.bookingDivision||team.a!.bookingDivision===title.bookingDivision)&&
   !title.excludedPeople?.some(id=>id===team.aId||id===team.bId));
  type Team=typeof tagCandidates[number];
 const compatible=(first:Team,second:Team)=>first.teamId!==second.teamId&&
   !protectsPayoff([first.aId,first.bId],[second.aId,second.bId])&&
   [first.a!,first.b!].every(a=>[second.a!,second.b!].every(b=>a.personId!==b.personId&&compatibleOpponents(a,b)));
  const canAffordTag=(first:Team,second:Team)=>
   [first.a!,first.b!,second.a!,second.b!,...(reserve?[byId.get(reserve.aId)!,byId.get(reserve.bId)!]:[])]
    .reduce((cost,person)=>cost+(person.appearanceFee??0),0)<=(input.appearanceRoom??Infinity);
  const legalOpponent=(first:Team,second:Team)=>compatible(first,second)&&canAffordTag(first,second);
  const eligibleTagTitle=titleCandidates.find(t=>{
   if(t.championshipContest!=="UNIFICATION"&&input.eventType!=="MAJOR"&&
    (!inauguralWeek||t.holderTeamId!==null&&t.championshipContest!=="INTERIM"))return false;
   const teams=eligibleTeams(t);
   if(t.unificationOpponentTeamId&&!teams.some(x=>x.teamId===t.unificationOpponentTeamId))return false;
   if(input.delegated)return teams.some(first=>(!t.holderTeamId||first.teamId===t.holderTeamId)&&
    teams.some(second=>(!t.unificationOpponentTeamId||second.teamId===t.unificationOpponentTeamId)&&legalOpponent(first,second)));
   return t.holderTeamId?teams.some(x=>x.teamId===t.holderTeamId):teams.length>=2;
  });
  const qualifiedTeams=eligibleTagTitle?eligibleTeams(eligibleTagTitle):tagCandidates;
  const tagContenders=eligibleTagTitle?
   (["MEN","WOMEN"] as const).flatMap(division=>rankEarnedContenders({
    candidates:qualifiedTeams.map(t=>({id:t.teamId,name:t.teamId,
     format:"TAG" as const,division:t.a!.bookingDivision,
     momentum:(t.a!.momentum+t.b!.momentum)/2,
     popularity:(t.a!.popularity+t.b!.popularity)/2})),
    results:input.recentResults??[],
    currentWeekIndex:(input.year-1)*52+input.week-1,
    format:"TAG",division,
    championId:eligibleTagTitle.holderTeamId,limit:24
   })).filter(t=>t.wins>0):[];
  const teamForm=new Map(tagContenders.map(t=>[t.id,t.score]));
  // Named teams with verified winning form outrank an untested makeshift
  // duo. A newly created World falls back to the original stable ordering.
  const orderedTeams=[...qualifiedTeams].sort((a,b)=>{
   const aScore=teamForm.get(a.teamId),bScore=teamForm.get(b.teamId);
   return Number(bScore!==undefined)-Number(aScore!==undefined)||
    (bScore??0)-(aScore??0);
  });
  const teamByPair=new Map(orderedTeams.filter(team=>!team.provisional)
   .map(team=>[aiTagPairKey(team.aId,team.bId),team]));
  const premiumPair=input.premiumPayoffs?.flatMap(payoff=>{
   if(payoff.a.length!==2||payoff.b.length!==2)return [];
   let first=teamByPair.get(aiTagPairKey(payoff.a[0]!,payoff.a[1]!));
   let second=teamByPair.get(aiTagPairKey(payoff.b[0]!,payoff.b[1]!));
   const holder=eligibleTagTitle?.holderTeamId;
   const opponent=eligibleTagTitle?.unificationOpponentTeamId;
   if(holder&&second?.teamId===holder)[first,second]=[second,first];
   return first&&second&&(!holder||first.teamId===holder)&&(!opponent||second.teamId===opponent)&&
    legalOpponent(first,second)?[[first,second] as const]:[];
  })[0];
  const firstTeam=premiumPair?.[0]??(eligibleTagTitle?.holderTeamId?
   orderedTeams.find(t=>t.teamId===eligibleTagTitle.holderTeamId):
   input.delegated?orderedTeams.find(t=>orderedTeams.some(other=>legalOpponent(t,other))):orderedTeams[0]);
  const secondTeam=premiumPair?.[1]??(firstTeam?orderedTeams.find(t=>t.teamId!==firstTeam.teamId&&
  (!eligibleTagTitle?.unificationOpponentTeamId||t.teamId===eligibleTagTitle.unificationOpponentTeamId)&&
  t.a!.bookingDivision===firstTeam.a!.bookingDivision &&
  ![firstTeam.aId,firstTeam.bId].includes(t.aId)&&
  ![firstTeam.aId,firstTeam.bId].includes(t.bId)&&
  (!input.delegated||legalOpponent(firstTeam,t))):undefined);
 let rotatingTag:[typeof orderedTeams[number],typeof orderedTeams[number]]|null=null;
 if(!premiumPair&&!eligibleTagTitle&&firstTeam&&secondTeam&&input.certifiedLineups?.length){
  const ids=(team:typeof firstTeam)=>[team.aId,team.bId];
  const cost=(team:typeof firstTeam)=>(team.a!.appearanceFee??0)+(team.b!.appearanceFee??0);
  const score=(a:typeof firstTeam,b:typeof firstTeam)=>push(a.a!)+push(a.b!)+push(b.a!)+push(b.b!)-
   history.repeat([ids(a),ids(b)])*45-[...ids(a),...ids(b)].reduce((n,id)=>n+history.exposure(id)*3,0);
  let bestScore=score(firstTeam,secondTeam);
  for(const [i,a] of orderedTeams.entries())for(const b of orderedTeams.slice(i+1)){
   if(a.a!.bookingDivision!==b.a!.bookingDivision||ids(b).some(id=>ids(a).includes(id))||
    cost(a)+cost(b)>cost(firstTeam)+cost(secondTeam)||input.delegated&&!legalOpponent(a,b))continue;
   const value=score(a,b);
   if(value>bestScore){bestScore=value;rotatingTag=[a,b];}
  }
 }
 const ordinaryTag=firstTeam&&secondTeam&&
  (eligibleTagTitle||(!firstTeam.provisional&&!secondTeam.provisional))?
   {first:rotatingTag?.[0]??firstTeam,second:rotatingTag?.[1]??secondTeam,
    titleId:eligibleTagTitle?.championshipId??null,
    inaugural:eligibleTagTitle?.holderTeamId===null,championshipContest:eligibleTagTitle?.championshipContest}:null;
 const partner=beat?.tagPartnerId&&byId.get(beat.tagPartnerId);
 const eligibleTagOpponents=beat?.opposingTag?beat.opposingTag.flatMap(id=>{
  const wrestler=byId.get(id);
  return wrestler?[wrestler]:[];
 }):available;
 const candidateOpponents=lead&&partner&&lead.bookingDivision===partner.bookingDivision&&canTeam(lead.personId,partner.personId)&&
  ![reserve?.aId,reserve?.bId].some(id=>id===lead.personId||id===partner.personId)?
  eligibleTagOpponents.filter(p=>p.bookingDivision===lead.bookingDivision&&
   ![lead.personId,partner.personId,reserve?.aId,reserve?.bId].includes(p.personId)&&
   compatibleOpponents(lead,p)&&compatibleOpponents(partner,p)):[];
 const legalCreativeOpponents=(a:AiRosterCandidate,b:AiRosterCandidate)=>
  lead&&partner&&canTeam(a.personId,b.personId)&&
  !protectsPayoff([lead.personId,partner.personId],[a.personId,b.personId]);
 const firstOpponent=candidateOpponents.find((a,i)=>candidateOpponents.slice(i+1).some(b=>legalCreativeOpponents(a,b)));
 const secondOpponent=firstOpponent&&candidateOpponents.find(p=>p!==firstOpponent&&legalCreativeOpponents(firstOpponent,p));
 const otherTeam=firstOpponent&&secondOpponent?[firstOpponent,secondOpponent]:[];
 const creativeTag=lead&&partner&&otherTeam.length===2&&(!ordinaryTag?.titleId||beat?.payoff)?
  {first:{aId:lead.personId,bId:partner.personId},
   second:{aId:otherTeam[0]!.personId,bId:otherTeam[1]!.personId},titleId:null,inaugural:false,championshipContest:undefined}:null;
 const weekIndex=(input.year-1)*52+input.week-1;
 // Spread limited service dates across the weeks they still cover. Reserve
 // actual clearances unchanged; the budget only controls AI card depth.
 const dateCoverage=(p:AiRosterCandidate)=>p.remainingDates==null||p.contractExpires===undefined?1:
  Math.min(1,p.remainingDates/Math.max(1,Math.ceil((p.contractExpires-weekIndex+1)/(input.cadence??1))));
 const coverage=available.reduce((sum,p)=>sum+dateCoverage(p),0);
 // On a thin card, a forecast of three sustainable dates can support two
 // bouts this week. Later rounds see the reduced balances. Larger cards
 // keep the existing conservative depth bound.
 const appearanceBudget=input.programme&&coverage>=3&&coverage<4?4:
  Math.max(2,Math.floor(coverage/2)*2);
 const storyAngle=input.creative?.kind==="ANGLE"?bookAiProgrammeAngle(input.creative,byId,0):null;
 const sceneCast=new Set(storyAngle?.payload.participants.map(p=>p.personId));
 const fee=(p:AiRosterCandidate)=>sceneCast.has(p.personId)?0:p.appearanceFee??0;
 const sceneFees=[...sceneCast].reduce((sum,id)=>sum+(byId.get(id)?.appearanceFee??0),0);
 const room=(input.appearanceRoom??Infinity)-sceneFees;
 // Certified opportunities may inform discretionary bouts, never replace a title
 // defence or an authored programme payoff. No extra contracted dates.
 const incident=input.incident;
 const ia=incident?.personId?byId.get(incident.personId):undefined;
 const ib=incident?.partnerId?byId.get(incident.partnerId):undefined;
 const reserveCost=reserve?fee(byId.get(reserve.aId)!)+fee(byId.get(reserve.bId)!):0;
 const remainingRoom=room-reserveCost;
 const incidentPairEligible=!!(ia&&ib&&ia!==ib&&ia.bookingDivision===ib.bookingDivision&&
  ![reserve?.aId,reserve?.bId].some(id=>id===ia.personId||id===ib.personId));
 const otherIncidentTeam=incidentPairEligible&&ia&&ib&&
  (incident?.kind==="TAG_BREAKOUT"||incident?.kind==="TENSION")&&
  !creativeTag&&!ordinaryTag?.titleId&&canTeam(ia.personId,ib.personId)&&
  appearanceBudget>=(reserve?6:4)?
  available.filter(p=>p.bookingDivision===ia.bookingDivision&&
    ![ia.personId,ib.personId,reserve?.aId,reserve?.bId].includes(p.personId)):[];
 const incidentOpponents=otherIncidentTeam.flatMap((a,i)=>otherIncidentTeam.slice(i+1)
  .filter(b=>canTeam(a.personId,b.personId)&&
    fee(a)+fee(b)+fee(ia!)+fee(ib!)<=remainingRoom)
  .map(b=>[a,b] as const))[0];
 const incidentTag=ia&&ib&&incidentOpponents?{
  first:{aId:ia.personId,bId:ib.personId},
  second:{aId:incidentOpponents[0].personId,bId:incidentOpponents[1].personId},
  titleId:null,inaugural:false,championshipContest:undefined}:null;
 // A discretionary tag needs room for the show around it. Title bouts and
 // planned payoffs keep their existing priority when a card is disrupted.
 const tag=creativeTag??incidentTag??ordinaryTag;
 const discretionaryCast=tag?[tag.first.aId,tag.first.bId,tag.second.aId,tag.second.bId]:[];
 const tagFee=discretionaryCast.reduce((sum,id)=>sum+fee(byId.get(id)!),0);
 const undercardRoom=remainingRoom-tagFee;
 const tagSupport=tag&&(reserve||appearanceBudget>=6&&[men,women].some(division=>{
  const affordable=division.filter(p=>!discretionaryCast.includes(p.personId))
   .sort((a,b)=>fee(a)-fee(b)).slice(0,3);
  return affordable.some((a,i)=>affordable.slice(i+1).some(b=>canMeet(a,b)&&fee(a)+fee(b)<=undercardRoom));
 }));
 const tagChoice=tag&&tagFee<=remainingRoom&&
  (!input.programme||tag.titleId||creativeTag&&beat?.payoff||premiumPair||tagSupport)?tag:null;
 const tagIds=new Set(tagChoice?[tagChoice.first.aId,tagChoice.first.bId,
  tagChoice.second.aId,tagChoice.second.bId]:[]);
 // Keep recognisable headliners, but rotate credible undercard opportunities.
 // The old same top-ten selection excluded 18 of 28 eligible wrestlers forever.
 const recentAppearances=new Map<string,Set<number>>();
 for(const result of input.recentResults??[]){
  if(result.format!=="SINGLES"||result.weekIndex>=rotationWeek||result.weekIndex<rotationWeek-3)continue;
  const weeks=recentAppearances.get(result.id)??new Set<number>();
  weeks.add(result.weekIndex);recentAppearances.set(result.id,weeks);
 }
 const supporting=(p:AiRosterCandidate)=>p.roleExpectation==="ENHANCEMENT_TALENT"||
  p.roleExpectation==="DEVELOPMENTAL"||p.roleExpectation==="LOWER_CARD";
 const rotationScore=(p:AiRosterCandidate)=>{
  const draw=parseInt(hash(["ppw-ai-depth-v1",input.worldSeed,input.promotionId,
   input.year,input.week,p.personId]).slice(0,8),16)/0xffffffff;
  const exposure=input.certifiedLineups?history.exposure(p.personId):(recentAppearances.get(p.personId)?.size??0)*.58;
  const opportunityFromPriorWork=supporting(p)?Math.max(0,1-exposure/2)*
   (p.roleExpectation==="ENHANCEMENT_TALENT"?67:p.roleExpectation==="DEVELOPMENTAL"?53:28):0;
  return rank(p)+opportunity(p)+draw*85-exposure*21+opportunityFromPriorWork;
 };
 const nextDivision=(division:AiRosterCandidate[])=>{
  const leader=[...division].sort((a,b)=>rank(b)-rank(a)+(history.exposure(a.personId)-history.exposure(b.personId))*14||best(a,b))[0];
  if(!leader)return [];
  const other=division.filter(p=>p.personId!==leader.personId)
   .sort((a,b)=>
    (singlesRepeat(leader.personId,a.personId)-singlesRepeat(leader.personId,b.personId))*44+
    rotationScore(b)-rotationScore(a)||best(a,b))[0];
  return other?[leader,other]:[leader];
 };
 // The original event capacities were 8/10/12/14/16, plus two for
 // major events. Match depth also responds to the actual programme window.
 const featuredCast=(reserve?2:0)+(tagChoice?4:0);
 const tierCast=input.tier?{LOCAL:8,INDEPENDENT:10,RISING:12,NATIONAL:14,GLOBAL:16}[input.tier]+
  (input.programme?.format==="PPV"?2:0):tagChoice?.titleId?12:10;
 const runtimeCast=input.programme?Math.max(featuredCast,
  2*Math.ceil(input.programme.targetMinutes/16)+(tagChoice?2:0)):tierCast;
 const maxCast=Math.min(Math.max(appearanceBudget,featuredCast),tierCast,runtimeCast);
 const chosen:AiRosterCandidate[]=[];
 if(reserve)chosen.push(byId.get(reserve.aId)!,byId.get(reserve.bId)!);
 if(tagChoice)for(const id of tagIds)chosen.push(byId.get(id)!);
 let castCost=chosen.reduce((sum,p)=>sum+fee(p),0);
 const mentoringPair=ia&&ib&&incidentPairEligible&&
  (incident?.kind==="MENTOR"||incident?.kind==="VETERAN_OFFER")&&
  !tagIds.has(ia.personId)&&!tagIds.has(ib.personId)&&
  canMeet(ia,ib)&&
  chosen.length<=maxCast-2&&castCost+fee(ia)+fee(ib)<=room?[ia,ib] as const:null;
 if(mentoringPair){chosen.push(...mentoringPair);castCost+=fee(ia!)+fee(ib!);}

 if(room===Infinity&&men.length>=2&&women.length>=2&&available.length>=4){
  for(const p of [...nextDivision(men),...nextDivision(women)]){
   if(chosen.length<maxCast&&!chosen.some(x=>x.personId===p.personId))chosen.push(p);
  }
 }
 // A developmental appearance needs a legal opponent. Fill remaining
 // undercard slots in division-matched pairs, not odd single inclusions.
 const rotationOrder=[...available].sort((a,b)=>
  rotationScore(b)-rotationScore(a)+(dateCoverage(b)-dateCoverage(a))*45||best(a,b));
 const reservePair=(p:AiRosterCandidate)=>{
  if(chosen.length>maxCast-2||chosen.some(x=>x.personId===p.personId))return false;
  const opponents=rotationOrder.filter(x=>x.personId!==p.personId&&canMeet(p,x)&&
   !chosen.some(c=>c.personId===x.personId)&&castCost+fee(p)+fee(x)<=room);
  const opponent=supporting(p)?opponents.find(x=>!supporting(x)&&
   x.matchCraft>=Math.max(46,p.matchCraft-12)&&singlesRepeat(p.personId,x.personId)<1)??opponents[0]:opponents[0];
  if(!opponent)return false;
  castCost+=fee(p)+fee(opponent);
  chosen.push(p,opponent);
  return true;
 };
 for(const id of input.promisedPeople??[]){const person=byId.get(id);if(person)reservePair(person);}
 if(ia&&(incident?.kind==="CHANT"||incident?.kind==="MIC_BREAKOUT"||incident?.kind==="HEEL_BUZZ"||incident?.kind==="MEDIA_APPEARANCE"))
  reservePair(ia);
 if(room!==Infinity&&!chosen.length&&!rotationOrder.some(p=>reservePair(p))){
  // Honor the scheduled show with the lowest-cost legal pair when even
  // two appearances exceed the margin. Featured bouts were reserved above.
  const pairs=[men,women].flatMap(division=>{
   const pair=[...division].sort((a,b)=>fee(a)-fee(b)||best(a,b)).slice(0,2);
   return pair.length===2?[pair]:[];
  }).sort((a,b)=>fee(a[0]!)+fee(a[1]!)-fee(b[0]!)-fee(b[1]!));
  if(pairs[0]){
   chosen.push(...pairs[0]);
   castCost=pairs[0].reduce((sum,p)=>sum+fee(p),0);
  }
 }
 if(room===Infinity&&input.strategy?.focus==="BUILD_STARS"){
  const developing=available.filter(p=>p.popularity<60&&p.momentum>=45&&
   p.matchCraft>=40&&!chosen.some(x=>x.personId===p.personId))
   .sort(best)[0];
  if(developing)reservePair(developing);
 }
 for(const p of rotationOrder){
  if(chosen.length>maxCast-2)break;
  reservePair(p);
 }
 // Leave any odd casting slot empty rather than duplicate a wrestler
 // or cross booking divisions. A tag card can use up to twelve performers.
 const pool=[...chosen].sort((a,b)=>
  rank(b)+opportunity(b)-rank(a)-opportunity(a)||
  a.personId.localeCompare(b.personId,"en"));
 const teammates=new Set((input.establishedPartners??[]).map(x=>{
  if(!x.aId||!x.bId||x.aId===x.bId)
   throw new Error("Invalid established tag identity");
  return key(x.aId,x.bId);
 }));
 const cards:Array<[AiRosterCandidate,AiRosterCandidate]>=[];
 const singlesLimit=Math.floor((maxCast-tagIds.size)/2);
 if(tagChoice)for(const id of tagIds){
  const idx=pool.findIndex(p=>p.personId===id);
  if(idx<0)throw new Error("AI tag team was not reserved");
  pool.splice(idx,1);
 }
 if(reserve){
  const a=pool.find(p=>p.personId===reserve.aId)!;
  const b=pool.find(p=>p.personId===reserve.bId)!;
  pool.splice(pool.indexOf(a),1);pool.splice(pool.indexOf(b),1);
  cards.push([a,b]);
 }
 if(mentoringPair){
  const [a,b]=mentoringPair;
  pool.splice(pool.indexOf(a),1);pool.splice(pool.indexOf(b),1);
  cards.push([a,b]);
 }
 while(pool.length>=2&&cards.length<singlesLimit){
  const head=pool.shift()!;
  const sameDivision=pool.filter(p=>p.bookingDivision===head.bookingDivision);
  const candidates=sameDivision.filter(p=>canMeet(head,p));
  if(!candidates.length&&!cards.length&&!tagChoice&&pool.length===1)
   candidates.push(...sameDivision.filter(p=>!protectsPayoff([head.personId],[p.personId])));
  if(!candidates.length)continue;
  candidates.sort((a,b)=>{
   const ar=singlesRepeat(head.personId,a.personId);
   const br=singlesRepeat(head.personId,b.personId);
   const at=teammates.has(key(head.personId,a.personId))?1:0;
   const bt=teammates.has(key(head.personId,b.personId))?1:0;
   const fit=(opponent:AiRosterCandidate)=>supporting(head)!==supporting(opponent)&&
    Math.min(head.matchCraft,opponent.matchCraft)>=48?9:0;
   return at-bt||(ar-br)*30+Math.abs(push(head)-push(a))-Math.abs(push(head)-push(b))+fit(b)-fit(a)||
    rank(b)-rank(a)||a.personId.localeCompare(b.personId,"en");
  });
  const opponent=candidates[0]!;
  pool.splice(pool.findIndex(p=>p.personId===opponent.personId),1);
  cards.push([head,opponent]);
 }
 // Holding rivals apart can strand a pair in the selected undercard.
 // Fill any opening with eligible alternatives within the original cast
 // limit, preserving the rest of the card and the premium attraction.
 if(protectedPairs.length&&cards.length<singlesLimit){
  const committed=new Set([...tagIds,...cards.flatMap(pair=>pair.map(p=>p.personId))]);
  const alternatives=rotationOrder.filter(p=>!committed.has(p.personId));
  while(alternatives.length>=2&&cards.length<singlesLimit){
   const head=alternatives.shift()!;
   const opponent=alternatives.findIndex(p=>canMeet(head,p));
   if(opponent>=0){
    const other=alternatives.splice(opponent,1)[0]!;
    const committedCost=[...committed].reduce((sum,id)=>sum+fee(byId.get(id)!),0);
    if(committedCost+fee(head)+fee(other)<=room||!cards.length&&!tagChoice){
     cards.push([head,other]);
     committed.add(head.personId);
     committed.add(other.personId);
    }
   }
  }
 }
 if(input.programme&&room!==Infinity&&cards.length===1&&!reserve&&!tagChoice&&!mentoringPair&&singlesLimit>=2){
  // A ranked headliner can absorb the whole fee budget. Test the least
  // expensive casts of two legal bouts before accepting a one-match show.
  // Four candidates per division cover both pairs, including when the two
  // protected rivals must wrestle separate opponents.
  const cheapest=(division:AiRosterCandidate[])=>[...division]
   .sort((a,b)=>fee(a)-fee(b)||best(a,b)).slice(0,4);
  const affordable=[...cheapest(men),...cheapest(women)];
  const pairs=affordable.flatMap((a,i)=>affordable.slice(i+1).filter(b=>canMeet(a,b))
   .map(b=>({a,b,fee:fee(a)+fee(b)}))).sort((a,b)=>a.fee-b.fee);
  for(const first of pairs){
   const second=pairs.find(pair=>pair.a!==first.a&&pair.a!==first.b&&pair.b!==first.a&&pair.b!==first.b);
   if(!second||first.fee+second.fee>room)continue;
   cards.splice(0,1,[first.a,first.b],[second.a,second.b]);
   break;
  }
 }
 if(!cards.length&&!tagChoice)return {status:"UNFILLED",reason:"NO_ELIGIBLE_PAIR"};
 // Strongest star power closes, by the exact archived booking push score.
 cards.sort((a,b)=>(push(a[0])+push(a[1]))/2-
  (push(b[0])+push(b[1]))/2||
  key(a[0].personId,a[1].personId).localeCompare(
   key(b[0].personId,b[1].personId),"en"));
 if(reserve){
  const idx=cards.findIndex(pair=>pair.some(p=>p.personId===reserve.aId)&&
   pair.some(p=>p.personId===reserve.bId));
  if(idx<0)throw new Error("Featured booking was displaced");
  // The title match or established hot programme closes in this small
  // simulation slice, not as a hidden random undercard bout.
  cards.push(cards.splice(idx,1)[0]!);
 }
 const cardEntries:Array<{people:AiRosterCandidate[];tag:boolean}> =
   cards.map(([a,b])=>({people:[a,b],tag:false}));
 if(tagChoice)cardEntries.push({people:[
  byId.get(tagChoice.first.aId)!,byId.get(tagChoice.first.bId)!,
  byId.get(tagChoice.second.aId)!,byId.get(tagChoice.second.bId)!],tag:true});
 cardEntries.sort((a,b)=>
  a.people.reduce((sum,p)=>sum+push(p),0)/a.people.length-
  b.people.reduce((sum,p)=>sum+push(p),0)/b.people.length||
  a.people.map(x=>x.personId).join(":").localeCompare(
   b.people.map(x=>x.personId).join(":"),"en"));
 // On ordinary AI cards without canonical title or rivalry obligations,
 // stop running the exact same strongest pair as the headliner forever.
 // Rotate between a few credible top-card matches using only this week's
 // World-seeded draw and the already loaded bounded recent-pair history.
 // This adds no queries and never changes authored winners or human cards.
 if(!reserve&&!tagChoice?.titleId&&cardEntries.length>1){
  const avg=(c:typeof cardEntries[number])=>
   c.people.reduce((sum,p)=>sum+push(p),0)/c.people.length;
  const best=Math.max(...cardEntries.map(avg));
  const scored=cardEntries.map((c,i)=>{
   const sides=lineup(c.people,c.tag);
   const headKey=aiLineupKey(sides);
   const noise=parseInt(hash(["ppw-ai-headliner-v2",input.worldSeed,
    input.worldId,input.promotionId,input.year,input.week,headKey]).slice(0,4),16)/65535;
   return {index:i,quality:avg(c),repeat:c.tag?history.repeat(sides):singlesRepeat(c.people[0]!.personId,c.people[1]!.personId),noise};
  }).filter(c=>best-c.quality<=12)
   .sort((a,b)=>(b.quality-b.repeat*8+b.noise*9)-
    (a.quality-a.repeat*8+a.noise*9)||a.index-b.index);
  const selection=scored[0]?.index;
  if(selection!==undefined)cardEntries.push(cardEntries.splice(selection,1)[0]!);
 }
 // The most important canonical title gets the main event. An existing
 // singles rivalry still closes when no title defense takes priority.
 if(reserve){
  const idx=cardEntries.findIndex(c=>!c.tag&&
   c.people.some(p=>p.personId===reserve.aId)&&
   c.people.some(p=>p.personId===reserve.bId));
  if(idx<0)throw new Error("AI singles feature displaced");
  if(reserve.kind!=="PROGRAMME"||!tagChoice?.titleId||beat?.payoff&&creativePair===reserve)
   cardEntries.push(cardEntries.splice(idx,1)[0]!);
 }
 if((creativeTag&&beat?.payoff)||(tagChoice?.titleId&&(!reserve||reserve.kind==="PROGRAMME"&&!(creativePair===reserve&&beat?.payoff)))){
  const idx=cardEntries.findIndex(c=>c.tag);
  cardEntries.push(cardEntries.splice(idx,1)[0]!);
 }
 const matches:AiCardMatch[]=cardEntries.map((entry,i)=>{
  const [a,b]=entry.people as [AiRosterCandidate,AiRosterCandidate];
  const order=i+1,main=i===cardEntries.length-1;
  const intent=style(input,order,main);
  const finalRng=new DeterministicRng(deterministicSeedFromText(
   `${input.worldSeed}:${input.showId}:finish:${order}`));
  const winnerRng=new DeterministicRng(deterministicSeedFromText(
   `${input.worldSeed}:${input.showId}:winner:${order}`));
  // Only AI undercard results may favour a credible rising worker.
  // Main-event title and programme bookings keep their existing authority.
  const development=(p:AiRosterCandidate)=>input.strategy?.focus==="BUILD_STARS"&&
   !main&&p.popularity<60&&p.momentum>=45&&p.matchCraft>=40?13:0;
  const fav=push(a)+development(a)+winnerRng.float(-7,7)>=
   push(b)+development(b)+winnerRng.float(-7,7)?a:b;
  if(entry.tag){
   const [t1a,t1b,t2a,t2b]=entry.people;
   const scoreA=push(t1a!)+push(t1b!)+winnerRng.float(-7,7);
   const scoreB=push(t2a!)+push(t2b!)+winnerRng.float(-7,7);
   const winnerSide=(creativeTag&&beat?.payoff)||scoreA>=scoreB?"A" as const:"B" as const;
   const grouped=[{sideId:"A" as const,participants:[t1a!,t1b!].map(p=>({
     personId:p.personId,contractId:p.contractId}))},
    {sideId:"B" as const,participants:[t2a!,t2b!].map(p=>({
     personId:p.personId,contractId:p.contractId}))}];
   const tagIntent=creativeTag&&beat?.intent?beat.intent:intent;
   return {matchType:"TAG",family:"TEAMS",sides:grouped,
    participants:grouped.flatMap(side=>side.participants),
    scriptedWinnerSide:winnerSide,
    scriptedWinner:winnerSide==="A"?t1a!.personId:t2a!.personId,
    bookingDivision:t1a!.bookingDivision,intent:tagIntent,
    plannedFinish:tagChoice?.inaugural||tagChoice?.championshipContest==="UNIFICATION"||creativeTag&&beat?.payoff?"CLEAN_PIN":finish(tagIntent,finalRng.next()),
    plannedLengthMinutes:plannedLength(tagIntent,main),mainEvent:main,
    ...(tagChoice?.titleId?{championshipId:tagChoice.titleId,championshipContest:tagChoice.championshipContest}:{}),
    ...(creativeTag&&beat?{programmeId:beat.programme.programmeId,creativePayoff:beat.payoff}:{})};
  }
  const creative=creativePair&&beat&&[a.personId,b.personId].includes(creativePair.aId)&&
   [a.personId,b.personId].includes(creativePair.bId)?beat:null;
  const creativeIntent=creative?.intent??(creative?.protected?"PROTECTIVE":intent);
  if(creative)return {
   participants:[a,b].map(p=>({personId:p.personId,contractId:p.contractId})),
   scriptedWinner:creative.winnerId,bookingDivision:a.bookingDivision,
   intent:creativeIntent,
   plannedFinish:creative.protected?"PROTECTED_FINISH":creative.payoff?
    (input.strategy?.identity==="WORKRATE"?"SUBMISSION":"CLEAN_PIN"):finish(creativeIntent,finalRng.next()),
   plannedLengthMinutes:plannedLength(creativeIntent,main),mainEvent:main,
   ...(creative.protected&&!creative.support&&!creative.payoff?{storyIntent:"KEEP_GOING" as const}:{}),
   ...(creative.support?{supportingProgrammeId:creative.programme.programmeId}:
    {programmeId:creative.programme.programmeId}),
   ...(creative.payoff?{creativePayoff:creative.payoff}:{}),
   ...(creative.payoff==="TITLE_SHOWDOWN"&&creative.programme.championshipId?
    {championshipId:creative.programme.championshipId}:{}),
  };
  return {
   participants:[{personId:a.personId,contractId:a.contractId},
    {personId:b.personId,contractId:b.contractId}],
   scriptedWinner:fav.personId,bookingDivision:a.bookingDivision,
    intent,plannedFinish:(reserve?.kind==="VACANT_SINGLES_TITLE"||reserve?.championshipContest==="UNIFICATION")&&
      [a.personId,b.personId].includes(reserve.aId)&&
      [a.personId,b.personId].includes(reserve.bId)?"CLEAN_PIN":
      finish(intent,finalRng.next()),
   plannedLengthMinutes:plannedLength(intent,main),mainEvent:main,
   ...(reserve&&[a.personId,b.personId].includes(reserve.aId)&&
     [a.personId,b.personId].includes(reserve.bId)&&reserve.kind==="PROGRAMME"?
     {programmeId:reserve.programmeId}:{}),
   ...(reserve&&[a.personId,b.personId].includes(reserve.aId)&&
     [a.personId,b.personId].includes(reserve.bId)&&reserve.kind!=="PROGRAMME"?
     {championshipId:reserve.championshipId,championshipContest:reserve.championshipContest}:{}),
  };
 });
 stageAttraction(input,matches,available,sceneCast,room);
 const premium=input.programme?.format==="PPV";
 const identity=input.strategy?.identity;
 // Only an earned singles payoff can change the win condition. Leave
 // protected finishes, championship rules and short-handed cards alone.
 const payoff=matches.find(m=>m.creativePayoff&&!m.championshipId&&m.participants.length===2&&
  m.plannedFinish!=="PROTECTED_FINISH"&&m.participants.every(p=>{
   const wrestler=byId.get(p.personId)!;
   return wrestler.matchCraft>=60&&(wrestler.fatigue??0)<45&&(wrestler.safety??0)>=60;
  }));
 // A protected first meeting promises a decisive rematch on the original
 // terms. Preserve its planned pin or submission even after intervening angles.
 if(premium&&payoff&&beat?.programme.lastFinish!=="PROTECTED_FINISH"&&!input.strategy?.cautious){
  if(identity==="WORKRATE"){
   if(!beat?.intent)payoff.intent="TECHNICAL";
   payoff.stipulation="SUBMISSION";payoff.plannedFinish="SUBMISSION";
  }else if(payoff.plannedLengthMinutes>=20){
   payoff.stipulation="TWO_OUT_OF_THREE";payoff.plannedFinish="SECOND_FALL";
  }
 }
 // MPR12.1: a player's Head Booker varies the card shape week to week: one
 // week in three it books a tag match from two plain undercard singles bouts,
 // another a triple threat. When the cast is already full it reuses booked
 // talent (a triple threat drops one undercard worker), so it never adds cast
 // or fees beyond the existing limits. AI promotions never set variety.
 const varietyRoll=input.variety&&!input.attraction&&!input.strategy?.cautious?
  deterministicSeedFromText(`${input.worldSeed}:${input.promotionId}:${input.year}:${input.week}:variety`)%3:0;
 const plainUndercard=(m:AiCardMatch)=>!m.mainEvent&&m.participants.length===2&&(m.matchType??"SINGLES")==="SINGLES"&&
  !m.programmeId&&!m.championshipId&&!m.supportingProgrammeId&&!m.creativePayoff;
 const varietyMode=varietyRoll===0?null:varietyRoll===1&&!matches.some(m=>m.matchType==="TAG")?"TAG" as const:"TRIPLE" as const;
 const varietyWeek=varietyMode==="TRIPLE";
 const castFull=input.delegated&&new Set(matches.flatMap(m=>m.participants.map(p=>p.personId))).size>=
  Math.min(Math.floor(coverage),tierCast,runtimeCast);
 if(varietyMode&&(varietyMode==="TAG"||castFull)&&matches.length>=4){
  const plain=matches.filter(plainUndercard);
  const people=(m:AiCardMatch)=>m.participants.map(p=>byId.get(p.personId)!);
  const pairs=plain.flatMap((first,i)=>plain.slice(i+1).map(second=>[first,second] as const))
   .filter(([first,second])=>first.bookingDivision===second.bookingDivision);
  if(varietyMode==="TAG"){
   const pair=pairs.find(([first,second])=>{
    const [a1,b1]=people(first),[a2,b2]=people(second);
    return [a1,a2].every(x=>[b1,b2].every(y=>canMeet(x!,y!)))&&canTeam(a1!.personId,a2!.personId)&&canTeam(b1!.personId,b2!.personId);
   });
   if(pair){
    const [first,second]=pair;
    const sides=[{sideId:"A" as const,participants:[first.participants[0]!,second.participants[0]!]},
     {sideId:"B" as const,participants:[first.participants[1]!,second.participants[1]!]}];
    const winnerSide=first.scriptedWinner===first.participants[0]!.personId?"A" as const:"B" as const;
    matches[matches.indexOf(first)]={...first,matchType:"TAG",family:"TEAMS",sides,
     participants:sides.flatMap(side=>side.participants),scriptedWinnerSide:winnerSide,
     scriptedWinner:sides.find(side=>side.sideId===winnerSide)!.participants[0]!.personId,
     plannedFinish:"CLEAN_PIN",plannedLengthMinutes:Math.max(first.plannedLengthMinutes,second.plannedLengthMinutes)+3};
    matches.splice(matches.indexOf(second),1);
   }
  }else{
   const pick=pairs.flatMap(([first,second])=>[...people(second)].sort((a,b)=>b.popularity-a.popularity||
    a.personId.localeCompare(b.personId,"en")).filter(third=>(third.fatigue??0)<55&&
    people(first).every(other=>canMeet(third,other))).slice(0,1).map(third=>({first,second,third})))[0];
   if(pick){
    const {first,second,third}=pick;
    const participants=[...first.participants,second.participants.find(p=>p.personId===third.personId)!];
    const ids=["A","B","C"] as const;
    matches[matches.indexOf(first)]={...first,matchType:"MULTI_PERSON",family:"INDIVIDUAL",participants,plannedFinish:"CLEAN_PIN",
     sides:participants.map((person,index)=>({sideId:ids[index]!,participants:[person]})),
     scriptedWinnerSide:first.scriptedWinner===participants[0]!.personId?"A":"B",
     plannedLengthMinutes:Math.max(first.plannedLengthMinutes,second.plannedLengthMinutes)+2};
    matches.splice(matches.indexOf(second),1);
   }
  }
 }
 const angle=storyAngle?{...storyAngle,payload:{
  ...storyAngle.payload,position:Math.max(1,matches.length-1),
 }}:null;
 if(input.allowMultiWay&&!input.attraction&&!input.strategy?.cautious&&matches.length>=(input.delegated?2:3)&&
  !(input.variety&&matches.some(match=>match.matchType==="MULTI_PERSON"))){
  const opener=matches.find(m=>!m.mainEvent&&m.participants.length===2&&
   !m.programmeId&&!m.championshipId&&!m.supportingProgrammeId&&
   (singlesRepeat(m.participants[0]!.personId,m.participants[1]!.personId)>0||
    premium&&(identity==="SPECTACLE"||m.intent==="SHOWCASE")||
    varietyWeek));
  if(opener){
   const used=new Set([...matches.flatMap(m=>m.participants),...(angle?.payload.participants??[])].map(p=>p.personId));
   const spent=[...used].reduce((sum,id)=>sum+fee(byId.get(id)!),0);
   const sides=opener.participants.map(p=>[p.personId]);
   const canAdd=!input.delegated||used.size+1<=Math.min(Math.floor(coverage),tierCast,runtimeCast);
   const third=canAdd?rotationOrder.filter(p=>!used.has(p.personId)&&p.bookingDivision===opener.bookingDivision&&
    (p.fatigue??0)<55&&spent+fee(p)<=room&&
    opener.participants.every(other=>canMeet(p,byId.get(other.personId)!))).sort((a,b)=>history.repeat([...sides,[a.personId]])-
     history.repeat([...sides,[b.personId]]))[0]:undefined;
   if(third){
    const participants=[...opener.participants,{personId:third.personId,contractId:third.contractId}];
    const ids=["A","B","C"] as const;
    matches[matches.indexOf(opener)]={...opener,matchType:"MULTI_PERSON",family:"INDIVIDUAL",participants,plannedFinish:"CLEAN_PIN",
     sides:participants.map((person,index)=>({sideId:ids[index]!,participants:[person]})),
     scriptedWinnerSide:opener.scriptedWinner===participants[0]!.personId?"A":"B"};
   }
  }
 }
 const booked=matches.flatMap(m=>m.participants);
 const mic=incident?.kind==="CHANT"||incident?.kind==="MIC_BREAKOUT"||incident?.kind==="HEEL_BUZZ"||incident?.kind==="MEDIA_APPEARANCE";
 const sponsor=incident?.kind==="SPONSOR_OFFER"||incident?.kind==="SPONSOR_CONFLICT";
 // Follow-up only uses existing cast; a canonical story angle takes priority.
 const actor=!angle?(mic?booked.find(p=>p.personId===incident?.personId):
  sponsor?[...booked].sort((a,b)=>byId.get(b.personId)!.presentation-byId.get(a.personId)!.presentation||
   a.personId.localeCompare(b.personId,"en"))[0]:undefined):undefined;
 const incidentPromo=actor?buildBookedSegmentPayload({
  slotId:"ai-curveball-promo",position:Math.max(0,matches.length-1),kind:incident?.kind==="MEDIA_APPEARANCE"?"INTERVIEW":"PROMO",
  actorIds:[actor.personId],targetIds:[],outcome:"HAPPENS",durationMinutes:3},[actor]):undefined;
 return {status:"READY",schedule,matches,...(angle?{angle}:{}),...(incidentPromo?{incidentPromo}:{})};
}

/** Give selected bouts context using their existing cast. The same wrestler
 * can speak and wrestle on one date, but only takes one bout and one fee. */
export function programmeAiCard(input:{
 programme:ShowProgramme;matches:readonly AiCardMatch[];
 primary?:BookedSegmentPayload;secondary?:BookedSegmentPayload;roster:readonly AiRosterCandidate[];
}):BookedSegmentPayload[]{
 const {programme,matches,primary,secondary,roster}=input;
 const cast=new Map(roster.map(person=>[person.personId,person]));
 const featured=matches.at(-1);
 if(!featured)return [];
 let minutes=matches.reduce((sum,match)=>sum+match.plannedLengthMinutes,(primary?.durationMinutes??0)+(secondary?.durationMinutes??0));
 const supporting=matches.find(match=>match!==featured&&(match.championshipId||match.programmeId))??
  matches.find(match=>match!==featured&&match.matchType==="TAG")??(matches.length>1?matches[0]:null);
 const third=matches.find(match=>match!==featured&&match!==supporting);
 const topics=[
  {match:featured,kind:featured.programmeId&&programme.format==="PPV"?"CONFRONTATION" as const:
    featured.championshipId?"CHALLENGE" as const:featured.intent==="SHOWCASE"||
    primary?.kind==="INTERVIEW"?"PROMO" as const:"INTERVIEW" as const,position:matches.length-1,minutes:6},
  ...(supporting?[{match:supporting,kind:"PROMO" as const,position:matches.indexOf(supporting),minutes:5}]:[]),
  ...(third?[{match:third,kind:"CHALLENGE" as const,position:matches.indexOf(third),minutes:4}]:[]),
 ];
 const topicsUsed=new Set([...(primary?.participants??[]),...(secondary?.participants??[])].map(p=>p.personId));
 const scenes:BookedSegmentPayload[]=[];
 for(const [index,topic] of topics.entries()){
  const needsContext=programme.format==="TV"&&programme.targetMinutes>=85&&!primary&&!scenes.length;
  if(minutes>=programme.targetMinutes&&!needsContext||index===2&&programme.targetMinutes<85)break;
  // The interview is anchored to the main event and the other voice to
  // the selected undercard attraction. Do not repeat the same speaker.
  const actors=topic.match.participants.filter(person=>!topicsUsed.has(person.personId))
   .sort((a,b)=>(cast.get(b.personId)?.presentation??0)-(cast.get(a.personId)?.presentation??0));
  const actor=actors[0];
  const target=topic.match.participants.find(person=>person.personId!==actor?.personId&&
   (topic.kind!=="CONFRONTATION"||!topicsUsed.has(person.personId)));
  const contentLimit=programme.slotMinutes===null?programme.limitMinutes??Infinity:programme.slotMinutes-4;
  if(!actor||!target||minutes+topic.minutes>contentLimit)continue;
  if((cast.get(actor.personId)?.presentation??0)<48)continue;
  scenes.push(buildBookedSegmentPayload({
   slotId:"ai-card-context-"+index,position:topic.position,kind:topic.kind,
   actorIds:[actor.personId],targetIds:[target.personId],targetPresence:topic.kind==="CONFRONTATION"?undefined:"MENTIONED",
   outcome:"HAPPENS",durationMinutes:topic.minutes,
  },[actor,target]));
  topicsUsed.add(actor.personId);
  minutes+=topic.minutes;
 }
 return scenes;
}


export function fitAiTelevisionSlot(matches:readonly AiCardMatch[],programme:ShowProgramme,
 primary?:BookedSegmentPayload):AiCardMatch[]{
 if(programme.slotMinutes===null)return [...matches];
 let excess=matches.reduce((sum,match)=>sum+match.plannedLengthMinutes,primary?.durationMinutes??0)-
  (programme.slotMinutes-4);
 return matches.map(match=>{
  if(excess<=0||match.mainEvent||match.championshipId||match.programmeId||match.supportingProgrammeId)return match;
  const reducible=Math.max(0,match.plannedLengthMinutes-(match.intent==="TECHNICAL"?12:8));
  const reduction=Math.min(excess,reducible);
  excess-=reduction;
  return {...match,plannedLengthMinutes:match.plannedLengthMinutes-reduction};
 });
}

/** Real contenders only. Reigns are awarded by certified show settlement. */
export function inauguralPair(roster:readonly AiRosterCandidate[],division:"MEN"|"WOMEN"|null){
 const strength=(p:AiRosterCandidate)=>p.popularity+p.momentum+p.recognition;
 const eligible=[...roster].filter(p=>!division||p.bookingDivision===division)
  .sort((a,b)=>strength(b)-strength(a)||a.personId.localeCompare(b.personId,"en"));
 const first=eligible.find(p=>eligible.some(q=>q.personId!==p.personId&&q.bookingDivision===p.bookingDivision));
 const second=first&&eligible.find(p=>p.personId!==first.personId&&p.bookingDivision===first.bookingDivision);
 return first&&second?{aId:first.personId,bId:second.personId}:null;
}
