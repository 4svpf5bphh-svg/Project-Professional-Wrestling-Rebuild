import {isHandshakePurpose} from "./angle-scene.js";
/** Public, in-character HOT TAG voices from certified wrestling receipts.
 * This is presentation of existing evidence, not wrestler-authored messages,
 * Backstage disclosure, a new incident or a simulation modifier.
 * Re-opening a completed show or published article yields identical posts.
 */
import type {CompletedShowView} from "../db/show-results-view.js";
import type {HotTagNewsStory} from "./hot-tag-news.js";
import {HOT_TAG_FAN_ACCOUNTS,stableHotTagHash} from "./hot-tag-news.js";
import {matchWinnerTitleResult} from "./show-match-story.js";
import {publicWrestlerVoice} from "./wrestler-editorial-voice.js";

export interface HotTagWrestlerPost {
 personId:string;displayName:string;handle:string;avatar:"🎤";
 text:string;slotId:string;origin:"SHOW"|"NEWS";
 likes:number;replies:number;reposts:number;
}
export interface VerifiedHotTagAward {
 year:number;week:number;kind:"MATCH"|"ANGLE";
 promotionId:string;showId:string;slotId:string;
 personIds:readonly string[];peopleNames:readonly string[];
}
type Candidate={post:HotTagWrestlerPost;priority:number;position:number};
const validId=(id:unknown):id is string=>
 typeof id==="string"&&id.length>0&&id.length<=200;
const validName=(name:unknown):name is string=>
 typeof name==="string"&&name.trim().length>0&&name.length<=160;
const choose=(key:string,lines:readonly string[])=>
 lines[stableHotTagHash(key)%lines.length]!;
/** Same wrestler, same situation, consecutive weeks: step through the pool
 * so a regular winner cannot repeat a line until the whole pool is used. */
const rotation=(personId:string,situation:string,weekIndex:number)=>
 stableHotTagHash(personId+":"+situation)+Math.max(0,Math.floor(weekIndex));
const rotate=(personId:string,situation:string,weekIndex:number,lines:readonly string[])=>
 lines[rotation(personId,situation,weekIndex)%lines.length]!;
const handleSlug=(name:string)=>name.normalize("NFKD").replace(/[^a-zA-Z0-9]/g,"").slice(0,17);
function identity(personId:string,name:string){
 const slug=handleSlug(name)||"Wrestler";
 return "@"+slug+stableHotTagHash(personId).toString(36).slice(0,4);
}
/** Keep the stable account identity for links and cached editorial. Shorten
 * only the displayed handle when this feed can distinguish the wrestlers. */
export function hotTagDisplayHandle(post:HotTagWrestlerPost,feed:readonly HotTagWrestlerPost[]){
 const slug=handleSlug(post.displayName);
 if(!slug||HOT_TAG_FAN_ACCOUNTS.some(fan=>fan.handle.toLowerCase()==="@"+slug.toLowerCase())||
  feed.some(other=>other.personId!==post.personId&&
  handleSlug(other.displayName).toLowerCase()===slug.toLowerCase()))return post.handle;
 return "@"+slug;
}
function post(personId:string,name:string,slotId:string,origin:"SHOW"|"NEWS",
 key:string,lines:readonly string[],voice?:{character?:string|null;kind:"WIN"|"ANGLE"|"AWARD";team?:boolean;
  situation:string;weekIndex:number}):HotTagWrestlerPost{
 const seed=stableHotTagHash(key+":"+personId);
 const text=voice?rotate(personId,voice.situation,voice.weekIndex,lines):choose(key+":"+personId,lines);
 return {personId,displayName:name,handle:identity(personId,name),avatar:"🎤",
  slotId,origin,text:voice?publicWrestlerVoice(personId,name,voice.character,text,voice.kind,voice.team,
   rotation(personId,"signature:"+voice.kind,voice.weekIndex)):text,
  likes:90+seed%2150,replies:6+(seed>>>7)%205,reposts:3+(seed>>>13)%270};
}
function opponentText(name:string|undefined){
 return validName(name)?" "+name.trim()+", you know where to find me.":"";
}
/** Important completed moments only: never compose a voice from an
 * unplayed segment, an ambiguous winner or an unconfirmed news story.
 * Three posts maximum per show, and never more than one per wrestler.
 */
