/** Ringside Crowd Noise — deterministic editorial reactions to certified results.
 * These are explicitly generated reaction *flavour*, not sourced social posts,
 * fan identities, backstage knowledge or an alternative simulation.
 * No extra reads, paid models, writeback or current-World lookups.
 */
import type {CompletedShowView,ShowResultEntry} from "../db/show-results-view.js";
import {describeNoWinnerFinish,matchSideBillings,matchWinnerBilling} from "./show-match-story.js";
import {isNoWinnerMatchFinish} from "../simulation/legacy/match-finishes.js";

export type ReactionVoice="THE FRONT ROW"|"THE SKEPTICAL SMARK"|"THE TAPE TRADER"|
 "THE DIEHARD"|"THE HEEL DEFENDER"|"THE CONCERNED FAN"|"THE RIVALRY ADDICT"|"THE BACK ROW";
export type ReactionMood="BUZZ"|"DEBATE"|"CONCERN"|"COLD";
export interface ResultReaction {
 slotId:string;voice:ReactionVoice;mood:ReactionMood;
 text:string;reply?:{voice:ReactionVoice;text:string};
 source:"TITLE"|"MEDICAL"|"FINISH"|"CRITIC_CROWD"|
  "RIVALRY"|"ELIMINATION"|"ANGLE"|"MATCH";
}
type Candidate=ResultReaction&{priority:number;position:number};
function pick(lines:readonly string[],key:string,salt:number):string{
 let hash=(2166136261^salt)>>>0;
 for(const c of key){hash^=c.charCodeAt(0);hash=Math.imul(hash,16777619);}
 return lines[(hash>>>0)%lines.length]!;
}
function officialWinner(entry:ShowResultEntry):string|null{
 return matchWinnerBilling(entry.matchContext)||null;
}
function contender(entry:ShowResultEntry):string{
 return (entry.matchContext?matchSideBillings(entry.matchContext).join(" vs "):"")||
  (entry.type==="SEGMENT"?entry.headline:"this contest");
}
const angleRivalryReactions={
 anticipation:{voice:"THE RIVALRY ADDICT",mood:"BUZZ",priority:78,lines:[
  "That's enough to get me watching next week.",
  "I'll be there for whatever comes after this.",
  "This has me looking forward to the next show.",
  "I'm more interested in what comes next than in arguing about tonight.",
  "Don't make me wait too long for the next chapter.",
  "I'm buying in. Give me the follow-up while I still care.",
 ]},
 fatigue:{voice:"THE SKEPTICAL SMARK",mood:"COLD",priority:73,lines:[
  "I'm ready for this story to take a different turn.",
  "I wanted something that would make me care about this feud again.",
  "Another chapter and I'm still waiting for the one that changes things.",
  "I'd give this one a week off and come back with something fresh.",
  "I used to look forward to this. Tonight it felt like waiting around.",
  "I could do with a little less of this feud on the next show.",
 ]},
 shock:{voice:"THE FRONT ROW",mood:"BUZZ",priority:109,lines:[
  "I did a double take. I wasn't ready for that.",
  "That's going to be the first thing my mates ask me about tomorrow.",
  "One minute I thought I knew where this was going. Then that happened.",
  "I actually stopped talking when I saw it.",
  "I was halfway to the aisle and turned right round.",
  "Well, that woke me up. I want to see how everybody answers for it.",
 ]},
 payoff:{voice:"THE DIEHARD",mood:"DEBATE",priority:88,lines:[
  "I've been following this feud. Glad we got to see the ending.",
  "That's the chapter we'll be arguing about when we look back on this feud.",
  "Closing the story gives me a reason to revisit the earlier chapters.",
  "I wanted an ending we could talk about. That's what I got.",
  "Now that it's over, I'm interested in what they do next.",
  "Endings make or break these things for me. I need to sit with this one.",
 ]},
 sympathy:{voice:"THE CONCERNED FAN",mood:"CONCERN",priority:86,lines:[
  "I was rooting for the person on the receiving end.",
  "I'm still thinking about how hard that was to watch.",
  "I hope we get to hear their side after that.",
  "That made me want to see them get a fair shot.",
  "I wanted somebody in their corner after seeing that.",
  "Hard to watch that and leave without picking a side.",
 ]},
} as const;
function angleRivalryReaction(entry:ShowResultEntry){
 if(entry.segmentContext?.certifiedReturn||entry.segmentContext?.mysteryAttack||entry.segmentContext?.certifiedReveal)
  return angleRivalryReactions.shock;
 if(entry.segmentContext?.scene?.purpose==="REFUSED_HANDSHAKE")return angleRivalryReactions.sympathy;
 if(entry.segmentContext?.scene?.purpose==="RESPECT_HANDSHAKE")return angleRivalryReactions.payoff;
 if(entry.segmentContext?.scene?.purpose==="AUTHORITY_MAKES_MATCH")return angleRivalryReactions.anticipation;
 const chapter=entry.programmeChapters?.[0];
 const kind=entry.segmentKind;
 if(chapter?.finaleCrowd!==undefined)return angleRivalryReactions.payoff;
 if(kind==="RESCUE"||
   entry.segmentContext?.scene?.purpose==="BUILD_TARGET_SYMPATHY"&&entry.segmentContext.targetNames.length)
  return angleRivalryReactions.sympathy;
 if(chapter&&entry.crowdResponse>=75&&
   (kind==="ATTACK"||kind==="POST_MATCH_ASSAULT"||kind==="TURN"||kind==="DEBUT"))
  return angleRivalryReactions.shock;
 if(chapter&&chapter.precedingAngles>=2&&entry.crowdResponse<45)
  return angleRivalryReactions.fatigue;
 if(chapter||kind==="VIDEO_PACKAGE"&&entry.segmentContext?.videoPurpose==="RETURN_HYPE")
  return angleRivalryReactions.anticipation;
 return null;
}
function candidate(entry:ShowResultEntry,showId:string):Candidate|null{
 const key=showId+":"+entry.slotId;
 const base={slotId:entry.slotId,position:entry.position};
 const f=entry.fallout, winner=officialWinner(entry),bout=contender(entry);
 if(entry.type==="MATCH"){
  if(f?.title?.changed){
   const plural=f.title.division==="TAG";
   return {...base,voice:"THE FRONT ROW",mood:"BUZZ",source:"TITLE",priority:130,
    text:pick([
     f.title.winnerName+(plural?" are the new champions. ":" is the new champion. ")+
      "The "+f.title.name+" division needed that shake-up.",
     f.title.winnerName+" with the "+f.title.name+"? The division suddenly looks a whole lot more interesting.",
     "That belt really has changed hands. "+f.title.winnerName+(plural?" take ":" takes ")+"the "+f.title.name+" — and everybody else has homework.",
    ],key,1),
    reply:{voice:"THE SKEPTICAL SMARK",
     text:pick([
      "Good moment for "+f.title.winnerName+". Let's see what that reign looks like once the celebrating stops.",
      "Winning it is the easy bit. "+f.title.winnerName+" has to hold on to it now.",
      "Fine, I'll admit it. "+f.title.winnerName+" earned that one. First defence had better be good.",
      "Great scenes. Now book "+f.title.winnerName+" a challenger who makes us nervous.",
      "I give it three defences before somebody cheats "+f.title.winnerName+" out of it. Hope I'm wrong.",
     ],key,11)}};
  }
  const injury=f?.injuries[0];
  if(injury)return {...base,voice:"THE CONCERNED FAN",mood:"CONCERN",source:"MEDICAL",priority:116,
   text:pick([
    injury.personName+" was hurt"+(injury.stoppage?" badly enough for the referee to stop it":" during that match")+
     ". Forget the arguments about the result — hoping they're all right.",
    "Wishing "+injury.personName+" well after "+bout+".",
    "Not the way anyone wanted "+bout+" to end for "+injury.personName+". Sending good vibes.",
    "Wrestling is still real enough to hurt people. Hoping "+injury.personName+" is back soon.",
   ],key,12)};
  if(isNoWinnerMatchFinish(entry.outcome)||entry.outcome==="INJURY_STOPPAGE"&&!winner)
   return {...base,voice:"THE SKEPTICAL SMARK",mood:"DEBATE",source:"FINISH",priority:95,
    text:bout+". "+describeNoWinnerFinish(entry.outcome,entry.matchContext?.format.startsWith("Iron Man Match · "))+
     " I'm still thinking about that ending."};
  const rating=f?.ratingStars;
  if(rating!==undefined&&rating>=3.75&&entry.crowdResponse<50)
   return {...base,voice:"THE TAPE TRADER",mood:"DEBATE",source:"CRITIC_CROWD",priority:101,
    text:pick([
     bout+" had the technique, but the room never went with it. Great wrestling doesn't guarantee great theatre.",
     "I liked the work in "+bout+". The quiet crowd? That's the bit the critics can't hand-wave away.",
    ],key,2),
    reply:{voice:"THE DIEHARD",
     text:"I paid to feel something, not sit an exam. If the audience was quiet, the match still had a problem."}};
  if(rating!==undefined&&rating<2.5&&entry.crowdResponse>=78)
   return {...base,voice:"THE DIEHARD",mood:"DEBATE",source:"CRITIC_CROWD",priority:99,
    text:pick([
     "The critics can keep their notebooks. "+bout+" had that building losing its mind.",
     bout+" wasn't a technical masterpiece and I don't care. Sometimes wrestling is just ridiculous fun.",
    ],key,3),
    reply:{voice:"THE TAPE TRADER",
     text:"Being popular and being well worked aren't the same thing. I can enjoy the noise and still want a better match."}};
  if(entry.outcome==="OVER_THE_TOP_ROPE"&&f?.eliminations.length){
   const last=f.eliminations.at(-1)!;
   return {...base,voice:"THE FRONT ROW",mood:"BUZZ",source:"ELIMINATION",priority:97,
    text:last+" went out, "+(winner??"the winner")+" finished on top. I need to see that final stretch again."};
  }
  if(entry.outcome==="DISQUALIFICATION")
   return {...base,voice:"THE HEEL DEFENDER",mood:"DEBATE",source:"FINISH",priority:94,
    text:pick([
     "I'm fine with the referee calling "+bout+". What are the rules for if nobody has to follow them?",
     "A DQ in "+bout+"? Somebody lost their temper and the referee did their job.",
     "Everybody hates a DQ until their favourite gets jumped. The ref got "+bout+" right.",
    ],key,13),
    reply:{voice:"THE SKEPTICAL SMARK",
     text:pick([
      "The ref can be right and it can still be a lousy way to leave the match.",
      "Right call, rubbish ending. Both things can be true.",
      "Fine, but I didn't pay to watch a rulebook win.",
     ],key,14)}};
  if(entry.outcome==="FOREIGN_OBJECT")
   return {...base,voice:"THE HEEL DEFENDER",mood:"DEBATE",source:"FINISH",priority:94,
    text:(f?.finishCheaterName?f.finishCheaterName+" knew exactly what they were doing. ":"Call it dirty if you want. ")+
     (winner?winner+" got the win. ":"")+
     pick(["I'd rather argue about a dirty win than forget how the match ended.",
      "Wrestling has always had villains. Boo them louder.",
      "Cheating works if you don't get caught. That's not my rule.",
     ],key,15),
    reply:{voice:"THE SKEPTICAL SMARK",
     text:pick([
      "A dirty win is worth arguing about, sure. The referee missing it is exactly why I'm still annoyed.",
      "Where was the referee looking? Honestly.",
      "Someone get that referee an eye test before next week.",
     ],key,16)}};
  if(f?.interference?.outcome==="SUCCESS")
   return {...base,voice:"THE SKEPTICAL SMARK",mood:"DEBATE",source:"FINISH",priority:91,
    text:pick([
     "A run-in changed the complexion of "+bout+". Next week someone had better have something to say about that.",
     "Didn't see that interference coming in "+bout+". Somebody's making enemies.",
     "Outside help in "+bout+"? That's going to start a war.",
    ],key,17)};
  if(f?.programmeSignal==="PROGRAMME_REPETITION"&&f.linkedProgrammes)
   return {...base,voice:"THE SKEPTICAL SMARK",mood:"DEBATE",source:"RIVALRY",priority:87,
    text:pick([
     "Even a good feud needs a new chapter. "+bout+" is getting awfully familiar. Repetition isn't heat.",
     "I could have booked "+bout+" from my sofa. Surprise us next time.",
     "Is it me, or have we seen "+bout+" a few too many times now?",
    ],key,18)};
  if(entry.matchContext?.matchStakes?.triggered){
   const stakes=entry.matchContext.matchStakes;
   const loser=stakes.loserName??"the defeated wrestler";
   const text=stakes.kind==="LOSER_LEAVES_TOWN"?
    loser+" is gone after "+bout+". That stipulation actually bit, and the crowd felt every second of it.":
    stakes.kind==="CAREER_ON_THE_LINE"?
     "Still taking in "+bout+". Watching "+loser+"’s in-ring career end like that hits hard.":
    stakes.kind==="MASK_VS_MASK"?
     loser+" had to unmask after "+bout+". That is the kind of moment fans remember for years.":
     loser+" lost their hair after "+bout+". Brutal stipulation, loud building.";
   return {...base,voice:"THE FRONT ROW",mood:"BUZZ",source:"FINISH",priority:95,text};
  }
  if(entry.matchContext?.contenderStakes){
   const stakes=entry.matchContext.contenderStakes;
   return {...base,voice:"THE RIVALRY ADDICT",mood:stakes.earned?"BUZZ":"DEBATE",source:"TITLE",priority:86,
    text:stakes.earned&&winner?
     winner+" just earned a shot at the "+stakes.championshipName+". Now put them in the ring with the champion.":
     "A No. 1 contender match for the "+stakes.championshipName+" with no clear challenger? That title picture is wide open."};
  }
  if(f?.programmeSignal==="HOT_PROGRAMME"&&f.linkedProgrammes&&entry.crowdResponse>=65)
   return {...base,voice:"THE RIVALRY ADDICT",mood:"BUZZ",source:"RIVALRY",priority:83,
    text:pick([
     "That's the kind of heat that makes a rivalry feel alive. "+bout+" has me invested in what comes next.",
     "Every chapter of "+bout+" gets louder. Don't you dare end it early.",
     "I'm fully invested in "+bout+". Somebody tell me when the next chapter is.",
     "The way that crowd reacted to "+bout+"? This feud is the hottest thing going.",
    ],key,19)};
  if(rating!==undefined&&rating>=4.25)
   return {...base,voice:"THE TAPE TRADER",mood:"BUZZ",source:"MATCH",priority:82,
    text:pick([
     bout+" was the kind of wrestling worth clearing an evening for. I already want the rematch.",
     bout+" held my attention without asking me to remember every week of television. That's a good match to lend someone.",
     "I'm glad "+bout+" had enough on the page to stand on its own. I would watch it with the sound off and see what still lands.",
    ],key,4),
    ...(entry.crowdResponse<70?{reply:{voice:"THE FRONT ROW" as const,
     text:"I'd still put the crowd back in that test. Good wrestling can leave a room cold and I want to know why this one did."}}:{})};
  if(entry.outcome==="VERBAL_SURRENDER"&&entry.crowdResponse>=65)
   return {...base,voice:"THE FRONT ROW",mood:"BUZZ",source:"FINISH",priority:80,
    text:(winner??"The winner")+" heard those two words: 'I quit'. Nobody had to count three."};
  if(entry.outcome==="SUBMISSION"&&entry.crowdResponse>=65)
   return {...base,voice:"THE FRONT ROW",mood:"BUZZ",source:"FINISH",priority:80,
    text:(winner??"The winner")+" forced the submission, and the place came unglued. Sometimes a tap-out says everything."};
  if(entry.outcome==="FLASH_PIN"&&entry.crowdResponse>=65)
   return {...base,voice:"THE SKEPTICAL SMARK",mood:"DEBATE",source:"FINISH",priority:80,
    text:"A flash pin in "+bout+"? Blink and you've missed it. The losing side is going to hate that one."};
  if(entry.crowdResponse>=82)
   return {...base,voice:"THE FRONT ROW",mood:"BUZZ",source:"MATCH",priority:73,
    text:pick([
     "The noise during "+bout+" was unreal. I could barely hear myself complain, which is saying something.",
     bout+" had the whole building on its feet. That's why we buy tickets.",
    ],key,5)};
  if(entry.crowdResponse<42)
   return {...base,voice:"THE BACK ROW",mood:"COLD",source:"MATCH",priority:63,
    text:pick([
     "We wanted to care about "+bout+". It never quite hooked the room.",
     "Bit of a long night for "+bout+". I was waiting for it to get going.",
     bout+" didn't give me much to talk about on the way home.",
     "Not every match can be a classic. "+bout+" really wasn't.",
    ],key,6)};
  return {...base,voice:"THE BACK ROW",mood:"DEBATE",source:"MATCH",priority:20,
   text:pick([
    "Still thinking about "+bout+". There's always one match that divides the car ride home.",
    "Decent enough from "+bout+". Not one for the highlight reel, not one to skip either.",
    "My mate loved "+bout+". I thought it was fine. We're still arguing.",
    "Solid from "+bout+". Every card needs a match that does its job.",
   ],key,7)};
 }
 if(entry.outcome==="REFUSED"||entry.outcome==="INTERRUPTED")
  return {...base,voice:"THE SKEPTICAL SMARK",mood:"DEBATE",source:"ANGLE",priority:85,
   text:entry.outcome==="REFUSED"?
    "That "+(entry.segmentKind??"angle").toLowerCase().replaceAll("_"," ")+" was refused. That's quite an awkward silence to leave hanging.":
    "The "+(entry.segmentKind??"angle").toLowerCase().replaceAll("_"," ")+" was interrupted. Someone definitely owes us a follow-up."};
 if(entry.outcome!=="HAPPENS")return null;
 const rivalry=angleRivalryReaction(entry);
 if(rivalry)return {...base,source:"ANGLE",voice:rivalry.voice,mood:rivalry.mood,
  priority:rivalry.priority,text:entry.headline.replace(/[.!?]+$/,"")+". "+pick(rivalry.lines,key,27)};
 if(entry.intent==="TURN_OCCURRED")
  return {...base,voice:"THE FRONT ROW",mood:"BUZZ",source:"ANGLE",priority:108,
   text:pick([
    "That turn! "+entry.headline+". I saw the warning signs and still got caught out.",
    entry.headline+". I actually gasped. Out loud. In public.",
    "Never trust anyone in wrestling. "+entry.headline+" proves it again.",
   ],key,20),
   reply:{voice:"THE HEEL DEFENDER",
    text:pick([
     "Call it betrayal if you want. I want to see what they do now the mask is off.",
     "Best decision they've made in years. Fight me.",
     "Took them long enough. Now it gets interesting.",
    ],key,21)}};
 if(entry.intent==="DEBUT_OCCURRED")
  return {...base,voice:"THE DIEHARD",mood:"BUZZ",source:"ANGLE",priority:104,
   text:pick([
    "A debut worth getting out of your seat for. "+entry.headline+". Now give them something worth doing.",
    entry.headline+". New faces, new possibilities. I'm in.",
    "Didn't expect that debut tonight. "+entry.headline+". The roster just got deeper.",
   ],key,22),
   reply:{voice:"THE SKEPTICAL SMARK",
    text:pick([
     "A grand entrance is one night. I'm more interested in the first real rivalry.",
     "Debuts are easy. Week three is where we find out.",
     "Give it a month before you crown anyone.",
    ],key,23)}};
 if(entry.crowdResponse>=84)
  return {...base,voice:"THE FRONT ROW",mood:"BUZZ",source:"ANGLE",priority:76,
   text:pick([
    "That "+(entry.segmentKind??"segment").toLowerCase().replaceAll("_"," ")+" really landed. The reactions were half the show.",
    entry.headline+". The whole place was on its feet.",
    "Best bit of the night for me: "+entry.headline+".",
   ],key,24)};
 if(entry.crowdResponse<40)
  return {...base,voice:"THE SKEPTICAL SMARK",mood:"COLD",source:"ANGLE",priority:58,
   text:pick([
    "Not every idea needs another week of airtime. That "+(entry.segmentKind??"segment").toLowerCase().replaceAll("_"," ")+" struggled.",
    entry.headline+"? Toilet break, for most of my row.",
    "That "+(entry.segmentKind??"segment").toLowerCase().replaceAll("_"," ")+" needed something it didn't have.",
   ],key,25)};
 return {...base,voice:"THE BACK ROW",mood:"DEBATE",source:"ANGLE",priority:18,
  text:pick([
   entry.headline+". Half our row loved it, half hated it. That's wrestling for you.",
   entry.headline+". Fine. Moving on.",
   entry.headline+". Did its job; I'll wait to see where it goes.",
  ],key,26)};
}
/** The feed is fictional but the personalities shouldn't be interchangeable.
 * Only revisit the original certified match when adapting a generic reaction.
 * Never invent a move, an injury, an actual fan eyewitness or a new outcome.
 */
