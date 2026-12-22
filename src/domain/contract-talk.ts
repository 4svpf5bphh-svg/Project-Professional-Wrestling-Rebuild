import {speakerTemperament,voiceKey,type PrivateWrestlerSpeaker} from "./wrestler-editorial-voice.js";
import type {WrestlerPersonality} from "./wrestler-personality.js";
import {ROLES} from "./contract-economics.js";
import type {RenewalStrategy} from "./delegated-renewal.js";

/** Renewals presented as a conversation. Everything here is wording: the
 * priorities, promises and terms it reads already decide the outcome, and no
 * line says whether the wrestler will accept. */
export const CONTRACT_WANTS=["money","role","prestige","schedule","loyalty","exposure"] as const;
export type ContractWant=typeof CONTRACT_WANTS[number];
export type ContractPromiseMemory="BROKEN"|"KEPT"|null;
export interface ContractTalkFacts{wants:ContractWant|null;promise:ContractPromiseMemory;}
export interface TalkTerms{
 weeklyGuarantee:number;appearanceFee:number;signingBonus:number;termWeeks:number;
 dateEntitlement:number;family:string;roleExpectation:string;creativeControl:string;
}

/** The wrestler's strongest existing priority. Ties keep the listed order. */
export function strongestWant(priorities:unknown):ContractWant|null{
 if(!priorities||typeof priorities!=="object")return null;
 const values=priorities as Record<string,unknown>;
 let best:ContractWant|null=null,top=0;
 for(const want of CONTRACT_WANTS){
  const value=values[want];
  if(typeof value==="number"&&Number.isFinite(value)&&value>top){best=want;top=value;}
 }
 return best;
}
export const wantLabel:Readonly<Record<ContractWant,string>>={
 money:"Pay",role:"Their spot on the card",prestige:"The name of the company",
 schedule:"Fewer dates",loyalty:"Being looked after",exposure:"Being seen"};

