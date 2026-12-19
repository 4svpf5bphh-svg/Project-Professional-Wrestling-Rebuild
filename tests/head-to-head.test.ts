import test from "node:test";
import assert from "node:assert/strict";
import {headToHeadNight} from "../src/domain/head-to-head.js";

const side=(promotionName:string,entries:number[],rating:number|null,crowd=70)=>
 ({promotionName,showName:"Weekly",crowd,rating,entries});
test("Head-to-Head Night follows the running crowd and counts swings",()=>{
 const night=headToHeadNight(side("Mine",[60,90,80],0.41),side("Theirs",[75,70],0.45))!;
 assert.deepEqual(night.line,[{own:60,rival:75},{own:75,rival:72.5},{own:76.7,rival:72.5}]);
 assert.equal(night.swings,1);
 assert.equal(night.winner,"RIVAL");
 assert.equal(night.verdict,"Theirs won the night by 0.04 in the ratings. The lead changed hands once.");
});
test("Without two TV ratings the crowd decides, and level crowds are a dead heat",()=>{
 const crowd=headToHeadNight(side("Mine",[80],null,81.4),side("Theirs",[70],0.3,78.2))!;
 assert.equal(crowd.measure,"CROWD");
 assert.equal(crowd.verdict,"Mine won the night by 3.2 crowd points.");
 const tie=headToHeadNight(side("Mine",[70],0.4),side("Theirs",[70],0.4))!;
 assert.equal(tie.winner,"TIE");
 assert.equal(tie.verdict,"Dead heat. Both shows drew a 0.40.");
 assert.equal(headToHeadNight(side("Mine",[],0.4),side("Theirs",[70],0.4)),null);
});
