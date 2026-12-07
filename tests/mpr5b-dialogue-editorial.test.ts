import {test} from "node:test";
import assert from "node:assert/strict";
import {complexWrestlerDialogue,validateWrestlerEditorialReply} from "../src/domain/wrestler-editorial-voice.js";
import {GEMINI_DIALOGUE_MODEL,geminiEditorialConfig,buildGeminiEditorialRequest,reserveGeminiMicrousd,estimateGeminiStandardUsd} from "../src/domain/gemini-editorial-policy.js";
test("Dialogue routing and bounded subjective prose",()=>{
 const facts={kind:"MORALE",trust:60,morale:60,managementCase:false,previous:[]};
 assert.equal(complexWrestlerDialogue(facts),false);
 assert.equal(complexWrestlerDialogue({...facts,trust:39}),true);
 assert.equal(complexWrestlerDialogue({...facts,previous:[{status:"BROKEN"}]}),true);
 assert.equal(complexWrestlerDialogue({...facts,kind:"CONTRACT"}),true);
 const reply="I want to see intent turn into action, rather than be left waiting again.";
 assert.equal(validateWrestlerEditorialReply({reply}),reply);
 for(const bad of [{reply,decision:"ACCEPT"},{reply:"I promise to sign the contract tomorrow."},{reply:"I want to see <script> run against the owner."},{}])assert.equal(validateWrestlerEditorialReply(bad),undefined);
});
test("Hydrogen low thinking, pricing and consent gates",()=>{
 const env={PPW_MAIN_WORLD_ID:"w",PPW_MAIN_WORLD_APPROVED:"YES",VERCEL_ENV:"production",VERCEL_GIT_COMMIT_REF:"main",PPW_ALLOW_GEMINI_EDITORIAL:"YES",PPW_GEMINI_PAID_PROJECT_CONFIRMED:"YES",PPW_GEMINI_DIALOGUE:"YES",GEMINI_API_KEY:"fixture",PPW_GEMINI_MONTHLY_CAP_USD:"8"};
 assert.equal(geminiEditorialConfig(env,"w","DIALOGUE",0),undefined);
 const approved={...env,PPW_GEMINI_PRIVATE_SHARING_APPROVED:"YES",PPW_GEMINI_DIALOGUE_CREDIT_VERIFIED_UNTIL:"2027-01-01"};
 assert.equal(geminiEditorialConfig(approved,"w","DIALOGUE",0)?.model,GEMINI_DIALOGUE_MODEL);
 assert.equal(geminiEditorialConfig(approved,"w","DIALOGUE",Date.parse("2027-01-02")),undefined);
 assert.equal(reserveGeminiMicrousd("hello",640,GEMINI_DIALOGUE_MODEL),24615);
 assert.equal(estimateGeminiStandardUsd(1_000_000,1_000_000,GEMINI_DIALOGUE_MODEL),9);
 const body={messages:[{role:"system",content:"s"},{role:"user",content:"u"}],max_completion_tokens:640,response_format:{type:"json_object"}};
 assert.equal(buildGeminiEditorialRequest(body,GEMINI_DIALOGUE_MODEL).generationConfig.thinkingConfig.thinkingLevel,"LOW");
});
