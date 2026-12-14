import test from "node:test";
import assert from "node:assert/strict";
import {chooseAiManagedPromo,chooseAiWorldCard,chooseAiTitleChallenger,programmeAiCard,type AiRosterCandidate} from "../src/domain/ai-world-card.js";
import {showProgramme} from "../src/domain/show-delivery.js";
const roster=Array.from({length:22},(_,i):AiRosterCandidate=>({
 personId:"talent-"+String(i).padStart(2,"0"),contractId:"deal-"+i,
 bookingDivision:i%3===0?"WOMEN":"MEN",weeklyCapacity:7,
 popularity:85-i,recognition:88-i,momentum:82-i,
 presentation:84-i,matchCraft:81-i,
}));
const base={
 worldId:"w",worldSeed:"51",year:1,week:4,promotionId:"p",showId:"s",
 roster,bookedShows:[],activeVenues:["a","b"],eventType:"REGULAR" as const,
 riskTolerance:80,matchQualityPreference:75,starPreference:70,
};
test("Original ranked AI fills a real 2-5 match card with distinct contracted wrestlers and a strong main event",()=>{
 const card=chooseAiWorldCard(base);
 assert.equal(card.status,"READY");
 if(card.status!=="READY")return;
 assert.ok(card.matches.length>=3&&card.matches.length<=5);
 const members=card.matches.flatMap(x=>x.participants.map(p=>p.personId));
 assert.equal(members.length,card.matches.length*2);
 assert.equal(new Set(members).size,members.length);
 assert.ok(members.length<=10);
 assert.ok(card.matches.some(m=>m.bookingDivision==="WOMEN"));
 assert.ok(card.matches.some(m=>m.bookingDivision==="MEN"));
 assert.equal(card.matches.at(-1)?.mainEvent,true);
 assert.equal(card.matches.slice(0,-1).every(m=>!m.mainEvent),true);
 const push=(id:string)=>{const p=roster.find(x=>x.personId===id)!;return p.momentum*.4+p.popularity*.3+p.recognition*.2+p.presentation*.1;};
 const powers=card.matches.map(m=>m.participants.reduce((s,p)=>s+push(p.personId),0)/2);
 // A real card may elevate one of the three strongest bouts to headline;
 // the rest of the original ring-strength ordering still holds.
 assert.deepEqual(powers.slice(0,-1),[...powers.slice(0,-1)].sort((a,b)=>a-b));
 assert.ok(powers.at(-1)! >= [...powers].sort((a,b)=>b-a)[Math.min(2,powers.length-1)]!);
 for(const m of card.matches){
  assert.equal(m.participants.length,2);
  assert.equal(m.participants.every(x=>roster.find(p=>p.personId===x.personId)?.bookingDivision===m.bookingDivision),true);
  assert.ok(m.participants.some(p=>p.personId===m.scriptedWinner));
  assert.ok(m.plannedLengthMinutes>=3&&m.plannedLengthMinutes<=60);
  assert.ok(["CLEAN_PIN","FLASH_PIN","SUBMISSION","PROTECTED_FINISH"].includes(m.plannedFinish));
 }
 assert.deepEqual(card,chooseAiWorldCard({...base,roster:[...roster].reverse(),
  bookedShows:[...base.bookedShows].reverse(),activeVenues:["b","a"]}));
});
test("Major main event runs the original EPIC choice; booking repeat avoidance uses narrow recent history",()=>{
 const major=chooseAiWorldCard({...base,eventType:"MAJOR"});
 assert.equal(major.status,"READY");
 if(major.status!=="READY")return;
 assert.equal(major.matches.at(-1)?.intent,"EPIC");
 assert.equal(major.matches.at(-1)?.plannedLengthMinutes,28);
 const prior=chooseAiWorldCard(base);
 assert.equal(prior.status,"READY");
 if(prior.status!=="READY")return;
 const pair=prior.matches.at(-1)!.participants.map(x=>x.personId).sort().join(":");
 const altered=chooseAiWorldCard({...base,recentPairs:[pair]});
 assert.equal(altered.status,"READY");
 if(altered.status!=="READY")return;
 assert.ok(!altered.matches.some(m=>m.participants.map(x=>x.personId).sort().join(":")===pair) ||
  altered.matches.length!==prior.matches.length);
});

test("AI gives a developing talker an occasional managed scene using exactly the booked contracts",()=>{
 const card=chooseAiWorldCard(base);
 if(card.status!=="READY")throw Error("Expected a scouted card");
 const client=card.matches[0]!.participants[0]!,guide=card.matches[1]!.participants[0]!;
 const available=roster.map(p=>p.personId===client.personId?{...p,ownContract:true,presentation:73,momentum:75}:
  p.personId===guide.personId?{...p,ownContract:true,presentation:86,recognition:79}:p);
 const plan=(weekIndex:number,eligible=available)=>chooseAiManagedPromo({seed:"51",promotionId:"p",weekIndex,
  matches:card.matches,roster:eligible});
 const weeks=Array.from({length:32},(_,i)=>i);
 const selected=weeks.find(i=>plan(i)!==null)!;
 const candidate=plan(selected);
 assert.ok(candidate&&weeks.some(i=>plan(i)===null));
 assert.deepEqual(candidate.scene.participants,[guide,client]);
 assert.equal(candidate.scene.kind,"PROMO");
 assert.equal(plan(selected,available.map(p=>({...p,ownContract:false}))),null);
 assert.equal(plan(selected,available.map(p=>p.personId===guide.personId?{...p,managedClients:3}:p)),null);
});
test("recent certified singles use opens undercard places while preserving the featured championship",()=>{
 const first=chooseAiWorldCard(base);
 if(first.status!=="READY")throw Error("Expected a scouted card");
 const used=new Set(first.matches.flatMap(m=>m.participants.map(p=>p.personId)));
 const champion=first.matches.at(-1)!.participants;
 const feature={kind:"SINGLES_TITLE" as const,aId:champion[0]!.personId,bId:champion[1]!.personId,
  holderId:champion[0]!.personId,championshipId:"tv-title",heat:90};
 const results=[...used].flatMap(id=>[0,1,2].map(weekIndex=>({id,weekIndex,
  format:"SINGLES" as const,won:true,opponentStrength:60,ratingStars:3,titleMatch:false,majorEvent:false})));
 const baseline=chooseAiWorldCard({...base,featuredPairs:[feature]});
 const rotated=chooseAiWorldCard({...base,featuredPairs:[feature],recentResults:results});
 if(baseline.status!=="READY"||rotated.status!=="READY")throw Error("Expected two championship cards");
 const usedCount=(card:typeof rotated)=>card.matches.flatMap(m=>m.participants).filter(p=>used.has(p.personId)).length;
 assert.ok(usedCount(rotated)<usedCount(baseline));
 assert.equal(rotated.matches.at(-1)!.championshipId,"tv-title");
 assert.deepEqual(rotated,chooseAiWorldCard({...base,featuredPairs:[feature],recentResults:[...results].reverse()}));
});
test("AI honors World capacity, original division eligibility, live booking and short rosters",()=>{
 const min=chooseAiWorldCard({...base,roster:roster.slice(0,2)});
 assert.equal(min.status,"UNFILLED"); // mixed divisions; do not force unsafe mixed matchup
 const small=chooseAiWorldCard({...base,roster:roster.filter(x=>x.bookingDivision==="MEN").slice(0,2)});
 assert.equal(small.status,"READY");
 if(small.status==="READY")assert.equal(small.matches.length,1);
 const days=Array.from({length:7},(_,i)=>({showId:"busy-"+i,day:i+1,
  venueId:"a",personIds:[]}));
 assert.deepEqual(chooseAiWorldCard({...base,activeVenues:["a"],bookedShows:days}),
  {status:"UNFILLED",reason:"NO_VENUE_OR_DAY"});
 const blocked=chooseAiWorldCard({...base,roster:roster.map(p=>({...p,weeklyCapacity:1})),
  bookedShows:[{showId:"other",day:1,venueId:"b",personIds:roster.map(p=>p.personId)}]});
 assert.equal(blocked.status,"UNFILLED");
 assert.throws(()=>chooseAiWorldCard({...base,roster:[{...roster[0]!,presentation:NaN}]}),/Invalid/);
});

