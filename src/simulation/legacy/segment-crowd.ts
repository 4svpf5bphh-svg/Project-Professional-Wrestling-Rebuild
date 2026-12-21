import {angleSceneFit} from "../../domain/angle-scene-fit.js";
/** Pure, provisional segment crowd response. Authored outcome is immutable.
 * Does not alter storylines, alignments, contracts or recorded show results.
 * Tunable first-pass parameters are explicit, not claimed as archived formulas.
 */
import {isAuthorityMatchPurpose} from "../../domain/angle-scene.js";
import {EARLY_EXILE_RETURN_CROWD_PENALTY} from "../../domain/match-stakes.js";
import {PROGRAMME_HEAT_BANDS} from "../../domain/programme-signals.js";
import {certifyMysteryReveal,hidesMysteryActor,type CertifiedMysteryReveal,type OpenMysteryAttackContext} from "../../domain/segment-mystery.js";
import {certifySegmentReturn,type CertifiedSegmentReturn,type ReturnPerformerHistory} from "../../domain/segment-return.js";
import {validateAuthoredSegments,type AuthoredSegment} from "./show-segments.js";
import {characterManagerEffect,characterManagerScene,type CharacterManagerContext} from "../../domain/character-managers.js";
export interface SegmentPerformerContext {
 personId:string;name?:string;popularity:number;presentation:number;momentum:number;
 /** Live crowd connection; legacy input without it uses popularity. */
 overness?:number;
 gimmickReception?:number;
 recognition?:number;
 alignment?:string|null;primaryStyle?:string|null;
 localFollowing?:number|null;
}
export interface SegmentCrowdContext {
 segment:AuthoredSegment;performers:readonly SegmentPerformerContext[];
 storylineHeat:number;repetitionCount:number;earnedFinale?:boolean;blueprintId?:string|null;
 characterManagers?:readonly CharacterManagerContext[];
 returnContext?:{currentWeekIndex:number;histories:readonly ReturnPerformerHistory[]};
 /** True when a SURPRISE_RETURN breaks an active Loser Leaves Town exile early. */
 earlyExileReturn?:boolean;
 mysteryContext?:{currentWeekIndex:number;openAttacks:readonly OpenMysteryAttackContext[]};
 /** Existing promotion owner display name when staging an authority ruling. */
 authorityName?:string|null;
}
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const round1=(n:number)=>Math.round(n*10)/10;
export function onScreenSegmentPeople(segment:AuthoredSegment,reveal?:CertifiedMysteryReveal):string[]{
 const absentTarget=segment.targetPresence==="MENTIONED"||
  (segment.targetPresence===undefined&&["PROMO","INTERVIEW","CHALLENGE"].includes(segment.kind));
 return [...(hidesMysteryActor(segment.scene?.purpose,reveal)?[]:segment.actorIds),
  ...(absentTarget?[]:segment.targetIds)];
}
const baseByKind:Record<AuthoredSegment["kind"],number>={
 PROMO:2,INTERVIEW:2,CONFRONTATION:4,CHALLENGE:3,CELEBRATION:2,
 ATTACK:3,INTERRUPTION:3,RESCUE:4,POST_MATCH_ASSAULT:4,TURN:4,CONTRACT_SIGNING:2,INTERFERENCE:2,
 DEBUT:5,VIDEO_PACKAGE:0,STABLE_INVITATION:3,STABLE_EXIT:3,STABLE_RECONCILIATION:4,
};
const videoByPurpose:Record<NonNullable<AuthoredSegment["videoPurpose"]>,number>={
 DEBUT_HYPE:2,RETURN_HYPE:2,WRESTLER_HYPE:0,FEUD_RECAP:1,EVENT_PROMO:1,
};
export function evaluateAuthoredSegmentCrowd(
 contexts:readonly SegmentCrowdContext[],
):readonly {slotId:string;position:number;crowdResponse:number;
 /** A separate certified promo/angle execution rating; not audience size. */
 ratingStars:number;
 managerSupport?:NonNullable<ReturnType<typeof characterManagerEffect>>;
 certifiedReturn?:CertifiedSegmentReturn;
 certifiedReveal?:CertifiedMysteryReveal;
 outcome:AuthoredSegment["outcome"];components:{
  performer:number;storyline:number;kind:number;repetition:number;
 }}[]{
 if(contexts.length===0)return [];
 const people=new Set(contexts.flatMap(x=>x.performers.map(p=>p.personId)));
 validateAuthoredSegments(contexts.map(x=>x.segment),people);
 return contexts.map(({segment,performers,storylineHeat,repetitionCount,characterManagers,blueprintId,returnContext,mysteryContext,earlyExileReturn})=>{
  if(!Number.isFinite(storylineHeat)||storylineHeat<0||storylineHeat>100||
   !Number.isSafeInteger(repetitionCount)||repetitionCount<0||
   performers.length===0||performers.length>40||
   new Set(performers.map(p=>p.personId)).size!==performers.length||
   performers.some(p=>!p.personId||
    [p.popularity,p.presentation,p.momentum,p.overness??p.popularity,p.gimmickReception??50].some(n=>
     !Number.isFinite(n)||n<0||n>100)))
   throw new Error("Invalid segment crowd context");
  // A named target in a solo PROMO may be mentioned, not present on camera.
  // Never count their star power or presentation as part of the segment.
  const certifiedReveal=mysteryContext?certifyMysteryReveal({
   segment,currentWeekIndex:mysteryContext.currentWeekIndex,
   openAttacks:mysteryContext.openAttacks,performers,
  }):null;
  const hiddenActor=hidesMysteryActor(segment.scene?.purpose,certifiedReveal);
  const ids=onScreenSegmentPeople(segment,certifiedReveal??undefined);
  const required=hiddenActor?[...segment.actorIds,...ids]:ids;
  if(required.length===0||required.some(id=>!performers.some(p=>p.personId===id)))
   throw new Error("Missing segment participant");
  const featured=performers.filter(p=>ids.includes(p.personId));
  // Never emit ringside manager attribution on a mystery attack, which would leak the attacker.
  const manager=segment.outcome==="HAPPENS"&&!hiddenActor&&
   characterManagers?.length&&characterManagerScene(segment.kind)?characterManagerEffect(
    characterManagers,segment.actorIds,ids,new Map(featured.map(p=>[p.personId,p.presentation]))):null;
  const delivery=featured.length?featured.reduce((sum,p)=>
   sum+p.presentation*0.72+p.momentum*0.28,0)/featured.length:50;
  const performer=featured.length?featured.reduce((n,p)=>n+
   p.popularity*0.22+(p.overness??p.popularity)*0.23+
   p.presentation*0.4+p.momentum*0.15,0)/featured.length:50;
  const storyline=(storylineHeat-50)*0.14;
  // A live arrival is scripted by the booker. Its presentation and chosen
  // purpose shape reception, but never replace the arrival or invent a rival.
  const debut=segment.kind==="DEBUT"&&segment.creativeBeat?.kind==="DEBUT"?
   segment.creativeBeat:null;
  const arrivalFit=debut?(
   (debut.presentation==="SURPRISE_REVEAL"?1:0)+
   (debut.objective==="ESTABLISH_STAR"?(performer<70?2:0):
    debut.objective==="BUILD_EXCITEMENT"?1:
    debut.objective==="CREATE_MYSTERY"?
     (debut.presentation==="SURPRISE_REVEAL"?2:0):
    debut.objective==="UNSETTLE_RIVAL"?(storylineHeat>=PROGRAMME_HEAT_BANDS.debutDisruption?2:-1):
    debut.objective==="REIGNITE_PROGRAMME"?(storylineHeat>=PROGRAMME_HEAT_BANDS.debutReignite?3:-2):0)
  ):0;
  const reception=featured.length?featured.reduce((sum,p)=>sum+(p.gimmickReception??50),0)/featured.length:50;
  const lead=featured.find(p=>p.personId===segment.actorIds[segment.kind==="RESCUE"?1:0]);
  const sceneFit=segment.scene&&segment.outcome==="HAPPENS"?angleSceneFit({
   kind:segment.kind,scene:segment.scene,heat:storylineHeat,blueprintId,lead,delivery,reception,
  }).impact:0;
  const certifiedReturn=returnContext?certifySegmentReturn({
   segment,currentWeekIndex:returnContext.currentWeekIndex,
   histories:returnContext.histories,performers:featured,storylineHeat,
  }):null;
  const authorityPop=segment.outcome==="HAPPENS"&&isAuthorityMatchPurpose(segment.scene?.purpose)?
   (storylineHeat>=PROGRAMME_HEAT_BANDS.hot?2:storylineHeat>=PROGRAMME_HEAT_BANDS.building?1:0):0;
  const exilePenalty=segment.outcome==="HAPPENS"&&earlyExileReturn?EARLY_EXILE_RETURN_CROWD_PENALTY:0;
  const kind=baseByKind[segment.kind]+arrivalFit+sceneFit+(certifiedReturn?.pop??0)+(certifiedReveal?.pop??0)+authorityPop+exilePenalty+
   (segment.videoPurpose?videoByPurpose[segment.videoPurpose]:0);
  const repetition=-Math.min(14,repetitionCount*2);
  const crowdResponse=round1(clamp(performer+storyline+kind+repetition+(manager?.impact??0),0,100));
  // An angle can be expertly performed without being over with this crowd.
  // Grade execution/presentation, coherent story stakes and originality
  // separately from the popularity-led crowd metric. Star grades are
  // quarter-step, World-certified and never supplied by generative AI.
  const craft=delivery*0.67+storylineHeat*0.20+7+
   Math.max(0,kind)*0.9-Math.min(18,repetitionCount*1.75)+(manager?.impact??0)*.8;
  const ratingStars=Math.round(clamp(craft/20,0,5)*4)/4;
  return {slotId:segment.slotId,position:segment.position,crowdResponse,
   ratingStars,...(manager?{managerSupport:{...manager,impact:round1(manager.impact)}}:{}),
   ...(certifiedReturn?{certifiedReturn}:{}),
   ...(certifiedReveal?{certifiedReveal}:{}),
   outcome:segment.outcome,components:{performer:round1(performer),
    storyline:round1(storyline),kind,repetition}};
 });
}
