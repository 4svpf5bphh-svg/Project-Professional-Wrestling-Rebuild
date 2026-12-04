import test from "node:test";
import assert from "node:assert/strict";
import {assembleArchivedShowResolution}
 from "../src/simulation/assemble-archived-show-resolution.js";
import {evaluateArchivedMatchPacing} from "../src/simulation/legacy/show-pacing.js";
const projection={worldId:"w",promotionId:"p",showId:"s",year:1,week:1,
 projections:[{slotId:"m",position:0,winnerId:"a",personIds:["a","b"],
  plannedFinish:"CLEAN_PIN",
  injuryPreview:{plannedWinnerId:"a",actualWinnerId:"a",
   injuryStoppage:false,injuries:[]},
  interferencePreview:{plannedWinnerId:"a",actualWinnerId:"a",
   plannedFinish:"CLEAN_PIN",actualFinish:"CLEAN_PIN",
   injuryStoppage:false,crowdResponse:80,interference:null}}]};
const segment={segment:{slotId:"angle",position:1,kind:"DEBUT",
 actorIds:["c"],targetIds:[],outcome:"HAPPENS"},
 performers:[{personId:"c",popularity:60,presentation:70,momentum:50}],
 storylineHeat:50,repetitionCount:0};
test("full card produces match, segment, weighted show and evidence",()=>{
 const x=assembleArchivedShowResolution(projection as never,[segment] as never,"resolve-1");
 assert.equal(x.receipt.matches.length,1);
 assert.equal(x.receipt.segments.length,1);
 assert.equal(x.receipt.segments[0]!.outcome,"HAPPENS");
 assert.ok((x.receipt.segments[0]!.ratingStars??0)>0);
 assert.equal((x.receipt.segments[0]!.ratingStars??0)*4,
  Math.trunc((x.receipt.segments[0]!.ratingStars??0)*4));
 assert.equal(x.evidence.length,1);
 assert.ok(x.receipt.crowdResponse>0&&x.receipt.crowdResponse<100);
});
test("cross-type duplicate slot or position fails before persistence",()=>{
 assert.throws(()=>assembleArchivedShowResolution(projection as never,
  [{...segment,segment:{...segment.segment,position:0}}] as never,"r"),/Duplicate show slot/);
 assert.throws(()=>assembleArchivedShowResolution(projection as never,
  [{...segment,segment:{...segment.segment,slotId:"m"}}] as never,"r"),/Duplicate show slot/);
});
test("invalid resolver identifier cannot complete a show",()=>{
 assert.throws(()=>assembleArchivedShowResolution(projection as never,[],""),/identifier/);
});

test("certification rewards a well-placed closer while retaining both authored finishes",()=>{
 const ordered=(strongLast:boolean)=>{
  const opener={...projection.projections[0]!,slotId:"low",position:strongLast?0:1,
   interferencePreview:{...projection.projections[0]!.interferencePreview,crowdResponse:48}};
  const closer={...projection.projections[0]!,slotId:"high",position:strongLast?1:0};
  const projections=[opener,closer].sort((a,b)=>a.position-b.position);
  const showPacingPreview=evaluateArchivedMatchPacing(projections.map(m=>({
   matchId:m.slotId,position:m.position,intent:m.slotId==="high"?"EPIC":"SHOWCASE",
   crowdResponse:m.interferencePreview.crowdResponse
  })));
  return assembleArchivedShowResolution({...projection,projections,showPacingPreview} as never,[],"ordered").receipt;
 };
 const build=ordered(true),reversed=ordered(false);
 assert.ok(build.crowdResponse-reversed.crowdResponse>=3,`${build.crowdResponse} vs ${reversed.crowdResponse}`);
 const outcomes=(show:typeof build)=>show.matches.map(m=>[m.matchId,m.actualFinish,m.actualWinnerSide]).sort();
 assert.deepEqual(outcomes(build),outcomes(reversed));
});

test("certification uses known alignment and dirty-finish modifiers exactly once",()=>{
 const base=projection.projections[0]!;
 const showPacingPreview=evaluateArchivedMatchPacing([{
  matchId:base.slotId,position:0,intent:"COMPETITIVE",crowdResponse:80
 }]);
 const run=(modifier:number)=>assembleArchivedShowResolution({...projection,showPacingPreview,
  showAlignmentPreview:{matches:[{matchId:"m",modifier,reason:"FACE_HEEL_CLARITY"}]},
  showFinishPreview:[{matchId:"m",modifier:1,reason:"HEEL_CHEATING_HEAT"}]} as never,[],"context").receipt;
 assert.equal(run(0).matches[0]!.crowdResponse,81);
 assert.equal(run(2).crowdResponse,83);
});

test("certified stars reward a brisk excellent match and penalise a cold overrun without changing the finish",()=>{
 const base=projection.projections[0]!;
 const rate=(executionQuality:number,actualLengthMinutes:number,crowdResponse:number)=>{
  const bout={...base,score:{executionQuality,actualLengthMinutes},
   interferencePreview:{...base.interferencePreview,crowdResponse}};
  return assembleArchivedShowResolution({...projection,projections:[bout]} as never,[],"ratings");
 };
 const sprint=rate(96,8,80),overrun=rate(96,51,48),lessSkilled=rate(79,8,80);
 assert.ok(sprint.ratings.get("m")!>=4.75);
 assert.ok(sprint.ratings.get("m")!>overrun.ratings.get("m")!);
 assert.ok(overrun.ratings.get("m")!>lessSkilled.ratings.get("m")!);
 assert.equal(sprint.receipt.matches[0]!.actualFinish,overrun.receipt.matches[0]!.actualFinish);
});
