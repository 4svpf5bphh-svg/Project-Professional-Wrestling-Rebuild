/** Explicit paid Gemini project configuration. A subscription/key alone is
 * not evidence of credit eligibility. Rates checked 2026-12-06:
 * https://ai.google.dev/gemini-api/docs/pricing ($0.30 input/$2.50 output per MTok). */
import type {GroqUsage} from "./ai-director.js";
export const GEMINI_EDITORIAL_MODEL="gemini-3.5-flash-lite" as const;
export const GEMINI_DIALOGUE_MODEL="gemini-4-hydrogen" as const;
export type GeminiEditorialModel=typeof GEMINI_EDITORIAL_MODEL|typeof GEMINI_DIALOGUE_MODEL;
export function geminiEditorialRates(model:GeminiEditorialModel){
 return model===GEMINI_DIALOGUE_MODEL?{input:1.5,output:7.5}:{input:.30,output:2.50};
}
export const GEMINI_MAX_MONTHLY_MICROUSD=8_000_000;
export const GEMINI_MAX_MONTHLY_CALLS=1000;
export const GEMINI_RESULTS_TIMEOUT_MS=45_000;
export type GeminiEditorialConfig={key:string;monthlyCapMicrousd:number;model?:GeminiEditorialModel};
export function geminiEditorialConfig(env:Record<string,string|undefined>,worldId:string,
 feature:"RESULTS_FALLBACK"|"STAFF_CONSULTATION"|"DIALOGUE",now=Date.now()):GeminiEditorialConfig|undefined{
 if(!worldId||env.PPW_MAIN_WORLD_ID!==worldId||env.PPW_MAIN_WORLD_APPROVED!=="YES"||
  env.VERCEL_ENV!=="production"||env.VERCEL_GIT_COMMIT_REF!=="main"||
  env.PPW_AI_BENCHMARK_PREVIEW==="YES"||env.PPW_ALLOW_GEMINI_EDITORIAL!=="YES"||
  env.PPW_GEMINI_PAID_PROJECT_CONFIRMED!=="YES"||env["PPW_GEMINI_"+feature]!=="YES"||
  !env.GEMINI_API_KEY?.trim()||!/^[1-8]$/.test(env.PPW_GEMINI_MONTHLY_CAP_USD??""))return undefined;
 if(feature==="DIALOGUE"&&(env.PPW_GEMINI_PRIVATE_SHARING_APPROVED!=="YES"||
  !Number.isFinite(Date.parse(env.PPW_GEMINI_DIALOGUE_CREDIT_VERIFIED_UNTIL??""))||
  Date.parse(env.PPW_GEMINI_DIALOGUE_CREDIT_VERIFIED_UNTIL??"")<=now))return undefined;
 return {key:env.GEMINI_API_KEY.trim(),monthlyCapMicrousd:Number(env.PPW_GEMINI_MONTHLY_CAP_USD)*1_000_000,
  ...(feature==="DIALOGUE"?{model:GEMINI_DIALOGUE_MODEL}:{})};
}
const integer=(v:unknown,max:number):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0&&v<=max;
const object=(v:unknown):Record<string,unknown>|null=>v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:null;
export function validGeminiCap(cap:number){return Number.isSafeInteger(cap)&&cap>0&&cap<=GEMINI_MAX_MONTHLY_MICROUSD;}
export function canStartGeminiResultsFallback(elapsedMs:number){return Number.isFinite(elapsedMs)&&elapsedMs>=0&&elapsedMs<=100_000;}
export function estimateGeminiStandardUsd(input:number|null,output:number|null,model:GeminiEditorialModel=GEMINI_EDITORIAL_MODEL):number|null{
 if(!integer(input,2_000_000)||!integer(output,2_000_000))return null;
 const rates=geminiEditorialRates(model);return (input*rates.input+output*rates.output)/1_000_000;
}
/** Double standard list rate, conservative input-byte ceiling and margin.
 * An app allowance is not an invoice guarantee. */
