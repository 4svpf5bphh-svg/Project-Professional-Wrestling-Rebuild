import {producerSavingRate} from "../domain/staff-production.js";
import {activeRightHandCharacter,appendRightHand,rightHandLabel,rightHandName} from "./right-hand.js";
import {HEAD_BOOKER_TONES,HEAD_BOOKER_TONE_LABELS,type HeadBookerTone} from "../domain/booker-note.js";
/** Staff Office — mobile-first private promotion dashboard.
 * No extra bottom navigation. Only the controlling player can sign staff.
 */
import type {readStaffWorkspace} from "../db/staff-workspace.js";
import type {ConsultationItem,StaffConsultation} from "../domain/staff-consultation.js";
import {STAFF_ROLES,type StaffRole} from "../domain/world-staff.js";
import {GORILLA_POLICIES,type GorillaPolicy} from "../domain/gorilla-position.js";

import {type StaffMeetingTarget} from "../domain/staff-meeting-brief.js";
import {staffOfficeThemeClass} from "../domain/staff-office-themes.js";
import {managementContractHorizon} from "../domain/backstage-management-context.js";
import {staffOfficeBrand,staffOfficeSections} from "./staff-office-presentation.js";
import {staffRoleCapacity} from "../domain/staff-coverage.js";
export type StaffView=Awaited<ReturnType<typeof readStaffWorkspace>>;
export interface StaffPort{
 load():Promise<StaffView>;
 consult?():Promise<StaffConsultation>;
 saveGorilla?(input:{requestId:string;expectedRevision:number;policy:GorillaPolicy}):Promise<unknown>;
 save(input:{requestId:string;expectedRevision:number;
  allowUnfinishedFallback:boolean;allowLogisticsFallback:boolean;
  autoRenewSameTerms:boolean;aiHeadBooker?:boolean;aiHeadBookerProgrammes?:boolean;
  aiHeadBookerTone?:HeadBookerTone|null;
  permittedDays:number[];permittedVenueIds:string[]}):Promise<unknown>;
 hire(input:{requestId:string;expectedRevision:number;staffId:string;
  weeklySalary:number;termWeeks:52|104}):Promise<unknown>;
 release(input:{requestId:string;expectedRevision:number;employmentId:string}):Promise<unknown>;
 renew(input:{requestId:string;expectedRevision:number;employmentId:string;
  weeklySalary:number;termWeeks:52|104}):Promise<unknown>;
 reviewRenewals?():void;openContracts?(personId?:string):void;openProgrammes?(programmeId?:string):void;openRoster?():void;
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
type StaffPane=typeof staffOfficeSections[number][0];
const urgencyRank={ACTION:0,WATCH:1,CLEAR:2};
const agendaLabels={ACTION:"Needs attention",WATCH:"Worth a look",CLEAR:"Routine"};
export function mountStaffDesk(root:HTMLElement,port:StaffPort,initialPane:StaffPane="MEETINGS"){
 let view:StaffView|null=null,loading=false,saving=false,error="",notice="";
 let headBookerTone:HeadBookerTone|null=null;
 let headBooker=false,headBookerProgrammes=false,fallback=false,logistics=false,autoRenew=false;
 let gorillaPolicy:GorillaPolicy="STICK_TO_CARD";
 let days=new Set<number>(),venues=new Set<string>(),requestId="";
 let department:StaffRole="ROAD_AGENT",termWeeks:52|104=52;
 let confirming="",renewing="";
 let pane=initialPane;
 let meetingElement:HTMLElement|undefined;
 let consultation:StaffConsultation|undefined,consulting=false,consultError="";
 const openedMeetingRows=new Set<string>();
 const offers=new Map<string,number>();
 const hydrate=(v:StaffView)=>{
  if(view&&(view.year!==v.year||view.week!==v.week||view.worldRevision!==v.worldRevision)){
   consultation=undefined;consultError="";
  }
  view=v;headBookerTone=v.aiHeadBookerTone??null;headBooker=!!v.aiHeadBooker;headBookerProgrammes=!!v.aiHeadBookerProgrammes;fallback=v.allowUnfinishedFallback;logistics=v.allowLogisticsFallback;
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
  if(!view||saving||(action==="HIRE"?!(view.canHire??view.canEdit):!view.canEdit))return;
  const requestId=crypto.randomUUID(),expectedRevision=view.worldRevision;
  saving=true;error="";notice="";render();
  try{
   const result=action==="HIRE"?
    await port.hire({requestId,expectedRevision,staffId:identity,
     weeklySalary:salary,termWeeks}):
    action==="RENEW"?await port.renew({requestId,expectedRevision,
     employmentId:identity,weeklySalary:salary,termWeeks}):
    await port.release({requestId,expectedRevision,employmentId:identity});
   const response=result as {status?:string;result?:{accepted?:boolean;pending?:boolean;reason?:string}};
   if(response?.status==="STALE")throw new Error("Staff contracts changed. Reload before deciding.");
   hydrate(await port.load());confirming="";renewing="";
   notice=response?.result?.accepted===false?
    response.result.reason??"This offer was declined.":
    response?.result?.pending?(view?.preparationWeek?"Staff bid sealed until Week 1.":"Private staff offer submitted for this World Lock."):
    action==="HIRE"?"Staff contract signed. Weekly payroll now includes this employee.":
    action==="RENEW"?"Staff contract renewed on the agreed terms.":
    "Employee released. The buyout was charged once and the position is free.";
  }catch(e){error=e instanceof Error?e.message:"The employment decision was not saved";}
  finally{saving=false;render();
   root.querySelector(":scope > .ppw-alert")?.scrollIntoView({block:"center",behavior:"auto"});}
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
    ...(headBooker!==!!view.aiHeadBooker?{aiHeadBooker:headBooker}:{}),
    ...(headBookerProgrammes!==!!view.aiHeadBookerProgrammes?{aiHeadBookerProgrammes:headBookerProgrammes}:{}),
    ...(headBookerTone!==(view.aiHeadBookerTone??null)?{aiHeadBookerTone:headBookerTone}:{}),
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
  root.classList.add("ppw-editor","ppw-staff");
  root.dataset.staffOfficeTheme=staffOfficeThemeClass(view?.staffOfficeTheme);
  rememberMeetingRows();
  root.replaceChildren();
  meetingElement=undefined;
  const header=el("header","ppw-staff-head");
  if(port.back)header.append(button("← Back",()=>port.back?.()));
  header.append(staffOfficeBrand(view?.staffOfficeTheme));
  root.append(header);
  if(error)root.append(el("p","ppw-alert ppw-error",error));
  if(notice){
   const feedback=el("p","ppw-alert ppw-success",notice);
   feedback.setAttribute("role","status");root.append(feedback);
  }
  if(!view){if(!loading)root.append(button("Retry",()=>void refresh()));return;}
  if(view.preparationWeek)root.append(el("p","ppw-staff-lock",
   view.canHire?"Preparation: staff bids close at the end of preparation. Winning hires start in Week 1. Other staff instructions open in Week 1.":"Staff decisions open when competitive play begins."));
  else if(!view.canEdit)root.append(el("p","ppw-staff-lock",
   "The booking deadline has passed. Staff contracts can be reviewed but not changed until the next week."));
  const overview=el("section","ppw-staff-office-overview");
  const cards=el("div","ppw-staff-overview-grid");
  const coverage=(view as Partial<StaffView>).staffCoverage??null;
  const deptValue=coverage&&coverage.requiredSeats>0
   ?coverage.filledRequiredSeats+"/"+coverage.requiredSeats
   :view.employees.length+"/"+STAFF_ROLES.length;
  const deptLabel=coverage&&coverage.requiredSeats>0?"TIER COVERAGE":"DEPARTMENTS";
  for(const [value,label] of [
   [deptValue,deptLabel],
   [money(view.weeklyPayroll),"WEEKLY PAYROLL"],
   [money(view.promotionCash),"CASH AVAILABLE"]
  ] as const){
   const card=el("div","ppw-staff-overview-metric");
   card.append(el("strong","",value),el("small","",label));cards.append(card);
  }
  overview.append(cards);
  if(coverage&&(coverage.requiredSeats>0||coverage.totalActiveSeats>0)){
   const strip=el("div","ppw-staff-coverage-strip");
   if(coverage.requiredSeats===0){
    strip.append(el("small","ppw-staff-muted","Independent tier · specialist staff optional ("+coverage.totalActiveSeats+" active)"));
   }else if(!coverage.vacancies.length){
    strip.append(el("small","ppw-staff-muted",coverage.tier+" tier · all "+coverage.requiredSeats+" required desks filled"));
   }else if(!coverage.uncoveredRoles.length){
    const graceMax=Math.max(coverage.tierGraceWeeksRemaining,...coverage.vacancies.map(v=>v.graceWeeksRemaining));
    strip.append(el("small","ppw-staff-muted",coverage.tier+" tier · 4-week grace ("+graceMax+" wks left) · open: "+coverage.vacancies.map(v=>roles(v.role)).join(", ")));
   }else{
    const effects:string[]=[];
    if(coverage.presentationDrag>0)effects.push("-"+coverage.presentationDrag.toFixed(1)+" crowd presentation");
    if(coverage.productionSurchargeRate>0)effects.push("+4% production overrun");
    if(coverage.medicalUncovered)effects.push("higher injury/recovery load");
    else if(coverage.trainerUncovered)effects.push("slower recovery");
    strip.append(el("small","ppw-staff-coverage-alert",
     coverage.tier+" tier shortfall ("+coverage.uncoveredRoles.map(r=>roles(r)).join(", ")+")"+
     (effects.length?" · "+effects.join(", "):"")));
    strip.append(button("Recruit open desk →",()=>{
     department=coverage.uncoveredRoles[0]??coverage.vacancies[0]!.role;
     selectPane("MARKET");
    }));
   }
   overview.append(strip);
  }

  root.append(overview);
  if(!saving&&!loading)appendRightHand(root,view.rightHand,"Staffing and availability");
  const nav=el("nav","ppw-staff-nav ppw-staff-workspaces");
  nav.setAttribute("aria-label","Staff Office sections");
  for(const [key,label] of staffOfficeSections){
   if(key==="GORILLA"&&!port.saveGorilla&&!port.openGorilla)continue;
   const tab=button(label,()=>selectPane(key));
   tab.dataset.staffPane=key;
   if(pane===key)tab.setAttribute("aria-current","page");
   nav.append(tab);
  }
  root.append(nav);
  if(pane==="MEETINGS"){
   meetingElement=renderMeeting(view);
   root.append(meetingElement);
   return;
  }
  if(pane==="GORILLA"){
   const gorilla=el("section","ppw-staff-panel ppw-gorilla-policy");
   gorilla.append(el("span","ppw-staff-kicker","GORILLA POSITION"),
    el("h2","","Showtime instructions"),
    el("p","ppw-staff-muted",
     "Choose your standing instruction before the one World Lock. Your Road Agent can respond to crowd, medical or timing incidents; scripted winners and finishes never change."));
   const choices=el("div","ppw-gorilla-choices");
   choices.setAttribute("role","group");
   choices.setAttribute("aria-label","Gorilla standing policy");
   const names:Record<GorillaPolicy,string>={
    STICK_TO_CARD:"Stick to the card",USE_JUDGEMENT:"Use judgement",
    FOLLOW_THE_CROWD:"Follow the crowd",PROTECT_KEY_PLANS:"Protect key plans"};
   for(const policy of GORILLA_POLICIES){
    const control=button(names[policy],()=>{gorillaPolicy=policy;render();},
     !view.canEdit||saving||!port.saveGorilla);
    control.setAttribute("aria-pressed",String(gorillaPolicy===policy));
    choices.append(control);
   }
   const actions=el("div","ppw-staff-actions");
   if(port.saveGorilla)actions.append(button("Save Gorilla instructions",()=>void saveGorilla(),!view.canEdit||saving,"primary"));
   if(port.openGorilla)actions.append(button("Prepare individual match contingencies →",
    ()=>port.openGorilla?.(),saving));
   gorilla.append(choices,actions);
   if(!view.employees.some(e=>e.role==="ROAD_AGENT"))
    gorilla.append(el("p","ppw-staff-muted",
     "Basic house cover protects the script. Hire a Road Agent to delegate competent on-air adaptations."));
   root.append(gorilla);
   return;
  }
  const team=el("section","ppw-staff-panel ppw-staff-team");
  team.append(el("span","ppw-staff-kicker","YOUR BACKSTAGE CREW"),
   el("h2","","Departments"),el("p","ppw-staff-muted",
    "Unique World specialists per role (up to two Commentators). Vacancies have basic cover; higher tiers expect dedicated leads."));
  const teamRows=el("div","ppw-staff-team-list");
  for(const role of STAFF_ROLES){
   const roleMembers=view.employees.filter(e=>e.role===role);
   const showDuo=role==="COMMENTATOR"&&((view as Partial<StaffView>).tier==="GLOBAL"||roleMembers.length>=1||
    (view.staffOffers??[]).some(b=>b.role==="COMMENTATOR"&&b.status==="PENDING"));
   const seatList=showDuo?[1,2]:[1];
   for(const seat of seatList){
    const member=role==="COMMENTATOR"
     ?(roleMembers.find(e=>(e.roleSlot??1)===seat)??(seat===1&&roleMembers.length===1&&(roleMembers[0]!.roleSlot??1)===1?roleMembers[0]:undefined))
     :roleMembers[0];
    const item=el("article","ppw-staff-role-row");
    item.append(el("span","ppw-staff-manager-avatar",member?
     member.name.split(" ").slice(0,2).map(w=>w[0]).join(""):"＋"));
    const detail=el("div","ppw-staff-role-info");
    const roleHeading=role==="COMMENTATOR"&&showDuo
     ?(seat===1?"COMMENTATOR · LEAD (SEAT 1)":"COMMENTATOR · CO-HOST (SEAT 2)")
     :roles(role).toUpperCase();
    const roleVacantSub=role==="REFEREE"
     ?"Head of Refereeing · basic cover · no weekly staff wage"
     :"Basic cover · no weekly staff wage";
    const roleActiveSub=member
     ?(role==="REFEREE"?"Head of Refereeing · ":"")+member.personality+" · "+member.specialism
     :roleVacantSub;
    detail.append(el("small","",roleHeading),
     el("strong","",member?.name??"Position vacant"),
     el("span","",roleActiveSub));
    if(member)detail.append(
     staffAttributes([["Craft",member.craft],["People",member.people],
      ["Reliability",member.reliability],["Morale",member.morale]]),
     el("span","","Expires Y"+(Math.floor(member.expiresWeekIndex/52)+1)+" · W"+(member.expiresWeekIndex%52+1)+
      " ("+member.weeksRemaining+" weeks left)"),
     el("span","",money(member.weeklySalary)+" per week · "+money(member.buyoutCost)+" buyout"));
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
  }
  team.append(teamRows);
  if(pane==="TEAM"){root.append(team);return;}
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
  const roleCap=staffRoleCapacity(department);
  const activeInRole=view.employees.filter(e=>e.role===department).length;
  const pendingInRole=(view.staffOffers??[]).filter(b=>b.role===department&&b.status==="PENDING").length;
  const roleFull=activeInRole+pendingInRole>=roleCap;
  if(department==="COMMENTATOR"&&activeInRole+pendingInRole===1){
   market.append(el("p","ppw-staff-note","Broadcast Seat 2 open — hire a second commentator for duo coverage."));
  }
  const candidates=el("div","ppw-staff-candidates");
  const available=view.market.filter(m=>m.role===department);
  if(!available.length)candidates.append(el("p","ppw-staff-muted",
   "No free candidates in this department. A rival may have hired them."));
  for(const bid of view.staffOffers??[]){
   if(bid.role!==department)continue;
   const result=bid.status==="PENDING"?(view.preparationWeek?"Sealed until Week 1":"Sealed until World Lock"):
    bid.status==="SIGNED"?"Signed":bid.status==="EXPIRED"?"Expired":"Unavailable at settlement";
   market.append(el("p","ppw-staff-note",bid.name+" · "+result));
  }
  for(const candidate of available){
   const card=el("article","ppw-staff-candidate ppw-staff-market-card");
   const identity=el("div","");
   const former=view.employmentHistory.find(e=>e.staffId===candidate.staffId);
   identity.append(el("strong","",candidate.name),
    el("small","",candidate.personality+" · "+candidate.specialism),
    el("small","","CRAFT "+candidate.craft+" · PEOPLE "+candidate.people+
     " · RELIABILITY "+candidate.reliability),
    el("small","","ASKING "+money(candidate.weeklySalary)+"/week"));
   if(candidate.formerWrestlerId)identity.append(el("small","",
    "FORMER WRESTLER · "+(candidate.careerNote??"Career experience")));
   if(former)identity.append(el("small","",
    "PREVIOUSLY: "+former.promotionName+" · staff career record"));
   const amount=salaryInput(candidate.staffId,candidate.weeklySalary);
   if(candidate.role==="PRODUCTION"){
    const rate=producerSavingRate(candidate.craft);
    const comparison=el("small","");
    const updateComparison=()=>{
     const salary=Number(amount.value);
     comparison.textContent=rate>0&&Number.isFinite(salary)&&salary>0?
      (rate*100).toFixed(1)+"% production savings · salary breaks even at about "+
      money(Math.ceil(salary/rate))+" in weekly production costs":
      "No direct production savings at this craft rating.";
    };
    updateComparison();amount.addEventListener("input",updateComparison);identity.append(comparison);
   }
   const controls=el("div","ppw-staff-market-actions");
   controls.append(amount,button("Offer contract",
    ()=>void act("HIRE",candidate.staffId,Number(amount.value)),
    saving||!(view.canHire??view.canEdit)||roleFull||
     (view.staffOffers??[]).some(b=>b.staffId===candidate.staffId&&b.status==="PENDING"),"primary"));
   card.append(identity,staffDossier(candidate),controls);candidates.append(card);
  }
  market.append(candidates);
  if(pane==="MARKET"){root.append(market);return;}
  const continuity=el("section","ppw-staff-panel");
  // MPR12.1: the player's Right Hand is the Head Booker, so it carries their name.
  const booker=rightHandName(activeRightHandCharacter(view.rightHand));
  const bookerTitle=booker==="Your Right Hand"?"your Right Hand":booker;
  const tones=el("div","ppw-staff-booker-tones");
  tones.setAttribute("role","group");tones.setAttribute("aria-label","Approach at World Lock");
  for(const [tone,label] of [[null,"Own style"],...HEAD_BOOKER_TONES.map(t=>[t,HEAD_BOOKER_TONE_LABELS[t]] as const)] as const){
   const pick=button(label,()=>{headBookerTone=tone;requestId="";render();},!headBooker||!view.canEdit||saving);
   pick.setAttribute("aria-pressed",String(headBookerTone===tone));
   tones.append(pick);
  }
  continuity.append(el("h2","","Show cover and delegation"),
   toggle(booker==="Your Right Hand"?"Right Hand books missing shows":booker+" books missing shows",
    "At World Lock, "+bookerTitle+" books any regular card or planned PPV you leave empty. Your cards, talent agreements and commitments take priority.",
    headBooker,v=>{headBooker=v;if(!v)headBookerProgrammes=false;},!view.canEdit||saving),
   el("strong","ppw-staff-booker-tones-label","Approach at World Lock"),tones,
   toggle("Let "+bookerTitle+" manage rivalries",
    "On delegated cards, start new feuds and other stories, book their chapters and finish them when the story is ready. Your own rivalries and planned finales stay under your control. A one-show preview creates no rivalry.",
    headBookerProgrammes,v=>{headBookerProgrammes=v;},!headBooker||!view.canEdit||saving),
   toggle("Emergency cover for an unfinished show",
    "Emergency singles cover when "+bookerTitle+" is not booking for you. Existing scripts stay intact.",
    fallback,v=>{fallback=v;},!view.canEdit||saving),
   toggle("Delegate same-terms wrestler renewals",
    "Your Talent Manager offers existing terms close to expiry and skips deals marked Do not renew. Wrestlers decide whether to sign.",
    autoRenew,v=>{autoRenew=v;},!view.talentManager||!view.canEdit||saving),
   toggle("Permit scheduling assistance",
    "Staff may choose only dates and venues that you explicitly approve.",
    logistics,v=>{logistics=v;},!view.canEdit||saving));
  if(port.reviewRenewals)continuity.append(button("Review expiring contracts",port.reviewRenewals));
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
  if(view.bookerNotice)continuity.append(el("p","ppw-alert",view.bookerNotice));
  if(view.lockedLogisticsDelegated)continuity.append(el("p","ppw-staff-muted",
   "This week's scheduling instructions are already frozen."));
  continuity.append(button(saving?"Saving…":"Save staff instructions",()=>void save(),
   !view.canEdit||saving||loading));
  root.append(continuity);
 }
 function selectPane(next:StaffPane){
  pane=next;render();
  root.querySelector<HTMLElement>(`[data-staff-pane="${next}"]`)?.focus({preventScroll:true});
 }
 function rememberMeetingRows(){
  if(!meetingElement?.isConnected)return;
  openedMeetingRows.clear();
  for(const row of meetingElement.querySelectorAll<HTMLDetailsElement>("[data-meeting-row][open]"))
   openedMeetingRows.add(row.dataset.meetingRow!);
 }
 function updateMeeting(){
  if(!view||!meetingElement?.isConnected)return;
  const active=document.activeElement;
  const focused=active instanceof HTMLElement&&active.matches("[data-consult-control]");
  rememberMeetingRows();
  const next=renderMeeting(view);
  meetingElement.replaceWith(next);meetingElement=next;
  if(focused)next.querySelector<HTMLElement>("[data-consult-control]")?.focus({preventScroll:true});
  else if(active instanceof HTMLElement){
   const key=active.closest<HTMLDetailsElement>("[data-meeting-row]")?.dataset.meetingRow;
   if(key)[...next.querySelectorAll<HTMLDetailsElement>("[data-meeting-row]")]
    .find(row=>row.dataset.meetingRow===key)?.querySelector("summary")?.focus({preventScroll:true});
  }
 }
 async function askStaff(){
  if(!port.consult||!view?.canEdit||consulting)return;
  consulting=true;consultError="";
  try{
   const response=await port.consult();
   if(response.revision===view.worldRevision&&response.year===view.year&&response.week===view.week)
    consultation=response;
   else consultError="The office has changed. Reopen Staff Office for the latest advice.";
  }catch{consultError="Consultation unavailable. Your meeting notes are still available.";}
  finally{consulting=false;updateMeeting();}
 }
 function appendMeetingAction(row:HTMLElement,target:StaffMeetingTarget){
  const actions={
   contracts:["Review contracts",port.openContracts],
   roster:["Review roster",port.openRoster],
   programmes:["Review rivalries",port.openProgrammes],
   gorilla:["Open Gorilla Position",port.openGorilla],
   market:["Browse Talent Market",port.openMarket],
   staff:["Review staff",()=>selectPane("TEAM")]
  } as const;
  const [label,action]=actions[target];
  if(action){const link=button(label,()=>action());link.dataset.destination=target;row.append(link);}
 }
 function appendConsultation(row:HTMLElement,item:ConsultationItem|undefined,nextStep:string){
  if(!item)return;
  const opinion=el("div","ppw-staff-consultation-note");
  opinion.append(el("strong","","View from "+item.staffName));
  if(item.suggestion!==nextStep)opinion.append(el("p","ppw-staff-meeting-recommendation",item.suggestion));
  opinion.append(el("p","ppw-staff-consultation-reason",item.opinion));
  row.append(opinion);
 }
 function renderMeeting(office:StaffView){
  const meeting=el("section","ppw-staff-panel ppw-staff-meetings");
  const title=el("h2","","Staff Meeting");
  const date=el("p","ppw-staff-muted",`Year ${office.year} · Week ${office.week}`);
  if(staffOfficeThemeClass(office.staffOfficeTheme)!=="standard") {
   const heading=el("header","ppw-staff-meeting-heading");
   const identity=el("div","");
   identity.append(title,date);
   heading.append(identity,el("span","ppw-staff-meeting-edition","Weekly brief"));
   meeting.append(heading);
  } else meeting.append(title,date);
  const agenda=el("div","ppw-staff-meeting-agenda");
  const departments=el("div","ppw-staff-meeting-grid");
  const cases=office.managementCases??(office.managementCase?[office.managementCase]:[]);
  const groupedBriefs=office.managementBriefs??office.meetings??[];
  const briefs=office.meetings??[];
  const views=new Map((consultation?.items??[]).filter(item=>!item.mailId).map(item=>[item.role,item]));
  const caseRows=new Map<string,HTMLDetailsElement>();
  const rowFor=(key:string)=>{
   const row=document.createElement("details");
   row.className="ppw-staff-meeting-brief";
   row.dataset.meetingRow=key;
   row.open=openedMeetingRows.has(key);
   return row;
  };
  const agendaItems:{row:HTMLElement;priority:number}[]=[];
  const subjects=new Map<string,HTMLElement>();
  let urgent=false;
  for(const shared of cases){
   const followUp=rowFor("case:"+shared.conversationId);
   followUp.classList.add("ppw-staff-agenda-item");
   caseRows.set(shared.conversationId,followUp);
   const contributing=groupedBriefs.filter(brief=>brief.staffName&&brief.conversationId===shared.conversationId);
   const needsReply=shared.requestStatus==="PENDING"&&!shared.renewalArranged&&!shared.renewalPending;
   const needsAttention=needsReply||contributing.some(brief=>brief.urgency==="ACTION");
   urgent ||= needsAttention;
   const summary=el("summary","ppw-staff-case-status");
   const caption=el("div","");
   caption.append(el("strong","",shared.personName),
    el("small","ppw-staff-muted ppw-staff-agenda-status",needsAttention?"Needs attention":"Still open"));
   caption.classList.add("ppw-staff-meeting-byline");
   summary.append(caption);followUp.append(summary,
    el("p","",shared.renewalArranged?(shared.nextShowCovered?
     "Signed terms cover the next planned event.":"Follow-on terms signed."):
     shared.renewalPending?"Renewal offer awaiting a decision.":managementContractHorizon(shared.context)));
   const lead=contributing.find(b=>b.urgency==="ACTION")??contributing[0];
   if(lead){
    const speaker=briefs.find(b=>b.staffName===lead.staffName&&b.conversationId===shared.conversationId);
    const view=speaker&&views.get(speaker.role);
    if(view)appendConsultation(followUp,view,"");
    else if(shared.kind!=="CONTRACT"&&lead.nextStep)followUp.append(el("p","",lead.nextStep));
   }
   const actions=el("div","ppw-staff-actions");
   if(port.openBackstage)actions.append(button("Open conversation",
    ()=>port.openBackstage?.(shared.personId,shared.conversationId)));
   if(shared.kind==="CONTRACT"&&port.openContracts)actions.append(button("Review contract",
    ()=>port.openContracts?.(shared.personId)));
   const programmeId=shared.context.programmeId;
   if(port.openProgrammes&&programmeId)actions.append(button("Review rivalry",
    ()=>port.openProgrammes?.(programmeId)));
   if(contributing.some(brief=>brief.target==="gorilla"))appendMeetingAction(actions,"gorilla");
   followUp.append(actions);
   agendaItems.push({row:followUp,priority:needsAttention?0:1});
  }
  if(office.financialAdvice){
   const finance=el("section","ppw-staff-meeting-brief");
   const shortfall=office.financialAdvice.operatingRoom<0;
   finance.append(el("h4","",rightHandLabel(activeRightHandCharacter(view?.rightHand),"Spending room")),
    el("p","",office.financialAdvice.summary));
   if(port.openBusiness)finance.append(button("Review spending policy",()=>port.openBusiness?.()));
   urgent ||= shortfall;
   agendaItems.push({row:finance,priority:shortfall?0:2});
  }
  for(const brief of [...briefs].sort((a,b)=>urgencyRank[a.urgency]-urgencyRank[b.urgency])){
   const slot=rowFor("department:"+brief.role);
   const heading=el("summary","");
   const caption=el("div","");
   if(brief.conversationId&&caseRows.has(brief.conversationId))continue;
   const priority=urgencyRank[brief.urgency]??1;
   const scout=brief.role==="SCOUT"&&office.scoutReport?.length;
   if(brief.staffName&&priority===2&&!scout)continue;
   const subject=brief.agendaSubject??brief.role;
   const existing=subjects.get(subject);
   if(existing){
    if(!existing.querySelector('[data-destination="'+brief.target+'"]'))appendMeetingAction(existing,brief.target);
    continue;
   }
   subjects.set(subject,slot);
   const opinion=views.get(brief.role);
   const topic=brief.agendaSubject==="FEATURED_PROGRAMME"?"Featured rivalry":
    brief.agendaSubject==="FATIGUE"?"Roster fatigue":roles(brief.role);
   caption.append(el("strong","",topic+(scout?" · "+brief.staffName:"")),
    el("small","ppw-staff-meeting-byline",brief.staffName?agendaLabels[brief.urgency]??"Review":"Vacant · no specialist employed"));
   if(brief.staffName){
    const fact=brief.message.split(/(?<=[.!?]) (?=We can |We need |I would |I’d |Try )/)[0]!;
    caption.append(el("span","ppw-staff-agenda-headline",fact));
    if(opinion)appendConsultation(slot,opinion,"");
   }
   heading.append(caption);slot.prepend(heading);
   if(brief.role==="SCOUT"&&brief.staffName&&office.scoutReport?.length){
    for(const prospect of office.scoutReport){
     const item=el("div","ppw-staff-scout-pick");
     item.append(el("strong","",prospect.name),el("small","",prospect.observation));
     if(prospect.bookingNote)item.append(el("small","",prospect.bookingNote));
     if(port.openProspect){
      const open=button("View profile",()=>port.openProspect?.(prospect.personId));
      open.setAttribute("aria-label","View "+prospect.name+"'s profile");item.append(open);
     }
     slot.append(item);
    }
    if(port.openMarket&&brief.target!=="market")appendMeetingAction(slot,"market");
   }
   if(brief.staffName){
    appendMeetingAction(slot,brief.target);
    urgent ||= priority===0;
    agendaItems.push({row:slot,priority});
   }else{
    slot.append(button("Browse staff for this role",()=>{department=brief.role;selectPane("MARKET");}));
    departments.append(slot);
   }
  }
  agenda.append(el("h3","","Weekly agenda"));
  if(!urgent)agenda.append(el("p","ppw-staff-muted","No urgent decisions this week."));
  for(const item of agendaItems.sort((a,b)=>a.priority-b.priority))agenda.append(item.row);
  meeting.append(agenda);
  if(port.consult&&office.canEdit&&briefs.some(brief=>brief.staffName)){
   const discussion=el("div","ppw-staff-consultation");
   const status=el("p","ppw-staff-muted");
   status.setAttribute("role","status");
   if(consulting)status.textContent="Consulting your staff…";
   else if(consultError)status.textContent=consultError;
   else if(consultation?.status==="PENDING")status.textContent="The weekly consultation is in progress.";
   else if(consultation?.status==="UNAVAILABLE")status.textContent="Staff views are unavailable. Your meeting notes are still available.";
   else if(consultation?.items.some(item=>item.mailId))
    status.textContent="The staff disagreement in Backstage also has consultation views.";
   else if(views.size)status.textContent="Staff views added to the relevant agenda items.";
   else if(consultation)status.textContent="There is no additional advice for this week's meeting.";
   else status.textContent="Optional, once per game week.";
   const resolved=consultation?.status==="READY"||consultation?.status==="FALLBACK";
   if(!resolved){
    const control=button(consultation?.status==="PENDING"?"Check staff views":"Ask for staff views",()=>{
     control.setAttribute("aria-disabled","true");
     control.textContent="Asking staff…";
     status.textContent="Consulting your staff…";
     void askStaff();
    });
    control.dataset.consultControl="";
    if(consulting){
     control.setAttribute("aria-disabled","true");control.textContent="Asking staff…";
    }
    discussion.append(control);
   }
   status.dataset.consultControl="";
   status.tabIndex=-1;discussion.append(status);
   meeting.append(discussion);
  }
  if(departments.childElementCount){
   const allDepartments=rowFor("departments");
   allDepartments.className="ppw-staff-full-meeting";
   allDepartments.append(el("summary","","Other departments"),departments);
   meeting.append(allDepartments);
  }
  return meeting;
 }
 function staffAttributes(values:readonly (readonly [string,number])[]){
  const attributes=el("div","ppw-staff-attribute-list");
  for(const [name,score] of values){
   const row=el("div","ppw-staff-attribute");
   const meter=el("meter","") as HTMLMeterElement;
   meter.min=0;meter.max=100;meter.value=score;
   meter.setAttribute("aria-label",name+" "+score+"/100");
   row.append(el("span","",name+" · "+score),meter);
   attributes.append(row);
  }
  return attributes;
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
   "Former wrestler · "+(member.careerNote??"Career history")));
  profile.append(el("p","",temperament[member.personality]),
   el("p","",roles(member.role)+" specialist · "+member.specialism));
  profile.append(staffAttributes([["Craft",member.craft],["People",member.people],
   ["Reliability",member.reliability]]));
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