export function projectHotTagShowWrestlerPosts(show:CompletedShowView):HotTagWrestlerPost[]{
 const candidates:Candidate[]=[];
 const weekIndex=(show.year-1)*52+show.week;
 const event=validName(show.showName)?show.showName.trim():"";
 const at=event?" at "+event:"";
 for(const e of show.entries){
  if(e.type==="MATCH"){
   const match=e.matchContext;
   if(!match?.sideParticipants?.length||!match.winnerNames.length)continue;
   const winnerSides=match.sideParticipants.filter(side=>
    side.length===match.winnerNames.length&&
    side.every(p=>match.winnerNames.includes(p.name)));
   if(winnerSides.length!==1)continue;
   const winningSide=winnerSides[0]!;
   const speaker=winningSide[0];
   if(!speaker||!validId(speaker.personId)||!validName(speaker.name))continue;
   const alias=e.performerIdentities?.find(p=>p.personId===speaker.personId)?.ringName;
   const name=validName(alias)?alias:speaker.name;
   const team=winningSide.length>1;
   const opponent=match.sideParticipants.length===2&&
    match.sideParticipants.find(side=>side!==winningSide)?.length===1?
    match.sideParticipants.find(side=>side!==winningSide)?.[0]?.name:undefined;
   const belt=e.fallout?.title;
   const titleResult=matchWinnerTitleResult(match,belt);
   const wonTitle=belt&&titleResult==="WON";
   const defended=titleResult==="RETAINED";
   const stakes=match.matchStakes?.triggered?match.matchStakes:undefined;
   const contenderWin=Boolean(match.contenderStakes?.earned);
   const contenderBelt=match.contenderStakes?.championshipName??"the championship";
   const rival=validName(opponent)?opponent.trim():"";
   const vs=rival?" "+rival:"";
   const I=team?"We":"I",me=team?"us":"me",my=team?"our":"my";
   const situation=wonTitle?"BELT":e.outcome==="DISQUALIFICATION"?"DQ":
    e.outcome==="FOREIGN_OBJECT"?"OBJECT":team?"TEAM":defended?"DEFENCE":stakes?"STAKES":contenderWin?"CONTENDER":"WIN";
   const lines=wonTitle?[
    I+" can finally say it. The "+belt.name+" is coming home with "+me+".",
    "Still looking at the "+belt.name+" and trying to take it in. Thank you to everyone who backed "+me+".",
    "Champion"+(team?"s":"")+". Say it slowly. "+(belt.priorHolderName?belt.priorHolderName+" had a good run. ":"")+(team?"Ours":"Mine")+" starts now.",
    "The "+belt.name+" was the goal. Now "+(team?"we":"I")+" get to set a new one.",
    "Somebody wake "+me+" up when it stops feeling like a dream. Actually, don't.",
    (belt.priorHolderName?"Respect to "+belt.priorHolderName+". ":"")+"Now line up, because the "+belt.name+" is defended, not decorated.",
    "Every bump, every empty arena, every long drive. All of it was for tonight"+at+".",
    "The "+belt.name+" looks better already. Don't argue with "+me+" on this.",
    "Woke up a champion. Not getting used to that any time soon.",
    "To everyone who said "+(team?"we":"I")+" wasn't ready: the "+belt.name+" says otherwise.",
   ]:situation==="DQ"?[
    I+" got the decision. That is a hell of a way for the match to end.",
    "You can argue with the referee all you like. "+I+" heard the bell.",
    (rival?rival+" lost the plot. ":"Somebody lost the plot. ")+I+" kept "+my+" focus. Simple as that.",
    "Not how "+(team?"we":"I")+" wanted to win. A win is a win, though.",
    "Rules exist for a reason. Ask the referee"+(rival?", or ask "+rival:"")+".",
    "Ugly ending, clean conscience. "+I+" did nothing wrong out there.",
   ]:situation==="OBJECT"?[
    "The decision stands. You don't have to like it.",
    "Funny how everybody wants to talk about the finish. Nobody wants to talk about who's leaving with the win.",
    "Winning is winning. Write your complaints on a postcard.",
    (rival?rival+" can cry about it. ":"Cry about it. ")+"The referee counted, didn't they?",
    "Everyone has a theory about what happened at the end. "+(team?"We have":"I have")+" the win.",
    "Creative problem-solving. Look it up.",
   ]:team?[
    "We earned that one together"+(vs?" against"+vs+" and company":"")+". Proud of this team.",
    "Everyone saw what our team did tonight. That's how you make a statement.",
    "A team wins and loses together. Tonight we got the win. Onto the next fight.",
    "Talk about the finish all you want. Our hands were raised.",
    "One result. A whole team gets to carry it.",
    "Partner, I'd go to war with you every week. Tonight proved why.",
    "Somebody pass the ice packs. Worth every bruise"+at+".",
    "Tag team wrestling is alive. Come and see it.",
    "The division just got a lot more interesting, and we're the reason.",
    "If you doubted this team, what did tonight tell you?",
   ]:defended?[
    "Championship matches demand everything. I gave it"+(vs?" and"+vs+" made me earn every second":"")+".",
    "A title was at stake. I stepped up when the bell rang.",
    "You don't get many nights like that. I made this one count.",
    "Next contender, take a number. I'll be here.",
    (rival?rival+" came for the belt and left without it. ":"Another challenger, another night. ")+"That's what champions do.",
    "Defending gold is harder than winning it. Ask anyone who's done both.",
    "Still here. Still champion. Still hungry.",
    "That one hurt. Glad it's me hurting with the title on my shoulder.",
    "The title stays where it belongs. Thanks for being loud tonight.",
    "Give me the toughest challenger you have. I mean it.",
   ]:situation==="STAKES"&&stakes?[
    ...(stakes.kind==="LOSER_LEAVES_TOWN"?[
     "The stipulation was clear before the bell. "+(stakes.loserName?stakes.loserName+" is out of here.":"Pack your bags."),
     "Put everything on the line"+at+" and walked out still standing."+(stakes.loserName?" "+stakes.loserName+" knows the terms.":""),
    ]:stakes.kind==="CAREER_ON_THE_LINE"?[
     "Nothing easy about ending a career"+at+". Respect to "+(stakes.loserName??"a great rival")+".",
     "We both knew what the bell meant tonight. "+(stakes.loserName?stakes.loserName+" gave everything.":"Everything was on the line."),
    ]:stakes.kind==="MASK_VS_MASK"?[
     "My mask stays on. "+(stakes.loserName?stakes.loserName+" had to face the crowd without theirs.":"The stipulation held."),
     "Mask vs Mask"+at+" — you remember nights like that forever.",
    ]:[
     "Hair vs Hair"+at+". I walked out intact and kept my word.",
     "When you sign a Hair vs Hair match, you better win it. I did.",
    ])
   ]:situation==="CONTENDER"?[
    "No. 1 contender for the "+contenderBelt+". I earned my place at the front of the line.",
    "Keep the "+contenderBelt+" polished. I won the eliminator and I'm coming for it.",
    "I didn't ask for a favour. I won the contender's match"+at+" and claimed my shot at the "+contenderBelt+".",
    "The champion knows who is next for the "+contenderBelt+". Sign the date.",
   ]:[
    "The bell rang, we fought, and I got the win."+opponentText(opponent),
    "Winning is the easy part to post about. Earning it on the night is another story.",
    "Watch the replay. I know what I did out there.",
    "A good opponent pushes you."+(rival?" "+rival+" pushed me hard.":"")+" Tonight the win was mine.",
    "I'm not asking anybody to agree with me. Just watch the match.",
    (rival?"Respect to "+rival+". ":"")+"Hard night's work. Ice bath, then back to the gym.",
    "One more win"+at+". Keep stacking them and they can't ignore you.",
    "That crowd tonight"+at+"? Unreal. Thank you.",
    "Feeling every one of those strikes this morning. Still smiling.",
    (rival?rival+" will want another go. ":"")+"Door's open. I'll be ready.",
    "No shortcuts. Just work. That's how I'll keep doing it.",
    "Results speak. Mine's saying plenty lately.",
   ];
   const key=show.showId+":"+e.slotId+":WIN";
   candidates.push({post:post(speaker.personId,name,e.slotId,"SHOW",key,lines,{kind:"WIN",team,situation,weekIndex,character:e.performerIdentities?.find(p=>p.personId===speaker.personId)?.character}),
    position:e.position,priority:match.championshipContested?94:
     stakes?93:
     contenderWin?90:
     match.isMainEvent?79:e.crowdResponse>=80?70:42});
   continue;
  }
  if(e.type!=="SEGMENT"||e.outcome!=="HAPPENS")continue;
  const purpose=e.segmentContext?.scene?.purpose;
  const returned=e.segmentContext?.certifiedReturn;
  const revealed=e.segmentContext?.certifiedReveal;
  const mystery=Boolean(e.segmentContext?.mysteryAttack);
  const kind=revealed?"REVEAL_ATTACKER":mystery?"MYSTERY_ATTACK":
   returned?"SURPRISE_RETURN":purpose==="AUTHORITY_MAKES_MATCH"?"AUTHORITY_MAKES_MATCH":
   isHandshakePurpose(purpose)?purpose:e.segmentKind??"";
  const priority:Record<string,number>={TURN:100,REVEAL_ATTACKER:96,SURPRISE_RETURN:94,MYSTERY_ATTACK:93,STABLE_EXIT:93,
   RESPECT_HANDSHAKE:80,REFUSED_HANDSHAKE:91,
   POST_MATCH_ASSAULT:92,ATTACK:90,AUTHORITY_MAKES_MATCH:87,CHALLENGE:86,RESCUE:83,
   CONFRONTATION:75,DEBUT:70,STABLE_INVITATION:67};
  if(!(kind in priority))continue;
  // On a mystery attack the attacker stays hidden: the victim speaks out instead.
  const speakerIndex=returned?Math.max(0,e.actorIds.indexOf(returned.personId)):kind==="RESCUE"?1:0;
  const personId=mystery?e.targetIds[0]:revealed?.attackerId??returned?.personId??e.actorIds[speakerIndex];
  const actorName=mystery?e.segmentContext?.targetNames[0]:
   revealed?.attackerName??returned?.personName??e.segmentContext?.actorNames[speakerIndex];
  if(!validId(personId)||!validName(actorName))continue;
  const alias=e.performerIdentities?.find(p=>p.personId===personId)?.ringName;
  const name=validName(alias)?alias:actorName;
  const target=e.segmentContext?.targetNames[0];
  const who=validName(target)?target.trim():"";
  const lines:Record<string,string[]>={
   AUTHORITY_MAKES_MATCH:["Management made it official. Good — now there's nowhere to hide.",
    "The match is signed. Show up ready.",
    "They wanted stakes? They just got them."],
   MYSTERY_ATTACK:["Hide behind a mask if you want. I'm going to find out who you are.",
    "Whoever jumped me in the dark can step into the light next week.",
    "Coward's move. When I find out who did it, nobody's saving you."],
   REVEAL_ATTACKER:["You wanted to know who was behind it? Now you know.",
    "No more masks. I did it, and I'd do it again.",
    "Everybody spent weeks guessing. It was me the whole time."],
   SURPRISE_RETURN:["I told you I wasn't done here. Good to be back.",
    "Long time waiting for that noise. Worth every week.",
    "Missed me? Doesn't matter. I'm back."],
   RESPECT_HANDSHAKE:["We shook hands because the fight earned it.",
    "I offered my hand after the bell and meant it.","We went hard. The handshake was earned."],
   REFUSED_HANDSHAKE:["I offered my hand. The rest was their choice.",
    "You saw the offer. I won't make it a second time.","I meant the gesture. I saw their answer."],
   TURN:["Everybody saw where I stand. I'm not taking it back.",
    "I made my choice out there. People can deal with it.",
    "Some of you looked surprised. I wasn't.",
    "I'm done pretending to be what you wanted.",
    "Call it what you like. I call it honesty.",
    "Read the replies. Can't say I care.",
    "New chapter. Same name. Different rules."],
   STABLE_EXIT:["Some chapters end in front of everyone. You saw this one.",
    "Whatever comes next, tonight changed the group.",
    "You saw the parting of ways. I have nothing to hide about that.",
    "A faction has to face what happened tonight. So do I.",
    "No hard feelings. Actually, a few hard feelings.",
    "Everybody has their take on the split. I have mine."],
   POST_MATCH_ASSAULT:["The bell didn't end the message I wanted to send.",
    "I made my point after the match. The reaction tells me it landed.",
    "You saw what I did."+(who?" "+who+", your move.":" The next move isn't mine to make."),
    "Match over? Not for me it wasn't.",
    "Sometimes the bell rings too early.",
    "Somebody had to finish what that match started."],
   ATTACK:["The message wasn't subtle. It wasn't meant to be.",
    "I did what I did in front of everyone. Now we see what happens.",
    "We can settle this in the ring."+(who?" "+who+", you know where to find me.":" You know where to find me."),
    (who?who+" should have seen it coming.":"Should have seen it coming."),
    "Not sorry. Not even a little.",
    "Want an apology? Wrong account."],
   CHALLENGE:["I said it in front of everybody. I meant it.",
    "I put the challenge out there. I'll stand by it.",
    "I asked for the fight. Nobody had to guess what I wanted.",
    (who?who+", you heard":"Everybody heard")+" exactly what I asked for.",
    "Said it out loud so nobody can pretend they didn't hear it.",
    "I'll take the fight anywhere"+(who?". Your call, "+who+".":".")],
   RESCUE:["I wasn't going to stand there and watch. You saw the rest.",
    "Sometimes you have to step in. Tonight was one of those times.",
    "What happened out there mattered. I'd do it again.",
    "I saw a fight I could step into. That was enough.",
    "Not my fight? It is now.",
    "Somebody had to. Happy it was me."],
   CONFRONTATION:["We said what we needed to say. Now comes the hard part.",
    "You heard the words. I want to see what happens when the talking ends.",
    "A face-to-face isn't a result. There's more to settle.",
    (who?who+" blinked first.":"Somebody blinked first.")+" Everybody saw it.",
    "Standing that close to someone tells you a lot. I learned plenty.",
    "Talk's over. Book it."],
   DEBUT:["First night in front of this crowd. I won't forget it.",
    "You saw my first appearance. That's only the beginning.",
    "New place, new opportunity. I'm here to wrestle.",
    "Hello"+(event?", "+event:"")+". Remember the name.",
    "Nerves gone. Hunger stays.",
    "Thank you for that welcome. Now let me earn it."],
   STABLE_INVITATION:["I made that offer in front of everybody. I stand by it.",
    "Everybody saw the invitation. I wanted it out in the open.",
    "I don't make an invitation like that lightly.",
    "Strength in numbers starts with deciding who you want beside you.",
    "I had my reasons for asking. You saw me put them on the line.",
    "I know what I asked for. I'll own that."]
  };
  candidates.push({post:post(personId,name,e.slotId,"SHOW",
   show.showId+":"+e.slotId+":"+kind,lines[kind]!,{kind:"ANGLE",situation:kind,weekIndex,character:e.performerIdentities?.find(p=>p.personId===personId)?.character}),
   position:e.position,priority:priority[kind]!});
 }
 const seen=new Set<string>();
 return candidates.sort((a,b)=>b.priority-a.priority||
  a.position-b.position||a.post.personId.localeCompare(b.post.personId))
  .filter(c=>{if(seen.has(c.post.personId))return false;
   seen.add(c.post.personId);return true;})
  .slice(0,3).map(c=>c.post);
}
/** Public World News already returns weekly-award participant IDs/names.
 * A matching award is the only warrant for putting words in a wrestler's
 * in-game social account. DIRT never creates a wrestler quote.
 */
