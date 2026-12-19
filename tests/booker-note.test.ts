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

test("a chosen tone adds one line in the adviser's voice",()=>{
 const base={premium:false,mainEvent:["A","B"],angles:1,promisesKept:0,titleMatch:false};
 assert.match(bookerNote({...base,adviser:"BRICK",tone:"PROTECT_CHAMPION"})??"",/belt stays off the line/);
 assert.match(bookerNote({...base,adviser:"SYBLE",tone:"BUILD_TO_PPV"})??"",/sells the PPV, darling/);
 assert.match(bookerNote({...base,adviser:"BRICK",tone:"WORKRATE"})??"",/no shortcuts/);
 assert.equal(bookerNote({...base,adviser:"BRICK"}),bookerNote({...base,adviser:"BRICK",tone:null}));
});
