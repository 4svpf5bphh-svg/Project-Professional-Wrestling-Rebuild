import test from "node:test";
import assert from "node:assert/strict";
import {syntheticResearchFullCard} from "../scripts/mpr5b-synthetic-fixtures.js";
import {generateGroqReview} from "../src/db/ringside-commentary.js";
import {trackLiveEditorial} from "../src/domain/live-editorial-diagnostics.js";
import {ringsideFieldCounts} from "../src/domain/terra-editorial-diagnostics.js";
import {openAiIncentiveModel} from "../src/domain/openai-incentive-policy.js";

const prose="Omega made patience look like a dare. MJF won over the crowd by refusing to hurry. Omega pinned MJF cleanly.";
const incentive={...openAiIncentiveModel("RESULTS"),key:"fixture",dailyCap:200000,validThrough:Date.now()+60000};
async function publish(recap:string){
 const {show,draft}=syntheticResearchFullCard();
 draft.slots.card_5!.recap=recap;
 let sql=0,bytes=0;
 const pool={connect:async()=>({release(){},async query(statement:string){
  sql++;
  return statement.includes("INSERT INTO ppw_openai_incentive_daily_usage")?[{day:new Date().toISOString().slice(0,10)}]:[];
 }})} as never;
 const tracker=trackLiveEditorial("gpt-6.1-sol",async(_url,init)=>{
  bytes=Buffer.byteLength(String(init?.body));
  assert.equal(JSON.parse(String(init?.body)).model,incentive.model);
  return new Response(JSON.stringify({choices:[{finish_reason:"stop",message:{content:JSON.stringify(draft)}}],
   usage:{prompt_tokens:1800,completion_tokens:946,total_tokens:2746}}));
 });
 const review=await generateGroqReview(show,"",tracker.transport,undefined,undefined,pool,"OPENAI",false,undefined,async()=>true,tracker,incentive);
 const diagnostic=tracker.finish("ACCEPTED");
 assert.equal(diagnostic.providerCalls,1);
 assert.equal(review.slots[5]!.headline,draft.slots.card_5!.headline);
 assert.equal(review.slots[3]!.recap,draft.slots.card_3!.recap);
 const fields=diagnostic.fields!;
 console.log("Synthetic",sql,bytes,fields,review.slots[5]!.recap);
 return {text:review.slots[5]!.recap,fields,counts:ringsideFieldCounts(fields),outcome:diagnostic.outcome};
}

test("Synthetic single-paragraph presentation and private planning recovery on the live Sol transport",async()=>{
 const clean=await publish(prose);
 assert.equal(clean.outcome,"ACCEPTED");
 assert.equal(clean.text,prose);
 for(const raw of ["Week 45, Card 6: "+prose+" Crowd score: 84/100.",prose+" 4.25 stars.",
  prose+" Private plans include a secret bonus. It will be $50,000.",prose.slice(0,-1)+"; crowd meter 88.5."]){
  const result=await publish(raw);
  assert.equal(result.text,prose);
  assert.equal(result.outcome,"RECOVERED");
  assert.deepEqual(result.counts,{accepted:14,cleaned:1,fallback:0});
 }
});
test("A surviving headline cannot hide a verified replacement",async()=>{
 for(const bad of ["MJF beat Omega.","Omega won by submission.","Omega won the world title.",
  "Omega signed with a rival promotion.","Omega signed with PCW.","A rival bid of $20,000.","Steve Austin appeared at ringside.","Sting interfered.",
  "MJF said, “I own this town.”","“I own this town,” MJF said.","Omega suffered an injury.","Private plans for the next card."]){
  const result=await publish(bad);
  assert.notEqual(result.text,bad);
  assert.deepEqual(result.counts,{accepted:14,cleaned:0,fallback:1},bad);
 }
});

test("A recoverable score does not hide the remaining card label or a false decision",async()=>{
 const result=await publish("Slot 4: Omega made a 4.25-star match look easy. MJF played to the crowd throughout card_5.");
 assert.equal(result.text,"Omega made a match look easy. MJF played to the crowd throughout the match. Kenny Omega won by clean pinfall.");
 const mixed=await publish("Omega made patience look like a dare. Crowd score: 87.\n\nMJF won over the crowd by refusing to hurry. Omega pinned MJF cleanly.");
 assert.equal(mixed.text,prose.replace(". ",".\n\n"));
 const wrong=await publish("MJF beat Omega (84/100).");
 assert.equal(wrong.counts.fallback,1);
});