const wants:Readonly<Record<ContractWant,Readonly<Record<WrestlerPersonality,string>>>>={
 money:{
  LEADER:"I carry my share here. I want the pay to say so.",
  POLITICIAN:"I know what I bring in. Let's talk about a number that reflects it.",
  LOYALIST:"I like it here, but I have bills like everybody else. The money has to be right.",
  VOLATILE:"Skip the speech. What are you paying?",
  CRAFT_PURIST:"Good work should be paid properly. That's my main concern."},
 role:{
  LEADER:"I want to be in matches that matter. That comes before anything else.",
  POLITICIAN:"Where do you see me on the card? Because I see myself higher.",
  LOYALIST:"I'd like to know there's a real spot for me, not just a place on the bus.",
  VOLATILE:"Don't sign me to sit in the back. I want a proper spot.",
  CRAFT_PURIST:"Give me a place on the card where the wrestling gets noticed."},
 prestige:{
  LEADER:"I want to be part of a company people look up to. Are we that?",
  POLITICIAN:"The name on the marquee matters. Tell me where this company is going.",
  LOYALIST:"I want to be proud to say who I work for.",
  VOLATILE:"I'm not here for a small-time outfit. Show me this place is going somewhere.",
  CRAFT_PURIST:"I care about standards. I want to work where wrestling is respected."},
 schedule:{
  LEADER:"I want to be at my best every time out. That means a sensible number of dates.",
  POLITICIAN:"My time is worth something. Keep the dates reasonable and we can talk.",
  LOYALIST:"I'd like some time at home. Go easy on the dates and I'm listening.",
  VOLATILE:"I'm not killing myself on the road. Watch the dates.",
  CRAFT_PURIST:"Fewer matches and better ones. That's what I'm after."},
 loyalty:{
  LEADER:"I want to know this company stands by its people. The rest follows.",
  POLITICIAN:"I remember who looks after me. Show me you will.",
  LOYALIST:"I want to stay somewhere that has my back. That matters more than the money.",
  VOLATILE:"Be straight with me and I'll be straight with you. That's all I ask.",
  CRAFT_PURIST:"I'd like some stability, so I can get on with the work."},
 exposure:{
  LEADER:"I want people to see what we do. Put me in front of them.",
  POLITICIAN:"How many people are going to see me? That's the question.",
  LOYALIST:"I'd love more people to see me here. Could you help with that?",
  VOLATILE:"Put me on television. A lot. Then we'll get along.",
  CRAFT_PURIST:"I want the work to reach more people."}
};
const plainOpening:Readonly<Record<WrestlerPersonality,string>>={
 LEADER:"Let's sit down and do this properly. What do you have in mind?",
 POLITICIAN:"I was wondering when you'd call. What's on the table?",
 LOYALIST:"Thanks for making the time. I'd like to see if we can keep this going.",
 VOLATILE:"All right, I'm here. Let's hear it.",
 CRAFT_PURIST:"I'm happy to talk. What did you have in mind?"
};
const broken:Readonly<Record<WrestlerPersonality,string>>={
 LEADER:"Before we start, you gave me your word and it wasn't kept. I need better than that.",
 POLITICIAN:"You made me a promise and it didn't happen. So forgive me if I read the small print.",
 LOYALIST:"I trusted you last time, and you let me down. I haven't forgotten.",
 VOLATILE:"You promised me something and I never got it. Don't think I forgot.",
 CRAFT_PURIST:"The last promise you made me wasn't kept. I'd like this one in writing."
};
const kept:Readonly<Record<WrestlerPersonality,string>>={
 LEADER:"You kept your word to me. I respect that.",
 POLITICIAN:"You did what you said you'd do. That gets you a fair hearing.",
 LOYALIST:"You kept your promise. It meant a lot.",
 VOLATILE:"You came through last time. I noticed.",
 CRAFT_PURIST:"You kept your promise. I appreciate that."
};
/** A few unmistakable voices open in their own way. */
const namedOpening:Readonly<Record<string,string>>={
 undertaker:"Sit down. Say what you came to say.",
 mjf:"Look who finally came to talk to the best thing on your show.",
 "william regal":"Do come in. Shall we discuss this like civilised people?",
 "jon moxley":"No lawyers. Just tell me what you've got.",
 "toni storm":"Darling, do shut the door. A star never negotiates in a draught.",
 "cm punk":"Let's have an honest conversation for once.",
 gunther:"I value directness. Please begin.",
 "roman reigns":"You have my attention. Use it well."
};
export function contractTalkOpening(s:PrivateWrestlerSpeaker,facts:ContractTalkFacts):readonly string[]{
 const tone=speakerTemperament(s),key=voiceKey(s.name);
 const own=Object.hasOwn(namedOpening,key)?namedOpening[key]!:null;
 return [
  ...(own?[own]:[]),
  ...(facts.promise==="BROKEN"?[broken[tone]]:facts.promise==="KEPT"?[kept[tone]]:[]),
  facts.wants?wants[facts.wants][tone]:own?"":plainOpening[tone]
 ].filter(Boolean);
}

