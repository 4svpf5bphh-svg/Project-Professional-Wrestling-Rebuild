import type {SignedRole} from "./contract-roles.js";

export type BookingUsage={
 opportunities:number;meaningfulWeeks:number;headlines:number;featured:number;value:number;
};

const expectation:Readonly<Record<SignedRole,number>>={
 MAIN_EVENT:.66,UPPER_CARD:.53,MID_CARD:.43,LOWER_CARD:.31,
 ENHANCEMENT_TALENT:.20,DEVELOPMENTAL:.25,SPECIAL_ATTRACTION:.18,
 FEATURED:.43,REGULAR:.31,MIDCARD:.31,
};

/** Rewards the booked contribution. Finishes and wins have no direct weight. */
export function roleBookingMoraleAdjustment(role:SignedRole,usage:BookingUsage,ambition:number){
 if(usage.opportunities<2)return 0;
 const ambitious=Math.min(.10,Math.max(0,(ambition-24)/210));
 const baseline=expectation[role]+ambitious;
 const placement=(role==="MAIN_EVENT"?usage.headlines:role==="UPPER_CARD"?usage.featured:usage.meaningfulWeeks);
 const rate=(role==="MAIN_EVENT"||role==="UPPER_CARD")?
  (usage.value*.65+placement*.35)/usage.opportunities:usage.value/usage.opportunities;
 const delta=rate-baseline;
 return Math.max(-2.2,Math.min(1.15,delta*4.1));
}

export function earnedBookingStanding(usage:BookingUsage){
 if(usage.opportunities<2||usage.meaningfulWeeks<2)return "Early evidence";
 if(usage.headlines>=2)return "Regular headliner";
 if(usage.featured>=2)return "Featured performer";
 return usage.value>=1.5?"Established supporting performer":"Building a role";
}
