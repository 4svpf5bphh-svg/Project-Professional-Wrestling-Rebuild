import test from "node:test";
import assert from "node:assert/strict";
import {bookingErrorCode,bookingErrorMessage}
 from "../src/web/card-error-feedback.js";
test("player-actionable canonical booking errors resolve to safe, stable categories",()=>{
 const examples=[
  ["World booking deadline passed","DEADLINE"],
  ["Show must be planned in the current six-week window","SCHEDULE"],
  ["This week already has a planned show","SCHEDULE"],
  ["Choose an available venue in that market","VENUE"],
  ["One wrestler is unavailable for this show","TALENT"],
  ["A contract has no remaining dates","TALENT"],
  ["Invalid match participants","MATCH"],
  ["Book at least one match","MATCH"],
  ["This angle has no target role","ANGLE"],
  ["Choose a wrestler from the linked rivalry before adding this angle","PROGRAMME"],
  ["Mixed or missing booking division in match","DIVISION"],
  ["Running order must include each match and segment exactly once","ORDER"],
  ["A tag title requires 2v2 with the reigning team","TITLE"],
  ["Show exceeds 120-minute TV slot","BUDGET"],
  ["Show is not an editable current-week draft","CONFIRMED"],
  ["Invalid authored segment","ANGLE"],
  ["Booked wrestler lacks current contract rights","TALENT"],
  ["Incomplete contract lookup for booked show","TALENT"],
  ["Wrestler may appear in only one match on a card","MATCH"],
  ["Incomplete segment write","ORDER"]
 ] as const;
 for(const [message,code] of examples){
  assert.equal(bookingErrorCode(message),code,message);
  assert.ok(bookingErrorMessage(code)?.length);
 }
});
test("never leak arbitrary SQL, private promotion names or returned strings",()=>{
 for(const secret of [
  "duplicate key value violates unique constraint ppw_contracts_private",
  "sql error SELECT ... FROM confidential",
  "Current show not accessible to this controller",
  "Unknown booking action",
  "Postgres password found"
 ])assert.equal(bookingErrorCode(secret),null,secret);
 assert.equal(bookingErrorMessage("SQL_SECRET"),null);
 assert.equal(bookingErrorMessage({code:"VENUE"}),null);
 assert.equal(bookingErrorMessage("__proto__"),null);
});

import {deskErrorCode,deskErrorMessage} from "../src/web/card-error-feedback.js";
test("contract offer errors explain actionable limits without exposing server details",()=>{
 const cases:[string,string,string][]=[
  ["An offer to this wrestler is already pending","OFFER_PENDING","already have an offer"],
  ["exclusive offer overlaps another signed agreement","OFFER_OVERLAP","conflict"],
  ["exclusive guarantee below the original minimum wage","OFFER_MINIMUM","minimum"],
  ["Recruitment offer must start in the current week","OFFER_START","cannot begin"]
 ];
 for(const [message,code,text] of cases){
  assert.equal(deskErrorCode(message,"submitContractOffer"),code);
  assert.match(deskErrorMessage(code)??"",new RegExp(text,"i"));
 }
 assert.equal(deskErrorCode("sensitive SQL error query 42","submitContractOffer"),null);
});

test("renewal and capacity errors resolve to specific safe actions",()=>{
 for(const [reason,code] of [
  ["service capacity exceeded","OFFER_CAPACITY"],
  ["Invalid contract terms","OFFER_TERMS"],
  ["Renewal source is no longer available","RENEWAL_SOURCE"],
  ["Invalid renewal source contract","RENEWAL_SOURCE"],
  ["Changing contract family requires a new agreement","OFFER_TERMS"],
  ["Renewal must be an exclusive or non-exclusive term agreement","OFFER_TERMS"]
 ] as const){
  assert.equal(deskErrorCode(reason,"submitContractOffer"),code);
  assert.ok(deskErrorMessage(code)?.length);
 }
});

test("MPR3 consent and programme errors map to safe stable codes without leaking internals",()=>{
 for(const [message,code] of [
  ["Show is not an editable draft in the advance booking window","CONFIRMED"],
  ["This show card is not open for wrestler agreements","CONFIRMED"],
  ["A wrestler's creative agreement is required before confirming the card","CONSENT"],
  ["Save the complete match first","CONSENT"],
  ["No contractual approval is needed for this wrestler","CONSENT"],
  ["Use the currently signed creative-control contract for this wrestler","CONSENT"],
  ["Proposed match divisions do not match","DIVISION"]
 ] as const){
  assert.equal(bookingErrorCode(message),code,message);
  assert.ok(bookingErrorMessage(code)?.length);
 }
 for(const [method,message,code] of [
  ["planProgrammeFinale","Invalid rivalry payoff","PROGRAMME_ACTION"],
  ["planProgrammeFinale","Book this match or angle on the card first","PROGRAMME_ACTION"],
  ["standingProgrammeConsent","Only a current rivalry participant can make this agreement","PROGRAMME_ACTION"],
  ["endProgramme","Promotion programmes are not accessible","PROGRAMME_ACCESS"],
  ["saveProgrammeCreativeIntent","Programme creative window closed","PROGRAMME_CLOSED"]
 ] as const){
  assert.equal(deskErrorCode(message,method),code,method+": "+message);
  assert.ok(deskErrorMessage(code)?.length);
 }
 assert.equal(deskErrorCode("SELECT * FROM ppw_programmes WHERE secret='x'","planProgrammeFinale"),null);
});


test("MPR11.8: supershow confirm and loan-guest refusals name the missing step",async()=>{
 const {deskErrorCode,deskErrorMessage}=await import("../src/web/card-error-feedback.js");
 assert.equal(deskErrorCode("Share at least one match each and approve every partner match before confirming the card","sharedSupershowAction"),"SHARED_APPROVAL");
 assert.equal(deskErrorCode("Request all required wrestler approvals by sharing the exact match again; a refusal requires a different script","sharedSupershowAction"),"SHARED_CONSENT");
 assert.match(deskErrorMessage("SHARED_APPROVAL")!,/approve every partner match/);
 assert.equal(bookingErrorCode("Guest dates support non-title matches and promotional angles. After-bell attacks, turns, run-ins and tournament bouts require other rights."),"GUEST_CONTENT");
 assert.match(bookingErrorMessage("GUEST_CONTENT")!,/on loan/);
});