const toStrategy:Readonly<Record<RenewalStrategy,Readonly<Record<WrestlerPersonality,string>>>>={
 EXISTING_TERMS:{
  LEADER:"The same again? I can think about that.",
  POLITICIAN:"The same deal? I'd hoped you might have noticed the year I've had.",
  LOYALIST:"Carrying on as we are? I'll give it proper thought.",
  VOLATILE:"Same money, same everything. Hm. I'll think about it.",
  CRAFT_PURIST:"No fuss and no haggling. I'll consider it."},
 BALANCED:{
  LEADER:"A fair price for fair work. Send it over.",
  POLITICIAN:"Fair is a start. Let me see the figures.",
  LOYALIST:"That sounds reasonable. I'll have a look.",
  VOLATILE:"If it's really fair, we won't have a problem.",
  CRAFT_PURIST:"That's a sensible way to do it."},
 PRIORITY_RETENTION:{
  LEADER:"You want me here and you're saying so. I appreciate that.",
  POLITICIAN:"Now that's what I like to hear.",
  LOYALIST:"That means a lot. Thank you.",
  VOLATILE:"Finally. Somebody gets it.",
  CRAFT_PURIST:"That's generous. I'll look at it carefully."},
 REDUCE_COSTS:{
  LEADER:"Less than now? You'll have to explain that to me.",
  POLITICIAN:"A pay cut. You do know other people have my number?",
  LOYALIST:"Oh. I thought I was worth more than that to you.",
  VOLATILE:"You called me in here to offer me less?",
  CRAFT_PURIST:"I don't think my work has got worse. Has it?"}
};
export function contractTalkReply(s:PrivateWrestlerSpeaker,strategy:RenewalStrategy):string{
 return toStrategy[strategy][speakerTemperament(s)];
}

const standing=(role:string)=>Object.hasOwn(ROLES,role)?ROLES[role as keyof typeof ROLES]:null;
const pay=(t:TalkTerms)=>t.weeklyGuarantee+t.signingBonus/Math.max(1,t.termWeeks)+
 (t.family==="EXCLUSIVE"?0:t.appearanceFee*t.dateEntitlement/Math.max(1,t.termWeeks));
const density=(t:TalkTerms)=>t.family==="EXCLUSIVE"?1:t.dateEntitlement/Math.max(1,t.termWeeks);
const lower:Readonly<Record<WrestlerPersonality,string>>={
 LEADER:"That's less than I'm on now. I'd want a good reason.",
 POLITICIAN:"That number is going the wrong way.",
 LOYALIST:"That's a bit less than I have now, isn't it?",
 VOLATILE:"That's a pay cut. Try again.",
 CRAFT_PURIST:"That is below what I earn today."
};
const steady:Readonly<Record<WrestlerPersonality,string>>={
 LEADER:"Much the same as now. I'm listening.",
 POLITICIAN:"So nothing changes. Is that really the offer?",
 LOYALIST:"That's about what I have now. Okay.",
 VOLATILE:"That's what I've already got.",
 CRAFT_PURIST:"That's close to my current deal."
};
/** A reaction to package terms, measured only against the current deal. */
export function contractTalkTermsReply(s:PrivateWrestlerSpeaker,want:ContractWant|null,
 current:TalkTerms,offered:TalkTerms):string{
 const tone=speakerTemperament(s);
 if(![offered.weeklyGuarantee,offered.appearanceFee,offered.signingBonus,offered.termWeeks,
  offered.dateEntitlement].every(Number.isFinite)||offered.termWeeks<1)return "Take your time.";
 const before=pay(current),after=pay(offered);
 const change=before>0?(after-before)/before:after>0?1:0;
 const from=standing(current.roleExpectation),to=standing(offered.roleExpectation);
 // Main Event and Special Attraction are the same standing to a wrestler.
 const step=from===null||to===null||Math.abs(to-from)<=2?0:to-from;
 if(step<0)return want==="role"?
  "You're moving me down the card. That's the one thing I asked about.":
  "That's a smaller spot than I have now.";
 if(want==="schedule"&&density(offered)>density(current)+.02)
  return "That's more time on the road, not less.";
 if(change<-.02)return lower[tone];
 if(want==="role"&&step>0)return "A bigger spot. Now you're speaking my language.";
 if(want==="schedule"&&density(offered)<density(current)-.02)return "Fewer dates. You were listening.";
 if(want==="loyalty"&&offered.termWeeks>current.termWeeks)return "A longer deal. That tells me you want me here.";
 if(change>.02)return want==="money"?"That's more like it.":"The money's better. Thank you.";
 if(step>0)return "A bigger spot than I have now. I like that.";
 return steady[tone];
}
