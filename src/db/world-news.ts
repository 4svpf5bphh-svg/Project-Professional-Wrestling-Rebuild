import {isAuthorityMatchPurpose,isHandshakePurpose} from "../domain/angle-scene.js";
import type {OpeningStory} from "./opening-night.js";
import {settleRatingsChallenges} from "./ratings-challenges.js";
import {darkMatchWorkSql,settleDarkMatches} from "./dark-match.js";
import {settleTerritoryWeek,territoryWorkSql} from "./territory-war.js";
import {industryEraAt} from "../domain/industry-era.js";
import {describeMatchFinish} from "../domain/show-match-story.js";
import {narrateCertifiedMatchBeats,type MatchBeat} from "../domain/certified-match-beats.js";
import {resolveStrategicMedia} from "./strategic-media.js";
import {recordPublicCareerAnnouncements} from "./public-career-commitment.js";
import {recordCareerBreakthroughs,type BreakthroughCandidate} from "./career-project-settlement.js";
import {readCertifiedProgrammeNews} from "./ai-programme-news.js";
/** The certified-week World News publisher. Only completed show receipts,
 * settled public contract-signing ledger events, and immutable results are
 * admissible evidence. No drafts, pending bids or private contract terms.
 * Called within ADVANCE_RESOLVED_WORLD_WEEK's existing World transaction.
 */
import type {TournamentFormat,TournamentSize} from "../domain/tournament-bracket.js";
import type {SqlRows} from "./world-operations.js";
import {readCardParticipants} from "../domain/card-participants.js";
import {readCanonicalMatchLayout} from "../domain/match-sides.js";
import {readMatchStipulation,stipulationLabel} from "../domain/match-stipulations.js";
import {describeMatchStakesOutcome,matchStakesLabel,readMatchStakes,stakesTriggeredForLoser} from "../domain/match-stakes.js";
import {publishCertifiedWorldHeritage} from "./world-honours.js";
import {weeklyRumourPremise,type RumourSubject} from "../domain/wrestling-rumour-cases.js";
import {continueWorldRumours} from "./world-rumour-continuity.js";
import {composePostPressFollowthrough}
 from "../domain/post-press-followthrough.js";
import {performerCrowdNote,type PerformerCrowdResponse} from "../domain/audience-reaction.js";
import {humanWeekNews} from "../domain/human-week-news.js";

type Broadcast = {
 show_id:string;promotion_id:string;promotion_name:string;show_name:string;
 crowd_response:number|string;booking_class:string;partner_name?:string|null;human?:boolean;
 ppv_buys?:number|string|null;
};
interface Bout extends Broadcast{
 slot_id:string;position:number;rating_stars:string|number|null;
 match_crowd:string|number;payload:unknown;actual_finish?:string;actual_winner_side?:string|null;
 audience_reason?:string|null;
 audience_performer?:PerformerCrowdResponse|null;
 replay_moment?:MatchBeat|null;
 contender_title_name?:string|null;
}
interface Angle extends Broadcast{
 slot_id:string;position:number;kind:string;authored_outcome:string;
 angle_crowd:string|number;story_json:unknown;return_preview?:boolean;
}
interface TitleChange extends Broadcast{
 slot_id:string;title_name:string;championship_id?:string;winner_name?:string|null;
 prior_reign_id?:string|null;prior_holder_name?:string|null;prior_defences?:number|null;
 unified?:boolean;team_winner?:boolean;
}
export interface TournamentFinal extends Broadcast {
 [key:string]:unknown;
 tournament_id:string;tournament_name:string;division:"MEN"|"WOMEN";
 winner_name:string;winner_person_id:string;entrants_count:TournamentSize;format?:TournamentFormat;
 slot_id:string;final_rating_stars:number|string|null;
 series_years:number[];prior_editions:number|string;
}
/** Tournament winner headlines are based solely on certified completed facts.
 * A yearly tradition requires completed editions in three consecutive seasons.
 */
/** Wire headlines describe the match in words; the star figure stays in the
 * article body, where readers expect the reporter's rating. */
function matchHeadlineQuality(stars:number,seed:string){
 let hash=2166136261;
 for(const c of seed){hash^=c.charCodeAt(0);hash=Math.imul(hash,16777619);}
 const pick=(lines:readonly string[])=>lines[(hash>>>0)%lines.length]!;
 return stars>=4.5?pick(["an instant classic","a match of the year contender","a show-stealer"]):
  stars>=4?pick(["a standout bout","a hard-hitting main-card battle","a crowd-pleasing war"]):
  stars>=3?pick(["a hard-fought bout","a solid contest","a gritty battle"]):
  pick(["a scrappy encounter","an untidy bout","a rough night's work"]);
}
export function composeTournamentVictory(final:TournamentFinal){
 const years=[...new Set(final.series_years)].filter(y=>
  Number.isSafeInteger(y)&&y>=1);
 const latestYear=Math.max(0,...years);
 const consecutive=[latestYear,latestYear-1,latestYear-2].every(y=>
  y>0&&years.includes(y));
 const editions=Number(final.prior_editions)+1;
 const block=final.format==="ROUND_ROBIN";
 const teams=final.format==="TAG_ELIMINATION";
 const validRating=!block&&final.final_rating_stars!==null&&
  Number.isFinite(Number(final.final_rating_stars))&&
  Number(final.final_rating_stars)>=0&&Number(final.final_rating_stars)<=5;
 return {
  title:final.winner_name+(teams?" win ":" wins ")+final.tournament_name+" at "+final.show_name,
  summary:final.winner_name+" won "+final.tournament_name+" for "+
   final.promotion_name+" in a "+final.entrants_count+(teams?"-team ":"-wrestler ")+
   (final.division==="WOMEN"?"women's":"men's")+(block?" round-robin block.":" bracket.")+
   (block?" The standings were settled at ":" The final took place at ")+final.show_name+"." +
   (consecutive?" The tournament has now been contested in three consecutive World seasons.":
    editions>1?" Another completed chapter in the tournament's history.":"")+
   (validRating?" The final earned "+Number(final.final_rating_stars).toFixed(2)+
    " stars.":"")
 };
}
export interface WeeklyAward{
 kind:"MATCH"|"ANGLE";promotionId:string;promotionName:string;
 showId:string;showName:string;slotId:string;title:string;
 peopleNames:string[];personIds:string[];rating:number;ratingUnit:"STARS"|"CROWD";
}
export interface WorldNewsStory{
 key:string;desk:"OFFICIAL"|"DIRT";certainty:"CONFIRMED"|"SPECULATION";
 promotionId:string;promotionName:string;showId:string;title:string;
 summary:string;sourceKind:"MATCH"|"ANGLE"|"TITLE"|"EVENT"|"CROWD";
 rumourSubject?:RumourSubject;
}
/** World signings become public only after a signed ledger event is committed.
 * This is news about employment, never a leak of competing private offers.
 */
export interface ConfirmedWorldSigning{
 eventId:string;eventType:"CONTRACT_SIGNED"|"AI_STRATEGIC_TALENT_SIGNED"|"EMERGENCY_TALENT_SIGNED";
 personName:string;promotionId:string;promotionName:string;headliner?:boolean;
}
export function composeConfirmedSigningNews(
 events:readonly ConfirmedWorldSigning[]):WorldNewsStory[]{
 const seen=new Set<string>();
 return events.filter(e=>
  e.eventId.length>0&&e.personName.trim().length>0&&
  e.promotionName.trim().length>0&&e.promotionId.trim().length>0&&
  ["CONTRACT_SIGNED","AI_STRATEGIC_TALENT_SIGNED","EMERGENCY_TALENT_SIGNED"].includes(e.eventType))
  .filter(e=>{const id=e.promotionId+":"+e.personName.toLowerCase();
   if(seen.has(id))return false;seen.add(id);return true;})
  .slice(0,8).map(e=>({
   key:"signing:"+e.eventId,desk:"OFFICIAL" as const,
   certainty:"CONFIRMED" as const,
   promotionId:e.promotionId,promotionName:e.promotionName,
   showId:"",sourceKind:"EVENT" as const,
   title:e.personName+" signs with "+e.promotionName,
   summary:e.personName+" has agreed a contract with "+e.promotionName+
    (e.headliner?". An established headliner joins the roster.":". The promotion has added to its roster.")
  }));
}
const significant=new Set(["TURN","ATTACK","POST_MATCH_ASSAULT","DEBUT",
 "STABLE_EXIT","STABLE_INVITATION","RESCUE","CONFRONTATION","CHALLENGE"]);
