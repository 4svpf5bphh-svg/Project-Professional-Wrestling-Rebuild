export type WrestlerPersonality="LEADER"|"POLITICIAN"|"LOYALIST"|"VOLATILE"|"CRAFT_PURIST";

export function wrestlerPersonality(personId:string):WrestlerPersonality{
 const personalities=["LEADER","POLITICIAN","LOYALIST","VOLATILE","CRAFT_PURIST"] as const;
 let value=2166136261;
 for(const char of personId)value=Math.imul(value^char.charCodeAt(0),16777619);
 return personalities[(value>>>0)%personalities.length]!;
}

export function personalityContractAdjustment(
 personality:WrestlerPersonality,trust:number,hasHistory:boolean,role:number,control:number,
){
 switch(personality){
  case "LEADER":return hasHistory?(trust-50)*.04:0;
  case "POLITICIAN":return (role-45)*.035+control*.05;
  case "LOYALIST":return hasHistory?1.2+(trust-50)*.07:0;
  case "VOLATILE":return control*.08;
  case "CRAFT_PURIST":return control*.08+(trust-50)*.025;
 }
}
