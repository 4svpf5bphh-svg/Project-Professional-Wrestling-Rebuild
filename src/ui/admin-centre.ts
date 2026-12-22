/** Protected operator desk. All sensitive reads and writes are server-authorised;
 * this client never stores an API key, resets a World or runs a timer. */
import {confirmAction} from "./confirm-action.js";
import {controlBar,controlHero} from "./control-v22.js";
import type {RingsideSettings} from "../domain/ringside-settings.js";
import {estimateTerraStandardUsd} from "../domain/paid-editorial-cost.js";
import {liveEditorialFieldLabels,liveEditorialLabel,type LiveEditorialDiagnostic} from "../domain/live-editorial-diagnostics.js";
import {GEMINI_EDITORIAL_MODEL,estimateGeminiStandardUsd} from "../domain/gemini-editorial-policy.js";
import {ringsideFieldCounts,isAssistedTerra,type TerraEditorialDiagnostics} from "../domain/terra-editorial-diagnostics.js";
import {TERRA_PREVIEW_TIMEOUT_MS,TERRA_DAILY_PREVIEW_ATTEMPTS,TERRA_DAILY_TOKEN_BUDGET}
 from "../domain/paid-editorial-policy.js";
import {sameShowComparisons,type SameShowProviderResult}
 from "../domain/ai-lab-head-to-head.js";
type ActionPlan={
 year:number;week:number;blockers:string[];
 ready:{preparation?:{week:number;revision:number};dailyLock?:{on:boolean;closesAt:number;opensAt:number|null};phase:string;active:number;regularSubmitted:number;submitted:number;
  cleared:number|null;certified:number|null;legacyResolved:number;detailedResolved:number;editorialProgress?:{total:number;completed:number;fallbacks:number;state:"WAITING"|"PROCESSING"|"RECOVERY_AVAILABLE"}};
};
type LegendPilot={status:"ARMED"|"CONSUMED"|"CANCELLED";promotionId:string;
 armedYear:number;armedWeek:number;consumedYear:number|null;consumedWeek:number|null};
type AdminData={plan:ActionPlan;settings:RingsideSettings;pilot:LegendPilot|null;
 testKp?:{balance:number;granted:boolean;target:number};
 aiUsage?:{call_count:number;reserved_tokens:number;reported_input_tokens:string;
  reported_output_tokens:string;completed_calls:number;failed_calls:number}|null;
 geminiAllowance?:{capMicrousd:number;usage:{spent_microusd:string;reserved_microusd:string;
  call_count:number;failed_calls:number;uncertain_calls:number}|null}|null;
 groqConfigured:boolean;openAiPreviewEnabled?:boolean;shows:{show_id:string;show_name:string|null;year:number;week:number;
 editorial_state?:"READY"|"FAILED"|"PENDING"|null;editorial_attempts?:number|null;
 editorial_retryable?:boolean;editorial_model?:string|null;editorial_job_state?:string|null;editorial_diagnostics?:LiveEditorialDiagnostic[]}[]};
type LabRun={run_id:string;show_id:string;show_name:string;
 provider:"GROQ"|"OPENAI";model:string;duration_ms:number;provider_calls:number;
 input_tokens:number|null;output_tokens:number|null;
 rating:number|null;flags:string[];notes:string;created_at:string;
 status?:"READY"|"FAILED";error_code?:string|null;
 editorial_json?:TerraEditorialDiagnostics|null;editorial_assisted?:boolean};
type LabDay={day:string;provider:"GROQ"|"OPENAI";calls:number;reserved:number;
 input:string;output:string;failed:number;
 provider_rpd_limit?:number|null;provider_rpd_remaining?:number|null;
 provider_tpm_limit?:number|null;provider_tpm_remaining?:number|null;
 provider_last_model?:string|null;provider_limit_observed_at?:string|null};
type BenchmarkScenario={id:string;name:string;focus:string;expectation:string;watchFor:string};
type ShortformCopy={
 version:number;news:{slotId:string;headline:string;summary:string}|null;
 wrestler:{slotId:string;personId:string;text:string}|null;
 roadAgent:{slotId:string;note:string}|null;
 fans?:{slotId:string;voice:string;text?:string;reply?:{voice:string;text:string}}[];
};
type ShortformLabDiagnostic={category:string;news:string;wrestler:string;
 roadAgent:string;wrestlerReason?:string;
 fanThreads?:{eligible:number;accepted:number;replies:number}};
type ShortformLabRun={runId:string;scenarioId:string;scenarioName:string;
 model:string;status:"READY"|"FAILED";errorCode:string|null;
 durationMs:number;providerCalls:number;inputTokens:number|null;
 outputTokens:number|null;createdAt:string;copy:ShortformCopy|null;
 displayCopy?:ShortformCopy|null;
 origins?:{news:string;wrestler:string;roadAgent:string};
 diagnostic?:ShortformLabDiagnostic|null};
type LabData={usage:LabDay[];runs:LabRun[];scores:{
 provider:string;model:string;total:number;reviewed:number;average_score:number|null;
 successful?:number;failed?:number;assisted?:number}[];
 scenarios?:BenchmarkScenario[];
 shortformScenarios?:{id:string;name:string;expectation:string}[];
 shortformRuns?:ShortformLabRun[];
 weeklyWorldRuns?:{year:number;week:number;state:string;diagnostic:string;provider_calls:number;
  estimated_tokens:number;input_tokens:number;output_tokens:number;accepted_stories:number;
  fan_threads:number;editorials:number;wrestler_posts:number;
  inspection?:{model:string;promptBytes:number;instructions:string;context:unknown}|null;
  accepted?:unknown;estimatedTerraUsd?:number|null}[];
 providers?:{groq:boolean;openai:boolean};
 paid?:{month:string;spent:string;reserved:string;calls:number}|null};
type Recap={showHeadline:string;opening:string;closing:string;
 slots:{slotId:string;headline:string;recap:string}[]};
type PromptInspection={promptVersion:string;provider:"GROQ"|"TERRA"|"GEMINI"|"SOL";model:string;
 temperature?:number;wireRequest?:unknown;reasoning_effort:string;reasoning_format?:string;max_completion_tokens:number;
 response_format:unknown;messages:{role:string;content:string}[];
 facts:unknown;callMade:false;historyScope:string};
type GenerationTrace={attempts:Array<{attempt:number;status:string;reason?:string;
 draft:Recap}>;slotOrigins:{slotId:string;source:"GROQ"|"OPENAI"|"CLEANED"|"PPW_FALLBACK"}[];
 terraEditorial?:TerraEditorialDiagnostics};
/** Use selectable text, not HTML injection. This remains accessible on iPhone. */
function textDisclosure(title:string,body:string){
 const details=document.createElement("details");details.className="ppw-admin-preview";
 details.append(el("summary","",title));
 const content=el("textarea","ppw-admin-input") as HTMLTextAreaElement;
 content.readOnly=true;content.spellcheck=false;content.rows=12;content.value=body;
 content.setAttribute("aria-label",title);details.append(content);return details;
}
function renderPromptInspection(root:HTMLElement,inspection:PromptInspection){
 const request=inspection.wireRequest??{model:inspection.model,temperature:inspection.temperature,
  reasoning_effort:inspection.reasoning_effort,
  ...(inspection.reasoning_format?{reasoning_format:inspection.reasoning_format}:{}),
  max_completion_tokens:inspection.max_completion_tokens,
  response_format:inspection.response_format,messages:inspection.messages};
 root.replaceChildren(el("h3","",inspection.provider==="GROQ"?"Groq Prompt Inspector":"Prompt Inspector"),
  el("p","ppw-admin-small",inspection.promptVersion+" · "+inspection.model),
  el("p","ppw-admin-small","First-attempt request for offline inspection."),
  textDisclosure("System instructions",inspection.messages[0]?.content??""),
  textDisclosure("User instructions — full factual match briefing",inspection.messages[1]?.content??""),
  textDisclosure("Verified match records as structured data",JSON.stringify(inspection.facts,null,2)),
  textDisclosure("Complete request payload (excluding secret API key)",JSON.stringify(request,null,2)));
}
function editorialNote(d:TerraEditorialDiagnostics|null|undefined):string{
 if(!d)return "";
 if(d.fields){
  const {accepted,cleaned,fallback}=ringsideFieldCounts(d.fields);
  return accepted+" unchanged fields · "+cleaned+" edited · "+fallback+" verified replacements.";
 }
 const fallback=d.slots.filter(s=>s.source==="PPW_FALLBACK").length;
 const cleaned=d.slots.filter(s=>s.source==="CLEANED").length;
 return (isAssistedTerra(d)?"Assisted preview — ":"Terra preview — ")+
  (d.slots.length-fallback)+"/"+d.slots.length+" model-written cards; "+
  cleaned+" locally edited; "+fallback+" verified PPW replacements"+
  (d.bookendsRepaired?"; introduction/close edited":"")+
  (d.warnings.length?"; quality warnings: "+d.warnings.map(w=>
   w==="STOCK_PROSE"?"stock phrases":"underwritten important match").join(", "):"")+".";
}
function renderGenerationTrace(root:HTMLElement,trace:GenerationTrace,review:Recap){
 const origins=trace.slotOrigins;
 const totalFallback=origins.filter(s=>s.source==="PPW_FALLBACK").length;
 const cleaned=origins.filter(s=>s.source==="CLEANED").length;
 root.append(el("h4","","Model draft vs PPW final"),
  el("p","ppw-admin-small",trace.attempts.length+" generation attempt(s) · "+
   (trace.terraEditorial?.fields?"":totalFallback+" factual fallback card(s) · "+cleaned+" cleaned recap(s). ")+
   "This raw trace is session-only; the validated article and safe editorial provenance are kept in AI Lab."));
 if(trace.terraEditorial)root.append(el("p","ppw-admin-small",editorialNote(trace.terraEditorial)),
  textDisclosure("Local editorial changes",JSON.stringify(trace.terraEditorial,null,2)));
 for(const attempt of trace.attempts)
  root.append(textDisclosure("Original model draft "+attempt.attempt+" · "+attempt.status+
   (attempt.reason?" · validator: "+attempt.reason:""),JSON.stringify(attempt.draft,null,2)));
 root.append(textDisclosure("Final accepted/recovered PPW article",JSON.stringify(review,null,2)),
  textDisclosure("Which card came from where",JSON.stringify(origins,null,2)));
}
type Context={csrfToken:string;benchmarkOnly?:boolean;back?:()=>void;
 onWorldPeriod?:(year:number,week:number,preparation?:number)=>void;
 worldNavigation?:{book():void;results():void;home():void};
 showtime?:{book():void;results():void;home():void}};
