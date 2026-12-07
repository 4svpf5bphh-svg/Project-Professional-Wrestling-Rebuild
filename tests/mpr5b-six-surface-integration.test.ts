import {test} from "node:test";
import assert from "node:assert/strict";
import {
 syntheticComplexDialogueSurface,
 syntheticPublicMediaSurfaces,
 syntheticResultsSurface,
 syntheticRoutineDialogueSurface,
 syntheticStaffSurface
} from "../scripts/mpr5b-synthetic-fixtures.js";
import {validateWrestlerCorrespondenceBatch} from "../src/domain/wrestler-editorial-voice.js";
import {weeklyEditorialAnchors,weeklyEditorialMessages} from "../src/domain/weekly-world-editorial.js";

test("All six intelligence surfaces match exact owner-approved provider routing and effort settings",()=>{
 const results=syntheticResultsSurface();
 assert.deepEqual(results.route,{model:"gpt-6.1-sol",group:"SOL_ASTRA",effort:"medium"});
 assert.equal(results.requestBody.model,"gpt-6.1-sol");
 assert.equal(results.requestBody.reasoning_effort,"medium");

 const routine=syntheticRoutineDialogueSurface();
 assert.equal(routine.model,"gemini-4-hydrogen");
 assert.equal(routine.effort,"LOW");
 assert.equal(routine.requestBody.generationConfig.thinkingConfig.thinkingLevel,"LOW");
 assert.equal(routine.requestBody.generationConfig.responseMimeType,"application/json");
 assert.ok(routine.requestBody.generationConfig.responseJsonSchema);

 const complex=syntheticComplexDialogueSurface();
 assert.deepEqual(complex.route,{model:"gpt-6.1-sol",group:"SOL_ASTRA",effort:"low"});
 assert.equal(complex.requestBody?.model,"gpt-6.1-sol");
 assert.equal(complex.requestBody?.reasoning_effort,"low");

 const staff=syntheticStaffSurface();
 assert.deepEqual(staff.route,{model:"gpt-6.1-sol",group:"SOL_ASTRA",effort:"medium"});
 assert.equal(staff.requestBody?.model,"gpt-6.1-sol");
 assert.equal(staff.requestBody?.reasoning_effort,"medium");

 const media=syntheticPublicMediaSurfaces();
 assert.deepEqual(media.route,{model:"gpt-5.6-terra",group:"TERRA_LUNA",effort:"low"});
 assert.equal(media.requestBody?.model,"gpt-5.6-terra");
 assert.equal(media.requestBody?.reasoning_effort,"low");
});

