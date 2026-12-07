/** Isolated real-provider integration smoke test for all six MPR5B intelligence surfaces.
 *
 * Uses 100% synthetic game data, actual application prompts and production-equivalent
 * validators. NEVER touches Neon, production keys, live players or World Lock.
 *
 * Strictly fail-closed: refuses to dispatch unless invoked with BOTH:
 *   --execute-live
 *   PPW_MPR5B_SYNTHETIC_LIVE_TEST_AUTHORIZED=YES
 * and isolated test keys:
 *   PPW_TEST_OPENAI_INCENTIVE_KEY  (OpenAI test project key with incentive tier)
 *   PPW_TEST_GEMINI_API_KEY        (Gemini test project key with Hydrogen access)
 *
 * Dry-run (default, zero network requests, zero spend):
 *   npx tsx scripts/mpr5b-real-provider-smoke.ts
 *
 * Owner-authorised live run (synthetic data only):
 *   PPW_MPR5B_SYNTHETIC_LIVE_TEST_AUTHORIZED=YES \
 *   PPW_TEST_OPENAI_INCENTIVE_KEY="..." \
 *   PPW_TEST_GEMINI_API_KEY="..." \
 *   npx tsx scripts/mpr5b-real-provider-smoke.ts --execute-live
 */
import {
 syntheticComplexDialogueSurface,
 syntheticPublicMediaSurfaces,
 syntheticResultsSurface,
 syntheticRoutineDialogueSurface,
 syntheticStaffSurface
} from "./mpr5b-synthetic-fixtures.js";
import {OPENAI_EDITORIAL_URL} from "../src/db/openai-incentive-editorial.js";
import {
 estimateGeminiStandardUsd,
 GEMINI_DIALOGUE_MODEL,
 geminiEditorialEnvelope,
 geminiUsage
} from "../src/domain/gemini-editorial-policy.js";

const executeLive=process.argv.includes("--execute-live");
const authorised=process.env.PPW_MPR5B_SYNTHETIC_LIVE_TEST_AUTHORIZED==="YES";

if(process.env.VERCEL_ENV==="production"){
 console.error("Refusing to run isolated synthetic smoke test in VERCEL_ENV=production.");
 process.exit(2);
}

const surfaces={
 results:syntheticResultsSurface(),
 routineDialogue:syntheticRoutineDialogueSurface(),
 complexDialogue:syntheticComplexDialogueSurface(),
 staff:syntheticStaffSurface(),
 publicMedia:syntheticPublicMediaSurfaces()
};

if(!executeLive){
 console.log(JSON.stringify({
  mode:"DRY_RUN_NO_NETWORK_REQUESTS",
  surfaces:[
   {name:"1. Results",provider:"OpenAI Incentive",model:surfaces.results.route.model,effort:surfaces.results.route.effort,group:surfaces.results.route.group,requestBytes:Buffer.byteLength(JSON.stringify(surfaces.results.requestBody))},
   {name:"2. Routine Wrestler Correspondence",provider:"Gemini",model:surfaces.routineDialogue.model,effort:surfaces.routineDialogue.effort,items:surfaces.routineDialogue.items.length,requestBytes:Buffer.byteLength(JSON.stringify(surfaces.routineDialogue.requestBody))},
   {name:"3. Complex Wrestler Correspondence",provider:"OpenAI Incentive",model:surfaces.complexDialogue.route.model,effort:surfaces.complexDialogue.route.effort,group:surfaces.complexDialogue.route.group,items:surfaces.complexDialogue.items.length,requestBytes:Buffer.byteLength(JSON.stringify(surfaces.complexDialogue.requestBody))},
   {name:"4. Staff Meetings",provider:"OpenAI Incentive",model:surfaces.staff.route.model,effort:surfaces.staff.route.effort,group:surfaces.staff.route.group,anchors:surfaces.staff.anchors.length,requestBytes:Buffer.byteLength(JSON.stringify(surfaces.staff.requestBody))},
   {name:"5-6. Wire, Dirt Sheets & Hot Tag",provider:"OpenAI Incentive",model:surfaces.publicMedia.route.model,effort:surfaces.publicMedia.route.effort,group:surfaces.publicMedia.route.group,stories:surfaces.publicMedia.anchors.length,requestBytes:Buffer.byteLength(JSON.stringify(surfaces.publicMedia.requestBody))}
  ],
  instructions:"Pass --execute-live with PPW_MPR5B_SYNTHETIC_LIVE_TEST_AUTHORIZED=YES and isolated PPW_TEST_OPENAI_INCENTIVE_KEY / PPW_TEST_GEMINI_API_KEY only after explicit owner authorisation."
 },null,2));
 process.exit(0);
}

