import test from "node:test";
import assert from "node:assert/strict";
import {chooseWeeklyAwards,composeWorldNews,composeTournamentVictory,composeConfirmedSigningNews,type TournamentFinal} from "../src/db/world-news.js";
import {publicRumourDevelopment,type RumourCase} from "../src/domain/wrestling-rumour-cases.js";
import {composeHumanRivalryChapter} from "../src/db/ai-programme-news.js";
const names=new Map([["a","Alice"],["b","Bob"],["c","Cara"],["d","Drew"]]);

test("human rivalry coverage distinguishes a first chapter, a turn, a return preview, cooling and a payoff",()=>{
 const chapter={
  promotion_id:"human",promotion_name:"Human Pro",programme_id:"rivalry",show_id:"public-show",
  show_name:"Fight Night",kind:"MATCH" as const,payoff:null,crowd_response:76,prior_crowd:null,
  actual_finish:"CLEAN_PIN",winner_side:"B" as const,winner_names:"Bob",match_sides:[["Alice"],["Bob"]],
  on_air:[],segment_kind:null,segment_headline:null,segment_summary:null,return_preview:false,
 };
 const opening=composeHumanRivalryChapter(chapter);
 assert.match(opening.title,/Alice vs Bob open a rivalry/i);
 assert.match(opening.summary,/Bob took the decision/i);
 const cold=composeHumanRivalryChapter({...chapter,prior_crowd:82,crowd_response:30});
 assert.match(cold.title,/quieter rivalry/i);
 assert.doesNotMatch(cold.summary,/closed|final chapter/i);
 const finale=composeHumanRivalryChapter({...chapter,payoff:"DECISIVE_MATCH"});
 assert.match(finale.summary,/final chapter/i);
 const turn=composeHumanRivalryChapter({...chapter,kind:"SEGMENT",prior_crowd:58,segment_kind:"TURN",
  segment_headline:"Alice turns on Bob",segment_summary:"Alice turned on Bob on screen.",
  actual_finish:null,winner_side:null,winner_names:null,match_sides:null,on_air:["Alice","Bob"]});
 assert.equal(turn.title,"Alice turns on Bob at Fight Night");
 assert.match(turn.summary,/strong crowd reaction/i);
 const preview=composeHumanRivalryChapter({...chapter,kind:"SEGMENT",prior_crowd:58,segment_kind:"VIDEO_PACKAGE",
  actual_finish:null,winner_side:null,winner_names:null,match_sides:null,on_air:["Alice"],return_preview:true});
 assert.match(preview.title,/return preview/i);
 assert.doesNotMatch(preview.title+" "+preview.summary,/Alice returned/i);
});
const pub=(show_id:string,promotion_id:string,crowd_response=86)=>({
 show_id,promotion_id,promotion_name:promotion_id==="human"?"Human Pro":"AI Elite",
 show_name:show_id==="s1"?"Fight Night":"Final Clash",
 crowd_response,booking_class:"REGULAR"
});
const payload=(a:string,b:string)=>({matchType:"SINGLES",
 participants:[{personId:a,contractId:"contract-"+a},
 {personId:b,contractId:"contract-"+b}],scriptedWinner:a,
 secretInstruction:"NEVER LEAK PRIVATE WINNER"});
const b1={...pub("s1","human"),slot_id:"m1",position:2,
 rating_stars:4.5,match_crowd:80,payload:payload("a","b")};
const b2={...pub("s2","ai"),slot_id:"m2",position:1,
 rating_stars:4.5,match_crowd:91,payload:payload("c","d")};
const angles=[{...pub("s1","human"),slot_id:"angle1",position:1,
 kind:"TURN",authored_outcome:"HAPPENS",angle_crowd:85,
 story_json:{actorIds:["a"],targetIds:["b"],privatePromise:"NEVER LEAK PRIVATE PROMISE"}},
 {...pub("s2","ai"),slot_id:"angle2",position:3,
 kind:"ATTACK",authored_outcome:"HAPPENS",angle_crowd:95,
 story_json:{actorIds:["c"],targetIds:["d"]}},
 {...pub("s2","ai"),slot_id:"angle3",position:5,
 kind:"TURN",authored_outcome:"REFUSED",angle_crowd:100,
 story_json:{actorIds:["d"],targetIds:["c"]}}];
