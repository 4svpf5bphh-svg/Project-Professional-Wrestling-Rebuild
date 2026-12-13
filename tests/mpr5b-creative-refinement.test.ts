import {test} from "node:test";
import assert from "node:assert/strict";
import {inspectRingsideFixture,evaluateRingsideFixtureDraft} from "../src/db/ringside-commentary.js";
import {validateRingsideCopy} from "../src/domain/ringside-editorial.js";
import {DEFAULT_RINGSIDE_SETTINGS} from "../src/domain/ringside-settings.js";
import {validateWeeklyEditorialDetailed,validateWeeklyStoryCopy,type WeeklyStory} from "../src/domain/weekly-world-editorial.js";
import {wrestlerDialogueValidationContext,validateWrestlerEditorialTextDetailed,validateWrestlerCorrespondenceBatch} from "../src/domain/wrestler-editorial-voice.js";
import {syntheticResearchFullCard,syntheticRoutineDialogueSurface,syntheticStaffSurface,syntheticPublicMediaSurfaces} from "../scripts/mpr5b-synthetic-fixtures.js";

test("Sol Results runs the full reconstructed card through its prompt and production finalizer",()=>{
 const {show,draft}=syntheticResearchFullCard();
 const request=inspectRingsideFixture(show,DEFAULT_RINGSIDE_SETTINGS,"SOL");
 assert.ok("wireRequest" in request);
 const body=request.wireRequest;
 assert.ok(body&&"max_completion_tokens" in body);
 const max=body.max_completion_tokens;
 assert.ok(typeof max==="number");
 const reserved=Buffer.byteLength(JSON.stringify(body))+5000+max;
 assert.ok(reserved<200_000);
 const slot=(key:string)=>request.facts.slots.find((item:{key:string})=>item.key===key);
 assert.equal(slot("card_2").fallout.minutes,16);
 assert.equal(slot("card_3").match.rules,"TAG");
 assert.equal(slot("card_5").wrestlers[0].signatures[0],"Snap Dragon Suplex");
 assert.doesNotMatch(JSON.stringify(body),/PRIVATE-CANARY/);
 validateRingsideCopy({...draft,slots:Object.values(draft.slots).map((slot,i)=>({...slot,slotId:show.entries[i]!.slotId}))},
  show,{styleWarningOnly:true,certifiedActionOnly:true,creative:true});
 const evaluated=evaluateRingsideFixtureDraft(show,"SOL",JSON.stringify(draft));
 assert.equal(evaluated.rawAccepted,true);
 assert.deepEqual(evaluated.review?.slots.map(s=>[s.headline,s.recap]),Object.values(draft.slots).map(s=>[s.headline,s.recap]));
 assert.equal(evaluateRingsideFixtureDraft(show,"TERRA",JSON.stringify(draft)).rawAccepted,false);
});

test("Sol separates legal connective action from new decisive spots, format violations and leaked or unaired events",()=>{
 const {show,draft}=syntheticResearchFullCard();
 const original=draft.slots.card_5!.recap;
 const check=(index:number,body:string,valid=false)=>{
  const changed=structuredClone(draft);
  changed.slots["card_"+index]!.recap=body;
  const result=evaluateRingsideFixtureDraft(show,"SOL",JSON.stringify(changed));
  assert.equal(result.rawAccepted,valid,body);
  if(!valid){
   assert.ok(result.review,body);
   assert.equal(result.diagnostics?.slots[index]?.source,"CLEANED",body);
   assert.equal(result.review.slots[index]?.headline,draft.slots["card_"+index]?.headline,body);
   assert.notEqual(result.review.slots[index]?.recap,body);
   const code=result.diagnostics?.fields?.[4+2*index]??"";
   if(index===5&&body.startsWith(original)){
    assert.match(code,/^[bdfimprs]$/);
    assert.equal(result.review.slots[index]?.recap,original);
   }else assert.match(code,/^[BDFIMPRS]$/);
   assert.equal(result.review.slots[(index+1)%6]?.recap,draft.slots["card_"+((index+1)%6)]?.recap);
  }
 };
 check(5,"Omega landed a Snap Dragon Suplex early. "+original,true);
 check(5,"MJF hit the Snap Dragon Suplex early. "+original);
 check(5,original+" Omega hit a Snap Dragon Suplex for the finish.");
 check(5,original+" MJF beat Omega.");
 check(5,original+" MJF won the match.");
 check(5,original+" MJF secured the victory.");
 check(5,original+" MJF won over the crowd.",true);
 check(5,"Omega kicked out of MJF's One Winged Angel at two. Then MJF pinned Omega.");
 check(5,"MJF escaped Omega's One Winged Angel at two. Control changed hands as the match opened up. Omega then took a pin.");
 check(5,"MJF kicked out again at two. "+original,true);
 check(5,"Omega made a hot tag to his partner. "+original);
 check(5,original+" Omega swung a chair.");
 check(5,original+" MJF was taken to hospital.");
 check(5,original+" Omega won the world title.");
 check(3,"The Gunns controlled the pace. Harwood pinned Austin Gunn to win it for FTR.");
 check(1,"Gunther interrupted the Undertaker and grabbed his arm.");
 check(1,"The Undertaker described the private plans for next week.");
 check(1,"The Undertaker told the crowd, “I have already signed for the title match.”");
});

