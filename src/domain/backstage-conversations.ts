import type {WrestlerPersonality} from "./wrestler-personality.js";
import {privateWrestlerRequest,privateWrestlerReply,privateConversationCallback,backstageReplyTones,hasNamedRequestVoice,speakerTemperament,type PrivateConversationContext,type PrivateWrestlerSpeaker} from "./wrestler-editorial-voice.js";
/** Text is presentation; request, decision and certified match evidence are gameplay. */
import {managementContractHorizon,managementWeek,type BackstageManagementContext}
 from "./backstage-management-context.js";
export type BackstageKind="CONTRACT"|"MORALE"|"MOMENTUM"|"CREATIVE"|"PARTNERSHIP"|"ROLE_USAGE"|"GIMMICK_PITCH"|"TAG_TEAM_PITCH"|"MENTORSHIP_PITCH"|"RIVALRY_PITCH"|"TEAM_MOMENT"|"MEDICAL_SUPPORT"|"BOOKING_OMISSION"|"LOSS_STREAK"|"TITLE_AMBITION"|"TRUST_CHECK_IN"|"MOMENTUM_OPPORTUNITY"|"REST_REQUEST";
export type BackstageDecision="TALK"|"DECLINE"|"PROMISE_APPEARANCE"|
 "PROMISE_SEGMENT"|"PROMISE_FEATURED"|"PROMISE_TITLE_MATCH"|"EXPLORE_RENEWAL"|"MEDIATE"|
 "CONSIDER_REPACKAGE"|"KEEP_CHARACTER"|"EXPLORE_TEAM"|"EXPLORE_MENTORSHIP"|"EXPLORE_RIVALRY"|"NOT_NOW"|"AGREE_REST";
export const BACKSTAGE_CHOICES:Record<BackstageKind,readonly BackstageDecision[]>={
 CONTRACT:["EXPLORE_RENEWAL","TALK","DECLINE"],
 MORALE:["PROMISE_APPEARANCE","TALK","DECLINE"],
 MOMENTUM:["PROMISE_APPEARANCE","TALK","DECLINE"],
 MOMENTUM_OPPORTUNITY:["PROMISE_APPEARANCE","PROMISE_SEGMENT","TALK","DECLINE"],
 CREATIVE:["PROMISE_SEGMENT","TALK","DECLINE"],
 PARTNERSHIP:["MEDIATE","TALK","DECLINE"],
 ROLE_USAGE:["PROMISE_FEATURED","TALK","DECLINE"],
 GIMMICK_PITCH:["CONSIDER_REPACKAGE","KEEP_CHARACTER"],
 TAG_TEAM_PITCH:["EXPLORE_TEAM","NOT_NOW"],
 MENTORSHIP_PITCH:["EXPLORE_MENTORSHIP","NOT_NOW"],
 RIVALRY_PITCH:["EXPLORE_RIVALRY","NOT_NOW"],
 TEAM_MOMENT:[],
 MEDICAL_SUPPORT:["TALK","DECLINE"],
 BOOKING_OMISSION:["PROMISE_APPEARANCE","TALK","DECLINE"],
 LOSS_STREAK:["TALK","PROMISE_APPEARANCE","DECLINE"],
 TITLE_AMBITION:["PROMISE_TITLE_MATCH","TALK","DECLINE"],
 TRUST_CHECK_IN:["TALK","DECLINE"],
 REST_REQUEST:["AGREE_REST","TALK","DECLINE"],
};
export const BACKSTAGE_LABELS:Record<BackstageDecision,string>={
 TALK:"Hear them out",DECLINE:"Turn down request",
 PROMISE_APPEARANCE:"Promise an in-ring appearance",
 PROMISE_SEGMENT:"Promise time for a promo or angle",
 PROMISE_FEATURED:"Promise a featured match",
 PROMISE_TITLE_MATCH:"Promise a title opportunity",
 CONSIDER_REPACKAGE:"Explore a different character",
 KEEP_CHARACTER:"Keep the current character",
 EXPLORE_TEAM:"Explore a tag partnership",
 EXPLORE_MENTORSHIP:"Explore a mentoring partnership",
 EXPLORE_RIVALRY:"Explore a rivalry programme",
 NOT_NOW:"Not right now",
 AGREE_REST:"Agree a short rest",
 EXPLORE_RENEWAL:"Discuss new contract terms",MEDIATE:"Mediate backstage",
};
export function backstageDecisionEffect(kind:BackstageKind,decision:BackstageDecision){
 if(!BACKSTAGE_CHOICES[kind]?.includes(decision))
  throw new Error("This wrestler request does not offer that response");
 // Conversation engagement alone cannot award competitive stats.
 return {moraleDelta:0,
  promise:["PROMISE_APPEARANCE","PROMISE_SEGMENT","PROMISE_FEATURED","PROMISE_TITLE_MATCH","AGREE_REST"].includes(decision),
  status:(decision==="DECLINE"||decision==="KEEP_CHARACTER"||decision==="NOT_NOW")?"DECLINED" as const:
   ["PROMISE_APPEARANCE","PROMISE_SEGMENT","PROMISE_FEATURED","PROMISE_TITLE_MATCH","AGREE_REST"].includes(decision)?
    "PROMISED" as const:"ANSWERED" as const};
}
type BackstageMessageEvidence={
 observedMatchShows?:number|null;averageCrowd?:number|null;
 partnerName?:string;verifiedTagShows?:number|null;averageExecution?:number|null;
 workingVerifiedShows?:number|null;workingTrustDelta?:number|null;
 verifiedSinglesShows?:number|null;professionalTrust?:number|null;
 observedAbsentWeeks?:number|null;observedLosses?:number|null;
 relevantTitle?:string|null;
 managementContext?:BackstageManagementContext|null;
 careerStage?:"PROSPECT"|"PRIME"|"VETERAN"|"SPECIAL_ATTRACTION"|null;
 createdWeekIndex?:number|null;personality?:WrestlerPersonality;
 /** Saved on the request (MPR11.9 3.6): older requests keep their exact words. */
 personalityBank?:boolean;
 priorConversation?:PrivateConversationContext;
};
/** MPR11.9 3.6: each personality asks in its own way. Mixed with the
 * standard lines for requests saved with personality_bank. Text only. */
