import {legendPortraitSource} from "./legend-portrait-assets.js";
import {approvedPortraitOverlay} from "./approved-portrait-overlays.js";
import {MAX_PRIVATE_PORTRAIT_INPUT,MAX_PRIVATE_PORTRAIT_SLOTS} from "../domain/private-portrait.js";
import {careerLine,workingLine} from "../domain/career-episodes.js";
import {factRows,disclosure} from "./talent-facts.js";
import {contractRoleLabel} from "../domain/contract-roles.js";
/** Shared expanded profile for roster, market and booking inspection.
 * Loaded explicitly on open; quick cards use their existing bounded pages.
 */
import {wrestlerInitials,wrestlerLabel} from "./wrestler-card.js";
import {createWrestlerPortrait,portraitCredit} from "./wrestler-portrait.js";
import type {readWrestlerProfile} from "../db/wrestler-profile.js";
import type {editWrestlerRepertoire} from "../db/wrestler-profile.js";
import type {CareerView} from "../db/wrestler-career.js";
import {careerDevelopmentPanel,type ProjectDecision} from "./career-project.js";
import {verifiedCareerForm} from "../domain/verified-career-form.js";
import {recordedCareerHighlights} from "../domain/recorded-career-highlights.js";
import {WRESTLING_STYLES} from "../domain/portable-identity-types.js";
import {wrestlerManagementStatus} from "./wrestler-management-status.js";
import {remainingRosterExposure} from "../domain/remaining-contract-exposure.js";
import {compactFanEstimate,estimateWrestlerFans} from "../domain/fan-following.js";
import {createChoiceDialog} from "./choice-dialog.js";
import {confirmAction} from "./confirm-action.js";
import {backToTop} from "./back-to-top.js";
type View=Awaited<ReturnType<typeof readWrestlerProfile>>;
type Save=Awaited<ReturnType<typeof editWrestlerRepertoire>>;
export interface WrestlerProfilePort{
 load(personId:string):Promise<View>;
 portraitUrl?(personId:string,revision:number):string;
 setPortrait?(personId:string,revision:number,file:File|null):Promise<void>;
 career(personId:string):Promise<CareerView>;
 saveProject?(input:ProjectDecision&{personId:string;requestId:string;expectedRevision:number}):Promise<{status:string}>;
 managerOptions?(personId:string):Promise<{personId:string;name:string;managerOnly?:true}[]>;
 assignManager?(input:{personId:string;managerId:string|null;requestId:string;expectedRevision:number}):Promise<{status:string}>;
 setAlignment?(input:{personId:string;alignment:"FACE"|"HEEL"|"TWEENER";requestId:string;expectedRevision:number}):Promise<{status:string}>;
 save(input:{personId:string;requestId:string;expectedRevision:number;
  primaryStyle:string|null;secondaryStyle:string|null;
  signatureMoves:string[];finishingMoves:string[]}):Promise<Save>;
 openBackstage?(personId:string,conversationId?:string,topic?:"REST"|"GIMMICK"):void;
 openContracts?(personId:string):void;
 openPlanner?():void;
 openBooking?(personId:string,name:string):void;
 openProgrammes?(personId:string,programmeId?:string):void;
 openTagTeams?():void;
 openStables?():void;
}
const el=(tag:string,cls="",text="")=>{
 const e=document.createElement(tag);e.className=cls;e.textContent=text;return e;
};
const button=(label:string,cb:()=>void,disabled=false)=>{
 const b=el("button","ppw-profile-action",label) as HTMLButtonElement;
 b.type="button";b.disabled=disabled;b.onclick=cb;return b;
};
const fmt=(n:number|null|undefined)=>n==null?"—":Math.round(n).toString();
const worldWeek=(index:number)=>"Y"+(Math.floor(index/52)+1)+" W"+(index%52+1);
function stat(label:string,value:number|null|undefined){
 const node=el("div","ppw-profile-stat");
 node.append(el("span","",label),el("strong","",fmt(value)));
 if(value!=null){
  const track=el("span","ppw-profile-meter");
  const bar=el("span","ppw-profile-meter-fill");
  if(label==="Fatigue"||label==="Wear")node.dataset.load=value>=65?"high":"normal";
  bar.style.width=Math.max(0,Math.min(100,value))+"%";
  track.append(bar);node.append(track);
 }
 return node;
}
export function mountWrestlerProfile(root:HTMLElement,port:WrestlerProfilePort,
 personId:string,onBack?:()=>void){
 // Each dossier is a new top-level reading experience. A route from the
 // talent market or a news notification must not inherit the old scrollY.
 // Overlay dossiers own their own scroll surface and must remain scrollable.
 const overlay=root.classList.contains("ppw-profile-overlay");
 const opener=overlay&&document.activeElement instanceof HTMLElement?document.activeElement:null;
 const close=onBack?()=>{
  onBack();
  if(opener?.isConnected)opener.focus({preventScroll:true});
 }:undefined;
 root.scrollTop=0;
 if(overlay){
  root.tabIndex=-1;
  root.addEventListener("keydown",event=>{
   if(event.key==="Escape"&&close){
    event.preventDefault();event.stopPropagation();close();return;
   }
   if(event.key!=="Tab")return;
   const items=[...root.querySelectorAll<HTMLElement>(
    'a[href],button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),summary')]
    .filter(item=>item.getClientRects().length>0);
   const first=items[0],last=items.at(-1),focused=document.activeElement;
   if(!first||!last){event.preventDefault();return;}
   if(focused===root||(event.shiftKey?focused===first:focused===last)){
    event.preventDefault();(event.shiftKey?last:first).focus();
   }
  });
  root.focus({preventScroll:true});
 }else window.scrollTo(0,0);
 let view:View|null=null,loading=false,saving=false,error="",success="";
 let activeTab:"OVERVIEW"|"CAREER"|"CHARACTER"|"CONTRACT"="OVERVIEW";
 let career:CareerView|null=null,careerLoading=false,careerError="";
 const names=(moves:View["persona"]["signatureMoves"])=>moves.map(m=>m.name).join("\n");
 async function changePortrait(file:File|null){
  if(saving||!view||!port.setPortrait)return;
  saving=true;success="";error="";render();
  try{
   if(file&&file.size>MAX_PRIVATE_PORTRAIT_INPUT)throw Error("Choose an image up to 2 MiB.");
   await port.setPortrait(personId,view.worldRevision,file);
   view=await port.load(personId);
   success=file?"Private portrait saved.":"Private portrait removed.";
  }catch(e){error=e instanceof Error?e.message:"Unable to save your portrait.";}
  finally{saving=false;render();}
 }
 async function load(){
  loading=true;render();
  try{view=await port.load(personId);error="";}
  catch(e){error=e instanceof Error?e.message:"Wrestler profile unavailable";}
  finally{loading=false;render();}
 }
 async function save(signature:string,finisher:string,primary:string|null,secondary:string|null){
  if(!view||!view.canEdit||saving)return;
  const parse=(x:string)=>x.split(/\r?\n/).map(n=>n.trim()).filter(Boolean);
  saving=true;error="";success="";
  try{
   const result=await port.save({personId,requestId:crypto.randomUUID(),
    expectedRevision:view.worldRevision,
    primaryStyle:primary,secondaryStyle:secondary,
    signatureMoves:parse(signature),finishingMoves:parse(finisher)});
   if(result.status==="STALE")
    throw new Error("Someone has updated this wrestler. Reopen the profile before making changes.");
   success="Wrestler repertoire updated.";
   view=await port.load(personId);
  }catch(e){error=e instanceof Error?e.message:"Unable to update move names";}
  finally{saving=false;render();}
 }
 // MPR11.9: dossier alignment change, free or with a stated penalty.
 async function changeAlignment(next:"FACE"|"HEEL"|"TWEENER"){
  const terms=view?.alignmentChange;
  if(!view||!terms||!port.setAlignment||saving||next===view.alignment)return;
  const label=wrestlerLabel(next).toLowerCase();
  if(!await confirmAction("Present "+view.name+" as a "+label+" from now on? "+terms.copy,{
   title:terms.free?"Change alignment?":"Change alignment with a penalty?",
   confirm:terms.free?"Change alignment":"Change anyway",destructive:!terms.free}))return;
  saving=true;error="";success="";
  try{
   const result=await port.setAlignment({personId,alignment:next,requestId:crypto.randomUUID(),
    expectedRevision:view.worldRevision});
   if(result.status==="STALE")throw new Error("The World changed. Reopen the profile before trying again.");
   success=view.name+" is now presented as a "+label+".";
   view=await port.load(personId);
  }catch(e){error=e instanceof Error?e.message:"Unable to change alignment";}
  finally{saving=false;render();}
 }
 async function updateProject(decision:ProjectDecision){
  if(!view||!port.saveProject||saving)return;
  saving=true;error="";success="";
  try{
   const result=await port.saveProject({...decision,personId,requestId:crypto.randomUUID(),
    expectedRevision:view.worldRevision});
   if(result.status==="STALE")throw new Error("The World changed. Review this project before trying again.");
   success=decision.action==="ABANDON"?"Career project abandoned.":"Career project updated.";
  }catch(e){error=e instanceof Error?e.message:"Unable to update the career project";}
  finally{
   try{view=await port.load(personId);}
   catch(e){error=e instanceof Error?e.message:"Unable to refresh career development";}
   saving=false;render();
   root.querySelector<HTMLElement>("#wrestler-career-development")?.focus();
  }
 }
 let managerChoices:{personId:string;name:string;managerOnly?:true}[]|null=null;
 async function chooseManager(){
  if(!port.managerOptions||saving)return;
  saving=true;error="";success="";
  try{managerChoices=await port.managerOptions(personId);}
  catch(e){error=e instanceof Error?e.message:"Unable to load contracted managers";}
  finally{saving=false;render();}
  if(managerChoices)root.querySelector<HTMLButtonElement>("[data-choice-label='On-screen manager'] button")?.click();
 }
 async function assignManager(managerId:string|null){
  if(!view||!port.assignManager||saving)return;
  saving=true;error="";success="";
  try{
   const result=await port.assignManager({personId,managerId,requestId:crypto.randomUUID(),expectedRevision:view.worldRevision});
   if(result.status==="STALE")throw new Error("The World changed. Review the roster before assigning a manager.");
   success=managerId?"On-screen manager assigned.":"On-screen pairing ended.";
  }catch(e){error=e instanceof Error?e.message:"Unable to change the on-screen manager";}
  finally{
   try{view=await port.load(personId);}
   catch(e){error=e instanceof Error?e.message:"Unable to refresh the dossier";}
   managerChoices=null;saving=false;render();
  }
 }
 function section(title:string,description?:string){
  const x=el("section","ppw-profile-section");
  x.append(el("h2","",title));
  if(description)x.append(el("p","ppw-profile-muted",description));
  return x;
 }
 function render(){
  const restoreFocus=overlay&&root.contains(document.activeElement);
  root.replaceChildren();root.classList.add("ppw-wrestler-profile");
  const heading=el("header","ppw-profile-header");
  if(close)heading.append(button("‹ Back",close));
  heading.append(el("span","ppw-profile-kicker",view?.managerOnly?"Manager dossier":"Wrestler dossier"));
  root.append(heading);
  if(restoreFocus)root.focus({preventScroll:true});
  if(error)root.append(el("p","ppw-profile-message ppw-profile-error",error));
  if(!view){root.append(el("p","ppw-profile-muted",loading?
   "Opening wrestler dossier…":"Profile not available."));return;}
  if(success)root.append(el("p","ppw-profile-message",success));
  const ownAgreement=view.contracts.find(c=>c.isYours);
  const hero=el("section","ppw-profile-hero ppw-v22-dossier-hero");
  if(view.championships?.length)hero.classList.add("ppw-v22-dossier-champion");
  const ringName=view.persona.personaName||view.name;
  const portrait=el("div","ppw-profile-portrait");
  portrait.setAttribute("aria-hidden","true");
  portrait.append(el("span","",wrestlerInitials(ringName)));
  const custom=view.privatePortrait&&port.portraitUrl?.(personId,view.worldRevision);
  const photo=custom?document.createElement("img"):createWrestlerPortrait(ringName,320,view.personId)??
   (ringName!==view.name?createWrestlerPortrait(view.name,320,view.personId):null);
  if(custom&&photo){photo.src=custom;photo.className="ppw-real-wrestler-photo";photo.alt="";}
  if(photo){photo.loading="eager";photo.onerror=()=>photo.remove();portrait.append(photo);}
  const identity=el("div","ppw-profile-identity");
  const identityParts=[view.alignment,view.division,view.managerOnly?null:view.persona.primaryStyle]
   .filter(Boolean).map(wrestlerLabel);
  identity.append(el("span","ppw-v22-dossier-affiliation",ownAgreement?.promotion??"Talent dossier"),el("h1","",ringName));
  if(ringName!==view.name)identity.append(el("span","ppw-profile-ring-name",view.name));
  if(identityParts.length)identity.append(el("p","ppw-profile-identity-meta",identityParts.join(" · ")));
  if(view.managerSkill!=null)identity.append(el("p","ppw-profile-identity-meta",
   (view.managerOnly?"Wrestling manager":"Wrestler and manager")+" · Managing "+view.managerSkill+"/100"));
  if(view.persona.gimmickId)
   identity.append(el("p","ppw-profile-identity-meta",wrestlerLabel(view.persona.gimmickId)));
  if(view.careerStage||view.status==="RETIRED")identity.append(el("strong","ppw-profile-role",
   view.status==="RETIRED"?"Retired":wrestlerLabel(view.careerStage)));
  const following=compactFanEstimate(estimateWrestlerFans(view.popularity,view.recognition,view.momentum));
  if(following){
   const estimate=el("span","ppw-wrestler-fans ppw-profile-following",following);
   estimate.title="Estimated following based on popularity, recognition and momentum";
   identity.append(estimate);
  }
  if(view.championships?.length){
   const titles=el("div","ppw-profile-title-strip");
   const belt=document.createElement("img");
   belt.src="/belts/custom-world.svg";belt.alt="";belt.decoding="async";
   const championshipNames=el("ul","ppw-profile-title-names");
   championshipNames.setAttribute("aria-label","Current championships");
   for(const title of view.championships)championshipNames.append(el("li","",title));
   titles.append(belt,championshipNames);identity.append(titles);
  }
  hero.append(portrait,identity);
  const approved=approvedPortraitOverlay(personId);
  if(!custom&&(approved||portraitCredit(view.name))){
   // Required CC attribution stays accessible without the distracting
   // full-width credit line on every wrestler dossier.
   const credit=el("a","ppw-profile-photo-credit-icon","ⓘ") as HTMLAnchorElement;
   credit.href=approved?"/approved-portrait-credits.html#"+encodeURIComponent(personId):"/portrait-credits.html";credit.target="_blank";
   credit.rel="noopener noreferrer";credit.setAttribute("aria-label","Photograph credits and licences");
   hero.append(credit);
  }
  root.append(hero);
  if(view.canSetPortrait&&port.setPortrait&&!legendPortraitSource(personId)){
   const tools=document.createElement("details");tools.className="ppw-private-portrait";
   tools.append(el("summary","",custom?"Manage private portrait":"Add private portrait"),
    el("p","","Visible only in your dossier while you manage this company. Use a photo you have permission to use."));
   const used=view.privatePortraitSlotsUsed;
   const full=typeof used==="number"&&used>=MAX_PRIVATE_PORTRAIT_SLOTS&&!custom;
   tools.append(el("p","",typeof used==="number"?used+" of "+MAX_PRIVATE_PORTRAIT_SLOTS+" private portrait slots used"+(full?" · Remove another portrait to free a slot.":"."):"Up to "+MAX_PRIVATE_PORTRAIT_SLOTS+" private portraits per company."));
   const picker=document.createElement("input");picker.type="file";picker.accept="image/jpeg,image/png,image/webp";
   picker.setAttribute("aria-label","Choose private portrait");picker.disabled=saving||full;
   picker.onchange=()=>{const file=picker.files?.[0];if(file)void changePortrait(file);};
   tools.append(el("p","","Still JPEG, PNG or WebP · 2 MiB max · 96–4096 px per side · up to 8 megapixels"),picker);
   if(custom){
    const remove=document.createElement("button");remove.type="button";remove.textContent="Remove private portrait";
    remove.disabled=saving;remove.onclick=()=>void changePortrait(null);tools.append(remove);
   }
   root.append(tools);
  }

  // Manage the wrestler from the dossier, instead of chasing a long menu.
  // This uses the existing Backstage, Contracts, Planner and team workspaces.
  // Availability is only a current-week snapshot; the booking save is authoritative.
  const status=wrestlerManagementStatus(view);
  const manage=el("section","ppw-profile-manage ppw-v22-dossier-next");
  const actionbar=el("div","ppw-v22-dossier-actionbar");
  manage.dataset.status=status.kind;
  const nextHeading=el("h2","","What’s next");nextHeading.setAttribute("aria-label","Your next move");manage.append(nextHeading);
  // Signed talent needs the buttons, not an explanation of the booking rules.
  if(status.kind!=="SIGNED")manage.append(
   el("strong","ppw-profile-manage-status",status.headline),
   el("p","ppw-profile-manage-note",view.managerOnly?status.detail.replace("the wrestler","the manager"):status.detail));
  if(ownAgreement){
   const weeksLeft=ownAgreement.expiresWeekIndex-view.currentWeekIndex+1;
   const fee=ownAgreement.appearanceFee;
   const terms=[ownAgreement.remainingDates===null?"Unlimited dates":
    ownAgreement.remainingDates+" appearance date"+(ownAgreement.remainingDates===1?"":"s"),
    weeksLeft>0?"Through "+worldWeek(ownAgreement.expiresWeekIndex):"Contract term ended"];
   if(typeof fee==="number"&&fee>0)terms.push("$"+fee.toLocaleString("en-GB")+" per appearance");
   manage.append(el("p","ppw-profile-manage-contract",terms.join(" · ")));
  }
  const actions=el("div","ppw-profile-manage-actions");
  const action=(label:string,fn:()=>void)=>{
   const control=button(label,fn);
   control.classList.add("ppw-profile-manage-button");
   actions.append(control);
  };
  if(!view.managerOnly&&view.onYourRoster&&(view.canBookThisWeek??view.canEdit)&&status.kind==="SIGNED"&&port.openBooking)
   action("Book on this week's show",()=>port.openBooking?.(personId,view!.name));
  if(view.onYourRoster&&port.openPlanner)
   action("Open show planner",()=>port.openPlanner?.());
  if(view.onYourRoster&&port.openBackstage)
   action("Talk in Backstage",()=>port.openBackstage?.(personId));
  if(ownAgreement&&port.openContracts)
   action("Manage contract",()=>port.openContracts?.(personId));
  if(!view.managerOnly&&(view.onYourRoster||view.careerProject))
   action("Review development",()=>{
    root.querySelector<HTMLButtonElement>('[data-career-tab]')?.click();
    root.querySelector<HTMLElement>("#wrestler-career-development")?.focus();
   });
  if(actions.childElementCount){
   for(const control of Array.from(actions.children)){
    const label=control.textContent??"";
    const short=({"Book on this week's show":"Book","Talk in Backstage":"Backstage","Manage contract":"Contract"} as Record<string,string>)[label];
    if(short){control.setAttribute("aria-label",label);control.textContent=short;control.setAttribute("data-v22-short-action",short);actionbar.append(control);}
   }
   if(actions.childElementCount)manage.append(actions);
  }
  if(view.onYourRoster&&(port.openProgrammes||port.openTagTeams||port.openStables)){
   const creative=el("details","ppw-profile-manage-more");
   creative.append(el("summary","","Teams, factions & rivalries"));
   const extra=el("div","ppw-profile-manage-actions");
   const next=(label:string,fn:()=>void)=>{
    const item=button(label,fn);item.classList.add("ppw-profile-manage-button");
    extra.append(item);
   };
   if(port.openProgrammes)next("Manage programmes",()=>port.openProgrammes?.(personId));
   if(port.openTagTeams)next("Manage tag teams",()=>port.openTagTeams?.());
   if(port.openStables)next("Manage stables",()=>port.openStables?.());
   creative.append(extra);manage.append(creative);
  }
  if(actionbar.childElementCount)root.append(actionbar);

  // The opening identity card is always visible. Full details are tabs,
  // not a ten-screen-long list beneath duplicated attributes.
  const nav=el("nav","ppw-profile-tabs");
  nav.setAttribute("aria-label",view.managerOnly?"Manager dossier sections":"Wrestler dossier sections");
  if(view.managerOnly)nav.style.gridTemplateColumns="repeat(3,minmax(0,1fr))";
  const switches:{key:typeof activeTab;button:HTMLButtonElement}[]=[];
  const sections=(key:typeof activeTab,node:HTMLElement)=>{
   node.dataset.profileTab=key;node.hidden=key!==activeTab;root.append(node);
  };
  for(const [key,label] of [
   ["OVERVIEW","Overview"],["CAREER","Career"],
   ["CHARACTER","Character"],["CONTRACT","Contract"]
  ] as const){
   if(view.managerOnly&&key==="CAREER")continue;
   const pick=button(label,()=>{
    activeTab=key;
    for(const section of root.querySelectorAll<HTMLElement>("[data-profile-tab]"))
     section.hidden=section.dataset.profileTab!==key;
    for(const sw of switches)
     sw.button.setAttribute("aria-current",sw.key===key?"page":"false");
    root.scrollTop=0;
   });
   if(key==="CAREER")pick.dataset.careerTab="";
   pick.className="ppw-profile-tab";
   pick.setAttribute("aria-current",key===activeTab?"page":"false");
   switches.push({key,button:pick});nav.append(pick);
  }
  root.append(nav);
  if(view.activeProgrammes?.length||view.recentAchievement||view.motivation){
   const context=section("In the picture");
   context.classList.add("ppw-profile-context");
   const fact=(label:string,headline:string,detail?:string,action?:HTMLButtonElement)=>{
    const row=el("div","ppw-profile-context-row");
    row.append(el("span","ppw-profile-kicker",label),el("strong","",headline));
    if(detail)row.append(el("p","",detail));
    if(action)row.append(action);
    context.append(row);return row;
   };
   if(view.motivation){
    const drive=fact("Current drive",view.motivation.title,view.motivation.reason);
    drive.classList.add("ppw-profile-current-drive");
    drive.setAttribute("aria-label","Current wrestler motivation");
    drive.dataset.motivation=view.motivation.kind;
   }
   for(const story of view.activeProgrammes??[]){
    const label=story.format==="RIVALRY"?"Rivalry":wrestlerLabel(story.format)+" programme";
    const headline=story.opposition.length?
     (story.format==="RIVALRY"?"Against ":"With ")+story.opposition.join(" & "):label;
    fact("Active programme",headline,story.title??(story.opposition.length?label:undefined),
     port.openProgrammes?button("Review programme",()=>port.openProgrammes?.(personId,story.id)):undefined);
   }
   const achievement=view.recentAchievement;
   if(achievement){
    const outcome=achievement.title?
     achievement.titleChanged?"Won the "+achievement.title:"Won a "+achievement.title+" match":
     "Victory at "+achievement.showName;
    const detail="Y"+achievement.year+" W"+achievement.week+
     (achievement.title?" · "+achievement.showName:"")+
     (achievement.stars===null?"":" · "+achievement.stars.toFixed(2)+"★");
    fact("Recent certified result",outcome,detail);
   }
   sections("OVERVIEW",context);
  }
  // The list cards have no duplicate stat bars. The profile displays the
  // authoritative complete attributes immediately, once, in one section.
  const attrs=section("In the ring");
  attrs.classList.add("ppw-profile-attributes");
  if(view.medicalWeeksRemaining!=null)
  attrs.append(el("p","ppw-profile-message",
   "MEDICAL ABSENCE · "+(view.medicalSeverity??"INJURY")+
   " · "+view.medicalWeeksRemaining+" week"+
   (view.medicalWeeksRemaining===1?"":"s")+
   " until medically cleared. Booking is unavailable until recovery."));
  const addStats=(heading:string,values:readonly (readonly [string,number|null])[])=>{
   const grid=el("div","ppw-profile-statgrid");
   attrs.append(el("h3","",heading));
   for(const [label,number] of values)grid.append(stat(label,number));
   attrs.append(grid);
  };
  if(view.overness==null)addStats("Audience & form",[
   ["Overness",view.overness],["Popularity",view.popularity],
   ["Recognition",view.recognition],["Momentum",view.momentum]
  ]);
  addStats("Wrestling & presentation",[
   ["In-ring",view.inRingQuality],
   ["Match craft",view.matchCraft],["Presentation",view.presentation],
   ["Stamina",view.stamina],["Safety",view.safety]
  ]);
  addStats("Condition",[
   ["Morale",view.morale],["Fatigue",view.fatigue],["Wear",view.wear]
  ]);
  if(view.overness!=null){
   const audience=section("Audience connection");audience.classList.add("ppw-v22-dossier-audience");
   const report=view.overness>=75?"A strong connection with the crowd":
    view.overness>=55?"The crowd is warming to this act":"Still building a live following";
   const panel=el("div","ppw-pulse-audience-panel"),gauge=el("div","ppw-pulse-overness-gauge");
   gauge.style.setProperty("--overness",Math.max(0,Math.min(100,view.overness))+"%");
   gauge.append(el("strong","",fmt(view.overness)),el("small","","Overness"));
   const detail=el("div","ppw-pulse-audience-copy");
   for(const [label,value] of [["Popularity",view.popularity],["Recognition",view.recognition],["Momentum",view.momentum]] as const){
    const line=el("div","ppw-v22-dossier-stat");
    line.append(el("span","",label),el("strong","",fmt(value)+(label!=="Momentum"&&value!=null?"/100":"")));
    if(value!=null){
     const track=el("span","ppw-v22-dossier-meter");
     const fill=el("i");
     fill.style.width=Math.max(0,Math.min(100,value))+"%";
     track.setAttribute("aria-hidden","true");
     track.append(fill);line.append(track);
    }
    detail.append(line);
   }
   detail.append(el("small","",report));
   panel.append(gauge,detail);audience.append(panel);
   const {matches=0,segments=0}=view.crowdFollowing??{};
   if(Math.abs(matches)>=1.45)audience.append(el("p","ppw-profile-info",matches>0?
    "Your crowd wants to see more of them in the ring.":
    "Your crowd is cooling on their matches. Try fresh opposition or a different spot."));
   if(Math.abs(segments)>=1.45)audience.append(el("p","ppw-profile-info",segments>0?
    "Your crowd is responding to their character work.":
    "Their character work is losing your crowd. Change the presentation or give the act a break."));
   if(view.merchandiseSales>0)audience.append(el("p","ppw-profile-info",
    "Attributed merchandise sales · $"+view.merchandiseSales.toLocaleString("en-GB")+" over four completed weeks"));
   if(view.merchandiseAskingPremium>=.01)audience.append(el("p","ppw-profile-info",
    "Recent merchandise sales are strengthening their hand in contract talks."));
   if(view.momentum!=null)audience.append(el("p","ppw-profile-info",view.momentum>=70?
    "Recent form is giving this run some momentum.":view.momentum<45?
    "Recent form has cooled. Give the next appearance a clear purpose.":"Recent form is steady."));
   sections("OVERVIEW",audience);
  }
  if(view.backstageWork||view.commitment||ownAgreement){
   const backstage=section("Backstage & commitments");
   if(view.backstageWork){
    const {usage,standing,workingTrust,restThrough}=view.backstageWork;
    backstage.append(factRows(["Earned booking standing",standing],
     ["Contract expectation",ownAgreement?.role?contractRoleLabel(ownAgreement.role):"Unrecorded"],
     ["Working trust",workingTrust===null?"Not yet assessed":Math.round(workingTrust)+"/100"],
     ["Morale",fmt(view.morale)],["Meaningful work",usage.opportunities?
      usage.meaningfulWeeks+" of "+usage.opportunities+" recent show weeks":"No recent show weeks"]));
    if(restThrough!==null)backstage.append(el("p","ppw-profile-info",
     "Agreed rest through Y"+(Math.floor(restThrough/52)+1)+" W"+(restThrough%52+1)));
   }
   const commitment=view.commitment;
   const hasRest=view.backstageWork?.restThrough!=null;
   if(!commitment&&port.openBackstage)backstage.append(button(
    hasRest?"Open Backstage thread":"Discuss rest",
    ()=>port.openBackstage?.(personId,undefined,hasRest?undefined:"REST")));
   if(commitment){
    backstage.append(el("h3","",commitment.headline),el("p","",commitment.detail));
    if(port.openBackstage)backstage.append(button("Review promise in Backstage",
     ()=>port.openBackstage?.(personId,commitment.conversationId)));
   }
   sections("OVERVIEW",backstage);
  }
  if(!view.managerOnly)sections("OVERVIEW",attrs);
  sections("OVERVIEW",manage);
  const character=section(view.managerOnly?"On-screen work":"Character & repertoire",
   view.managerOnly?"Book this manager in angles with their clients to use the pairing on screen.":"Their character and alignment follow them between promotions. A gimmick change needs the wrestler's approval.");
  character.append(factRows(["Ring name",ringName],["Alignment",wrestlerLabel(view.alignment)],
   ["Character",wrestlerLabel(view.persona.gimmickId)],
   ["Gimmick reception",view.gimmickReception==null?"Unrated":Math.round(view.gimmickReception)+"/100 · "+
    (view.gimmickReception>=75?"Getting over":view.gimmickReception>=55?"Connecting":
     view.gimmickReception>=45?"Still unproven":"Crowd not buying it")],
   ["Style",[view.persona.primaryStyle,view.persona.secondaryStyle].filter(Boolean).map(wrestlerLabel).join(" / ")||"Not documented"]));
  if(view.alignmentChange&&port.setAlignment){
   const alignment=el("div","ppw-profile-info ppw-profile-alignment");
   alignment.append(el("h3","","Change alignment"),el("p","ppw-profile-alignment-terms",view.alignmentChange.copy),
    createChoiceDialog("Alignment",view.alignment,(["FACE","HEEL","TWEENER"] as const).map(value=>({value,label:wrestlerLabel(value)})),
     value=>void changeAlignment(value as "FACE"|"HEEL"|"TWEENER"),saving));
   character.append(alignment);
  }else if(view.onYourRoster&&view.sharedHuman&&!view.managerOnly)
   character.append(el("p","ppw-profile-muted","They also work for another promoter, so alignment changes need a turn angle on a show."));
  if(view.onYourRoster&&port.openBackstage)character.append(button(
   "Discuss a gimmick change in Backstage",()=>port.openBackstage?.(personId,undefined,"GIMMICK")));
  const repertoire=section("Repertoire & on-screen management");
  if(view.onYourRoster&&port.assignManager&&!view.managerOnly){
   const management=el("div","ppw-profile-info");
   const current=view.characterManager;
   management.append(el("h3","","On-screen manager"),el("p","",current?
    current.name+(current.available?"":" · Unavailable for new appearances"):"No pairing assigned"));
   if(managerChoices){
    const choices=[{value:"",label:"No manager"},...managerChoices.map(person=>({value:person.personId,label:person.name+(person.managerOnly?" · Wrestling manager":"")}))];
    if(current&&!managerChoices.some(person=>person.personId===current.personId))
     choices.push({value:current.personId,label:current.name+" · Unavailable"});
    management.append(createChoiceDialog("On-screen manager",current?.personId??"",choices,
     value=>void assignManager(value||null),saving||!view.canEditCareerProject));
   }else management.append(button(current?"Change manager":"Choose manager",()=>void chooseManager(),saving||!view.canEditCareerProject));
   management.append(el("p","","Cast the manager alongside their client in a promo, interview or celebration. The pairing can affect the crowd reaction, and a live appearance uses a date and the signed fee."));
   const pairing=disclosure("Manager assignment"+(current?" · "+current.name:""),management);
   pairing.open=!!managerChoices||success.startsWith("On-screen");
   repertoire.append(pairing);
  }
  if(!view.managerOnly){
   const styleInputs=el("div","ppw-profile-style-inputs");
   const styles=[...new Set([
    ...WRESTLING_STYLES,view.persona.primaryStyle,view.persona.secondaryStyle
   ].filter((style):style is string=>typeof style==="string"&&Boolean(style)))];
   const choices=[{value:"",label:"Not documented"},...styles.map(value=>({value,label:wrestlerLabel(value)}))];
   let primaryStyle=view.persona.primaryStyle,secondaryStyle=view.persona.secondaryStyle;
   styleInputs.append(createChoiceDialog("Primary style",primaryStyle??"",choices,
    value=>{primaryStyle=value||null;},!view.canEdit||saving,true),
    createChoiceDialog("Secondary style",secondaryStyle??"",choices,
     value=>{secondaryStyle=value||null;},!view.canEdit||saving,true));

   const editor=el("div","ppw-profile-moves");
   const moveInputs:{signature?:HTMLTextAreaElement;finisher?:HTMLTextAreaElement}={};
   for(const [key,title,moves] of [
    ["signature","Signature moves",view.persona.signatureMoves],
    ["finisher","Finishers",view.persona.finishingMoves]
   ] as const){
    const group=el("label","ppw-profile-move-group");
    group.append(el("strong","",title));
    const input=document.createElement("textarea");
    input.rows=Math.max(2,Math.min(5,moves.length+1));
    input.value=names(moves);input.disabled=!view.canEdit||saving;
    input.placeholder="Not documented";input.maxLength=1000;
    input.setAttribute("aria-label",title+" (one move per line)");
    moveInputs[key]=input;group.append(input);editor.append(group);
   }
   const moves=disclosure("Signature moves & finishers",editor);
   const stylesPanel=disclosure("Manage character styles",styleInputs);
   repertoire.prepend(stylesPanel,moves);
   if(view.canEdit)repertoire.append(button(saving?"Saving…":"Save move names",
    ()=>void save(moveInputs.signature!.value,moveInputs.finisher!.value,
     primaryStyle,secondaryStyle),saving),el("small","ppw-profile-muted","Saves styles and moves together."));
   else repertoire.append(el("p","ppw-profile-locked",
    !view.onYourRoster?"Available to inspect · editing requires a signed roster wrestler.":
     view.sharedHuman?"Editing requires agreement from all human employers.":
      "Editing is closed until next week."));
  }
  sections("CHARACTER",character);
  if(!view.managerOnly)sections("CHARACTER",repertoire);
  const contract=section("Contract & availability");
  const ownContract=view.contracts.find(c=>c.isYours);
  const renewal=section("Renewal context");
  if(typeof view.marketWeeklyValue==="number"&&view.status!=="RETIRED")
   renewal.append(el("strong","ppw-profile-info","$"+view.marketWeeklyValue.toLocaleString("en-GB")+" indicative weekly market value"),
    el("p","ppw-profile-muted","A market estimate. Signed terms apply until the deal ends."));
  if(ownContract&&port.openBackstage)renewal.append(button("Review backstage commitments",()=>port.openBackstage?.(personId)));
  if(ownContract){
   const c=ownContract;
   const weeksLeft=c.expiresWeekIndex-view.currentWeekIndex+1;
   const startsIn=c.startWeekIndex-view.currentWeekIndex;
   const pay=(n:number|null)=>n==null?"Not recorded":"$"+n.toLocaleString("en-GB");
   contract.append(factRows(["Agreement",wrestlerLabel(c.family)],
    ["Role expectation",c.role?contractRoleLabel(c.role):"Not recorded"],
    ["Term remaining",weeksLeft+" week"+(weeksLeft===1?"":"s")+" · through "+worldWeek(c.expiresWeekIndex)],
    ["Dates left",c.remainingDates===null?"Unlimited":String(c.remainingDates)],
    ["Weekly guarantee",pay(c.weeklyGuarantee)],["Per appearance",pay(c.appearanceFee)],
    ["Creative control",wrestlerLabel(c.creativeControl)],["Availability",startsIn>0?"Starts in "+startsIn+" weeks":status.headline]));
   // Reuse Contracts' remaining-term envelope. This is read-only planning
   // information, never cash already paid or a replacement booking receipt.
   const exposure=remainingRosterExposure([{
    weeksRemaining:Math.max(0,c.expiresWeekIndex-view.currentWeekIndex+1),
    startsInWeeks:Math.max(0,c.startWeekIndex-view.currentWeekIndex),
    remainingDates:c.remainingDates,
    weeklyGuarantee:Number(c.weeklyGuarantee??0),
    appearanceFee:Number(c.appearanceFee??0)
   }]);
   const budget=el("div","ppw-profile-contract-budget");
   const money=(amount:number)=>"$"+Math.round(amount).toLocaleString("en-GB");
   const budgetItem=(caption:string,amount:string,important=false)=>{
    const tile=el("div","ppw-profile-contract-budget-item"+
     (important?" ppw-profile-contract-budget-total":""));
    tile.append(el("span","",caption),el("strong","",amount));
    budget.append(tile);
   };
   const feesUnbounded=c.remainingDates===null&&Number(c.appearanceFee??0)>0;
   budgetItem("Guaranteed wages remaining",money(exposure.guaranteedWages));
   budgetItem(feesUnbounded?"Fee per appearance":"Optional appearance fees",
    feesUnbounded?money(Number(c.appearanceFee??0)):money(exposure.optionalAppearanceFees));
   budgetItem("Potential remaining cost",
    feesUnbounded?"Depends on bookings":money(exposure.potentialTotal),true);
   contract.append(budget,el("p","ppw-profile-muted",
    "Guarantees cover remaining signed weeks, starting when the deal begins. "+
    "Appearance fees are only charged when dates are used. "+
    "Already-paid signing bonuses are excluded."));
   // Signed now does not imply eligibility on a future card.
   // Bookers need the actual last World week, especially for purchased dates.
   if(c.expiresWeekIndex-view.currentWeekIndex<=3){
    const finalYear=Math.floor(c.expiresWeekIndex/52)+1;
    const finalWeek=c.expiresWeekIndex%52+1;
    contract.append(el("p","ppw-profile-contract-expiry",
     "Your agreement covers shows through Year "+finalYear+" Week "+finalWeek+
     ". A card after this week requires a new contract"+
     (c.remainingDates!==null&&c.remainingDates>0?
      "; "+c.remainingDates+" unused appearance dates do not extend the agreement.":".")
    ));
   }
   if(view.onYourRoster&&port.openContracts)contract.append(button(
    "Manage contract",()=>port.openContracts?.(personId)));
  }else contract.append(el("p","ppw-profile-muted",
   "Not signed to your promotion. Review current availability in Talent Market."));
  if(view.contracts.length){
   const other=view.contracts.filter(c=>!c.isYours);
   if(other.length)contract.append(el("p","ppw-profile-muted",
    "Also appearing for · "+other.map(c=>c.promotion+" ("+
     wrestlerLabel(c.family)+")").join(" · ")));
  }
  sections("CONTRACT",contract);
  if(renewal.childElementCount>1)sections("CONTRACT",renewal);
  const connections=section("On-screen affiliations");
  const list=(title:string,values:string[])=>{
   const wrap=el("div","ppw-profile-affiliation");
   wrap.append(el("strong","",title),el("p","",values.join(" · ")||"None recorded"));
   return wrap;
  };
  connections.append(list("Tag teams",view.teams.map(t=>t.name)),
   list("Stables in your promotion",view.stables.map(t=>t.name)));
  const episodes=el("details","ppw-profile-section");
  episodes.append(el("summary","","Recent weeks here"));
  for(const e of view.episodes??[])episodes.append(el("p","ppw-profile-muted",careerLine(e)));
  if(!view.episodes?.length)episodes.append(el("p","ppw-profile-muted","No recent results or requests here."));
  sections("OVERVIEW",episodes);
  const ties=section("Working relationships");
  if(!view.connections.length)ties.append(el("p","ppw-profile-muted","No recorded working ties yet."));
  for(const r of view.connections){
   ties.append(factRows([r.name,"Professional trust "+r.professionalTrust+" · Familiarity "+fmt(r.familiarity)],
    ["Personal affinity",fmt(r.affinity)],["On-screen rivalry",fmt(r.rivalryHeat)]));
   if(r.change)ties.append(el("p","ppw-profile-muted",workingLine(r.change)));
  }
  if(!view.managerOnly||view.connections.length||view.stables.length)sections("OVERVIEW",connections);
  if(!view.managerOnly||view.connections.length)sections("OVERVIEW",ties);
  const notebook=section("Booker’s Notebook");
  const observations=view.notebook??[];
  if(!observations.length)notebook.append(el("p","ppw-profile-muted",
   "Unknown combinations. Book a match with this wrestler to start learning what works."));
  for(const note of observations){
   const observation=el("div","ppw-profile-affiliation");
   observation.append(el("strong","",note.name+" · "+note.confidence),
    el("p","",note.observation+" "+note.next));
   if(note.marketNote)observation.append(el("p","ppw-profile-muted",note.marketNote));
   notebook.append(observation);
  }
  if(!view.managerOnly)sections("OVERVIEW",notebook);
  const history=section("Career & character timeline");
  history.append(el("p","ppw-profile-info","Career stage · "+
   wrestlerLabel(view.careerStage)+" · "+
   (view.status==="RETIRED"?"Retired identity":"Current identity")+" · "+
   view.persona.personaName));
  if(typeof view.biologicalAge==="number"&&Number.isFinite(view.biologicalAge)){
   history.append(el("p","ppw-profile-info","Age · "+
    view.biologicalAge.toLocaleString("en-GB",{maximumFractionDigits:1})+
    (typeof view.careerExperience!=="number"||
     !Number.isFinite(view.careerExperience)?"":
     " · Career experience · "+Math.round(view.careerExperience)+"/100")));
  }else history.append(el("p","ppw-profile-muted",
   "Original career age was not recorded for this wrestler."));
  if(view.generatedTalent&&view.debutWeekIndex!==null)
   history.append(el("p","ppw-profile-info",
    "Next generation · Entered the industry in Y"+
    (Math.floor(view.debutWeekIndex/52)+1)+" W"+
    (view.debutWeekIndex%52+1)));
  for(const era of view.history){
   history.append(el("p","ppw-profile-history",
    "Y"+(Math.floor(era.from/52)+1)+" W"+(era.from%52+1)+
    " – Y"+(Math.floor(era.to/52)+1)+" W"+(era.to%52+1)+
    "  /  "+era.persona.personaName+" · "+wrestlerLabel(era.persona.gimmickId)));
  }
  if(!view.history.length)history.append(el("p","ppw-profile-muted",
   "No earlier character changes on record."));
  const timelinePanel=disclosure("Career & character timeline",history);
  history.firstElementChild?.remove();
  sections("CAREER",timelinePanel);

  // Career is consciously absent from the basic dossier response:
  // an explicit open triggers three indexed SQL reads once, not a load per card.
  const development=careerDevelopmentPanel(view,port.saveProject?decision=>void updateProject(decision):undefined);
  sections("CAREER",development);
  timelinePanel.before(development);
  if(view.careerBreakthrough){
   const event=view.careerBreakthrough;
   const chapter=section("Breakthrough",event.showName+" · "+event.promotion+
    " · Y"+event.year+" W"+event.week);
   chapter.append(el("p","","A featured performance followed two well-received matches in earlier weeks."));
   sections("CAREER",chapter);
  }
  const drilldown=el("details","ppw-profile-career") as HTMLDetailsElement;
  const summary=el("summary","ppw-profile-career-trigger");
  summary.append(el("span","ppw-profile-kicker","RECENT FORM"),
   el("strong","","Recent matches & career record"),
   el("small","","See their full career record"));
  drilldown.append(summary);
  const careerBody=el("div","ppw-profile-career-body");
  drilldown.append(careerBody);
  const timelineWeek=(index:number)=>"Y"+(Math.floor(index/52)+1)+" W"+(index%52+1);
  const paintCareer=()=>{
   if(!root.contains(drilldown))return;
   careerBody.replaceChildren();
   if(careerLoading)careerBody.append(el("p","ppw-profile-muted","Checking the record books…"));
   if(careerError){
    careerBody.append(el("p","ppw-profile-message ppw-profile-error",careerError),
     button("Retry career record",()=>void loadCareer()));return;
   }
   if(!career)return;
   const stats=el("div","ppw-profile-career-scoreboard");
   for(const [title,value] of [
    ["MATCHES",String(career.summary.matches)],
    ["WINS",String(career.summary.wins)],
    ["LOSSES",String(career.summary.losses)],
    ...(career.summary.draws?[["DRAWS",String(career.summary.draws)]]:[]),
    ["SINGLES",String(career.summary.singles)],
    ["TAG",String(career.summary.tag)],
    ["AVG RATING",career.summary.averageStars===null?
     "Not rated":career.summary.averageStars.toFixed(2)+"★"],
    ["BEST",career.summary.bestStars===null?
     "Not rated":career.summary.bestStars.toFixed(2)+"★"],
    ["INJURIES",String(career.summary.injuries)]
   ] as const){
    const tile=el("article","ppw-profile-career-stat");
    tile.append(el("small","",title),el("strong","",value));stats.append(tile);
   }
   careerBody.append(stats);
   const timeline=el("section","ppw-profile-career-honors");
   timeline.append(el("h3","","Career milestones"));
   const appearancesByPromotion=career.liveAppearances??[];
   const milestones:{kind:string;weekIndex:number;detail:string|null}[]=[...(career.milestones??[])];
   for(const record of appearancesByPromotion){
    if(record.firstWeekIndex!==null)milestones.push({
     kind:"First verified appearance",weekIndex:record.firstWeekIndex,detail:record.promotion,
    });
   }
   for(const moment of milestones.sort((a,b)=>a.weekIndex-b.weekIndex)){
    const item=el("article","ppw-profile-career-match");
    item.append(el("strong","",moment.kind==="First singles title"?"First recorded singles title":moment.kind),el("span","",timelineWeek(moment.weekIndex)+
     (moment.detail?" · "+moment.detail:"")));
    timeline.append(item);
   }
   if(milestones.length)careerBody.append(timeline);
   if(career.classicRivals?.length){
    const rivals=el("section","ppw-profile-career-honors");
    rivals.append(el("h3","","Classic rivalries"));
    for(const rival of career.classicRivals){
     const bout=el("article","ppw-profile-career-match");
     bout.append(el("strong","",rival.name),el("span","",rival.wins+" wins · "+rival.losses+
      " losses · "+rival.draws+" draws · "+rival.bestStars.toFixed(2)+"★ best"));
     rivals.append(bout);
    }
    careerBody.append(rivals);
   }
   // Spotlight recorded reigns and career stage without another API read.
   const highlights=recordedCareerHighlights({
    status:view!.status,careerStage:view!.careerStage,
    summary:career.summary,currentChampionships:career.currentChampionships??[],
    singlesTitles:career.singlesTitles
   });
   if(highlights.length){
    const spotlight=el("section","ppw-career-spotlight");
    spotlight.append(el("span","ppw-profile-kicker","CAREER SPOTLIGHT"),
     el("h3","","Chapters written in the ring"));
    for(const highlight of highlights){
     const item=el("article","ppw-career-spotlight-item");
     item.append(el("strong","",highlight.headline),
      el("p","",highlight.detail));spotlight.append(item);
    }
    careerBody.append(spotlight);
   }
   const form=verifiedCareerForm(career.recent);
   const formSection=el("section","ppw-career-form");
   formSection.append(el("span","ppw-profile-kicker","RECENT FORM"),
    el("h3","","The last five matches"));
   if(!form.sequence.length)formSection.append(
    el("p","ppw-profile-muted",form.note));
   else{
    const rail=el("div","ppw-career-form-rail");
    rail.setAttribute("aria-label","Recent results, newest first: "+
     form.sequence.map(outcome=>outcome==="D"?"Draw":outcome==="W"?"Win":"Loss").join(", "));
    for(const [i,outcome] of form.sequence.entries()){
     const chip=el("span","ppw-career-form-chip "+(outcome==="D"?"":outcome==="W"?
      "ppw-career-form-win":"ppw-career-form-loss"),outcome);
     chip.title="Match "+(i+1)+(i===0?" (most recent)":"")+
      ": "+(outcome==="D"?"Draw":outcome==="W"?"Win":"Loss");
     rail.append(chip);
    }
    formSection.append(rail,
     el("p","ppw-career-form-record",form.wins+" wins · "+
      form.losses+" losses"+(form.draws?" and "+form.draws+" draws":"")+
      " in the last "+form.recentCount+
      " completed match"+(form.recentCount===1?"":"es")));
    if(form.currentRun&&form.currentRun.length>=2){
     formSection.append(el("p","ppw-career-form-run",
      (form.currentRun.result==="W"?"Won ":"Lost ")+form.currentRun.length+
      " consecutive verified matches"));
    }
    formSection.append(el("p","ppw-profile-muted",form.note));
   }
   if(form.ratingTrend){
    const trend=form.ratingTrend;
    const direction=form.breakoutRun?"A breakout stretch in the ring":
     trend.direction==="HIGHER"?"Higher match ratings":
     trend.direction==="LOWER"?"Lower match ratings":"Similar match ratings";
    const detail=trend.direction==="SIMILAR"?
     "The last four bouts drew similar ratings to the preceding four.":
     "The latest four matches averaged "+trend.recentAverage.toFixed(2)+
      "★ against "+trend.previousAverage.toFixed(2)+"★ in the prior four.";
    const pulse=el("div","ppw-career-rating-trend"+
     (form.breakoutRun?" ppw-career-rating-breakout":""));
    pulse.append(el("strong","",direction),el("p","",detail),
     el("small","ppw-profile-muted",
      "Rated matches: "+trend.recentRated+" recent, "+
      trend.previousRated+" earlier. Ratings describe bouts, not skill changes."));
    formSection.append(pulse);
   }else if(career.recent.length>=4)
    formSection.append(el("p","ppw-profile-muted",
     "A reliable match-rating comparison needs at least three rated bouts in each of two four-match windows."));
   careerBody.append(formSection);
   const earned=el("section","ppw-profile-career-honors");
   earned.append(el("h3","","Earned reputations"),
    el("p","ppw-profile-muted","Verified matches and championship honours; current form can change."));
   if(!(career.reputations??[]).length)earned.append(el("p","ppw-profile-muted",
    "No reputation has met the evidence threshold yet."));
   for(const reputation of career.reputations??[]){
    const item=el("article","ppw-profile-career-match");
    item.append(el("strong","",reputation.name),el("span","",reputation.evidence));
    earned.append(item);
   }
   careerBody.append(earned);
   const appearances=el("section","ppw-profile-career-honors");
   appearances.append(el("h3","","On-screen appearances"),
    el("p","ppw-profile-muted",
     "Only completed matches and live moments count. Video packages and unused bookings do not."));
   const history=career.liveAppearances??[];
   if(!history.length)appearances.append(el("p","ppw-profile-muted",
    "No verified promotion appearance history is available."));
   for(const record of history){
    const row=el("article","ppw-profile-career-match");
    const note=record.status==="DEBUT_ELIGIBLE"?
     "First in-person appearance available":
     record.status==="RETURN_ELIGIBLE"?
      "Return available · "+record.weeksSinceLast+" weeks since last appearance":
     record.status==="ESTABLISHED"?"Recently seen in person":
     "Earlier on-screen history is incomplete";
    row.append(el("strong","",record.promotion),
     el("span","",note));
    if(record.recordedShows>0){
     row.append(el("p","ppw-profile-muted",
      record.historyComplete?"Shows appeared on: "+record.recordedShows:
       "Verified appearances: "+record.recordedShows+" · older records may be missing"),
      el("small","ppw-profile-muted",
       "First verified: "+
       (record.firstWeekIndex===null?"Unknown":timelineWeek(record.firstWeekIndex))+
       " · Latest verified: "+
       (record.lastWeekIndex===null?"Unknown":timelineWeek(record.lastWeekIndex))));
    }else if(record.status==="DEBUT_ELIGIBLE")row.append(
     el("p","ppw-profile-muted","No completed in-person appearance recorded here."));
    appearances.append(row);
   }
   careerBody.append(appearances);
   const championship=el("section","ppw-profile-career-honors");
   championship.append(el("h3","","Current championships"));
   const held=career.currentChampionships??[];
   if(!held.length)championship.append(el("p","ppw-profile-muted",
    "No currently held singles or tag titles on record."));
   for(const belt of held){
    const item=el("article","ppw-profile-career-match");
    item.append(el("strong","",belt.name),
     el("span","",belt.promotion+" · "+
      (belt.holderType==="TEAM"?"Tag champions"+(belt.teamName?" · "+belt.teamName:""):
       "Singles champion")+" · Since "+timelineWeek(belt.startWeekIndex)+
      " · "+belt.defenses+" defences"));
    championship.append(item);
   }
   careerBody.append(championship);
   const honors=el("section","ppw-profile-career-honors");
   honors.append(el("h3","","Singles championship honours"));
   if(!career.singlesTitles.length)honors.append(el("p","ppw-profile-muted",
    "No singles championship reigns on record."));
   for(const belt of career.singlesTitles){
    const row=el("article","ppw-profile-career-match");
    row.append(el("strong","",belt.name),
     el("span","",belt.promotion+" · "+timelineWeek(belt.startWeekIndex)+
      " – "+(belt.endedWeekIndex===null?"Current":timelineWeek(belt.endedWeekIndex))+
      " · "+belt.defenses+" defences"));
    honors.append(row);
   }
   careerBody.append(honors);
   const medical=el("section","ppw-profile-career-honors");
   medical.append(el("h3","","Recorded match injuries"));
   medical.append(el("p","ppw-profile-muted",
    view?.medicalWeeksRemaining!=null?
     "Current medical status: "+view.medicalWeeksRemaining+" week"+
     (view.medicalWeeksRemaining===1?"":"s")+" to clearance.":
     "No current medical absence is recorded."));
   const incidents=career.injuryHistory??[];
   if(!incidents.length)medical.append(el("p","ppw-profile-muted",
    "No verified match injuries on record."));
   for(const injury of incidents){
    const item=el("article","ppw-profile-career-match");
    item.append(el("strong","",wrestlerLabel(injury.severity)+" injury"),
     el("span","",injury.promotion+" · Y"+injury.year+" W"+injury.week+
      " · "+injury.format+" · original estimate "+
      injury.originalWeeksOut+" week"+(injury.originalWeeksOut===1?"":"s")+" out"),
     el("small","ppw-profile-muted",
      "Original scheduled return · "+timelineWeek(
        (injury.year-1)*52+injury.week-1+injury.originalWeeksOut)+
       ". Current eligibility is shown in the medical status above."));
    medical.append(item);
   }
   careerBody.append(medical);
   const recents=el("section","ppw-profile-career-recents");
   recents.append(el("h3","","Latest completed matches"));
   if(!career.recent.length)recents.append(el("p","ppw-profile-muted",
    "No completed matches on record yet."));
   for(const match of career.recent){
    const row=el("article","ppw-profile-career-match");
    const outcome=el("span","ppw-profile-career-outcome "+(match.won===null?"":
     match.won?"ppw-profile-career-win":"ppw-profile-career-loss"),
     match.won===null?"DRAW":match.won?"WIN":"LOSS");
    const top=el("div","ppw-profile-career-matchtop");
    top.append(outcome,el("strong","",match.showName),
     el("span","ppw-profile-career-stars",
      match.stars===null?"Unrated":match.stars.toFixed(2)+"★"));
    row.append(top,el("p","ppw-profile-muted",
     match.promotion+" · Y"+match.year+" W"+match.week+" · "+
     match.format+" · "+match.finish.replaceAll("_"," ").toLowerCase()+
     (match.minutes===null?"":" · "+match.minutes+" min")));
    if(Array.isArray(match.partners)&&Array.isArray(match.opponents)){
     const participants=[
      ...(match.partners.length?["Tag partners: "+match.partners.join(" & ")]:[]),
      ...(match.opponents.length?["Opponents: "+match.opponents.join(" · ")]:[])
     ];
     if(participants.length)row.append(el("p","ppw-profile-career-lineup",
      participants.join("  /  ")));
    }else row.append(el("p","ppw-profile-muted",
     "Opponents not verified in older match records."));
    if(match.injury!==null)
     row.append(el("p","ppw-profile-career-injury",
      match.injury+" injury"+(match.weeksOut===null?"":" · "+match.weeksOut+" week"+(match.weeksOut===1?"":"s")+" out")));
    recents.append(row);
   }
   careerBody.prepend(formSection,recents);
   for(const block of [timeline,earned,appearances,championship,honors,medical]){
    if(!block.isConnected)continue;
    const title=block.querySelector("h3");
    const group=disclosure("");
    if(title)group.querySelector("summary")!.append(title);
    group.open=true;
    block.replaceWith(group);
    group.append(block);
   }
   if(career.recent.length>=12)careerBody.append(el("p","ppw-profile-muted",
    "Showing the 12 most recent matches. Career totals include earlier appearances."));
  };
  async function loadCareer(){
   if(careerLoading||career)return;
   careerError="";careerLoading=true;paintCareer();
   try{career=await port.career(personId);}
   catch(e){careerError=e instanceof Error?e.message:"Career records unavailable";}
   finally{careerLoading=false;paintCareer();}
  }
  drilldown.addEventListener("toggle",()=>{
   if(drilldown.open){if(!career&&!careerLoading)void loadCareer();else paintCareer();}
  });
  sections("CAREER",drilldown);
  development.before(drilldown);
  const dossierTop=backToTop(hero.querySelector<HTMLElement>("h1")??hero,overlay?root:undefined);
  const updateDossierTop=()=>{
   dossierTop.hidden=activeTab==="CONTRACT"&&view!.contracts.length<2;
  };
  for(const sw of switches){
   sw.button.addEventListener("click",updateDossierTop);
  }
  updateDossierTop();
  root.append(dossierTop);
 }
 void load();return {reload:load};
}
