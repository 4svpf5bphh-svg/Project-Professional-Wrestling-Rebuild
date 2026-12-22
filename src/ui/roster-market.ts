import {createChoiceDialog} from "./choice-dialog.js";
import {factRows,disclosure} from "./talent-facts.js";
import {CONTRACT_ROLE_OPTIONS,contractRole,contractRoleLabel,contractRoleOptions} from "../domain/contract-roles.js";
import {developmentRead} from "../domain/career-project.js";
import {activateWorkspaceRoot} from "./workspace-root.js";
import {backToTop} from "./back-to-top.js";
/** PPW roster and market: one thumb-friendly directory, separate recruitment
 * from contracted talent, reuse existing team, stable, persona, contract desks.
 */
import type {readWrestlerDirectory,DirectoryFilter,DirectoryView}
 from "../db/wrestler-directory.js";
import {minimumExclusiveWeeklyGuarantee,type OfferTerms}
 from "../domain/contract-economics.js";
import {createWrestlerCard} from "./wrestler-card.js";
import {createTalentFilterFrame} from "./talent-filter-controls.js";
import {contractStaffNotes} from "../domain/staff-context-advice.js";
import {forecastContractCost} from "../domain/contract-cost-forecast.js";
import {recommendTalentOffer,type TalentOfferProfile} from "../domain/talent-offer-advice.js";
import {CONTRACT_TERM_PRESETS,applyContractTermPreset,selectedContractTermPreset}
 from "../domain/contract-term-presets.js";
import type {StaffRole} from "../domain/world-staff.js";
import type {RightHandCharacter} from "../domain/right-hand.js";
import {activeRightHandCharacter,rightHandContractLead,rightHandLabel,rightHandName} from "./right-hand.js";
export type WrestlerDirectoryData=Awaited<ReturnType<typeof readWrestlerDirectory>>;
export interface RosterMarketPort{
 load(filter:DirectoryFilter):Promise<WrestlerDirectoryData>;
 offer(input:{personId:string;requestId:string;expectedRevision:number;
  terms:OfferTerms}):Promise<unknown>;
 openContracts(personId?:string):void;openTagTeams(workspace?:"TEAMS"|"TRIOS"):void;openStables():void;
 openChampionships():void;
 openWrestler(personId:string,origin:DirectoryView):void;
 openBusiness?():void;
 openStaff?():void;
 openIndustry?():void;
 backToBooking?():void;
 backToHome?():void;
 rightHand?():RightHandCharacter|null|undefined;
}
const el=(tag:string,cls="",value="")=>{
 const x=document.createElement(tag);x.className=cls;x.textContent=value;return x;
};
const btn=(value:string,fn:()=>void,disabled=false)=>{
 const x=el("button","ppw-directory-button",value) as HTMLButtonElement;
 x.type="button";x.onclick=fn;x.disabled=disabled;return x;
};
const money=(n:number)=>"$"+Math.round(n).toLocaleString("en-GB");
type TermsDraft={family:OfferTerms["family"];role:OfferTerms["roleExpectation"];
 creative:OfferTerms["creativeControl"];weeks:number;dates:number;
 weekly:number;appearance:number;bonus:number};
