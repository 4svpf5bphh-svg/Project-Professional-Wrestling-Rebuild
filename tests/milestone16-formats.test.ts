import test from "node:test";
import assert from "node:assert/strict";
import {competitionFixtures,roundRobinStandings} from "../src/domain/tournament-bracket.js";
import {resolveMatchBeats} from "../src/simulation/resolve-match-beats.js";
import {validateCertifiedMatchBeats} from "../src/domain/certified-match-beats.js";

test("six-entrant rotation issues each exact pairing once and every round uses each entrant once",()=>{
 const seeding=["a","b","c","d","e","f"];
 const fixtures=competitionFixtures("ROUND_ROBIN",seeding);
 assert.equal(fixtures.length,15);
 assert.equal(new Set(fixtures.map(f=>[f.a,f.b].sort().join(":"))).size,15);
 for(let round=1;round<=5;round++){
  const entrants=fixtures.filter(f=>f.round===round).flatMap(f=>[f.a,f.b]);
  assert.deepEqual(entrants.sort(),seeding);
 }
});

test("block ties use results between tied wrestlers, then win count and declared seed",()=>{
 const seeds=["a","b","c","d"];
 const fixtures=[
  {a:"a",b:"b",winner:"b"},{a:"a",b:"c",winner:"a"},{a:"a",b:"d",winner:"a"},
  {a:"b",b:"c",winner:"b"},{a:"b",b:"d",winner:"d"},{a:"c",b:"d",winner:"c"}
 ].map(result=>({...result,complete:true}));
 assert.deepEqual(roundRobinStandings(seeds,fixtures).map(r=>[r.id,r.points,r.tiePoints]),
  [["b",4,2],["a",4,0],["c",2,2],["d",2,0]]);
 const draws=fixtures.map(f=>({...f,winner:null}));
 assert.deepEqual(roundRobinStandings(seeds,draws).map(r=>r.id),seeds);
 const stopped=roundRobinStandings(seeds,[{...draws[0]!,noContest:true}]);
 assert.deepEqual(stopped.find(s=>s.id==="a"),{
  id:"a",seed:1,wins:0,draws:0,losses:0,noContests:1,points:0,tiePoints:0
 });
});

test("the same simulation resolves a repeatable legal near fall or tag and never gives a draw a winning move",()=>{
 const match={matchId:"match",position:0,crowdResponse:86,actualFinish:"CLEAN_PIN",actualWinnerSide:"A"};
 const base={seed:"100",match,sides:[{id:"A",people:["w"]},{id:"B",people:["l"]}],
  minutes:17,execution:88,technical:84,competitiveness:75,standardRules:true,
  elimination:false,repertoire:new Map()};
 const strong=Array.from({length:12},(_,i)=>({...base,seed:String(i)}));
 const example=strong.find(input=>resolveMatchBeats(input).beats.some(b=>b.kind==="NEAR_FALL"))!;
 assert.ok(example);
 const result=resolveMatchBeats(example);
 assert.deepEqual(resolveMatchBeats(example),result);
 assert.ok(result.beats.some(b=>b.kind==="NEAR_FALL"&&b.cover==="l"&&b.escape==="w"));
 assert.equal(validateCertifiedMatchBeats(result,["w","l"],[["w"],["l"]],"CLEAN_PIN",["w"]),result);
 const tag=strong.map(input=>resolveMatchBeats({...input,sides:[
  {id:"A",people:["w","p"]},{id:"B",people:["l","q"]}]})).find(r=>r.beats.some(b=>b.kind==="HOT_TAG"))!;
 assert.ok(tag);
 assert.equal(validateCertifiedMatchBeats(tag,["w","p","l","q"],[["w","p"],["l","q"]],"CLEAN_PIN",["w","p"]),tag);
 assert.throws(()=>validateCertifiedMatchBeats({v:1,beats:[{kind:"HOT_TAG",out:"w",in:"l"}]},
  ["w","p","l","q"],[["w","p"],["l","q"]],"CLEAN_PIN",["w","p"]),/legal|hot tag/i);
 const draw=resolveMatchBeats({...example,match:{...match,actualWinnerSide:null,actualFinish:"TIME_LIMIT_DRAW"}});
 assert.ok(!draw.beats.some(b=>b.kind==="FINISHER"));
});
