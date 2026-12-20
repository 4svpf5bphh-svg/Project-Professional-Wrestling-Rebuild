import assert from "node:assert/strict";
import test from "node:test";
import {reaction} from "../src/ui/arena-moments.js";

test("the director preserves every certified pop and heel-heat band",()=>{
 for(const [score,label] of [
  [0,"STFU!"],[20,"WHAT?!"],[35,"WEAK POP"],[50,"GOOD POP"],
  [72,"HOT!"],[71,"GOOD POP"],[85,"HOT!"],[90,"MASSIVE POP!"],[97,"MEGA POP!"],
 ] as const)assert.equal(reaction(score)?.phrase,label);
 for(const [score,label] of [[71,"HEEL HEAT"],[72,"LOUD BOOS!"],[90,"NUCLEAR HEAT!"]] as const)
  assert.equal(reaction(score,"HEEL_HEAT")?.phrase,label);
 assert.equal(reaction(Number.NaN),null);
});