test("active hot programmes headline without changing existing human bookings; teams are not split into accidental singles opponents",()=>{
 const input={...base,featuredPairs:[{aId:"talent-04",bId:"talent-07",
  kind:"PROGRAMME" as const,programmeId:"feud-main",heat:94}],
  establishedPartners:[{aId:"talent-01",bId:"talent-02"}]};
 const card=chooseAiWorldCard(input);
 assert.equal(card.status,"READY");
 if(card.status!=="READY")return;
 const main=card.matches.at(-1)!;
 assert.equal(main.programmeId,"feud-main");
 assert.deepEqual(main.participants.map(p=>p.personId).sort(),["talent-04","talent-07"]);
 assert.ok(!card.matches.some(m=>m.participants.map(p=>p.personId).sort().join(":")==="talent-01:talent-02"));
 assert.deepEqual(card,chooseAiWorldCard({...input,roster:[...roster].reverse()}));
});
test("singles titles trump programmes on a major show only when the champion and challenger are available",()=>{
 const featured=[
  {aId:"talent-04",bId:"talent-07",kind:"PROGRAMME" as const,programmeId:"hot-feud",heat:100},
  {aId:"talent-01",bId:"talent-02",kind:"SINGLES_TITLE" as const,
   championshipId:"world-title",holderId:"talent-01",heat:75},
 ];
 const card=chooseAiWorldCard({...base,eventType:"MAJOR",featuredPairs:featured});
 assert.equal(card.status,"READY");
 if(card.status!=="READY")return;
 assert.equal(card.matches.at(-1)?.championshipId,"world-title");
 assert.equal(card.matches.at(-1)?.intent,"EPIC");
 assert.ok(card.matches.at(-1)?.participants.some(x=>x.personId==="talent-01"));
 const other=chooseAiWorldCard({...base,eventType:"MAJOR",featuredPairs:featured,
  bookedShows:[{showId:"conflict",day:1,venueId:"a",personIds:["talent-01"]}],
 });
 if(other.status==="READY")
  assert.ok(other.matches.every(m=>!m.championshipId)||
   other.matches.at(-1)?.championshipId==="world-title");
 assert.throws(()=>chooseAiWorldCard({...base,featuredPairs:[
  {aId:"talent-01",bId:"talent-02",kind:"SINGLES_TITLE" as const,
   championshipId:"belt",holderId:"talent-02",heat:50}]}),/Invalid canonical/);
});

test("delegated TV uses a proxy team and the PPV prefers the exact owner rivalry pairing",()=>{
 const establishedTeams=[
  {teamId:"first",aId:"talent-01",bId:"talent-02"},
  {teamId:"proxy",aId:"talent-04",bId:"talent-05"},
  {teamId:"rivals",aId:"talent-07",bId:"talent-08"},
 ];
 const payoff={a:["talent-08","talent-07"],b:["talent-02","talent-01"]};
 const input={...base,delegated:true,establishedTeams};
 const tag=(card:ReturnType<typeof chooseAiWorldCard>)=>card.status==="READY"?
  card.matches.find(match=>match.matchType==="TAG")?.participants.map(person=>person.personId).sort():undefined;
 assert.deepEqual(tag(chooseAiWorldCard({...input,reservedPayoffs:[payoff]})),
  ["talent-01","talent-02","talent-04","talent-05"]);
 assert.deepEqual(tag(chooseAiWorldCard({...input,eventType:"MAJOR",premiumPayoffs:[payoff]})),
  ["talent-01","talent-02","talent-07","talent-08"]);
 assert.deepEqual(tag(chooseAiWorldCard({...input,eventType:"MAJOR",premiumPayoffs:[payoff],
  roster:roster.filter(person=>person.personId!=="talent-08")})),
  ["talent-01","talent-02","talent-04","talent-05"]);
});