if(!authorised){
 console.error("Blocked: set PPW_MPR5B_SYNTHETIC_LIVE_TEST_AUTHORIZED=YES with explicit owner authorisation before running --execute-live.");
 process.exit(2);
}

const openAiKey=process.env.PPW_TEST_OPENAI_INCENTIVE_KEY?.trim();
const geminiKey=process.env.PPW_TEST_GEMINI_API_KEY?.trim();
if(!openAiKey&&!geminiKey){
 console.error("Blocked: provide PPW_TEST_OPENAI_INCENTIVE_KEY and/or PPW_TEST_GEMINI_API_KEY.");
 process.exit(2);
}
if(openAiKey&&openAiKey===process.env.OPENAI_API_KEY?.trim()){
 console.error("Blocked: PPW_TEST_OPENAI_INCENTIVE_KEY must be an isolated test project key distinct from OPENAI_API_KEY.");
 process.exit(2);
}

if(geminiKey&&geminiKey===process.env.GEMINI_API_KEY?.trim()){
 console.error("Blocked: PPW_TEST_GEMINI_API_KEY must be distinct from GEMINI_API_KEY.");
 process.exit(2);
}

async function callOpenAi(label:string,body:unknown,timeoutMs:number){
 if(!openAiKey)return {label,skipped:"PPW_TEST_OPENAI_INCENTIVE_KEY not provided"};
 const started=Date.now();
 try{
 const res=await fetch(OPENAI_EDITORIAL_URL,{
  method:"POST",redirect:"error",signal:AbortSignal.timeout(timeoutMs),
  headers:{authorization:"Bearer "+openAiKey,"content-type":"application/json"},
  body:JSON.stringify(body)
 });
 const elapsedMs=Date.now()-started;
 const text=await res.text();
 let json:Record<string,unknown>|null=null;
 try{json=JSON.parse(text) as Record<string,unknown>;}catch{/* malformed */}
 const choices=Array.isArray(json?.choices)?json.choices as Array<{finish_reason?:string;message?:{content?:string}}>:null;
 const content=choices?.length===1&&choices[0]?.finish_reason==="stop"&&typeof choices[0]?.message?.content==="string"
  ?choices[0].message.content:null;
 return {
  label,status:res.status,elapsedMs,
  model:json?.model??null,
  serviceTier:json?.service_tier??null,
  usage:json?.usage??null,
  finishReason:choices?.[0]?.finish_reason??null,
  choiceCount:choices?.length??0,
  content:res.ok?content:null
 };
 }catch(error){return {label,status:null,elapsedMs:Date.now()-started,content:null,error:error instanceof Error?error.name:"TransportError"};}
}

async function callGemini(label:string,body:unknown,timeoutMs:number){
 if(!geminiKey)return {label,skipped:"PPW_TEST_GEMINI_API_KEY not provided"};
 const started=Date.now();
 const url=`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_DIALOGUE_MODEL}:generateContent`;
 try{
 const res=await fetch(url,{
  method:"POST",redirect:"error",signal:AbortSignal.timeout(timeoutMs),
  headers:{"x-goog-api-key":geminiKey,"content-type":"application/json"},
  body:JSON.stringify(body)
 });
 const elapsedMs=Date.now()-started;
 const text=await res.text();
 let raw:unknown=null;
 try{raw=JSON.parse(text);}catch{/* malformed */}
 const usage=geminiUsage(raw);
 const envelope=geminiEditorialEnvelope(raw);
 const content=envelope.choices.length===1&&envelope.choices[0]?.finish_reason==="stop"?envelope.choices[0].message.content:null;
 return {
  label,status:res.status,elapsedMs,
  model:GEMINI_DIALOGUE_MODEL,
  usageMetadata:(raw as {usageMetadata?:unknown}|null)?.usageMetadata??null,
  conservativeUsage:usage,
  estimatedStandardUsd:usage?estimateGeminiStandardUsd(usage.inputTokens,usage.outputTokens,GEMINI_DIALOGUE_MODEL):null,
  content:res.ok?content:null
 };
 }catch(error){return {label,status:null,elapsedMs:Date.now()-started,content:null,error:error instanceof Error?error.name:"TransportError"};}
}

