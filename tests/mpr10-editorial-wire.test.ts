import test from "node:test";
import assert from "node:assert/strict";
import {composeWorldNews} from "../src/db/world-news.js";
import {
 validateWeeklyEditorialDetailed,
 weeklyEditorialAnchors,
 weeklyDisplaySummary,
 type WeeklyStory
} from "../src/domain/weekly-world-editorial.js";

function y2w2SanitizedFixture():WeeklyStory[]{
 const names=new Map([
  ["bayley","Bayley"],
  ["giulia","Giulia"],
  ["ospreay","Will Ospreay"],
  ["omega","Kenny Omega"]
 ]);
 const showA={
  show_id:"show-y2w2-a",promotion_id:"promo-stardom",promotion_name:"Stardom",
  show_name:"Stardom Grand",crowd_response:87,booking_class:"REGULAR"
 };
 const showB={
  show_id:"show-y2w2-b",promotion_id:"promo-aew",promotion_name:"All Elite Wrestling",
  show_name:"Weekly Flagship",crowd_response:91,booking_class:"REGULAR"
 };
 const boutA={
  ...showA,slot_id:"slot-bayley-giulia",position:4,
  rating_stars:4.5,match_crowd:88,
  actual_finish:"CLEAN_PIN",actual_winner_side:"A",
  replay_moment:{kind:"NEAR_FALL",cover:"giulia",escape:"bayley"} as const,
  payload:{
   matchType:"SINGLES",
   participants:[
    {personId:"bayley",contractId:"c-bayley"},
    {personId:"giulia",contractId:"c-giulia"}
   ],
   scriptedWinner:"bayley"
  }
 };
 const boutB={
  ...showB,slot_id:"slot-ospreay-omega",position:5,
  rating_stars:4.75,match_crowd:93,
  actual_finish:"CLEAN_PIN",actual_winner_side:"A",
  replay_moment:{kind:"NEAR_FALL",cover:"omega",escape:"ospreay"} as const,
  payload:{
   matchType:"SINGLES",
   participants:[
    {personId:"ospreay",contractId:"c-ospreay"},
    {personId:"omega",contractId:"c-omega"}
   ],
   scriptedWinner:"ospreay"
  }
 };
 const news=composeWorldNews([boutA,boutB],[],[showA,showB],[],names);
 return news.filter(item=>item.desk==="OFFICIAL"&&item.sourceKind==="MATCH").map(item=>({
  id:item.key,year:2,week:2,desk:item.desk,certainty:item.certainty,
  sourceKind:item.sourceKind,promotionId:item.promotionId,
  promotionName:item.promotionName,showId:item.showId,
  showName:item.showId===showA.show_id?showA.show_name:showB.show_name,
  title:item.title,summary:item.summary
 }));
}

test("MPR10 D2: reconstructed Y2 W2 fixture accepts verified pinfall and kickout paraphrases",()=>{
 const stories=y2w2SanitizedFixture();
 assert.equal(stories.length,2);
 const anchors=weeklyEditorialAnchors(stories,[],[],[],true);
 assert.equal(anchors.length,2);
 const ospreayKey=anchors.find(a=>a.story.title.includes("Will Ospreay"))!.key;
 const bayleyKey=anchors.find(a=>a.story.title.includes("Bayley"))!.key;

 const result=validateWeeklyEditorialDetailed(anchors,{
  [ospreayKey]:{
   headline:"Ospreay edges Omega in 4.75-star thriller",
   commentary:"Will Ospreay pinned Kenny Omega at Weekly Flagship after surviving a tense near fall in a 4.75-star classic. Ospreay kicked out late before putting his rival away cleanly.",
   fan1:"4.75 stars and every minute felt earned.",
   fan2:"Ospreay kicking out at the death had the whole building roaring.",
   reply:"Omega pushed him all the way to the wire.",
   fan3:"Easy match of the week.",
   fan4:"Give them another chapter down the line."
  },
  [bayleyKey]:{
   headline:"Bayley outlasts Giulia at Stardom Grand",
   commentary:"Bayley defeated Giulia by pinfall at Stardom Grand in a 4.50-star standout. She kicked out of a late cover and turned the contest back in her favour with a clean fall.",
   fan1:"Bayley and Giulia tore the house down.",
   fan2:"That late near-fall had me completely fooled.",
   reply:"Giulia looked like a star even in defeat."
  }
 },true);

 const ospreayStory=anchors.find(a=>a.key===ospreayKey)!.story;
 const bayleyStory=anchors.find(a=>a.key===bayleyKey)!.story;
 assert.equal(result.issues.UNVERIFIED_CLAIM,undefined,"Verified two-sided pinfall must not trigger UNVERIFIED_CLAIM");
 assert.equal(result.issues.UNVERIFIED_MATCH_SPOT,undefined,"Paraphrased certified near-fall/kickout must not trigger UNVERIFIED_MATCH_SPOT");
 assert.ok(result.copy[ospreayStory.id]?.headline);
 assert.ok(result.copy[ospreayStory.id]?.commentary);
 assert.ok(result.copy[bayleyStory.id]?.headline);
 assert.ok(result.copy[bayleyStory.id]?.commentary);
});

