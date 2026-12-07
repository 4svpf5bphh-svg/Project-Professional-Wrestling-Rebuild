import type {ShowResultEntry} from "../src/db/show-results-view.js";
/** Synthetic fixtures across all six MPR5B intelligence surfaces using actual
 * application prompt builders and production-equivalent validators.
 * Zero live World records, zero database access, zero automatic provider calls. */
import {getWrestlingBenchmark} from "../src/domain/wrestling-ai-benchmark.js";
import {DEFAULT_RINGSIDE_SETTINGS} from "../src/domain/ringside-settings.js";
import {evaluateRingsideFixtureDraft,inspectRingsideFixture} from "../src/db/ringside-commentary.js";
import {
 buildWrestlerCorrespondenceBatchPayload,
 complexWrestlerDialogue,
 validateWrestlerCorrespondenceBatch,
 wrestlerVoiceDirection,
 type WrestlerCorrespondenceItem
} from "../src/domain/wrestler-editorial-voice.js";
import {
 consultationMessages,
 consultationResponseFormat,
 contextualConsultationOptions,
 validateConsultation,
 type ConsultationAnchor
} from "../src/domain/staff-consultation.js";
import type {StaffMeetingFacts} from "../src/domain/staff-meeting-brief.js";
import {
 validateWeeklyEditorialDetailed,
 weeklyEditorialAnchors,
 weeklyEditorialMessages,
 weeklyEditorialResponseFormat,
 weeklyHotTagThread,
 type WeeklyStory
} from "../src/domain/weekly-world-editorial.js";
import type {VerifiedHotTagAward} from "../src/domain/hot-tag-wrestler-voice.js";
import {buildGeminiEditorialRequest,GEMINI_DIALOGUE_MODEL} from "../src/domain/gemini-editorial-policy.js";
import {buildIncentiveEditorialRequest} from "../src/db/openai-incentive-editorial.js";
import {openAiIncentiveModel} from "../src/domain/openai-incentive-policy.js";

export function syntheticResultsSurface(){
 const benchmark=getWrestlingBenchmark("finisher-kickout")!;
 const entry=benchmark.show.entries[0]!;
 const show={
  ...benchmark.show,
  showName:"CWA Weekly",
  entries:[{
   ...entry,
   fallout:{
    ...entry.fallout!,
    narration:[
     {phase:"CLIMAX" as const,kind:"NEAR_FALL" as const,line:"Kenny Omega hit MJF with the One Winged Angel, and MJF kicked out at two."}
    ]
   }
  }]
 };
 const inspection=inspectRingsideFixture(show,DEFAULT_RINGSIDE_SETTINGS,"SOL");
 if(!("wireRequest" in inspection))throw new Error("Expected SOL wireRequest");
 return {
  surface:"RESULTS" as const,
  provider:"OPENAI_INCENTIVE" as const,
  route:openAiIncentiveModel("RESULTS"),
  show,
  requestBody:inspection.wireRequest as {model:string;reasoning_effort:string;max_completion_tokens:number;messages:unknown;response_format:unknown;store:boolean},
  validate:(rawJson:string)=>evaluateRingsideFixtureDraft(show,"SOL",rawJson)
 };
}

const one=(id:string)=>getWrestlingBenchmark(id)!.show.entries[0]!;
function rename(entry:ShowResultEntry,names:string[][],winnerIndex=0){
 const current=entry.matchContext!;
 entry.matchContext={...current,sides:names,winnerNames:names[winnerIndex]!};
 entry.performerIdentities=entry.performerIdentities!.map((p,i)=>({...p,personId:"cast-"+names.flat()[i],
  ringName:names.flat()[i]!}));
 return entry;
}

