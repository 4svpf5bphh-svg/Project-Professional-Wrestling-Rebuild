import type {readSharedSupershow,sharedVenueChoices,sharedTitleChoices} from "../db/shared-supershow.js";
import {createChoiceDialog} from "./choice-dialog.js";

export interface SharedSupershowPort{
 loadShared():Promise<Awaited<ReturnType<typeof readSharedSupershow>>>;
 changeShared(action:Record<string,unknown>,revision:number,requestId:string):Promise<{status:string}>;
 searchVenues(search:string):Promise<Awaited<ReturnType<typeof sharedVenueChoices>>>;
 titles(promotionId:string):Promise<Awaited<ReturnType<typeof sharedTitleChoices>>>;
 search(lender:string,search:string):Promise<{personId:string;name:string}[]>;
 openResults(showId:string):void;
}
const days=["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
const finishes=[
 ["CLEAN_PIN","Clean pin"],["SUBMISSION","Submission"],["DISQUALIFICATION","Disqualification"],["COUNT_OUT","Count-out"],
 ["DOUBLE_COUNT_OUT","Double count-out"],["DOUBLE_DISQUALIFICATION","Double disqualification"],
 ["TIME_LIMIT_DRAW","Time-limit draw"]
] as const;
const nameOfFinish=(id:string)=>finishes.find(x=>x[0]===id)?.[1]??id;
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
 let error="";
 let busy=false;
 let terms:{year:number;week:number;day:number;name:string;venueId:string;venueLabel:string;budget:number;ticketStrategy:string}|null=null;
 let script:{allocation:number;format:"SINGLES"|"TAG";personA?:{value:string;label:string};personB?:{value:string;label:string};personA2?:{value:string;label:string};personB2?:{value:string;label:string};
  winner:string;finish:string;minutes:number;title?:{id:string;name:string;promotionId:string}}|null=null;
 let order:string[]|null=null;
 async function reload(){view=await port.loadShared();}
 async function move(action:Record<string,unknown>){
  if(!view||busy)return;
  busy=true;error="";render();
  const event=view.event;
  try{
   const reply=await port.changeShared({...event&&{showId:event.id,termsVersion:event.termsVersion,cardVersion:event.cardVersion},
    ...action},view.revision,crypto.randomUUID());
   if(reply.status==="STALE")error="The World changed. Review the latest card and try again.";
   else {terms=null;script=null;order=null;}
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
   remotePicker("supershow venue",async search=>(await port.searchVenues(search)).map(v=>({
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
   finish:saved?.match.plannedFinish??"CLEAN_PIN",minutes:saved?.match.plannedLengthMinutes??14};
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
    m.format=value==="TAG"?"TAG":"SINGLES";delete m.title;render();
   },busy));
  const positions=m.format==="TAG"?["personA","personA2","personB","personB2"] as const:["personA","personB"] as const;
  for(const position of positions){
   const group=el("fieldset");
   group.append(el("legend",m.format==="TAG"?
    position==="personA"?"Team A · first wrestler":position==="personA2"?"Team A · partner":
    position==="personB"?"Team B · first wrestler":"Team B · partner":
    position==="personA"?"Wrestler A":"Wrestler B"),
    el("strong",m[position]?.label??"Choose a wrestler"));
   for(const owner of owners)group.append(remotePicker(owner.name+" wrestlers",async search=>
    (await port.search(owner.id,search)).map(p=>({value:p.personId,label:p.name})),
    choice=>{m[position]=choice;render();}));
   root.append(group);
  }
  const draw=["DOUBLE_COUNT_OUT","DOUBLE_DISQUALIFICATION","TIME_LIMIT_DRAW"].includes(m.finish);
  root.append(createChoiceDialog("Finish",m.finish,finishes.map(([value,label])=>({value,label})),
   value=>{m.finish=value;render();},busy));
  if(!draw)root.append(createChoiceDialog("Scripted winner",m.winner,
   [{value:"A",label:m.format==="TAG"?[m.personA?.label,m.personA2?.label].filter(Boolean).join(" & ")||"Team A":m.personA?.label??"Wrestler A"},
    {value:"B",label:m.format==="TAG"?[m.personB?.label,m.personB2?.label].filter(Boolean).join(" & ")||"Team B":m.personB?.label??"Wrestler B"}],
   value=>{m.winner=value;render();},busy));
  root.append(field("Match minutes",String(m.minutes),x=>m.minutes=Number(x),"number"));
  const title=el("fieldset");title.append(el("legend","Championship"),el("p",m.title?.name??"Non-title match"));
  for(const owner of owners){
   const pick=button("Titles from "+owner.name,()=>void (async()=>{
    try{
     const choices=(await port.titles(owner.id)).filter(c=>c.division===m.format);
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
  if(m.title)title.append(button("Clear championship",()=>{delete m.title;render();}));
  root.append(title);
  for(const share of [false,true]){
   const save=button(share?"Share match and request wrestler approval":"Save private match",()=>void move({
    kind:"SCRIPT",allocation:m.allocation,share,titlePromotionId:m.title?.promotionId,
    match:{matchType:m.format,participants:positions.map(position=>({personId:m[position]?.value})),
     scriptedWinnerSide:draw?null:m.winner,plannedFinish:m.finish,plannedLengthMinutes:m.minutes,
     championshipId:m.title?.id}}));
   save.disabled=busy||positions.some(position=>!m[position])||new Set(positions.map(position=>m[position]?.value)).size!==positions.length;
   root.append(save);
  }
  root.append(button("Back to card",()=>{script=null;render();}));
 }
 function matchText(e:Event,s:Event["slots"][number]){
  const script=s.shared_match??s.private_match;
  if(!script)return s.slot_id;
  const name=(id:string)=>e.labels.find(l=>l.person_id===id)?.name??id;
  const match=script.match;
  const names=match.participants.map(p=>name(p.personId));
  const sides=match.matchType==="TAG"?[names.slice(0,2).join(" & "),names.slice(2).join(" & ")]:names;
  const winner=match.scriptedWinnerSide===null?"No winner":sides[match.scriptedWinnerSide==="A"?0:1];
  return sides.join(" vs ")+" · "+nameOfFinish(match.plannedFinish)+" · "+winner+
   (match.championshipId?" · Championship":"")+(script.creativeStatus==="DECLINED"?" · Wrestler approval refused":script.creativeStatus==="APPROVED"?" · Wrestler rights cleared":"");
 }
 function render(){
  root.replaceChildren(el("h3","Annual supershow"));
  if(error){const message=el("p",error);message.setAttribute("role","status");root.append(message);}
  if(!view){root.append(busy?el("p","Opening supershow…"):button("Retry",()=>void start()));return;}
  const e=view.event;
  if(!view.partner){root.append(el("p","A supershow requires two active human managers."));return;}
  if(terms){paintTerms(terms,e);return;}
  if(!e||e.status==="CANCELLED"){
   if(e)root.append(el("strong",e.name),el("p",cancellationLabels[e.cancellationReason??""]??"Event cancelled."));
   if(view.open)root.append(button("Propose supershow",()=>beginTerms()));
   return;
  }
  root.append(el("strong",e.name),el("p",view.own.name+" & "+view.partner.name),
   el("p",days[e.day-1]+" · Y"+e.year+" W"+e.week+" · "+(e.venueName??e.venueId)),
   el("p","Maximum combined cost "+money(e.budget)+" · "+e.ticketStrategy.toLowerCase()+" tickets"));
  if(e.status==="CERTIFIED"){
   root.append(el("p","Certified shared event · Prestige "+e.prestige),button("Read shared Ringside report",()=>port.openResults(e.id)));
   const currentYear=Math.floor(view.weekIndex/52)+1;
   if(view.open&&view.weekIndex%52>=46&&e.year===currentYear)
    root.append(button("Plan next year's supershow",()=>{beginTerms();terms!.year=currentYear+1;terms!.week=1;render();}));
   return;
  }
  if(e.status!=="NEGOTIATING"||!view.open){root.append(el("p","Awaiting World certification."));return;}
  if(script){paintMatch(script);return;}
  const act=(label:string,kind:string,extra:Record<string,unknown>={})=>{
   const b=button(label,()=>void move({kind,...extra}));b.disabled=busy;return b;
  };
  root.append(el("p",e.approvedYou&&e.approvedPartner?"Terms accepted by both managers.":"Event terms await both managers."));
  if(!e.approvedYou)root.append(act("Accept event terms","APPROVE_TERMS"));
  root.append(button("Revise event terms",()=>beginTerms(e)),act("Withdraw event consent","CANCEL"));
  if(!e.approvedYou||!e.approvedPartner)return;
  root.append(el("p","Sharing an exact match requests required wrestler approvals. Re-share after changing the event date; a refusal requires a different script."));
  if(e.forecast)root.append(el("p","Combined cost forecast up to "+money(e.forecast.totalCost)+
   " · shared costs "+money(e.forecast.sharedCost)));
  const own=e.slots.filter(s=>s.side===e.side);
  for(let i=1;i<=4;i++){
   const match=own.find(s=>s.allocation===i);
   const group=el("article");
   group.append(el("strong","Slot "+i+(match?match.shared_match?" · Shared":" · Private":"")),
    ...(match?[el("p",matchText(e,match))]:[]),
    button(match?"Edit slot "+i:"Book slot "+i,()=>beginMatch(e,i)));
   if(match)group.append(act("Remove slot "+i,"REMOVE",{slotId:match.slot_id}));
   root.append(group);
  }
  const sharedOrder=order??e.order;
  if(sharedOrder.length)root.append(el("h4","Running order"));
  for(const [i,id] of sharedOrder.entries()){
   const slot=e.slots.find(s=>s.slot_id===id);
   if(!slot)continue;
   const row=el("article");
   row.append(el("strong",i===sharedOrder.length-1?"Main event":"Match "+(i+1)),el("p",matchText(e,slot)));
   if(slot.side!==e.side&&!slot.partner_approved)
    row.append(act("Approve "+id+" participants, finish and title","APPROVE_SLOT",{slotId:id}));
   else row.append(el("p",slot.partner_approved?"Approved":"Awaiting partner approval"));
   if(i>0)row.append(button("Move "+id+" earlier",()=>{
    order=[...sharedOrder];[order[i-1],order[i]]=[order[i]!,order[i-1]!];render();
   }));
   if(i<sharedOrder.length-1)row.append(button("Make "+id+" main event",()=>{
    order=[...sharedOrder.filter(s=>s!==id),id];render();
   }));
   root.append(row);
  }
  if(order)root.append(act("Share running order","ORDER",{order}));
  root.append(el("p","Your confirmation: "+(e.confirmedYou?"given":"pending")+
   " · Partner: "+(e.confirmedPartner?"given":"pending")));
  root.append(e.confirmedYou?act("Withdraw card confirmation","UNCONFIRM"):
   act("Confirm shared card and main event","CONFIRM"));
 }
 void start();
}
