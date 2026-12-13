import {hotTagNewsCast,hotTagFanTemperament} from "../src/domain/hot-tag-news.js";

import test from "node:test";
import assert from "node:assert/strict";
import {estimatedGroqTokens} from "../src/domain/ai-director.js";
import {weeklyEditorialAnchors,weeklyEditorialMessages,weeklyEditorialResponseFormat,validateWeeklyEditorial,validateWeeklyEditorialDetailed,weeklyShowMomentSlot,weeklyHotTagThread,weeklyRatingsStory,readWeeklyRatingsStory,type WeeklyStory} from "../src/domain/weekly-world-editorial.js";
const official:WeeklyStory={id:"broadcast:ratings",year:1,week:30,title:"Crown Wrestling ratings decline",summary:"Crown Wrestling recorded a lower audience.",promotionName:"Crown Wrestling",promotionId:"a",desk:"OFFICIAL",certainty:"CONFIRMED"};
const dirt:WeeklyStory={...official,id:"rumour:1",desk:"DIRT",certainty:"SPECULATION",title:"Rival Wrestling future uncertain",promotionId:"b",promotionName:"Rival Wrestling"};
const copy={headline:"Why Crown Wrestling should rethink its approach",commentary:"I think Crown Wrestling should give the audience a better reason to care.",fans:["I hope Crown Wrestling makes the next broadcast worth watching.","Crown Wrestling should worry less about hype and more about good wrestling.","That broadcast was worth watching for the opener alone."]};
test("weekly brief includes public anchors and coherent fan replies with stable identities",()=>{
 const anchors=weeklyEditorialAnchors([official,dirt]);
 assert.equal(anchors.length,1);
 assert.doesNotMatch(weeklyEditorialMessages(anchors)[1]!.content,/SPECULATION/);
 const saved=validateWeeklyEditorial(anchors,{s0:copy});
 assert.deepEqual(saved[official.id],{...copy,fanCast:"ROTATING"});
 const thread=weeklyHotTagThread(official,saved[official.id]);
 assert.equal(thread.length,3);assert.equal(thread[2]!.replyTo,thread[0]!.handle);
 assert.equal(thread[0]!.text,copy.fans[0]);
 assert.deepEqual(weeklyHotTagThread(official,saved[official.id]),thread);
});
test("invalid fan lead falls back without losing a valid independent opinion",()=>{
 const anchors=weeklyEditorialAnchors([official]);
 for(const first of ["Crown Wrestling signed a new star yesterday, I think.","Crown Wrestling should aim for 999 viewers.","I think this is brilliant for everyone."]){
  const saved=validateWeeklyEditorial(anchors,{s0:{...copy,fans:[first,...copy.fans.slice(1)]}});
  assert.equal(saved[official.id]?.fans?.[0],null);assert.equal(saved[official.id]?.fans?.[1],copy.fans[1]);assert.equal(saved[official.id]?.fans?.[2],null);
  assert.notEqual(weeklyHotTagThread(official,saved[official.id])[0]!.text,first);
 }
 assert.deepEqual(validateWeeklyEditorial(anchors,{wrong:copy}),{});
 assert.deepEqual(validateWeeklyEditorial(anchors,{s0:{fans:[...copy.fans.slice(0,2)]}})[official.id]?.fans,[...copy.fans.slice(0,2),null]);
});

test("ratings anchor uses only certified finite supplied episodes and prefers human broadcasts",()=>{
 const story=weeklyRatingsStory(1,31,[
  {promotionId:"ai",promotionName:"Titan Wrestling",rating:8.1,humanManaged:false},
  {promotionId:"a",promotionName:"Crown Wrestling",rating:0.4,humanManaged:true},
  {promotionId:"invalid",promotionName:"Unknown",rating:NaN,humanManaged:false}])!;
 assert.equal(story.promotionId,"a");assert.match(story.summary,/0\.40/);assert.match(story.summary,/8\.10/);
 assert.doesNotMatch(story.summary,/Unknown/);assert.match(story.summary,/not necessarily/);
 assert.deepEqual(readWeeklyRatingsStory(story,1,31),story);assert.equal(readWeeklyRatingsStory(story,1,30),null);
});
test("wrestler voice is attached only to the verified public award identity",()=>{
 const story:WeeklyStory={...official,id:"match:show:slot",sourceKind:"MATCH"};
 const anchors=weeklyEditorialAnchors([story],[{year:1,week:30,kind:"MATCH",promotionId:"a",showId:"show",slotId:"slot",personIds:["w"],peopleNames:["Rex"]}]);
 assert.equal(anchors[0]?.wrestler?.personId,"w");
 const saved=validateWeeklyEditorial(anchors,{s0:{wrestler:"I think the people who watched deserve more like that."}});
 assert.equal(saved[story.id]?.wrestler?.personId,"w");
 assert.deepEqual(validateWeeklyEditorial(anchors,{s0:{wrestler:"I pinned him and I guarantee my next match."}}),{});
 assert.deepEqual(validateWeeklyEditorial(weeklyEditorialAnchors([dirt]),{s0:{wrestler:"I think the fans deserve more than that."}}),{});
});

