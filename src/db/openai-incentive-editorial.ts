import {requireSignedEffect} from "./world-access-authorization.js";
import {withSqlClient} from "./postgres.js";
import {checkEditorialDispatch,reserveEditorialAllowance,type EditorialDispatchFence} from "./editorial-dispatch-fence.js";
import type {TransactionPool} from "./transaction.js";
import {validOpenAiIncentive,type OpenAiIncentive} from "../domain/openai-incentive-policy.js";
import {classifyOpenAiProviderError,refundKnownProviderRejection} from "../domain/openai-error-diagnostics.js";
import type {GroqUsage} from "../domain/ai-director.js";

export const OPENAI_EDITORIAL_URL="https://api.openai.com/v1/chat/completions";

function incentiveUsage(raw:unknown):GroqUsage|null{
 const usage=(raw as {usage?:{prompt_tokens?:unknown;completion_tokens?:unknown;total_tokens?:unknown;
  completion_tokens_details?:{reasoning_tokens?:unknown}}}|null)?.usage;
 const valid=(n:unknown):n is number=>typeof n==="number"&&Number.isSafeInteger(n)&&n>=0;
 if(!valid(usage?.prompt_tokens)||!valid(usage?.completion_tokens)||!valid(usage?.total_tokens))return null;
 const inputTokens=usage.prompt_tokens,outputTokens=usage.completion_tokens;
 const reasoning=usage.completion_tokens_details?.reasoning_tokens;
 if(usage.total_tokens!==inputTokens+outputTokens||
  reasoning!==undefined&&(!valid(reasoning)||reasoning>outputTokens))return null;
 return {inputTokens,outputTokens};
}

export function buildIncentiveEditorialRequest(config:Pick<OpenAiIncentive,"model"|"effort">,
 payload:Record<string,unknown>){
 const max=payload.max_completion_tokens,messages=payload.messages,format=payload.response_format;
 if(typeof max!=="number"||!Number.isSafeInteger(max)||max<1||max>5800||
  !Array.isArray(messages)||messages.length!==2||
  messages[0]?.role!=="system"||typeof messages[0]?.content!=="string"||
  messages[1]?.role!=="user"||typeof messages[1]?.content!=="string"||
  !format||typeof format!=="object"||
  (format as {type?:string}).type!=="json_schema")return null;
 return {model:config.model,reasoning_effort:config.effort,
  max_completion_tokens:max,messages:messages.map(({role,content})=>({role,content})),
  response_format:format,store:false};
}

/** Reserve the entire request before dispatch. Unknown outcomes keep the
 * reservation. Only unused allowance or a verified pre-execution rejection
 * is released, against the same UTC day as the original reservation. */
export async function requestOpenAiIncentiveEditorial(input:{
 config:OpenAiIncentive;body:Record<string,unknown>;pool:TransactionPool;
 transport:typeof fetch;signal:AbortSignal;fence:EditorialDispatchFence;
 observeUsage?:(usage:GroqUsage|null)=>void;
}):Promise<Response>{
 const {config,pool,signal,fence}=input;
 const unavailable=()=>new Response("Incentive editorial unavailable",{status:503});
 const budget=()=>new Response("Incentive editorial allowance exhausted",{
  status:429,headers:{"x-ppw-budget-exhausted":"true"}});
 if(!validOpenAiIncentive(config)||!fence)return unavailable();
 const request=buildIncentiveEditorialRequest(config,input.body);
 if(!request)return unavailable();
 const body=JSON.stringify(request);
 const max=request.max_completion_tokens;
 const reserved=Buffer.byteLength(body,"utf8")+5000+max;
 if(reserved>config.dailyCap)return budget();
 signal.throwIfAborted();
 const [claim]=await reserveEditorialAllowance(pool,fence,db=>db.query<{day:string}>(`
  INSERT INTO ppw_openai_incentive_daily_usage(usage_day,model_group,total_tokens)
  VALUES(timezone('UTC',clock_timestamp())::date,$1,$2)
  ON CONFLICT(usage_day,model_group) DO UPDATE SET
   total_tokens=ppw_openai_incentive_daily_usage.total_tokens+EXCLUDED.total_tokens
  WHERE ppw_openai_incentive_daily_usage.total_tokens+EXCLUDED.total_tokens<=$3
  RETURNING usage_day::text AS day`,[config.group,reserved,config.dailyCap]));
 if(!claim)return budget();
 async function settle(used:number){
  if(used===reserved)return;
  await withSqlClient(pool,db=>db.query(`
   UPDATE ppw_openai_incentive_daily_usage SET total_tokens=total_tokens-$3+$4
   WHERE usage_day=$1::date AND model_group=$2`,[claim!.day,config.group,reserved,used]));
 }
 try{
  await checkEditorialDispatch(pool,fence);
  signal.throwIfAborted();
  // Prevent dispatch across midnight using yesterday's reservation.
  if(new Date().toISOString().slice(0,10)!==claim.day||!validOpenAiIncentive(config)){
   await settle(0);
   return unavailable();
  }
 }catch(error){await settle(0);throw error;}
 // A failed socket or deadline can be ambiguous. Leave the reservation
 // intact and allow the caller's existing deterministic copy to take over.
 await requireSignedEffect(input.pool);
 const response=await input.transport(OPENAI_EDITORIAL_URL,{
  method:"POST",signal,redirect:"error",headers:{authorization:"Bearer "+config.key,"content-type":"application/json"},body});
 let parsed:unknown;
 try{parsed=await response.clone().json();}catch{/* Unknown usage retains the reservation. */}
 const usage=incentiveUsage(parsed);
 input.observeUsage?.(usage);
 const reason=response.ok?null:classifyOpenAiProviderError(response.status,parsed);
 const rejected=refundKnownProviderRejection(response.ok,usage!==null,reason);
 await settle(usage?usage.inputTokens+usage.outputTokens:rejected?0:reserved);
 const headers=new Headers(response.headers);
 if(reason){
  headers.set("x-ppw-openai-error-kind",reason.kind);
  if(reason.code)headers.set("x-ppw-openai-error-code",reason.code);
 }
 return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
}
