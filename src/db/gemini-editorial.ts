/** Native Gemini REST boundary: one dispatch, atomic shared monthly
 * reservation, conservative settlement of ambiguous usage. */
import {withSqlClient} from "./postgres.js";
import {reserveEditorialAllowance,checkEditorialDispatch,type EditorialDispatchFence} from "./editorial-dispatch-fence.js";
import type {TransactionPool} from "./transaction.js";
import type {GroqUsage} from "../domain/ai-director.js";
import {GEMINI_EDITORIAL_MODEL,GEMINI_DIALOGUE_MODEL,geminiEditorialRates,type GeminiEditorialModel,GEMINI_MAX_MONTHLY_CALLS,validGeminiCap,buildGeminiEditorialRequest,
 reserveGeminiMicrousd,geminiUsage,geminiEditorialEnvelope,type GeminiEditorialConfig} from "../domain/gemini-editorial-policy.js";
type Claim={month:string;reserved:number};
export async function claimGeminiEditorial(pool:TransactionPool,reserved:number,cap:number,fence?:EditorialDispatchFence):Promise<Claim|null>{
 if(!validGeminiCap(cap)||!Number.isSafeInteger(reserved)||reserved<1||reserved>100000)throw Error("Invalid Gemini allowance");
 if(reserved>cap)return null;
 const rows=await reserveEditorialAllowance(pool,fence,db=>db.query<{month:string}>(`
  INSERT INTO ppw_gemini_monthly_usage(usage_month,call_count,reserved_microusd)
  VALUES(date_trunc('month',timezone('UTC',now()))::date,1,$1)
  ON CONFLICT(usage_month) DO UPDATE SET call_count=ppw_gemini_monthly_usage.call_count+1,
   reserved_microusd=ppw_gemini_monthly_usage.reserved_microusd+EXCLUDED.reserved_microusd
  WHERE ppw_gemini_monthly_usage.call_count<$3 AND
   ppw_gemini_monthly_usage.spent_microusd+ppw_gemini_monthly_usage.reserved_microusd+EXCLUDED.reserved_microusd<=$2
  RETURNING usage_month::text AS month`,[reserved,cap,GEMINI_MAX_MONTHLY_CALLS]));
 return rows[0]?{month:rows[0].month,reserved}:null;
}
async function settle(pool:TransactionPool,claim:Claim,usage:GroqUsage|null,dispatched:boolean,ok:boolean,model:GeminiEditorialModel){
 const rates=geminiEditorialRates(model);
 const charged=dispatched?(usage?Math.ceil(usage.inputTokens*(2*rates.input)+usage.outputTokens*(2*rates.output)):claim.reserved):0;
 await withSqlClient(pool,db=>db.query(`
  UPDATE ppw_gemini_monthly_usage SET reserved_microusd=GREATEST(0,reserved_microusd-$2),
   spent_microusd=spent_microusd+$3,reported_input_tokens=reported_input_tokens+$4,reported_output_tokens=reported_output_tokens+$5,
   call_count=GREATEST(0,call_count-$6),completed_calls=completed_calls+$7,
   failed_calls=failed_calls+$8,uncertain_calls=uncertain_calls+$9
  WHERE usage_month=$1::date`,[claim.month,claim.reserved,charged,usage?.inputTokens??0,usage?.outputTokens??0,
   dispatched?0:1,dispatched&&ok?1:0,dispatched&&!ok?1:0,dispatched&&!usage?1:0]));
}
export async function requestGeminiEditorial(input:{config:GeminiEditorialConfig;body:Record<string,unknown>;
 pool:TransactionPool;transport:typeof fetch;signal:AbortSignal;fence?:EditorialDispatchFence;
 observeUsage?:(usage:GroqUsage|null)=>void}):Promise<Response>{
 if(!input.config.key.trim()||!validGeminiCap(input.config.monthlyCapMicrousd))return new Response(null,{status:403});
 const model=input.config.model??GEMINI_EDITORIAL_MODEL;
 if(model!==GEMINI_EDITORIAL_MODEL&&model!==GEMINI_DIALOGUE_MODEL)return new Response(null,{status:403});
 const payload=buildGeminiEditorialRequest(input.body,model),body=JSON.stringify(payload);
 const reserved=reserveGeminiMicrousd(body,payload.generationConfig.maxOutputTokens,model);
 if(input.signal.aborted)throw input.signal.reason;
 const claim=await claimGeminiEditorial(input.pool,reserved,input.config.monthlyCapMicrousd,input.fence);
 if(!claim)return new Response(null,{status:429,headers:{"x-ppw-budget-exhausted":"true"}});
 try{
  if(input.fence)await checkEditorialDispatch(input.pool,input.fence);
  if(input.signal.aborted)throw input.signal.reason;
 }catch(error){await settle(input.pool,claim,null,false,false,model);throw error;}
 let response:Response,raw:unknown=null;
 try{
  response=await input.transport("https://generativelanguage.googleapis.com/v1beta/models/"+model+":generateContent",{
   method:"POST",headers:{"x-goog-api-key":input.config.key,"content-type":"application/json"},
   body,signal:input.signal,redirect:"error"});
  const text=await response.text();
  if(text.length<=100000)try{raw=JSON.parse(text);}catch{/* Malformed envelope. */}
 }catch(error){await settle(input.pool,claim,null,true,false,model);throw error;}
 const usage=geminiUsage(raw);
 input.observeUsage?.(usage);
 await settle(input.pool,claim,usage,true,response.ok,model);
 if(!response.ok)return new Response(null,{status:response.status});
 return new Response(JSON.stringify(geminiEditorialEnvelope(raw)),{status:200,headers:{"content-type":"application/json"}});
}
