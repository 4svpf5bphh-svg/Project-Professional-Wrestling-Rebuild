import assert from "node:assert/strict";
import test from "node:test";
import {normalizeBookableMatch} from "../src/domain/bookable-match.js";
import {readCanonicalMatchLayout} from "../src/domain/match-sides.js";
import {permittedStipulationFinishes} from "../src/domain/match-stipulations.js";
import {verifyResolvedSinglesEvidence} from "../src/domain/verified-match-evidence.js";
import {verifyResolvedTeamEvidence} from "../src/domain/verified-team-evidence.js";
import {isDecisiveChampionshipFinish} from "../src/domain/championship-finish.js";
import {verifiedCareerForm} from "../src/domain/verified-career-form.js";
import {buildBookedMatch,restoreEditorMatch} from "../src/ui/card-editor-model.js";
import {NO_WINNER_MATCH_FINISHES} from "../src/simulation/legacy/match-finishes.js";
import {scoreArchivedSinglesBeforeInjuries} from "../src/simulation/legacy/match-scoring.js";
import {previewArchivedInjuryStoppage,type InjuryResolutionInput} from "../src/simulation/legacy/match-injuries.js";
import {previewArchivedInterference} from "../src/simulation/legacy/match-interference.js";
import {previewArchivedMatchConsequences} from "../src/simulation/legacy/match-consequences.js";
import {simulateBookedTagMatch} from "../src/simulation/tag-match-simulation.js";

const a={personId:"a",contractId:"contract-a"},b={personId:"b",contractId:"contract-b"};
const c={personId:"c",contractId:"contract-c"},d={personId:"d",contractId:"contract-d"};
const singles={matchType:"SINGLES",participants:[a,b],scriptedWinner:null,plannedLengthMinutes:18};
const teams={matchType:"TAG",family:"TEAMS",participants:[a,c,b,d],
 sides:[{sideId:"A",participants:[a,c]},{sideId:"B",participants:[b,d]}],
 scriptedWinnerSide:null};

test("no-winner finishes save and restore for legal two-sided formats only",()=>{
 for(const plannedFinish of NO_WINNER_MATCH_FINISHES){
  const bout=normalizeBookableMatch({...singles,plannedFinish});
  assert.equal(bout.scriptedWinnerSide,null);
  assert.equal(bout.scriptedWinner,null);
  const restored=restoreEditorMatch("singles",bout);
  assert.equal(restored.winnerSide,null);
  assert.deepEqual(buildBookedMatch(restored),bout);
  assert.throws(()=>buildBookedMatch({...restored,plannedFinish:"CLEAN_PIN"}),/Choose a winner/);
  const tag=normalizeBookableMatch({...teams,plannedFinish});
  assert.deepEqual(buildBookedMatch(restoreEditorMatch("teams",tag)),tag);
  assert.equal(isDecisiveChampionshipFinish(plannedFinish),false);
  assert.throws(()=>normalizeBookableMatch({...singles,scriptedWinner:"a",plannedFinish}));
  assert.throws(()=>normalizeBookableMatch({...teams,scriptedWinnerSide:"B",plannedFinish}));
  assert.throws(()=>normalizeBookableMatch({...teams,plannedFinish,ruleset:"ELIMINATION",eliminationOrder:["A"]}));
  assert.throws(()=>normalizeBookableMatch({...singles,plannedFinish,tournamentId:"cup",tournamentBoutNo:1}));
  for(const plannedOutcome of ["SUCCESS","THWARTED"]){
   assert.throws(()=>normalizeBookableMatch({...singles,plannedFinish,
    interference:{personId:"outside",aidedSide:"A",plannedOutcome}}),/outside run-in/);
  }
  for(const stipulation of ["HARDCORE","STEEL_CAGE","FALLS_COUNT_ANYWHERE","LAST_MAN_STANDING"]){
   assert.throws(()=>normalizeBookableMatch({...singles,plannedFinish,stipulation}));
  }
  for(const format of ["TRIPLE_THREAT","FOUR_WAY","BATTLE_ROYAL","MULTI_TEAM"]){
   assert.ok(!permittedStipulationFinishes("STANDARD",format).includes(plannedFinish));
  }
 }
 assert.equal(normalizeBookableMatch({...singles,stipulation:"IRON_MAN",
  plannedLengthMinutes:30,plannedFinish:"TIME_LIMIT_DRAW"}).plannedFinish,"TIME_LIMIT_DRAW");
 assert.ok(!permittedStipulationFinishes("IRON_MAN","TAG").includes("DOUBLE_DISQUALIFICATION"));
});