// Reconstructed from Intelligence Lab K's scenario summary. The draft below
// is synthetic and does not reproduce the original playground transcript.
export function syntheticResearchFullCard(){
 const opener=rename(one("singles-squash"),[["Bron Breakker"],["Leo Finch"]]);
 opener.summary="Bron Breakker pinned Leo Finch in four minutes.";
 opener.fallout={actualMinutes:4,ratingStars:1.75,injuries:[],eliminations:[],
  narration:[{kind:"FINISHER",move:"Spear",line:"Bron Breakker went to Spear for the finish."}]};
 opener.performerIdentities![0]!.finishingMoves=["Spear"];
 const interview=one("angle-solo-interview");
 interview.summary="The Undertaker discussed One Last Ride, the end of his career and earning an opportunity at Gunther's title.";
 interview.segmentRatingStars=4;
 interview.segmentContext={...interview.segmentContext!,actorNames:["The Undertaker"],targetNames:["Gunther"],
  scriptedActions:[{action:"SPEAK",by:interview.actorIds[0]!,line:"I want to earn my way to that title.",lineKind:"DIALOGUE"},
   {action:"WARN",by:interview.actorIds[0]!,line:"PRIVATE-CANARY rehearse the cue for an unpublished programme",lineKind:"DIRECTION"}]};
 interview.performerIdentities![0]!.ringName="The Undertaker";
 const poor=rename(one("poor-contest"),[["The Miz"],["Baron Corbin"]]);
 poor.summary="The Miz won by pinfall over Baron Corbin.";
 poor.fallout={actualMinutes:16,ratingStars:1.25,injuries:[],eliminations:[]};
 poor.crowdResponse=29;
 const tag=rename(one("tag-standard"),[["Dax Harwood","Cash Wheeler"],["Austin Gunn","Colten Gunn"]]);
 tag.summary="FTR won by pinfall over the Gunns. The Gunns isolated an opponent before FTR rallied.";
 tag.fallout={...tag.fallout!,narration:[{kind:"HOT_TAG",line:"Dax Harwood made the tag and Cash Wheeler came in fresh."}]};
 const dq=rename(one("disqualification"),[["AJ Styles"],["Gunther"]]);
 dq.summary="AJ Styles won by disqualification after Gunther used a chair in sight of the referee. Gunther retained the CWA World title.";
 dq.fallout={actualMinutes:21,ratingStars:4.25,injuries:[],eliminations:[],finishCheaterName:"Gunther",
  title:{changed:false,name:"CWA World title",priorHolderName:"Gunther",winnerName:"Gunther"}};
 dq.matchContext={...dq.matchContext!,championshipContested:true,finishProp:"STEEL_CHAIR"};
 const last:ShowResultEntry=syntheticResultsSurface().show.entries[0]!;
 last.performerIdentities![0]!.signatureMoves=["Snap Dragon Suplex"];
 last.fallout!.narration!.unshift({kind:"MOMENTUM_SHIFT",line:"Control changed hands as the match opened up."});
 const entries=[opener,interview,poor,tag,dq,last].map((entry,position)=>({
  ...entry,position,slotId:"research-slot-"+position
 }));
 const show={...syntheticResultsSurface().show,showName:"CWA The Lottery",bookingClass:"PREMIUM" as const,matchCount:5,angleCount:1,entries};
 const passages=[
  ["Breakker Gives Finch Four Minutes", "Finch tried to buy time with his footwork. Breakker hit the Spear and took the pin. Four minutes was plenty."],
  ["One Last Ride Has a Destination", "The Undertaker treated time as a dwindling resource. Bringing up Gunther gave that ambition a face. The chance is something he wants to earn."],
  ["Miz Wins and the Room Waits", "Corbin and Miz struggled to find a rhythm for 16 minutes. The pin gave Miz the win and the room a reason to look up."],
  ["FTR Get Their Corner Back", "The Gunns cut the ring in half. Harwood tagged in Wheeler, and the pace finally swung back FTR's way. FTR won with a cover that held for three."],
  ["Styles Wins, Gunther Retains", "Gunther swung the chair in full view of the referee. Styles won by disqualification, while Gunther kept the title. The man with the belt has more to answer for than the man with the win."],
  ["MJF Survives the One Winged Angel", "Omega went after the arm, and MJF found the ropes. Control changed hands as the match opened up. MJF escaped Omega's One Winged Angel at two. Omega had to win with a later cover, no outside interference and no extra grand gesture."]
 ]!;
 const draft={showHeadline:"The Lottery Makes Its Champions Work",opening:"Breakker set a fast pace that few on the card cared to match. The main event paid for every minute it took.",
  closing:"A win can flatter you. The best part of this card was watching the people who made it difficult to earn one.",
  slots:Object.fromEntries(passages.map(([headline,recap],i)=>["card_"+i,{headline,recap}]))};
 return {show,draft};
}

