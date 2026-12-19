/** MPR11.9: the player's Right Hand presents an AI Head Booker card with a
 * two-line note in their own voice. Deterministic copy, no provider calls. */
export type BookerNoteInput={adviser:"BRICK"|"SYBLE"|null;premium:boolean;
 mainEvent:readonly string[];angles:number;promisesKept:number;titleMatch:boolean;tone?:HeadBookerTone|null};

/** MPR11.9 3.2c: the player's tone for one delegated card. It replaces the
 * adviser's default style for that show only. */
export const HEAD_BOOKER_TONES=["BUILD_TO_PPV","WORKRATE","PROTECT_CHAMPION"] as const;
export type HeadBookerTone=(typeof HEAD_BOOKER_TONES)[number];
export const HEAD_BOOKER_TONE_LABELS:Record<HeadBookerTone,string>={
 BUILD_TO_PPV:"Build to the PPV",WORKRATE:"Showcase workrate",PROTECT_CHAMPION:"Protect the champion"};
export function isHeadBookerTone(value:unknown):value is HeadBookerTone{
 return HEAD_BOOKER_TONES.some(tone=>tone===value);
}
function toneLine(tone:HeadBookerTone,brick:boolean){
 if(tone==="BUILD_TO_PPV")return brick?" Everything here points at the PPV.":" Every segment sells the PPV, darling.";
 if(tone==="WORKRATE")return brick?" Long matches, good workers, no shortcuts.":" I've given the best workers room to steal the show.";
 return brick?" The belt stays off the line tonight.":" The champion stays safe tonight, darling.";
}

export function bookerNote(input:BookerNoteInput):string|null{
 const {adviser,premium,mainEvent,angles,promisesKept,titleMatch}=input;
 const tone=input.tone?toneLine(input.tone,adviser==="BRICK"):"";
 if(!adviser||mainEvent.length<2)return null;
 const top=mainEvent.slice(0,2).join(" and ");
 const kept=promisesKept?` ${promisesKept===1?"One promise":promisesKept+" promises"} kept on this card.`:"";
 if(adviser==="BRICK")return (premium?
  `Boss, this is the night we built for. ${top} close it${titleMatch?" with the title on the line":""}, and the finish is clean.`:
  `Steady card, boss. ${top} go on last, and nobody gets burned before the next big night.`)+
  ` ${angles===1?"One angle":angles+" angles"} keep the story moving.${kept}${tone}`;
 return (premium?
  `Darling, this one sells itself. ${top} on top${titleMatch?", gold on the line":""}, and every seat full.`:
  `Stars up top, darling. ${top} headline, and the crowd will talk about it all week.`)+
  ` I've made room for ${angles===1?"one angle":angles+" angles"}.${kept}${tone}`;
}
