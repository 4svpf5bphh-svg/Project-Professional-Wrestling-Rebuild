import test from "node:test";
import assert from "node:assert/strict";
import {humanWeekNews} from "../src/domain/human-week-news.js";

const show=(promotionId:string,crowd:number,stars:number|null,showId=promotionId+"-tv")=>({
 showId,promotionId,promotionName:promotionId.toUpperCase(),showName:promotionId.toUpperCase()+" Weekly",
 crowd,averageStars:stars,premium:false});

test("two player promotions get a who-won-the-week headline from public results",()=>{
 const [rivals,...rest]=humanWeekNews({weekIndex:9,
  shows:[show("crown",70,3.1),show("atlas",78,3.4)],coveredPromotionIds:new Set(["crown","atlas"])});
 assert.equal(rest.length,0);
 assert.equal(rivals!.key,"rivals:week:9");
 assert.equal(rivals!.promotionId,"atlas");
 assert.match(rivals!.title,/^Who won the week\? ATLAS (wins|runs away with) it over CROWN$/);
 assert.match(rivals!.summary,/ATLAS's ATLAS Weekly drew a 78\/100 crowd with 3\.40-star matches/);
});

test("close weeks are edged; a player's best show of the week counts",()=>{
 const stories=humanWeekNews({weekIndex:1,coveredPromotionIds:new Set(["a","b"]),
  shows:[show("a",60,3),show("a",80,3.5,"a-ppv"),show("b",80,3.3)]});
 assert.equal(stories[0]!.showId,"a-ppv");
 assert.match(stories[0]!.title,/ edges it over B$/);
});

test("a player promotion left out of the edition gets a spotlight; one player alone gets no versus",()=>{
 const stories=humanWeekNews({weekIndex:1,shows:[show("solo",45,null)],coveredPromotionIds:new Set()});
 assert.equal(stories.length,1);
 assert.equal(stories[0]!.key,"spotlight:solo:solo-tv");
 assert.equal(stories[0]!.summary,"SOLO Weekly drew a 45/100 crowd. A quiet night, with room to build.");
 assert.deepEqual(humanWeekNews({weekIndex:1,shows:[],coveredPromotionIds:new Set()}),[]);
});
