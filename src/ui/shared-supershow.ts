import {defaultStipulationFinish,permittedStipulationFinishes,stipulationLabel,stipulationMinimumMinutes,
 type MatchStipulation} from "../domain/match-stipulations.js";
import type {readSharedSupershow,sharedVenueChoices,sharedTitleChoices} from "../db/shared-supershow.js";
import {arenaPulseIcon} from "./arena-pulse-icons.js";
import {createChoiceDialog} from "./choice-dialog.js";
import {AFTER_BELL,MATCH_DIRECTIVES,MATCH_TEMPOS,acceptsDirective,
 type MatchPsychology,type MatchTempo,type MatchDirective,type AfterBell} from "../domain/booking-psychology.js";

export interface SharedSupershowPort{
 loadShared(partnerPromotionId?:string):Promise<Awaited<ReturnType<typeof readSharedSupershow>>>;
 changeShared(action:Record<string,unknown>,revision:number,requestId:string,partnerPromotionId?:string):Promise<{status:string}>;
 searchVenues(search:string,partnerPromotionId?:string):Promise<Awaited<ReturnType<typeof sharedVenueChoices>>>;
 titles(promotionId:string,partnerPromotionId?:string):Promise<Awaited<ReturnType<typeof sharedTitleChoices>>>;
 search(lender:string,search:string,partnerPromotionId?:string):Promise<{personId:string;name:string}[]>;
 openResults(showId:string):void;
}
const days=["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
const finishes=[
 ["CLEAN_PIN","Clean pin"],["SUBMISSION","Submission"],["DISQUALIFICATION","Disqualification"],["COUNT_OUT","Count-out"],
 ["DOUBLE_COUNT_OUT","Double count-out"],["DOUBLE_DISQUALIFICATION","Double disqualification"],
 ["TIME_LIMIT_DRAW","Time-limit draw"]
] as const;
/** Special rules bring their own ways to win. */
const finishesFor=(stipulation:string|undefined,format:string):readonly (readonly [string,string])[]=>!stipulation||stipulation==="STANDARD"?finishes:
 permittedStipulationFinishes(stipulation as MatchStipulation,format).map(value=>[value,nameOfFinish(value)] as const);
const nameOfFinish=(id:string)=>finishes.find(x=>x[0]===id)?.[1]??id.charAt(0)+id.slice(1).toLowerCase().replaceAll("_"," ");
const drawFinish=(finish:string)=>["DOUBLE_COUNT_OUT","DOUBLE_DISQUALIFICATION","TIME_LIMIT_DRAW"].includes(finish);
const money=(amount:number)=>"$"+amount.toLocaleString("en-GB");
const el=<K extends keyof HTMLElementTagNameMap>(tag:K,text="")=>{
 const item=document.createElement(tag);item.textContent=text;return item;
};
const button=(label:string,click:()=>void)=>{
 const item=el("button",label);item.type="button";item.onclick=click;
 item.className="ppw-industry-button";return item;
};
function field(label:string,value:string,change:(value:string)=>void,type="text"){
 const wrap=el("label",label),input=el("input");input.type=type;
 input.value=value;input.oninput=()=>change(input.value);wrap.append(input);return wrap;
}
function remotePicker(label:string,search:(query:string)=>Promise<{value:string;label:string}[]>,
 found:(choice:{value:string;label:string})=>void){
 const wrap=el("div"),line=el("div"),input=el("input"),results=el("div");
 input.type="search";input.setAttribute("aria-label","Search "+label);
 line.className="ppw-relation-search";
 const go=button("Search",()=>void run());
 async function run(){
  go.disabled=true;results.replaceChildren(el("p","Searching…"));
  try{
   const available=await search(input.value.trim());
   if(!available.length){results.replaceChildren(el("p","No matching choices."));return;}
   const picker=createChoiceDialog(label,"",available,id=>{
    const choice=available.find(c=>c.value===id);
    if(choice)found(choice);
   });
   results.replaceChildren(picker);
   picker.querySelector("button")?.click();
  }catch(e){results.replaceChildren(el("p",e instanceof Error?e.message:"Search unavailable"));}
  finally{go.disabled=false;}
 }
 input.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();void run();}};
 line.append(input,go);wrap.append(line,results);return wrap;
}
const cancellationLabels:Record<string,string>={
 CONSENT_WITHDRAWN:"A manager withdrew consent.",
 MISSING_FINAL_CONSENT:"Both final confirmations were needed at World Lock.",
 ORDINARY_SCHEDULE_TAKES_PRIORITY:"An existing show, broadcast or dark week took precedence.",
 UNAFFORDABLE:"The event no longer fit the approved budget or available funds.",
 TALENT_OR_TITLE_UNAVAILABLE:"A wrestler, creative approval or championship became unavailable.",
 VENUE_OR_MARKET_UNAVAILABLE:"The venue or its market became unavailable.",
 RESOURCE_OR_WRESTLER_CONFLICT:"Existing shows took precedence in a resource or wrestler conflict."
};

