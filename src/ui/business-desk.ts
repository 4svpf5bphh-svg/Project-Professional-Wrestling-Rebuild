import {takeTerritoryWarVisit} from "./territory-war-visit.js";
import type {TerritoryWarPort} from "./territory-war.js";
import {arenaPreferences} from "./arena-preferences.js";
import type {ArenaStyle} from "../domain/arena-style.js";
import {mountRatingsChallenges,type RatingsChallengePort} from "./ratings-challenge.js";
import {compareTouringStrategies} from "../domain/touring-forecast.js";
import {productionCards,touringCards} from "./event-comparisons.js";
import {factRows} from "./talent-facts.js";
import {producerSavingRate} from "../domain/staff-production.js";
import type {readStaffWorkspace} from "../db/staff-workspace.js";
import type {PlannerView} from "../db/planner-workspace.js";
import {sponsorBonusTerms} from "../domain/sponsor-performance.js";
import {activeRightHandCharacter,appendRightHand,rightHandLabel} from "./right-hand.js";
import {worldWorkspaceTabs} from "./world-workspace-tabs.js";
import {legacyArtwork} from "./legacy-artwork.js";
import {arenaPulseIcon} from "./arena-pulse-icons.js";
import {BALANCED_HOUSE_STYLE,HOUSE_STYLE_LABELS,PROMOTION_PHILOSOPHIES,type HouseStyle}
 from "../domain/promotion-house-style.js";
import type {BoardObjective} from "../db/board-seasons.js";
import type {SportingGoalKind} from "../db/promotion-sporting-goals.js";
import {activateWorkspaceRoot} from "./workspace-root.js";
import {confirmAction} from "./confirm-action.js";
import {promotionBrand} from "./broadcast-identity.js";
import {createPromotionLogo,fictionalPromotionLogoSources} from "./promotion-logo.js";
import type {readBusinessWorkspace} from "../db/business-workspace.js";
import {commercialCompanyName,COMMERCIAL_COMPANIES,broadcasterRatingTarget,networkExpectsWeeklyTv,partnerResponse,formatTvRating,
 commercialEntryRequirements,commercialRequiredShows,COMMERCIAL_TIER_RATING_TARGET}
 from "../domain/commercial-offers.js";
import {commercialPartnerBrand} from "./commercial-partner-identity.js";
import {assessPromotionSpendingPlan,type PromotionSpendingPlan}
 from "../domain/promotion-spending-plan.js";
import type {previewHumanPromotionRestructure} from "../db/human-promotion-restructuring.js";
import {recommendPromotionBudgets,type BudgetRisk} from "../domain/financial-adviser.js";
import {broadcasterReaction,broadcastScheduleLabel}
 from "../domain/broadcast-network-review.js";
import {annualExpansionTargets,originalAnnualTier,type PromotionTier} from "../domain/living-career.js";
import {dateAt} from "../domain/show-calendar.js";
export type BusinessView=Awaited<ReturnType<typeof readBusinessWorkspace>>;
export type RescueView=NonNullable<Awaited<ReturnType<typeof previewHumanPromotionRestructure>>>;
export interface BusinessPort{
 load():Promise<BusinessView>;
 loadTouringPlan?():Promise<PlannerView>;
 loadProductionStaff?():ReturnType<typeof readStaffWorkspace>;
 ratingsChallenges?:RatingsChallengePort;
 territoryWar?:TerritoryWarPort;
 signCommercial?(input:{requestId:string;expectedRevision:number;offerCode:string}):Promise<unknown>;
 setFeaturedAct?(input:{personId:string|null;requestId:string;expectedRevision:number}):Promise<unknown>;
 requestBroadcastDay?(input:{requestId:string;expectedRevision:number;dealId:string;requestedDay:number}):Promise<unknown>;
 setArenaStyle?(input:{style:ArenaStyle;requestId:string;expectedRevision:number}):Promise<unknown>;
 setHouseStyle?(input:{style:HouseStyle;requestId:string;expectedRevision:number}):Promise<unknown>;
 acceptCareerMove?(input:{targetPromotionId:string;requestId:string;expectedRevision:number;acceptMove:true}):Promise<unknown>;
 setBoardMandate?(input:{objective:BoardObjective|null;requestId:string;expectedRevision:number}):Promise<unknown>;
 setSportingGoal?(input:{goal:SportingGoalKind|null;targetWeeks:number;requestId:string;expectedRevision:number}):Promise<unknown>;
 setSpendingPlan?(input:PromotionSpendingPlan&{requestId:string;expectedRevision:number}):Promise<unknown>;
 previewRestructure?():Promise<RescueView|null>;
 openKayfabe?():void;
 restructure?(input:{requestId:string;expectedRevision:number}):
  Promise<{status:"APPLIED"|"REPLAYED"|"STALE";revision:number}>;
 openResults?(showId:string):void;
 openRoster?():void;openContracts?():void;openStaff?():void;
 openPane?(pane:BusinessRoutePane):void;
 openPromoterRelations?(trigger:HTMLElement):void;
 back?():void;
 backLabel?:string;
}
const el=(tag:string,cls="",content="")=>{
 const x=document.createElement(tag);x.className=cls;x.textContent=content;return x;
};
const button=(label:string,fn:()=>void,disabled=false)=>{
 const x=el("button","ppw-business-action",label) as HTMLButtonElement;
 x.type="button";x.disabled=disabled;x.onclick=fn;return x;
};
import {formatDollars as money} from "./money-format.js";
const tone=(n:number)=>n>=0?"ppw-positive":"ppw-negative";
function panel(title:string,cls=""){
 const section=el("section",("ppw-business-panel "+cls).trim());
 section.append(el("h2","",title));
 return section;
}
function disclosure(label:string,cls=""){
 const details=document.createElement("details");
 details.className=cls;
 details.append(el("summary","",label));
 return details;
}
function businessLink(label:string,route:string){
 const link=document.createElement("a");
 link.className="ppw-business-action";
 link.href="#/"+route;link.textContent=label;
 return link;
}
function filters<T extends string>(name:string,options:readonly (readonly [T,string])[],initial:T,
 select:(value:T)=>void){
 const group=el("div","ppw-business-filters");
 group.setAttribute("role","group");group.setAttribute("aria-label",name);
 const controls=new Map<T,HTMLButtonElement>();
 const update=(value:T)=>{
  for(const [id,control] of controls)control.setAttribute("aria-pressed",String(id===value));
  select(value);
 };
 for(const [id,label] of options){
  const control=button(label,()=>update(id));
  group.append(control);controls.set(id,control);
 }
 update(initial);
 return {group,update};
}
function businessTabs<T extends string>(name:string,options:readonly (readonly [T,string])[],initial:T,
 select:(value:T)=>void){
 const bar=el("div","ppw-business-tabs");
 bar.setAttribute("role","tablist");bar.setAttribute("aria-label",name);
 const pages=new Map<T,HTMLElement>();
 const controls=new Map<T,HTMLButtonElement>();
 const activate=(value:T,focus=false)=>{
  for(const [id,control] of controls){
   const active=id===value;
   control.tabIndex=active?0:-1;
   control.setAttribute("aria-selected",String(active));
   pages.get(id)!.hidden=!active;
   if(active&&focus)control.focus();
  }
  select(value);
 };
 for(const [index,[id,label]] of options.entries()){
  const key="ppw-business-"+id;
  const page=el("div","ppw-business-tab-panel");
  page.id=key;page.setAttribute("role","tabpanel");page.setAttribute("aria-labelledby",key+"-tab");
  const control=button(label,()=>activate(id,true));
  control.id=key+"-tab";control.setAttribute("role","tab");control.setAttribute("aria-controls",key);
  control.onkeydown=event=>{
   const last=options.length-1;
   const next=event.key==="ArrowLeft"?(index+last)%options.length:
    event.key==="ArrowRight"?(index+1)%options.length:event.key==="Home"?0:event.key==="End"?last:null;
   if(next===null)return;
   event.preventDefault();activate(options[next]![0],true);
  };
  pages.set(id,page);controls.set(id,control);bar.append(control);
 }
 activate(initial);
 return {bar,page:(id:T)=>pages.get(id)!,mount:(root:HTMLElement)=>root.append(bar,...pages.values()),activate};
}
export const businessRoutes={OVERVIEW:"business",FINANCES:"finances",COMMERCIAL:"commercials",STANDING:"business-standing",
 EVENTS:"business-events",ACTIVITY:"business-activity",TERRITORIES:"business-territories"} as const;