test("one previous public source per promotion, no duplicate threads across stories",()=>{
 const second={...official,id:"event:other",title:"Crown Wrestling tournament outlook"};
 const anchors=weeklyEditorialAnchors([official,second],[],[
  {year:1,week:29,promotionId:"a",title:"Public prior tournament headline"},
  {year:1,week:31,promotionId:"a",title:"Private future tournament plans"}]);
 assert.match(weeklyEditorialMessages(anchors)[1]!.content,/Public prior tournament headline/);
 assert.doesNotMatch(weeklyEditorialMessages(anchors)[1]!.content,/Private future tournament plans/);
 assert.equal(Object.keys(validateWeeklyEditorial(anchors,{s0:copy,s1:copy})).length,1);
});

test("W31 public story accepts surname, CWA acronym, natural opinions and independent replies from the explicit response envelope",()=>{
 const joe:WeeklyStory={id:"angle:ascension:assault",year:1,week:31,desk:"OFFICIAL",certainty:"CONFIRMED",promotionId:"cwa",promotionName:"Chaotic Wrestling Alliance",title:"Samoa Joe makes a statement at Ascension",summary:"The post match assault happened on Chaotic Wrestling Alliance's Ascension, with Matt Riddle also involved.",sourceKind:"ANGLE",humanManaged:true};
 const anchors=weeklyEditorialAnchors([joe]);
 const result=validateWeeklyEditorialDetailed(anchors,{stories:[{key:"s0",headline:"Joe brings the heat",commentary:"Riddle and Joe are the reason to watch CWA right now.",fans:["Joe is an absolute menace.","Riddle needs to get his own back.","Calling Joe a menace is fair, but Riddle looks ready for a fight."]}]});
 assert.equal(result.copy[joe.id]?.fans?.[0],"Joe is an absolute menace.");
 assert.equal(result.copy[joe.id]?.fans?.[1],"Riddle needs to get his own back.");
 assert.equal(result.copy[joe.id]?.fans?.[2],"Calling Joe a menace is fair, but Riddle looks ready for a fight.");
 const rejected=validateWeeklyEditorialDetailed(anchors,{stories:[{key:"s0",fans:["Joe signed a new contract yesterday.","Riddle needs to get his own back.","Calling Joe a menace is fair, but Riddle looks ready for a fight."]}]});
 assert.equal(rejected.issues.UNVERIFIED_CLAIM,1);assert.equal(rejected.issues.PARENT_REJECTED,1);
 assert.equal(rejected.copy[joe.id]?.fans?.[1],"Riddle needs to get his own back.");
 assert.equal(weeklyShowMomentSlot(joe,"ascension",["assault"]),"assault");
 assert.equal(weeklyShowMomentSlot(joe,"another",["assault"]),null);
 assert.equal(weeklyShowMomentSlot({...joe,desk:"DIRT"},"ascension",["assault"]),null);
});
test("an ordinary match and a rumour do not take up a second feature",()=>{
 const a={...official,id:"angle:a:slot",sourceKind:"ANGLE",humanManaged:true};
 const b={...a,id:"match:b:slot",sourceKind:"MATCH",promotionId:"b",promotionName:"Rival Wrestling"};
 const rating={...official,id:"broadcast:ratings:weekly"};
 const anchors=weeklyEditorialAnchors([rating,dirt,a,b]);
 assert.deepEqual(anchors.map(x=>x.story.id),[a.id]);
});

