import test from "node:test";
import assert from "node:assert/strict";
import {authenticShowSeries,defaults,validateSchedule} from "../src/domain/show-calendar.js";
import {premiumPolicy,projectYearEvents,scheduledSeriesOnWeek,
 nextAiPremiumSeason,spreadPremiumWeeks,suggestedAnnualPremiumEvents,validateAnnualPremiumEvents}
 from "../src/domain/annual-premium-plan.js";
test("promotion tiers give realistic yearly premium limits and broad spacing",()=>{
 assert.deepEqual(["LOCAL","INDEPENDENT","RISING","NATIONAL","GLOBAL"]
  .map(t=>premiumPolicy(t as "LOCAL")),[
  {minimum:0,maximum:2,recommended:0,minGap:8},
  {minimum:0,maximum:4,recommended:1,minGap:8},
  {minimum:0,maximum:8,recommended:4,minGap:4},
  {minimum:0,maximum:12,recommended:6,minGap:3},
  {minimum:0,maximum:12,recommended:12,minGap:3}
 ]);
});
test("a World with no annual override retains the original yearly PPV identity",()=>{
 const s=defaults("Example",1,4);
 assert.deepEqual(projectYearEvents(s,1).map(e=>e.week),
  Array.from({length:13},(_,i)=>4*(i+1)));
 assert.equal(scheduledSeriesOnWeek(s,1,4)[1]?.name,"Example Premium");
 const proposed=suggestedAnnualPremiumEvents(s,"LOCAL",2,"Example");
 assert.deepEqual(proposed,[]);
 validateAnnualPremiumEvents({year:2,tier:"LOCAL",events:proposed,series:s});
 const plans=new Map([[2,proposed]]);
 assert.equal(scheduledSeriesOnWeek(s,2,4,plans).length,1);
 assert.equal(scheduledSeriesOnWeek(s,2,12,plans).length,1);
 assert.equal(scheduledSeriesOnWeek(s,1,4,plans).length,2,
  "Year 1 has not been rewritten by Year 2's player commitment");
});
test("overscheduling, short gaps, duplicate weeks and invalid identities fail",()=>{
 const series=defaults("Example",1,4);
 const two=suggestedAnnualPremiumEvents(series,"LOCAL",2,"Example",2);
 const check=(events:typeof two)=>validateAnnualPremiumEvents({
  year:2,tier:"LOCAL",events,series});
 assert.throws(()=>check(Array.from({length:5},(_,i)=>({
  seriesId:two[0]!.seriesId,week:2+i*10
 }))),/cannot schedule more/);
 assert.throws(()=>check([two[0]!,{...two[0]!,week:15}]),/weeks between/);
 assert.throws(()=>check([two[0]!,two[0]!]),/one PPV/i);
 assert.throws(()=>check([{seriesId:"not in promotion",week:2}]),/existing active/);
 assert.throws(()=>check([{...two[0]!,week:0}]),/World week/);
 assert.throws(()=>check([{...two[0]!,week:53}]),/World week/);
});
test("certified/dated cards survive year editing and World New Year",()=>{
 const s=defaults("Example",1,4);
 const e=suggestedAnnualPremiumEvents(s,"RISING",2,"Example");
 validateAnnualPremiumEvents({year:2,tier:"RISING",events:e,series:s,
  previous:[{seriesId:e[0]!.seriesId,week:49}]});
 assert.throws(()=>validateAnnualPremiumEvents({year:2,tier:"LOCAL",
  events:[{seriesId:e[0]!.seriesId,week:3}],series:s,
  previous:[{seriesId:e[0]!.seriesId,week:50}]}),/after the previous year/);
 assert.throws(()=>validateAnnualPremiumEvents({year:2,tier:"RISING",
  events:e,series:s,grandfathered:[{seriesId:e[0]!.seriesId,week:21}]}),
  /cannot be cancelled/);
 validateAnnualPremiumEvents({year:2,tier:"LOCAL",events:e.slice(0,2),
  series:s,grandfathered:[{week:e[0]!.week,seriesId:null}]});
});
test("a named yearly PPV edition keeps original identity and protects booked name",()=>{
 const series=defaults("Example",1,4);
 const first=suggestedAnnualPremiumEvents(series,"LOCAL",2,"Example",1)[0]!;
 const named={...first,name:"Crossfire"};
 validateAnnualPremiumEvents({year:2,tier:"LOCAL",series,events:[named]});
 assert.deepEqual(projectYearEvents(series,2,new Map([[2,[named]]])),[named]);
 assert.equal(scheduledSeriesOnWeek(series,2,named.week,new Map([[2,[named]]]))
  .find(s=>s.eventType==="MAJOR")?.name,"Crossfire");
 assert.throws(()=>validateAnnualPremiumEvents({year:2,tier:"LOCAL",series,
  events:[{...named,name:"Different"}],
  grandfathered:[{week:named.week,seriesId:named.seriesId,name:"Crossfire"}]}),
 /cannot be cancelled, renamed or moved/);
 assert.throws(()=>validateAnnualPremiumEvents({year:2,tier:"LOCAL",series,
  events:[{...named,name:" "}] }),/edition name/);
});
test("historic WWE/AEW annual event names are never replaced or invented",()=>{
 for(const name of ["WWE","AEW"]){
  const s=defaults(name,1,4);
  const plans=suggestedAnnualPremiumEvents(s,"GLOBAL",3,name);
  assert.deepEqual(plans,projectYearEvents(s,3));
  validateAnnualPremiumEvents({year:3,tier:"GLOBAL",events:plans,
   series:s,originalName:name});
  assert.throws(()=>validateAnnualPremiumEvents({year:3,tier:"GLOBAL",
   events:plans.map((x,i)=>i===0?{...x,name:"Not official"}:x),
   series:s,originalName:name}),/Official annual/);
 }
});

