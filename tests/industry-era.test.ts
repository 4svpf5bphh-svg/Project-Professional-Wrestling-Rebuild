import assert from "node:assert/strict";
import test from "node:test";
import {industryEraAt,industryEraAudience,industryEraDemand,upcomingIndustryEra,type EraMatch} from "../src/domain/industry-era.js";
import {reactToShowCard} from "../src/domain/audience-reaction.js";

test("Industry eras announce a full quarter ahead, recur deterministically and cover all four tastes",()=>{
 for(const seed of [8213,20261019,4129,"independent"]){
  const eras=[0,104,260,416,572].map(week=>industryEraAt(seed,week));
  assert.equal(new Set(eras.slice(0,4).map(era=>era.trend)).size,4);
  assert.equal(eras[0]!.trend,eras[4]!.trend);
  assert.equal(upcomingIndustryEra(seed,90),null);
  assert.deepEqual(upcomingIndustryEra(seed,91),eras[1]);
  assert.deepEqual(industryEraAt(seed,103),eras[0]);
  assert.deepEqual(industryEraAt(seed,104),eras[1]);
  assert.deepEqual(industryEraAt(seed,155_999_999),industryEraAt(seed,155_999_999));
 }
});

test("era taste blends in over a quarter and modestly changes the same local card",()=>{
 const seed=8213,current=industryEraAt(seed,104),prior=industryEraAt(seed,103);
 assert.equal(industryEraAudience(seed,104)[prior.trend],.18);
 assert.equal(industryEraAudience(seed,117)[current.trend],.18);
 const middle=industryEraAudience(seed,110);
 assert.ok(middle[prior.trend]!>middle[current.trend]!);
 const profile={interest:78,loyalty:55,home:true,risk:25,workrate:70,stars:30};
 const beats=[{kind:"MATCH" as const,crowd:68,position:0,technical:95,spectacle:15,story:65,strength:34}];
 const baseline=reactToShowCard(profile,beats)[0]!.crowd;
 const season=reactToShowCard({...profile,eraTaste:industryEraAudience(seed,117)},beats)[0]!.crowd;
 assert.ok(Math.abs(season-baseline)>0&&Math.abs(season-baseline)<2);
});

test("A good stylistic fit moves demand a little, blends smoothly and has no permanent penalty",()=>{
 const seed=8213;
 const card:EraMatch[]=[{technical:100,spectacle:35,story:60,talent:[{popularity:70,recognition:67}]}];
 assert.equal(industryEraDemand(seed,20,[]),0);
 assert.equal(industryEraDemand(seed,0,card),0);
 assert.equal(industryEraDemand(seed,103,card),industryEraDemand(seed,104,card));
 assert.notEqual(industryEraDemand(seed,117,card),industryEraDemand(seed,103,card));
 for(let week=0;week<1040;week++){
  const effect=industryEraDemand(seed,week,card);
  assert.ok(Math.abs(effect)<=140);
  assert.ok(Math.abs(effect-industryEraDemand(seed,Math.max(0,week-1),card))<31);
 }
});