export function projectHotTagNewsWrestlerPost(
 story:HotTagNewsStory,awards:readonly VerifiedHotTagAward[],
):HotTagWrestlerPost|null{
 if(story.desk!=="OFFICIAL"||!validId(story.promotionId)||
  !["MATCH","ANGLE"].includes(story.sourceKind??""))return null;
 const kind=story.sourceKind as "MATCH"|"ANGLE";
 const award=awards.find(a=>a.kind===kind&&
  a.year===story.year&&a.week===story.week&&
  a.promotionId===story.promotionId&&
  story.id===(kind==="MATCH"?"match:":"angle:")+a.showId+":"+a.slotId);
 if(!award)return null;
 const personId=award.personIds[0],name=award.peopleNames[0];
 if(!validId(personId)||!validName(name))return null;
 const lines=kind==="MATCH"?[
  "We went out there and wrestled. The match is there for everybody to watch.",
  "I saw the reactions to our match. There's nothing quite like that crowd.",
  "Match of the week? I'll take it. Already thinking about the next one.",
  "Appreciate the people who watched. That was a fight worth having.",
  "Body hurts. Phone won't stop buzzing. Good week.",
  "Watch it back with the sound up. That crowd was part of the match.",
  "Proud of that one. Proud of who I was in there with, too.",
  "People keep asking if I'll do it again. Ask the promoter.",
 ]:[
  "The whole crowd saw what happened tonight. We'll see where it leads.",
  "I know the cameras caught that moment. I haven't forgotten it either.",
  "That was one chapter. I'm interested in what comes next.",
  "There's plenty of noise about what happened. Keep watching.",
  "Everybody's talking about it. Good. That was the point.",
  "Moments like that don't happen by accident.",
 ];
 return post(personId,name,award.slotId,"NEWS",
  story.id+":"+story.year+":"+story.week,lines,{kind:"AWARD",situation:"AWARD:"+kind,
   weekIndex:(story.year-1)*52+story.week});
}