test("strict weekly response requires every anchor, with distinct fan fields and no unknown keys",()=>{
 const a={...official,id:"angle:a:slot",sourceKind:"ANGLE",humanManaged:true};
 const b={...a,id:"match:b:slot",promotionId:"b",promotionName:"Rival Wrestling"};
 const rating={...official,id:"broadcast:ratings:weekly"};
 const anchors=weeklyEditorialAnchors([rating,dirt,a,b]);
 const response=weeklyEditorialResponseFormat(anchors);
 assert.equal(response.json_schema.strict,true);
 const schema=response.json_schema.schema;
 assert.deepEqual(schema.required,["s0","s1"]);
 assert.equal(schema.additionalProperties,false);
 for(const [key,field] of Object.entries(schema.properties)){
  assert.equal(field.additionalProperties,false);
  assert.deepEqual(field.required,["headline","commentary","fan1","fan2","reply","wrestler",...(key==="s0"?["fan3","fan4"]:[])]);
 }
 const result=validateWeeklyEditorialDetailed(weeklyEditorialAnchors([official]),{s0:{
  headline:copy.headline,commentary:copy.commentary,fan1:copy.fans[0],fan2:copy.fans[1],reply:copy.fans[2],wrestler:null
 }});
 assert.deepEqual(result.copy[official.id],{...copy,fanCast:"ROTATING"});
});
test("weekly ratings snapshot cannot establish promotion growth",()=>{
 const story=weeklyRatingsStory(1,32,[{promotionId:"a",promotionName:"Crown Wrestling",rating:0.8,humanManaged:true}])!;
 const result=validateWeeklyEditorialDetailed(weeklyEditorialAnchors([story]),{s0:{fan1:"Crown Wrestling is growing fast.",fan2:"Crown Wrestling has a respectable audience.",reply:"Nah, not for me.",headline:"Crown Wrestling on television",commentary:"Crown Wrestling has a respectable audience this week.",wrestler:null}});
 assert.equal(result.issues.UNVERIFIED_RATINGS_TREND,1);
 assert.equal(result.copy[story.id]?.fans?.[0],null);
 assert.equal(result.copy[story.id]?.fans?.[1],"Crown Wrestling has a respectable audience.");
});

test("two full-sized weekly editorial sources fit the shared dispatch reservation",()=>{
 const sources=Array.from({length:3},(_,i)=>({...official,id:"title:"+i,sourceKind:"TITLE",humanManaged:true,promotionId:"p"+i,title:"x".repeat(200),summary:"x".repeat(500),promotionName:"p".repeat(110)}));
 const anchors=weeklyEditorialAnchors([...sources,{...dirt,id:"wild:show",title:"y".repeat(200),summary:"y".repeat(500)}]);
 const body={model:"openai/gpt-oss-20b",temperature:0.7,reasoning_effort:"low",max_completion_tokens:2600,
  response_format:weeklyEditorialResponseFormat(anchors),messages:weeklyEditorialMessages(anchors)};
 assert.equal(anchors.length,2);
 assert.ok(estimatedGroqTokens(JSON.stringify(body),2600)<=7000);
});

test("persona labels and false TV rivalry framing do not leak into the weekly edition",()=>{
 const story=weeklyRatingsStory(1,33,[{promotionId:"cwa",promotionName:"Chaotic Wrestling Alliance",rating:.1,humanManaged:true},{promotionId:"wwe",promotionName:"WWE",rating:3.5,humanManaged:false}])!;
 const result=validateWeeklyEditorialDetailed(weeklyEditorialAnchors([story]),{s0:{
  headline:"WWE outpaces CHA",commentary:"CWA has a smaller television audience this week.",
  fan1:"Passionate promotion loyalist: CWA deserves more viewers.",fan2:"CWA needs time to build a following.",reply:"Fair enough, give it time.",wrestler:null}});
 assert.equal(result.copy[story.id]?.headline,undefined);
 assert.equal(result.copy[story.id]?.commentary,"CWA has a smaller television audience this week.");
 assert.equal(result.copy[story.id]?.fans?.[0],"CWA deserves more viewers.");
 assert.equal(result.issues.UNVERIFIED_RATINGS_TREND,1);
});

test("routine signing digests do not consume the weekly editorial budget",()=>{
 const stories=Array.from({length:18},(_,i)=>({...official,id:"signing:"+i,title:"Talent "+i+" signs with Crown Wrestling",humanManaged:i>=14}));
 const anchors=weeklyEditorialAnchors(stories);
 assert.equal(anchors.length,1);
});
test("accepted Groq comments do not get padded with unrelated template replies",()=>{
 const s={...official,id:"match:show:slot"};
 const posts=weeklyHotTagThread(s,{fans:[null,"Crown Wrestling needs better stories.",null]});
 assert.equal(posts.length,1);
 assert.equal(posts[0]?.text,"Crown Wrestling needs better stories.");
});

