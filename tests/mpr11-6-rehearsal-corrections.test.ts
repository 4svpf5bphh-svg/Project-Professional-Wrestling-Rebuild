import test from "node:test";
import assert from "node:assert/strict";
import {existsSync,readFileSync} from "node:fs";
import {
 EMPTY_PROMOTER_COUNTERS,derivePromoterAchievements,formatAchievementRecorded,
} from "../src/domain/promoter-achievements.js";
import {favourChampionAdvice} from "../src/domain/right-hand.js";
import {validateAuthoredSegments} from "../src/simulation/legacy/show-segments.js";
import {describeAuthoredSegment} from "../src/domain/segment-results.js";
import {buildEditorSegment,newEditorSegment,restoreEditorSegment} from "../src/ui/card-segment-model.js";

test("completed achievements expose genuine requirement descriptions and recorded accomplishments without generic unlocked wording",()=>{
 const view=derivePromoterAchievements({
  ...EMPTY_PROMOTER_COUNTERS,
  shows:3,
  totalAttendance:2450,
  liveSegments:4,
  hotSegments:1,
  profitableShows:2,
 },{RATINGS_WAR:1});

 const byKey=new Map(view.achievements.map(a=>[a.key,a]));
 const firstBell=byKey.get("FIRST_BELL")!;
 assert.equal(firstBell.earned,true);
 assert.equal(firstBell.recorded,3);
 assert.equal(firstBell.description,"Finish your first certified show.");
 assert.equal(formatAchievementRecorded(firstBell),"Recorded: 3 shows");

 const packedHouse=byKey.get("THOUSAND_FANS")!;
 assert.equal(packedHouse.earned,true);
 assert.equal(packedHouse.recorded,2450);
 assert.equal(packedHouse.description,"Bring 1,000 fans through your gates in total.");
 assert.equal(formatAchievementRecorded(packedHouse),"Recorded: 2,450 total fans");

 const letThemTalk=byKey.get("FIRST_ANGLE")!;
 assert.equal(letThemTalk.earned,true);
 assert.equal(formatAchievementRecorded(letThemTalk),"Recorded: 4 on-screen segments");

 const pipeBomb=byKey.get("FIRST_HOT_ANGLE")!;
 assert.equal(pipeBomb.earned,true);
 assert.equal(formatAchievementRecorded(pipeBomb),"Recorded: 1 hot segment");

 const inTheBlack=byKey.get("FIRST_PROFIT")!;
 assert.equal(inTheBlack.earned,true);
 assert.equal(formatAchievementRecorded(inTheBlack),"Recorded: 2 profitable shows");

 const rivalry=byKey.get("RATINGS_WAR")!;
 assert.equal(rivalry.earned,true);
 assert.equal(formatAchievementRecorded(rivalry),"");

 const inProgress=byKey.get("FIVE_SHOWS")!;
 assert.equal(inProgress.earned,false);
 assert.equal(formatAchievementRecorded(inProgress),"3 / 5 shows");

 const deskSource=readFileSync("src/ui/achievements-desk.ts","utf8");
 assert.doesNotMatch(deskSource,/Achievement unlocked/);
});

test("Right Hand favour champion advice fires concisely on meaningful transitions without weekly spam",()=>{
 const title={championshipId:"world-title",name:"Crown World Championship",startWeekIndex:0,defenses:0};
 const newlyCrownedBrick=favourChampionAdvice({
  character:"BRICK",promotionId:"promotion-009",currentWeekIndex:1,
  guest:{personId:"p-omega",name:"Kenny Omega",remaining:2,expired:false,expiresWeekIndex:9,lastUsedWeekIndex:0,titles:[title]},
 });
 assert.ok(newlyCrownedBrick);
 assert.match(newlyCrownedBrick.copy,/Kenny Omega.*Crown World Championship.*2 appearances/);

 // Intermediate quiet week (Week 4, still 2 dates left, >2 weeks until Week 10): no spam
 assert.equal(favourChampionAdvice({
  character:"BRICK",promotionId:"promotion-009",currentWeekIndex:3,
  guest:{personId:"p-omega",name:"Kenny Omega",remaining:2,expired:false,expiresWeekIndex:9,lastUsedWeekIndex:0,titles:[title]},
 }),null);

 // Dropped to 1 appearance left after Week 5 defence -> fires Brick and Syble warnings
 const oneLeftBrick=favourChampionAdvice({
  character:"BRICK",promotionId:"promotion-009",currentWeekIndex:5,
  guest:{personId:"p-omega",name:"Kenny Omega",remaining:1,expired:false,expiresWeekIndex:9,lastUsedWeekIndex:4,titles:[title]},
 });
 assert.ok(oneLeftBrick);
 assert.match(oneLeftBrick.copy,/Omega’s only got one appearance left/i);
 assert.match(oneLeftBrick.copy,/Crown World Championship/);

 const oneLeftSyble=favourChampionAdvice({
  character:"SYBLE",promotionId:"promotion-009",currentWeekIndex:5,
  guest:{personId:"p-omega",name:"Kenny Omega",remaining:1,expired:false,expiresWeekIndex:9,lastUsedWeekIndex:4,titles:[title]},
 });
 assert.ok(oneLeftSyble);
 assert.match(oneLeftSyble.copy,/one appearance remaining/i);

 // Quiet week after 1-date notice until the final week -> no repeated spam
 assert.equal(favourChampionAdvice({
  character:"BRICK",promotionId:"promotion-009",currentWeekIndex:7,
  guest:{personId:"p-omega",name:"Kenny Omega",remaining:1,expired:false,expiresWeekIndex:9,lastUsedWeekIndex:4,titles:[title]},
 }),null);

 // Approaching Week 10 deadline (Week 9 -> weeksLeft = 2) -> fires deadline reminder
 const deadlineWarn=favourChampionAdvice({
  character:"SYBLE",promotionId:"promotion-009",currentWeekIndex:8,
  guest:{personId:"p-omega",name:"Kenny Omega",remaining:2,expired:false,expiresWeekIndex:9,lastUsedWeekIndex:0,titles:[title]},
 });
 assert.ok(deadlineWarn);
 assert.match(deadlineWarn.copy,/Week 10/);

 // Suppressed if the player has already booked a title match or vacancy promo this week
 assert.equal(favourChampionAdvice({
  character:"BRICK",promotionId:"promotion-009",currentWeekIndex:9,
  guest:{personId:"p-omega",name:"Kenny Omega",remaining:1,expired:false,expiresWeekIndex:9,lastUsedWeekIndex:4,
   titles:[{...title,scheduledThisWeek:true}]},
 }),null);
});

