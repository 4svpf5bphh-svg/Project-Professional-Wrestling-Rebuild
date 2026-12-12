import type {RightHandCategory,RightHandContinuity,RightHandEvidence} from "./right-hand.js";

type PacketEvidence=Omit<RightHandEvidence,"RESULTS">&{RESULTS?:Record<string,RightHandEvidence["RESULTS"]>};
type VoicePair={BRICK:string;SYBLE:string};
type EditorialSlot={id:string;key:string;category:RightHandCategory;context:Record<string,unknown>;names:string[]};
export type RightHandEditorialCopy=Record<string,VoicePair>;

export function rightHandEditorialSlots(e:PacketEvidence):EditorialSlot[]{
 const slots:EditorialSlot[]=[];
 function add(key:string,category:RightHandCategory,context:Record<string,unknown>,names:string[]=[]){
  slots.push({id:"S"+(slots.length+1),key,category,context,names});
 }
 if(e.CONTRACT){const c=e.CONTRACT;add("CONTRACT","CONTRACT",{performer:"[W1]",dates:c.dates,expiresWeekIndex:c.expires,weeklyWage:c.wage,appearanceFee:c.fee},[c.name]);}
 if(e.BOOK){const b=e.BOOK;add("BOOK","BOOK",{scheduled:b.scheduled,venueChosen:!!b.venue,hasCard:b.hasCard});}
 if(e.VENUE){const v=e.VENUE;add("VENUE","VENUE",{capacity:v.capacity,demand:v.demand,hireCost:v.cost});}
 if(e.PROGRAMME){
  const p=e.PROGRAMME,cast=p.editorialContext?.cast??[];
  add("PROGRAMME","PROGRAMME",{heat:p.heat,repetition:p.repetition,activities:p.activities,direction:p.direction,
   blueprint:p.editorialContext?.blueprint??null,format:p.editorialContext?.format??null,
   booked:p.booked??null,finalePlanned:!!p.planned,previous:Array.isArray(p.previous)?p.previous.slice(0,3):null,
   cast:cast.map((person,i)=>({alias:"[W"+(i+1)+"]",side:person.side}))},cast.map(person=>person.name));
 }
 if(e.FINANCE){const f=e.FINANCE;add("FINANCE","FINANCE",{health:f.health,cash:f.cash,weeklyNet:f.net});}
 for(const [key,show] of Object.entries(e.RESULTS??{}).slice(0,8)){
  if(!show)continue;
  const h=show.highlight,cast=h?.cast??[];
  add("RESULTS:"+key,"RESULTS",{crowd:show.crowd,attendance:show.attendance,demand:show.demand,capacity:show.capacity,
   best:show.best,bestKind:show.bestKind,highlight:h?{position:h.position+1,finish:h.finish,winnerSide:h.winnerSide,
    weakest:h.weakest,slotCount:h.slotCount,listedPerformers:cast.map((p,i)=>({alias:"[W"+(i+1)+"]",side:p.side}))}:null},
   cast.map(p=>p.name));
 }
 return slots;
}