test("title-win discussion reaches the exact match on the correct completed show",()=>{
 const s={...official,id:"title:extreme:main",sourceKind:"TITLE"};
 assert.equal(weeklyShowMomentSlot(s,"extreme",["main"]),"main");
 assert.equal(weeklyShowMomentSlot(s,"ascension",["main"]),null);
 assert.equal(weeklyShowMomentSlot({...s,desk:"DIRT"},"extreme",["main"]),null);
});

 test("championship leads, with a worthwhile rumour before the TV angle",()=>{
 const title={...official,id:"title:ppv:m1",sourceKind:"TITLE",humanManaged:true};
 const other={...official,id:"angle:tv:a1",sourceKind:"ANGLE",promotionId:"b",promotionName:"Rival Wrestling",humanManaged:true};
 const wild={...dirt,id:"wild:tv"};
 const routine={...official,id:"signing:routine"};
 const anchors=weeklyEditorialAnchors([routine,dirt,wild,other,title]);
 assert.deepEqual(anchors.map(a=>a.story.id),[title.id,wild.id]);
 });
 test("recent fan copy is rejected without discarding fresh opinions",()=>{
 const anchors=weeklyEditorialAnchors([official],[],[],[copy.fans[0]!]);
 assert.match(weeklyEditorialMessages(anchors)[1]!.content,/avoidRecentFanCopy/);
 const result=validateWeeklyEditorialDetailed(anchors,{s0:copy});
 assert.equal(result.copy[official.id]?.fans?.[0],null);
 assert.equal(result.copy[official.id]?.fans?.[1],copy.fans[1]);
 assert.equal(result.copy[official.id]?.fans?.[2],null);
 });

 test("five lead reactions use stable identities and a real reply, without extra provider requests",()=>{
 const anchors=weeklyEditorialAnchors([official]);
 const saved=validateWeeklyEditorial(anchors,{s0:{...copy,fans:[...copy.fans,"Crown Wrestling has to give the fans a reason to tune in.","I reckon Crown Wrestling should put wrestling before the hype."]}});
 const posts=weeklyHotTagThread(official,saved[official.id]);
 assert.equal(posts.length,5);assert.equal(new Set(posts.map(p=>p.handle)).size,5);
 assert.equal(posts[2]?.replyTo,posts[0]?.handle);
 assert.deepEqual(posts,weeklyHotTagThread(official,saved[official.id]));
 });

test("fallback threads keep distinct reactions across an edition without discarding real AI copy",()=>{
 const seen=new Set<string>();
 for(let i=0;i<3;i++){
  const posts=weeklyHotTagThread({...official,id:"angle:"+i,title:"A wrestling angle",sourceKind:"ANGLE"},undefined,seen);
  assert.ok(posts.length>=3&&posts.length<=6);
  for(const post of posts){const key=post.text.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();assert.ok(!seen.has(key));seen.add(key);}
 }
 assert.equal(weeklyHotTagThread(official,{fans:[null,"Crown Wrestling needs better stories.",null]},seen).length,1);
});

test("a same-show recap, human controls and unconfirmed stories cannot change the public lead",()=>{
 const belt={...official,id:"title:ppv:main",title:"Alice captures the World Crown",showId:"ppv",sourceKind:"TITLE",promotionId:"ai"};
 const recap={...belt,id:"event:ppv",sourceKind:"EVENT"};
 const tv={...belt,id:"angle:tv:turn",showId:"tv",sourceKind:"ANGLE"};
 const hidden={...belt,id:"title:other:main",certainty:"SPECULATION" as const};
 assert.deepEqual(weeklyEditorialAnchors([official,recap,tv,hidden,belt]).map(a=>a.story.id),[belt.id,tv.id]);
 assert.deepEqual(weeklyEditorialAnchors([dirt]),[]);
});

test("unrelated replies fail without discarding either independent fan",()=>{
 const result=validateWeeklyEditorialDetailed(weeklyEditorialAnchors([official]),{s0:{
  ...copy,fans:[copy.fans[0],copy.fans[1],"Nah mate, let them cook."]
 }});
 assert.deepEqual(result.copy[official.id]?.fans,[copy.fans[0],copy.fans[1],null]);
 assert.equal(result.fields["reply.REPLY_CONTEXT"],1);
});

