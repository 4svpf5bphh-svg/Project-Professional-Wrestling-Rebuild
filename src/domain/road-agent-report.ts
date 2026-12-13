/** Deterministic professional assessment of immutable match evidence.
 * Not a Ringside article. A report never describes unrecorded moves,
 * outcomes, unverified chemistry, or improvements to a scripted finish.
 */
import type {CompletedShowReceipt} from "./completed-show-receipt.js";
import {audienceResponseNote} from "./audience-reaction.js";
import type {RecordedMatchReportFact} from "../db/record-match-report-facts.js";
import type {WorldStaffMember} from "./world-staff.js";
export interface RoadAgentReport{
 reporter:string;staffId:string|null;headline:string;
 praise:string;concern:string;recommendation:string;
 strongestMatchId:string|null;reviewedMatches:number;
}
export function deriveRoadAgentReport(receipt:CompletedShowReceipt,
 facts:readonly RecordedMatchReportFact[],agent:WorldStaffMember|null):RoadAgentReport{
 if(facts.length!==receipt.matches.length||
  new Set(facts.map(x=>x.matchId)).size!==facts.length)
  throw new Error("Road Agent report requires complete verified match evidence");
 const matches=receipt.matches.map(m=>{
  const f=facts.find(x=>x.matchId===m.matchId);
  if(!f||!Number.isFinite(f.ratingStars)||!Number.isFinite(f.executionQuality))
   throw new Error("Missing certified match evidence for staff report");
  return {m,f};
 });
 const best=[...matches].sort((a,b)=>
  b.f.ratingStars-a.f.ratingStars||b.m.crowdResponse-a.m.crowdResponse)[0];
 // Review the actual production problem, not simply the lowest star rating.
 // A crowd-pleasing contest can still have poor execution, and the first
 // overrun on the card is not necessarily the most disruptive.
 const poorExecution=[...matches].sort((a,b)=>
  a.f.executionQuality-b.f.executionQuality||a.m.position-b.m.position)
  .find(x=>x.f.executionQuality<55);
 const injuries=matches.reduce((sum,x)=>sum+x.f.injuries.length,0);
 const linked=matches.filter(x=>(x.f.linkedProgrammes??0)>0).length;
 const highChem=matches.find(x=>x.f.chemistryModifier>=3);
 const lowChem=[...matches].sort((a,b)=>
  a.f.chemistryModifier-b.f.chemistryModifier||a.m.position-b.m.position)
  .find(x=>x.f.chemistryModifier<=-3);
 const reporter=agent?.name??"PPW House Road Agent";
 const voice=agent?.personality??"BALANCED";
 const experienced=agent!==null&&(agent.insight>=72||agent.craft>=78);
 const repetition=matches.find(x=>x.f.programmeSignal==="PROGRAMME_REPETITION");
 const readyButCold=matches.find(x=>x.f.executionQuality>=72&&x.m.crowdResponse<49);
 const loaded=experienced?matches.find(x=>x.f.actualMinutes>=20&&
  x.f.workload?.some(person=>person.fatigue>=65||person.wear>=72)):undefined;
 const bestCrowd=best?.m.crowdResponse??0;
 const mood=best?.f.ratingStars!==undefined&&best.f.ratingStars>=4?
  "was worth watching again":bestCrowd>=70?"got the room on its side":"showed promise";
 const finalMatch=matches.reduce((max,item)=>Math.max(max,item.m.position),-1);
 const opener=matches.reduce((min,item)=>Math.min(min,item.m.position),Infinity);
 const identify=(match:typeof matches[number]|undefined,fallback:string)=>{
  const facts=match?.f;
  if(facts?.sides?.length&&facts.personIds&&facts.participantNames){
   const names=new Map(facts.personIds.map((id,i)=>[id,facts.participantNames![i]]));
   const teams=facts.sides.map(side=>side.teamName??
    side.people.map(id=>names.get(id)).filter(Boolean).join(" & "));
   if(teams.every(Boolean))return teams.join(" vs ");
  }
  const names=match?.f.participantNames?.filter(Boolean)??[];
  return names.length>=2?names.join(" vs "):fallback;
 };
 const place=best?.m.position===finalMatch?
  identify(best,"the closing bout"):best?.m.position===opener?
  identify(best,"the opener"):identify(best,"a match in the middle of the card");
 // The public Show Breakdown already lists minutes and star ratings;
 // a colleague shouldn't read the scoreboard back to the promoter.

 const bestFinish=best?.m.actualFinish??null;
 const finishPoint=bestFinish==="SUBMISSION"?"The submission was a decisive finish.":
  bestFinish==="INJURY_STOPPAGE"?
   "An injury stoppage was never going to be a crowd-pleasing ending.":
  bestFinish==="RETRIEVAL"?"The ladder retrieval gave it a clear destination.":
  bestFinish==="TABLE_BREAK"?"The table-break finish gave it a clear payoff.":
  bestFinish==="TEN_COUNT"?"The ten-count gave the finish some finality.":
  bestFinish==="DISQUALIFICATION"?
   "That disqualification leaves business to settle.":"";
 const praise=best?(
  voice==="FRANK"?
   "Best thing we did was "+place+". It "+mood+
    ". That's the level the rest of the card needs to chase.":
  voice==="ECCENTRIC"?
   "I'd put a star next to "+place+". It "+mood+
    " — the sort of thing you want people remembering on the way home.":
  voice==="PATIENT"?
   "There's something we can build from in "+place+
    ". It "+mood+". Give that part of the show room to grow.":
  voice==="AMBITIOUS"?
   "Look at "+place+": it "+mood+
    ". Now imagine getting the rest of the card to that standard.":
  voice==="LOYAL"?
   "Credit to the crew on "+place+". It "+mood+
    ", and the people involved deserve to hear that.":
   "I'd build on "+place+". It "+mood+
    ". "+(finishPoint||"The audience had a reason to pay attention.")
 ):"We didn't have a contest to judge. I'd like a proper bell-to-bell bout on the next show.";
 const ranLong=[...matches].filter(x=>x.f.plannedMinutes!==undefined)
  .sort((a,b)=>
   (b.f.actualMinutes-b.f.plannedMinutes!)-
    (a.f.actualMinutes-a.f.plannedMinutes!)||
    a.m.position-b.m.position)
  .find(x=>x.f.actualMinutes-x.f.plannedMinutes!>=5);
 const boutName=(position:number)=>{
  const fallback=position===opener?"the opener":
   position===finalMatch?"the closing match":"the match at slot "+(position+1);
  return identify(matches.find(x=>x.m.position===position),fallback);
 };
 const worstLabel=poorExecution?boutName(poorExecution.m.position):"the match";
 const crowdedBout=(poorExecution?.f.participantNames?.length??0)>=3;
 const injuredNames=[...new Set(matches.flatMap(({f})=>f.injuries.flatMap(injury=>{
  const name=f.participantNames?.[f.personIds?.indexOf(injury.personId)??-1];
  return name?[name]:[];
 })))];
 const comeback=injuredNames.length?injuredNames.join(" and ")+" need a medical review. ":
  "We need to check on the injured talent. ";
 const concern=injuries>0?
  comeback+
   "Let Medical decide who is cleared before we make next week's promises.":
  ranLong?
   "We had "+boutName(ranLong.m.position)+" run "+
    (ranLong.f.actualMinutes-ranLong.f.plannedMinutes!)+
    " minutes longer than planned. That put the rest of the running order under pressure. "+
    "We can protect the booked match and still keep a better eye on the clock.":
  poorExecution?
   "I'd look again at "+worstLabel+". The work never found a comfortable rhythm. "+
   (crowdedBout?"The multi-person exchanges never settled into a clear shape.":
    "The execution did not match the wrestlers' potential."):
  lowChem?
   "I wasn't convinced by the chemistry in "+boutName(lowChem.m.position)+
    ". No need to blame anyone, but I wouldn't ask them to go longer next time.":
  repetition?"The Programme behind "+boutName(repetition.m.position)+" has been repeating its beats.":
  readyButCold?"The work in "+boutName(readyButCold.m.position)+
   " held up. The crowd stayed quiet, so I'd review the stakes and placement.":
  loaded?"We gave "+boutName(loaded.m.position)+" a long slot despite recorded fatigue or wear before the bell.":
   "Nobody gave me a major in-ring concern tonight. Let's keep that standard.";
 const recommendation=injuries>0?
  "Ask Medical who is cleared before the next card is locked. Keep injured talent out of the promised matches until that is confirmed.":
  ranLong?
   "Before the next show, review the timing of "+boutName(ranLong.m.position)+
   ". Give a longer bout the time it needs on the running sheet and tighten only unbooked transitions; don't sacrifice another scripted scene.":
  poorExecution?
   crowdedBout?
    "For "+worstLabel+", keep two wrestlers in focus at a time, plan clear handovers between exchanges, and reserve one clean closing stretch. Shorten the structure before adding more spots.":
    "If you revisit "+worstLabel+", give the wrestlers a cleaner, shorter structure: one opening exchange, one momentum swing and a clear finish. Let them build confidence before adding extra spots.":
  lowChem?
   "I would split up "+boutName(lowChem.m.position)+
   " for the next show. Try different opponents or change what each wrestler is asked to do before you revisit that match.":
  repetition?"Advance the Programme with an interview or a new stake. Give "+
   boutName(repetition.m.position)+" some breathing room.":
  readyButCold?"Try different stakes, a different slot, or fresh opponents before asking for the same match again.":
  loaded?"Keep the next physical appearance shorter and check what else they are working that week.":
  linked===0&&matches.length?
   bestCrowd>=70?"Build on "+place+" with a clear challenge or a character beat that gives the next appearance stakes.":
    "Give the performers fresh opponents or a short on-screen reason for the next match.":
  highChem?
   boutName(highChem.m.position)+" worked well. Reuse the pairing when there's a new reason for them to share the ring.":
  bestCrowd>=75&&best&&best.f.executionQuality>=72?
   "Keep the finish and pacing lessons from "+place+" for the next card. This one can stand on its own.":
  receipt.segments.length===0?
   "Put a short confrontation between the matches. Let the audience know why the next fight matters.":
   "Pick the story the crowd cared about most and give them a reason to tune in next week. We don't need five hooks when one good one will do.";
 const parting=voice==="FRANK"?" No need to dress it up.":
  voice==="PATIENT"?" Small improvements next week will add up.":
  voice==="ECCENTRIC"?" And give them one moment they'll argue about on the way out.":
  voice==="AMBITIOUS"?" Next week we raise the bar.":
  voice==="LOYAL"?"":"";
 const headline=voice==="FRANK"?"Here's what worked, and what didn't":
  voice==="ECCENTRIC"?"A word from behind the curtain":
  voice==="PATIENT"?"Building on tonight":
  voice==="AMBITIOUS"?"Where we go from here":
  voice==="LOYAL"?"Credit where it's due":
  bestCrowd>=75?"A show to build on":"A few notes before next week";
 const audience=matches.find(({m})=>m.audienceReaction&&
  ["FAMILIAR","ESCALATION","UNDERDOG","HEEL_HEAT","TIRED_CROWD","FLAT_MAIN_EVENT"].includes(m.audienceReaction.reason));
 const pushback=matches.find(({m})=>m.audienceReaction?.performers?.some(p=>p.kind==="PUSHBACK"));
 const next=injuries||ranLong||poorExecution?recommendation:
  pushback?boutName(pushback.m.position)+". The crowd resisted the push. Try a smaller spotlight or give the audience a clearer reason to get behind the act.":
  audience?boutName(audience.m.position)+". "+audienceResponseNote(audience.m.audienceReaction!):recommendation;
 return {reporter,staffId:agent?.staffId??null,
  headline,praise,concern,recommendation:next+parting,
  strongestMatchId:best?.m.matchId??null,reviewedMatches:matches.length};
}
