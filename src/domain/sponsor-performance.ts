const sponsorTerms:Readonly<Record<string,{crowd:number;rate:number}>>={
 SPONSOR_PARTNER:{crowd:73,rate:.06},
 SPONSOR_FOOD:{crowd:72,rate:.04},
 SPONSOR_TECH:{crowd:76,rate:.05},
 SPONSOR_LUXURY:{crowd:82,rate:.06},
};
const tvTargets:Readonly<Record<string,number>>={
 GLOBAL:3.1,NATIONAL:1.35,RISING:.38,INDEPENDENT:.14,
};
const fallbackTvTarget=.10;
const tvAddOn=.025;
const tvPartners=["SPONSOR_TECH","SPONSOR_LUXURY"] as const;
const hardcoreRate=.05;

export function sponsorBonusTerms(code:string,tier:string):{
 hardcoreRate?:number;crowd?:{crowd:number;rate:number};tv?:{target:number;rate:number};
}{
 if(code==="SPONSOR_LOCAL")return {hardcoreRate};
 const crowd=sponsorTerms[code];
 return {
  ...(crowd?{crowd}:{}),
  ...(tvPartners.some(partner=>partner===code)?{tv:{target:tvTargets[tier]??fallbackTvTarget,rate:tvAddOn}}:{}),
 };
}

/** Canonical settlement values shared with the descriptive partner terms. */
export const sponsorCrowdBonusSql=[
 `WHEN d.offer_code='SPONSOR_LOCAL' AND c.hardcore THEN ${hardcoreRate}`,
 ...Object.entries(sponsorTerms).map(([code,{crowd,rate}])=>
  `WHEN d.offer_code='${code}' AND c.crowd>=${crowd} THEN ${rate}`),
].join("\n");
export const sponsorTvBonusSql=`WHEN d.kind='SPONSOR' AND c.tv_rating IS NOT NULL
 AND d.offer_code IN (${tvPartners.map(code=>"'"+code+"'").join(",")})
 AND c.tv_rating >= (CASE p.tier ${Object.entries(tvTargets).map(([tier,target])=>
  `WHEN '${tier}' THEN ${target}`).join(" ")} ELSE ${fallbackTvTarget} END) THEN ${tvAddOn}`;
