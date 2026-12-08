import {test} from "node:test";
import assert from "node:assert/strict";
import {
 buildWrestlerCorrespondenceBatchPayload,
 complexWrestlerDialogue,
 validateWrestlerCorrespondenceBatch,
 validateWrestlerEditorialReply,
 validateWrestlerEditorialTextDetailed,
 wrestlerDialogueValidationContext,
 wrestlerVoiceDirection,
 type WrestlerCorrespondenceItem
} from "../src/domain/wrestler-editorial-voice.js";
import {
 GEMINI_DIALOGUE_MODEL,
 GEMINI_EDITORIAL_MODEL,
 buildGeminiEditorialRequest,
 estimateGeminiStandardUsd,
 geminiEditorialConfig,
 geminiEditorialEnvelope,
 geminiUsage,
 reserveGeminiMicrousd
} from "../src/domain/gemini-editorial-policy.js";
import {
 INCENTIVE_CAPS,
 openAiIncentiveModel,
 openAiIncentiveRoute
} from "../src/domain/openai-incentive-policy.js";
import {backstageMessage,backstageReply} from "../src/domain/backstage-conversations.js";

function sampleItem(overrides:Partial<WrestlerCorrespondenceItem>):WrestlerCorrespondenceItem{
 return {
  key:"r0",requestId:"req-1",mode:"REPLY",personId:"p-1",
  name:"Leo Finch",ringName:"Leo Finch",gimmick:"TECHNICAL_WIZARD",alignment:"FACE",
  promotionName:"Chaotic Wrestling Alliance",
  voiceDirection:wrestlerVoiceDirection("p-1","Leo Finch","TECHNICAL_WIZARD"),
  personality:"CRAFT_PURIST",traits:["Workhorse","Loyalist"],
  careerStage:"PROSPECT",careerAmbition:"Build an international profile",
  morale:60,trust:60,professionalism:86,
  kind:"MORALE",decision:"TALK",status:"ANSWERED",
  dueWeekLabel:null,partnerName:null,relevantTitle:null,
  evidence:{},activeProgramme:null,interveningEvents:[],previous:[],
  canonicalFallback:"Thanks. I needed to know you were listening.",
  ...overrides
 };
}

test("Dialogue routing separates routine Hydrogen cases from complex Sol cases",()=>{
 const routine={kind:"MORALE",status:"ANSWERED",trust:60,morale:60,managementCase:false,previous:[]};
 assert.equal(complexWrestlerDialogue(routine),false);
 assert.equal(complexWrestlerDialogue({...routine,kind:"CREATIVE"}),false);
 assert.equal(complexWrestlerDialogue({...routine,kind:"MOMENTUM"}),false);
 assert.equal(complexWrestlerDialogue({...routine,kind:"MOMENTUM_OPPORTUNITY"}),false);
 assert.equal(complexWrestlerDialogue({...routine,kind:"BOOKING_OMISSION"}),false);
 assert.equal(complexWrestlerDialogue({...routine,kind:"MENTORSHIP_PITCH"}),false);
 assert.equal(complexWrestlerDialogue({...routine,kind:"TAG_TEAM_PITCH"}),false);
 assert.equal(complexWrestlerDialogue({...routine,kind:"TEAM_MOMENT"}),false);
 assert.equal(complexWrestlerDialogue({...routine,kind:"MEDICAL_SUPPORT"}),false);
 // Complex triggers: sensitive kinds, low trust, low morale, settlements, management cases, prior promises
 for(const complex of [
  {...routine,trust:39},
  {...routine,morale:34},
  {...routine,managementCase:true},
  {...routine,status:"BROKEN"},
  {...routine,status:"FULFILLED"},
  {...routine,previous:[{status:"BROKEN"}]},
  {...routine,previous:[{status:"PROMISED"}]},
  {...routine,kind:"CONTRACT"},
  {...routine,kind:"ROLE_USAGE"},
  {...routine,kind:"TITLE_AMBITION"},
  {...routine,kind:"TRUST_CHECK_IN"},
  {...routine,kind:"LOSS_STREAK"},
  {...routine,kind:"GIMMICK_PITCH"},
  {...routine,kind:"RIVALRY_PITCH"},
  {...routine,kind:"PARTNERSHIP"}
 ])assert.equal(complexWrestlerDialogue(complex),true);
});

