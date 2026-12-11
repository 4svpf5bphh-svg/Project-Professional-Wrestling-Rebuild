export const CONTRACT_ROLES=[
 "MAIN_EVENT","UPPER_CARD","MID_CARD","LOWER_CARD","ENHANCEMENT_TALENT","DEVELOPMENTAL","SPECIAL_ATTRACTION",
] as const;
export type ContractRole=typeof CONTRACT_ROLES[number];
type EarlierRole="FEATURED"|"REGULAR"|"MIDCARD";
export type SignedRole=ContractRole|EarlierRole;

export const CONTRACT_ROLE_LABELS:Readonly<Record<ContractRole,string>>={
 MAIN_EVENT:"Main Event",
 UPPER_CARD:"Upper Card",
 MID_CARD:"Mid Card",
 LOWER_CARD:"Lower Card",
 ENHANCEMENT_TALENT:"Enhancement Talent",
 DEVELOPMENTAL:"Developmental",
 SPECIAL_ATTRACTION:"Special Attraction",
};

export const CONTRACT_ROLE_OPTIONS=CONTRACT_ROLES.map(role=>[role,CONTRACT_ROLE_LABELS[role]] as const);
export const SIGNED_ROLES:readonly SignedRole[]=[...CONTRACT_ROLES,"FEATURED","REGULAR","MIDCARD"];
export const isSignedRole=(value:unknown):value is SignedRole=>SIGNED_ROLES.includes(value as SignedRole);

export function contractRole(role:string|null|undefined):ContractRole|null{
 if(role==="FEATURED"||role==="MIDCARD")return "MID_CARD";
 if(role==="REGULAR")return "LOWER_CARD";
 return CONTRACT_ROLES.includes(role as ContractRole)?role as ContractRole:null;
}

export function contractRoleLabel(role:string|null|undefined){
 const canonical=contractRole(role);
 return canonical?CONTRACT_ROLE_LABELS[canonical]:role??"";
}

/** Keep the exact signed choice in renewal editors until the manager picks new terms. */
export function contractRoleOptions(signed:SignedRole){
 if(CONTRACT_ROLES.includes(signed as ContractRole))return CONTRACT_ROLE_OPTIONS;
 return [[signed,contractRoleLabel(signed)+" · existing terms"] as const,...CONTRACT_ROLE_OPTIONS];
}

export function suggestedContractRole(input:{
 draw:number;craft:number|null;stage:string|null;oneOff?:boolean;
}):ContractRole{
 if(input.stage==="SPECIAL_ATTRACTION"||input.oneOff&&input.stage==="VETERAN"&&input.draw>=60)
  return "SPECIAL_ATTRACTION";
 if(input.draw>=85)return "MAIN_EVENT";
 if(input.draw>=72)return "UPPER_CARD";
 if(input.stage==="PROSPECT"&&input.draw<55)return "DEVELOPMENTAL";
 if(input.draw>=56)return "MID_CARD";
 return input.draw>=38||input.craft===null||input.craft<48?"LOWER_CARD":"ENHANCEMENT_TALENT";
}