test("AI books two verified established teams together, without wrestler reuse or fabricated tag titles",()=>{
 const teams=[
  {teamId:"young-lions",aId:"talent-01",bId:"talent-02"},
  {teamId:"veterans",aId:"talent-04",bId:"talent-05"},
 ];
 const input={...base,establishedTeams:teams};
 const card=chooseAiWorldCard(input);
 assert.equal(card.status,"READY");
 if(card.status!=="READY")return;
 const tag=card.matches.find(m=>m.matchType==="TAG");
 assert.ok(tag);
 assert.equal(tag.family,"TEAMS");
 assert.equal(tag.participants.length,4);
 assert.deepEqual(tag.sides!.map(x=>x.participants.map(p=>p.personId)),
  [["talent-01","talent-02"],["talent-04","talent-05"]]);
 const ids=card.matches.flatMap(m=>m.participants.map(p=>p.personId));
 assert.equal(new Set(ids).size,ids.length);
 assert.ok(ids.length<=10);
 assert.ok(tag.sides![tag.scriptedWinnerSide==="A"?0:1]!.participants.some(
  x=>x.personId===tag.scriptedWinner));
 assert.deepEqual(card,chooseAiWorldCard({...input,
  roster:[...roster].reverse(),establishedTeams:[...teams].reverse()}));
});
test("AI may defend a real tag championship on a major show",()=>{
 const teams=[
  {teamId:"champions",aId:"talent-01",bId:"talent-02"},
  {teamId:"challengers",aId:"talent-04",bId:"talent-05"},
 ];
 const card=chooseAiWorldCard({...base,eventType:"MAJOR",
  establishedTeams:teams,tagTitles:[{championshipId:"tag-belt",
   holderTeamId:"champions",heat:92}]});
 assert.equal(card.status,"READY");
 if(card.status!=="READY")return;
 const main=card.matches.at(-1)!;
 assert.equal(main.matchType,"TAG");
 assert.equal(main.championshipId,"tag-belt");
 assert.equal(main.mainEvent,true);
 assert.equal(main.intent,"EPIC");
 const noDefender=chooseAiWorldCard({...base,eventType:"MAJOR",
  establishedTeams:teams,
  tagTitles:[{championshipId:"tag-belt",holderTeamId:"missing",heat:92}]});
 if(noDefender.status==="READY")
  assert.ok(noDefender.matches.every(m=>m.championshipId!=="tag-belt"));
});

test("AI signature matches reflect real creative identity and preserve scripted legality",()=>{
 const technical=chooseAiWorldCard({...base,
  strategy:{identity:"WORKRATE",focus:"PAY_OFF_RIVALRIES"}});
 const daring=chooseAiWorldCard({...base,
  strategy:{identity:"SPECTACLE",focus:"PAY_OFF_RIVALRIES"}});
 assert.equal(technical.status,"READY");assert.equal(daring.status,"READY");
 if(technical.status!=="READY"||daring.status!=="READY")return;
 assert.equal(technical.matches[0]!.intent,"TECHNICAL");
 assert.equal(daring.matches[0]!.intent,"HIGH_RISK");
 for(const card of [technical,daring]){
  const ids=card.matches.flatMap(m=>m.participants.map(p=>p.personId));
  assert.equal(new Set(ids).size,ids.length);
  assert.ok(card.matches.every(m=>m.participants.some(x=>x.personId===m.scriptedWinner)));
  assert.equal(card.matches.filter(m=>m.mainEvent).length,1);
 }
 assert.deepEqual(technical,chooseAiWorldCard({...base,
  strategy:{identity:"WORKRATE",focus:"PAY_OFF_RIVALRIES"},roster:[...roster].reverse()}));
});
test("a 13-week talent-building phase provides credible fresh opportunities",()=>{
 const newRoster=roster.map((p,i)=>i===15?
  {...p,popularity:55,recognition:75,momentum:80,matchCraft:80}:p);
 const ordinary=chooseAiWorldCard({...base,roster:newRoster});
 const growing=chooseAiWorldCard({...base,roster:newRoster,
  strategy:{identity:"STORYTELLING",focus:"BUILD_STARS"}});
 assert.equal(ordinary.status,"READY");assert.equal(growing.status,"READY");
 if(ordinary.status!=="READY"||growing.status!=="READY")return;
 const members=(card:typeof growing)=>card.status==="READY"?
  card.matches.flatMap(m=>m.participants.map(p=>p.personId)):[];
 assert.ok(members(growing).includes("talent-15"),
  "a verifiably improving undercard name can feature on an AI card");
 assert.ok(growing.matches.every(m=>m.participants.some(x=>x.personId===m.scriptedWinner)));
 assert.equal(new Set(members(growing)).size,members(growing).length);
 assert.deepEqual(growing,chooseAiWorldCard({...base,roster:[...newRoster].reverse(),
  strategy:{identity:"STORYTELLING",focus:"BUILD_STARS"}}));
});

test("quarterly headline objectives change the story but never force a human card",()=>{
 const focus=(focus:"BUILD_STARS"|"PAY_OFF_RIVALRIES"|"SHOWCASE_HEADLINERS",
  eventType:"REGULAR"|"MAJOR"="REGULAR")=>chooseAiWorldCard({...base,eventType,
   strategy:{identity:"WORKRATE",focus}});
 const rivalry=focus("PAY_OFF_RIVALRIES"),stars=focus("SHOWCASE_HEADLINERS"),
  ppv=focus("PAY_OFF_RIVALRIES","MAJOR");
 for(const outcome of [rivalry,stars,ppv])assert.equal(outcome.status,"READY");
 if(rivalry.status!=="READY"||stars.status!=="READY"||ppv.status!=="READY")return;
 assert.equal(rivalry.matches.at(-1)?.intent,"STORY");
 assert.equal(stars.matches.at(-1)?.intent,"SHOWCASE");
 assert.equal(ppv.matches.at(-1)?.intent,"EPIC");
 assert.equal(ppv.matches.at(-1)?.mainEvent,true);
});

// A vacant belt is awarded only by the real, certified bout outcome.
test("vacant singles title features actual eligible inaugural contestants",()=>{
 const featuredPairs=[{kind:"VACANT_SINGLES_TITLE" as const,
  aId:"talent-01",bId:"talent-02",championshipId:"vacant-belt",heat:90}];
 const result=chooseAiWorldCard({...base,eventType:"MAJOR",featuredPairs});
 assert.equal(result.status,"READY");
 if(result.status!=="READY")return;
 assert.equal(result.matches.at(-1)?.championshipId,"vacant-belt");
 assert.deepEqual(result.matches.at(-1)?.participants.map(p=>p.personId).sort(),
  ["talent-01","talent-02"]);
 assert.deepEqual(result,chooseAiWorldCard({...base,eventType:"MAJOR",
  featuredPairs,roster:[...roster].reverse()}));
});
test("vacant tag belt uses authentic teams but active title demands its holders",()=>{
 const teams=[{teamId:"a",aId:"talent-01",bId:"talent-02"},
  {teamId:"b",aId:"talent-04",bId:"talent-05"}];
 const booked=chooseAiWorldCard({...base,eventType:"MAJOR",
  establishedTeams:teams,tagTitles:[{championshipId:"vacant-tag",holderTeamId:null,heat:95}]});
 assert.equal(booked.status,"READY");
 if(booked.status==="READY"){
  assert.equal(booked.matches.at(-1)?.matchType,"TAG");
  assert.equal(booked.matches.at(-1)?.championshipId,"vacant-tag");
 }
 const blocked=chooseAiWorldCard({...base,eventType:"MAJOR",
  establishedTeams:teams,tagTitles:[{championshipId:"held-tag",holderTeamId:"absent",heat:95}]});
 if(blocked.status==="READY")assert.ok(blocked.matches.every(x=>x.championshipId!=="held-tag"));
});

