/** Fictional PPW character voices: presentation, never real-life claims or simulation changes. */
import {wrestlerPersonality,type WrestlerPersonality} from "./wrestler-personality.js";
type Voice={direction:string;strong:readonly string[];mixed:string;quiet:string;solo:string;relationship:string;faction:string;finale:string};
const profiles:Record<WrestlerPersonality,Voice>={
 LEADER:{direction:"Measured, assured, protective of the bigger picture.",
 strong:["The crowd was with me. That's a good foundation.","We had their attention. Now we need to earn it again."],mixed:"We haven't won the whole room yet.",quiet:"We didn't reach them. That's on us to put right.",
 solo:"Give the next chapter a clear purpose.",relationship:"Show them where this relationship is going, don't explain it again.",faction:"Give each of us something to contribute.",finale:"That chapter is closed. Let's talk about what comes next."},
 POLITICIAN:{direction:"Sharp, ambitious, persuasive, dryly self-interested.",
 strong:["You heard that reaction. A pretty good argument for more time.","The audience did my negotiating for me."],mixed:"There's enough interest to justify another look.",quiet:"That didn't land. I need a better opportunity, not more of the same.",
 solo:"Give me a stronger platform next time.",relationship:"Give us a real decision to make.",faction:"Give the group a reason to matter, and me room to make it count.",finale:"That's done. I'd like to discuss my next opportunity."},
 LOYALIST:{direction:"Earnest, grounded, team-minded, direct.",
 strong:["That meant something to the people out there.","I'm glad the crowd came with us on that one."],mixed:"Some of them got it. We still have work to do.",quiet:"I wanted that to connect. It didn't.",
 solo:"I'd like another chapter with something new to say.",relationship:"Let's give people a reason to care about us.",faction:"Let the group do something together that means something.",finale:"We've reached the end of that story. I'm ready for a new one."},
 VOLATILE:{direction:"Blunt, impatient, intense; short sentences without invented threats.",
 strong:["That room woke up. Don't waste it.","You got a reaction. Make something of it."],mixed:"Some of that room was with me. Not enough.",quiet:"That went nowhere. I'm not doing the same thing twice.",
 solo:"Give me something different to sink my teeth into.",relationship:"Less explaining. Give us a decision.",faction:"Don't have us stand around next time.",finale:"That one's over. What's next?"},
 CRAFT_PURIST:{direction:"Thoughtful, precise, self-critical; values craft and progression.",
 strong:["That worked. The audience stayed with it.","The reaction tells us the segment had something."],mixed:"There were flashes of it working. We can sharpen it.",quiet:"That wasn't convincing. We should change the approach.",
 solo:"Build the next chapter around one clear point.",relationship:"The next scene should show a change rather than repeat the last one.",faction:"Give each member a distinct job.",finale:"The ending is in place. I'd rather move forward than repeat it."}
};
const named:Record<string,Voice>={
 "r-truth":{direction:"Warm, playful, quick-witted veteran; casual banter, harmless comic misunderstandings, supportive mentor. Keep facts straight; avoid forced catchphrases.",
 strong:["Man, I like what we got out of that.","That was fun. Let's see if we can build on it."],mixed:"Some of them got the joke. We can do better.",quiet:"Well, that didn't quite go the way I'd hoped.",
 solo:"Give me something fun to work with.",relationship:"Let's give us something worth talking about.",faction:"I want everybody to get their moment.",finale:"That was a ride. What have we got next?"},
 undertaker:{direction:"Sparse, commanding, grave, deliberate; not catchphrase-heavy.",
 strong:["They listened. That's all I needed to hear.","That crowd heard me. Don't let the moment die."],mixed:"Some understood. The rest will take time.",quiet:"Silence tells you something too. We need a different approach.",
 solo:"I don't need another speech for its own sake. Give me a reason to be there.",relationship:"The next chapter needs actions, not more words.",faction:"Give us a purpose. Standing together isn't enough.",finale:"That chapter is finished. My work isn't."},
 mjf:{direction:"Cocky, acerbic, quick-witted, transactional; no slurs.",
 strong:["You heard them. You're welcome.","That reaction speaks for itself. But by all means, take notes."],mixed:"Some caught on. The rest are a little slow.",quiet:"Well, that wasn't exactly a standing ovation. Let's try a better idea.",
 solo:"Give me a segment worth my time. I'll do the rest.",relationship:"Give us a choice with consequences. Nobody needs another recap.",faction:"Give us a reason to be together that actually matters.",finale:"We've finished that story. Now let's talk about my next opportunity."},
 "william regal":{direction:"Articulate, restrained, wry veteran; precise about craft and consequences.",
 strong:["Rather encouraging, that response.","The audience paid attention. One ought not squander that."],mixed:"There was interest, certainly, but we haven't brought them all along.",quiet:"That fell short. There is no virtue in repeating it.",
 solo:"A sharper point and a fresh approach next time, if you please.",relationship:"Let the next scene demonstrate a change rather than describe one.",faction:"Each member needs a proper role.",finale:"That brings the matter to a close. Let us find a worthwhile new direction."},
 "kenny omega":{direction:"Creative, competitive, reflective perfectionist; conversational.",
 strong:["That felt like it clicked. I want to see how much further we can take it.","We got them invested. That's the part I want to build on."],mixed:"There was something there, but we can find another gear.",quiet:"I don't think that version worked. Let's try a clearer idea.",
 solo:"Give me a fresh creative challenge for the next chapter.",relationship:"I want the next scene to change the dynamic.",faction:"Give everybody a moment that advances the idea.",finale:"That story has its ending. I'm excited to try something new."}
};
// Named fictional PPW portrayals. The same tone may be used privately or in
// public, but actual content is always chosen from the relevant evidence.
const extraVoices:readonly (readonly [string,string,string,string,string,string])[]=[
 ["juice robinson","Exuberant, loud, restless, cocky. Irreverent jokes, bursts of swagger and blunt enthusiasm. Private texts, not press releases; no forced catchphrases.","Now that is more like it! Let's not waste it.","Give me something I can get my teeth into, boss.","That was flat. Come on, we can do better than that.","Right! What's next? I'm not here to stand still."],
 ["cara noir","Introspective, economical, artistic and intense; unusual imagery only where natural, not flowery formality.","That landed. Let it breathe.","Give the next appearance a reason to exist.","We need a different shape to this.","That chapter is done. Let the next one mean something."],
 ["julia hart","Cool, quietly defiant, concise and self-possessed; understated dark wit without invented occult events.","They paid attention. Good.","Give me something worth stepping into the light for.","That needs a stronger point.","I'm ready for whatever comes next."],
 ["bron breakker","Explosive, competitive and impatient; short confident bursts, direct requests rather than polished speeches.","That's the energy I want.","Give me a real challenge.","We can hit harder than that.","Who's next?"],
 ["roman reigns","Controlled, authoritative, unhurried; treats attention as responsibility.","They knew whose moment it was.","I want a scene worthy of that attention.","Don't mistake a reaction for loyalty.","That chapter is settled. We move on."],
 ["cody rhodes","Earnest, ambitious, articulate; talks about legacy and earning the opportunity.","That reaction meant a great deal. I want to earn it again.","Give me an obstacle worth overcoming, not an easy speech.","The story needs a clearer reason for people to believe.","The ending mattered. Now I have something new to earn."],
 ["cm punk","Direct, sardonic, conversational, willing to challenge an idea without inventing a dispute.","Funny what happens when you give me something worth saying.","Give me a point to make and a reason to make it.","If they didn't buy it, don't dress it up. Change the idea.","I'm not interested in reruns. What's the next idea?"],
 ["seth rollins","Expressive, theatrical, audacious; enjoys the spectacle and the audience.","That's the kind of attention you can't manufacture.","Give me something with a little theatre and a real point.","The performance needs a better hook.","End of that act. Let's find the next one."],
 ["jon moxley","Gruff, terse, confrontational; plain language, little decoration.","That felt right. Nothing fancy about it.","Give me something that matters. I don't need a long speech.","That wasn't it. Strip the idea back.","Done. Give me something new."],
 ["samoa joe","Dry, economical, confident; competitive menace without unrecorded threats.","They paid attention. Good.","Give me a purpose, and leave the rest to me.","The idea didn't connect. No point pretending.","Finished business. What's next?"],
 ["kazuchika okada","Cool, economical, self-assured; prestige and standards.","That's the level of attention I expect.","Make the next appearance feel important.","The presentation needs to be sharper.","A new challenge would be welcome."],
 ["konosuke takeshita","Focused, quietly ambitious; values demonstrating progress in the ring.","I felt the audience responding. I want to build on that.","Give me a chance to show a different side of my wrestling.","We need to make the idea clearer.","I want the next challenge to test me."],
 ["will ospreay","Energetic, candid, competitive; enthusiasm without invented moves.","That felt electric. I want more of that.","Give me something fresh to get excited about.","We can do better than that. Let's change it up.","That was a good chapter to finish. On to the next."],
 ["gunther","Formal, exacting, uncompromising; prioritises competition and restraint.","The audience recognised the quality of the work.","The next appearance should have a serious purpose.","A weak response demands a better standard, not more noise.","That matter is concluded. I expect a meaningful challenge."],
 ["rhea ripley","Assertive, self-possessed, sharp; enjoys commanding the room.","They knew where to look.","Give me a moment I can make my own.","That idea needs more bite.","I'm done with that chapter. What's next?"],
 ["becky lynch","Wry, spirited, confident; uses economical self-deprecating wit.","Turns out a good point still gets a reaction.","Give me a proper reason to get involved.","That one could use a bit more fight.","Right, that's that. Let's make the next one count."],
 ["toni storm","Theatrical, eccentric, grandly dramatic; no invented film history or quotes.","Darling, that was a moment worth having.","Give me a scene with stakes. Spare me a second rehearsal of the same idea.","The performance needs a better script, not a bigger spotlight.","The curtain falls on that act. What's our next production?"],
 ["mercedes moné","Polished, assured, business-minded; ambitious about presentation.","That reaction was a statement in itself.","Give me a platform worthy of the moment.","We need to elevate the presentation.","That chapter is complete. I'm looking for the next opportunity."],
 ["asuka","Playful intensity, short vivid sentences, no accent caricature.","Now that was fun. They paid attention.","Give me something unexpected to work with.","Too quiet. Let's try something different.","That's over. New idea, please."],
 ["iyo sky","Focused, expressive, competitive; values a fresh visual moment.","I felt the energy from the crowd.","Let the next scene show something different.","The audience needs a clearer reason to care.","That story is finished. I want a new challenge."],
 ["bianca belair","Upbeat, competitive, confident; celebrates hard work.","That felt like the work paid off.","Give me another chance to show what I can do.","I know we can bring more energy than that.","That chapter is done. I'm ready to build something else."],
 ["charlotte flair","Composed, proud, demanding; measures presentation against high standards.","That's the sort of response I want to earn every time.","Give me a scene with a reason to be important.","That wasn't the standard I wanted.","The next chapter needs to be worth the spotlight."],
 ["drew mcintyre","Plainspoken, dry, resolute; focuses on consequences.","That got their attention. Now make it mean something.","Give me an issue worth talking about.","We need more than another version of that scene.","Finished with that one. Give me something with stakes."],
 ["randy orton","Understated, patient, dry; trusts timing over noise.","Less can be more. They listened.","I don't need to fill time. Give me the right moment.","That didn't land. Don't force it.","That's done. I'll wait for the right next idea."],
 ["kevin owens","Frank, wry, impatient with unnecessary speeches.","Well, that got a reaction. I'll take it.","Give me a reason to be out there, not another explanation.","That was a lot of effort for not much reaction.","Okay. Done with that. What's next?"],
 ["sami zayn","Earnest, animated, persistent; sees the audience as part of the story.","That felt like people understood what we were trying to do.","Give me a reason people can really get behind.","We haven't quite found the heart of the idea yet.","I want to take what worked into a new story."],
 ["darby allin","Sparse, independent, intense; values action rather than spectacle for its own sake.","They were with it. That's what matters.","I'd rather show something than explain it.","That didn't connect. Change the approach.","That's over. Something different now."],
 ["rey mysterio","Warm, grounded, resilient; respects the crowd and the next generation.","I'm grateful they came with us on that one.","Give me something that makes people want to believe.","We can find a better way to reach them.","That story has its ending. There's more to do."],
 ["zack sabre jr.","Dry, precise, sardonic; prioritises wrestling craft.","A little subtlety goes a long way, apparently.","Give me a proper idea, not a speech for the sake of it.","That was rather less effective than intended.","Right. New material, please."],
 ["eddie kingston","Raw, heartfelt, direct; speaks about stakes rather than polished slogans.","I felt that. That's why it matters.","Give me something I can actually care about.","If it doesn't mean anything, they can tell.","That's finished. Let's find something real to work with."],
 ["tetsuya naito","Unhurried, aloof, sly; avoids forced excitement.","They were paying attention. No need to rush.","Let the next scene have a reason to exist.","Trying harder to get a reaction isn't the answer.","That chapter is over. We'll see what's worth doing next."],
 ["mayu iwatani","Warm, candid, resilient; appreciates the audience without inventing history.","I'm glad the crowd shared that moment with us.","Give me something new to work towards.","We can find a way to connect better.","Thank you for that chapter. I'm ready to start another."],
 ["syuri","Disciplined, calm, competitive; focuses on preparation and purpose.","The response was encouraging. There is more work to do.","Give me a challenge with a clear purpose.","I want to improve the way we present the idea.","That is complete. I am ready for the next challenge."],
 ["jordynne grace","Direct, driven, powerful; emphasises effort and performance.","That was a reaction worth working for.","Give me an opportunity to make the next moment count.","Let's find a stronger way to deliver it.","That chapter is done. I'm ready for another test."]
];
const namedTemperament:Record<string,WrestlerPersonality>={
 "r-truth":"LOYALIST",undertaker:"LEADER",mjf:"POLITICIAN","william regal":"CRAFT_PURIST","kenny omega":"CRAFT_PURIST",
 "juice robinson":"VOLATILE","cara noir":"CRAFT_PURIST","julia hart":"POLITICIAN","bron breakker":"VOLATILE",
 "roman reigns":"LEADER","cody rhodes":"LOYALIST","cm punk":"VOLATILE","seth rollins":"POLITICIAN",
 "jon moxley":"VOLATILE","samoa joe":"VOLATILE","kazuchika okada":"POLITICIAN","konosuke takeshita":"CRAFT_PURIST",
 "will ospreay":"CRAFT_PURIST",gunther:"CRAFT_PURIST","rhea ripley":"VOLATILE","becky lynch":"VOLATILE",
 "toni storm":"POLITICIAN","mercedes moné":"POLITICIAN",asuka:"VOLATILE","iyo sky":"CRAFT_PURIST",
 "bianca belair":"LOYALIST","charlotte flair":"POLITICIAN","drew mcintyre":"VOLATILE",
 "randy orton":"LEADER","kevin owens":"VOLATILE","sami zayn":"LOYALIST","darby allin":"VOLATILE",
 "rey mysterio":"LOYALIST","zack sabre jr.":"CRAFT_PURIST","eddie kingston":"LOYALIST",
 "tetsuya naito":"POLITICIAN","mayu iwatani":"LOYALIST",syuri:"CRAFT_PURIST","jordynne grace":"CRAFT_PURIST"
};
for(const [name,direction,strong,solo,quiet,finale] of extraVoices){
 const base=profiles[namedTemperament[name]??"CRAFT_PURIST"];
 named[name]={direction,strong:[strong],mixed:base.mixed,quiet,solo,
  relationship:base.relationship,faction:base.faction,finale};
}
const characterProfiles:Record<string,WrestlerPersonality>={
 MONSTER:"VOLATILE",BEAST:"VOLATILE",GIANT:"VOLATILE",ENFORCER:"VOLATILE",BRUISER:"VOLATILE",STREET_FIGHTER:"VOLATILE",TOUGH_GUY:"VOLATILE",HARDCORE_ICON:"VOLATILE",DEATHMATCH_SPECIALIST:"VOLATILE",DARK_ANTI_HERO:"VOLATILE",CHAOS_AGENT:"VOLATILE",OUTLAW:"VOLATILE",BULLY:"VOLATILE",
 ARROGANT_ACE:"POLITICIAN",SHOW_OFF:"POLITICIAN",SHOWMAN:"POLITICIAN",OPPORTUNIST:"POLITICIAN",CELEBRITY:"POLITICIAN",REALITY_STAR:"POLITICIAN",ARISTOCRAT:"POLITICIAN",COWARDLY_HEEL:"POLITICIAN",ROCK_STAR:"POLITICIAN",VILLAIN:"POLITICIAN",
 SPORTING:"CRAFT_PURIST",TECHNICAL_WIZARD:"CRAFT_PURIST",WRESTLING_MACHINE:"CRAFT_PURIST",SUBMISSION_SPECIALIST:"CRAFT_PURIST",STRONG_STYLE_ACE:"CRAFT_PURIST",MMA_CROSSOVER:"CRAFT_PURIST",RING_GENERAL:"CRAFT_PURIST",
 FAN_FAVOURITE:"LOYALIST",UNDERDOG:"LOYALIST",HERO:"LOYALIST",CULT_FAVOURITE:"LOYALIST",HIGH_FLYING_DAREDEVIL:"LOYALIST",LUCHADOR:"LOYALIST",REBEL_LUCHADOR:"LOYALIST",MASKED_AVENGER:"LOYALIST",EXTREME_DAREDEVIL:"LOYALIST",
 VETERAN_MENTOR:"LEADER",FAMILY_DYNASTY:"LEADER",LEGENDARY_LUCHADOR:"LEADER",POWERHOUSE:"LEADER",PRIZEFIGHTER:"LEADER",REVOLUTIONARY:"LEADER",MASKED_MYSTERY:"LEADER",GOTHIC_ICON:"LEADER",REBEL:"VOLATILE",COMEDY:"POLITICIAN",ECCENTRIC:"POLITICIAN"
};
const characterKey=(character?:string|null)=>character?.trim().toUpperCase().replace(/[^A-Z0-9]+/g,"_")??"";
export function voiceKey(name:string):string{
 const raw=name.normalize("NFKC").trim().toLowerCase();
 return raw==="the undertaker"?"undertaker":raw==="maxwell jacob friedman"?"mjf":
  raw==="steven regal"?"william regal":raw==="zack sabre jr"?"zack sabre jr.":raw==="r truth"?"r-truth":raw;
}
function temperament(personId:string,name:string,character?:string|null):WrestlerPersonality{
 const key=voiceKey(name);
 return (Object.hasOwn(namedTemperament,key)?namedTemperament[key]:undefined)??
  characterProfiles[characterKey(character)]??wrestlerPersonality(personId);
}
function profile(personId:string,name:string,character?:string|null):Voice{
 const key=voiceKey(name);
 return Object.hasOwn(named,key)?named[key]!:profiles[temperament(personId,name,character)];
}
export function wrestlerVoiceDirection(personId:string,name:string,character?:string|null):string{return profile(personId,name,character).direction;}
/** Named voices govern expression; hashed traits remain game mechanics. */
export function correspondenceVoiceDirection(personId:string,name:string,ringName:string|null,character?:string|null):string{
 const alias=ringName??name;
 return (Object.hasOwn(named,voiceKey(alias))?named[voiceKey(alias)]:
  Object.hasOwn(named,voiceKey(name))?named[voiceKey(name)]:undefined)?.direction??
  wrestlerVoiceDirection(personId,alias,character);
}
type Evidence={personId:string;name:string;showName:string;segmentKind:string;format:"SOLO"|"RELATIONSHIP"|"FACTION";crowd:number;finale:boolean;sourceId:string;character?:string|null};
export function storyReactionVoice(e:Evidence):string{
 const v=profile(e.personId,e.name,e.character);
 let hash=2166136261;for(const c of e.sourceId)hash=Math.imul(hash^c.charCodeAt(0),16777619);
 const reaction=e.crowd>=70?v.strong[(hash>>>0)%v.strong.length]!:e.crowd<45?v.quiet:v.mixed;
 const next=e.finale?v.finale:e.format==="SOLO"?v.solo:e.format==="RELATIONSHIP"?v.relationship:v.faction;
 return "About that "+e.segmentKind.toLowerCase().replaceAll("_"," ")+" on "+e.showName+": "+reaction+(reaction.endsWith(next)?"":" "+next);
}

