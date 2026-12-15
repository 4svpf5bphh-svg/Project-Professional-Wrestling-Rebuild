import {evaluateStaffCoverage,type RecentStaffVacancy} from "./staff-coverage.js";
import type {ShowTier} from "./legacy-show-economics.js";
import {type StaffRole} from "./world-staff.js";

export const RIGHT_HAND_CHARACTERS=["BRICK","SYBLE"] as const;
export type RightHandCharacter=(typeof RIGHT_HAND_CHARACTERS)[number];
export const RIGHT_HAND_CATEGORIES=[
 "MEDICAL","CONTRACT","BOOK","VENUE","PROGRAMME","STAFF","FINANCE","RESULTS"
] as const;
export type RightHandCategory=(typeof RIGHT_HAND_CATEGORIES)[number];
export type RightHandPreference={character:RightHandCharacter;editorialOptIn:boolean};
type Target={id:string};
export type RightHandEvidence=Partial<{
 MEDICAL:Target&{name:string;clearance:number};
 CONTRACT:Target&{name:string;person:string;dates:number|null;expires:number;wage:number;fee:number};
 BOOK:Target&{scheduled:boolean;venue:string|null;hasCard:boolean};
 VENUE:Target&{venue:string|null;name:string|null;capacity:number|null;demand:number|null;cost:number|null};
 PROGRAMME:Target&{heat:number;repetition:number;activities:number;direction:string|null;booked?:boolean;planned?:unknown;previous?:unknown;editorialContext?:{blueprint:string|null;format:string|null;cast:{name:string;side:string|null}[]}};
 STAFF:Target&{tier:ShowTier;grace:number|null;roles:{role:StaffRole;roleSlot:number}[];vacancies:RecentStaffVacancy[];bids:StaffRole[]};
 FINANCE:Target&{health:string;cash:number;net:number|null};
 RESULTS:Target&{crowd:number;attendance:number|null;demand:number|null;capacity:number|null;
  best:number|null;bestKind:"MATCH"|"ANGLE"|null;highlight?:{position:number;finish:string|null;winnerSide:string|null;
   cast:{name:string;side:string|null}[];weakest:number|null;slotCount:number}|null};
}>;
export type RightHandContinuity={category:"BACKSTAGE";state:"FOLLOW_UP";name:string;decision:string;status:string;result:string|null;due:number|null}|{category:"CONTRACT"|"PROGRAMME"|"STAFF";state:"SIGNED"|"DEVELOPED"|"FILLED"|"STILL_OPEN"};
export type RightHandAdvice={
 category:RightHandCategory;id:string;personId?:string;title:string;copy:string;detail:string;
};
export type RightHandBrief=RightHandPreference&{
 weekIndex:number;items:RightHandAdvice[];continuity?:string;archived?:boolean;
};

export function isRightHandCharacter(value:unknown):value is RightHandCharacter{
 return RIGHT_HAND_CHARACTERS.some(character=>character===value);
}

const dollars=(value:number)=>"$"+Math.round(value).toLocaleString("en-GB");
const num=(value:number)=>Math.round(value).toLocaleString("en-GB");
const weekLabel=(weekIndex:number)=>"Y"+(Math.floor(weekIndex/52)+1)+" W"+(weekIndex%52+1);