function fanVoiceForGenericMatch(
 voice:ReactionVoice,mood:ReactionMood,entry:ShowResultEntry,
):string|null{
 const bout=contender(entry);
 if(mood==="BUZZ"){
  const lines:Record<ReactionVoice,string>={
   "THE FRONT ROW":"The noise for "+bout+" was extraordinary. That's why people love live wrestling.",
   "THE SKEPTICAL SMARK":"I came ready to nitpick "+bout+", but that crowd reaction was difficult to argue with.",
   "THE TAPE TRADER":"That building got behind "+bout+". I'll be watching the match again to see how it holds up.",
   "THE DIEHARD":"Give me nights like "+bout+" every week. The reaction was ridiculous.",
   "THE HEEL DEFENDER":"Love the result or hate it, "+bout+" absolutely had the room.",
   "THE CONCERNED FAN":"That was a passionate crowd for "+bout+". Here's hoping the wrestlers keep that momentum.",
   "THE RIVALRY ADDICT":"The reaction to "+bout+" was huge. Now give me a reason to care about what happens next.",
   "THE BACK ROW":"I thought "+bout+" might split the room. Instead, everyone sounded invested."
  };
  return lines[voice];
 }
 if(mood==="COLD"){
  const lines:Partial<Record<ReactionVoice,string>>={
   "THE BACK ROW":"The room never really came along for "+bout+". There was a lot of work left to do.",
   "THE DIEHARD":"I wanted to get into "+bout+", honestly. That crowd never found its way in.",
   "THE SKEPTICAL SMARK":"Not much heat for "+bout+". You can't argue an audience into caring.",
   "THE TAPE TRADER":"I'll revisit "+bout+" on tape, but the response in the building was quiet."
  };
  return lines[voice]??null;
 }
 if(mood==="DEBATE"){
  const lines:Partial<Record<ReactionVoice,string>>={
   "THE BACK ROW":"I'm still making up my mind about "+bout+". That one divided the discussion on the way home.",
   "THE SKEPTICAL SMARK":"Not convinced "+bout+" settled the argument. People will be picking it apart.",
   "THE TAPE TRADER":"Put "+bout+" on the watch-again list. There's more to discuss than the first impression.",
   "THE DIEHARD":"I know people disagree about "+bout+". That's half the reason I love wrestling."
  };
  return lines[voice]??null;
 }
 return null;
}
/** Different wrestling perspectives on the *same* certified rivalry, rather
 * than changing @FeudEnjoyer's handle on duplicated copy. No new match,
 * backstage event, momentum change or wrestler statement is implied.
 */