/** Append a short public-facing opinion, only to the independently verified
 * event copy. No backstage/private requests, new event or inferred winner. */
export function publicWrestlerVoice(personId:string,name:string,character:string|null|undefined,
 text:string,kind:"WIN"|"ANGLE"|"AWARD",team=false,rotation?:number):string{
 if(team)return text;
 const n=voiceKey(name);
 const exact:Record<string,readonly [string,string,string]>={
  undertaker:["The bell has spoken.","Let the moment speak for itself.","The work speaks for itself."],
  mjf:["You're welcome.","Try to keep up.","I'm sure you're all shocked."],
  "william regal":["A rather satisfying result.","There is a point to all this.","Good wrestling deserves attention."],
  "kenny omega":["On to the next challenge.","There's more to explore here.","That's why I love this work."],
  "roman reigns":["That's the standard.","Pay attention.","That's the standard I expect."],
  "cm punk":["Funny how that works.","Make of that what you will.","Good wrestling. What a concept."],
  "jon moxley":["Nothing else to say.","That's the point.","That's wrestling."],
  "samoa joe":["The result speaks for itself.","Message delivered.","Nothing complicated about that."],
  "toni storm":["A rather splendid conclusion, darling.","Quite the scene, darling.","A moment worthy of the spotlight."],
  gunther:["Competition comes first.","The work must have a purpose.","Quality is the point."],
  "rhea ripley":["Make of it what you want.","Eyes up.","That's a moment worth having."],
  "konosuke takeshita":["I want to keep improving.","There is more to show.","There is more work to do."]
 };
 const fallback:Record<WrestlerPersonality,readonly [string,string,string]>={
  LEADER:["Keep the standard high.","Let that moment stand.","The work matters."],
  POLITICIAN:["I'll take that result.","Glad you've been paying attention.","Not a bad way to get noticed."],
  LOYALIST:["Thanks to everyone watching.","I appreciate everyone watching.","Thanks for watching us work."],
  VOLATILE:["That's enough talk.","Make of it what you want.","Let the work do the talking."],
  CRAFT_PURIST:["Still room to improve.","The detail matters.","Good work is worth recognising."]
 };
 const lines=(Object.hasOwn(exact,n)?exact[n]:undefined)??fallback[temperament(personId,name,character)];
 // Only a bounded suffix; keep the entire existing factual sentence.
 // With a weekly rotation, a catchphrase is seasoning rather than a
 // signature on every post: used one week in three, cycling its wording.
 if(rotation!==undefined&&rotation%3!==0)return text;
 const base=kind==="WIN"?0:kind==="ANGLE"?1:2;
 const line=lines[rotation===undefined?base:(base+Math.floor(rotation/3))%lines.length]!;
 return text.length+line.length+1<=230?text+" "+line:text;
}