export function syntheticRoutineDialogueSurface(){
 const items:WrestlerCorrespondenceItem[]=[
  {
   key:"m0",requestId:"syn-m0",mode:"INCOMING",personId:"syn-finch",
   name:"Leo Finch",ringName:"Leo Finch",gimmick:"TECHNICAL_WIZARD",alignment:"FACE",
   promotionName:"Chaotic Wrestling Alliance",
   voiceDirection:wrestlerVoiceDirection("syn-finch","Leo Finch","TECHNICAL_WIZARD"),
   personality:"CRAFT_PURIST",traits:["Workhorse","Loyalist"],
   careerStage:"PROSPECT",careerAmbition:"Build an international profile",
   morale:58,trust:62,professionalism:86,
   kind:"BOOKING_OMISSION",decision:null,status:"PENDING",
   evidence:{observedAbsentWeeks:4},
   interveningEvents:[],previous:[],
   canonicalFallback:"I'm still learning, but I can't grow sitting out every show. Can I get an opportunity?"
  },
  {
   key:"r1",requestId:"syn-r1",mode:"REPLY",personId:"syn-truth",
   name:"R-Truth",ringName:"R-Truth",gimmick:"COMEDY",alignment:"FACE",
   promotionName:"Chaotic Wrestling Alliance",
   voiceDirection:wrestlerVoiceDirection("syn-truth","R-Truth","COMEDY"),
   personality:"LOYALIST",traits:["Mentor","Loyalist"],
   careerStage:"VETERAN",careerAmbition:"Mentor the next generation",
   morale:76,trust:74,professionalism:88,
   kind:"MENTORSHIP_PITCH",decision:"EXPLORE_MENTORSHIP",status:"ANSWERED",
   partnerName:"Leo Finch",evidence:{verifiedTagShows:2},
   interveningEvents:[{showName:"CWA Weekly",kind:"SEGMENT",partners:["Leo Finch"],result:"FEATURED",crowdBand:"SOLID"}],
   previous:[],
   canonicalFallback:"Thanks. Give us opportunities to work together; I'll do my part to help them grow."
  },
  {
   key:"r2",requestId:"syn-r2",mode:"REPLY",personId:"syn-sami",
   name:"Sami Zayn",ringName:"Sami Zayn",gimmick:"UNDERDOG",alignment:"FACE",
   promotionName:"Chaotic Wrestling Alliance",
   voiceDirection:wrestlerVoiceDirection("syn-sami","Sami Zayn","UNDERDOG"),
   personality:"LOYALIST",traits:["Company Soldier","Workhorse"],
   careerStage:"PRIME",careerAmbition:"Headline major shows",
   morale:66,trust:70,professionalism:90,
   kind:"CREATIVE",decision:"TALK",status:"ANSWERED",
   evidence:{},
   interveningEvents:[{showName:"CWA Weekly",kind:"MATCH",opponents:["The Miz"],result:"WON",crowdBand:"HOT"}],
   previous:[],
   canonicalFallback:"I've got an idea in mind. I'll make the case for it when we talk."
  }
 ];
 for(const item of items){
  if(complexWrestlerDialogue({kind:item.kind,status:item.status,trust:item.trust,morale:item.morale,managementCase:false,previous:item.previous}))
   throw new Error("Synthetic routine fixture item unexpectedly routed to complex: "+item.key);
 }
 const chatBody=buildWrestlerCorrespondenceBatchPayload(items);
 const geminiBody=buildGeminiEditorialRequest(chatBody,GEMINI_DIALOGUE_MODEL);
 return {
  surface:"ROUTINE_DIALOGUE" as const,
  provider:"GEMINI" as const,
  model:GEMINI_DIALOGUE_MODEL,
  effort:"LOW" as const,
  items,
  chatBody,
  requestBody:geminiBody,
  validate:(decoded:unknown)=>validateWrestlerCorrespondenceBatch(items,decoded)
 };
}

