import assert from "node:assert/strict";
import test from "node:test";
import {settleDarkMatch,type DarkMatchPlan} from "../src/domain/dark-match.js";

const wrestler=(name:string,level:number)=>({name,popularity:level,inRingQuality:level,matchCraft:level-4,presentation:level-8,stamina:level-12});
const plan:DarkMatchPlan={kind:"TRYOUT",featured:wrestler("New Face",62),opponent:wrestler("Regular",55),featuredWins:true,wants:"money"};

test("a dark match keeps the promoter's result and always reads the same",()=>{
 const first=settleDarkMatch("seed",plan);
 assert.deepEqual(first,settleDarkMatch("seed",plan));
 assert.match(first.report,/^New Face beat Regular/);
 assert.match(settleDarkMatch("seed",{...plan,featuredWins:false}).report,/^Regular beat New Face/);
});
test("a tryout says what the wrestler wants; a return doesn't",()=>{
 assert.match(settleDarkMatch("seed",plan).report,/the pay has to be right/);
 assert.doesNotMatch(settleDarkMatch("seed",{...plan,kind:"RETURN",wants:null}).report,/Afterwards/);
});
test("the crowd follows who is in the ring, and the report has no numbers or stars",()=>{
 const loud=settleDarkMatch("a",{...plan,featured:wrestler("Star",95),opponent:wrestler("Rival",90)});
 const quiet=settleDarkMatch("a",{...plan,featured:wrestler("Green",20),opponent:wrestler("Rookie",25)});
 assert.equal(loud.crowd,"LOUD");assert.equal(quiet.crowd,"QUIET");
 for(const {report} of [loud,quiet])assert.doesNotMatch(report,/\d|star(s)? rating/i);
 assert.doesNotThrow(()=>settleDarkMatch("a",{...plan,featured:{name:"Unknown",popularity:null,inRingQuality:null,matchCraft:null,presentation:null,stamina:null}}));
});
