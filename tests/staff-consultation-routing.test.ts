
import test from "node:test";
import assert from "node:assert/strict";
import {generateStaffConsultationItems} from "../src/db/staff-consultation.js";
import {CONSULTATION_OPTIONS,type ConsultationAnchor} from "../src/domain/staff-consultation.js";
import type {TransactionPool} from "../src/db/transaction.js";
const anchors:ConsultationAnchor[]=[{key:"staff-CREATIVE",role:"CREATIVE",staffName:"Emilia Fox",personality:"ECCENTRIC",
 specialism:"Stories",observation:"A repeated chapter needs a fresh motive.",nextStep:"Review the next beat.",
 options:CONSULTATION_OPTIONS.CREATIVE}];
const valid={"staff-CREATIVE":{choice:0,opinion:"I'd rather give the audience a new question than recycle an old answer."}};
const geminiResponse=(data:unknown)=>new Response(JSON.stringify({usageMetadata:{promptTokenCount:100,candidatesTokenCount:30,thoughtsTokenCount:5,totalTokenCount:135},
 candidates:[{finishReason:"STOP",content:{parts:[{text:JSON.stringify(data)}]}}]}));
const groqResponse=()=>new Response(JSON.stringify({choices:[{finish_reason:"stop",message:{content:JSON.stringify(valid)}}],usage:{prompt_tokens:100,completion_tokens:30}}));
function fixture(){
 const writes:string[]=[];
 const pool={connect:async()=>({release(){},async query(sql:string){
  writes.push(sql);
  if(sql.includes("INSERT INTO ppw_gemini_monthly_usage"))return [{month:"2026-12-01"}];
  if(sql.includes("INSERT INTO ppw_groq_daily_usage"))return [{day:"2026-12-06"}];
  if(sql.includes("INSERT INTO ppw_groq_dispatch_gate"))return [{id:1}];
  return [];
 }})} as unknown as TransactionPool;
 return {pool,writes};
}
test("Staff primary accepted copy avoids Groq; invalid Gemini gets exactly one authorised Groq backup",async()=>{
 for(const succeeds of [true,false]){
  const {pool}=fixture(),urls:string[]=[];
  const items=await generateStaffConsultationItems(anchors,{provider:"GEMINI",key:"fixture",gemini:{key:"fixture",monthlyCapMicrousd:8_000_000},groqBackupKey:"backup",pool,
   fence:async()=>true,transport:async(url,init)=>{
    urls.push(String(url));
    assert.doesNotMatch(String(init?.body),/mailId|playerId|worldId/);
    return String(url).includes("googleapis")?geminiResponse(succeeds?valid:{bad:"rejected"}):groqResponse();
   }});
  assert.equal(items.length,1);assert.equal(urls.length,succeeds?1:2);
  assert.ok(urls[0]?.includes("googleapis"));
  if(!succeeds)assert.ok(urls[1]?.includes("groq.com"));
 }
});
test("Staff backup is off by default, never follows a lost claim or late failure",async()=>{
 for(const mode of ["no-backup","lost","late"]){
  const {pool}=fixture(),urls:string[]=[];let time=0;
  const items=await generateStaffConsultationItems(anchors,{provider:"GEMINI",key:"fixture",gemini:{key:"fixture",monthlyCapMicrousd:8_000_000},
   groqBackupKey:mode==="no-backup"?undefined:"backup",pool,now:()=>time,
   fence:async()=>mode!=="lost",transport:async(url)=>{urls.push(String(url));if(mode==="late")time=25000;return new Response(null,{status:502});}});
  assert.deepEqual(items,[]);assert.equal(urls.length,mode==="lost"?0:1);
 }
});

test("Staff sends native choice schema and calculated finances without private identifiers",async()=>{
 const {pool}=fixture();
 const staff:ConsultationAnchor={...anchors[0]!,role:"TALENT_MANAGER",mailId:"private-mail-id",target:"contracts",
  financialEvidence:{weeklyCommercialIncome:145000,weeklyCommittedCosts:169000,operatingRoomBeforeEvents:-24000}};
 const out=await generateStaffConsultationItems([staff],{provider:"GEMINI",key:"fixture",
  gemini:{key:"fixture",monthlyCapMicrousd:8_000_000},pool,fence:async()=>true,
  transport:async(_url,init)=>{
   const payload=JSON.parse(String(init?.body));
   assert.deepEqual(payload.generationConfig.responseJsonSchema.required,[staff.key]);
   const [brief]=JSON.parse(payload.contents[0].parts[0].text);
   assert.deepEqual(brief.financialEvidence,staff.financialEvidence);
   assert.doesNotMatch(JSON.stringify(brief),/private-mail-id|mailId|target/);
   return geminiResponse({[staff.key]:{choice:1,opinion:"I'd spend the extra 12,000 on guaranteed revenue."}});
  }});
 assert.deepEqual(out,[]);
});
