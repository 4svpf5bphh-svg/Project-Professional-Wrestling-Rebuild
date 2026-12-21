import assert from "node:assert/strict";
import test from "node:test";
import {planAiFinales} from "../src/db/ai-programmes.js";
import {cardWriter} from "../src/db/show-card-editor.js";
import {
 AI_PROGRAMME_BLUEPRINTS,bookAiProgrammeAngle,planAiProgrammeBeat,startAiProgramme,
 type AiProgramme,
} from "../src/domain/ai-programmes.js";
import {
 chooseAiWorldCard,programmeAiCard,type AiCardInput,type AiRosterCandidate,
} from "../src/domain/ai-world-card.js";
import {buildAiWorldCardSlots} from "../src/domain/ai-world-card-slots.js";
import {angleLocationsFor,anglePurposesFor} from "../src/domain/angle-scene.js";
import {normalizeBookableMatch} from "../src/domain/bookable-match.js";
import {MATCH_STIPULATIONS} from "../src/domain/match-stipulations.js";
import {PROGRAMME_PAYOFFS,certifiedFinaleDelivered} from "../src/domain/programme-finales.js";
import {inferProgrammeMatchLinks,validateNonRivalMatchLinks,validateProgrammeAngleLinks} from "../src/domain/programme-match-links.js";
import {SEGMENT_BOOKING_RULES} from "../src/domain/segment-booking.js";
import {STORY_BLUEPRINTS,matchesBlueprintBeat,storyBlueprint} from "../src/domain/story-blueprints.js";
import {SEGMENT_KINDS} from "../src/simulation/legacy/show-segments.js";
import {MATCH_INTENTS} from "../src/simulation/legacy/types.js";
import {FORMATS} from "../src/ui/card-editor-model.js";

const roster:AiRosterCandidate[]=Array.from({length:16},(_,i)=>({
 personId:"w"+i,contractId:"c"+i,bookingDivision:"MEN",weeklyCapacity:4,
 momentum:75-i,recognition:80-i,presentation:88-i,matchCraft:95-i*2,
 popularity:82-i,safety:85,fatigue:10,contractExpires:52,remainingDates:48,
 careerStage:i===0?"VETERAN":i===9?"PROSPECT":null,
}));
const identities=["WORKRATE","SPECTACLE","STAR_POWER","STORYTELLING"] as const;
const strategies=identities.flatMap(identity=>
 (["BUILD_STARS","PAY_OFF_RIVALRIES","SHOWCASE_HEADLINERS"] as const).map(focus=>({identity,focus})));
const tv={format:"TV",slotMinutes:120,targetMinutes:105,limitMinutes:116} as const;
const ppv={format:"PPV",slotMinutes:null,targetMinutes:110,limitMinutes:null} as const;
const base:AiCardInput={
 worldId:"world",worldSeed:"14",year:1,week:5,promotionId:"promotion",showId:"ai-card",
 roster,bookedShows:[],activeVenues:["venue"],eventType:"REGULAR",
 riskTolerance:75,matchQualityPreference:76,starPreference:73,programme:tv,tier:"GLOBAL",
};
const title={championshipId:"belt",holderId:"w0",bookingDivision:"MEN"} as const;
const readyCast=new Map(roster.map(person=>[person.personId,person]));
const won=(id:string,weekIndex:number)=>({
 id,format:"SINGLES" as const,weekIndex,won:true,opponentStrength:63,ratingStars:4,
 titleMatch:false,majorEvent:false,
});
const teams=[
 {teamId:"first",aId:"w0",bId:"w1"},{teamId:"second",aId:"w2",bId:"w3"},
 {teamId:"third",aId:"w4",bId:"w5"},
];

function assertComplement<T extends string>(catalogue:readonly T[],seen:ReadonlySet<string>,manual:readonly T[]){
 assert.deepEqual([...seen].sort(),catalogue.filter(value=>!manual.includes(value)).sort());
}

function assertLockPayload(slots:ReturnType<typeof buildAiWorldCardSlots>){
 const input={
  worldId:"world",promotionId:"promotion",showId:"ai-card",playerId:"owner",requestId:"delegate",
  expectedRevision:0,matches:slots.filter(slot=>slot.kind==="MATCH"),
  segments:slots.filter(slot=>slot.kind==="SEGMENT"),
  runningOrder:[...slots].sort((a,b)=>a.position-b.position).map(slot=>slot.slotId),
 };
 assert.doesNotThrow(()=>cardWriter(input,"LOCK"));
}