type BusinessRoutePane=keyof typeof businessRoutes;
/** Read-only company balance-sheet and verified event P&L, no invented revenues. */
export function mountBusinessDesk(root:HTMLElement,port:BusinessPort,
 initialPane:"OVERVIEW"|"FINANCES"|"RATINGS"|"COMMERCIAL"|"STANDING"|
 "ACTIVITY"|"EVENTS"|"TERRITORIES"="OVERVIEW"){
 let view:BusinessView|null=null,error="",loading=false,
  rescue:RescueView|null=null,rescueReviewed=false,rescueBusy=false,
  rescueReceipt:string|null=null,
  pane:"OVERVIEW"|"FINANCES"|"STANDING"|"ACTIVITY"|"EVENTS"|"TERRITORIES"|"COMMERCIAL"|"RATINGS"=initialPane,
  selectedRatingsRivalId:string|null=null,
  goalBusy=false,commercialBusy=false,commercialNotice="",requestingDayFor:string|null=null,
  chosenBroadcastDay=5,
  commercialKind:"BROADCAST"|"SPONSOR"="BROADCAST";
 let financeTab:"cash"|"spending"|"investment"="cash";
 let activityTab:"transactions"|"merchandise"|"featured"="transactions";
 let standingTab:"standing"|"board"|"identity"="standing";
 // A road week on Home opens straight on the map.
 let territoryTab:"war"|"markets"|"touring"=port.territoryWar&&takeTerritoryWarVisit()?"war":"markets";
 let eventFilter:"all"|"TV"|"PPV"="all";
 let selectedEventId:string|undefined;
 let territoryFilter:"all"|"home"|"contested"="all";
 let transactionFilter:"all"|"income"|"spending"="all";
 let boardBusy=false,featureBusy=false;
 let featurePersonId:string|null=null;
 let featureReceipt:{personId:string|null;revision:number;id:string}|null=null;
 let featureNotice="";
 async function saveFeaturedAct(personId:string|null){
  if(!view||!port.setFeaturedAct||featureBusy)return;
  const act=view.featuredAct?.options.find(option=>option.personId===personId);
  const expectedRevision=view.worldRevision;
  if(personId&&!act)return;
  if(!await confirmAction(act?
   "Commit "+money(act.cost)+" to promote "+act.name+" this booking week? Sales vary with audience fit and availability.":
   "Remove this week's featured-act commitment?",{
   title:act?"Feature "+act.name:"Cancel featured act?",confirm:act?"Commit spending":"Remove commitment",
  }))return;
  if(featureBusy)return;
  if(featureReceipt?.personId!==personId||featureReceipt.revision!==expectedRevision)
   featureReceipt={personId,revision:expectedRevision,id:crypto.randomUUID()};
  featureBusy=true;featureNotice="";error="";draw();
  try{
   const response=await port.setFeaturedAct({personId,expectedRevision,requestId:featureReceipt.id}) as {status:string};
   if(response.status==="STALE"){
    featureReceipt=null;await refresh();throw Error("The World changed. Review the campaign and try again.");
   }
   if(response.status!=="APPLIED"&&response.status!=="REPLAYED")throw Error("The campaign could not be confirmed.");
   featureReceipt=null;featurePersonId=null;
   await refresh();
   featureNotice=act?act.name+" is featured this booking week.": "Featured-act commitment removed.";
  }catch(err){error=err instanceof Error?err.message:"The featured act could not be saved";}
  finally{featureBusy=false;draw();}
 }
 let spendingDraft:PromotionSpendingPlan|null=null,spendingBusy=false,spendingNotice="";
 let selectedBudget:BudgetRisk|null=null;
 let styleBusy=false;
 let styleReceipt:{requestId:string;fingerprint:string}|undefined;
 async function refresh(){
  loading=true;draw();
  try{view=await port.load();error="";}
  catch(e){error=e instanceof Error?e.message:"Cannot load your finances";}
  finally{loading=false;draw();}
 }
 let arenaReceipt:{requestId:string;fingerprint:string}|undefined;
 async function saveArenaStyle(style:ArenaStyle){
  if(!view||!port.setArenaStyle)throw Error("Arena appearance cannot be updated.");
  const current=view,expectedRevision=current.worldRevision;
  const fingerprint=JSON.stringify([expectedRevision,style]);
  if(arenaReceipt?.fingerprint!==fingerprint)arenaReceipt={fingerprint,requestId:crypto.randomUUID()};
  const saved=await port.setArenaStyle({style,requestId:arenaReceipt.requestId,expectedRevision}) as {status:string;revision:number};
  if(saved.status==="STALE")throw Error("The World changed. Refresh before saving your appearance.");
  if(saved.status!=="APPLIED"&&saved.status!=="REPLAYED")throw Error("Save not confirmed. Try again.");
  current.arenaStyle=style;
  current.worldRevision=saved.revision;
 }
 async function saveHouseStyle(style:HouseStyle){
  if(!view||!port.setHouseStyle||styleBusy)return;
  const expectedRevision=view.worldRevision;
  const fingerprint=JSON.stringify([expectedRevision,style]);
  if(styleReceipt?.fingerprint!==fingerprint)styleReceipt={fingerprint,requestId:crypto.randomUUID()};
  styleBusy=true;error="";
  try{
   const result=await port.setHouseStyle({style,requestId:styleReceipt.requestId,expectedRevision}) as {status:string};
   if(result.status==="STALE"){styleReceipt=undefined;throw Error("The World changed. Refresh before setting the house style.");}
   if(result.status!=="APPLIED"&&result.status!=="REPLAYED")throw Error("House style could not be confirmed. Retry to recover the receipt.");
   await refresh();
  }catch(err){error=err instanceof Error?err.message:"House style could not be saved.";}
  finally{styleBusy=false;draw();}
 }
 async function acceptCareerOffer(){
  if(!view?.careerOffer||!port.acceptCareerMove||boardBusy)return;
  const offer=view.careerOffer;
  const consent=await confirmAction("Take control of "+offer.name+"? "+view.name+
   " will return to AI management with its contracts, records and finances.",
   {title:"Accept the new promotion?",confirm:"Accept career move"});
  if(!consent||boardBusy)return;
  boardBusy=true;error="";draw();
  try{
   const result=await port.acceptCareerMove({targetPromotionId:offer.promotionId,requestId:crypto.randomUUID(),
    expectedRevision:view.worldRevision,acceptMove:true}) as {status:string};
   if(result.status==="STALE")throw new Error("The World changed. Review the career offer again.");
   location.hash="#/home";location.reload();
  }catch(err){
   error=err instanceof Error?err.message:"The career move could not be completed.";
   boardBusy=false;draw();
  }
 }
 async function saveBoardMandate(objective:BoardObjective|null){
  if(!view||!port.setBoardMandate||boardBusy)return;
  const confirm=objective===null?"Withdraw mandate":"Accept mandate";
  const detail=objective===null?"Close this season’s mandate? You can choose a fresh one next year.":
   objective==="AUDIENCE"?"Set a season target based on crowd response and recent show form?":
    "Set a season target for weeks with a show, operating surplus and positive cash?";
  if(!await confirmAction(detail,{title:confirm+"?",confirm,destructive:objective===null}))return;
  if(boardBusy)return;
  boardBusy=true;error="";draw();
  try{
   const result=await port.setBoardMandate({objective,requestId:crypto.randomUUID(),expectedRevision:view.worldRevision}) as {status:string};
   if(result.status==="STALE")throw new Error("The World changed. Reopen Company Standing and review the board mandate.");
   await refresh();
  }catch(err){error=err instanceof Error?err.message:"The board mandate could not be saved.";}
  finally{boardBusy=false;draw();}
 }
 async function saveSportingGoal(goal:SportingGoalKind|null,targetWeeks:number){
  if(!view||!port.setSportingGoal||goalBusy)return;
  goalBusy=true;error="";
  try{
   const result=await port.setSportingGoal({goal,targetWeeks,requestId:crypto.randomUUID(),expectedRevision:view.worldRevision});
   if((result as {status?:string})?.status==="STALE")throw new Error("The World changed. Review your current sporting goal.");
   await refresh();
  }catch(err){error=err instanceof Error?err.message:"The sporting goal could not be saved.";}
  finally{goalBusy=false;draw();}
 }
 /** Offers sit far below the notice, so bring the outcome of a deal to you. */
 function showNotice(){
  root.querySelector(":scope > .ppw-alert")?.scrollIntoView({block:"center",behavior:"auto"});
 }
 /** Everything the player agrees to when they submit a commercial bid. */
 function commercialTerms(current:BusinessView,offerCode:string){
  const offer=current.commercialOffers.find(o=>o.code===offerCode);
  return offer?JSON.stringify([current.year,current.week,current.preparationWeek??null,current.tier,offer,
   current.commercialAgreements.filter(d=>d.kind===offer.kind).map(d=>[d.dealId,d.endWeekIndex,d.currentWeeklyIncome??d.weeklyIncome,d.airingDay,d.airingHour])]):null;
 }
 async function acceptCommercial(offerCode:string){
  if(commercialBusy||!port.signCommercial||!view)return;
  const term=COMMERCIAL_COMPANIES[offerCode];
  const currentWeek=(view.year-1)*52+view.week-1;
  const renewal=view.commercialAgreements.find(d=>d.offerCode===offerCode&&d.endWeekIndex===currentWeek);
  const slotDay=renewal?.airingDay??term?.preferredDay;
  const slotHour=renewal?.airingHour!=null?String(renewal.airingHour).padStart(2,"0")+":00":term?.airtime;
  const weekday=slotDay?
   ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"][slotDay-1]:null;
  const schedule=offerCode.startsWith("BROADCAST_")&&weekday?
   " Your regular TV shows will be fixed to "+weekday+" at "+slotHour+
   ". Move conflicting existing bookings before the agreement starts.":"";
  const proposed=view.commercialOffers.find(o=>o.code===offerCode);
  if(!proposed)return;
  const mandate=proposed.mandateTarget;
  const current=view.commercialAgreements.find(d=>d.kind===proposed.kind&&d.endWeekIndex===currentWeek);
  const comparison=current?" Current weekly income is "+money(current.currentWeeklyIncome??current.weeklyIncome)+".":"";
  if(!await confirmAction((term?.name??offerCode)+" · "+money(proposed.weeklyIncome)+" per week for "+
   proposed.termWeeks+" weeks."+comparison+schedule+
   (view.preparationWeek?" Bids close after preparation. A winning agreement starts in Week 1.":view.commercialMarketShared?" Your bid stays sealed until World Lock.":"")+
   (proposed.kind==="SPONSOR"?" "+proposed.obligation:"")+
   (proposed.kind==="BROADCAST"&&networkExpectsWeeklyTv(view.tier)?" They expect a show every week, and a week without one counts as missed. You can change how often your show runs in the Calendar.":"")+
   (mandate?" The 13-week mandate can reduce the guaranteed uplift or end the deal after notice.":"")+
   (current?" The next term starts after the current one ends.":""),{
    title:"Submit commercial offer?",confirm:"Submit offer",
   }))return;
  if(commercialBusy)return;
  commercialBusy=true;error="";commercialNotice="";draw();
  try{
   // Another player's move makes this bid stale without touching its terms.
   // Send it again only while the exact deal you agreed to is still on offer.
   const agreed=commercialTerms(view,offerCode);
   let receipt:{status?:string;result?:{accepted?:boolean;pending?:boolean}}={};
   for(let attempt=0;attempt<4;attempt++){
    receipt=await port.signCommercial({offerCode,requestId:crypto.randomUUID(),
     expectedRevision:view.worldRevision}) as typeof receipt;
    if(receipt.status!=="STALE")break;
    await refresh();
    if(error||commercialTerms(view,offerCode)!==agreed)break;
   }
   if(receipt.status==="STALE"){
    if(!error)error="Your bid was not submitted because the World changed. Review the updated offers and submit again when ready.";
   }else if(receipt.status==="APPLIED"||receipt.status==="REPLAYED"){
    await refresh();commercialNotice=receipt.result?.pending?
     (view.preparationWeek?"Bid sealed until Week 1.":"Private commercial offer submitted for this World Lock."):
     "Commercial agreement signed. It will settle with your normal weekly accounts.";
   }else error="The agreement was not accepted.";
  }catch(e){error=e instanceof Error?e.message:"Agreement could not be signed";}
  finally{commercialBusy=false;draw();showNotice();}
 }
 async function sendBroadcastDayRequest(dealId:string){
  if(commercialBusy||!port.requestBroadcastDay||!view)return;
  const current=view.commercialAgreements.find(x=>x.dealId===dealId);
  if(!current||current.kind!=="BROADCAST"||current.airingDay===chosenBroadcastDay)return;
  const dayName=["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"][chosenBroadcastDay-1];
  if(!await confirmAction("The network permits one approved day change per contract."+
   " Any unsubmitted TV cards will move with the slot and need to be marked ready again.",{
    title:"Request "+dayName+" from your network?",confirm:"Request change",
   }))return;
  commercialBusy=true;error="";commercialNotice="";draw();
  try{
   const response=await port.requestBroadcastDay({dealId,requestedDay:chosenBroadcastDay,
    requestId:crypto.randomUUID(),expectedRevision:view.worldRevision}) as
    {status?:string;result?:{networkResponse?:string}};
   if(response.status==="STALE"){
    await refresh();
    if(!error)error="Your request was not submitted. Review your broadcaster's updated terms and try again.";
   }else if(response.status==="APPLIED"||response.status==="REPLAYED"){
    requestingDayFor=null;await refresh();
    commercialNotice=response.result?.networkResponse??
     "Your broadcaster approved the new weekly TV day.";
   }else error="Your network did not approve the day change.";
  }catch(e){error=e instanceof Error?e.message:"The day-change request was refused.";}
  finally{commercialBusy=false;draw();showNotice();}
 }
 async function reviewRescue(){
  if(rescueBusy||!port.previewRestructure)return;
  rescueBusy=true;error="";draw();
  try{
   rescue=await port.previewRestructure();rescueReviewed=true;
   rescueReceipt=rescue?crypto.randomUUID():null;
  }catch(e){error=e instanceof Error?e.message:"Cannot review restructuring";}
  finally{rescueBusy=false;draw();}
 }
 async function approveRescue(){
  if(rescueBusy||!rescue||!rescueReceipt||!port.restructure)return;
  const names=rescue.releases.map(p=>p.name).join(", ");
  if(!await confirmAction("This changes weekly overhead and event cadence, withdraws pending offers"+
   (names?", and terminates contracts for "+names:"")+
   ". Contract settlements are paid immediately and the resulting changes are permanent.",{
    title:"Restructure "+view?.name+"?",confirm:"Confirm restructuring",destructive:true,
   }))return;
  rescueBusy=true;error="";draw();
  try{
   const outcome=await port.restructure({requestId:rescueReceipt,
    expectedRevision:rescue.worldRevision});
   if(outcome.status==="STALE"){
    rescue=null;rescueReviewed=false;rescueReceipt=null;
    error="Your World has changed. Review the restructuring plan again.";
   }else{
    rescue=null;rescueReviewed=false;rescueReceipt=null;
    await refresh();
   }
  }catch(e){error=e instanceof Error?e.message:"Restructuring was not applied";}
  finally{rescueBusy=false;draw();}
 }
 async function saveSpendingPlan(){
  if(!view||!port.setSpendingPlan||!spendingDraft||spendingBusy)return;
  const plan=spendingDraft;
  try{assessPromotionSpendingPlan(plan,{cash:view.cash,
   weeklyGuarantees:view.weeklyGuarantees});}
  catch(e){error=e instanceof Error?e.message:"Invalid spending allocations";draw();return;}
  spendingBusy=true;error="";spendingNotice="";draw();
  let accepted=false;
  try{
   const r=await port.setSpendingPlan({...plan,requestId:crypto.randomUUID(),
    expectedRevision:view.worldRevision}) as {status?:string};
   if(r.status==="STALE")throw new Error("The World changed. Review your limits again.");
   if(r.status!=="APPLIED"&&r.status!=="REPLAYED")
    throw new Error("Spending plan was not confirmed. Please review before retrying.");
   accepted=true;
   // A confirmed save is not enough: read back the authoritative figures.
   // Rendering must not re-create a draft from stale suggestions mid-refresh.
   const latest=await port.load();
   const saved=latest.spendingPlan;
   if(!saved||saved.weeklyWageLimit!==plan.weeklyWageLimit||
    saved.showTalentLimit!==plan.showTalentLimit||
    saved.cashReserve!==plan.cashReserve)
    throw new Error("The saved figures were not confirmed on refresh.");
   view=latest;spendingDraft=null;error="";
   spendingNotice="Your spending allocations are saved.";
  }catch(e){
   error=accepted?
    "The server accepted your spending plan, but the refreshed values could not be verified. Reload Business before submitting again.":
    e instanceof Error?e.message:"Spending plan was not saved";
  }finally{spendingBusy=false;draw();}
 }
 function metric(caption:string,value:string,additional=""){
  const card=el("div","ppw-business-metric");
  card.append(el("span","",caption),el("strong","",value));
  if(additional)card.append(el("small","",additional));
  return card;
 }
 function openPane(next:BusinessRoutePane){
  if(pane===next)return;
  if(port.openPane){port.openPane(next);return;}
  pane=next;
  draw();
 }
 function featuredActControl(business:BusinessView){
  const feature=business.featuredAct;
  const campaign=panel("Current featured act","ppw-business-featured");
  if(!feature){
   campaign.append(el("p","ppw-business-muted","Featured acts become eligible after recording merchandise sales."));
   return campaign;
  }
  if(feature.lastReceipt){
   const {name,year,week,receipt}=feature.lastReceipt;
   campaign.append(el("p","ppw-business-muted",(name??"Featured act")+" · Y"+year+" W"+week+" · "+
    (receipt.status==="UNAVAILABLE"?"Act unavailable · ":"")+money(receipt.net)+" net after outreach and fulfilment"));
  }
  if(feature.commitment)campaign.append(el("p","","This week · "+feature.commitment.name+" · "+money(feature.commitment.cost)));
  else campaign.append(el("p","ppw-business-muted","No commitment for this booking week."));
  const section=el("div","ppw-business-featured-stack");
  section.append(campaign);
  if(business.phase==="OPEN"&&port.setFeaturedAct&&feature.options.length){
   const editor=panel(feature.commitment?"Change featured act":"Choose a featured act","ppw-business-featured");
   const label=el("label","ppw-business-muted","Recent sellers");
   const select=el("select","ppw-business-action") as HTMLSelectElement;
   select.append(new Option("Choose a wrestler",""));
   for(const item of feature.options)
    select.append(new Option(item.name+" · "+money(item.cost),item.personId));
   select.value=featurePersonId??feature.commitment?.personId??"";
   select.disabled=featureBusy;
   label.append(select);
   editor.append(el("p","ppw-business-muted","One week of remote promotion. The cost is charged at settlement. An unavailable act brings in no extra sales."),label);
   const controls=el("div","ppw-business-actions");
   const save=button("Review commitment",()=>void saveFeaturedAct(select.value),featureBusy||!select.value);
   select.onchange=()=>{featurePersonId=select.value||null;save.disabled=!select.value;};
   controls.append(save);
   if(feature.commitment)campaign.append(button("Remove commitment",()=>void saveFeaturedAct(null),featureBusy));
   save.dataset.ppwAction="primary";
   editor.append(controls);section.append(editor);
  }else if(business.phase==="OPEN"&&port.setFeaturedAct&&feature.commitment){
   campaign.append(button("Remove commitment",()=>void saveFeaturedAct(null),featureBusy));
  }else if(business.phase!=="OPEN"){
   campaign.append(el("p","ppw-business-muted","Commitments can be changed when the next booking week opens."));
  }else{
   campaign.append(el("p","ppw-business-muted","No eligible sellers are available this week."));
  }
  if(featureNotice){const message=el("p","ppw-business-muted",featureNotice);message.setAttribute("role","status");campaign.append(message);}
  return section;
 }
 function draw(){
  activateWorkspaceRoot(root,"ppw-business");root.replaceChildren();
  const ratingsFocused=pane==="RATINGS";
  root.classList.toggle("ppw-business-ratings-focused",ratingsFocused);
  root.classList.toggle("ppw-business-approved",!ratingsFocused);
  const head=el("header","ppw-business-head");
  head.dataset.desk=pane;
  head.append(el("span","ppw-business-kicker",pane==="FINANCES"?"BUSINESS / FINANCES & ACCOUNTS":
   pane==="TERRITORIES"||pane==="COMMERCIAL"?"BUSINESS / DEALS & MARKETS":
    (view?.name??"PPW").toUpperCase()+" / COMMERCIAL DEPARTMENT"),
   el("h1","",pane==="OVERVIEW"?"Business Office":
    ({FINANCES:"Finances",COMMERCIAL:"Commercials",RATINGS:"Ratings War",
      STANDING:"Company Standing",ACTIVITY:"Financial Activity",
      EVENTS:"Event Accounts",TERRITORIES:"Territories"} as const)[pane]),
   el("p","ppw-business-muted",
    view?view.name+" · "+(view.homeMarketName?
      "Based in "+view.homeMarketName+" · ":"")+
      (view.preparationWeek?"Preparation":"Year "+view.year+" / Week "+view.week):
     "Your latest accounts, show takings and strength in each territory."));
  if(!ratingsFocused){
   if(port.back&&(port.backLabel||pane==="OVERVIEW"))
    head.prepend(button(port.backLabel??"← Back",()=>port.back?.()));
   else if(pane!=="OVERVIEW")head.prepend(button("← Business",()=>openPane("OVERVIEW")));
  }

  if(ratingsFocused){
   const returnNav=el("nav","ppw-ratings-war-return");
   returnNav.setAttribute("aria-label","Ratings War navigation");
   returnNav.append(button("← Business",()=>openPane("OVERVIEW")));
   root.append(returnNav);
  }else{
   root.append(head);
  }
  if(error){const notice=el("p","ppw-alert ppw-error",error);notice.setAttribute("role","alert");root.append(notice);}
  if(commercialNotice){const notice=el("p","ppw-alert ppw-success",commercialNotice);notice.setAttribute("role","status");root.append(notice);}
  if(!view){
   if(loading){const message=el("p","ppw-business-muted","Opening the Business Desk…");message.setAttribute("role","status");root.append(message);}
   else root.append(button("Retry",()=>void refresh()));
   return;
  }
  if(pane==="OVERVIEW"){
   const company=el("section","ppw-business-company ppw-business-office-balance");
   company.append(el("h2","","Operating position"),
    el("p","ppw-business-muted",[view.tier,view.financialDistress].filter(Boolean)
     .map(value=>value!.charAt(0)+value!.slice(1).toLowerCase()).join(" · ")));
   const facts=el("div","ppw-business-company-facts ppw-business-office-facts");
   for(const [label,value,net] of [
    ["Cash in the bank",view.cash,false],["Last settled week",view.lastWeeklyNet,true],
    ["Recurring margin",view.recurringMargin,true],
    ["Roster and staff / week",view.weeklyGuarantees+view.weeklyStaffPayroll,false],
   ] as const){
    const cell=el("div","ppw-business-company-fact");
    cell.append(el("small","",label),el("strong",net&&value!=null?tone(value):"",value==null?"—":money(value)));
    facts.append(cell);
   }
   company.append(facts);
   if(view.debt>0)company.append(el("p","ppw-business-muted","Outstanding debt · "+money(view.debt)));

   const desks=el("nav","ppw-business-desk-links ppw-business-office-nav");
   desks.setAttribute("aria-label","Business desks");
   for(const [destination,label,icon,description] of [
    ["FINANCES","Finances","coin","Cash & budgets"],["ACTIVITY","Activity","sliders","Merch & ledger"],
    ["EVENTS","Event Accounts","calendar","Show income"],["COMMERCIAL","Commercials","tv","TV & sponsors"],
    ["TERRITORIES","Territories","globe","Markets & growth"],["STANDING","Company Standing","crown","Board & goals"],
   ] as const){
    const link=el("a","ppw-business-desk-link") as HTMLAnchorElement;
    link.setAttribute("aria-label",label);
    link.append(arenaPulseIcon(icon),el("span","",label),el("small","",description));
    link.href="#/"+businessRoutes[destination];
    link.onclick=event=>{
     if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
     event.preventDefault();
     openPane(destination);
    };
    desks.append(link);
   }
   root.append(company,el("h2","ppw-business-section-label","Business desks"),desks);

   const attention=panel("Needs attention");
   const attentionLink=(label:string,detail:string,pane:BusinessRoutePane)=>{
    const link=businessLink(label,businessRoutes[pane]);
    link.className="ppw-business-attention";
    link.onclick=event=>{
     if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
     event.preventDefault();openPane(pane);
    };
    link.append(el("small","",detail),arenaPulseIcon("chev"));
    attention.append(link);
   };
   const review=view.commercialAgreements?.find(deal=>deal.kind==="BROADCAST")?.upcomingReview;
   if(review){
    const due=dateAt(review.week);
    attentionLink("Network review · Year "+due.year+", Week "+due.week,
     "Check delivery against your agreement","COMMERCIAL");
   }
   if(view.financialDistress&&view.financialDistress!=="HEALTHY")
    attentionLink("Financial position", "Review cash and upcoming commitments","FINANCES");
   if(attention.childElementCount>1)root.append(attention);
   appendRightHand(root,view.rightHand,"Finance advice");

   const signals=el("div","ppw-business-office-signals");
   const card=(title:string)=>{
    const node=el("section","ppw-business-panel");
    node.append(el("h2","",title));signals.append(node);
    return node;
   };
   const detail=(node:HTMLElement,text:string)=>node.append(el("p","ppw-business-muted",text));
   const broadcast=card("Broadcast & sponsors");
   const network=view.commercialAgreements?.find(deal=>deal.kind==="BROADCAST");
   const sponsor=view.commercialAgreements?.find(deal=>deal.kind==="SPONSOR");
   if(network){
    const stage=network.mandateProgress?.stage;
    const warning=stage==="WARNING"?"Mandate warning":stage==="PROBATION"?"Network probation":
     stage==="NOTICE"?"Contract notice":"";
    detail(broadcast,[commercialCompanyName(network.offerCode),warning].filter(Boolean).join(" · "));
    if(network.upcomingReview){
     const {required,remaining,completed,minimumEpisodes}=network.upcomingReview;
     if(completed+remaining<minimumEpisodes)
      detail(broadcast,"Too few episodes are scheduled for this window to change the agreement.");
     else if(remaining&&required<=remaining)
      detail(broadcast,required+" of "+remaining+" remaining episodes need to meet the rating target.");
     else if(required>remaining)
      detail(broadcast,"The remaining episodes cannot bring this window up to target.");
    }
   }else detail(broadcast,"No signed broadcaster");
   if(sponsor)detail(broadcast,commercialCompanyName(sponsor.offerCode)+
    (sponsor.lastBonus!=null?" · "+money(sponsor.lastBonus)+" earned last week":" · Sponsor"));
   const latestTv=view.shows?.find(show=>show.audience?.format==="TV"&&show.audience.householdRating!==null);
   const latestPpv=view.shows?.find(show=>show.audience?.format==="PPV"&&show.audience.ppvBuys!==null);
   if(latestTv?.audience?.householdRating!=null)
    detail(broadcast,"Latest TV rating · "+formatTvRating(latestTv.audience.householdRating));
   if(latestPpv?.audience?.ppvBuys!=null)
    detail(broadcast,"Latest PPV · "+latestPpv.audience.ppvBuys.toLocaleString("en-GB")+" buys");

   const retail=card("Merchandise");
   if(view.merchandise){
    const net=el("p","");
    net.append(el("strong",tone(view.merchandise.net),money(view.merchandise.net)),
     document.createTextNode(" net over four weeks"));
    retail.append(net);
    const leaders=view.merchandise.sellers.slice(0,2).map(seller=>seller.name);
    if(leaders.length)detail(retail,"Leading sellers · "+leaders.join(", "));
   }else detail(retail,"No recorded merchandise sales in the last four weeks.");
   retail.append(businessLink("View financial activity",businessRoutes.ACTIVITY));

   const production=card("Production & staffing");
   const productionCost=view.rollingFourWeeks?.byCategory.find(line=>line.category==="PRODUCTION_COST");
   if(productionCost)detail(production,"Production over four weeks · "+money(-productionCost.amount));
   detail(production,"Staff wages · "+money(view.weeklyStaffPayroll)+" / week");
   if(port.openStaff)production.append(button("Staff Office",()=>port.openStaff?.()));

   const territory=card("Territories");
   const home=view.territories?.find(market=>market.isHome);
   const strongest=view.territories?.filter(market=>!market.isHome)
    .reduce<(typeof view.territories)[number]|null>((best,market)=>
     best===null||market.liveStrength>best.liveStrength?market:best,null);
   if(home)detail(territory,home.name+" · Home market · "+Math.round(home.liveStrength)+" live strength");
   if(strongest)detail(territory,strongest.name+" · Strongest away market · "+Math.round(strongest.liveStrength)+" live strength");
   if(!home&&!strongest)detail(territory,"No recorded territory figures yet.");
   const planner=el("a","ppw-business-action","Compare venues") as HTMLAnchorElement;
   planner.href="#/planner";territory.append(planner);
   root.append(signals);
   return;
  }
  if(pane==="FINANCES"){
   const tabs=businessTabs("Finances",[["cash","Overview"],["spending","Spending"],["investment","Investment"]],
    financeTab,value=>{financeTab=value;});
   const overview=tabs.page("cash");
   const spending=tabs.page("spending");
   const investment=tabs.page("investment");
   const weeklyIncome=view.weeklyMediaIncome!=null&&view.weeklySponsorIncome!=null?
    view.weeklyMediaIncome+view.weeklySponsorIncome:null;
   const fixedWeekly=view.weeklyFixedOverhead!=null?
    view.weeklyFixedOverhead+view.weeklyGuarantees+view.weeklyStaffPayroll:null;
   const bank=el("section","ppw-finance-first");
   const financialHead=el("header","ppw-finance-heading");
   financialHead.append(el("h2","","Financial position"));financialHead.classList.add("ppw-v22-finance-status");
   if(view.financialDistress){
    const badge=el("span","ppw-finance-health",
     {HEALTHY:"Healthy",WATCH:"Watch",DISTRESSED:"Distressed",CRISIS:"Crisis"}[
      view.financialDistress]??view.financialDistress.replaceAll("_"," "));
    badge.dataset.health=view.financialDistress.toLowerCase();
    financialHead.append(badge);
   }
   bank.append(financialHead);
   const balance=el("div","ppw-finance-bank");
   balance.append(el("small","ppw-v22-treasury-label","Cash in the bank"),el("strong","",money(view.cash)));
   const cashFacts=el("div","ppw-finance-cash-facts");
   for(const [label,value] of [["Last settled week",view.lastWeeklyNet],["Recurring weekly margin",view.recurringMargin]] as const){
    const strip=el("div","ppw-v22-finance-margin");
    strip.append(el("span","",label),el("strong",value===null?"":tone(value),value===null?"Not reported":money(value)));
    cashFacts.append(strip);
   }
   balance.append(cashFacts);
   if(view.runwayWeeks!=null)balance.append(el("small","ppw-finance-runway",
    "Estimated runway · "+view.runwayWeeks.toFixed(1)+" weeks"));
   bank.append(balance);const recurring=el("h3","ppw-finance-group-label","Recurring weekly commitments");
   const snapshot=el("div","ppw-finance-snapshot");
   const item=(caption:string,figure:string,help:string)=>{
    const tile=el("div","ppw-finance-snapshot-tile");
    tile.append(el("span","",caption),el("strong","",figure),
     el("small","",help));return tile;
   };
   snapshot.append(
    item("Weekly income",weeklyIncome===null?"Not reported":money(weeklyIncome),
     "Confirmed network + sponsor"),
    item("Weekly commitments",fixedWeekly===null?"Not reported":money(fixedWeekly),"Wages, staff and overhead"));
   snapshot.classList.add("ppw-v22-finance-weekly");
   const recorded=panel("Recorded cash activity","ppw-v22-finance-recorded");
   const settled=el("div","ppw-finance-snapshot ppw-finance-settled");
   if(view.rollingFourWeeks)settled.append(
    item("Recent income",money(view.rollingFourWeeks.income),"Last four weeks"),
    item("Recent spending",money(view.rollingFourWeeks.spending),"Last four weeks"));
   if(view.debt>0)bank.append(el("p","ppw-finance-debt","Outstanding debt · "+money(view.debt)));
   const actions=el("div","ppw-finance-first-actions");
   actions.append(businessLink("Activity",businessRoutes.ACTIVITY),businessLink("Event accounts",businessRoutes.EVENTS));
   recorded.append(settled,actions);
   tabs.mount(root);
   tabs.bar.after(bank);
   const commitments=el("section","ppw-business-panel");
   commitments.append(recurring,snapshot);
   overview.append(commitments);
   const outlook=el("section","ppw-business-panel ppw-business-outlook");
   const outlookHeading=el("div","ppw-v22-outlook-head");outlookHeading.append(el("h2","","Six-week cash outlook"),el("small","","6 weeks · forecast"));outlook.append(outlookHeading);
   if(!view.outlook?.length){
    outlook.append(el("p","ppw-business-muted",view.phase==="OPEN"?
     "An outlook needs recorded weekly income and overheads.":
     "The outlook updates when the next booking week opens."));
   }else{
    outlook.append(el("p","ppw-business-muted",
     "Cash on current terms, including venue hire and base show costs on your calendar. Ticket sales, performance bonuses, appearance fees and unagreed renewals are variable. This scenario also leaves out staff production savings and travel for the cast."));
    const reserve=view.spendingPlan?.cashReserve??0;
   const points=[view.cash,...view.outlook.map(week=>week.afterPlannedShows)];
   const final=points.at(-1)!;
   const cashSummary=el("div","ppw-pulse-cash-summary");
   cashSummary.append(el("div","","End of week "+(view.outlook.at(-1)!.weekIndex%52+1)),el("strong","",money(final)),el("span",tone(final-view.cash),(final>=view.cash?"+":"−")+money(Math.abs(final-view.cash))+" vs today"));
   outlook.append(cashSummary);
   const trend=el("figure","ppw-business-cash-trend");
   trend.setAttribute("aria-label","Current cash "+money(points[0]!)+
    ". Projected cash after six weeks "+money(points.at(-1)!)+".");
   const plot=el("div","ppw-pulse-cash-chart");
   const low=Math.min(...points),high=Math.max(...points);
   const pad=Math.max(1,(high-low)*.15,Math.abs(high)*.0001);
   const bottom=low-pad,top=high+pad;
   const ns="http://www.w3.org/2000/svg";
   const svg=document.createElementNS(ns,"svg");svg.setAttribute("viewBox","0 0 320 116");svg.setAttribute("aria-hidden","true");
   const x=(index:number)=>12+296*index/Math.max(1,points.length-1);
   const y=(value:number)=>10+96*(top-value)/(top-bottom);
   const line=document.createElementNS(ns,"polyline");
   line.setAttribute("points",points.map((value,index)=>x(index)+","+y(value)).join(" "));
   line.setAttribute("fill","none");line.setAttribute("stroke","#76d6e6");line.setAttribute("stroke-width","2.6");svg.append(line);
   for(const [index,value] of points.entries()){
    const dot=document.createElementNS(ns,"circle");dot.setAttribute("cx",String(x(index)));dot.setAttribute("cy",String(y(value)));dot.setAttribute("r","3.3");dot.setAttribute("fill",index===points.length-1?"#e9c785":"#76d6e6");
    const title=document.createElementNS(ns,"title");title.textContent=(index===0?"Today":"Week "+(view.outlook[index-1]!.weekIndex%52+1))+" · "+money(value);dot.append(title);svg.append(dot);
   }
   const area=document.createElementNS(ns,"polygon");area.setAttribute("points",x(0)+",106 "+points.map((value,index)=>x(index)+","+y(value)).join(" ")+" "+x(points.length-1)+",106");area.setAttribute("fill","#76d6e620");svg.prepend(area);for(const y of [10,58,106]){const guide=document.createElementNS(ns,"line");guide.setAttribute("x1","8");guide.setAttribute("x2","312");guide.setAttribute("y1",String(y));guide.setAttribute("y2",String(y));guide.setAttribute("stroke","#3c6078");guide.setAttribute("stroke-dasharray","3 5");svg.prepend(guide);}plot.append(svg);
   const labels=el("div","ppw-pulse-chart-labels");labels.append(el("span","","Now"));
   for(const week of view.outlook)labels.append(el("span","","W"+(week.weekIndex%52+1)));
   plot.append(labels);
   const chartLabels=el("figcaption","ppw-business-cash-labels");
   chartLabels.append(el("span","","Today · "+money(points[0]!)),
    el("span","","Week "+(view.outlook.at(-1)!.weekIndex%52+1)+" · "+money(points.at(-1)!)));
   trend.append(plot,chartLabels);outlook.append(trend);
    const pressure=view.outlook.find(week=>week.afterPlannedShows<reserve);
    if(pressure){
     const date="Week "+(pressure.weekIndex%52+1);
     outlook.append(el("p","ppw-business-runway-warning",pressure.afterPlannedShows<0?
      "Cash could run short by "+date+" before ticket sales. Review booked venues and upcoming wages before adding costs.":
      "The show scenario falls below your "+money(reserve)+" cash reserve in "+date+". Review spending before adding commitments."));
    }
    const weeks=disclosure("View week-by-week outlook","ppw-business-breakdown");
    for(const week of view.outlook){
     const period=document.createElement("details");
     period.className="ppw-business-outlook-week";
     const date="Week "+(week.weekIndex%52+1)+" · Year "+(Math.floor(week.weekIndex/52)+1);
     const summary=el("summary","",date);
     summary.append(el("strong",tone(week.afterPlannedShows),money(week.afterPlannedShows)));
     period.append(summary);
     for(const [label,value] of [
      ["Recurring income",week.income],["Wrestler wages",week.wrestlerWages],
      ...(week.merchandise?[["Includes projected remote merchandise",week.merchandise] as const]:[]),
      ["Staff wages",week.staffWages],["Fixed overheads",view.weeklyFixedOverhead??0],
      ...(week.featuredActCost?[["Featured-act commitment",week.featuredActCost] as const]:[]),
      ["Cash after commitments",week.balance],["Venue hire this week if shows run",week.plannedVenueHire],
      ["Base production and travel if shows run",week.plannedBaseShowCosts??0]
     ] as const){
      const row=el("div","ppw-business-outlook-line");
      row.append(el("span","",label),el("strong","",money(value)));
      period.append(row);
     }
     weeks.append(period);
    }
    outlook.append(weeks);
    const planEvents=el("a","ppw-business-desk-link","Review venues in Show Planner") as HTMLAnchorElement;
    planEvents.href="#/planner";
    outlook.append(planEvents);
   }
   overview.append(outlook,recorded);
   const advice=recommendPromotionBudgets({
    cash:view.cash,debt:view.debt,
    weeklyMediaIncome:view.weeklyMediaIncome,
    weeklySponsorIncome:view.weeklySponsorIncome,
    weeklyFixedOverhead:view.weeklyFixedOverhead,
    weeklyStaffPayroll:view.weeklyStaffPayroll,
    weeklyGuarantees:view.weeklyGuarantees,
    recentShowAppearanceFees:view.shows[0]?.appearanceFees??0,
    recentShowTotalCost:view.shows[0]?.totalCost??null,
    recentShowGateRevenue:view.shows[0]?.gateRevenue??null,
    lastWeeklyNet:view.lastWeeklyNet
   });
   const plan=spendingDraft??view.spendingPlan??
    advice.scenarios.find(x=>x.id==="STABLE")!.plan;
   const budget=el("section","ppw-business-budget");
   budget.append(el("h2","","Set your spending limits"),
    el("p","ppw-business-muted",
     "Choose a budget, then adjust any figure. Your limits guide decisions, not block bookings."));
   const adviser=el("section","ppw-business-budget-adviser");
   const rh=activeRightHandCharacter(view.rightHand);
   adviser.append(el("strong","",rightHandLabel(rh,"Budget advice")),
    el("p","",advice.summary));
   const presets=el("div","ppw-business-budget-presets");
   presets.setAttribute("role","group");
   presets.setAttribute("aria-label",rightHandLabel(rh,"budget options"));
   const presetButtons=new Map<BudgetRisk,HTMLButtonElement>();
   for(const recommendation of advice.scenarios){
    const choice=button(recommendation.label,()=>{
     selectedBudget=recommendation.id;
     spendingDraft={...recommendation.plan};spendingNotice="";
     for(const [key,input] of inputByKey)input.value=String(spendingDraft[key]);
     for(const [id,node] of presetButtons)
      node.setAttribute("aria-pressed",String(id===selectedBudget));
     refreshPreview();
    });
    choice.className+=" ppw-business-budget-preset";
    choice.dataset.risk=recommendation.id;
    choice.setAttribute("aria-pressed",String(selectedBudget===recommendation.id));
    choice.append(el("small","",recommendation.description));
    choice.disabled=spendingBusy;
    presetButtons.set(recommendation.id,choice);presets.append(choice);
   }
   adviser.append(presets);
   budget.append(adviser);
   // Keep one authoritative money snapshot above. Budgets are optional player limits,
   // not extra accounts or funds reserved by the server.
   const fields=el("div","ppw-business-budget-fields");
   const inputByKey=new Map<keyof PromotionSpendingPlan,HTMLInputElement>();
   const preview=el("div","ppw-business-budget-preview");
   const save=button("Save spending plan",()=>void saveSpendingPlan());
   save.dataset.ppwAction="primary";
   const refreshPreview=()=>{
    try{
     const check=assessPromotionSpendingPlan(spendingDraft??plan,{
      cash:view!.cash,weeklyGuarantees:view!.weeklyGuarantees});
     preview.textContent="Weekly wages: "+money(view!.weeklyGuarantees)+
      " committed · "+(check.wageRoom>=0?money(check.wageRoom)+" available":
      money(-check.wageRoom)+" over your limit")+
      " · "+money(check.unreservedCash)+" cash above reserve.";
     preview.dataset.risk=String(check.wageRoom<0||check.reserveAtRisk);
     save.disabled=spendingBusy;
    }catch{preview.textContent="Enter non-negative amounts up to $1 billion.";save.disabled=true;}
   };
   for(const [label,key,help] of [
    ["Weekly wrestler wages","weeklyWageLimit","Guaranteed contract wages only"],
    ["Talent per show","showTalentLimit","Appearance-fee allowance per event"],
    ["Cash reserve","cashReserve","Money you intend to keep available"]
   ] as const){
    const field=el("label","ppw-business-budget-field");
    field.append(el("span","",label),el("small","",help));
    const input=document.createElement("input");input.type="number";
    input.min="0";input.max="1000000000";input.step="1000";
    input.inputMode="numeric";input.value=String(plan[key]);
    input.setAttribute("aria-label",label);
    input.oninput=()=>{spendingDraft={...(spendingDraft??plan),[key]:Number(input.value)};
     selectedBudget=null;spendingNotice="";
     for(const node of presetButtons.values())node.setAttribute("aria-pressed","false");
     refreshPreview();};
    input.disabled=spendingBusy;inputByKey.set(key,input);
    field.append(input);fields.append(field);
   }
   budget.append(fields,preview);
   if(spendingNotice)budget.append(el("p","ppw-business-budget-saved",spendingNotice));
   if(port.setSpendingPlan)budget.append(save);
   refreshPreview();
   const talent=panel("Talent costs");
   const talentActions=el("div","ppw-business-actions");
   if(port.openContracts)talentActions.append(button("Manage roster costs",()=>port.openContracts?.()));
   if(port.openRoster)talentActions.append(button("Explore wrestler signings",()=>port.openRoster?.()));
   talent.append(el("p","ppw-business-muted",money(view.weeklyGuarantees)+" in guaranteed talent wages each week."),
    talentActions);
   spending.append(budget,talent);
   if(view.financialDistress&&view.financialDistress!=="HEALTHY"){
    overview.prepend(el("p","ppw-business-runway-warning",view.financialDistress==="WATCH"?
     "Monitor cash and upcoming costs. Event takings vary.":
     "Your promotion is under sustained financial pressure. Review spending and show returns before adding commitments."));
   }
   if(view.runwayWeeks!==null&&view.runwayWeeks<10)
    overview.prepend(el("p","ppw-business-runway-warning","Estimated cash runway at the recent operating rate · "+
     view.runwayWeeks.toFixed(1)+" weeks."));
   if(view.administration){
    const plan=el("section","ppw-business-panel");
    const active=view.administration.sinceWeek!==null;
    plan.append(el("h2","",active?"Financial administration":"Insolvency warning"),
     el("p","ppw-business-muted",active?
      "New signing bonuses are paused. Choose a lower-cost venue where one is available. Existing deals are paid on schedule.":
      view.administration.lossWeeks+" consecutive insolvent operating weeks. Administration begins at six."),
     el("p","ppw-business-muted","Review weekly payroll and book a smaller venue to rebuild cash. "+
      "A positive cash balance and three sustainable operating weeks clear administration."));
    if(active)plan.append(el("strong","",view.administration.recoveryWeeks+" of 3 recovery weeks"));
    overview.append(plan);
   }
   const cards=el("section","ppw-business-grid");
   cards.append(metric("HOME TERRITORY",view.homeMarketName??"Not designated"),
    metric("BROADCAST REACH",view.mediaReach==null?"Not reported":
     Math.round(view.mediaReach).toLocaleString("en-GB")),
    metric("BASE WEEKLY OVERHEAD",view.weeklyFixedOverhead===null?
     "Not configured":money(view.weeklyFixedOverhead)),
    metric("WEEKLY CONTRACT WAGES",money(view.weeklyGuarantees)));
   overview.append(cards);
   const flow=el("section","ppw-business-panel");
   flow.append(el("h2","","Weekly commitments"),
    el("p","ppw-business-muted",
     "Recurring base only, not a promise of future profits. Upcoming show results and one-time contract costs are excluded."));
   for(const [label,n] of [
    ["Media income",view.weeklyMediaIncome],
    ["Sponsorship",view.weeklySponsorIncome],
    ["Fixed overhead",view.weeklyFixedOverhead===null?null:-view.weeklyFixedOverhead],
    ["Signed talent guarantees",-view.weeklyGuarantees],
    ["Talent office wages",-view.weeklyStaffPayroll]
   ] as const){
    const line=el("div","ppw-business-line");
    line.append(el("span","",label),el("strong","",n===null?"Not configured":money(n)));
    flow.append(line);
   }
   const total=el("div","ppw-business-line ppw-business-total");
   total.append(el("span","","Recurring margin before events and variable costs"),
    el("strong",tone(view.recurringMargin??0),
     view.recurringMargin===null?"Not configured":money(view.recurringMargin)));
   flow.append(total);
   const breakdown=disclosure("View weekly income and commitments","ppw-business-breakdown");
   breakdown.append(flow);commitments.append(breakdown);
   if((view.financialDistress==="DISTRESSED"||
      view.financialDistress==="CRISIS")&&port.previewRestructure){
    const panel=el("section","ppw-business-panel");
    panel.append(el("h2","","Financial recovery"),
     el("p","ppw-business-muted",
      "Your promotion is under sustained financial pressure. You remain in charge. Restructuring is a decision, not an automatic takeover."));
    if(!rescueReviewed){
     panel.append(button(rescueBusy?"Checking the accounts…":
      "Review restructuring options",()=>void reviewRescue()));
    }else if(!rescue){
     panel.append(el("p","ppw-business-muted",
      "An immediate restructuring is not due. Continue reviewing your commitments and trading position."));
    }else{
     panel.append(el("p","ppw-business-muted",
      "Stress: "+rescue.stressWeeks+" weeks · Minimum viable roster: "+
      rescue.minimumViableRoster+". These are the precise changes awaiting approval."));
     for(const [label,before,after] of [
      ["Weekly overhead",money(rescue.oldOverhead),money(rescue.newOverhead)],
      ["Normal show cadence",String(rescue.oldCadence)+" weeks",
       String(rescue.newCadence)+" weeks"]
     ] as const){
      const line=el("div","ppw-business-line");
      line.append(el("span","",label),
       el("strong","",before+" → "+after));panel.append(line);
     }
     if(rescue.releases.length){
      panel.append(el("h3","","Contracts to terminate"));
      for(const person of rescue.releases){
       const line=el("div","ppw-business-line");
       line.append(el("span","",person.name),
        el("strong","",money(person.settlement)+" settlement"));
       panel.append(line);
      }
     }else panel.append(el("p","ppw-business-muted",
      "Your current roster is already at or below its safe minimum. No contracts are being terminated."));
     const actions=el("div","ppw-business-actions");
     const approve=button(rescueBusy?"Applying…":"Approve restructuring",()=>void approveRescue());
     approve.dataset.ppwAction="destructive";
     actions.append(approve,
      button("Cancel",()=>{rescue=null;rescueReviewed=false;
       rescueReceipt=null;draw();}));
     panel.append(actions);
    }
    overview.append(panel);
   }
   appendRightHand(overview,view.rightHand,"Finance advice");
   const costs=panel("Investment commitments");
   const figures=el("div","ppw-finance-snapshot");
   figures.append(item("Staff payroll",money(view.weeklyStaffPayroll),"Per week"),
    item("Fixed overhead",view.weeklyFixedOverhead===null?"Not configured":money(view.weeklyFixedOverhead),"Per week"));
   const production=view.rollingFourWeeks?.byCategory.find(cost=>cost.category==="PRODUCTION_COST");
   if(production)figures.append(item("Production",money(-production.amount),"Last four weeks"));
   costs.append(figures);
   const presentation=panel("Production & broadcast");
   presentation.append(productionCards(port.loadTouringPlan,view.worldRevision),
    businessLink("Choose show production","planner"));
   if(port.loadProductionStaff){
    const staffing=panel("Production specialist");
    const analysis=el("div","ppw-finance-snapshot");
    analysis.setAttribute("aria-live","polite");
    const compare=button("Compare producer cost",()=>void (async()=>{
     compare.disabled=true;
     try{
      const roster=await port.loadProductionStaff!();
      if(roster.worldRevision!==view?.worldRevision)throw Error("The World changed. Refresh Finances before comparing.");
      const producer=roster.employees.find(member=>member.role==="PRODUCTION")??
       roster.market.filter(member=>member.role==="PRODUCTION").sort((a,b)=>b.craft-a.craft)[0];
      if(!producer)throw Error("No production specialist is currently available.");
      const saving=producerSavingRate(producer.craft);
      const historical=production?-production.amount:0;
      const gross=Math.round(historical*saving);
      analysis.replaceChildren(
       item("Producer",producer.name,(saving*100).toFixed(2)+"% production saving"),
       item("Weekly salary",money(producer.weeklySalary),"Staff payroll"),
       item("Four-week net estimate",money(gross-4*producer.weeklySalary),"Savings at recent production spend"),
       item("Weekly break-even",saving?money(Math.ceil(producer.weeklySalary/saving)):"No cost break-even","Production spend"));
     }catch(error){
      analysis.replaceChildren(el("p","ppw-business-muted",error instanceof Error?error.message:"Producer comparison unavailable."));
     }finally{compare.disabled=false;}
    })());
    staffing.append(compare,analysis);
    if(port.openStaff)staffing.append(button("Review in Staff Office",()=>port.openStaff?.()));
    presentation.append(staffing);
   }
   const choices=panel("Where to invest");
   for(const [title,description,action] of [
    ["Production & broadcast","Compare expected production and venue costs for your next show.",businessLink("Show Planner","planner")],
    ["Developmental Dojo","Review training places and trainer requirements.",businessLink("Talent Development","career")],
    ["Staff & infrastructure","Compare producer savings and ongoing staff wages.",port.openStaff?button("Staff Office",()=>port.openStaff?.()):null],
    ["Territory expansion","Compare local audiences and potential touring markets.",button("Territories",()=>openPane("TERRITORIES"))],
   ] as const){
    if(!action)continue;
    const choice=el("article","ppw-business-choice");
    choice.append(el("h3","",title),el("p","ppw-business-muted",description),action);
    choices.append(choice);
   }
   investment.append(costs,presentation,choices);
  }
  if(pane==="STANDING"){
   const tabs=businessTabs("Company Standing",[["standing","Standing"],["board","Board & Goals"],["identity","Identity"]],
    standingTab,value=>{standingTab=value;});
   tabs.mount(root);
   const section=tabs.page("standing");
   section.classList.add("ppw-business-standing");
   const boardPage=tabs.page("board");
   const identityPage=tabs.page("identity");
   const tierName=(tier:string)=>tier.charAt(0)+tier.slice(1).toLowerCase();
   const nextTier=originalAnnualTier(view.tier as PromotionTier,100);
   const target=annualExpansionTargets[view.tier as PromotionTier];
   const tier=panel("Current standing","ppw-business-standing-hero");
   tier.append(el("strong","ppw-business-tier-name",tierName(view.tier)+" promotion"));
   const growth=panel("Annual review","ppw-business-growth");
   const facts=el("dl","ppw-business-tier-facts");
   const fact=(label:string,value:string)=>{
    const row=el("div","");row.append(el("dt","",label),el("dd","",value));facts.append(row);
   };
   fact("Next tier",nextTier===view.tier?"Highest tier":tierName(nextTier));
   fact("Annual review","Year "+view.year+" · Week 52");
   if(view.financialDistress)fact("Financial health",tierName(view.financialDistress));
   const rules=el("div","ppw-business-tier-rules");
   rules.append(el("p","ppw-business-muted",nextTier===view.tier?
     "Defend your standing at the annual review.":
     "The annual review weighs show performance, live audiences, media reach and financial health."));
   if(target){
    const late=target.lateWeeks;
    const evidence=view.seasonAudience;
    const routes=el("div","ppw-business-expansion-routes");
    const route=(label:string,total:number|undefined,later:number|undefined,threshold:string,markets?:string)=>{
     const card=el("article","ppw-business-standing-card");
     card.append(el("h4","",label),el("p","",threshold));
     if(total!==undefined){
      const progress=document.createElement("progress");
      progress.max=target.weeks;progress.value=total;
      progress.setAttribute("aria-label",label+" qualifying weeks");
      card.append(el("strong","",total+" / "+target.weeks+" qualifying weeks"),progress);
     }
     card.append(el("small","ppw-business-muted",(later===undefined?
      "Needs "+late:later+" / "+late)+" qualifying weeks in Weeks 27–52."));
     if(markets)card.append(el("small","ppw-business-muted",markets));
     return card;
    };
    routes.append(route("Television",evidence?.tvWeeks,evidence?.lateTvWeeks,
     target.tvRating+" household rating or higher"),route("Live events",evidence?.liveWeeks,
     evidence?.lateLiveWeeks,target.attendance.toLocaleString("en-GB")+" in paid attendance or higher",
     (evidence?evidence.repeatLiveMarkets+" / ":"Needs ")+target.liveMarkets+
      " markets with qualifying gates in two different weeks."));
    rules.append(routes);
   }
   if(view.annualOverhead){
    if(view.annualOverhead.retained!==view.weeklyFixedOverhead)
     fact("Weekly overhead after review",money(view.annualOverhead.retained)+" at current tier");
    if(nextTier!==view.tier)
     fact("Weekly overhead if promoted",money(view.annualOverhead.expanded));
   }
   tier.append(facts);
   const home=view.territories.find(territory=>territory.isHome);
   const strongestAway=view.territories.filter(territory=>!territory.isHome)
    .sort((a,b)=>b.liveStrength-a.liveStrength)[0];
   const evidence=disclosure("Market & reach evidence","ppw-business-breakdown");
   const market=evidence.appendChild(el("dl","ppw-business-tier-facts"));
   for(const [label,value] of [
    [home?.name+" strength",home?.liveStrength],[home?.name+" loyalty",home?.loyalty],
    ["Broadcast reach",view.mediaReach],[strongestAway?.name+" strength",strongestAway?.liveStrength],
   ] as const){
    if(value==null)continue;
    const row=el("div","");
    row.append(el("dt","",label),el("dd","",Math.round(value)+" / 100"));market.append(row);
   }
   growth.append(rules);
   if(market.childElementCount)growth.append(evidence);
   if(view.financialDistress&&view.financialDistress!=="HEALTHY")growth.append(el("p","ppw-business-runway-warning",
    "The annual review requires healthy finances for a move up. Consolidating your home market can protect cash while you rebuild."));
   else rules.append(el("p","ppw-business-muted",
    "Run profitable shows where your following is strongest. A new market adds breadth to a promotion bid when it has hosted a show and built a local following."));
   section.append(tier,growth);
   const board=el("section","ppw-business-standing-card ppw-board-mandate");
   board.append(el("h3","","Board mandate"));
   const mandate=view.board;
   if(mandate){
    const status={ACTIVE:"In progress",TURNAROUND:"Turnaround",ACHIEVED:"Achieved",MISSED:"Missed",
     WITHDRAWN:"Withdrawn"}[mandate.status];
    const label=mandate.objective==="AUDIENCE"?"Crowd response of "+mandate.audienceFloor+" or higher":
     "Weeks with positive cash and non-negative operating result";
    const score=el("div","ppw-board-score");
    score.append(el("strong","",mandate.confidence+"/100"),
     el("span","","Year "+mandate.year+" · "+status));
    const current=mandate.year===view.year;
    const remaining=current?53-view.week:0;
    const need=Math.max(0,mandate.targetWeeks-mandate.qualifiedWeeks);
    board.append(score,el("p","ppw-business-muted",label),
     el("p","ppw-business-muted","Started Week "+mandate.startedWeek+" · Review Week 52"));
    if(current&&(mandate.status==="ACTIVE"||mandate.status==="TURNAROUND"))
     board.append(el("p","ppw-business-muted",need>remaining?
      "The current target is out of reach in the remaining "+remaining+" weeks.":
      need===0?"The qualifying target is met. The board reviews it in Week 52.":
      need+" qualifying weeks needed with "+remaining+" weeks to go."));
    const progress=document.createElement("progress");
    progress.max=mandate.targetWeeks;progress.value=mandate.qualifiedWeeks;
    progress.setAttribute("aria-label","Qualified weeks toward the board target");
    board.append(progress,el("p","",mandate.qualifiedWeeks+" of "+mandate.targetWeeks+" qualifying weeks"));
    if(current&&(mandate.status==="ACTIVE"||mandate.status==="TURNAROUND"))
     board.append(el("p","ppw-business-muted","Board confidence moves by 2 points per eligible week. The Week 39 review can reset a struggling target."));
   }
   if(port.setBoardMandate&&view.phase==="OPEN"&&mandate?.year!==view.year&&view.week<=39){
    const terms=view.boardTerms;
    board.append(el("p","ppw-business-muted","Choose one optional objective for the Week 52 review. Meeting it adds up to 1.5 points of business reputation."));
    if(terms)board.append(el("p","","Target "+terms.targetWeeks+" qualifying weeks."));
    const choices=el("div","ppw-business-expansion-routes");
    const audience=el("article","ppw-business-standing-card");
    audience.append(el("h4","","Audience"),
     el("p","ppw-business-muted",terms?
      "At least one show reaching "+terms.audienceFloor+"/100 crowd response that week.":
      "At least one show reaching the crowd response target based on recent form."),
     button("Accept audience mandate",()=>void saveBoardMandate("AUDIENCE"),boardBusy));
    const operations=el("article","ppw-business-standing-card");
    operations.append(el("h4","","Operating result"),
     el("p","ppw-business-muted","A show, positive company cash and a non-negative weekly operating result."),
     button("Accept operating mandate",()=>void saveBoardMandate("OPERATING_SURPLUS"),boardBusy));
    choices.append(audience,operations);board.append(choices);
   }else if(port.setBoardMandate&&view.phase==="OPEN"&&mandate?.year===view.year&&
    (mandate.status==="ACTIVE"||mandate.status==="TURNAROUND")){
    board.append(button("Withdraw mandate",()=>void saveBoardMandate(null),boardBusy));
   }
   if(board.childElementCount>1){
    board.classList.add("ppw-legacy-art-surface");
    board.prepend(legacyArtwork("boardroom"));
   }else board.append(el("p","ppw-business-muted","No current board mandate."));
   boardPage.append(board);
   if(port.setSportingGoal){
    const goal=view.sportingGoal;
    const now=(view.year-1)*52+view.week-1;
    const goalPanel=panel("Sporting goal","ppw-business-sporting-goal");
    goalPanel.append(el("p","ppw-business-muted","Set an optional 13-week challenge. Progress counts once per show week."));
    const text={TV:"A regular TV show with crowd response of 70 or higher",GATE:"An event with a positive margin"};
    const date=(index:number)=>{const {year,week}=dateAt(index);return "Year "+year+", Week "+week;};
    if(goal){
     const stillOpen=now<=goal.startWeekIndex+12;
     const progress=document.createElement("progress");progress.max=goal.targetWeeks;progress.value=goal.completedWeeks;
     progress.setAttribute("aria-label","Qualified weeks toward the sporting goal");
     goalPanel.append(el("p","",date(goal.startWeekIndex)+" to "+date(goal.startWeekIndex+12)),
      el("p","",text[goal.kind]),progress,el("p","",goal.completedWeeks+" of "+goal.targetWeeks+" qualifying weeks"),
      el("p","ppw-business-muted",goal.completedWeeks>=goal.targetWeeks?"Goal achieved.":
       stillOpen?(goal.startWeekIndex+13-now)+" weeks left.":"Goal ended."),
      button("Clear goal",()=>void saveSportingGoal(null,0),goalBusy||view.phase!=="OPEN"));
    }else{
     let kind:SportingGoalKind|null=null;
     const target=document.createElement("input");
     target.type="number";target.min="1";target.max="13";target.step="1";target.value="6";target.required=true;
     const field=el("label","","Qualifying weeks");field.append(target);
     const controls=el("div","ppw-sporting-goal-controls");
     const save=button("Set sporting goal",()=>{
      if(kind&&target.reportValidity())void saveSportingGoal(kind,target.valueAsNumber);
     },true);
     save.dataset.ppwAction="primary";
     const choices=el("div","ppw-business-goal-choices");
     choices.setAttribute("role","group");choices.setAttribute("aria-label","Sporting goal options");
     for(const [value,title,detail] of [
      ["TV","TV performance","Crowd response 70+"],["GATE","Live events","Positive event margin"]
     ] as const){
      const choice=button(title,()=>{
       kind=value;
       for(const control of choices.querySelectorAll("button"))
        control.setAttribute("aria-pressed",String(control===choice));
       save.disabled=false;
      },goalBusy||view.phase!=="OPEN");
      choice.append(el("small","",detail));choice.setAttribute("aria-pressed","false");
      choices.append(choice);
     }
     target.disabled=goalBusy||view.phase!=="OPEN";
     controls.append(choices,field,save);goalPanel.append(controls);
    }
    boardPage.append(goalPanel);
   }
   const offer=panel("Career opportunities");
   if(view.careerOffer){
    offer.append(el("h3","","Career offer · "+view.careerOffer.name),
     el("p","ppw-business-muted",tierName(view.careerOffer.tier)+" promotion · Available through Week "+
      view.careerOffer.expiresWeek));
    if(port.acceptCareerMove&&view.phase==="OPEN")
     offer.append(button("Review career move",()=>void acceptCareerOffer(),boardBusy));
   }else offer.append(el("p","ppw-business-muted","No promotion is currently offering you a position."));
   boardPage.append(offer);
   if(view.creativeIdentity){
    const identity=el("article","ppw-business-standing-card ppw-business-standing-hero");
    identity.append(el("span","","EARNED WRESTLING IDENTITY"),
     el("h3","",view.creativeIdentity.title),
     el("p","ppw-business-muted",view.creativeIdentity.description+
      " Based on "+view.creativeIdentity.sampleMatches+
      " matches across "+view.creativeIdentity.completedShows+" completed shows."));
    identityPage.append(identity);
   }else identityPage.append(el("p","ppw-business-muted",
    "Your in-ring identity emerges from completed matches."));
   if(port.setHouseStyle){
    const style=view.houseStyle;
    const panel=el("section","ppw-business-standing-card ppw-house-style");
    panel.append(el("h3","","House style"));
    const current=style?.current??BALANCED_HOUSE_STYLE;
    const styleDescriptions={workrate:"Technical execution",entertainment:"Recognisable stars",
     traditional:"Established stories",alternative:"Spectacle and risk"};
    panel.append(el("p","ppw-business-muted","Your blend changes crowd response when the card suits its tastes. Local markets and industry trends also shape audience reaction."));
    const guide=el("dl","ppw-business-tier-facts");
    for(const [key,label] of Object.entries(HOUSE_STYLE_LABELS) as [keyof HouseStyle,string][]){
     const item=el("div","");item.append(el("dt","",label),el("dd","",styleDescriptions[key]));guide.append(item);
    }
    panel.append(guide,el("span","ppw-business-muted","Current blend"));
    const labels=Object.entries(HOUSE_STYLE_LABELS) as [keyof HouseStyle,string][];
    panel.append(el("p","ppw-business-muted",labels.map(([key,label])=>label+" "+current[key]+"%").join(" · ")));
    const draft={...style?.target??current};
    const blendBar=(shares:HouseStyle,label:string)=>{
     const bar=el("div","ppw-house-blend");bar.setAttribute("role","img");
     const update=(value:HouseStyle)=>{
      bar.setAttribute("aria-label",label+": "+labels.map(([key,name])=>name+" "+(Number.isFinite(value[key])?value[key]:0)+"%").join(", "));
      for(const [key] of labels){const piece=bar.querySelector<HTMLElement>('[data-style="'+key+'"]');
       if(piece)piece.style.flexGrow=String(Math.max(0,Math.min(100,value[key]||0)));}
     };
     for(const [key] of labels){const piece=el("span","");piece.dataset.style=key;bar.append(piece);}
     update(shares);return {bar,update};
    };
    panel.append(blendBar(current,"Current house style").bar);
    const targetBlend=blendBar(draft,"Target house style");panel.append(el("span","ppw-business-muted","Target blend"),targetBlend.bar);
    if(style?.weeksRemaining)panel.append(el("p","ppw-business-muted",
     "Target: "+labels.map(([key,label])=>label+" "+draft[key]+"%").join(" · ")+
     ". Takes hold in "+style.weeksRemaining+(style.weeksRemaining===1?" week.":" weeks.")));
    else{
     panel.append(el("p","ppw-business-muted","Choose shares totaling 100%. Your audience shifts over eight weeks."));
     const total=el("p","ppw-house-style-total","Total 100%");
     total.setAttribute("aria-live","polite");
     const save=button("Preview style change",async()=>{
      const next={...draft};
      if(await confirmAction(labels.map(([key,label])=>label+" "+next[key]+"%").join(" · ")+
       ". The new blend takes hold over eight weeks.",{title:"Change the house style?",confirm:"Set house style"}))
       await saveHouseStyle(next);
     },styleBusy||view.phase!=="OPEN");
     save.dataset.ppwAction="primary";
     const baseline=JSON.stringify(current);save.disabled=true;
     const rows=el("div","ppw-house-style-controls");
     for(const [key,label] of labels){
      const row=el("div","ppw-house-style-row");row.dataset.style=key;
      const heading=el("span","",label);
      const input=document.createElement("input");input.type="number";input.min="0";input.max="100";
      input.step="1";input.value=String(draft[key]);input.setAttribute("aria-label",label+" (%)");
      const slider=document.createElement("input");slider.type="range";slider.min="0";slider.max="100";
      slider.step="1";slider.value=String(draft[key]);slider.setAttribute("aria-label",label+" share");
      const update=()=>{
       const sum=Object.values(draft).reduce((a,b)=>a+b,0);
       total.textContent=Number.isNaN(sum)?"Enter all four shares.":"Total "+sum+"%"+(sum===100?" · Ready":" · Adjust to 100%");
       targetBlend.update(draft);
       save.disabled=styleBusy||view?.phase!=="OPEN"||sum!==100||JSON.stringify(draft)===baseline||
        Object.values(draft).some(n=>!Number.isInteger(n)||n<0||n>100);
      };
      input.oninput=()=>{draft[key]=input.valueAsNumber;if(Number.isFinite(draft[key]))slider.value=String(draft[key]);update();};
      slider.oninput=()=>{draft[key]=slider.valueAsNumber;input.value=slider.value;update();};
      row.append(heading,input,slider);rows.append(row);
     }
     panel.append(rows);
     panel.append(total,save);
    }
    identityPage.append(panel);
    if(port.setArenaStyle)identityPage.append(arenaPreferences({name:view.name,style:view.arenaStyle,
     disabled:view.phase!=="OPEN",save:saveArenaStyle}));
   }
   if(view.philosophy){
    const profile=view.philosophy;
    const card=el("article","ppw-business-standing-card");
    card.append(el("h3","","Promotion philosophy"));
    for(const [key,label] of Object.entries(PROMOTION_PHILOSOPHIES)){
     const value=profile[key as keyof typeof profile];
     const progress=document.createElement("progress");
     progress.max=100;progress.value=value;progress.setAttribute("aria-label",label);
     card.append(el("p","ppw-business-muted",label+" · "+Math.round(value)+" / 100"),progress);
    }
    identityPage.append(card);
   }
   if(!view.standing){
    section.append(el("p","ppw-business-muted",
     "No company standing is recorded for this world."));
   }else{
    const score=el("div","ppw-business-standing-grid");
    for(const [label,value,description] of [
     ["Prestige",view.standing.prestige,"Your promotion's standing in the industry"],
     ["Fan reputation",view.standing.fanReputation,"Your reputation with wrestling fans"],
     ["Business reputation",view.standing.businessReputation,"Confidence in how the company operates"],
     ["Talent reputation",view.standing.talentReputation,"How wrestlers view the promotion"]
    ] as const){
     const tile=el("article","ppw-business-standing-card");
     tile.append(el("span","",label),
      el("strong","",value.toLocaleString("en-GB",{maximumFractionDigits:1})+" / 100"),
      el("small","",description));
     const meter=el("div","ppw-business-meter");
     const fill=el("span","");
     fill.style.width=Math.max(0,Math.min(100,value))+"%";
     meter.append(fill);tile.append(meter);score.append(tile);
    }
    const reputation=panel("Industry reputation");
    reputation.append(score,el("p","ppw-business-muted",
     view.standing.lastEvaluatedYear===0
      ?"Opening standing · first annual review has not taken place"
      :"Last evaluated: Year "+view.standing.lastEvaluatedYear));
    section.append(reputation);
   }
  }
  if(pane==="ACTIVITY"){
   const tabs=businessTabs("Financial Activity",[["transactions","Transactions"],["merchandise","Merchandise"],["featured","Featured Acts"]],
    activityTab,value=>{activityTab=value;});
   tabs.mount(root);
   const transactions=tabs.page("transactions");
   const retail=tabs.page("merchandise");
   const featured=tabs.page("featured");
   const overview=panel("Four-week activity");
   overview.append(el("p","ppw-business-muted","Settled receipts for this week and the previous three."));
   const figures=el("div","ppw-business-event-stats ppw-business-three-stats");
   figures.append(metric("Income",money(view.rollingFourWeeks.income)),metric("Spending",money(view.rollingFourWeeks.spending)));
   const net=metric("Net",money(view.rollingFourWeeks.net));
   net.querySelector("strong")!.classList.add(tone(view.rollingFourWeeks.net));figures.append(net);
   overview.append(figures);transactions.append(overview);

   const merchandise=panel("Merchandise performance");
   if(view.merchandise){
    const {gross,cost,featuredSpend,net,sellers}=view.merchandise;
    merchandise.append(el("strong","ppw-business-hero-figure "+tone(net),money(net)),
     el("p","ppw-business-muted","Net merchandise income · Last four weeks"));
    for(const [label,value] of [["Gross sales",gross],["Fulfilment",-cost],
     ...(featuredSpend?[["Featured-act promotion",-featuredSpend] as const]:[])] as const){
     const line=el("div","ppw-business-line");
     line.append(el("span","",label),el("strong",tone(value),money(value)));merchandise.append(line);
    }
    if(sellers.length){
     const leaders=panel("Top sellers");
     const max=Math.max(...sellers.map(seller=>seller.amount));
     for(const seller of sellers){
      const line=el("div","ppw-business-line");
      line.append(el("span","",seller.name),el("strong","",money(seller.amount)));
      const progress=document.createElement("progress");
      progress.max=max;progress.value=seller.amount;progress.setAttribute("aria-label",seller.name+" merchandise sales");
      leaders.append(line,progress);
     }
     retail.append(merchandise,leaders);
    }else retail.append(merchandise);
   }else{
    merchandise.append(el("p","ppw-business-muted","No recorded merchandise sales in the last four weeks."));
    retail.append(merchandise);
   }
   if(view.featuredAct){
    const preview=panel("Featured act");
    const commitment=view.featuredAct.commitment;
    preview.append(el("p","ppw-business-muted",commitment?commitment.name+" · "+money(commitment.cost)+" this week":
     "No commitment for this booking week."),
     button("View featured acts",()=>tabs.activate("featured",true)));
    retail.append(preview);
   }
   featured.append(featuredActControl(view));

   const labels:Record<string,string>={
    MEDIA_INCOME:"Broadcast income",SPONSOR_INCOME:"Sponsorship",
    DOJO_STIPEND:"Developmental stipends",DISCIPLINARY_FINE:"Talent disciplinary fine",PERFORMANCE_BONUS:"Commercial reward", TALENT_SHARING:"Talent sharing fees", PPV_REVENUE:"Net PPV revenue",
    FIXED_OVERHEAD:"Fixed overhead",STAFF_SALARY:"Staff salaries",
    STAFF_BUYOUT:"Staff contract buyouts",
    CONTRACT_GUARANTEE:"Talent guarantees",
    RESTRUCTURING_SETTLEMENT:"Contract restructuring settlements",
    CONTRACT_SIGNING_BONUS:"Signing bonuses",
    EXTRA_DATES:"Additional contract dates",APPEARANCE_FEE:"Appearance fees",
    GATE_REVENUE:"Ticket sales",VENUE_COST:"Venue hire",
    MERCHANDISE_SALES:"Merchandise sales",MERCHANDISE_COST:"Merchandise production & fulfilment",
    FEATURED_ACT_COST:"Featured-act promotion",PRODUCTION_COST:"Production",TRAVEL_COST:"Travel"
   };
   const name=(c:string)=>labels[c]??c.replaceAll("_"," ").toLowerCase();
   const categories=panel("Income & spending");
   for(const [label,type,total] of [["Income","income",view.rollingFourWeeks.income],
    ["Spending","spending",view.rollingFourWeeks.spending]] as const){
    const detail=disclosure(label,"ppw-business-breakdown ppw-business-ledger-group");
    detail.firstElementChild!.append(el("strong","",money(total)));
    const entries=view.rollingFourWeeks.byCategory.filter(entry=>type==="income"?entry.amount>=0:entry.amount<0);
    if(!entries.length)detail.append(el("p","ppw-business-muted","No matching entries for this period."));
    for(const entry of entries){
     const line=el("div","ppw-business-line");
     line.append(el("span","",name(entry.category)),el("strong",tone(entry.amount),money(entry.amount)));
     detail.append(line);
    }
    categories.append(detail);
   }
   categories.append(businessLink("View individual show accounts",businessRoutes.EVENTS));
   const recent=panel("Recent transactions");
   const ledger=el("div","ppw-business-ledger");
   const controls=filters("Filter recent transactions",[["all","All"],["income","Income"],["spending","Spending"]],
    transactionFilter,value=>{
     transactionFilter=value;ledger.replaceChildren();
     const entries=view!.recentTransactions.filter(entry=>value==="all"||(value==="income"?entry.amount>=0:entry.amount<0));
     if(!entries.length)ledger.append(el("p","ppw-business-muted","No matching transactions recorded."));
     for(const entry of entries){
      const line=el("div","ppw-business-line");
      line.append(el("span","",name(entry.category)+" · Y"+entry.year+" W"+entry.week),
       el("strong",tone(entry.amount),money(entry.amount)));
      ledger.append(line);
     }
    });
   recent.append(controls.group,ledger);transactions.append(categories,recent);
  }
  if(pane==="EVENTS"){
   const events=view.shows;
   const summary=panel("Event performance");
   if(!events.length){
    summary.append(el("p","ppw-business-muted","Your first show’s takings will appear here after the event."));
    root.append(summary);return;
   }
   const stats=el("div","ppw-business-event-stats");
   const total=(key:"gateRevenue"|"netResult"|"incrementalCash")=>
    events.reduce((sum,show)=>sum+show[key],0);
   stats.append(metric("Shows",String(events.length),"Latest "+events.length+" settled events"),
    metric("Gate takings",money(total("gateRevenue")),"Ticket receipts"));
   for(const [title,key,note] of [
    ["Event result","netResult","Before other company costs"],
    ["Cash effect","incrementalCash","Change to the company balance"],
   ] as const){
    const tile=metric(title,money(total(key)),note);
    tile.querySelector("strong")!.classList.add(tone(total(key)));stats.append(tile);
   }
   summary.append(stats);
   const chart=panel("Profit & loss by event","ppw-business-trend");
   const scroll=el("div","ppw-business-trend-scroll");
   scroll.setAttribute("role","group");scroll.setAttribute("aria-label","Event profit and loss");
   const bars=el("div","ppw-business-trend-bars");
   const max=Math.max(1,...events.map(show=>Math.abs(show.netResult)));
   const selected=el("div","ppw-business-event-preview");
   selected.setAttribute("aria-live","polite");
   const accounts=panel("Settled show accounts");
   const cards=new Map<string,HTMLDetailsElement>();
   const visibility=new Map<string,HTMLButtonElement>();
   const eventList=el("div","");
   const count=el("p","ppw-business-muted");
   count.setAttribute("aria-live","polite");
   const format=(show:typeof events[number])=>show.audience?.format??null;
   const picker=filters("Filter settled shows",[["all","All shows"],["TV","TV"],["PPV","PPV"]],
    eventFilter,value=>{
     eventFilter=value;
     let visible=0;
     for(const show of events){
      const match=value==="all"||format(show)===value;
      const card=cards.get(show.showId);
      if(card)card.hidden=!match;
      if(match)visible++;
     }
     count.textContent=visible?visible+(visible===1?" settled show":" settled shows"):"No settled shows match this filter.";
    });
   const openAccount=(show:typeof events[number])=>{
    if(eventFilter!=="all"&&eventFilter!==format(show))picker.update("all");
    const card=cards.get(show.showId);
    if(!card)return;
    card.open=true;
    card.querySelector("summary")?.focus();
    card.scrollIntoView({block:"nearest"});
   };
   const choose=(show:typeof events[number])=>{
    selectedEventId=show.showId;
    for(const [id,pick] of visibility)pick.setAttribute("aria-pressed",String(id===show.showId));
    const audience=show.audience;
    const certified=audience?.format==="TV"&&audience.householdRating!=null?
     formatTvRating(audience.householdRating)+" TV rating":audience?.format==="PPV"&&audience.ppvBuys!=null?
      audience.ppvBuys.toLocaleString("en-GB")+" PPV buys":null;
    selected.replaceChildren(el("span","ppw-business-muted",[format(show),"Y"+show.year+" W"+show.week].filter(Boolean).join(" · ")),
     el("strong",tone(show.netResult),money(show.netResult)),el("h3","",show.name),
     el("p","ppw-business-muted",[show.attendance.toLocaleString("en-GB")+" attended",certified].filter(Boolean).join(" · ")),
     button("Open event account ↓",()=>openAccount(show)));
   };
   for(const show of [...events].reverse()){
    const pick=el("button","ppw-business-trend-pick") as HTMLButtonElement;
    pick.type="button";
    pick.setAttribute("aria-label",show.name+", Year "+show.year+" Week "+show.week+", net "+money(show.netResult));
    pick.onclick=()=>choose(show);
    const plot=el("span","ppw-business-trend-plot");plot.setAttribute("aria-hidden","true");
    plot.append(el("span","ppw-business-trend-axis"));
    if(show.netResult){
     const column=el("span","ppw-business-trend-column "+
      (show.netResult>0?"ppw-business-trend-gain":"ppw-business-trend-loss"));
     column.dataset.format=format(show)??"";
     column.style.height=(Math.abs(show.netResult)/max*47)+"%";plot.append(column);
    }
    pick.append(plot,el("small","ppw-business-trend-week","W"+show.week));
    visibility.set(show.showId,pick);bars.append(pick);
   }
   scroll.append(bars);
   chart.append(scroll,selected);
   choose(events.find(show=>show.showId===selectedEventId)??events[0]!);
   accounts.append(picker.group,count,eventList);
   for(const show of events){
    const card=document.createElement("details");
    card.className="ppw-business-show";card.dataset.showId=show.showId;
    const summary=el("summary","");
    summary.append(el("strong","",show.name),
     el("span","ppw-business-muted",[format(show),"Y"+show.year+" W"+show.week,
      show.attendance.toLocaleString("en-GB")+" attended"].filter(Boolean).join(" · ")),
     el("b",tone(show.netResult),money(show.netResult)));
    if(show.audience?.format==="TV"&&show.audience.householdRating!==null){
     summary.append(el("span","ppw-business-audience-mini",
      formatTvRating(show.audience.householdRating)+" TV rating"));
    }else if(show.audience?.format==="PPV"&&show.audience.ppvBuys!==null){
     summary.append(el("span","ppw-business-audience-mini",
      show.audience.ppvBuys.toLocaleString("en-GB")+" PPV buys"));
    }
    card.append(summary);
    const body=el("div","ppw-business-show-detail");
    for(const [label,n] of [
     ["Gate revenue",show.gateRevenue],
     ...(show.ppvRevenue===undefined?[]:[["Net PPV distribution",show.ppvRevenue] as const]),
     ...(show.merchandiseGross===undefined?[]:[["Merchandise sales",show.merchandiseGross] as const,
      ["Merchandise fulfilment",-show.merchandiseCost!] as const]),
     ["Venue",-show.venueCost],
     ["Production",-show.productionCost],["Travel",-show.travelCost],
     ["Appearance fees",-show.appearanceFees],
     ["Total event costs",-show.totalCost],["Event result",show.netResult],
     ["Actual cash effect",show.incrementalCash]
    ] as const){
     const line=el("div","ppw-business-line");
     line.append(el("span","",label),el("strong","",money(n)));body.append(line);
    }
    body.append(el("p","ppw-business-muted",
     "Show profit or loss includes wrestler appearance fees already paid earlier in the World settlement. Cash effect shows only the amount posted when this event's remaining bills and ticket receipts settled. Use the overall weekly balance for your total company profit or loss."));
    if(port.openResults)body.append(button("Open broadcast results →",
     ()=>port.openResults?.(show.showId)));
    card.append(body);cards.set(show.showId,card);eventList.append(card);
   }
   picker.update(eventFilter);
   root.append(summary,chart,accounts);
   const active=visibility.get(selectedEventId!);
   if(active)scroll.scrollLeft=Math.max(0,active.offsetLeft+active.offsetWidth-scroll.clientWidth);
  }

  if(pane==="RATINGS"){
   // The existing bounded six-week competitor read is public certified World
   // audience data. All filters, head-to-head choices and graphs are local.
   const section=el("section","ppw-ratings-war-desk");
   section.dataset.kind="certified-tv";
   const header=el("header","ppw-ratings-war-head");
   header.append(el("span","ppw-business-kicker","PPW / INDUSTRY"),
    el("h2","","Ratings War"),
    el("p","ppw-business-muted",
     "TV broadcasts and audience history"));
   const status=el("span","ppw-v22-world-week","W"+view.week);status.dataset.phase=String(view.phase??"").toLowerCase();header.append(status);
   section.append(header);
   const relations=port.openPromoterRelations?button("Promoter Relations",()=>port.openPromoterRelations?.(relations!)):undefined;
   if(relations)relations.className="ppw-industry-button";
   section.append(worldWorkspaceTabs("ratings-war",relations));
   // Small human promotions compete for genuine attendance, exposure and
   // their circuit standing long before a network sells them a TV slot.
   const circuit=view.competition;
   const rivalry=el("section","ppw-ratings-circuit");
   rivalry.setAttribute("aria-label","Your primary promotion rival");
   rivalry.append(el("span","ppw-business-kicker","PRIMARY PROMOTION RIVAL"));
   if(circuit){
    rivalry.append(el("h3","",view.name+" vs "+circuit.name),
     el("p","ppw-ratings-circuit-sub",
      (circuit.humanManaged?"Human-managed":"AI-managed")+
       " · "+circuit.tier+
       (circuit.provisional?" · Provisional same-scale competitor":
        " · Reviewed Y"+(Math.floor(circuit.reviewedWeekIndex/52)+1)+" W"+
        (circuit.reviewedWeekIndex%52+1))));
    const metrics=el("div","ppw-ratings-circuit-metrics");
    const attendees=(n:number|null)=>n===null?"—":
     Math.round(n).toLocaleString("en-GB");
    const pair=(label:string,mine:string,theirs:string)=>{
     const entry=el("div","ppw-ratings-circuit-row");
     entry.append(el("span","",label),el("strong","",mine),
      el("strong","",theirs));return entry;
    };
    const names=el("div","ppw-ratings-circuit-labels");
    names.append(el("b","",view.name),el("b","",circuit.name));
    metrics.append(
     pair("Average attendance",attendees(circuit.ownAvgAttendance),
      attendees(circuit.rivalAvgAttendance)),
     pair("Shows",String(circuit.ownShowCount),
      String(circuit.rivalShowCount)),
     pair("Broadcast reach",
      circuit.ownReach===null?"—":String(circuit.ownReach),
      circuit.rivalReach===null?"—":String(circuit.rivalReach)));
    rivalry.append(names,metrics);
    if(circuit.ownAvgAttendance!==null&&circuit.rivalAvgAttendance!==null&&
     circuit.ownShowCount>0&&circuit.rivalShowCount>0){
     const difference=Math.round(
      circuit.ownAvgAttendance-circuit.rivalAvgAttendance);
     rivalry.append(el("p","ppw-ratings-circuit-status",
      difference===0?"Recent attendance is level.":
      difference>0?"You lead by "+difference.toLocaleString("en-GB")+
       " average attendees.":circuit.name+" leads by "+
       Math.abs(difference).toLocaleString("en-GB")+" average attendees."));
    }else rivalry.append(el("p","ppw-ratings-circuit-status",
     "Not enough attendance to compare yet."));
    if(circuit.targetName&&circuit.targetName!==circuit.name)
     rivalry.append(el("small","ppw-ratings-circuit-target",
      "NEXT COMPANY TO CATCH · "+circuit.targetName));
    rivalry.append(el("small","ppw-ratings-circuit-disclaimer",
     "Rolling 13-week circuit results. Real TV viewers only move "+
     "between programmes sharing an airtime."));
   }else rivalry.append(el("h3","","The circuit is taking shape"),
    el("p","ppw-ratings-circuit-status",
     "The first completed World week will establish your nearest rival."));
   // Preserve the original one-screen TV face-off on 320/390px when a
   // Show the peer's certified evidence even before the first World review.
   // The V22 face-off leads; circuit evidence remains below it.
   const ranking=view.competitorBroadcasts??[];
   const own=ranking.find(episode=>episode.isYours)??null;
   const others=ranking.filter(episode=>!episode.isYours);
   const explicitOpponent=selectedRatingsRivalId?
    others.find(episode=>episode.promotionId===selectedRatingsRivalId)??null:null;
   // A real circuit opponent is the default; never substitute the biggest
   // broadcaster (often WWE) merely because it leads the TV standings.
   // Without a saved or provisional peer, a certified same-slot opponent
   // is meaningful. Every other broadcaster remains selectable below.
   const slotRivals=others.filter(episode=>own&&episode.year===own.year&&
     episode.week===own.week&&episode.day===own.day&&
     episode.airingHour!==null&&episode.airingHour!==undefined&&
     episode.airingHour===own.airingHour&&
     (own.ratingsWarOpponents??0)>0&&(episode.ratingsWarOpponents??0)>0);
   const opponent=explicitOpponent??
    (circuit?others.find(episode=>episode.promotionId===circuit.promotionId)??null:
     slotRivals[0]??null);
   const recentRanking=ranking.filter(episode=>episode.isRecent!==false);
   const ownRank=recentRanking.findIndex(episode=>episode.isYours);
   const compare=el("section","ppw-ratings-war-faceoff");
   compare.setAttribute("aria-label","TV ratings comparison");
   const cards=el("div","ppw-ratings-war-faceoff-scores");
   const scoreCard=(name:string,rating:number|null,kind:"OWNER"|"RIVAL",showName?:string,transfer?:number|null)=>{
    const tile=el("div","ppw-ratings-war-score");tile.dataset.side=kind;
    const brand=promotionBrand(name);const mark=el("span","ppw-v22-ratings-crest",brand.key==="custom"&&/^[A-Z]{2,5}$/.test(name)?name:brand.mark);mark.setAttribute("aria-hidden","true");
    if(fictionalPromotionLogoSources[brand.key]){const logo=createPromotionLogo(brand.key,90);if(logo){logo.loading="eager";logo.onload=()=>mark.replaceChildren(logo);mark.append(logo);}}tile.append(mark);
    tile.append(el("span","",kind==="OWNER"?"YOUR PROMOTION":"CHALLENGER"),
     el("strong","ppw-ratings-war-promotion",name),
     el("b","ppw-ratings-war-rating",rating===null?"—":formatTvRating(rating)),
     el("small","",rating===null?"No recent TV result":showName??"Household rating"));
    if(rating!==null&&typeof transfer==="number")
     tile.append(el("small","ppw-ratings-war-raw","Before transfer · "+formatTvRating(rating-transfer)));
    return tile;
   };
   cards.append(scoreCard(own?.name??view.name,own?.householdRating??null,"OWNER",own?.showName,own?.ratingsWarChange),
    el("span","ppw-ratings-war-versus","VS"),
    scoreCard(opponent?.name??circuit?.name??"No matched challenger",
     opponent?.householdRating??null,"RIVAL",opponent?.showName,opponent?.ratingsWarChange));
   if(opponent?.humanManaged)
    cards.lastElementChild?.prepend(el("small","ppw-ratings-war-human-label",
     "HUMAN MANAGER"));
   compare.append(el("span","ppw-v22-rating-kicker",opponent&&slotRivals.includes(opponent)?
    "SAME BROADCAST SLOT · COMPARISON":"TV · COMPARISON"),cards);
   if(own&&opponent){
    const total=own.householdRating+opponent.householdRating;
    if(total>0){const split=el("div","ppw-v22-ratings-split");split.setAttribute("aria-hidden","true");const mine=el("i"),theirs=el("i");mine.style.flex=String(own.householdRating/total);theirs.style.flex=String(opponent.householdRating/total);split.append(mine,theirs);compare.append(split);}
    const difference=Math.round((own.householdRating-opponent.householdRating)*100)/100;
    const score=Math.abs(difference).toFixed(2).replace(/0$/,"");
    compare.append(el("p","ppw-ratings-war-result",difference===0?
     "Latest broadcasts are level on household rating.":
     difference>0?"You're ahead by "+score+" rating points.":
      opponent.name+" leads by "+score+" rating points."));
    if(difference===0)compare.querySelector(".ppw-ratings-war-result")?.classList.add("ppw-v22-rating-level");
    const stat=el("div","ppw-v22-rating-stat");stat.append(el("span","","Week "+own.week+" · TV rating"),el("b","",difference===0?"Level":difference>0?"+"+score:"−"+score));compare.append(stat);
    const chooser=button("Compare with "+opponent.name+" ▾",()=>{const target=section.querySelector<HTMLElement>(".ppw-ratings-war-leaderboard");target?.scrollIntoView({block:"start",behavior:"smooth"});});chooser.classList.add("ppw-v22-rating-chooser");compare.append(chooser);
    const sameWeek=own.year===opponent.year&&own.week===opponent.week;
    if(slotRivals.includes(opponent))
     compare.append(el("small","ppw-ratings-war-note",
      "HEAD-TO-HEAD · Same night, same broadcast hour. These ratings include audience competition."));
    else if(!sameWeek)
     compare.append(el("small","ppw-ratings-war-note",
      "Latest episodes aired in different weeks; this is not a same-slot result."));
    else compare.append(el("small","ppw-ratings-war-note",
      "Different broadcast slots. This is a standings comparison, not a live audience clash."));
    if((own.ratingsWarOpponents??0)>0&&typeof own.ratingsWarChange==="number"){
     const change=own.ratingsWarChange;
     compare.append(el("p","ppw-ratings-war-impact",
      change>0?"YOU GAINED "+formatTvRating(change)+" RATING POINTS IN YOUR AIRTIME BATTLE":
      change<0?"YOU LOST "+formatTvRating(Math.abs(change))+" RATING POINTS IN YOUR AIRTIME BATTLE":
      "NO NET AUDIENCE TRANSFER FOR YOUR LATEST BROADCAST"));
    }
   }else compare.append(el("p","ppw-ratings-war-result",
    circuit&&!opponent?
     circuit.name+" has no recent TV broadcast. Compare the "+
      "actual circuit attendance above, or select another broadcaster below.":
     "No same-slot TV challenger yet. Select a broadcaster "+
      "below to compare public TV standings."));
   section.append(compare);
   if(view.humanRatings?.length){
    const record=el("section","ppw-business-standing-card");
    record.append(el("h3","","Multiplayer rivalry record"));
    for(const peer of view.humanRatings){
     const row=el("div","ppw-ratings-rivalry-record");
     row.append(el("strong","",peer.name),
      el("p","",peer.wins+" wins · "+peer.losses+" losses · "+peer.draws+" draws"),
      el("small","ppw-business-muted",peer.lastWeek===null?"No comparable TV weeks yet":
       peer.streak===0?"Current streak · Draw":Math.abs(peer.streak)+(peer.streak>0?" consecutive wins":" consecutive losses")));
     record.append(row);
    }
    section.append(record);
   }
   if(own&&slotRivals.length>=2){
    const clash=el("section","ppw-ratings-circuit");
    clash.append(el("h3","","Your broadcast slot"));
    const ratings=el("ul","ppw-business-muted");
    for(const episode of [own,...slotRivals]){
     const shift=episode.ratingsWarChange??0;
     ratings.append(el("li","",episode.name+" · "+episode.householdRating.toFixed(2)+
      " TV · "+(shift>0?"+":"")+shift.toFixed(2)+" audience transfer"));
    }
    clash.append(ratings);section.append(clash);
   }
   if(view.ratingsEditorial){
    const edition=view.ratingsEditorial,editorial=el("aside","ppw-ratings-circuit ppw-ratings-editorial");
    editorial.append(el("span","ppw-business-kicker","WORLD TV WATCH · Y"+edition.year+" W"+edition.week),
     el("h3","",edition.headline??edition.title),el("p","ppw-business-muted",edition.summary));
    if(edition.commentary)editorial.append(el("small","ppw-business-muted","EDITORIAL OPINION"),el("p","",edition.commentary));
    section.append(editorial);
   }
   if(ownRank>=0){
    const position=el("p","ppw-ratings-war-standings",
     "YOUR POSITION  ·  #"+(ownRank+1)+" OF "+recentRanking.length+
     " RECENT BROADCASTERS");
    position.classList.add("ppw-v22-ratings-position");
   }
   const viewerCount=(n:number|null)=>n===null?"—":n.toLocaleString("en-GB");
   const audienceHistory=(name:string,episodes:NonNullable<typeof own>["history"],ownSeries=false)=>{
    const trend=el("section","ppw-ratings-war-trend");
    trend.append(el("h3","",ownSeries?"Your last six TV broadcasts":name+" · TV history"));
    if(!episodes.length){
     trend.append(el("p","ppw-business-muted","Your first TV broadcast will appear here."));
     return trend;
    }
    const table=el("table","ppw-ratings-war-audience");
    table.setAttribute("aria-label",name+" TV audience history");
    const head=el("thead"),headers=el("tr");
    for(const label of ["Broadcast","TV rating","Viewers","Change"]){
     const header=el("th","",label);header.setAttribute("scope","col");headers.append(header);
    }
    head.append(headers);table.append(head);
    const body=el("tbody");
    episodes.forEach((episode,index)=>{
     const previous=episodes[index+1]?.estimatedViewers;
     const viewers=episode.estimatedViewers;
     const change=viewers!==null&&typeof previous==="number"?viewers-previous:null;
     const row=el("tr");
     const show=el("th");show.setAttribute("scope","row");
     show.append(el("span","",episode.showName),el("small","","Y"+episode.year+" W"+episode.week));
     row.append(show,el("td","",formatTvRating(episode.householdRating)),
      el("td","",viewerCount(viewers)),
      el("td",change===null?"":change>0?"ppw-ratings-viewers-up":change<0?"ppw-ratings-viewers-down":"",
       change===null?"—":(change>0?"+":"")+viewerCount(change)));
     body.append(row);
    });
    table.append(body);trend.append(table);
    return trend;
   };
   const ownHistory=own?.history??view.shows.filter(show=>
    (show.bookingClass===undefined||show.bookingClass==="REGULAR")&&
    show.audience?.format==="TV"&&typeof show.audience.householdRating==="number").slice(0,6)
     .map(show=>({showId:show.showId,showName:show.name,year:show.year,week:show.week,
      householdRating:show.audience!.householdRating!,estimatedViewers:show.audience!.estimatedViewers}));
   const series=[{name:view.name,episodes:ownHistory,color:"#69d8ed"},...(opponent?.history?.length?[{name:opponent.name,episodes:opponent.history,color:"#e78c9c"}]:[])];
   const weeks=[...new Set(series.flatMap(s=>s.episodes.map(e=>e.year*52+e.week)))].sort((a,b)=>a-b);
   if(weeks.length){
    const panel=el("section","ppw-v22-ratings-chart");const chartHead=el("div","ppw-v22-chart-head");chartHead.append(el("h3","","Ratings trend"),el("small","ppw-business-muted","Recorded TV episodes"));panel.append(chartHead);
    const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg");svg.setAttribute("viewBox","0 0 320 152");svg.setAttribute("role","img");svg.setAttribute("aria-label","Recorded household television ratings history");
    const max=Math.max(.01,...series.flatMap(s=>s.episodes.map(e=>e.householdRating)))*1.15;
    const x=(week:number)=>36+(weeks.length===1?126:(week-weeks[0]!)*252/(weeks[weeks.length-1]!-weeks[0]!)),y=(rating:number)=>120-100*rating/max;
    const node=(tag:string,attrs:Record<string,string>,label?:string)=>{const n=document.createElementNS(ns,tag);for(const [key,value] of Object.entries(attrs))n.setAttribute(key,value);if(label!==undefined)n.textContent=label;svg.append(n);return n;};
    for(const ratio of [0,.5,1]){const pos=y(max*ratio);node("line",{x1:"36",x2:"288",y1:String(pos),y2:String(pos),stroke:"#37536a","stroke-dasharray":"3 5"});node("text",{x:"2",y:String(pos+3),fill:"#a6bacb","font-size":"9"},(max*ratio).toFixed(2));}
    for(const [i,week] of weeks.entries()){if(weeks.length>7&&i%2!==0&&i!==weeks.length-1)continue;node("text",{x:String(x(week)),y:"140",fill:"#abc1d1","font-size":"9","text-anchor":"middle"},"W"+((week-1)%52+1));}
    const legend=el("div","ppw-v22-ratings-legend");
    for(const s of series){const ordered=[...s.episodes].sort((a,b)=>a.year-b.year||a.week-b.week);
     if(ordered.length>1)node("polyline",{points:ordered.map(e=>x(e.year*52+e.week)+","+y(e.householdRating)).join(" "),stroke:s.color,fill:"none","stroke-width":"2.5","stroke-linejoin":"round"});
     for(const e of ordered){const dot=node("circle",{cx:String(x(e.year*52+e.week)),cy:String(y(e.householdRating)),r:"3",fill:s.color});const title=document.createElementNS(ns,"title");title.textContent=s.name+" · Y"+e.year+" W"+e.week+" · "+formatTvRating(e.householdRating);dot.append(title);}
     const key=el("span",""),swatch=el("i");swatch.style.background=s.color;key.append(swatch,el("span","",s.name));legend.append(key);
    }panel.append(svg,legend);section.append(panel);
   }
   if(ownRank>=0)section.append(el("p","ppw-ratings-war-standings","YOUR POSITION  ·  #"+(ownRank+1)+" OF "+recentRanking.length+" RECENT BROADCASTERS"));
   if(circuit)section.append(rivalry);
   const trend=audienceHistory(view.name,ownHistory,true);
   if(typeof view.averageTvRating==="number"&&view.recentTvEpisodes)
    trend.append(el("p","ppw-ratings-war-average",
     view.recentTvEpisodes+" recent broadcasts · "+formatTvRating(view.averageTvRating)+" average TV rating"));
   section.append(trend);
   if(opponent?.history?.length)section.append(audienceHistory(opponent.name,opponent.history));
   const board=el("section","ppw-ratings-war-leaderboard");
   board.append(el("h3","","The field"));
   if(!ranking.length)board.append(el("p","ppw-business-muted",
    "No TV broadcasts in the last six weeks."));
   const days=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
   // Display the current promotion even when outside the first seven.
   const shown=recentRanking.slice(0,7);
   for(const episode of [own,opponent])if(episode&&!shown.includes(episode))shown.push(episode);
   for(const episode of shown){
    const row=el("article","ppw-ratings-war-rival");
    if(episode.isYours)row.dataset.own="true";
    if(episode.humanManaged&&!episode.isYours)row.dataset.human="true";
    if(episode.promotionId===opponent?.promotionId)row.dataset.selected="true";
    const rank=recentRanking.indexOf(episode)+1;
    const description=el("div","ppw-ratings-war-rival-copy");
    description.append(el("strong","",(rank?"#"+rank+" · ":"")+episode.name+
     (episode.isYours?" · YOU":episode.humanManaged?" · HUMAN MANAGER":"")),
     el("small","",episode.showName+(episode.networkOfferCode?" · "+commercialCompanyName(episode.networkOfferCode):"")+" · "+(days[(episode.day??0)-1]??"Day unreported")+
      (typeof episode.airingHour==="number"?" "+String(episode.airingHour).padStart(2,"0")+":00":"")+
      " · Y"+episode.year+" W"+episode.week+
      (typeof episode.ratingsWarChange==="number"&&episode.ratingsWarChange!==0?
       " · WAR "+(episode.ratingsWarChange>0?"+":"−")+formatTvRating(Math.abs(episode.ratingsWarChange)):"")));
    const numbers=el("div","ppw-ratings-war-rival-number");
    numbers.append(el("b","",formatTvRating(episode.householdRating)),
     el("small","",episode.estimatedViewers===null?
      "Household rating":episode.estimatedViewers.toLocaleString("en-GB")+" viewers"));
    row.append(description,numbers);
    if(!episode.isYours){
     const choose=button("Compare",()=>{
      selectedRatingsRivalId=episode.promotionId;draw();
     });
     choose.classList.add("ppw-ratings-war-compare");
     choose.setAttribute("aria-label","Compare against "+episode.name);
     choose.setAttribute("aria-pressed",
      String(episode.promotionId===opponent?.promotionId));
     row.append(choose);
    }
    board.append(row);
   }
   section.append(board);
   const next=el("div","ppw-ratings-war-next");
   next.append(el("strong","","Turn ratings into better deals"),
    el("p","ppw-business-muted",
     "Audience and reach influence available broadcasters. Partners are exclusive in this World."));
   next.append(button("Networks & sponsors",()=>{
    commercialKind="BROADCAST";pane="COMMERCIAL";draw();
   }));
   if(port.ratingsChallenges)section.append(mountRatingsChallenges(port.ratingsChallenges));
   section.append(next);root.append(section);
  }
  if(pane==="COMMERCIAL"){
   const tabs=businessTabs("Commercials",[["BROADCAST","Networks & streaming"],["SPONSOR","Sponsors"]],
    commercialKind,value=>{commercialKind=value;});
   tabs.mount(root);
   const business=view;
   const renderPartnerDesk=(kind:typeof commercialKind)=>{
    const section=tabs.page(kind);
    section.classList.add("ppw-commercial-desk");
    const day=["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
    const now=(business.year-1)*52+business.week-1;
    if(business.preparationWeek)section.append(el("p","ppw-commercial-note","One sealed bid per category during preparation. Each partner chooses one promotion. Winning terms start in Week 1."));
    // MPR11.9: say how a contested partner decides, matching awardSealedCommercialBids.
    if(business.commercialMarketShared||business.preparationWeek)section.append(el("p","ppw-commercial-note ppw-commercial-tiebreak",
     "If more than one promotion bids for the same partner, the partner signs the best audience fit"+
     (kind==="BROADCAST"?": TV ratings first, then crowds and completed shows.":
      ": crowds, completed shows, TV ratings and PPV sales, weighted by what the sponsor values.")+
     " An exact tie is settled by a fixed World draw, never by who bid first. The terms themselves do not change."));
    for(const bid of business.commercialBids??[]){
     if(bid.kind!==kind)continue;
     const result=bid.status==="PENDING"?(business.preparationWeek?"Sealed until Week 1":"Sealed until World Lock"):
      bid.status==="SIGNED"?"Signed":bid.status==="EXPIRED"?"Expired":
      "Not signed · another promotion was a better audience fit, or an existing deal or show day ruled the bid out";
     section.append(el("p","ppw-commercial-note",
      (COMMERCIAL_COMPANIES[bid.offerCode]?.name??bid.offerCode)+" · "+result));
    }
    const audiencePanel=panel("Audience performance");
    // A rating belongs to the certified TV episode, not the show's 0–100
    // quality score. PPV purchases are reported separately.
    if(kind==="BROADCAST"){
     const episodes=business.shows.filter(show=>show.bookingClass==="REGULAR"&&show.audience?.format==="TV"&&
      show.audience.householdRating!==null).slice(0,6);
     const audience=el("section","ppw-commercial-market-trend");
     const latest=episodes[0];
     audience.append(el("small","","YOUR TV AUDIENCE"),
      el("strong","",latest?.audience?.householdRating!==null&&latest?
       formatTvRating(latest.audience!.householdRating!)+" · "+latest.name:
       "Awaiting a TV broadcast"));
     if(typeof business.averageTvRating==="number"&&business.recentTvEpisodes)
      audience.append(el("small","",
       business.recentTvEpisodes+" recent episodes · "+formatTvRating(business.averageTvRating)+
       " average household rating"));
     audiencePanel.append(audience);
    }
    const ppv=business.shows.find(s=>s.bookingClass==="PREMIUM"&&s.audience?.format==="PPV"&&
     typeof s.audience.ppvBuys==="number");
    if(ppv&&kind==="BROADCAST"){
     const premium=el("section","ppw-commercial-market-trend");
     premium.append(el("small","","YOUR PAY-PER-VIEW AUDIENCE"),
      el("strong","",ppv.audience!.ppvBuys!.toLocaleString("en-GB")+" PPV buys · "+ppv.name));
     if(business.averagePpvBuys!=null&&business.recentPremiumShows>1)premium.append(el("small","",
      Math.round(business.averagePpvBuys).toLocaleString("en-GB")+" average buys across "+business.recentPremiumShows+" recent PPVs"));
     audiencePanel.append(premium);
    }
    const current=business.commercialAgreements.filter(d=>d.kind===kind);
    const sponsorBonus=(code:string)=>{
     const terms=sponsorBonusTerms(code,business.tier);
     const fraction=(rate:number)=>new Intl.NumberFormat("en-GB",{style:"percent",maximumFractionDigits:1}).format(rate);
     const lines=[];
     if(terms.hardcoreRate)lines.push(fraction(terms.hardcoreRate)+" for a hardcore match");
     if(terms.crowd)lines.push(fraction(terms.crowd.rate)+" at "+terms.crowd.crowd+"/100 crowd response");
     if(terms.tv)lines.push(fraction(terms.tv.rate)+" at "+formatTvRating(terms.tv.target)+" TV rating");
     return lines.length?"Weekly performance bonus · "+lines.join(" · "):null;
    };
    if(kind==="BROADCAST"&&business.mandateCancellation)
     section.append(el("p","ppw-business-runway-warning",
      commercialCompanyName(business.mandateCancellation)+" ended its agreement after the cure period. Review new offers below."));
    const agreements=panel(kind==="BROADCAST"?"Broadcast agreement":"Sponsor agreement");
    if(!current.length)agreements.append(el("p","ppw-business-muted",
     kind==="BROADCAST"?"No signed network or streaming agreement.":"No signed sponsorship agreement."));
    for(const deal of current){
     const item=el("article","ppw-commercial-offer");
     item.append(commercialPartnerBrand(deal.offerCode));
     const voice=el("p","ppw-commercial-voice",deal.networkReview?
      broadcasterReaction(deal.networkReview):
      partnerResponse(deal.offerCode,{
       tier:business.tier,averageTvRating:business.averageTvRating,
       crowd:business.recentAverageCrowd,current:true
      }));
     const terms=disclosure("Current agreement terms","ppw-business-breakdown ppw-commercial-current-terms");
     terms.append(voice);
     if(deal.networkReview){
      const review=deal.networkReview;
      const status=review.status==="OFF_WEEK"?"SCHEDULED OFF WEEK":
       review.missedConsecutively>=3?"AT RISK":
       review.status==="OFF_SLOT"?"OFF-SLOT BROADCAST":
       review.status==="NO_TV"?"NO TV YET":
       review.status==="SHORT_PROGRAMME"?"SHORT PROGRAMME":
       review.status==="SLOT_OVERRUN"?"SLOT OVERRUN":
       review.programmeStatus==="MARGINAL"?"TIMING WARNING":
       review.status==="BELOW_TARGET"?"AUDIENCE BELOW TARGET":
       review.status==="WATCH"?"NEAR TARGET":
       review.status==="LEGACY"?"AUDIENCE NOT REPORTED":"ON TARGET";
      const line=el("div","ppw-commercial-partner-review");
      line.dataset.status=review.status==="OFF_WEEK"?"OFF_WEEK":
       review.missedConsecutively>=3?"warning":review.status;
      line.append(el("strong","",status),
       el("small","",review.status==="OFF_WEEK"?"Last week · No TV scheduled":
        review.rating===null?"Last week · Rating not reported":
        "Last week · "+formatTvRating(review.rating)+" TV / "+
         review.target.toFixed(2)+" partner target"));
      if(review.status==="OFF_WEEK")
       line.append(el("small","",review.missedConsecutively>0?
        "No new episode was due. Earlier missed broadcasts still count until delivery improves.":
        "No episode was due. The broadcaster reviews the next scheduled show."));
      else if(review.missedConsecutively>=2)
       line.append(el("small","",
        review.missedConsecutively+" consecutive missed network requirements"+
        (review.missedConsecutively>=3?
         " · Performance bonuses suspended until delivery improves":"")));
      else if(!review.bonusEligible)
       line.append(el("small","","Performance bonus not earned this week; guaranteed weekly income is unchanged"));
      if(review.status==="SHORT_PROGRAMME")line.append(el("small","",
       "Short broadcast · no network bonus. Deliver the next slot in full and hit the rating target to recover. Warnings at 3 and 5 consecutive misses."));
      if((review.slotWinStreak??0)>=2)line.append(el("small","",
       review.slotWinStreak+" consecutive broadcasts gained audience share against rival TV"));
      item.append(line);
     }
     const dealFacts=el("div","ppw-business-event-stats");
     dealFacts.append(metric("Weekly guarantee",money(deal.currentWeeklyIncome??deal.weeklyIncome)),
      metric("Time remaining",deal.endWeekIndex===now?"Final week":Math.max(0,deal.endWeekIndex-now+1)+" weeks",
       "Ends Y"+dateAt(deal.endWeekIndex).year+" W"+dateAt(deal.endWeekIndex).week));
     item.append(dealFacts);
     if(deal.mandateTarget){
      const progress=deal.mandateProgress;
      const state=progress?.stage??"ON_TRACK";
      const heading=state==="WARNING"?"Mandate warning":state==="PROBATION"?"Network probation":
       state==="NOTICE"?"Contract notice":"13-week network mandate";
      const mandate=el("div","ppw-commercial-partner-review");
      mandate.append(el("strong","",heading),
       el("small","",String(progress?.delivered??0)+" of "+String(progress?.scheduled??0)+
        " scheduled episodes have reached "+formatTvRating(deal.mandateTarget)+". Target is 75%."));
      if(progress?.scheduled){
       const delivery=document.createElement("progress");
       delivery.value=progress.delivered;delivery.max=progress.scheduled;
       delivery.setAttribute("aria-label","Scheduled episodes meeting the network mandate");
       mandate.append(delivery);
      }
      if(state==="WARNING")mandate.append(el("small","","Meet the target in the next review window to avoid probation."));
      if(state==="PROBATION"||state==="NOTICE")mandate.append(el("small","",
       "Probation pays half the guaranteed uplift. Meet the delivery target to restore full pay."));
      if(state==="NOTICE")mandate.append(el("small","",
       "The network can end the agreement after at least four weeks and two scheduled episodes unless delivery recovers."));
      const upcoming=deal.upcomingReview;
      if(upcoming){
       const reviewDate=dateAt(upcoming.week);
       mandate.append(el("small","","Next review · Year "+reviewDate.year+", Week "+reviewDate.week));
       if(upcoming.completed+upcoming.remaining<upcoming.minimumEpisodes)
        mandate.append(el("small","","There are too few scheduled episodes for this window to change your terms."));
       else if(upcoming.required>upcoming.remaining)
        mandate.append(el("small","","The remaining scheduled episodes cannot bring this window up to target."));
       else if(upcoming.remaining>0)
        mandate.append(el("small","",upcoming.required+" of "+upcoming.remaining+
         " remaining scheduled episodes need to meet the target."));
      }
      item.append(mandate);
     }
     if(deal.lastBonus!=null)item.append(el("p","ppw-commercial-status",
      money(deal.lastBonus)+" performance bonus earned last week"));
     const uplift=deal.weeklyIncome-deal.baselineIncome;
     terms.append(el("small","", "After the final week, recurring income returns to "+money(deal.baselineIncome)+" per week"+
      (uplift>0?" unless you sign a new deal. Plan for "+money(uplift)+" less per week.":".")));
     if(deal.kind==="SPONSOR"){
      terms.append(el("small","", "Sponsor preference · "+
       (COMMERCIAL_COMPANIES[deal.offerCode]?.preference??"Show performance determines bonuses")));
      const performance=sponsorBonus(deal.offerCode);
      if(performance)item.append(el("p","ppw-commercial-slot",performance));
     }
     if(deal.kind==="BROADCAST"&&typeof deal.airingDay==="number"&&typeof deal.airingHour==="number"){
      item.append(el("span","ppw-commercial-slot",
       "Your contracted TV night · "+(day[deal.airingDay-1]??"Weekly")+
        " at "+String(deal.airingHour).padStart(2,"0")+":00 · "+
        broadcastScheduleLabel(deal.regularSchedule)));
      if(!deal.weeklyTv&&networkExpectsWeeklyTv(business.tier))item.append(el("small","",
       "You are big enough for weekly TV now. This deal keeps its own schedule, but your next network will expect a show every week."));
      if(port.requestBroadcastDay&&deal.source==="HUMAN"){
       const open=requestingDayFor===deal.dealId;
       item.append(button(open?"Cancel day request":"Request a different broadcast day",()=>{
        requestingDayFor=open?null:deal.dealId;
        chosenBroadcastDay=deal.airingDay===5?4:5;draw();
       },commercialBusy));
       if(open){
        const selector=el("div","ppw-broadcast-day-options");
        selector.setAttribute("role","group");
        selector.setAttribute("aria-label","Requested broadcast day");
        for(let next=1;next<=7;next++){
         if(next===deal.airingDay)continue;
         const choose=button(day[next-1]!,()=>{
          chosenBroadcastDay=next;draw();
         },commercialBusy);
         choose.setAttribute("aria-pressed",String(chosenBroadcastDay===next));
         selector.append(choose);
        }
        item.append(selector);
        item.append(button(commercialBusy?"Requesting…":"Ask the network",()=>{
         void sendBroadcastDayRequest(deal.dealId);
        },commercialBusy));
       }
      }
     }
     item.append(terms);agreements.append(item);
    }
    section.append(agreements);
    if(audiencePanel.childElementCount>1)section.append(audiencePanel);
    const marketPanel=panel(kind==="BROADCAST"?"Network market":"Sponsorship market");
    const eligible=el("div","ppw-commercial-market-body");
    if(kind==="BROADCAST"&&business.foundingBroadcastRecovery&&!current.some(d=>d.endWeekIndex>now)){
     const count=business.foundingBroadcastRecovery.completedShows;
     marketPanel.append(el("p","ppw-commercial-world-note",count<3?
      "A missed opening TV deal is recoverable. Complete "+(3-count)+" more shows to meet the three-show regional TV entry requirement. Network crowd targets and exclusive availability still apply.":
      "Regional networks can now consider your live-show record. Review the available terms below; the crowd targets and exclusive market still apply."));
    }
    const brands=Object.entries(COMMERCIAL_COMPANIES)
     .filter(([code])=>code.startsWith(kind+"_"));
    // A signed deal gets priority over a catalogue of unavailable options.
    const market=document.createElement("details");
    market.className="ppw-commercial-market-browser";
    market.append(el("summary","ppw-commercial-market-trigger",
     "Explore other "+(kind==="BROADCAST"?"networks":"sponsors")));
    const marketBody=el("div","ppw-commercial-market-body");
    marketBody.append(el("p","ppw-commercial-world-note",
     "Partners are exclusive in this World. Stronger audiences attract better offers."));
    for(const [code,identity] of brands){
     if(current.some(d=>d.offerCode===code&&d.endWeekIndex>now))continue;
     const reserved=(business.partnerInventory??[]).find(d=>d.offerCode===code&&d.endWeekIndex>now);
     const offer=business.commercialOffers.find(d=>d.code===code);
     const qualified=(business.commercialQualified??business.commercialOffers).find(d=>d.code===code);
     const offeredReach=business.mediaReach==null?null:Math.min(100,
      business.mediaReach+(qualified?.reachIncrease??0));
     const item=el("article","ppw-commercial-offer");
     item.dataset.availability=reserved?"TAKEN":offer?"AVAILABLE":"LOCKED";
     item.append(commercialPartnerBrand(code));
     item.append(el("p","ppw-commercial-voice",partnerResponse(code,{
      tier:business.tier,reach:offeredReach,averageTvRating:business.averageTvRating,
      crowd:business.recentAverageCrowd,current:false,
      heldBy:reserved?.promotionName??null
     })));
     if(reserved){
      item.append(el("span","ppw-commercial-status",
       "Exclusive partner of "+reserved.promotionName+" · "+
       Math.max(0,reserved.endWeekIndex-now+1)+" weeks remaining"));
     }else if(current.some(d=>d.endWeekIndex>now)){
      item.append(el("span","ppw-commercial-status",
       "Your current "+(kind==="BROADCAST"?"network":"sponsor")+
       " agreement runs until expiry"));
     }else if(offer){
      item.append(el("strong","",money(offer.weeklyIncome)+"/week · "+
       offer.termWeeks+" weeks"));
      const ending=current.find(d=>d.endWeekIndex===now);
      if(ending){
       const currentPay=ending.currentWeeklyIncome??ending.weeklyIncome;
       item.append(factRows(["Current guarantee",money(currentPay)+"/wk"],
        ["Next guarantee",money(offer.weeklyIncome)+"/wk"],["Weekly difference",money(offer.weeklyIncome-currentPay)],
        ["Next term",offer.termWeeks+" weeks"],["Decision",business.commercialMarketShared?"Sealed bid":"Review terms"]));
      }
      const baseline=ending?.currentWeeklyIncome??ending?.weeklyIncome??(offer.kind==="BROADCAST"?business.weeklyMediaIncome:business.weeklySponsorIncome);
      if(!ending&&baseline!=null){
       const change=offer.weeklyIncome-baseline;
       item.append(el("small","",change===0?"Same income as your current weekly rate":
        money(Math.abs(change))+(change>0?" more":" less")+" each week for the term"));
      }
      if(offer.kind==="BROADCAST"){
       const renewal=ending?.offerCode===code?ending:undefined;
       const offeredDay=renewal?.airingDay??identity.preferredDay;
       const offeredHour=renewal?.airingHour===null||renewal?.airingHour===undefined?
        identity.airtime:String(renewal.airingHour).padStart(2,"0")+":00";
       const offerWeek=business.preparationWeek?0:now+Number(business.commercialMarketShared||!!ending);
       const signedRivals=(business.partnerInventory??[]).filter(agreement=>
        agreement.kind==="BROADCAST"&&agreement.offerCode!==renewal?.offerCode&&
        agreement.startWeekIndex<=offerWeek&&agreement.endWeekIndex>=offerWeek&&
        agreement.airingDay===offeredDay&&agreement.airingHour===Number(offeredHour.slice(0,2)));
       const facts=el("div","ppw-network-facts");
       const timing=el("div","ppw-network-timing");
       timing.append(arenaPulseIcon("tv"),el("strong","",(day[offeredDay-1]??"Weekly")+" · "+offeredHour),
        el("span","",identity.window==="PRIME"?"Prime time":identity.window==="OFF_PEAK"?"Off peak":"Fixed slot"));
       const measures=el("dl","");
       for(const [label,value] of [["Weekly review target",broadcasterRatingTarget(code,business.tier,offeredReach).toFixed(2)],
        ["Distribution reach","+"+Math.round(offer.reachIncrease)]]){
        const result=el("div","");result.append(el("dt","",label),el("dd","",value));measures.append(result);
       }
       const slot=el("p","ppw-network-occupancy",signedRivals.length?
        signedRivals.map(rival=>rival.promotionName).join(", ")+" already signed for this slot":
        "No rival network agreements in this slot");
       slot.dataset.occupied=String(!!signedRivals.length);
       facts.append(timing,measures,slot);
       item.append(el("span","ppw-network-open",business.commercialMarketShared?"Open to bids":"Open offer"),facts);
       if(networkExpectsWeeklyTv(business.tier))item.append(el("small","","Expects a show every week."));
       if(offer.renewalConfidence)item.append(el("small","",offer.renewalConfidence==="STRONG"?
        "Consistent delivery improved your renewal offer.":
        "Recent mandate warnings reduced your renewal offer."));
       if(offer.mandateTarget){
        const mandate=document.createElement("details");
        mandate.append(el("summary","ppw-commercial-slot",
         "13-week delivery mandate · "+formatTvRating(offer.mandateTarget)+" rating"),
         el("small","","At least 75% of scheduled episodes must air on time and meet this rating. After a warning, repeated misses can halve the uplift or end the deal."));
        item.append(mandate);
       }
      }else item.append(el("small","ppw-commercial-slot",identity.preference));
      if(offer.kind==="SPONSOR"){
       item.append(el("small","",offer.obligation));
       const terms=sponsorBonus(code);
       if(terms)item.append(el("small","",terms));
      }
      if(port.signCommercial){
       const sign=button(commercialBusy?"Negotiating…":ending?"Bid for next term":(business.preparationWeek?"Bid for ":"Sign ")+identity.name,
        ()=>void acceptCommercial(code));
       sign.dataset.ppwAction="primary";
       (sign as HTMLButtonElement).disabled=commercialBusy;
       item.append(sign);
      }
     }else{
      item.append(el("span","ppw-commercial-status",qualified?
       "Not available while another deal is signed":
       "Not approaching your promotion yet"));
      item.append(el("small","ppw-business-muted",identity.preference));
      const requirements=commercialEntryRequirements[code];
      if(!qualified&&requirements){
       const target=requirements.ratingRatio===undefined?null:
        (COMMERCIAL_TIER_RATING_TARGET[business.tier]??.25)*requirements.ratingRatio;
       item.append(el("small","", "Entry requirements · "+(commercialRequiredShows(code,!!business.foundingBroadcastRecovery)??requirements.shows)+" shows, "+
        requirements.crowd+" average crowd response"+
        (requirements.tiers?" · "+requirements.tiers.map(t=>t.toLowerCase()).join(" or ")+" tier":"")+
        (target!==null?" · "+target.toLocaleString("en-GB",{maximumFractionDigits:3})+
         " average TV rating when at least two recent TV results are available":"")));
      }
     }
     if(!reserved&&offer&&!current.some(deal=>deal.endWeekIndex>now))eligible.append(item);
     else marketBody.append(item);
    }
    if(eligible.childElementCount){
     marketPanel.append(el("h3","",current.length?"Next-term offers":"Available offers"),eligible);
    }else marketPanel.append(el("p","ppw-business-muted","No offers can be submitted for this term."));
    if(marketBody.childElementCount>1){market.append(marketBody);marketPanel.append(market);}
    section.append(marketPanel);
   };
   renderPartnerDesk("BROADCAST");renderPartnerDesk("SPONSOR");
  }
  if(pane==="TERRITORIES"){
   const war=el("section","ppw-war"),territoryPort=port.territoryWar;war.setAttribute("aria-label","Territory War");
   let warOpened=false;
   // The map is read when its tab opens, never with the rest of Business.
   const openWar=()=>{
    if(warOpened||!territoryPort)return;
    warOpened=true;
    void import("./territory-war.js").then(({mountTerritoryWar})=>{if(war.isConnected)mountTerritoryWar(war,territoryPort);})
     .catch(()=>{warOpened=false;war.replaceChildren(el("p","ppw-business-muted","The map didn't load. Open this tab again."));});
   };
   const tabs=businessTabs<"war"|"markets"|"touring">("Territories",[...(territoryPort?[["war","Territory War"] as const]:[]),
    ["markets","Your markets"],["touring","Touring strategy"]],territoryTab,value=>{territoryTab=value;if(value==="war")openWar();});
   if(territoryPort)tabs.page("war").append(war);
   tabs.mount(root);
   const markets=tabs.page("markets");
   const touring=tabs.page("touring");
   const territories=view.territories;
   const home=territories.find(market=>market.isHome);
   const outside=[...territories].filter(market=>!market.isHome).sort((a,b)=>b.liveStrength-a.liveStrength);
   const strongest=outside[0];
   const scale=(value:number)=>Math.round(value)+" / 100";
   const position=panel("Your home market","ppw-business-standing-hero");
   if(home){
    position.append(el("strong","ppw-business-tier-name",home.name));
    const figures=el("div","ppw-business-event-stats");
    figures.append(metric("Live strength",scale(home.liveStrength)),metric("Local loyalty",scale(home.loyalty)));
    position.append(figures);
   }else position.append(el("p","ppw-business-muted","No home market has been designated."));
   markets.append(position);
   const comparison=panel("Territory comparison");
   const marketList=el("div","");
   const cards=territories.map(t=>{
    const card=el("article","ppw-business-territory");
    card.append(el("h3","",t.name+(t.isHome?" · Home market":"")));
    if(t.strongestRival&&t.rivalLiveStrength!==null){
     const difference=Math.round(t.liveStrength-t.rivalLiveStrength);
     card.append(el("p","ppw-business-muted","Strongest local rival · "+t.strongestRival+
      " ("+scale(t.rivalLiveStrength)+") · "+
      (difference>0?"You lead by "+difference:difference<0?"They lead by "+(-difference):"Level strength")));
    }else card.append(el("p","ppw-business-muted","No active rival records local support."));
    for(const [label,value] of [["Awareness",t.awareness],["Live strength",t.liveStrength],["Loyalty",t.loyalty]] as const){
     const line=el("div","ppw-business-territory-row");
     line.append(el("span","",label),el("strong","",scale(value)));
     const track=el("div","ppw-business-meter");
     const fill=el("span","");
     fill.style.width=Math.min(100,Math.max(0,value))+"%";
     track.append(fill);line.append(track);card.append(line);
    }
    return {market:t,card};
   });
   const filter=filters("Filter territories",[["all","All markets"],["home","Home"],["contested","Contested"]],
    territoryFilter,value=>{
     territoryFilter=value;
     const matches=cards.filter(({market})=>value==="all"||
      (value==="home"?market.isHome:market.strongestRival&&market.rivalLiveStrength!==null));
     marketList.replaceChildren(...matches.map(({card})=>card));
     if(!matches.length)marketList.append(el("p","ppw-business-muted","No markets match this filter."));
    });
   comparison.append(filter.group,marketList,businessLink("Compare venues in Planner","planner"));
   markets.append(comparison);

   const posture=panel("Touring posture","ppw-business-standing-hero");
   posture.append(el("p","ppw-business-muted","Build a schedule show by show. Compare local demand, venue hire and travel before booking."));
   const positions=el("div","ppw-business-event-stats");
   if(home)positions.append(metric("Home market",home.name,scale(home.liveStrength)+" live strength"));
   if(strongest)positions.append(metric("Strongest away market",strongest.name,scale(strongest.liveStrength)+" live strength"));
   if(positions.childElementCount)posture.append(positions);
   const strategies=panel("Compare strategies");
   if(port.loadTouringPlan){
    const output=el("div","ppw-business-touring-forecasts");
    output.setAttribute("aria-live","polite");
    const compare=button("Compare the next four weeks",()=>void (async()=>{
     compare.disabled=true;
     output.replaceChildren(el("p","ppw-business-muted","Calculating from your scheduled dates and local markets…"));
     try{
      const plan=await port.loadTouringPlan!();
      if(!plan.eventFinance||plan.worldRevision!==view?.worldRevision)
       throw new Error("The schedule has changed. Refresh Business to compare current dates.");
      const recent=view.shows.filter(show=>(plan.year-show.year)*52+plan.week-show.week<=4);
      const events=plan.weeks.slice(0,4).flatMap(week=>week.scheduled.map(series=>{
       const premium=series.role==="PREMIUM";
       const comparable=recent.filter(show=>(show.bookingClass==="PREMIUM")===premium);
       const draft=week.shows.find(show=>show.showSeriesId===series.seriesId);
       return {weekIndex:(week.year-1)*52+week.week-1,eventType:series.eventType,premium,
        ticketStrategy:draft?.ticketStrategy??"STANDARD" as const,
        appearanceFees:Math.round(comparable.reduce((fees,show)=>fees+show.appearanceFees,0)/Math.max(1,comparable.length)),
        participants:0};
      }));
      const routes=compareTouringStrategies({context:plan.eventFinance,events,people:[],
       venues:plan.venues.map(venue=>({...venue,market:venue,local:venue,away:!venue.home})),
       visits:plan.eventFinance.recentLocalShows??[],premiumWeeks:plan.eventFinance.recentPremiumWeeks??[]});
      output.replaceChildren();
      if(!routes.length){
       output.append(el("p","ppw-business-muted","A scheduled show and eligible home and away venues are needed for a comparison."));
       return;
      }
      output.append(touringCards(routes,events),el("p","ppw-business-muted",
       "Scheduled dates · saved ticket strategy or Standard · Standard production. Base travel only, no cast draw. Appearance fees average the last four weeks by event type, or zero without receipts. Rivals and actual attendance can change the result. Choose venues in Planner."));
      compare.hidden=true;
     }catch(error){
      output.replaceChildren(el("p","ppw-business-muted",error instanceof Error?error.message:"Forecast unavailable."));
     }finally{compare.disabled=false;}
    })());
    strategies.append(compare,output);
   }
   strategies.append(businessLink("Plan your next show","planner"));
   touring.append(posture,strategies);
  }
 }
 void refresh();
 return {refresh,navigate:(next:typeof pane)=>{
  pane=next;selectedBudget=null;draw();
 },canNavigate:()=>!!view&&!loading&&!error&&!commercialBusy&&!featureBusy&&!rescueBusy&&!spendingBusy&&!spendingDraft&&!rescueReviewed&&!requestingDayFor};
}