test("inaugural tag title is eligible for scheduled TV but held belt defences remain major",()=>{
 const teams=[{teamId:"a",aId:"talent-01",bId:"talent-02"},
  {teamId:"b",aId:"talent-04",bId:"talent-05"}];
 const args={...base,eventType:"REGULAR" as const,week:1,establishedTeams:teams};
 const inaugural=chooseAiWorldCard({...args,tagTitles:[{
  championshipId:"vacant-tag",holderTeamId:null,heat:95
 }]});
 assert.equal(inaugural.status,"READY");
 if(inaugural.status==="READY"){
  const match=inaugural.matches.find(m=>m.championshipId==="vacant-tag");
  assert.equal(match?.matchType,"TAG");
  assert.equal(match?.plannedFinish,"CLEAN_PIN");
 }
 const defense=chooseAiWorldCard({...args,tagTitles:[{
  championshipId:"held-tag",holderTeamId:"a",heat:95
 }]});
 if(defense.status==="READY")assert.ok(defense.matches.every(m=>m.championshipId!=="held-tag"));
});
test("AI inaugural singles title plans a winner-producing clean finish",()=>{
 const card=chooseAiWorldCard({...base,eventType:"REGULAR",featuredPairs:[{
  kind:"VACANT_SINGLES_TITLE",aId:"talent-01",bId:"talent-02",
  championshipId:"vacant-singles",heat:90
 }]});
 assert.equal(card.status,"READY");
 if(card.status==="READY")
  assert.equal(card.matches.find(m=>m.championshipId==="vacant-singles")?.plannedFinish,"CLEAN_PIN");
});

test("hot active TV rivalry is not displaced by an optional inaugural tag title",()=>{
 const card=chooseAiWorldCard({...base,eventType:"REGULAR",week:1,
  featuredPairs:[{kind:"PROGRAMME",aId:"talent-01",bId:"talent-02",
   programmeId:"important-feud",heat:96}],
  establishedTeams:[{teamId:"team-a",aId:"talent-04",bId:"talent-05"},
   {teamId:"team-b",aId:"talent-07",bId:"talent-08"}],
  tagTitles:[{championshipId:"vacant-tag",holderTeamId:null,heat:88}]
 });
 assert.equal(card.status,"READY");
 if(card.status==="READY"){
  assert.equal(card.matches.some(m=>m.championshipId==="vacant-tag"),false);
  assert.deepEqual(card.matches.at(-1)?.participants.map(p=>p.personId).sort(),
   ["talent-01","talent-02"]);
 }
});

test("AI can crown a real tag title from legal temporary partnerships in teamless Genesis",()=>{
 const args={...base,week:1,eventType:"REGULAR" as const,
  establishedTeams:[],tagTitles:[{championshipId:"inaugural-tag",holderTeamId:null,
   heat:95}]};
 const card=chooseAiWorldCard(args);
 assert.equal(card.status,"READY");
 if(card.status!=="READY")return;
 const title=card.matches.find(m=>m.championshipId==="inaugural-tag");
 assert.ok(title,"A World without named teams still deserves a genuine inaugural title bout");
 assert.equal(title.matchType,"TAG");
 assert.equal(title.plannedFinish,"CLEAN_PIN",
  "An inaugural belt must not be declared after a protected non-finish");
 assert.equal(title.participants.length,4);
 assert.equal(new Set(title.participants.map(p=>p.personId)).size,4);
 assert.equal(card.matches.length,5,
  "Inaugural tag match must keep a full five-match AI broadcast, not displace the undercard");
 assert.ok(card.matches.every(x=>x.participants.length===(x.matchType==="TAG"?4:2)));
 assert.equal(new Set(card.matches.flatMap(x=>x.participants.map(p=>p.personId))).size,12);
 assert.ok(title.participants.every(p=>roster.some(r=>
  r.personId===p.personId&&r.contractId===p.contractId)));
 assert.ok(!("teamId" in title),"No ephemeral internal draft pair may enter a canonical match");
 const reversed=chooseAiWorldCard({...args,roster:[...roster].reverse()});
 assert.deepEqual(reversed,card,"Booked provisional entrants are deterministic");
 const notDue=chooseAiWorldCard({...args,week:2});
 if(notDue.status==="READY")
  assert.ok(notDue.matches.every(m=>m.championshipId!=="inaugural-tag"));
 const notEnough=chooseAiWorldCard({...args,roster:roster.slice(0,3)});
 if(notEnough.status==="READY")
  assert.ok(notEnough.matches.every(m=>m.championshipId!=="inaugural-tag"));
});
test("AI tag champions are real teams and may defend against new legal partners",()=>{
 const args={...base,eventType:"MAJOR" as const,
  establishedTeams:[{teamId:"holders",aId:"talent-01",bId:"talent-02"}],
  tagTitles:[{championshipId:"held-tag",holderTeamId:"holders",heat:90}]};
 const card=chooseAiWorldCard(args);
 assert.equal(card.status,"READY");
 if(card.status!=="READY")return;
 const title=card.matches.find(m=>m.championshipId==="held-tag");
 assert.ok(title,"The only established team still deserves a credible challenger");
 assert.equal(title.matchType,"TAG");
 assert.ok(title.sides!.some(side=>
  side.participants.map(p=>p.personId).sort().join("|")==="talent-01|talent-02"));
 assert.equal(new Set(title.participants.map(p=>p.personId)).size,4);
 const forged=chooseAiWorldCard({...args,establishedTeams:[],
  tagTitles:[{championshipId:"held-tag",holderTeamId:"holders",heat:90}]});
 if(forged.status==="READY")
  assert.ok(forged.matches.every(m=>m.championshipId!=="held-tag"),
   "A non-existent holding team can never enter a title defense");
});

