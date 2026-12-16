import test from "node:test";
import assert from "node:assert/strict";
import {reviewCompletedEntry} from "../src/domain/show-broadcast-review.js";
import {certifiedMatchFeature,missingCertifiedResultFacts,shortResultColour} from "../src/domain/show-result-colour.js";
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

test("a defended title and successful run-in appear once in the completed match article",()=>{
 const defence=structuredClone(entry);
 defence.outcome="PROTECTED_FINISH";
 defence.fallout!.title={name:"World Title",changed:false,winnerName:"A",priorHolderName:"A"};
 defence.fallout!.interference={personName:"Guest",outcome:"SUCCESS",alteredFinish:true};
 const heading=certifiedMatchFeature(defence,"show").headline;
 const advice=reviewCompletedEntry(defence,"show",false);
 const article=[heading,shortResultColour(defence,"show"),...advice.bulletins].join(" ");
 assert.equal([...article.matchAll(/Guest/g)].length,1);
 assert.equal([...article.matchAll(/retained the World Title/g)].length,1);
 assert.match(article,/A got the decision/);
 assert.match(article,/changed the finish/);
 assert.match(reviewCompletedEntry(defence,"show").bulletins.join(" "),/Guest.*successfully defended/);
});

test("published shorthand covers a certified defence without adding the same fact again",()=>{
 const defence=structuredClone(entry);
 defence.outcome="DISQUALIFICATION";
 defence.fallout!.title={name:"CWA World Championship",changed:false,winnerName:"A",priorHolderName:"Gunther"};
 defence.fallout!.interference={personName:"Matt Vandagriff",outcome:"THWARTED"};
 assert.deepEqual(missingCertifiedResultFacts(defence,"A won by disqualification. Gunther kept the title. Vandagriff’s run-in was stopped."),[]);
 assert.deepEqual(missingCertifiedResultFacts(defence,"A won by disqualification."),[
  "Gunther kept the CWA World Championship despite the result.",
  "Matt Vandagriff tried to interfere and was stopped."
 ]);
});