test("Dialogue validator permits natural character speech across distinct personalities and scenarios",()=>{
 const scenarios:Array<{label:string;item:WrestlerCorrespondenceItem;text:string}>=[
  {
   label:"Undertaker championship ambition (no invented promise)",
   item:sampleItem({
    key:"r_taker",name:"The Undertaker",ringName:"The Undertaker",gimmick:"GOTHIC_ICON",
    personality:"LEADER",careerStage:"VETERAN",trust:68,morale:72,professionalism:95,
    kind:"TITLE_AMBITION",decision:"TALK",status:"ANSWERED",
    relevantTitle:"CWA World Championship",partnerName:"Gunther",
    interveningEvents:[{showName:"Ascension",kind:"SEGMENT",result:"FEATURED",crowdBand:"HOT"}]
   }),
   text:"You didn't promise me Gunther, and I respect straight answers. After Ascension, my eyes are still fixed on earning a path back to the CWA World Championship."
  },
  {
   label:"CM Punk broken promise & low trust",
   item:sampleItem({
    key:"r_punk",name:"CM Punk",ringName:"CM Punk",personality:"VOLATILE",
    trust:32,morale:44,kind:"TRUST_CHECK_IN",decision:"TALK",status:"BROKEN",
    previous:[{kind:"CREATIVE",decision:"PROMISE_SEGMENT",status:"BROKEN"}]
   }),
   text:"Last time you gave me your word on a booking and left me hanging. Hearing me out is a start, but I'm watching what actually hits the card."
  },
  {
   label:"MJF losing streak with grounded loss count",
   item:sampleItem({
    key:"m_mjf",mode:"INCOMING",name:"MJF",ringName:"MJF",gimmick:"ARROGANT_ACE",
    personality:"POLITICIAN",trust:48,morale:42,kind:"LOSS_STREAK",decision:null,status:"PENDING",
    evidence:{observedLosses:3},
    interveningEvents:[{showName:"Monday Night Raw",kind:"MATCH",opponents:["Bron Breakker"],result:"LOST",crowdBand:"HOT"}]
   }),
   text:"Three losses in a row is 3 too many for someone carrying Chaotic Wrestling Alliance on my back. If there's an actual direction behind this, spell it out."
  },
  {
   label:"Fulfilled promise & high trust",
   item:sampleItem({
    key:"r_kept",name:"Gunther",ringName:"Gunther",gimmick:"RING_GENERAL",
    personality:"CRAFT_PURIST",trust:84,morale:80,professionalism:97,
    kind:"ROLE_USAGE",decision:"PROMISE_FEATURED",status:"FULFILLED",
    interveningEvents:[{showName:"Showdown",kind:"MATCH",opponents:["AJ Styles"],result:"WON",crowdBand:"HOT"}]
   }),
   text:"You kept your word and gave me the platform at Showdown against AJ Styles. That is the standard I expect when we do business."
  },
  {
   label:"Contract discussion with merch leverage",
   item:sampleItem({
    key:"m_contract",mode:"INCOMING",name:"Cody Rhodes",ringName:"Cody Rhodes",
    personality:"LOYALIST",trust:75,morale:76,kind:"CONTRACT",decision:null,status:"PENDING",
    evidence:{merchandiseGross:12500,strongMatches:3,remainingDates:4},
    canonicalFallback:"I want to stay. The merch tied to my appearances took $12,500 recently."
   }),
   text:"I want to stay with Chaotic Wrestling Alliance, and the $12,500 in recent merch shows the crowd is with me. Let's sit down and talk through what comes next before my deal expires."
  },
  {
   label:"Changing gimmick pitch (no invented approval)",
   item:sampleItem({
    key:"r_gimmick",name:"Toni Storm",ringName:"Toni Storm",gimmick:"ECCENTRIC",
    personality:"POLITICIAN",kind:"GIMMICK_PITCH",decision:"CONSIDER_REPACKAGE",status:"ANSWERED",
    evidence:{observedMatchShows:4,averageCrowd:51}
   }),
   text:"Darling, after 4 tepid outings, I'm open to hearing a bolder direction. Pitch me a character worthy of the spotlight and we'll see if it fits."
  },
  {
   label:"Ongoing creative programme & rivalry pitch",
   item:sampleItem({
    key:"r_rivalry",name:"Kenny Omega",ringName:"Kenny Omega",
    personality:"CRAFT_PURIST",kind:"RIVALRY_PITCH",decision:"EXPLORE_RIVALRY",status:"ANSWERED",
    partnerName:"Will Ospreay",evidence:{verifiedSinglesShows:2},
    activeProgramme:{format:"RIVALRY",otherNames:"Will Ospreay",heat:79}
   }),
   text:"Will Ospreay and I only scratched the surface across 2 matches. If you want to build this programme properly, I'm ready to push it to another gear."
  },
  {
   label:"Unknown rookie booking omission with grounded week count",
   item:sampleItem({
    key:"m_rookie",mode:"INCOMING",name:"Leo Finch",careerStage:"PROSPECT",
    kind:"BOOKING_OMISSION",decision:null,status:"PENDING",evidence:{observedAbsentWeeks:4}
   }),
   text:"I know I'm still earning my place here, and sitting out 4 weeks has been tough. Whenever there's an opening on the card, I'm ready to work."
  }
 ];

 for(const s of scenarios){
  const ctx=wrestlerDialogueValidationContext(s.item);
  const res=validateWrestlerEditorialTextDetailed(s.text,ctx);
  assert.equal(res.text,s.text,`Expected natural speech to pass for ${s.label}, got ${res.reason}`);
 }
 // Verify batch payload & validation handles mixed items cleanly
 const items=scenarios.map(s=>s.item);
 const payload=buildWrestlerCorrespondenceBatchPayload(items);
 assert.equal(payload.response_format.type,"json_schema");
 assert.equal(payload.response_format.json_schema.strict,true);
 const batchOut=Object.fromEntries(scenarios.map(s=>[s.item.key,s.text]));
 const checked=validateWrestlerCorrespondenceBatch(items,batchOut);
 assert.equal(Object.keys(checked.accepted).length,scenarios.length);
 assert.deepEqual(checked.rejected,{});
});

