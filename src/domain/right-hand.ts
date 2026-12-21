import {RIVALRY_LOAD_GUIDANCE_LIMIT} from "./programme-signals.js";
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
export type RightHandContinuity={category:"BACKSTAGE";state:"FOLLOW_UP";name:string;decision:string;status:string;result:string|null;due:number|null}|
 {category:"BACKSTAGE";state:"RIPPLE";name:string;friends:string[]}|{category:"CONTRACT"|"PROGRAMME"|"STAFF";state:"SIGNED"|"DEVELOPED"|"FILLED"|"STILL_OPEN"|"REPEATED";
  name?:string|null;weeks?:number;record?:{taken:number;ignored:number}};
export type RightHandAdvice={
 category:RightHandCategory;id:string;personId?:string;title:string;copy:string;detail:string;
};
export type RightHandBrief=RightHandPreference&{
 weekIndex:number;items:RightHandAdvice[];continuity?:string;archived?:boolean;
 /** MPR11.9 3.5c: the other adviser's different first call, when they disagree. */
 secondOpinion?:{character:RightHandCharacter;category:RightHandCategory;title:string;copy:string};
};

export function rivalryLoadAdvice(activeCount:number,targetId:string,character:RightHandCharacter):RightHandAdvice|null{
 if(activeCount<=RIVALRY_LOAD_GUIDANCE_LIMIT)return null;
 return {category:"PROGRAMME",id:targetId,title:"Give your rivalries room",
  detail:activeCount+" active rivalries are sharing your shows.",
  copy:character==="BRICK"?"Boss, pick the rivalries you want to move forward this week. Give the rest a week off.":
   "Darling, give your biggest rivalries room on the card. The others can wait for their next chapter."};
}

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
 const rhythm=weekIndex%3;
 const rotation=(first:string,second:string,third:string)=>[first,second,third][rhythm]!;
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
   noDates?rotation(
    "Boss, price an extra date before you put "+c.name+" back on the poster.",
    "Check whether the next chapter needs "+c.name+" or whether someone with dates can carry it, boss.",
    "Leave a spare plan on the card, boss. Work out how many dates the programme needs before you make an offer."):
    rotation("Boss, outline the next job for "+c.name+" before you put a price on it.",
     "Check who could step into "+c.name+"’s place if talks stall, boss.",
     "Count the dates you’d actually book, boss. A longer term needs a job beyond the next match."),
   noDates?rotation(
    "Darling, price the next appearance against the value of keeping the programme together.",
    "Compare the extra dates with the talent you can already use, darling.",
    "Keep the card flexible, darling. Confirm how many dates the programme needs before you commit."):
    rotation("Darling, compare the cost of renewal with the coverage you already have.",
     "Plan likely appearances across the term, darling. Use them to compare offers.",
     "Model the guarantee and appearance spend separately, darling. Leave room if negotiations take another week."),
   undefined,c.person);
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
   (f.net===null?(f.health==="HEALTHY"?"No completed weekly total yet.":"Financial health · "+f.health.toLowerCase().replaceAll("_"," ")+"."):
    "Last week’s net "+(f.net<0?"−":"")+dollars(Math.abs(f.net))+".")+
    " Cash available "+dollars(f.cash)+".",
   rotation("Keep the next show funded, boss. Add up the guarantee bill and venue hire before taking on a new cost.",
    "Check the bills that come back next week, boss. Start with a cost you can trim without weakening the card.",
    "Boss, price the appearances you’ll actually use and leave enough cash to put the show on."),
   rotation("Separate event costs from recurring commitments, darling. Check how much cash the next card needs.",
    "Darling, compare recurring costs with income you can count on before adding a new guarantee.",
    "Set aside the next venue and appearance costs first, darling. Use the remaining cash to judge new offers."));
 }
 if(e.RESULTS){
  const show=e.RESULTS;
  const gap=show.best===null?0:show.best-show.crowd;
  const bestKind=show.bestKind==="ANGLE"?"angle":"match";
  add("RESULTS",show,"After the final bell",
   "The certified crowd response was "+num(show.crowd)+
    (show.best===null?".":", with the strongest "+bestKind+" at "+num(show.best)+".")+
    (show.highlight?.cast.length?" Listed cast: "+show.highlight.cast.map(p=>p.name).join(", ")+".":""),
   rotation(gap>=8?"That "+bestKind+" beat the rest of the card, boss. Check what came right after it.":
    "Boss, pick the moment that gives the crowd a reason to come back.",
    "Boss, give the next opener one clear job. Take the cue from what held this crowd.",
    "Look at what the crowd stayed with, boss. Give the next main event a reason to matter."),
   rotation(gap>=8?"Darling, compare the strongest "+bestKind+" with what followed it.":
    "Choose one hook from this show to carry into the next card, darling.",
    show.attendance!==null&&show.demand!==null&&show.attendance<show.demand?
     "Darling, compare the gate with forecast demand before adjusting the venue or ticket price.":
     "Darling, check how the opening and closing moments contributed to the overall response.",
    "Turn the strongest "+bestKind+" into an advertised reason to return, darling."));
 }
 // MPR11.9: the two advisers care about different things once the urgent
 // items are covered. Brick leads with the locker room and the story;
 // Syble leads with the house, the numbers and the media.
 const taste:Record<RightHandCharacter,readonly RightHandCategory[]>={
  BRICK:["PROGRAMME","CONTRACT","BOOK","STAFF","VENUE","RESULTS","FINANCE"],
  SYBLE:["VENUE","RESULTS","FINANCE","BOOK","CONTRACT","PROGRAMME","STAFF"]
 };
 const priority=(item:RightHandAdvice)=>{
  if(item.category==="MEDICAL")return 0;
  if(item.category==="FINANCE"&&e.FINANCE?.health!=="HEALTHY")return 1;
  if(item.category==="CONTRACT"&&e.CONTRACT?.dates===0)return 2;
  return 3+taste[character].indexOf(item.category)/10;
 };
 return items.sort((a,b)=>priority(a)-priority(b));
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
  case "RIPPLE":{
   const friends=continuity.friends.slice(0,2).join(" and ");
   return brick?"Word gets round, boss. Breaking your promise to "+continuity.name+" cost you with "+friends+" too.":
    continuity.name+"'s friends noticed the broken promise, darling. "+friends+(continuity.friends.length>1?" are":" is")+" cooler on us this week.";
  }
  case "SIGNED":return withRecord(brick?"The contract we flagged last week has a signed next term. Build around the dates you've secured.":
   "The renewal flagged last week now has signed terms. Account for the secured dates in your next programme.",continuity,brick);
  case "DEVELOPED":return withRecord(brick?"The programme we flagged got another chapter. Keep an eye on how the next one builds from it.":
   "The programme from last week's briefing recorded another chapter. Use that development to plan the next beat.",continuity,brick);
  case "FILLED":return withRecord(brick?"The staff roster gained cover since last week. Check the coverage and the bill before the next hire.":
   "Staff coverage changed since last week. Review the new payroll and remaining requirements before making another offer.",continuity,brick);
  case "REPEATED":return withRecord(brick?"I said the same exchange again would take the edge off that story, boss. You ran it back anyway. Change the beat next time.":
   "Last week I suggested changing the stakes, darling. The programme repeated again, and that spends momentum. Change the format of the next chapter.",continuity,brick);
  case "STILL_OPEN":{
   const weeks=continuity.weeks??1,name=continuity.name;
   if(weeks<2||!name)return withRecord(brick?"That renewal is still on the desk. Check the dates before you build the card around it.":
    "The renewal from last week's briefing is still open. Keep the next card flexible while you review it.",continuity,brick);
   const span=COUNT_WORDS[weeks+1]??String(weeks+1);
   return withRecord(brick?"That's "+span+" weeks I've raised "+name+"'s deal, boss. Settle it or plan the card without them.":
    name+"'s renewal has been open for "+span+" weeks, darling. Decide before the dates decide for you.",continuity,brick);
  }
 }
}