function programmeFixtures(){
 const started=new Map<string,AiProgramme>();
 for(const [index,strategy] of strategies.entries()){
  for(let variety=0;variety<3;variety++){
   const available=variety===1?roster.map(person=>({
    ...person,popularity:person.careerStage==="PROSPECT"?42:person.popularity,
   })):roster;
   for(let seed=1;seed<=25;seed++){
    const story=startAiProgramme({
     seed:String(seed),promotionId:"promotion-"+index,week:1,roster:available,strategy,
     titles:variety===2?[]:[title],contenders:[won("w1",0)],
     teams:variety===2?[]:teams,factions:variety===2?[]:[["w10","w11","w12"]],
     history:[],premiumSoon:true,preferVariety:false,
    });
    if(story&&!started.has(story.intent.blueprintId))started.set(story.intent.blueprintId,story);
   }
  }
 }
 return started;
}
const startedProgrammes=programmeFixtures();

test("AI-started blueprints reach contracted booking, linked-slot validation and eligible payoffs",()=>{
 const stories=startedProgrammes;
 assert.deepEqual([...stories.keys()].sort(),[...AI_PROGRAMME_BLUEPRINTS].sort());
 assertComplement(STORY_BLUEPRINTS.map(blueprint=>blueprint.id),new Set(stories.keys()),[
  "REDEMPTION","LOSING_STREAK","SLOW_BURN_VILLAIN","CORRUPTED_CHAMPION","DESCENT","VENDETTA","POWER_STRUGGLE",
  // These arcs require authority, private casting, a cleared absence, match stakes or a source bout.
  "THE_RETURN","MYSTERY_ATTACKER","CONTENDER_SERIES","LOSER_LEAVES_TOWN","LAST_STAND","RESPECT_EARNED",
 ]);
 const kinds=new Set<string>(),video=new Set<string>(),payoffs=new Set<string>();
 const bookedBlueprintBeats=new Set<string>();
 const remember=(payload:Record<string,unknown>)=>{
  kinds.add(String(payload.kind));
  if(payload.videoPurpose)video.add(String(payload.videoPurpose));
 };
 for(const [blueprint,programme] of stories){
  const options={programme,roster,week:5,nextPremium:null,premium:false,
   title:programme.championshipId?title:undefined,results:[won(programme.sideA[0]!,3)],strategy:strategies[0]!};
  const opening=planAiProgrammeBeat(options);
  assert.equal(opening?.kind,"ANGLE",blueprint);
  const stages=[
   options,
   {...options,programme:{...programme,angleCount:1}},
   {...options,programme:{...programme,angleCount:2,matchCount:1,lastCrowd:80,lastWinnerSide:"A"},premium:true},
   {...options,programme:{...programme,angleCount:2,matchCount:1,lastCrowd:80,lastWinnerSide:"B"},nextPremium:6},
   {...options,programme:{...programme,angleCount:2,matchCount:1,lastCrowd:38},results:[]},
  ];
  for(const state of stages){
   const beat=planAiProgrammeBeat(state);
   if(!beat)continue;
   if(beat.kind==="ANGLE"){
    const cast=new Map(readyCast);
    cast.delete(beat.angle.actorIds[0]!);
    assert.equal(bookAiProgrammeAngle(beat,cast,0),null,blueprint);
   }
   const card=chooseAiWorldCard({...base,creative:beat,establishedTeams:teams,
    programme:state.premium?ppv:tv,eventType:state.premium?"MAJOR":"REGULAR",
    strategy:state.strategy});
   assert.equal(card.status,"READY",blueprint);
   const programming=programmeAiCard({programme:state.premium?ppv:tv,matches:card.matches,
    primary:card.angle?.payload,roster});
   const slots=buildAiWorldCardSlots({...card,showId:base.showId,programming});
   assertLockPayload(slots);
   const linked=slots.filter(slot=>slot.programmeId===programme.programmeId);
   if(beat.kind==="ANGLE"||!beat.support)
    assert.equal(linked.length,1,`${blueprint} ${beat.kind} after ${state.programme.angleCount} angles`);
   else assert.equal(slots.filter(slot=>slot.payload.supportingProgrammeId===programme.programmeId).length,1,blueprint);
   const members=[...programme.sideA.map(personId=>({personId,side:"A" as const})),
    ...programme.sideB.map(personId=>({personId,side:"B" as const}))]
    .map(member=>({...member,programmeId:programme.programmeId,programmeFormat:programme.format}));
   for(const slot of linked){
    if(slot.kind==="SEGMENT"){
     validateProgrammeAngleLinks([{slotId:slot.slotId,programmeId:programme.programmeId,
      personIds:card.angle!.payload.participants.map(person=>person.personId)}],members);
     const scene=card.angle!.payload.scene!;
     assert.ok(anglePurposesFor(card.angle!.payload.kind).includes(scene.purpose),blueprint);
     assert.ok(angleLocationsFor(card.angle!.payload.kind).includes(scene.location),blueprint);
     for(const option of STORY_BLUEPRINTS.find(option=>option.id===blueprint)!.beats)
      if(option.type==="SEGMENT"&&option.kind===card.angle!.payload.kind&&option.purpose===scene.purpose)
       bookedBlueprintBeats.add(blueprint+"/"+option.id);
    }else{
     const payload=normalizeBookableMatch(slot.payload);
     const [a,b]=payload.sides.map(side=>side.participants.map(person=>person.personId));
     const links=programme.format==="RIVALRY"?
      inferProgrammeMatchLinks([{slotId:slot.slotId,sideA:a!,sideB:b!}],members):
      validateNonRivalMatchLinks([{slotId:slot.slotId,programmeId:programme.programmeId,
       personIds:payload.participants.map(person=>person.personId),tournament:false}],members);
     assert.deepEqual(links,[{slotId:slot.slotId,programmeId:programme.programmeId}],blueprint);
    }
   }
   for(const slot of slots){
    if(slot.kind==="SEGMENT")remember(slot.payload);
    if(!slot.payoff)continue;
    payoffs.add(slot.payoff);
    const match=slot.kind==="MATCH"?normalizeBookableMatch(slot.payload):null;
    const side=match?.scriptedWinnerSide;
    assert.ok(certifiedFinaleDelivered({
     kind:slot.kind,payoff:slot.payoff,payload:slot.payload,
     winnerSide:side==="A"||side==="B"?side:null,
     actualFinish:match?.plannedFinish,angleHappened:slot.payload.outcome==="HAPPENS",
    }),blueprint);
   }
  }
 }
 assertComplement(SEGMENT_KINDS,kinds,[
  "RESCUE","POST_MATCH_ASSAULT","TURN","CONTRACT_SIGNING","INTERFERENCE","DEBUT",
  "STABLE_INVITATION","STABLE_EXIT","STABLE_RECONCILIATION",
 ]);
 assertComplement(SEGMENT_BOOKING_RULES.VIDEO_PACKAGE.purposes,video,["DEBUT_HYPE","RETURN_HYPE","WRESTLER_HYPE","EVENT_PROMO"]);
 assertComplement(Object.keys(PROGRAMME_PAYOFFS),payoffs,["STIPULATION_SHOWDOWN","RECONCILIATION"]);
 assert.deepEqual([...bookedBlueprintBeats].sort(),[
  "BETRAYAL/hint","FACTION_CIVIL_WAR/power","GENERATIONS/legacy","GENERATIONS/challenge",
  "JEALOUSY/grudge","JEALOUSY/interrupt","MENTOR/teach","MENTOR/test","RESPECT/demand",
  "RESPECT/prove","TITLE_CHASE/build",
  "TITLE_CHASE/challenge","TITLE_CHASE/stakes","UNDERDOG/struggle","UNEASY_ALLIANCE/doubt",
 ].sort());
});