test("an actual concealed finish has more editorial weight than the general event recap",()=>{
 const bout={...official,id:"match:ppv:main",showId:"ppv",sourceKind:"MATCH",title:"A foreign object decides Alice Reed vs Bob Ward"};
 const recap={...official,id:"event:ppv",showId:"ppv",sourceKind:"EVENT"};
 assert.deepEqual(weeklyEditorialAnchors([recap,bout]).map(a=>a.story.id),[bout.id]);
});

test("public headliner signing and exceptional performance outrank a vacant secondary title",()=>{
 const routine={...official,id:"title:tv:main",title:"Alice captures the Local Cup",summary:"The title was vacant heading into the contest.",sourceKind:"TITLE"};
 const match={...official,id:"match:ppv:main",title:"A featured bout",summary:"The pair put on a 4.75-star match."};
 const signing={...official,id:"signing:star",summary:"An established headliner joins the roster."};
 assert.equal(weeklyEditorialAnchors([routine,match])[0]?.story.id,match.id);
 assert.equal(weeklyEditorialAnchors([routine,match,signing])[0]?.story.id,signing.id);
});

test("a rejected parent leaves no fallback reply and accepted voices use the dispatched cast",()=>{
 const anchors=weeklyEditorialAnchors([official]);
 const cast=hotTagNewsCast(official,5);
 const sent=JSON.parse(weeklyEditorialMessages(anchors)[1]!.content)[0];
 assert.deepEqual(sent.voices,cast.map(x=>hotTagFanTemperament(x.handle)));
 const partial=validateWeeklyEditorial(anchors,{s0:{...copy,fans:["Invented winner signed last night.",copy.fans[1],copy.fans[2]]}});
 const visible=weeklyHotTagThread(official,partial[official.id]);
 assert.deepEqual(visible.map(x=>[x.handle,x.replyTo]),[[cast[1]!.handle,undefined]]);
 assert.equal(weeklyHotTagThread(official,copy)[0]?.handle,hotTagNewsCast(official,3,true)[0]?.handle);
});

import {weeklyStoryPriority,weeklyHeadlinePriority} from "../src/domain/weekly-world-editorial.js";
import {publishedPostShowPeriod,readPostShowUpdatesRevealed,writePostShowUpdatesRevealed} from "../src/ui/ringside-progress.js";

test("MPR5 editorial ranking elevates Legend arrivals, 5-star classics and career breakthroughs ahead of routine strong matches",()=>{
 const strongMatch:WeeklyStory={...official,id:"match:s1:m1",showId:"s1",sourceKind:"MATCH",
  title:"Alpha vs Beta steals the show",summary:"The pair delivered a 4.75-star match."};
 const secondMatch:WeeklyStory={...official,id:"match:s2:m2",showId:"s2",promotionId:"b",promotionName:"Rival Wrestling",
  sourceKind:"MATCH",title:"Gamma vs Delta impresses",summary:"The pair delivered a 4.50-star match."};
 const fiveStar:WeeklyStory={...official,id:"match:s3:m3",showId:"s3",promotionId:"c",promotionName:"Third Pro",
  sourceKind:"MATCH",title:"Classic main event",summary:"An unforgettable 5.00-star match."};
 const breakthrough:WeeklyStory={...official,id:"breakthrough:w-walker",showId:"s4",promotionId:"d",promotionName:"Metro Pro",
  sourceKind:"EVENT",title:"Hank Walker breaks through at Metro Night",summary:"A certified career breakthrough after sustained crowd momentum."};
 const worldTitle:WeeklyStory={...official,id:"title:s5:m5",showId:"s5",promotionId:"e",promotionName:"Crown Pro",
  sourceKind:"TITLE",title:"Aria wins the World Championship",summary:"Aria captured the World Championship."};
 const legendStory:WeeklyStory={...official,id:"legend:dean-malenko",showId:"",promotionId:"",promotionName:"PPW World",
  sourceKind:"EVENT",title:"Dean Malenko enters the wrestling World",summary:"A genuine World Legend discovery."};

 assert.ok(weeklyStoryPriority(worldTitle)>weeklyStoryPriority(legendStory));
 assert.ok(weeklyStoryPriority(legendStory)>weeklyStoryPriority(fiveStar));
 assert.ok(weeklyStoryPriority(fiveStar)>weeklyStoryPriority(breakthrough));
 assert.ok(weeklyStoryPriority(breakthrough)>weeklyStoryPriority(strongMatch));
 assert.ok(weeklyStoryPriority(strongMatch)>weeklyStoryPriority(secondMatch));

 assert.equal(weeklyHeadlinePriority({kind:"LEGEND_ARRIVED"}),99);
 assert.equal(weeklyHeadlinePriority({kind:"CAREER_BREAKTHROUGH"}),97);
 assert.ok(weeklyHeadlinePriority({kind:"LEGEND_ARRIVED"})>
  weeklyStoryPriority(strongMatch));
 assert.ok(weeklyHeadlinePriority({kind:"CAREER_BREAKTHROUGH"})>
  weeklyStoryPriority(strongMatch));

 assert.deepEqual(
  weeklyEditorialAnchors([strongMatch,secondMatch,breakthrough]).map(a=>a.story.id),
  [breakthrough.id,strongMatch.id],
 );
 assert.deepEqual(
  weeklyEditorialAnchors([secondMatch,strongMatch]).map(a=>a.story.id),
  [strongMatch.id,secondMatch.id],
 );
 const quietAngle:WeeklyStory={...official,id:"angle:s9:a1",showId:"s9",sourceKind:"ANGLE",
  title:"A heated challenge",summary:"Rivals traded words in the centre of the ring."};
 assert.deepEqual(weeklyEditorialAnchors([quietAngle]).map(a=>a.story.id),[quietAngle.id]);
});