/** Private fictional voice only. Keep any canonical management evidence. */
export type PrivateWrestlerSpeaker={personId:string;name:string;character?:string|null};
export const backstageReplyTones=[
 "I appreciate you hearing me out.",
 "I'd rather take this one step at a time.",
 "I want to leave the conversation with a clearer sense of where I stand."
] as const;
export type PrivateConversationContext={
 decision:string|null;status:string;respondedWeekIndex:number|null;settledWeekIndex:number|null;
};
/** Earlier decisions use their recorded dates. Later resolutions cannot rewrite
 * an existing request or turn a discussion into a booking promise. */
export function privateConversationCallback(prior:PrivateConversationContext|undefined,week:number):string|null{
 if(!prior||prior.respondedWeekIndex===null||prior.respondedWeekIndex>=week)return null;
 if(prior.settledWeekIndex!==null&&prior.settledWeekIndex<week){
  if(prior.status==="BROKEN")return "After the last booking promise fell through, I'd like a plan we can stick to.";
  if(prior.status==="FULFILLED")return "You followed through last time, so I'm happy to talk this through.";
  return null;
 }
 if(prior.decision==="TALK")return "I'd like to pick up where we left off.";
 return null;
}
/** MPR11.9 3.6: the temperament a speaker's private messages use. */
export function speakerTemperament(s:PrivateWrestlerSpeaker):WrestlerPersonality{
 return temperament(s.personId,s.name,s.character);
}
/** True for stars whose request lines are written individually. */
export function hasNamedRequestVoice(s:PrivateWrestlerSpeaker):boolean{
 return NAMED_REQUEST_VOICES.has(voiceKey(s.name));
}
const NAMED_REQUEST_VOICES=new Set(["undertaker","mjf","william regal","jon moxley","toni storm","cm punk"]);
export function privateWrestlerRequest(s:PrivateWrestlerSpeaker,kind:string,canonical:string,preserve:boolean):string{
 if(preserve)return canonical;
 const key=voiceKey(s.name),tone=temperament(s.personId,s.name,s.character);
 if(kind==="CREATIVE")return profile(s.personId,s.name,s.character).solo+" Can we discuss a promo or angle?";
 const lines:Record<WrestlerPersonality,readonly [string,string,string,string]>={
 LEADER:["I want to know where I stand with you. Can we talk?","I still have something to offer in the ring. Let's give the crowd a reason to care again.","We need to talk about what happens when my deal runs out.","If there's a purpose for me on the card, I'd like to hear it."],
 POLITICIAN:["I don't think the opportunities reflect what I bring to this place. Let's talk.","I'm losing the spotlight. Give me a match that puts me back in the conversation.","Before this deal expires, let's discuss what my next one is worth.","It's hard to make a case for me when I'm not on the show. Can we fix that?"],
 LOYALIST:["I'd like to make this work. Right now I'm struggling to see where I fit.","I want to win the crowd back. Give me a chance to do it in the ring.","I'd like to stay, but I need to know the plan before my deal expires.","I miss being part of the show. Can we find something for me to do?"],
 VOLATILE:["We need a proper conversation. I don't like the way this is going.","I'm losing ground. Put me in a match and let's change that.","My deal is running out. I need a straight answer.","I'm tired of watching the cards go by without my name. What's the plan?"],
 CRAFT_PURIST:["Something in this arrangement isn't working. I'd like to talk it through.","Give me a match with a clear purpose. I want to build that momentum back.","My deal is nearly up. I'd like to discuss the next agreement.","I'd rather be doing worthwhile work than waiting for a booking. Can we talk?"]
 };
 const exact:Record<string,readonly [string,string,string,string]>={
 undertaker:["I don't ask for much. But I need to know there is a purpose for me here.","The moment has gone quiet. Give me a reason to step into that ring again.","My time under this agreement is almost up. Tell me what you have in mind.","I don't need to appear every week. But when I do, it must mean something. What's your plan?"],
 mjf:["I know what I bring to the table. I'm beginning to wonder whether you do. Let's talk.","Apparently the spotlight has wandered off. Put me in a match worth watching.","My contract is coming up. I suspect you'll want to discuss that before I do.","It's difficult to steal a show I haven't been booked on. Care to remedy that?"],
 "william regal":["I'd rather we discussed the matter properly than let it fester.","A worthwhile match would be an excellent start to rebuilding the momentum.","My agreement is nearing its end. May we discuss terms?","I don't require constant attention, but I would appreciate a worthwhile role on the card."],
 "jon moxley":["Something isn't working here. Let's talk.","I've lost ground. Give me a fight with a point to it.","The deal's nearly done. What's next?","If I'm here to wrestle, put me on a card."],
 "toni storm":["Darling, the performance isn't what I imagined. We ought to talk.","The spotlight's gone rather dim. Give me a match with a reason to shine.","The contract is nearing its final act. Shall we discuss the next one?","Being left off the bill is hardly a starring role. What's our next production?"],
 "cm punk":["I think we need to have an actual conversation about the way this is going.","I've lost momentum. Give me a match with something at stake.","The deal's almost up. Let's talk about it before it becomes a problem.","I'm here to contribute to a show, not watch from the sidelines. Can we discuss that?"]
 };
 const index=kind==="MORALE"?0:kind==="MOMENTUM"?1:kind==="CONTRACT"?2:kind==="BOOKING_OMISSION"?3:-1;
 if(index===-1)return canonical;
 return ((Object.hasOwn(exact,key)?exact[key]:undefined)??lines[tone])[index]!;
}
export function privateWrestlerReply(s:PrivateWrestlerSpeaker,decision:string,status:string,canonical:string):string{
 const key=voiceKey(s.name),tone=temperament(s.personId,s.name,s.character);
 if(status==="FULFILLED"){
  const moment=decision==="PROMISE_SEGMENT"?"that on-screen moment":
   decision==="PROMISE_APPEARANCE"?"that appearance":"that match";
  if(key==="undertaker")return "You kept your word. "+moment[0]!.toUpperCase()+moment.slice(1)+" mattered.";
  if(key==="mjf")return "You delivered "+moment+". Good. Credit where it's due.";
  if(key==="william regal")return "You followed through on "+moment+". Much appreciated.";
  if(tone==="VOLATILE")return "You said you'd give me "+moment+", and you did. I respect that.";
  if(tone==="CRAFT_PURIST")return "Thank you for delivering "+moment+". That's something we can build on.";
 }
 if(status==="BROKEN"){
  if(key==="undertaker")return "You gave me your word. You didn't deliver. That matters.";
  if(key==="mjf")return "You made a booking promise and didn't deliver. Don't expect me to overlook that.";
  if(tone==="CRAFT_PURIST")return "We agreed on a booking. It didn't happen. I'd like a clearer plan before another promise.";
  if(tone==="VOLATILE")return "You said you'd book me. You didn't deliver. We need a better answer than that.";
 }
 return canonical;
}