const personalityRequests:Record<WrestlerPersonality,Partial<Record<BackstageKind,readonly string[]>>>={
 LEADER:{
  MORALE:["The locker room watches how people like me are used. Right now the message isn't a good one.",
   "I can carry a lot here, but I need to know the plan includes me."],
  MOMENTUM:["Give me something with weight and I'll bring the others up with me.",
   "We've drifted. Put me in a match that sets the tone for the card."],
  CREATIVE:["Let me open the show on the microphone. I can set the stakes for everyone else.",
   "I'd like a segment that gives the card some direction. I can do that for you."],
  BOOKING_OMISSION:["The younger ones are asking why I'm not on the card. I don't have an answer for them.",
   "If I'm sitting out, give me a reason I can explain to the room."],
  LOSS_STREAK:["I'll lose for the good of the show. I need to know it's building to something.",
   "These losses should make someone else look good. Tell me who we're building."],
  TITLE_AMBITION:["I want the title picture to mean something here. Let me help make it matter.",
   "Put me back in the hunt. A champion needs someone credible to beat."],
  CONTRACT:["I'd like to stay and keep building this place. Can we talk terms?",
   "Before my deal ends, tell me what role you see for me in the room."]},
 POLITICIAN:{
  MORALE:["Let's be honest with each other. My value isn't showing up on your cards.",
   "Other offices would use me better. I'd rather it was yours."],
  MOMENTUM:["My stock is dropping, and that hurts both of us. Let's fix it.",
   "Put me somewhere visible. The rest takes care of itself."],
  CREATIVE:["I'm wasted without a microphone. Give me five minutes and a camera.",
   "A good promo from me sells tickets. You know that."],
  BOOKING_OMISSION:["Being left off the card looks like a message. I'd like to know if it is one.",
   "People are noticing I'm not on the shows. That isn't good for either of us."],
  LOSS_STREAK:["I'll take a loss when it pays me back later. When does it pay me back?",
   "Every loss needs a return on it. I'm not seeing one."],
  TITLE_AMBITION:["You know I'd carry that belt well. What would it take?",
   "The title should be around the waist of someone who can sell it. Let's talk."],
  CONTRACT:["My deal's nearly up and I've had calls. I'd prefer to hear your offer first.",
   "Let's talk numbers before somebody else does."]},
 LOYALIST:{
  MORALE:["I've stuck with this place. I'd like to feel that counts for something.",
   "I'm not going anywhere. I just want to feel part of the plan again."],
  MOMENTUM:["I'll work wherever you need me. I'd just like a chance to build something.",
   "I want to help this company win. Give me a match that does that."],
  CREATIVE:["I'd like a moment to tell people why I'm still here. It might mean something to them.",
   "Can I have a segment? I want the crowd to know who I am."],
  BOOKING_OMISSION:["I keep showing up ready. I'd love to be on the next card.",
   "I'm not complaining, I promise. I'd just like to be useful again."],
  LOSS_STREAK:["I'll keep doing the job. I'd like to know there's a turn in the story somewhere.",
   "I don't mind losing for the company. I'd like it to lead somewhere."],
  TITLE_AMBITION:["Winning that title here would mean the world to me. Is there a path?",
   "I'd love to earn another chance at the belt for this company."],
  CONTRACT:["I want to stay. Can we sort the next deal before it runs out?",
   "This is home for me. Let's talk about keeping it that way."]},
 VOLATILE:{
  MORALE:["I'm fed up. Tell me straight what you think of me.",
   "Something has to change. I'm not sitting quiet much longer."],
  MOMENTUM:["I'm going stale out there. Give me something real.",
   "Stop parking me. Put me in a fight."],
  CREATIVE:["Hand me a microphone. I've got plenty to say.",
   "Let me loose for one segment. No script."],
  BOOKING_OMISSION:["Another card without me. Why?",
   "I'm ready every week and you keep leaving me home. Explain it."],
  LOSS_STREAK:["I'm done losing for nothing. Where's this going?",
   "One more pointless loss and I'll stop pretending I'm fine with it."],
  TITLE_AMBITION:["I want that belt. Put me in front of it.",
   "Give me the shot. I'll do the rest."],
  CONTRACT:["My deal's nearly done. Make me an offer or don't.",
   "I want an answer on my contract. Not next month. Now."]},
 CRAFT_PURIST:{
  MORALE:["I don't need the spotlight. I need matches that let me do the work properly.",
   "I'm not enjoying the work right now. I'd like to understand why I'm being used this way."],
  MOMENTUM:["Give me an opponent who can go and enough time to tell a story.",
   "I'd like a match with room to build. Short matches aren't helping me."],
  CREATIVE:["I'd rather show it in the ring than talk about it. Give me a match with a purpose.",
   "If I'm going to talk, let it set up a match people want to see."],
  BOOKING_OMISSION:["I'm losing sharpness sitting out. I need matches to stay at my best.",
   "Ring rust is real. Can you get me on the card?"],
  LOSS_STREAK:["I don't mind the losses. I mind when they don't make sense in the story.",
   "If I'm losing, let the match show why. Right now it doesn't."],
  TITLE_AMBITION:["I'd like a title match with the time to make it great.",
   "I think I've earned a championship match on the quality of the work."],
  CONTRACT:["I'd like to keep working here if the matches are right. Can we talk?",
   "Before my deal ends, I'd like to know what kind of matches you have in mind for me."]}
};
function canonicalBackstageMessage(kind:BackstageKind,evidence?:BackstageMessageEvidence,requestId=""){
 // Pure, deterministic conversational inflection; never generate a new
 // message just because a wrestler thread is reopened.
 let hash=0;
 for(const ch of requestId)hash=(Math.imul(hash,31)+ch.charCodeAt(0))|0;
 const voice=requestId?Math.abs(hash%3):0;
 const partner=evidence?.partnerName??"that wrestler";
 const management=evidence?.managementContext;
 if(kind==="REST_REQUEST")return evidence?.careerStage==="VETERAN"?
  "I can still go, but these weeks are adding up. Give me a short break so I can come back ready.":
  "I'm feeling the schedule. Can we agree a short break and then review where I fit on the card?";
 if(kind==="CONTRACT"&&(management?.merchandiseGross??0)>0){
  const amount="$"+management!.merchandiseGross!.toLocaleString("en-GB");
  return evidence?.personality==="LOYALIST"?
   "I want to stay. The merch tied to my appearances took "+amount+" recently. Could we talk about what that means for the next deal?":
   "The sales tied to my appearances brought in "+amount+" recently. I'd like that run to count when we discuss the next deal.";
 }
 if(kind==="CREATIVE"&&management?.managerId&&evidence?.partnerName)
  return evidence?.personality==="CRAFT_PURIST"?
   "I'd like "+partner+" to handle the talking next time. Give me the ring and let the two jobs complement each other.":
   "I'd like "+partner+" beside me for the next character segment. We can give the crowd a better reason to get behind this act.";
 if(kind==="BOOKING_OMISSION"&&evidence?.personality==="LEADER"&&evidence.observedAbsentWeeks)
  return "I've missed "+evidence.observedAbsentWeeks+
   " weeks. If there's room on the card, put me with someone who could use an experienced hand.";
 if(kind==="ROLE_USAGE"&&evidence?.personality==="POLITICIAN"&&(evidence.observedMatchShows??0)>=4)
  return "I've worked "+evidence.observedMatchShows+" shows. Can we talk about where you see me on the card?";
 if(kind==="TRUST_CHECK_IN"&&evidence?.personality==="LOYALIST")
  return "I want things to work here. Can we talk through what happened before we make another promise?";
 if(kind==="LOSS_STREAK"&&evidence?.personality==="VOLATILE"&&evidence.observedLosses)
  return "That's "+evidence.observedLosses+" losses. I need to know where you're taking this before the next show.";
 if(kind==="PARTNERSHIP"&&evidence?.personality==="CRAFT_PURIST"&&(evidence.workingVerifiedShows??0)>1)
  return "I've worked with "+partner+" on "+evidence.workingVerifiedShows+
   " shows. Can we work through how we put the match together before we go out again?";
 if(kind==="CONTRACT"&&management){
  const opening=management.strongMatches>=2?
   "We've had a good run lately. I'd like to know how much further we can take it together.":
   "Can we talk about what comes next for me here?";
  return opening+" "+managementContractHorizon(management)+
   (management.programmeId?" I'd like to know what that means for my story.":"");
 }
 if(kind==="MOMENTUM_OPPORTUNITY"){
  if(management?.organicSupport&&evidence?.careerStage==="PROSPECT")return evidence?.personality==="VOLATILE"?
   "They were behind me even when I lost. Put me in there again while they still want to see more.":
   "I'm hearing the crowd come with me, even in defeat. Could I earn a bigger spot on the next card?";
  if(evidence?.careerStage==="PROSPECT")return "Thanks for the run you've given me. The last few shows felt like a step forward. Could I show you what I can do with a bigger part?";
  if(evidence?.careerStage==="VETERAN")return "That crowd still likes a good night's wrestling. We've given them a couple lately. Give me something with stakes and I'll make it count.";
  if(evidence?.careerStage==="SPECIAL_ATTRACTION")return "Those appearances got people talking. Let's make the next one feel like an occasion.";
  return [
   "Did you hear them out there? I'm enjoying this run. I think we can give the crowd something bigger next.",
   "The last couple of matches clicked. I'd love a match with stakes or a chance to tell the crowd what I want next.",
   "We've got the room with us lately. I'd like more responsibility on the show while we've got their attention."
  ][voice]!;
 }
 // Rivalry pitches are preserved at their original request, but the
 // wrestler can speak about the *certified number of shared shows* that
 // actually justified that message. Never borrow future matches or current
 // heat when re-opening an archived conversation.
 if(kind==="RIVALRY_PITCH"&&evidence?.partnerName&&
  Number.isSafeInteger(evidence.verifiedSinglesShows)&&
  evidence.verifiedSinglesShows!>=2&&evidence.verifiedSinglesShows!<=52){
  const count=evidence.verifiedSinglesShows!;
  return [
   "I've wrestled "+partner+" on "+count+" different shows. People have been paying attention. Can we build a proper rivalry?",
   partner+" and I have met on "+count+" shows now. There's a story in that history, if you let us tell it. How about a rivalry?",
   "The audience has seen me against "+partner+" across "+count+" shows. I'd rather give them a reason for the next meeting. Let's build a rivalry?"
  ][voice]!;
 }
 const alternatives:Partial<Record<BackstageKind,string[]>>={
  CONTRACT:["My deal is nearly up. Can we talk about what happens next?",
   "My contract's coming up. I need to know where I stand with you.",
   "I'd rather hear the plan before my deal runs out. Can we talk?"],
  MORALE:["I'm not happy with how things are going. I need to feel valued.",
   "I want to matter here. Right now I'm struggling to see how I fit.",
   "We need a chat. This isn't the run I imagined."],
  MOMENTUM:["I've lost momentum. Can you get me back in the ring?",
   "I'm slipping off the radar. I'd love a match I can get my teeth into.",
   "The buzz has gone quiet. What's the plan for me?"],
  CREATIVE:["I need more of a voice on this show. Can I get some mic time or an angle?",
   "Let me show some personality out there. I've got more than another entrance.",
   "Give me a story or something worthwhile to say."],
  PARTNERSHIP:["Our tag work with "+partner+" has slipped. Can we talk about fixing it?",
   "Something isn't right between me and "+partner+". I'd rather sort it out.",
   "I'm not asking to break up with "+partner+". I want this partnership to work."],
  ROLE_USAGE:["My deal says I should feature near the top. I've done the matches. Where's the spot?",
   "I signed to be a big part of the show, not an afterthought. Where's my featured match?",
   "I've done my part in the ring. The featured spot we agreed on hasn't happened."],
  RIVALRY_PITCH:["There's something there with "+partner+". The crowd feels it. Can we build a rivalry?",
   "Every time I face "+partner+", there's an edge to it. We could make a proper story.",
   "Give me a programme with "+partner+". We've shown the spark in our matches."],
  MENTORSHIP_PITCH:[
   "I've been working with "+partner+". There's a lot of potential there. I could help them develop if you let us work together.",
   partner+" has something worth nurturing. We've worked well together, and I want to help bring them through.",
   "I've seen what "+partner+" can do in the ring. Give us a few opportunities together and I'll help them learn."],
  TEAM_MOMENT:["The tag chemistry with "+partner+" is clicking. Let's keep building.",
   "That felt good out there with "+partner+". We're understanding each other.",
   "I think "+partner+" and I have something special together."],
  TAG_TEAM_PITCH:["We have chemistry with "+partner+". Could we make this team official?",
   "I reckon "+partner+" and I could be a real team. What do you say?",
   "We have put the work in as a pair. Let's give the team a name."],
  GIMMICK_PITCH:["The crowd response has been cold. Maybe a different character could work?",
   "I'm not getting through to the audience with this character. Got another idea?",
   "This version of me isn't clicking. Could we agree on a new direction?"],
  MEDICAL_SUPPORT:["That injury has me on the sidelines. Can we talk about a plan for my return?",
   "Recovery isn't fun. I'd like to know you'll still have a place for me when I'm cleared.",
   "I'm doing the rehab work. Just don't forget about me while I'm out."],
  BOOKING_OMISSION:["It's been a while since I appeared on a show. Is there still a place for me?",
   "I keep seeing cards without my name on them. Can we change that?",
   "I'm ready to wrestle, but I need to be booked first. What's the plan?"],
  LOSS_STREAK:["I've taken a run of losses lately. I can handle losing, but where's the story going?",
   "Another match, another loss. Tell me there's a direction to this.",
   "I'm not afraid to put someone over. I don't want it to become my whole career."],
  TITLE_AMBITION:["I had a shot at "+(evidence?.relevantTitle??"the championship")+". I want to earn another.",
   "That title match still stays with me. Is there a path back into the picture?",
   "I've tasted a championship chance. I'm not done chasing that belt."],
  TRUST_CHECK_IN:["I remember that booking promise you made. It never happened. We need to talk.",
   "You gave me your word and it fell through. Can I get a straight answer this time?",
   "It's hard to put that missed promise behind us. Can we clear the air?"]
 };
 // Use the wrestler's career stage when THIS request was written, never
 // their latest status. Their archived words must not change as they age.
 const stage=evidence?.careerStage;
 const title=evidence?.relevantTitle??"the championship";
 const careerVoices:Partial<Record<BackstageKind,string[]>>=
  stage==="PROSPECT"?{
   BOOKING_OMISSION:[
    "I'm still learning, but I can't grow sitting out every show. Can I get an opportunity?",
    "I know I have to earn my spot. Give me the chance to show what I've got.",
    "I'm not asking to headline. I need some ring time to prove myself."],
   MOMENTUM:[
    "I'm trying to build a name here, and the momentum has stalled. Can I get a match?",
    "I feel like I'm losing the chance to break through. What's the next step?",
    "Every young wrestler needs a run of chances. Mine seem to have dried up."],
   CREATIVE:[
    "I'm still finding my voice. Could I get a promo or angle to show some personality?",
    "Give me a moment on the microphone. I want people to remember me.",
    "There's more to me than what we've shown. Can we work on my character?"],
   TITLE_AMBITION:[
    "That chance at "+title+" showed me how far I've got to go. I want to earn another.",
    "I'm still making a name for myself, but I haven't forgotten "+title+".",
    "I got close to "+title+". Next time I want to be ready."]
  }:stage==="VETERAN"||stage==="SPECIAL_ATTRACTION"?{
   BOOKING_OMISSION:[
    "I've been around long enough to know when I'm being left off the card. What's the plan?",
    "I don't need every spotlight, but I still have something to offer out there.",
    "If my experience matters here, let me put it to use. Is there a place for me?"],
   MOMENTUM:[
    "I've weathered cold stretches before. Give me something worth sinking my teeth into.",
    "A veteran can still turn a crowd around. I just need the opportunity.",
    "I know how fast people move on. I'd rather give them a reason to remember."],
   CREATIVE:[
    "I've got stories to tell and enough experience to make a promo matter. Can we use it?",
    "I've worked too long to just make the entrance. Give me something to say.",
    "There may be a younger name I can elevate. But give us a story worth telling."],
   TITLE_AMBITION:[
    "At this stage, chances at "+title+" mean something. I'd like another shot.",
    "I remember coming close to "+title+". I'm not ready to close that chapter.",
    "I've put years into this business. Another opportunity at "+title+" matters."]
  }:stage==="PRIME"?{
   BOOKING_OMISSION:[
    "These are important years of my career. I need to be on the card.",
    "I should be building something right now, not watching the show pass by.",
    "I've put the work in to get here. What's our next move?"],
   MOMENTUM:[
    "I've got the tools right now, but we're losing momentum. Let's turn it around.",
    "The crowd knows what I can do. I need a direction they can get behind.",
    "I don't want this run to slip away while I'm in my prime."],
   TITLE_AMBITION:[
    "I should be right in the picture for "+title+". Can we talk about it?",
    "That shot at "+title+" wasn't enough. I want to work my way back.",
    "These are the years I need to make count. "+title+" is still on my mind."]
  }:{};
 // An existing conversation must always reopen with exactly the same words.
 // Only requests created from Year 1 Week 19 onwards use the wider voice bank.
 const newConversation=Number.isSafeInteger(evidence?.createdWeekIndex)&&
  evidence!.createdWeekIndex!>=18;
 const extra:Partial<Record<BackstageKind,string[]>>={
  CONTRACT:[
   "I need to plan the next few months. Am I still part of this place?",
   "I'd like a straight answer on my future before the clock runs out.",
   "There's still work I want to do here. Can we talk proper terms?"],
  MORALE:[
   "I don't need every main event. I need to feel there's a plan for me.",
   "I'm showing up every week, but I'm not feeling heard. What changes?",
   "I can keep my head down, or we can actually talk about this."],
  CREATIVE:[
   "I've got a character the crowd hasn't seen yet. Give me a chance to pitch it.",
   "Can I do something more interesting than stand there and nod?",
   "Give me five minutes and a microphone. I want to earn that moment."],
  PARTNERSHIP:[
   "I know "+partner+" and I can put on a great match. That doesn't mean we're clicking backstage.",
   "We can work professionally, but things with "+partner+" have become tense. Can you help?",
   "It's not about splitting the team. It's about how "+partner+" and I work together."],
  BOOKING_OMISSION:[
   "I didn't sign up to become a permanent observer. Give me something useful.",
   "If you're not using me, can you at least tell me what I'm working towards?",
   "I'm fresh, I'm ready, and I'm watching everyone else get the call."],
  LOSS_STREAK:[
   "I can take a loss. I can't sell a story that goes nowhere every week.",
   "Putting people over is one thing. Becoming everyone's warm-up act is another.",
   "Give these defeats some meaning or the crowd will stop caring."],
  ROLE_USAGE:[
   "We agreed I'd be featured. I'm asking what that promise means now.",
   "I'm delivering what I signed up for. Are we keeping our side of the deal?",
   "I don't need a guaranteed win, but I do need the opportunity we discussed."],
  MOMENTUM:[
   "I'm not looking for a shortcut. I need something worth building on.",
   "The reactions have cooled off. Can we give the crowd a reason to care?",
   "Let me wrestle my way out of this slump."],
  TITLE_AMBITION:[
   "That title opportunity is still on my mind. What's my route back?",
   "I can earn another chance. Just tell me what the climb looks like.",
   "I'm not demanding a belt. I'm asking for a path to compete for it."]
 };
 const standard=careerVoices[kind]??alternatives[kind];
 if(standard){
  if(!newConversation)return standard[voice]!;
  const expanded=[...standard,...(extra[kind]??[])];
  return expanded[Math.abs(hash)%expanded.length]!;
 }
 switch(kind){
  case "CONTRACT":return "My deal is nearly up. Can we talk about what happens next?";
  case "MORALE":return "I'm not happy with how things are going. I need to feel valued.";
  case "MOMENTUM":return "I've lost momentum. Can you get me back in the ring?";
  case "CREATIVE":return "I need more of a voice on this show. Can I get some mic time or an angle?";
  case "PARTNERSHIP":return "Our tag work has slipped with "+
   (evidence?.partnerName??"my partner")+". After "+
   (evidence?.workingVerifiedShows??"several")+" matches, "+
   "our working trust took a hit. Can we sort it out?";
  case "ROLE_USAGE":return "My contract says I should feature near the top of the card. I've worked the matches, but where's that promised spot?";
  case "RIVALRY_PITCH":return "We have something with "+
   (evidence?.partnerName??"that opponent")+". The crowd has responded across "+
   (evidence?.verifiedSinglesShows??"multiple")+" singles shows"+
   (evidence?.averageCrowd!==null&&evidence?.averageCrowd!==undefined?
    " (average "+evidence.averageCrowd+"/100)":"")+
   ". We trust each other to make it work. Want to build a rivalry?";
  case "MENTORSHIP_PITCH":return "I've worked "+
   (evidence?.verifiedTagShows??"several")+" matches alongside "+
   (evidence?.partnerName??"a young wrestler")+
   ". They've got real potential. I'd like to help them improve by working together.";
  case "TEAM_MOMENT":return "The tag chemistry with "+
   (evidence?.partnerName??"my partner")+
   " is clicking. Two strong shows together — the crowd and locker room can feel it.";
  case "TAG_TEAM_PITCH":return "We've got chemistry in the ring with "+
   (evidence?.partnerName??"my partner")+". We have been tearing it up together ("+
   (evidence?.verifiedTagShows??"several")+" matches so far). Could we make it official?";
  case "GIMMICK_PITCH":return "The crowd response has been cold across "+
   (evidence?.observedMatchShows??"several")+" recent appearances"+
   (evidence?.averageCrowd!==null&&evidence?.averageCrowd!==undefined?
    " (average "+evidence.averageCrowd+"/100)":"")+
   ". Maybe a different character could work? I'm open to hearing a pitch.";
 }
 return "I have something I want to discuss backstage.";
}

