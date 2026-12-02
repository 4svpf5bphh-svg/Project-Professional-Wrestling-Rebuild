/** Gorilla Position: deterministic, legal production decisions on certified
 * show evidence. All managers pre-authorise a policy before the one World Lock.
 * Decisions never change the scripted winner, finishing move, medical result,
 * title transfer, appearance or match/angle order. Bookers may also authorise
 * up to two conditional audibles on the exact saved card.
 */
import type {CompletedShowReceipt} from "./completed-show-receipt.js";
import type {RecordedMatchReportFact} from "../db/record-match-report-facts.js";
export const GORILLA_POLICIES=[
 "STICK_TO_CARD","USE_JUDGEMENT","FOLLOW_THE_CROWD","PROTECT_KEY_PLANS"
] as const;
export type GorillaPolicy=typeof GORILLA_POLICIES[number];
export type GorillaIncidentKind="MEDICAL_STOPPAGE"|"CROWD_DIP"|"CROWD_SURGE"|"TIME_PRESSURE";
export type GorillaChoice="PROTECT_SCRIPT"|"BRIEF_MEDICAL"|"RESET_COMMENTARY"|"LET_CROWD_BREATHE"|"TIGHTEN_TRANSITIONS";
export type GorillaCrowdDirective="DELEGATE"|"PROTECT_SCRIPT"|"RESET_COMMENTARY"|"LET_CROWD_BREATHE";
export type GorillaTimingDirective="DELEGATE"|"PROTECT_SCRIPT"|"TIGHTEN_TRANSITIONS";
export const GORILLA_AUDIBLES=["EXTEND_HOT_MATCH","RECOVER_CROWD"] as const;
export type GorillaAudible=typeof GORILLA_AUDIBLES[number];
export const MAX_GORILLA_AUDIBLES=2;
export interface GorillaMatchInstruction{
 matchId:string;protectScript:boolean;
 crowdChoice:GorillaCrowdDirective;timingChoice:GorillaTimingDirective;
 audible?:GorillaAudible|null;
}
export interface GorillaIncident{
 matchId:string;position:number;kind:GorillaIncidentKind;
 evidence:string;legalChoices:readonly GorillaChoice[];
 choice:GorillaChoice;reason:string;transitionMinutesSaved?:number;
}
export interface GorillaAudibleDecision{
 matchId:string;position:number;audible:GorillaAudible;applied:boolean;
 reason:string;extraMinutes:number;crowdImpact:number;extraFatigue:number;
}
export interface GorillaRunningTime {
 bookingClass:"REGULAR"|"PREMIUM";angleMinutes:number;
 extendableMatches:ReadonlySet<string>;
}
export interface GorillaShowLog{
 policy:GorillaPolicy;staffId:string|null;staffName:string;
 incidents:readonly GorillaIncident[];
 audibles?:readonly GorillaAudibleDecision[];
 crowdAdjustment:number;crowdBefore:number;crowdAfter:number;
 guarantees:readonly ["SCRIPTED_WINNERS_UNCHANGED","FINISHES_UNCHANGED","MEDICAL_EVIDENCE_UNCHANGED"];
}
export interface GorillaAgent{
 staffId:string;name:string;craft:number;people:number;reliability:number;
}
const bounded=(n:number)=>Number.isFinite(n)&&n>=0&&n<=100;
const round=(n:number)=>Math.round(n*10)/10;
export function planGorillaPosition(
 receipt:CompletedShowReceipt,facts:readonly RecordedMatchReportFact[],
 policy:GorillaPolicy,agent:GorillaAgent|null,
 instructions:readonly GorillaMatchInstruction[]=[],
 runningTime?:GorillaRunningTime,
):GorillaShowLog{
 if(!GORILLA_POLICIES.includes(policy)||
  receipt.matches.length!==facts.length||
  new Set(facts.map(f=>f.matchId)).size!==facts.length||
  !bounded(receipt.crowdResponse)||
  !receipt.matches.every(m=>bounded(m.crowdResponse)&&
   facts.some(f=>f.matchId===m.matchId)))
  throw new Error("Gorilla Position requires complete certified match evidence");
 if(instructions.length>100||new Set(instructions.map(i=>i.matchId)).size!==instructions.length||
  instructions.some(i=>!receipt.matches.some(m=>m.matchId===i.matchId)))
  throw new Error("Unrecognized Gorilla match instructions");
 const approved=instructions.filter(i=>i.audible!=null);
 if(approved.length>MAX_GORILLA_AUDIBLES||approved.some(i=>!GORILLA_AUDIBLES.includes(i.audible!)))
  throw new Error("A show can have up to two tactical audibles");
 if(agent&&(!bounded(agent.craft)||!bounded(agent.people)||!bounded(agent.reliability)))
  throw new Error("Gorilla Position requires verified staff competencies");
 const instructionByMatch=new Map(instructions.map(i=>[i.matchId,i]));
 const incidents:GorillaIncident[]=[];
 const audibles:GorillaAudibleDecision[]=[];
 const factByMatch=new Map(facts.map(f=>[f.matchId,f]));
 const originalMatchMinutes=facts.reduce((sum,f)=>sum+f.actualMinutes,0);
 const bookedMatchMinutes=facts.reduce((sum,f)=>sum+(f.plannedMinutes??f.actualMinutes),0);
 const angleMinutes=runningTime?.angleMinutes??0;
 const airtime=runningTime?.bookingClass==="REGULAR"?120:bookedMatchMinutes+angleMinutes;
 // Entrances and commercial transitions can use at most four minutes
 // of the unallocated television window. No authored slot is removed.
 let transitionMinutes=runningTime?.bookingClass==="REGULAR"?
  Math.min(4,Math.max(0,airtime-bookedMatchMinutes-angleMinutes)):0;
 let remaining=airtime-originalMatchMinutes-angleMinutes-transitionMinutes;
 let addedMatchMinutes=0;
 let elapsedDifference=0;
 const strongestPosition=Math.max(...receipt.matches.map(m=>m.position));
 for(const match of [...receipt.matches].sort((a,b)=>a.position-b.position)){
  const fact=factByMatch.get(match.matchId)!;
  const instruction=instructionByMatch.get(match.matchId);
  const protectedMainEvent=instruction?.protectScript===true||
   policy==="PROTECT_KEY_PLANS"&&match.position===strongestPosition;
  const medical=fact.injuries.length>0||match.actualFinish==="INJURY_STOPPAGE";
  if(instruction?.audible){
   const decision=decideAudible(instruction.audible,match,fact,{
    protected:protectedMainEvent,medical,agent,remaining,
    extendable:runningTime?.extendableMatches.has(match.matchId)===true
   });
   audibles.push(decision);
   remaining-=decision.extraMinutes;
   addedMatchMinutes+=decision.extraMinutes;
  }
  if(medical){
   incidents.push({matchId:match.matchId,position:match.position,kind:"MEDICAL_STOPPAGE",
    evidence:fact.injuries.length+" verified injury report(s); recorded finish "+match.actualFinish,
    legalChoices:["BRIEF_MEDICAL"],choice:"BRIEF_MEDICAL",
    reason:"Medical facts and any stoppage stand. Refer the actual injuries to the medical desk; no rebooking."});
  }
  if(match.crowdResponse<=42||match.crowdResponse>=85){
   const dip=match.crowdResponse<=42;
   const kind:GorillaIncidentKind=dip?"CROWD_DIP":"CROWD_SURGE";
   const choices:readonly GorillaChoice[]=protectedMainEvent?["PROTECT_SCRIPT"]:
    ["PROTECT_SCRIPT",dip?"RESET_COMMENTARY":"LET_CROWD_BREATHE"];
   const adaptable=!protectedMainEvent&&agent!==null&&
    (policy==="FOLLOW_THE_CROWD"||
     (policy==="USE_JUDGEMENT"&&agent.reliability>=65&&agent.people>=60)||
     (policy==="PROTECT_KEY_PLANS"&&agent.reliability>=80));
   const explicit=instruction?.audible?"PROTECT_SCRIPT":instruction?.crowdChoice;
   const choice=choices.length===1?"PROTECT_SCRIPT":
    explicit&&explicit!=="DELEGATE"&&choices.includes(explicit as GorillaChoice)?
     explicit as GorillaChoice:adaptable?choices[1]!:"PROTECT_SCRIPT";
   incidents.push({matchId:match.matchId,position:match.position,kind,
    evidence:"Certified match crowd response "+round(match.crowdResponse)+"/100",
    legalChoices:choices,choice,
    reason:protectedMainEvent?"This match's authored booking is explicitly protected.":
     explicit&&explicit!=="DELEGATE"&&choice!=="PROTECT_SCRIPT"?
      "The manager approved this broadcast contingency before World Lock; no outcome changed.":
     choice==="PROTECT_SCRIPT"?"Follow the booked broadcast, without an unapproved change.":
     dip?"Road Agent adapts live commentary only; wrestlers and result are unchanged.":
     "Road Agent holds the crowd's moment without moving or rewriting the card."});
  }
  // A small overrun becomes material on a full television card. Use
  // the elapsed matches and the booked time still owed to following slots.
  const extra=fact.actualMinutes-(fact.plannedMinutes??fact.actualMinutes);
  const projected=bookedMatchMinutes+angleMinutes+transitionMinutes+
   elapsedDifference+extra+addedMatchMinutes;
  const overrun=extra>=8&&extra>=Math.ceil((fact.plannedMinutes??0)*.25)||
   (runningTime?.bookingClass==="REGULAR"&&extra>=1&&projected>120);
  elapsedDifference+=extra;
  if(overrun){
   const choices:readonly GorillaChoice[]=protectedMainEvent||runningTime&&transitionMinutes===0?
    ["PROTECT_SCRIPT"]:["PROTECT_SCRIPT","TIGHTEN_TRANSITIONS"];
   const explicit=instruction?.timingChoice;
   const choice=choices.length===1?"PROTECT_SCRIPT":
    explicit&&explicit!=="DELEGATE"&&choices.includes(explicit as GorillaChoice)?
     explicit as GorillaChoice:
    agent!==null&&policy!=="STICK_TO_CARD"&&agent.craft>=70?
     "TIGHTEN_TRANSITIONS":"PROTECT_SCRIPT";
   const transitionMinutesSaved=choice==="TIGHTEN_TRANSITIONS"?
    Math.min(transitionMinutes,2,Math.max(1,projected-airtime)):0;
   transitionMinutes-=transitionMinutesSaved;
   remaining+=transitionMinutesSaved;
   incidents.push({matchId:match.matchId,position:match.position,
    ...(transitionMinutesSaved?{transitionMinutesSaved}:{}),
    kind:"TIME_PRESSURE",evidence:"Certified runtime "+fact.actualMinutes+
     " minutes against "+fact.plannedMinutes+" booked minutes"+
     (runningTime?.bookingClass==="REGULAR"&&projected>120?
      " · running order was heading for "+projected+" minutes in a 120-minute slot":""),
    legalChoices:choices,choice,
    reason:choice==="TIGHTEN_TRANSITIONS"?
     (explicit==="TIGHTEN_TRANSITIONS"?"Manager-authorised":"Road Agent-guided")+
     " tightening of unbooked transitions"+
     (transitionMinutesSaved?" saved "+transitionMinutesSaved+" minute"+(transitionMinutesSaved===1?"":"s")+".":"."):
     "Keep the booked running order and document the lengthy match."});
  }

 }
 // A well-equipped Road Agent can improve the *show-level* impression of a
 // below-par crowd through live commentary. Capped at 1.0/100, and applied
 // only once inside the canonical receipt's atomic World transaction.
 const resets=incidents.filter(x=>x.choice==="RESET_COMMENTARY").length;
 const legacyAdjustment=agent&&resets?
  Math.min(1,round(resets*(0.2+Math.max(0,agent.people-50)/100))):0;
 const change=legacyAdjustment+audibles.reduce((total,choice)=>total+choice.crowdImpact,0);
 const crowdAfter=Math.max(0,Math.min(100,round(receipt.crowdResponse+change)));
 return {policy,staffId:agent?.staffId??null,
  staffName:agent?.name??"PPW House Gorilla",
  incidents,...(audibles.length?{audibles}:{}),
  crowdAdjustment:round(crowdAfter-receipt.crowdResponse),crowdBefore:receipt.crowdResponse,
  crowdAfter,
  guarantees:["SCRIPTED_WINNERS_UNCHANGED","FINISHES_UNCHANGED","MEDICAL_EVIDENCE_UNCHANGED"]};
}