test("MPR5 scoped post-show updates disclosure isolates world, player and published week and degrades safely without storage",()=>{
 const map=new Map<string,string>();
 const prevStorage=(globalThis as {localStorage?:Storage}).localStorage;
 Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{
  getItem:(k:string)=>map.get(k)??null,
  setItem:(k:string,v:string)=>{map.set(k,v);},
  removeItem:(k:string)=>{map.delete(k);},
 }});
 try{
  const w1p1={worldId:"world-1",playerId:"player-a"};
  const w1p2={worldId:"world-1",playerId:"player-b"};
  const w2p1={worldId:"world-2",playerId:"player-a"};
  const week4=publishedPostShowPeriod({
   world:{year:1,week:4},
   promotion:{latestShow:{year:1,week:3},attention:{titleNews:[{year:1,week:3}]}},
  });
  assert.deepEqual(week4,{publishedYear:1,publishedWeek:3,worldYear:1,worldWeek:4});
  assert.equal(readPostShowUpdatesRevealed(w1p1,week4),false);
  writePostShowUpdatesRevealed(w1p1,week4,true);
  assert.equal(readPostShowUpdatesRevealed(w1p1,week4),true);
  assert.equal(readPostShowUpdatesRevealed(w1p2,week4),false,"Different manager stays sealed");
  assert.equal(readPostShowUpdatesRevealed(w2p1,week4),false,"Different world stays sealed");

  const nextWeek=publishedPostShowPeriod({
   world:{year:1,week:5},
   promotion:{latestShow:{year:1,week:4},attention:{titleNews:[{year:1,week:4}]}},
  });
  assert.equal(readPostShowUpdatesRevealed(w1p1,nextWeek),false,"Next published week stays sealed");

  const futureUnpublished=publishedPostShowPeriod({
   world:{year:1,week:4},
   promotion:{attention:{titleNews:[{year:1,week:5}]}},
  });
  assert.equal(futureUnpublished,null,"Future/unpublished items cannot derive a revealable scope");
  assert.equal(readPostShowUpdatesRevealed(w1p1,futureUnpublished),false);

  Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{
   getItem:()=>{throw new Error("Storage blocked");},
   setItem:()=>{throw new Error("Storage blocked");},
   removeItem:()=>{throw new Error("Storage blocked");},
  }});
  const restrictedPeriod=publishedPostShowPeriod({
   world:{year:1,week:6},
   promotion:{attention:{injuryNews:[{year:1,week:5}]}},
  });
  assert.equal(readPostShowUpdatesRevealed(w1p1,restrictedPeriod),false);
  writePostShowUpdatesRevealed(w1p1,restrictedPeriod,true);
  assert.equal(readPostShowUpdatesRevealed(w1p1,restrictedPeriod),true);
  writePostShowUpdatesRevealed(w1p1,restrictedPeriod,false);
  assert.equal(readPostShowUpdatesRevealed(w1p1,restrictedPeriod),false);
 }finally{
  if(prevStorage===undefined)delete (globalThis as {localStorage?:Storage}).localStorage;
  else Object.defineProperty(globalThis,"localStorage",{configurable:true,value:prevStorage});
 }
});


