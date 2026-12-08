import test from "node:test";
import assert from "node:assert/strict";
import {GEMINI_EDITORIAL_MODEL,geminiEditorialConfig,buildGeminiEditorialRequest,geminiUsage,geminiEditorialEnvelope,
 reserveGeminiMicrousd,estimateGeminiStandardUsd,canStartGeminiResultsFallback} from "../src/domain/gemini-editorial-policy.js";
import {requestGeminiEditorial} from "../src/db/gemini-editorial.js";
const config={key:"fixture",monthlyCapMicrousd:8_000_000};
const body={messages:[{role:"system",content:"Only supplied facts."},{role:"user",content:"Fixture."}],max_completion_tokens:900,response_format:{type:"json_object"}};
const env={GEMINI_API_KEY:"fixture",PPW_ALLOW_GEMINI_EDITORIAL:"YES",PPW_GEMINI_PAID_PROJECT_CONFIRMED:"YES",
 PPW_GEMINI_MONTHLY_CAP_USD:"8",PPW_GEMINI_RESULTS_FALLBACK:"YES",PPW_MAIN_WORLD_APPROVED:"YES",
 PPW_MAIN_WORLD_ID:"world",VERCEL_ENV:"production",VERCEL_GIT_COMMIT_REF:"main"};
test("Gemini requires explicit paid project and feature approval on the main World",()=>{
 assert.deepEqual(geminiEditorialConfig(env,"world","RESULTS_FALLBACK"),config);
 assert.equal(geminiEditorialConfig(env,"world","STAFF_CONSULTATION"),undefined);
 for(const override of [{PPW_GEMINI_MONTHLY_CAP_USD:"9"},{PPW_GEMINI_MONTHLY_CAP_USD:""},{PPW_GEMINI_PAID_PROJECT_CONFIRMED:"NO"},
  {PPW_ALLOW_GEMINI_EDITORIAL:"NO"},{VERCEL_GIT_COMMIT_REF:"preview"},{PPW_AI_BENCHMARK_PREVIEW:"YES"},{GEMINI_API_KEY:""}])
  assert.equal(geminiEditorialConfig({...env,...override},"world","RESULTS_FALLBACK"),undefined);
 assert.equal(geminiEditorialConfig(env,"other","RESULTS_FALLBACK"),undefined);
 assert.equal(canStartGeminiResultsFallback(100000),true);
 assert.equal(canStartGeminiResultsFallback(150000),false);
});
test("native bounded JSON request strips foreign provider options and counts thinking",()=>{
 const request=buildGeminiEditorialRequest({...body,tools:[{}],temperature:1,store:true});
 assert.equal(request.generationConfig.maxOutputTokens,900);
 assert.equal(request.generationConfig.responseMimeType,"application/json");
 assert.equal(request.generationConfig.thinkingConfig.thinkingLevel,"MINIMAL");
 assert.equal(Object.hasOwn(request,"tools"),false);
 const schema={type:"object",properties:{answer:{type:"string"}},required:["answer"]};
 assert.deepEqual(buildGeminiEditorialRequest({...body,response_format:{type:"json_schema",json_schema:{schema}}}).generationConfig.responseJsonSchema,schema);
 const usage={usageMetadata:{promptTokenCount:1000,candidatesTokenCount:200,thoughtsTokenCount:300,totalTokenCount:1500}};
 assert.deepEqual(geminiUsage(usage),{inputTokens:1000,outputTokens:500});
 assert.equal(geminiUsage({usageMetadata:{promptTokenCount:100,candidatesTokenCount:20}}),null);
 assert.equal(estimateGeminiStandardUsd(1000,500),.00155);
 assert.ok(reserveGeminiMicrousd(JSON.stringify(request),900)>4500);
 assert.throws(()=>buildGeminiEditorialRequest({...body,max_completion_tokens:9000}),/Invalid bounded/);
 const envelope=geminiEditorialEnvelope({...usage,candidates:[{finishReason:"STOP",content:{parts:[{thought:true,text:"private thought"},{text:"{}"}]}}]});
 assert.equal(envelope.choices[0]?.message.content,"{}");
 assert.equal(envelope.usage?.completion_tokens,500);
 assert.deepEqual(geminiEditorialEnvelope({candidates:[{finishReason:"SAFETY",content:{parts:[{text:"blocked"}]}}]}).choices,[]);
});
test("budget refusal never dispatches; reported and ambiguous requests settle conservatively",async()=>{
 const writes:{sql:string;params:unknown[]}[]=[];
 let allow=false,calls=0;
 const pool={connect:async()=>({release(){},async query(sql:string,params:unknown[]){writes.push({sql,params});
  if(sql.includes("INSERT INTO ppw_gemini_monthly_usage"))return allow?[{month:"2026-12-01"}]:[];
  return [];
 }})} as never;
 const call=()=>requestGeminiEditorial({config,body,pool,signal:new AbortController().signal,transport:async(url,init)=>{
  calls++;assert.ok(String(url).endsWith(GEMINI_EDITORIAL_MODEL+":generateContent"));
  assert.equal((init?.headers as Record<string,string>)["x-goog-api-key"],"fixture");
  assert.doesNotMatch(String(url),/fixture/);
  return new Response(JSON.stringify({usageMetadata:{promptTokenCount:100,candidatesTokenCount:20,thoughtsTokenCount:10,totalTokenCount:130},
   candidates:[{finishReason:"STOP",content:{parts:[{text:"{}"}]}}]}));
 }});
 assert.equal((await call()).status,429);assert.equal(calls,0);
 allow=true;const response=await call();assert.equal(response.status,200);assert.equal(calls,1);
 assert.equal((await response.json()).choices[0].message.content,"{}");
 const settled=writes.find(x=>x.sql.includes("UPDATE ppw_gemini_monthly_usage"))!;
 assert.equal(settled.params[2],210);
 await assert.rejects(requestGeminiEditorial({config,body,pool,signal:new AbortController().signal,transport:async()=>{throw Error("transport");}}));
 const last=writes.at(-1)!;assert.equal(last.params[2],last.params[1]);assert.equal(last.params[8],1);
});