export const RIGHT_HAND_EDITORIAL_MAX=2400;
export function rightHandEditorialRequest(slots:readonly EditorialSlot[],continuity:RightHandContinuity|null){
 return {
  max_completion_tokens:RIGHT_HAND_EDITORIAL_MAX,
  messages:[
   {role:"system",content:"Write the private weekly recommendations of two veteran wrestling bookers. Produce original, concise, opinionated advice grounded in each slot's evidence, not a news recap or a generic slogan. Brick is a dry, direct, loyal old-school heavyweight who understands match psychology and the business; Syble is a sharp, witty former champion and commercially perceptive strategist. Give both the same substantive recommendation and trade-off, with different authentic voices. Make a specific suggestion and explain why. For results, use the actual standout segment, listed performer aliases, finish, crowd or attendance contrast when relevant; discuss what to build on, change or test next time. The listed cast may be incomplete. For booking or programmes give a practical next scene, match purpose, or pace change based on the actual blueprint, sides, previous chapter and whether a finale is planned. Give the boss an idea they can use, not a restatement of heat or activity counts. If there is no recorded direction, propose one rather than pretending it exists. For contracts, venue or finance discuss the real trade-off. Brick may be blunt, funny or opinionated; Syble may be sharp, cheeky or commercially ruthless. Do not sound like identical corporate summaries. Never invent wrestlers, signings, injuries, results, promises, future outcomes, costs, or game rules. Use only provided [W1] etc performer aliases, never real names. Factual numbers and outcomes are shown separately by the game; don't repeat numerical claims or state that an event occurred. Write recommendations and conditional opinions. Each voice is one or two short sentences, maximum 320 characters. No markup, links, or system talk. Omit slots where useful advice is impossible. Return the specified JSON."},
   {role:"user",content:JSON.stringify({slots:slots.map(({id,category,context})=>({id,category,context})),continuity:continuity?.state==="FOLLOW_UP"?{...continuity,name:undefined}:continuity})}
  ],
  response_format:{type:"json_schema",json_schema:{name:"weekly_right_hand",strict:true,schema:{
   type:"object",additionalProperties:false,required:["advice"],properties:{advice:{type:"array",items:{
    type:"object",additionalProperties:false,required:["slot","brick","syble"],properties:{
     slot:{type:"string",enum:slots.map(s=>s.id)},brick:{type:"string"},syble:{type:"string"}
    }
   }}}
  }}}
 };
}

function acceptedVoice(raw:unknown,slot:EditorialSlot):string|null{
 if(typeof raw!=="string")return null;
 const copy=raw.trim().replace(/\s+/gu," ");
 if([...copy].length<12||[...copy].length>320||/[\u0000-\u001f<>]|https?:\/\/|www\./iu.test(raw))return null;
 const withoutAliases=copy.replace(/\[W([1-9]\d*)\]/g,"");
 if(/[\[\]\d]/u.test(withoutAliases))return null;
 if(/\b(?:system prompt|as an ai|language model|provider response|json schema)\b/i.test(copy))return null;
 // Opinion is free-form. Reject common unsupported state-changing claims;
 // the separate deterministic detail remains the authority for facts.
 if(/\b(?:has|have|had|just|already|officially|was|were)\s+(?:signed|renewed|won|lost|injured|suspended|released|fired|promised|agreed|cleared|cancelled)\b/i.test(copy)||
  /\[W\d+\]\s+(?:won|lost|beat|defeated|pinned|submitted|signed|renewed|was injured|will win|will lose)\b/i.test(copy))return null;
 let invalid=false;
 const resolved=copy.replace(/\[W([1-9]\d*)\]/g,(_,index:string)=>{
  const name=slot.names[Number(index)-1];
  if(!name){invalid=true;return "";}
  return name;
 });
 return invalid||[...resolved].length>420?null:resolved;
}

export function validateRightHandEditorial(slots:readonly EditorialSlot[],raw:unknown):RightHandEditorialCopy{
 const output:RightHandEditorialCopy=Object.create(null);
 if(!raw||typeof raw!=="object"||!Array.isArray((raw as {advice?:unknown}).advice))return output;
 const items=(raw as {advice:unknown[]}).advice;
 if(items.length>slots.length*2)return output;
 const seen=new Set<string>();
 for(const value of items){
  if(!value||typeof value!=="object")continue;
  const item=value as {slot?:unknown;brick?:unknown;syble?:unknown};
  const slot=slots.find(s=>s.id===item.slot);
  if(!slot)continue;
  if(seen.has(slot.id)){delete output[slot.key];continue;}
  seen.add(slot.id);
  const brick=acceptedVoice(item.brick,slot),syble=acceptedVoice(item.syble,slot);
  if(!brick||!syble)continue;
  output[slot.key]={BRICK:brick,SYBLE:syble};
  if(new TextEncoder().encode(JSON.stringify(output)).length>16000)delete output[slot.key];
 }
 return output;
}