function fanVoiceForRivalry(voice:ReactionVoice,entry:ShowResultEntry):string|null{
 const signal=entry.fallout?.programmeSignal;
 const bout=contender(entry);
 if(signal==="HOT_PROGRAMME"){
  const lines:Record<ReactionVoice,string>={
   "THE FRONT ROW":"That reaction when "+bout+" came around? The building was ready for another chapter.",
   "THE SKEPTICAL SMARK":"I'll give "+bout+" this: the audience bought the conflict. Now the next beat has to earn it.",
   "THE TAPE TRADER":"I want to rewatch "+bout+" before calling the feud's best chapter. The crowd certainly voted.",
   "THE DIEHARD":"I came for "+bout+" and that crowd gave the feud exactly the noise it needed. More, please.",
   "THE HEEL DEFENDER":"Who says the bad guys can't keep a feud hot? "+bout+" had the entire room arguing.",
   "THE CONCERNED FAN":"Loved how invested the audience was in "+bout+". Hope the wrestlers can keep that intensity.",
   "THE RIVALRY ADDICT":"That's the sort of response a rivalry needs. "+bout+" has me watching what happens next.",
   "THE BACK ROW":"People were standing through "+bout+". Hard to pretend that feud isn't connecting."
  };
  return lines[voice];
 }
 if(signal==="PROGRAMME_REPETITION"){
  const lines:Record<ReactionVoice,string>={
   "THE FRONT ROW":"I've seen "+bout+" more than once now. Give us a twist worth shouting about.",
   "THE SKEPTICAL SMARK":"Even a good feud needs a new chapter. "+bout+" is getting awfully familiar.",
   "THE TAPE TRADER":"The tape collection already has plenty of "+bout+". I'd like some fresh stakes.",
   "THE DIEHARD":"I'll still watch "+bout+", but I want something new to take home next time.",
   "THE HEEL DEFENDER":"Maybe the bad guys have a point. "+bout+" keeps circling the same argument.",
   "THE CONCERNED FAN":"The people in "+bout+" deserve a proper next chapter, not just another replay.",
   "THE RIVALRY ADDICT":"I'm still following "+bout+", but an escalation would do wonders for this feud.",
   "THE BACK ROW":"My section is starting to predict "+bout+" before the bell. Please surprise us."
  };
  return lines[voice];
 }
 return null;
}
/** Most important distinct *recorded* slots; no synthetic accounts, no polling.
 * Caller can click the source slot in the already-loaded broadcast.
 */
