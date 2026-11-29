import {test} from "node:test";
import assert from "node:assert/strict";
import {normalizeBookableMatch} from "../src/domain/bookable-match.js";
import {permittedStipulationFinishes} from "../src/domain/match-stipulations.js";
import {isBookableMatchFinish,finishCheaterSide} from "../src/simulation/legacy/match-finishes.js";
import {verifyResolvedSinglesEvidence} from "../src/domain/verified-match-evidence.js";
import {verifyResolvedTeamEvidence} from "../src/domain/verified-team-evidence.js";
import {describeMatchFinish} from "../src/domain/show-match-story.js";
const a={personId:"a",contractId:"ca"},b={personId:"b",contractId:"cb"};
const card={matchType:"SINGLES",participants:[a,b],scriptedWinner:"a",plannedFinish:"COUNT_OUT",plannedLengthMinutes:18};
test("count-outs are legal in ordinary two-side matches, not hardcore, cage, or free-for-all matches",()=>{
 assert.equal(isBookableMatchFinish("COUNT_OUT"),true);
 assert.equal(finishCheaterSide("COUNT_OUT","A"),null);
 const booking=normalizeBookableMatch(card);
 assert.equal(booking.plannedFinish,"COUNT_OUT");
 assert.equal(booking.scriptedWinnerSide,"A");
 assert.equal(normalizeBookableMatch({...card,championshipId:"belt"}).plannedFinish,"COUNT_OUT");
 for(const stipulation of ["HARDCORE","STEEL_CAGE","FALLS_COUNT_ANYWHERE","LAST_MAN_STANDING","SUBMISSION"] as const){
  assert.ok(!permittedStipulationFinishes(stipulation,"SINGLES").includes("COUNT_OUT"));
  assert.throws(()=>normalizeBookableMatch({...card,stipulation}));
 }
 for(const format of ["TRIPLE_THREAT","FOUR_WAY","BATTLE_ROYAL","MULTI_TEAM"])assert.ok(!permittedStipulationFinishes("STANDARD",format).includes("COUNT_OUT"));
 assert.throws(()=>normalizeBookableMatch({...card,finishProp:"STEEL_CHAIR"}));
 assert.throws(()=>normalizeBookableMatch({...card,cheatingWrestlerId:"b"}));
});
test("certification keeps exact count-out, protects scripted winner, and allows real medical override",()=>{
 const booking={participants:["a","b"] as const,scriptedWinner:"a",plannedFinish:"COUNT_OUT"};
 assert.deepEqual(verifyResolvedSinglesEvidence(booking,{actualWinner:"a",actualFinish:"COUNT_OUT"}),{actualWinnerSide:"A",actualFinish:"COUNT_OUT"});
 assert.throws(()=>verifyResolvedSinglesEvidence(booking,{actualWinner:"a",actualFinish:"CLEAN_PIN"}));
 assert.throws(()=>verifyResolvedSinglesEvidence(booking,{actualWinner:"b",actualFinish:"COUNT_OUT"}));
 assert.deepEqual(verifyResolvedSinglesEvidence(booking,{actualWinner:"b",actualFinish:"INJURY_STOPPAGE",medical:{injuredPersonId:"a",severity:"MAJOR",stoppage:true}}),{actualWinnerSide:"B",actualFinish:"INJURY_STOPPAGE"});
 const sides=[{sideId:"A" as const,participants:["a","c"]},{sideId:"B" as const,participants:["b","d"]}];
 const team={family:"TEAMS" as const,sides,scriptedWinnerSide:"A" as const,plannedFinish:"COUNT_OUT"};
 assert.deepEqual(verifyResolvedTeamEvidence(team,{actualWinnerSide:"A",actualFinish:"COUNT_OUT",completedEliminationOrder:[]}),{actualWinnerSide:"A",actualFinish:"COUNT_OUT"});
 const copy=describeMatchFinish({actualFinish:"COUNT_OUT",actualWinnerSide:"A",winnerNames:["A"],participants:["A","B"]});
 assert.match(copy.summary,/count-out/);
 assert.doesNotMatch(copy.summary,/pinfall|submission|knockout/);
});