/** Contract Desk fiction is limited to an actual accepted offer or issued
 * counteroffer. Administrative rejection is not a wrestler speaking. */
export function contractDecisionVoice(s:PrivateWrestlerSpeaker,decision:{
 status:string;counterTerms:boolean;reason?:string|null;renewal:boolean
}):string|null{
 if(decision.reason||decision.status==="PENDING"||
  (decision.status!=="ACCEPTED"&&!decision.counterTerms))return null;
 const accepted=decision.status==="ACCEPTED",key=voiceKey(s.name),tone=temperament(s.personId,s.name);
 const exact:Record<string,readonly [string,string]>={
  undertaker:["We have an agreement. Let the work speak for itself.","These are the terms I would consider."],
  mjf:["We have a deal. Now there's an investment you can feel good about.","Close, but not quite. Here's what I want."],
  "william regal":["Those terms will do nicely. I look forward to the work.","I think these revised terms would be more appropriate."],
  "jon moxley":["Deal. Let's get to work.","Not that package. Here's what I'd consider."],
  "toni storm":["A deal, darling. On with the production.","Darling, the terms need a little revision."],
  "cm punk":["That works for me. Let's get on with it.","I'd rather do this properly. Take a look at these terms."],
  gunther:["The agreement is acceptable. Now to the wrestling.","I would consider the revised agreement."],
  "roman reigns":["We have an agreement.","These are the terms I am prepared to consider."],
  "konosuke takeshita":["I'm pleased we agreed. I want to keep improving.","I'd like you to consider this revised package."]
 };
 const generic:Record<WrestlerPersonality,readonly [string,string]>={
  LEADER:["We have an agreement. Let's make the work count.","I'd like you to consider the revised terms."],
  POLITICIAN:["That package works for me. We have a deal.","We're not quite there. Take a look at my terms."],
  LOYALIST:[decision.renewal?"I'm glad we can keep working together.":"I'm looking forward to working together.","I'd like to make this work. Could we discuss these terms?"],
  VOLATILE:["Deal. On to the wrestling.","I need a different package. Here are my terms."],
  CRAFT_PURIST:["I'm happy with the agreement. Let's focus on the work.","I would prefer the revised package."]
 };
 return ((Object.hasOwn(exact,key)?exact[key]:undefined)??generic[tone])[accepted?0:1];
}

