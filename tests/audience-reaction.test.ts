import test from "node:test";
import assert from "node:assert/strict";
import {reactToShowCard,type AudienceProfile,type CrowdBeat} from "../src/domain/audience-reaction.js";
import {deriveCertifiedOvernessChanges} from "../src/domain/certified-overness.js";
import {reportAngleSequenceStep} from "../src/domain/angle-sequence.js";
import {premiumBookingFromMatches,tvAudienceContext} from "../src/domain/show-audience.js";
import {certifiedPayoffLine} from "../src/domain/verified-programme-broadcast.js";

const territory:AudienceProfile={interest:65,loyalty:74,home:true,risk:48,workrate:47,stars:43};
const workrate:AudienceProfile={interest:90,loyalty:35,home:false,risk:43,workrate:87,stars:40};
const technical:CrowdBeat={crowd:65,position:0,kind:"MATCH",technical:94,spectacle:52,story:34,strength:62};
const dramatic:CrowdBeat={...technical,technical:40,story:91};

test("technical work and a story beat land differently for different audiences",()=>{
 const run=(profile:AudienceProfile,beat:CrowdBeat)=>reactToShowCard(profile,[beat])[0]!;
 assert.ok(run(workrate,technical).crowd>run(workrate,dramatic).crowd);
 assert.ok(run(territory,technical).crowd<run(territory,dramatic).crowd);
 assert.ok(run(territory,technical).response.investment<run(territory,dramatic).response.investment);
});

test("an escalation earns a different reaction from a familiar rematch",()=>{
 const repeated={...dramatic,heat:72,repetition:55};
 const stagnant=reactToShowCard(territory,[repeated])[0]!;
 const renewed=reactToShowCard(territory,[{...repeated,progressed:true}])[0]!;
 assert.equal(stagnant.response.reason,"FAMILIAR");
 assert.equal(renewed.response.reason,"ESCALATION");
 assert.ok(renewed.crowd>stagnant.crowd);
 assert.ok(renewed.response.investment>stagnant.response.investment);
});

test("a heel's cheat can create heat and give the losing underdog overness",()=>{
 const winnerIds=["heel"];
 const match={...dramatic,dirty:true,winnerIds,talent:[
  {id:"heel",popularity:84,recognition:80,stage:"PRIME",alignment:"HEEL"},
  {id:"face",popularity:50,recognition:52,stage:"PROSPECT",alignment:"FACE"},
 ]};
 const result=reactToShowCard(territory,[match])[0]!;
 assert.equal(result.response.reason,"HEEL_HEAT");
 assert.deepEqual(result.response.supportedUnderdogIds,["face"]);
 const changes=deriveCertifiedOvernessChanges([{slotId:"main",personIds:["face","heel"],
  winnerIds,crowdResponse:result.crowd,ratingStars:2.5,
  supportedUnderdogIds:result.response.supportedUnderdogIds}],[]);
 assert.ok(changes.find(x=>x.personId==="face")!.overnessDelta>changes.find(x=>x.personId==="heel")!.overnessDelta);
 assert.deepEqual(match.winnerIds,["heel"]);
});

test("the same booked win can earn cheers or lose the crowd without changing alignment or finish",()=>{
 const heel={id:"heel",popularity:62,recognition:65,stage:"PRIME",alignment:"HEEL",gimmickReception:69};
 const face={id:"face",popularity:43,recognition:44,stage:"PROSPECT",alignment:"FACE"};
 const match={...dramatic,mainEvent:true,winnerIds:[heel.id],talent:[heel,face]};
 const strong=reactToShowCard(territory,[{...match,crowd:83,execution:82}])[0]!;
 const flat=reactToShowCard(territory,[{...match,crowd:39,execution:55}])[0]!;
 assert.deepEqual(strong.response.performers,[{personId:"heel",kind:"HEEL_CHEERS"},{personId:"face",kind:"RALLY"}]);
 assert.deepEqual(flat.response.performers,[{personId:"heel",kind:"PUSHBACK"}]);
 const gains=(result:typeof strong)=>deriveCertifiedOvernessChanges([{
  slotId:"main",personIds:[heel.id,face.id],winnerIds:match.winnerIds,
  crowdResponse:result.crowd,ratingStars:3,audienceReaction:result.response,
  supportedUnderdogIds:result.response.supportedUnderdogIds,
 }],[]);
 assert.ok(gains(strong)[0]!.overnessDelta>gains(strong)[1]!.overnessDelta);
 assert.ok(gains(flat)[1]!.overnessDelta<gains(flat)[0]!.overnessDelta);
 assert.equal(heel.alignment,"HEEL");
 assert.deepEqual(match.winnerIds,["heel"]);
});

