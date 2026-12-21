import {readMatchStoryIntent,type MatchStoryIntent} from "./match-story-intent.js";
import {readContenderStakes,readStoryTerms,type ContenderStakes,type StoryClause} from "./story-commitment.js";
import {readMatchStakes,type MatchStakes} from "./match-stakes.js";
import {readInterimContestKind,type InterimContestKind} from "./interim-championship.js";
import {readMatchPsychology,type MatchPsychology} from "./booking-psychology.js";
import {isTournamentBlockBout,isTournamentFixtureNo,TOURNAMENT_FORMATS,type TournamentBoutNo,type TournamentFormat} from "./tournament-bracket.js";
/** Canonical player-authored match booking. Scoring and UI share this
 * normalizer; never trust arbitrary browser fields as World match evidence.
 */
import {readCanonicalMatchLayout,requireSupportedScoringLayout,
 type MatchSideId} from "./match-sides.js";
import {isBookableMatchFinish,isNoWinnerMatchFinish} from "../simulation/legacy/match-finishes.js";
import {normalizeMatchStyle} from "../simulation/legacy/match-style.js";
import {isMatchIntent,type MatchIntent} from "../simulation/legacy/types.js";
import {readBookedInterference} from "../simulation/legacy/match-interference.js";
import {readMatchStipulation,permittedStipulationFinishes,
 defaultStipulationFinish,stipulationAllowsRunIn,stipulationMinimumMinutes,type MatchStipulation} from "./match-stipulations.js";

/** Strictly bounded, booker-directed finish props. Existing match JSON stores
 * presentation choices; the original scoring and contract rules still decide. */
export const FINISH_PROPS=[
 {value:"STEEL_CHAIR",label:"Steel chair"},
 {value:"BRASS_KNUCKLES",label:"Brass knuckles"},
 {value:"CHAMPIONSHIP_BELT",label:"Championship belt"},
 {value:"KENDO_STICK",label:"Kendo stick"},
 {value:"STEEL_CHAIN",label:"Steel chain"},
 {value:"RING_BELL",label:"Ring bell"},
 {value:"SCREWDRIVER",label:"Screwdriver"}
] as const;
export type FinishProp=(typeof FINISH_PROPS)[number]["value"];
export const REFEREE_SPOTS=[
 {value:"DISTRACTED",label:"Referee distracted"},
 {value:"REF_BUMP",label:"Referee knocked down"}
] as const;
export type RefereeSpot=(typeof REFEREE_SPOTS)[number]["value"];
export const finishPropLabel=(value:FinishProp)=>
 FINISH_PROPS.find(x=>x.value===value)!.label.toLowerCase();
const validProps=new Set<string>(FINISH_PROPS.map(x=>x.value));
const validRefSpots=new Set<string>(REFEREE_SPOTS.map(x=>x.value));