test("public edition ignores private-only inputs and rejects false capacity, teams and speaker IDs",()=>{
 const story:WeeklyStory={...official,id:"match:public:main",sourceKind:"MATCH",
  title:"Reed stands out for Crown Wrestling",
  summary:"Hana Reed beat Eva Vale in front of 18,200 people. The crowd gave the finish a roar."};
 const award={year:1,week:30,kind:"MATCH" as const,promotionId:"a",showId:"public",
  slotId:"main",personIds:["reed"],peopleNames:["Hana Reed"]};
 const canary={...story,id:"private:hidden",title:"PRIVATE CONTRACT CANARY",certainty:"SPECULATION" as const};
 const publicAnchors=weeklyEditorialAnchors([story],[award]);
 const mixed=weeklyEditorialAnchors([story,canary],[award],[
  {year:1,week:31,promotionId:"a",title:"PRIVATE FUTURE REED PLANS"}]);
 assert.deepEqual(weeklyEditorialMessages(mixed),weeklyEditorialMessages(publicAnchors));
 assert.deepEqual(weeklyEditorialAnchors([canary]),[]);
 const candidate={s0:{headline:"Crown Wrestling fills its 18,200 capacity",
  commentary:"Crown Wrestling made Hana Reed's result feel like something worth talking about.",
  fan1:"Crown Wrestling had 18 fans in the building.",
  fan2:"Hana Reed and Eva Vale formed a tag team yesterday.",
  wrestler:{personId:"vale",text:"I think wrestling like this gives people a reason to care."}}};
 const {copy,issues}=validateWeeklyEditorialDetailed(publicAnchors,candidate);
 assert.equal(Object.keys(copy[story.id]??{}).join(","),"commentary");
 assert.equal(issues.NUMBER,1);
 assert.equal(issues.UNVERIFIED_CLAIM,2);
});


test("Hot Tag accepts informal fan opinions and requests, not invented next events",()=>{
 const anchors=weeklyEditorialAnchors([official]);
 const accepted=validateWeeklyEditorialDetailed(anchors,{s0:{fan1:"Crown Wrestling won't win me back without better stories.",fan2:"I'd love a rematch on Crown Wrestling.",fan3:"Crown Wrestling won me over with that presentation.",fan4:"Give us a rematch, Crown Wrestling."}});
 assert.equal(accepted.copy[official.id]?.fans?.[0],"Crown Wrestling won't win me back without better stories.");
 assert.equal(accepted.copy[official.id]?.fans?.[1],"I'd love a rematch on Crown Wrestling.");
 assert.equal(accepted.copy[official.id]?.fans?.[3],"Crown Wrestling won me over with that presentation.");
 assert.equal(accepted.copy[official.id]?.fans?.[4],"Give us a rematch, Crown Wrestling.");
 const rejected=validateWeeklyEditorialDetailed(anchors,{s0:{fan1:"Crown Wrestling booked a rematch yesterday.",fan2:"Crown Wrestling won the championship last night."}});
 assert.equal(rejected.copy[official.id],undefined);
});

