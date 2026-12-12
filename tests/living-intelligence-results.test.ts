import test from "node:test";
import assert from "node:assert/strict";
import {certifiedMatchFeature} from "../src/domain/show-result-colour.js";
import {writeFinalBellEditorial} from "../src/domain/show-broadcast-editorial.js";
import type {ShowResultEntry,CompletedShowView} from "../src/db/show-results-view.js";
const entry={slotId:"main",position:0,type:"MATCH",headline:"A victorious",summary:"A won by pinfall.",
 crowdResponse:96,outcome:"CLEAN_PIN",actorIds:["a","b"],targetIds:[],
 matchContext:{format:"SINGLES",intent:"COMPETITIVE",plannedMinutes:25,sides:[["A"],["B"]],winnerNames:["A"],championshipContested:false},
 fallout:{ratingStars:5,actualMinutes:25,injuries:[],eliminations:[],narration:[{kind:"NEAR_FALL",line:"B narrowly escaped the cover."}]}
} as unknown as ShowResultEntry;
test("exceptional match uses exact replay, duration, critical quality and certified finish",()=>{
 const before=JSON.stringify(entry),copy=certifiedMatchFeature(entry,"show");
 assert.match(copy.recap,/25 minutes/);assert.match(copy.recap,/B narrowly escaped the cover/);
 assert.match(copy.recap,/exceptional/i);assert.match(copy.recap,/A pinned B for the three-count/);
 assert.doesNotMatch(copy.recap,/took the deciding three-count|B pinned A/);
 assert.equal(JSON.stringify(entry),before);
 const cold=structuredClone(entry);cold.crowdResponse=28;
 assert.match(certifiedMatchFeature(cold,"show").recap,/exceptional.*restrained/);
 const draw=structuredClone(entry);draw.outcome="TIME_LIMIT_DRAW";draw.matchContext!.winnerNames=[];
 assert.match(certifiedMatchFeature(draw,"show").recap,/time limit expired/);
 assert.doesNotMatch(certifiedMatchFeature(draw,"show").recap,/A won|pinned|took the deciding three-count/);
});
test("final bell highlights exceptional wrestling without replacing title stakes",()=>{
 const show={showId:"show",showName:"Ascension",year:1,week:1,crowdResponse:96,entries:[entry],matchCount:1,angleCount:0} as CompletedShowView;
 assert.match(writeFinalBellEditorial(show).headline,/sets the standard/);
 const title=structuredClone(entry);title.fallout!.title={name:"World Title",changed:true,winnerName:"A",priorHolderName:"B"};
 assert.match(writeFinalBellEditorial({...show,entries:[title]}).headline,/A takes the World Title/);
});
