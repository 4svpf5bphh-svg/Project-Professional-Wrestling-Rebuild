/** Live editorial diagnostics are bounded operational facts, never prompts,
 * rejected writing, credentials or arbitrary provider error messages. */
import {validRecapDetails,recapProvenance,ringsideFieldCounts,ringsideFieldRules,validRingsideFieldEvidence,type RingsideFieldCode} from "./terra-editorial-diagnostics.js";
import type {GroqUsage} from "./ai-director.js";
import {GEMINI_EDITORIAL_MODEL} from "./gemini-editorial-policy.js";
const reasons=["APP_BUDGET","APP_PACING","PROVIDER_LIMIT","PROVIDER_AUTH","PROVIDER_ERROR",
 "CREDITS","SPEND_LIMIT","USAGE_LIMIT","RATE_LIMIT","AUTH","MODEL_ACCESS","INVALID_REQUEST","UNKNOWN_429",
 "OUTPUT_INCOMPLETE","FACT_VALIDATION","INVALID_OUTPUT","TIMEOUT","TRANSPORT","MISSING_KEY","INTERRUPTED","INTERNAL"] as const;
type Reason=typeof reasons[number];
const models=["gpt-6.1-terra","gpt-6.1-sol","gpt-5.6-terra","openai/gpt-oss-120b","openai/gpt-oss-20b",GEMINI_EDITORIAL_MODEL] as const;
type Model=typeof models[number];
type Outcome="ACCEPTED"|"RECOVERED"|"FAILED"|"DEFERRED";
export type LiveEditorialDiagnostic={model:Model;outcome:Outcome;reason:Reason|null;
 elapsedMs:number|null;providerCalls:number|null;inputTokens:number|null;outputTokens:number|null;complete?:boolean;fields?:string;details?:string};
const isReason=(v:unknown):v is Reason=>typeof v==="string"&&(reasons as readonly string[]).includes(v);
const isModel=(v:unknown):v is Model=>typeof v==="string"&&(models as readonly string[]).includes(v);
const int=(v:unknown,max:number):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0&&v<=max;
const validUsage=(v:GroqUsage|null)=>!!v&&int(v.inputTokens,1_000_000)&&int(v.outputTokens,1_000_000);
export function readLiveEditorialDiagnostics(raw:unknown):LiveEditorialDiagnostic[]{
 if(!Array.isArray(raw)||raw.length>4)return [];
 return raw.flatMap((item:unknown)=>{
  if(!item||typeof item!=="object"||Array.isArray(item))return [];
  const d=item as Record<string,unknown>;
  if(!isModel(d.model)||!["ACCEPTED","RECOVERED","FAILED","DEFERRED"].includes(String(d.outcome))||
   !(d.reason===null||isReason(d.reason))||!(int(d.elapsedMs,600_000)||d.elapsedMs===null)||
   !(int(d.providerCalls,2)||d.providerCalls===null)||
   ((d.elapsedMs===null||d.providerCalls===null)&&d.reason!=="INTERRUPTED")||
   !(d.inputTokens===null||int(d.inputTokens,2_000_000))||
   !(d.outputTokens===null||int(d.outputTokens,2_000_000))||
   (d.inputTokens===null)!==(d.outputTokens===null)||
   d.complete!==undefined&&typeof d.complete!=="boolean"||
   d.details!==undefined&&!validRecapDetails(d.details,d.fields)||
   d.fields!==undefined&&(d.complete!==true||!validRingsideFieldEvidence(d.fields)))return [];
  return [{model:d.model,outcome:d.outcome as Outcome,reason:d.reason,elapsedMs:d.elapsedMs,
   providerCalls:d.providerCalls,inputTokens:d.inputTokens,outputTokens:d.outputTokens,
   ...(typeof d.complete==="boolean"?{complete:d.complete}:{}),
   ...(typeof d.details==="string"?{details:d.details}:{}),
   ...(typeof d.fields==="string"?{fields:d.fields}:{})}];
 });
}
/** One report claim can contain up to two actual HTTP dispatches. The wrapper
 * counts dispatches, not synthetic budget/pacing responses. Unknown usage
 * remains unknown, including transport ambiguity. */
