import test from "node:test";
import assert from "node:assert/strict";
import {PROMOTER_ACHIEVEMENT_DEFINITIONS,PROMOTER_ACHIEVEMENT_CATEGORIES,
 RIVALRY_TROPHIES,EMPTY_PROMOTER_COUNTERS,derivePromoterAchievements}
 from "../src/domain/promoter-achievements.js";

test("Trophy Room retains 47 legacy trophies, adds 3 Booker's Challenge and 14 stable multiplayer trophies",()=>{
 const defs=PROMOTER_ACHIEVEMENT_DEFINITIONS;
 assert.equal(defs.length,50);
 assert.equal(new Set(defs.map(a=>a.key)).size,defs.length);
 assert.equal(new Set(defs.map(a=>a.category)).size,6);
 assert.equal(Object.keys(PROMOTER_ACHIEVEMENT_CATEGORIES).length,7);
 assert.equal(RIVALRY_TROPHIES.length,14);
 assert.equal(new Set([...defs.map(d=>d.key),...RIVALRY_TROPHIES.map(d=>d[0])]).size,64);
 for(const d of defs){
  assert.ok(d.description.length>14&&d.target>0&&d.unit.length>0);
  assert.ok(d.key===d.key.toUpperCase());
 }
});
test("Promoter prestige is earned from facts; purchases never affect it",()=>{
 const empty=derivePromoterAchievements(EMPTY_PROMOTER_COUNTERS);
 assert.equal(empty.earnedCount,0);
 assert.equal(empty.rank,"ROOKIE BOOKER");
 assert.ok(empty.achievements.every(a=>!a.earned&&a.percent===0));
 const progressed=derivePromoterAchievements({
  ...EMPTY_PROMOTER_COUNTERS,shows:7,premiumShows:1,liveSegments:3,
  greatMatches:2,profitableShows:2,totalAttendance:1020
 });
 assert.equal(progressed.achievements.find(a=>a.key==="FIRST_BELL")?.earned,true);
 assert.equal(progressed.achievements.find(a=>a.key==="TEN_SHOWS")?.percent,70);
 assert.equal(progressed.achievements.find(a=>a.key==="FIRST_CLASSIC")?.earned,true);
 assert.equal(progressed.achievements.find(a=>a.key==="PREMIUM_PROFIT")?.earned,false);
 assert.ok(progressed.prestigeScore>0&&progressed.earnedCount>0);
 assert.equal(empty.nextUp?.label,"First Bell");
 const near=derivePromoterAchievements({...EMPTY_PROMOTER_COUNTERS,shows:1,greatMatches:4,totalAttendance:600});
 assert.deepEqual(near.nextUp,{label:"Show Stealer",recorded:"4 of 5 · 4★ matches"});
 const later=derivePromoterAchievements({...EMPTY_PROMOTER_COUNTERS,shows:1000,
  premiumShows:100,liveSegments:100,hotSegments:100,
  greatMatches:100,excellentMatches:100,fiveStarMatches:50,
  profitableShows:200,profitablePremiumShows:50,hotShows:100,
  totalAttendance:1000000,rivalriesStarted:100,rivalriesConcluded:100,
  titleDefences:100,completedTitleReigns:100,bookersChallenges:20});
 assert.equal(later.earnedCount,50);
 assert.equal(later.total,64);
 assert.equal(later.rank,"HALL OF FAME");
 const rivalry=derivePromoterAchievements(EMPTY_PROMOTER_COUNTERS,{RATINGS_WAR:1,HOTTER_THAN_YOU:1});
 assert.equal(rivalry.prestigeScore,3);
 assert.equal(rivalry.earnedCount,2);
 assert.ok(rivalry.achievements.every(trophy=>!trophy.earned||trophy.category==="MULTIPLAYER"));
 assert.ok(later.achievements.filter(a=>a.category!=="MULTIPLAYER").every(a=>a.progress===a.target&&a.percent===100));
});
