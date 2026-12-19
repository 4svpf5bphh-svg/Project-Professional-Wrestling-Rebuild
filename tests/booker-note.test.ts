import assert from "node:assert/strict";
import test from "node:test";
import {bookerNote} from "../src/domain/booker-note.js";

test("the Right Hand presents an AI card in their own voice",()=>{
 const base={premium:false,mainEvent:["Kenny Omega","Adam Cole"],angles:2,promisesKept:1,titleMatch:false};
 const brick=bookerNote({...base,adviser:"BRICK"})!;
 const syble=bookerNote({...base,adviser:"SYBLE"})!;
 assert.match(brick,/boss/);assert.match(brick,/Kenny Omega and Adam Cole/);assert.match(brick,/One promise kept/);
 assert.match(syble,/darling/i);assert.match(syble,/2 angles/);
 assert.notEqual(brick,syble);
 assert.match(bookerNote({...base,adviser:"BRICK",premium:true,titleMatch:true})!,/title on the line/);
 assert.equal(bookerNote({...base,adviser:null}),null);
 assert.equal(bookerNote({...base,adviser:"SYBLE",mainEvent:["Solo"]}),null);
});