test("MPR10 D2: material falsehoods, reversed winners, wrong methods and invented spots remain firmly rejected",()=>{
 const stories=y2w2SanitizedFixture();
 const anchors=weeklyEditorialAnchors(stories,[],[],[],true);
 const bayleyAnchor=anchors.find(a=>a.story.title.includes("Bayley"))!;
 const ospreayAnchor=anchors.find(a=>a.story.title.includes("Will Ospreay"))!;

 // 1. Reversed winner
 const reversed=validateWeeklyEditorialDetailed([bayleyAnchor],{
  [bayleyAnchor.key]:{
   headline:"Giulia steals Stardom Grand",
   commentary:"Giulia pinned Bayley cleanly at Stardom Grand in a 4.50-star thriller."
  }
 },true);
 assert.equal(reversed.copy[bayleyAnchor.story.id]?.commentary,undefined);
 assert.equal(reversed.fields["commentary.UNVERIFIED_CLAIM"],1);

 // 2. Wrong finish method (submission instead of pinfall)
 const wrongMethod=validateWeeklyEditorialDetailed([bayleyAnchor],{
  [bayleyAnchor.key]:{
   headline:"Bayley taps Giulia",
   commentary:"Bayley submitted Giulia at Stardom Grand after a 4.50-star battle."
  }
 },true);
 assert.equal(wrongMethod.copy[bayleyAnchor.story.id]?.commentary,undefined);
 assert.equal(wrongMethod.fields["commentary.UNVERIFIED_CLAIM"],1);

 // 3. Wrong named opponent
 const wrongOpponent=validateWeeklyEditorialDetailed([bayleyAnchor],{
  [bayleyAnchor.key]:{
   headline:"Bayley wins big",
   commentary:"Bayley pinned Rhea Ripley at Stardom Grand in a 4.50-star match."
  }
 },true);
 assert.equal(wrongOpponent.copy[bayleyAnchor.story.id]?.commentary,undefined);
 assert.equal(wrongOpponent.fields["commentary.UNVERIFIED_CLAIM"],1);

 // 4. Invented specific move / spot not in certified evidence
 const inventedMove=validateWeeklyEditorialDetailed([ospreayAnchor],{
  [ospreayAnchor.key]:{
   headline:"Ospreay wins thriller",
   commentary:"Will Ospreay hit a piledriver and pinned Kenny Omega at Weekly Flagship."
  }
 },true);
 assert.equal(inventedMove.copy[ospreayAnchor.story.id]?.commentary,undefined);
 assert.equal(inventedMove.fields["commentary.UNVERIFIED_MATCH_SPOT"],1);

 // 5. Reversed kickout identity
 const reversedKickout=validateWeeklyEditorialDetailed([bayleyAnchor],{
  [bayleyAnchor.key]:{
   headline:"Bayley wins at Stardom Grand",
   commentary:"Giulia kicked out late before Bayley pinned her at Stardom Grand."
  }
 },true);
 assert.equal(reversedKickout.copy[bayleyAnchor.story.id]?.commentary,undefined);
 assert.equal(reversedKickout.fields["commentary.UNVERIFIED_MATCH_SPOT"],1);

 // 6. Kickout invented when source has NO certified replay moment
 const noReplayStory:WeeklyStory={
  ...bayleyAnchor.story,
  summary:"Bayley vs Giulia delivered a 4.50-star match at Stardom Grand. The referee counted three. A clean pinfall settled the contest. Bayley took the decision. The format was singles match."
 };
 const inventedKickout=validateWeeklyEditorialDetailed([{...bayleyAnchor,story:noReplayStory}],{
  [bayleyAnchor.key]:{
   headline:"Bayley wins at Stardom Grand",
   commentary:"Bayley kicked out of a late near fall before pinning Giulia at Stardom Grand."
  }
 },true);
 assert.equal(inventedKickout.copy[noReplayStory.id]?.commentary,undefined);
 assert.equal(inventedKickout.fields["commentary.UNVERIFIED_MATCH_SPOT"],1);

 for(const [commentary,reason] of [
  ["Bayley watched as Giulia pinned her at Stardom Grand.","UNVERIFIED_CLAIM"],
  ["Bayley pinned Rhea Ripley after Giulia went to ringside at Stardom Grand.","UNVERIFIED_CLAIM"],
  ["Bayley hit her Bayley-to-Belly before winning at Stardom Grand.","UNVERIFIED_MATCH_SPOT"],
  ["Both wrestlers kicked out late at Stardom Grand.","UNVERIFIED_MATCH_SPOT"],
  ["Bayley won the Stardom Grand championship by pinfall.","UNVERIFIED_CLAIM"],
  ["Bayley joined All Elite Wrestling after Stardom Grand.","UNVERIFIED_CLAIM"],
 ]){
  const result=validateWeeklyEditorialDetailed([bayleyAnchor],{
   [bayleyAnchor.key]:{headline:"Bayley at Stardom Grand",commentary}
  },true);
  assert.equal(result.copy[bayleyAnchor.story.id]?.commentary,undefined,commentary);
  assert.equal(result.fields["commentary."+reason],1,commentary);
 }

 // 7. Fabricated signing / private info
 const leaked=validateWeeklyEditorialDetailed([ospreayAnchor],{
  [ospreayAnchor.key]:{
   headline:"Ospreay edges Omega",
   commentary:"Word backstage is Kenny Omega signed a new contract after the 4.75-star match."
  }
 },true);
 assert.equal(leaked.copy[ospreayAnchor.story.id]?.commentary,undefined);
 assert.equal(leaked.fields["commentary.PRIVATE_CLAIM"],1);
});