const el=(tag:string,cls="",text="")=>{
 const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;
};
async function request(path:string,method:"GET"|"POST",csrf:string,body?:unknown){
 const response=await fetch(path,{method,cache:"no-store",credentials:"same-origin",
  headers:method==="POST"?{"content-type":"application/json","x-ppw-csrf":csrf}:{},
  ...(body===undefined?{}:{body:JSON.stringify(body)})});
 const payload=await response.json().catch(()=>({error:"The server did not return a valid response"}));
 if(!response.ok)throw new Error(typeof payload.error==="string"?payload.error:"Admin request failed");
 return payload;
}
const inputField=(title:string,input:HTMLElement)=>{
 const field=el("label","ppw-admin-field");
 field.append(el("span","",title),input);return field;
};
const option=(label:string,value:string)=>{
 const o=document.createElement("option");o.value=value;o.textContent=label;return o;
};
function selectControl(items:readonly [string,string][],current:string){
 const s=document.createElement("select");s.className="ppw-admin-input";
 for(const [id,label] of items)s.append(option(label,id));
 s.value=current;return s;
}
const message=(box:HTMLElement,s:string,isError=false)=>{
 box.textContent=s;box.className="ppw-admin-message"+(isError?" ppw-admin-error":"");
 box.setAttribute("role","status");
};
/** Local progress only: no polling, extra DB queries or provider requests. */
function beginEditorialPreviewWait(box:HTMLElement,provider:string){
 if(provider!=="OPENAI"){
  message(box,"Generating a private preview; published results are unchanged.");
  return ()=>{};
 }
 const started=Date.now();
 const update=()=>message(box,"Terra is writing and checking the complete show · "+
  Math.min(TERRA_PREVIEW_TIMEOUT_MS/1000,Math.floor((Date.now()-started)/1000))+
  "s / "+TERRA_PREVIEW_TIMEOUT_MS/1000+"s generation allowance. "+
  "Keep this page open; no automatic retry or public results changes.");
 update();
 const timer=setInterval(update,5000);
 return ()=>clearInterval(timer);
}
export async function mountAdminCentre(root:HTMLElement,ctx:Context){
 const showtime=ctx.showtime;
 root.classList.add("ppw-admin-centre");
 root.classList.toggle("ppw-showtime",!!showtime);
 root.replaceChildren(controlBar(ctx.back??(()=>history.back())),controlHero(showtime?"SHOW PRODUCTION / SHARED WORLD":"OPERATOR / CONTROL ROOM",showtime?"SHOWTIME":ctx.benchmarkOnly?"WRESTLING IQ\nLAB":"CONTROL\nROOM",showtime?"One shared deadline. Manual advancement only.":ctx.benchmarkOnly?"Private fictional comparisons. No published results changes.":"Diagnostics and authorised recovery.",showtime?"Showtime":ctx.benchmarkOnly?"Wrestling IQ Lab":"Control Room"));
 const world=el("section","ppw-admin-panel");
 const studio=el("section","ppw-admin-panel");
 const labPanel=el("section","ppw-admin-panel");
 const legendTrial=el("section","ppw-admin-panel");
 const kpDesk=el("section","ppw-admin-panel");
 const navigation=el("nav","ppw-admin-tabs");
 navigation.setAttribute("aria-label","Admin sections");
 let activeTab:"WORLD"|"AI"|"PLAYTESTS"=ctx.benchmarkOnly?"AI":"WORLD";
 let labData:LabData|null=null;
 let lastBenchmarkNotice="";
 let lastBenchmarkTrace:GenerationTrace|null=null;
 let lastBenchmarkReview:Recap|null=null;
 let lastVoiceNotice="";
 let selectedVoiceScenario="i-quit";
 // The entire lab is re-rendered after each completed test. Keep the chosen
 // fictional scenario and model in this component, not in discarded controls.
 let benchmarkScenarioChoice="";
 let benchmarkModelChoice:"openai/gpt-oss-120b"|"openai/gpt-oss-20b"="openai/gpt-oss-120b";
 let benchmarkProviderChoice:"GROQ"|"OPENAI"="GROQ";
 let benchmarkEnergyChoice:0.65|0.82|1.05=0.82;
 let benchmarkReasoningChoice:"low"|"medium"|"high"="low";
 const tabs:readonly ("WORLD"|"AI"|"PLAYTESTS")[]=
  ctx.benchmarkOnly?["AI"]:["WORLD","AI","PLAYTESTS"];
 const navButtons=tabs.map(tab=>{
  const button=el("button","ppw-admin-tab",
   tab==="WORLD"?"World":tab==="AI"?"AI Testing Lab":"Playtests") as HTMLButtonElement;
  button.type="button";
  button.onclick=()=>{
   activeTab=tab;switchTab();
   if(tab==="AI"&&!labData)void loadLab();
  };
  navigation.append(button);return button;
 });
 function switchTab(){
  world.hidden=activeTab!=="WORLD";
  studio.hidden=!!ctx.benchmarkOnly||activeTab!=="AI";
  labPanel.hidden=activeTab!=="AI";
  legendTrial.hidden=activeTab!=="PLAYTESTS";
  kpDesk.hidden=activeTab!=="PLAYTESTS";
  navButtons.forEach((button,index)=>{
   const active=tabs[index]===activeTab;
   button.setAttribute("aria-pressed",String(active));
   button.classList.toggle("is-active",active);
  });
 }
 world.append(el("h2","","World Control"),el("p","ppw-admin-status","Loading verified World state…"));
 studio.append(el("h2","","Ringside AI Studio"),el("p","","Loading editorial controls…"));
 if(showtime)root.append(world);
 else root.append(navigation,world,labPanel,studio,kpDesk,legendTrial);
 switchTab();
 let busy=false;
 let editorialPreviewInFlight=false;

 /** AI Lab loads only after the operator opens its tab. General Admin
  * and ordinary game screens never fetch preview history or token trends. */
 async function loadLab(){
  labPanel.replaceChildren(el("h2","","AI Quality Lab"),
   el("p","ppw-admin-small","Loading seven-day AI usage and saved tests…"));
  try{
   const data=await request("/api/admin?aiLab=summary","GET",ctx.csrfToken) as LabData;
   labData=data;
   const overview=el("div","ppw-lab-overview");
   const week=(provider:"GROQ"|"OPENAI")=>data.usage.filter(r=>r.provider===provider);
   const total=(rows:LabDay[],field:"calls"|"failed")=>
    rows.reduce((n,row)=>n+row[field],0);
   const tokens=(rows:LabDay[])=>
    rows.reduce((n,row)=>n+Number(row.input)+Number(row.output),0);
   const groq=week("GROQ"),openai=week("OPENAI");
   const stat=(name:string,value:string)=>{
    const tile=el("div","ppw-lab-stat");
    tile.append(el("span","",name),el("strong","",value));return tile;
   };
   overview.append(
    stat("Groq calls · 7 days",String(total(groq,"calls"))),
    stat("Groq reported tokens",tokens(groq).toLocaleString("en-GB")),
    stat("OpenAI tests · 7 days",String(total(openai,"calls"))),
    stat("Terra · £3 monthly cap",
     "£"+((Number(data.paid?.spent??0)+Number(data.paid?.reserved??0))/1_000_000).toFixed(2)+
     " / £3.00 conservatively reserved or charged"),
    stat("Provider failures",String(total([...groq,...openai],"failed")))
   );
   const priceNote=el("p","ppw-admin-small",
    "Terra estimates use published standard USD rates ($1 input / $5 output per million tokens). "+
    "The £3 PPW budget reserves more than the estimated provider charge to protect against "+
    "exchange rates, VAT, uncertain failed requests and token overhead. The API invoice is separate.");
   const today=new Date().toISOString().slice(0,10);
   const live=groq.find(row=>row.day===today);
   const liveTerra=openai.find(row=>row.day===today);
   const todaySummary=el("p","ppw-admin-small",
    "Today (UTC): "+(live?.calls??0)+"/40 Groq requests · "+
    (live?.reserved??0).toLocaleString("en-GB")+
    "/160,000 tokens used or reserved. Terra: "+
    (liveTerra?.calls??0)+"/"+TERRA_DAILY_PREVIEW_ATTEMPTS+
    " attempts · "+(liveTerra?.reserved??0).toLocaleString("en-GB")+
    "/"+TERRA_DAILY_TOKEN_BUDGET.toLocaleString("en-GB")+
    " tokens used or reserved. Provider token totals may be unavailable for failed requests.");
   const lastGroqLimit=groq.find(day=>
    day.provider_rpd_limit!=null&&day.provider_tpm_limit!=null);
   const providerSnapshot=el("p","ppw-admin-small",
    lastGroqLimit?
    "Groq's last reported limits ("+(lastGroqLimit.provider_last_model??"model")+
     ", "+(lastGroqLimit.provider_limit_observed_at??lastGroqLimit.day).slice(0,16)+
     " UTC): "+lastGroqLimit.provider_rpd_remaining+
     "/"+lastGroqLimit.provider_rpd_limit+" requests left that day · "+
     lastGroqLimit.provider_tpm_remaining+
     "/"+lastGroqLimit.provider_tpm_limit+
     " tokens left that minute. Historical snapshot, not a live account balance.":
    "Groq provider allowance: no verified response-header snapshot yet. "+
    "The PPW safety budget above is not Groq's account limit.");
   const usage=el("div","ppw-lab-periods");
   for(const day of [...new Set(data.usage.map(row=>row.day))].sort().reverse()){
    const records=data.usage.filter(r=>r.day===day);
    const line=el("div","ppw-lab-period");
    line.append(el("strong","",day));
    for(const row of records)line.append(el("span","",
     row.provider+" · "+row.calls+" calls · "+
      (Number(row.input)+Number(row.output)).toLocaleString("en-GB")+
      " reported tokens"+(row.failed?" · "+row.failed+" failed":"")));
    usage.append(line);
   }
   if(!data.usage.length)usage.append(el("p","ppw-admin-small",
    "No recorded provider requests during the last seven days."));
   const weeklyWorld=el("section","ppw-lab-benchmark");
   weeklyWorld.append(el("h3","","Live weekly World editorial"),
    el("p","ppw-admin-small","One shared public editorial batch per completed game week. The latest dispatch includes its public brief, acceptance details and published copy."));
   const weeklyRuns=data.weeklyWorldRuns??[];
   if(!weeklyRuns.length)weeklyWorld.append(el("p","ppw-admin-small","No weekly public batch yet. Advance a game week normally to populate this report."));
   for(const run of weeklyRuns){
    const row=el("article","ppw-lab-period");
    row.append(el("strong","","Y"+run.year+" W"+run.week+" · "+run.state+" / "+run.diagnostic),
     el("span","",(run.diagnostic==="INTERRUPTED"?"Request count unknown":run.provider_calls+" request(s)")+
      " · "+run.estimated_tokens.toLocaleString("en-GB")+" estimated token ceiling · "+
      (run.diagnostic==="INTERRUPTED"||run.diagnostic.includes("USAGE_UNKNOWN")?"Usage unreported":
       (run.input_tokens+run.output_tokens).toLocaleString("en-GB")+" reported tokens")),
     el("span","",run.accepted_stories+" covered stories · "+run.fan_threads+" fan threads · "+
      run.editorials+" opinion pieces · "+run.wrestler_posts+" wrestler posts"));
    if(run.inspection){
     const details=document.createElement("details");
     details.append(el("summary","",run.inspection.model+" · "+run.inspection.promptBytes.toLocaleString("en-GB")+" request bytes"));
     if(run.estimatedTerraUsd!=null)details.append(el("p","ppw-admin-small",
      "Estimated Terra list cost $"+run.estimatedTerraUsd.toFixed(5)+" USD"));
     const pre=el("pre","ppw-admin-small",run.inspection.instructions+"\n\n"+
      JSON.stringify(run.inspection.context,null,2)+"\n\nPublished copy\n"+
      JSON.stringify(run.accepted??null,null,2));
     pre.style.whiteSpace="pre-wrap";
     pre.style.overflowWrap="anywhere";
     details.append(pre);
     row.append(details);
    }
    weeklyWorld.append(row);
   }
   const scoreTitle=el("h3","","Editorial scorecard · 30 days");
   const scores=el("div","ppw-lab-scorecard");
   if(data.scores.length)for(const row of data.scores){
    const line=el("div","ppw-lab-period");
    line.append(el("strong","",row.model),
     el("span","",row.reviewed?row.average_score+
      "/5 average from "+row.reviewed+" rated tests":"Not yet rated"),
     el("span","",row.total+" recorded tests · "+
      (row.successful??row.total)+" readable · "+(row.failed??0)+" failed"+
      (row.assisted?" · "+row.assisted+" assisted (excluded from model-only ratings)":"")));
    scores.append(line);
   }else scores.append(el("p","ppw-admin-small",
    "Run a preview and rate it to build your model comparisons."));
   // Uses the already fetched, bounded metadata. No extra Neon query.
   const scenarioScores=el("div","ppw-lab-scorecard");
   const scenarioGroups=new Map<string,LabRun[]>();
   for(const run of data.runs){
    if(!run.show_id.startsWith("benchmark:"))continue;
    const grouped=scenarioGroups.get(run.show_id)??[];
    grouped.push(run);scenarioGroups.set(run.show_id,grouped);
   }
   for(const [id,runs] of scenarioGroups){
    const box=el("div","ppw-lab-period");
    box.append(el("strong","",(data.scenarios??[]).find(x=>"benchmark:"+x.id===id)?.name??
     id.slice("benchmark:".length)));
    for(const groupKey of [...new Set(runs.map(x=>x.provider+" · "+x.model))]){
     const group=runs.filter(x=>x.provider+" · "+x.model===groupKey);
     const successes=group.filter(x=>x.status!=="FAILED");
     const failed=group.length-successes.length;
     const rated=successes.filter(x=>!x.editorial_assisted&&x.rating!==null);
     const average=rated.length?
      (rated.reduce((sum,x)=>sum+x.rating!,0)/rated.length).toFixed(1)+"/5":
      "Unrated";
     const callTotal=group.reduce((n,x)=>n+x.provider_calls,0);
     const known=group.filter(x=>x.input_tokens!==null&&x.output_tokens!==null);
     const tokens=known.reduce((n,x)=>n+x.input_tokens!+x.output_tokens!,0);
     box.append(el("span","",groupKey+" · "+average+" · "+
      successes.length+" readable / "+group.length+" attempts · "+failed+
      " failed · "+successes.filter(x=>x.editorial_assisted).length+" assisted · "+callTotal+" API calls · "+
      (known.length===group.length?tokens.toLocaleString("en-GB")+" tokens":
       "partial token totals")+
      (group.some(x=>x.provider==="OPENAI"&&x.model==="gpt-6.1-terra")?
       " · "+(known.length===group.length?
        "~$"+known.reduce((sum,x)=>sum+(estimateTerraStandardUsd(x.input_tokens,x.output_tokens)??0),0).toFixed(4)+" API estimate":
        "paid usage partly unreported"):"")));
    }
    scenarioScores.append(box);
   }
   if(!scenarioGroups.size)scenarioScores.append(
    el("p","ppw-admin-small",
     "Run the same scenario with both models, then rate each saved article to compare performance."));
   // Compare only the same authenticated, certified show. This reuses
   // the 40 already-loaded Lab records; no extra Neon read or API call.
   const matched=sameShowComparisons(data.runs);
   const headToHead=el("div","ppw-lab-scorecard");
   const readable=(row:SameShowProviderResult)=>{
    const quality=row.averageRating===null?"not yet rated":
     row.averageRating.toFixed(1)+"/5 ("+row.rated+" rated)";
    const known= row.measured===row.attempts?
     (row.inputTokens+row.outputTokens).toLocaleString("en-GB")+" measured tokens":
     (row.inputTokens+row.outputTokens).toLocaleString("en-GB")+
     " known tokens from "+row.measured+"/"+row.attempts+" attempts";
    return row.models.join(" / ")+" · "+row.accepted+"/"+row.attempts+" readable · "+row.failed+" failed · "+
     (row.assisted?row.assisted+" assisted · ":"")+
     quality+" · "+row.providerCalls+" calls · "+known+
     (row.provider==="OPENAI"?
      " · "+(row.knownUsd===null?"cost unavailable":
       "~$"+row.knownUsd.toFixed(4)+" known API cost")+
      (row.hasUnreportedCosts?" (failed/unreported charges excluded)":""):"");
   };
   if(matched.length)headToHead.append(el("p","ppw-admin-small",
    "Same settled show, not necessarily identical prompts or energy settings across historical tests."));
   for(const match of matched){
    const line=el("div","ppw-lab-period");
    line.append(el("strong","",match.showName+" · same-show comparison"),
     el("span","","Groq: "+readable(match.groq)),
     el("span","","Terra: "+readable(match.terra)));
    headToHead.append(line);
   }
   if(!matched.length)headToHead.append(el("p","ppw-admin-small",
    "After Terra reviews the same certified show as Groq, success rates, "+
    "human scores and recorded usage will appear side by side here."));
   const voiceLab=el("section","ppw-lab-benchmark");
   voiceLab.append(el("h3","","Post-show voices · Groq 20B"),
    el("p","ppw-admin-small",
     "One fictional show, one free-tier 20B request: news, wrestler, Road Agent "+
     "and up to two HOT TAG fan threads. PPW supplies local backup whenever "+
     "Groq fails verification. No extra request; nothing changes your save."));
   const voiceScenarios=data.shortformScenarios??[];
   const voiceChoice=selectControl(voiceScenarios.map(x=>[x.id,x.name]),
    voiceScenarios.some(x=>x.id===selectedVoiceScenario)?
     selectedVoiceScenario:voiceScenarios[0]?.id??"");
   selectedVoiceScenario=voiceChoice.value;
   const voiceExplanation=el("p","ppw-admin-small","");
   const describeVoice=()=>{
    voiceExplanation.textContent=voiceScenarios.find(x=>x.id===voiceChoice.value)
     ?.expectation??"Select one fictional completed show.";
   };
   voiceChoice.onchange=()=>{
    selectedVoiceScenario=voiceChoice.value;
    describeVoice();
   };
   describeVoice();
   const voiceButton=el("button","ppw-admin-primary",
    "Run 20B voice batch") as HTMLButtonElement;
   voiceButton.type="button";
   voiceButton.disabled=!voiceScenarios.length||!data.providers?.groq;
   const voiceStatus=el("p","ppw-admin-message",lastVoiceNotice);
   voiceButton.onclick=async()=>{
    if(voiceButton.disabled)return;
    voiceButton.disabled=true;
    selectedVoiceScenario=voiceChoice.value;
    message(voiceStatus,"Testing news, wrestler, Road Agent and fan voices in one Groq request. No World changes.");
    try{
     const outcome=await request("/api/admin-preview","POST",ctx.csrfToken,{
      shortformBenchmarkId:selectedVoiceScenario
     }) as {runId:string|null;metrics:{durationMs:number;
      providerCalls:number;inputTokens:number|null;outputTokens:number|null}};
     const tokens=outcome.metrics.inputTokens===null?"token count unavailable":
      (outcome.metrics.inputTokens+(outcome.metrics.outputTokens??0)).toLocaleString("en-GB")+
      " tokens";
     lastVoiceNotice="Saved the 20B voice batch · "+outcome.metrics.providerCalls+
      " Groq request · "+tokens+" · "+outcome.metrics.durationMs+
      "ms. Read each accepted voice below and judge its realism.";
    }catch(e){
     lastVoiceNotice="Voice batch failed: "+(e instanceof Error?e.message:
      "No accepted result.");
    }
    labData=null;
    await loadLab();
   };
   voiceLab.append(inputField("Fictional post-show scenario",voiceChoice),
    voiceExplanation,voiceButton,voiceStatus);
   const copyCard=(label:string,body:string)=>{
    const card=el("article","ppw-lab-period");
    card.append(el("strong","",label),el("p","",body));
    return card;
   };
   const savedVoices=data.shortformRuns??[];
   if(savedVoices.length){
    voiceLab.append(el("h4","","Saved voice comparisons"));
    for(const sample of savedVoices.slice(0,8)){
     const line=el("article","ppw-admin-preview");
     const tokenCount=sample.inputTokens===null?"usage not reported":
      (sample.inputTokens+(sample.outputTokens??0)).toLocaleString("en-GB")+" tokens";
     line.append(el("strong","",sample.scenarioName+" · "+sample.status),
      el("p","ppw-admin-small",
       sample.providerCalls+" Groq request(s) · "+tokenCount+
       " · "+sample.durationMs+"ms"));
     if(sample.diagnostic){
      const d=sample.diagnostic;
      const readable:Record<string,string>={
       ACCEPTED:"Verified",PARTIAL:"Partially verified",
       ALL_REJECTED:"All generated voices rejected",WRONG_SHAPE:"Unexpected JSON fields",
       HTTP_REJECTED:"Groq rejected the request",
       BUDGET_EXHAUSTED:"PPW free daily allowance exhausted (no provider call)",
       RATE_LIMITED:"Groq rate limit reached; use PPW fallback",
       AUTH_REJECTED:"Groq key or access rejected",
       TIMEOUT:"Groq request timed out; no automatic retry",
       INVALID_ENVELOPE:"Invalid provider response",
       EMPTY_CONTENT:"Empty model response",INVALID_JSON:"Invalid model JSON",
       TRUNCATED:"Model ran out of output space",
       OVERSIZED:"Model response too long",PROVIDER_ERROR:"Provider connection failed"
      };
      line.append(el("p","ppw-admin-small",
       "Quality check: "+(readable[d.category]??"Unclassified")+
       " · News "+d.news+" · Wrestler "+d.wrestler+
       (d.wrestlerReason?" ("+d.wrestlerReason.replace(/_/g," ").toLowerCase()+")":"")+
       " · Road Agent "+d.roadAgent+
       (d.fanThreads?" · Fans "+d.fanThreads.accepted+"/"+d.fanThreads.eligible+
        " Groq threads, "+d.fanThreads.replies+" replies":"")));
     }
     const presented=sample.displayCopy??sample.copy;
     const origin=(key:"news"|"wrestler"|"roadAgent")=>
      sample.origins?.[key]==="PPW"?" · PPW factual backup":
      sample.origins?.[key]==="GROQ"?" · verified Groq":"";
     if(presented){
      if(presented.news)line.append(
       copyCard("OFFICIAL NEWS"+origin("news")+" · "+presented.news.headline,
        presented.news.summary));
      else line.append(copyCard("Official News","No certified news source."));
      line.append(copyCard("WRESTLER REACTION"+origin("wrestler"),
       presented.wrestler?.text??"No eligible wrestler source."));
      line.append(copyCard("ROAD AGENT"+origin("roadAgent"),
       presented.roadAgent?.note??"No recorded staff observation."));
      if(presented.fans?.length)for(const fan of presented.fans){
       line.append(copyCard("HOT TAG · "+fan.voice+" · verified Groq",fan.text??""));
       if(fan.reply)line.append(copyCard("Reply · "+fan.reply.voice,fan.reply.text));
      }else line.append(copyCard("HOT TAG","No verified Groq fan text; existing PPW reactions remain available."));
     }else line.append(el("p","ppw-admin-small",
      "No suitable certified source was available for these voices."));
     voiceLab.append(line);
    }
   }else voiceLab.append(el("p","ppw-admin-small",
    "No 20B voice tests yet. Run one to see all accepted voices here."));
   const benchmark=el("div","ppw-lab-benchmark");
   benchmark.append(el("h3","","Wrestling IQ Benchmarks"),
    el("p","ppw-admin-small","Compare the same fictional match or angle across models and writing energy. Every manual run spends one shared AI allowance; no World or published Result changes."));
   const scenarios=data.scenarios??[];
   const scenarioPick=selectControl(scenarios.map(x=>[x.id,x.name]),
    scenarios.some(x=>x.id===benchmarkScenarioChoice)?
     benchmarkScenarioChoice:scenarios[0]?.id??"");
   benchmarkScenarioChoice=scenarioPick.value;
   const benchmarkModel=selectControl([
    ["openai/gpt-oss-120b","Groq · 120B"],["openai/gpt-oss-20b","Groq · 20B"]
   ],benchmarkModelChoice);
   const benchmarkReasoning=selectControl([["low","Low"],["medium","Medium"],
    ["high","High"]],benchmarkReasoningChoice);
   benchmarkReasoning.onchange=()=>{
    benchmarkReasoningChoice=benchmarkReasoning.value as typeof benchmarkReasoningChoice;
   };
   const benchmarkProvider=selectControl([
    ["GROQ","Groq · free allowance"],
    ...(data.providers?.openai?[["OPENAI","Terra · paid £3/month cap"] as [string,string]]:[])
   ],data.providers?.openai?benchmarkProviderChoice:"GROQ");
   benchmarkProviderChoice=benchmarkProvider.value as "GROQ"|"OPENAI";
   const rubric=el("div","ppw-lab-rubric");
   const scenarioDescription=()=>{
    const selected=scenarios.find(item=>item.id===scenarioPick.value);
    rubric.replaceChildren(el("strong","",selected?.focus??"No benchmark scenarios available."),
     el("p","","Look for: "+(selected?.expectation??"A complete wrestling article.")),
     el("p","ppw-admin-small","Watch for: "+(selected?.watchFor??"Invented facts.")));
   };
   scenarioPick.onchange=()=>{
    benchmarkScenarioChoice=scenarioPick.value;
    scenarioDescription();
   };
   benchmarkModel.onchange=()=>{
    benchmarkModelChoice=benchmarkModel.value as typeof benchmarkModelChoice;
   };
   scenarioDescription();
   const energy=el("div","ppw-lab-flags");
   energy.setAttribute("role","group");
   energy.setAttribute("aria-label","Ringside writing energy");
   const energyControls:HTMLButtonElement[]=[];
   const energyPresets=[["Grounded",0.65],["Balanced",0.82],["Bold",1.05]] as const;
   for(const [name,value] of energyPresets){
    const control=el("button","ppw-lab-chip",name) as HTMLButtonElement;
    control.type="button";
    control.onclick=()=>{
     benchmarkEnergyChoice=value;
     energyControls.forEach((button,i)=>
      button.setAttribute("aria-pressed",String(energyPresets[i]![1]===value)));
    };
    control.setAttribute("aria-pressed",String(value===benchmarkEnergyChoice));
    energyControls.push(control);energy.append(control);
   }
   const benchmarkStatus=el("p","ppw-admin-message",lastBenchmarkNotice);
   const runBenchmark=el("button","ppw-admin-primary","Run Wrestling IQ benchmark") as HTMLButtonElement;
   runBenchmark.type="button";
   runBenchmark.disabled=!scenarios.length||
    (benchmarkProvider.value==="GROQ"?!data.providers?.groq:!data.providers?.openai);
   benchmarkProvider.onchange=()=>{
    benchmarkProviderChoice=benchmarkProvider.value as "GROQ"|"OPENAI";
    runBenchmark.disabled=editorialPreviewInFlight||!scenarios.length||(benchmarkProvider.value==="GROQ"?
     !data.providers?.groq:!data.providers?.openai);
    benchmarkModel.disabled=benchmarkProvider.value==="OPENAI";
   };
   runBenchmark.onclick=async()=>{
    if(runBenchmark.disabled)return;
    if(editorialPreviewInFlight){
     message(benchmarkStatus,"A private editorial preview is already running. Do not start another paid request.",true);
     return;
    }
    editorialPreviewInFlight=true;
    runBenchmark.disabled=true;benchmarkProvider.disabled=true;
    const stopWait=beginEditorialPreviewWait(benchmarkStatus,benchmarkProvider.value);
    try{
     const chosen=scenarios.find(item=>item.id===scenarioPick.value);
     if(!chosen)throw new Error("Choose a recognised wrestling scenario");
     benchmarkScenarioChoice=chosen.id;
     benchmarkModelChoice=benchmarkModel.value as typeof benchmarkModelChoice;
     benchmarkProviderChoice=benchmarkProvider.value as "GROQ"|"OPENAI";
     const result=await request("/api/admin-preview","POST",ctx.csrfToken,{
      benchmarkId:chosen.id,previewProvider:benchmarkProvider.value,
      settings:{model:benchmarkModel.value,voice:"MARTY",detail:"BALANCED",
       reasoning:benchmarkReasoningChoice,creativity:benchmarkEnergyChoice,additionalGuidance:""}
     }) as {trace?:GenerationTrace;review?:Recap;labRunId:string;metrics:{durationMs:number;providerCalls:number;
      inputTokens:number|null;outputTokens:number|null;compatibilityJson?:boolean};
      benchmark?:{certifiedFactsValidated:boolean;diagnosticCues:string[];
       qualityWarnings?:{code:string;slotId:string;description:string}[];
       humanReviewRequired:boolean}};
     lastBenchmarkTrace=result.trace??null;lastBenchmarkReview=result.review??null;
     lastBenchmarkNotice="Saved "+chosen.name+" · "+
      (benchmarkProviderChoice==="GROQ"?
       (benchmarkModelChoice==="openai/gpt-oss-20b"?"20B":"120B"):
       "Terra")+" · "+
      (result.metrics.compatibilityJson?"20B JSON mode · ":"")+
      "writing energy "+benchmarkEnergyChoice+" · "+
      result.metrics.durationMs+"ms · "+result.metrics.providerCalls+
      " provider call(s) · "+
      (result.metrics.inputTokens===null?"tokens not reported":
       (result.metrics.inputTokens+(result.metrics.outputTokens??0)).toLocaleString("en-GB")+" tokens")+
      ". Certified facts passed; real writing quality still needs a human read. "+
      (result.benchmark?.diagnosticCues.join("; ")??"")+
      (result.benchmark?.qualityWarnings?.length?
       " · EDITORIAL WATCH: "+result.benchmark.qualityWarnings
        .map(w=>w.description).slice(0,3).join("; "):
       " · No automatic prose warnings (not a quality guarantee).");
     stopWait();
     labData=null;
     await loadLab();
    }catch(e){
     stopWait();
     lastBenchmarkTrace=null;lastBenchmarkReview=null;
     lastBenchmarkNotice="Benchmark failed: "+(e instanceof Error?e.message:
      "No valid model article")+
      ". Any provider attempt will appear in the AI Lab failure history. Official results were not changed.";
     labData=null;
     await loadLab();
    }finally{
     stopWait();
     editorialPreviewInFlight=false;
     benchmarkProvider.disabled=false;
     runBenchmark.disabled=!scenarios.length||(benchmarkProvider.value==="GROQ"?
      !data.providers?.groq:!data.providers?.openai);
    }
   };
   const fixtureProvider=selectControl([
    ["GROQ","Groq"],["TERRA","GPT‑6.1 Terra"],["GEMINI","Gemini Flash-Lite"],["SOL","GPT‑6.1 Sol"]
   ],"GROQ");
   const inspectFixture=el("button","ppw-admin-secondary","Inspect test prompt · offline") as HTMLButtonElement;
   inspectFixture.type="button";inspectFixture.disabled=!scenarios.length;
   const fixtureInspection=el("section","ppw-admin-preview");fixtureInspection.hidden=true;
   inspectFixture.onclick=async()=>{
    inspectFixture.disabled=true;
    try{
     const response=await request("/api/admin-preview","POST",ctx.csrfToken,{
      action:"INSPECT_PROMPT",benchmarkId:scenarioPick.value,fixtureProvider:fixtureProvider.value,
      settings:{model:benchmarkModel.value,voice:"MARTY",detail:"BALANCED",
       reasoning:benchmarkReasoningChoice,creativity:benchmarkEnergyChoice,additionalGuidance:""}
     }) as {inspection:PromptInspection};
     fixtureInspection.hidden=false;
     renderPromptInspection(fixtureInspection,response.inspection);
    }catch(e){fixtureInspection.hidden=false;message(fixtureInspection,
     e instanceof Error?e.message:"Could not inspect this benchmark",true);}
    finally{inspectFixture.disabled=false;}
   };
   const fixtureComparison=el("section","ppw-admin-preview");
   const draft=el("textarea","ppw-admin-input") as HTMLTextAreaElement;
   draft.rows=7;draft.maxLength=20000;draft.spellcheck=false;
   const compareFixture=el("button","ppw-admin-secondary","Validate pasted fixture response") as HTMLButtonElement;
   compareFixture.type="button";compareFixture.disabled=!scenarios.length;
   const comparison=el("div","ppw-admin-preview");
   comparison.setAttribute("aria-live","polite");
   compareFixture.onclick=async()=>{
    compareFixture.disabled=true;
    try{
     const result=await request("/api/admin-preview?offlineFixture=1","POST",ctx.csrfToken,{
      action:"EVALUATE_FIXTURE_DRAFT",benchmarkId:scenarioPick.value,provider:fixtureProvider.value,draft:draft.value
     }) as {rawAccepted:boolean;review:Recap|null;diagnostics:TerraEditorialDiagnostics|null};
     comparison.replaceChildren(el("p","ppw-admin-small",
      result.rawAccepted?"Original draft passed the validator.":result.review?"The editorial desk recovered the draft.":"The validator rejected the draft."));
     if(result.review)comparison.append(textDisclosure("Validated fixture article",JSON.stringify(result.review,null,2)));
     if(result.diagnostics)comparison.append(textDisclosure("Editorial changes",JSON.stringify(result.diagnostics,null,2)));
    }catch(e){message(comparison,e instanceof Error?e.message:"Fixture validation failed",true);}
    finally{compareFixture.disabled=false;}
   };
   fixtureComparison.append(inputField("Synthetic fixture response",draft),compareFixture,comparison);
   if(!data.providers?.openai)benchmark.append(el("p","ppw-admin-small",
    "Terra paid comparisons are locked. The operator must configure OPENAI_API_KEY "+
    "and PPW_ALLOW_PAID_AI_PREVIEW=YES in Vercel first. No API key is entered in PPW."));
   benchmark.append(inputField("Wrestling scenario",scenarioPick),rubric,
    inputField("Benchmark provider",benchmarkProvider),
    inputField("Groq model",benchmarkModel),inputField("Reasoning effort",benchmarkReasoning),
    el("p","ppw-admin-small","Writing energy · choose one before running (does not contact Groq)"),
    energy,inputField("Offline provider",fixtureProvider),inspectFixture,fixtureInspection,fixtureComparison,runBenchmark,benchmarkStatus);
   if(lastBenchmarkTrace&&lastBenchmarkReview)
    renderGenerationTrace(benchmark,lastBenchmarkTrace,lastBenchmarkReview);
   const reportButton=el("button","ppw-admin-secondary","Copy AI test report") as HTMLButtonElement;
   reportButton.type="button";
   const reportStatus=el("p","ppw-admin-message","");
   const reportFallback=document.createElement("textarea");reportFallback.className="ppw-admin-input";
   reportFallback.readOnly=true;reportFallback.rows=5;reportFallback.hidden=true;
   reportButton.onclick=async()=>{
    const lines=["PPW · AI TEST REPORT (UTC)","Recent 7-day provider usage",
     ...data.usage.map(x=>x.day+" "+x.provider+
      " calls="+x.calls+" input="+x.input+" output="+x.output+" failed="+x.failed),
     "30-day model ratings",
     ...data.scores.map(x=>x.provider+" "+x.model+" tests="+x.total+
      " valid="+(x.successful??x.total)+" failures="+(x.failed??0)+
      " rated="+x.reviewed+" average="+(x.average_score??"unrated")),
     "Recent manual assessments",
     ...data.runs.map(x=>x.show_name+" · "+x.provider+" · "+x.model+
      " · "+x.duration_ms+"ms · "+x.provider_calls+" provider calls · "+
      (x.input_tokens===null?"tokens unreported":
       (x.input_tokens+x.output_tokens!).toString()+" tokens")+
      " · status="+(x.status??"READY")+
      (x.error_code?" · failure_code="+x.error_code:"")+
      " · rating="+(x.rating??"unrated")+
      (x.flags.length?" · flags="+x.flags.join(","):"")+
      (x.notes?" · notes="+x.notes:""))].join("\n");
    try{
     await navigator.clipboard.writeText(lines);
     message(reportStatus,"Report copied — paste it into our development chat.");
     reportFallback.hidden=true;
    }catch{
     reportFallback.value=lines;reportFallback.hidden=false;reportFallback.focus();
     reportFallback.select();
     message(reportStatus,"Select and copy this report to share feedback.");
    }
   };
   const runsHeader=el("h3","","Recent AI tests");
   const compare=el("div","ppw-lab-compare");
   const main=el("article","ppw-admin-preview");main.append(el("p","ppw-admin-small",
    "Open a saved test to read it and record feedback."));
   const secondary=el("article","ppw-admin-preview");secondary.append(el("p","ppw-admin-small",
    "Compare another result here. Both columns show completed, non-published samples."));
   compare.append(main,secondary);
   const feedbackArea=el("div","ppw-lab-feedback");
   const reviewTo=(target:HTMLElement,review:Recap,run:LabRun)=>{
    target.replaceChildren(el("span","ppw-eyebrow",run.provider+" · "+run.model),
     el("h3","",review.showHeadline),
     el("p","ppw-admin-small",run.show_name+" · "+run.duration_ms+"ms · "+
      (run.input_tokens===null?"Tokens not reported":
      (run.input_tokens+(run.output_tokens??0)).toLocaleString("en-GB")+" tokens")+
      runCost(run)),
     el("p","",review.opening));
    if(run.editorial_json)target.append(el("p","ppw-admin-small",editorialNote(run.editorial_json)));
    for(const [index,slot] of review.slots.entries()){
     const pair=run.editorial_json?.fields?.slice(3+2*index,5+2*index);
     const provenance=run.editorial_json?.slots.find(s=>s.slotId===slot.slotId);
     target.append(el("h4","",slot.headline));
     if(pair&&pair!=="AA"){
      const origins=[...pair].map((code,i)=>(i?"Recap":"Headline")+" · "+
       (code==="A"?"unchanged":code==="C"||code===code.toLowerCase()?"locally edited":"verified replacement"));
      target.append(el("p","ppw-admin-small",origins.join(" / ")));
     }else if(provenance&&provenance.source!=="OPENAI")target.append(el("p","ppw-admin-small",
      (provenance.source==="PPW_FALLBACK"?"Verified PPW replacement":"Locally edited Terra prose")+
      " · "+provenance.reasons.join(", ").toLowerCase().replaceAll("_"," ")));
     target.append(el("p","",slot.recap));
    }
    target.append(el("p","",review.closing));
   };
   const flags=[
    ["WRONG_FINISH","Wrong finish"],["TAG_RULES","Tag rules"],
    ["INVENTED_FACT","Invented facts"],["REPETITION","Repetitive"],
    ["CHARACTER_VOICE","Wrong voice"],["FLAT_WRITING","Flat writing"],
    ["OTHER","Other"]
   ] as const;
   const showSaved=async(run:LabRun,side:"MAIN"|"COMPARE")=>{
    const target=side==="MAIN"?main:secondary;
    target.replaceChildren(el("p","ppw-admin-small","Loading saved test…"));
    try{
     const data=await request("/api/admin?aiLab=review&runId="+
      encodeURIComponent(run.run_id),"GET",ctx.csrfToken) as {review:Recap};
     reviewTo(target,data.review,run);
     if(side==="MAIN"){
      feedbackArea.replaceChildren(el("h3","","Your assessment"));
      const stars=el("div","ppw-lab-stars");let rating=run.rating??0;
      const buttons=Array.from({length:5},(_,i)=>{
       const b=el("button","ppw-admin-secondary",String(i+1)+" ★") as HTMLButtonElement;
       b.type="button";
       b.onclick=()=>{rating=i+1;buttons.forEach((each,j)=>{
        const chosen=j===i;each.setAttribute("aria-pressed",String(chosen));
        each.classList.toggle("is-selected",chosen);
       });};
       stars.append(b);return b;
      });
      buttons.forEach((b,j)=>b.setAttribute("aria-pressed",String(j+1===rating)));
      buttons.forEach((b,j)=>b.classList.toggle("is-selected",j+1===rating));
      const selected=new Set(run.flags);
      const chips=el("div","ppw-lab-flags");
      for(const [id,label] of flags){
       const chip=el("button","ppw-lab-chip",label) as HTMLButtonElement;
       chip.type="button";chip.setAttribute("aria-pressed",String(selected.has(id)));
       chip.classList.toggle("is-selected",selected.has(id));
       chip.onclick=()=>{
        if(selected.has(id))selected.delete(id);else selected.add(id);
        chip.setAttribute("aria-pressed",String(selected.has(id)));
        chip.classList.toggle("is-selected",selected.has(id));
       };
       chips.append(chip);
      }
      const notes=document.createElement("textarea");notes.className="ppw-admin-input";
      notes.rows=3;notes.maxLength=500;notes.value=run.notes;
      notes.placeholder="What sounded authentic? What did the model misunderstand?";
      const save=el("button","ppw-admin-primary","Save assessment") as HTMLButtonElement;
      save.type="button";
      const status=el("p","ppw-admin-message","");
      save.onclick=async()=>{
       if(!rating)return message(status,"Choose a quality score before saving.",true);
       save.disabled=true;
       try{
        await request("/api/admin","POST",ctx.csrfToken,{
         action:"RATE_AI_LAB_RUN",runId:run.run_id,
         rating,flags:[...selected],notes:notes.value});
        message(status,"Assessment saved to your private AI Lab.");
        run.rating=rating;run.flags=[...selected];run.notes=notes.value;
        labData=null;
       }catch(e){message(status,e instanceof Error?e.message:
        "Could not save assessment",true);}
       finally{save.disabled=false;}
      };
      feedbackArea.append(el("p","ppw-admin-small",
       run.editorial_assisted?
        "Rate this assisted article as a reader. The score is excluded from model-only averages.":
        "Rate the overall writing, flag problems, and note what felt right or wrong."),
       stars,el("p","ppw-admin-small","Specific issues"),chips,
       inputField("Playtest notes",notes),save,status);
     }
    }catch(e){target.replaceChildren(el("p","ppw-admin-error",
     e instanceof Error?e.message:"Saved preview is unavailable"));}
   };
   const runCost=(run:LabRun)=>{
    if(run.provider!=="OPENAI"||run.model!=="gpt-6.1-terra")return "";
    const usd=estimateTerraStandardUsd(run.input_tokens,run.output_tokens);
    return usd===null?" · Paid cost unreported":" · ~$"+usd.toFixed(4)+" at standard API rates";
   };
   const history=el("div","ppw-lab-history");
   if(data.runs.length)for(const [index,run] of data.runs.entries()){
    const item=el("div","ppw-lab-history-row");
    item.hidden=index>=8;
    const heading=el("strong","",run.show_name+" · "+run.provider);
    const failed=run.status==="FAILED";
    const facts=el("p","ppw-admin-small",
     run.model+" · "+run.duration_ms+"ms · "+run.provider_calls+
     " call(s) · "+(run.input_tokens===null?"Tokens not reported":
      (run.input_tokens+(run.output_tokens??0)).toLocaleString("en-GB")+" tokens")+
     " · "+(failed?"FAILED: "+(run.error_code??"Unknown safe error"):
      run.rating?run.rating+"/5":"Unrated")+
     runCost(run)+(run.editorial_assisted?" · ASSISTED":"")+
     (run.editorial_json?.warnings.length?" · QUALITY WARNING":"")+" · "+run.created_at.slice(0,10));
    const actions=el("div","ppw-admin-actions");
    if(!failed){
     const open=el("button","ppw-admin-secondary","Read & rate") as HTMLButtonElement;
     open.type="button";open.onclick=()=>void showSaved(run,"MAIN");
     const compareBtn=el("button","ppw-admin-secondary","Compare") as HTMLButtonElement;
     compareBtn.type="button";compareBtn.onclick=()=>void showSaved(run,"COMPARE");
     actions.append(open,compareBtn);
    }else actions.append(el("p","ppw-admin-small",
     "No article was published or saved. Check this error against the competing model."));
    item.append(heading,facts,actions);history.append(item);
   }else history.append(el("p","ppw-admin-small",
    "No manual tests yet. Run a Ringside preview to save an owner-only sample."));
   if(data.runs.length>8){
    const more=el("button","ppw-admin-secondary",
     "Show "+(data.runs.length-8)+" older tests") as HTMLButtonElement;
    more.type="button";let expanded=false;
    more.onclick=()=>{
     expanded=!expanded;
     [...history.querySelectorAll<HTMLElement>(".ppw-lab-history-row")]
      .forEach((item,i)=>{item.hidden=!expanded&&i>=8;});
     more.textContent=expanded?"Hide older tests":
      "Show "+(data.runs.length-8)+" older tests";
    };
    history.append(more);
   }
   labPanel.replaceChildren(el("h2","","AI Quality Lab"),
    el("p","ppw-admin-sub",
     "Live provider usage, model quality and your playtest notes. No public Results are changed."),
    weeklyWorld,voiceLab,benchmark,overview,priceNote,todaySummary,providerSnapshot,usage,scoreTitle,scores,
    el("h3","","Scenario-by-scenario model scores"),scenarioScores,reportButton,
    reportStatus,reportFallback,
    el("h3","","Same-show Groq vs Terra"),headToHead,
    runsHeader,history,compare,feedbackArea);
  }catch(e){labData=null;labPanel.replaceChildren(
   el("h2","","AI Quality Lab"),
   el("p","ppw-admin-error",e instanceof Error?e.message:"AI Lab unavailable"));
  }
 }
 let lastNotice="";let lastError=false;
 let publishedWeek=false;
 async function load(focusStatus=false){
  const data=showtime?null:await request("/api/admin","GET",ctx.csrfToken) as AdminData;
  const p=data?.plan??(await request("/api/admin?worldPlan=1","GET",ctx.csrfToken) as {plan:ActionPlan}).plan;
  if(root.isConnected)ctx.onWorldPeriod?.(p.year,p.week,p.ready.preparation?.week);
  const ready=p.ready,prep=ready.preparation;
  const heading=el("h2","",showtime?"World readiness":"World Control");
  heading.tabIndex=-1;
  world.replaceChildren(heading);
  const status=el("div","ppw-admin-world-data");
  status.dataset.phase=ready.phase.toLowerCase();
  status.append(el("strong","",prep?"PREPARATION · WEEK 1 OPENS NEXT":`YEAR ${p.year} · WEEK ${p.week} · ${ready.phase}`));
  const readiness=el("div","ppw-pulse-world-overview");
  for(const [label,value] of [["Active promotions",ready.active],["Submitted shows",ready.submitted]] as const){
   const tile=el("div","ppw-pulse-world-metric");tile.append(el("small","",label),el("strong","",String(value)));readiness.append(tile);
  }
  if(!showtime)status.append(readiness);else{const badge=el("span","ct-world-state",ready.phase==="OPEN"?ready.dailyLock?.on?"OPEN · DAILY LOCK":"OPEN · MANUAL ONLY":ready.phase.replaceAll("_"," "));status.prepend(badge);}
  if(ready.phase!=="OPEN"&&ready.submitted>0){
   const meter=document.createElement("progress");meter.className="ppw-pulse-world-resolution";
   meter.max=ready.submitted;meter.value=Math.max(0,Math.min(ready.submitted,ready.detailedResolved));
   meter.setAttribute("aria-label","Completed show processing");status.append(meter);
  }
  if(prep){
   status.append(el("p","","Post preparation costs, settle sealed bids and open Week 1 for booking."));
  }else if(showtime){
   const facts=el("ul","ppw-showtime-facts");
   facts.append(el("li","",`${ready.active} active promotions`),
    el("li","",`${ready.submitted} submitted shows`));
   if(ready.cleared!==null)facts.append(el("li","",`${ready.cleared} shows cleared to run`));
   if(ready.certified!==null)facts.append(el("li","",`${ready.certified} shows certified`));
   status.append(facts,el("p","",ready.phase==="OPEN"?
    "Confirmed cards still go through the shared World’s venue and talent checks.":
    "A stopped run can resume from the last completed World stage."));
  }else{
   status.append(el("p","",ready.phase==="OPEN"?
    "Check each manager’s scheduled card before advancing. With one human player and no show booked, your promotion takes an off-week. The AI World continues.":
    "Processing the shared World. A stopped run can resume without replaying completed results."));
  }
  if(ready.phase!=="OPEN")status.append(el("p","",ready.phase==="UPDATING"?
   `Show reports processed: ${ready.editorialProgress?.completed??0}/${ready.editorialProgress?.total??0}. Public news follows.`:
   `Completed shows: ${ready.detailedResolved}/${ready.submitted}`));
  else if(!showtime)status.append(el("p","","Readiness alone never advances the World."));
  const progress=ready.editorialProgress;
  if(progress?.state==="PROCESSING")status.append(el("p","","An editorial attempt is in progress."));
  if(progress?.state==="RECOVERY_AVAILABLE")status.append(el("p","","The previous attempt expired. Resume World Updating to recover."));
  if(progress?.fallbacks)status.append(el("p","",`${progress.fallbacks} show reports use certified results as fallback.`));
  if(!prep&&p.blockers.length)status.append(el("p","ppw-admin-warning",`Needs attention: ${p.blockers.join(", ").replaceAll("_"," ")}`));
  const actions=el("div","ppw-admin-actions");
  const info=el("p","ppw-admin-message","");
  info.setAttribute("role","status");
  if(lastNotice)message(info,lastNotice,lastError);
  const advance=el("button","ppw-admin-primary",prep?"Open Week 1":p.ready.phase==="UPDATING"?"Resume World Updating":"Advance Week") as HTMLButtonElement;
  advance.type="button";
  advance.onclick=async()=>{
   if(busy)return;
   if(prep&&!await confirmAction("Charge the remaining preparation payroll, resolve sealed bids and open competitive booking.",{title:"Open Week 1?",confirm:"Open Week 1"}))return;
   if(!prep&&ready.phase==="OPEN"&&!await confirmAction(`Advance from Week ${p.week}? Confirmed cards run first. A half-finished card runs with its saved matches, and the Right Hand books any show left empty.`,
    {title:"Advance the shared World?",confirm:"Advance Week"}))return;
   if(busy||!advance.isConnected)return;
   busy=true;advance.disabled=true;
   message(info,"Checking certified World stages…");
   try{
    let finished=false,waiting=false,usedFallback=false;
    // One operator press; the existing server certifies a bounded six-stage
    // batch each time. Loop over batches without adding a timer or cron.
    for(let batch=0;batch<24;batch++){
     const result=await request("/api/playtest-week","POST",ctx.csrfToken,prep?{confirm:"ADVANCE_PREPARATION",week:prep.week,expectedRevision:prep.revision}:{
      confirm:"ADVANCE_SHARED_WORLD",year:p.year,week:p.week
     }) as {status:"PUBLISHED"|"BLOCKED"|"LIMIT_REACHED";
      steps:{action:string;status:string}[];blockers:string[];
      editorial?:{state:"PROCESSING"|"RECOVERED"|"FALLBACK"|"READY";retryAfterSeconds?:number}};
     usedFallback ||= result.editorial?.state==="FALLBACK";
     if(result.status==="PUBLISHED"){
      publishedWeek=true;
      message(info,prep?"Week 1 is open. Review your bids and plan your show.":usedFallback?"Week advanced. Certified results and news are available where editorial could not finish.":
       "Week advanced. The next playable week is ready.");finished=true;break;
     }
     if(result.status==="BLOCKED"){
      waiting=result.blockers.includes("WORLD_UPDATE_IN_PROGRESS");
      if(waiting){
       const seconds=result.editorial?.retryAfterSeconds;
       message(info,seconds?
        `Editorial is in progress. If it was interrupted, recovery will be available within ${seconds} seconds.`:
        "The World update has already moved to another stage. Refresh diagnostics before resuming.");
      }else{
       const reason=result.blockers.join(", ").replaceAll("_"," ")||"A show needs attention";
       message(info,`Could not finish Week ${p.week}. ${reason}. Completed stages were saved. Press Advance Week to retry.`,true);
      }
      break;
     }
     if(result.steps.length===0){
      message(info,"No progress recorded; review diagnostics and retry.",true);
      break;
     }
     message(info,result.editorial?.state==="FALLBACK"?"Certified results kept. Continuing with the remaining editorial.":
      result.editorial?.state==="RECOVERED"?"Saved show editorial recovered. Continuing with the remaining editorial.":
      result.steps.some(step=>step.action==="PREPARE_RIGHT_HAND")?"World Updating… preparing private weekly briefings.":
      result.steps.some(step=>step.action==="PREPARE_WRESTLER_CORRESPONDENCE")?"World Updating… preparing wrestler correspondence.":
      result.steps.some(step=>["PUBLISH_WEEK","PREPARE_SHOW_ARTICLE"].includes(step.action))?"World Updating… preparing show results and public news.":`Advancing Week ${p.week}… processing World shows (batch ${batch+1}).`);
     if(batch===23)message(info,"The safe batch limit was reached; press Advance Week again to resume.",true);
    }
    lastNotice=info.textContent??"";lastError=!finished&&!waiting;
    await load(!!showtime);
   }catch(e){message(info,e instanceof Error?e.message:"Resolution failed",true);
    lastNotice=info.textContent??"";lastError=true;}
   finally{busy=false;advance.disabled=false;}
  };
  const reopen=el("button","ppw-admin-secondary","Keep booking open for 5 years") as HTMLButtonElement;
  reopen.type="button";
  reopen.onclick=async()=>{
   if(busy||!await confirmAction("Extend the World booking window for five years?",
    {title:"Extend the booking deadline?",confirm:"Extend booking"})||busy||!reopen.isConnected)return;
   busy=true;reopen.disabled=true;
   try{
    await request("/api/playtest-booking","POST",ctx.csrfToken,{
     confirm:"EXTEND_SHARED_BOOKING",year:p.year,week:p.week
    });message(info,"Booking deadline extended. All saved cards remain intact.");
    lastNotice=info.textContent??"";lastError=false;await load();
   }catch(e){message(info,e instanceof Error?e.message:"Booking could not be reopened",true);
    lastNotice=info.textContent??"";lastError=true;}
   finally{busy=false;reopen.disabled=false;}
  };
  const daily=ready.dailyLock;
  // Turning the daily lock off already leaves booking open.
  reopen.hidden=ready.phase!=="OPEN"||!!daily?.on;
  actions.append(advance);
  if(!showtime)actions.append(reopen);
  if(!showtime&&daily){
   const ukTime=(epoch:number)=>new Date(epoch*1000).toLocaleString("en-GB",{weekday:"short",day:"numeric",month:"short",
    hour:"numeric",minute:"2-digit",hour12:true,timeZone:"Europe/London"})+" UK time";
   status.append(el("p","ppw-daily-lock",!daily.on?"Daily lock is off. The World only moves when you advance it.":
    daily.opensAt?"Daily lock is on. Booking opens "+ukTime(daily.opensAt)+".":
    ready.phase==="OPEN"&&daily.closesAt*1000>Date.now()?"Daily lock is on. Booking next closes "+ukTime(daily.closesAt)+".":
    "Daily lock is on. The World is updating. If it stops, it tries again every 15 minutes until 10pm UK time."));
   const toggle=el("button","ppw-admin-secondary",daily.on?"Turn off the daily lock":"Turn on the daily lock") as HTMLButtonElement;
   toggle.type="button";
   toggle.disabled=!daily.on&&ready.phase!=="OPEN";
   toggle.onclick=async()=>{
    if(busy||!await confirmAction(daily.on?"The World will only move when you advance it, and booking stays open.":
     "Every day, booking closes at 8pm, the shows run, and the next week opens for everyone at 8:30pm UK time. Any show left empty is booked by the Right Hand.",
     {title:daily.on?"Turn off the daily lock?":"Turn on the daily lock?",confirm:daily.on?"Turn it off":"Turn it on"})||busy||!toggle.isConnected)return;
    busy=true;toggle.disabled=true;
    try{
     await request("/api/playtest-booking","POST",ctx.csrfToken,{confirm:"SET_DAILY_LOCK",enabled:!daily.on});
     lastNotice=daily.on?"Daily lock turned off. Booking stays open.":"Daily lock turned on.";lastError=false;await load();
    }catch(e){message(info,e instanceof Error?e.message:"The daily lock could not be changed.",true);
     lastNotice=info.textContent??"";lastError=true;}
    finally{busy=false;toggle.disabled=false;}
   };
   actions.append(toggle);
  }
  const refresh=el("button","ppw-admin-secondary","Refresh diagnostics") as HTMLButtonElement;
  refresh.type="button";refresh.onclick=()=>void load().catch(e=>
   message(info,e instanceof Error?e.message:"Cannot refresh World status",true));
  actions.append(refresh);
  world.append(status,actions,info);
  const stages=el("section","ct-panel");stages.append(el("h2","","World processing stages"));const phase=ready.phase;const stageData:[string,boolean,boolean][]=[["Booking clearance",ready.cleared!==null&&ready.cleared>=ready.submitted&&phase!=="OPEN",phase==="OPEN"],["Resolve submitted shows",phase!=="OPEN"&&ready.detailedResolved>=ready.submitted,phase!=="OPEN"&&ready.detailedResolved<ready.submitted],["Certify results",ready.certified!==null&&ready.certified>=ready.submitted&&phase!=="OPEN",phase!=="OPEN"&&ready.certified!==null&&ready.certified<ready.submitted],["World editorial",!!progress&&progress.completed>=progress.total,phase==="UPDATING"],["Publish the next week",false, false]];for(const [i,[label,done,current]] of stageData.entries()){const row=el("div","ct-stage");row.dataset.state=done?"done":current?"current":"pending";row.append(el("i","",done?"✓":String(i+1)),el("span","",label));stages.append(row);}world.append(stages);
  if(focusStatus)heading.focus({preventScroll:true});
  const worldNavigation=ctx.worldNavigation??showtime;
  if(worldNavigation){
   const follow=el("nav","ppw-showtime-follow-up");
   follow.setAttribute("aria-label","After World readiness");
   const destinations:[[string,()=>void],[string,()=>void]]=publishedWeek?
    [["See certified results",worldNavigation.results],["Return to Home",worldNavigation.home]]:
    [["Return to Booking Room",worldNavigation.book],["Return to Home",worldNavigation.home]];
   for(const [label,open] of destinations){
    const next=el("button","ppw-admin-secondary",label) as HTMLButtonElement;
    next.type="button";next.onclick=open;follow.append(next);
   }
   world.append(follow);
  }
  if(showtime)return;
  world.append(el("p","ppw-admin-small",
   daily?.on?"The World moves at 8pm UK time each day, or when you press Advance Week. It is never reset automatically.":
   "No automatic World advance or reset. Only your explicit Advance Week action moves the clock."));
  if(!data)return;

  kpDesk.replaceChildren(el("h2","","Kayfabe Points · Testing"),
   el("p","ppw-admin-sub","Cosmetic purchases only. One authorised test top-up, not an unlimited currency generator."));
  const wallet=data.testKp;
  if(wallet){
   kpDesk.append(el("strong","ppw-admin-status",
    "Your balance: "+wallet.balance.toLocaleString("en-GB")+" KP"));
   const grant=el("button","ppw-admin-primary","Credit 50,000 test KP") as HTMLButtonElement;
   grant.type="button";grant.disabled=wallet.granted||busy;
   if(wallet.granted)grant.textContent="Test credit already claimed";
   const result=el("p","ppw-admin-message","");
   grant.onclick=async()=>{
    if(busy||wallet.granted||!await confirmAction("Top up your account to 50,000 KP once for cosmetic testing.",
     {title:"Credit test KP?",confirm:"Credit 50,000 test KP"})||busy||!grant.isConnected)return;
    busy=true;grant.disabled=true;
    try{
     const response=await request("/api/admin","POST",ctx.csrfToken,{action:"GRANT_PLAYTEST_KP"}) as
      {balance:number;credited:number;alreadyGranted:boolean};
     lastNotice="KP test credit applied. Balance: "+response.balance.toLocaleString("en-GB")+" KP.";
     lastError=false;await load();
    }catch(e){message(result,e instanceof Error?e.message:"Test credit failed",true);}
    finally{busy=false;grant.disabled=wallet.granted;}
   };
   kpDesk.append(grant,result,
    el("p","ppw-admin-small","Once credited, you can purchase styles and collect eligible Legend cards normally. Purchases remain permanent."));
  }else kpDesk.append(el("p","ppw-admin-small","Wallet unavailable. Refresh Admin diagnostics."));

  legendTrial.replaceChildren(el("h2","","Legend Reveal Playtest"),
   el("p","ppw-admin-sub","THE UNDERTAKER · IMMORTAL · one-time test"));
  const trialInfo=el("p","ppw-admin-status",
   data.pilot?.status==="CONSUMED"?
    `Released at Year ${data.pilot.consumedYear}, Week ${data.pilot.consumedWeek}. Visit Industry → Legends Vault to watch or replay the full reveal.`:
   data.pilot?.status==="ARMED"?
    `Armed for your ${data.pilot.promotionId} promotion since Year ${data.pilot.armedYear}, Week ${data.pilot.armedWeek}. He unlocks after your next completed regular weekly show is certified when you Advance Week.`:
    "Arm once to release the Undertaker after your next successfully completed weekly show. Off-weeks, drafts and AI-run shows do not count.");
  legendTrial.append(trialInfo);
  if(data.pilot?.status==="CONSUMED"){
   const watch=el("button","ppw-admin-primary","Watch the Undertaker reveal") as HTMLButtonElement;
   watch.type="button";
   watch.onclick=()=>{window.location.hash="#/industry/legends";};
   legendTrial.append(watch);
  }
  const trialFeedback=el("p","ppw-admin-message","");
  if(data.pilot?.status!=="CONSUMED"){
   const isArmed=data.pilot?.status==="ARMED";
   const change=el("button",isArmed?"ppw-admin-secondary":"ppw-admin-primary",
    isArmed?"Cancel armed reveal test":"Arm Undertaker for next completed show") as HTMLButtonElement;
   change.type="button";change.disabled=ready.phase!=="OPEN"||busy;
   change.onclick=async()=>{
    if(busy||!await confirmAction(isArmed?
     "Cancel the armed Undertaker reveal test.":
     "Your next certified weekly show will release the Undertaker into the shared free-agent market.",
     {title:isArmed?"Cancel the reveal test?":"Arm the reveal test?",confirm:isArmed?"Cancel reveal":"Arm reveal"})||busy||!change.isConnected)return;
    busy=true;change.disabled=true;
    try{
     await request("/api/admin","POST",ctx.csrfToken,{
      action:isArmed?"CANCEL_LEGEND_PILOT":"ARM_LEGEND_PILOT"});
     lastNotice=isArmed?"Legend test cancelled.":"Undertaker reveal test armed.";
     lastError=false;await load();
    }catch(e){message(trialFeedback,e instanceof Error?e.message:"Legend test unavailable",true);}
    finally{busy=false;change.disabled=ready.phase!=="OPEN";}
   };
   legendTrial.append(change);
  }
  legendTrial.append(trialFeedback,
   el("p","ppw-admin-small",
    "Only the operator can arm this fixture. The normal Immortal milestone, multiplayer market, KP card price and one World Lock remain unchanged."));
  const config={...data.settings};
  studio.replaceChildren(el("h2","","Ringside AI Studio"),
   el("p","ppw-admin-sub","These preferences govern future AI reports. Previously published Ringside reports stay unchanged."));
  const usage=data.aiUsage;
  studio.append(el("p","ppw-admin-small",usage?
   "Groq today · "+usage.call_count+"/40 calls · "+usage.reserved_tokens+
   "/160,000 reserved tokens · "+
   (Number(usage.reported_input_tokens)+Number(usage.reported_output_tokens))
    .toLocaleString("en-GB")+" reported tokens · "+usage.failed_calls+" failures":
   "Groq today · no requests recorded. Shared daily limit: 40 calls / 160,000 estimated tokens."));
  const gemini=data.geminiAllowance;
  studio.append(el("p","ppw-admin-small",gemini?
   "Gemini this month · $"+((Number(gemini.usage?.spent_microusd??0)+Number(gemini.usage?.reserved_microusd??0))/1e6).toFixed(2)+
   " / $"+(gemini.capMicrousd/1e6).toFixed(2)+" conservative PPW allowance · "+(gemini.usage?.call_count??0)+
   " requests · "+(gemini.usage?.failed_calls??0)+" failures · "+(gemini.usage?.uncertain_calls??0)+
   " unknown-usage calls. Not a Google billing balance.":"Gemini editorial is off; no requests will be made."));
  const form=document.createElement("form");form.className="ppw-admin-form";
  const model=selectControl([["openai/gpt-oss-120b","GPT-OSS 120B · more capable"],["openai/gpt-oss-20b","GPT-OSS 20B · faster"]],config.model);
  const voice=selectControl([["MARTY","Marty Vale · veteran columnist"],["SPORTS","Traditional sports journalism"],["SATIRE","Sharper wrestling satire"]],config.voice);
  const detail=selectControl([["SHORT","Short recaps"],["BALANCED","Balanced · 1–2 paragraphs"],["LONG","Detailed match reports"]],config.detail);
  const reasoning=selectControl([["low","Low"],["medium","Medium"],["high","High"]],config.reasoning);
  const temperature=document.createElement("input");temperature.type="range";temperature.min="0.2";temperature.max="1.5";temperature.step="0.05";temperature.value=String(config.creativity);
  const tempLabel=el("strong","",temperature.value);temperature.oninput=()=>{tempLabel.textContent=temperature.value;};
  const temperWrap=el("div","ppw-admin-temperature");temperWrap.append(temperature,tempLabel);
  const guidance=document.createElement("textarea");guidance.className="ppw-admin-input";
  guidance.rows=3;guidance.maxLength=900;guidance.value=config.additionalGuidance;
  guidance.placeholder="Optional additional writing direction. Official match facts stay locked.";
  form.append(inputField("AI model",model),inputField("Columnist style",voice),
   inputField("Review length",detail),inputField("Reasoning effort",reasoning),
   inputField("Creative variety",temperWrap),inputField("Extra editorial direction",guidance));
  const aiStatus=el("p","ppw-admin-message","");
  if(!data.groqConfigured)message(aiStatus,"Groq API key is not configured; previews will be unavailable.",true);
  const latest=selectControl(data.shows.map(x=>[x.show_id,
   `Y${x.year} W${x.week} · ${x.show_name??"Weekly show"} · ${x.editorial_state==="READY"?"AI published":x.editorial_state==="FAILED"?"AI failed":"No AI article"}`] as [string,string]),
   data.shows[0]?.show_id??"");
  if(!data.shows.length){latest.disabled=true;latest.append(option("No completed player show yet",""));}
  const selectedSettings=()=>({
   model:model.value,voice:voice.value,detail:detail.value,
   creativity:Number(temperature.value),reasoning:reasoning.value,
   additionalGuidance:guidance.value
  });
  const save=el("button","ppw-admin-primary","Save Ringside preferences") as HTMLButtonElement;
  save.type="submit";
  form.onsubmit=async event=>{
   event.preventDefault();if(busy)return;
   busy=true;save.disabled=true;
   try{
    const response=await request("/api/admin","POST",ctx.csrfToken,{
     action:"SAVE_RINGSIDE",expectedVersion:config.version,settings:selectedSettings()
    }) as {settings:RingsideSettings};
    config.version=response.settings.version;
    message(aiStatus,"Saved for future Ringside reports. Older published reviews remain intact.");
   }catch(e){message(aiStatus,e instanceof Error?e.message:"Could not save Ringside preferences",true);}
   finally{busy=false;save.disabled=false;}
  };
  form.append(save);
  const provider=selectControl([
   ["GROQ","Groq · free comparison"],
   ...(data.openAiPreviewEnabled?[
    ["OPENAI","Terra · paid, up to "+TERRA_DAILY_PREVIEW_ATTEMPTS+" previews/day"] as [string,string]
   ]:[])
  ],"GROQ");
  const paidNotice=el("p","ppw-admin-small",data.openAiPreviewEnabled?
   "Terra is the default live Ringside writer. Private comparisons never publish results. "+
   TERRA_DAILY_PREVIEW_ATTEMPTS+" shared paid attempts/day, one paid request each, with "+
   TERRA_PREVIEW_TIMEOUT_MS/1000+" seconds to write a complete show. "+
   "Live reports and private previews share the daily token and £3 monthly PPW cap. Reserve Groq for live short-form writing.":
   "Paid Terra testing is off: set OPENAI_API_KEY and PPW_ALLOW_PAID_AI_PREVIEW=YES "+
   "in Vercel to activate private comparisons. Never enter a provider key in the game.");
  const previewBtn=el("button","ppw-admin-secondary","Preview this style") as HTMLButtonElement;
  previewBtn.type="button";
  const previewDisabled=()=>!data.shows.length||
   (provider.value==="GROQ"&&!data.groqConfigured);
  previewBtn.disabled=previewDisabled();
  provider.onchange=()=>{previewBtn.disabled=busy||previewDisabled();};
  const preview=el("article","ppw-admin-preview");preview.hidden=true;
  previewBtn.onclick=async()=>{
   if(busy)return;
   if(editorialPreviewInFlight){
    message(aiStatus,"A private editorial preview is already running. Do not start another paid request.",true);
    return;
   }
   busy=true;editorialPreviewInFlight=true;
   previewBtn.disabled=true;provider.disabled=true;latest.disabled=true;
   preview.hidden=true;
   const stopWait=beginEditorialPreviewWait(aiStatus,provider.value);
   try{
    const out=await request("/api/admin-preview","POST",ctx.csrfToken,{
     showId:latest.value,settings:selectedSettings(),previewProvider:provider.value
    }) as {review:Recap;trace?:GenerationTrace;labRunId?:string;metrics?:{
     durationMs:number;providerCalls:number;inputTokens:number|null;
     outputTokens:number|null}};
    preview.hidden=false;preview.replaceChildren(el("span","ppw-eyebrow","UNPUBLISHED SAMPLE"),
     el("h3","",out.review.showHeadline),el("p","",out.review.opening));
    for(const slot of out.review.slots)
     preview.append(el("h4","",slot.headline),el("p","",slot.recap));
    preview.append(el("p","",out.review.closing));
    if(out.trace)renderGenerationTrace(preview,out.trace,out.review);
    message(aiStatus,"Preview saved to your AI Lab. "+
     (out.metrics?out.metrics.providerCalls+" model request(s) · "+
      out.metrics.durationMs+"ms · "+
      (out.metrics.inputTokens===null?"Tokens not reported":
       (out.metrics.inputTokens+(out.metrics.outputTokens??0)).toLocaleString("en-GB")+" tokens")+". ":
      "")+"No World results were changed.");
    labData=null;void loadLab();
   }catch(e){
    message(aiStatus,e instanceof Error?e.message:"Preview unavailable",true);
    // Refresh failed attempts and the reserved allowance once, just as on
    // success; no polling or repeated reads during a slow paid request.
    labData=null;void loadLab();
   }
   finally{
    stopWait();busy=false;editorialPreviewInFlight=false;
    provider.disabled=false;latest.disabled=false;
    previewBtn.disabled=previewDisabled();
   }
  };
  const inspectBtn=el("button","ppw-admin-secondary","Inspect Groq prompt · no tokens") as HTMLButtonElement;
  inspectBtn.type="button";inspectBtn.disabled=!data.shows.length;
  const inspector=el("section","ppw-admin-preview");inspector.hidden=true;
  inspectBtn.onclick=async()=>{
   inspectBtn.disabled=true;
   try{
    const out=await request("/api/admin-preview","POST",ctx.csrfToken,{
     action:"INSPECT_PROMPT",showId:latest.value,settings:selectedSettings()
    }) as {inspection:PromptInspection};
    renderPromptInspection(inspector,out.inspection);inspector.hidden=false;
   }catch(e){inspector.hidden=false;message(inspector,
    e instanceof Error?e.message:"Could not inspect this show",true);}
   finally{inspectBtn.disabled=!data.shows.length;}
  };
  const diagnostic=el("section","ppw-admin-preview");
  const renderLiveDiagnostic=()=>{
   const entry=data.shows.find(x=>x.show_id===latest.value);
   diagnostic.replaceChildren(el("h4","","Live editorial history"));
   if(!entry){diagnostic.hidden=true;return;}
   diagnostic.hidden=false;
   const attempts=entry.editorial_diagnostics??[];
   if(!attempts.length){
    diagnostic.append(el("p","ppw-admin-small",entry.editorial_state==="FAILED"?
     "The AI report failed. No failure reason was retained for this older attempt.":
     entry.editorial_state==="READY"?"AI report published before detailed diagnostics were available.":
     entry.editorial_state==="PENDING"?"Report pending; no settled attempt recorded.":
     entry.editorial_job_state==="FALLBACK"?"The certified fallback was published without a recorded AI attempt. The cause is unknown.":"No editorial attempt recorded."));
    return;
   }
   for(const attempt of [...attempts].reverse()){
    const cost=attempt.model==="gpt-6.1-terra"?
     estimateTerraStandardUsd(attempt.inputTokens,attempt.outputTokens):attempt.model===GEMINI_EDITORIAL_MODEL?
     estimateGeminiStandardUsd(attempt.inputTokens,attempt.outputTokens):null;
    diagnostic.append(el("strong","",(attempt.reason==="INTERRUPTED"?"Claimed model: ":"")+attempt.model+" · "+liveEditorialLabel(attempt)),
     el("p","ppw-admin-small",(attempt.providerCalls===null?"Provider requests unknown":attempt.providerCalls+" provider request(s)")+" · "+
      (attempt.elapsedMs===null?"Elapsed time unknown":(attempt.elapsedMs/1000).toFixed(1)+"s")+" · "+
      (attempt.inputTokens===null||attempt.outputTokens===null?"Usage unknown":
       (attempt.inputTokens+attempt.outputTokens).toLocaleString("en-GB")+" tokens")+
      (cost===null?"":" · estimated $"+cost.toFixed(4)+" (not invoice)")+
      (attempt.complete===undefined?"":attempt.complete?" · Provider completed":" · Provider output incomplete")));
    for(const label of liveEditorialFieldLabels(attempt))diagnostic.append(el("p","ppw-admin-small",label));
   }
  };
  latest.addEventListener("change",renderLiveDiagnostic);renderLiveDiagnostic();
  const recover=el("button","ppw-admin-secondary","Retry failed AI report") as HTMLButtonElement;
  recover.type="button";
  const toggleRetry=()=>{
   const entry=data.shows.find(x=>x.show_id===latest.value);
   recover.hidden=!(entry?.editorial_retryable??
    (entry?.editorial_state==="FAILED"&&entry.editorial_attempts===2));
  };
  latest.addEventListener("change",toggleRetry);
  toggleRetry();
  recover.onclick=async()=>{
   if(busy||!await confirmAction("Use this show’s Admin retry to request a new Ringside article?",
    {title:"Retry the Ringside report?",confirm:"Request retry"})||busy||!recover.isConnected)return;
   busy=true;recover.disabled=true;
   try{
    const result=await request("/api/admin-preview","POST",ctx.csrfToken,{
     action:"RETRY_FAILED_RINGSIDE",showId:latest.value}) as {status:"ready"|"pending"|"unavailable"};
    const copy={ready:"The approved article is available in Results.",
     pending:"Ringside is already preparing the article.",
     unavailable:"This attempt returned no article. The certified report is available in Results."};
    message(aiStatus,copy[result.status]);
    recover.hidden=true;
   }catch(e){message(aiStatus,e instanceof Error?e.message:"Could not re-arm the article",true);}
   finally{busy=false;recover.disabled=false;}
  };
  studio.append(form,el("p","ppw-admin-small",
   "A saved review keeps its original text. New settings cannot change winners, title changes, injuries or scripted angles."),
   inputField("Try against a completed show",latest),diagnostic,
   inputField("Preview provider",provider),paidNotice,
   inspectBtn,inspector,previewBtn,recover,aiStatus,preview);
 }
 if(ctx.benchmarkOnly){await loadLab();return;}
 try{await load();}catch(e){
  const error=el("p","ppw-admin-error",e instanceof Error?e.message:"Admin is unavailable");
  root.append(error);
 }
}