test("voluntary championship vacancy promo requires explicit booking fields and survives editor serialization",()=>{
 const known=new Set(["p-omega"]);
 const valid=validateAuthoredSegments([{
  slotId:"vacate-1",position:0,kind:"PROMO",actorIds:["p-omega"],targetIds:[],
  outcome:"HAPPENS",scene:{location:"IN_RING",visual:"NONE",purpose:"VACATE_CHAMPIONSHIP"},
  vacatedChampionshipId:"world-title",
 }],known);
 assert.equal(valid[0]!.vacatedChampionshipId,"world-title");

 const narrated=describeAuthoredSegment(valid[0]!,new Map([["p-omega","Kenny Omega"]]),true);
 assert.match(narrated.headline,/vacates a championship/i);
 assert.match(narrated.summary,/relinquished the championship/i);

 // Reject missing championship ID
 assert.throws(()=>validateAuthoredSegments([{
  slotId:"vacate-2",position:0,kind:"PROMO",actorIds:["p-omega"],targetIds:[],
  outcome:"HAPPENS",scene:{location:"IN_RING",visual:"NONE",purpose:"VACATE_CHAMPIONSHIP"},
 }],known));

 // Reject refused/interrupted outcome
 assert.throws(()=>validateAuthoredSegments([{
  slotId:"vacate-3",position:0,kind:"PROMO",actorIds:["p-omega"],targetIds:[],
  outcome:"INTERRUPTED",scene:{location:"IN_RING",visual:"NONE",purpose:"VACATE_CHAMPIONSHIP"},
  vacatedChampionshipId:"world-title",
 }],known));

 // Reject vacatedChampionshipId without explicit VACATE_CHAMPIONSHIP purpose
 assert.throws(()=>validateAuthoredSegments([{
  slotId:"vacate-4",position:0,kind:"PROMO",actorIds:["p-omega"],targetIds:[],
  outcome:"HAPPENS",scene:{location:"IN_RING",visual:"NONE",purpose:"MAKE_STATEMENT"},
  vacatedChampionshipId:"world-title",
 }],known));

 // Round-trip through EditorSegment model
 const seg={
  ...newEditorSegment("slot-v","PROMO"),
  actors:[{personId:"p-omega",contractId:"favour:p1:p-omega"}],
  scene:{location:"IN_RING" as const,visual:"NONE" as const,purpose:"VACATE_CHAMPIONSHIP" as const},
  vacatedChampionshipId:"world-title",
 };
 const payload=buildEditorSegment(seg);
 assert.equal(payload.vacatedChampionshipId,"world-title");
 const restored=restoreEditorSegment("slot-v",payload);
 assert.equal(restored.vacatedChampionshipId,"world-title");
 assert.equal(restored.scene?.purpose,"VACATE_CHAMPIONSHIP");
});

test("obsolete purple-and-blue generic fallback event SVGs are removed from active bundle and UI surfaces",()=>{
 for(const obsolete of ["custom-weekly.svg","custom-premium.svg","weekly.svg","signature.svg"]){
  assert.equal(existsSync("apps/web/public/events/"+obsolete),false,obsolete+" should be removed from active bundle");
 }
 for(const file of ["src/ui/show-results.ts","src/ui/results-archive.ts","src/ui/card-editor.ts","src/ui/world-home.ts"]){
  const source=readFileSync(file,"utf8");
  assert.doesNotMatch(source,/eventArtworkSource|custom-weekly|custom-premium/,file+" must not reference obsolete event fallback");
 }
});
