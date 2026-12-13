import assert from "node:assert/strict";
import test from "node:test";
import {syntheticResearchFullCard} from "../scripts/mpr5b-synthetic-fixtures.js";
import {creativeRingsideFieldValidator} from "../src/domain/ringside-editorial.js";
import {evaluateRingsideFixtureDraft} from "../src/db/ringside-commentary.js";
import {readLiveEditorialDiagnostics,trackLiveEditorial} from "../src/domain/live-editorial-diagnostics.js";
import {recapProvenance} from "../src/domain/terra-editorial-diagnostics.js";
import {sample} from "./fixtures/mpr841.js";

test("distinguish attempts from facts in three-way, submission and retrieval copy",()=>{
 const {show}=syntheticResearchFullCard();
 const match=show.entries[2]!;
 const context=match.matchContext!,fallout=match.fallout!;
 context.sides=[["Konosuke Takeshita"],["Matt Riddle"],["Mr. Perfect"]];
 context.format="3-WAY";context.winnerNames=context.sides[0]!;
 fallout.injuries=[{personName:"Matt Riddle",severity:"MODERATE",weeksOut:3,stoppage:false}];
 fallout.title={name:"World title",changed:false,priorHolderName:"Konosuke Takeshita",winnerName:"Konosuke Takeshita"};
 const validate=(text:string)=>creativeRingsideFieldValidator(show)({slotIndex:2,field:"recap"},text);
 const reject=(...bad:string[])=>bad.forEach(text=>assert.throws(()=>validate(text),Error,text));
 validate("Perfect covered Riddle. Takeshita broke the cover up. Riddle broke his grip in the scramble. Takeshita won by pinfall and kept the title.");
 validate("Takeshita got the pin while Riddle was stranded outside.");
 reject("Riddle broke his wrist.","The referee was knocked down.","Perfect was eliminated.",
  "Takeshita pinned Perfect.","Takeshita covered Riddle for three.","Riddle took the fall.","The title became vacant.","Perfect wins the title.","Riddle retained the title.",
  "Riddle suffered a major injury.","Perfect suffered an injury.","Sting interfered.","Takeshita won with a powerbomb.",
  "Riddle won the match.","Perfect tapped out.","Last week they met in a street fight.");
 fallout.injuries=[];
 context.sides=[["Mayu Iwatani"],["Maki Itoh"]];context.winnerNames=context.sides[0]!;
 context.format="SINGLES";match.outcome="SUBMISSION";
 fallout.title={name:"World title",changed:true,priorHolderName:"Maki Itoh",winnerName:"Mayu Iwatani"};
 validate("Itoh nearly pinned Iwatani. Iwatani came back to win by submission and took the title.");
 reject("Itoh is the new champion.","Itoh forced Iwatani to submit.","Iwatani tapped out.","Iwatani pinned Itoh.","The referee counted three taps.","Itoh retained the belt.",
  "Itoh was the new champion and Iwatani was injured.");
 context.format="Ladder Match · SINGLES";match.outcome="RETRIEVAL";
 validate("Itoh pulled down the ladder and blocked the first climb. Iwatani retrieved the belt.");
 validate("Itoh started up and was pulled back down. Iwatani retrieved the belt.");
 reject("Itoh retrieved the championship.","She pinned her for three.","The referee counted two.","Iwatani won by submission.",
  "She tried a pinfall and the referee counted three.");
});

test("ordinary kickouts and moving through replay freely preserve the real decision",()=>{
 const {show}=syntheticResearchFullCard();
 const check=creativeRingsideFieldValidator(show);
 const validate=(text:string)=>check({slotIndex:5,field:"recap"},text);
 check("showHeadline","Two near pinfalls before Omega took the match");
 assert.throws(()=>check("showHeadline","Two submission victories on the card"),/finish count/);
 validate("Omega hit a powerbomb. He pinned MJF after another exchange.");
 validate("Omega hit the One-Winged Angel but MJF kicked out at two. Omega later pinned him.");
 validate("MJF kicked out again. Omega hit the One Winged Angel but MJF kicked out at two. Omega later pinned him.");
 validate("MJF escaped Omega's One Winged Angel at two. Control changed hands as the match opened up.");
 for(const bad of ["Omega hit the One Winged Angel but MJF kicked out at three.",

  "MJF landed the One-Winged Angel.","Omega won with a Snap Dragon Suplex.",

  "MJF won the match.","MJF submitted.","MJF suffered a concussion.","Omega announced a rematch for next week. The rematch was booked."])
  assert.throws(()=>validate(bad),Error,bad);
});

test("repair a substantial recap at sentence boundaries, publish a decision and bounded provenance",()=>{
 const {show,draft}=syntheticResearchFullCard();
 const lead=JSON.parse(sample("classic")).slots.card_5.recap.split("Omega finally")[0].trim();
 const run=(recap:string)=>{
  draft.slots.card_5!.recap=recap;
  return evaluateRingsideFixtureDraft(show,"SOL",JSON.stringify(draft));
 };
 for(const [bad,why] of [["MJF won the match.","winner"],["MJF hit the One Winged Angel.","move owner"],["Omega won with a powerbomb.","decisive move"]]){
  const {diagnostics:d,review}=run(lead+" "+bad);
  assert.equal(review?.slots[5]?.recap,lead+" Kenny Omega won by clean pinfall.");
  const tracker=trackLiveEditorial("gpt-6.1-sol",async()=>{throw Error("offline")});
  tracker.observeCompletion(true);tracker.observeFields(d!.fields!,d!.details);
  const saved=tracker.finish("ACCEPTED");
  const [parsed]=readLiveEditorialDiagnostics([saved]);
  assert.deepEqual(recapProvenance(parsed!.fields!,parsed!.details).at(-1),{card:6,source:"edited",reason:why});
  assert.deepEqual(readLiveEditorialDiagnostics([{...saved,details:"PRIVATE-CANARY"}]),[]);
 }
 const attempted=run(lead+" Omega tried a pinfall but could not hold him down.");
 assert.match(attempted.review!.slots[5]!.recap,/Kenny Omega won by clean pinfall[.]$/);
 const short=run("Omega got the pin. MJF won.");
 assert.equal(recapProvenance(short.diagnostics!.fields!).at(-1)?.source,"engine");
});