const COUNT_WORDS:Record<number,string>={2:"two",3:"three",4:"four",5:"five",6:"six",7:"seven",8:"eight",9:"nine",10:"ten",11:"eleven",12:"twelve",13:"thirteen"};

/** Brick and Syble keep score: once two or more flagged items have been
 * followed up, the line notes how many the promoter acted on. */
function withRecord(line:string,continuity:{record?:{taken:number;ignored:number}},brick:boolean){
 const record=continuity.record;
 const total=record?record.taken+record.ignored:0;
 if(!record||total<2)return line;
 return line+(brick?" Track record: you've acted on "+record.taken+" of the "+total+" things I've chased.":
  " Track record · "+record.taken+" of "+total+" flagged items acted on.");
}

export function rightHandName(character?:RightHandCharacter|null):string{
 return character==="BRICK"?"Brick":character==="SYBLE"?"Syble":"Your Right Hand";
}

export function rightHandLabel(character?:RightHandCharacter|null,topic?:string):string{
 const speaker=rightHandName(character);
 return topic?speaker+" · "+topic:speaker;
}

export interface FavourChampionTitle{
 championshipId:string;name:string;startWeekIndex:number;defenses?:number;scheduledThisWeek?:boolean;
}
export interface FavourChampionAdviceInput{
 character:RightHandCharacter;
 promotionId:string;
 currentWeekIndex:number;
 guest:{
  personId:string;name:string;remaining:number;expired:boolean;
  expiresWeekIndex?:number;lastUsedWeekIndex?:number|null;
  titles?:readonly FavourChampionTitle[];
 };
}
function shortWrestlerName(name:string):string{
 const parts=name.trim().split(/\s+/).filter(Boolean);
 return parts.length>1?parts[parts.length-1]!:name.trim();
}
/** Concise Brick/Syble guidance when a Right Hand favour guest becomes champion
 * or approaches the end of their temporary agreement while still champion.
 * Fires only on state transitions and approaching deadlines — never weekly spam
 * and never via paid AI API calls. */