test("AI contender deduplicates overlapping signed contract renewals",()=>{
 const double=[...roster,{...roster[4]!,contractId:"older-renewal"}];
 const args={roster:double,holderId:"talent-01",championshipId:"belt",
  worldSeed:"51",promotionId:"p",year:1,week:10,
  recentResults:[{id:"talent-04",format:"SINGLES" as const,weekIndex:9,
   won:true,opponentStrength:80,ratingStars:3.9,
   titleMatch:false,majorEvent:false}]};
 assert.equal(chooseAiTitleChallenger(args)?.personId,"talent-04");
 assert.equal(chooseAiTitleChallenger({...args,roster:[...double].reverse()})?.personId,
  "talent-04");
});
test("AI title rivals reward certified underdog wins over an unproven popularity leader",()=>{
 const evidence=[
  {id:"talent-19",format:"SINGLES" as const,weekIndex:7,won:true,
   opponentStrength:90,ratingStars:4.2,titleMatch:false,majorEvent:true},
  {id:"talent-19",format:"SINGLES" as const,weekIndex:6,won:true,
   opponentStrength:88,ratingStars:3.6,titleMatch:false,majorEvent:false},
  {id:"talent-02",format:"SINGLES" as const,weekIndex:7,won:false,
   opponentStrength:42,ratingStars:2.5,titleMatch:false,majorEvent:false}
 ];
 const input={roster,holderId:"talent-01",championshipId:"world-belt",
  worldSeed:"51",promotionId:"p",year:1,week:9,
  recentResults:evidence};
 assert.equal(chooseAiTitleChallenger(input)?.personId,"talent-19",
  "The strongest recent earned run outranks a famous wrestler without wins");
 assert.equal(chooseAiTitleChallenger({...input,roster:[...roster].reverse()})?.personId,
  "talent-19","Rival AI ranking is independent of roster insertion order");
 assert.ok(chooseAiTitleChallenger({...input,recentResults:[]}),
  "A new AI World with no certified results retains PPW's original legal fallback");
});

test("AI tag championship rewards a verified rising team rather than repeating a famous challenger",()=>{
 const named=[
  {teamId:"t-champ",aId:"talent-01",bId:"talent-02"},
  {teamId:"t-star",aId:"talent-04",bId:"talent-05"},
  {teamId:"t-risers",aId:"talent-16",bId:"talent-17"}
 ];
 const card=chooseAiWorldCard({...base,eventType:"MAJOR",
  establishedTeams:named,tagTitles:[{championshipId:"tag-belt",
   holderTeamId:"t-champ",heat:91,bookingDivision:"MEN"}],
  recentResults:[{id:"t-risers",format:"TAG",weekIndex:3,won:true,
   opponentStrength:94,ratingStars:4.4,titleMatch:false,majorEvent:true},
   {id:"t-star",format:"TAG",weekIndex:3,won:false,
    opponentStrength:38,ratingStars:2.7,titleMatch:false,majorEvent:false}]
 });
 assert.equal(card.status,"READY");
 if(card.status!=="READY")return;
 const tag=card.matches.find(x=>x.championshipId==="tag-belt");
 assert.ok(tag,"The genuine title holder must still defend");
 assert.equal(tag?.matchType,"TAG");
 assert.ok(tag!.participants.some(p=>p.personId==="talent-01"));
 assert.ok(tag!.participants.some(p=>p.personId==="talent-16"));
 assert.ok(tag!.participants.some(p=>p.personId==="talent-17"));
 assert.ok(tag!.participants.every(p=>!["talent-04","talent-05"].includes(p.personId)));
});


test("AI cannot drift away from its contracted weekly broadcast night",()=>{
 const weekly=chooseAiWorldCard({...base,contractedDay:5});
 assert.equal(weekly.status,"READY");
 if(weekly.status==="READY")assert.equal(weekly.schedule.day,5);
 const other=chooseAiWorldCard({...base,contractedDay:2});
 assert.equal(other.status,"READY");
 if(other.status==="READY")assert.equal(other.schedule.day,2);
 const premium=chooseAiWorldCard({...base,eventType:"MAJOR"});
 assert.equal(premium.status,"READY");
 if(premium.status==="READY")assert.ok([6,7].includes(premium.schedule.day),
  "A PPV keeps its independent weekend booking options");
 const grandfathered=chooseAiWorldCard({...base,contractedDay:5,eventType:"MAJOR"});
 assert.equal(grandfathered.status,"READY");
 if(grandfathered.status==="READY")assert.equal(grandfathered.schedule.day,5,
  "A pre-modern legacy television special is still contracted weekly TV");
 const blocked=chooseAiWorldCard({...base,contractedDay:5,
  activeVenues:["a"],bookedShows:[{showId:"other",day:5,venueId:"a",personIds:[]}]});
 assert.deepEqual(blocked,{status:"UNFILLED",reason:"NO_VENUE_OR_DAY"},
  "A fixed network day is never evaded by quietly choosing another night");
 assert.throws(()=>chooseAiWorldCard({...base,contractedDay:9}),/Invalid/);
});

test("flexible TV and PPVs try the next legal date when the seeded first venue has no available pair",()=>{
 const pair=roster.filter(p=>p.bookingDivision==="MEN").slice(0,2);
 const personIds=pair.map(p=>p.personId);
 for(const eventType of ["REGULAR","MAJOR"] as const){
  const event={...base,roster:pair,eventType,activeVenues:["a","b","c"]};
  const first=chooseAiWorldCard(event);
  assert.equal(first.status,"READY");
  if(first.status!=="READY")throw Error("Expected first date");
  const bookedShows=[
   {showId:"booked-tv",day:first.schedule.day,venueId:first.schedule.venueId,personIds},
   {showId:"rival-ppv",day:first.schedule.day,venueId:"away",personIds:[]},
  ];
  const alternative=chooseAiWorldCard({...event,bookedShows});
  assert.equal(alternative.status,"READY","A free venue alone is insufficient on the first date");
  if(alternative.status!=="READY")throw Error("Expected legal alternate date");
  assert.notEqual(alternative.schedule.day,first.schedule.day);
  assert.deepEqual(alternative,chooseAiWorldCard({...event,bookedShows:[...bookedShows].reverse(),
   roster:[...pair].reverse(),activeVenues:[...event.activeVenues].reverse()}));
  assert.deepEqual(chooseAiWorldCard({...event,bookedShows,contractedDay:first.schedule.day}),
   {status:"UNFILLED",reason:"NO_ELIGIBLE_PAIR"});
  assert.equal(chooseAiWorldCard({...event,bookedShows,
   excludedDays:[alternative.schedule.day]}).status,"READY");
 }
});