test("Dialogue validator rejects invented bookings, contracts, promises, outcomes, consent, numbers and names",()=>{
 const base=sampleItem({
  kind:"CREATIVE",decision:"TALK",status:"ANSWERED",
  allowedNames:undefined
 } as Partial<WrestlerCorrespondenceItem>);
 const ctx=wrestlerDialogueValidationContext(base);
 const badCases:Array<[string,string]>=[
  ["I've signed the new contract and agreed to terms for next year.","INVENTED_CONTRACT"],
  ["I promise to sign the contract tomorrow morning.","INVENTED_CONTRACT"],
  ["Thanks for promising me a spot on the next card.","INVENTED_PROMISE"],
  ["You promised me a match and I expect you to keep it.","INVENTED_PROMISE"],
  ["Our match is booked for next week and I am ready.","INVENTED_BOOKING"],
  ["I'm booked against Leo Finch and the title shot is confirmed.","INVENTED_BOOKING"],
  ["I will beat everyone and I'll pin the champion cleanly.","INVENTED_OUTCOME"],
  ["I'm retiring after this weekend and leaving the company.","INVENTED_CONSENT"],
  ["I refuse to lose and I'm walking out right now.","INVENTED_CONSENT"],
  ["My new gimmick is official and I approve the repackage.","INVENTED_CONSENT"],
  ["The doctors cleared me and I'm cleared to wrestle again.","INVENTED_MEDICAL"],
  ["I had a concussion last week and went to the hospital.","INVENTED_MEDICAL"],
  ["I deserve $50,000 more for the work I put in here.","INVENTED_MONEY"],
  ["After 7 straight matches in 12 weeks I want more time.","UNVERIFIED_NUMBER"],
  ["I want to wrestle against Roman Reigns on the next card.","UNVERIFIED_NAME"],
  ["I want to see <script> run against the owner.","UNSAFE_SYNTAX"],
  ["My morale score is low in this simulation right now.","META_LEAK"],
  ["Leo Finch: I want more time on the card this week.","SPEAKER_LABEL"],
  ["I'm Leo Finch and I want more time on the card.","SELF_INTRO"]
 ];
 for(const [text,expectedReason] of badCases){
  const result=validateWrestlerEditorialTextDetailed(text,ctx);
  assert.equal(result.text,undefined,`Should have rejected: ${text}`);
  assert.equal(result.reason,expectedReason,`Wrong rejection reason for: ${text}`);
 }
 // Wrapper still rejects malformed single-reply objects
 const okReply="I want to see intent turn into action, rather than be left waiting again.";
 assert.equal(validateWrestlerEditorialReply({reply:okReply}),okReply);
 assert.equal(validateWrestlerEditorialReply({reply:okReply,decision:"ACCEPT"}),undefined);
 assert.equal(validateWrestlerEditorialReply({}),undefined);
});

