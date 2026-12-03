import test from "node:test";
import assert from "node:assert/strict";
import {projectRatingsWarWeek,type RatingsWarEpisode} from "../src/domain/ratings-war-settlement.js";
import {televisionCampaignRating} from "../src/domain/television-gambits.js";
const e=(showId:string,promotionId:string,day:number,hour:number,
 householdRating:number,crowdResponse=80):RatingsWarEpisode=>({
 showId,promotionId,day,hour,householdRating,
 estimatedViewers:Math.round(householdRating*1_685_000/1000)*1000,crowdResponse
});
test("same-day same-hour television redistributes viewers without adding or losing them",()=>{
 const episodes=[e("a","a",5,20,3.2),e("b","b",5,20,2.5)];
 const out=projectRatingsWarWeek(episodes);
 assert.equal(out.length,2);
 assert.equal(out[0]!.opponents,1);
 assert.equal(out[1]!.opponents,1);
 assert.ok(out[0]!.change>0&&out[1]!.change<0);
 assert.equal(out[0]!.change,-out[1]!.change);
 assert.equal(Math.round((out[0]!.householdRating+out[1]!.householdRating)*10),57);
 assert.ok(out[0]!.estimatedViewers>episodes[0]!.estimatedViewers);
 assert.ok(out[1]!.estimatedViewers<episodes[1]!.estimatedViewers);
 assert.equal(JSON.stringify(episodes),JSON.stringify([e("a","a",5,20,3.2),e("b","b",5,20,2.5)]));
});
test("different days or network time windows are league rivals, not head-to-head",()=>{
 const episodes=[e("a","a",2,20,3.0),e("b","b",4,20,1.8),e("c","c",2,21,2.2)];
 const out=projectRatingsWarWeek(episodes);
 assert.ok(out.every(x=>x.change===0&&x.opponents===0));
 assert.deepEqual(projectRatingsWarWeek([...episodes].reverse()).sort((a,b)=>
  a.promotionId.localeCompare(b.promotionId)),out);
});
test("strong performers can win an even-airtime contest without promotion-order advantage",()=>{
 const list=[e("low","underdog",3,20,2.4,96),e("high","incumbent",3,20,2.5,57)];
 const result=projectRatingsWarWeek(list);
 assert.ok(result.find(x=>x.promotionId==="underdog")!.change>0);
 assert.ok(result.find(x=>x.promotionId==="incumbent")!.change<0);
 assert.deepEqual(projectRatingsWarWeek([...list].reverse()),result,
  "World show order does not change the certified audience contest");
});
test("same-slot ties and solo broadcasts stay level while a local audience can move by hundredths",()=>{
 const tied=projectRatingsWarWeek([e("a","a",4,20,1.9),e("b","b",4,20,1.9)]);
 assert.ok(tied.every(x=>x.change===0&&x.opponents===1));
 const tiny=projectRatingsWarWeek([e("a","a",4,20,.2),e("b","b",4,20,1.9)]);
 assert.deepEqual(tiny.map(x=>x.change),[-.04,.04]);
 assert.deepEqual(tiny.map(x=>x.householdRating),[.16,1.94]);
 assert.deepEqual(projectRatingsWarWeek([e("a","a",4,20,.04),e("b","b",4,20,1.9)]).map(x=>x.change),[0,0]);
 assert.deepEqual(projectRatingsWarWeek([e("solo","solo",7,18,.07)])[0]!.householdRating,.07);
});
test("a crowded ratings night remains zero sum, capped and deterministic",()=>{
 const input=Array.from({length:12},(_,i)=>e("episode-"+i,"promotion-"+i,6,21,
  0.9+i*.3,52+i*3));
 const out=projectRatingsWarWeek(input);
 assert.equal(out.reduce((s,x)=>s+Math.round(x.change*100),0),0);
 assert.equal(out.reduce((sum,x)=>sum+x.estimatedViewers,0),input.reduce((sum,x)=>sum+x.estimatedViewers,0));
 for(const x of out){
  assert.ok(Math.abs(x.change)<=Math.floor(Math.round(x.baseRating*100)/5)/100);
  assert.ok(Math.abs(x.change)<=.30);
  assert.equal(x.opponents,11);
  assert.ok(x.householdRating>=0);
 }
 assert.deepEqual(projectRatingsWarWeek([...input].reverse()),out);
});