export function reserveGeminiMicrousd(body:string,maxOutput:number,model:GeminiEditorialModel=GEMINI_EDITORIAL_MODEL){
 const bytes=new TextEncoder().encode(body).length;
 if(bytes<1||bytes>85000||!integer(maxOutput,6000)||maxOutput<1)
  throw Error("Gemini editorial request exceeds protected bounds");
 const rates=geminiEditorialRates(model);return Math.ceil((bytes+5000)*(2*rates.input)+maxOutput*(2*rates.output));
}
export function geminiUsage(raw:unknown):GroqUsage|null{
 const u=object(object(raw)?.usageMetadata);
 if(!u||!integer(u.promptTokenCount,1_000_000))return null;
 const input=u.promptTokenCount;
 if(integer(u.totalTokenCount,2_000_000)&&u.totalTokenCount>=input){
  const visible=integer(u.candidatesTokenCount,1_000_000)?u.candidatesTokenCount:0;
  const thoughts=integer(u.thoughtsTokenCount,1_000_000)?u.thoughtsTokenCount:0;
  return {inputTokens:input,outputTokens:Math.max(u.totalTokenCount-input,visible+thoughts)};
 }
 if(integer(u.candidatesTokenCount,1_000_000)&&integer(u.thoughtsTokenCount,1_000_000))
  return {inputTokens:input,outputTokens:u.candidatesTokenCount+u.thoughtsTokenCount};
 return null;
}
/** Only the existing server-authored text brief; no tools, URLs, streaming,
 * grounding, storage, arbitrary roles or forwarded provider options. */
export function buildGeminiEditorialRequest(body:Record<string,unknown>,model:GeminiEditorialModel=GEMINI_EDITORIAL_MODEL){
 const messages=Array.isArray(body.messages)?body.messages:[];
 const sys=object(messages[0]),user=object(messages[1]),format=object(body.response_format);
 const schema=object(object(format?.json_schema)?.schema),max=body.max_completion_tokens;
 if(messages.length!==2||sys?.role!=="system"||user?.role!=="user"||
  typeof sys.content!=="string"||typeof user.content!=="string"||
  !integer(max,6000)||max<1||!format||
  !(format.type==="json_object"||(format.type==="json_schema"&&schema)))
  throw Error("Invalid bounded Gemini editorial brief");
 return {systemInstruction:{parts:[{text:sys.content}]},
  contents:[{role:"user",parts:[{text:user.content}]}],
  generationConfig:{candidateCount:1,maxOutputTokens:max,responseMimeType:"application/json",
   ...(schema?{responseJsonSchema:schema}:{}),thinkingConfig:{thinkingLevel:model===GEMINI_DIALOGUE_MODEL?"LOW":"MINIMAL",includeThoughts:false}}};
}
/** Translate one finished visible candidate to PPW's existing local validator
 * envelope. Never expose thought text, partial, or safety-blocked content. */
export function geminiEditorialEnvelope(raw:unknown){
 const r=object(raw),candidates=r?.candidates,usage=geminiUsage(raw);
 const c=Array.isArray(candidates)&&candidates.length===1?object(candidates[0]):null;
 const parts=object(c?.content)?.parts;
 const text=Array.isArray(parts)?parts.flatMap(p=>{
  const part=object(p);return part?.thought!==true&&typeof part?.text==="string"?[part.text]:[];
 }).join(""):"";
 return {choices:c?.finishReason==="MAX_TOKENS"?[{finish_reason:"length",message:{content:""}}]:
  c?.finishReason==="STOP"&&text&&text.length<=65000?[{finish_reason:"stop",message:{content:text}}]:[],
  ...(usage?{usage:{prompt_tokens:usage.inputTokens,completion_tokens:usage.outputTokens}}:{})};
}

/** Private consultations must separately opt into sharing their bounded
 * staff anchors with Groq. Public media activation alone is not consent. */
export function geminiStaffGroqBackupKey(env:Record<string,string|undefined>,worldId:string):string|undefined{
 return geminiEditorialConfig(env,worldId,"STAFF_CONSULTATION")&&
  env.PPW_GEMINI_STAFF_GROQ_BACKUP==="YES"&&env.GROQ_API_KEY?.trim()?
  env.GROQ_API_KEY.trim():undefined;
}