export function showReactionWire(
 show:CompletedShowView,limit=5,
):ResultReaction[]{
 if(!Number.isSafeInteger(limit)||limit<0||limit>8)
  throw new Error("Invalid Ringside reaction limit");
 if(limit===0)return [];
 const candidates=show.entries.flatMap(entry=>{
  const story=candidate(entry,show.showId);
  return story?[story]:[];
 });
 const selected=candidates.sort((a,b)=>b.priority-a.priority||a.position-b.position||
  a.slotId.localeCompare(b.slotId)).slice(0,limit);
 // Diverse fictional perspectives, still sourced from the same certified slots.
 const used=new Set<ReactionVoice>();
 const voices:readonly ReactionVoice[]=["THE BACK ROW","THE DIEHARD","THE TAPE TRADER",
  "THE SKEPTICAL SMARK","THE FRONT ROW","THE RIVALRY ADDICT",
  "THE HEEL DEFENDER","THE CONCERNED FAN"];
 return selected.map(({priority:_priority,position:_position,...reaction})=>{
  if(used.has(reaction.voice)){
   const replacement=voices.find(v=>!used.has(v)&&v!==reaction.reply?.voice&&
    (reaction.mood!=="CONCERN"||v==="THE CONCERNED FAN"));
   if(replacement){
    // The same generic text assigned to five unrelated voices is robotic.
    // Rephrase only when the certified evidence supports that voice.
    if(reaction.source==="TITLE"){
     const title=show.entries.find(entry=>entry.slotId===reaction.slotId)?.fallout?.title;
     if(title?.changed){
      reaction.voice=replacement;
      reaction.text=title.division==="TAG"?
       "Time to see which team can take the "+title.name+" off "+title.winnerName+".":
       "I got my title change. Now I want to see who steps up to "+title.winnerName+".";
      reaction.reply={voice:"THE RIVALRY ADDICT",text:"That "+title.name+" win gives the whole division something to chase."};
     }
    }else if(reaction.source==="MATCH"||reaction.source==="RIVALRY"){
     const entry=show.entries.find(e=>e.slotId===reaction.slotId);
     const copy=entry&&(reaction.source==="RIVALRY"?
      fanVoiceForRivalry(replacement,entry):
      fanVoiceForGenericMatch(replacement,reaction.mood,entry));
     if(copy){reaction.voice=replacement;reaction.text=copy;}
    }
    // A championship change, injury or other major factual event keeps
    // its specialist speaker if no safe authored alternative exists.
   }
  }
  used.add(reaction.voice);
  return reaction;
 });
}