export function favourChampionAdvice(input:FavourChampionAdviceInput):RightHandAdvice|null{
 const {guest,character,currentWeekIndex,promotionId}=input;
 if(guest.expired||!guest.titles?.length)return null;
 const title=guest.titles[0]!;
 if(title.scheduledThisWeek)return null;
 const remaining=Math.max(0,Math.floor(guest.remaining));
 const expiresWeekIndex=guest.expiresWeekIndex??9;
 const expiresWeek=expiresWeekIndex%52+1;
 const weeksLeft=expiresWeekIndex-currentWeekIndex+1;
 if(weeksLeft<=0)return null;
 const brick=character==="BRICK";
 const shortName=shortWrestlerName(guest.name);
 const newlyCrowned=title.startWeekIndex===currentWeekIndex-1;
 const justUsedDate=guest.lastUsedWeekIndex===currentWeekIndex-1;
 const contractId="favour:"+promotionId+":"+guest.personId;
 const detail=`${guest.name} holds ${title.name} with ${remaining} ${remaining===1?"appearance":"appearances"} left through Week ${expiresWeek}.`;
 if(remaining===1&&(justUsedDate||newlyCrowned||weeksLeft<=1)){
  return {
   category:"CONTRACT",id:contractId,personId:guest.personId,
   title:weeksLeft<=1?"Final week for "+title.name:"One appearance left for "+shortName,
   copy:brick?
    `${shortName}’s only got one appearance left with us. If you want someone to beat them for the ${title.name}, you’d better get that match booked.`:
    `${shortName} has just one appearance remaining through Week ${expiresWeek}. Book the ${title.name} defence or a voluntary vacancy now if you want an on-air finish.`,
   detail,
  };
 }
 if(weeksLeft<=2){
  return {
   category:"CONTRACT",id:contractId,personId:guest.personId,
   title:"Favour agreement ending · "+title.name,
   copy:brick?
    `${shortName}’s favour agreement finishes after Week ${expiresWeek} and they still have the ${title.name}. Get a title match or vacancy promo booked, or the belt goes vacant at rollover.`:
    `${shortName}’s temporary agreement ends after Week ${expiresWeek} while they still hold the ${title.name}. Schedule a title change or voluntary vacancy before rollover.`,
   detail,
  };
 }
 if(newlyCrowned){
  return {
   category:"CONTRACT",id:contractId,personId:guest.personId,
   title:"Plan the temporary title reign",
   copy:brick?
    `${guest.name}’s carrying the ${title.name} on a temporary deal — ${remaining} appearances left through Week ${expiresWeek}. Decide now whether someone beats them for it or you vacate it on TV.`:
    `${guest.name} holds the ${title.name} with ${remaining} appearances left through Week ${expiresWeek}. Map out the title exit early so the belt isn’t left stranded at expiry.`,
   detail,
  };
 }
 return null;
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


/** MPR11.9 3.5c: Brick and Syble rank the same facts differently. When the
 * other adviser would lead with a different item, the brief shows that call
 * as a second opinion. Urgent items lead for both, so they never disagree there. */
export function rightHandSecondOpinion(items:readonly RightHandAdvice[],e:RightHandEvidence,
 character:RightHandCharacter,weekIndex:number):RightHandBrief["secondOpinion"]{
 if(items.length<2)return undefined;
 const other:RightHandCharacter=character==="BRICK"?"SYBLE":"BRICK";
 const theirs=rightHandAdvice(e,other,weekIndex)[0];
 if(!theirs||theirs.category===items[0]!.category)return undefined;
 const lead=other==="SYBLE"?"Syble would start somewhere else: ":"Brick would start somewhere else: ";
 return {character:other,category:theirs.category,title:theirs.title,copy:lead+"“"+theirs.copy+"”"};
}
