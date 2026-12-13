import {test} from "node:test";
import assert from "node:assert/strict";
import {buildVerifiedRingsideFallback,ringsideFacts,ringsideBrief,recoverRingsideCopy,removeVerbatimRecapEchoes,validateRingsideCopy,RINGSIDE_STYLE_GUIDE,ringsideStipulationNote,RINGSIDE_PROMPT_VERSION} from "../src/domain/ringside-editorial.js";
import type {CompletedShowView} from "../src/db/show-results-view.js";
import {localPostShowVoiceCopy,postShowVoiceBrief,validatePostShowVoiceCopy} from "../src/domain/postshow-voice-batch.js";
const example:CompletedShowView={showId:"show-1",showName:"Omega Night",year:1,week:1,
 crowdResponse:83,matchCount:1,angleCount:1,entries:[
  {slotId:"match-1",position:0,type:"MATCH",headline:"Kenny Omega wins",
   summary:"Certified clean pin",outcome:"CLEAN_PIN",crowdResponse:88,actorIds:["omega","x"],targetIds:[],
   matchContext:{format:"SINGLES",intent:"COMPETITIVE",plannedMinutes:18,sides:[["Kenny Omega"],["Opponent"]],
    winnerNames:["Kenny Omega"],championshipContested:false},
   fallout:{ratingStars:4.25,actualMinutes:17,injuries:[],eliminations:[]},
   performerIdentities:[{personId:"omega",ringName:"Kenny Omega",character:"THE CLEANER",
    style:"ALL_ROUNDER",signatureMoves:["V-Trigger","Snap Dragon Suplex"],
    finishingMoves:["One Winged Angel"],source:"WORLD_RECORD"}]},
  {slotId:"angle-1",position:1,type:"SEGMENT",headline:"A challenge",
   summary:"A challenge happened",outcome:"HAPPENS",crowdResponse:78,
   actorIds:[],targetIds:[],segmentKind:"PROMO"}
 ]};
const valid={showHeadline:"A proper closer",opening:"The audience arrived ready.",
 closing:"An excellent night with a few rough edges.",
 slots:[{slotId:"match-1",headline:"Omega prevails",recap:"A V-Trigger opens the door to the One Winged Angel and a clean pin."},
 {slotId:"angle-1",headline:"The challenge",recap:"The speech left the crowd wanting an answer."}]};
test("facts include all ordered, verified results, moves and certified rating",()=>{
 const packet=ringsideFacts(example);assert.equal(packet.slots.length,2);
 assert.equal(packet.slots[0]?.match?.winnerNames[0],"Kenny Omega");
 assert.equal(packet.slots[0]?.wrestlers[0]?.finishers[0],"One Winged Angel");
 assert.equal(packet.slots[0]?.fallout?.ratingStars,4.25);
});
test("Ringside admits creative wrestling spots but never changes slot ordering",()=>{
 assert.equal(validateRingsideCopy(valid,example).slots.length,2);
 assert.match(RINGSIDE_STYLE_GUIDE,/FLASH_PIN/);
 assert.match(RINGSIDE_STYLE_GUIDE,/Coquina Clutch/);
 assert.throws(()=>validateRingsideCopy({...valid,slots:[...valid.slots].reverse()},example));
 assert.throws(()=>validateRingsideCopy({...valid,slots:[{...valid.slots[0],slotId:"forged"},valid.slots[1]]},example));
 assert.throws(()=>validateRingsideCopy({...valid,slots:[valid.slots[0]]},example));
 assert.throws(()=>validateRingsideCopy({...valid,slots:[{...valid.slots[0],recap:"<script>"},valid.slots[1]]},example));
});
test("Invented consequential events and wrong official finishes fail closed",()=>{
 const forgedTitle={...valid,slots:[{...valid.slots[0],recap:"Omega captured the world title tonight."},valid.slots[1]]};
 assert.throws(()=>validateRingsideCopy(forgedTitle,example),/championship/);
 const forgedMedical={...valid,slots:[{...valid.slots[0],recap:"Joe was stretchered out."},valid.slots[1]]};
 assert.throws(()=>validateRingsideCopy(forgedMedical,example),/medical/);
 const forgedInterference={...valid,slots:[{...valid.slots[0],recap:"Outside interference won the match."},valid.slots[1]]};
 assert.throws(()=>validateRingsideCopy(forgedInterference,example),/interference/);
 const badFinish={...valid,slots:[{...valid.slots[0],recap:"Omega won by submission."},valid.slots[1]]};
 assert.throws(()=>validateRingsideCopy(badFinish,example),/submission/);
});
test("Move ownership is protected across the whole show",()=>{
 const wrong={...valid,slots:[valid.slots[0],{...valid.slots[1],recap:"The One Winged Angel ended the promo."}]};
 assert.throws(()=>validateRingsideCopy(wrong,example),/unowned/);
 const aired={...valid,slots:[{...valid.slots[0],
  recap:"Omega sealed the clean win with his One‑Winged Angel."},valid.slots[1]]};
 assert.deepEqual(validateRingsideCopy(aired,example).slots[0]?.recap,aired.slots[0]?.recap);
 for(const wrongMove of ["One-Winged Angel","One‑Winged Angel","ONE—WINGED ANGEL"]){
  const misattributed={...valid,slots:[valid.slots[0],
   {...valid.slots[1],recap:"The "+wrongMove+" ended the interview."}]};
  assert.throws(()=>validateRingsideCopy(misattributed,example),/unowned/);
 }
});

test("Ringside rejects identical long prose across separate matches",()=>{
 const repeated="For a few seconds it felt as though every person in the building was willing the match to continue.";
 const duplicated={...valid,slots:[
  {...valid.slots[0],recap:repeated},
  {...valid.slots[1],recap:repeated}
 ]};
 assert.throws(()=>validateRingsideCopy(duplicated,example),/repeated a full sentence/);
 assert.deepEqual(validateRingsideCopy(valid,example),valid);
});
test("Ringside rejects simulation labels and score numbers",()=>{
 assert.throws(()=>validateRingsideCopy({...valid,slots:[{
  ...valid.slots[0],recap:"Omega got an 84/100 reaction score."
 },valid.slots[1]]},example),/terminology|score/);
 assert.throws(()=>validateRingsideCopy({...valid,slots:[{
  ...valid.slots[0],recap:"The crowd loved it with a 92% crowd reaction."
 },valid.slots[1]]},example),/numerical score/);

 assert.throws(()=>validateRingsideCopy({...valid,opening:"The crowd score was 71.9."},example),/terminology|numerical score/);
 assert.throws(()=>validateRingsideCopy({...valid,slots:[
  {...valid.slots[0],recap:"Omega claimed a protected finish."},valid.slots[1]]},example),/terminology/);
});

