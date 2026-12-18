import {test} from "node:test";
import assert from "node:assert/strict";
import {existsSync} from "node:fs";
import {arenaVenue,DEFAULT_ARENA_STYLE,readArenaStyle} from "../src/domain/arena-style.js";
import {occupancy} from "../src/ui/arena-render.js";
import {reaction,titleWin} from "../src/ui/arena-moments.js";
import type {ShowResultEntry} from "../src/db/show-results-view.js";

test("certified crowd response uses the calibrated bands without rounding",()=>{
 for(const [i,n] of [0,20,35,50,70,85,97].entries()){
  assert.equal(reaction(n)?.level,i);
  if(n)assert.equal(reaction(n-.1)?.level,i-1);
 }
 assert.equal(reaction(12,"HEEL_HEAT")?.phrase,"HEEL HEAT");
 assert.equal(reaction(99,"HEEL_HEAT")?.phrase,"NUCLEAR HEAT!");
 assert.equal(reaction(100)?.phrase,"MEGA POP!");
 assert.equal(reaction(NaN),null);
});

test("only a certified new holder gets the championship animation",()=>{
 const match=(changed:boolean,winnerName:string|null,division="SINGLES")=>({type:"MATCH",
  fallout:{title:{name:"International",changed,winnerName,division,priorHolderName:"Holder"}}}) as ShowResultEntry;
 assert.equal(titleWin(match(false,"Holder")),null);
 assert.equal(titleWin(match(true,"Holder")),null);
 assert.equal(titleWin(match(false,null)),null);
 assert.equal(titleWin(match(true,null)),null);
 assert.equal(titleWin(match(true,"Challenger"))?.winnerName,"Challenger");
 assert.equal(titleWin(match(true,"New team","TAG"))?.division,"TAG");
 assert.equal(titleWin({...match(true,"Other"),type:"SEGMENT"}),null);
});

test("arena styles cannot buy capacity or override production",()=>{
 assert.deepEqual(readArenaStyle(DEFAULT_ARENA_STYLE),DEFAULT_ARENA_STYLE);
 for(const extra of [{p:2},{mat:3},{lights:-1},{stage:8},{color:1.2},{eventApron:1}]){
  assert.throws(()=>readArenaStyle({...DEFAULT_ARENA_STYLE,...extra}));
 }
 assert.equal(occupancy(6800,8000,1),85);
 assert.equal(occupancy(0,0,0),null);
 for(const [i,size] of [450,8000,58000].entries()){
  for(const id of ["hall","field","stadium"])assert.equal(arenaVenue(id,size)%3,i);
 }
 for(let v=0;v<6;v++)for(let a=0;a<3;a++)for(let count=0;count<=100;count++){
  const f=occupancy(count,100,v);
  assert.ok(existsSync("apps/web/public/arena/v1/b"+v+a+"-"+f+".webp"));
 }
});
