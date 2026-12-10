import {validatePromoterCopy,type PromoterStatement} from "./promoter-dialogue.js";

export type PromoterEditorialSlot={statement:PromoterStatement;voice:string};
type EditorialBody = {
 max_completion_tokens:number;
 response_format:{json_schema:{schema:{properties:Record<string,unknown>;required:string[]}}};
 messages:{role:string;content:string}[];
};

export function includePromoterEditorial<T extends EditorialBody>(body:T,slots:readonly PromoterEditorialSlot[]):T{
 if(!slots.length)return body;
 const slotsByKey=slots.map(({statement:s,voice},i)=>({
  key:"owner"+i,speaker:s.promotionId,owner:s.authorName,promotion:s.promotionName,voice,stance:s.stance,
  target:s.targetId,targetName:s.targetName,source:s.source.id,evidence:{
   title:s.source.title,summary:s.source.summary.slice(0,230),desk:s.source.desk,
  },parent:s.parent,
 }));
 const next=structuredClone(body);
 const schema=next.response_format.json_schema.schema;
 for(const slot of slotsByKey){
  schema.required.push(slot.key);
  schema.properties[slot.key]={type:"object",additionalProperties:false,
   required:["speaker","target","source","parent","text"],
   properties:{speaker:{type:"string"},target:{type:"string"},source:{type:"string"},
    parent:{type:slot.parent?"string":"null"},text:{type:"string"}}};
 }
 next.max_completion_tokens+=slots.length*150;
 next.messages[0]!.content+=" Fictional promoter statements are separate from Wire, fans and wrestlers. For each owner key, copy speaker, target, source and parent (its id or null) exactly. Write a fresh first-person statement, 20–245 characters. These are competitive wrestling promoters, not PR assistants: boast, needle a rival, challenge their booking philosophy, give grudging respect or answer their actual previous comment. Refer to supplied public facts naturally, including confirmed signings, exact ratings and results when useful; never invent or reverse a fact, quote a human who did not speak, imply private access or make binding promises. Speculation stays speculation. Be as colourful as the character calls for. No invented allegations. Print only the owner's words in text.";
 next.messages[1]!.content=JSON.stringify({edition:JSON.parse(next.messages[1]!.content),promoters:slotsByKey});
 return next;
}

export function acceptedPromoterEditorial(slots:readonly PromoterEditorialSlot[],value:unknown){
 const root=value&&typeof value==="object"&&!Array.isArray(value)?value as Record<string,unknown>:{};
 const accepted:Record<string,string>={};
 for(const [i,{statement}] of slots.entries()){
  const earlier=[...Object.values(accepted),...(statement.parent?[statement.parent.text]:[])];
  const copy=validatePromoterCopy(root["owner"+i],statement,earlier);
  if(copy)accepted[statement.id]=copy;
 }
 return accepted;
}