const multiFinishes=new Set(["CLEAN_PIN","FLASH_PIN","SUBMISSION","PROTECTED_FINISH"]);
export interface BookableMatch extends MatchPsychology {
 storyClause?:StoryClause;storyOverride?:string;contenderStakes?:ContenderStakes;matchStakes?:MatchStakes;
 matchType:"SINGLES"|"TAG"|"BATTLE_ROYAL";
 family:"INDIVIDUAL"|"TEAMS";
 sides:{sideId:MatchSideId;participants:{personId:string;contractId:string}[]}[];
 participants:{personId:string;contractId:string}[];
 scriptedWinnerSide:MatchSideId|null;
 scriptedWinner?:string|null;
 ruleset?:"ELIMINATION";
 eliminationOrder?:MatchSideId[];
 plannedFinish:string;
 plannedLengthMinutes:number;
 intent:MatchIntent;storyIntent?:MatchStoryIntent;
 championshipId?:string;
 championshipContest?:InterimContestKind;
 titleOpportunityId?:string;
 titleOpportunityDefence?:true;
 titleOpportunityAfterSlotId?:string;
 tournamentId?:string;
 tournamentBoutNo?:TournamentBoutNo;
 tournamentFormat?:TournamentFormat;
 interference?:unknown;
 style?:unknown;
 cheatingWrestlerId?:string;
 finishProp?:FinishProp;
 refereeSpot?:RefereeSpot;
 stipulation?:MatchStipulation;
}
export function normalizeBookableMatch(input:unknown):BookableMatch{
 if(!input||typeof input!=="object"||Array.isArray(input))
  throw new Error("Invalid authored match");
 const raw=input as Record<string,unknown>;
 const layout=readCanonicalMatchLayout(raw);
 const format=requireSupportedScoringLayout(layout);
 if(layout.participants.some(p=>p.personId.length>200||p.contractId.length>200))
  throw new Error("Invalid contracted wrestler identity");
 const length=raw.plannedLengthMinutes??(format==="BATTLE_ROYAL"?30:18);
 if(typeof length!=="number"||!Number.isInteger(length)||length<3||length>60)
  throw new Error("Match minutes must be between 3 and 60");
 const storyIntent=readMatchStoryIntent(raw.storyIntent);
 const intent=raw.intent??"COMPETITIVE";
 if(!isMatchIntent(intent))
  throw new Error("Invalid match intent");
 const stipulation=readMatchStipulation(raw.stipulation,format);
 if(length<stipulationMinimumMinutes(stipulation))
  throw new Error("This stipulation needs at least "+
   stipulationMinimumMinutes(stipulation)+" minutes");
 if(layout.family==="TEAMS"&&layout.sides[0]!.participants.length>2&&
  !["STANDARD","HARDCORE","FACTION_WAR"].includes(stipulation))
  throw new Error("Choose standard, hardcore or eligible Faction War rules for large teams");
 if(stipulation==="FACTION_WAR"&&(format!=="TAG"||![3,4].includes(layout.sides[0]!.participants.length)||
  layout.ruleset!=="ELIMINATION"||raw.interference!=null||raw.championshipId!=null||raw.tournamentId!=null))
  throw new Error("Faction War requires 3-on-3 or 4-on-4 elimination without titles, tournaments or run-ins");
 if(stipulation!=="STANDARD"&&stipulation!=="FACTION_WAR"&&layout.ruleset==="ELIMINATION")
  throw new Error("Special stipulations do not support elimination matches");
 const finish=raw.plannedFinish??(stipulation==="STANDARD"?
  format==="BATTLE_ROYAL"?"OVER_THE_TOP_ROPE":"CLEAN_PIN":
  defaultStipulationFinish(stipulation));
 if(typeof finish!=="string"||
  !permittedStipulationFinishes(stipulation,format,{
   elimination:layout.ruleset==="ELIMINATION",tournament:raw.tournamentId!==undefined,
   block:isTournamentBlockBout(raw.tournamentFormat,raw.tournamentBoutNo),
  }).includes(finish)||
  (stipulation==="STANDARD"&&!(format==="BATTLE_ROYAL"?
   finish==="OVER_THE_TOP_ROPE":format==="TRIPLE_THREAT"||format==="FOUR_WAY"?
   multiFinishes.has(finish):isBookableMatchFinish(finish))))
  throw new Error("This finish is not legal for the chosen stipulation");
 if(isNoWinnerMatchFinish(finish)&&raw.interference!=null)
  throw new Error("This finish cannot contain an outside run-in");
 if(raw.finishProp!==undefined&&(
  finish!=="FOREIGN_OBJECT"||typeof raw.finishProp!=="string"||
  !validProps.has(raw.finishProp)))
  throw new Error("Choose a valid foreign-object finish prop");
 if(raw.refereeSpot!==undefined&&(
  !["FOREIGN_OBJECT","PROTECTED_FINISH"].includes(finish)||
  typeof raw.refereeSpot!=="string"||!validRefSpots.has(raw.refereeSpot)))
  throw new Error("Referee direction requires a disputed finish");
 if((format!=="SINGLES"&&format!=="TAG")&&
  (raw.interference!==undefined||raw.style!==undefined||
   raw.cheatingWrestlerId!==undefined))
  throw new Error("Multi-side spots and styles need dedicated booking rules");
 if(format==="TAG"&&raw.style!==undefined)
  throw new Error("Tag styles not supported by scoring");
 if(raw.championshipId!==undefined&&
  (typeof raw.championshipId!=="string"||!raw.championshipId||
   raw.championshipId.length>200||format==="BATTLE_ROYAL"||
   ((format==="TAG"||format==="MULTI_TEAM")&&
    (layout.family!=="TEAMS"||layout.sides.some(s=>s.participants.length!==2)))))
  throw new Error("Unsupported championship format");
 const championshipContest=readInterimContestKind(raw.championshipContest);
 if(championshipContest&&(!raw.championshipId||layout.sides.length!==2||layout.ruleset==="ELIMINATION"))
  throw new Error("Interim championship stakes require a title and exactly two sides");
 if(raw.titleOpportunityId!==undefined&&
  (typeof raw.titleOpportunityId!=="string"||!raw.titleOpportunityId||raw.titleOpportunityId.length>200||
   championshipContest||raw.tournamentId!==undefined||format!=="SINGLES"||
   (raw.titleOpportunityDefence===true?raw.championshipId!==undefined:!raw.championshipId)))
  throw new Error("A title opportunity needs a singles bout with the appropriate championship stakes");
 if(raw.titleOpportunityDefence!==undefined&&(raw.titleOpportunityDefence!==true||!raw.titleOpportunityId))
  throw new Error("A defence needs an existing title opportunity");
 if(raw.titleOpportunityAfterSlotId!==undefined&&
  (typeof raw.titleOpportunityAfterSlotId!=="string"||!raw.titleOpportunityAfterSlotId||
   raw.titleOpportunityAfterSlotId.length>200||!raw.titleOpportunityId||raw.titleOpportunityDefence))
  throw new Error("A post-match cash-in needs a title opportunity and the preceding bout");
 if((raw.tournamentId===undefined)!==(raw.tournamentBoutNo===undefined))
  throw new Error("Incomplete tournament match identity");
 if(raw.tournamentFormat!==undefined&&
  (raw.tournamentId===undefined||!TOURNAMENT_FORMATS.includes(raw.tournamentFormat as TournamentFormat)))
  throw new Error("Invalid tournament competition format");
 if(raw.tournamentId!==undefined&&(
  typeof raw.tournamentId!=="string"||!raw.tournamentId||
  raw.tournamentId.length>200||
  !isTournamentFixtureNo(raw.tournamentBoutNo)||
  !["SINGLES","TAG"].includes(format)||layout.ruleset==="ELIMINATION"||
  (format==="TAG"&&!layout.sides.every(s=>s.participants.length===2))))
  throw new Error("Tournament bouts require singles or two-on-two tags");
 if(raw.interference!==undefined&&
  !stipulationAllowsRunIn(stipulation))
  throw new Error("This stipulated match cannot contain an outside run-in");
 const interference=raw.interference===undefined?null:readBookedInterference(raw);
 if(interference&&(layout.participants.some(p=>p.personId===interference.personId)||
  interference.plannedOutcome==="SUCCESS"&&interference.aidedSide!==layout.scriptedWinnerSide))
  throw new Error("Run-in must come from outside the match and successful help must support the winner");
 const winner=layout.sides.find(s=>s.sideId===layout.scriptedWinnerSide);
 const result:BookableMatch={
  family:layout.family,matchType:format==="BATTLE_ROYAL"?
   "BATTLE_ROYAL":layout.family==="TEAMS"?"TAG":"SINGLES",
  sides:layout.sides.map(s=>({sideId:s.sideId,
   participants:s.participants.map(p=>({...p}))})),
  participants:layout.participants.map(p=>({...p})),
  scriptedWinnerSide:layout.scriptedWinnerSide,
  ...(layout.family==="INDIVIDUAL"?{scriptedWinner:winner?.participants[0]!.personId??null}:{}),
  ...(layout.ruleset==="ELIMINATION"?{
   ruleset:"ELIMINATION" as const,eliminationOrder:[...layout.eliminationOrder]}:{}),
  plannedFinish:finish,plannedLengthMinutes:length,intent,
  ...(storyIntent?{storyIntent}:{}),
  ...readStoryTerms(raw,layout.participants.map(p=>p.personId)),
  ...readContenderStakes(raw,layout.family),
  ...readMatchStakes(raw,format),
  ...readMatchPsychology(raw,{format,size:layout.sides[0]!.participants.length,
   elimination:layout.ruleset==="ELIMINATION",finish,championship:raw.championshipId!==undefined,
   winner:layout.scriptedWinnerSide!==null}),
  ...(stipulation==="STANDARD"?{}:{stipulation}),
  ...(championshipContest?{championshipContest}:{}),
  ...(typeof raw.titleOpportunityId==="string"?{titleOpportunityId:raw.titleOpportunityId}:{}),
  ...(raw.titleOpportunityDefence===true?{titleOpportunityDefence:true}:{}),
  ...(typeof raw.titleOpportunityAfterSlotId==="string"?{titleOpportunityAfterSlotId:raw.titleOpportunityAfterSlotId}:{}),
  ...(raw.championshipId===undefined?{}:{championshipId:raw.championshipId as string}),
  ...(raw.tournamentId===undefined?{}:{tournamentId:raw.tournamentId as string,
   tournamentBoutNo:raw.tournamentBoutNo as TournamentBoutNo,
   ...(raw.tournamentFormat?{tournamentFormat:raw.tournamentFormat as TournamentFormat}:{})}),
  ...(interference?{interference}:{}),
  ...(raw.finishProp?{finishProp:raw.finishProp as FinishProp}:{}),
  ...(raw.refereeSpot?{refereeSpot:raw.refereeSpot as RefereeSpot}:{}),
 };
 if(raw.style!==undefined)result.style=normalizeMatchStyle(raw.style as never);
 if(raw.cheatingWrestlerId!==undefined){
  const cheatingSide=finish==="FOREIGN_OBJECT"?layout.scriptedWinnerSide:
   finish==="DISQUALIFICATION"?
    layout.sides.find(s=>s.sideId!==layout.scriptedWinnerSide)!.sideId:null;
  if(format!=="SINGLES"||!cheatingSide||
   typeof raw.cheatingWrestlerId!=="string"||
   !layout.sides.find(s=>s.sideId===cheatingSide)!.participants.some(
    p=>p.personId===raw.cheatingWrestlerId))
   throw new Error("Choose the wrestler responsible for this finish");
  result.cheatingWrestlerId=raw.cheatingWrestlerId;
 }
 return result;
}