test("one slot loss is shared by two tied leaders without charging the trailing show twice",()=>{
 const input=[e("first","a",5,20,5),e("third","c",5,20,3),e("second","b",5,20,5)];
 const out=projectRatingsWarWeek(input);
 assert.deepEqual(out.map(x=>x.change),[.15,.15,-.30]);
 assert.deepEqual(out.map(x=>x.opponents),[2,2,2]);
 assert.equal(out[0]!.estimatedViewers-input[0]!.estimatedViewers,
  out[1]!.estimatedViewers-input[2]!.estimatedViewers);
 assert.equal(out.reduce((sum,x)=>sum+x.estimatedViewers,0),
  input.reduce((sum,x)=>sum+x.estimatedViewers,0));
 for(const first of input){
  const rest=input.filter(x=>x!==first);
  assert.deepEqual(projectRatingsWarWeek([first,...rest]),out);
  assert.deepEqual(projectRatingsWarWeek([first,...rest.reverse()]),out);
 }
});

test("slot-wide ties are neutral and a station at the rating ceiling can receive only its remaining headroom",()=>{
 const tied=projectRatingsWarWeek([e("one","a",3,20,3),e("two","b",3,20,3),e("three","c",3,20,3)]);
 assert.deepEqual(tied.map(x=>x.change),[0,0,0]);
 assert.deepEqual(tied.map(x=>x.opponents),[2,2,2]);

 const input=[e("one","a",3,20,9.99),e("two","b",3,20,5),e("three","c",3,20,3)];
 const out=projectRatingsWarWeek(input);
 assert.equal(out[0]!.householdRating,10);
 assert.equal(out[0]!.change,.01);
 assert.equal(out.reduce((sum,x)=>sum+Math.round(x.change*100),0),0);
 assert.equal(out.reduce((sum,x)=>sum+x.estimatedViewers,0),
  input.reduce((sum,x)=>sum+x.estimatedViewers,0));
});
test("malformed broadcasts, duplicate companies and unbounded worlds fail closed",()=>{
 assert.throws(()=>projectRatingsWarWeek([e("one","p",1,20,1),e("two","p",1,20,2)]),/Invalid/);
 assert.throws(()=>projectRatingsWarWeek([e("one","p",0,20,1)]),/Invalid/);
 assert.throws(()=>projectRatingsWarWeek([e("one","p",1,24,1)]),/Invalid/);
 assert.throws(()=>projectRatingsWarWeek([e("one","p",1,20,-1)]),/Invalid/);
 assert.throws(()=>projectRatingsWarWeek([e("one","p",1,20,1.555)]),/Invalid/);
 assert.throws(()=>projectRatingsWarWeek(Array.from({length:129},(_,i)=>
  e("s"+i,"p"+i,1,20,1))),/bounded/);
});

test("A signed broadcaster loses head-to-head eligibility when a certified show airs on the wrong day",()=>{
 const out=projectRatingsWarWeek([e("a","a",5,20,2.8),{...e("b","b",5,20,2.2),hour:null}]);
 assert.ok(out.every(x=>x.opponents===0&&x.change===0));
 assert.equal(out[1]!.householdRating,2.2);
});

test("a delivered campaign raises only its own pre-contest audience and a miss has a smaller downside",()=>{
 assert.deepEqual(televisionCampaignRating(.30,true),{rating:.33,change:.03});
 assert.deepEqual(televisionCampaignRating(.30,false),{rating:.28,change:-.02});
 assert.deepEqual(televisionCampaignRating(4,true),{rating:4.16,change:.16});
 assert.deepEqual(televisionCampaignRating(4,false),{rating:3.9,change:-.10});
 assert.equal(televisionCampaignRating(9.97,true).rating,10);
 const broadcasts=[e("promoted","a",3,20,4.16),e("rival","b",3,20,3),e("other hour","c",3,21,2.4)];
 const ratings=projectRatingsWarWeek(broadcasts);
 assert.deepEqual(ratings.map(result=>result.opponents),[1,1,0]);
 assert.equal(ratings.reduce((sum,result)=>sum+result.estimatedViewers,0),
  broadcasts.reduce((sum,episode)=>sum+episode.estimatedViewers,0));
 assert.equal(ratings.reduce((sum,result)=>sum+Math.round(result.change*100),0),0);
});
