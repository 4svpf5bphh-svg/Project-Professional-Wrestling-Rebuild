/** Staff Office — mobile-first private promotion dashboard.
 * No extra bottom navigation. Only the controlling player can sign staff.
 */
import type {readStaffWorkspace} from "../db/staff-workspace.js";
import type {StaffConsultation} from "../domain/staff-consultation.js";
import {STAFF_ROLES,type StaffRole} from "../domain/world-staff.js";
import {GORILLA_POLICIES,type GorillaPolicy} from "../domain/gorilla-position.js";
import {staffMeetingDialogue,staffRecommendationVoice} from "./staff-meeting-voice.js";
import {STAFF_PURPOSE} from "../domain/staff-meeting-brief.js";
import {staffOfficeThemeClass} from "../domain/staff-office-themes.js";
import {managementContractHorizon} from "../domain/backstage-management-context.js";
import "./staff-office-themes.css";
export type StaffView=Awaited<ReturnType<typeof readStaffWorkspace>>;
export interface StaffPort{
 load():Promise<StaffView>;
 consult?():Promise<StaffConsultation>;
 saveGorilla?(input:{requestId:string;expectedRevision:number;policy:GorillaPolicy}):Promise<unknown>;
 save(input:{requestId:string;expectedRevision:number;
  allowUnfinishedFallback:boolean;allowLogisticsFallback:boolean;
  autoRenewSameTerms:boolean;
  permittedDays:number[];permittedVenueIds:string[]}):Promise<unknown>;
 hire(input:{requestId:string;expectedRevision:number;staffId:string;
  weeklySalary:number;termWeeks:52|104}):Promise<unknown>;
 release(input:{requestId:string;expectedRevision:number;employmentId:string}):Promise<unknown>;
 renew(input:{requestId:string;expectedRevision:number;employmentId:string;
  weeklySalary:number;termWeeks:52|104}):Promise<unknown>;
 openContracts?(personId?:string):void;openProgrammes?(programmeId?:string):void;openRoster?():void;
 openProspect?(personId:string):void;openMarket?():void;openGorilla?():void;back?():void;
 openBackstage?(personId:string,conversationId:string):void;openBusiness?():void;
}
const el=(tag:string,cls="",content="")=>{
 const x=document.createElement(tag);x.className=cls;x.textContent=content;return x;
};
const button=(text:string,action:()=>void,disabled=false,role?:"primary"|"destructive")=>{
 const b=el("button","ppw-staff-button",text) as HTMLButtonElement;
 if(role)b.dataset.ppwAction=role;
 b.type="button";b.onclick=action;b.disabled=disabled;return b;
};
const money=(amount:number)=>"$"+amount.toLocaleString("en-GB");
const roles=(role:StaffRole)=>role==="SCOUT"?"Talent Scout":
 role.replaceAll("_"," ").toLowerCase()
 .replace(/(^|\s)\S/g,c=>c.toUpperCase());
