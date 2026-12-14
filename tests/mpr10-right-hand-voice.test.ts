import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {rightHandContractLead,rightHandLabel,rightHandName} from "../src/domain/right-hand.js";

test("MPR10 D1: canonical Brick and Syble identities produce distinct grounded routine voice labels and trade-off leads",()=>{
 assert.equal(rightHandName("BRICK"),"Brick");
 assert.equal(rightHandName("SYBLE"),"Syble");
 assert.equal(rightHandName(null),"Your Right Hand");
 assert.equal(rightHandLabel("BRICK","Budget advice"),"Brick · Budget advice");
 assert.equal(rightHandLabel("SYBLE","Contract trade-offs"),"Syble · Contract trade-offs");

 for(const state of ["POSITIVE","CAUTION","STRAIN"] as const){
  const brick=rightHandContractLead("BRICK",state);
  const syble=rightHandContractLead("SYBLE",state);
  const neutral=rightHandContractLead(null,state);
  assert.notEqual(brick,syble,"Brick and Syble should maintain distinct personalities for "+state);
  assert.ok(brick.length>20&&syble.length>20&&neutral.length>20);
 }
 assert.match(rightHandContractLead("BRICK","POSITIVE"),/fits the books/i);
 assert.match(rightHandContractLead("SYBLE","POSITIVE"),/comfortable/i);
 assert.match(rightHandContractLead("BRICK","STRAIN"),/guaranteed bill|cash reserve/i);
 assert.match(rightHandContractLead("SYBLE","STRAIN"),/fixed commitment|reserve/i);
});

test("MPR10 D1: routine advisory surfaces use Right Hand voice with no competing Talent Manager or Financial adviser persona",()=>{
 const surfaces=[
  "src/ui/roster-market.ts",
  "src/ui/contract-desk.ts",
  "src/ui/business-desk.ts",
  "src/ui/card-editor.ts",
  "src/ui/programme-desk.ts",
  "src/ui/staff-desk.ts"
 ];
 for(const rel of surfaces){
  const src=readFileSync(resolve(rel),"utf8");
  assert.doesNotMatch(src,/Talent Manager · financial concerns/,rel+" must not render competing Talent Manager routine adviser");
  assert.doesNotMatch(src,/Talent Manager · Budget advice/,rel+" must not render competing Talent Manager budget adviser");
  assert.doesNotMatch(src,/Financial adviser · Spending room/,rel+" must not render competing Financial adviser");
  assert.doesNotMatch(src,/Your staff's assessment/,rel+" must route routine booking assessment through Right Hand");
  assert.match(src,/rightHandLabel/,rel+" must use canonical Right Hand voice label");
 }
});