test("a tired act cools while a familiar performance can still hold its audience",()=>{
 const talent=[{id:"star",popularity:81,recognition:84,stage:"PRIME",alignment:"FACE",currentOverness:82}];
 const rematch={...dramatic,talent,repetition:68,crowd:57,execution:77};
 const [fading]=reactToShowCard(territory,[rematch]);
 const [popular]=reactToShowCard(territory,[{...rematch,crowd:85}]);
 assert.deepEqual(fading!.response.performers,[{personId:"star",kind:"COOLING"}]);
 assert.equal(popular!.response.performers,undefined);
 const demand=(localFollowing:number)=>premiumBookingFromMatches([{talent:[{...talent[0]!,localFollowing}]}],3);
 assert.ok(demand(2).headliners>demand(0).headliners);
 assert.ok(demand(-2).headliners<demand(0).headliners);
 assert.deepEqual(demand(8),demand(3));
});

test("an older direction is reported as indirect speech and action cues are unquoted",()=>{
 const names=new Map([["deadman","The Undertaker"],["rival","William Regal"]]);
 const promo=reportAngleSequenceStep({action:"SPEAK",by:"deadman",
  line:"Undertaker should hint that his career is slowing down and he might not have much time left. So he will defend the title like it's his last."},names);
 assert.match(promo,/Undertaker hinted.*and vowed to defend the title/);
 assert.doesNotMatch(promo,/should|“/);
 assert.equal(reportAngleSequenceStep({action:"ATTACK",by:"rival",to:"deadman",line:"Uses a steel chair"},names),
  "William Regal attacked The Undertaker with a steel chair.");
 assert.equal(reportAngleSequenceStep({action:"SPEAK",by:"deadman",lineKind:"DIALOGUE",line:"Rest in peace."},names),
  "The Undertaker spoke, saying “Rest in peace.”");
});

test("TV explains legacy rounding while current viewing estimates retain their precision",()=>{
 assert.match(tvAudienceContext(.10,125_000),/older rounded TV rating/);
 assert.match(tvAudienceContext(.08,131_000),/household share/);
});

test("a completed payoff reports both a big response and a quiet disappointment",()=>{
 const chapter={programmeId:"rivalry",sideA:"Champion",sideB:"Challenger",
  precedingMatches:2,precedingAngles:3,previousWinner:"A" as const,previousMatchWeek:2,currentWinner:"B" as const};
 assert.match(certifiedPayoffLine({...chapter,finaleCrowd:82})!,/crowd was with Champion and Challenger/);
 assert.match(certifiedPayoffLine({...chapter,finaleCrowd:43})!,/next programme an earlier turning point/);
 assert.equal(certifiedPayoffLine(chapter),null);
});

test("hybrid house styles contribute both tastes continuously and balanced retains market",()=>{
 const market:AudienceProfile={interest:50,loyalty:50,home:false,risk:50,workrate:50,stars:50};
 const base:CrowdBeat={crowd:65,position:0,kind:"MATCH",technical:35,spectacle:35,story:35,strength:35};
 const hybrid={workrate:50,entertainment:50,traditional:0,alternative:0};
 const run=(style:AudienceProfile["style"],beat:CrowdBeat)=>reactToShowCard({...market,style},[beat])[0]!.crowd;
 assert.equal(run({workrate:25,entertainment:25,traditional:25,alternative:25},base),run(undefined,base));
 assert.ok(run(hybrid,{...base,technical:95})>run(hybrid,base));
 assert.ok(run(hybrid,{...base,strength:95})>run(hybrid,base));
 assert.ok(Math.abs(run({...hybrid,workrate:51,entertainment:49},{...base,technical:95})-
  run({...hybrid,workrate:49,entertainment:51},{...base,technical:95}))<=.3);
});
