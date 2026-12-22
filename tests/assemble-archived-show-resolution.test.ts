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
test("only delivered linked chapters contribute to the crowded-card adjustment",()=>{
 const scenes=Array.from({length:4},(_,i)=>({...segment,segment:{...segment.segment,slotId:"angle-"+i,position:i+1}}));
 const run=(rivalrySlotIds:string[],items=scenes)=>assembleArchivedShowResolution(
  {...projection,rivalrySlotIds} as never,items as never,"crowded").receipt;
 const ids=["m",...scenes.map(scene=>scene.segment.slotId)];
 const base=run([]);
 assert.equal(run(ids.slice(0,3)).crowdResponse,base.crowdResponse);
 assert.equal(run(ids.slice(0,4)).crowdResponse,base.crowdResponse-1);
 assert.equal(run(ids).crowdResponse,base.crowdResponse-2);
 assert.deepEqual(run(ids).segments,base.segments);
 const refused=scenes.map((scene,i)=>i>1?{...scene,segment:{...scene.segment,kind:"INTERVIEW",outcome:"REFUSED"}}:scene);
 assert.equal(run(ids,refused).crowdResponse,run([],refused).crowdResponse);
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

function rateSingles({executionQuality,actualLengthMinutes,crowdResponse,
 intent="COMPETITIVE",earnedBuildHeat=0,prestige=0,finalCrowdDelta=0,alignmentDelta=0}:{
 executionQuality:number;actualLengthMinutes:number;crowdResponse:number;
 intent?:string;earnedBuildHeat?:number;prestige?:number;finalCrowdDelta?:number;alignmentDelta?:number;
}){
 const base=projection.projections[0]!;
 const bout={...base,score:{executionQuality,actualLengthMinutes},
  interferencePreview:{...base.interferencePreview,crowdResponse}};
 return assembleArchivedShowResolution({...projection,projections:[bout],
  showPacingPreview:{matches:[{matchId:"m",pacingModifier:finalCrowdDelta,weight:1}]},
  showAlignmentPreview:{matches:[{matchId:"m",modifier:alignmentDelta}]},
  ratingContext:[{intent,earnedBuildHeat,prestige}]} as never,[],"ratings");
}

test("certified stars reward brisk work and penalise a cold overrun without changing the finish",()=>{
 const sprint=rateSingles({executionQuality:96,actualLengthMinutes:8,crowdResponse:80});
 const overrun=rateSingles({executionQuality:96,actualLengthMinutes:51,crowdResponse:48});
 const lessSkilled=rateSingles({executionQuality:79,actualLengthMinutes:8,crowdResponse:80});
 const squash=rateSingles({executionQuality:72,actualLengthMinutes:4,crowdResponse:69,intent:"DOMINANT"});
 assert.ok(sprint.ratings.get("m")!>=4.25);
 assert.ok(sprint.ratings.get("m")!>overrun.ratings.get("m")!);
 assert.ok(overrun.ratings.get("m")!>lessSkilled.ratings.get("m")!);
 assert.equal(squash.ratings.get("m"),3.5);
 assert.equal(sprint.receipt.matches[0]!.actualFinish,overrun.receipt.matches[0]!.actualFinish);
});

test("reported elite execution can stand without five stars, and authentic TV classics still earn five",()=>{
 const opener={executionQuality:98.8,actualLengthMinutes:11,crowdResponse:80};
 const main={executionQuality:100,actualLengthMinutes:18,crowdResponse:82};
 const stars=(input:Parameters<typeof rateSingles>[0])=>rateSingles(input).ratings.get("m");
 assert.equal(stars(opener),4.5);
 assert.equal(stars(main),4.75);
 assert.equal(stars({...main,earnedBuildHeat:82,prestige:82}),5);
 assert.equal(stars({...main,prestige:100}),4.75);
 assert.equal(stars({...main,earnedBuildHeat:65,prestige:82}),4.75);
 assert.equal(stars({...main,earnedBuildHeat:100,prestige:100,crowdResponse:65}),4.5);
 const showcase={...opener,actualLengthMinutes:7,crowdResponse:99,intent:"SHOWCASE"};
 assert.equal(stars({...showcase,crowdResponse:95}),4.75);
 assert.equal(stars(showcase),5);
 assert.ok(stars({...main,actualLengthMinutes:58,earnedBuildHeat:82,prestige:82})!<5);
 const atLimit=rateSingles({...main,actualLengthMinutes:30,earnedBuildHeat:82,prestige:82});
 assert.ok(atLimit.rateMatch(0,48)<atLimit.ratings.get("m")!);
 assert.equal(rateSingles(main).receipt.matches[0]!.crowdResponse,main.crowdResponse);
});

test("sustained standout reaction can earn five without a title or programme",()=>{
 const strong={executionQuality:100,actualLengthMinutes:16,crowdResponse:97};
 assert.equal(rateSingles({...strong,crowdResponse:87}).ratings.get("m"),4.75);
 assert.equal(rateSingles(strong).ratings.get("m"),5);
 assert.equal(rateSingles({...strong,finalCrowdDelta:-5}).ratings.get("m"),4.75);
 assert.equal(rateSingles({...strong,crowdResponse:92,finalCrowdDelta:5}).ratings.get("m"),4.75);
 assert.ok(rateSingles({...strong,executionQuality:95}).ratings.get("m")!<5);
});

test("face against heel moves the crowd without moving the stars",()=>{
 for(const crowdResponse of [48,65,82,92])for(const alignmentDelta of [-3.5,-.3,2.2]){
  const bout={executionQuality:97,actualLengthMinutes:16,crowdResponse};
  const plain=rateSingles(bout),read=rateSingles({...bout,alignmentDelta});
  assert.equal(read.ratings.get("m"),plain.ratings.get("m"));
  assert.ok(Math.abs(read.receipt.matches[0]!.crowdResponse-crowdResponse-alignmentDelta)<.06);
 }
});