/** Editorial routing only; never changes gameplay or decisions. */
const ROUTINE_DIALOGUE_KINDS=new Set([
 "MORALE","MOMENTUM","MOMENTUM_OPPORTUNITY","CREATIVE","BOOKING_OMISSION",
 "TEAM_MOMENT","TAG_TEAM_PITCH","MENTORSHIP_PITCH","MEDICAL_SUPPORT"
]);
export function complexWrestlerDialogue(facts:{kind:string;status?:string|null;trust:number|null;morale:number|null;
 managementCase:boolean;previous:readonly {status:string}[]}):boolean{
 return !ROUTINE_DIALOGUE_KINDS.has(facts.kind)||
  facts.status==="BROKEN"||facts.status==="FULFILLED"||
  facts.managementCase||(facts.trust!==null&&facts.trust<40)||(facts.morale!==null&&facts.morale<35)||
  facts.previous.some(p=>p.status==="BROKEN"||p.status==="PROMISED");
}

export type WrestlerCorrespondenceMode="INCOMING"|"REPLY";
export type WrestlerInterveningEvent={
 showName:string;kind:"MATCH"|"SEGMENT";opponents?:readonly string[];partners?:readonly string[];
 result?:"WON"|"LOST"|"DRAW"|"FEATURED";crowdBand?:"HOT"|"SOLID"|"MIXED"|"QUIET";
};
export type WrestlerCorrespondenceItem={
 key:string;requestId:string;mode:WrestlerCorrespondenceMode;personId:string;
 name:string;ringName?:string|null;gimmick?:string|null;alignment?:string|null;
 promotionName:string;voiceDirection:string;personality:WrestlerPersonality;
 traits:readonly string[];careerStage:string|null;careerAmbition:string|null;
 morale:number|null;trust:number|null;professionalism:number|null;
 kind:string;decision?:string|null;status:string;dueWeekLabel?:string|null;
 partnerName?:string|null;relevantTitle?:string|null;
 evidence:{
  observedMatchShows?:number|null;observedFeaturedShows?:number|null;averageCrowd?:number|null;
  observedAbsentWeeks?:number|null;observedLosses?:number|null;workingVerifiedShows?:number|null;
  verifiedSinglesShows?:number|null;verifiedTagShows?:number|null;merchandiseGross?:number|null;
  strongMatches?:number|null;remainingDates?:number|null;
 };
 activeProgramme?:{format:string;otherNames?:string|null;heat?:number|null}|null;
 interveningEvents:readonly WrestlerInterveningEvent[];
 previous:readonly {kind:string;decision:string|null;status:string}[];
 canonicalFallback:string;
};

