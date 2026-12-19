/** MPR11.9: the player's Right Hand presents an AI Head Booker card with a
 * two-line note in their own voice. Deterministic copy, no provider calls. */
export type BookerNoteInput={adviser:"BRICK"|"SYBLE"|null;premium:boolean;
 mainEvent:readonly string[];angles:number;promisesKept:number;titleMatch:boolean};

export function bookerNote(input:BookerNoteInput):string|null{
 const {adviser,premium,mainEvent,angles,promisesKept,titleMatch}=input;
 if(!adviser||mainEvent.length<2)return null;
 const top=mainEvent.slice(0,2).join(" and ");
 const kept=promisesKept?` ${promisesKept===1?"One promise":promisesKept+" promises"} kept on this card.`:"";
 if(adviser==="BRICK")return (premium?
  `Boss, this is the night we built for. ${top} close it${titleMatch?" with the title on the line":""}, and the finish is clean.`:
  `Steady card, boss. ${top} go on last, and nobody gets burned before the next big night.`)+
  ` ${angles===1?"One angle":angles+" angles"} keep the story moving.${kept}`;
 return (premium?
  `Darling, this one sells itself. ${top} on top${titleMatch?", gold on the line":""}, and every seat full.`:
  `Stars up top, darling. ${top} headline, and the crowd will talk about it all week.`)+
  ` I've made room for ${angles===1?"one angle":angles+" angles"}.${kept}`;
}