test("world-wide awards prefer verified stars and executed angle reception across human and AI",()=>{
 const awards=chooseWeeklyAwards([b1,b2],angles,names);
 assert.equal(awards.length,2);
 assert.deepEqual(awards.map(x=>x.promotionId),["ai","ai"]);
 assert.equal(awards[0]!.title,"Cara vs Drew");
 assert.equal(awards[0]!.rating,4.5);
 assert.equal(awards[1]!.ratingUnit,"CROWD");
 assert.equal(awards[1]!.title,"Cara · Drew — Attack");
 assert.equal(chooseWeeklyAwards([b2,b1],angles.slice().reverse(),names)[0]!.slotId,"m2");
 const fallback=chooseWeeklyAwards([{...b1,rating_stars:null}],[],names);
 assert.deepEqual(fallback,[]);
});
test("deterministic tie-breaks never depend on insert order or author identities",()=>{
 const equal={...b2,match_crowd:80};
 assert.equal(chooseWeeklyAwards([equal,b1],[],names)[0]!.promotionId,"ai");
 assert.equal(chooseWeeklyAwards([b1,equal],[],names)[0]!.promotionId,"ai");
 const audience=angles.map(a=>({...a,angle_crowd:86}));
 assert.equal(chooseWeeklyAwards([],audience,names)[0]!.slotId,"angle1");
});
test("official stories describe events while dirt sheet claims remain explicitly speculative",()=>{
 const shows=[pub("s1","human",38),pub("s2","ai",90)];
 const out=composeWorldNews([b1,b2],angles,shows,[],names);
 assert.ok(out.some(x=>x.desk==="OFFICIAL"&&x.sourceKind==="MATCH"));
 assert.ok(out.some(x=>x.desk==="OFFICIAL"&&x.sourceKind==="ANGLE"));
 const rumour=out.filter(x=>x.desk==="DIRT");
 assert.ok(rumour.length>0);
 assert.ok(rumour.every(x=>x.certainty==="SPECULATION"));
 assert.equal(new Set(out.map(x=>x.key)).size,out.length,
  "Official stories and speculation need distinct durable IDs");
 assert.ok(out.filter(x=>x.desk==="OFFICIAL").every(x=>x.certainty==="CONFIRMED"));
 assert.ok(rumour.some(x=>/not been established|has not been corroborated|no confrontation behind the curtain has been established|not been independently verified|the desk is speculating/i.test(x.summary)));
 assert.ok(out.some(x=>x.sourceKind==="MATCH"&&/Fight Night/.test(x.title)));
 assert.ok(out.every(x=>!/earns the replay/.test(x.title)));
 assert.ok(out.every(x=>!x.summary.includes("/100")),
  "The newspaper should not sound like a dashboard or disclose sim scales");
 assert.ok(!JSON.stringify(out).includes("NEVER LEAK"));
 assert.ok(!JSON.stringify(out).includes("REFUSED"));
});