export function syntheticComplexDialogueSurface(){
 const items:WrestlerCorrespondenceItem[]=[
  {
   key:"r0",requestId:"syn-c0",mode:"REPLY",personId:"syn-taker",
   name:"The Undertaker",ringName:"The Undertaker",gimmick:"GOTHIC_ICON",alignment:"FACE",
   promotionName:"Chaotic Wrestling Alliance",
   voiceDirection:wrestlerVoiceDirection("syn-taker","The Undertaker","GOTHIC_ICON"),
   personality:"LEADER",traits:["Company Soldier","Mentor"],
   careerStage:"VETERAN",careerAmbition:"Find a stable home",
   morale:71,trust:68,professionalism:96,
   kind:"TITLE_AMBITION",decision:"TALK",status:"ANSWERED",
   relevantTitle:"CWA World Championship",partnerName:"Gunther",
   evidence:{},
   activeProgramme:{format:"SOLO",otherNames:null,heat:78},
   interveningEvents:[{showName:"CWA Weekly",kind:"SEGMENT",result:"FEATURED",crowdBand:"HOT"}],
   previous:[{kind:"CREATIVE",decision:"TALK",status:"ANSWERED"}],
   canonicalFallback:"Fair enough. I'll keep trying to earn that opportunity."
  },
  {
   key:"r1",requestId:"syn-c1",mode:"REPLY",personId:"syn-punk",
   name:"CM Punk",ringName:"CM Punk",gimmick:"REBEL",alignment:"FACE",
   promotionName:"Chaotic Wrestling Alliance",
   voiceDirection:wrestlerVoiceDirection("syn-punk","CM Punk","REBEL"),
   personality:"VOLATILE",traits:["Hothead","Spotlight Hungry"],
   careerStage:"VETERAN",careerAmbition:"Headline major shows",
   morale:44,trust:34,professionalism:72,
   kind:"TRUST_CHECK_IN",decision:"TALK",status:"BROKEN",
   evidence:{},
   interveningEvents:[],
   previous:[{kind:"CREATIVE",decision:"PROMISE_SEGMENT",status:"BROKEN"}],
   canonicalFallback:"You made me a booking promise and didn't deliver. I won't forget."
  },
  {
   key:"m2",requestId:"syn-c2",mode:"INCOMING",personId:"syn-mjf",
   name:"MJF",ringName:"MJF",gimmick:"ARROGANT_ACE",alignment:"HEEL",
   promotionName:"Chaotic Wrestling Alliance",
   voiceDirection:wrestlerVoiceDirection("syn-mjf","MJF","ARROGANT_ACE"),
   personality:"POLITICIAN",traits:["Politician","Spotlight Hungry"],
   careerStage:"PRIME",careerAmbition:"Headline major shows",
   morale:43,trust:46,professionalism:78,
   kind:"LOSS_STREAK",decision:null,status:"PENDING",
   evidence:{observedLosses:3},
   activeProgramme:{format:"RIVALRY",otherNames:"Bron Breakker",heat:81},
   interveningEvents:[],
   previous:[],
   canonicalFallback:"I've taken 3 losses lately. I can handle losing, but where's the story going?"
  },
  {
   key:"r3",requestId:"syn-c3",mode:"REPLY",personId:"syn-storm",
   name:"Toni Storm",ringName:"Toni Storm",gimmick:"ECCENTRIC",alignment:"HEEL",
   promotionName:"Chaotic Wrestling Alliance",
   voiceDirection:wrestlerVoiceDirection("syn-storm","Toni Storm","ECCENTRIC"),
   personality:"POLITICIAN",traits:["Politician","Spotlight Hungry"],
   careerStage:"PRIME",careerAmbition:"Championship opportunity",
   morale:54,trust:55,professionalism:84,
   kind:"GIMMICK_PITCH",decision:"CONSIDER_REPACKAGE",status:"ANSWERED",
   evidence:{observedMatchShows:4,averageCrowd:51},
   interveningEvents:[],previous:[],
   canonicalFallback:"I'm open to a new direction. Pitch a specific character below; I still need to agree."
  }
 ];
 for(const item of items){
  if(!complexWrestlerDialogue({kind:item.kind,status:item.status,trust:item.trust,morale:item.morale,managementCase:false,previous:item.previous}))
   throw new Error("Synthetic complex fixture item unexpectedly routed to routine: "+item.key);
 }
 const route=openAiIncentiveModel("DIALOGUE");
 const chatBody=buildWrestlerCorrespondenceBatchPayload(items);
 const requestBody=buildIncentiveEditorialRequest(route,chatBody);
 return {
  surface:"COMPLEX_DIALOGUE" as const,
  provider:"OPENAI_INCENTIVE" as const,
  route,
  items,
  chatBody,
  requestBody,
  validate:(decoded:unknown)=>validateWrestlerCorrespondenceBatch(items,decoded)
 };
}