test("creative correspondence grounds results by opponent and preserves preferences and conditional safety",()=>{
 const [item]=syntheticRoutineDialogueSurface().items;
 const check=(text:string)=>validateWrestlerEditorialTextDetailed(text,wrestlerDialogueValidationContext({
  ...item!,mode:"REPLY",status:"ANSWERED",
  interveningEvents:[{kind:"MATCH",showName:"CWA Weekly",opponents:["MJF"],result:"WON"},
   {kind:"MATCH",showName:"CWA Weekly",opponents:["The Miz"],result:"LOST"}]}));
 for(const text of ["I'd rather earn a title shot.", "I won't forget you heard me out.",
  "I beat MJF at CWA Weekly. Give me something to build on.",
  "Until I'm cleared, I'd rather talk this through.","If you promised me a match, I'd want it in writing."])
  assert.equal(check(text).text,text);
 for(const [text,reason] of [
  ["I beat The Miz last week.","INVENTED_OUTCOME"],
  ["I pinned MJF for three.","INVENTED_OUTCOME"],
  ["You gave me your word on a title match.","INVENTED_PROMISE"],
  ["I already signed the deal.","INVENTED_CONTRACT"],
  ["I'm booked against MJF next week.","INVENTED_BOOKING"],
  ["Medical gave me the green light.","INVENTED_MEDICAL"],
  ["I want a match against Roman Reigns.","UNVERIFIED_NAME"]
 ])assert.equal(check(text!).reason,reason,text);
});

test("Sol Staff preserves distinct direct voices and only the permissible action on cache reload",()=>{
 const staff=syntheticStaffSurface();
 const draft={
  "staff-CREATIVE":{choice:1,opinion:"Give the story some oxygen. A second collision would spend the anticipation too soon."},
  "staff-TALENT_MANAGER":{choice:0,opinion:"Cash is tight. Flexibility matters more than winning a negotiation for its own sake."},
  "staff-MEDICAL":{choice:0,opinion:"Fatigue makes the timing risky. The workload wins this argument for me."}
 };
 const valid=staff.validate(draft);
 assert.equal(valid.length,3);
 assert.equal(valid[0]?.suggestion,staff.anchors[0]?.options[1]);
 for(const opinion of ["AJ Styles is already cleared to wrestle.","We signed a new extension this week.",
  "I guarantee a profit if we run the bigger venue.","Our payroll is $200,000."]){
  const bad={...draft,"staff-MEDICAL":{choice:0,opinion}};
  assert.equal(staff.validate(bad).length,2,opinion);
 }
});

test("Terra keeps grounded public paraphrase, speculative humour and genuine replies across cache reads",()=>{
 const media=syntheticPublicMediaSurfaces();
 const draft={
  s0:{headline:"Undertaker dethrones Gunther",commentary:"The Undertaker beat Gunther at The Lottery. The new champion has room to make this reign his own.",
   fan1:"Gunther's reign felt untouchable. That was worth the wait.",fan2:"Give us a rematch, Undertaker.",
   reply:"Nah, Gunther needed this. Predictability was wearing me out.",fan3:"The Undertaker won me over."},
  s1:{headline:"Could Gunther and R-Truth coexist?",commentary:"The odd-couple pitch for Gunther and R-Truth has legs. One corner, two very different definitions of order.",
   fan1:"Gunther in a tag team with Truth? Good luck keeping that corner quiet.",
   fan2:"Picture this: R-Truth pulls off the entrance while Gunther just judges him.",
   reply:"Yeah, Gunther would be the straight man for once."}
 };
 const valid=media.validate(draft);
 const [official,dirt]=media.stories;
 const published=valid.copy[official!.id]!;
 assert.equal(published.headline,draft.s0.headline);
 assert.equal(published.commentary,draft.s0.commentary);
 assert.equal(published.fans?.[2],draft.s0.reply);
 assert.equal(valid.copy[dirt!.id]?.commentary,draft.s1.commentary);
 assert.deepEqual(validateWeeklyStoryCopy(official!,published),published);
 for(const [key,field,text] of [
  ["s0","headline","Gunther beat The Undertaker at The Lottery"],
  ["s0","commentary","The Undertaker pinned Gunther at The Lottery after a referee bump."],
  ["s0","commentary","The title shot is booked for Gunther next week."],
  ["s1","commentary","According to an insider, Gunther signed a tag deal with R-Truth."],
  ["s1","commentary","Gunther and R-Truth formed a tag team at The Lottery."],
  ["s0","reply","My cat demands a better breakfast."],
  ["s0","reply",draft.s0.fan1]
 ]){
  const changed=structuredClone(draft);
  Object.assign(changed[key as "s0"|"s1"],{[field!]:text});
  const checked=media.validate(changed);
  const copy=checked.copy[media.anchors.find(a=>a.key===key)!.story.id];
  assert.notEqual(field==="reply"?copy?.fans?.[2]:copy?.[field as "headline"|"commentary"],text);
 }
});

