import test from "node:test";
import assert from "node:assert/strict";
import {projectShowAudience,tvFormMultiplier} from "../src/domain/show-audience.js";

const recent={averageStars:3.4,crowd:70,previousCrowd:70};
test("a show in line with the promotion's own form keeps today's rating",()=>{
 assert.equal(tvFormMultiplier({averageStars:3.4,crowd:70,recent}),1);
 assert.equal(tvFormMultiplier({averageStars:4.6,crowd:95,recent:null}),1,"no history, no change");
});
test("a great night lifts the rating and a weak one drops it, within ±35%",()=>{
 assert.ok(tvFormMultiplier({averageStars:3.9,crowd:76,recent})>1.4-0.1);
 assert.ok(tvFormMultiplier({averageStars:2.9,crowd:64,recent})<0.75);
 assert.equal(tvFormMultiplier({averageStars:5,crowd:100,recent}),1.35);
 assert.equal(tvFormMultiplier({averageStars:1,crowd:20,recent}),0.65);
 assert.ok(tvFormMultiplier({averageStars:3.4,crowd:70,recent:{...recent,previousCrowd:80}})>1,"momentum carries");
});
test("symmetric swings average out, so average sponsor income holds",()=>{
 const up=tvFormMultiplier({averageStars:3.6,crowd:73,recent}),down=tvFormMultiplier({averageStars:3.2,crowd:67,recent});
 assert.ok(Math.abs((up+down)/2-1)<1e-9);
});
test("the TV rating itself moves for a small promotion",()=>{
 const base={tier:"LOCAL" as const,eventType:"REGULAR" as const,mediaReach:35,awareness:40,liveStrength:40,
  loyalty:40,wrestlingInterest:60,expectedDemand:400,averageMatchRating:3.4};
 const flat=projectShowAudience(base).householdRating!;
 const great=projectShowAudience({...base,averageMatchRating:4,tvForm:{averageStars:4,crowd:80,recent}}).householdRating!;
 const poor=projectShowAudience({...base,averageMatchRating:2.9,tvForm:{averageStars:2.9,crowd:64,recent}}).householdRating!;
 assert.ok(great>flat&&poor<flat,JSON.stringify({flat,great,poor}));
 assert.ok(great-poor>=0.03,JSON.stringify({flat,great,poor}));
});