test("MPR10 D2: deterministic weeklyDisplaySummary varies prose and removes repetitive stock boilerplate",()=>{
 const stories=y2w2SanitizedFixture();
 const rendered=stories.map(s=>weeklyDisplaySummary(s));
 for(const text of rendered){
  assert.doesNotMatch(text,/The referee counted three\./);
  assert.doesNotMatch(text,/took the decision\./);
  assert.doesNotMatch(text,/The format was /);
 }
 // Same facts preserved accurately
 const bayleySummary=weeklyDisplaySummary(stories.find(s=>s.title.includes("Bayley"))!);
 const ospreaySummary=weeklyDisplaySummary(stories.find(s=>s.title.includes("Will Ospreay"))!);
 assert.match(bayleySummary,/Bayley/);
 assert.match(bayleySummary,/Giulia/);
 assert.match(bayleySummary,/4\.50/);
 assert.match(bayleySummary,/Giulia got two\. Bayley kicked out\./);
 assert.match(ospreaySummary,/Will Ospreay/);
 assert.match(ospreaySummary,/Kenny Omega/);
 assert.match(ospreaySummary,/4\.75/);
 // Deterministic across repeated calls
 assert.equal(weeklyDisplaySummary(stories[0]!),rendered[0]);
 // Varied across multiple story IDs
 const variants=new Set(Array.from({length:12},(_,i)=>weeklyDisplaySummary({
  ...stories[0]!,id:"match:show-"+i+":slot-"+i
 })));
 assert.ok(variants.size>=4,"Expected varied deterministic match fallback templates, got "+variants.size);
});
