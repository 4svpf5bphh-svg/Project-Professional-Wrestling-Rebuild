import {motionOpportunity,type MotionScope} from "./motion-announcements.js";
import {promotionBrand} from "./broadcast-identity.js";
import {createPromotionLogo} from "./promotion-logo.js";
import {contractRoleLabel,contractRoleOptions} from "../domain/contract-roles.js";
import {activeRightHandCharacter,appendRightHand,rightHandContractLead,rightHandLabel} from "./right-hand.js";
import {legacyArtwork} from "./legacy-artwork.js";
import {arenaPulseIcon} from "./arena-pulse-icons.js";
import {type RenewalDelegation,type RenewalStrategy} from "../domain/delegated-renewal.js";
/** Mobile contract workspace adapted from original PPW's expiring/offers desk.
 * All balances are server receipts, never optimistic booking rights.
 */
import type {readContractDesk} from "../db/contract-desk-workspace.js";
import {minimumExclusiveWeeklyGuarantee,type OfferTerms}
 from "../domain/contract-economics.js";
import {createWrestlerPortrait} from "./wrestler-portrait.js";
import {forecastContractCost} from "../domain/contract-cost-forecast.js";
import {remainingRosterExposure} from "../domain/remaining-contract-exposure.js";
import {contractStaffNotes} from "../domain/staff-context-advice.js";
import {recommendTalentOffer} from "../domain/talent-offer-advice.js";
import {contractDecisionVoice} from "../domain/wrestler-editorial-voice.js";
import {contractTalkOpening,contractTalkReply,contractTalkTermsReply,wantLabel}
 from "../domain/contract-talk.js";
import {CONTRACT_TERM_PRESETS,applyContractTermPreset,selectedContractTermPreset}
 from "../domain/contract-term-presets.js";
/** MPR11.8: a started, renewable contract ending in five to eight weeks. */
const upcomingExpiry=(c:{startWeekIndex:number;weeksRemaining:number;renewalArranged?:boolean;letExpire?:boolean;renewalEligible:boolean},current:number)=>
 c.startWeekIndex<=current&&c.weeksRemaining>4&&c.weeksRemaining<=8&&!c.renewalArranged&&!c.letExpire&&c.renewalEligible;

export type ContractDeskView=Awaited<ReturnType<typeof readContractDesk>>;
type Mutation={requestId:string;expectedRevision:number};
export interface ContractDeskPort{
 load():Promise<ContractDeskView>;
 motionScope?:MotionScope&{promotionName?:string};
 requestDates(input:Mutation&{contractId:string;additionalDates:number;additionalPayment:number}):Promise<unknown>;
 cancelDates(input:Mutation&{dateRequestId:string}):Promise<unknown>;
 renewal(input:Mutation&{contractId:string;delegation?:RenewalDelegation}):Promise<unknown>;
 negotiatedRenewal(input:Mutation&{personId:string;sourceContractId:string;terms:OfferTerms}):Promise<unknown>;
 reviseFinalOffer?(input:Mutation&{personId:string;finalOfferId:string;terms:OfferTerms}):Promise<unknown>;
 setExpiryInstruction(input:Mutation&{contractId:string;letExpire:boolean}):Promise<unknown>;
 withdrawRenewal(input:Mutation&{proposalId:string}):Promise<unknown>;
 withdrawOffer(input:Mutation&{offerId:string}):Promise<unknown>;
 openWrestler?(personId:string):void;
}
const el=(tag:string,cls="",text="")=>{
 const x=document.createElement(tag);x.className=cls;x.textContent=text;return x;};
const money=(n:number)=>"$"+Math.round(n).toLocaleString("en-GB");
const title=(s:string)=>s.replaceAll("_"," ").toLowerCase().replace(/(^|\s)\S/g,v=>v.toUpperCase());
function packageCost(terms:{termWeeks:number;dateEntitlement:number;family:string;
 weeklyGuarantee:number;appearanceFee:number;signingBonus:number}){
 return forecastContractCost({weeks:terms.termWeeks,
  dates:terms.family==="EXCLUSIVE"?0:terms.dateEntitlement,
  weeklyGuarantee:terms.weeklyGuarantee,appearanceFee:terms.appearanceFee,
  signingBonus:terms.signingBonus});
}
function packageQuote(target:HTMLElement,terms:{termWeeks:number;dateEntitlement:number;family:string;
 weeklyGuarantee:number;appearanceFee:number;signingBonus:number}){
 target.replaceChildren();
 try{
  const cost=packageCost(terms);
  target.append(el("small","ppw-contract-quote-eyebrow","POTENTIAL FULL-TERM COST · ALL DATES USED"),
   el("strong","ppw-contract-quote-total",money(cost.plannedFullTermCost)),
   el("small","ppw-contract-quote-guaranteed",
    "Guaranteed wages + bonus: "+money(cost.guaranteedWages+cost.oneTimeBonus)));
  const parts=el("div","ppw-contract-quote-breakdown");
  const exampleDates=Math.round(cost.dates*.6);
  const exampleCost=cost.guaranteedWages+cost.oneTimeBonus+exampleDates*terms.appearanceFee;
  for(const [name,value] of [
   ["Guaranteed wages",cost.guaranteedWages],
   ...(cost.dates>0?[
    ["Fee per worked date",terms.appearanceFee],
    ["Appearance fees · "+cost.dates+" dates",cost.plannedAppearanceFees],
    ["Example term cost · "+exampleDates+" of "+cost.dates+" dates",exampleCost]
   ] as const:[]),
   ["Signing bonus",cost.oneTimeBonus],
   ["Average if all dates used",cost.averageWeeklyCost]
  ] as const){
   const row=el("div","ppw-contract-quote-row");
   row.append(el("span","",name),el("strong","",money(value)+
    (name.startsWith("Average")?"/week":"")));
   parts.append(row);
  }
  target.append(parts,el("small","ppw-contract-quote-context",
   "Appearance fees depend on dates actually worked. The example assumes about 60% usage."));
 }catch{target.append(el("small","ppw-contract-quote-context",
  "Enter valid term, dates and payment amounts to calculate the package."));}
}

/** What the wrestler says across the table. */
function talkBubble(name:string,lines:readonly string[]){
 const bubble=el("blockquote","ppw-contract-talk-bubble");
 bubble.append(el("cite","",name));
 for(const line of lines)bubble.append(el("p","",line));
 return bubble;
}
const btn=(value:string,click:()=>void,disabled=false)=>{
 const x=el("button","ppw-contract-button",value) as HTMLButtonElement;
 x.type="button";x.disabled=disabled;x.onclick=click;return x;};
