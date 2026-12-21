import {isMysteryAttackPurpose,isRevealAttackerPurpose} from "./angle-scene.js";
import type {AuthoredSegment} from "../simulation/legacy/show-segments.js";

export type MysteryRevealReason="ALLY_OR_STABLEMATE"|"HISTORY"|"RIVALRY"|"STAR";

export interface OpenMysteryAttackContext{
 attackShowId:string;
 attackSlotId:string;
 attackWeekIndex:number;
 attackerPersonId:string;
 victimPersonId:string;
 programmeId:string|null;
 sharedAllyOrStable:boolean;
 workingFamiliarity:number;
 workingAffinity:number;
 sameActiveRivalry:boolean;
 attackerIsChampion:boolean;
}

export interface CertifiedMysteryReveal{
 attackShowId:string;
 attackSlotId:string;
 attackWeekIndex:number;
 attackerId:string;
 victimId:string;
 meaningful:boolean;
 meaningfulReason?:MysteryRevealReason;
 pop:number;
 rivalryImpactBonus:number;
}

export function hidesMysteryActor(purpose:unknown,reveal?:CertifiedMysteryReveal|null):boolean{
 return isMysteryAttackPurpose(purpose)||isRevealAttackerPurpose(purpose)&&!reveal;
}

const VALID_REASONS:readonly MysteryRevealReason[]=["ALLY_OR_STABLEMATE","HISTORY","RIVALRY","STAR"];
const validId=(value:unknown):value is string=>
 typeof value==="string"&&value.trim().length>0&&value.length<=200;

export function isCertifiedMysteryReveal(value:unknown):value is CertifiedMysteryReveal{
 if(!value||typeof value!=="object"||Array.isArray(value))return false;
 const item=value as Record<string,unknown>;
 return validId(item.attackShowId)&&validId(item.attackSlotId)&&
  typeof item.attackWeekIndex==="number"&&Number.isSafeInteger(item.attackWeekIndex)&&item.attackWeekIndex>=0&&
  validId(item.attackerId)&&validId(item.victimId)&&item.attackerId!==item.victimId&&
  typeof item.meaningful==="boolean"&&
  (item.meaningfulReason===undefined||VALID_REASONS.includes(item.meaningfulReason as MysteryRevealReason))&&
  typeof item.pop==="number"&&Number.isFinite(item.pop)&&item.pop>=3&&item.pop<=6&&
  typeof item.rivalryImpactBonus==="number"&&Number.isSafeInteger(item.rivalryImpactBonus)&&
  item.rivalryImpactBonus>=4&&item.rivalryImpactBonus<=8;
}

export function certifyMysteryReveal(input:{
 segment:AuthoredSegment;
 currentWeekIndex:number;
 openAttacks:readonly OpenMysteryAttackContext[];
 performers:readonly {personId:string;popularity:number}[];
}):CertifiedMysteryReveal|null{
 const {segment,currentWeekIndex,openAttacks,performers}=input;
 if(!isRevealAttackerPurpose(segment.scene?.purpose)||segment.outcome!=="HAPPENS")return null;
 if(!Number.isSafeInteger(currentWeekIndex)||currentWeekIndex<0)return null;
 const attackerId=segment.actorIds[0];
 if(!attackerId)return null;
 const targets=new Set(segment.targetIds);
 const matching=openAttacks
  .filter(attack=>attack.attackerPersonId===attackerId&&attack.attackWeekIndex<=currentWeekIndex)
  .sort((a,b)=>
   Number(targets.has(b.victimPersonId))-Number(targets.has(a.victimPersonId))||
   b.attackWeekIndex-a.attackWeekIndex||
   a.attackShowId.localeCompare(b.attackShowId));
 const attack=matching[0];
 if(!attack)return null;
 const popularity=performers.find(p=>p.personId===attackerId)?.popularity??50;
 let meaningfulReason:MysteryRevealReason|undefined;
 let meaningPop=0;
 let meaningImpact=0;
 if(attack.sharedAllyOrStable){
  meaningfulReason="ALLY_OR_STABLEMATE";meaningPop=2;meaningImpact=4;
 }else if(attack.workingFamiliarity>=40||attack.workingAffinity<=-20||attack.workingAffinity>=30){
  meaningfulReason="HISTORY";meaningPop=2;meaningImpact=3;
 }else if(attack.sameActiveRivalry){
  meaningfulReason="RIVALRY";meaningPop=1;meaningImpact=3;
 }else if(attack.attackerIsChampion||popularity>=75){
  meaningfulReason="STAR";meaningPop=1;meaningImpact=2;
 }
 const waitPop=currentWeekIndex-attack.attackWeekIndex>=2?1:0;
 const pop=Math.max(3,Math.min(6,3+meaningPop+waitPop));
 const rivalryImpactBonus=Math.max(4,Math.min(8,4+meaningImpact));
 return {
  attackShowId:attack.attackShowId,
  attackSlotId:attack.attackSlotId,
  attackWeekIndex:attack.attackWeekIndex,
  attackerId:attack.attackerPersonId,
  victimId:attack.victimPersonId,
  meaningful:Boolean(meaningfulReason),
  ...(meaningfulReason?{meaningfulReason}:{}),
  pop,
  rivalryImpactBonus,
 };
}