test("private staff backup requires separate explicit consent in the same eligible World",async()=>{
 const {geminiStaffGroqBackupKey}=await import("../src/domain/gemini-editorial-policy.js");
 const staffEnv={...env,PPW_GEMINI_STAFF_CONSULTATION:"YES",GROQ_API_KEY:"backup"};
 assert.equal(geminiStaffGroqBackupKey(staffEnv,"world"),undefined);
 const allowed={...staffEnv,PPW_GEMINI_STAFF_GROQ_BACKUP:"YES"};
 assert.equal(geminiStaffGroqBackupKey(allowed,"world"),"backup");
 assert.equal(geminiStaffGroqBackupKey(allowed,"rival"),undefined);
 assert.equal(geminiStaffGroqBackupKey({...allowed,VERCEL_ENV:"preview"},"world"),undefined);
});

test("no Gemini API key means neither live feature nor private backup can be enabled, even with flags",async()=>{
 const {geminiStaffGroqBackupKey}=await import("../src/domain/gemini-editorial-policy.js");
 const {GEMINI_API_KEY:unused,...noKey}=env;
 const settings={...noKey,PPW_GEMINI_STAFF_CONSULTATION:"YES",PPW_GEMINI_STAFF_GROQ_BACKUP:"YES",GROQ_API_KEY:"fixture"};
 assert.equal(geminiEditorialConfig(settings,"world","RESULTS_FALLBACK"),undefined);
 assert.equal(geminiEditorialConfig(settings,"world","STAFF_CONSULTATION"),undefined);
 assert.equal(geminiStaffGroqBackupKey(settings,"world"),undefined);
});