export function mountContractDesk(root:HTMLElement,port:ContractDeskPort,onBack?:()=>void,
 initialFocus:"ATTENTION"|"EXPIRING"|"PENDING"="ATTENTION",
 focusedPersonId?:string,focusedContractId?:string){
 let view:ContractDeskView|null=null,working=false,error="",notice="";
 let filter:"ALL"|"ATTENTION"|"NO_DATES"|"EXPIRING"=
  initialFocus==="EXPIRING"?"EXPIRING":"ATTENTION";
 let deskTab:"ATTENTION"|"ROSTER"|"OFFERS"=
  initialFocus==="PENDING"?"OFFERS":"ATTENTION";
 let search="",focusApplied=false;
 let amounts=new Map<string,{dates:number;payment:number}>();
 const expandedRenewals=new Set<string>();
 // Keep the selected family, money and duration when the card redraws.
 const renewalDrafts=new Map<string,OfferTerms>();
 const finalDrafts=new Map<string,OfferTerms>();
 const renewalPlans=new Map<string,RenewalDelegation>();
 const strategyNames:Record<RenewalStrategy,string>={EXISTING_TERMS:"Existing terms",
  PRIORITY_RETENTION:"Priority retention",BALANCED:"Balanced negotiation",REDUCE_COSTS:"Reduce costs"};
 // Native <details> state must survive negotiation, save and World revision
 // refresh, otherwise the manager is thrown back to the roster each time.
 const openContracts=new Set<string>();
 let pending=new Map<string,string>();
 const editable=()=>view?.canEdit===true&&!working;
 const request=(key:string)=>{let id=pending.get(key);if(!id){id=crypto.randomUUID();pending.set(key,id);}return id;};
 const clear=(key:string)=>{pending.delete(key);};
 const entryName=(contractId:string)=>view?.roster.find(c=>c.contractId===contractId)?.name??"Contract";
 async function action(key:string,doIt:(m:Mutation)=>Promise<unknown>,ok:string){
  if(!view||!editable())return;
  const input={requestId:request(key),expectedRevision:view.worldRevision};
  working=true;error="";notice="";render();
  try{
   const result=await doIt(input);
   if(result&&typeof result==="object"&&"status" in result&&
    (result as {status:unknown}).status==="STALE")
    throw new Error("The deadline or contract terms have changed. Review the latest details before trying again.");
   view=await port.load();notice=ok;clear(key);
   if(key.startsWith("expiry:")){
    const selected=view.roster.find(c=>c.contractId===key.slice("expiry:".length));
    if(selected&&!selected.needsAttention&&filter==="ATTENTION"){
     deskTab="ROSTER";filter="ALL";search=selected.name;
    }
   }
   if(key.startsWith("negotiated:")){
    const contractId=key.slice("negotiated:".length);
    const selected=view.roster.find(c=>c.contractId===contractId);
    openContracts.add(contractId);
    expandedRenewals.delete(contractId);
    deskTab="ROSTER";filter="ALL";search=selected?.name??search;
   }
  }catch(e){error=e instanceof Error?e.message:"Contract action could not be completed";}
  finally{working=false;render();}
 }
 function render(){
  root.replaceChildren();root.classList.add("ppw-editor","ppw-contract-desk");
  const header=el("header","ppw-contract-header");
  if(onBack){
   const back=btn("← Back",onBack,working);
   back.classList.add("ppw-contract-back");
   header.append(back);
  }
  const hero=el("div","ppw-v22-management-hero ppw-legacy-art-surface");hero.append(legacyArtwork("contract-desk"),el("span","ppw-eyebrow","PPW / TALENT RELATIONS"),el("h1","","Contract Desk"),el("p","ppw-muted","Know your commitments. Keep your locker room secure."));header.append(hero);
  const links=el("nav","ppw-v22-management-links");for(const [href,label] of [["#/market","Talent Market"],["#/roster","My roster"]]){const link=el("a","",label) as HTMLAnchorElement;link.href=href!;links.append(link);}header.append(links);
  root.append(header);
  if(initialFocus==="PENDING")
   root.append(el("p","ppw-contract-context",
    "Your outstanding offers, renewals and date requests are listed first."));
  else if(initialFocus==="EXPIRING")
   root.append(el("p","ppw-contract-context",
    "Contracts closest to expiry are shown below. Review the terms before your next show."));
  if(error)root.append(el("p","ppw-alert ppw-error",error));
  if(notice)root.append(el("p","ppw-alert ppw-success",notice));
  if(!view){root.append(btn(working?"Loading…":"Retry",()=>void load(),working));return;}
  const advice=view.rightHand;
  if(!working&&advice)appendRightHand(root,{...advice,
   items:advice.items.filter(item=>!view?.roster.some(c=>c.contractId===item.id&&c.letExpire)),
  },"Renewal advice",item=>{
   const entry=view?.roster.find(c=>c.contractId===item.id);
   if(!entry)return;
   deskTab="ROSTER";filter="ALL";search=entry.name;openContracts.add(entry.contractId);render();
   const target=Array.from(root.querySelectorAll<HTMLElement>("[data-contract-id]"))
    .find(card=>card.dataset.contractId===item.id);
   target?.querySelector("summary")?.focus();
   target?.scrollIntoView({block:"start"});
  },"Open this contract");
  for(const entry of view.roster.filter(c=>c.rightToRespond)){
   const callout=el("section","ppw-contract-approach");
   callout.setAttribute("aria-label","Sealed contract approach");
   const heading=el("h2","",entry.name);heading.prepend(arenaPulseIcon("briefcase"));
   const current=view.currentWeekIndex;
   const week=(index:number)=>"Y"+(Math.floor(index/52)+1)+" W"+(index%52+1);
   const dates=el("dl");
   for(const [label,value] of [["Reply by World Lock",week(current)],["Current deal ends",week(entry.expiresWeekIndex)]]){
    const fact=el("div");fact.append(el("dt","",label),el("dd","",value));dates.append(fact);
   }
   const sent=entry.pendingRenewalOffer||entry.pendingRenewal||entry.delegatedRenewalQueued;
   const action=btn(sent?"Review your response":"Review renewal terms",()=>{
    deskTab="ROSTER";filter="ALL";search=entry.name;openContracts.add(entry.contractId);render();
    const target=Array.from(root.querySelectorAll<HTMLElement>("[data-contract-id]"))
     .find(card=>card.dataset.contractId===entry.contractId);
    target?.querySelector("summary")?.focus();
    target?.scrollIntoView({block:"start"});
   });
   action.dataset.ppwAction="primary";
   callout.append(el("span","ppw-eyebrow","Sealed outside approach"),heading,dates,
    el("p","",sent?"Your response is queued.":"Your wrestler’s agent is considering another offer."),action);
   root.append(callout);
  }
  const sums=el("div","ppw-contract-summary");
  for(const [metric,value] of [
   ["SIGNED",view.summary.signed],
   ["NEED ATTENTION",view.summary.expiringSoon+view.summary.noDates],
   ["PENDING",view.summary.pendingNegotiations+view.summary.pendingRenewals+
    view.summary.pendingOffers]
  ] as const){
   const panel=el("div","ppw-contract-metric");
   panel.append(el("span","",metric),el("strong","",String(value)));sums.append(panel);
  }
  const payroll=el("section","ppw-pulse-payroll");
  payroll.append(el("span","ppw-eyebrow","WEEKLY GUARANTEED PAYROLL"),el("strong","",money(view.summary.weeklyGuarantees)),sums);
  root.append(payroll);
  // MPR11.8: give renewal warning well before the four-week alarm, so a
  // founding roster that all ends together is visible weeks in advance.
  const upcoming=view.roster.filter(c=>upcomingExpiry(c,view!.currentWeekIndex));
  if(upcoming.length){
   const soonest=Math.min(...upcoming.map(c=>c.expiresWeekIndex));
   const ahead=el("section","ppw-contract-upcoming");
   ahead.setAttribute("aria-label","Contracts ending within eight weeks");
   ahead.append(el("strong","",upcoming.length+(upcoming.length===1?" contract ends":" contracts end")+" within 8 weeks"),
    el("p","","The first ends Y"+(Math.floor(soonest/52)+1)+" W"+(soonest%52+1)+". Renewing early keeps them off the open market."),
    btn("Review expiring contracts",()=>{deskTab="ATTENTION";filter="EXPIRING";search="";render();}));
   root.append(ahead);
  }
  const tabs=el("nav","ppw-contract-tabs");
  tabs.setAttribute("aria-label","Contract Desk sections");
  for(const [id,caption,count] of [
   ["ATTENTION","Needs action",view.summary.expiringSoon+view.summary.noDates],
   ["ROSTER","Roster",view.summary.signed],
   ["OFFERS","Offers",view.requests.length+view.renewals.length+view.offers.length+(view.delegations??[]).filter(d=>d.status==="QUEUED").length]
  ] as const){
   const label=caption+(count?" · "+count:"");
   const control=btn(label,()=>{
    deskTab=id;
    filter=id==="ROSTER"?"ALL":"ATTENTION";
    render();
   });
   control.setAttribute("aria-current",deskTab===id?"page":"false");
   tabs.append(control);
  }
  const exposure=remainingRosterExposure(view.roster.map(c=>({
   ...c,startsInWeeks:Math.max(0,(c.startWeekIndex??view!.currentWeekIndex)-
    view!.currentWeekIndex)
  })));
  const budget=el("section","ppw-contract-budget ppw-contract-exposure");
  budget.setAttribute("aria-label","Future contract costs");
  const contractTotal=el("div","ppw-contract-exposure-heading");
  contractTotal.append(el("h2","ppw-contract-exposure-eyebrow","Maximum remaining contract costs"),
   el("strong","ppw-contract-exposure-total",money(exposure.potentialTotal)));
  budget.append(contractTotal);
  const split=el("dl","ppw-contract-exposure-parts");
  const budgetLine=(name:string,value:string)=>{
   const row=el("div","ppw-contract-exposure-part");
   row.append(el("dt","",name),el("dd","",value));split.append(row);return row;
  };
  budgetLine("Guaranteed wages to expiry",money(exposure.guaranteedWages));
  budgetLine("Optional appearance fees · all dates used",money(exposure.optionalAppearanceFees));
  const plan=view.spendingPlan;
  const actual=view.talentBudget?.currentGuarantees??view.summary.weeklyGuarantees;
  const cash=view.talentBudget?.cash;
  if(typeof cash==="number"&&Number.isFinite(cash)){
   const cashOnly=cash-exposure.potentialTotal;
   budgetLine("Current cash",money(cash));
   const comparison=budgetLine("Cash after maximum costs",cashOnly>=0?money(cashOnly)+" left":money(-cashOnly)+" short");
   comparison.classList.add("ppw-contract-cash-comparison");
   comparison.dataset.coverage=cashOnly>=0?"covered":"gap";
  }
  budgetLine("Weekly guaranteed payroll",plan?
   money(actual)+" of "+money(plan.weeklyWageLimit)+" limit":money(actual)+"/week");
  budget.append(split);
  const accounting=document.createElement("details");
  accounting.append(el("summary","","How contract costs are calculated"),
   el("p","ppw-contract-exposure-disclaimer",
    "Signed current terms include wages to expiry and up to "+
    exposure.remainingUsableDates+" unused appearance dates. "+
    "The cash-only scenario does not create debt or reserve cash. "+
    "Costs are paid over time. Already-paid bonuses, pending offers, future income and other expenses are excluded."));
  budget.append(accounting);
   payroll.append(budget);root.append(tabs);
  // Offer-response timing belongs inside individual pending decisions, not an
  // always-visible paragraph above every contract.

  if(!view.canEdit)root.append(el("p","ppw-alert",
   "The deadline has passed. You can review current deals, but new offers must wait until next week."));
  const inbox=el("section","ppw-contract-inbox");
  const pendingTotal=view.requests.length+view.renewals.length+view.offers.length+(view.delegations??[]).filter(d=>d.status==="QUEUED").length;
  if(deskTab==="OFFERS"&&pendingTotal){
   const box=document.createElement("details");box.className="ppw-contract-pending";box.open=true;
   box.append(el("summary","",pendingTotal+" pending negotiations"));
   for(const r of view.requests){
    const row=el("div","ppw-contract-request");
    row.append(el("span","",entryName(r.contract_id)+
     " · +"+r.additional_dates+" requested dates"),
     btn("Withdraw request",()=>void action("date:"+r.request_id,m=>
      port.cancelDates({...m,dateRequestId:r.request_id}),
      "Additional-dates request withdrawn."),!editable()));
    box.append(row);
   }
   for(const task of (view.delegations??[]).filter(d=>d.status==="QUEUED")){
    const row=el("div","ppw-contract-request");
    row.append(el("span","",task.person_name+" · "+strategyNames[task.strategy]+" · Queued for World Lock"),
     btn("Cancel delegation",()=>void action("renewal:"+task.request_id,m=>
      port.withdrawRenewal({...m,proposalId:task.request_id}),"Delegation cancelled."),!editable()));
    box.append(row);
   }
   for(const r of view.renewals){
    const row=el("div","ppw-contract-request");
    row.append(el("span","",entryName(r.contract_id)+" · renewal awaiting decision"),
     btn("Withdraw renewal",()=>void action("renewal:"+r.proposal_id,m=>
      port.withdrawRenewal({...m,proposalId:r.proposal_id}),
      "Renewal offer withdrawn."),!editable()));
    box.append(row);
   }
   for(const o of view.offers){
    const row=el("div","ppw-contract-request");
    const portrait=createWrestlerPortrait(o.person_name,160,o.person_id);
    if(portrait){portrait.classList.add("ppw-contract-offer-portrait");
     portrait.onerror=()=>portrait.remove();row.append(portrait);}
    const copy=el("div","ppw-contract-offer-copy");
    const t=(o.terms??{}) as Partial<OfferTerms>;
    copy.append(el("strong","ppw-contract-offer-name",o.person_name),
     el("small","ppw-contract-offer-status",o.source_contract_id?
      "RENEWAL OFFER · AWAITING DECISION":"NEW SIGNING · AWAITING DECISION"));
    const terms=[
     t.family?title(t.family):null,
     typeof t.termWeeks==="number"?t.termWeeks+" weeks":null,
     typeof t.dateEntitlement==="number"&&t.family!=="EXCLUSIVE"?t.dateEntitlement+" dates":null,
     typeof t.weeklyGuarantee==="number"?money(t.weeklyGuarantee)+"/week":null,
     typeof t.appearanceFee==="number"&&t.appearanceFee>0?money(t.appearanceFee)+"/appearance":null,
     typeof t.signingBonus==="number"&&t.signingBonus>0?money(t.signingBonus)+" signing bonus":null
    ].filter(Boolean).join(" · ");
    if(terms)copy.append(el("span","ppw-contract-offer-terms",terms));
    if([t.termWeeks,t.dateEntitlement,t.weeklyGuarantee,
     t.appearanceFee,t.signingBonus].every(n=>typeof n==="number"&&Number.isFinite(n))&&t.family){
     const cost=packageCost(t as OfferTerms);
     copy.append(el("strong","ppw-contract-offer-value",
      "Potential full-term cost · "+money(cost.plannedFullTermCost)));
    }
    if(view.preparationWeek&&typeof t.startWeekIndex==="number"){
     const start=t.startWeekIndex;
     copy.append(el("p","ppw-muted","Decision before competitive Week 1 · If accepted, starts Year "+
      (Math.floor(start/52)+1)+" Week "+(start%52+1)+"."));
    }
    const finalWeek=o.final_week_index;
    if(finalWeek!=null){
     copy.append(el("strong","ppw-contract-offer-status","BEST AND FINAL"),
      el("p","ppw-muted","The agent has competing offers. Decision at World Lock in Year "+
       (Math.floor(finalWeek/52)+1)+", Week "+(finalWeek%52+1)+". Your current offer stands unless you withdraw or improve it."));
     if(o.final_terms_revised)copy.append(el("p","ppw-muted","Your final terms are submitted."));
     else if(port.reviseFinalOffer&&view.currentWeekIndex===finalWeek&&editable()){
      const revise=port.reviseFinalOffer;
      const draft=finalDrafts.get(o.offer_id)??{...t as OfferTerms};
      finalDrafts.set(o.offer_id,draft);
      const panel=document.createElement("details");
      panel.append(el("summary","","Improve final offer"));
      const fields:Array<[keyof Pick<OfferTerms,"weeklyGuarantee"|"appearanceFee"|"signingBonus">,string]>=[
       ["signingBonus","Signing bonus"]
      ];
      if(t.family!=="ONE_OFF")fields.unshift(["weeklyGuarantee","Weekly guarantee"]);
      if(t.family!=="EXCLUSIVE")fields.unshift(["appearanceFee","Appearance fee"]);
      const form=el("div","ppw-contract-renegotiate-fields");
      const inputs=fields.map(([key,label])=>{
       const field=document.createElement("label");
       field.textContent=label;
       const input=document.createElement("input");
       input.type="number";input.min=String(t[key]);input.max="1000000000";input.step="1";
       input.value=String(draft[key]);input.required=true;
       input.addEventListener("input",()=>{draft[key]=input.valueAsNumber;clear("final:"+o.offer_id);});
       field.append(input);form.append(field);
       return input;
      });
      panel.append(form,btn("Submit final terms",()=>{
       if(inputs.some(input=>!input.reportValidity()))return;
       void action("final:"+o.offer_id,m=>revise({...m,personId:o.person_id,finalOfferId:o.offer_id,terms:draft}),
        "Private final offer submitted.");
      }));
      copy.append(panel);
     }
    }
    if(port.openWrestler)copy.append(btn("View wrestler dossier ↗",
     ()=>port.openWrestler?.(o.person_id)));
    row.append(copy,btn("Withdraw offer",()=>void action("offer:"+o.offer_id,m=>
      port.withdrawOffer({...m,offerId:o.offer_id}),
      "Contract offer withdrawn."),!editable()));
    box.append(row);
   }
   inbox.append(box);root.append(inbox);
  }else if(deskTab==="OFFERS")
   root.append(el("p","ppw-muted ppw-contract-empty","No active negotiations. Accepted and declined offers remain in the decision history below."));
  // An accepted or declined contract is still visible after its Home news
  // item has been dismissed. This is the actual agreement desk, not an alert.
  const unable=(view.delegations??[]).filter(d=>d.status==="UNABLE");
  if(deskTab==="OFFERS"&&((view.resolvedOffers??[]).length||unable.length)){
   const recent=document.createElement("details");
   recent.className="ppw-contract-decisions";recent.open=initialFocus==="PENDING";
   recent.append(el("summary","",
    "Recent decisions · "+(view.resolvedOffers.length+unable.length)));
   const events=el("div","ppw-contract-decision-list");
   for(const task of unable){
    const entry=el("article","ppw-contract-decision");
    entry.append(el("small","ppw-contract-decision-state ppw-contract-decision-rejected","UNABLE TO NEGOTIATE"),
     el("strong","",task.person_name),
     el("p","ppw-muted",strategyNames[task.strategy]+" could not produce an eligible offer within the authorised terms. You can review the deal in Contracts."));
    events.append(entry);
   }
   for(const offer of view.resolvedOffers){
    const entry=el("article","ppw-contract-decision");
    const accepted=offer.status==="ACCEPTED";
    entry.append(el("small","ppw-contract-decision-state "+(accepted?
     "ppw-contract-decision-accepted":"ppw-contract-decision-rejected"),
      accepted?"ACCEPTED":offer.counterTerms?"COUNTEROFFER":"DECLINED"),
     el("strong","",offer.name),
     el("p","ppw-muted",accepted?
      (offer.sourceContractId?
       "Renewal terms accepted. The next agreement begins after the current one.":
       "The wrestler accepted the proposed contract. Check the agreed dates before booking."):
      (offer.counterTerms?"Requested terms · "+money(offer.counterTerms.weeklyGuarantee)+
       " per week · "+money(offer.counterTerms.appearanceFee)+" per appearance":
       offer.reason??"The proposed terms were declined. You can discuss a different offer.")));
    const response=contractDecisionVoice({personId:offer.personId,name:offer.name},{
     status:offer.status,counterTerms:!!offer.counterTerms,reason:offer.reason,renewal:!!offer.sourceContractId});
    if(response)entry.append(el("p","ppw-contract-wrestler-response",response));
    if(offer.counterTerms&&offer.sourceContractId&&view.canEdit){
     const contractId=offer.sourceContractId,terms=offer.counterTerms;
     const source=view.roster.find(c=>c.contractId===contractId);
     if(source?.renewalEligible&&source.expiresWeekIndex+1===terms.startWeekIndex)
      entry.append(btn("Review counteroffer",()=>{
       renewalDrafts.set(contractId,{...terms});openContracts.add(contractId);expandedRenewals.add(contractId);
       deskTab="ROSTER";filter="ALL";paint();
      }));
    }
    const week=offer.submittedWeekIndex;
    entry.append(el("small","ppw-contract-decision-week",
     "Offer submitted · Year "+(Math.floor(week/52)+1)+" Week "+(week%52+1)));
    if(port.openWrestler)
     entry.append(btn("Wrestler dossier ↗",
      ()=>port.openWrestler?.(offer.personId)));
    events.append(entry);
   }
   recent.append(events);root.append(recent);
  }
  if(deskTab==="OFFERS"&&view.dateDecisions?.length){
   const history=document.createElement("details");history.className="ppw-contract-decisions";
   history.open=initialFocus==="PENDING";
   history.append(el("summary","","Additional-date decisions · "+view.dateDecisions.length));
   const events=el("div","ppw-contract-decision-list");
   for(const decision of view.dateDecisions){
    const accepted=decision.status==="ACCEPTED";
    const entry=el("article","ppw-contract-decision");
    entry.append(el("small","ppw-contract-decision-state "+(accepted?
     "ppw-contract-decision-accepted":"ppw-contract-decision-rejected"),
      accepted?"ACCEPTED":"DECLINED"),
     el("strong","",decision.name),
     el("p","ppw-muted","Contract "+decision.contractId+" · "+
      (accepted?"+":"")+(accepted?decision.additionalDates:0)+" dates granted"+
      (accepted?(decision.additionalPayment>0?
       " · $"+decision.additionalPayment.toLocaleString("en-GB")+" extra payment":
       " · no extra payment"):
       " · "+decision.additionalDates+" additional dates were requested")),
     el("small","ppw-contract-decision-week",
      "Decision · Year "+decision.year+" Week "+decision.week));
    if(port.openWrestler)entry.append(btn("Wrestler dossier ↗",
     ()=>port.openWrestler?.(decision.personId)));
    events.append(entry);
   }
   history.append(events);root.append(history);
  }
  const filters=el("div","ppw-contract-filters");
  const input=document.createElement("input");
  input.type="search";input.placeholder="Search contracts";
  input.setAttribute("aria-label","Search roster contracts");input.value=search;
  filters.append(input);
  if(deskTab==="ATTENTION"){
   const choices=el("div","ppw-contract-filter-pills");
   for(const [key,title] of [
    ["ATTENTION","All issues"],["EXPIRING","Expiring soon"],["NO_DATES","No dates"]
   ] as const){
    const control=btn(title,()=>{filter=key;render();});
    control.setAttribute("aria-pressed",String(filter===key));
    choices.append(control);
   }
   filters.append(choices);
  }
  if(deskTab!=="OFFERS")root.append(filters);
  const list=el("div","ppw-contract-list");
  if(deskTab!=="OFFERS")root.append(list);
  function paint(){
   list.replaceChildren();
   const visible=view!.roster.filter(c=>
    (filter==="ALL"||filter==="ATTENTION"&&c.needsAttention||
     filter==="EXPIRING"&&(c.letExpire||c.expiringSoon||
      (c.startWeekIndex<=view!.currentWeekIndex&&c.weeksRemaining<=4&&!c.renewalArranged)||
      upcomingExpiry(c,view!.currentWeekIndex))||
     filter==="NO_DATES"&&c.reason==="NO_DATES")&&
    (!search||c.name.toLowerCase().includes(search.toLowerCase())));
   for(const c of visible){
    const card=document.createElement("details");
    card.className="ppw-contract-card"+(c.needsAttention?" ppw-contract-urgent":"");
    card.dataset.contractId=c.contractId;
    card.open=openContracts.has(c.contractId);
    card.addEventListener("toggle",()=>{
     if(!card.isConnected)return;
     if(card.open)openContracts.add(c.contractId);
     else openContracts.delete(c.contractId);
    });
    const summary=document.createElement("summary");
    const chips=el("div","ppw-contract-heading");
    chips.append(el("strong","",c.name),
     el("span","",title(c.family)+" · "+
      (c.remainingDates===null?"Unlimited":c.remainingDates+" date"+(c.remainingDates===1?"":"s"))+" · "+
      c.weeksRemaining+" week"+(c.weeksRemaining===1?"":"s")+" left"));
    if(c.renewalArranged)
     chips.append(el("small","ppw-contract-pending-label","NEXT TERM AGREED"));
    else if(c.letExpire)
     chips.append(el("small","ppw-contract-pending-label","DO NOT RENEW"));
    else if(c.delegatedRenewalQueued)
     chips.append(el("small","ppw-contract-pending-label","QUEUED FOR WORLD LOCK"));
    else if(c.pendingRenewalOffer)
     chips.append(el("small","ppw-contract-pending-label",
      "OFFER SENT · AWAITING REPLY"));
    else if(c.pendingRenewal)
     chips.append(el("small","ppw-contract-pending-label",
      "RENEWAL SENT · AWAITING REPLY"));
    else if(c.pendingNegotiation)
     chips.append(el("small","ppw-contract-pending-label","DATES REQUESTED"));
    if(c.renewalArranged&&c.reason==="NO_DATES")
     chips.append(el("small","ppw-contract-danger","NO DATES THIS TERM"));
    else if(!c.renewalArranged&&!c.pendingRenewalOffer&&!c.pendingRenewal&&!c.pendingNegotiation&&c.reason==="NO_DATES")
     chips.append(el("small","ppw-contract-danger","NO DATES"));
    else if(c.expiringSoon&&!c.letExpire)
     chips.append(el("small","ppw-contract-danger","EXPIRING"));
    const terms=el("div","ppw-v22-agreement-terms");terms.append(el("strong","",money(c.weeklyGuarantee)+"/wk"),el("small","",money(c.appearanceFee)+"/appearance"));summary.append(chips,terms);card.append(summary);
    const body=el("div","ppw-contract-details");
    if(!c.renewalArranged&&!c.letExpire&&c.remainingDates!==null&&c.remainingDates>0&&c.weeksRemaining<=4){
     const finalYear=Math.floor(c.expiresWeekIndex/52)+1;
     const finalWeek=c.expiresWeekIndex%52+1;
     const warning=el("p","ppw-contract-renew-hint",
      c.weeksRemaining===0?"This agreement has expired despite unused appearance dates.":
      "Signed through Year "+finalYear+" Week "+finalWeek+" only. "+
      c.remainingDates+" unused dates do NOT extend the expiry. "+
      (c.weeksRemaining===1?"Next week's show requires a new agreement.":"Renew before booking shows beyond that week."));
     body.append(warning);
    }
    // The original package is known for canonical signed terms. Imported or
    // partial records must never invent a signing bonus or crash the dossier.
    const knownPackage=[c.startWeekIndex,c.expiresWeekIndex,c.weeklyGuarantee,
     c.appearanceFee,c.signingBonus].every(x=>
      typeof x==="number"&&Number.isFinite(x)&&x>=0);
    let originalTotal:number|null=null;
    if(knownPackage)try{
     originalTotal=packageCost({
      family:c.family,termWeeks:Math.max(1,c.expiresWeekIndex-c.startWeekIndex+1),
      dateEntitlement:c.dateEntitlement??0,weeklyGuarantee:c.weeklyGuarantee,
      appearanceFee:c.appearanceFee,signingBonus:c.signingBonus
     }).plannedFullTermCost;
    }catch{ /* Incomplete imported contract: show only known terms. */ }
    // What they have now, as rows, before any talk of what comes next.
    const deal=el("section","ppw-contract-current"),facts=document.createElement("dl");
    deal.append(el("h4","","Current deal"),facts);
    const fact=(label:string,value:string)=>facts.append(el("dt","",label),el("dd","",value));
    fact("Weekly pay",money(c.weeklyGuarantee));
    fact("Pay per appearance",money(c.appearanceFee));
    if(originalTotal!==null)fact("Most this deal can cost",money(originalTotal));
    fact("Expected place on the card",contractRoleLabel(c.roleExpectation));
    fact("Creative control",title(c.creativeControl));
    if(c.recognition!=null&&c.popularity!=null){
     fact("Recognition",String(Math.round(c.recognition)));
     fact("Popularity",String(Math.round(c.popularity)));
     const share=view!.talentBudget?.currentGuarantees??0;
     if(share>0&&c.weeklyGuarantee>0&&c.weeksRemaining>0&&c.startWeekIndex<=view!.currentWeekIndex)
      fact("Share of your weekly wages",Math.round(100*c.weeklyGuarantee/share)+"%");
     if(c.careerStage==="PROSPECT")deal.append(el("p","ppw-muted",
      "Prospect · Compare the cost of regular dates with the audience they reach as their role grows."));
     else if(c.careerStage==="SPECIAL_ATTRACTION"||c.careerStage==="VETERAN")deal.append(el("p","ppw-muted",
      "Consider the gate and availability for the dates you want to feature them."));
    }
    body.append(deal);
    if(port.openWrestler)body.append(btn("Wrestler profile ↗",
     ()=>port.openWrestler?.(c.personId)));
    if(c.contractId.startsWith("favour:"))body.append(el("p","ppw-contract-renew-hint",
     "Right Hand favour · Three dates through Week "+(c.expiresWeekIndex+1)+
     (c.expiresWeekIndex===9?". Home commitments and confirmed bookings have priority.":"." )+
     " Further appearances require a new agreement."));
    const freeWeeks=c.maxAdditionalDates??Math.max(0,2*c.weeksRemaining-(c.remainingDates??0));
    const maxExtra=Math.max(0,Math.min(freeWeeks,
     104-(c.dateEntitlement??c.remainingDates??0)));
    if(c.additionalDatesEligible&&!c.pendingNegotiation&&!view!.preparationWeek&&view!.canEdit&&maxExtra===0)
     body.append(el("p","ppw-contract-renew-hint",
      "No extra appearances fit before this agreement expires."+(c.letExpire?"":" Consider a renewal instead.")));
    // 21 Dec: renewal choices lead; extra dates for the current term follow them.
    let datesSection:HTMLElement|null=null;
    if(c.additionalDatesEligible&&!c.pendingNegotiation&&!view!.preparationWeek&&view!.canEdit&&maxExtra>0){
     const values=amounts.get(c.contractId)??{dates:Math.min(3,maxExtra),payment:0};
     values.dates=Math.min(values.dates,maxExtra);
     const section=el("div","ppw-contract-date-action");
     section.append(el("h4","","Ask for more dates"));
     const dates=document.createElement("input");
     dates.type="number";dates.inputMode="numeric";
     dates.min="1";dates.max=String(maxExtra);dates.value=String(values.dates);
     dates.setAttribute("aria-label","Additional dates for "+c.name);
     const pay=document.createElement("input");
     pay.type="number";pay.inputMode="numeric";
     pay.min="0";pay.max="1000000000";pay.value=String(values.payment);
     pay.setAttribute("aria-label","Additional payment offered for "+c.name);
     const field=(label:string,input:HTMLInputElement)=>{
      const row=el("label","ppw-contract-field",label);row.append(input);return row;
     };
     dates.onchange=()=>{values.dates=Number(dates.value);amounts.set(c.contractId,values);clear("dates:"+c.contractId);};
     pay.onchange=()=>{values.payment=Number(pay.value);amounts.set(c.contractId,values);clear("dates:"+c.contractId);};
     amounts.set(c.contractId,values);
     const submit=btn("Send request",()=>{
      if(!Number.isSafeInteger(values.dates)||values.dates<1||values.dates>maxExtra||
       !Number.isSafeInteger(values.payment)||values.payment<0||
       values.payment>1_000_000_000){
       error="Extra dates must fit the remaining contract weeks; payment must be non-negative.";
       render();return;
      }
      void action("dates:"+c.contractId,m=>port.requestDates({...m,
       contractId:c.contractId,additionalDates:values.dates,
       additionalPayment:values.payment}),"Additional-dates offer submitted.");
     },!editable());
     submit.dataset.ppwAction="primary";
     section.append(el("small","ppw-contract-renew-hint",
      "Maximum "+maxExtra+" further "+(maxExtra===1?"date":"dates")+
      " before expiry · one booked appearance per week"),
      field("Dates",dates),field("Extra payment ($)",pay),submit);
     datesSection=section;
    }
    const negotiatedPending=c.renewalArranged||view!.offers.some(o=>o.source_contract_id===c.contractId)||
     view!.renewals.some(r=>r.contract_id===c.contractId);
    if(c.renewalArranged)body.append(el("p","ppw-contract-renew-hint",
     "The next term has been agreed."+(c.nextTermStart===null?"":
      " It begins in Year "+(Math.floor(c.nextTermStart/52)+1)+" Week "+(c.nextTermStart%52+1)+".")+
      (c.reason==="NO_DATES"?" No appearances remain under the current term.":"")));
    let expirySection:HTMLElement|null=null;
    if(!view!.preparationWeek&&!c.contractId.startsWith("favour:")&&!c.renewalArranged&&c.family!=="ONE_OFF"&&c.startWeekIndex<=view!.currentWeekIndex&&c.weeksRemaining>0){
     const expiry="Year "+(Math.floor(c.expiresWeekIndex/52)+1)+", Week "+(c.expiresWeekIndex%52+1);
     const instruction=el("section","ppw-contract-expiry-instruction");
     instruction.append(el("h4","",c.letExpire?"This deal will not be renewed":"Or let the deal end"),
      el("p","ppw-muted",c.letExpire?
       "This deal ends after "+expiry+". Clear the instruction before offering another term.":
       "Let this deal end after "+expiry+". This keeps current dates and withdraws any unanswered renewal offers or queued instructions."));
     if(view!.canEdit)instruction.append(btn(c.letExpire?"Clear expiry instruction":"Do not renew",
      ()=>void action("expiry:"+c.contractId,m=>port.setExpiryInstruction({...m,contractId:c.contractId,
       letExpire:!c.letExpire}),c.letExpire?"Expiry instruction cleared. You can renew this deal again.":
       "Expiry instruction saved. Any pending renewals for this deal were withdrawn."),!editable()));
     expirySection=instruction;
    }
    if(!view!.preparationWeek&&!c.letExpire&&c.renewalEligible&&!c.pendingRenewal&&view!.canEdit&&!negotiatedPending){
     // 21 Dec owner layout: one "Renew" block. Handing it to the Talent Manager
     // comes first (easiest), then negotiating yourself, then letting it end.
     const renew=el("section","ppw-contract-renew-choices");
     renew.append(el("h4","ppw-contract-renew-title","Renew "+c.name.split(" ")[0]+"?"));
     body.append(renew);
     const speaker={personId:c.personId,name:c.name};
     const talk=c.talk??{wants:null,promise:null};
     const opening=el("section","ppw-contract-talk");
     opening.setAttribute("aria-label","What "+c.name+" says");
     opening.append(talkBubble(c.name,contractTalkOpening(speaker,talk)));
     if(talk.wants){
      const matters=el("p","ppw-contract-talk-want");
      matters.append(el("span","","What matters most"),el("strong","",wantLabel[talk.wants]));
      opening.append(matters);
     }
     renew.append(opening);
     if(c.sameTermsUnavailableReason)renew.append(el("p","ppw-contract-renew-hint",
      c.sameTermsUnavailableReason));
     else if(!view?.talentManager)renew.append(btn("Offer same-terms renewal",()=>void action(
      "renew:"+c.contractId,m=>port.renewal({...m,contractId:c.contractId}),
      "Offer sent. The wrestler decides at World Lock."),!editable()));
     if(view?.talentManager&&!c.sameTermsUnavailableReason){
      const managerName=view.talentManager.name;
      const staff=el("section","ppw-contract-delegation");
      staff.append(el("h4","","Hand it to "+managerName),
       el("p","ppw-muted","Pick an approach. "+managerName.split(" ")[0]+
        " makes the offer at World Lock and the wrestler decides whether to accept."));
      const send=(delegation:RenewalDelegation)=>void action("delegate:"+c.contractId,m=>
       port.renewal({...m,contractId:c.contractId,delegation}),"Renewal queued for World Lock.");
      const plan=renewalPlans.get(c.contractId)??{strategy:"BALANCED",maxWeeklyGuarantee:c.weeklyGuarantee,
       maxAppearanceFee:c.appearanceFee};
      renewalPlans.set(c.contractId,plan);
      const strategies=document.createElement("fieldset");
      strategies.className="ppw-contract-strategy-options";
      strategies.append(el("legend","","Approach"));
      const cards={
       EXISTING_TERMS:{name:"Same terms",line:"Offer the current deal again. No haggling.",cost:"Cost unchanged"},
       PRIORITY_RETENTION:{name:"Keep them",line:"Pay more if needed, up to your limits.",cost:"May cost more"},
       BALANCED:{name:"Fair market",line:"Offer what they are worth today.",cost:"Market rate"},
       REDUCE_COSTS:{name:"Save money",line:"Try a cheaper deal. They may say no.",cost:"Risk of losing them"},
      } as const;
      const limits=el("div","ppw-contract-strategy-limits");
      const reaction=el("div","ppw-contract-talk-reaction");
      reaction.setAttribute("aria-live","polite");
      const react=(strategy:RenewalStrategy)=>reaction.replaceChildren(
       talkBubble(c.name,[contractTalkReply(speaker,strategy)]));
      react(plan.strategy);
      for(const key of ["EXISTING_TERMS","BALANCED","PRIORITY_RETENTION","REDUCE_COSTS"] as const){
       const option=el("label","ppw-contract-strategy-option");
       option.dataset.strategy=key.toLowerCase();
       const radio=document.createElement("input");radio.type="radio";
       radio.name="renewal-strategy-"+c.contractId;radio.value=key;radio.checked=plan.strategy===key;
       radio.disabled=!editable();
       radio.setAttribute("aria-label",cards[key].name);
       radio.onchange=()=>{plan.strategy=key;limits.hidden=key==="EXISTING_TERMS";react(key);};
       const text=el("span","ppw-contract-strategy-copy");
       text.append(el("strong","",cards[key].name),el("span","",cards[key].line),
        el("small","ppw-contract-strategy-cost",cards[key].cost));
       option.append(radio,text);strategies.append(option);
      }
      limits.hidden=plan.strategy==="EXISTING_TERMS";
      for(const [label,key] of [["Maximum weekly guarantee","maxWeeklyGuarantee"],
       ["Maximum fee per appearance","maxAppearanceFee"]] as const){
       const field=el("label","ppw-contract-field",label);
       const input=document.createElement("input");input.type="number";input.min="0";
       input.max="1000000000";input.step="1";input.value=String(plan[key]);
       input.oninput=()=>{plan[key]=input.valueAsNumber;};field.append(input);limits.append(field);
      }
      const go=btn("Hand to "+managerName,()=>send(plan.strategy==="EXISTING_TERMS"?
       {strategy:"EXISTING_TERMS",maxWeeklyGuarantee:c.weeklyGuarantee,maxAppearanceFee:c.appearanceFee}:{...plan}),
       !editable());
      go.dataset.ppwAction="primary";
      staff.append(strategies,reaction,limits,go);
      renew.append(staff);
     }
     const open=expandedRenewals.has(c.contractId);
     const toggle=btn(open?"Close renewal terms":"Negotiate a new package",()=>{
      if(open)expandedRenewals.delete(c.contractId);
      else expandedRenewals.add(c.contractId);
      openContracts.add(c.contractId);
      paint();
     },!editable());
     toggle.className+=" ppw-contract-renewal-toggle";
     const yourself=el("section","ppw-contract-self-negotiate");
     yourself.append(el("h4","",view?.talentManager?"Or negotiate it yourself":"Negotiate it yourself"),
      el("p","ppw-muted","Set the length, dates and pay with a renewal brief to guide you."),toggle);
     renew.append(yourself);
     const negotiate=el("section","ppw-contract-renegotiate ppw-deal");
     const plate=el("header","ppw-deal-plate");
     plate.append(el("small","","New contract terms"),el("h4","",c.name),
      el("p","","Starts Year "+(Math.floor((c.expiresWeekIndex+1)/52)+1)+", Week "+((c.expiresWeekIndex+1)%52+1)+
       ", when the current deal ends."));
     negotiate.append(plate);
     // One titled block of rows: what it is on the left, your choice on the right.
     const dealBlock=(name:string,...rows:HTMLElement[])=>{
      const block=el("section","ppw-deal-block");block.append(el("h5","",name),...rows);return block;
     };
     const originalFamily=c.family as OfferTerms["family"];
     const nextWeek=c.expiresWeekIndex+1;
     const currentWeeks=Math.max(1,Math.min(52,c.expiresWeekIndex-c.startWeekIndex+1));
     const exclusiveFloor=c.estimatedWeeklyValue==null?null:
      minimumExclusiveWeeklyGuarantee(c.estimatedWeeklyValue);
     const suggestion=view?.talentManager&&originalFamily!=="ONE_OFF"?
      recommendTalentOffer({personId:c.personId,name:c.name,
       marketWeeklyValue:c.estimatedWeeklyValue??9000,
       popularity:c.popularity??null,recognition:c.recognition??null,
       morale:c.morale??null,careerStage:c.careerStage,
       interest:"UNKNOWN",renewal:true,preferredFamily:originalFamily,
       budget:view.renewalBudget?{...view.renewalBudget,releasedGuarantee:c.weeklyGuarantee}:null,
       exclusiveTermLimit:c.renewalExclusiveTermLimit,
       remainingServiceDensityPerWeek:c.nextTermServiceDensity,purchasedDateLimits:c.renewalDateLimits},view.talentManager):null;
     const initialDraft:OfferTerms={
      family:originalFamily,roleExpectation:c.roleExpectation as OfferTerms["roleExpectation"],
      creativeControl:originalFamily==="ONE_OFF"?"NONE":c.creativeControl as OfferTerms["creativeControl"],
      startWeekIndex:nextWeek,termWeeks:originalFamily==="ONE_OFF"?1:currentWeeks,
      dateEntitlement:originalFamily==="ONE_OFF"?1:
       originalFamily==="EXCLUSIVE"?currentWeeks:
       Math.min(2*currentWeeks,Math.max(1,c.dateEntitlement??4)),
      weeklyGuarantee:originalFamily==="ONE_OFF"?0:c.weeklyGuarantee,
      appearanceFee:originalFamily==="EXCLUSIVE"?0:c.appearanceFee,
      // Previous signing bonuses have been paid. Do not quote them again.
      signingBonus:0
     };
     const recommended:OfferTerms|null=suggestion?.feasible?{
      ...suggestion.terms,startWeekIndex:nextWeek
     }:null;
     if(recommended&&!renewalDrafts.has(c.contractId))Object.assign(initialDraft,recommended);
     const draft=renewalDrafts.get(c.contractId)??initialDraft;
     renewalDrafts.set(c.contractId,draft);
     const family=draft.family;
     const fixed=family==="EXCLUSIVE"||family==="ONE_OFF";
     if(suggestion){
      const opinion=el("div","ppw-contract-manager-recommendation");
      const assistant=activeRightHandCharacter(view?.rightHand);
      opinion.append(el("small","ppw-contract-manager-tag",rightHandLabel(assistant,"Renewal brief")));
      if(recommended){
       const term=recommended.termWeeks+" weeks"+
        (recommended.family==="EXCLUSIVE"?" exclusive":", "+recommended.dateEntitlement+" dates");
       opinion.append(el("p","",rightHandContractLead(assistant,suggestion.affordability?"STRAIN":"CAUTION")),
        el("strong","",term));
      }
      opinion.append(el("small","","Market estimate from "+suggestion.managerName+" (Talent Manager)"),
       el("small","",suggestion.availability));
      if(recommended)opinion.append(el("small","",suggestion.willingness));
      if(suggestion.affordability)opinion.append(el("p","",suggestion.affordability));
      if(recommended){
       const restore=btn("Use recommended terms",()=>{
        Object.assign(draft,recommended);
        pending.delete("negotiated:"+c.contractId);
        paint();
       });
       restore.className+=" ppw-contract-recommend-apply";
       opinion.append(restore);
      }
      negotiate.append(opinion);
     }
     const quote=el("section","ppw-contract-cost-quote");
     const managerNote=el("div","ppw-contract-manager-take");
     const minimumNotice=el("div","ppw-contract-exclusive-minimum");
     const capacityNotice=el("div","ppw-contract-renew-hint");
     const panel=el("div","ppw-contract-renegotiate-fields");
     const standing=el("div","ppw-contract-renegotiate-fields");
     const answer=el("div","ppw-contract-talk-reaction");
     answer.setAttribute("aria-live","polite");
     const currentTerms={family:c.family,termWeeks:currentWeeks,dateEntitlement:c.dateEntitlement??currentWeeks,
      weeklyGuarantee:c.weeklyGuarantee,appearanceFee:c.appearanceFee,signingBonus:0,
      roleExpectation:c.roleExpectation,creativeControl:c.creativeControl};
     let answered="";
     const updateAnswer=()=>{
      const line=contractTalkTermsReply(speaker,talk.wants,currentTerms,draft);
      if(line===answered)return;
      answered=line;answer.replaceChildren(talkBubble(c.name,[line]));
     };
     const updateQuote=()=>{
      packageQuote(quote,draft);updateAnswer();
      minimumNotice.replaceChildren();
      capacityNotice.replaceChildren();
      const fit=c.renewalDateLimits?.[draft.termWeeks-1]??(c.nextTermServiceDensity==null?null:Math.max(0,
       Math.floor(Math.max(0,c.nextTermServiceDensity-.001)*draft.termWeeks)));
      if(family==="EXCLUSIVE"&&(c.renewalExclusiveTermLimit!=null?draft.termWeeks>c.renewalExclusiveTermLimit:c.nextTermHasOverlap)){
       capacityNotice.append(el("strong","","Exclusive terms blocked"),
        el("p","","This proposed term overlaps another signed agreement. Shorten the term if possible or consider a non-exclusive renewal."));
      }
      if(family!=="EXCLUSIVE"&&fit!==null&&fit<draft.dateEntitlement){
       capacityNotice.append(el("strong","","Not enough available dates"),
        el("p","","Their other signed contracts leave room for at most "+fit+
         " appearances at these terms. The wrestler cannot commit to "+
         draft.dateEntitlement+" dates. Reduce the dates before sending."));
       if(fit>0)capacityNotice.append(btn("Use "+fit+" available dates",()=>{
        draft.dateEntitlement=fit;
        const input=negotiate.querySelector<HTMLInputElement>(
         '[data-term-key="dateEntitlement"]');
        if(input)input.value=String(fit);
        pending.delete("negotiated:"+c.contractId);updateQuote();
       }));
      }
      minimumNotice.hidden=family!=="EXCLUSIVE";
      if(family==="EXCLUSIVE"&&exclusiveFloor!==null){
       const shortfall=Math.max(0,exclusiveFloor-draft.weeklyGuarantee);
       minimumNotice.dataset.shortfall=String(shortfall>0);
       minimumNotice.append(el("strong","",
        "Exclusive wage minimum · "+money(exclusiveFloor)+"/week"),
        el("small","",shortfall>0?
         "This offer is "+money(shortfall)+" below the wrestler's minimum.":
         "Minimum met. The wrestler can still reject the offer."));
       if(shortfall>0)minimumNotice.append(btn("Use minimum "+money(exclusiveFloor),()=>{
        draft.weeklyGuarantee=exclusiveFloor;
        const input=negotiate.querySelector<HTMLInputElement>(
         '[data-term-key="weeklyGuarantee"]');
        if(input)input.value=String(draft.weeklyGuarantee);
        pending.delete("negotiated:"+c.contractId);updateQuote();
       }));
      }
      managerNote.replaceChildren();
      if(!view?.hasTalentManager)return;
      if(![draft.termWeeks,draft.dateEntitlement,draft.weeklyGuarantee,
       draft.appearanceFee,draft.signingBonus].every(n=>Number.isSafeInteger(n)&&n>=0)||
       draft.termWeeks<1||draft.termWeeks>52||
       draft.dateEntitlement<1||draft.dateEntitlement>2*draft.termWeeks)return;
      const replacementPayroll=Math.max(0,view.summary.weeklyGuarantees-c.weeklyGuarantee);
      const pendingExposure=view.offers.reduce((sum,offer)=>{
       if(!offer.terms)return sum;
       try{return sum+packageCost(offer.terms as OfferTerms).plannedFullTermCost;}
       catch{return sum;}
      },0);
      const notes=contractStaffNotes({
       weeklyGuarantee:draft.weeklyGuarantee,weeks:draft.termWeeks,
       appearanceFee:draft.appearanceFee,
       dates:draft.family==="EXCLUSIVE"?0:draft.dateEntitlement,
       signingBonus:draft.signingBonus,cash:view.talentBudget.cash,
       cashReserve:view.spendingPlan?.cashReserve??null,
       weeklyGuarantees:replacementPayroll,
       wageLimit:view.spendingPlan?.weeklyWageLimit??null,
       recurringMargin:null,
       existingRosterExposure:exposure.potentialTotal,
       pendingOfferExposure:pendingExposure
      },new Set(["TALENT_MANAGER"]));
      const urgent=notes.find(n=>n.level==="WATCH");
      if(urgent){
       const rh=activeRightHandCharacter(view.rightHand);
       managerNote.append(el("strong","",
        rightHandLabel(rh,urgent.title)),
        el("p","",urgent.message+(view.talentManager?.name?" ("+view.talentManager.name+"’s Talent Manager numbers)":"")));
       managerNote.dataset.level="watch";
      }
     };
     updateQuote();
     const presetRow=el("div","ppw-contract-term-presets");
     const familyChoice=el("label","ppw-contract-family-choice","New contract type");
     const familySelect=document.createElement("select");
     familySelect.setAttribute("aria-label","New contract type for "+c.name);
     for(const [id,label] of [
      ["LIMITED_NON_EXCLUSIVE","Non-exclusive"],
      ["EXCLUSIVE","Exclusive"]
     ] as const){
      const option=document.createElement("option");
      option.value=id;option.textContent=label;familySelect.append(option);
     }
     familySelect.value=family;
     familySelect.onchange=()=>{
      const next=familySelect.value as OfferTerms["family"];
      if(next===draft.family)return;
      draft.family=next;
      if(next==="EXCLUSIVE"){
       draft.dateEntitlement=draft.termWeeks;
       draft.appearanceFee=0;
      }else{
       draft.dateEntitlement=Math.min(2*draft.termWeeks,Math.max(1,
        c.family==="LIMITED_NON_EXCLUSIVE"?c.dateEntitlement??4:4));
       draft.appearanceFee=c.family==="LIMITED_NON_EXCLUSIVE"?c.appearanceFee:0;
      }
      pending.delete("negotiated:"+c.contractId);
      paint();
     };
     familyChoice.append(familySelect);
     const typeRow=el("div","ppw-contract-renegotiate-fields");typeRow.append(familyChoice);
     const typeHint=el("p","ppw-deal-hint",family==="EXCLUSIVE"?"They work only for you, as often as you like.":
      "You buy a set number of dates. They can work elsewhere too.");
     const timing=el("div","ppw-contract-renegotiate-fields");
     const buttons=new Map<string,HTMLButtonElement>();
     const refreshPreset=()=>{
      const selected=selectedContractTermPreset(family,draft.termWeeks,draft.dateEntitlement);
      for(const [key,control] of buttons)
       control.setAttribute("aria-pressed",String(key===selected));
     };
     for(const choice of CONTRACT_TERM_PRESETS){
      const plan=applyContractTermPreset(family,choice.id);
      const control=btn(choice.label,()=>{
       draft.termWeeks=plan.weeks;draft.dateEntitlement=plan.dates;
       const weeks=timing.querySelector<HTMLInputElement>('[data-renew-weeks="yes"]');
       const dates=timing.querySelector<HTMLInputElement>('[data-renew-dates="yes"]');
       if(weeks)weeks.value=String(draft.termWeeks);
       if(dates)dates.value=String(draft.dateEntitlement);
       pending.delete("negotiated:"+c.contractId);
       updateQuote();refreshPreset();
      },!editable());
      control.className+=" ppw-contract-term-choice";
      control.append(el("small","",plan.weeks+" weeks · "+
       (family==="EXCLUSIVE"?"Unlimited dates":plan.dates+" dates")));
      presetRow.append(control);buttons.set(choice.id,control);
     }
     const numeric=(name:string,key:"termWeeks"|"dateEntitlement"|"weeklyGuarantee"|"appearanceFee"|"signingBonus",
      min:number,max:number,disabled=false,destination=panel)=>{
      const label=el("label","",name),input=document.createElement("input");
      input.type="number";input.inputMode="numeric";input.min=String(min);input.max=String(max);
      input.value=String(draft[key]);input.disabled=disabled;
      input.dataset.termKey=key;
      input.setAttribute("aria-label",name+" for "+c.name);
      input.oninput=()=>{
       if(input.value==="")return;
       draft[key]=Number(input.value);
       if(key==="termWeeks"){
        if(family==="EXCLUSIVE")draft.dateEntitlement=Number(input.value);
        else draft.dateEntitlement=Math.min(draft.dateEntitlement,2*Number(input.value));
        const dates=timing.querySelector<HTMLInputElement>('[data-renew-dates="yes"]');
        if(dates)dates.value=String(draft.dateEntitlement);
       }
       pending.delete("negotiated:"+c.contractId);updateQuote();refreshPreset();
      };
      if(key==="termWeeks")input.dataset.renewWeeks="yes";
      if(key==="dateEntitlement")input.dataset.renewDates="yes";
      label.append(input);destination.append(label);
     };
     numeric("New term (weeks)","termWeeks",1,52,family==="ONE_OFF",timing);
     numeric("Purchased dates","dateEntitlement",1,104,fixed,timing);
     refreshPreset();
     numeric("Weekly guarantee ($)","weeklyGuarantee",0,1000000000,family==="ONE_OFF");
     numeric("Appearance fee ($)","appearanceFee",0,1000000000,family==="EXCLUSIVE");
     numeric("Signing bonus ($)","signingBonus",0,1000000000);
     const dropdown=<T extends string>(name:string,options:readonly T[],initial:T,set:(v:T)=>void,labelFor:(v:T)=>string=title)=>{
      const label=el("label","",name),select=document.createElement("select");
      select.setAttribute("aria-label",name+" for "+c.name);
      for(const key of options){
       const item=document.createElement("option");item.value=key;item.textContent=labelFor(key);
       select.append(item);
      }
      select.value=initial;select.onchange=()=>set(select.value as T);
      label.append(select);standing.append(label);
     };
     const roles=contractRoleOptions(draft.roleExpectation);
     dropdown("Contract role expectation",roles.map(([role])=>role),draft.roleExpectation,
      value=>{draft.roleExpectation=value;updateAnswer();},value=>roles.find(([role])=>role===value)?.[1]??contractRoleLabel(value));
     if(family!=="ONE_OFF")dropdown("Creative control",
      ["NONE","CONSULTATION","PROTECTED_FINISHES","FULL_APPROVAL"] as const,
      draft.creativeControl,value=>{draft.creativeControl=value;});
     const reply=el("section","ppw-deal-reply");reply.append(answer);
     if(talk.wants){
      const matters=el("p","ppw-contract-talk-want");
      matters.append(el("span","","What matters most"),el("strong","",wantLabel[talk.wants]));reply.append(matters);
     }
     negotiate.append(dealBlock("The deal",typeRow,typeHint,presetRow,timing),dealBlock("The money",panel),
      dealBlock("Their place",standing),minimumNotice,capacityNotice,reply,quote,managerNote,
      el("p","ppw-deal-hint","They decide at the end of the week, and they can still say no."));
     const send=btn("Send negotiated renewal",()=>{
      const numbers=[draft.termWeeks,draft.dateEntitlement,draft.weeklyGuarantee,
       draft.appearanceFee,draft.signingBonus];
      if(!numbers.every(v=>Number.isSafeInteger(v)&&v>=0)||
       draft.termWeeks<1||draft.termWeeks>52||
       draft.dateEntitlement<1||draft.dateEntitlement>104||
       (family==="EXCLUSIVE"&&draft.dateEntitlement!==draft.termWeeks)||
       (family!=="EXCLUSIVE"&&draft.dateEntitlement>2*draft.termWeeks)){
       error="Review the proposed duration, dates and payment values.";
       render();return;
      }
      if(family==="EXCLUSIVE"&&(c.renewalExclusiveTermLimit!=null?draft.termWeeks>c.renewalExclusiveTermLimit:c.nextTermHasOverlap)){
       error=c.name+" has another signed agreement covering the proposed term. Wait for that commitment to finish before offering exclusivity.";
       render();return;
      }
      const scheduleCap=c.renewalDateLimits?.[draft.termWeeks-1]??(c.nextTermServiceDensity==null?null:Math.max(0,
       Math.floor(Math.max(0,c.nextTermServiceDensity-.001)*draft.termWeeks)));
      if(family==="LIMITED_NON_EXCLUSIVE"&&scheduleCap!==null&&
       draft.dateEntitlement>scheduleCap){
       error=c.name+" can commit to at most "+scheduleCap+
        " dates alongside other signed agreements. Reduce the purchased dates.";
       render();return;
      }
      if(family==="EXCLUSIVE"&&exclusiveFloor!==null&&
       draft.weeklyGuarantee<exclusiveFloor){
       error="Exclusive terms for "+c.name+" require at least "+money(exclusiveFloor)+
        " per week. Increase the guarantee before sending the renewal.";
       render();return;
      }
      void action("negotiated:"+c.contractId,m=>port.negotiatedRenewal({
       ...m,personId:c.personId,sourceContractId:c.contractId,terms:draft}),
       "Renewal offer sent. The wrestler will respond at the end of the week.");
     },!editable());
     send.dataset.ppwAction="primary";negotiate.append(send);
     if(open)yourself.append(negotiate);
    }
    if(expirySection)body.append(expirySection);
    if(datesSection)body.append(datesSection);
    card.append(body);
    list.append(card);
   }
   if(!visible.length)list.append(el("p","ppw-muted ppw-contract-empty",
    !view!.roster.length?"No signed contracts yet. Recruit wrestlers through Talent Market.":
    filter==="ATTENTION"?"No contracts need attention. Your roster agreements are up to date.":
    "No contracts match this view."));
  }
  input.oninput=()=>{search=input.value;paint();};
  paint();
 }
 async function load(){
  const launch=!view&&!focusedPersonId?motionOpportunity(port.motionScope):undefined;
  working=true;render();
  const loadingHeader=root.firstElementChild;
  try{
   view=await port.load();error="";
   if(!focusApplied&&focusedPersonId){
    const person=view.roster.find(x=>x.personId===focusedPersonId&&
     (!focusedContractId||x.contractId===focusedContractId));
    if(person){deskTab="ROSTER";filter="ALL";search=person.name;
     openContracts.add(person.contractId);}
   }
   focusApplied=true;
  }
  catch(e){error=e instanceof Error?e.message:"Unable to load contract desk";}
  finally{
   working=false;
   if(!loadingHeader?.isConnected){launch?.cancel();return;}
   render();
   const promotion=port.motionScope?.promotionName;
   const contract=view?.roster.find(row=>row.contractId.startsWith("offer:")&&
    Math.abs(row.startWeekIndex-view!.currentWeekIndex)<=1&&
    view!.resolvedOffers.some(offer=>offer.status==="ACCEPTED"&&!offer.sourceContractId&&
     row.contractId==="offer:"+offer.offerId&&row.personId===offer.personId));
   if(launch&&contract&&promotion){
    const facts=[
     {label:"Term",value:title(contract.family)+" · "+(contract.expiresWeekIndex-contract.startWeekIndex+1)+" weeks"},
     ...(contract.family!=="EXCLUSIVE"?[{label:"Dates",value:contract.dateEntitlement+" dates · "+money(contract.appearanceFee)+" per appearance"}]:[]),
     ...(contract.weeklyGuarantee?[{label:"Weekly guarantee",value:money(contract.weeklyGuarantee)}]:[]),
     ...(contract.signingBonus?[{label:"Signing bonus",value:money(contract.signingBonus)}]:[]),
    ];
    launch.show(root.firstElementChild as HTMLElement,{id:"signing:"+contract.contractId,kind:"signing",label:"Contract signed",
     title:contract.name,description:"Officially signed to "+promotion+".",facts,artwork:()=>{
      const art=el("div","ppw-motion-signing-art");
      const logo=createPromotionLogo(promotionBrand(promotion).key,100);
      const person=createWrestlerPortrait(contract.name,220,contract.personId);
      if(logo)art.append(logo);
      if(person)art.append(person);
      return art.childElementCount?art:null;
     }});
   }else launch?.cancel();
  }
 }
 void load();
}