const impact=(k:string)=>{
 const index=["TURN","POST_MATCH_ASSAULT","ATTACK","DEBUT","STABLE_EXIT",
  "RESCUE","STABLE_INVITATION","CHALLENGE","CONFRONTATION"].indexOf(k);
 return index<0?99:index;
};
const name=(s:string)=>s.replaceAll("_"," ").toLowerCase().replace(/(^|\s)\S/g,x=>x.toUpperCase());
function participants(raw:unknown):string[]{
 try{return readCardParticipants(raw).map(x=>x.personId);}catch{return [];}
}
function storyPeople(raw:unknown,includeTargets=true):string[]{
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return [];
 const x=raw as {actorIds?:unknown;targetIds?:unknown};
 const ids=[...(Array.isArray(x.actorIds)?x.actorIds:[]),
  ...(includeTargets&&Array.isArray(x.targetIds)?x.targetIds:[])];
 return [...new Set(ids.filter((id):id is string=>
  typeof id==="string"&&id.length>0&&id.length<=200))].slice(0,12);
}
const byId=(a:{slot_id:string;show_id:string;promotion_id:string},
 b:{slot_id:string;show_id:string;promotion_id:string})=>
 a.promotion_id.localeCompare(b.promotion_id)||
 a.show_id.localeCompare(b.show_id)||a.slot_id.localeCompare(b.slot_id);
export function chooseWeeklyAwards(bouts:readonly Bout[],angles:readonly Angle[],
 names:ReadonlyMap<string,string>):WeeklyAward[]{
 const eligible=[...bouts].filter(x=>x.rating_stars!==null&&
  Number.isFinite(Number(x.rating_stars))&&Number(x.rating_stars)>=0&&
  Number(x.rating_stars)<=5&&participants(x.payload).length>=2);
 eligible.sort((a,b)=>Number(b.rating_stars)-Number(a.rating_stars)||
  Number(b.match_crowd)-Number(a.match_crowd)||byId(a,b));
 const results:WeeklyAward[]=[];
 const best=eligible[0];
 if(best){
  const ids=participants(best.payload);
  let sides:string[][]=[];
  try{
   sides=readCanonicalMatchLayout(best.payload).sides.map(s=>s.participants
    .map(x=>names.get(x.personId)??"Unknown wrestler"));
  }catch{sides=ids.map(id=>[names.get(id)??"Unknown wrestler"]);}
  results.push({kind:"MATCH",promotionId:best.promotion_id,
   promotionName:best.promotion_name,showId:best.show_id,
   showName:best.show_name,slotId:best.slot_id,
   title:sides.map(side=>side.join(" & ")).join(" vs "),
   peopleNames:ids.map(id=>names.get(id)??"Unknown wrestler"),personIds:ids.slice(0,8),
   rating:Number(best.rating_stars),ratingUnit:"STARS"});
 }
 const actual=angles.filter(a=>a.authored_outcome==="HAPPENS"&&
  Number.isFinite(Number(a.angle_crowd))&&a.story_json!==null);
 actual.sort((a,b)=>Number(b.angle_crowd)-Number(a.angle_crowd)||
  impact(a.kind)-impact(b.kind)||byId(a,b));
 const top=actual[0];
 if(top){
  const ids=storyPeople(top.story_json),roster=ids.map(id=>
   names.get(id)??"Unknown wrestler");
  results.push({kind:"ANGLE",promotionId:top.promotion_id,
   promotionName:top.promotion_name,showId:top.show_id,
   showName:top.show_name,slotId:top.slot_id,
   title:(roster.length?roster.slice(0,4).join(" · ")+" — ":"")+name(top.kind),
   peopleNames:roster,personIds:ids.slice(0,8),
   rating:Number(top.angle_crowd),ratingUnit:"CROWD"});
 }
 return results;
}
function matchNewsSides(bout:Bout,names:ReadonlyMap<string,string>){
 try{
  const sides=readCanonicalMatchLayout(bout.payload).sides;
  const display=sides.map(side=>({key:side.sideId,names:side.participants.map(p=>names.get(p.personId)??"")}));
  return display.every(side=>side.names.every(Boolean))?display:[];
 }catch{return [];}
}
function matchNewsFormat(bout:Bout,sides:string[][]){
 const rules=bout.payload as {matchType?:unknown;stipulation?:unknown};
 const family=rules.matchType==="BATTLE_ROYAL"?"BATTLE_ROYAL":
  sides.some(s=>s.length>1)?sides.length===2?"TAG":"MULTI_TEAM":
  sides.length===3?"TRIPLE_THREAT":sides.length===4?"FOUR_WAY":"SINGLES";
 const stipulation=readMatchStipulation(rules.stipulation,family);
 if(stipulation!=="STANDARD"){
  const label=stipulationLabel(stipulation).toLowerCase();
  return label.endsWith("match")||label.endsWith("brawl")?label:label+" match";
 }
 return family==="TAG"?"tag team match":family==="MULTI_TEAM"?"multi-team match":
  family==="TRIPLE_THREAT"?"three-way match":family==="FOUR_WAY"?"four-way match":
  family==="BATTLE_ROYAL"?"battle royal":"singles match";
}
function matchNewsDecision(bout:Bout,winners:string[],sides:string[][]){
 if(!bout.actual_finish)return winners.length?winners.join(" & ")+" won the match.":"";
 return describeMatchFinish({actualFinish:bout.actual_finish,actualWinnerSide:bout.actual_winner_side??null,
  winnerNames:winners,participants:sides.flat(),
  ironMan:(bout.payload as {stipulation?:unknown}|null)?.stipulation==="IRON_MAN"}).summary;
}
/** Short, personality-led newsroom copy built only from certified public facts.
 * Smark flavour is editorial; it never invents sources, backstage leaks,
 * booking decisions or a result that the player did not author.
 */