const offerDefaults=():TermsDraft=>({
 family:"LIMITED_NON_EXCLUSIVE",role:"MID_CARD",creative:"CONSULTATION",
 weeks:52,dates:40,weekly:0,appearance:9000,bonus:0
});
export function mountRosterMarket(root:HTMLElement,port:RosterMarketPort,
 initialView:DirectoryView="ROSTER",
 recruitmentFocus?:{personId:string;name:string}){
 // Coming from a genuine wrestler message? Load that name using the same
 // indexed talent directory and open the authoritative terms editor.
 // Do not add a separate, under-validated backstage contract composer.
 const focus=recruitmentFocus&&recruitmentFocus.personId.length<=200?
  recruitmentFocus:undefined;
 let filter:DirectoryFilter={view:initialView,search:focus?.name.slice(0,70)??"",division:"ALL",
  availability:"ALL",role:"ALL",contract:"ALL",interest:"ALL",sort:initialView==="MARKET"?"OPPORTUNITIES":"NAME",minPopularity:undefined,limit:25,offset:0};
 let view:WrestlerDirectoryData|null=null,error="",success="",loading=false,
  // A failed network response keeps this wrestler's idempotent retry token,
  // but cannot reuse it for another wrestler's entirely different offer.
  sending=false,pendingKey="",
  activeOffer:string|null=focus?.personId??null;
 const choices=new Map<string,TermsDraft>();
 let pendingPayload="",returnY=0;
 let recovery:{message:string;refresh:boolean;blocked:boolean}|undefined;
 async function closeOffer(){
  if(sending)return;
  const id=activeOffer,refresh=!!recovery;
  activeOffer=null;recovery=undefined;error="";
  if(refresh)await load();else render();
  window.scrollTo(0,returnY);
  [...root.querySelectorAll<HTMLButtonElement>("[data-offer]")].find(x=>x.dataset.offer===id)?.focus({preventScroll:true});
 }
 async function refreshOffer(personId:string){
  if(!view)return;
  const previous=view;
  const draft=choices.get(personId)!;
  try{
   const current=await port.load({view:"MARKET",personId,limit:1});
   // Keep the old list and paging context separate from the refreshed offer.
   const facts=(data:WrestlerDirectoryData)=>{
    const p=data.people.find(x=>x.personId===personId);
    const week=(draft.family==="EXCLUSIVE"?p?.exclusiveApproachWeek:null)??(data.currentWeekIndex+(data.preparationWeek?0:1));
    return {Availability:p?.availability.replaceAll("_"," ")??"Unavailable",
     Interest:p?.interest.replaceAll("_"," "),Start:"Y"+(Math.floor(week/52)+1)+" W"+(week%52+1),
     "Exclusive weeks":p?.exclusiveTermLimit,"Available dates":p?.offerDateLimits?.[(draft.family==="ONE_OFF"?1:draft.weeks)-1],
     "Market value":p?.estimatedWeeklyValue,Cash:data.offerBudget?.cash,
     "Wage limit":data.offerBudget?.weeklyWageLimit,Guarantees:data.offerBudget?.weeklyGuarantees,
     "Cash reserve":data.offerBudget?.cashReserve,"Offers open":data.canEdit,"Offer pending":p?.pendingOffer};
   };
   const before=facts(previous),after=facts(current);
   const changes=(Object.keys(after) as (keyof typeof after)[]).filter(k=>before[k]!==after[k])
    .map(k=>k+" · "+(before[k]??"—")+" → "+(after[k]??"—"));
   const p=current.people.find(x=>x.personId===personId);
   const blocked=!current.canEdit||!p||p.pendingOffer||p.interest==="UNAVAILABLE";
   recovery={blocked,refresh:false,message:"The World changed. "+(changes.join(". ")||"No change to the displayed terms or eligibility.")+
    (blocked?" This offer can no longer be submitted.":" Review your retained terms and confirm again.")};
   if(p)view={...current,people:previous.people.map(x=>x.personId===personId?p:x),offset:previous.offset,hasMore:previous.hasMore};
   openAdvancedTerms.add(personId);
  }catch{
   recovery={message:"The World changed. Unable to check current rights. Your terms are retained.",refresh:true,blocked:true};
  }
 }
 const openAdvancedTerms=new Set<string>();
 // The player chooses when detailed scouting filters are visible. Persist
 // disclosure across server refreshes without storing private World data.
 let filtersExpanded=false,attributesExpanded=false;
 let cardLens:"AUDIENCE"|"ABILITY"|"CONTRACTS"="AUDIENCE";
 let manualLens=false;
 let comparing=false,quickFiltersOpen=false;const compared=new Set<string>();
 const ready=(p:WrestlerDirectoryData["people"][number])=>p.medicalWeeksRemaining==null&&!(p.startsInWeeks&&p.startsInWeeks>0)&&(p.remainingDates===null||p.remainingDates>0);
 // Like the booking picker, these act on the loaded roster page only.
 // Server-backed division, role, search and sort remain comprehensive.
 const quickChips=new Set<"AVAILABLE"|"FACE"|"HEEL"|"POPULAR"|"DATES"|"CHAMPIONS">();
 let querySerial=0,restoreSortFocus=false;
 const lensForSort=(sort:DirectoryFilter["sort"]):"AUDIENCE"|"CONTRACTS"|null=>
  sort==="FEE_LOW"||sort==="FEE_HIGH"||sort==="PAY_LOW"||sort==="PAY_HIGH"||
  sort==="DATES_LOW"||sort==="DATES_HIGH"||sort==="EXPIRY"?"CONTRACTS":
  sort==="POPULARITY"||sort==="RECOGNITION"||sort==="MOMENTUM"||sort==="OVERNESS"?"AUDIENCE":null;
 function pick(next:Partial<DirectoryFilter>){
  filter={...filter,...next,offset:0};
  if(filter.view==="ROSTER"&&next.sort!==undefined&&!manualLens){
   const matched=lensForSort(next.sort);
   if(matched)cardLens=matched;
  }
  void load();
 }
 async function load(){
  const current=++querySerial;compared.clear();loading=true;error="";render();
  try{
   const result=await port.load(filter);
   if(current!==querySerial)return;
   view=result;
  }catch(e){
   if(current!==querySerial)return;
   error=e instanceof Error?e.message:"Could not load wrestler directory";
  }finally{if(current===querySerial){loading=false;render();if(restoreSortFocus){restoreSortFocus=false;root.querySelector<HTMLElement>('[aria-label="Sort wrestlers"],[data-choice-label="Sort by"] button')?.focus({preventScroll:true});}}}
 }
 const numbers=(box:HTMLElement,caption:string,initial:number,min:number,max:number,
  onchange:(n:number)=>void)=>{
  const label=el("label","ppw-directory-field",caption);
  const input=document.createElement("input");
  input.type="number";input.inputMode="numeric";input.min=String(min);
  input.max=String(max);input.step="1";input.value=String(initial);
  input.setAttribute("aria-label",caption);
  // Whole weeks/dates and non-negative costs: do not crash the live
  // calculator while a mobile number field is being edited.
  const apply=(final:boolean)=>{
   // A cleared field is temporary while typing; clamp on blur.
   if(!input.value.trim()&&!final)return;
   const raw=Number(input.value);
   const valid=Number.isFinite(raw)?
    Math.min(max,Math.max(min,Math.round(raw))):min;
   if(final)input.value=String(valid);
   onchange(valid);
  };
  input.oninput=()=>apply(false);
  input.onchange=()=>apply(true);
  label.append(input);box.append(label);
 };
 const selection=<T extends string>(caption:string,options:readonly (readonly [T,string])[],
  current:T,onchange:(v:T)=>void)=>{
  const label=el("label","ppw-directory-field",caption);
  const select=document.createElement("select");select.setAttribute("aria-label",caption);
  for(const [id,name] of options){
   const option=document.createElement("option");option.value=id;option.textContent=name;
   select.append(option);
  }
  select.value=current;select.onchange=()=>onchange(select.value as T);
  label.append(select);return label;
 };
 const offerChoice=<T extends string>(caption:string,options:readonly (readonly [T,string])[],
  current:T,onchange:(v:T)=>void)=>createChoiceDialog(caption,current,
   options.map(([value,label])=>({value,label})),value=>onchange(value as T),false,true);
 async function send(personId:string){
  if(!view||!view.canEdit||sending||recovery?.blocked)return;
  const draft=choices.get(personId)??offerDefaults();
  const exclusive=draft.family==="EXCLUSIVE";
  const oneOff=draft.family==="ONE_OFF";
  const prospect=view.people.find(p=>p.personId===personId);
  const marketValue=prospect?.estimatedWeeklyValue;
  const floor=marketValue===null||marketValue===undefined?null:
   minimumExclusiveWeeklyGuarantee(marketValue);
  const terms:OfferTerms={
   family:draft.family,roleExpectation:draft.role,creativeControl:
    oneOff?"NONE":draft.creative,
   startWeekIndex:exclusive?prospect?.exclusiveApproachWeek??view.currentWeekIndex:view.currentWeekIndex,
   termWeeks:oneOff?1:draft.weeks,
   dateEntitlement:oneOff?1:exclusive?draft.weeks:draft.dates,
   weeklyGuarantee:oneOff?0:draft.weekly,
   appearanceFee:exclusive?0:draft.appearance,signingBonus:draft.bonus
  };
  if(![terms.termWeeks,terms.dateEntitlement,terms.weeklyGuarantee,
   terms.appearanceFee,terms.signingBonus].every(n=>Number.isSafeInteger(n)&&n>=0)||
   terms.termWeeks<1||terms.termWeeks>52||terms.dateEntitlement<1||
   terms.dateEntitlement>104||terms.dateEntitlement>2*terms.termWeeks||
   terms.weeklyGuarantee>1e9||terms.appearanceFee>1e9||terms.signingBonus>1e9){
   error="Review the term length, dates and non-negative payment amounts.";render();return;
  }
  const fit=prospect?.offerDateLimits?.[terms.termWeeks-1];
  if(terms.family==="EXCLUSIVE"&&prospect?.exclusiveTermLimit!=null&&terms.termWeeks>prospect.exclusiveTermLimit){error=prospect.exclusiveTermLimit===0?"Another signed agreement prevents an exclusive offer. Try available non-exclusive terms.":"Exclusive terms can last up to "+prospect.exclusiveTermLimit+" weeks before another signed agreement starts.";render();return;}
  if(terms.family!=="EXCLUSIVE"&&fit!=null&&terms.dateEntitlement>fit){error="Available dates for this term: "+fit+". Reduce the dates or choose another duration.";render();return;}

  if(terms.family==="EXCLUSIVE"&&floor!==null&&terms.weeklyGuarantee<floor){
   error="Exclusive contracts require at least "+money(floor)+
    " per week for this wrestler. Increase the guarantee before submitting.";
   render();return;
  }
  const payload=JSON.stringify([personId,view.worldRevision,terms]);
  if(payload!==pendingPayload||!pendingKey)pendingKey=crypto.randomUUID();
  pendingPayload=payload;
  const requestId=pendingKey;
  sending=true;error="";success="";render();
  try{
   const result=await port.offer({personId,requestId,
    expectedRevision:view.worldRevision,terms});
   const status=(result as {status?:string}|null)?.status;
   if(status==="STALE"){
    pendingKey="";
    await refreshOffer(personId);
    return;
   }
   if(status!=="APPLIED"&&status!=="REPLAYED")throw Error("Submission not confirmed. Retry the same terms to check.");
   pendingKey="";activeOffer=null;recovery=undefined;
   success=view.preparationWeek?"Offer sent. It stays private until competitive Week 1 opens.":
    "Offer sent. Sealed until the weekly negotiation is resolved.";
   await load();
  }catch(e){error=e instanceof Error?e.message:"Offer could not be sent";}
  finally{
   sending=false;render();
   if(!activeOffer)window.scrollTo(0,returnY);
   else root.querySelector<HTMLElement>(".ppw-offer-notice")?.focus();
  }
 }
 function offerEditor(personId:string){
  const prospect=view?.people.find(p=>p.personId===personId);
  const floor=prospect?.estimatedWeeklyValue===null||
   prospect?.estimatedWeeklyValue===undefined?null:
   minimumExclusiveWeeklyGuarantee(prospect.estimatedWeeklyValue);
  const manager=view?.offerBudget?.talentManager;
  const proposed=prospect&&manager&&prospect.estimatedWeeklyValue!=null&&prospect.offerDateLimits?
   recommendTalentOffer({
   personId,name:prospect.name,
   marketWeeklyValue:prospect.estimatedWeeklyValue,
   popularity:prospect.popularity,recognition:prospect.recognition,
   morale:prospect.morale,careerStage:prospect.careerStage,
   age:prospect.age,developmentAptitude:prospect.developmentAptitude,
   division:prospect.division,startWeekIndex:prospect.exclusiveApproachWeek??view!.currentWeekIndex+(view!.preparationWeek?0:1),
   interest:prospect.interest as TalentOfferProfile["interest"],
   purchasedDateLimits:prospect.offerDateLimits,exclusiveTermLimit:prospect.exclusiveTermLimit,
   budget:view?.offerBudget
  },manager):null;
  const fromProposal=proposed?.feasible?{
   family:proposed.terms.family,role:proposed.terms.roleExpectation,
   creative:proposed.terms.creativeControl,
   weeks:proposed.terms.termWeeks,dates:proposed.terms.dateEntitlement,
   weekly:proposed.terms.weeklyGuarantee,
   appearance:proposed.terms.appearanceFee,
   bonus:proposed.terms.signingBonus
  }:null;
  const defaults=offerDefaults();
  const draft=choices.get(personId)??fromProposal??(prospect?.exclusiveApproachWeek==null?
   defaults:{...defaults,family:"EXCLUSIVE" as const,dates:defaults.weeks});
  choices.set(personId,draft);
  const editor=el("div","ppw-directory-offer");
  const plate=el("header","ppw-offer-plate");
  plate.append(el("small","","Make an offer"),el("h3","",prospect?.name??"New signing"));
  editor.append(plate);
  if(recovery||error){
   const notice=el("div","ppw-offer-notice",[error,recovery?.message].filter(Boolean).join(" "));
   notice.setAttribute("role","alert");notice.tabIndex=-1;
   if(recovery?.refresh)notice.append(btn("Refresh eligibility",async()=>{
    sending=true;render();await refreshOffer(personId);sending=false;render();
    root.querySelector<HTMLElement>(".ppw-offer-notice")?.focus();
   },sending));
   editor.append(notice);
  }
  const rh=port.rightHand?.()??activeRightHandCharacter();
  if(proposed){
   const pitch=el("section","ppw-directory-manager-proposal");
   pitch.append(el("span","ppw-directory-manager-eyebrow",
    rightHandLabel(rh,"OFFER BRIEF").toUpperCase()),
    el("h4","","Suggested opening terms"),
    el("small","",
     "Market estimate from "+proposed.managerName+" (Talent Manager) · "+proposed.availability));
   if(fromProposal){
    const term=fromProposal.weeks+" weeks"+
     (fromProposal.family==="EXCLUSIVE"?" exclusive":", "+fromProposal.dates+" dates");
    pitch.append(el("p","ppw-directory-manager-voice",term),
     el("div","ppw-directory-manager-price",money(proposed.projectedCommitment)+" maximum full-term cost"),
     el("small","",proposed.willingness));
    if(proposed.affordability)pitch.append(el("p","",proposed.affordability));
    if(proposed.bookingContext)pitch.append(el("small","",proposed.bookingContext));
    const apply=btn("Apply Talent Manager terms",()=>{
     Object.assign(draft,fromProposal);
     render();
    });
    apply.className+=" ppw-directory-manager-apply";
    pitch.append(apply);
   }
   editor.append(openAdvancedTerms.has(personId)?disclosure(rightHandLabel(rh,"Offer brief"),pitch):pitch);
  }
  const signingWindowNote=el("p","ppw-directory-offer-timing");
  const capacityNote=el("p","ppw-directory-offer-timing");
  const updateCapacity=()=>{const fit=prospect?.offerDateLimits?.[(draft.family==="ONE_OFF"?1:draft.weeks)-1];
   capacityNote.textContent=draft.family==="EXCLUSIVE"?(prospect?.exclusiveTermLimit==null?"":prospect.exclusiveTermLimit===0?"Exclusive terms unavailable while another agreement is signed.":"Available exclusive term: up to "+prospect.exclusiveTermLimit+" weeks."):(fit==null?"":"Available purchased dates for this term: "+fit+"."+(draft.dates>fit?" Reduce the dates or choose another term.":""));};
  const updateTiming=()=>{
   const earliest=view!.currentWeekIndex+(view!.preparationWeek?0:1);
   const start=draft.family==="EXCLUSIVE"?prospect?.exclusiveApproachWeek??earliest:earliest;
   const label="Year "+(Math.floor(start/52)+1)+" Week "+(start%52+1);
   signingWindowNote.textContent=draft.family==="ONE_OFF"?
    "One-night booking available in "+label+" if accepted.":
    "Starts "+label+" if accepted.";
   if(view!.preparationWeek)signingWindowNote.textContent+=" Offers are decided together before the first competitive week.";
  };
  updateTiming();updateCapacity();editor.append(signingWindowNote,capacityNote);
  const termsMenu=el("section","ppw-directory-term-menu");
  termsMenu.append(el("strong","","Choose a deal length"));
  const presetChoices=el("div","ppw-directory-presets");
  const active=selectedContractTermPreset(draft.family,draft.weeks,draft.dates);
  for(const choice of CONTRACT_TERM_PRESETS){
   const plan=applyContractTermPreset(draft.family,choice.id);
   const button=btn(choice.label,()=>{
    Object.assign(draft,plan);render();
   });
   button.className+=" ppw-directory-preset"+(active===choice.id?" ppw-directory-preset-active":"");
   button.setAttribute("aria-pressed",String(active===choice.id));
   button.append(el("small","",plan.weeks+" weeks · "+
    (plan.family==="EXCLUSIVE"?"Unlimited dates":plan.dates+" dates")));
   presetChoices.append(button);
  }
  const oneNight=btn("One night only",()=>{
   Object.assign(draft,applyContractTermPreset(draft.family,"ONE_NIGHT"));
   render();
  });
  oneNight.className+=" ppw-directory-preset"+(active==="ONE_NIGHT"?" ppw-directory-preset-active":"");
  oneNight.setAttribute("aria-pressed",String(active==="ONE_NIGHT"));
  oneNight.append(el("small","","1 appearance · no weekly wage"));
  presetChoices.append(oneNight);
  termsMenu.append(presetChoices);editor.append(termsMenu);
  const custom=openAdvancedTerms.has(personId);
  const toggle=btn(custom?"Hide custom terms":"Customise this offer",()=>{
   if(custom)openAdvancedTerms.delete(personId);
   else openAdvancedTerms.add(personId);
   render();
  });
  toggle.className+=" ppw-directory-custom-toggle";
  editor.append(toggle);
  const advanced=el("section","ppw-directory-advanced-terms");
  advanced.append(el("h4","","Detailed terms"));
  advanced.append(offerChoice("Contract type",[
   ["LIMITED_NON_EXCLUSIVE","Non-exclusive"],
   ["EXCLUSIVE","Exclusive"],
   ["ONE_OFF","One appearance"]
  ] as const,draft.family,next=>{
   const prior=draft.family;draft.family=next;
   if(next==="ONE_OFF"){draft.weeks=1;draft.dates=1;}
   else if(prior==="ONE_OFF"){
    const plan=applyContractTermPreset(next,"SHORT");
    draft.weeks=plan.weeks;draft.dates=plan.dates;
   }else if(next==="EXCLUSIVE")draft.dates=draft.weeks;
   else draft.dates=Math.min(draft.dates,2*draft.weeks);
   openAdvancedTerms.add(personId);render();
  }));
  if(draft.family!=="ONE_OFF")advanced.append(el("small","ppw-directory-muted",
   draft.family==="EXCLUSIVE"?"Unlimited appearances during the term.":"Appearances use purchased dates."));
  advanced.append(offerChoice("Contract role expectation",contractRoleOptions(draft.role),draft.role,next=>{draft.role=next;}));
  if(draft.family!=="ONE_OFF")advanced.append(offerChoice("Creative rights",[
   ["NONE","No control"],["CONSULTATION","Consultation"],
   ["PROTECTED_FINISHES","Protected finishes"],
   ["FULL_APPROVAL","Full approval"]
  ] as const,draft.creative,next=>{draft.creative=next;}));
  const minimumNotice=el("div","ppw-directory-exclusive-minimum");
  const updateMinimum=()=>{
   minimumNotice.replaceChildren();
   minimumNotice.hidden=draft.family!=="EXCLUSIVE";
   if(draft.family!=="EXCLUSIVE")return;
   if(floor===null){
    minimumNotice.append(el("span","","Exclusive wage minimum unavailable. Review the wage before offering."));
    return;
   }
   const shortfall=Math.max(0,floor-draft.weekly);
   minimumNotice.dataset.shortfall=String(shortfall>0);
   minimumNotice.append(el("strong","",
    "Exclusive wage minimum · "+money(floor)+"/week"),
    el("small","",shortfall>0?
     "Your guarantee is "+money(shortfall)+" below the minimum. The offer would be refused.":
     "Minimum met. Acceptance still depends on interest, competition and other terms."));
   if(shortfall>0)minimumNotice.append(btn("Use minimum "+money(floor),()=>{
    draft.weekly=floor;render();
   }));
  };
  const fields=el("div","ppw-directory-offer-fields");
   const quote=el("section","ppw-directory-contract-estimate");
   const affordability=el("section","ppw-directory-affordability");
   const adviser=el("section","ppw-directory-adviser");
   const adviserHeading=el("h4","",rightHandLabel(rh,"Contract trade-offs"));
   adviser.append(adviserHeading);
   const adviserContents=el("div","ppw-directory-adviser-content");
   adviser.append(adviserContents);
   const updateQuote=()=>{
    updateTiming();updateCapacity();
    const weeks=draft.family==="ONE_OFF"?1:draft.weeks;
    const guarantee=draft.family==="ONE_OFF"?0:draft.weekly;
    const appearance=draft.family==="EXCLUSIVE"?0:draft.appearance;
    const dates=draft.family==="ONE_OFF"?1:draft.family==="EXCLUSIVE"?0:draft.dates;
    const projection=forecastContractCost({weeks,dates,weeklyGuarantee:guarantee,
     appearanceFee:appearance,signingBonus:draft.bonus});
    const fixedCommitment=projection.guaranteedWages+projection.oneTimeBonus;
    const hasVariableDates=draft.family==="LIMITED_NON_EXCLUSIVE"&&dates>1&&appearance>0;
    const plausibleDates=hasVariableDates?Math.min(dates,Math.max(1,Math.round(dates*0.6))):dates;
    const plausibleCost=fixedCommitment+plausibleDates*appearance;
    quote.replaceChildren();
    const costHeading=el("div","ppw-directory-contract-estimate-top");
    costHeading.append(el("span","",
     hasVariableDates?"ALL-DATES MAXIMUM · 100% WORKED":
     draft.family==="EXCLUSIVE"?"GUARANTEED FULL-TERM COST":"MAXIMUM OFFER COST"),
     el("strong","",money(projection.plannedFullTermCost)),
     el("small","ppw-directory-guaranteed",
      "Guaranteed term cost (wages + bonus): "+money(fixedCommitment)+
      (draft.family==="EXCLUSIVE"?" · $0 per appearance":
       " · Per-date fee: "+money(appearance))));
    quote.append(costHeading);
    const breakdown=el("div","ppw-directory-contract-breakdown");
    const costRow=(title:string,amount:string)=>{
     const row=el("div","ppw-directory-contract-cost-row");
     row.append(el("span","",title),el("strong","",amount));
     breakdown.append(row);
    };
    costRow("Guaranteed term ("+weeks+" wk"+(weeks===1?"":"s")+" × "+money(guarantee)+")",
     money(projection.guaranteedWages));
    if(draft.bonus>0||custom)costRow("Signing bonus (due on acceptance)",money(projection.oneTimeBonus));
    if(hasVariableDates){
     costRow(dates+" dates × "+money(appearance)+" conditional fees",money(projection.plannedAppearanceFees));
     costRow("Plausible usage (~60% · "+plausibleDates+" of "+dates+" dates)",money(plausibleCost));
     costRow("All-dates maximum (100% · all "+dates+" worked)",money(projection.plannedFullTermCost));
    }else if(dates>0){
     costRow(dates+" date"+(dates===1?"":"s")+" × "+money(appearance)+" per-date fee",
      money(projection.plannedAppearanceFees));
    }
    quote.append(breakdown);
    quote.append(el("small","ppw-directory-contract-assumption",
     hasVariableDates?
      "Assumptions: guaranteed wages and signing bonus are fixed; per-date fees are conditional and paid only when booked. Plausible usage illustrates ~60% of dates worked; maximum assumes all "+dates+" dates are worked.":
      "Fixed wages and signing bonus apply on acceptance. Appearance fees are conditional and only incurred on worked dates."));
    affordability.replaceChildren();
    const company=view?.offerBudget;
    if(company){
     affordability.append(el("strong","","What this does to your company"));
     const reservedCash=company.cash-draft.bonus;
     // Conditional appearance fees are a potential full-term cost, not
     // a charge at signing. Compare only this proposed deal to today's bank.
     const existing=company.signedRosterExposure;
     const includesRoster=typeof existing==="number"&&Number.isFinite(existing);
     const cashOnly=company.cash-(includesRoster?existing:0)-
      projection.plannedFullTermCost;
     const cashStress=document.createElement("details");
     cashStress.className="ppw-directory-cash-stress";
     cashStress.append(el("summary","","Review future contract commitments"));
     const coverage=el("div","ppw-directory-cash-only");
     coverage.dataset.coverage=cashOnly>=0?"covered":"gap";
     coverage.append(el("span","",includesRoster?
      "Cash-only scenario · signed roster + this offer":
      "Cash-only scenario · this offer only"),
      el("strong","",cashOnly>=0?money(cashOnly)+" remaining":
       money(-cashOnly)+" above today's bank"));
     cashStress.append(coverage,el("p","ppw-directory-muted",
      "This stress test assumes every remaining appearance is worked and "+
      "compares future payments with today's cash only. It does not include "+
      "future broadcast, sponsor or ticket income; the amount is not owed now."));
     affordability.append(cashStress);
     const wageRoom=company.weeklyWageLimit===null?null:
      company.weeklyWageLimit-company.weeklyGuarantees-guarantee;
     const reserveRoom=company.cashReserve===null?null:reservedCash-company.cashReserve;
     const baseline=company.weeklyIncome===null||company.weeklyOverhead===null?null:
      company.weeklyIncome-company.weeklyOverhead-
      company.weeklyGuarantees-company.weeklyStaffPayroll;
     const postMargin=baseline===null?null:baseline-guarantee;
     const lines:[string,string][]=[
      ["Cash after signing bonus",money(reservedCash)],
      ...(reserveRoom===null?[]:[["Cash reserve impact",
       reserveRoom>=0?money(reserveRoom)+" above reserve":
       money(-reserveRoom)+" below reserve"] as [string,string]]),
      ["Weekly wage room",wageRoom===null?
       "No spending plan":wageRoom>=0?money(wageRoom):money(-wageRoom)+" over limit"],
      ["Weekly operating room",postMargin===null?
       "Not configured":money(postMargin)]
     ];
     for(const [title,value] of lines){const row=el("div","ppw-directory-affordability-row");
      row.append(el("span","",title),el("strong","",value));affordability.append(row);}
     const expectedVariableWeek=(projection.plannedAppearanceFees+
      projection.oneTimeBonus)/Math.max(1,weeks);
     const plausibleVariableWeek=(plausibleDates*appearance+draft.bonus)/Math.max(1,weeks);
     const variablePressure=postMargin!==null&&
      expectedVariableWeek>postMargin;
     const plausiblePressure=postMargin!==null&&plausibleVariableWeek>postMargin;
     const realRisk=wageRoom!==null&&wageRoom<0||
      reserveRoom!==null&&reserveRoom<0||
      postMargin!==null&&postMargin<0||variablePressure;
     affordability.dataset.risk=String(realRisk);
     if(realRisk)affordability.append(el("p","ppw-directory-affordability-warning",
      variablePressure?
       "Working every purchased date would exceed available recurring cashflow on average"+
       (hasVariableDates&&!plausiblePressure?", though ~60% usage fits within recurring margin.":". Reconsider the dates, fees or deal length."):
       "This offer exceeds your weekly wage room or planned cash reserve. "+
       "You can still propose it, or revise the terms below."));
     adviserContents.replaceChildren();
     const messages=company.hasTalentManager?contractStaffNotes({
      weeklyGuarantee:guarantee,weeks,appearanceFee:appearance,dates,
      signingBonus:draft.bonus,cash:company.cash,cashReserve:company.cashReserve,
      weeklyGuarantees:company.weeklyGuarantees,
      wageLimit:company.weeklyWageLimit,recurringMargin:baseline,
      existingRosterExposure:includesRoster?existing:0
     },new Set<StaffRole>(["TALENT_MANAGER"])):[];
     const concerns=messages.filter(x=>x.level==="WATCH").length;
     const toneState:"POSITIVE"|"CAUTION"|"STRAIN"=
      concerns>0||(wageRoom!==null&&wageRoom<0)||(reserveRoom!==null&&reserveRoom<0)||(postMargin!==null&&postMargin<0)?"STRAIN":
      variablePressure?"CAUTION":"POSITIVE";
     adviser.hidden=false;
     adviser.dataset.risk=toneState==="STRAIN"?"watch":"info";
     adviserHeading.textContent=rightHandLabel(rh,
      concerns>0?concerns+" financial trade-off"+(concerns===1?"":"s"):
      toneState==="CAUTION"?"Usage trade-off":"Deal check");
     const leadNote=el("div","ppw-directory-adviser-note");
     leadNote.dataset.level=toneState==="STRAIN"?"WATCH":"INFO";
     leadNote.append(
      el("strong","",rightHandName(rh)+"'s read"),
      el("p","",rightHandContractLead(rh,toneState)+
       (hasVariableDates?" At ~60% usage ("+plausibleDates+" dates) expect "+money(plausibleCost)+
        " vs "+money(projection.plannedFullTermCost)+" if every date is worked.":"")));
     adviserContents.append(leadNote);
     for(const m of messages){
      const item=el("div","ppw-directory-adviser-note");
      item.dataset.level=m.level;
      item.append(el("strong","",m.title),el("p","",m.message));
      adviserContents.append(item);
     }
     const tradeOffActions=el("div","ppw-directory-adviser-actions");
     if(!custom){
      tradeOffActions.append(btn("Revise terms",()=>{
       openAdvancedTerms.add(personId);render();
      }));
     }
     if(fromProposal){
      tradeOffActions.append(btn("Use Talent Manager terms",()=>{
       Object.assign(draft,fromProposal);render();
      }));
     }
     if(port.openStaff&&company.hasTalentManager){
      tradeOffActions.append(btn("Delegation settings",()=>port.openStaff?.()));
     }
     if(tradeOffActions.childElementCount)adviserContents.append(tradeOffActions);
    }else{
     adviser.hidden=true;
    }
   };
   updateQuote();
  const timing=el("div","ppw-directory-advanced-fields");
  if(draft.family!=="ONE_OFF")numbers(timing,"Weeks (1–52)",
   draft.weeks,1,52,n=>{
    draft.weeks=n;draft.dates=Math.min(draft.dates,2*n);
    const dates=timing.querySelector<HTMLInputElement>('[aria-label="Purchased dates"]');
    if(dates)dates.value=String(draft.dates);
    updateQuote();
   });
  if(draft.family==="LIMITED_NON_EXCLUSIVE")
   numbers(timing,"Purchased dates",draft.dates,1,104,
    n=>{draft.dates=Math.min(n,2*draft.weeks);updateQuote();});
  advanced.append(timing);
  if(custom)editor.append(advanced);
  if(draft.family!=="ONE_OFF")numbers(fields,"Weekly guarantee ($)",
   draft.weekly,0,1e9,n=>{draft.weekly=n;updateMinimum();updateQuote();});
  if(draft.family!=="EXCLUSIVE")numbers(fields,"Appearance fee ($)",
   draft.appearance,0,1e9,n=>{draft.appearance=n;updateQuote();});
  numbers(fields,"Signing bonus ($)",draft.bonus,0,1e9,
   n=>{draft.bonus=n;updateQuote();});
  // First the suggested deal, then affordability. Detailed term editing is
  // an explicit choice and never another nested disclosure.
  if(custom)editor.append(fields);
  updateMinimum();
  editor.append(minimumNotice,adviser,quote,affordability);
  if(port.openBusiness)editor.append(btn("Check company finances →",()=>port.openBusiness?.()));
  const submit=btn(sending?"Sending…":recovery?"Reconfirm offer":"Submit offer",()=>void send(personId),sending||recovery?.blocked);
  editor.append(el("small","","Sealed offer · other managers cannot see these terms before settlement."));
  submit.dataset.ppwAction="primary";
  editor.append(submit);editor.inert=sending;
  return editor;
 }
 function render(){
  activateWorkspaceRoot(root,"ppw-directory");
  root.replaceChildren();root.classList.toggle("ppw-roster-v22",filter.view==="ROSTER");root.classList.toggle("ppw-v22-market",filter.view==="MARKET");
  const head=el("header","ppw-directory-header");
  head.append(el("span","ppw-directory-kicker","THE LOCKER ROOM / TALENT"),
   el("h1","",filter.view==="ROSTER"?"My Roster":"Talent Market"),
   el("p","ppw-directory-muted",
    view?"Year "+view.year+" · Week "+view.week+
     (filter.view==="ROSTER"?" · Signed talent only":" · Recruiting across the industry"):
     "Keep an eye on your wrestlers, their contracts and who might be available."));
  if(filter.view==="ROSTER"){
   const compare=btn("Compare",()=>{comparing=!comparing;compared.clear();render();});compare.classList.add("ppw-v22-roster-compare");compare.setAttribute("aria-pressed",String(comparing));head.append(compare);
  }
  if(filter.view==="ROSTER")head.querySelector("p")?.remove();
  else {const hero=el("div","ppw-v22-management-hero");hero.append(el("span","ppw-eyebrow","PPW / SCOUTING NETWORK"),head.querySelector("h1")!,el("p","ppw-muted","Find your next attraction. Build your roster."));head.replaceChildren(hero);const nav=el("nav","ppw-v22-management-links");const desk=btn("Renewals & sealed offers",()=>port.openContracts());desk.setAttribute("aria-label","Contract Desk");nav.append(desk);const rosterLink=el("a","","My roster") as HTMLAnchorElement;rosterLink.href="#/roster";nav.append(rosterLink);head.append(nav);}
  root.append(head);
  if(filter.view==="ROSTER"&&view&&!loading){
   const summary=el("section","ppw-v22-roster-summary");summary.setAttribute("aria-label","Roster availability on this page");
   const available=view.people.filter(ready).length;
   for(const [name,value,kind] of [["Signed talent",view.people.length,""],["Available",available,"ready"],["Need attention",view.people.length-available,"attention"]] as const){const cell=el("div",kind);cell.append(el("strong","",String(value)),el("small","",name));summary.append(cell);}
   summary.title="This loaded page · use search or paging for more talent";
   if(view.hasMore||filter.offset||filter.search||filter.division!=="ALL"||filter.role!=="ALL"||filter.contract!=="ALL")summary.firstElementChild?.querySelector("small")?.replaceChildren("Talent on this page");
   root.append(summary);
  }
  const editing=activeOffer&&view?.people.some(x=>x.personId===activeOffer)&&!loading;
  // Keep the destination heading after a focused Backstage offer finishes loading.
  if(editing){
   if(focus?.personId===activeOffer)head.replaceWith(el("h1","ppw-eyebrow","Talent Market"));
   else head.remove();
  }
  root.classList.toggle("ppw-market-edit",!!editing);
  if(filter.view==="MARKET"&&view?.offerBudget&&!editing&&!loading){
   const budget=view.offerBudget,position=el("section","ppw-recruitment");
   position.append(el("h2","","Recruitment position"),factRows(["Cash in bank",money(budget.cash)],
    [budget.weeklyWageLimit==null?"Weekly guarantees":"Weekly wage room",
     money(budget.weeklyWageLimit==null?budget.weeklyGuarantees:budget.weeklyWageLimit-budget.weeklyGuarantees)],
    ["Signed exposure",money(budget.signedRosterExposure)]));
   root.append(position);
  }
  if(error&&!editing)root.append(el("p","ppw-alert ppw-error",error));
  if(success)root.append(el("p","ppw-alert ppw-success",success));
  const controls=el("section","ppw-directory-filters");
  const searchRow=el("div","ppw-directory-search-row");
  const search=document.createElement("input");
  search.type="search";search.placeholder=filter.view==="ROSTER"?
   "Find a wrestler":"Search wrestlers";
  search.setAttribute("aria-label","Search wrestlers");
  search.value=filter.search??"";search.maxLength=70;
  search.oninput=()=>{filter.search=search.value;};
  search.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();pick({search:search.value});}};
  {const icon=el("span","ppw-v22-search-icon","");icon.setAttribute("aria-hidden","true");searchRow.append(icon);}
  const searchButton=btn("Search",()=>pick({search:search.value}));
  if(filter.view==="ROSTER"){searchButton.classList.add("ppw-v22-search-submit");searchButton.textContent="↵";searchButton.setAttribute("aria-label","Search");}
  searchRow.append(search,searchButton);
  const chips=el("div","ppw-directory-chips");
  chips.setAttribute("role","group");
  chips.setAttribute("aria-label","Quick roster filters · this page");
  const addChip=(name:string,cb:()=>void,selected=false)=>{
   const button=btn(name,cb);
   button.className+=" ppw-directory-quick-chip";
   button.setAttribute("aria-pressed",String(selected));
   if(!["All","Men","Women","Managers","Free agents","Can approach"].includes(name)){button.classList.add("ppw-v22-extra-chip");button.hidden=!quickFiltersOpen;}
   chips.append(button);
  };
  addChip("All",()=>{
   quickChips.clear();pick({division:"ALL",availability:"ALL"});
  },filter.division==="ALL"&&!quickChips.size&&
   (filter.view==="ROSTER"||(filter.availability??"ALL")==="ALL"));
  for(const [division,name] of [["MEN","Men"],["WOMEN","Women"],["MANAGERS","Managers"]] as const)
   addChip(name,()=>pick({division:filter.division===division?"ALL":division}),
    filter.division===division);
  if(filter.view==="MARKET"){
   addChip("Free agents",()=>pick({availability:filter.availability==="FREE_AGENT"?"ALL":"FREE_AGENT"}),
    filter.availability==="FREE_AGENT");
   addChip("Can approach",()=>pick({availability:filter.availability==="APPROACHABLE"?"ALL":"APPROACHABLE"}),filter.availability==="APPROACHABLE");addChip("Non-exclusive",()=>pick({availability:filter.availability==="NON_EXCLUSIVE"?"ALL":"NON_EXCLUSIVE"}),filter.availability==="NON_EXCLUSIVE");
  }
  for(const [key,name] of [
   ["AVAILABLE","Available"],["FACE","Face"],["HEEL","Heel"],
   ["POPULAR","Popular 75+"],["DATES","Has dates"],
   ["CHAMPIONS","Champions"]
  ] as const){
   // Market eligibility is server-authoritative and can include contracted people.
   if(key==="AVAILABLE"&&filter.view==="MARKET")continue;
   addChip(name,()=>{
    if(quickChips.has(key))quickChips.delete(key);
    else{
     quickChips.add(key);
     if(key==="FACE")quickChips.delete("HEEL");
     if(key==="HEEL")quickChips.delete("FACE");
    }
    render();
   },quickChips.has(key));
  }
  if(filter.view==="ROSTER"){
   addChip("Tag Teams",()=>port.openTagTeams("TEAMS"));
   addChip("Trios",()=>port.openTagTeams("TRIOS"));
   addChip("Stables",port.openStables);
  }
  const sortOptions=filter.view==="ROSTER"?[
   ["ROLE","By contracted role"],["NAME","Name"],["POPULARITY","Popularity"],
   ["RECOGNITION","Recognition"],["MOMENTUM","Momentum"],["OVERNESS","Overness"],
   ["DATES_LOW","Dates remaining: lowest"],["DATES_HIGH","Dates remaining: highest"],
   ["EXPIRY","Expires soonest"],["PAY_LOW","Wage: lowest"],
   ["PAY_HIGH","Wage: highest"],["FEE_LOW","Appearance fee: lowest"],
   ["FEE_HIGH","Appearance fee: highest"]
  ] as const:[
   ["OPPORTUNITIES","Best opportunities"],["INTEREST","Interest: strongest"],["NAME","Name"],
   ["POPULARITY","Popularity"],["RECOGNITION","Recognition"],
   ["MOMENTUM","Momentum"],["OVERNESS","Overness"],["VALUE","Value: lowest"]
  ] as const;
  const sortRow=el("div","ppw-directory-sort-row");
  if(filter.view==="ROSTER"){
   const sorting=btn("↗",()=>{
    const sheet=document.createElement("dialog");sheet.className="ppw-v22-sort-sheet";sheet.setAttribute("aria-label","Sort wrestlers");sheet.append(el("h2","","Sort wrestlers"));
    for(const [id,label] of sortOptions){const choice=btn(label,()=>{restoreSortFocus=true;sheet.close();pick({sort:id});});choice.setAttribute("aria-pressed",String(filter.sort===id));sheet.append(choice);}
    sheet.append(btn("Done",()=>sheet.close()));sheet.onclose=()=>{sheet.remove();if(!restoreSortFocus)root.querySelector<HTMLElement>('[aria-label="Sort wrestlers"]')?.focus({preventScroll:true});};document.body.append(sheet);sheet.showModal();
   });sorting.setAttribute("aria-label","Sort wrestlers");sorting.title=sortOptions.find(x=>x[0]===filter.sort)?.[1]??"Name";
   const more=btn("☷",()=>{quickFiltersOpen=!quickFiltersOpen;render();root.querySelector<HTMLButtonElement>(".ppw-v22-filter-toggle")?.focus({preventScroll:true});});more.classList.add("ppw-v22-filter-toggle");more.setAttribute("aria-label","Refine filters");more.setAttribute("aria-expanded",String(quickFiltersOpen));
   sortRow.append(sorting,more);controls.dataset.expanded=String(quickFiltersOpen);
  }else{
   // Division already has direct chips. Retain a single compact sort control
   // and reveal additional filters only when the manager asks for them.
   const sortField=createChoiceDialog("Sort by",filter.sort??"OPPORTUNITIES",sortOptions.map(([value,label])=>({value,label})),
    sort=>{restoreSortFocus=true;pick({sort:sort as DirectoryFilter["sort"]});});
   sortRow.append(sortField);
   const more=btn(quickFiltersOpen?"Less filters":"More filters",()=>{quickFiltersOpen=!quickFiltersOpen;render();root.querySelector<HTMLButtonElement>(".ppw-v22-filter-toggle")?.focus({preventScroll:true});});
   more.classList.add("ppw-v22-filter-toggle");more.setAttribute("aria-label","Refine filters");more.setAttribute("aria-expanded",String(quickFiltersOpen));
   sortRow.append(more);
  }
  controls.append(createTalentFilterFrame(searchRow,sortRow,chips));
  const enabled=filter.view==="ROSTER"?
   Number(filter.role!=="ALL")+Number(filter.contract!=="ALL"):
   Number(filter.availability!=="ALL")+Number(filter.interest!=="ALL");
  const attributeCount=[
   filter.minPopularity,filter.minOverness,filter.minRecognition,filter.minMomentum,
   filter.minInRing,filter.minCraft,filter.minPresentation
  ].filter(x=>typeof x==="number"&&x>0).length;
  const refinements=document.createElement("details");
  refinements.className="ppw-directory-refinements";
  // A quick Free Agents tap must not expand the advanced filter form.
  // The summary still displays the active count until the player opens it.
  refinements.open=filtersExpanded;
  refinements.hidden=!quickFiltersOpen&&!filtersExpanded&&
   (filter.view==="ROSTER"||(!attributeCount&&!enabled));
  const refineSummary=el("summary","",
   "Refine talent"+(enabled+attributeCount?
    " · "+(enabled+attributeCount)+" active":""));
  // Native details.toggle can arrive after an RPC rerender on mobile.
  refineSummary.onclick=()=>{filtersExpanded=!refinements.open;};
  refinements.ontoggle=()=>{
   if(refinements.isConnected)filtersExpanded=refinements.open;
  };
  refinements.append(refineSummary);
  const fields=el("div","ppw-directory-refine-fields");
  if(filter.view==="ROSTER"){
   fields.append(selection("Contracted role",[
    ["ALL","All roles"],...CONTRACT_ROLE_OPTIONS,
   ] as const,contractRole(filter.role)??"ALL",role=>pick({role})));
   fields.append(selection("Contract",[
    ["ALL","All deals"],["EXCLUSIVE","Exclusive"],
    ["LIMITED_NON_EXCLUSIVE","Non-exclusive"]
   ] as const,filter.contract??"ALL",contract=>pick({contract})));
  }else{
   fields.append(selection("Contract availability",[
    ["ALL","All wrestlers"],["APPROACHABLE","Can approach"],
    ["FREE_AGENT","Free agents"],["NON_EXCLUSIVE","Non-exclusive"]
   ] as const,filter.availability??"ALL",availability=>pick({availability})));
   fields.append(selection("Recruitment interest",[
    ["ALL","Any interest"],["OPEN_PLUS","Open to talks+"],
    ["INTERESTED_PLUS","Interested+"]
   ] as const,filter.interest??"ALL",interest=>pick({interest})));
   fields.append(el("p","ppw-directory-hint",
    "Interest is a scouting estimate, not a guarantee of acceptance."));
  }
  refinements.append(fields);
  const advanced=document.createElement("details");
  advanced.className="ppw-directory-advanced";
  advanced.open=attributesExpanded||attributeCount>0;
  const attributeSummary=el("summary","","Advanced attributes");
  attributeSummary.onclick=()=>{attributesExpanded=!advanced.open;};
  advanced.ontoggle=()=>{if(advanced.isConnected)attributesExpanded=advanced.open;};
  advanced.append(attributeSummary);
  const thresholds=el("div","ppw-directory-thresholds");
  for(const [key,label] of [
   ["minPopularity","Min popularity"],["minOverness","Min overness"],
   ["minRecognition","Min recognition"],
   ["minMomentum","Min momentum"],["minInRing","Min in-ring"],
   ["minCraft","Min match craft"],["minPresentation","Min presentation"]
  ] as const)numbers(thresholds,label,filter[key]??0,0,100,n=>{
   filter[key]=n===0?undefined:n;
  });
  advanced.append(thresholds,btn("Apply attributes",()=>{
   filtersExpanded=true;attributesExpanded=true;pick({});
  }));
  refinements.append(advanced);
  const clear=btn("Clear filters",()=>{
   filter={...filter,search:"",division:"ALL",role:"ALL",contract:"ALL",
    availability:"ALL",interest:"ALL",sort:filter.view==="ROSTER"?"NAME":"OPPORTUNITIES",
    minPopularity:undefined,minOverness:undefined,
    minRecognition:undefined,minMomentum:undefined,
    minInRing:undefined,minCraft:undefined,minPresentation:undefined,offset:0};
   quickChips.clear();manualLens=false;cardLens="AUDIENCE";
   filtersExpanded=false;attributesExpanded=false;void load();
  });
  clear.className+=" ppw-directory-clear";
  refinements.append(clear);
  controls.append(refinements);root.append(controls);
  // Never present stale roster results as actionable while a new filter loads.
  // Otherwise a tapped dossier can disappear when the pending response rerenders.
  if(loading){
   root.append(el("p","ppw-directory-loading","Updating directory…"));
   return;
  }
  if(!view){
   root.append(btn("Retry",()=>void load()));
   return;
  }
  if(filter.view==="ROSTER"){
   const lenses=el("nav","ppw-pulse-roster-lenses");
   lenses.setAttribute("aria-label","Roster card details");
   for(const [key,label] of [["AUDIENCE","Audience"],["ABILITY","Ability"],["CONTRACTS","Contracts"]] as const){
    const b=btn(label,()=>{cardLens=key;manualLens=true;render();
     root.querySelector<HTMLElement>('.ppw-pulse-roster-lenses [aria-pressed="true"]')?.focus({preventScroll:true});});
    b.setAttribute("aria-pressed",String(cardLens===key));lenses.append(b);
   }
   root.append(lenses);
  }
  const listing=el("section","ppw-directory-list");
  listing.setAttribute("aria-label",filter.view==="ROSTER"?"My wrestlers":"Talent marketplace");
  const heading=el("div","ppw-directory-listheading");
  const activeSortLabel=sortOptions.find(x=>x[0]===filter.sort)?.[1];
  heading.append(el("h2","",filter.view==="ROSTER"?"Your roster":"Available profiles"),
   el("span","ppw-directory-muted",
    (filter.view==="ROSTER"&&activeSortLabel&&filter.sort!=="NAME"?activeSortLabel+" · ":"")+
    "Page "+(Math.floor((filter.offset??0)/(filter.limit??25))+1)));
  listing.append(heading);
  // Quick chips never imply that only the first 25 wrestlers exist.
  // Each result remains a full server-backed page; pagination is unchanged.
  const people=view.people.filter(p=>
    (!quickChips.has("FACE")||p.alignment==="FACE")&&
    (!quickChips.has("HEEL")||p.alignment==="HEEL")&&
    (!quickChips.has("POPULAR")||typeof p.popularity==="number"&&p.popularity>=75)&&
    (!quickChips.has("CHAMPIONS")||Boolean(p.championships?.length))&&
    (!quickChips.has("DATES")||(p.remainingDates===null||p.remainingDates>0))&&
    (!quickChips.has("AVAILABLE")||
     p.medicalWeeksRemaining==null&&!(p.startsInWeeks&&p.startsInWeeks>0)&&
     (p.remainingDates===null||p.remainingDates>0)));
  if(quickChips.size){
   heading.append(el("small","ppw-directory-muted",
    people.length+" of "+view.people.length+" · this page"));
  }
  if(filter.view==="MARKET"&&!quickChips.size)heading.append(el("small","",people.length+" shown"));
  for(const p of people){
   if(editing&&p.personId!==activeOffer)continue;
   const label=p.medicalWeeksRemaining!=null?
     "INJURED · "+p.medicalWeeksRemaining+" WEEK"+
     (p.medicalWeeksRemaining===1?"":"S")+" TO CLEARANCE":
     p.affiliatedViaParent?"PARENT-COMPANY ROSTER · "+
     (p.contractOwnerName??"PARENT PROMOTION"):
    p.pendingOffer?"OFFER PENDING":
    p.availability==="EXCLUSIVE_ELSEWHERE"?"EXCLUSIVE ELSEWHERE":
    p.availability==="SIGNED_FUTURE_YOURS"?
      "STARTS IN "+p.startsInWeeks+" WEEKS":
    p.availability==="YOUR_ROSTER"?(p.remainingDates===null?"UNLIMITED DATES":
      p.remainingDates+" DATE"+(p.remainingDates===1?"":"S")+" LEFT"):
    p.availability==="FUTURE_EXCLUSIVE_ELSEWHERE"?"EXCLUSIVE STARTS SOON":
    p.availability==="CONTRACTED_SOON"?"CONTRACTED SOON":
    p.availability==="FREE_AGENT"?"FREE AGENT":"NON-EXCLUSIVE";
   if(filter.view==="ROSTER"){
    const card=createWrestlerCard({...p,status:label},{
     context:"ROSTER",label,hideOverness:true,hideStatus:p.availability==="YOUR_ROSTER"&&p.medicalWeeksRemaining==null&&!p.affiliatedViaParent&&!p.pendingOffer&&!(p.startsInWeeks&&p.startsInWeeks>0),onSelect:()=>{if(!comparing){port.openWrestler(p.personId,"ROSTER");return;}if(compared.has(p.personId))compared.delete(p.personId);else if(compared.size<2)compared.add(p.personId);render();}
    });
    const role=contractRole(p.roleExpectation)??"UNASSIGNED";
    card.classList.add("ppw-v22-roster-card");
    if(comparing)card.setAttribute("aria-pressed",String(compared.has(p.personId)));
    const division=p.managerOnly?"Wrestling manager":p.managerSkill!=null?"Wrestler and manager":p.division==="WOMEN"?"Women":p.division==="MEN"?"Men":"Roster";
    const contractText=p.roleExpectation?" · Contract: "+contractRoleLabel(p.roleExpectation):"";
    const meta=el("span","ppw-v22-roster-role",division+contractText);
    card.querySelector(".ppw-wrestler-name")?.after(meta);
    const top=card.querySelector(".ppw-v22-wrestler-main");
    const state=el("span","ppw-v22-roster-status",comparing?(compared.has(p.personId)?"✓ Selected":"Select"):ready(p)?"● Ready":p.medicalWeeksRemaining!=null?"Injured":p.startsInWeeks?"Starts soon":"No dates");
    state.dataset.ready=String(ready(p));top?.append(state);
    const details=el("span","ppw-pulse-talent-detail");
    const value=(label:string,n:number|null|undefined,display?:string,meter=false,sortActive=false)=>{
     const cell=el("span","ppw-pulse-talent-stat");
     cell.append(el("small","",label),el("strong","",display??(n==null?"—":String(Math.round(n)))));
     if(sortActive)cell.dataset.sortMetric="true";
     if(label==="Momentum"&&n!=null){cell.dataset.form=n>=70?"strong":n<45?"cool":"steady";cell.title="Current form level, not a weekly change";}
     if(meter&&n!=null&&Number.isFinite(n)){
      const track=el("span","ppw-pulse-talent-track"),fill=el("span","ppw-pulse-talent-fill");
      fill.style.width=Math.max(0,Math.min(100,n))+"%";track.append(fill);cell.append(track);
     }
     details.append(cell);
    };
    const activeSort=filter.sort??"NAME";
    const feeDisplay=p.appearanceFee==null?"—":money(p.appearanceFee);
    const wageDisplay=p.weeklyGuarantee==null?"—":money(p.weeklyGuarantee);
    const datesDisplay=p.remainingDates===null?"Unlimited":String(p.remainingDates);
    const weeksDisplay=p.weeksRemaining==null?"—":String(p.weeksRemaining);
    const expiresDisplay=p.expiresWeekIndex==null?"—":"Y"+(Math.floor(p.expiresWeekIndex/52)+1)+" W"+(p.expiresWeekIndex%52+1);
    const momentumDisplay=p.momentum==null?undefined:(p.momentum>=70?"▲ ":p.momentum<45?"▼ ":"")+Math.round(p.momentum);
    const appendSortMetric=()=>{
     if(activeSort==="FEE_LOW"||activeSort==="FEE_HIGH")value("Fee / appearance",p.appearanceFee,feeDisplay,false,true);
     else if(activeSort==="PAY_LOW"||activeSort==="PAY_HIGH")value("Wage / wk",p.weeklyGuarantee,wageDisplay,false,true);
     else if(activeSort==="EXPIRY")value("Expires",p.expiresWeekIndex,expiresDisplay,false,true);
     else if(activeSort==="DATES_LOW"||activeSort==="DATES_HIGH")value("Dates left",p.remainingDates,datesDisplay,false,true);
     else if(activeSort==="RECOGNITION")value("Recognition",p.recognition,undefined,true,true);
     else if(activeSort==="POPULARITY")value("Popularity",p.popularity,undefined,true,true);
     else if(activeSort==="MOMENTUM")value("Momentum",p.momentum,momentumDisplay,true,true);
     else if(activeSort==="OVERNESS")value("Overness",p.overness,undefined,true,true);
    };
    if(cardLens==="AUDIENCE"){
     if(activeSort==="RECOGNITION"){
      value("Recognition",p.recognition,undefined,true,true);
      value("Overness",p.overness,undefined,true);
      value("Popularity",p.popularity,undefined,true);
      value("Momentum",p.momentum,momentumDisplay,true);
     }else{
      value("Overness",p.overness,undefined,true,activeSort==="OVERNESS");
      value("Popularity",p.popularity,undefined,true,activeSort==="POPULARITY");
      value("Momentum",p.momentum,momentumDisplay,true,activeSort==="MOMENTUM");
      if(activeSort==="FEE_LOW"||activeSort==="FEE_HIGH"||activeSort==="PAY_LOW"||activeSort==="PAY_HIGH"||activeSort==="EXPIRY")
       appendSortMetric();
      else value("Dates left",p.remainingDates,datesDisplay,false,activeSort==="DATES_LOW"||activeSort==="DATES_HIGH");
     }
    }else if(cardLens==="ABILITY"){
     if(p.managerOnly)value("Managing",p.managerSkill,undefined,true);
     else{value("In-ring",p.inRingQuality,undefined,true);value("Match craft",p.matchCraft,undefined,true);}
     value("Presentation",p.presentation,undefined,true);
     if(activeSort!=="NAME"&&activeSort!=="ROLE")appendSortMetric();
    }else{
     value("Weeks left",p.weeksRemaining,weeksDisplay,false,activeSort==="EXPIRY");
     value("Dates left",p.remainingDates,datesDisplay,false,activeSort==="DATES_LOW"||activeSort==="DATES_HIGH");
     if(activeSort==="FEE_LOW"||activeSort==="FEE_HIGH")
      value("Fee / appearance",p.appearanceFee,feeDisplay,false,true);
     else if(activeSort==="EXPIRY")
      value("Expires",p.expiresWeekIndex,expiresDisplay,false,true);
     else
      value("Wage / wk",p.weeklyGuarantee,wageDisplay,false,activeSort==="PAY_LOW"||activeSort==="PAY_HIGH");
     if(activeSort==="POPULARITY"||activeSort==="RECOGNITION"||activeSort==="MOMENTUM"||activeSort==="OVERNESS")
      appendSortMetric();
    }
    card.dataset.detailLens=cardLens;card.append(details);
    if(filter.sort==="ROLE"){
     let group=listing.querySelector<HTMLDetailsElement>(
      '.ppw-directory-role-group[data-role="'+role+'"]');
     if(!group){
      group=document.createElement("details");
      group.className="ppw-directory-role-group";group.dataset.role=role;
      group.open=true;
      group.append(el("summary","ppw-directory-role-heading",
       role==="UNASSIGNED"?"Other wrestlers":"Contract: "+contractRoleLabel(role)));
      listing.append(group);
     }
     group.append(card);
    }else listing.append(card);
    continue;
   }
   const card=document.createElement("details");card.className="ppw-directory-card";
   const title=document.createElement("summary");
   title.append(createWrestlerCard({...p,status:label},{
    context:filter.view,label}));
   const terms=el("div","ppw-market-summary");
   terms.append(el("span","ppw-directory-interest","Interest · "+p.interest.replaceAll("_"," ").toLowerCase()));
   const marketSort=filter.sort??"OPPORTUNITIES";
   const marketMetric=marketSort==="VALUE"?"Value · "+(p.estimatedWeeklyValue==null?"—":money(p.estimatedWeeklyValue)+"/wk"):
    marketSort==="RECOGNITION"?"Recognition · "+(p.recognition==null?"—":Math.round(p.recognition)):
    marketSort==="POPULARITY"?"Popularity · "+(p.popularity==null?"—":Math.round(p.popularity)):
    marketSort==="MOMENTUM"?"Momentum · "+(p.momentum==null?"—":Math.round(p.momentum)):
    marketSort==="OVERNESS"?"Overness · "+(p.overness==null?"—":Math.round(p.overness)):null;
   if(marketMetric)terms.append(el("span","ppw-directory-sort-metric",marketMetric));
   title.append(terms);
   card.append(title);
   const detail=el("div","ppw-directory-detail");
    detail.append(el("p","ppw-directory-interest",
     "Recruitment interest · "+p.interest.replaceAll("_"," ").toLowerCase()+
     ". Indicative only: agreed terms and acceptance are still uncertain."));

    detail.append(el("p","ppw-directory-muted",p.availability==="EXCLUSIVE_ELSEWHERE"?
     p.exclusiveApproachWeek!=null?"This deal is nearing expiry. An exclusive offer can start after the current term.":
      p.interest==="UNAVAILABLE"?"Exclusive contract held elsewhere. Recruitment is currently blocked.":
      "The current exclusive deal ends before a new offer can start.":
     p.availability==="FUTURE_EXCLUSIVE_ELSEWHERE"?
      "Another promotion's exclusive agreement begins in "+
       Math.max(0,(p.nextFutureStart??view.currentWeekIndex)-view.currentWeekIndex)+
       " weeks. Offers extending into it will be refused.":
     p.availability==="CONTRACTED_SOON"?
      "A signed commitment begins in "+
       Math.max(0,(p.nextFutureStart??view.currentWeekIndex)-view.currentWeekIndex)+
       " weeks. Longer offers may conflict with it.":
     p.availability==="FREE_AGENT"?
      "No current or future signed contract. You can submit terms for consideration.":
      "Works elsewhere on non-exclusive terms. Acceptance depends on scheduling, fit and your offer."));
    if(p.careerStage==="PROSPECT"){
     const scout=developmentRead({ring:p.inRingQuality,craft:p.matchCraft,presentation:p.presentation,
      aptitude:p.developmentAptitude??null,popularity:p.popularity,recognition:p.recognition});
     const assessment=el("div","ppw-directory-prospect");
     assessment.append(el("strong","","Development outlook"));
     for(const fact of [scout.strength,scout.risk,scout.firstOpportunity]){
      if(fact)assessment.append(el("p","ppw-directory-muted",fact));
     }
     detail.append(assessment);
    }
    if(p.managerSkill!=null)detail.append(el("p","ppw-directory-muted",
     (p.managerOnly?"Wrestling manager":"Wrestler and manager")+" · Managing "+p.managerSkill+"/100"));
    const actions=el("div","ppw-market-actions");
    const dossier=btn("Dossier",()=>port.openWrestler(p.personId,filter.view));
    dossier.setAttribute("aria-label",p.managerOnly?"Manager dossier →":"Full wrestler profile →");
    actions.append(dossier);
    if(p.pendingOffer)detail.append(el("p","ppw-directory-muted","Your offer is awaiting a response."));
    if(editing||(!p.pendingOffer&&p.interest!=="UNAVAILABLE"&&view.canEdit)){
     const offer=btn(editing?"Close proposal":"Make offer",()=>{
      if(editing){closeOffer();return;}
      returnY=window.scrollY;activeOffer=p.personId;error="";success="";render();
      window.scrollTo(0,0);
      root.querySelector<HTMLElement>(".ppw-directory-offer h3")?.focus({preventScroll:true});
     },sending);
     offer.setAttribute("aria-label",editing?"Close proposal":"Make contract offer");
     offer.dataset.offer=p.personId;
     if(!editing)offer.dataset.ppwAction="primary";
     actions.append(offer);
    }
    actions.onclick=e=>e.preventDefault();
    if(p.estimatedWeeklyValue!=null)terms.append(el("small","ppw-market-value","Value "+money(p.estimatedWeeklyValue)+"/wk"));
    title.append(actions);
    if(editing){
     title.onclick=e=>e.preventDefault();
     detail.replaceChildren(offerEditor(p.personId));
     detail.querySelector("h3")!.tabIndex=-1;
    }
    if(!editing&&!view.canEdit)detail.append(el("p","ppw-directory-muted",
     "The weekly deadline has passed. You can review talent, but offers are closed."));
   card.append(detail);
   if(activeOffer===p.personId)card.open=true;
   listing.append(card);
  }
  if(!people.length)listing.append(el("p","ppw-directory-empty",
   view.people.length&&quickChips.size?
    "No wrestlers on this page match. Clear a quick filter or turn the page.":
    "No talent matches. Try a different search or filter."));
  const pager=el("div","ppw-directory-pager");
  pager.append(btn("← Previous",()=>{filter.offset=Math.max(0,(filter.offset??0)-
   (filter.limit??25));void load();},loading||(filter.offset??0)===0),
   btn("Next →",()=>{filter.offset=(filter.offset??0)+(filter.limit??25);
    void load();},loading||!view.hasMore));
  listing.append(pager);
  if(people.length>=5)listing.append(backToTop(head.querySelector<HTMLElement>("h1")??head));
  root.append(listing);
  if(filter.view==="ROSTER"&&comparing){
   const tray=el("section","ppw-v22-compare-tray");tray.setAttribute("aria-label","Selected wrestlers");const chosen=view.people.filter(p=>compared.has(p.personId));
   tray.append(el("p","",chosen.length?chosen.map(p=>p.ringName||p.name).join(" · "):"Choose two wrestlers to compare"));
   tray.append(btn("Compare selected wrestlers",()=>{
    const dialog=document.createElement("dialog");dialog.className="ppw-v22-compare-dialog";dialog.setAttribute("aria-label","Compare wrestlers");
    dialog.append(el("h2","","Wrestler comparison"));
    const table=el("table","");const head=el("tr","");head.append(el("th","","Attribute"),...chosen.map(p=>el("th","",p.ringName||p.name)));table.append(head);
    for(const [label,key] of [["Overness","overness"],["Popularity","popularity"],["Recognition","recognition"],["Momentum","momentum"],["In-ring","inRingQuality"],["Match craft","matchCraft"],["Presentation","presentation"],["Dates left","remainingDates"]] as const){const row=el("tr","");row.append(el("th","",label),...chosen.map(p=>el("td","",p[key]==null?(key==="remainingDates"?"Unlimited":"—"):String(Math.round(p[key]!)))));table.append(row);}
    dialog.append(table,btn("Close",()=>dialog.close()));dialog.onclose=()=>{dialog.remove();tray.querySelector("button")?.focus();};document.body.append(dialog);dialog.showModal();
   },chosen.length!==2));root.append(tray);
  }
 }
 void load();
 return {refresh:load};
}
