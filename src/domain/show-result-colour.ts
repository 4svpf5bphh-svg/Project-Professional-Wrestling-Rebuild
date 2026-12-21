import {describeNoWinnerFinish,matchSideBillings,matchWinnerBilling} from "./show-match-story.js";
import {describeMatchStakesOutcome} from "./match-stakes.js";
import {finishPropLabel} from "./bookable-match.js";
/** Succinct, result-compatible match colour when a Groq report is unavailable. */
import type {ShowResultEntry} from "../db/show-results-view.js";
import {certifiedInterferenceLine,type BroadcastTitle} from "./verified-broadcast-fallout.js";
const choice=(items:readonly string[],seed:string,salt:number)=>{
 let hash=(2166136261^salt)>>>0;
 for(const c of seed){hash^=c.charCodeAt(0);hash=Math.imul(hash,16777619)}
 return items[(hash>>>0)%items.length]!;
};
function titleConsequence(title:BroadcastTitle|undefined){
 if(!title)return "";
 if(title.changed)return title.winnerName+" won the "+title.name+
  (title.priorHolderName?", ending "+title.priorHolderName+"’s reign.":".");
 if(!title.priorHolderName)return "The "+title.name+" remains vacant.";
 if(title.winnerName===null||title.priorHolderName===title.winnerName)
  return title.priorHolderName+" retained the "+title.name+".";
 return title.priorHolderName+" kept the "+title.name+" despite the result.";
}
/** Published editorial stays verbatim. Add only the certified facts it leaves unstated. */
export function missingCertifiedResultFacts(entry:ShowResultEntry,article:string):string[]{
 const text=article.toLowerCase();
 const title=entry.fallout?.title;
 const spot=entry.fallout?.interference;
 const titleMention=/\b(?:title|belt|championship|gold)\b(?!\s+(?:shot|chance|match|opportunity))/.test(text);
 const titleReported=title?.changed?
  /\b(?:new (?:world |tag |women's )?champion|changed hands)\b/.test(text)||
   titleMention&&/\b(?:wins|won|captured|claimed|lifted|takes|took|dethrones|crowned)\b/.test(text):
  title?.priorHolderName?
   /\b(?:(?:remains|stays|remained|stayed|left as) champion|did not change hands)\b/.test(text)||
    titleMention&&/\b(?:retained|retains|kept|keeps|defended|defends|holds on to|held on to)\b/.test(text):
   /\bstays vacant|remains vacant\b/.test(text);
 const name=spot?.personName?.toLowerCase();
 const surname=name?.split(/\s+/).at(-1);
 const actorNamed=!name||text.includes(name)||Boolean(surname&&surname.length>=4&&text.split(/[^\p{L}]+/u).includes(surname));
 const interventionReported=actorNamed&&/\b(?:interfer\w*|run[- ]in|interven\w*|outside help|tipped the finish)\b/.test(text);
 return [
  title&&!titleReported?titleConsequence(title):null,
  spot&&!interventionReported?certifiedInterferenceLine(spot,entry.outcome):null
 ].filter((fact):fact is string=>Boolean(fact));
}
// A winning side alone cannot identify a fall victim in a tag or multi-way.
function pinLine(context:ShowResultEntry["matchContext"],flash:boolean){
 if(!context?.winnerNames.length)return null;
 const {sides,winnerNames,format}=context;
 const winner=matchWinnerBilling(context);
 if(sides.length===2&&sides.every(side=>side.length===1)&&winnerNames.length===1&&
    !/iron man|elimination|falls/i.test(format)&&sides.some(side=>side[0]===winner)){
  const opponent=sides.find(side=>side[0]!==winner)?.[0];
  if(opponent)return winner+(flash?" caught "+opponent+" in a flash pin.":" pinned "+opponent+" for the three-count.");
 }
 return winner+(flash?" won by flash pin.":" earned the three-count.");
}
export function shortResultColour(entry:ShowResultEntry,showId:string):string{
 const key=showId+":"+entry.slotId;
 if(entry.type==="SEGMENT"){
  return entry.summary;
 }
 if(entry.fallout?.narration)return certifiedMatchFeature(entry,showId).recap;
 const winner=matchWinnerBilling(entry.matchContext)||"The winner";

 const mood=entry.audienceReaction?.reason==="HEEL_HEAT"?"The finish gave the crowd a reason to want the heel beaten.":
  entry.crowdResponse>=80?choice(["The building erupted.","The finish drew a roar from the crowd."],key,1):
  entry.crowdResponse<46?choice(["The crowd was hard to win over.","The finish drew a muted reaction."],key,2):
  choice(["The reaction said plenty.","That gave the crowd something to talk about."],key,3);
 let story:string;
 switch(entry.outcome){
  case "CLEAN_PIN":case "FLASH_PIN":
   story=pinLine(entry.matchContext,entry.outcome==="FLASH_PIN")??entry.summary;break;
  case "SUBMISSION":story=winner+" took the decision by submission.";break;
  case "FOREIGN_OBJECT":{
   const weapon=entry.matchContext?.finishProp?"a "+finishPropLabel(entry.matchContext.finishProp):"a concealed weapon";
   const cheater=entry.fallout?.finishCheaterName;
   story=(cheater?cheater+" used "+weapon+".":
    "The finish turned on "+weapon+".")+" "+winner+" left with the decision.";
   break;
  }
  case "PROTECTED_FINISH":story=winner+
   " got the decision, but the ending left the other side with plenty to complain about.";break;
  case "DISQUALIFICATION":story="The official called for the bell. "+
   winner+" took the win by disqualification.";break;
  case "INJURY_STOPPAGE":story=entry.matchContext?.winnerNames.length?
   "The referee waved it off when injury halted the match. "+winner+" took the decision.":
   entry.summary;break;
  case "OVER_THE_TOP_ROPE":story=winner+" survived the final elimination.";break;
  default:story=entry.summary;
 }
 const intervention=certifiedInterferenceLine(entry.fallout?.interference,entry.outcome);
 const contender=entry.matchContext?.contenderStakes;
 const contenderLine=contender?(contender.earned&&winner?
  winner+" earned a shot at the "+contender.championshipName+" within "+contender.weeks+" weeks.":
  "No No. 1 contender was decided for the "+contender.championshipName+"."):"";
 const stakesLine=entry.matchContext?.matchStakes?describeMatchStakesOutcome(entry.matchContext.matchStakes):"";
 return [intervention,story,titleConsequence(entry.fallout?.title),contenderLine,stakesLine,mood].filter(Boolean).join(" ");
}

export function certifiedMatchFeature(entry:ShowResultEntry,showId:string){
 const {fallout,matchContext}=entry;
 const winner=matchWinnerBilling(matchContext);
 const plural=(matchContext?.winnerNames.length??0)>1;
 const say=(singular:string,multiple:string)=>winner+" "+(plural?multiple:singular);
 const title=fallout?.title;
 const finish=entry.outcome;
 const key=showId+":"+entry.slotId;
 const beats=fallout?.narration??[];
 const action=beats.map(beat=>beat.line);
 const has= (kind:string)=>beats.some(beat=>beat.kind===kind);
 const clean=finish==="CLEAN_PIN";
 const flash=finish==="FLASH_PIN";
 const hot=entry.crowdResponse>=75;
 const stars=fallout?.ratingStars??0;
 const bout=matchContext?matchSideBillings(matchContext).join(" vs "):null;
 const none=finish==="TIME_LIMIT_DRAW"&&bout?bout+" reaches the time limit":
  finish==="DOUBLE_DISQUALIFICATION"?"The referee throws it out":
  finish==="DOUBLE_COUNT_OUT"?"Neither side beats the count":
  finish==="INJURY_STOPPAGE"?"A medical stoppage ends the match":entry.headline||"No decision in the ring";
 const headline=!winner?none:
  flash?say("steals the fall","steal the fall"):finish==="SUBMISSION"?say("finds the submission","find the submission"):
  finish==="DISQUALIFICATION"?say("takes a contentious decision","take a contentious decision"):
  finish==="FOREIGN_OBJECT"?say("gets away with it","get away with it"):
  clean&&has("HOT_TAG")?say("makes the tag count","make the tag count"):
  finish==="INJURY_STOPPAGE"?say("wins after the stoppage","win after the stoppage"):
  clean&&has("NEAR_FALL")?say("scores the deciding fall","score the deciding fall"):
  clean?say("scores the three-count","score the three-count"):entry.headline;
 const finishLine=!winner?describeNoWinnerFinish(finish,matchContext?.format.startsWith("Iron Man"))??entry.summary:
  clean||flash?pinLine(matchContext,flash)??entry.summary:
  finish==="SUBMISSION"?winner+" won by submission.":
  finish==="FOREIGN_OBJECT"?
   (matchContext?.finishProp?"A "+finishPropLabel(matchContext.finishProp):"A concealed weapon")+
    " swung the result "+(fallout?.finishCheaterName?"for "+fallout.finishCheaterName:"out of the referee’s sight")+
    ". "+winner+" got the decision.":
  finish==="PROTECTED_FINISH"?winner+" got the decision.":
  finish==="DISQUALIFICATION"?"The referee disqualified the other side and awarded it to "+winner+".":
  finish==="COUNT_OUT"?winner+" won when the referee’s count ran out.":
  finish==="OVER_THE_TOP_ROPE"?winner+" survived the final elimination.":
  finish==="INJURY_STOPPAGE"?"The referee called for the bell after the injury. "+winner+" took the result.":
  entry.summary;
 const intervention=certifiedInterferenceLine(fallout?.interference,finish);
 const exceptional=stars>=4.75;
 const judgement=exceptional&&hot?choice([
  "This was a match of exceptional quality, and the response matched it.","The wrestling set an exceptional standard; the crowd gave it the reception it deserved."
 ],key,15):exceptional?"The quality of the wrestling was exceptional, even if the reception was more restrained.":stars>=4&&hot?choice([
  "The crowd stayed with it right to the bell.","The wrestling gave the crowd something worth getting up for."
 ],key,4):stars>=4?"The wrestling deserved more than it got from this crowd.":
  stars>0&&stars<2.5?(hot?"The crowd bought the ending. Getting there was another matter.":
   "The finish settled the result. The wrestling gave the crowd little to get behind."):
  hot?"The building gave the finish plenty back.":entry.crowdResponse<45?"The reaction stayed quiet.":"";
 const lead=action.length&&fallout?.actualMinutes&&fallout.actualMinutes>=22&&bout?
  bout+" had "+fallout.actualMinutes+" minutes to build towards the finish.":action.length?"":
  fallout?.actualMinutes&&fallout.actualMinutes<=6?
   bout?bout+" was decided in "+fallout.actualMinutes+" minutes.":"This one was short work.":
  fallout?.actualMinutes&&fallout.actualMinutes>=22?"They had "+fallout.actualMinutes+" minutes to make it count.":"";
 const injured=fallout?.injuries.find(injury=>!injury.stoppage);
 const medical=injured?injured.personName+" was injured during the match.":"";
 const contender=matchContext?.contenderStakes;
 const contenderLine=contender?(contender.earned&&winner?
  winner+" earned a shot at the "+contender.championshipName+" within "+contender.weeks+" weeks.":
  "No No. 1 contender was decided for the "+contender.championshipName+"."):"";
 const stakesLine=matchContext?.matchStakes?describeMatchStakesOutcome(matchContext.matchStakes):"";
 return {headline:headline.slice(0,140),recap:[
  lead,...action,intervention,finishLine,titleConsequence(title),contenderLine,stakesLine,medical,judgement
 ].filter(Boolean).join(" ")};
}