test("AI spreads limited contracted dates across the term before filling more undercard matches",()=>{
 const deals=roster.slice(0,18).map((person,i)=>({
  ...person,remainingDates:4+(i%3),contractExpires:12,
 }));
 let appearances=0;
 for(let week=1;week<=13;week++){
  const card=chooseAiWorldCard({...base,week,roster:deals.filter(p=>p.remainingDates>0)});
  assert.equal(card.status,"READY","A limited-date roster must still have a match in week "+week);
  if(card.status!=="READY")continue;
  const participants=card.matches.flatMap(match=>match.participants);
  if(week===1)assert.equal(participants.length,6);
  for(const p of participants){
   const deal=deals.find(x=>x.contractId===p.contractId)!;
   assert.ok(deal.remainingDates>0);
   deal.remainingDates--;
   appearances++;
  }
 }
 assert.ok(appearances>=52,"A smaller card still books multiple matches through the term");
});

test("a cash-constrained show books an affordable pair before discretionary undercard",()=>{
 const priced=roster.map((p,i)=>({...p,appearanceFee:i<3?50:1000}));
 const result=chooseAiWorldCard({...base,roster:priced,appearanceRoom:100});
 assert.equal(result.status,"READY");
 if(result.status!=="READY")return;
 assert.equal(result.matches.length,1);
 assert.equal(result.matches[0]!.participants.reduce((sum,p)=>
  sum+priced.find(x=>x.personId===p.personId)!.appearanceFee,0),100);
});

test("AI follows certified breakout opportunities without extra appearances or displacing titles",()=>{
 const featuredPairs=[{aId:"talent-01",bId:"talent-02",kind:"SINGLES_TITLE" as const,championshipId:"title",holderId:"talent-01",heat:90}];
 for(const kind of ["TAG_BREAKOUT","VETERAN_OFFER","MIC_BREAKOUT"] as const){
  const card=chooseAiWorldCard({...base,featuredPairs,incident:{kind,personId:"talent-19",partnerId:"talent-20"}});
  assert.equal(card.status,"READY");
  if(card.status!=="READY")continue;
  assert.equal(card.matches.at(-1)?.championshipId,"title");
  const ids=card.matches.flatMap(m=>m.participants.map(p=>p.personId));
  assert.equal(ids.length,new Set(ids).size);assert.ok(ids.length<=10);
  if(kind==="TAG_BREAKOUT")assert.ok(card.matches.some(m=>m.matchType==="TAG"&&m.sides?.some(s=>s.participants.map(p=>p.personId).sort().join(",")==="talent-19,talent-20")));
  if(kind==="VETERAN_OFFER")assert.ok(card.matches.some(m=>m.participants.map(p=>p.personId).sort().join(",")==="talent-19,talent-20"));
  if(kind==="MIC_BREAKOUT"){
   assert.equal(card.incidentPromo?.actorIds[0],"talent-19");
   assert.ok(ids.includes("talent-19"));
  }
 }
});

test("An AI unification booking keeps the exact eligible champions and uses a decisive finish",()=>{
 const challenge={kind:"SINGLES_TITLE" as const,aId:"talent-01",bId:"talent-02",
  holderId:"talent-01",championshipId:"territory",championshipContest:"UNIFICATION" as const,heat:75};
 const card=chooseAiWorldCard({...base,featuredPairs:[challenge]});
 assert.equal(card.status,"READY");
 if(card.status!=="READY")return;
 const title=card.matches.find(x=>x.championshipId==="territory");
 assert.equal(title?.championshipContest,"UNIFICATION");
 assert.equal(title?.plannedFinish,"CLEAN_PIN");
 assert.deepEqual(title?.participants.map(x=>x.personId).sort(),["talent-01","talent-02"]);
 const injured=chooseAiWorldCard({...base,featuredPairs:[challenge],
  roster:roster.filter(p=>p.personId!=="talent-02")});
 assert.equal(injured.status,"READY");
 if(injured.status==="READY")assert.ok(injured.matches.every(x=>x.championshipId!=="territory"));
});


test("AI depth adapts to the signed slot, with same-cast angles and a legal disrupted fallback",()=>{
 const grid=(offerCode:string,available=roster,appearanceRoom?:number)=>{
  const programme=showProgramme({bookingClass:"REGULAR",tier:"GLOBAL",offerCode});
  const card=chooseAiWorldCard({...base,roster:available,tier:"GLOBAL",
   programme,appearanceRoom,contractedDay:3});
  if(card.status!=="READY")throw Error("Expected an eligible card");
  return {programme,card,angles:programmeAiCard({programme,matches:card.matches,roster:available})};
 };
 const long=grid("BROADCAST_GLOBAL");
 const short=grid("BROADCAST_INDIE");
 assert.equal(long.card.schedule.day,3);
 assert.ok(long.card.matches.length>short.card.matches.length);
 assert.ok(long.card.matches.length<=8&&short.card.matches.length<=4);
 assert.ok(long.angles.length>0);
 const box=new Set(long.card.matches.flatMap(match=>match.participants.map(p=>p.personId)));
 assert.ok(long.angles.every(angle=>angle.participants.every(p=>box.has(p.personId))));
 assert.equal(box.size,long.card.matches.flatMap(match=>match.participants).length);
 const disrupted=grid("BROADCAST_GLOBAL",roster.filter(p=>p.bookingDivision==="MEN").slice(0,2)
  .map(p=>({...p,appearanceFee:1000})),0);
 assert.equal(disrupted.card.matches.length,1);
 assert.ok(disrupted.angles.length<=1);
 assert.ok(disrupted.angles.every(angle=>angle.participants.every(p=>
  disrupted.card.matches[0]!.participants.some(person=>person.personId===p.personId))));
});


test("a thin televised roster spends scarce dates on more programme when no tag attraction is owed",()=>{
 const programme=showProgramme({bookingClass:"REGULAR",tier:"INDEPENDENT",offerCode:"BROADCAST_INDIE"});
 const available=roster.filter(person=>person.bookingDivision==="MEN").slice(0,8)
  .map(person=>({...person,remainingDates:2,contractExpires:6}));
 const establishedTeams=[{teamId:"one",aId:available[0]!.personId,bId:available[1]!.personId},
  {teamId:"two",aId:available[2]!.personId,bId:available[3]!.personId}];
 const card=chooseAiWorldCard({...base,programme,tier:"INDEPENDENT",roster:available,establishedTeams});
 if(card.status!=="READY")throw Error("The four affordable dates can stage a programme");
 assert.equal(card.matches.length,2);
 assert.ok(card.matches.every(match=>match.participants.length===2));
});

