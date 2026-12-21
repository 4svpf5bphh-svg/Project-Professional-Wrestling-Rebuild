import type {AiPromotionIdentity} from "./ai-promotion-strategy.js";
import {validatePublicEditorialOpinion,type WeeklyStory} from "./weekly-world-editorial.js";

export interface PromoterTopic {
 id:string;year:number;week:number;promotionId:string;promotionName:string;
 desk:"OFFICIAL"|"DIRT";title:string;summary:string;showId:string|null;
}
export interface PromoterStatement {
 id:string;year:number;week:number;threadId:string;
 authorType:"AI"|"HUMAN";ownerId:string;promotionId:string;promotionName:string;authorName:string;
 targetId:string;targetName:string;source:PromoterTopic;
 parent:{id:string;authorName:string;text:string}|null;
 text:string;stance:string;
}

export type PromoterSelection = {
 year:number;week:number;storyId:string;targetId:string;parentId:string|null;
 option:number;text:string;revision:number;bookingWeek:number;requestId:string;
};

export const promoterWeek = (year:number,week:number)=>(year-1)*52+week-1;
export const PROMOTER_RESPONSE_WEEKS=4;
/** Beside the ready-made lines, a promoter can write their own. */
export const OWN_WORDS_OPTION=4;
export const OWN_WORDS_LIMIT=140;
/** The words exactly as they will be printed, or null when they can't be. */
export function promoterOwnWords(value:unknown):string|null{
 if(typeof value!=="string")return null;
 const text=value.normalize("NFC").replace(/\s+/gu," ").trim();
 if([...text].length<2||[...text].length>OWN_WORDS_LIMIT)return null;
 if(/[\p{Cc}\p{Cs}\p{Co}\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069]/u.test(text)||!/[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(text))return null;
 return /(?:https?:|www\.|\b[\w-]+\.(?:com|net|org|io|co|uk|gg|tv)\b)/i.test(text)?null:text;
}
export function promoterTopicEligible(kind:string,id:string,desk:string){
 if(desk==="DIRT")return /^(?:rumour|wild|followup):/.test(id);
 return kind==="TITLE"||kind==="RATINGS"||
  /^(?:signing|departure|breakthrough|event|broadcast|tournament|career-opportunity):/.test(id);
}

export function promoterChoices(source:PromoterTopic,targetName:string,parent:PromoterStatement|null){
 const subject=source.desk==="DIRT"?"the speculation":
  source.id.startsWith("broadcast:")?"the TV coverage":
  source.id.startsWith("signing:")?"the signing coverage":
  source.id.startsWith("breakthrough:")?"the breakout coverage":
  source.id.startsWith("title:")?"the title picture":"the event coverage";
 if(parent)return [
  {label:"Diplomatic",text:"I heard "+parent.authorName+"’s view on "+subject+". We don’t have to agree to give the crowd something worth talking about."},
  {label:"Confident",text:parent.authorName+" can have their say on "+subject+". I’ll put our wrestling up against any speech from "+targetName+"."},
  {label:"Dry",text:"I see "+targetName+" has opinions about our business. If they’re collecting hobbies, they could try watching the opening match."},
  {label:"Competitive",text:"I’d rather win over a tough crowd than win an argument with "+parent.authorName+". "+targetName+" can judge us by the bell."},
 ];
 if(source.desk==="DIRT")return [
  {label:"Diplomatic",text:"There’s plenty to discuss about "+targetName+". I’d sooner hear their view than grade the rumour mill’s homework."},
  {label:"Confident",text:"I can see why "+targetName+" is getting talked about. I’m interested in what people remember after the bell."},
  {label:"Dry",text:"If the speculation around "+targetName+" sold tickets, we could put the rumour desk in the main event."},
  {label:"Competitive",text:"Let "+targetName+" have the rumour column. I want the crowd to be talking about our wrestling."},
 ];
 return [
  {label:"Diplomatic",text:"I’ve read "+subject+". There’s room to respect what "+targetName+" brings to wrestling and still do things our way."},
  {label:"Confident",text:"I understand the attention "+targetName+" is getting in "+subject+". Our crowd can judge what we bring when the bell rings."},
  {label:"Dry",text:"I read "+subject+". I’m glad "+targetName+" is giving the columnists something to argue about between matches."},
  {label:"Competitive",text:"Give "+targetName+" their due in "+subject+". Earning the audience again the next time out is the part I care about."},
 ];
}

export function promoterVoice(identity:AiPromotionIdentity,variation:number){
 const styles = {
  WORKRATE:["analytical and dry","measured and demanding"],
  SPECTACLE:["bold and theatrical","playful and combative"],
  STAR_POWER:["confident and polished","shrewd and dismissive"],
  STORYTELLING:["traditional and patient","warm and talent-focused"],
 }[identity];
 return styles[variation%styles.length]!;
}

/** Keep the public exchange varied even when no provider is available.
 * Compare the actual opinion, not the changing target-name introduction. */
export function distinctPromoterOpinion(lines:readonly string[],variation:number,visible:readonly string[]){
 const normalized=(value:string)=>value.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
 const used=visible.map(normalized);
 for(let offset=0;offset<lines.length;offset++){
  const line=lines[(variation+offset)%lines.length]!;
  if(!used.some(text=>text.includes(normalized(line))))return line;
 }
 return undefined;
}

export function fallbackPromoterLine(identity:AiPromotionIdentity,target:string,
 topic:PromoterTopic,parent:PromoterStatement|null,variation:number,visible:readonly string[]=[]){
 const focus=topic.desk==="DIRT"?"the speculation":
  topic.id.startsWith("title:")?"the title picture":
  topic.id.startsWith("broadcast:")?"the TV chatter":
  topic.id.startsWith("signing:")?"the signing coverage":
  topic.id.startsWith("breakthrough:")?"the breakout coverage":"the show coverage";
 const lines={
  WORKRATE:[
   "I pay attention to who can hold a crowd through a headlock. That tells me more than another lap around the press room.",
   "Give me a card that gets sharper from the opener to the bell and I’ll give you my full attention.",
   "The next ticket is earned one exchange at a time. That's the part of the business I want to talk about.",
  ],
  SPECTACLE:[
   "I want the people in the cheap seats telling the story on the drive home. The press box can catch up.",
   "I like a crowd that won’t sit back down. That’s the standard I’d use on my own show, too.",
   "There’s a moment when the room stops watching politely. Give me more of that.",
  ],
  STAR_POWER:[
   "I look for the name people say when they’re persuading a friend to buy a ticket. That’s a different test from getting a headline.",
   "Give me a performer whose entrance changes the sound of the building. I’ll happily argue about the rest later.",
   "The next audience still has to be won over. The wrestlers who carry that pressure are the ones I watch.",
  ],
  STORYTELLING:[
   "I care about whose corner the audience is in by the last bell. Put that first and the rest of the card has a chance.",
   "I like to give the audience a reason to come back besides a new poster. That takes patience.",
   "The moment you want is when a crowd starts willing somebody back to their feet. I judge our own shows by that, too.",
  ],
 }[identity];
 const intro=parent?"I heard "+parent.authorName+"’s take. ":
  [target+" has my attention in "+focus+". ","I’ve followed "+focus+" around "+target+". ",
   "I can see the discussion "+target+" is getting in "+focus+". "][variation%3]!;
 const opinion=distinctPromoterOpinion(lines,variation,visible);
 return opinion?intro+opinion:undefined;
}

const unsafe=/[<>"“”«»\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]|https?:|www\.|@[\p{L}\p{N}_]|\b(?:idiot|moron|scumbag|bastard|kill|threaten|rape|drugs?|abuse|fraud|corrupt|liar|backstage sources?|my sources?|private|leak\w*|insider|secret|prompt|authentication)\b/iu;
// Shared editorial checks handle verified results, title and signing claims.
const unauthorized=/\b(?:i|we)(?:['’]ll| will| guarantee to| promise to) (?:sign|fire|hire|book|face|wrestle|defend|appear|buy|pay)\b|\b(?:guaranteed|promised|made it official|make it official|i (?:confirm|announced))\b|\b(?:said|told|claimed|whispered|admitted)\s*(?:that\s+)?(?:i|we|he|she|they|[A-Z])\b/i;
// Third-person future transactions are no more authoritative than promises
// made by the speaking owner. Conditional opinions ("I'd sign...") are fine.
const unverifiedFuture=/\b(?:will|is set to|are set to|has agreed to|have agreed to|is about to) (?:sign|re-sign|fire|hire|book|trade|release|debut|retire|suspend|appoint|pay)\b/i;
const unverifiedPast=/\b(?:won|lost) (?:last night|last week|the (?:title|belt|championship))\b/i;
const extraMaterial=/\b(?:re[- ]?signed|re[- ]?signing|acquired|recruited|hired|fired|terminated|traded|retired|cheated|drew|outdrew|released|suspended|hospital\w*|concussion|fractur\w*|medic\w*|surgery|injur\w*|attacked|got hurt|brought [^.!?]{1,40} in|let [^.!?]{1,40} go|(?:saw|watched|heard) [^.!?]{1,70} sign\b)\b/i;
function publicStory(topic:PromoterTopic):WeeklyStory{
 const sourceKind=topic.id.startsWith("title:")?"TITLE":topic.id.startsWith("match:")?"MATCH":
  topic.id.startsWith("broadcast:")?"RATINGS":"EVENT";
 return {...topic,showId:topic.showId??undefined,sourceKind,certainty:topic.desk==="OFFICIAL"?"CONFIRMED":"SPECULATION"};
}
const key=(s:string)=>s.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
export function validatePromoterCopy(value:unknown,statement:PromoterStatement,earlier:readonly string[]=[]):string|null{
 if(!value||typeof value!=="object"||Array.isArray(value))return null;
 const r=value as Record<string,unknown>;
 if(r.speaker!==statement.promotionId||r.target!==statement.targetId||
  r.source!==statement.source.id||r.parent!==(statement.parent?.id??null)||typeof r.text!=="string")return null;
 const quote=r.text.trim();
 if(quote.length<20||quote.length>245||unsafe.test(quote)||unauthorized.test(quote))return null;
 const facts=statement.source.title+" "+statement.source.summary;
 for(const clause of quote.split(/(?<=[.!?;])\s+/u)){
  if((extraMaterial.test(clause)||unverifiedFuture.test(clause)||unverifiedPast.test(clause))&&
   (statement.source.desk!=="OFFICIAL"||!key(facts).includes(key(clause))))return null;
 }
 if(!validatePublicEditorialOpinion(quote,publicStory(statement.source)))return null;
 // A snapshot contains one certified number per promotion. A quote cannot
 // borrow a rival's figure even when that figure is in the same article.
 if(statement.source.id==="broadcast:ratings:weekly"){
  const ratings=[...statement.source.summary.matchAll(/(?:^|;\s*)([^;:]+):\s*(\d+(?:\.\d+)?) household rating\b/gi)];
  for(const clause of quote.split(/(?<=[!?;])\s+|(?<!\d)\.\s+|(?<=\d)\.(?!\d)\s+/u)){
   const amounts=[...clause.matchAll(/(\d+(?:\.\d+)?)\s*(?:household rating|rating)\b/gi)];
   if(!amounts.length)continue;
   const named=ratings.filter(row=>(" "+key(clause)+" ").includes(" "+key(row[1]!)+" "));
   if(named.length!==1||amounts.some(amount=>Number(amount[1])!==Number(named[0]![2])))return null;
  }
 }
 const words=key(quote).split(" ");
 const references=[statement.source.title,statement.parent?.text??""].flatMap(s=>key(s).split(" "))
  .filter(w=>w.length>=5&&!["about","their","around","there","those","where","after","really"].includes(w));
 if(!key(quote).includes(key(statement.targetName))&&!references.some(word=>words.includes(word)))return null;
 if(!/\b(?:i|i['’](?:m|ve|d|ll)|we|our|us|my)\b/i.test(quote))return null;
 if([statement.text,...earlier].some(text=>key(quote)===key(text)))return null;
 return quote;
}