export function trackLiveEditorial(model:Model,transport:typeof fetch,now=()=>Date.now()){
 const start=now(),calls:Array<GroqUsage|null>=[];
 let complete:boolean|undefined,fields:string|undefined,details:string|undefined;
 let responseReason:Reason|null=null,networkFailure=false,recovered=false;
 const tracked:typeof fetch=async(input,init)=>{
  calls.push(null);networkFailure=false;responseReason=null;
  try{return await transport(input,init);}
  catch(error){networkFailure=true;throw error;}
 };
 function observeResponse(response:Response){
  const kind=response.headers.get("x-ppw-openai-error-kind");
  responseReason=response.ok?null:
   response.headers.get("x-ppw-budget-exhausted")==="true"?"APP_BUDGET":
   response.headers.get("x-ppw-paced")==="true"?"APP_PACING":
   isReason(kind)?kind:response.status===429?"PROVIDER_LIMIT":
   response.status===401||response.status===403?"PROVIDER_AUTH":"PROVIDER_ERROR";
 }
 function observeUsage(usage:GroqUsage|null){
  if(calls.length&&validUsage(usage))calls[calls.length-1]=usage;
 }
 function finish(outcome:"ACCEPTED"|"FAILED"|"DEFERRED",code?:unknown):LiveEditorialDiagnostic{
  const known=calls.every(x=>x!==null);
  const reason=outcome==="ACCEPTED"?null:
   code==="TIMEOUT"?"TIMEOUT":
   (code==="PROVIDER_LIMIT"||code==="PROVIDER_AUTH"||code==="PROVIDER_ERROR")?
    responseReason??code:
   isReason(code)?code:networkFailure?"TRANSPORT":"INTERNAL";
  return {model,outcome:outcome==="ACCEPTED"&&recovered?"RECOVERED":outcome,reason,
   elapsedMs:Math.max(0,Math.min(600_000,Math.round(now()-start))),
   providerCalls:Math.min(2,calls.length),
   ...(complete===undefined?{}:{complete}),...(fields?{fields}:{}),...(details?{details}:{}),
   inputTokens:known?calls.reduce((n,x)=>n+(x?.inputTokens??0),0):null,
   outputTokens:known?calls.reduce((n,x)=>n+(x?.outputTokens??0),0):null};
 }
 return {transport:tracked,observeResponse,observeUsage,observeCompletion:(value:boolean)=>{complete=value;},
  observeFields:(value:string,subcodes?:string)=>{if(validRingsideFieldEvidence(value)){fields=value;details=validRecapDetails(subcodes,value)?subcodes:undefined;}},markRecovered:()=>{recovered=true;},finish};
}
export type LiveEditorialTracker=ReturnType<typeof trackLiveEditorial>;
/** Human-readable fixed labels; no raw provider strings. */
export function liveEditorialLabel(d:LiveEditorialDiagnostic):string{
 const labels:Record<Reason,string>={APP_BUDGET:"PPW budget exhausted",APP_PACING:"PPW pacing cooldown",
 PROVIDER_LIMIT:"Provider limit",PROVIDER_AUTH:"Provider authentication",PROVIDER_ERROR:"Provider error",
 CREDITS:"Provider credits exhausted",SPEND_LIMIT:"Provider spending limit",USAGE_LIMIT:"Provider usage limit",
 RATE_LIMIT:"Provider rate limit",AUTH:"Provider authentication",MODEL_ACCESS:"Model unavailable",
 INVALID_REQUEST:"Provider rejected request format",UNKNOWN_429:"Unclassified provider limit",
 OUTPUT_INCOMPLETE:"Incomplete output",FACT_VALIDATION:"Editorial validation rejected output",
 INVALID_OUTPUT:"Invalid output",TIMEOUT:"Deadline exceeded",TRANSPORT:"Transport failed; billing may be uncertain",MISSING_KEY:"Primary provider unavailable or not configured",INTERRUPTED:"Interrupted claim; actual dispatch and billing unknown",INTERNAL:"Internal or unclassified failure"};
 const outcome=d.outcome==="RECOVERED"?"Accepted with local editorial recovery":d.outcome==="ACCEPTED"?"Accepted":d.outcome==="DEFERRED"?"Deferred":"Failed";
 const counts=d.fields?ringsideFieldCounts(d.fields):null;
 const recaps=recapProvenance(d.fields??"",d.details);
 const tally=recaps.length?" · "+recaps.filter(x=>x.source!=="engine").length+"/"+recaps.length+" recaps retained":"";
 const recovery=counts?" · "+counts.accepted+" accepted / "+counts.cleaned+" cleaned / "+counts.fallback+" engine fields":"";
 return (counts?.fallback===d.fields?.length&&counts?"Engine article":outcome)+recovery+tally+(d.reason?" · "+labels[d.reason]:"");
}

export function liveEditorialFieldLabels(d:LiveEditorialDiagnostic):string[]{
 if(!d.fields)return [];
 const recaps=recapProvenance(d.fields,d.details);
 const bookends=["Headline","Opening","Closing"];
 return [...d.fields].flatMap((code,index)=>{
  if(code==="A")return [];
  const field=bookends[index]??"Card "+(Math.floor((index-3)/2)+1)+" "+(index%2?"headline":"recap");
  const action=code==="C"||code===code.toLowerCase()?"edited":"verified replacement";
  const detail=d.details&&index>=4&&index%2===0?" · "+recaps[(index-4)/2]!.reason:"";
  return [field+" · "+action+" · "+ringsideFieldRules[code.toUpperCase() as RingsideFieldCode].toLowerCase().replaceAll("_"," ")+detail];
 });
}
