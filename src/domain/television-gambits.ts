export const televisionGambits={
 TV_TITLE:{
  label:"Announce a championship main event",headline:"promises a championship main event",
  delivery:"A sanctioned championship match must close the advertised television card.",
  overheadShare:.05
 },
 TV_SHOWCASE:{
  label:"Announce a tag-team showcase",headline:"announces a tag-team showcase",
  delivery:"The advertised card needs at least two completed tag matches and a three-star match average.",
  overheadShare:.09
 },
 MYSTERY_DEBUT:{
  label:"Tease a mystery debut",headline:"teases a mystery debut",
  delivery:"The selected wrestler must complete a debut segment on the advertised broadcast.",
  overheadShare:.04
 }
} as const;
export type TelevisionGambit=keyof typeof televisionGambits;
export const isTelevisionGambit=(kind:unknown):kind is TelevisionGambit=>
 typeof kind==="string"&&Object.hasOwn(televisionGambits,kind);
export const televisionGambitCost=(kind:TelevisionGambit,overhead:number)=>
 Math.max(125,Math.min(20000,Math.round(overhead*televisionGambits[kind].overheadShare)));