test("Terra preserves contextual opinions and isolates unsupported assertions through cache rendering",()=>{
 const story:WeeklyStory={...official,id:"match:arena:opener",sourceKind:"MATCH",
  title:"Hana Reed defeats Eva Vale at Arena Hour",
  summary:"Hana Reed pinned Eva Vale in 16 minutes at Arena Hour. They delivered a 4.75-star match before a crowd of 1,200."};
 const anchors=weeklyEditorialAnchors([story],[],[],[],true);
 const [parent]=hotTagNewsCast(story,5);
 const result=validateWeeklyEditorialDetailed(anchors,{s0:{
  headline:'Sixteen minutes of "don’t blink"',
  commentary:"Hana Reed pinned Eva Vale at Arena Hour. I'd call the pace the whole story.",
  fan1:"Reed signed a new deal with Frontier Pro.",
  fan2:parent!.handle+" was right about the pace.",
  reply:"Give them a rematch, please.",
  fan3:"Robbed.",
  fan4:"Unrelated: my car needs a new gearbox."
 }},true);
 const saved=result.copy[story.id]!;
 assert.equal(saved.headline,'Sixteen minutes of "don’t blink"');
 assert.equal(saved.commentary,"Hana Reed pinned Eva Vale at Arena Hour. I'd call the pace the whole story.");
 assert.equal(result.fields["fan1.UNVERIFIED_CLAIM"],1);
 assert.equal(result.fields["fan4.OFF_TOPIC"],1);
 const thread=weeklyHotTagThread(story,JSON.parse(JSON.stringify(saved)));
 assert.equal(thread.length,5);
 assert.ok(thread.some(post=>post.text==="Give them a rematch, please."&&!post.replyTo));
 assert.ok(thread.some(post=>post.text==="Robbed."));
 assert.ok(thread.some(post=>post.text==="You were right about the pace."));
 for(const bad of [
  "Eva Vale won the match.", "Hana Reed won by submission.",
  "Arena Hour had 1,200 seats.", "Vale suffered a concussion.",
  "Word backstage is Eva Vale signed the secret contract.",
  "The match was booked for next week.", "An anonymous insider says it was fixed."
 ]){
  const checked=validateWeeklyEditorialDetailed(anchors,{s0:{headline:"A loud room",fan1:bad,fan2:"Loved it."}},true);
  assert.equal(checked.copy[story.id]?.fans?.[0],null,bad);
  assert.equal(checked.copy[story.id]?.fans?.[1],"Loved it.",bad);
 }
});

test("Terra diversifies official coverage and reserves the fifth anchor for a playful public premise",()=>{
 const story=(id:string,promotionId:string,summary:string):WeeklyStory=>({...official,id,promotionId,summary});
 const shots=[
  story("programme:official:routine","a","Their match on television ended without a clean decision."),
  story("match:show1:main","b","Reed vs Vale put on a 4.75-star match."),
  story("match:show2:main","c","Greene vs West put on a 4.50-star match."),
  story("match:show3:main","d","Ives vs Lowe put on a 4.50-star match."),
  story("angle:show1:turn","b","Reed turned on Vale."),
  story("angle:show4:turn","e","Wells turned on Brooks."),
  {...dirt,id:"wild:show4",title:"Could Wells wear an arrow on a shirt?"}
 ];
 assert.deepEqual(weeklyEditorialAnchors(shots,[],[],[],true).map(a=>a.story.id),
  ["match:show1:main","match:show2:main","match:show3:main","angle:show4:turn","wild:show4"]);
});


test("an ordinary network warning remains a brief under an ongoing signed agreement",()=>{
 const warning={...official,id:"broadcast:network:BROADCAST_TV:warning:event",
  title:"The network demands better television",summary:"The signed agreement continues."};
 const match={...official,id:"match:ace:main",summary:"The two wrestlers delivered a 4.50-star match."};
 assert.equal(weeklyStoryPriority(warning),72);
 assert.equal(weeklyEditorialAnchors([warning,match],[],[],[],true)[0]?.story.id,match.id);
 for(const milestone of ["final-warning","recovery"]){
  const major={...warning,id:"broadcast:network:BROADCAST_TV:"+milestone+":event"};
  assert.equal(weeklyStoryPriority(major),93);
  assert.equal(weeklyEditorialAnchors([major,match],[],[],[],true)[0]?.story.id,major.id);
 }
});

test("expanded edition replaces a third routine match story with a certified alternate topic",()=>{
 const lead:WeeklyStory={...official,id:"programme:official:final",promotionId:"a",summary:"The rivalry reached its final chapter."};
 const bouts=["b","c","d"].map(id=>({...official,id:"match:"+id+":main",promotionId:id,showId:id,summary:"The two wrestlers delivered a 4.75-star match."}));
 const angle:WeeklyStory={...official,id:"angle:e:main",promotionId:"e",showId:"e",sourceKind:"ANGLE",title:"A public confrontation",summary:"The rivals traded words."};
 const keys=weeklyEditorialAnchors([lead,...bouts,angle],[],[],[],true).map(a=>a.story.id);
 assert.ok(keys.includes(lead.id));assert.ok(keys.includes(angle.id));assert.equal(keys.filter(id=>id.startsWith("match:")).length,2);
});
test("Year one rejects unsupported year-old editorial history independently of the headline",()=>{
 const saved=validateWeeklyEditorial(weeklyEditorialAnchors([official]),{s0:{...copy,
  commentary:"A year after Crown Wrestling, I think the audience deserves better."}});
 assert.equal(saved[official.id]?.headline,copy.headline);
 assert.equal(saved[official.id]?.commentary,undefined);
});