export function rightHandAdvice(e:RightHandEvidence,character:RightHandCharacter,
 weekIndex:number,alternates:readonly string[]=[],archived=false):RightHandAdvice[]{
 const brick=character==="BRICK";
 const items:RightHandAdvice[]=[];
 function add(category:RightHandCategory,target:Target,title:string,detail:string,
  brickCopy:string,sybleCopy:string,alternate?:[string,string],personId?:string){
  const voice=alternate&&alternates.includes(category)?alternate[brick?0:1]:brick?brickCopy:sybleCopy;
  items.push({category,id:target.id,title,copy:voice,detail,...(personId?{personId}:{})});
 }
 if(e.MEDICAL){
  const m=e.MEDICAL;
  add("MEDICAL",m,"Protect the card",
   m.name+" has a medical hold. The Medical Desk determines clearance.",
   "Get someone ready to cover "+m.name+". A good replacement today beats tearing up the card on the night.",
   "Line up cover for "+m.name+" before you promote the card. Keep the advertised match flexible until Medical clears it.",
   undefined,m.id);
 }
 if(e.CONTRACT){
  const c=e.CONTRACT;
  const noDates=c.dates===0;
  add("CONTRACT",c,noDates?"Review remaining dates":"Review a renewal",
   c.name+(noDates?" has no remaining dates.":" is signed through "+weekLabel(c.expires)+".")+
    " Current terms are "+dollars(c.wage)+" per week and "+dollars(c.fee)+" per appearance.",
   noDates?"If you need "+c.name+" for the next chapter, price the extra dates before you write the match in ink.":
    "Work out what you need "+c.name+" to do over the next few months. Then put a price on that job.",
   noDates?"Decide whether the next programme justifies extra dates for "+c.name+". Compare the cost with using someone already available.":
    "Before you negotiate with "+c.name+", compare the cost of keeping them with the coverage you already have on the roster.",
   ["Price the next few appearances first. Give "+c.name+" a longer deal only if there's a role beyond those dates.",
    "Map the dates you expect to need from "+c.name+" and use that plan to judge the commitment."],c.person);
 }
 if(e.BOOK){
  const b=e.BOOK;
  add("BOOK",b,"Plan the next card",
   b.hasCard?"The current draft has a card and still needs to be marked ready.":"The current draft has no card entries yet.",
   b.hasCard?"Read the card from the top. Make sure the opener earns its spot and the closer gives them a reason to come back.":
    "Start with the match you'd put on the poster. Build the rest of the card around it.",
   b.hasCard?"Check how the card builds from the opener to the closer. Give each segment a clear job before marking it ready.":
    "Choose the draw you want to sell first. Then give the supporting matches a reason to be there.",
   ["Sketch the last thing the crowd will see. Give the earlier matches enough room to get them there.",
    "Give the audience one clear reason to watch next week, then work back through the supporting segments."]);
 }
 if(e.VENUE){
  const v=e.VENUE,shortage=v.capacity!==null&&v.demand!==null&&v.demand>v.capacity;
  add("VENUE",v,"Review the venue",
   v.capacity===null?"The draft has no active venue.":
    (v.name??"The venue")+" seats "+num(v.capacity)+
    (v.demand===null?".":" against a forecast of "+num(v.demand)+"."),
   v.capacity===null?"Sort out the building before you promise a big night. Size it for the crowd you can draw.":
    shortage?"That room could leave sales at the door. Check the extra gate against the next room's hire cost.":
    "Look at a smaller room before you pay for empty seats. A full house earns its keep.",
   v.capacity===null?"Compare capacity and hire cost against your likely gate before committing to a venue.":
    shortage?"Model the additional ticket income before paying for a larger building. Check the available date as well as the capacity.":
    "Compare the gate and break-even point in a tighter room before taking on the larger hire cost.",
   v.capacity===null?undefined:["Start with the cheapest room that can handle the draw. Check whether the next step up pays for itself.",
    "Compare two venue options using the same ticket strategy before changing the building."]);
 }
 if(e.PROGRAMME){
  const p=e.PROGRAMME;
  const rhythm=(weekIndex+p.activities)%3;
  const brickBuild=archived?"Pick the next stake the crowd can see. Then save the big payoff for when the story earns it.":
   p.booked?"The next chapter is on the card. Give it enough room to land.":
   p.activities===0?"Give them one reason to want this fight. A challenge or an interview will do.":
   ["Show what’s at stake before you give away the finish.","Give one side something to answer for. Keep the big match in reserve.",
    "Let the next chapter change the balance. The payoff will mean more when somebody has something to lose."][rhythm]!;
  const sybleBuild=archived?"Use the current momentum for a specific next chapter. Let the audience see what changes if either side wins.":
   p.booked?"The next chapter is booked. Check where it sits and what the audience should take away.":
   p.activities===0?"Give the audience a reason to choose a side before asking them to buy the match.":
   ["Use the heat to introduce a stake the audience can follow.","Let the other side answer. Give both acts a reason to be in the story.",
    "Build anticipation for the payoff with one development the crowd will remember."][rhythm]!;
  add("PROGRAMME",p,"Plan the next chapter",
   !archived&&p.booked?"A chapter is on the current card.":p.repetition>=2?
    "The programme has repeated recent activity.":"The programme has active heat worth protecting.",
   p.repetition>=2?"Give this story a new beat. The same exchange again will take the edge off it.":
    brickBuild,
   p.repetition>=2?"Change the stakes or the format of the next chapter. Another repeat spends momentum without moving the story.":
    sybleBuild,
   ["Make the next chapter tell us something new about who's in it. Keep the big match in reserve.",
    "Give the next chapter a change the audience can name. Keep the payoff distinct from the build."]);
 }
 if(e.STAFF){
  const s=e.STAFF;
  const coverage=evaluateStaffCoverage({tier:s.tier,weekIndex,staffGraceUntilWeekIndex:s.grace,
   activeRoles:s.roles,recentVacancies:s.vacancies});
  const pending=coverage.vacancies.filter(v=>!s.bids.includes(v.role));
  const vacancy=pending.find(v=>v.uncovered>0)??pending[0];
  if(vacancy){
   const role=vacancy.role==="REFEREE"?"head of refereeing":vacancy.role.toLowerCase().replaceAll("_"," ");
   const payroll=e.FINANCE&&e.FINANCE.health!=="HEALTHY";
   add("STAFF",s,"Review staff coverage",
    coverage.filledRequiredSeats+" of "+coverage.requiredSeats+" required seats filled. Review "+role+
    (vacancy.graceCovered>0?" while cover is still in grace.":"."),
    payroll?"Get a price for the "+role+" vacancy before you commit. The weekly wage has to fit the cash we've got.":
     "Start with "+role+". Look for someone who can cover that work week in, week out.",
    payroll?"Get terms for the "+role+" seat and compare the weekly cost with your available cash before tendering.":
     "Review the "+role+" vacancy first. Compare candidate quality and the weekly wage before making an offer.");
  }
 }
 if(e.FINANCE){
  const f=e.FINANCE;
  add("FINANCE",f,"Check spending room",
   f.net!==null&&f.net<0?"Last week's net was −"+dollars(Math.abs(f.net))+".":"The promotion has a financial health warning.",
   "Keep enough back to run the next show. Check recurring wages and event costs before taking on another bill.",
   "Separate one-off event costs from weekly commitments before adjusting the spending plan. Protect the choices you need for the next card.",
   ["Check which costs come back next week. Save the cuts for bills you can change without weakening the card.",
    "Check the recurring commitments first and compare them with dependable income before taking on new costs."]);
 }
 if(e.RESULTS){
  const show=e.RESULTS;
  const gap=show.best===null?0:show.best-show.crowd;
  const bestKind=show.bestKind==="ANGLE"?"angle":"match";
  add("RESULTS",show,"After the final bell",
   "The certified crowd response was "+num(show.crowd)+
    (show.best===null?".":", with the strongest "+bestKind+" at "+num(show.best)+".")+
    (show.highlight?.cast.length?" Listed cast: "+show.highlight.cast.map(p=>p.name).join(", ")+".":""),
   gap>=8?"One "+bestKind+" got them much louder than the show as a whole. Look at where it sat and what the rest of the card asked the crowd to sit through.":
    "Read the card as a whole. Keep the ideas that held the room and give the next main event a clear reason for people to come back.",
   gap>=8?"Compare the strongest "+bestKind+" with the rest of the card. Check whether its placement gave the next segment a chance to hold that attention.":
    "Look at what carried attention across the card, then pick one hook to build on for next week's audience.",
   show.attendance!==null&&show.demand!==null&&show.attendance<show.demand?
    ["Check the difference between the gate and the forecast before you make the next show dearer.",
     "Compare actual attendance with the forecast before changing your venue or ticket strategy."]:undefined);
 }
 return items;
}