const weekdays=["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
export function mountStaffDesk(root:HTMLElement,port:StaffPort){
 let view:StaffView|null=null,loading=false,saving=false,error="",notice="";
 let fallback=false,logistics=false,autoRenew=false;
 let gorillaPolicy:GorillaPolicy="STICK_TO_CARD";
 let days=new Set<number>(),venues=new Set<string>(),requestId="";
 let department:StaffRole="ROAD_AGENT",termWeeks:52|104=52;
 let confirming="",renewing="";
 let pane:"MEETINGS"|"TEAM"|"MARKET"="MEETINGS";
 const offers=new Map<string,number>();
 const hydrate=(v:StaffView)=>{
  view=v;fallback=v.allowUnfinishedFallback;logistics=v.allowLogisticsFallback;
  gorillaPolicy=v.gorillaPolicy??"STICK_TO_CARD";
  autoRenew=v.autoRenewSameTerms;days=new Set(v.permittedDays);
  venues=new Set(v.permittedVenueIds);
 };
 async function refresh(){
  loading=true;render();
  try{hydrate(await port.load());error="";}catch(e){
   error=e instanceof Error?e.message:"Staff Office could not load";
  }finally{loading=false;render();}
 }
 async function act(action:"HIRE"|"RELEASE"|"RENEW",identity:string,
  salary=0){
  if(!view?.canEdit||saving)return;
  const requestId=crypto.randomUUID(),expectedRevision=view.worldRevision;
  saving=true;error="";notice="";render();
  try{
   const result=action==="HIRE"?
    await port.hire({requestId,expectedRevision,staffId:identity,
     weeklySalary:salary,termWeeks}):
    action==="RENEW"?await port.renew({requestId,expectedRevision,
     employmentId:identity,weeklySalary:salary,termWeeks}):
    await port.release({requestId,expectedRevision,employmentId:identity});
   const response=result as {status?:string;result?:{accepted?:boolean;reason?:string}};
   if(response?.status==="STALE")throw new Error("Staff contracts changed. Reload before deciding.");
   hydrate(await port.load());confirming="";renewing="";
   notice=response?.result?.accepted===false?
    response.result.reason??"This offer was declined.":
    action==="HIRE"?"Staff contract signed. Weekly payroll now includes this employee.":
    action==="RENEW"?"Staff contract renewed on the agreed terms.":
    "Employee released. The buyout was charged once and the position is free.";
  }catch(e){error=e instanceof Error?e.message:"The employment decision was not saved";}
  finally{saving=false;render();}
 }
 async function save(){
  if(!view?.canEdit||saving)return;
  if(logistics&&(!days.size||!venues.size)){
   error="Choose at least one day and one venue for logistics delegation.";render();return;
  }
  const id=requestId||(requestId=crypto.randomUUID());
  saving=true;error="";notice="";render();
  try{
   const result=await port.save({requestId:id,expectedRevision:view.worldRevision,
    allowUnfinishedFallback:fallback,allowLogisticsFallback:logistics,
    autoRenewSameTerms:autoRenew,permittedDays:logistics?[...days].sort():[],
    permittedVenueIds:logistics?[...venues].sort():[]});
   if((result as {status?:string})?.status==="STALE")
    throw new Error("World settings changed. Reload your instructions.");
   hydrate(await port.load());requestId="";
   notice="Staff instructions saved.";
  }catch(e){error=e instanceof Error?e.message:"Staff permissions could not be saved";}
  finally{saving=false;render();}
 }
 async function saveGorilla(){
  if(!view?.canEdit||saving||!port.saveGorilla)return;
  const requestId=crypto.randomUUID(),expectedRevision=view.worldRevision;
  saving=true;error="";notice="";render();
  try{
   const result=await port.saveGorilla({requestId,expectedRevision,policy:gorillaPolicy});
   if((result as {status?:string})?.status==="STALE")
    throw new Error("Gorilla instructions changed. Reload before deciding.");
   hydrate(await port.load());notice="Gorilla instructions saved before World Lock.";
  }catch(e){error=e instanceof Error?e.message:"Unable to save Gorilla instructions";}
  finally{saving=false;render();}
 }
 function toggle(text:string,desc:string,checked:boolean,
  changed:(checked:boolean)=>void,disabled=false){
  const row=el("label","ppw-staff-toggle");
  const input=document.createElement("input");input.type="checkbox";
  input.checked=checked;input.disabled=disabled;
  input.onchange=()=>{changed(input.checked);requestId="";render();};
  row.append(input,el("strong","",text),el("span","",desc));return row;
 }
 function render(){
  root.classList.add("ppw-editor","ppw-staff","ppw-v22-staff");
  root.dataset.staffOfficeTheme=staffOfficeThemeClass(view?.staffOfficeTheme);
  root.replaceChildren();
  const header=el("header","ppw-staff-head");
  if(port.back)header.append(button("← Back",()=>port.back?.()));
  header.append(el("span","ppw-staff-kicker","PPW / MANAGEMENT DEPARTMENT"));
  const wordmark=el("div","ppw-v22-staff-wordmark");const mark=el("span","ppw-v22-private-mark");mark.setAttribute("aria-hidden","true");mark.innerHTML='<svg viewBox="0 0 64 54" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M3 4h44l12 12v28H27L15 52V44H3z"/><path d="M14 15h33v24H14zM24 15v-5h13v5M14 23h33"/></svg>';
  wordmark.append(mark,el("h1","","Staff Office"));header.append(wordmark,el("p","ppw-staff-muted","Your team. Their expertise. Your final call."));
  root.append(header);
  if(error)root.append(el("p","ppw-alert ppw-error",error));
  if(notice)root.append(el("p","ppw-alert ppw-success",notice));
  if(!view){if(!loading)root.append(button("Retry",()=>void refresh()));return;}
  if(!view.canEdit)root.append(el("p","ppw-staff-lock",
   "The booking deadline has passed. Staff contracts can be reviewed but not changed until the next week."));
  const overview=el("section","ppw-staff-office-overview");
  const cards=el("div","ppw-staff-overview-grid");
  for(const [value,label] of [
   [view.employees.length+"/"+STAFF_ROLES.length,"DEPARTMENTS"],
   [money(view.weeklyPayroll),"WEEKLY PAYROLL"],
   [money(view.promotionCash),"CASH AVAILABLE"]
  ] as const){
   const card=el("div","ppw-staff-overview-metric");
   card.append(el("strong","",value),el("small","",label));cards.append(card);
  }
  overview.append(cards);

  root.append(overview);
  const nav=el("nav","ppw-staff-nav");
  nav.setAttribute("aria-label","Staff Office sections");
  for(const [key,label] of [
   ["MEETINGS","Meetings"],["TEAM","My Staff"],["MARKET","Staff Market"]
  ] as const){
   const tab=button(label,()=>{pane=key;render();});
   tab.setAttribute("aria-current",pane===key?"page":"false");
   nav.append(tab);
  }
  root.append(nav);
  if(pane==="MEETINGS"&&port.openGorilla){const shortcut=button("Gorilla Position",()=>port.openGorilla?.());shortcut.classList.add("ppw-v22-gorilla-shortcut");shortcut.append(el("small","","Pre-show match contingencies →"));root.append(shortcut);}
  const meeting=el("section","ppw-staff-panel ppw-staff-meetings");
  meeting.append(el("span","ppw-staff-kicker","STAFF MEETING"),
   el("h2","","Around the table"),
   el("p","ppw-staff-muted",
    "What your hired specialists know, what they actually change and where you make the final call."));
  if(port.consult&&view.canEdit&&view.meetings?.some(m=>m.staffName)){
   const panel=el("section","ppw-staff-panel ppw-staff-consultation"),content=el("div","");
   panel.append(el("strong","","Consult the team"),
    el("p","ppw-staff-muted","One optional consultation each game week, within the shared AI allowance. Existing reports and decisions remain authoritative."));
   const control=button("Ask staff for their views",()=>{
    if(control.disabled)return;
    control.disabled=true;content.replaceChildren(el("p","ppw-staff-muted","Consulting your staff…"));
    void port.consult!().then(response=>{
     if(!content.isConnected)return;
     content.replaceChildren();
     if(response.revision!==view?.worldRevision){
      content.append(el("p","ppw-staff-muted","The office has changed. Use the current reports."));return;
     }
     const items=response.items.filter(i=>!i.mailId);
     for(const item of items){
      const note=el("article","ppw-staff-consultation-note");
      note.append(el("strong","",item.staffName+" · "+roles(item.role)),
       el("p","ppw-staff-dialogue",item.opinion),
       el("p","ppw-staff-meeting-recommendation",item.suggestion));
      const action=item.target==="contracts"?port.openContracts:
       item.target==="roster"?port.openRoster:item.target==="programmes"?port.openProgrammes:
       item.target==="gorilla"?port.openGorilla:item.target==="market"?port.openMarket:undefined;
      const labels={contracts:"Review contracts",roster:"Review roster",programmes:"Review programmes",
       gorilla:"Open Gorilla Position",market:"Browse Talent Market",staff:"Review staff"};
      if(action&&item.target)note.append(button(labels[item.target],()=>action()));
      content.append(note);
     }
     if(!items.length)content.append(el("p","ppw-staff-muted",response.status==="PENDING"?
      "The weekly consultation is already claimed. Your ordinary reports remain available.":
      "No additional verified advice is available. Use the existing reports below."));
     if(response.items.some(i=>i.mailId))content.append(el("p","ppw-staff-muted",
      "Your unresolved staff disagreement also has consultation views in Backstage."));
    }).catch(()=>{if(content.isConnected)content.replaceChildren(el("p","ppw-staff-muted",
     "Consultation unavailable. Your ordinary staff advice remains below."));})
     .finally(()=>{if(control.isConnected)control.disabled=false;});
   });
   panel.append(control,content);meeting.append(panel);
  }
  const attendees=el("div","ppw-staff-meeting-grid");
  for(const shared of view.managementCases??(view.managementCase?[view.managementCase]:[])){
   const followUp=el("article","ppw-staff-meeting-brief");
   const briefs=(view.managementBriefs??view.meetings).filter(brief=>
    brief.staffName&&brief.conversationId===shared.conversationId);
   const needsReply=shared.requestStatus==="PENDING"&&!shared.renewalArranged&&!shared.renewalPending;
   const needsAttention=needsReply||briefs.some(brief=>brief.urgency==="ACTION");
   followUp.append(el("strong","",shared.personName),
    el("small","ppw-staff-muted",needsAttention?"Needs attention":"Still open"),
    el("p","",shared.renewalArranged?(shared.nextShowCovered?
     "Signed terms cover the next planned event.":"Follow-on terms signed."):
     shared.renewalPending?"Renewal offer awaiting a decision.":managementContractHorizon(shared.context)));
   for(const brief of briefs){
    followUp.append(el("p","ppw-staff-dialogue",brief.staffName+" · "+brief.message),
     el("p","ppw-staff-meeting-recommendation",brief.nextStep));
   }
   if(port.openBackstage)followUp.append(button("Open conversation",
    ()=>port.openBackstage?.(shared.personId,shared.conversationId)));
   if(shared.kind==="CONTRACT"&&port.openContracts)followUp.append(button("Review contract",
    ()=>port.openContracts?.(shared.personId)));
   if(port.openProgrammes&&shared.context.programmeId)followUp.append(button("Review programme",
    ()=>port.openProgrammes?.(shared.context.programmeId!)));
   meeting.append(followUp);
  }
  if(view.financialAdvice){
   const finance=el("details","ppw-staff-meeting-brief");
   finance.append(el("summary","","Financial adviser"),
    el("p","",view.financialAdvice.summary),
    el("p","",view.financialAdvice.operatingRoom<0?
     "Before adding a weekly guarantee, compare an existing roster booking or reserve a smaller package for the dates you actually need.":
     "Set aside the next venue and production costs before agreeing a signing bonus. Compare a short deal with a full renewal."));
   if(port.openBusiness)finance.append(button("Review spending policy",()=>port.openBusiness?.()));
   meeting.append(finance);
  }
  // Put genuinely urgent staffed decisions first; vacancies stay last.
  // Pure sorting, no extra World query or editor state change.
  const urgencyRank={ACTION:0,WATCH:1,CLEAR:2} as const;
  const orderedBriefs=[...(view.meetings??[])].sort((a,b)=>
   (a.staffName?urgencyRank[a.urgency]:3)-
   (b.staffName?urgencyRank[b.urgency]:3));
  const featured=el("div","ppw-v22-staff-featured");
  for(const brief of orderedBriefs){
   if(brief.staffName&&!brief.conversationId&&brief.urgency!=="CLEAR"){
    const card=el("article","ppw-v22-staff-report");const identity=el("div","ppw-v22-staff-person");const copy=el("div");copy.append(el("strong","",brief.staffName),el("small","",roles(brief.role)+(brief.personality?" · "+brief.personality:"")));identity.append(el("span","ppw-staff-manager-avatar",brief.staffName.split(" ").slice(0,2).map(v=>v[0]).join("")),copy);card.append(identity);
    if(brief.specialism)card.append(el("small","ppw-staff-kicker",brief.specialism.toUpperCase()));
    card.append(el("p","ppw-staff-dialogue",staffMeetingDialogue({role:brief.role,staffName:brief.staffName,personality:brief.personality,message:brief.message})));
    const action=brief.target==="contracts"?port.openContracts:brief.target==="roster"?port.openRoster:brief.target==="programmes"?port.openProgrammes:brief.target==="gorilla"?port.openGorilla:brief.target==="market"?port.openMarket:undefined;
    const label=brief.target==="contracts"?"Review contracts":brief.target==="roster"?"Review roster":brief.target==="programmes"?"Review programmes":brief.target==="gorilla"?"Open Gorilla Position":"Browse Talent Market";
    if(action)card.append(button(label,()=>action(),false,"primary"));
    featured.append(card);
   }
   const slot=el("details","ppw-staff-meeting-brief");
   const lead=el("summary","");
   const caption=el("div","");
   const remit=STAFF_PURPOSE[brief.role];
   caption.append(el("span","ppw-staff-kicker",roles(brief.role)),
    el("strong","",brief.staffName??"Vacant · no specialist employed"));
   lead.append(caption);slot.append(lead);
   slot.append(el("p","ppw-staff-meeting-context",remit.responsibility+" — "+remit.effect));
   if(brief.staffName&&brief.conversationId){
    slot.append(el("p","ppw-staff-muted","See the connected conversation above."));
   }else if(brief.staffName){
    slot.append(el("p","ppw-staff-dialogue",
     staffMeetingDialogue({role:brief.role,staffName:brief.staffName,
      personality:brief.personality,message:brief.message})));
    if(brief.nextStep)slot.append(el("p","ppw-staff-meeting-recommendation",
     staffRecommendationVoice({role:brief.role,personality:brief.personality,
      urgency:brief.urgency,nextStep:brief.nextStep,
      specialism:brief.specialism})));
    if(brief.specialism)slot.append(el("small","ppw-staff-meeting-specialism",
     "Specialism: "+brief.specialism));
   }else{
    // The house office knows basic facts but is not a substitute for a
    // hired specialist. Don't invent a staff voice or suggest they acted.
    slot.append(el("p","ppw-staff-dialogue",
     "No specialist has been hired for this department."));
   }
   slot.append(el("small","ppw-staff-meeting-boundary",remit.boundary));
   // Keep standing permissions visible without repeating the report.
   if(brief.role==="TALENT_MANAGER"&&brief.staffName)
    slot.append(el("small","ppw-staff-meeting-policy",
     "Same-terms renewal delegation: "+(view.autoRenewSameTerms?"enabled":"disabled")));
   if(brief.role==="ROAD_AGENT"&&brief.staffName)
    slot.append(el("small","ppw-staff-meeting-policy",
     "Standing Gorilla policy: "+gorillaPolicy.replaceAll("_"," ").toLowerCase()));
   if(brief.role==="SCOUT"&&brief.staffName&&view.scoutReport?.length){
    for(const prospect of view.scoutReport){
     const item=el("div","ppw-staff-scout-pick");
     item.append(el("strong","",prospect.name),
      el("small","",prospect.observation));
     if(port.openProspect){
      const open=button("View profile",()=>port.openProspect?.(prospect.personId));
      open.setAttribute("aria-label","View "+prospect.name+"'s profile");
      item.append(open);
     }
     slot.append(item);
    }
    if(port.openMarket)slot.append(button("Browse Talent Market",()=>port.openMarket?.()));
   }
   if(brief.staffName)slot.append(el("small","ppw-staff-voice",
    "— "+brief.staffName+" · "+roles(brief.role)));
   if(!brief.staffName)slot.append(button("Browse staff for this role",()=>{
    department=brief.role;pane="MARKET";render();
   }));
   if(brief.staffName&&brief.target==="contracts"&&port.openContracts)
    slot.append(button("Review contracts",()=>port.openContracts?.()));
   if(brief.staffName&&brief.target==="roster"&&port.openRoster)
    slot.append(button("Review roster",()=>port.openRoster?.()));
   if(brief.staffName&&brief.target==="programmes"&&port.openProgrammes)
    slot.append(button("Review programmes",()=>port.openProgrammes?.()));
   if(brief.staffName&&brief.target==="gorilla"&&port.openGorilla)
    slot.append(button("Open Gorilla Position",()=>port.openGorilla?.()));
   attendees.append(slot);
  }
  const allDepartments=document.createElement("details");
  allDepartments.className="ppw-staff-full-meeting";
  const fullSummary=document.createElement("summary");
  fullSummary.textContent="Full staff meeting · "+STAFF_ROLES.length+" departments";
  allDepartments.append(fullSummary,attendees);
  if(featured.childElementCount)meeting.append(featured);
  meeting.append(allDepartments);
  if(pane==="MEETINGS")root.append(meeting);
  if(port.saveGorilla){
   const gorilla=el("section","ppw-staff-panel ppw-gorilla-policy");
   gorilla.append(el("span","ppw-staff-kicker","GORILLA POSITION"),
    el("h2","","Showtime instructions"),
    el("p","ppw-staff-muted",
     "Choose your standing instruction before the one World Lock. Your Road Agent can respond to verified crowd, medical or timing incidents; scripted winners and finishes never change."));
   const choices=el("div","ppw-gorilla-choices");
   choices.setAttribute("role","group");
   choices.setAttribute("aria-label","Gorilla standing policy");
   const names:Record<GorillaPolicy,string>={
    STICK_TO_CARD:"Stick to the card",USE_JUDGEMENT:"Use judgement",
    FOLLOW_THE_CROWD:"Follow the crowd",PROTECT_KEY_PLANS:"Protect key plans"};
   for(const policy of GORILLA_POLICIES){
    const control=button(names[policy],()=>{gorillaPolicy=policy;render();},
     !view.canEdit||saving);
    control.setAttribute("aria-pressed",String(gorillaPolicy===policy));
    choices.append(control);
   }
   gorilla.append(choices,button("Save Gorilla instructions",
    ()=>void saveGorilla(),!view.canEdit||saving));
   if(port.openGorilla)gorilla.append(button("Prepare individual match contingencies →",
    ()=>port.openGorilla?.(),saving));
   if(!view.employees.some(e=>e.role==="ROAD_AGENT"))
    gorilla.append(el("p","ppw-staff-muted",
     "Basic house cover protects the script. Hire a Road Agent to delegate competent on-air adaptations."));
   if(pane==="MEETINGS")root.append(gorilla);
  }
  const team=el("section","ppw-staff-panel ppw-staff-team");
  team.append(el("span","ppw-staff-kicker","YOUR BACKSTAGE CREW"),
   el("h2","","Departments"),el("p","ppw-staff-muted",
    "One exclusive World employee per role. Vacancies have basic cover. Renewals replace the existing salary and remaining term immediately."));
  const teamRows=el("div","ppw-staff-team-list");
  for(const role of STAFF_ROLES){
   const member=view.employees.find(e=>e.role===role);

   const item=el("article","ppw-staff-role-row");item.dataset.vacant=String(!member);
   item.append(el("span","ppw-staff-manager-avatar",member?
    member.name.split(" ").slice(0,2).map(w=>w[0]).join(""):"＋"));
   const detail=el("div","ppw-staff-role-info");
   detail.append(el("small","",roles(role).toUpperCase()),
    el("strong","",member?.name??"Position vacant"),
    el("span","",member?
     member.personality+" · "+member.specialism+" · "+money(member.weeklySalary)+"/wk":
     "Basic cover · no weekly staff wage"));
   if(member){const metrics=el("div","ppw-v22-staff-metrics");for(const [label,value] of [["Craft",member.craft],["People",member.people],["Reliability",member.reliability],["Morale",member.morale]] as const){const metric=el("span");metric.append(el("small","",label),el("strong","",String(value)));metrics.append(metric);}detail.append(metrics);}
   if(member)detail.append(el("span","",
    member.weeksRemaining+" weeks remaining · "+
    money(member.weeklySalary)+" per week · "+
    money(member.buyoutCost)+" buyout"));
   item.append(detail);
   if(member){
    const actions=el("div","ppw-staff-actions");
    if(member.weeksRemaining<=13){
     if(renewing===member.employmentId){
      const entry=salaryInput(member.employmentId,member.weeklySalary);
      actions.append(entry,button("Offer renewal",
       ()=>void act("RENEW",member.employmentId,Number(entry.value)),
       saving||!view.canEdit));
     }else actions.append(button("Renew",()=>{
      renewing=member.employmentId;offers.set(member.employmentId,member.weeklySalary);render();
     },saving||!view.canEdit));
    }
    if(confirming===member.employmentId){
     actions.append(el("span","ppw-staff-buyout",
      "Buyout "+money(member.buyoutCost)+" · exact remaining wages"),
      button("Confirm buyout",()=>void act("RELEASE",member.employmentId),
       saving||!view.canEdit||view.promotionCash<member.buyoutCost,"destructive"),
      button("Cancel",()=>{confirming="";render();}));
    }else actions.append(button("Release",()=>{confirming=member.employmentId;render();},
     saving||!view.canEdit));
    item.append(actions);
    item.append(staffDossier(member));
   }else item.append(button("Recruit",()=>{
    department=role;pane="MARKET";render();
   }));
   teamRows.append(item);
  }
  team.append(teamRows);
  if(pane==="TEAM")root.append(team);
  const market=el("section","ppw-staff-panel ppw-staff-market");
  market.id="ppw-staff-market";
  market.append(el("span","ppw-staff-kicker","SHARED WORLD TALENT"),
   el("h2","","Staff Market"),
   el("p","ppw-staff-muted",
    "Unique people, not generic upgrades. Offer a weekly wage and a one- or two-year agreement."));
  const departments=el("div","ppw-staff-departments");
   departments.setAttribute("role","group");
   departments.setAttribute("aria-label","Staff departments");
  for(const role of STAFF_ROLES){
   const tab=button(roles(role),()=>{department=role;render();});
   tab.setAttribute("aria-pressed",String(department===role));
   departments.append(tab);
  }
  market.append(departments);
  const duration=el("select","ppw-staff-term") as HTMLSelectElement;
  for(const [weeks,label] of [[52,"1 year"],[104,"2 years"]] as const){
   const option=document.createElement("option");
   option.value=String(weeks);option.textContent=label;duration.append(option);
  }
  duration.value=String(termWeeks);
  duration.onchange=()=>{termWeeks=Number(duration.value) as 52|104;};
  duration.setAttribute("aria-label","Contract length");
  const options=el("div","ppw-staff-term-options");
  options.append(el("strong","","Contract length"),duration);market.append(options);
  const candidates=el("div","ppw-staff-candidates");
  const available=view.market.filter(m=>m.role===department);
  if(!available.length)candidates.append(el("p","ppw-staff-muted",
   "No free candidates in this department. A rival may have hired them."));
  for(const candidate of available){
   const card=el("article","ppw-staff-candidate ppw-staff-market-card");
   const identity=el("div","ppw-v22-candidate-identity");
   const former=view.employmentHistory.find(e=>e.staffId===candidate.staffId);
   identity.append(el("strong","",candidate.name),
    el("small","",candidate.personality+" · "+candidate.specialism),
    el("small","","ASKING "+money(candidate.weeklySalary)+"/week"));
   const metrics=el("div","ppw-v22-staff-metrics");for(const [label,value] of [["Craft",candidate.craft],["People",candidate.people],["Reliability",candidate.reliability]] as const){const metric=el("span");metric.append(el("small","",label),el("strong","",String(value)));metrics.append(metric);}identity.append(metrics);
   if(candidate.formerWrestlerId)identity.append(el("small","",
    "FORMER WRESTLER · "+(candidate.careerNote??"Verified career experience")));
   if(former)identity.append(el("small","",
    "PREVIOUSLY: "+former.promotionName+" · staff career record"));
   const amount=salaryInput(candidate.staffId,candidate.weeklySalary);
   const controls=el("div","ppw-staff-market-actions");
   controls.append(amount,button("Offer contract",
    ()=>void act("HIRE",candidate.staffId,Number(amount.value)),
    saving||!view.canEdit||view.employees.some(e=>e.role===department),"primary"));
   card.append(identity,staffDossier(candidate),controls);candidates.append(card);
  }
  market.append(candidates);if(pane==="MARKET")root.append(market);
  const continuity=el("section","ppw-staff-panel");
  continuity.append(el("h2","","Show cover and delegation"),
   toggle("Emergency cover for an unfinished show",
    "Staff can arrange a fallback if you miss World Lock; existing scripted finishes remain untouched.",
    fallback,v=>{fallback=v;},!view.canEdit||saving),
   toggle("Delegate same-terms wrestler renewals",
    "Your employed Talent Manager submits unchanged terms close to expiry. Wrestlers can refuse.",
    autoRenew,v=>{autoRenew=v;},!view.talentManager||!view.canEdit||saving),
   toggle("Permit scheduling assistance",
    "Staff may choose only dates and venues that you explicitly approve.",
    logistics,v=>{logistics=v;},!view.canEdit||saving));
  if(logistics){
   const weekdaysBlock=el("div","ppw-staff-picks");
   for(const [i,day] of weekdays.entries())weekdaysBlock.append(toggle(day,"",days.has(i+1),
    value=>{if(value)days.add(i+1);else days.delete(i+1);},!view.canEdit||saving));
   continuity.append(el("h3","","Approved show days"),weekdaysBlock);
   const venuesBlock=el("div","ppw-staff-picks");
   for(const venue of view.venues)venuesBlock.append(toggle(venue.name,
    venue.capacity===null?"Available hall":venue.capacity.toLocaleString("en-GB")+" seats",
    venues.has(venue.venueId),
    value=>{if(value)venues.add(venue.venueId);else venues.delete(venue.venueId);},
    !view.canEdit||saving));
   continuity.append(el("h3","","Approved venues"),venuesBlock);
  }
  if(view.lockedLogisticsDelegated)continuity.append(el("p","ppw-staff-muted",
   "This week's scheduling instructions are already frozen."));
  continuity.append(button(saving?"Saving…":"Save staff instructions",()=>void save(),
   !view.canEdit||saving||loading));
  if(pane==="MEETINGS")root.append(continuity);
 }
 function staffDossier(member:StaffView["market"][number]){
  const details=el("details","ppw-staff-dossier");
  details.append(el("summary","","View "+member.name+"'s dossier"));
  const profile=el("div","ppw-staff-dossier-body");
  const temperament:Record<typeof member.personality,string>={
   FRANK:"A forthright voice. Doesn't dress up uncomfortable advice.",
   PATIENT:"Calm under pressure and happier building steadily.",
   AMBITIOUS:"Focused on big opportunities and professional progress.",
   LOYAL:"Places trust, stable teams and relationships first.",
   ECCENTRIC:"Brings unusual ideas and an unconventional approach."
  };
  if(member.formerWrestlerId)profile.append(el("p","",
   "Former wrestler · "+(member.careerNote??"Verified career history")));
  profile.append(el("p","",temperament[member.personality]),
   el("p","",roles(member.role)+" specialist · "+member.specialism));
  const attributes=el("div","ppw-staff-attribute-list");
  for(const [name,score] of [["Craft",member.craft],
    ["People",member.people],["Reliability",member.reliability]] as const){
   const row=el("div","ppw-staff-attribute");
   const meter=el("meter","") as HTMLMeterElement;
   meter.min=0;meter.max=100;meter.value=score;
   meter.setAttribute("aria-label",name+" "+score+"/100");
   row.append(el("span","",name+" · "+score),meter);
   attributes.append(row);
  }
  profile.append(attributes);
  const history=view?.employmentHistory.filter(e=>e.staffId===member.staffId)??[];
  if(history.length){
   const career=el("div","ppw-staff-career");
   career.append(el("strong","","World employment history"));
   for(const job of history.slice(0,5)){
    career.append(el("p","",job.promotionName+" · "+roles(job.role)+
     " · Week "+(job.startedWeekIndex+1)+"–"+(job.endedWeekIndex+1)));
   }
   profile.append(career);
  }else profile.append(el("p","ppw-staff-muted",
   "No previous completed staff employment recorded in this World."));
  details.append(profile);return details;
 }
 function salaryInput(id:string,asking:number){
  const input=el("input","ppw-staff-salary") as HTMLInputElement;
  input.type="number";input.min="1";input.max="1000000";
  input.value=String(offers.get(id)??asking);
  input.setAttribute("aria-label","Weekly salary offer");
  input.oninput=()=>offers.set(id,Number(input.value));
  return input;
 }
 void refresh();
 return {refresh};
}