test("autonomous and delegated TV carry the Blueprint build intent and protect the later payoff",()=>{
 const programme:AiProgramme={...startedProgrammes.get("JEALOUSY")!,
  angleCount:2,matchCount:0,lastWeek:3,lastCrowd:72};
 const options={programme,roster,week:5,premium:false,nextPremium:null,
  title:undefined,results:[],strategy:strategies[0]!};
 const blueprint=storyBlueprint(programme.intent.blueprintId)!;
 const build=planAiProgrammeBeat(options);
 assert.ok(build?.kind==="MATCH"&&build.protected&&build.intent==="STORY");
 const tvCard=chooseAiWorldCard({...base,creative:build,strategy:options.strategy});
 assert.ok(tvCard.status==="READY");
 const slots=buildAiWorldCardSlots({...tvCard,showId:base.showId});
 assertLockPayload(slots);
 const booked=slots.find(slot=>slot.programmeId===programme.programmeId);
 assert.ok(booked);
 const match=normalizeBookableMatch(booked.payload);
 assert.equal(match.storyIntent,"KEEP_GOING");
 assert.equal(match.plannedFinish,"PROTECTED_FINISH");
 assert.equal(booked.payoff,undefined);
 assert.ok(blueprint.beats.some(beat=>beat.act==="BUILD"&&
  matchesBlueprintBeat(beat,{kind:"MATCH",matchIntent:match.intent})));
 const payoff=planAiProgrammeBeat({...options,week:6,premium:true,
  programme:{...programme,matchCount:1,lastFinish:match.plannedFinish}});
 assert.ok(payoff?.kind==="MATCH"&&payoff.payoff==="DECISIVE_MATCH"&&payoff.intent==="EPIC");
 const ppvCard=chooseAiWorldCard({...base,programme:ppv,eventType:"MAJOR",creative:payoff,strategy:options.strategy});
 assert.ok(ppvCard.status==="READY");
 const ppvSlots=buildAiWorldCardSlots({...ppvCard,showId:base.showId});
 assertLockPayload(ppvSlots);
 const finale=ppvSlots.find(slot=>slot.payoff==="DECISIVE_MATCH");
 assert.ok(finale);
 const finalMatch=normalizeBookableMatch(finale.payload);
 assert.equal(finalMatch.intent,"EPIC");
 assert.equal(finalMatch.storyIntent,undefined);
});