test("Long-form Ringside permits paragraphs but not unbounded content",()=>{
 const prose="Omega set up the One Winged Angel with a V-Trigger. ".repeat(12);
 const article={...valid,slots:[{...valid.slots[0],recap:prose+"\n\n"+prose},valid.slots[1]]};
 assert.ok(validateRingsideCopy(article,example).slots[0]?.recap.includes("\n\n"));
 const giant={...valid,slots:[{...valid.slots[0],recap:"x".repeat(1801)},valid.slots[1]]};
 assert.throws(()=>validateRingsideCopy(giant,example));
 assert.match(RINGSIDE_STYLE_GUIDE,/90–150 words/);
});

test("Ringside rejects a loser being reported as the victor",()=>{
 const inverted={...valid,slots:[{...valid.slots[0],
  recap:"Opponent pinned Kenny Omega after the V-Trigger to win."},valid.slots[1]]};
 assert.throws(()=>validateRingsideCopy(inverted,example),/winner/);
});

test("Ringside rejects the live-observed three-count on the winner's shoulders",()=>{
 const phrase="As the referee fell, Kenny Omega struck with the hidden belt. "+
  "The official recovered and counted three on Kenny Omega's shoulders.";
 const broken={...valid,slots:[{...valid.slots[0],recap:phrase},valid.slots[1]]};
 const disputed={...example,entries:[{...example.entries[0]!,
  outcome:"FOREIGN_OBJECT" as const},example.entries[1]!]};
 assert.throws(()=>validateRingsideCopy(broken,disputed),
  /winner's shoulders/);
 const good={...valid,slots:[{...valid.slots[0],
  recap:"Omega used a hidden belt and covered the opponent. "+
   "The referee returned to count three on the opponent's shoulders."},
  valid.slots[1]]};
 assert.doesNotThrow(()=>validateRingsideCopy(good,disputed));
});

test("a six-slot article retains five AI recaps and replaces one false submission",()=>{
 const many:CompletedShowView={...example,entries:Array.from({length:6},(_,i)=>({
  ...example.entries[0]!,slotId:"m"+i,position:i
 }))};
 const candidate={...valid,slots:many.entries.map((s,i)=>({
  slotId:s.slotId,headline:"Omega survives the bout",
  recap:i===3?"Omega won by submission.":
   "Encounter "+(i+1)+" ended after a V-Trigger and the One Winged Angel scored a clean pin."
 }))};
 const result=recoverRingsideCopy(candidate,many);
 assert.equal(result?.replaced,1);
 assert.equal(result?.review.slots[2]?.recap,candidate.slots[2]?.recap);
 assert.ok(!result?.review.slots[3]?.recap.includes("submission"));
 // This richer brief now includes authoritative direction for every bout.
 // Keep it bounded and proportionate instead of requiring fewer bytes than
 // an undirected facts-only packet.
 const briefBytes=JSON.stringify(ringsideBrief(many)).length;
 const factsBytes=JSON.stringify(ringsideFacts(many)).length;
 assert.ok(briefBytes<11000&&briefBytes<factsBytes*3,
  "Six directed slots must remain comfortably within the single-call budget");
 assert.doesNotMatch(JSON.stringify(ringsideBrief(many)),/crowd":(?:[0-9]+)/);
 assert.ok(ringsideBrief(many).slots.every(s=>typeof s.audienceMood==="string"));
 const allBad={...candidate,slots:candidate.slots.map(s=>({...s,recap:"Omega won by submission."}))};
 assert.equal(recoverRingsideCopy(allBad,many),null);
});

test("repeat sentences are discarded while distinct editorial observations survive",()=>{
 const prose="A big boot flattened the challenger. The crowd rose to its feet.\n\n"+
  "A big boot flattened the challenger. The referee looked impressed.";
 const clean=removeVerbatimRecapEchoes(prose);
 assert.equal(clean.match(/A big boot flattened/g)?.length,1);
 assert.match(clean,/referee looked impressed/);
});



test("Ringside recovers bad I Quit prose without losing Cage, First Blood or Casket evidence",()=>{
 const finishes=["CLEAN_PIN","VERBAL_SURRENDER","FIRST_BLOOD",
  "CASKET_CLOSE","CLEAN_PIN","CLEAN_PIN"];
 const formats=["Steel Cage · SINGLES","I Quit Match · SINGLES",
  "First Blood · SINGLES","Casket Match · SINGLES","SINGLES","SINGLES"];
 const entries=finishes.map((outcome,i)=>({
  ...example.entries[0]!,slotId:"special-"+i,position:i,outcome,
  matchContext:{...example.entries[0]!.matchContext!,format:formats[i]!}
 }));
 const event:CompletedShowView={...example,entries,matchCount:6,angleCount:0};
 const recaps=[
  "Omega drove the challenger into the steel cage mesh before a clean three-count.",
  "Omega raised the pressure until the opponent verbally surrendered, saying I quit.",
  "The opponent was first to bleed, ending the match by the agreed rules.",
  "Omega shut the casket lid to claim the official victory.",
  "Omega trapped the opponent in a cradle for a clean three-count.",
  "After an exchange of counters, Omega secured the three-count."
 ];
 const article={showHeadline:"An event worth covering",opening:"A night of hard choices.",
  closing:"Every match led somewhere different.",
  slots:entries.map((e,i)=>({slotId:e.slotId,headline:"Match "+(i+1),recap:recaps[i]!}))};
 const broken={...article,slots:article.slots.map((s,i)=>i===1?{
  ...s,recap:"Omega won when his opponent tapped out by submission."}:s)};
 assert.throws(()=>validateRingsideCopy(broken,event),/I Quit/);
 const result=recoverRingsideCopy(broken,event);
 assert.equal(result?.replaced,1,"Only the wrong stipulation paragraph needs replacing");
 assert.match(result?.review.slots[1]?.recap??"",/verbally surrendered|I quit/i);
 assert.equal(result?.review.slots[0]?.recap,article.slots[0]?.recap);
 assert.equal(result?.review.slots[2]?.recap,article.slots[2]?.recap);
 assert.equal(result?.review.slots[3]?.recap,article.slots[3]?.recap);
 assert.doesNotThrow(()=>validateRingsideCopy(result!.review,event));
 const twoBad={...broken,slots:broken.slots.map((s,i)=>i===2?{
  ...s,recap:"The referee counted three and announced the pinfall victory."}:s)};
 assert.equal(recoverRingsideCopy(twoBad,event)?.replaced,2);
 const threeBad={...twoBad,slots:twoBad.slots.map((s,i)=>i===3?{
  ...s,recap:"Omega pinned the opponent for the clean win."}:s)};
 assert.equal(recoverRingsideCopy(threeBad,event),null,
  "Do not conceal a broadly unreliable provider article");
});

test("Phase 38 Ringside knows the I Quit and Cage rules without additional calls",()=>{
 assert.equal(RINGSIDE_PROMPT_VERSION,"ringside-v17");
 assert.match(ringsideStipulationNote("I Quit Match · SINGLES")!.winningCondition,/VERBALLY/);
 assert.match(ringsideStipulationNote("Steel Cage · SINGLES")!.plausibleAction,/Steel mesh/);
 const quit:CompletedShowView={...example,entries:[{
  ...example.entries[0]!,outcome:"VERBAL_SURRENDER",
  matchContext:{...example.entries[0]!.matchContext!,format:"I Quit Match · SINGLES"}
 },example.entries[1]!]};
 assert.equal(ringsideBrief(quit).slots[0]!.match!.stipulationRules!.stipulation,"I_QUIT");
 const spoken={...valid,slots:[{...valid.slots[0],
  recap:"Omega stretched the hold as the referee raised the microphone. The challenger verbally surrendered."},
  valid.slots[1]]};
 assert.doesNotThrow(()=>validateRingsideCopy(spoken,quit));
 assert.throws(()=>validateRingsideCopy({...spoken,slots:[{
  ...spoken.slots[0],recap:"The challenger tapped out to end it."},spoken.slots[1]]},quit),
  /verbal surrender/);
 const cage:CompletedShowView={...example,entries:[{
  ...example.entries[0]!,
  matchContext:{...example.entries[0]!.matchContext!,format:"Steel Cage · SINGLES"}
 },example.entries[1]!]};
 assert.throws(()=>validateRingsideCopy({...valid,slots:[{...valid.slots[0],
  recap:"Kenny Omega escaped the cage for the win."},valid.slots[1]]},cage),/Cage escape/);
 assert.equal(ringsideStipulationNote("SINGLES"),null);
});

test("Wrestling IQ supplies legal singles, tags and multi-party rules without a provider call",()=>{
 const singles=ringsideBrief(example).slots[0]!.match!.wrestlingIQ!;
 assert.equal(singles.format,"SINGLES");
 assert.equal(singles.tempo,"STANDARD");
 assert.match(RINGSIDE_STYLE_GUIDE,/No tags or tag partners|Do not insert a tag or a tag partner/);
 const team={...example.entries[0]!,matchContext:{
  ...example.entries[0]!.matchContext!,format:"2v2",sides:[
   ["The Gunns' Austin","The Gunns' Colten"],["FTR's Dax","FTR's Cash"]],
  winnerNames:["The Gunns' Austin","The Gunns' Colten"]}};
 const tag:CompletedShowView={...example,entries:[team,example.entries[1]!]};
 const tagIQ=ringsideBrief(tag).slots[0]!.match!.wrestlingIQ!;
 assert.equal(tagIQ.format,"TAG");
 assert.equal(tagIQ.beat,"tag drama optional");
 assert.equal(tagIQ.tempo,"STANDARD");
 assert.match(RINGSIDE_STYLE_GUIDE,/only one wrestler PER TEAM is legal/);
 const trios={...team,matchContext:{...team.matchContext,format:"3v3",
  sides:[["A","B","C"],["D","E","F"]],winnerNames:["A","B","C"]}};
 assert.equal(ringsideBrief({...tag,entries:[trios]}).slots[0]!.match!.wrestlingIQ!.format,"TAG");
 const many={...team,matchContext:{...team.matchContext,format:"3-team 2v2",
  sides:[["A","B"],["C","D"],["E","F"]],winnerNames:["A","B"]}};
 assert.equal(ringsideBrief({...tag,entries:[many]}).slots[0]!.match!.wrestlingIQ!.format,"MULTI_TEAM");
 const triple={...team,matchContext:{...team.matchContext,format:"TRIPLE-WAY",
  sides:[["A"],["B"],["C"]],winnerNames:["A"]}};
 const iq=ringsideBrief({...tag,entries:[triple]}).slots[0]!.match!.wrestlingIQ!;
 assert.equal(iq.format,"MULTI_PERSON");
 assert.match(RINGSIDE_STYLE_GUIDE,/there are NO tags/);
 const battle={...team,matchContext:{...team.matchContext,format:"BATTLE ROYAL",
  sides:Array.from({length:12},(_,i)=>["Competitor "+i]),winnerNames:["Competitor 0"]}};
 const ringIQ=ringsideBrief({...tag,entries:[battle]}).slots[0]!.match!.wrestlingIQ!;
 assert.equal(ringIQ.format,"BATTLE_ROYAL");
 assert.equal(battle.matchContext.sides.flat().length,12);
 assert.match(RINGSIDE_STYLE_GUIDE,/For EVERY match/);
});
test("Ringside rejects proven invalid tag mechanics but not an optional hot tag",()=>{
 const entry=example.entries[0]!;
 const bad={...valid,slots:[{...valid.slots[0],
  recap:"Kenny Omega made the hot tag before landing the One Winged Angel."},valid.slots[1]]};
 assert.throws(()=>validateRingsideCopy(bad,example),/tag-team mechanics/);
 const tag={...entry,matchContext:{...entry.matchContext!,format:"2v2",
  sides:[["Kenny Omega","Matt Jackson"],["Opponent","Partner"]],
  winnerNames:["Kenny Omega","Matt Jackson"]}};
 const card:CompletedShowView={...example,entries:[tag,example.entries[1]!]};
 const invalid={...valid,slots:[{...valid.slots[0],
  recap:"Both team partners were legal throughout, and Omega pinned the opponent."},valid.slots[1]]};
 assert.throws(()=>validateRingsideCopy(invalid,card),/tag-team legality/);
 const good={...valid,slots:[{...valid.slots[0],
  recap:"Omega reached his corner for a tag. A burst of offence set up a legal cover for their team."},valid.slots[1]]};
 assert.doesNotThrow(()=>validateRingsideCopy(good,card));
 const noHot={...valid,slots:[{...valid.slots[0],
  recap:"The winners cut off the ring and settled the contest before their opponents could build momentum."},valid.slots[1]]};
 assert.doesNotThrow(()=>validateRingsideCopy(noHot,card));
});

test("Ringside catches live-observed 20B submission-as-pin and star-rating leakage",()=>{
 const baseline=valid.slots[0]!;
 const bad=String.raw`The climax arrived when Omega locked the opponent in a decisive submission, forcing a clean pin and sealing a 4.5‑star performance.`;
 const article=(recap:string)=>({...valid,slots:[{...baseline,recap},valid.slots[1]!]});
 assert.throws(()=>validateRingsideCopy(article(bad),example),/numerical score/);
 const mechanics=bad.replace("4.5‑star performance","fine performance");
 assert.throws(()=>validateRingsideCopy(article(mechanics),example),/submission cannot itself/);
 for(const stars of ["4.5-star","4.5‑star","five-star match".replace("five","5"),"5 stars"]){
  assert.throws(()=>validateRingsideCopy(article("The "+stars+" verdict was deserved."),example),/numerical score/);
 }
 // A submission attempt is legitimate match action before an unrelated clean pin.
 const legal="Omega attempted a submission hold, but the opponent escaped. Later a V-Trigger opened the door to the One Winged Angel for the pinfall.";
 assert.doesNotThrow(()=>validateRingsideCopy(article(legal),example));
});
test("Ringside avoids invented steel-cage roofs without banning actual mesh contact",()=>{
 const cage={...example,entries:[{
  ...example.entries[0]!,matchContext:{
   ...example.entries[0]!.matchContext!,format:"Steel Cage · SINGLES"}
 },example.entries[1]!]};
 const article=(recap:string)=>({...valid,slots:[{
  ...valid.slots[0]!,recap
 },valid.slots[1]!]});
 for(const bad of [
  "Omega leapt but barely cleared the cage’s low ceiling before pinning the opponent.",
  "Omega struck the cage's roof before winning by pinfall.",
  "The cage ceiling stopped the leap; Omega got the cover.",
  "A lowered ceiling trapped Omega, who eventually won."
 ]){
  assert.throws(()=>validateRingsideCopy(article(bad),cage),/roof or ceiling/);
 }
 const possible="Omega pushed the opponent into the chain-link mesh, then dragged them to the mat for a legal three-count.";
 assert.doesNotThrow(()=>validateRingsideCopy(article(possible),cage));
});


// Playtest reality checks: a mentioned wrestler must not become a surprise
// physical cast member, and glossy AI cannot create traits or championship wins.
test("Groq cannot make a promo target appear, reply or land a move off-camera",()=>{
 const show:CompletedShowView={...example,entries:[{
  ...example.entries[1]!,segmentKind:"PROMO",
  segmentContext:{actorNames:["Samoa Joe"],targetNames:["Místico"],
   videoPurpose:null,stableDecision:null,turnTargetAlignment:null},
  performerIdentities:[{personId:"joe",ringName:"Samoa Joe",
   character:"The Samoan Submission Machine",style:"POWER",
   signatureMoves:["Muscle Buster"],finishingMoves:["Coquina Clutch"],
   source:"WORLD_RECORD"}]
 }]};
 const article=(recap:string)=>({showHeadline:"Joe calls for answers",
  opening:"An audience waited for an answer.",closing:"Joe made his intentions clear.",
  slots:[{slotId:"angle-1",headline:"Joe sends a warning",recap}]});
 assert.doesNotThrow(()=>validateRingsideCopy(
  article("Samoa Joe called out Místico and made his demand over the microphone."),show));
 for(const bad of [
  "Joe's challenge rang out. Místico answered with a Plancha from the ramp.",
  "Samoa Joe spoke, with Místico's mask glinting from the entrance ramp.",
  "Místico stepped into the ring and interrupted Samoa Joe.",
  "Místico raised his arms before Samoa Joe finished speaking."
 ])
  assert.throws(()=>validateRingsideCopy(article(bad),show),
   /off-screen promo target appearance/);
});
test("Groq cannot invent signature physical defects or gold that never changed hands",()=>{
 const article=(recap:string)=>({...valid,slots:[
  {...valid.slots[0]!,recap},valid.slots[1]!]});
 assert.throws(()=>validateRingsideCopy(article(
  "Omega was dragged down by his signature roundhouse limp."),example),
  /physical traits/);
 assert.throws(()=>validateRingsideCopy(article(
  "Omega finished the match, eyes shining as he stood up."),example),
  /physical traits/);
 assert.throws(()=>validateRingsideCopy(article(
  "Omega captured Intercontinental Gold in the closing stretch."),example),
  /championship change/);
 assert.doesNotThrow(()=>validateRingsideCopy(article(
  "Omega climbed the ladder for a near fall but did not capture a title. "+
  "The official match ended by a clean pin."),example));
});

test("Ringside permits physically staged promo targets but never fabricates a mentioned-only entrance",()=>{
 const base=example.entries[1]!;
 const segment={...base,segmentKind:"PROMO",
  segmentContext:{actorNames:["Samoa Joe"],targetNames:["Místico"],
   targetPresence:"ON_SCREEN" as const,videoPurpose:null,
   stableDecision:null,turnTargetAlignment:null}};
 const scene:CompletedShowView={...example,entries:[segment]};
 const article=(recap:string)=>({
  showHeadline:"Joe speaks to the crowd",opening:"The issue came to the ring.",
  closing:"The promo ended in front of the audience.",
  slots:[{slotId:segment.slotId,headline:"Joe's confrontation",recap}]
 });
 const onScreen=article("Místico stepped into the ring while Samoa Joe addressed the crowd.");
 assert.doesNotThrow(()=>validateRingsideCopy(onScreen,scene));
 const spokenOnly:CompletedShowView={...scene,entries:[{
  ...segment,segmentContext:{...segment.segmentContext,targetPresence:"MENTIONED"}
 }]};
 assert.throws(()=>validateRingsideCopy(onScreen,spokenOnly),
  /off-screen promo target appearance/);
});


test("steel cage report cannot claim a tap-out somehow doubled as the official pin",()=>{
 const article=(recap:string)=>({...valid,slots:[
  {...valid.slots[0]!,recap},valid.slots[1]!]});
 const broken="Inside the steel cage the wrestlers clashed. The winner trapped "+
  "his opponent's arm against the steel and applied an arm-triangle, forcing "+
  "a tap-out that doubled as the official pin for the Intercontinental title.";
 assert.throws(()=>validateRingsideCopy(article(broken),example),
  /submission cannot itself secure the recorded pinfall/);
 const lawful="Inside the cage the opponent escaped an arm-triangle. Later "+
  "the winner hit a separate decisive move and covered for a legal pinfall.";
 assert.doesNotThrow(()=>validateRingsideCopy(article(lawful),example));
});
test("a booked face turn cannot invent former partners or an alliance banner",()=>{
 const base=example.entries[1]!;
 const segment={...base,segmentKind:"TURN",outcome:"HAPPENS",
  segmentContext:{actorNames:["Konosuke Takeshita"],targetNames:["Mr. Perfect"],
   targetPresence:"ON_SCREEN" as const,videoPurpose:null,
   stableDecision:null,turnTargetAlignment:"FACE",
   turnPresentation:"PUBLIC_DECLARATION"}};
 const show:CompletedShowView={...example,entries:[segment]};
 const article=(recap:string)=>({
  showHeadline:"A change of direction",opening:"The crowd watched closely.",
  closing:"A new chapter began.",
  slots:[{slotId:segment.slotId,headline:"Takeshita chooses his path",recap}]
 });
 const validTurn="Konosuke Takeshita confronted Mr. Perfect and publicly "+
  "declared his new face alignment. The rivalry now has new tension.";
 assert.doesNotThrow(()=>validateRingsideCopy(article(validTurn),show));
 for(const madeUp of [
  "Konosuke Takeshita stormed the ring and confronted his longtime partner "+
   "Mr. Perfect before announcing he was now a face.",
  "Konosuke Takeshita tore the alliance's banner in half and rejected "+
   "Mr. Perfect as his former friend in the middle of the ring."
 ]){
  assert.throws(()=>validateRingsideCopy(article(madeUp),show),
   /partnership or alliance/);
 }
});

test("authored spoken-only confrontation never becomes an invented drop-kick attack",()=>{
 const scene:CompletedShowView={...example,entries:[example.entries[0]!,{
  ...example.entries[1]!,segmentKind:"CHALLENGE",
  segmentContext:{actorNames:["Iziah Hunter"],targetNames:["Austin Gunn"],
   videoPurpose:null,stableDecision:null,turnTargetAlignment:null,
   scriptedActions:[{action:"SPEAK",by:"hunter",to:"gunn",
    line:"I need to prove I belong in CWA!"}],
   targetPresence:"ON_SCREEN"}
 }]};
 const proposed={...valid,slots:[valid.slots[0]!,{
  slotId:"angle-1",headline:"The verbal challenge",
  recap:"Hunter called out Austin Gunn. The Gunns responded with a cocky taunt and a series of synchronized drop-kicks that left Hunter reeling."
 }]};
 assert.throws(()=>validateRingsideCopy(proposed,scene),/talk-only/);
 const spoken={...proposed,slots:[valid.slots[0]!,{
  slotId:"angle-1",headline:"A challenge without a fight",
  recap:"Hunter demanded his chance. The Gunns listened, and the atmosphere tightened as neither side stepped forward."
 }]};
 assert.doesNotThrow(()=>validateRingsideCopy(spoken,scene));
 assert.match(RINGSIDE_STYLE_GUIDE,/NO wrestling moves, strikes, dropkicks or brawls/);
});

test("the booked weapon reaches Groq as an authoritative match detail",()=>{
 const show:CompletedShowView={...example,entries:[{
  ...example.entries[0]!,outcome:"FOREIGN_OBJECT",
  matchContext:{...example.entries[0]!.matchContext!,finishProp:"SCREWDRIVER",refereeSpot:"REF_BUMP"}
 },example.entries[1]!]};
 const matchBrief=ringsideBrief(show).slots[0]?.match;
 assert.equal(matchBrief?.bookedWeapon,"screwdriver");
 assert.equal(matchBrief?.refereeSpot,"REF_BUMP");
 assert.match(RINGSIDE_STYLE_GUIDE,/bookedWeapon/);
});

test("a locked submission hold cannot magically secure a clean pinfall",()=>{
 const article=(recap:string)=>({...valid,slots:[
  {...valid.slots[0]!,recap},valid.slots[1]!]});
 const impossible="Omega trapped his opponent in an armbar. "+
  "The referee's hand struck the mat for a clean pin while the armbar remained locked.";
 assert.throws(()=>validateRingsideCopy(article(impossible),example),
  /submission hold remained locked/);
 const lawful="Omega trapped the opponent in an armbar, but then released the hold. "+
  "Later he rolled the opponent into a cradle. The referee counted three for the clean pinfall.";
 assert.doesNotThrow(()=>validateRingsideCopy(article(lawful),example));
});

test("a referee looking away cannot award a clean flash pin without watching the count",()=>{
 const card={...example,entries:[{...example.entries[0]!,outcome:"FLASH_PIN"},
  example.entries[1]!]};
 const article=(recap:string)=>({...valid,slots:[
  {...valid.slots[0]!,recap},valid.slots[1]!]});
 assert.throws(()=>validateRingsideCopy(article(
  "The referee's back was turned. Omega slipped a flash-pin roll-up, "+
  "and the referee counted three for the clean pin."),card),
 /referee was looking away/);
 assert.doesNotThrow(()=>validateRingsideCopy(article(
  "The referee's back was turned during the first scramble. "+
  "The referee returned to count three after Omega caught the opponent in a quick cradle."),card));
});

test("Marty Vale cannot invent direct speech not present in the booked angle",()=>{
 const segment:CompletedShowView={...example,entries:[{
  ...example.entries[1]!,segmentKind:"PROMO",outcome:"HAPPENS",
  segmentContext:{actorNames:["William Regal"],targetNames:[],
   videoPurpose:null,stableDecision:null,turnTargetAlignment:null,
   scriptedActions:[]}
 }]};
 const quote="I, William Regal, have come to this company to deal with all of these scallywags.";
 const article=(recap:string)=>({showHeadline:"Regal arrives",
  opening:"The arena was ready.",closing:"Regal's next appearance remains undecided.",
  slots:[{slotId:"angle-1",headline:"Regal calls out the roster",recap}]});
 assert.throws(()=>validateRingsideCopy(article(
  "Regal stepped out with a microphone and declared, “"+quote+"”."),segment),
  /direct quotation/);
 const scripted={...segment,entries:[{...segment.entries[0]!,
  segmentContext:{...segment.entries[0]!.segmentContext!,
   scriptedActions:[{action:"SPEAK" as const,by:"regal",line:quote}]}
 }]};
 assert.doesNotThrow(()=>validateRingsideCopy(article(
  "Regal stepped out with a microphone and delivered the line, “"+quote+"”."),scripted));
 assert.doesNotThrow(()=>validateRingsideCopy(article(
  "Regal addressed the roster and criticised the company's standards, drawing a mixed response."),segment));
});

test("stock metaphors stacked in one real slot are rejected without banning one flourish",()=>{
 const article=(recap:string)=>({...valid,slots:[
  {...valid.slots[0]!,recap},valid.slots[1]!]});
 assert.throws(()=>validateRingsideCopy(article(
  "The electric crowd witnessed a looming threat as the bout ended with a clean pinfall."),example),
  /stock metaphors/);
 assert.doesNotThrow(()=>validateRingsideCopy(article(
  "The electric crowd followed Omega's counters. He secured a clean pinfall after a hard-fought finish."),example));
});

test("factual rescue uses wrestlers and match method, not placeholders pretending to be journalism",()=>{
 const many:CompletedShowView={...example,showName:"Wrestling Review",
  entries:Array.from({length:6},(_,i)=>({...example.entries[0]!,
   slotId:"bout-"+i,position:i}))};
 const candidate={showHeadline:"An event",
  opening:"The show opened.",closing:"The crowd headed home.",
  slots:many.entries.map((e,i)=>({
   slotId:e.slotId,headline:"Omega outlasts the rival",
   recap:i===3?"Omega won by submission.":
    "In bout "+(i+1)+", Omega worked the opponent's arm before securing the clean pinfall."
  }))};
 const report=recoverRingsideCopy(candidate,many);
 assert.equal(report?.replaced,1);
 const corrected=report!.review.slots[3]!;
 assert.match(corrected.recap,/Kenny Omega/);
 assert.match(corrected.recap,/Opponent/);
 assert.match(corrected.recap,/clean pinfall/);
 assert.doesNotMatch(corrected.recap,/The decision in the ring|result settled the contest/);
 assert.equal(report?.review.slots[2]!.recap,candidate.slots[2]!.recap);
});

test("match journalism cannot expose the simulator's protected-victory terminology",()=>{
 for(const phrase of [
  "The referee called it a protected victory, with the actual finish left vague.",
  "The referee carried out an official-approved distraction before Omega won.",
  "Omega had the booked winner's place in the final sequence.",
  "The certified finish went to Kenny Omega after a technical exchange."
 ]){
  const article={...valid,slots:[{...valid.slots[0]!,recap:phrase},valid.slots[1]!]};
  assert.throws(()=>validateRingsideCopy(article,example),/technical simulation terminology/);
 }
 assert.doesNotThrow(()=>validateRingsideCopy({...valid,slots:[
  {...valid.slots[0]!,recap:"The referee watched Omega catch the opponent in a cradle and counted three."},
  valid.slots[1]!
 ]},example));
});

test("Ringside invites genuine live-call drama only when the certified match earns it",()=>{
 const big=ringsideBrief(example).slots[0]!;
 assert.equal(big.dramaticCue,"PEAK");
 assert.match(RINGSIDE_STYLE_GUIDE,/ONE! TWO!/);
 assert.match(RINGSIDE_STYLE_GUIDE,/HOLY SHIT/);
 assert.match(RINGSIDE_STYLE_GUIDE,/BEFORE THREE/);
 const weak={...example,entries:[{...example.entries[0]!,
  crowdResponse:30,fallout:{...example.entries[0]!.fallout!,
   ratingStars:1.5,actualMinutes:4}},example.entries[1]!]};
 assert.equal(ringsideBrief(weak).slots[0]!.dramaticCue,undefined);
 const anglesOnly={...example,entries:[example.entries[1]!]};
 assert.equal(ringsideBrief(anglesOnly).slots[0]!.dramaticCue,undefined);
 const submissions={...example,entries:[{...example.entries[0]!,
  outcome:"SUBMISSION",
  matchContext:{...example.entries[0]!.matchContext!,
   format:"Submission Match · SINGLES"}},example.entries[1]!]};
 assert.equal(ringsideBrief(submissions).slots[0]!.dramaticCue,undefined);
});

test("MJF can kick out of Omega's near-fall without stealing the One Winged Angel",()=>{
 const omega=example.entries[0]!;
 const mjf={personId:"mjf",ringName:"MJF",character:"COCKY HEEL",
  style:"TECHNICAL",signatureMoves:["Heatseeker"],finishingMoves:["Salt of the Earth"],
  source:"WORLD_RECORD" as const};
 const card:CompletedShowView={...example,entries:[{...omega,
  matchContext:{...omega.matchContext!,sides:[["Kenny Omega"],["MJF"]]},
  performerIdentities:[...(omega.performerIdentities??[]),mjf]},example.entries[1]!]};
 const kickout={...valid,slots:[{...valid.slots[0]!,
  recap:"Omega planted MJF with the One Winged Angel. ONE! TWO! ... HOLY SHIT! MJF KICKED OUT! "+
   "Omega recovered, countered a desperation strike and later scored the clean pinfall."},valid.slots[1]!]};
 assert.doesNotThrow(()=>validateRingsideCopy(kickout,card));
 const theft={...kickout,slots:[{...kickout.slots[0]!,
  recap:"MJF hit Kenny Omega with the One Winged Angel. "+
   "Omega countered and eventually scored the clean pinfall."},kickout.slots[1]!]};
 assert.throws(()=>validateRingsideCopy(theft,card),/wrong wrestler/);
});


test("the private quality lab can inspect overwrought prose without bypassing factual validation",()=>{
 const florid={...valid,slots:[{...valid.slots[0]!,
  recap:"The electric crowd met a looming threat before Omega secured a clean pinfall."},
  valid.slots[1]!]};
 assert.throws(()=>validateRingsideCopy(florid,example),/stock metaphors/);
 assert.doesNotThrow(()=>validateRingsideCopy(florid,example,{styleWarningOnly:true}));
 const contradiction={...florid,slots:[{...florid.slots[0]!,
  recap:"The electric crowd met a looming threat before Omega won the world championship."},
  florid.slots[1]!]};
 assert.throws(()=>validateRingsideCopy(contradiction,example,{styleWarningOnly:true}),
  /championship/);
});


test("winning a title match or a future title shot is not an invented championship change",()=>{
 const header={...valid,slots:[{...valid.slots[0]!,
  recap:"Omega won a title shot when he caught the opponent with a cradle."},
  valid.slots[1]!]};
 assert.doesNotThrow(()=>validateRingsideCopy(header,example));
 const retained={...header,slots:[{...header.slots[0]!,
  recap:"Omega won the world title match by scoring a clean pinfall."},
  header.slots[1]!]};
 assert.doesNotThrow(()=>validateRingsideCopy(retained,example));
 const falseCrown={...header,slots:[{...header.slots[0]!,
  recap:"Omega won the world championship with a clean pinfall."},
  header.slots[1]!]};
 assert.throws(()=>validateRingsideCopy(falseCrown,example),/championship change/);
});

test("CWA sample: pinfall mechanism and private rivalry counters are not reportable",()=>{
 const write=(recap:string)=>({...valid,slots:[{...valid.slots[0]!,recap},valid.slots[1]!]});
 for(const bad of [
  "O'Reilly transitioned into an armbar and kept the pressure until Sabin's shoulders hit the mat. The referee counted three.",
  "O'Reilly locked in a Heel Hook, forcing Sabin's shoulder to the mat for the three-count.",
  "He stretched Sabin's arm into a heel hook that left the veteran tapping. The referee counted three."
 ])assert.throws(()=>validateRingsideCopy(write(bad),example),/hold|submission|tap-out/);
 for(const bad of [
  "The rivalry thread shows this is their third angle, but zero prior matches.",
  "The only recorded rivalry was between them, with three additional angles.",
  "The recap returned to Week 25 for the important backstage encounter.",
  "In card segment 3, the promo aired without a reported change to the match card.",
  "This article used the official fallout to check the win."
 ]){
  const review={...valid,slots:[valid.slots[0]!,{...valid.slots[1]!,recap:bad}]};
  assert.throws(()=>validateRingsideCopy(review,example),/private card or story metadata|internal storyline or card metadata/,bad);
 }
 assert.match(RINGSIDE_STYLE_GUIDE,/never database bookkeeping|database bookkeeping/);
});
test("CWA sample: a retained title and an ordinary match get accurate headlines",()=>{
 const withMatch=(headline:string,recap:string,show=example)=>validateRingsideCopy({
  ...valid,slots:[{...valid.slots[0]!,headline,recap},valid.slots[1]!]
 },show);
 assert.throws(()=>withMatch("Omega wins the World Championship",
  "Omega was awarded the win and the title."),/championship/);
 assert.throws(()=>withMatch("Omega wins the World Championship",
  "Omega won the World Championship after using the belt."),/championship/);
 assert.throws(()=>withMatch("Omega scored a pin",
  "An illicit championship belt entered the ring."),/championship belt as illegal/);
 const modest:CompletedShowView={...example,entries:[{
  ...example.entries[0]!,crowdResponse:62.5,
  fallout:{...example.entries[0]!.fallout!,ratingStars:3.25}
 },example.entries[1]!]};
 assert.throws(()=>withMatch("A methodical 20-minute masterpiece",
  "Omega forced a legal pin after a good match.",modest),/exaggerated an ordinary match/);
 assert.doesNotThrow(()=>withMatch("Omega works hard for a technical win",
  "Omega's armbar was released, and a later V-Trigger set up a clean pin.",modest));
});
test("CWA's four-star Regal debut is never reduced to an empty card-segment fallback",()=>{
 const speech="That's right ladies and gentlemen, I, William Regal have come to CWA to deal with all these scallywags.";
 const debut:CompletedShowView["entries"][number]={
  ...example.entries[1]!,slotId:"regal-debut",position:0,
  headline:"A new arrival",summary:"William Regal delivered his surprise debut.",
  actorIds:["regal"],targetIds:[],segmentKind:"DEBUT",
  segmentContext:{actorNames:["William Regal"],targetNames:[],
   targetPresence:"MENTIONED",videoPurpose:null,stableDecision:null,
   turnTargetAlignment:null,
   scene:{location:"ENTRANCE_RAMP",visual:"NONE",purpose:"BUILD_ANTICIPATION"},
   scriptedActions:[{by:"regal",action:"SPEAK",line:speech}]
  }
 };
 const event:CompletedShowView={...example,promotionName:"Chaotic Wrestling Alliance",
  angleCount:1,matchCount:5,
  entries:[debut,...Array.from({length:5},(_,i)=>({
   ...example.entries[0]!,slotId:"match-"+(i+1),position:i+1,
   fallout:{...example.entries[0]!.fallout!,actualMinutes:12+i}
  }))]};
 const candidate={showHeadline:"Regal shakes up Ascension",opening:"The building was ready.",
  closing:"The evening ended with plenty still at stake.",
  slots:event.entries.map((e,i)=>({
   slotId:e.slotId,headline:i===0?"A new arrival":"Omega's clean win "+i,
   recap:i===0?"In card segment 1, William Regal had a debut. The segment aired without a reported change to the match card.":
    "In bout "+i+", Omega hit the V-Trigger, then landed One Winged Angel for a clean pin."
  }))};
 const recovered=recoverRingsideCopy(candidate,event);
 assert.equal(recovered?.replaced,1);
 const first=recovered!.review.slots[0]!;
 assert.match(first.headline,/William Regal arrives in Chaotic Wrestling Alliance/);
 assert.match(first.recap,/Regal.*debut.*entrance ramp/);
 assert.ok(first.recap.includes(speech),"Booker-authored words survive recovery");
 assert.doesNotMatch(first.recap,/card segment|reported change to the match card/i);
 assert.equal(recovered!.review.slots[2]?.recap,candidate.slots[2]?.recap,
  "Valid model prose survives factual recovery");
 assert.doesNotThrow(()=>validateRingsideCopy(recovered!.review,event));
});

test("Ringside and short-form commentary describe each no-winner finish from its verified facts",()=>{
 for(const [outcome,format,summary] of [
  ["DOUBLE_COUNT_OUT","SINGLES","Neither side returned to the ring before the referee completed the count. Both sides were counted out."],
  ["DOUBLE_DISQUALIFICATION","2v2","The referee disqualified both sides and called for the bell."],
  ["TIME_LIMIT_DRAW","Iron Man Match · SINGLES","Time expired with the sides level on falls, ending the Iron Man match in a draw."],
  ["INJURY_STOPPAGE","SINGLES","The match was stopped because of an injury. The referee awarded no decision."],
 ]){
  const original=example.entries[0]!;
  const show={...example,entries:[{...original,outcome,summary,headline:"The final bell",
   matchContext:{...original.matchContext!,format,winnerNames:[]},
  }]};
  const brief=ringsideBrief(show);
  assert.deepEqual(brief.slots[0]?.match?.winners,[]);
  if(outcome==="TIME_LIMIT_DRAW")assert.match(brief.slots[0]?.match?.stipulationRules?.winningCondition??"",/Level on falls/);
  const recap=buildVerifiedRingsideFallback(show);
  assert.ok(recap.slots[0]!.recap.includes(summary));
  assert.equal(validateRingsideCopy(recap,show,{styleWarningOnly:true}).slots.length,1);
  const forged={...recap,slots:[{...recap.slots[0]!,recap:summary+
   " Kenny Omega won by pinfall."}]};
  assert.throws(()=>validateRingsideCopy(forged,show),/no-winner/);
  const voice=localPostShowVoiceCopy(show);
  assert.ok(voice?.news);
  assert.ok(voice.news.summary.includes("Kenny Omega"));
  const postBrief=postShowVoiceBrief(show);
  assert.deepEqual(postBrief.mainEvent?.winners,[]);
  assert.equal(postBrief.mainEvent?.noWinnerFinish,outcome);
  assert.equal(validatePostShowVoiceCopy(postBrief,{news:{
   headline:"Omega Takes The Main Event Victory",
   summary:voice.news.summary+" Kenny Omega won the bout by pinfall.",
  }})?.news??null,null);
 }
});

test("an archived replay supplies exact actions to the provider and to the offline feature",()=>{
 const modern=structuredClone(example);
 modern.entries[0]!.fallout!.narration=[
  {kind:"NEAR_FALL",line:"Opponent got two. Kenny Omega kicked out."},
  {kind:"FINISHER",line:"Kenny Omega went to One Winged Angel for the finish.",move:"One Winged Angel"}
 ];
 const brief=ringsideBrief(modern,undefined,true);
 assert.deepEqual(brief.slots[0]!.replay,modern.entries[0]!.fallout!.narration.map(x=>x.line));
 assert.match(buildVerifiedRingsideFallback(modern).slots[0]!.recap,/Kenny Omega kicked out/);
 const withReplay={...valid,slots:[{...valid.slots[0]!,
  recap:"Opponent got two. Kenny Omega kicked out. Kenny Omega went to One Winged Angel for the finish. The cover held for three."
 },valid.slots[1]!]};
 assert.equal(validateRingsideCopy(withReplay,modern).slots.length,2);
 const invented={...withReplay,slots:[{...withReplay.slots[0]!,
  recap:withReplay.slots[0]!.recap+" Omega hit a second V-Trigger."},withReplay.slots[1]!]};
 assert.throws(()=>validateRingsideCopy(invented,modern),/absent from the certified replay/);
});

test("refused or interrupted filmed angles never turn planned words or actions into aired events",()=>{
 const angle={...example.entries[1]!,segmentKind:"DEBUT",headline:"Opponent debuts",
  summary:"The planned debut was not completed.",segmentEditorial:true,
  segmentContext:{actorNames:["Opponent"],targetNames:[],videoPurpose:null,stableDecision:null,turnTargetAlignment:null}};
 for(const outcome of ["REFUSED","INTERRUPTED"]){
  const show={...example,entries:[{...angle,outcome}],matchCount:0,angleCount:1} as CompletedShowView;
  const slot=buildVerifiedRingsideFallback(show).slots[0]!;
  assert.match(slot.recap,/scheduled/);
  assert.match(slot.recap,outcome==="REFUSED"?/refused and did not go ahead/:/interrupted before completion/);
  assert.doesNotMatch(slot.headline+" "+slot.recap,/made a debut|arrives in|said:|drew a particularly strong response/i);
 }
});
test("completed angle fallback differentiates exceptional and quiet reception",()=>{
 const angle={...example.entries[1]!,segmentKind:"INTERVIEW",segmentContext:{actorNames:["Kenny Omega"],targetNames:[],videoPurpose:null,stableDecision:null,turnTargetAlignment:null}};
 const show={...example,entries:[{...angle,crowdResponse:91}],matchCount:0,angleCount:1} as CompletedShowView;
 assert.match(buildVerifiedRingsideFallback(show).slots[0]!.recap,/particularly strong response/);
 assert.match(buildVerifiedRingsideFallback({...show,entries:[{...angle,crowdResponse:22}]} as CompletedShowView).slots[0]!.recap,/struggled to connect/);
});

test("v17 treats a thwarted run-in and the certified count-out as separate facts",()=>{
 const show=structuredClone(example);
 const bout=show.entries[0]!;
 bout.outcome="COUNT_OUT";
 bout.summary="Kenny Omega won by count-out.";
 bout.fallout!.interference={personName:"William Regal",outcome:"THWARTED",alteredFinish:false};
 const prompt=ringsideBrief(show,undefined,false,true);
 assert.match(prompt.slots[0]?.fallout?.interferenceFact??"",/was stopped. The referee's count/);
 const prose=(recap:string)=>({...valid,slots:[{...valid.slots[0]!,recap},valid.slots[1]!]});
 const validCount="Regal tried to interfere and was stopped. Omega lured his opponent into a wild chase around ringside, then won by count-out.";
 assert.doesNotThrow(()=>validateRingsideCopy(prose(validCount),show,{creative:true}));
 assert.throws(()=>validateRingsideCopy(prose("Regal's interference caused the count-out. Omega won by count-out."),show,{creative:true}),
  /thwarted/);
 bout.outcome="PROTECTED_FINISH";
 bout.fallout!.interference={personName:"William Regal",outcome:"SUCCESS",alteredFinish:true};
 const success=ringsideBrief(show,undefined,false,true).slots[0]?.fallout;
 assert.equal(success?.interference?.alteredFinish,true);
 assert.match(success?.interferenceFact??"",/changed the finish to a disputed decision/);
 bout.fallout!.interference={personName:"William Regal",outcome:"ABORTED",alteredFinish:false};
 const aborted=ringsideBrief(show,undefined,false,true).slots[0]?.fallout;
 assert.equal(aborted?.interference,undefined);
 assert.equal(aborted?.interferenceFact,undefined);
});

test("v17 can report performed contender stakes without inventing an official challenger",async()=>{
 const {performedAngleStakes}=await import("../src/domain/broadcast-stakes.js");
 const show=structuredClone(example);
 const [bout,angle]=show.entries;
 bout!.position=2;
 angle!.type="SEGMENT";angle!.segmentKind="INTERVIEW";
 angle!.actorIds=["omega"];
 angle!.segmentContext={actorNames:["Kenny Omega"],targetNames:[],videoPurpose:null,stableDecision:null,
  turnTargetAlignment:null,scene:{location:"INTERVIEW_AREA",visual:"NONE",purpose:"SET_UP_MATCH"},
  scriptedActions:[{by:"omega",action:"SPEAK",lineKind:"DIRECTION",
   line:"Omega talks about his #1 contender match. Keep the announcement private."}]};
 assert.deepEqual(performedAngleStakes(angle!,[bout!]),{matchName:"Kenny Omega vs Opponent"});
 angle!.segmentContext.scriptedActions=[{by:"omega",action:"SPEAK",lineKind:"DIRECTION",line:"Omega talks about his #1 contender match."}];
 const stakes=performedAngleStakes(angle!,[bout!]);
 assert.deepEqual(stakes,{matchName:"Kenny Omega vs Opponent",contenderBid:true});
 angle!.segmentContext.stakes=stakes;
 const packet=ringsideBrief(show,undefined,false,true);
 assert.match(JSON.stringify(packet),/bid to become the No. 1 contender/);
 assert.doesNotMatch(JSON.stringify(packet),/Omega talks about his/);
 const prose=(recap:string)=>({...valid,slots:[valid.slots[0]!,{...valid.slots[1]!,recap}]});
 assert.doesNotThrow(()=>validateRingsideCopy(prose("Omega treated the bout as a step toward becoming the number-one contender."),show,{creative:true}));
 assert.throws(()=>validateRingsideCopy(prose("Omega became the number-one contender."),show,{creative:true}),/contender designation/);
 assert.equal(performedAngleStakes({...angle!,outcome:"INTERRUPTED"},[bout!]),undefined);
 assert.equal(performedAngleStakes(angle!,[{...bout!,position:0}]),undefined);
});