const verifiedCup: TournamentFinal={
 ...pub("s1","human",84),
 tournament_id:"cup-2026",tournament_name:"King's Crown",
 division:"MEN",winner_name:"Alice",winner_person_id:"a",entrants_count:8,
 slot_id:"m1",final_rating_stars:4.6,series_years:[3,2,1],prior_editions:2
};
test("certified tournament victory is Official News and three earned years define annual tradition",()=>{
 const proof=composeTournamentVictory(verifiedCup);
 assert.match(proof.title,/Alice wins King's Crown at Fight Night/);
 assert.match(proof.summary,/three consecutive World seasons/);
 assert.match(proof.summary,/4\.60 stars/);
 const news=composeWorldNews([],[],[pub("s1","human")],[],names,[verifiedCup]);
 const trophy=news.find(n=>n.key==="tournament:cup-2026");
 assert.equal(trophy?.sourceKind,"EVENT");
 assert.equal(trophy?.desk,"OFFICIAL");
 assert.equal(trophy?.certainty,"CONFIRMED");
 assert.equal(news.filter(n=>n.sourceKind==="EVENT"&&n.desk==="OFFICIAL").length,1,
  "Official tournament history must not treat online gossip as certified");
 assert.equal(new Set(news.map(n=>n.key)).size,news.length);
 assert.ok(!JSON.stringify(news).includes("NEVER LEAK"));
});
test("repeated cup in one year, gaps, cancellations or missing ratings never invent annual prestige",()=>{
 const sameSeason=composeTournamentVictory({...verifiedCup,
  series_years:[1,1,1],prior_editions:2,final_rating_stars:null});
 assert.doesNotMatch(sameSeason.summary,/consecutive World seasons/);
 assert.doesNotMatch(sameSeason.summary,/stars/);
 const gaps=composeTournamentVictory({...verifiedCup,
  series_years:[1,3,5],prior_editions:2});
 assert.doesNotMatch(gaps.summary,/consecutive World seasons/);
 const first=composeTournamentVictory({...verifiedCup,series_years:[1],
  prior_editions:0,entrants_count:4,division:"WOMEN",
  final_rating_stars:NaN});
 assert.match(first.summary,/four-wrestler|4-wrestler/);
 assert.match(first.summary,/women's bracket/);
 assert.doesNotMatch(first.summary,/stars/);
 const rest=composeWorldNews([],[],[],[],names);
 assert.deepEqual(rest,[]);
});

test("prospect dirt-sheet speculation is grounded in a completed standout match, never a confidential push",()=>{
 const stages=new Map([["a","PROSPECT"]]);
 const stories=composeWorldNews([{...b1,rating_stars:4.8}],[],[],[],names,[],stages);
 const rumour=stories.find(s=>s.key.startsWith("rumour:breakout:"));
 assert.equal(rumour?.desk,"DIRT");
 assert.equal(rumour?.certainty,"SPECULATION");
 assert.match(rumour?.title??"",/Alice/);
 assert.match(rumour?.summary??"",/theory.*poster/);
 assert.ok(!JSON.stringify(stories).includes("NEVER LEAK"));
 assert.ok(!JSON.stringify(stories).includes("private"));
 const cold=composeWorldNews([{...b1,rating_stars:3.0}],[],[],[],names,[],stages);
 assert.equal(cold.filter(s=>s.desk==="DIRT").length,0);
});
test("certified title transfers announce the recorded winner, but not invented first champions",()=>{
 const singles={...pub("s1","human"),slot_id:"m1",title_name:"World Crown",
  winner_name:"Alice",prior_reign_id:"prior"};
 const vacant={...pub("s2","ai"),slot_id:"m2",title_name:"Women's World",
  winner_name:"Cara",prior_reign_id:null};
 const teams={...pub("s2","ai"),slot_id:"m3",title_name:"Tag Gold",
  winner_name:"The Wolves",prior_reign_id:"old"};
 const stories=composeWorldNews([],[],[],[singles,vacant,teams],names)
  .filter(s=>s.sourceKind==="TITLE");
 assert.equal(stories.length,3);
 assert.ok(stories.some(s=>/Alice captures World Crown/.test(s.title)));
 assert.ok(stories.some(s=>/Cara captures Women's World/.test(s.title)&&
  /title was vacant/.test(s.summary)));
 assert.ok(stories.some(s=>/The Wolves captures Tag Gold/.test(s.title)));
 assert.ok(stories.every(s=>s.certainty==="CONFIRMED"));
 assert.ok(stories.every(s=>!/first champion|inaugural/i.test(s.summary)));
 const unknown=composeWorldNews([],[],[],[
  {...singles,winner_name:null}],names)[0]!;
 assert.match(unknown.summary,/The World Crown changed hands at Fight Night/);
});
test("a certified exceptional bout spotlights a real prospect without claiming a solo victory",()=>{
 const stages=new Map([["a","PROSPECT"],["c","VETERAN"]]);
 const match={...b1,rating_stars:4.7};
 const hit=composeWorldNews([match],[],[],[],names,[],stages)[0]!;
 assert.match(hit.title,/Alice in the spotlight/);
 assert.match(hit.summary,/Alice vs Bob.*prospect Alice/);
 assert.match(hit.summary,/delivered a 4\.70-star match/);
 assert.doesNotMatch(hit.summary,/wins|won|signed|improved skills/i);
 assert.doesNotMatch(composeWorldNews([{...match,rating_stars:4.0}],
  [],[],[],names,[],stages)[0]!.title,/Alice in the spotlight/);
 assert.doesNotMatch(composeWorldNews([match],[],[],[],names)[0]!.title,/Alice in the spotlight/);
});

test("one completely invented and explicitly unverified rumour complements a real week, never becoming World truth",()=>{
 const verified=[pub("s1","human",80),pub("s2","ai",90)];
 const stories=composeWorldNews([b1,b2],angles,verified,[],names);
 const wild=stories.find(x=>x.key.startsWith("wild:"));
 assert.equal(wild?.certainty,"SPECULATION");
 assert.equal(wild?.desk,"DIRT");
 assert.ok(wild?.title);
 assert.match(wild?.summary??"",
  /could|would|imagine|what if|fantasy/i);
 assert.equal(stories.filter(x=>x.desk==="DIRT").length,2,
  "At most one result-anchored report and one explicitly disputed tabloid claim per World week");
 assert.ok(!JSON.stringify(stories).includes("NEVER LEAK"));
 assert.ok(!JSON.stringify(stories).includes("privatePromise"));
 assert.doesNotMatch(wild?.summary??"",/according to|tipster|anonymous|insider|claims? to have/i);
 assert.deepEqual(composeWorldNews([b2,b1],angles.slice().reverse(),
  verified.slice().reverse(),[],names),stories,
  "Story selection and identity are independent of SQL row ordering");
 const empty=composeWorldNews([],[],[],[],names);
 assert.deepEqual(empty,[],"No show means no invented actual event or gossip");
 const only=composeWorldNews([],[],[pub("s1","human",80)],[],names);
 assert.equal(only.filter(x=>x.desk==="DIRT").length,0,
  "A broadcast without a public cast need not generate gossip");
 assert.ok(only.every(x=>x.certainty!=="CONFIRMED"||x.desk==="OFFICIAL"));
});

test("dirt sheet reporting remains event-linked, authored only at certification and contains no confidential data",()=>{
 const publicShows=[pub("s1","human",88),pub("s2","ai",79)];
 const title={...pub("s1","human"),slot_id:"m1",title_name:"World Title",
  winner_name:"Alice",prior_reign_id:"previous"};
 const out=composeWorldNews([b1],angles,publicShows,[title],names);
 const dirt=out.filter(x=>x.desk==="DIRT");
 assert.equal(dirt.length,2);
 assert.ok(dirt.some(x=>x.key.startsWith("rumour:title:")));
 assert.ok(dirt.every(x=>x.certainty==="SPECULATION"));
 assert.ok(dirt.every(x=>/anonymous|alleg|whisper|account|insider|claim|theory/i.test(x.summary)));
 assert.ok(dirt.every(x=>/theory|would|could|not|no |never|disagree|denie|doubt|dispute|unverified|question|corroborated/i.test(x.summary)));
 assert.ok(!/NEVER LEAK|privatePromise|HIDDEN CONTRACT/i.test(JSON.stringify(out)));
 assert.ok(!/wellness violation|drug test|failed drug|criminal|arrested/i.test(JSON.stringify(out)));
 assert.deepEqual(out,composeWorldNews([b1],angles,publicShows,[title],names));
});

test("accepted World contract signings are official news, with no private offer leak",()=>{
 const signed=composeConfirmedSigningNews([
  {eventId:"ev1",eventType:"AI_STRATEGIC_TALENT_SIGNED",
   personName:"Taz",promotionId:"other",promotionName:"NJPW"},
  {eventId:"ev2",eventType:"CONTRACT_SIGNED",
   personName:"William Regal",promotionId:"cwa",promotionName:"Chaotic Wrestling Alliance"},
  {eventId:"ev3",eventType:"EMERGENCY_TALENT_SIGNED",
   personName:"Talent Three",promotionId:"other",promotionName:"NJPW"}
 ]);
 assert.equal(signed.length,3);
 assert.equal(signed[0]!.title,"Taz signs with NJPW");
 assert.equal(signed[1]!.desk,"OFFICIAL");
 assert.equal(signed[1]!.sourceKind,"EVENT");
 assert.ok(signed.every(x=>x.certainty==="CONFIRMED"));
 assert.doesNotMatch(JSON.stringify(signed),/salary|weekly wage|private offer|signing bonus/i);
 assert.doesNotMatch(signed[0]!.summary,/debuted|appeared at|will headline/i);
 assert.deepEqual(composeConfirmedSigningNews([]),[]);
});

 test("weekly rumour premises alternate and attack scenes use the correct article",()=>{
 const verified=[pub("s1","human",80),pub("s2","ai",90)];
 const editions=[3,4,5].map(index=>composeWorldNews([b1,b2],angles,verified,[],names,[],new Map(),index));
 for(const edition of editions){
  assert.doesNotMatch(JSON.stringify(edition),/shared a attack|desk's theory: Our theory/i);
 }
 const pitches=editions.map(stories=>stories.find(s=>s.key.startsWith("wild:"))?.title);
 assert.ok(pitches.every(Boolean));
 assert.notEqual(pitches[0],pitches[1]);assert.notEqual(pitches[1],pitches[2]);
 assert.deepEqual(editions[1],composeWorldNews([b1,b2],angles,verified,[],names,[],new Map(),4));
});

test("wild gossip spans playful wrestling culture and stays speculative",()=>{
 const titles=new Set<string>();let absurd=0;
 for(let i=0;i<64;i++){
  const story=composeWorldNews([{...b1,show_id:"variety:"+i}],[],[pub("variety:"+i,"human",80)],[],names).find(s=>s.key.startsWith("wild:"));
  if(!story)continue;
  assert.equal(story.certainty,"SPECULATION");assert.equal(story.desk,"DIRT");
  titles.add(story.title);
  if(/concert|Court|rib|quiz|throne|mascot|catering|comedy/i.test(story.title))absurd++;
 }
 assert.ok(titles.size>=10);assert.ok(absurd>0&&absurd<64);
 });

test("certified foreign-object and disqualification results remain separate from the PPV recap",()=>{
 const tv=pub("s1","human");
 const ppv={...pub("s2","human"),booking_class:"PREMIUM"};
 const cleanlyRecorded=composeWorldNews([
  {...b1,actual_finish:"DISQUALIFICATION",actual_winner_side:"B"},
  {...b2,...ppv,actual_finish:"FOREIGN_OBJECT",actual_winner_side:"A"},
 ],[],[tv,ppv],[],names);
 const foreign=cleanlyRecorded.find(s=>s.key==="match:s2:m2")!;
 const dq=cleanlyRecorded.find(s=>s.key==="match:s1:m1")!;
 assert.match(foreign.summary,/Cara took the decision after a concealed weapon came into play/);
 assert.doesNotMatch(foreign.summary,/disqualification/);
 assert.match(dq.summary,/Bob won by disqualification/);
 assert.match(cleanlyRecorded.find(s=>s.key==="event:s2")!.title,/Final Clash closes with Cara vs Drew/);
});

test("a published title rumour can follow a certified change of the same championship",()=>{
 const title={...pub("s1","human"),slot_id:"m1",title_name:"World Title",
  championship_id:"belt",winner_name:"Alice",prior_reign_id:null};
 const pitch=composeWorldNews([],[],[],[title],names).find(s=>s.desk==="DIRT")!;
 const origin:RumourCase={
  case_key:pitch.key,origin_week_index:0,last_followup_week_index:null,chapter:0,
  veracity:"DISTORTED",promotion_id:pitch.promotionId,promotion_name:pitch.promotionName,
  show_id:pitch.showId,headline:pitch.title,subject:pitch.rumourSubject!
 };
 const news=composeWorldNews([],[],[],[{...title,show_id:"s2",winner_name:"Bob",
  prior_reign_id:"alice-reign",prior_holder_name:"Alice"}],names);
 assert.equal(publicRumourDevelopment(origin,news),news[0]);
});

test("angle and breakout arcs follow verified identities across headlines and ring names",()=>{
 const stages=new Map([["a","PROSPECT"]]);
 for(const kind of ["TURN","STABLE_EXIT","ATTACK"]){
  const scene={...angles[0]!,kind};
  const pitch=composeWorldNews([], [scene],[],[],names).find(s=>s.desk==="DIRT")!;
  const origin:RumourCase={
   case_key:pitch.key,origin_week_index:0,last_followup_week_index:null,chapter:0,
   veracity:"DISTORTED",promotion_id:pitch.promotionId,promotion_name:pitch.promotionName,
   show_id:pitch.showId,headline:pitch.title,subject:pitch.rumourSubject!
  };
  const renamed=new Map(names).set("a","The Ace").set("b","The Rival");
  const later=composeWorldNews([], [{...scene,show_id:"s2",kind:"CONFRONTATION"}],
    [],[],renamed);
  assert.equal(publicRumourDevelopment(origin,later),later[0]);
  const unrelated=composeWorldNews([], [{...scene,show_id:"s2",story_json:{actorIds:["c"],targetIds:["b"]}}],
    [],[],new Map(renamed).set("c","Alice"));
  assert.equal(publicRumourDevelopment(origin,unrelated),undefined);
 }
 const pitch=composeWorldNews([b1],[],[],[],names,[],stages).find(s=>s.desk==="DIRT")!;
 const origin:RumourCase={
  case_key:pitch.key,origin_week_index:0,last_followup_week_index:null,chapter:0,
  veracity:"FABRICATED",promotion_id:pitch.promotionId,promotion_name:pitch.promotionName,
  show_id:pitch.showId,headline:pitch.title,subject:pitch.rumourSubject!
 };
 const later=composeWorldNews([{...b1,show_id:"s2"}],[],[],[],new Map(names).set("a","The Ace"),[],stages);
 assert.equal(publicRumourDevelopment(origin,later),later[0]);
});

test("offline News reports recorded action before the decision and keeps a draw unresolved",()=>{
 const clean={...b1,actual_finish:"CLEAN_PIN",actual_winner_side:"A",
  replay_moment:{kind:"NEAR_FALL",cover:"b",escape:"a"} as const};
 const draw={...b2,actual_finish:"TIME_LIMIT_DRAW",actual_winner_side:null,
  replay_moment:{kind:"NEAR_FALL",cover:"d",escape:"c"} as const};
 const stories=composeWorldNews([clean,draw],[],[],[],names);
 const result=stories.find(story=>story.key==="match:s1:m1")!.summary;
 const stalemate=stories.find(story=>story.key==="match:s2:m2")!.summary;
 assert.match(result,/Bob got two\. Alice kicked out\. The referee counted three\. A clean pinfall settled the contest\. Alice took the decision\./);
 assert.match(stalemate,/Drew got two\. Cara kicked out\. The time limit expired without a deciding fall\./);
 assert.doesNotMatch(stalemate,/\b(?:won|victory)\b|[“”]/);
});

test("speculative pitches never cast a refused or mentioned-only performer as a public appearance",()=>{
 const seen=new Set<string>();
 for(let week=1;week<=26;week++){
  const broadcast=pub("variant-week-"+week,"human");
  const aired={...angles[0]!,...broadcast,story_json:{actorIds:["a"],targetIds:["b"]}};
  const refused={...angles[2]!,...broadcast,story_json:{actorIds:["c"],targetIds:["d"]}};
  for(const pitch of composeWorldNews([], [aired,refused], [broadcast], [], names)
   .filter(story=>story.key.startsWith("wild:"))){
   seen.add(pitch.title);
   assert.equal(pitch.certainty,"SPECULATION");
   assert.doesNotMatch(pitch.title+" "+pitch.summary,/Bob|Cara|Drew|tipster|anonymous/i);
  }
 }
 assert.ok(seen.size>=5);
});

test("a player's PPV leads the event stories with its main event rating and certified buys",()=>{
 const ai1={...pub("ai1","ai",95),show_name:"AI Mania",booking_class:"PREMIUM"};
 const ai2={...pub("ai2","ai",92),show_name:"AI Slam",booking_class:"PREMIUM"};
 const mine={...pub("s2","human",70),booking_class:"PREMIUM",human:true,ppv_buys:"41250"};
 const main={...b2,...mine,slot_id:"m9",position:4,rating_stars:4.25,actual_finish:"CLEAN_PIN",actual_winner_side:"A"};
 const events=composeWorldNews([main],[],[ai1,ai2,mine],[],names).filter(s=>s.key.startsWith("event:"));
 assert.deepEqual(events.map(s=>s.key),["event:s2","event:ai1"]);
 assert.match(events[0]!.summary,/The main event was rated 4\.25 stars\. The event drew 41,250 PPV buys\./);
 assert.match(events[1]!.summary,/It was a premium event\./);
});