export function syntheticStaffSurface(){
 const facts:StaffMeetingFacts={
  renewals:[{personName:"Samoa Joe",weeksRemaining:3}],
  activeProgrammes:2,repeatedProgrammes:1,medicalRisks:1,medicalExample:"AJ Styles",
  fatigueConcerns:1,recentMatches:6,recentShows:1,recentDisqualifications:1,
  scoutLeads:[{name:"Leo Finch"},{name:"Marcus Vale"}],
  nextShow:{name:"The Lottery",weekIndex:45,premium:true,venue:"River Market Arena",venueCost:32000,venueSuitability:84},
  featuredProgramme:{
   sideA:"Bron Breakker",sideB:"MJF",programmeFormat:"RIVALRY",heat:81,
   lastKind:"MATCH",lastWeekIndex:41,lastWinnerSide:"A",lastMatchWinnerSide:"A",
   lastMatchWeekIndex:41,directionChoice:"PURSUE_REMATCH",directionWeekIndex:41,
   laterMatch:false,laterAngle:false
  }
 };
 const anchors:ConsultationAnchor[]=[
  {
   key:"staff-CREATIVE",role:"CREATIVE",staffName:"Emilia Fox",personality:"AMBITIOUS",
   specialism:"Long-term rivalries",
   observation:"Bron Breakker and MJF stand at 81/100 heat after Breakker won clean; The Lottery is four weeks out.",
   nextStep:"Build the next chapter toward The Lottery without burning out the match.",
   options:contextualConsultationOptions("CREATIVE",facts),target:"programmes"
  },
  {
   key:"staff-TALENT_MANAGER",role:"TALENT_MANAGER",staffName:"Gordon Hale",personality:"PATIENT",
   specialism:"Contract structure",
   observation:"Samoa Joe has 3 weeks left on his contract while operating costs already exceed weekly commercial income.",
   nextStep:"Review Samoa Joe's actual contract dates and terms before committing.",
   options:contextualConsultationOptions("TALENT_MANAGER",facts),target:"contracts",
   financialEvidence:{weeklyCommercialIncome:145000,weeklyCommittedCosts:169000,operatingRoomBeforeEvents:-24000}
  },
  {
   key:"staff-MEDICAL",role:"MEDICAL",staffName:"Dr Evelyn Hart",personality:"FRANK",
   specialism:"Workload management",
   observation:"AJ Styles carries an active medical restriction and roster fatigue concerns remain high ahead of The Lottery.",
   nextStep:"Keep medical clearance restrictions in force and monitor fatigue.",
   options:contextualConsultationOptions("MEDICAL",facts),target:"roster"
  }
 ];
 const route=openAiIncentiveModel("STAFF");
 const chatBody={
  max_completion_tokens:2200,
  response_format:consultationResponseFormat(anchors),
  messages:consultationMessages(anchors,true)
 };
 const requestBody=buildIncentiveEditorialRequest(route,chatBody);
 return {
  surface:"STAFF" as const,
  provider:"OPENAI_INCENTIVE" as const,
  route,
  anchors,
  chatBody,
  requestBody,
  validate:(decoded:unknown)=>validateConsultation(anchors,decoded,true)
 };
}

export function syntheticPublicMediaSurfaces(){
 const stories:WeeklyStory[]=[
  {
   id:"title:cwa:show-42:m6",year:1,week:42,desk:"OFFICIAL",certainty:"CONFIRMED",
   sourceKind:"TITLE",promotionId:"cwa",promotionName:"Chaotic Wrestling Alliance",
   showId:"show-42",showName:"The Lottery",
   title:"The Undertaker wins the CWA World Championship at The Lottery",
   summary:"The Undertaker pinned Gunther in 17 minutes at The Lottery to capture the CWA World Championship and end Gunther's 31-week reign.",
   priority:100
  },
  {
   id:"wild:cwa:42:odd-couple",year:1,week:42,desk:"DIRT",certainty:"SPECULATION",
   sourceKind:"ANGLE",promotionId:"cwa",promotionName:"Chaotic Wrestling Alliance",
   showId:"show-42",showName:"The Lottery",
   title:"Could Gunther and R-Truth ever coexist as an unlikely tag team?",
   summary:"After R-Truth misread Gunther's championship briefing in a backstage segment at The Lottery, fans are joking about whether the purist and the joker could share a corner.",
   priority:31
  }
 ];
 const awards:VerifiedHotTagAward[]=[{
  year:1,week:42,kind:"MATCH",promotionId:"cwa",showId:"show-42",slotId:"m6",
  personIds:["syn-taker","syn-gunther"],peopleNames:["The Undertaker","Gunther"]
 }];
 const anchors=weeklyEditorialAnchors(stories,awards,[],[
  "Another week, another predictable main event."
 ]);
 const route=openAiIncentiveModel("MEDIA");
 const chatBody={
  max_completion_tokens:2800,
  response_format:weeklyEditorialResponseFormat(anchors),
  messages:weeklyEditorialMessages(anchors,true)
 };
 const requestBody=buildIncentiveEditorialRequest(route,chatBody);
 return {
  surface:"PUBLIC_MEDIA" as const,
  surfaces:["WIRE","DIRT_SHEETS","HOT_TAG"] as const,
  provider:"OPENAI_INCENTIVE" as const,
  route,
  stories,
  anchors,
  chatBody,
  requestBody,
  validate:(decoded:unknown)=>{
   const detailed=validateWeeklyEditorialDetailed(anchors,decoded,true);
   const hotTagThreads=anchors.map(a=>({
    storyId:a.story.id,
    desk:a.story.desk,
    posts:weeklyHotTagThread(a.story,detailed.copy[a.story.id])
   }));
   return {...detailed,hotTagThreads};
  }
 };
}