test("a saved solo video opening can be staged without claiming a feud",()=>{
 const blueprint=STORY_BLUEPRINTS.find(option=>option.id==="DESCENT")!;
 const programme:AiProgramme={...startedProgrammes.get("UNDERDOG")!,format:"SOLO",
  sideA:["w0"],sideB:[],intent:{blueprintId:blueprint.id,motivation:blueprint.motivation,
   audienceGoal:blueprint.desiredFeeling,destination:"Resolve the story"}};
 const beat=planAiProgrammeBeat({programme,roster,week:5,premium:false,nextPremium:null,
  title:undefined,results:[],strategy:strategies[0]!});
 assert.ok(beat?.kind==="ANGLE");
 const angle=bookAiProgrammeAngle(beat,readyCast,0);
 assert.equal(angle?.payload.kind,"VIDEO_PACKAGE");
 assert.equal(angle?.payload.videoPurpose,"WRESTLER_HYPE");
 assert.deepEqual(angle?.payload.targetIds,[]);
});

test("AI books its existing match intents and stipulations through generated and delegated validation",()=>{
 const intents=new Set<string>(),stipulations=new Set<string>(),layouts=new Set<string>();
 const check=(input:AiCardInput,rule?:"HARDCORE"|"TIMED_PURE")=>{
  const card=chooseAiWorldCard(input);
  assert.equal(card.status,"READY");
  const slots=buildAiWorldCardSlots({...card,showId:input.showId},
   rule?new Map([[title.championshipId,rule]]):undefined);
  assertLockPayload(slots);
  for(const slot of slots.filter(slot=>slot.kind==="MATCH")){
   const match=normalizeBookableMatch(slot.payload);
   assert.ok(match.participants.every(p=>readyCast.get(p.personId)?.contractId===p.contractId));
   intents.add(match.intent);
   stipulations.add(match.stipulation??"STANDARD");
   layouts.add(match.matchType==="BATTLE_ROYAL"?"BATTLE_ROYAL":
    match.matchType==="TAG"?"TAG":
    match.sides.length===4?"FOUR_WAY":match.sides.length===3?"TRIPLE_THREAT":"SINGLES");
   if(match.championshipId&&rule==="TIMED_PURE"){
    assert.ok(match.plannedLengthMinutes<=20);
    assert.equal(match.stipulation,undefined);
   }
  }
 };
 for(const [index,strategy] of strategies.entries())
  check({...base,showId:"tv-"+index,strategy,establishedTeams:teams,delegated:true,allowMultiWay:true,variety:true});
 for(const attraction of ["LADDER","CHAMBER","RUMBLE"] as const)
  check({...base,showId:attraction,programme:ppv,eventType:"MAJOR",attraction});
 check({...base,showId:"spectacle-triple",programme:ppv,eventType:"MAJOR",allowMultiWay:true,
  strategy:{identity:"SPECTACLE",focus:"SHOWCASE_HEADLINERS"}});
 for(const rule of ["HARDCORE","TIMED_PURE"] as const)
  check({...base,programme:ppv,eventType:"MAJOR",featuredPairs:[{
   ...title,kind:"SINGLES_TITLE",aId:"w0",bId:"w1",heat:90,
  }]},rule);
 const programme=startedProgrammes.get("JEALOUSY")!;
 const protectedBeat=planAiProgrammeBeat({programme:{...programme,angleCount:2},roster,week:4,
  premium:false,nextPremium:8,title:undefined,results:[],strategy:strategies[3]!});
 assert.ok(protectedBeat?.kind==="MATCH"&&protectedBeat.protected);
 check({...base,creative:protectedBeat,strategy:strategies[3]!});
 for(const strategy of [strategies[0]!,strategies[3]!]){
  const creative=planAiProgrammeBeat({programme:{...programme,angleCount:2},roster,week:6,
   premium:true,nextPremium:6,title:undefined,results:[],strategy});
  assert.ok(creative?.kind==="MATCH"&&creative.payoff==="DECISIVE_MATCH");
  check({...base,programme:ppv,eventType:"MAJOR",strategy,creative});
 }
 assertComplement(MATCH_INTENTS,intents,["DOMINANT"]);
 assertComplement(MATCH_STIPULATIONS.map(option=>option.value),stipulations,[
  "FACTION_WAR","STEEL_CAGE","TABLES","TLC","LAST_MAN_STANDING","IRON_MAN","FALLS_COUNT_ANYWHERE",
  "I_QUIT","FIRST_BLOOD","BACKSTAGE_BRAWL","CASKET",
 ]);
 assertComplement(FORMATS.map(format=>format.value),layouts,["TRIOS","FOUR_V_FOUR","FIVE_V_FIVE","MULTI_TEAM"]);
});

