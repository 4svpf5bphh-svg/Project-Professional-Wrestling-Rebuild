import assert from "node:assert/strict";
import test from "node:test";
import {TRYOUT_FINISHES,TRYOUT_PACES,tryoutCrowd,tryoutReport,tryoutVerdict,type TryoutWrestler} from "../src/domain/tryout-match.js";
import {reportLines} from "../src/ui/ringside-playback.js";

const wrestler=(name:string,alignment:string|null,extra:Partial<TryoutWrestler>={}):TryoutWrestler=>({personId:name,name,division:"MEN",
 alignment,popularity:60,inRingQuality:70,...extra});
const hero=wrestler("Ann Hero","FACE",{finisherMove:"Final Curtain"}),villain=wrestler("Bea Villain","HEEL",{signatureMove:"Cold Snap"});

test("every tryout the promoter can book tells its ending only at the end",()=>{
 for(const pace of TRYOUT_PACES)for(const finish of TRYOUT_FINISHES)for(const [winner,loser] of [[hero,villain],[villain,hero]] as const){
  const plan={winner,loser,pace:pace.id,finish:finish.id},report=tryoutReport(plan);
  assert.doesNotMatch(report,/undefined|null|\d/);
  const last=report.split("\n\n").at(-1)!,before=report.slice(0,-last.length);
  assert.doesNotMatch(before,/Three\.|taps out/,"no spoiler before the finish");
  assert.match(last,/Three\.|taps out/);
  assert.equal(reportLines(report).join(""),report);
  for(const character of ["BRICK","SYBLE"] as const)assert.doesNotMatch(tryoutVerdict(plan,character),/undefined|—/);
 }
});
test("the lesson matches the booking and unknown talent still works",()=>{
 const plan={winner:hero,loser:villain,pace:"FAST" as const,finish:"CLEAN_PIN" as const};
 assert.ok(tryoutCrowd(plan)>tryoutCrowd({...plan,loser:{...villain,alignment:"FACE"}}));
 assert.match(tryoutVerdict({...plan,finish:"CHEAT"},"BRICK"),/harder sell/);
 assert.match(tryoutVerdict({...plan,loser:{...villain,alignment:"FACE"}},"SYBLE"),/two heroes/);
 const unknown=wrestler("Cat",null,{popularity:null,inRingQuality:null});
 const crowd=tryoutCrowd({...plan,winner:unknown,loser:{...unknown,name:"Dee"}});
 assert.ok(crowd>=5&&crowd<=98);
});
