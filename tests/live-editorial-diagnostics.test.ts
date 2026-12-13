import test from "node:test";
import assert from "node:assert/strict";
import {trackLiveEditorial,readLiveEditorialDiagnostics,liveEditorialLabel,liveEditorialFieldLabels} from "../src/domain/live-editorial-diagnostics.js";
test("synthetic budget denial is not a provider call or unknown spend",()=>{
 const t=trackLiveEditorial("gpt-6.1-terra",async()=>{throw Error("must not call");},()=>10);
 t.observeResponse(new Response(null,{status:429,headers:{"x-ppw-budget-exhausted":"true"}}));
 assert.deepEqual(t.finish("FAILED","PROVIDER_LIMIT"),{model:"gpt-6.1-terra",outcome:"FAILED",reason:"APP_BUDGET",elapsedMs:0,providerCalls:0,inputTokens:0,outputTokens:0});
});
test("Terra rejected credentials, credit limits and factual validation remain distinct",async()=>{
 for(const [kind,expected] of [["AUTH","AUTH"],["CREDITS","CREDITS"],["RATE_LIMIT","RATE_LIMIT"],["private key echo","PROVIDER_LIMIT"]] as const){
  const response=new Response(null,{status:429,headers:{"x-ppw-openai-error-kind":kind}});
  const t=trackLiveEditorial("gpt-6.1-terra",async()=>response);
  t.observeResponse(await t.transport("https://example.invalid"));
  const d=t.finish("FAILED","PROVIDER_LIMIT");
  assert.equal(d.reason,expected);assert.equal(d.providerCalls,1);assert.equal(d.inputTokens,null);
  assert.doesNotMatch(JSON.stringify(d),/private key echo/);
 }
 const t=trackLiveEditorial("gpt-6.1-terra",async()=>new Response("{}"));
 t.observeResponse(await t.transport("https://example.invalid"));
 t.observeUsage({inputTokens:100,outputTokens:50});
 assert.equal(t.finish("FAILED","FACT_VALIDATION").reason,"FACT_VALIDATION");
 assert.equal(t.finish("FAILED","FACT_VALIDATION").outputTokens,50);
 t.markRecovered();assert.equal(t.finish("ACCEPTED").outcome,"RECOVERED");
});
test("transport uncertainty, deadline and two-dispatch usage",async()=>{
 const t=trackLiveEditorial("gpt-6.1-terra",async()=>{throw Error("secret response");});
 await assert.rejects(t.transport("https://example.invalid"));
 assert.equal(t.finish("FAILED").reason,"TRANSPORT");
 assert.equal(t.finish("FAILED","TIMEOUT").reason,"TIMEOUT");
 assert.equal(t.finish("FAILED").inputTokens,null);
 const g=trackLiveEditorial("openai/gpt-oss-20b",async()=>new Response("{}"));
 await g.transport("https://example.invalid");g.observeUsage({inputTokens:10,outputTokens:20});
 await g.transport("https://example.invalid");g.observeUsage({inputTokens:30,outputTokens:40});
 assert.equal(g.finish("ACCEPTED").inputTokens,40);
 assert.equal(g.finish("ACCEPTED").outputTokens,60);
});
test("operator decoder strips unknown fields and rejects malformed diagnostics",()=>{
 const t=trackLiveEditorial("gpt-6.1-terra",async()=>new Response("{}"),()=>0);
 const diagnostic=t.finish("FAILED","FACT_VALIDATION");
 assert.deepEqual(readLiveEditorialDiagnostics([{...diagnostic,raw:"SECRET"}]),[diagnostic]);
 assert.deepEqual(readLiveEditorialDiagnostics([{...diagnostic,reason:"raw secret"}]),[]);
 assert.deepEqual(readLiveEditorialDiagnostics(Array(5).fill(diagnostic)),[]);
 assert.match(liveEditorialLabel(diagnostic),/validation rejected/);
});

test("recovered interrupted claim retains uncertainty, not a fictional zero-call measurement",()=>{
 const raw={model:"gpt-6.1-terra",outcome:"FAILED",reason:"INTERRUPTED",
  elapsedMs:null,providerCalls:null,inputTokens:null,outputTokens:null};
 const values=readLiveEditorialDiagnostics([raw]);
 assert.deepEqual(values,[raw]);
 assert.match(liveEditorialLabel(values[0]!),/dispatch and billing unknown/);
 assert.deepEqual(readLiveEditorialDiagnostics([{...raw,reason:"TIMEOUT"}]),[]);
});

test("A ready report distinguishes an edited opening and two replaced recaps on the W45 mask",()=>{
 const tracker=trackLiveEditorial("gpt-6.1-sol",async()=>{throw Error("no dispatch");});
 tracker.observeFields("AiAAIAAAAAI");
 tracker.markRecovered();
 const record=tracker.finish("ACCEPTED");
 assert.match(liveEditorialLabel(record),/8 accepted .*1 cleaned .*2 engine fields/);
 assert.deepEqual(liveEditorialFieldLabels(record),[
  "Opening · edited · internal label",
  "Card 1 recap · verified replacement · internal label",
  "Card 4 recap · verified replacement · internal label"
 ]);
});