test("generated booking rejects illegal finishes, running order and finale labels before writes",async()=>{
 const card=chooseAiWorldCard({...base,showId:"invalid",programme:ppv,eventType:"MAJOR",attraction:"LADDER"});
 assert.equal(card.status,"READY");
 const slots=buildAiWorldCardSlots({...card,showId:"invalid"});
 const ladder=slots.find(slot=>slot.payload.stipulation==="LADDER");
 assert.ok(ladder);
 assert.throws(()=>buildAiWorldCardSlots({...card,showId:"invalid",matches:card.matches.map(match=>
  match.stipulation==="LADDER"?{...match,plannedFinish:"CLEAN_PIN"}:match)}),/finish.*not legal/i);
 const scene=programmeAiCard({programme:tv,matches:card.matches,roster})[0];
 assert.ok(scene);
 assert.throws(()=>buildAiWorldCardSlots({...card,showId:"invalid",programming:[scene,scene]}),/running order/i);
 await assert.rejects(()=>planAiFinales({query:async()=>assert.fail("Invalid finale must not reach SQL")},
  base.worldId,5,[{
   ...ladder,promotionId:base.promotionId,programmeId:"story",payoff:"RECONCILIATION",
  }]),/AI finale does not fit/);
});

test("an AI tag payoff respects the reserved PPV pairing and the signed appearance budget",()=>{
 const programme:AiProgramme={...startedProgrammes.get("RESPECT")!,format:"RIVALRY",championshipId:null,
  sideA:["w0","w1"],sideB:["w2","w3"],angleCount:2};
 const creative=planAiProgrammeBeat({programme,roster,week:5,premium:true,nextPremium:5,title:undefined,
  results:[],strategy:strategies[0]!});
 assert.ok(creative?.kind==="MATCH"&&creative.payoff==="DECISIVE_MATCH");
 const input={...base,programme:ppv,eventType:"MAJOR" as const,creative,delegated:true,
  roster:roster.map(person=>({...person,appearanceFee:100}))};
 const normal=chooseAiWorldCard(input);
 assert.equal(normal.status,"READY");
 assert.equal(normal.matches.at(-1)?.programmeId,programme.programmeId);
 const reserved=chooseAiWorldCard({...input,reservedPayoffs:[{a:programme.sideA,b:programme.sideB}]});
 const overBudget=chooseAiWorldCard({...input,appearanceRoom:200});
 assert.ok(reserved.status==="READY"&&overBudget.status==="READY");
 for(const card of [reserved,overBudget]){
  assert.ok(card.matches.every(match=>match.creativePayoff===undefined));
 }
 assert.ok(overBudget.matches.flatMap(match=>match.participants).length*100<=200);
});