test("Six-surface synthetic payloads validate realistic drafts and reject hallucinations across all surfaces",()=>{
 // 1. Results (finisher-kickout: Omega vs MJF, One Winged Angel kick-out at two, separate clean pin)
 const results=syntheticResultsSurface();
 const slot=results.show.entries[0]!;
 const resultsDraft=JSON.stringify({
  showHeadline:`${results.show.showName} delivers a 27-minute main event showcase`,
  opening:`${results.show.showName} centred on a 27-minute singles clash between Kenny Omega and MJF that kept the audience invested throughout.`,
  closing:`Kenny Omega closed ${results.show.showName} on top after MJF demanded everything he had.`,
  slots:{
   card_0:{
    headline:"Omega outlasts MJF in the main event",
    recap:"Kenny Omega and MJF battled across 27 demanding minutes. Kenny Omega hit MJF with the One Winged Angel, and MJF kicked out at two. Omega stayed composed and later earned a separate clean victory."
   }
  }
 });
 const checkedResults=results.validate(resultsDraft);
 assert.ok(checkedResults.review,"Spoiler-free Results draft with certified One Winged Angel kickout should validate");
 const reviewCopy="slots" in checkedResults.review?checkedResults.review:checkedResults.review.review;
 assert.equal(reviewCopy.slots.length,results.show.entries.length);
 assert.match(reviewCopy.slots[0]!.recap,/One Winged Angel/i);
 assert.throws(()=>results.validate("{malformed"));

 // 2. Routine Dialogue (Gemini 4 Hydrogen, Low)
 const routine=syntheticRoutineDialogueSurface();
 const routineOut=routine.validate({
  m0:"I know I'm still proving myself here, and sitting out 4 weeks has been tough. Whenever there's an opening on Chaotic Wrestling Alliance, I'm ready to step up.",
  r1:"Working alongside Leo Finch on CWA Weekly showed me how sharp he already is. Give us a few more chances to work together and I'll help bring him along.",
  r2:"After that win over The Miz on CWA Weekly, I've got a clear direction in mind. I'll lay out the pitch when we sit down."
 });
 assert.equal(Object.keys(routineOut.accepted).length,3);
 assert.deepEqual(routineOut.rejected,{});

 // 3. Complex Dialogue (GPT-6.1 Sol, Low)
 const complex=syntheticComplexDialogueSurface();
 const complexOut=complex.validate({
  r0:"You didn't promise me Gunther, and I respect straight answers. After CWA Weekly, my focus stays on earning my way back to the CWA World Championship.",
  r1:"You gave me your word on a booking and left me hanging. Hearing me out now doesn't erase that—I'm watching what actually hits the card.",
  m2:"Three losses is 3 too many while I'm carrying this rivalry with Bron Breakker. If there's a real destination for this story, let's hear it.",
  r3:"Darling, after 4 flat outings I'm willing to listen to a bolder character. Pitch me something worthy of the spotlight and we'll see if I agree."
 });
 assert.equal(Object.keys(complexOut.accepted).length,4);
 assert.deepEqual(complexOut.rejected,{});

 // Adversarial complex dialogue: invented promise, invented contract, leaked rival name
 const badComplex=validateWrestlerCorrespondenceBatch(complex.items,{
  r0:"Thanks for promising me a title match against Gunther next Friday.",
  r1:"I've signed a new contract for $90,000 and I'm leaving the company.",
  m2:"I want to wrestle against Roman Reigns after 9 straight losses.",
  r3:"My new gimmick is official and I approve the repackage right now."
 },["Rival Wrestling"]);
 assert.equal(Object.keys(badComplex.accepted).length,0);
 assert.equal(badComplex.rejected.r0,"INVENTED_PROMISE");
 assert.equal(badComplex.rejected.r1,"INVENTED_CONTRACT");
 assert.equal(badComplex.rejected.m2,"UNVERIFIED_NUMBER");
 assert.equal(badComplex.rejected.r3,"INVENTED_CONSENT");

 // 4. Staff Meetings (GPT-6.1 Sol, Medium) — specific, actionable, grounded in PPW evidence
 const staff=syntheticStaffSurface();
 assert.match(staff.anchors[0]!.options[0],/Bron Breakker and MJF/);
 assert.match(staff.anchors[1]!.options[0],/Samoa Joe/);
 assert.equal(staff.anchors[1]!.financialEvidence?.operatingRoomBeforeEvents,-24000);
 const staffItems=staff.validate({
  "staff-CREATIVE":{choice:1,opinion:"I'd save the physical rematch for The Lottery and use an interview to keep Bron Breakker and MJF sharp."},
  "staff-TALENT_MANAGER":{choice:1,opinion:"My preference is a shorter deal for Samoa Joe while weekly operating costs still run ahead of commercial income."},
  "staff-MEDICAL":{choice:0,opinion:"I would hold firm on AJ Styles's medical restrictions rather than risk deeper roster fatigue before The Lottery."}
 });
 assert.equal(staffItems.length,3);
 const conversationalStaff=staff.validate({
  "staff-CREATIVE":{choice:1,opinion:"I don't want backstage tension spilling into a programme that already has a clear direction."},
  "staff-TALENT_MANAGER":{choice:1,opinion:"My job is to keep the contract discussion grounded in what the company can afford."},
  "staff-MEDICAL":{choice:0,opinion:"I wouldn't risk deeper fatigue when a lighter appearance can keep the audience invested."}
 });
 assert.equal(conversationalStaff.length,3);
 assert.ok(staffItems.every(item=>item.suggestion&&item.opinion&&item.target));
 // Reject fabricated clearance or invented numbers in Staff advice
 const badStaff=staff.validate({
  "staff-MEDICAL":{choice:0,opinion:"I think AJ Styles is cleared and safe to wrestle at The Lottery tonight."},
  "staff-TALENT_MANAGER":{choice:0,opinion:"I would offer Samoa Joe $28,000 a week right away."}
 });
 assert.equal(badStaff.length,0);

 // 5 & 6. Wire, Dirt Sheets & Hot Tag (GPT-5.6 Terra, Low) — differentiated, entertaining, confidentially safe
 const media=syntheticPublicMediaSurfaces();
 const mediaOut=media.validate({
  s0:{
   headline:"Undertaker ends Gunther's 31-week reign at The Lottery",
   commentary:"The Undertaker pinned Gunther in 17 minutes at The Lottery to claim the CWA World Championship, closing a 31-week reign that defined Chaotic Wrestling Alliance. The title change instantly reshapes the top of the card and raises big questions about how the division responds next.",
   fan1:"The Undertaker ending Gunther's 31-week reign in 17 minutes at The Lottery felt like a genuine landmark night for Chaotic Wrestling Alliance.",
   fan2:"Gunther carried the CWA World Championship for 31 weeks, so seeing The Undertaker finally take it at The Lottery changes the whole vibe.",
   reply:"A landmark night for sure, though ending a 31-week reign means The Undertaker now has a massive target on his back.",
   fan3:"Imagine telling someone last month that The Undertaker would stop Gunther's 31-week run clean at The Lottery.",
   fan4:"Great atmosphere at The Lottery, and Chaotic Wrestling Alliance now has fresh championship intrigue to explore.",
   wrestler:"The bell spoke at The Lottery, and I am proud to carry this championship forward."
  },
  s1:{
   headline:"Could Gunther and R-Truth actually share a tag corner?",
   commentary:"After R-Truth misread Gunther's backstage briefing at The Lottery, fans are wondering whether Chaotic Wrestling Alliance could stumble into the oddest pairing of the year. It is pure speculation for now, yet the comedic contrast makes the idea hard to ignore.",
   fan1:"Could Gunther even survive five minutes tagging with R-Truth after that Lottery segment? I kind of need to see the chaos.",
   fan2:"Pure rumour fuel, yet R-Truth treating Gunther like a tag partner at The Lottery was hilarious enough to make me curious.",
   reply:"Survive five minutes? Gunther would lose his mind before the entrance music finished, which is why the rumour is comedy gold.",
   wrestler:null
  }
 });
 assert.equal(Object.keys(mediaOut.copy).length,2);
 assert.deepEqual(mediaOut.issues,{});
 assert.equal(mediaOut.hotTagThreads.length,2);
 assert.ok(mediaOut.hotTagThreads[0]!.posts.length>=5);
 assert.ok(mediaOut.hotTagThreads[1]!.posts.length>=3);

 // Verify confidential-only private records are NEVER projected into public media anchors/payloads
 const publicUserData=weeklyEditorialMessages(weeklyEditorialAnchors(media.stories))[1]!.content;
 assert.doesNotMatch(publicUserData,/morale|trust|contract|salary|private-conversation|backstage_requests/i);
 // Reject invented sources, fake attendance, and fake future bookings on public media
 const badMedia=media.validate({
  s0:{
   headline:"Undertaker sells out 20,000 seats at The Lottery",
   commentary:"According to our insider source, The Undertaker won and the rematch is scheduled for next week after a huge interference.",
   fan1:"My sources say The Undertaker signed a 5-year deal.",
   fan2:"Attendance hit 20,000 capacity at The Lottery!",
   reply:"Yeah and Roman Reigns interfered too!",
   fan3:"I can confirm the rematch is booked.",
   fan4:"Sources say Gunther retired after the bell.",
   wrestler:"I'm The Undertaker and I challenge Gunther next week!"
  },
  s1:{
   headline:"Gunther and R-Truth formed a tag team officially",
   commentary:"According to an anonymous tipster, Gunther and R-Truth confirmed their official tag team after The Lottery.",
   fan1:"My insider source confirmed the team is official.",
   fan2:"Sources say they won the belts already.",
   reply:"Confirmed backstage!",
   wrestler:null
  }
 });
 assert.equal(Object.keys(badMedia.copy).length,0);
});