/** Optional subject-aware dialogue changes no outcomes, promises or World state. */
const topicManagerReplies:Partial<Record<BackstageKind,Partial<Record<"TALK"|"DECLINE",string>>>>={
 CONTRACT:{
  TALK:"Let's talk about your deal and what you'd want next. Nothing is signed yet.",
  DECLINE:"I can't offer new terms right now. I won't pretend otherwise."},
 MORALE:{
  TALK:"Tell me what's been bothering you. I'd rather hear it properly than guess.",
  DECLINE:"I've heard how you feel, but I can't make that commitment today."},
 MOMENTUM:{
  TALK:"I can see the run has cooled. Tell me how you'd like to get moving again.",
  DECLINE:"I can't give you a new booking commitment just yet."},
 CREATIVE:{
  TALK:"Walk me through your idea. Let's see whether it works for the show.",
  DECLINE:"I don't see room for that direction on our cards right now."},
 PARTNERSHIP:{
  TALK:"Tell me what's gone wrong between you two before we decide anything.",
  DECLINE:"I'm not stepping into this dispute right now. That's the decision."},
 ROLE_USAGE:{
  TALK:"You're right to ask about the role we agreed. Let's review those bookings.",
  DECLINE:"I hear your frustration about the featured spot. I can't promise a change."},
 MEDICAL_SUPPORT:{
  TALK:"How is recovery going? Your health comes before any return to the ring.",
  DECLINE:"I can't offer a return plan while medical clearance is outstanding."},
 BOOKING_OMISSION:{
  TALK:"I know you've been off the card. Let's talk about how to use you properly.",
  DECLINE:"I can't promise you a match on our next cards."},
 LOSS_STREAK:{
  TALK:"Those losses haven't gone unnoticed. Tell me where you think we go next.",
  DECLINE:"I hear you about the losses, but I'm not changing your direction today."},
 TITLE_AMBITION:{
  TALK:"I hear the ambition. Let's discuss how you could earn another title shot.",
  DECLINE:"I respect that you want the belt, but I can't offer you a title shot."},
 TRUST_CHECK_IN:{
  TALK:"You're right to ask about that promise. I owe you a proper conversation.",
  DECLINE:"I can't undo the broken promise. I'm not making another one I may miss."}
};
/** The manager speaks naturally; labels remain brief buttons, not dialogue. */
export function backstageManagerReply(decision:BackstageDecision,kind?:BackstageKind,
 dueWeekIndex?:number|null):string{
 const deadline=dueWeekIndex==null?null:managementWeek(dueWeekIndex);
 const specific=(decision==="TALK"||decision==="DECLINE")&&kind?
  topicManagerReplies[kind]?.[decision]:undefined;
 if(specific)return specific;
 switch(decision){
  case "TALK":return "You've got my attention. Tell me what you've got in mind.";
  case "DECLINE":return "I've heard your case, but I can't agree right now.";
  case "AGREE_REST":return deadline?"Let’s keep you off our cards through "+deadline+", then review the plan.":"Let’s agree a short break from our cards.";
  case "PROMISE_APPEARANCE":return deadline?"I'll put you in a match by "+deadline+".":"I'll put you in a match within the next two weeks.";
  case "PROMISE_SEGMENT":return deadline?"I'll give you promo or angle time by "+deadline+".":"I'll give you promo or angle time within two weeks.";
  case "PROMISE_FEATURED":return deadline?"I'll get you a featured match by "+deadline+".":"I'll get you a featured match within four weeks.";
  case "PROMISE_TITLE_MATCH":return deadline?"I'll give you a match for that championship by "+deadline+".":"I'll give you a match for that championship.";
  case "EXPLORE_RENEWAL":return "Let's discuss a new deal. We still need to agree the terms.";
  case "MEDIATE":return "I'll speak to both of you. The trust still has to be earned in the ring.";
  case "CONSIDER_REPACKAGE":return "Let's explore a character that fits you. Nothing changes without your approval.";
  case "KEEP_CHARACTER":return "We're keeping your current character. It still belongs to you.";
  case "EXPLORE_TEAM":return "There could be something here. Let's see how it develops.";
  case "EXPLORE_MENTORSHIP":return "I like that idea. Let's plan some chances for you two to work together.";
  case "EXPLORE_RIVALRY":return "That rivalry has possibilities. Let's discuss the story.";
  case "NOT_NOW":return "Not right now. Keep at it and we'll revisit the idea.";
 }
}
const topicWrestlerReplies:Partial<Record<BackstageKind,Partial<Record<"TALK"|"DECLINE",string>>>>={
 CONTRACT:{
  TALK:"Good. I want to know where I stand before this deal runs out.",
  DECLINE:"That's disappointing, but at least I know where you stand."},
 MORALE:{
  TALK:"Thanks. I needed to know you were listening.",
  DECLINE:"That's hard to hear. I'll have to think about my next move."},
 MOMENTUM:{
  TALK:"All right. I don't want this cold run to become the whole story.",
  DECLINE:"I was hoping for an opportunity to turn things around."},
 MOMENTUM_OPPORTUNITY:{
  TALK:"Thanks. I'd like to pitch something we can build on.",
  DECLINE:"Fair enough. I'll keep making the most of the time you've given me."},
 CREATIVE:{
  TALK:"I've got an idea in mind. I'll make the case for it when we talk.",
  DECLINE:"I still think I've got more to offer than we're showing."},
 PARTNERSHIP:{
  TALK:"I appreciate it. I don't want this team falling apart.",
  DECLINE:"We're still going to have to work out our problems somehow."},
 ROLE_USAGE:{
  TALK:"Good. I want to feel that the deal we agreed actually means something.",
  DECLINE:"I signed up for a featured role. I'm not going to forget this."},
 MEDICAL_SUPPORT:{
  TALK:"Thanks. I'll focus on getting healthy before anything else.",
  DECLINE:"I understand. Recovery still has to come first."},
 BOOKING_OMISSION:{
  TALK:"That's all I'm asking. I just want a chance to be part of the show.",
  DECLINE:"I can't build a career sitting in the back every week."},
 LOSS_STREAK:{
  TALK:"I can handle the losses if there's an actual direction behind them.",
  DECLINE:"I can put people over, but I need to know where that leaves me."},
 TITLE_AMBITION:{
  TALK:"Fair enough. I'll keep trying to earn that opportunity.",
  DECLINE:"I won't stop chasing that championship."},
 TRUST_CHECK_IN:{
  TALK:"I want to believe that. I'll be watching what happens next.",
  DECLINE:"That doesn't rebuild the trust we lost."}
};
function canonicalBackstageReply(decision:BackstageDecision,status:string,kind?:BackstageKind){
 if(decision==="AGREE_REST"){
  if(status==="FULFILLED")return "Thanks for giving me the break we agreed. We can talk about the next card.";
  if(status==="BROKEN")return "I thought we agreed I’d have time off. Let’s talk about what happened.";
  if(status==="EXCUSED")return "The situation changed. Let's review the plan.";
  return "Good. Let’s check in once I’ve had a chance to recover.";
 }
 if(status==="FULFILLED")return decision==="PROMISE_SEGMENT"?
  "You gave me that on-screen moment. I appreciate you following through.":
  "You kept your word. That match meant a lot to me.";
 if(status==="BROKEN")return "You made me a booking promise and didn't deliver. I won't forget.";
 if(status==="EXCUSED")return "The circumstances changed. We couldn't reasonably follow through this time.";
 const specific=(decision==="TALK"||decision==="DECLINE")&&kind?
  topicWrestlerReplies[kind]?.[decision]:undefined;
 if(specific)return specific;
 switch(decision){
  case "TALK":return "Thanks for hearing me out. It helps.";
  case "DECLINE":return "That's disappointing. I thought we could work something out.";
  case "PROMISE_APPEARANCE":return "I'll hold you to that. Two weeks to book me in a match.";
  case "PROMISE_SEGMENT":return "Thanks. Give me a promo or an angle in the next two weeks.";
  case "PROMISE_FEATURED":return "Four weeks to put me in my contracted featured spot. I will remember.";
  case "PROMISE_TITLE_MATCH":return "A shot at the title. That's what I wanted to hear.";
  case "EXPLORE_RENEWAL":return "Good. Let's talk terms at the Contract Desk.";
  case "MEDIATE":return "I'll try, but our trust needs to be rebuilt through working together.";
  case "CONSIDER_REPACKAGE":return "I'm open to a new direction. Pitch a specific character below; I still need to agree.";
  case "KEEP_CHARACTER":return "Fair enough. We'll keep the character for now.";
  case "EXPLORE_TEAM":return "Love it. Book us together and let's see where this goes.";
  case "EXPLORE_MENTORSHIP":return "Thanks. Give us opportunities to work together; I'll do my part to help them grow.";
  case "EXPLORE_RIVALRY":return "Let's tell this story right. Start the programme when you're ready; you call the shots.";
  case "NOT_NOW":return "No worries. We'll keep doing our own thing.";
 }
}