test("certification rejects an invented winner, altered finish, or false injury override",()=>{
 for(const plannedFinish of NO_WINNER_MATCH_FINISHES){
  const booking={participants:["a","b"] as const,scriptedWinner:null,plannedFinish};
  const result={actualWinner:null,actualFinish:plannedFinish};
  assert.deepEqual(verifyResolvedSinglesEvidence(booking,result),
   {actualWinnerSide:null,actualFinish:plannedFinish});
  assert.throws(()=>verifyResolvedSinglesEvidence(booking,{...result,actualWinner:"b"}));
  assert.throws(()=>verifyResolvedSinglesEvidence(booking,{...result,actualFinish:"INJURY_STOPPAGE"}));
  for(const injuredPersonId of ["a","b"]){
   assert.equal(verifyResolvedSinglesEvidence(booking,{actualWinner:null,
    actualFinish:"INJURY_STOPPAGE",medical:{injuredPersonId,severity:"MAJOR",stoppage:true}
   }).actualWinnerSide,null);
  }
  assert.throws(()=>verifyResolvedSinglesEvidence(booking,{actualWinner:null,
   actualFinish:"INJURY_STOPPAGE",medical:{injuredPersonId:"outsider",severity:"SEVERE",stoppage:true}}));
  const tag={family:"TEAMS" as const,sides:[{sideId:"A",participants:["a","c"]},
   {sideId:"B",participants:["b","d"]}],scriptedWinnerSide:null,plannedFinish};
  assert.equal(verifyResolvedTeamEvidence(tag,{actualWinnerSide:null,actualFinish:plannedFinish}).actualWinnerSide,null);
  assert.throws(()=>verifyResolvedTeamEvidence(tag,{actualWinnerSide:"A",actualFinish:plannedFinish}));
  assert.throws(()=>verifyResolvedTeamEvidence(tag,{actualWinnerSide:null,actualFinish:plannedFinish,
   completedEliminationOrder:["A"]}));
 }
});

const strong={skills:{inRingQuality:94,matchCraft:95,presentation:89,stamina:93,safety:92},
 popularity:90,recognition:86,momentum:62,fatigue:4,wear:8};
const input:InjuryResolutionInput={worldSeed:412,matchId:"draw",order:4,eventImportance:80,
 intent:"TECHNICAL",style:null,plannedFinish:"TIME_LIMIT_DRAW",plannedLengthMinutes:30,
 chemistryModifier:8,people:[strong,strong],personIds:["a","b"],bookedWinnerId:null,
 injuryRateMultiplier:0};

test("time-limit draw hits the bell and can improve both wrestlers' form",()=>{
 const injury=previewArchivedInjuryStoppage(input);
 const resolution=previewArchivedInterference(injury,null,null);
 assert.equal(injury.preInjury.actualLengthMinutes,30);
 assert.equal(resolution.actualWinnerId,null);
 const consequence=previewArchivedMatchConsequences({booked:input,injury,final:resolution,
  mediaReach:80,isMainEvent:true});
 assert.ok(consequence.performers.every(x=>!x.won&&x.delta.momentum>0&&x.delta.popularity>0));
 const weak={...strong,popularity:20,recognition:20,fatigue:95,
  skills:{...strong.skills,inRingQuality:15,matchCraft:18,stamina:20}};
 const flat={...input,intent:"DOMINANT" as const,people:[weak,weak] as const};
 assert.ok(scoreArchivedSinglesBeforeInjuries(flat).crowdResponse<injury.crowdResponse-20);
 const story={...input,plannedFinish:"DOUBLE_DISQUALIFICATION" as const};
 assert.ok(scoreArchivedSinglesBeforeInjuries({...story,intent:"STORY"}).crowdResponse>
  scoreArchivedSinglesBeforeInjuries({...story,intent:"COMPETITIVE"}).crowdResponse);
 const weakScore=previewArchivedInjuryStoppage(flat);
 const weakResult=previewArchivedMatchConsequences({booked:flat,injury:weakScore,
  final:previewArchivedInterference(weakScore,null,null),mediaReach:30,isMainEvent:true});
 assert.ok(weakResult.performers.every(x=>!x.won&&x.delta.momentum<0));
});

test("a serious simulated injury interrupts a scheduled draw without crediting the other side",()=>{
 let medical;
 for(let worldSeed=0;worldSeed<2000&&!medical;worldSeed++){
  const candidate=previewArchivedInjuryStoppage({...input,worldSeed,injuryRateMultiplier:10});
  if(candidate.injuryStoppage)medical=candidate;
 }
 assert.ok(medical,"fixture must draw a serious injury");
 assert.ok(medical.injuries.some(i=>i.severity==="MAJOR"||i.severity==="SEVERE"));
 assert.equal(medical.actualFinish,"INJURY_STOPPAGE");
 assert.equal(medical.actualWinnerId,null);
 assert.ok(medical.preInjury.actualLengthMinutes<30);
 const tag=simulateBookedTagMatch({...input,worldSeed:String(input.worldSeed),layout:readCanonicalMatchLayout({
  ...teams,plannedFinish:"DOUBLE_COUNT_OUT"}),plannedFinish:"DOUBLE_COUNT_OUT",
  wrestlers:new Map(["a","b","c","d"].map(id=>[id,strong])),mediaReach:80,isMainEvent:true});
 assert.equal(tag.actualWinnerSide,null);
 assert.equal(tag.final.actualFinish,"DOUBLE_COUNT_OUT");
 assert.ok(tag.members.every(member=>!member.won));
});

test("draws count as draws and break a career loss streak",()=>{
 const outcomes=[false,null,false,true] as const;
 const form=verifiedCareerForm(outcomes.map((won,i)=>({won,format:"SINGLES",stars:3,
  year:1,week:8-i})));
 assert.deepEqual(form.sequence,["L","D","L","W"]);
 assert.deepEqual([form.wins,form.losses,form.draws],[1,2,1]);
 assert.deepEqual(form.currentRun,{result:"L",length:1});
});