test("backstageMessage and backstageReply preserve deterministic fallbacks and render published editorial text",()=>{
 const speaker={personId:"p-1",name:"CM Punk",character:"REBEL"};
 const fallbackMsg=backstageMessage("CONTRACT",undefined,"req-1",speaker);
 assert.match(fallbackMsg,/deal/i);
 const customMsg="My contract clock is ticking and I'd rather hear where I stand before it runs out.";
 assert.equal(backstageMessage("CONTRACT",undefined,"req-1",speaker,customMsg),customMsg);

 const fallbackReply=backstageReply("EXPLORE_RENEWAL","ANSWERED","CONTRACT",speaker);
 assert.match(fallbackReply,/Contract Desk/i);
 const customReply="Good. Put real terms on the Contract Desk and we'll see if we're speaking the same language.";
 assert.equal(backstageReply("EXPLORE_RENEWAL","ANSWERED","CONTRACT",speaker,undefined,customReply),customReply);
});

test("Hydrogen low thinking, rates, thinking-token accounting and separate OpenAI grouped ceilings",()=>{
 const env={
  PPW_MAIN_WORLD_ID:"w",PPW_MAIN_WORLD_APPROVED:"YES",VERCEL_ENV:"production",
  VERCEL_GIT_COMMIT_REF:"main",PPW_ALLOW_GEMINI_EDITORIAL:"YES",
  PPW_GEMINI_PAID_PROJECT_CONFIRMED:"YES",PPW_GEMINI_DIALOGUE:"YES",
  GEMINI_API_KEY:"fixture",PPW_GEMINI_MONTHLY_CAP_USD:"8"
 };
 // Private sharing and credit verification are mandatory for Gemini dialogue
 assert.equal(geminiEditorialConfig(env,"w","DIALOGUE",0),undefined);
 const approved={...env,PPW_GEMINI_PRIVATE_SHARING_APPROVED:"YES",PPW_GEMINI_DIALOGUE_CREDIT_VERIFIED_UNTIL:"2027-01-01"};
 assert.equal(geminiEditorialConfig(approved,"w","DIALOGUE",0)?.model,GEMINI_DIALOGUE_MODEL);
 assert.equal(geminiEditorialConfig(approved,"w","DIALOGUE",Date.parse("2027-01-02")),undefined);

 // Hydrogen $1.50/$7.50 per MTok (doubled in conservative microusd reservation)
 assert.equal(estimateGeminiStandardUsd(1_000_000,1_000_000,GEMINI_DIALOGUE_MODEL),9);
 assert.equal(estimateGeminiStandardUsd(1_000_000,1_000_000,GEMINI_EDITORIAL_MODEL),2.8);
 assert.equal(reserveGeminiMicrousd("hello",640,GEMINI_DIALOGUE_MODEL),24615);
 // Thinking tokens are always included in billed output tokens
 const usageWithThoughts=geminiUsage({
  usageMetadata:{promptTokenCount:1200,candidatesTokenCount:320,thoughtsTokenCount:480,totalTokenCount:2000}
 });
 assert.deepEqual(usageWithThoughts,{inputTokens:1200,outputTokens:800});
 // Even if totalTokenCount omits thoughts, candidates + thoughts is conservatively used
 const usageConservative=geminiUsage({
  usageMetadata:{promptTokenCount:1200,candidatesTokenCount:320,thoughtsTokenCount:480,totalTokenCount:1520}
 });
 assert.deepEqual(usageConservative,{inputTokens:1200,outputTokens:800});
 // Envelope translates finished visible text only (never thought parts) and preserves combined output tokens
 const envlp=geminiEditorialEnvelope({
  candidates:[{finishReason:"STOP",content:{parts:[{thought:true,text:"internal reasoning"},{text:'{"m0":"Hello"}'}]}}],
  usageMetadata:{promptTokenCount:500,candidatesTokenCount:100,thoughtsTokenCount:250,totalTokenCount:850}
 });
 assert.deepEqual(envlp,{
  choices:[{finish_reason:"stop",message:{content:'{"m0":"Hello"}'}}],
  usage:{prompt_tokens:500,completion_tokens:350}
 });

 // Hydrogen uses LOW thinking level; Flash-Lite stays MINIMAL
 const body={messages:[{role:"system",content:"s"},{role:"user",content:"u"}],max_completion_tokens:1800,response_format:{type:"json_object"}};
 assert.equal(buildGeminiEditorialRequest(body,GEMINI_DIALOGUE_MODEL).generationConfig.thinkingConfig.thinkingLevel,"LOW");
 assert.equal(buildGeminiEditorialRequest(body,GEMINI_EDITORIAL_MODEL).generationConfig.thinkingConfig.thinkingLevel,"MINIMAL");

 // OpenAI incentive routes preserve exact model, effort and separate group caps
 assert.deepEqual(openAiIncentiveModel("RESULTS"),{model:"gpt-6.1-sol",group:"SOL_ASTRA",effort:"medium"});
 assert.deepEqual(openAiIncentiveModel("STAFF"),{model:"gpt-6.1-sol",group:"SOL_ASTRA",effort:"medium"});
 assert.deepEqual(openAiIncentiveModel("DIALOGUE"),{model:"gpt-6.1-sol",group:"SOL_ASTRA",effort:"low"});
 assert.deepEqual(openAiIncentiveModel("MEDIA"),{model:"gpt-5.6-terra",group:"TERRA_LUNA",effort:"low"});
 assert.deepEqual(INCENTIVE_CAPS,{SOL_ASTRA:200_000,TERRA_LUNA:2_000_000});
 const oaiEnv={
  PPW_MAIN_WORLD_ID:"w",PPW_MAIN_WORLD_APPROVED:"YES",VERCEL_ENV:"production",VERCEL_GIT_COMMIT_REF:"main",
  PPW_OPENAI_INCENTIVE_PROJECT_APPROVED:"YES",PPW_OPENAI_INCENTIVE_POSITIVE_BALANCE_VERIFIED:"YES",
  PPW_OPENAI_INCENTIVE_PRIVATE_SHARING_APPROVED:"YES",PPW_OPENAI_INCENTIVE_VERIFIED_UNTIL:"2027-01-01",
  PPW_OPENAI_INCENTIVE_KEY:"incentive-key",OPENAI_API_KEY:"paid-key",
  PPW_OPENAI_INCENTIVE_CAP_SOL_ASTRA:"200000",PPW_OPENAI_INCENTIVE_CAP_TERRA_LUNA:"2000000",
  PPW_OPENAI_INCENTIVE_RESULTS:"YES",PPW_OPENAI_INCENTIVE_STAFF:"YES",
  PPW_OPENAI_INCENTIVE_DIALOGUE:"YES",PPW_OPENAI_INCENTIVE_MEDIA:"YES"
 };
 for(const feature of ["RESULTS","STAFF","DIALOGUE","MEDIA"] as const){
  const route=openAiIncentiveRoute(oaiEnv,"w",feature,0);
  assert.equal(route.selected,true);
  assert.equal(route.config?.model,openAiIncentiveModel(feature).model);
  assert.equal(route.config?.effort,openAiIncentiveModel(feature).effort);
 }
});


test("Weekly character dialogue preserves short informal texts and conditional bravado without inventing outcomes",()=>{
 const ctx=wrestlerDialogueValidationContext(sampleItem({}));
 for(const text of ["I'm not buying that.","I'm not happy about that","I'll beat anyone you put in front of me. Just give me the chance."]){
  assert.equal(validateWrestlerEditorialTextDetailed(text,ctx).text,text);
 }
 const observation="The crowd loved it and the promotion should listen.";
 assert.equal(validateWrestlerEditorialTextDetailed(observation,ctx).text,observation);
 assert.equal(validateWrestlerEditorialTextDetailed("I'll beat anyone you put in front of me. I guarantee I'll win.",ctx).reason,"INVENTED_OUTCOME");
 assert.equal(validateWrestlerEditorialTextDetailed("I will beat the champion and pin him cleanly.",ctx).reason,"INVENTED_OUTCOME");
});