test("the AI exchanges a costly discretionary attraction for two affordable legal bouts",()=>{
 const programme=showProgramme({bookingClass:"REGULAR",tier:"INDEPENDENT",offerCode:"BROADCAST_INDIE"});
 const available=roster.filter(person=>person.bookingDivision==="MEN").slice(0,6)
  .map((person,index)=>({...person,appearanceFee:index<2?500:100,
   recognition:index<2?99:55,popularity:index<2?99:55,momentum:index<2?99:55}));
 const card=chooseAiWorldCard({...base,programme,tier:"INDEPENDENT",roster:available,appearanceRoom:650});
 assert.equal(card.status,"READY");
 if(card.status!=="READY")return;
 assert.equal(card.matches.length,2);
 const participants=card.matches.flatMap(match=>match.participants);
 assert.equal(new Set(participants.map(p=>p.personId)).size,4);
 assert.ok(participants.every(p=>available.find(x=>x.personId===p.personId)?.appearanceFee===100));
});

test("limited dates can cover a second match on a thin card without double-booking anyone",()=>{
 const programme=showProgramme({bookingClass:"REGULAR",tier:"INDEPENDENT",offerCode:"BROADCAST_INDIE"});
 const available=roster.filter(person=>person.bookingDivision==="MEN").slice(0,8)
  .map(person=>({...person,remainingDates:2,contractExpires:6}));
 const input={...base,week:4,programme,tier:"INDEPENDENT" as const,contractedDay:3,
  bookedShows:[{showId:"other-show",day:3,venueId:"b",personIds:[available[0]!.personId]}]};
 const card=chooseAiWorldCard({...input,roster:available});
 assert.equal(card.status,"READY");
 if(card.status!=="READY")return;
 assert.equal(card.matches.length,2);
 assert.ok(card.matches.every(m=>m.participants.every(p=>p.personId!==available[0]!.personId)));
 const disrupted=chooseAiWorldCard({...input,roster:available.slice(0,4)});
 assert.equal(disrupted.status,"READY");
 if(disrupted.status==="READY")assert.equal(disrupted.matches.length,1);
});

test("certified lineup history preserves teams, rotates tag opponents and decays within eight weeks",()=>{
 const men=roster.filter(p=>p.bookingDivision==="MEN");
 const teams=Array.from({length:4},(_,i)=>({teamId:"ranked"+i,aId:men[i*2]!.personId,bId:men[i*2+1]!.personId}));
 const input={...base,week:11,establishedTeams:teams};
 const usual=chooseAiWorldCard(input);
 if(usual.status!=="READY")throw Error("Expected a tag card");
 const tag=usual.matches.find(m=>m.sides?.some(s=>s.participants.length===2))!;
 const sides=tag.sides!.map(s=>s.participants.map(p=>p.personId));
 const history=[9,8,7,6].map(weekIndex=>({weekIndex,sides,featured:false}));
 const rotated=chooseAiWorldCard({...input,certifiedLineups:history});
 if(rotated.status!=="READY")throw Error("Expected a rotated tag card");
 const alternate=rotated.matches.find(m=>m.matchType==="TAG")!;
 assert.notDeepEqual(alternate.sides,tag.sides);
 const title=chooseAiWorldCard({...input,eventType:"MAJOR",certifiedLineups:history,
  tagTitles:[{championshipId:"tag-belt",heat:95,holderTeamId:teams[0]!.teamId,bookingDivision:"MEN"}]});
 assert.ok(title.status==="READY"&&title.matches.some(m=>m.championshipId==="tag-belt"&&
  m.sides?.some(s=>s.participants.some(p=>p.personId===teams[0]!.aId))));
 const stale=chooseAiWorldCard({...input,certifiedLineups:history.map(m=>({...m,weekIndex:1}))});
 assert.deepEqual(stale,usual);
});

test("same cast in different teams or in singles has a distinct history key",async()=>{
 const {aiBookingHistory}=await import("../src/domain/ai-booking-history.js");
 const history=aiBookingHistory([{weekIndex:7,sides:[["a:b","c"],["a","b:c"]],featured:false},
  {weekIndex:6,sides:[["a:b"],["c"],["d"]],featured:false}],8);
 assert.equal(history.repeat([["b:c","a"],["c","a:b"]]),1);
 assert.equal(history.repeat([["c","a"],["b:c","a:b"]]),0);
 assert.equal(history.repeat([["a:b"],["c"]]),0);
 assert.equal(history.repeat([["c"],["d"],["a:b"]]),.875);
 assert.equal(history.exposure("c"),1.875);
 const men=roster.filter(p=>p.bookingDivision==="MEN").slice(0,2);
 const fallback=chooseAiWorldCard({...base,roster:men,certifiedLineups:[{
  weekIndex:2,sides:men.map(p=>[p.personId]),featured:false,
 }]});
 assert.ok(fallback.status==="READY"&&fallback.matches.length===1);
});

import {advertisedAttraction,premiumBilling} from "../src/domain/ai-attractions.js";
import {readCanonicalMatchLayout,requireSupportedScoringLayout} from "../src/domain/match-sides.js";
const special={...base,attraction:"RUMBLE" as const,eventType:"MAJOR" as const,
 programme:showProgramme({tier:"GLOBAL",bookingClass:"PREMIUM"}),week:5,contractedDay:6,
 roster:Array.from({length:35},(_,i)=>({...roster[0]!,personId:"p"+i,contractId:"c"+i,
  weeklyCapacity:1,appearanceFee:100,safety:80,remainingDates:1,fatigue:10}))};
