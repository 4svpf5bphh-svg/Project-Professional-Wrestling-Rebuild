import assert from "node:assert/strict";
import test from "node:test";
import {reaction} from "../src/ui/arena-moments.js";

test("the director preserves every certified pop and heel-heat band",()=>{
 for(const [score,label] of [
  [0,"STFU!"],[20,"WHAT?!"],[35,"WEAK POP"],[50,"GOOD POP"],
  [70,"HOT!"],[85,"MASSIVE POP!"],[97,"MEGA POP!"],
 ] as const)assert.equal(reaction(score)?.phrase,label);
 for(const [score,label] of [[69,"HEEL HEAT"],[70,"LOUD BOOS!"],[85,"NUCLEAR HEAT!"]] as const)
  assert.equal(reaction(score,"HEEL_HEAT")?.phrase,label);
 assert.equal(reaction(Number.NaN),null);
});
