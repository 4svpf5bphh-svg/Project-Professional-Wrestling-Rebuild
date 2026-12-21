import test from "node:test";
import assert from "node:assert/strict";
import {evaluateProgrammeSignals,programmeHeatBand,PROGRAMME_HEAT_BANDS} from "../src/domain/programme-signals.js";
const a=(weekIndex:number,signature="SEGMENT:a|b",impact=80)=>({
 programmeId:"feud",weekIndex,signature,impact});
test("the public heat bands and the payoff gate use the shared cutoffs",()=>{
 assert.equal(programmeHeatBand(null),"Unproven");
 assert.equal(programmeHeatBand(39.99),"Cold");
 assert.equal(programmeHeatBand(40),"Building");
 assert.equal(programmeHeatBand(57.99),"Building");
 assert.equal(programmeHeatBand(58),"Hot");
 assert.equal(programmeHeatBand(71.99),"Hot");
 assert.equal(programmeHeatBand(72),"Must-see");
 assert.equal(PROGRAMME_HEAT_BANDS.payoffReady,53);
 assert.equal(programmeHeatBand(PROGRAMME_HEAT_BANDS.payoffReady),"Building");
});
test("original heat/repetition uses recent actual stories, not lifetime counters",()=>{
 const first=evaluateProgrammeSignals([a(15)],15);
 assert.ok(first.heat!==null&&first.heat>50);
 assert.equal(first.repetition,0);
 const repeated=evaluateProgrammeSignals([a(15),a(16)],16);
 assert.ok(repeated.repetition>0);
 assert.ok(repeated.heat!==null);
 const fresh=evaluateProgrammeSignals([a(15),a(16,"MATCH:a|b")],16);
 assert.equal(fresh.repetition,0);
});
test("invalid future events fail closed and no stories leave heat unknown",()=>{
 assert.equal(evaluateProgrammeSignals([],4).heat,null);
 assert.throws(()=>evaluateProgrammeSignals([a(6)],4),/Invalid completed/);
 assert.ok(evaluateProgrammeSignals([a(0)],9).heat!<50);
});

test("six distinct weekly chapters build heat without weekly presence becoming repetition",()=>{
 const fresh=evaluateProgrammeSignals(Array.from({length:6},(_,week)=>a(week,"chapter-"+week)),5);
 const stale=evaluateProgrammeSignals(Array.from({length:6},(_,week)=>a(week)),5);
 assert.equal(fresh.repetition,0);
 assert.ok(stale.repetition>=40);
 assert.ok(fresh.heat!-stale.heat!>=10);
});