function decideAudible(audible:GorillaAudible,match:CompletedShowReceipt["matches"][number],
 fact:RecordedMatchReportFact,context:{protected:boolean;medical:boolean;agent:GorillaAgent|null;
 remaining:number;extendable:boolean}):GorillaAudibleDecision{
 const base={matchId:match.matchId,position:match.position,audible,applied:false,
  extraMinutes:0,crowdImpact:0,extraFatigue:0};
 const hold=(reason:string)=>({...base,reason});
 if(context.medical)return hold("Medical took priority.");
 if(context.protected)return hold("The booked presentation was protected.");
 if(audible==="RECOVER_CROWD"){
  if(match.crowdResponse>45)return hold("The crowd never cooled enough for a reset.");
  const agent=context.agent;
  if(!agent||agent.craft<58||agent.people<56)
   return hold("No road agent with the craft and audience skills needed for a reset was on duty.");
  const crowdImpact=round(Math.min(1.5,.4+(agent.craft+agent.people-114)/72));
  return {...base,applied:true,crowdImpact,
   reason:agent.name+" used the break to bring the audience back into the show."};
 }
 if(!context.extendable)return hold("This bout’s rules or planned closing sequence needed its original time.");
 if(match.crowdResponse<76||fact.executionQuality<67)
  return hold("The match needed both a hot crowd and strong wrestling to earn extra time.");
 if(context.remaining<2||fact.actualMinutes>58)return hold("The card had fewer than two safe minutes to spare.");
 const workload=fact.workload??[];
 if(!workload.length||workload.some(p=>p.fatigue>=70||p.wear>=75))
  return hold("The wrestlers' workload made the extra minutes a poor risk.");
 const tiring=workload.some(p=>p.fatigue>=52);
 return {...base,applied:true,extraMinutes:2,extraFatigue:.7,crowdImpact:tiring?-.4:1.2,
  reason:tiring?"The crowd stayed with it, but the tired finish lost some of its bite.":
   "Gorilla gave a hot match two spare minutes. The crowd stayed with it."};
}