async function main(){
 const report:Record<string,unknown>={executedAt:new Date().toISOString(),syntheticDataOnly:true};

 // 1. Results — GPT-6.1 Sol, Medium
 const r1=await callOpenAi("Results (Sol Medium)",surfaces.results.requestBody,150_000);
 let r1Valid:unknown=null;
 if("content" in r1&&r1.content){
  try{
   const checked=surfaces.results.validate(r1.content);
   const copy=checked.review?("slots" in checked.review?checked.review:checked.review.review):null;
   r1Valid={accepted:Boolean(copy),headline:copy?.showHeadline??null,slots:copy?.slots.length??0,validatedCopy:copy,diagnostics:checked.diagnostics};
  }catch(e){r1Valid={accepted:false,error:e instanceof Error?e.message:String(e)};}
 }
 report.results={...r1,validation:r1Valid};

 // 2. Routine Wrestler Correspondence — Gemini 4 Hydrogen, Low
 const r2=await callGemini("Routine Dialogue (Hydrogen Low)",surfaces.routineDialogue.requestBody,45_000);
 let r2Valid:unknown=null;
 if("content" in r2&&r2.content){
  try{r2Valid=surfaces.routineDialogue.validate(JSON.parse(r2.content));}
  catch(e){r2Valid={error:e instanceof Error?e.message:String(e)};}
 }
 report.routineDialogue={...r2,validation:r2Valid};

 // 3. Complex Wrestler Correspondence — GPT-6.1 Sol, Low
 const r3=await callOpenAi("Complex Dialogue (Sol Low)",surfaces.complexDialogue.requestBody,60_000);
 let r3Valid:unknown=null;
 if("content" in r3&&r3.content){
  try{r3Valid=surfaces.complexDialogue.validate(JSON.parse(r3.content));}
  catch(e){r3Valid={error:e instanceof Error?e.message:String(e)};}
 }
 report.complexDialogue={...r3,validation:r3Valid};

 // 4. Staff Meetings — GPT-6.1 Sol, Medium
 const r4=await callOpenAi("Staff Meetings (Sol Medium)",surfaces.staff.requestBody,50_000);
 let r4Valid:unknown=null;
 if("content" in r4&&r4.content){
  try{
   const items=surfaces.staff.validate(JSON.parse(r4.content));
   r4Valid={acceptedCount:items.length,expectedCount:surfaces.staff.anchors.length,items};
  }catch(e){r4Valid={error:e instanceof Error?e.message:String(e)};}
 }
 report.staff={...r4,validation:r4Valid};

 // 5 & 6. Wire, Dirt Sheets & Hot Tag — GPT-5.6 Terra, Low
 const r5=await callOpenAi("Wire, Dirt & Hot Tag (Terra 5.6 Low)",surfaces.publicMedia.requestBody,65_000);
 let r5Valid:unknown=null;
 if("content" in r5&&r5.content){
  try{
   const checked=surfaces.publicMedia.validate(JSON.parse(r5.content));
   r5Valid={
    acceptedStories:Object.keys(checked.copy).length,
    issues:checked.issues,fields:checked.fields,
    copy:checked.copy,
    hotTagPostCounts:checked.hotTagThreads.map(t=>({storyId:t.storyId,desk:t.desk,posts:t.posts.length}))
   };
  }catch(e){r5Valid={error:e instanceof Error?e.message:String(e)};}
 }
 report.publicMedia={...r5,validation:r5Valid};

 console.log(JSON.stringify(report,null,2));
}

main().catch(error=>{console.error(error);process.exit(1);});