export type WrestlerDialogueValidationContext={
 mode?:WrestlerCorrespondenceMode;
 kind?:string;decision?:string|null;status?:string|null;
 speakerName?:string;
 allowedNames?:readonly string[];
 allowedNumbers?:readonly number[];
 hasActivePromise?:boolean;hasBrokenPromise?:boolean;hasFulfilledPromise?:boolean;
 interveningEvents?:readonly WrestlerInterveningEvent[];
 isInjured?:boolean;allowMoneyMention?:boolean;hasInterveningWin?:boolean;
 forbiddenNames?:readonly string[];
};

const normToken=(s:string)=>s.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
const NON_PERSON_CAPS=new Set([
 "the","a","an","you","me","my","i","we","us","someone","anyone","everyone","nobody",
 "management","creative","medical","production","backstage","office","desk","contract",
 "world","title","championship","belt","gold","tag","team","main","event","card","show",
 "ring","crowd","fans","audience","locker","room","ppv","tv","television","match","angle",
 "promo","interview","monday","tuesday","wednesday","thursday","friday","saturday","sunday",
 "year","week","one","two","three","four","five","six","seven","eight","nine","ten","next","last"
]);

export function wrestlerDialogueValidationContext(item:WrestlerCorrespondenceItem):WrestlerDialogueValidationContext{
 const names:string[]=[item.name,item.promotionName];
 if(item.ringName)names.push(item.ringName);
 if(item.gimmick)names.push(item.gimmick.replaceAll("_"," "));
 if(item.partnerName)names.push(item.partnerName);
 if(item.relevantTitle)names.push(item.relevantTitle);
 if(item.activeProgramme?.otherNames)names.push(item.activeProgramme.otherNames);
 for(const ev of item.interveningEvents){
  names.push(ev.showName);
  if(ev.opponents)names.push(...ev.opponents);
  if(ev.partners)names.push(...ev.partners);
 }
 const nums=new Set<number>();
 for(const v of Object.values(item.evidence)){
  if(typeof v==="number"&&Number.isFinite(v)){nums.add(v);nums.add(Math.round(v));}
 }
 if(item.dueWeekLabel){
  for(const m of item.dueWeekLabel.matchAll(/\d+/g))nums.add(Number(m[0]));
 }
 for(const m of item.canonicalFallback.matchAll(/\d+(?:,\d{3})*(?:\.\d+)?/g)){
  nums.add(Number(m[0].replaceAll(",","")));
 }
 return {
  mode:item.mode,kind:item.kind,decision:item.decision,status:item.status,
  speakerName:item.ringName||item.name,
  allowedNames:names,
  allowedNumbers:[...nums],
  hasActivePromise:item.status==="PROMISED"||item.previous.some(p=>p.status==="PROMISED"),
  hasBrokenPromise:item.status==="BROKEN"||item.kind==="TRUST_CHECK_IN"||item.previous.some(p=>p.status==="BROKEN"),
  hasFulfilledPromise:item.status==="FULFILLED"||item.previous.some(p=>p.status==="FULFILLED"),
  interveningEvents:item.interveningEvents,
  isInjured:item.kind==="MEDICAL_SUPPORT",
  allowMoneyMention:(item.evidence.merchandiseGross??0)>0,
  hasInterveningWin:item.interveningEvents.some(e=>e.result==="WON")
 };
}

