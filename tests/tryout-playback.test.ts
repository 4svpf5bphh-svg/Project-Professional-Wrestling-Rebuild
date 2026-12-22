import assert from "node:assert/strict";
import test from "node:test";
import {crowdPath,lineDelay,reportLines} from "../src/ui/tryout-playback.js";

test("the report plays out word for word",()=>{
 const report="The bell rang. Omega went straight for the knee! \"Not tonight,\" said Joe.\n\nMr. Kingston vs. Dr. Luther was a warm-up… This wasn't. J. White watched on. One, two, three";
 const lines=reportLines(report);
 assert.equal(lines.join(""),report);
 assert.equal(lines.length,7);
 assert.match(lines[3]!,/Mr\. Kingston vs\. Dr\. Luther was a warm-up…$/);
 assert.deepEqual(reportLines(""),[]);
});
test("the crowd moves, repeats for the same match and lands on the certified level",()=>{
 const path=crowdPath("slot-1",78.4,9);
 assert.equal(path.length,9);
 assert.equal(path.at(-1),78.4);
 assert.deepEqual(path,crowdPath("slot-1",78.4,9));
 assert.notDeepEqual(path,crowdPath("slot-2",78.4,9));
 assert.ok(new Set(path).size>4);
 assert.ok(path.every(level=>level>=0&&level<=100));
 assert.deepEqual(crowdPath("x",12,1),[12]);
});
test("lines stay up long enough to read without dragging",()=>{
 assert.equal(lineDelay("Pin."),1700);assert.equal(lineDelay("x".repeat(900)),6500);
});
