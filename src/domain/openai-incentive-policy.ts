/** Candidate models use a separately approved project and allowance. The
 * provider pools are shared by model group, not by surface or by key. */
export type IncentiveFeature="RESULTS"|"STAFF"|"DIALOGUE"|"MEDIA"|"ADVICE";
const routes={
 RESULTS:{model:"gpt-6.1-sol",group:"SOL_ASTRA",effort:"medium"},
 STAFF:{model:"gpt-6.1-sol",group:"SOL_ASTRA",effort:"medium"},
 DIALOGUE:{model:"gpt-6.1-sol",group:"SOL_ASTRA",effort:"low"},
 ADVICE:{model:"gpt-6.1-sol",group:"SOL_ASTRA",effort:"low"},
 MEDIA:{model:"gpt-5.6-terra",group:"TERRA_LUNA",effort:"low"}
} as const;
export const INCENTIVE_CAPS={SOL_ASTRA:200_000,TERRA_LUNA:2_000_000} as const;
type Route=(typeof routes)[IncentiveFeature];
export const openAiIncentiveModel=(feature:IncentiveFeature)=>routes[feature];
export type OpenAiIncentive=Route&{key:string;dailyCap:number;validThrough:number};

export function openAiIncentiveRoute(env:Record<string,string|undefined>,worldId:string,
 feature:IncentiveFeature,now=Date.now()):{selected:boolean;config?:OpenAiIncentive}{
 const selected=env["PPW_OPENAI_INCENTIVE_"+feature]==="YES";
 if(!selected)return {selected};
 const route=routes[feature],key=env.PPW_OPENAI_INCENTIVE_KEY?.trim();
 const limit=env["PPW_OPENAI_INCENTIVE_CAP_"+route.group]??"";
 const validThrough=Date.parse(env.PPW_OPENAI_INCENTIVE_VERIFIED_UNTIL??"");
 if(!worldId||env.PPW_MAIN_WORLD_ID!==worldId||env.PPW_MAIN_WORLD_APPROVED!=="YES"||
  env.VERCEL_ENV!=="production"||env.VERCEL_GIT_COMMIT_REF!=="main"||
  env.PPW_AI_BENCHMARK_PREVIEW==="YES"||
  env.PPW_OPENAI_INCENTIVE_PROJECT_APPROVED!=="YES"||
  env.PPW_OPENAI_INCENTIVE_POSITIVE_BALANCE_VERIFIED!=="YES"||
  (feature!=="MEDIA"&&env.PPW_OPENAI_INCENTIVE_PRIVATE_SHARING_APPROVED!=="YES")||
  !key||key===env.OPENAI_API_KEY?.trim()||!/^\d{1,7}$/.test(limit)||
  !Number.isFinite(validThrough)||validThrough<=now)return {selected};
 const config={...route,key,validThrough,dailyCap:Number(limit)};
 return validOpenAiIncentive(config,now)?{selected,config}:{selected};
}

export function validOpenAiIncentive(config:OpenAiIncentive,now=Date.now()):boolean{
 return Object.values(routes).some(route=>route.group===config.group&&
  route.model===config.model&&route.effort===config.effort)&&
  typeof config.key==="string"&&!!config.key.trim()&&
  Number.isFinite(config.validThrough)&&config.validThrough>now&&
  Number.isSafeInteger(config.dailyCap)&&config.dailyCap>0&&config.dailyCap<=INCENTIVE_CAPS[config.group];
}