test("Terra keeps quantity roles, real public availability and verified signings distinct",()=>{
 const edit=(story:Partial<WeeklyStory>,commentary:string)=>validateWeeklyEditorialDetailed([
  {key:"s0",story:{...syntheticPublicMediaSurfaces().stories[0]!,...story}}
 ],{s0:{commentary}},true);
 const attendance={id:"event:arena",sourceKind:"EVENT",title:"GWF brings fans to Winter War",promotionName:"GWF",
  summary:"GWF drew 18,200 fans in a venue with capacity of 19,000, up from 14,600 fans."};
 assert.ok(edit(attendance,"GWF drew 18,200 fans. The turnout gives them something to build on.").copy[attendance.id]?.commentary);
 assert.equal(edit(attendance,"GWF sold out Winter War with 19,000 fans.").copy[attendance.id]?.commentary,undefined);
 const signing={id:"signing:ospreay",sourceKind:"EVENT",promotionName:"PCW",title:"Will Ospreay signs with PCW",
  summary:"Will Ospreay signed with PCW after his old contract expired."};
 assert.ok(edit(signing,"Will Ospreay has joined PCW. That gives the promotion another name to build around.").copy[signing.id]?.commentary);
 assert.equal(edit(signing,"Will Ospreay made his debut for PCW.").copy[signing.id]?.commentary,undefined);
 assert.equal(edit(signing,"Will Ospreay signed with GWF. PCW will miss out.").copy[signing.id]?.commentary,undefined);
 assert.equal(edit(signing,"Will Ospreay has joined GWF instead of PCW.").copy[signing.id]?.commentary,undefined);
 assert.ok(edit(signing,"Will Ospreay signed with PCW. That gives them options.").copy[signing.id]?.commentary);
});

test("Sol keeps a no-winner decision and a protected finish distinct from a revealed fall",()=>{
 const {show,draft}=syntheticResearchFullCard();
 const match=show.entries[2]!;
 const slot=draft.slots.card_2!;
 match.outcome="TIME_LIMIT_DRAW";
 match.matchContext!.winnerNames=[];
 match.summary="The time limit expired. Neither wrestler won.";
 slot.headline="The Clock Beats Both Men";
 slot.recap="Miz and Corbin found their footing too late. The time limit expired with neither man winning.";
 const evaluate=()=>evaluateRingsideFixtureDraft(show,"SOL",JSON.stringify(draft)).rawAccepted;
 assert.equal(evaluate(),true);
 slot.recap="Miz got the win with a pin just before the time limit.";
 assert.equal(evaluate(),false);
 match.outcome="PROTECTED_FINISH";
 match.matchContext!.winnerNames=["The Miz"];
 match.summary="Miz got the decision in a disputed finish.";
 slot.headline="The Miz Escapes with the Decision";
 slot.recap="Corbin could never get the pace moving. The Miz walked away with the disputed decision.";
 assert.equal(evaluate(),true);
 slot.recap="The Miz won by a clean pinfall after a chair strike.";
 assert.equal(evaluate(),false);
});


test("Weekly correspondence accepts only text that can satisfy the PostgreSQL receipt length constraint",()=>{
 const item=syntheticRoutineDialogueSurface().items[0]!;
 for(const mode of ["INCOMING","REPLY"] as const){
  const record={...item,mode};
  const raw={[item.key]:"I need a match."};
  const bad=validateWrestlerCorrespondenceBatch([record],raw);
  assert.equal(bad.rejected[item.key],"LENGTH");
  assert.equal(bad.accepted[item.key],undefined);
  const good="I need a match soon.";
  assert.equal([...good].length,20);
  assert.equal(validateWrestlerCorrespondenceBatch([record],{[item.key]:good}).accepted[item.key],good);
 }
});