test("authentic schedules preserve stock cadence and deliver distinct premium series within each tier",()=>{
 const worlds=[
  ["WWE","GLOBAL",12],["AEW","NATIONAL",10],["NJPW","NATIONAL",6],
  ["NXT","RISING",4],["TNA Wrestling","RISING",6],["CMLL","INDEPENDENT",3],
  ["ROH","INDEPENDENT",3],["STARDOM","RISING",4],["Northstar Pro","INDEPENDENT",1],
  ["Crown Pro","INDEPENDENT",1],["Revolution Championship Wrestling","INDEPENDENT",1],
  ["Northstar Championship Wrestling","INDEPENDENT",1],["Apex Alliance","INDEPENDENT",1],
 ] as const;
 for(const [[name,tier,count],i] of worlds.map((row,i)=>[row,i] as const)){
  const series=authenticShowSeries("promotion-"+String(i+1).padStart(3,"0"),name,i<3?1:2,4)!;
  validateSchedule(series);
  const events=suggestedAnnualPremiumEvents(series,tier,1,name);
  assert.equal(events.length,count,name);
  assert.equal(new Set(events.map(e=>e.seriesId)).size,count,name);
  assert.equal(new Set(events.map(e=>e.week)).size,count,name);
  validateAnnualPremiumEvents({year:1,tier,events,series});
 }
 for(const count of [0,1,2,4,6,10,12])assert.equal(spreadPremiumWeeks(count).length,count);
 assert.equal(authenticShowSeries("promotion-009","Chaotic Wrestling Alliance",2,4),undefined);
 assert.equal(authenticShowSeries("promotion-010","Revolution Pro",2,4)
  ?.find(s=>s.role==="FLAGSHIP")?.name,"RevPro Live");
});

test("AI growth is staged and distress or a smaller tier contracts the schedule",()=>{
 const series=authenticShowSeries("promotion-002","AEW",1,4)!;
 const current=projectYearEvents(series,1);
 const evidence={cash:1e6,weeklyNet:100,fixedOverhead:1e4,distress:"HEALTHY",
  meanNet:12000,meanDemand:.94,availableTalent:30};
 const input={series,current,lastDeliveredWeek:51,reserve:["Grand Slam","Fight for the Fallen"],evidence};
 const expanded=nextAiPremiumSeason({...input,tier:"NATIONAL"});
 assert.equal(expanded.length,11);
 assert.equal(expanded.filter(e=>e.name==="Grand Slam").length,1);
 validateAnnualPremiumEvents({year:2,tier:"NATIONAL",series,events:expanded,previous:current});
 assert.equal(nextAiPremiumSeason({...input,tier:"NATIONAL",
  evidence:{...evidence,cash:1200,distress:"CRISIS"}}).length,8);
 assert.equal(nextAiPremiumSeason({...input,tier:"INDEPENDENT"}).length,4);
 const grandfathered=current.slice(0,3);
 validateAnnualPremiumEvents({year:2,tier:"LOCAL",series,events:grandfathered,existing:grandfathered});
 assert.throws(()=>validateAnnualPremiumEvents({year:2,tier:"LOCAL",series,
  events:grandfathered.map((e,i)=>i===2?{...e,week:e.week+1}:e),existing:grandfathered}),/cannot schedule more/);
});