export function rightHandContinuityCopy(continuity:RightHandContinuity|undefined,character:RightHandCharacter){
 if(!continuity)return undefined;
 const brick=character==="BRICK";
 switch(continuity.state){
  case "FOLLOW_UP":{
   const result=continuity.result==="WIN"?"a win":continuity.result==="LOSS"?"another loss":
    continuity.result==="NO_WINNER"?"no decision":"no match this week";
   const agreement=continuity.decision==="TALK"?"You listened without promising a match.":
    continuity.status==="PROMISED"&&continuity.due!==null?"Appearance due "+weekLabel(continuity.due)+".":
    "Appearance promise "+continuity.status.toLowerCase()+".";
   return continuity.name+" raised a losing run · "+result+". "+agreement+" "+
    (brick?"Give the next outing a purpose.":"Check the dates before you commit another slot.");
  }
  case "SIGNED":return brick?"The contract we flagged last week has a signed next term. Build around the dates you've secured.":
   "The renewal flagged last week now has signed terms. Account for the secured dates in your next programme.";
  case "DEVELOPED":return brick?"The programme we flagged got another chapter. Keep an eye on how the next one builds from it.":
   "The programme from last week's briefing recorded another chapter. Use that development to plan the next beat.";
  case "FILLED":return brick?"The staff roster gained cover since last week. Check the coverage and the bill before the next hire.":
   "Staff coverage changed since last week. Review the new payroll and remaining requirements before making another offer.";
  case "STILL_OPEN":return brick?"That renewal is still on the desk. Check the dates before you build the card around it.":
   "The renewal from last week's briefing is still open. Keep the next card flexible while you review it.";
 }
}

export function rightHandName(character?:RightHandCharacter|null):string{
 return character==="BRICK"?"Brick":character==="SYBLE"?"Syble":"Your Right Hand";
}

export function rightHandLabel(character?:RightHandCharacter|null,topic?:string):string{
 const speaker=rightHandName(character);
 return topic?speaker+" · "+topic:speaker;
}

export function rightHandContractLead(character:RightHandCharacter|null,state:"POSITIVE"|"CAUTION"|"STRAIN"):string{
 if(character==="BRICK"){
  if(state==="STRAIN")return "Slow down, boss — look at the guaranteed bill and cash reserve before you put this on paper.";
  if(state==="CAUTION")return "Workable deal if you watch how often you book them. Keep an eye on the per-date cost.";
  return "Clean numbers, boss. This fits the books without boxing you in on future cards.";
 }
 if(character==="SYBLE"){
  if(state==="STRAIN")return "Pause before signing, darling — the fixed commitment and reserve hit are tight for your current books.";
  if(state==="CAUTION")return "Manageable on paper if you pace their dates. Compare likely usage against the full-dates ceiling.";
  return "Well-structured terms, darling. Your reserve and weekly room stay comfortable on these numbers.";
 }
 if(state==="STRAIN")return "Review the fixed guarantee, bonus and cash reserve impact before sending this offer.";
 if(state==="CAUTION")return "Manageable if appearances are paced; weigh likely usage against the full-dates maximum.";
 return "These terms fit your current weekly room and cash reserve.";
}