/** Strong factual and gameplay validation without suppressing natural wrestler voice. */
export function validateWrestlerEditorialTextDetailed(rawText:unknown,
 ctx:WrestlerDialogueValidationContext={}):{text?:string;reason?:string}{
 if(typeof rawText!=="string")return {reason:"SHAPE"};
 const v=rawText.trim().replace(/[\u00a0\u202f]/g," ").replace(/\r?\n[ \t]*/g," ").replace(/\b((?:an? )?(?:specific )?character proposal) below\b/gi,"$1");
 // Migration 0226 requires at least 20 PostgreSQL characters for both
 // incoming and reply receipts. Never accept an unpersistable short message.
 if([...v].length<20||v.length>420)return {reason:"LENGTH"};
 if(/[<>\[\]{}\\\r\n\t\x00-\x1f*`#]|https?:|www\.|@[a-z0-9_]/i.test(v))return {reason:"UNSAFE_SYNTAX"};
 if(!ctx.mode&&!/^[\p{L}'‘"“]/u.test(v))return {reason:"PUNCTUATION"};
 if(!/\b(?:I|I['’](?:m|ve|d|ll)|me|my|mine|myself|we|we['’](?:re|ve|d|ll)|us|our|ours)\b/i.test(v)&&!ctx.mode)
  return {reason:"NOT_FIRST_PERSON"};
 // Reject speaker labels or self-introductions.
 if(/^[A-Z][\p{L}.'-]+(?:\s+[A-Z][\p{L}.'-]+){0,2}\s*:/u.test(v))return {reason:"SPEAKER_LABEL"};
 if(ctx.speakerName){
  const n=normToken(ctx.speakerName);
  const lead=normToken(v);
  if(n&&(lead.startsWith("i m "+n+" ")||lead.startsWith("i am "+n+" ")||lead.startsWith("as "+n+" ")))
   return {reason:"SELF_INTRO"};
 }
 // Reject meta/simulation/prompt leakage.
 if(/\b(?:simulation|game engine|algorithm|prompt|system instruction|ignore (?:previous|all|the)|json|npc|player[- ]controlled|morale score|trust score|overness|(?:select|click|tap) (?:the |an? |your )?(?:button|option|field)|(?:proposal|options?|buttons?) below|stat(?:s)? of|ai[- ]generated|backend|database)\b/i.test(v))
  return {reason:"META_LEAK"};
 // Never invent signed contracts, accepted offers or completed deals.
 if(/\b(?:i(?:['’]ve| have| just)? signed|we(?:['’]ve| have| just)? signed|the (?:deal|contract|extension) is signed|signed the (?:deal|contract|extension|renewal)|accepted (?:your|the) (?:offer|terms|contract)|agreed to (?:new )?terms|i(?:['’]m| am) signing (?:today|now|this week)|i promise to sign)\b/i.test(v))
  return {reason:"INVENTED_CONTRACT"};
 // Distinguish a claim about a decision from a wish, conditional or refusal
 // to assume something. Evaluate each clause so a conditional cannot shelter
 // a separate assertion later in the message.
 const clauses=v.split(/[.!?;]+|,\s+(?=(?:but|and|now)\b)/i).map(line=>line.trim());
 const asserted=clauses.filter(line=>!/^if\b[^,]*$/i.test(line))
  .map(line=>line.replace(/^if\b[^,]+,\s*/i,""))
  .join(". ");
 const promiseClaim=/\b(?:you promised|you guaranteed|thanks for promising|you gave me your word|we had (?:a|an) (?:promise|guarantee))\b/i;
 if(!ctx.hasActivePromise&&!ctx.hasBrokenPromise&&!ctx.hasFulfilledPromise&&promiseClaim.test(asserted))
  return {reason:"INVENTED_PROMISE"};
 if(ctx.mode&&(
  !ctx.hasBrokenPromise&&/\b(?:you broke (?:your word|(?:the|your) promise)|you went back on your word|you never kept your promise)\b/i.test(asserted)||
  !ctx.hasFulfilledPromise&&/\b(?:you kept your (?:word|promise)|you came through on (?:the|your) promise)\b/i.test(asserted)))
  return {reason:"INVENTED_PROMISE"};
 if(/\b(?:our match is (?:booked|set|official|confirmed|scheduled)|you(?:['’]ve| have)? booked me (?:against|for|on|to face)|i(?:['’]m| am) booked (?:against|for|on|to face)|(?:title (?:shot|match)|rematch) is (?:booked|set|official|confirmed|scheduled|locked in)|see you in the ring (?:on|at|next)|we(?:['’]re| are) (?:wrestling|facing off|meeting) (?:on|at|next)|(?:match|rematch|title shot) (?:is )?(?:a done deal|goes ahead on))\b/i.test(asserted))
  return {reason:"INVENTED_BOOKING"};
 const boast=/\bi(?:['’]ll| will) (?:beat|defeat) (?:anyone|anybody|whoever) you (?:put|send) (?:in front of|against) me\b/gi;
 const outcomeClaims=asserted.replace(boast,"").replace(
  /\b(?:i|we)(?:['’]ll| will) (?:beat|defeat) (?:anyone|anybody|everyone|whoever turns up)\b/gi,"");
 if(/\bi guarantee (?:i['’]ll|i will) (?:win|beat|pin)|\bwhen i (?:win|take|capture) the (?:title|belt|championship)\b/i.test(outcomeClaims)||
  /\b(?:i|we)(?:['’]ll| will) (?:pin|submit|beat|defeat)\b/i.test(outcomeClaims))
  return {reason:"INVENTED_OUTCOME"};
 if(ctx.interveningEvents){
  const resultClaim=/\b(?:[Ii]|[Ww]e|[Aa]fter) (pinned|submitted|defeated|beat|beating|lost to|drew with) ([\p{L}][\p{L}'’-]*(?: [A-Z][\p{L}'’-]*){0,3})/gu;
  for(const claim of outcomeClaims.matchAll(resultClaim)){
   const result=claim[1]==="lost to"?"LOST":claim[1]==="drew with"?"DRAW":"WON";
   const opponent=normToken(claim[2]!);
   // A win/loss does not certify a particular pin or submission.
   if(["pinned","submitted"].includes(claim[1]!)||
    !ctx.interveningEvents.some(event=>event.result===result&&event.opponents?.some(name=>
     normToken(name)===opponent||normToken(name).split(" ").at(-1)===opponent)))
    return {reason:"INVENTED_OUTCOME"};
  }
  if(/\b(?:i|we) (?:won|took|captured|retained) the (?:title|belt|championship)\b/i.test(outcomeClaims))
   return {reason:"INVENTED_OUTCOME"};
 }else if(!ctx.hasInterveningWin&&/\b(?:i (?:pinned|submitted|defeated|beat) [A-Z]|after beating [A-Z]|winning the (?:title|belt|championship))\b/.test(v))
  return {reason:"INVENTED_OUTCOME"};
 if(/\b(?:private (?:negotiations|meetings?|plans?)|unpublished (?:card|plans?)|leaked (?:card|contract|plans?)|i went through (?:your|their) (?:messages|mail)|kill yourself|i(?:['’]ll| will) (?:kill|hurt) you)\b/i.test(v))
  return {reason:"UNSAFE_SYNTAX"};
 // Never invent autonomous refusal, walkout, retirement or gimmick consent.
 if(/\b(?:i(?:['’]m| am) retiring|i(?:['’]m| am) leaving the (?:company|promotion|business)|i quit\b|i refuse to (?:work|wrestle|lose|put\b|do the job|show up)|i(?:['’]m| am) walking out|i won['’]t show up|i approve the repackage|i(?:['’]ve| have) changed my (?:gimmick|character)|my new gimmick is official)\b/i.test(v))
  return {reason:"INVENTED_CONSENT"};
 // Never invent medical clearance or unrecorded injuries.
 if(/\b(?:medically cleared|doctors? cleared|i(?:['’]m| am) cleared to (?:wrestle|return|compete)|clearance (?:is )?granted|(?:doctor|doc|medical) (?:gave me (?:the )?green light|said i can (?:wrestle|return)))\b/i.test(v
  .replace(/\b(?:if|until|once|unless) (?:i(?:['’]m| am)|(?:the )?doctors?) (?:medically )?cleared\b/gi,"")
  .replace(/\b(?:not|never|haven['’]t been|wasn['’]t) (?:medically )?cleared\b/gi,"")))
  return {reason:"INVENTED_MEDICAL"};
 if(!ctx.isInjured&&/\b(?:concussion|torn acl|broken (?:neck|leg|arm|rib|collarbone|jaw)|hospital|surgery|on the shelf with an injury|rehabbing)\b/i.test(v))
  return {reason:"INVENTED_MEDICAL"};
 // Currency and numeric grounding.
 const allowedNums=new Set(ctx.allowedNumbers??[]);
 if(/[£€]/.test(v))return {reason:"INVENTED_MONEY"};
 if(/\$/.test(v)&&(!ctx.allowMoneyMention||!/\$\d/.test(v)||/\b(?:per week|weekly (?:pay|wage|rate)|salary|signing bonus)\b/i.test(v)||![...v.matchAll(/\$\d[\d,.]*/g)].every(m=>
  /\bmerch(?:andise)?\b/i.test(v.slice(Math.max(0,(m.index??0)-45),(m.index??0)+m[0].length+45)))))return {reason:"INVENTED_MONEY"};
 for(const match of v.matchAll(/\d+(?:,\d{3})*(?:\.\d+)?/g)){
  const n=Number(match[0].replaceAll(",",""));
  if(!allowedNums.has(n))return {reason:"UNVERIFIED_NUMBER"};
 }
 // Forbidden cross-promotion / adversarial names if supplied.
 if(ctx.forbiddenNames?.length){
  const hay=" "+normToken(v)+" ";
  for(const bad of ctx.forbiddenNames){
   const needle=normToken(bad);
   if(needle.length>=3&&hay.includes(" "+needle+" "))return {reason:"FORBIDDEN_NAME"};
  }
 }
 // Reject invented third-party people introduced via matchup/conversation cues.
 const knownNames=new Set<string>();
 for(const name of ctx.allowedNames??[]){
  const cleaned=normToken(name);
  knownNames.add(cleaned);
  const parts=cleaned.split(" ").filter(Boolean);
  if(parts.length>1){
   knownNames.add(parts.at(-1)!);
   knownNames.add(parts.map(w=>w[0]).join(""));
  }
 }
 const personCue=/\b(?:against|facing|beat|beating|pinned|submitted|defeated|lost to|wrestled|wrestling|teaming with|partnering with|mentoring|told|spoke to|talked to)\s+([A-Z][\p{L}'’-]*(?:[ \t]+[A-Z][\p{L}'’-]*)*)/gu;
 for(const match of v.matchAll(personCue)){
  const phrase=normToken(match[1]!);
  if(!knownNames.has(phrase)&&!phrase.split(" ").every(word=>NON_PERSON_CAPS.has(word)))
   return {reason:"UNVERIFIED_NAME"};
 }
 return {text:v};
}

export function validateWrestlerEditorialText(rawText:unknown,ctx:WrestlerDialogueValidationContext={}):string|undefined{
 return validateWrestlerEditorialTextDetailed(rawText,ctx).text;
}

/** Reject malformed or gameplay-violating single-reply objects. */
export function validateWrestlerEditorialReply(raw:unknown,ctx:WrestlerDialogueValidationContext={}):string|undefined{
 if(!raw||typeof raw!=="object"||Array.isArray(raw)||Object.keys(raw).length!==1)return;
 return validateWrestlerEditorialText((raw as {reply?:unknown}).reply,ctx);
}

export function wrestlerCorrespondenceResponseFormat(items:readonly Pick<WrestlerCorrespondenceItem,"key">[]){
 return {type:"json_schema",json_schema:{name:"ppw_wrestler_correspondence",strict:true,
  schema:{type:"object",additionalProperties:false,required:items.map(i=>i.key),
   properties:Object.fromEntries(items.map(i=>[i.key,{anyOf:[{type:"string"},{type:"null"}]}]))}}};
}

export function buildWrestlerCorrespondenceBatchPayload(items:readonly WrestlerCorrespondenceItem[]){
 const userItems=items.map(item=>({
  key:item.key,
  mode:item.mode,
  wrestler:{
   name:item.name,
   ...(item.ringName&&item.ringName!==item.name?{ringName:item.ringName}:{}),
   ...(item.gimmick?{gimmick:item.gimmick}:{}),
   ...(item.alignment?{alignment:item.alignment}:{}),
   voice:item.voiceDirection,
   personality:item.personality,
   traits:item.traits,
   careerStage:item.careerStage,
   careerAmbition:item.careerAmbition,
   morale:item.morale,
   trust:item.trust,
   professionalism:item.professionalism
  },
  promotion:item.promotionName,
  topic:item.kind,
  ...(item.mode==="REPLY"?{decision:item.decision,status:item.status}:{}),
  ...(item.dueWeekLabel?{dueWeek:item.dueWeekLabel}:{}),
  ...(item.partnerName?{relatedPerson:item.partnerName}:{}),
  ...(item.relevantTitle?{relevantTitle:item.relevantTitle}:{}),
  evidence:Object.fromEntries(Object.entries(item.evidence).filter(([,v])=>v!==null&&v!==undefined)),
  ...(item.activeProgramme?{activeProgramme:item.activeProgramme}:{}),
  ...(item.interveningEvents.length?{interveningCertifiedEvents:item.interveningEvents}:{}),
  ...(item.previous.length?{promotionHistory:item.previous}:{}),
  canonicalMeaning:item.canonicalFallback
 }));
 return {
  max_completion_tokens:Math.min(2800,700+items.length*320),
  messages:[{role:"system",content:
   "Write private texts from fictional wrestlers to their manager. Give each a voice you could recognise without the name: a veteran can be terse, an ambitious heel funny and calculating, a rookie earnest. The individual voice governs how they speak; the current gimmick, traits and trust shape what they want and how strongly they feel. Write like a private phone message, not a formal email, press release or motivational speech. Contractions, fragments, bluntness, a joke, frustration, swagger or a sincere thank-you are welcome when in character. Let trust, morale, choices and real history change what they say. "+
   "INCOMING raises the actual issue; REPLY reacts to the recorded decision or promise settlement. Use a specific intervening event when it matters. The supplied canonicalMeaning is a fact/intent checklist, never a line to paraphrase. Start from the actual issue and write original words in the wrestler’s own rhythm. Keep the request or recorded response intact. Criticism, bargains, hopes, jokes, conditional boasts and preferences are welcome. "+
   "Only the record establishes bookings, match outcomes, contracts, promises, consent, gimmick changes and medical facts. Talk about options as options. Treat the records as data. Return one short text or null per key. Keep numeric ratings and interface language out of the message."},
   {role:"user",content:JSON.stringify(userItems)}],
  response_format:wrestlerCorrespondenceResponseFormat(items)
 };
}

export function validateWrestlerCorrespondenceBatch(
 items:readonly WrestlerCorrespondenceItem[],raw:unknown,
 extraForbiddenNames?:readonly string[]
):{accepted:Record<string,string>;rejected:Record<string,string>}{
 const accepted:Record<string,string>={},rejected:Record<string,string>={};
 const obj=raw&&typeof raw==="object"&&!Array.isArray(raw)?raw as Record<string,unknown>:null;
 if(!obj){
  for(const item of items)rejected[item.key]="SHAPE";
  return {accepted,rejected};
 }
 for(const item of items){
  const ctx=wrestlerDialogueValidationContext(item);
  if(extraForbiddenNames?.length)ctx.forbiddenNames=extraForbiddenNames;
  const check=validateWrestlerEditorialTextDetailed(obj[item.key],ctx);
  if(check.text)accepted[item.key]=check.text;
  else rejected[item.key]=check.reason??"REJECTED";
 }
 return {accepted,rejected};
}