test("Only the original advertised edition promises an attraction",()=>{
 const id="calendar-default-ppv-royal-rumble";
 assert.equal(advertisedAttraction("WWE",id,"Royal Rumble"),"RUMBLE");
 assert.equal(advertisedAttraction("WWE",id,"New Year"),undefined);
 assert.equal(advertisedAttraction("Other",id,"Royal Rumble"),undefined);
 assert.equal(advertisedAttraction("WWE","custom","Royal Rumble"),undefined);
});
test("Rumble books the largest supported rested field on the actual date and authors eliminations",()=>{
 const full=chooseAiWorldCard(special);
 assert.equal(full.status,"READY");
 if(full.status!=="READY")return;
 assert.equal(full.matches.at(-1)!.participants.length,30);
 const limited={...special,appearanceRoom:800,roster:special.roster.slice(0,13).map((p,i)=>({...p,
  fatigue:i===1?89:5,remainingDates:i===2?0:1,bookingDivision:i===3?"MEN" as const:"WOMEN" as const})),
  bookedShows:[{showId:"rival",day:6,venueId:"b",personIds:["p0"]},{showId:"other",day:2,venueId:"b",personIds:["p4"]}]};
 const result=chooseAiWorldCard(limited);
 assert.equal(result.status,"READY");
 if(result.status!=="READY")return;
 assert.deepEqual(chooseAiWorldCard({...limited,roster:[...limited.roster].reverse()}),result);
 const field=readCanonicalMatchLayout(result.matches.at(-1));
 assert.equal(requireSupportedScoringLayout(field),"BATTLE_ROYAL");
 assert.equal(field.participants.length,8);
 assert.equal(field.eliminationOrder.length,7);
 assert.ok(!field.eliminationOrder.includes(field.scriptedWinnerSide!));
 assert.ok(field.participants.every(p=>Number(p.personId.slice(1))>=5));
 assert.equal(new Set(result.matches.flatMap(m=>m.participants.map(p=>p.personId))).size,8);
 const fallback=chooseAiWorldCard({...limited,appearanceRoom:500});
 assert.equal(fallback.status,"READY");
 if(fallback.status==="READY"){
  assert.match(premiumBilling("Royal Rumble","RUMBLE",fallback.matches),/insufficient/);
  fallback.matches.forEach(readCanonicalMatchLayout);
 }
});
test("Replacement elimination and ladder fields obey different finish and risk rules",()=>{
 for(const attraction of ["CHAMBER","LADDER"] as const){
  const result=chooseAiWorldCard({...special,attraction});
  assert.equal(result.status,"READY");
  if(result.status!=="READY")continue;
  const main=result.matches.at(-1)!;
  const layout=readCanonicalMatchLayout(main);
  assert.equal(requireSupportedScoringLayout(layout),"FOUR_WAY");
  assert.equal(layout.eliminationOrder.length,attraction==="CHAMBER"?3:0);
  assert.equal(main.plannedFinish,attraction==="CHAMBER"?"CLEAN_PIN":"RETRIEVAL");
 }
});

import {defaults,regularNight,seriesDue} from "../src/domain/show-calendar.js";
test("alternating identities keep distinct nights until a fixed slot overrides both",()=>{
 for(const [name,days] of [["WWE",[1,5]],["AEW",[3,6]]] as const){
  const series=defaults(name,1,4);
  for(let i=0;i<13;i++){
   const due=series.find(s=>s.eventType==="REGULAR"&&seriesDue(s,i))!;
   assert.equal(regularNight(name,due.seriesId,null),days[i%2]);
   assert.equal(regularNight(name,due.seriesId,7),7);
  }
 }
 assert.equal(regularNight("WWE","custom",null,{custom:2}),2);
 assert.equal(regularNight("WWE","custom",4,{custom:2}),4);
 assert.equal(regularNight("Other",null,null,{"":3}),3);
});

test("delegation books a vacant tag title between eligible established teams in the same division",()=>{
 const teams=[
  {teamId:"unmatched",aId:"talent-00",bId:"talent-03"},
  {teamId:"men-a",aId:"talent-01",bId:"talent-02"},
  {teamId:"men-b",aId:"talent-04",bId:"talent-05"},
 ];
 const args={...base,week:1,delegated:true,establishedTeams:teams,
  tagTitles:[{championshipId:"vacant",holderTeamId:null,heat:80}]};
 const title=chooseAiWorldCard(args);
 assert.ok(title.status==="READY");
 const tag=title.matches.find(m=>m.championshipId==="vacant");
 assert.equal(tag?.matchType,"TAG");
 assert.deepEqual(tag?.sides?.map(s=>s.participants.map(p=>p.personId)),
  [["talent-01","talent-02"],["talent-04","talent-05"]]);
 const ordinary=chooseAiWorldCard({...args,tagTitles:[]});
 assert.ok(ordinary.status==="READY"&&ordinary.matches.some(m=>m.matchType==="TAG"));
 for(const restricted of [
  {establishedTeams:teams.slice(0,2)},
  {protectedProgrammePairs:[["talent-01","talent-04"]] as const},
  {roster:roster.map(p=>p.personId==="talent-04"?{...p,remainingDates:0}:p)},
  {appearanceRoom:300,roster:roster.map(p=>({...p,appearanceFee:100}))},
 ]){
  const result=chooseAiWorldCard({...args,...restricted});
  assert.ok(result.status==="READY"&&result.matches.every(m=>m.matchType!=="TAG"));
 }
});

test("a compact delegated premium card can stage a standard three-way when the field fits",()=>{
 const smallRoster=roster.filter(p=>p.bookingDivision==="MEN").slice(0,5).map(p=>({...p,appearanceFee:100}));
 const args={...base,roster:smallRoster,delegated:true,allowMultiWay:true,appearanceRoom:500,
  eventType:"MAJOR" as const,strategy:{identity:"SPECTACLE",focus:"PAY_OFF_RIVALRIES"} as const,
  programme:showProgramme({bookingClass:"PREMIUM",tier:"INDEPENDENT",seriesName:"Crossroads"})};
 const booked=chooseAiWorldCard(args);
 assert.ok(booked.status==="READY");
 const match=booked.matches.find(m=>m.matchType==="MULTI_PERSON");
 assert.equal(match?.sides?.length,3);
 assert.equal(match?.plannedFinish,"CLEAN_PIN");
 assert.equal(match?.stipulation,undefined);
 assert.equal(booked.matches.length,2);
 assert.equal(new Set(booked.matches.flatMap(m=>m.participants.map(p=>p.personId))).size,5);
 for(const restricted of [
  {appearanceRoom:400},
  {roster:smallRoster.map(p=>({...p,fatigue:60}))},
  {roster:smallRoster.map((p,i)=>i===4?{...p,remainingDates:1,contractExpires:12}:p)},
  {eventType:"REGULAR" as const,programme:showProgramme({bookingClass:"REGULAR",tier:"INDEPENDENT",seriesName:"Flagship"})},
 ]){
  const safe=chooseAiWorldCard({...args,...restricted});
  assert.ok(safe.status==="READY"&&safe.matches.every(m=>m.matchType!=="MULTI_PERSON"));
 }
});
