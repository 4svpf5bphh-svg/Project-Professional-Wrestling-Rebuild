import assert from "node:assert/strict";
import test from "node:test";
import {normalizeBookableMatch} from "../src/domain/bookable-match.js";
import {championshipRuleError} from "../src/domain/championship-heritage-rule.js";

const singles={matchType:"SINGLES",participants:[
 {personId:"champion",contractId:"champion-deal"},
 {personId:"contender",contractId:"contender-deal"}
 ],scriptedWinner:"contender",plannedLengthMinutes:17,plannedFinish:"SUBMISSION"};

test("Championship rules constrain booking without choosing the finish or the winner",()=>{
 const normal=normalizeBookableMatch(singles);
 assert.equal(championshipRuleError("TIMED_PURE",normal),null);
 assert.equal(normal.scriptedWinner,"contender");
 assert.equal(normal.plannedFinish,"SUBMISSION");
 const draw=normalizeBookableMatch({...singles,scriptedWinner:null,plannedFinish:"TIME_LIMIT_DRAW"});
 assert.equal(championshipRuleError("TIMED_PURE",draw),null);
 assert.match(championshipRuleError("TIMED_PURE",normalizeBookableMatch({...singles,plannedLengthMinutes:21}))??"",/20 minutes/);
 assert.match(championshipRuleError("HARDCORE",normal)??"",/Select Hardcore/);
 assert.equal(championshipRuleError("HARDCORE",normalizeBookableMatch({...singles,stipulation:"HARDCORE"})),null);
 const participants=[...singles.participants,{personId:"third",contractId:"third-deal"}];
 const field=normalizeBookableMatch({...singles,plannedFinish:"CLEAN_PIN",participants,family:"INDIVIDUAL",
  scriptedWinnerSide:"B",sides:participants.map((person,index)=>({
   sideId:String.fromCharCode(65+index),participants:[person]
  }))});
 assert.match(championshipRuleError("OPEN_CHALLENGE",field)??"",/exactly two sides/);
});