export function mountSharedSupershow(root:HTMLElement,port:SharedSupershowPort){
 type View=Awaited<ReturnType<typeof port.loadShared>>;
 type Event=NonNullable<View["event"]>;
 let view:View|undefined;
 let selectedPartner:string|undefined;
 let error="";
 let busy=false;
 let terms:{year:number;week:number;day:number;name:string;venueId:string;venueLabel:string;budget:number;ticketStrategy:string}|null=null;
 let script:{allocation:number;format:"SINGLES"|"TAG";personA?:{value:string;label:string};personB?:{value:string;label:string};personA2?:{value:string;label:string};personB2?:{value:string;label:string};
  winner:string;finish:string;stipulation?:string;minutes:number;title?:{id:string;name:string;promotionId:string}}&MatchPsychology|null=null;
 let finishCounter:{slotId:string;finish:string;winner:"A"|"B"}|null=null;
 let order:string[]|null=null;
 async function reload(){view=await port.loadShared(selectedPartner);}
 async function move(action:Record<string,unknown>){
  if(!view||busy)return;
  busy=true;error="";render();
  const event=view.event;
  try{
   const reply=await port.changeShared({...event&&{showId:event.id,termsVersion:event.termsVersion,cardVersion:event.cardVersion},
    ...action},view.revision,crypto.randomUUID(),view.partner?.id);
   if(reply.status==="STALE")error="The World changed. Review the latest card and try again.";
   else {terms=null;script=null;order=null;finishCounter=null;}
   await reload();
  }catch(e){error=e instanceof Error?e.message:"The supershow action could not be saved.";}
  finally{busy=false;render();}
 }
 async function start(){
  busy=true;render();
  try{await reload();}catch(e){error=e instanceof Error?e.message:"The supershow could not be opened.";}
  finally{busy=false;render();}
 }
 function beginTerms(event?:Event){
  const week=view!.weekIndex;
  terms={
   year:event?.year??Math.floor(week/52)+1,week:event?.week??week%52+1,
   day:event?.day??7,name:event?.name??"",venueId:event?.venueId??"",
   venueLabel:event?.venueId??"",budget:event?.budget??20000,ticketStrategy:event?.ticketStrategy??"STANDARD"
  };
  render();
 }
 function paintTerms(t:NonNullable<typeof terms>,event:Event|null){
  root.append(field("Event name",t.name,x=>t.name=x),
   field("Year",String(t.year),x=>t.year=Number(x),"number"),
   field("Week",String(t.week),x=>t.week=Number(x),"number"),
   createChoiceDialog("Day",String(t.day),days.map((label,i)=>({value:String(i+1),label})),
    x=>{t.day=Number(x);render();},busy),
   remotePicker("supershow venue",async search=>(await port.searchVenues(search,view?.partner?.id)).map(v=>({
    value:v.venueId,label:v.name+" · "+money(v.cost)})),v=>{t.venueId=v.value;t.venueLabel=v.label;render();}),
   el("p",t.venueLabel||"Choose a venue"),
   field("Maximum combined cost",String(t.budget),x=>t.budget=Number(x),"number"),
   createChoiceDialog("Tickets",t.ticketStrategy,["ACCESSIBLE","STANDARD","PREMIUM","PRESTIGE"].map(value=>({
    value,label:value[0]+value.slice(1).toLowerCase()})),x=>{t.ticketStrategy=x;render();},busy),
   el("p","Net PPV and gate receipts, venue, production and travel are split equally. Each promotion pays its own talent fees."));
  const save=button(event&&event.status==="NEGOTIATING"?"Send revised terms":"Propose supershow",
   ()=>void move({...t,kind:event?.status==="NEGOTIATING"?"COUNTER":"PROPOSE"}));
  save.disabled=busy;
  root.append(save,button("Back to supershow",()=>{terms=null;render();}));
 }
 function beginMatch(event:Event,allocation:number){
  const slot=event.slots.find(s=>s.side===event.side&&s.allocation===allocation);
  const saved=slot?.private_match??slot?.shared_match;
  const label=(value:string)=>event.labels.find(l=>l.person_id===value)?.name??value;
  script={allocation,format:saved?.match.matchType==="TAG"?"TAG":"SINGLES",winner:saved?.match.scriptedWinnerSide??"A",
   finish:saved?.match.plannedFinish??"CLEAN_PIN",stipulation:saved?.match.stipulation,minutes:saved?.match.plannedLengthMinutes??14,
   tempo:saved?.match.tempo,directive:saved?.match.directive,afterBell:saved?.match.afterBell};
  for(const [i,p] of (saved?.match.participants??[]).entries()){
   const item={value:p.personId,label:label(p.personId)};
   if(i===0)script.personA=item;
   else if(script.format==="SINGLES")script.personB=item;
   else if(i===1)script.personA2=item;
   else if(i===2)script.personB=item;
   else script.personB2=item;
  }
  if(saved?.titlePromotionId&&saved.match.championshipId)
   script.title={promotionId:saved.titlePromotionId,id:saved.match.championshipId,name:"Selected championship"};
  render();
 }
 function paintMatch(m:NonNullable<typeof script>){
  const owners=[view!.own,view!.partner!];
  root.append(el("h4","Your slot "+m.allocation),createChoiceDialog("Match type",m.format,
   [{value:"SINGLES",label:"Singles"},{value:"TAG",label:"Tag team"}],value=>{
    m.format=value==="TAG"?"TAG":"SINGLES";delete m.title;
    if(m.afterBell==="TITLE_STAREDOWN")delete m.afterBell;
    render();
   },busy));
  const positions=m.format==="TAG"?["personA","personA2","personB","personB2"] as const:["personA","personB"] as const;
  for(const position of positions){
   const group=el("fieldset");
   group.append(el("legend",m.format==="TAG"?
    position==="personA"?"Team A · first wrestler":position==="personA2"?"Team A · partner":
    position==="personB"?"Team B · first wrestler":"Team B · partner":
    position==="personA"?"Wrestler A":"Wrestler B"),
    el("strong",m[position]?.label??"Choose a wrestler"));
   // MPR11.9: one labelled search with an "Our roster / Their roster" switch.
   const roster=el("div");roster.className="ppw-supershow-roster-toggle";
   roster.setAttribute("role","group");roster.setAttribute("aria-label","Search which roster");
   const slotPicker=el("div");
   const paintPicker=(index:number)=>{
    const owner=owners[index]!;
    for(const [i,b] of [...roster.querySelectorAll("button")].entries())b.setAttribute("aria-pressed",String(i===index));
    const picker=remotePicker(owner.name+" wrestlers",async search=>
     (await port.search(owner.id,search,view?.partner?.id)).map(p=>({value:p.personId,label:p.name})),
     choice=>{m[position]=choice;render();});
    const input=picker.querySelector("input");
    if(input)input.placeholder="Search "+owner.name+" wrestlers";
    slotPicker.replaceChildren(picker);
   };
   owners.forEach((owner,index)=>{
    const pick=button(index===0?"Our roster":"Their roster",()=>paintPicker(index));
    pick.title=owner.name;roster.append(pick);
   });
   paintPicker(0);
   group.append(roster,slotPicker);
   root.append(group);
  }
  const rule=view!.event?.warRule;
  if(rule)root.append(createChoiceDialog("Match rules",m.stipulation??"STANDARD",
   [{value:"STANDARD",label:"Standard rules"},{value:rule.stipulation,label:rule.label+" · Territory War main event"}],value=>{
    m.stipulation=value;m.finish=defaultStipulationFinish(value as MatchStipulation);
    m.minutes=Math.max(m.minutes,stipulationMinimumMinutes(value as MatchStipulation));
    if(m.directive&&!acceptsDirective(m.directive,m.finish))delete m.directive;
    render();
   },busy));
  const draw=drawFinish(m.finish);
  root.append(createChoiceDialog("Finish",m.finish,finishesFor(m.stipulation,m.format).map(([value,label])=>({value,label})),
   value=>{
    m.finish=value;
    if(m.directive&&!acceptsDirective(m.directive,m.finish))delete m.directive;
    if(drawFinish(m.finish)&&m.afterBell==="BEATDOWN")delete m.afterBell;
    render();
   },busy));
  if(!draw)root.append(createChoiceDialog("Scripted winner",m.winner,
   [{value:"A",label:m.format==="TAG"?[m.personA?.label,m.personA2?.label].filter(Boolean).join(" & ")||"Team A":m.personA?.label??"Wrestler A"},
    {value:"B",label:m.format==="TAG"?[m.personB?.label,m.personB2?.label].filter(Boolean).join(" & ")||"Team B":m.personB?.label??"Wrestler B"}],
   value=>{m.winner=value;render();},busy));
  root.append(field("Match minutes",String(m.minutes),x=>m.minutes=Number(x),"number"));
  const title=el("fieldset");title.append(el("legend","Championship"),el("p",m.title?.name??"Non-title match"));
  for(const owner of owners){
   const pick=button("Titles from "+owner.name,()=>void (async()=>{
    try{
     const choices=(await port.titles(owner.id,view?.partner?.id)).filter(c=>c.division===m.format);
     const list=createChoiceDialog(owner.name+" titles","",choices.map(c=>({value:c.id,label:c.name})),id=>{
      const selected=choices.find(c=>c.id===id);
      if(selected)m.title={...selected,promotionId:owner.id};
      render();
     });
     if(!choices.length){title.append(el("p","No championships for this match type."));return;}
     title.append(list);list.querySelector("button")?.click();
    }catch(e){error=e instanceof Error?e.message:"Titles unavailable";render();}
   })());
   title.append(pick);
  }
  if(m.title)title.append(button("Clear championship",()=>{
   delete m.title;if(m.afterBell==="TITLE_STAREDOWN")delete m.afterBell;render();
  }));
  root.append(title);
  const box=el("fieldset");
  box.append(el("legend","Match psychology"),
   createChoiceDialog("Pacing",m.tempo??"BALANCED",Object.entries(MATCH_TEMPOS).map(([value,label])=>({value,label})),
    value=>{m.tempo=value as MatchTempo;render();},busy),
   createChoiceDialog("Directive",m.directive??"",[{value:"",label:"None"},...Object.entries(MATCH_DIRECTIVES)
    .filter(([value])=>acceptsDirective(value as MatchDirective,m.finish)).map(([value,label])=>({value,label}))],
    value=>{m.directive=value?value as MatchDirective:undefined;render();},busy),
   createChoiceDialog("After the bell",m.afterBell??"",[{value:"",label:"None"},...Object.entries(AFTER_BELL)
    .filter(([value])=>(value!=="TITLE_STAREDOWN"||!!m.title)&&(value!=="BEATDOWN"||!draw))
    .map(([value,beat])=>({value,label:beat.label+" · "+beat.minutes+" min"}))],
    value=>{m.afterBell=value?value as AfterBell:undefined;render();},busy));
  root.append(box);
  for(const share of [false,true]){
   const save=button(share?"Share match and request wrestler approval":"Save private match",()=>void move({
    kind:"SCRIPT",allocation:m.allocation,share,titlePromotionId:m.title?.promotionId,
    match:{matchType:m.format,stipulation:rule?m.stipulation:undefined,participants:positions.map(position=>({personId:m[position]?.value})),
     scriptedWinnerSide:draw?null:m.winner,plannedFinish:m.finish,plannedLengthMinutes:m.minutes,
     championshipId:m.title?.id,tempo:m.tempo,directive:m.directive,afterBell:m.afterBell}}));
   save.disabled=busy||positions.some(position=>!m[position])||new Set(positions.map(position=>m[position]?.value)).size!==positions.length;
   root.append(save);
  }
  root.append(button("Back to card",()=>{script=null;render();}));
 }
 function matchSides(event:Event,match:NonNullable<Event["slots"][number]["shared_match"]>["match"]){
  const names=match.participants.map(p=>event.labels.find(label=>label.person_id===p.personId)?.name??"Wrestler");
  return match.matchType==="TAG"?[names.slice(0,2).join(" & "),names.slice(2).join(" & ")]:names;
 }
 function labelValue(list:HTMLElement,label:string,value:string,tone?:string){
  const cell=el("div");
  if(tone)cell.dataset.tone=tone;
  cell.append(el("dt",label),el("dd",value));list.append(cell);
 }
 function matchDetails(event:Event,slot:Event["slots"][number]){
  const script=slot.shared_match!;
  const match=script.match;
  const sides=matchSides(event,match);
  const details=el("div");details.className="ppw-shared-bout";
  const cast=el("div");cast.className="ppw-shared-cast";
  cast.append(el("strong",sides[0]),el("span","vs"),el("strong",sides[1]));
  const facts=el("dl");
  if(match.stipulation&&match.stipulation!=="STANDARD")labelValue(facts,"Rules",stipulationLabel(match.stipulation));
  if(match.championshipId)labelValue(facts,"Stakes","Championship match");
  labelValue(facts,"Finish",nameOfFinish(match.plannedFinish));
  labelValue(facts,"Winner",match.scriptedWinnerSide===null?"No winner":sides[match.scriptedWinnerSide==="A"?0:1]!);
  labelValue(facts,"Runtime",match.plannedLengthMinutes+" min");
  labelValue(facts,"Pace",MATCH_TEMPOS[match.tempo??"BALANCED"]);
  labelValue(facts,"Directive",match.directive?MATCH_DIRECTIVES[match.directive]:"None");
  labelValue(facts,"After the bell",match.afterBell?
   AFTER_BELL[match.afterBell].label+" · "+AFTER_BELL[match.afterBell].minutes+" min":"None");
  const clearances=el("dl");clearances.className="ppw-shared-approvals";
  labelValue(clearances,"Your approval",slot.side===event.side?"Script shared":slot.partner_approved?"Approved":"Pending",
   slot.side===event.side||slot.partner_approved?"good":"pending");
  labelValue(clearances,"Partner approval",slot.side!==event.side?"Script shared":slot.partner_approved?"Approved":"Pending",
   slot.side!==event.side||slot.partner_approved?"good":"pending");
  labelValue(clearances,"Wrestler rights",script.creativeStatus==="APPROVED"?"Cleared":
   script.creativeStatus==="DECLINED"?"Declined":"Awaiting clearance",
   script.creativeStatus==="APPROVED"?"good":"pending");
  details.append(cast,facts,clearances);
  return details;
 }
 function render(){
  root.replaceChildren(el("h3","Annual supershow"));
  if(error){const message=el("p",error);message.setAttribute("role","status");root.append(message);
   // MPR11.8: the confirm button sits far below; bring the reason into view.
   queueMicrotask(()=>message.scrollIntoView?.({block:"center"}));}
  if(!view){root.append(busy?el("p","Opening supershow…"):button("Retry",()=>void start()));return;}
  const e=view.event;
  if((view.partners?.length??0)>1&&(!e||e.status==="CANCELLED")&&!terms){
   root.append(createChoiceDialog("Supershow partner",view.partner?.id??"",
    view.partners.map(p=>({label:p.name,value:p.id})),id=>{selectedPartner=id;void start();},busy));
  }
  if(!view.partner){
   root.append(el("p",view.partners?.length?"Choose a partner promotion.":"A supershow requires an active human partner."));
   return;
  }
  if(terms){paintTerms(terms,e);return;}
  if(!e||e.status==="CANCELLED"){
   if(e)root.append(el("strong",e.name),el("p",cancellationLabels[e.cancellationReason??""]??"Event cancelled."));
   if(view.open)root.append(button("Propose supershow",()=>beginTerms()));
   return;
  }
  const eventInfo=el("article");eventInfo.className="ppw-shared-event";
  const eventName=el("h4",e.name);eventName.prepend(arenaPulseIcon("crown"));
  eventInfo.append(eventName,el("p",view.own.name+" & "+view.partner.name),
   el("p",days[e.day-1]+" · Y"+e.year+" W"+e.week+" · "+(e.venueName??e.venueId)),
   el("small","Budget cap "+money(e.budget)+" · "+e.ticketStrategy.toLowerCase()+" tickets"));
  root.append(eventInfo);
  if(view.partnerAvailable===false&&e.status!=="CERTIFIED"){
   root.append(el("p","The partner manager’s access is suspended. The confirmed event remains scheduled."));
   return;
  }
  if(e.status==="CERTIFIED"){
   root.append(el("p","Event complete · Prestige "+e.prestige),button("Read shared Ringside report",()=>port.openResults(e.id)));
   const currentYear=Math.floor(view.weekIndex/52)+1;
   if(view.open&&view.weekIndex%52>=46&&e.year===currentYear)
    root.append(button("Plan next year's supershow",()=>{beginTerms();terms!.year=currentYear+1;terms!.week=1;render();}));
   return;
  }
  if(e.status!=="NEGOTIATING"||!view.open){root.append(el("p","The shared card is awaiting results."));return;}
  if(script){paintMatch(script);return;}
  const act=(label:string,kind:string,extra:Record<string,unknown>={})=>{
   const b=button(label,()=>void move({kind,...extra}));b.disabled=busy;return b;
  };
  root.append(el("p",e.approvedYou&&e.approvedPartner?"Terms accepted by both managers.":"Event terms await both managers."));
  if(!e.approvedYou)root.append(act("Accept event terms","APPROVE_TERMS"));
  root.append(button("Revise event terms",()=>beginTerms(e)),act("Withdraw event consent","CANCEL"));
  if(!e.approvedYou||!e.approvedPartner)return;
  if(e.warRule)root.append(el("p",e.warRule.winner+" won the Territory War. The last match must be under "+e.warRule.label+" rules."));
  root.append(el("p","Shared scripts need both promoters’ approval and any required wrestler clearance."));
  if(e.forecast)root.append(el("p","Combined cost forecast up to "+money(e.forecast.totalCost)+
   " · shared costs "+money(e.forecast.sharedCost)));
  const own=e.slots.filter(s=>s.side===e.side);
  const editors=el("div");editors.className="ppw-shared-editors";
  for(let i=1;i<=4;i++){
   const match=own.find(s=>s.allocation===i);
   const group=el("article");
   group.append(el("strong","Slot "+i+(match?match.shared_match?" · Shared":" · Private":"")),
    button(match?"Edit slot "+i:"Book slot "+i,()=>beginMatch(e,i)));
   if(match)group.append(act("Remove slot "+i,"REMOVE",{slotId:match.slot_id}));
   editors.append(group);
  }
  const sharedOrder=order??e.order;
  if(sharedOrder.length)root.append(el("h4","Running order"));
  for(const [i,id] of sharedOrder.entries()){
   const slot=e.slots.find(s=>s.slot_id===id);
   if(!slot)continue;
   const row=el("article");
   row.className="ppw-shared-order";
   const matchLabel="match "+(i+1);
   const heading=el("h5",i===sharedOrder.length-1?"Main event":"Match "+(i+1));
   heading.prepend(arenaPulseIcon(i===sharedOrder.length-1?"crown":"sliders"));
   row.append(heading);
   const shared=slot.shared_match;
   if(!shared)continue;
   row.append(matchDetails(e,slot));
   const proposed=shared.finishCounter;
   const sideName=(side:"A"|"B")=>{
    const group=shared.match.matchType==="TAG"?2:1;
    return shared.match.participants.slice(side==="A"?0:group,side==="A"?group:group*2)
     .map(p=>e.labels.find(entry=>entry.person_id===p.personId)?.name??p.personId).join(" & ");
   };
   if(proposed){
    row.append(el("p","Proposed finish · "+nameOfFinish(proposed.plannedFinish)+" · "+
     (proposed.scriptedWinnerSide==="A"||proposed.scriptedWinnerSide==="B"?sideName(proposed.scriptedWinnerSide):"No winner")));
    if(slot.side===e.side)row.append(act("Accept proposed finish","ACCEPT_FINISH_COUNTER",{slotId:id}),
     act("Decline proposed finish","DECLINE_FINISH_COUNTER",{slotId:id}));
   }else if(slot.side!==e.side&&!slot.partner_approved)
    row.append(act("Approve script for "+matchLabel,"APPROVE_SLOT",{slotId:id}));

   if(slot.side!==e.side){
    if(finishCounter?.slotId===id){
     const counter=finishCounter;
     row.append(createChoiceDialog("Proposed finish",counter.finish,finishesFor(shared.match.stipulation,shared.match.matchType)
      .filter(([value])=>(!shared.match.directive||acceptsDirective(shared.match.directive,value))&&
       (shared.match.afterBell!=="BEATDOWN"||!drawFinish(value)))
      .map(([value,label])=>({value,label})),value=>{counter.finish=value;render();},busy));
     if(!drawFinish(counter.finish))row.append(createChoiceDialog("Proposed winner",counter.winner,
      [{value:"A",label:sideName("A")},{value:"B",label:sideName("B")}],
      value=>{counter.winner=value==="B"?"B":"A";render();},busy));
     row.append(act("Send finish proposal","COUNTER_FINISH",{slotId:id,plannedFinish:counter.finish,
      scriptedWinnerSide:drawFinish(counter.finish)?null:counter.winner}));
    }else row.append(button("Propose a finish",()=>{
     finishCounter={slotId:id,finish:proposed?.plannedFinish??shared.match.plannedFinish,
      winner:(proposed?.scriptedWinnerSide??shared.match.scriptedWinnerSide)==="B"?"B":"A"};
     render();
    }));
   }
   if(i>0)row.append(button("Move "+matchLabel+" earlier",()=>{
    order=[...sharedOrder];[order[i-1],order[i]]=[order[i]!,order[i-1]!];render();
   }));
   if(i<sharedOrder.length-1)row.append(button("Make "+matchLabel+" the main event",()=>{
    order=[...sharedOrder.filter(s=>s!==id),id];render();
   }));
   root.append(row);
  }
  root.append(editors);
  if(order)root.append(act("Share running order","ORDER",{order}));
  const confirmations=el("article");confirmations.className="ppw-shared-confirmations";
  confirmations.append(el("h4","Card confirmation"));
  const approvals=el("dl");approvals.className="ppw-shared-approvals";
  labelValue(approvals,"You",e.confirmedYou?"Confirmed":"Pending",e.confirmedYou?"good":"pending");
  labelValue(approvals,"Partner",e.confirmedPartner?"Confirmed":"Pending",e.confirmedPartner?"good":"pending");
  confirmations.append(approvals);root.append(confirmations);
  const confirm=e.confirmedYou?act("Withdraw card confirmation","UNCONFIRM"):
   act("Confirm shared card and main event","CONFIRM");
  if(!e.confirmedYou)confirm.dataset.action="primary";
  root.append(confirm);
 }
 void start();
}