function ppvNightNote(final:Bout|undefined,s:Broadcast){
 const stars=final&&final.rating_stars!==null&&Number.isFinite(Number(final.rating_stars))?Number(final.rating_stars):null;
 const buys=s.ppv_buys!==null&&s.ppv_buys!==undefined&&Number.isFinite(Number(s.ppv_buys))?Math.round(Number(s.ppv_buys)):null;
 if(stars===null&&buys===null)return " It was a premium event.";
 return (stars!==null?" The main event was rated "+stars.toFixed(2)+" stars.":"")+
  (buys!==null?" The event drew "+buys.toLocaleString("en-GB")+" PPV buys.":"");
}
export function composeWorldNews(bouts:readonly Bout[],angles:readonly Angle[],
 shows:readonly Broadcast[],changes:readonly TitleChange[],
 names:ReadonlyMap<string,string>,
 tournamentFinals:readonly TournamentFinal[]=[],
 careerStages:ReadonlyMap<string,string>=new Map(),weekIndex?:number):WorldNewsStory[]{
 const official:WorldNewsStory[]=[],dirt:WorldNewsStory[]=[];
 const add=(desk:"OFFICIAL"|"DIRT",s:Broadcast,key:string,title:string,
  summary:string,sourceKind:WorldNewsStory["sourceKind"],rumourSubject?:RumourSubject)=>{
  const item:WorldNewsStory={key,desk,certainty:desk==="OFFICIAL"?"CONFIRMED":"SPECULATION",
   promotionId:s.promotion_id,promotionName:s.promotion_name,showId:s.show_id,
   title:title.slice(0,240),summary:summary.slice(0,600),sourceKind,
   ...(rumourSubject?{rumourSubject}:{})};
  (desk==="OFFICIAL"?official:dirt).push(item);
 };
 for(const final of [...tournamentFinals].sort((a,b)=>
  a.promotion_id.localeCompare(b.promotion_id)||
  a.tournament_id.localeCompare(b.tournament_id)).slice(0,4)){
  const story=composeTournamentVictory(final);
  add("OFFICIAL",final,"tournament:"+final.tournament_id,
   story.title,story.summary,"EVENT");
 }
 for(const c of [...changes].sort((a,b)=>byId(a,b))){
  const champion=c.winner_name?.trim()||null;
  // A vacant belt may have older reigns: use only this contest's recorded stakes.
  const defences=c.prior_defences&&c.prior_defences>0?
   " The prior reign recorded "+c.prior_defences+(c.prior_defences===1?" defence.":" defences."):"";
  const bout=bouts.find(b=>b.show_id===c.show_id&&b.slot_id===c.slot_id);
  const sides=bout?matchNewsSides(bout,names):[];
  const contest=sides.map(side=>side.names.join(" & ")).join(" vs ");
  const result=bout&&contest?" "+contest+" met at "+c.show_name+". "+
   matchNewsDecision(bout,sides.find(side=>side.key===bout.actual_winner_side)?.names??[],sides.map(side=>side.names)):"";
  const prior=c.prior_reign_id===null?"The title was vacant heading into the contest.":
   c.prior_holder_name?"That ends "+c.prior_holder_name+"’s reign."+defences:
   c.prior_reign_id?"The previous reign ended there."+defences:"";
  add("OFFICIAL",c,(c.unified?"title:unification:":"title:")+c.show_id+":"+c.slot_id,
   c.unified&&champion?champion+(c.team_winner?" unify ":" unifies ")+c.title_name+" at "+c.show_name:
   champion?champion+(c.team_winner?" capture ":" captures ")+c.title_name+" at "+c.show_name:
    c.title_name+" changes hands at "+c.show_name,
   c.unified&&champion?champion+" won the unification match at "+c.show_name+
    ". The interim reign ended with one champion recognised."+result:
   champion?champion+" won "+c.title_name+" at "+c.show_name+". "+prior+result:
    "The "+c.title_name+" changed hands at "+c.show_name+".",
   "TITLE",c.championship_id?{kind:"TITLE",championshipId:c.championship_id}:undefined);
 }
 for(const b of [...bouts].filter(x=>x.contender_title_name&&x.actual_winner_side&&
  !["TIME_LIMIT_DRAW","DOUBLE_COUNT_OUT","DOUBLE_DISQUALIFICATION","NO_CONTEST","INJURY_STOPPAGE"].includes(x.actual_finish??""))
  .sort((a,b)=>byId(a,b)).slice(0,4)){
  const sides=matchNewsSides(b,names);
  const winners=sides.find(side=>side.key===b.actual_winner_side)?.names??[];
  if(!winners.length)continue;
  const winner=winners.join(" & ");
  const weeks=(b.payload as {contenderStakes?:{weeks?:unknown}}|null)?.contenderStakes?.weeks;
  const windowText=typeof weeks==="number"?" within "+weeks+" weeks":"";
  const decision=matchNewsDecision(b,winners,sides.map(side=>side.names));
  add("OFFICIAL",b,"contender:"+b.show_id+":"+b.slot_id,
   winner+" earns a "+b.contender_title_name+" shot at "+b.show_name,
   winner+" won a No. 1 contender "+matchNewsFormat(b,sides.map(side=>side.names))+" at "+
    b.promotion_name+"’s "+b.show_name+" to earn a "+b.contender_title_name+" opportunity"+windowText+". "+decision,
   "TITLE");
 }
 for(const b of [...bouts].sort((a,b)=>byId(a,b))){
  const raw=(b.payload&&typeof b.payload==="object"&&!Array.isArray(b.payload)?b.payload:null) as Record<string,unknown>|null;
  if(!raw||raw.matchStakes===undefined)continue;
  let stakes;
  try{stakes=readMatchStakes(raw,"SINGLES").matchStakes;}catch{continue;}
  if(!stakes)continue;
  const decisive=Boolean(b.actual_winner_side)&&
   !["TIME_LIMIT_DRAW","DOUBLE_COUNT_OUT","DOUBLE_DISQUALIFICATION","NO_CONTEST","INJURY_STOPPAGE"].includes(b.actual_finish??"");
  const loserSide=b.actual_winner_side==="A"?"B":b.actual_winner_side==="B"?"A":null;
  if(!stakesTriggeredForLoser(stakes,loserSide,decisive))continue;
  const sides=matchNewsSides(b,names);
  const winners=sides.find(side=>side.key===b.actual_winner_side)?.names??[];
  const losers=sides.find(side=>side.key===loserSide)?.names??[];
  const loserName=losers[0];
  if(!loserName||!winners.length)continue;
  const outcome=describeMatchStakesOutcome({kind:stakes.kind,triggered:true,loserName,promotionName:b.promotion_name});
  const decision=matchNewsDecision(b,winners,sides.map(side=>side.names));
  const title=stakes.kind==="LOSER_LEAVES_TOWN"?loserName+" forced out of "+b.promotion_name+" at "+b.show_name:
   stakes.kind==="CAREER_ON_THE_LINE"?loserName+"’s in-ring career ends at "+b.show_name:
   stakes.kind==="MASK_VS_MASK"?loserName+" unmasked at "+b.show_name:
    loserName+" loses hair in "+matchStakesLabel(stakes.kind)+" at "+b.show_name;
  add("OFFICIAL",b,"stakes:"+b.show_id+":"+b.slot_id,title,
   outcome+" "+decision,"MATCH");
 }
 for(const s of [...angles].filter(x=>x.authored_outcome==="HAPPENS"&&
  (significant.has(x.kind)||isHandshakePurpose((x.story_json as {scenePurpose?:unknown}|null)?.scenePurpose)||
   isAuthorityMatchPurpose((x.story_json as {scenePurpose?:unknown}|null)?.scenePurpose)||
   Boolean((x.story_json as {certifiedReturn?:unknown}|null)?.certifiedReturn)||
   Boolean((x.story_json as {certifiedReveal?:unknown}|null)?.certifiedReveal)))
  .sort((a,b)=>impact(a.kind)-impact(b.kind)||
   Number(b.angle_crowd)-Number(a.angle_crowd)||byId(a,b)).slice(0,5)){
  const castIds=storyPeople(s.story_json);
  const cast=castIds.map(id=>names.get(id)).filter(
   (x):x is string=>!!x).slice(0,4);
  const [lead,other]=cast;
  const pair=other?lead+" and "+other:lead;
  const headlines:Record<string,string>=lead?{
   TURN:lead+" switches sides",
   ATTACK:other?pair+" caught up in an on-air attack":lead+" involved in an on-air attack",
   POST_MATCH_ASSAULT:lead+" in the middle of a post-match assault",
   DEBUT:lead+" debuts",
   STABLE_EXIT:lead+" at the centre of a faction split",
   STABLE_INVITATION:lead+" involved in a faction invitation",
   RESCUE:lead+" involved in a rescue",
   CONFRONTATION:other?pair+" square off":lead+" involved in a confrontation",
   CHALLENGE:other?lead+" challenges "+other:lead+" involved in an on-air challenge"
  }:{};
  const reaction=Number(s.angle_crowd);
  const recap=s.story_json as {headline?:unknown;summary?:unknown}|null;
  const reported=typeof recap?.headline==="string"&&!!lead&&recap.headline.includes(lead)&&
   typeof recap.summary==="string"&&!/the action unfolded|the intention was to/i.test(recap.summary);
  add("OFFICIAL",s,"angle:"+s.show_id+":"+s.slot_id,
   (reported?String(recap!.headline):headlines[s.kind]??name(s.kind))+" at "+s.show_name,
   (reported?String(recap!.summary):(s.kind==="CHALLENGE"&&lead?
    lead+(other?" challenged "+other:" issued a challenge"):
    cast.length?cast.join(", ")+" featured in the "+name(s.kind).toLowerCase():
    "The "+name(s.kind).toLowerCase()+" played out")+" on "+s.promotion_name+
   "'s "+s.show_name+".")+ (reaction>=80?" The segment drew a strong crowd reaction.":""),
   "ANGLE",castIds.length?{kind:"ANGLE",personIds:castIds}:undefined);
 }
 for(const s of bouts.filter(bout=>bout.actual_finish==="INJURY_STOPPAGE").sort(byId).slice(0,2)){
  const billing=matchNewsSides(s,names).map(side=>side.names.join(" & ")).join(" vs ");
  add("OFFICIAL",s,"injury:"+s.show_id+":"+s.slot_id,
   "Medical stoppage at "+s.show_name,
   "The referee stopped "+(billing||"the match")+" on medical grounds.","MATCH");
 }
 for(const s of angles.filter(angle=>angle.return_preview&&angle.authored_outcome==="HAPPENS")
  .sort(byId).slice(0,2)){
  const cast=storyPeople(s.story_json).map(id=>names.get(id)).filter(Boolean).join(" & ");
  if(cast)add("OFFICIAL",s,"return:"+s.show_id+":"+s.slot_id,
   "Return preview for "+cast,
   s.show_name+" aired a video package looking ahead to the return of "+cast+".","ANGLE");
 }
 const matchPool=[...bouts].filter(x=>x.actual_finish==="FOREIGN_OBJECT"||
  x.actual_finish==="DISQUALIFICATION"||x.rating_stars!==null&&Number(x.rating_stars)>=4||
  Number(x.match_crowd)>=72&&(x.audience_reason==="UNDERDOG"||!!x.audience_performer))
  .sort((a,b)=>Number(["FOREIGN_OBJECT","DISQUALIFICATION"].includes(b.actual_finish??""))-
   Number(["FOREIGN_OBJECT","DISQUALIFICATION"].includes(a.actual_finish??""))||
   Number(Number(b.rating_stars)===5)-Number(Number(a.rating_stars)===5)||
   Number(b.rating_stars)-Number(a.rating_stars)||byId(a,b));
 const routineMatchPromotions=new Set<string>();
 const selectedBouts:Bout[]=[];
 for(const s of matchPool){
  if(selectedBouts.length>=4)break;
  const special=s.actual_finish==="FOREIGN_OBJECT"||s.actual_finish==="DISQUALIFICATION"||
   Number(s.rating_stars)===5||Boolean(s.replay_moment);
  if(!special&&routineMatchPromotions.has(s.promotion_id))continue;
  if(!special)routineMatchPromotions.add(s.promotion_id);
  selectedBouts.push(s);
 }
 for(const s of selectedBouts){
  const sides=matchNewsSides(s,names);
  if(sides.length<2)continue;
  const opposition=sides.map(side=>side.names.join(" & ")).join(" vs ");
  const winner=sides.find(side=>side.key===s.actual_winner_side)?.names.join(" & ");
  const prop=s.actual_finish==="FOREIGN_OBJECT",dq=s.actual_finish==="DISQUALIFICATION";
  const emerging=Number(s.rating_stars)>=4.5?
   participants(s.payload).find(id=>careerStages.get(id)==="PROSPECT"&&names.has(id)):undefined;
  const prospect=emerging?names.get(emerging):undefined;
  const matchTitle=prop?"A foreign object decides "+opposition:
   dq?opposition+" ends in disqualification":
   prospect?prospect+" in the spotlight at "+s.show_name:
   winner&&s.rating_stars!==null?winner+" wins "+matchHeadlineQuality(Number(s.rating_stars),s.show_id+":"+s.slot_id)+" at "+s.show_name:
   opposition+" delivers at "+s.show_name;
  const replay=s.replay_moment;
  const replayLine=replay?narrateCertifiedMatchBeats({v:1,beats:[replay]},
   id=>names.get(id)??"A wrestler")[0]?.line:null;
  const format=matchNewsFormat(s,sides.map(side=>side.names));
  const lead=opposition+(s.rating_stars===null?" met":" delivered a "+Number(s.rating_stars).toFixed(2)+"-star match")+" at "+s.show_name+
   (prospect?", with prospect "+prospect+" sharing the spotlight.":".");
  const decision=prop?(winner?winner+" took the decision after a concealed weapon came into play.":"A foreign object decided the match."):
   dq&&winner?winner+" won by disqualification.":
   matchNewsDecision(s,sides.find(side=>side.key===s.actual_winner_side)?.names??[],sides.map(side=>side.names));
  const performer=s.audience_performer;
  const observed=performer&&participants(s.payload).includes(performer.personId)?names.get(performer.personId):null;
  const response=observed&&performer?performerCrowdNote(performer.kind,observed):
   s.audience_reason==="HEEL_HEAT"&&winner?
   "The finish drew heat for the winner.":s.audience_reason==="UNDERDOG"&&winner?
   "The underdog earned audience support in defeat.":s.audience_reason==="ESCALATION"?
   "The new stakes paid off with the crowd.":"";
  add("OFFICIAL",s,"match:"+s.show_id+":"+s.slot_id,matchTitle,
   [lead,replayLine,decision,response,"The format was "+format+"."].filter(Boolean).join(" "),"MATCH",
   {kind:"MATCH",personIds:participants(s.payload)});
 }
 // MPR11.9 3.1: a player's PPV always makes the Wire, ahead of AI events,
 // and its story carries the main event rating and certified buys.
 for(const s of shows.filter(s=>s.booking_class==="PREMIUM")
  .sort((a,b)=>Number(!!b.human)-Number(!!a.human)||Number(b.crowd_response)-Number(a.crowd_response)||
   a.show_id.localeCompare(b.show_id)).slice(0,2)){
  const final=bouts.filter(b=>b.show_id===s.show_id).reduce<Bout|undefined>(
   (last,b)=>!last||b.position>last.position?b:last,undefined);
  const sides=final?matchNewsSides(final,names):[];
  const contest=sides.map(side=>side.names.join(" & ")).join(" vs ");
  const result=final&&contest?matchNewsDecision(final,
   sides.find(side=>side.key===final.actual_winner_side)?.names??[],sides.map(side=>side.names)):"";
  const audience=Number(s.crowd_response)>=75?"The crowd was up for it.":
   Number(s.crowd_response)<50?"The crowd was quiet for a show of this billing.":
   "The audience gave it a mixed reception.";
  add("OFFICIAL",s,"event:"+s.show_id,
   contest?s.show_name+" closes with "+contest:s.promotion_name+" presents "+s.show_name,
   s.promotion_name+" held "+s.show_name+(contest?", with "+contest+" as the final match.":".")+
    (result?" "+result:"")+" "+audience+ppvNightNote(final,s),"EVENT");
 }
 // Fictional in-universe dirt sheets are now reports with contradictory
 // versions, editorial agendas and disputed 'inside' claims. Only confirmed
 // PUBLIC show outcomes are inputs. No private contracts, backstage DM, future
 // booking plans or personally sensitive allegations are ever queried.
 // A headline is NOT evidence that a real backstage incident occurred.
 const hot=angles.filter(s=>s.authored_outcome==="HAPPENS"&&
  ["TURN","ATTACK","POST_MATCH_ASSAULT","STABLE_EXIT","CONFRONTATION"].includes(s.kind)&&
  Number(s.angle_crowd)>=65).sort((a,b)=>Number(b.angle_crowd)-
  Number(a.angle_crowd)||byId(a,b))[0];
 const breakout=[...bouts].filter(s=>Number(s.rating_stars)>=4.35&&
  Number.isFinite(Number(s.rating_stars))&&
  participants(s.payload).some(id=>careerStages.get(id)==="PROSPECT"&&names.has(id)))
  .sort((a,b)=>Number(b.rating_stars)-Number(a.rating_stars)||byId(a,b))[0];
 const rough=shows.filter(s=>Number(s.crowd_response)<50).sort((a,b)=>
  Number(a.crowd_response)-Number(b.crowd_response)||
  a.show_id.localeCompare(b.show_id))[0];
 const title=[...changes].sort((a,b)=>byId(a,b)).find(x=>x.winner_name?.trim());
 if(title){
  const champion=title.winner_name!.trim();
  const ideas=[
   "Would the champion ask for a belt-first introduction or keep the same music and walk straight to the ring?",
   "Could the champion turn the belt reveal into a travelling display, with the fans choosing where it goes next?",
   "Does the champion need a formal challenge at the start of a show, or would an open invitation land better?",
   "What if the champion invited the least expected contender to make a case in the ring, with no guaranteed shot?",
   "Could the champion use a tag match to test an unlikely ally before choosing whom to challenge next?"
  ];
  const idea=ideas[[...title.show_id].reduce((n,ch)=>n+ch.codePointAt(0)!,0)%ideas.length]!;
  add("DIRT",title,"rumour:title:"+title.show_id+":"+title.slot_id,
   "What will "+champion+" do with the "+title.title_name+" spotlight?",
   champion+" left "+title.show_name+" with the "+title.title_name+". The desk theory: "+idea,
   "EVENT",title.championship_id?{kind:"TITLE",championshipId:title.championship_id}:undefined);
 }else if(hot){
  const includeTargets=["ATTACK","POST_MATCH_ASSAULT","CONFRONTATION"].includes(hot.kind);
  const castIds=storyPeople(hot.story_json,includeTargets).filter(id=>names.has(id)).slice(0,2);
  const cast=castIds.map(id=>names.get(id)!);
  const star=cast[0]??"a wrestler";
  const other=cast[1];
  add("DIRT",hot,"rumour:angle:"+hot.show_id+":"+hot.slot_id,
   hot.kind==="STABLE_EXIT"?"Who gets the last word after "+hot.show_name+"?":
    hot.kind==="TURN"?"Who backs "+star+" after "+hot.show_name+"?":
     other?star+" and "+other+" have plenty left to say":"What follows "+star+"'s appearance at "+hot.show_name+"?",
   (other?star+" and "+other+" featured in the ":cast.length?star+" featured in the ":"There was a ")+
   name(hot.kind).toLowerCase()+" segment at "+hot.show_name+". "+
   (hot.kind==="STABLE_EXIT"?"The fun theory is that the faction gives the departing member's spot to the last person they would want there.":
    hot.kind==="TURN"?"One theory is that the turn could put old alliances to the test.":
     other?"Our theory? Give them one microphone between them and see who gets to finish a sentence.":
      "Our theory? Give the story time to breathe and see who asks for the next word."),
   "ANGLE",castIds.length?{kind:"ANGLE",personIds:castIds}:undefined);
 }else if(breakout){
  const participantId=participants(breakout.payload).find(id=>
   careerStages.get(id)==="PROSPECT"&&names.has(id));
  const wrestler=participantId?names.get(participantId):undefined;
  if(participantId&&wrestler)add("DIRT",breakout,
   "rumour:breakout:"+breakout.show_id+":"+breakout.slot_id,
   "How soon does "+wrestler+" get the big slot?",
   wrestler+" made the most of a standout match at "+breakout.show_name+". "+
   "The theory dividing our office is whether "+breakout.promotion_name+
   " should put that name on the poster now or let the crowd ask for it a little louder.",
   "MATCH",{kind:"MATCH",personIds:[participantId]});
 }else if(rough){
  add("DIRT",rough,"rumour:creative:"+rough.show_id,
   "Could "+rough.promotion_name+" ditch the long walk to the ring?",
   "The crowd was quiet at "+rough.show_name+
   ". One theory doing the rounds is that stripping the entrances back could get the audience into the wrestling sooner. "+
   "The opposing camp would hand the wrestlers more fireworks and see which part of the building wakes up first. "+
   "The gossip desk has no confirmed production changes.",
   "CROWD");
 }
 // The second slot is an explicitly hypothetical fan pitch. Select its
 // show and cast from completed public appearances, then rotate the premise
 // with the existing replay-safe show seed. Never invent an anonymous source.
 const candidates=shows.slice().sort((a,b)=>a.show_id.localeCompare(b.show_id));
 if(candidates.length){
  const weekKey=candidates.map(show=>show.show_id).join(":");
  let seed=2166136261;
  for(const ch of weekKey)seed=Math.imul(seed^ch.charCodeAt(0)!,16777619);
  const talk=candidates[(seed>>>0)%candidates.length]!;
  const appeared=[...new Set([...angles.filter(a=>a.show_id===talk.show_id&&a.authored_outcome==="HAPPENS")
   .flatMap(a=>storyPeople(a.story_json,false)),
   ...bouts.filter(b=>b.show_id===talk.show_id).flatMap(b=>participants(b.payload))]
   .map(id=>names.get(id)).filter((x):x is string=>!!x))].sort();
  if(appeared.length&&(seed>>>0)%5!==0){
   const lead=appeared[(seed>>>8)%appeared.length]!;
   const second=appeared.find(person=>person!==lead);
   const event=talk.show_name,company=talk.promotion_name;
   const pitches=[
    ["Could "+lead+" get an entrance without music?","A silent walk at "+company+" would give the crowd the whole soundtrack. Would the room fill it?"],
    ["What would "+lead+" put on a shirt?","Our merchandise theory after "+event+": one enormous arrow pointing at the wearer. The pose would have to do the selling."],
    ["Could "+lead+" switch to a one-minute interview?","What if "+company+" handed over a microphone with a visible countdown and let the pauses do the work?"],
    ["Could "+lead+" make a mascot part of the act?","Imagine a tiny belt for an inflatable mascot at "+company+". It could have the entrance of a champion and the footwork of a traffic cone."],
    ["Would "+lead+" make a good guest commentator?","Our theory is that one match at the desk would let "+lead+" show a different side to the crowd after "+event+"."],
    ["What if "+lead+" chose the entrance music?","Could an awkward ballroom tune give "+company+" its funniest opening? It would take a very straight face."],
    ["Could "+lead+" host a wrestling quiz?","The desk's fantasy booking after "+event+" is a quiz with a cardboard title and a challenge to the scoring after every round."],
    ["Would "+lead+" take the cheap seats?","What if the first interview after "+event+" started from the back row and made the front row do the walking for once?"],
    ...(second?[
     ["Could "+lead+" and "+second+" work as a tag team?","Our odd-couple theory for "+company+": put them in one corner and see whether they can agree on anything before the first tag."],
     ["Could "+lead+" and "+second+" build the strangest stable in "+company+"?","Imagine those two recruiting by audition. How long before the applicants start interviewing them?"],
     ["Could "+second+" manage "+lead+" for a night?","One microphone and two radically different ideas of what a manager should do. Imagine the first time the advice gets ignored."],
     ["Could "+lead+" use a reset after "+event+"?","Try one simple motive and make "+second+" the awkward person who can test it. The loyalty would have to be earned on screen."],
     ["Could "+lead+" and "+second+" trade entrances?","Imagine both trying to keep a straight face after swapping music and timing. The entrance ramp at "+company+" might win the argument."]
    ]:[])
   ];
   const premiseSeed=Math.imul(seed^(seed>>>16),0x45d9f3b)>>>0;
   const [headline,summary]=pitches[weeklyRumourPremise(premiseSeed,pitches.length,weekIndex)]!;
   add("DIRT",talk,"wild:"+talk.show_id,headline!,summary!+" The desk is speculating.","EVENT");
  }
 }
 // A maximum of two fictional dirt stories, persisted with official facts
 // in the same replay-safe World Lock transaction. This is narrative colour,
 // never an actual disciplinary event or new simulation consequence.
 return [...official,...dirt.filter(x=>!x.key.startsWith("wild:")).slice(0,1),
  ...dirt.filter(x=>x.key.startsWith("wild:")).slice(0,1)];

}
export async function publishCertifiedWorldNews(tx:SqlRows,worldId:string,year:number,week:number){
 if(!worldId||worldId.length>200||!Number.isSafeInteger(year)||year<1||
  !Number.isSafeInteger(week)||week<1||week>52)throw new Error("Invalid World news week");
 const certified=await tx.query<{certified_promotions:number;seed:string|number;opening_news:OpeningStory[]|null}>(`
  SELECT seal.certified_promotions,w.seed,CASE WHEN w.year=1 AND w.week=1 THEN w.opening_news END AS opening_news FROM ppw_week_resolution_seals seal
  JOIN ppw_worlds w ON w.world_id=seal.world_id AND w.phase='RESOLVING'
   AND w.year=seal.year AND w.week=seal.week
  WHERE seal.world_id=$1 AND seal.year=$2 AND seal.week=$3`,[worldId,year,week]);
 if(certified.length!==1||certified[0]!.certified_promotions<1)
  throw new Error("World news cannot precede certification");
 const weekIndex=(year-1)*52+week-1;
 const era=industryEraAt(certified[0]!.seed,weekIndex);
 const begun=await tx.query<{world_id:string;media:boolean;challenges:boolean;territory:boolean;dark:boolean}>(`
  WITH era_record AS (
   INSERT INTO ppw_industry_eras(world_id,started_week_index,recorded_week_index,ends_week_index,trend,climate_basis_points)
   SELECT $1::text,$4::integer,$5::integer,$6::integer,$7::text,$8::smallint
   WHERE NOT EXISTS(SELECT FROM ppw_industry_eras WHERE world_id=$1 AND started_week_index=$4)
   ON CONFLICT DO NOTHING
  )
  INSERT INTO ppw_world_news_weeks(world_id,year,week)
  VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING world_id, EXISTS(
   SELECT 1 FROM ppw_media_plays m WHERE m.world_id=$1 AND m.outcome IS NULL
    AND m.due_week BETWEEN ($2-1)*52+$3-1 AND ($2-1)*52+$3) AS media,
    EXISTS(SELECT FROM ppw_ratings_challenges c WHERE c.world_id=$1
     AND (c.status='ACTIVE' AND c.end_week=$5 OR c.status='INVITED' AND c.start_week=$5+1)) AS challenges,
    ${territoryWorkSql("$5::integer")} AS territory,
    ${darkMatchWorkSql("$5::integer")} AS dark`,[worldId,year,week,era.start,weekIndex,era.end,era.trend,era.climate]);
 if(!begun.length)return {published:false,awards:0,stories:0};
 const shows=await tx.query<Broadcast>(`
  SELECT c.show_id,c.promotion_id,p.name AS promotion_name,
   COALESCE(d.show_name,CASE WHEN d.booking_class='PREMIUM'
    THEN 'Premium event' ELSE 'Weekly show' END) AS show_name,
   c.crowd_response,d.booking_class,partner.name AS partner_name,
   EXISTS(SELECT FROM ppw_promotion_controls pc WHERE pc.world_id=c.world_id
    AND pc.promotion_id=c.promotion_id AND pc.active) AS human,
   (SELECT e.ppv_buys FROM ppw_show_economics e WHERE e.world_id=c.world_id AND e.show_id=c.show_id
    AND e.promotion_id=c.promotion_id AND e.audience_format='PPV') AS ppv_buys
  FROM ppw_completed_shows c
  JOIN ppw_booking_drafts d ON d.world_id=c.world_id AND d.draft_id=c.show_id
   AND d.promotion_id=c.promotion_id AND d.status='SUBMITTED'
  JOIN ppw_promotions p ON p.world_id=c.world_id AND p.promotion_id=c.promotion_id
  LEFT JOIN ppw_shared_supershows joint ON joint.world_id=c.world_id AND joint.show_id=c.show_id
   AND joint.status='CERTIFIED'
  LEFT JOIN ppw_promotions partner ON partner.world_id=c.world_id AND partner.promotion_id=joint.promotion_b
  WHERE c.world_id=$1 AND c.year=$2 AND c.week=$3
  ORDER BY c.promotion_id,c.show_id LIMIT 257`,[worldId,year,week]);
 if(shows.length>256)throw new Error("World news show limit exceeded");
 const sources=new Map(shows.map(s=>[s.show_id,s]));
 const matches=await tx.query<{show_id:string;slot_id:string;position:number;
   rating_stars:string|number|null;match_crowd:string|number;payload:unknown;actual_finish:string;actual_winner_side:string|null;
   audience_reason:string|null;audience_performer:PerformerCrowdResponse|null;replay_moment:MatchBeat|null;
   contender_title_name:string|null}>(`
   SELECT m.show_id,m.match_id AS slot_id,m.position,
    f.rating_stars,m.crowd_response AS match_crowd,slot.payload,m.actual_finish,m.actual_winner_side,
    contender_title.name AS contender_title_name,
    jsonb_path_query_first(e.evidence_json,'$.narration ? (@.v == 1).beats[*] ? (
     @.kind == "NEAR_FALL" || @.kind == "HOT_TAG" || @.kind == "FINISHER")') AS replay_moment,
    reaction.fact->>'reason' AS audience_reason,
    jsonb_path_query_first(reaction.fact,'$.performers[*] ? (@.kind == "RALLY" || @.kind == "HEEL_CHEERS" || @.kind == "PUSHBACK")') AS audience_performer
   FROM ppw_completed_shows c
   JOIN ppw_completed_show_matches m ON m.world_id=c.world_id AND m.show_id=c.show_id
   CROSS JOIN LATERAL (SELECT jsonb_path_query_first(c.receipt_json,
    '$.matches[*] ? (@.matchId == $slot).audienceReaction',jsonb_build_object('slot',m.match_id)) AS fact) reaction
   JOIN ppw_card_slots slot ON slot.world_id=m.world_id
    AND slot.draft_id=m.show_id AND slot.slot_id=m.match_id
   LEFT JOIN ppw_championships contender_title ON contender_title.world_id=c.world_id
    AND contender_title.promotion_id=c.promotion_id
    AND contender_title.championship_id=slot.payload->'contenderStakes'->>'championshipId'
   LEFT JOIN ppw_completed_match_evidence e ON e.world_id=m.world_id AND e.show_id=m.show_id AND e.match_id=m.match_id
   LEFT JOIN ppw_completed_match_report_facts f ON f.world_id=m.world_id
    AND f.show_id=m.show_id AND f.match_id=m.match_id
   WHERE c.world_id=$1 AND c.year=$2 AND c.week=$3
   ORDER BY m.show_id,m.position LIMIT 3001`,[worldId,year,week]);
 const segments=await tx.query<{show_id:string;slot_id:string;position:number;kind:string;
   authored_outcome:string;angle_crowd:string|number;story_json:unknown;title_announcement:boolean;return_preview:boolean}>(`
   SELECT a.show_id,a.slot_id,a.position,a.kind,a.authored_outcome,
    a.crowd_response AS angle_crowd,a.story_json,
    coalesce(slot.payload->'scene'->>'purpose'='ANNOUNCE_TITLE_OPPORTUNITY',false) AS title_announcement,
    coalesce(a.kind='VIDEO_PACKAGE' AND slot.payload->>'videoPurpose'='RETURN_HYPE',false) AS return_preview
   FROM ppw_completed_shows c
   JOIN ppw_completed_show_segments a ON a.world_id=c.world_id AND a.show_id=c.show_id
   LEFT JOIN ppw_card_slots slot ON slot.world_id=a.world_id AND slot.draft_id=a.show_id AND slot.slot_id=a.slot_id
   WHERE c.world_id=$1 AND c.year=$2 AND c.week=$3
   ORDER BY a.show_id,a.position LIMIT 3001`,[worldId,year,week]);
 const changes=await tx.query<{show_id:string;slot_id:string;title_name:string;championship_id:string;
   winner_name:string|null;prior_reign_id:string|null;prior_holder_name:string|null;prior_defences:number|null;unified:boolean;team_winner:boolean}>(`
   SELECT x.show_id,x.slot_id,x.championship_id,
    CASE WHEN x.contest_kind='INTERIM' THEN 'Interim '||t.name ELSE t.name END AS title_name,x.prior_reign_id,
    coalesce(person.name,team.name) AS winner_name,x.winner_team_id IS NOT NULL AS team_winner,
    coalesce(previous_person.name,previous_team.name) AS prior_holder_name,
    previous.defenses AS prior_defences,x.unification_defences IS NOT NULL AS unified
   FROM ppw_completed_shows c
   JOIN ppw_championship_contests x ON x.world_id=c.world_id
    AND x.show_id=c.show_id AND (x.title_changed OR x.unification_defences IS NOT NULL)
   JOIN ppw_championships t ON t.world_id=x.world_id
    AND t.promotion_id=x.promotion_id AND t.championship_id=x.championship_id
   LEFT JOIN ppw_people person ON person.world_id=x.world_id
    AND person.person_id=x.winner_person_id
   LEFT JOIN ppw_tag_teams team ON team.world_id=x.world_id
    AND team.team_id=x.winner_team_id
   LEFT JOIN ppw_championship_reigns previous ON previous.world_id=x.world_id
    AND previous.promotion_id=x.promotion_id AND previous.championship_id=x.championship_id
    AND previous.reign_id=x.prior_reign_id
   LEFT JOIN ppw_people previous_person ON previous_person.world_id=previous.world_id
    AND previous_person.person_id=previous.person_id
   LEFT JOIN ppw_tag_teams previous_team ON previous_team.world_id=previous.world_id
    AND previous_team.team_id=previous.team_id
   WHERE c.world_id=$1 AND c.year=$2 AND c.week=$3
   ORDER BY x.show_id,x.slot_id LIMIT 501`,[worldId,year,week]);
 if(matches.length>3000||segments.length>3000||changes.length>500)
  throw new Error("World news results exceed safe batch");
 const join=<T extends {show_id:string}>(rows:readonly T[]):(T&Broadcast)[]=>
  rows.flatMap(row=>{const show=sources.get(row.show_id);return show?[{...show,...row}]:[];});
 const bouts=join(matches),angles=join(segments),titles=join(changes);
 // Only completed finals certified this very week: never read private future
 // fixtures or accept a drafted outcome as an actual winner.
 const tournamentFinals=await tx.query<TournamentFinal>(`
  SELECT t.tournament_id,t.name AS tournament_name,t.division,
   t.entrants_count,t.format,coalesce(t.winner_person_id,t.winner_team_id) AS winner_person_id,
   coalesce(p.name,winner_team.name) AS winner_name,
   c.show_id,c.promotion_id,company.name AS promotion_name,
   COALESCE(d.show_name,'Completed show') AS show_name,
   c.crowd_response,d.booking_class,b.slot_id,
   facts.rating_stars::double precision AS final_rating_stars,
   (SELECT count(*)::integer FROM ppw_tournaments prior
    WHERE prior.world_id=t.world_id AND prior.promotion_id=t.promotion_id
     AND prior.division=t.division AND prior.format=t.format AND prior.status='COMPLETE'
     AND prior.tournament_id<>t.tournament_id
     AND lower(regexp_replace(btrim(prior.name),'\\s+',' ','g'))=
      lower(regexp_replace(btrim(t.name),'\\s+',' ','g'))) AS prior_editions,
   ARRAY(SELECT DISTINCT (history.created_week_index/52+1)::integer
    FROM ppw_tournaments history
    WHERE history.world_id=t.world_id
     AND history.promotion_id=t.promotion_id
     AND history.division=t.division AND history.format=t.format AND history.status='COMPLETE'
     AND lower(regexp_replace(btrim(history.name),'\\s+',' ','g'))=
      lower(regexp_replace(btrim(t.name),'\\s+',' ','g'))
    ORDER BY 1 DESC LIMIT 30) AS series_years
  FROM ppw_completed_shows c
  JOIN ppw_booking_drafts d ON d.world_id=c.world_id
   AND d.draft_id=c.show_id AND d.promotion_id=c.promotion_id
   AND d.status='SUBMITTED'
  JOIN ppw_tournament_bouts b ON b.world_id=c.world_id
   AND b.promotion_id=c.promotion_id AND b.show_id=c.show_id
  JOIN ppw_tournaments t ON t.world_id=b.world_id
   AND t.promotion_id=b.promotion_id
   AND t.tournament_id=b.tournament_id AND t.status='COMPLETE'
   AND b.bout_no=coalesce(t.completion_bout_no,t.entrants_count-1)
   AND b.resolved_week_index=($2::integer-1)*52+$3::integer-1
  JOIN ppw_completed_show_matches m ON m.world_id=b.world_id
   AND m.show_id=b.show_id AND m.match_id=b.slot_id
  LEFT JOIN ppw_people p ON p.world_id=t.world_id AND p.person_id=t.winner_person_id
  LEFT JOIN ppw_tag_teams winner_team ON winner_team.world_id=t.world_id AND winner_team.team_id=t.winner_team_id
  JOIN ppw_promotions company ON company.world_id=c.world_id
   AND company.promotion_id=c.promotion_id
  LEFT JOIN ppw_completed_match_report_facts facts ON facts.world_id=b.world_id
   AND facts.show_id=b.show_id AND facts.match_id=b.slot_id
  WHERE c.world_id=$1 AND c.year=$2 AND c.week=$3
  ORDER BY c.show_id,t.tournament_id LIMIT 257`,[worldId,year,week]);
 if(tournamentFinals.length>256)throw new Error("World news tournament limit exceeded");
 const ids=[...new Set([...bouts.flatMap(b=>participants(b.payload)),
  ...angles.flatMap(a=>storyPeople(a.story_json))])].slice(0,6000);
 const people=ids.length?await tx.query<{
  person_id:string;name:string;career_stage:string|null}>(`
  SELECT person_id,name,career_stage FROM ppw_people WHERE world_id=$1
  AND person_id=ANY($2::text[])`,[worldId,ids]):[];
 const names=new Map(people.map(p=>[p.person_id,p.name]));
 const stages=new Map(people.filter(p=>p.career_stage!==null)
  .map(p=>[p.person_id,p.career_stage!]));
 const featuredPositions=new Map<string,number[]>();
 for(const bout of bouts){
  // The matches query is already in ascending card order. Keep only two
  // positions per show so a premium opener cannot clinch the breakthrough.
  const positions=featuredPositions.get(bout.show_id)??[];
  if(positions.length===2)positions.shift();
  positions.push(bout.position);
  featuredPositions.set(bout.show_id,positions);
 }
 const breakthroughCandidates:BreakthroughCandidate[]=bouts.flatMap(bout=>{
  const featured=featuredPositions.get(bout.show_id)??[];
  if(Number(bout.rating_stars)<3.25||Number(bout.match_crowd)<72||
   ["INJURY_STOPPAGE","NO_CONTEST","DOUBLE_DQ","DOUBLE_COUNT_OUT"].includes(bout.actual_finish??"")||
   (bout.booking_class==="PREMIUM"?!featured.includes(bout.position):bout.position!==featured.at(-1)))return [];
  const performers=participants(bout.payload);
  const contributor=bout.audience_performer?.kind==="RALLY"||bout.audience_performer?.kind==="HEEL_CHEERS"?
   bout.audience_performer.personId:
   bout.replay_moment?.kind==="FINISHER"?bout.replay_moment.person:
   bout.replay_moment?.kind==="HOT_TAG"?bout.replay_moment.in:null;
  const eligible=performers.length===2?performers:contributor&&performers.includes(contributor)?[contributor]:[];
  return eligible.flatMap(personId=>{
   const personName=names.get(personId);
   return personName&&stages.get(personId)==="PROSPECT"?[{
    personId,personName,promotionId:bout.promotion_id,promotionName:bout.promotion_name,
    showId:bout.show_id,showName:bout.show_name,slotId:bout.slot_id
   }]:[];
  });
 });
 const breakthroughs=await recordCareerBreakthroughs(tx,worldId,year,week,breakthroughCandidates);
 const careerNews:WorldNewsStory[]=breakthroughs.slice(0,3).map(earned=>({
  key:"breakthrough:"+earned.personId,desk:"OFFICIAL",certainty:"CONFIRMED",
  promotionId:earned.promotionId,promotionName:earned.promotionName,
  showId:earned.showId,sourceKind:"MATCH",
  title:earned.personName+" breaks through at "+earned.showName,
  summary:"A featured performance capped three separate weeks of strong crowd response for "+
   earned.promotionName+"."
 }));
 const leadCareer=breakthroughs[0];
 if(leadCareer)careerNews.push({
  key:"rumour:breakthrough:"+leadCareer.personId,desk:"DIRT",certainty:"SPECULATION",
  promotionId:leadCareer.promotionId,promotionName:leadCareer.promotionName,showId:leadCareer.showId,sourceKind:"EVENT",
  title:"How much bigger is the next spot for "+leadCareer.personName+"?",
  summary:"The reception at "+leadCareer.showName+" has started talk of a bigger match. No booking has been confirmed."
 });
 const awards=chooseWeeklyAwards(bouts,angles,names);
 const announced=await recordPublicCareerAnnouncements(tx,worldId,year,week,
  [...new Set(segments.filter(s=>s.title_announcement).map(s=>s.show_id))]);
 const jointNews=shows.flatMap(show=>show.partner_name?[{
  key:"event:shared:"+show.show_id,desk:"OFFICIAL",certainty:"CONFIRMED",promotionId:show.promotion_id,
  promotionName:show.promotion_name+" & "+show.partner_name,showId:show.show_id,
  title:show.promotion_name+" and "+show.partner_name+" present "+show.show_name,
  summary:"The two promotions co-promoted one premium event at "+show.show_name+".",
  sourceKind:"EVENT"
 } satisfies WorldNewsStory]:[]);
 const firstShow=shows[0];
 const eraNews:WorldNewsStory[]=
  firstShow&&era.start===weekIndex&&weekIndex>0?[{
   key:"industry:era:"+weekIndex,desk:"OFFICIAL",certainty:"CONFIRMED",sourceKind:"EVENT",
   promotionId:firstShow.promotion_id,promotionName:firstShow.promotion_name,showId:firstShow.show_id,
   title:"Wrestling enters the "+era.name,
   summary:era.name+" began in Year "+year+", Week "+week+".",
  }]:[];
 const composed=[...eraNews,...jointNews,...announced,...careerNews,...composeWorldNews(bouts,angles,shows,titles,names,tournamentFinals,stages,(year-1)*52+week-1)];
 // MPR11.9: the Wire always covers the player-run promotions.
 const humanShows=shows.filter(s=>s.human&&!s.partner_name).map(s=>{
  const rated=bouts.filter(b=>b.show_id===s.show_id&&b.rating_stars!==null);
  return {showId:s.show_id,promotionId:s.promotion_id,promotionName:s.promotion_name,
   showName:s.show_name,crowd:Number(s.crowd_response),premium:s.booking_class==="PREMIUM",
   averageStars:rated.length?rated.reduce((n,b)=>n+Number(b.rating_stars),0)/rated.length:null};
 });
 const weeklyStories=[...humanWeekNews({weekIndex:(year-1)*52+week-1,shows:humanShows,
  coveredPromotionIds:new Set(composed.filter(x=>x.desk==="OFFICIAL").map(x=>x.promotionId))}),...composed];
 // Last week's PUBLIC, already published press words only. This indexed,
 // World-Lock-only read never touches private drafts, wrestler DMs or the
 // user's News screen. The two-human case is bounded to four source rows.
 const previousIndex=(year-1)*52+week-2;
 const prev={year:Math.floor(previousIndex/52)+1,week:previousIndex%52+1};
 const priorPress=year===1&&week===1?[]:await tx.query<{
  year:number;week:number;promotion_id:string;show_id:string;title:string}>(`
  SELECT year,week,promotion_id,show_id,title FROM ppw_world_news_items
  WHERE world_id=$1 AND year=$2 AND week=$3 AND desk='OFFICIAL'
   AND story_key LIKE 'press:official:%'
  ORDER BY promotion_id,story_key LIMIT 5`,[worldId,prev.year,prev.week]);
 const pressFollowups=composePostPressFollowthrough({
  year,week,previousPress:priorPress.map(x=>({
   year:x.year,week:x.week,promotionId:x.promotion_id,
   showId:x.show_id,title:x.title})),
  currentShows:shows.map(s=>({showId:s.show_id,promotionId:s.promotion_id,
   promotionName:s.promotion_name,showName:s.show_name})),
  publishedStories:weeklyStories
 });
 const rumourEdition=await continueWorldRumours(tx,worldId,year,week,weeklyStories);
 // The edition curates a bounded selection of public signings. All settled
 // signings remain in the ledger, including on weeks with large renewal queues.
 const signings=await tx.query<{event_id:string;event_type:ConfirmedWorldSigning["eventType"];
  person_name:string;promotion_id:string;promotion_name:string;headliner:boolean}>(`
  SELECT e.event_id::text AS event_id,e.event_type,
    person.name AS person_name,p.promotion_id,p.name AS promotion_name,
   coalesce(greatest(person.popularity,person.recognition)>=75,false) AND e.event_type<>'EMERGENCY_TALENT_SIGNED' AS headliner
  FROM ppw_ledger_events e
  JOIN ppw_people person ON person.world_id=e.world_id
   AND person.person_id=e.payload->>'personId'
  JOIN ppw_promotions p ON p.world_id=e.world_id
   AND p.promotion_id=e.payload->>'promotionId'
  WHERE e.world_id=$1 AND e.year=$2 AND e.week=$3
   AND e.event_type IN ('CONTRACT_SIGNED','AI_STRATEGIC_TALENT_SIGNED',
    'EMERGENCY_TALENT_SIGNED')
  ORDER BY person.popularity DESC NULLS LAST,e.event_id ASC LIMIT 32`,
  [worldId,year,week]);
 const publicSignings=composeConfirmedSigningNews(signings.map(e=>({
  eventId:e.event_id,eventType:e.event_type,personName:e.person_name,
  promotionId:e.promotion_id,promotionName:e.promotion_name,headliner:e.headliner
 })));
 const programmes=await readCertifiedProgrammeNews(tx,worldId,year,week);
 const media=begun[0]!.media?await resolveStrategicMedia(tx,worldId,year,week):[];
 const road=begun[0]!.territory?await settleTerritoryWeek(tx,worldId,weekIndex):[];
 if(begun[0]!.dark)await settleDarkMatches(tx,worldId,weekIndex);
 const challenges=begun[0]!.challenges?await settleRatingsChallenges(tx,worldId,weekIndex):[];
 const opening=(certified[0]!.opening_news??[]).map(story=>({...story,showId:"",sourceKind:"EVENT" as const}));
 const openingKeys=new Set(opening.map(story=>story.key));
 const sharedSigningKeys=new Set(opening.filter(s=>s.key.startsWith("opening:shared-signing:"))
  .flatMap(s=>s.key.slice("opening:shared-signing:".length).split(",").map(eventId=>"signing:"+eventId)));
 const stories=[...challenges,...road,...opening,...publicSignings.filter(story=>!openingKeys.has(story.key)&&!sharedSigningKeys.has(story.key)),...programmes,...rumourEdition,...pressFollowups,...media];
 if(awards.length)await tx.query(`
  INSERT INTO ppw_world_news_awards(world_id,year,week,kind,
   promotion_id,promotion_name,show_id,show_name,slot_id,title,
   people_names,person_ids,rating,rating_unit)
  SELECT $1,$2,$3,x.kind,x.promotion_id,x.promotion_name,x.show_id,
   x.show_name,x.slot_id,x.title,x.people_names,x.person_ids,x.rating,x.rating_unit
  FROM jsonb_to_recordset($4::jsonb) AS x(kind text,promotion_id text,
   promotion_name text,show_id text,show_name text,slot_id text,title text,
   people_names text[],person_ids text[],rating numeric,rating_unit text)`,[
   worldId,year,week,JSON.stringify(awards.map(a=>({
    kind:a.kind,promotion_id:a.promotionId,promotion_name:a.promotionName,
    show_id:a.showId,show_name:a.showName,slot_id:a.slotId,title:a.title,
    people_names:a.peopleNames,person_ids:a.personIds,rating:a.rating,
    rating_unit:a.ratingUnit
   })))]);
 if(stories.length)await tx.query(`
  INSERT INTO ppw_world_news_items(world_id,year,week,story_key,desk,certainty,
   promotion_id,promotion_name,show_id,title,summary,source_kind)
  SELECT $1,$2,$3,x.story_key,x.desk,x.certainty,x.promotion_id,
   x.promotion_name,NULLIF(x.show_id,''),x.title,x.summary,x.source_kind
  FROM jsonb_to_recordset($4::jsonb) AS x(story_key text,desk text,certainty text,
   promotion_id text,promotion_name text,show_id text,title text,
   summary text,source_kind text)`,[worldId,year,week,
   JSON.stringify(stories.map(s=>({story_key:s.key,desk:s.desk,
    certainty:s.certainty,promotion_id:s.promotionId,promotion_name:s.promotionName,
    show_id:s.showId,title:s.title,summary:s.summary,source_kind:s.sourceKind})))]);
 // Shares the authoritative certification transaction and replay seal.
 await publishCertifiedWorldHeritage(tx,worldId,year,week,awards,stories);
 return {published:true,awards:awards.length,stories:stories.length};
}