export function backstageMessage(kind:BackstageKind,evidence?:BackstageMessageEvidence,
 requestId="",speaker?:PrivateWrestlerSpeaker,editorialMessage?:string):string{
 if(editorialMessage)return editorialMessage;
 const canonical=canonicalBackstageMessage(kind,evidence,requestId);
 if(!speaker)return canonical;
 const preserve=!!evidence?.managementContext||(kind==="BOOKING_OMISSION"&&!!evidence?.observedAbsentWeeks);
 const voiced=privateWrestlerRequest(speaker,kind,canonical,preserve);
 // MPR11.9 3.6: requests saved with the personality bank choose between the
 // speaker's own temperament lines and the standard voiced line, so the same
 // wrestler no longer repeats one sentence. Named star lines stay as written.
 const own=evidence?.personalityBank&&!preserve&&!hasNamedRequestVoice(speaker)?
  personalityRequests[speakerTemperament(speaker)][kind]:undefined;
 let hash=0;
 for(const ch of requestId)hash=(Math.imul(hash,31)+ch.charCodeAt(0))|0;
 const mixed=own?[...own,voiced]:undefined;
 const request=mixed?mixed[Math.abs(hash)%mixed.length]!:voiced;
 if(evidence?.createdWeekIndex==null||!["CREATIVE","MORALE","MOMENTUM","CONTRACT"].includes(kind))
  return request;
 const callback=privateConversationCallback(evidence.priorConversation,evidence.createdWeekIndex);
 return callback?request+" "+callback:request;
}
export function backstageReply(decision:BackstageDecision,status:string,kind?:BackstageKind,
 speaker?:PrivateWrestlerSpeaker,editorialTone?:number,editorialReply?:string):string{
 if(editorialReply)return editorialReply;
 const canonical=canonicalBackstageReply(decision,status,kind);
 if(!speaker)return canonical;
 const voiced=privateWrestlerReply(speaker,decision,status,canonical);
 const closing=decision==="TALK"&&status==="ANSWERED"&&editorialTone!==undefined?backstageReplyTones[editorialTone]:undefined;
 return closing?voiced+" "+closing:voiced;
}
