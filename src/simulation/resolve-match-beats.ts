import {DeterministicRng,deterministicSeedFromText} from "./legacy/rng.js";
import type {CompletedMatchReceipt} from "../domain/completed-show-receipt.js";
import type {CertifiedMatchBeats,MatchBeat} from "../domain/certified-match-beats.js";
import type {PortablePersona} from "../domain/portable-identity-types.js";

interface BeatInput {
 seed:string;
 match:CompletedMatchReceipt;
 sides:readonly {id:string;people:readonly string[]}[];
 minutes:number;
 execution:number;
 technical:number;
 competitiveness:number;
 standardRules:boolean;
 elimination:boolean;
 refereeSpot?:unknown;
 repertoire:ReadonlyMap<string,PortablePersona>;
}

/** New storytelling draws have their own stream. No outcome, medical or
 * career draw moves when the narration changes. */
export function resolveMatchBeats(input:BeatInput):CertifiedMatchBeats{
 const {match,sides,minutes,execution,standardRules}=input;
 const beats:MatchBeat[]=[];
 const rng=new DeterministicRng(deterministicSeedFromText(input.seed+":match-beats:v1"));
 const singles=sides.length===2&&sides.every(side=>side.people.length===1);
 const tag=sides.length===2&&sides.every(side=>side.people.length===2)&&!input.elimination;
 const winner=sides.find(side=>side.id===match.actualWinnerSide);
 const loser=sides.find(side=>side!==winner);
 const safe=match.actualFinish!=="INJURY_STOPPAGE";
 if(minutes>=7&&execution>=60&&input.technical>=66&&rng.chance(.8))
  beats.push({kind:"TECHNICAL_EXCHANGE"});
 if(safe&&minutes>=10&&execution>=65&&input.competitiveness>=59&&rng.chance(.76))
  beats.push({kind:"MOMENTUM_SHIFT"});
 if(safe&&standardRules&&singles&&winner&&loser&&minutes>=12&&execution>=72&&
  match.crowdResponse>=62&&["CLEAN_PIN","FLASH_PIN","SUBMISSION"].includes(match.actualFinish)&&rng.chance(.72))
  beats.push({kind:"NEAR_FALL",cover:loser.people[0]!,escape:winner.people[0]!});
 if(safe&&standardRules&&tag&&winner&&minutes>=9&&execution>=60&&
  match.crowdResponse>=55&&rng.chance(.8)){
  const out=rng.chance(.5)?0:1;
  beats.push({kind:"HOT_TAG",out:winner.people[out]!,in:winner.people[1-out]!});
 }
 if(safe&&standardRules&&singles&&loser&&minutes>=8&&execution>=68&&rng.chance(.55)){
  const person=loser.people[0]!;
  const move=input.repertoire.get(person)?.signatureMoves.find(m=>
   m.source!==undefined&&["STRIKE","GRAPPLE","AERIAL","POWER"].includes(m.category));
  if(move)beats.push({kind:"SIGNATURE",person,move:move.name});
 }
 if(standardRules&&singles&&winner&&execution>=67&&minutes>=6&&
  ["CLEAN_PIN","SUBMISSION"].includes(match.actualFinish)&&rng.chance(.8)){
  const person=winner.people[0]!;
  const move=input.repertoire.get(person)?.finishingMoves.find(m=>m.source!==undefined&&
   (match.actualFinish==="SUBMISSION"?m.category==="SUBMISSION":
    ["STRIKE","GRAPPLE","AERIAL","POWER"].includes(m.category)));
  if(move)beats.push({kind:"FINISHER",person,move:move.name});
 }
 if((input.refereeSpot==="DISTRACTED"||input.refereeSpot==="REF_BUMP")&&
  ["FOREIGN_OBJECT","PROTECTED_FINISH"].includes(match.actualFinish))
  beats.push({kind:"REFEREE_DECISION",spot:input.refereeSpot});
 return {v:1,beats};
}
