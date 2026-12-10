import {sponsorBonusTerms} from "../domain/sponsor-performance.js";
import {appendRightHand} from "./right-hand.js";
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
import {commercialCompanyName,COMMERCIAL_COMPANIES,broadcasterRatingTarget,partnerResponse,formatTvRating,
 commercialEntryRequirements,COMMERCIAL_TIER_RATING_TARGET}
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
 signCommercial?(input:{requestId:string;expectedRevision:number;offerCode:string}):Promise<unknown>;
 setFeaturedAct?(input:{personId:string|null;requestId:string;expectedRevision:number}):Promise<unknown>;
 requestBroadcastDay?(input:{requestId:string;expectedRevision:number;dealId:string;requestedDay:number}):Promise<unknown>;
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
  commercialKind:"BROADCAST"|"SPONSOR"="BROADCAST",
  spendingExpanded=false;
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
 let styleBusy=false,styleOpen=false;
 let styleReceipt:{requestId:string;fingerprint:string}|undefined;
 async function refresh(){
  loading=true;draw();
  try{view=await port.load();error="";}
  catch(e){error=e instanceof Error?e.message:"Cannot load your finances";}
  finally{loading=false;draw();}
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
   objective==="AUDIENCE"?"Set a season target based on certified crowd response and recent show form?":
    "Set a season target for weeks with a certified show, operating surplus and positive cash?";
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
  const mandate=view.commercialOffers.find(o=>o.code===offerCode)?.mandateTarget;
  if(!await confirmAction((schedule||
   "The offer will use the terms shown for this partner.")+
   (mandate?" The 13-week mandate can reduce the guaranteed uplift or end the deal after notice.":"")+
   (renewal?" The next term starts after the current one ends.":""),{
    title:"Submit commercial offer?",confirm:"Submit offer",
   }))return;
  commercialBusy=true;error="";commercialNotice="";draw();
  try{
   const result=await port.signCommercial({offerCode,requestId:crypto.randomUUID(),
    expectedRevision:view.worldRevision});
   const receipt=result as {status?:string;result?:{accepted?:boolean;pending?:boolean}};
   if(receipt.status==="STALE"){
    error="The World changed before you signed. Review current offers.";await refresh();
   }else if(receipt.status==="APPLIED"||receipt.status==="REPLAYED"){
    await refresh();commercialNotice=receipt.result?.pending?
     "Private commercial offer submitted for this World Lock.":
     "Commercial agreement signed. It will settle with your normal weekly accounts.";
   }else error="The agreement was not accepted.";
  }catch(e){error=e instanceof Error?e.message:"Agreement could not be signed";}
  finally{commercialBusy=false;draw();}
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
    error="The World changed. Review your broadcaster's terms and try again.";
    await refresh();
   }else if(response.status==="APPLIED"||response.status==="REPLAYED"){
    requestingDayFor=null;await refresh();
    commercialNotice=response.result?.networkResponse??
     "Your broadcaster approved the new weekly TV day.";
   }else error="Your network did not approve the day change.";
  }catch(e){error=e instanceof Error?e.message:"The day-change request was refused.";}
  finally{commercialBusy=false;draw();}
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
  if(!feature)return null;
  const campaign=el("details","ppw-business-pulse") as HTMLDetailsElement;
  campaign.open=Boolean(feature.commitment||featurePersonId||featureNotice||featureBusy);
  campaign.append(el("summary","","Feature an act"));
  if(feature.lastReceipt){
   const {name,year,week,receipt}=feature.lastReceipt;
   campaign.append(el("p","ppw-business-muted",(name??"Featured act")+" · Y"+year+" W"+week+" · "+
    (receipt.status==="UNAVAILABLE"?"Act unavailable · ":"")+money(receipt.net)+" net after outreach and fulfilment"));
  }
  if(feature.commitment)campaign.append(el("p","","This week · "+feature.commitment.name+" · "+money(feature.commitment.cost)));
  if(business.phase==="OPEN"&&port.setFeaturedAct&&feature.options.length){
   const label=el("label","ppw-business-muted","Recent certified sellers");
   const select=el("select","ppw-business-action") as HTMLSelectElement;
   select.append(new Option("Choose a wrestler",""));
   for(const item of feature.options)
    select.append(new Option(item.name+" · "+money(item.cost),item.personId));
   select.value=featurePersonId??feature.commitment?.personId??"";
   select.disabled=featureBusy;
   label.append(select);
   campaign.append(el("p","ppw-business-muted","One week of remote promotion. The cost is charged at settlement. An unavailable act brings in no extra sales."),label);
   const controls=el("div","ppw-business-actions");
   const save=button("Review commitment",()=>void saveFeaturedAct(select.value),featureBusy||!select.value);
   select.onchange=()=>{featurePersonId=select.value||null;save.disabled=!select.value;};
   controls.append(save);
   if(feature.commitment)controls.append(button("Remove commitment",()=>void saveFeaturedAct(null),featureBusy));
   campaign.append(controls);
  }else if(business.phase==="OPEN"&&port.setFeaturedAct&&feature.commitment){
   campaign.append(button("Remove commitment",()=>void saveFeaturedAct(null),featureBusy));
  }
  if(featureNotice){const message=el("p","ppw-business-muted",featureNotice);message.setAttribute("role","status");campaign.append(message);}
  return campaign;
 }
 function draw(){
  activateWorkspaceRoot(root,"ppw-business");root.replaceChildren();
  const ratingsFocused=pane==="RATINGS";
  root.classList.toggle("ppw-business-ratings-focused",ratingsFocused);
  const head=el("header","ppw-business-head");
  head.append(el("span","ppw-business-kicker",(view?.name??"PPW").toUpperCase()+" / COMMERCIAL DEPARTMENT"),
   el("h1","",pane==="OVERVIEW"?"Business Office":
    ({FINANCES:"Finances",COMMERCIAL:"Commercials",RATINGS:"Ratings War",
      STANDING:"Company Standing",ACTIVITY:"Financial Activity",
      EVENTS:"Event Accounts",TERRITORIES:"Territories"} as const)[pane]),
   el("p","ppw-business-muted",
    view?view.name+" · "+(view.homeMarketName?
      "Based in "+view.homeMarketName+" · ":"")+
      "Year "+view.year+" / Week "+view.week:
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
   if(pane==="FINANCES")appendRightHand(root,view?.rightHand,"Finance advice");
   if(pane!=="OVERVIEW"){
    const nav=el("nav","ppw-business-workspaces");
    nav.setAttribute("aria-label","Business workspaces");
    const groups=el("div","ppw-v22-business-tabs");
    const finance=["FINANCES","EVENTS","ACTIVITY"].includes(pane);
    const markets=["COMMERCIAL","TERRITORIES"].includes(pane);
    for(const [id,label,current] of [
     ["FINANCES","Finances & Accounts",finance],["COMMERCIAL","Deals & Markets",markets],["STANDING","Standing & Board",pane==="STANDING"]
    ] as const){
     const control=button(label,()=>openPane(id));
     if(current)control.setAttribute("aria-current","true");
     groups.append(control);
    }
    nav.append(groups);
    if(finance||markets){
     const tools=el("div","ppw-v22-business-tabs ppw-business-section-tabs");
     const peers=finance?[
      ["FINANCES","Finances"],["ACTIVITY","Activity"],["EVENTS","Events"]
     ] as const:[["COMMERCIAL","Deals"],["TERRITORIES","Territories"]] as const;
     for(const [id,label] of peers){
      const control=button(label,()=>openPane(id));
      if(pane===id)control.setAttribute("aria-current","page");
      tools.append(control);
     }
     if(finance){
      const box=el("a","ppw-business-action","Box office") as HTMLAnchorElement;
      box.href="#/planner";tools.append(box);
     }
     nav.append(tools);
    }
    root.append(nav);
   }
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
   for(const [destination,label] of [
    ["FINANCES","Finances"],["ACTIVITY","Activity"],["EVENTS","Event Accounts"],
    ["COMMERCIAL","Commercials"],["TERRITORIES","Territories"],["STANDING","Company Standing"],
   ] as const){
    const link=el("a","ppw-business-desk-link",label) as HTMLAnchorElement;
    link.href="#/"+businessRoutes[destination];
    link.onclick=event=>{
     if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
     event.preventDefault();
     openPane(destination);
    };
    desks.append(link);
   }
   root.append(company,desks);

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
     const {week,required,remaining,completed,minimumEpisodes}=network.upcomingReview;
     const due=dateAt(week);
     detail(broadcast,"Network review · Year "+due.year+", Week "+due.week);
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
   const campaign=featuredActControl(view);
   if(campaign)retail.append(campaign);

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
   appendRightHand(root,view.rightHand,"Finance advice");
   return;
  }
  if(pane==="FINANCES"){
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
   balance.append(el("small","ppw-v22-treasury-label","Cash in the bank"),el("strong","",money(view.cash)),el("small","ppw-v22-finance-context",view.name+" · Year "+view.year+", Week "+view.week));
   const marginStrip=el("div","ppw-v22-finance-margin");marginStrip.append(el("span","","Recurring weekly margin"),el("strong",view.recurringMargin===null?"":tone(view.recurringMargin),view.recurringMargin===null?"Not reported":money(view.recurringMargin)));balance.append(marginStrip);
   if(view.runwayWeeks!=null)balance.append(el("small","ppw-finance-runway",
    "Estimated runway · "+view.runwayWeeks.toFixed(1)+" weeks"));
   bank.prepend(balance);const recurring=el("h3","ppw-finance-group-label","Recurring weekly commitments");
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
   const recorded=el("section","ppw-business-panel ppw-v22-finance-recorded");recorded.append(el("h3","ppw-finance-group-label","Recorded cash activity"));
   const settled=el("div","ppw-finance-snapshot ppw-finance-settled");
   settled.append(item("Last week net",view.lastWeeklyNet===null?"Not settled":
    money(view.lastWeeklyNet),"Weekly settlement"));
   if(view.rollingFourWeeks)settled.append(
    item("Recent income",money(view.rollingFourWeeks.income),"Last four weeks"),
    item("Recent spending",money(view.rollingFourWeeks.spending),"Last four weeks"));
   recorded.append(settled);
   // Full-term roster exposure remains available in Contracts, where it is actionable.
   if(view.debt>0)bank.append(el("p","ppw-finance-debt",
    "Outstanding debt · "+money(view.debt)));
   const actions=el("div","ppw-finance-first-actions");
   if(port.openContracts)actions.append(button("Manage roster costs",
    ()=>port.openContracts?.()));
   actions.append(button(spendingExpanded?"Close spending limits":
    "Manage spending limits",()=>{spendingExpanded=!spendingExpanded;draw();}));
   recorded.append(actions);root.append(bank,recurring,snapshot);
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
     outlook.append(period);
    }
    const planEvents=el("a","ppw-business-desk-link","Review venues in Show Planner") as HTMLAnchorElement;
    planEvents.href="#/planner";
    outlook.append(planEvents);
   }
   root.append(outlook,recorded);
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
   budget.append(el("span","ppw-business-kicker","YOUR TALENT MANAGER / FINANCE"),
    el("h2","","Set your spending limits"),
    el("p","ppw-business-muted",
     "Choose a budget, then adjust any figure. Your limits guide decisions, not block bookings."));
   const adviser=el("section","ppw-business-budget-adviser");
   adviser.append(el("strong","","Talent Manager · Budget advice"),
    el("p","",advice.summary));
   const presets=el("div","ppw-business-budget-presets");
   presets.setAttribute("role","group");
   presets.setAttribute("aria-label","Talent Manager budget options");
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
   // Recruiting shows the same package-cost and affordability model in context.
   // A second five-field contract calculator here was duplicating that decision.
   if(port.openRoster)budget.append(button("Explore wrestler signings",()=>port.openRoster?.()));

   if(spendingNotice)budget.append(el("p","ppw-business-budget-saved",spendingNotice));
   if(port.setSpendingPlan)budget.append(save);
   refreshPreview();
   if(spendingExpanded)root.append(budget);
   // Context from the existing workspace, never a projection of future
   // bookings, ticket sales or the next World settlement.
   const overview=document.createElement("details");overview.className="ppw-business-pulse";
   const risk=view.financialDistress,margin=view.recurringMargin;
   overview.dataset.health=risk==="DISTRESSED"||risk==="CRISIS"?"warning":
    risk==="WATCH"?"watch":"normal";
   overview.append(el("summary","","Talent Manager · Financial outlook"));
   const headline=margin===null?
    "Recurring operating margin is not configured yet.":
    margin>=0?
     "Recurring income covers regular commitments by "+money(margin)+" per week.":
     "Regular commitments exceed recurring income by "+money(-margin)+" per week.";
   if(risk==="DISTRESSED"||risk==="CRISIS"||risk==="WATCH")overview.open=true;
   overview.append(el("span","ppw-business-kicker","TALENT MANAGER / FINANCIAL REVIEW"),
    el("strong","ppw-business-pulse-headline",headline));
   const context=risk==="CRISIS"||risk==="DISTRESSED"?
    "The company is under sustained financial pressure. Review spending and show returns before committing to new costs.":
    risk==="WATCH"?
    "Your financial position needs monitoring. A strong event can help, but its takings are not guaranteed.":
    "This is a baseline before event takings, venue costs and irregular contract settlements — not a profit forecast.";
   overview.append(el("p","ppw-business-muted",context));
   if(view.runwayWeeks!==null&&view.runwayWeeks<10)
    overview.append(el("p","ppw-business-runway-warning",
     "Current cash-runway estimate: "+view.runwayWeeks.toFixed(1)+
      " weeks at the recently observed rate. This is not a deadline or a Game Over."));
   root.append(overview);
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
    root.append(plan);
   }
   const cards=el("section","ppw-business-grid");
   cards.append(metric("HOME TERRITORY",view.homeMarketName??"Not designated"),
    metric("BROADCAST REACH",view.mediaReach==null?"Not reported":
     Math.round(view.mediaReach).toLocaleString("en-GB")),
    metric("BASE WEEKLY OVERHEAD",view.weeklyFixedOverhead===null?
     "Not configured":money(view.weeklyFixedOverhead)),
    metric("WEEKLY CONTRACT WAGES",money(view.weeklyGuarantees)));
   root.append(cards);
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
   const breakdown=document.createElement("details");
   breakdown.className="ppw-business-breakdown";
   breakdown.append(el("summary","","View weekly income and commitments"),flow);
   root.append(breakdown);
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
    root.append(panel);
   }
  }
  if(pane==="STANDING"){
   const section=el("section","ppw-business-panel ppw-business-standing");
   section.append(el("h2","","Company standing"),
    el("p","ppw-business-muted",
     "Your promotion's official standing in the wrestling industry. Ratings change at the annual review."));
   const tierName=(tier:string)=>tier.charAt(0)+tier.slice(1).toLowerCase();
   const nextTier=originalAnnualTier(view.tier as PromotionTier,100);
   const target=annualExpansionTargets[view.tier as PromotionTier];
   const growth=el("section","ppw-business-growth");
   growth.append(el("h3","",tierName(view.tier)+" promotion"));
   const facts=el("dl","ppw-business-tier-facts");
   const fact=(label:string,value:string)=>{
    const row=el("div","");row.append(el("dt","",label),el("dd","",value));facts.append(row);
   };
   fact("Next tier",nextTier===view.tier?"Highest tier":tierName(nextTier));
   fact("Annual review","Year "+view.year+" · Week 52");
   const rules=el("details","ppw-business-tier-rules") as HTMLDetailsElement;
   rules.open=true;
   rules.append(el("summary","","Review requirements"),
    el("p","ppw-business-muted",nextTier===view.tier?
     "Defend your standing at the annual review.":
     "The annual review weighs certified show performance, live audiences, media reach and financial health."));
   if(target){
    const late=Math.ceil(target.weeks/3);
    const evidence=view.seasonAudience;
    const routes=el("div","ppw-business-expansion-routes");
    const route=(label:string,total:number|undefined,later:number|undefined,threshold:string,markets?:string)=>{
     const card=el("article","ppw-business-standing-card");
     card.append(el("h4","",label),el("p","",threshold));
     if(total!==undefined)card.append(el("strong","",total+" / "+target.weeks+" qualifying weeks"));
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
   const home=view.territories.find(territory=>territory.isHome);
   const strongestAway=view.territories.find(territory=>!territory.isHome);
   if(home){
    fact(home.name+" strength",Math.round(home.liveStrength)+"/100");
    fact(home.name+" loyalty",Math.round(home.loyalty)+"/100");
   }
   if(view.mediaReach!==null)fact("Broadcast reach",Math.round(view.mediaReach)+"/100");
   if(strongestAway)fact(strongestAway.name+" strength",Math.round(strongestAway.liveStrength)+"/100");
   growth.append(facts,rules);
   if(view.financialDistress&&view.financialDistress!=="HEALTHY")growth.append(el("p","ppw-business-runway-warning",
    "The annual review requires healthy finances for a move up. Consolidating your home market can protect cash while you rebuild."));
   else rules.append(el("p","ppw-business-muted",
    "Run profitable shows where your following is strongest. A new market adds breadth to a promotion bid when it has hosted a certified show and built a local following."));
   section.append(growth);
   const board=el("section","ppw-business-standing-card ppw-board-mandate");
   board.append(el("h3","","Board mandate"));
   const mandate=view.board;
   if(mandate){
    const status={ACTIVE:"In progress",TURNAROUND:"Turnaround",ACHIEVED:"Achieved",MISSED:"Missed",
     WITHDRAWN:"Withdrawn"}[mandate.status];
    const label=mandate.objective==="AUDIENCE"?"Crowd response of "+mandate.audienceFloor+" or higher":
     "Certified weeks with positive cash and non-negative operating result";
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
      "At least one certified show reaching "+terms.audienceFloor+"/100 crowd response that week.":
      "At least one certified show reaching the crowd response target based on recent form."),
     button("Accept audience mandate",()=>void saveBoardMandate("AUDIENCE"),boardBusy));
    const operations=el("article","ppw-business-standing-card");
    operations.append(el("h4","","Operating result"),
     el("p","ppw-business-muted","A certified show, positive company cash and a non-negative weekly operating result."),
     button("Accept operating mandate",()=>void saveBoardMandate("OPERATING_SURPLUS"),boardBusy));
    choices.append(audience,operations);board.append(choices);
   }else if(port.setBoardMandate&&view.phase==="OPEN"&&mandate?.year===view.year&&
    (mandate.status==="ACTIVE"||mandate.status==="TURNAROUND")){
    board.append(button("Withdraw mandate",()=>void saveBoardMandate(null),boardBusy));
   }
   if(board.childElementCount>1){
    board.classList.add("ppw-legacy-art-surface");
    board.prepend(legacyArtwork("boardroom"));section.append(board);
   }
   if(port.setSportingGoal){
    const goal=view.sportingGoal;
    const now=(view.year-1)*52+view.week-1;
    const panel=document.createElement("details");
    panel.className="ppw-business-panel ppw-business-sporting-goal";panel.open=!!goal;
    panel.append(el("summary","","Sporting goal"),
     el("p","ppw-business-muted","Set an optional 13-week challenge. Progress counts once per certified week."));
    const text={TV:"A regular TV show with crowd response of 70 or higher",GATE:"A certified event with a positive margin"};
    const date=(index:number)=>{const {year,week}=dateAt(index);return "Year "+year+", Week "+week;};
    if(goal){
     const stillOpen=now<=goal.startWeekIndex+12;
     const progress=document.createElement("progress");progress.max=goal.targetWeeks;progress.value=goal.completedWeeks;
     progress.setAttribute("aria-label","Qualified weeks toward the sporting goal");
     panel.append(el("p","",date(goal.startWeekIndex)+" to "+date(goal.startWeekIndex+12)),
      el("p","",text[goal.kind]),progress,el("p","",goal.completedWeeks+" of "+goal.targetWeeks+" qualifying weeks"),
      el("p","ppw-business-muted",goal.completedWeeks>=goal.targetWeeks?"Goal achieved.":
       stillOpen?(goal.startWeekIndex+13-now)+" weeks left.":"Goal ended."),
      button("Clear goal",()=>void saveSportingGoal(null,0),goalBusy||view.phase!=="OPEN"));
    }else{
     const kind=document.createElement("select");
     kind.setAttribute("aria-label","Sporting goal");
     for(const [value,label] of Object.entries(text)){
      const option=el("option","",label) as HTMLOptionElement;option.value=value;kind.add(option);
     }
     const target=document.createElement("input");
     target.type="number";target.min="1";target.max="13";target.step="1";target.value="6";target.required=true;
     const field=el("label","","Qualifying weeks");field.append(target);
     const controls=el("div","ppw-sporting-goal-controls");
     controls.append(kind,field,button("Set sporting goal",()=>{
      if(target.reportValidity())void saveSportingGoal(kind.value as SportingGoalKind,target.valueAsNumber);
     },goalBusy||view.phase!=="OPEN"));panel.append(controls);
    }
    section.append(panel);
   }
   if(view.careerOffer){
    const offer=el("section","ppw-business-standing-card ppw-board-mandate");
    offer.append(el("h3","","Career offer · "+view.careerOffer.name),
     el("p","ppw-business-muted",tierName(view.careerOffer.tier)+" promotion · Available through Week "+
      view.careerOffer.expiresWeek));
    if(port.acceptCareerMove&&view.phase==="OPEN")
     offer.append(button("Review career move",()=>void acceptCareerOffer(),boardBusy));
    section.append(offer);
   }
   if(view.creativeIdentity){
    const identity=el("article","ppw-business-standing-card");
    identity.append(el("span","","EARNED WRESTLING IDENTITY"),
     el("h3","",view.creativeIdentity.title),
     el("p","ppw-business-muted",view.creativeIdentity.description+
      " Based on "+view.creativeIdentity.sampleMatches+
      " matches across "+view.creativeIdentity.completedShows+" completed shows."));
    section.append(identity);
   }else section.append(el("p","ppw-business-muted",
    "Your in-ring identity emerges from completed matches."));
   if(port.setHouseStyle){
    const style=view.houseStyle;
    const panel=document.createElement("details");panel.className="ppw-business-standing-card ppw-house-style";
    panel.open=styleOpen;panel.ontoggle=()=>{styleOpen=panel.open;};
    panel.append(el("summary","","House style"));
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
     const save=button("Set house style",()=>void saveHouseStyle(draft),styleBusy||view.phase!=="OPEN");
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
    section.append(panel);
   }
   if(view.philosophy){
    const profile=view.philosophy;
    const card=el("article","ppw-business-standing-card");
    card.append(el("h3","","Promotion philosophy"));
    for(const [key,label] of Object.entries(PROMOTION_PHILOSOPHIES))
     card.append(el("p","ppw-business-muted",label+" · "+Math.round(profile[key as keyof typeof profile])+" / 100"));
    section.append(card);
   }
   if(!view.standing){
    section.append(el("p","ppw-business-muted",
     "No verified company standing is recorded for this world."));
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
    section.append(score,el("p","ppw-business-muted",
     view.standing.lastEvaluatedYear===0
      ?"Opening standing · first annual review has not taken place"
      :"Last evaluated: Year "+view.standing.lastEvaluatedYear));
   }
   root.append(section);
  }
  if(pane==="ACTIVITY"){
   const section=el("section","ppw-business-panel");
   section.append(el("h2","","Four-week activity"),
    el("p","ppw-business-muted",
     "Recorded money in and out over the current and previous three weeks. These are settled receipts, not forecasts."));
   const figures=el("div","ppw-business-event-stats");
   for(const [label,amount,note] of [
    ["INCOME",view.rollingFourWeeks.income,"Recorded receipts"],
    ["SPENDING",view.rollingFourWeeks.spending,"Actual payments"],
    ["NET",view.rollingFourWeeks.net,"Combined cash movement"]
   ] as const){
    const tile=el("article","ppw-business-event-stat");
    tile.append(el("span","",label),el("strong",
     label==="NET"?tone(amount):"",money(amount)),el("small","",note));
    figures.append(tile);
   }
   section.append(figures);
   if(view.merchandise||view.featuredAct){
    const retail=el("div","ppw-business-panel-inset");
    retail.append(el("h3","","Merchandise"));
    if(view.merchandise)for(const [label,value] of [["Gross sales",view.merchandise.gross],["Fulfilment",-view.merchandise.cost],
     ...(view.merchandise.featuredSpend?[["Featured-act promotion",-view.merchandise.featuredSpend] as const]:[]),
     ["Net merchandise income",view.merchandise.net]] as const){
     const line=el("div","ppw-business-line");
     line.append(el("span","",label),el("strong",tone(value),money(value)));retail.append(line);
    }
    if(view.merchandise?.sellers.length){
     retail.append(el("h4","","Top sellers"));
     for(const seller of view.merchandise.sellers){
      const line=el("div","ppw-business-line");
      line.append(el("span","",seller.name),el("strong","",money(seller.amount)));retail.append(line);
     }
    }
    const campaign=featuredActControl(view);
    if(campaign)retail.append(campaign);
    section.append(retail);
   }
   const labels:Record<string,string>={
    MEDIA_INCOME:"Broadcast income",SPONSOR_INCOME:"Sponsorship",
    DOJO_STIPEND:"Developmental stipends",DISCIPLINARY_FINE:"Talent disciplinary fine",PERFORMANCE_BONUS:"Certified-show commercial reward", TALENT_SHARING:"Talent sharing fees", PPV_REVENUE:"Net PPV revenue",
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
   section.append(el("h3","","By category"));
   if(!view.rollingFourWeeks.byCategory.length)section.append(
    el("p","ppw-business-muted",
     "There are no recorded payments or takings for this period."));
   for(const entry of view.rollingFourWeeks.byCategory){
    const line=el("div","ppw-business-line");
    line.append(el("span","",name(entry.category)),
     el("strong",tone(entry.amount),money(entry.amount)));
    section.append(line);
   }
   section.append(el("h3","","Recent transactions"),
    el("p","ppw-business-muted",
     "Latest eight individual accounting entries, drawn from settled cash receipts."));
   if(!view.recentTransactions.length)section.append(
    el("p","ppw-business-muted","No recent transactions recorded."));
   for(const entry of view.recentTransactions){
    const line=el("div","ppw-business-line");
    line.append(el("span","",name(entry.category)+
     " · Y"+entry.year+" W"+entry.week),
     el("strong",tone(entry.amount),money(entry.amount)));
    section.append(line);
   }
   root.append(section);
  }
  if(pane==="EVENTS"){
   const section=el("section","ppw-business-panel");
   section.append(el("h2","","Recent settled events"),
    el("p","ppw-business-muted",
     "Your 12 most recent shows. Ticket income, venue hire and production spending are reflected in each week's accounts."));
   if(!view.shows.length)section.append(el("p","ppw-business-muted",
    "Your first show's takings will appear here after the event."));
   if(view.shows.length){
    // Every number below is calculated from the 12 already-loaded receipts.
    // Do not confuse operating result with actual incremental cash effect.
    const events=view.shows;
    const sample=events.length;
    const stats=el("div","ppw-business-event-stats");
    const total=(key:"gateRevenue"|"netResult"|"incrementalCash")=>
     events.reduce((sum,show)=>sum+show[key],0);
    const cells:[string,string,string][]=[
     ["SHOWS",String(sample),"Last "+sample+" completed events"],
     ["GATE TAKINGS",money(total("gateRevenue")),"Ticket receipts"],
     ["EVENT RESULT",money(total("netResult")),"Before other company costs"],
     ["CASH EFFECT",money(total("incrementalCash")),"Change to the company balance"]
    ];
    for(const [title,number,note] of cells){
     const tile=el("article","ppw-business-event-stat");
     tile.append(el("span","",title),
      el("strong",title==="EVENT RESULT"||title==="CASH EFFECT"?
       tone(title==="EVENT RESULT"?total("netResult"):total("incrementalCash")):"",number),
      el("small","",note));
     stats.append(tile);
    }
    section.append(stats);
    const panel=el("section","ppw-business-trend");
    panel.append(el("h3","","Event performance"),
     el("p","ppw-business-muted",
      "Every event at a glance. Select one for tickets, production, appearance fees and the full breakdown."));
    const scroll=el("div","ppw-business-trend-scroll");
    scroll.setAttribute("role","group");
    scroll.setAttribute("aria-label","Event profit and loss");
    const bars=el("div","ppw-business-trend-bars");
    for(const show of [...events].reverse()){
     const pick=el("button","ppw-business-trend-pick") as HTMLButtonElement;
     pick.type="button";
     pick.setAttribute("aria-label",show.name+
      ", Year "+show.year+" Week "+show.week+", net "+money(show.netResult));
     pick.onclick=()=>{
      const match=[...section.querySelectorAll<HTMLDetailsElement>("details.ppw-business-show")]
       .find(x=>x.dataset.showId===show.showId);
      if(match){match.open=true;match.scrollIntoView({
       behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",
       block:"center"});}
     };
      pick.append(el("strong","ppw-business-trend-name",show.name),
      el("small","ppw-business-trend-week","Y"+show.year+" W"+show.week),
      el("small","ppw-business-trend-value "+tone(show.netResult),
       money(show.netResult)));
     bars.append(pick);
    }
    scroll.append(bars);panel.append(scroll);section.append(panel);
   }
   for(const show of view.shows){
    const card=document.createElement("details");
    card.className="ppw-business-show";card.dataset.showId=show.showId;
    const summary=el("summary","");
    summary.append(el("strong","",show.name),
     el("span","ppw-business-muted","Y"+show.year+" W"+show.week+
      " · "+show.attendance.toLocaleString("en-GB")+" attended"),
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
     ["Total event costs",-show.totalCost],
     ["Actual cash effect",show.incrementalCash]
    ] as const){
     const line=el("div","ppw-business-line");
     line.append(el("span","",label),el("strong","",money(n)));body.append(line);
    }
    body.append(el("p","ppw-business-muted",
     "Show profit or loss includes wrestler appearance fees already paid earlier in the World settlement. Cash effect shows only the amount posted when this event's remaining bills and ticket receipts settled. Use the overall weekly balance for your total company profit or loss."));
    if(port.openResults)body.append(button("Open broadcast results →",
     ()=>port.openResults?.(show.showId)));
    card.append(body);section.append(card);
   }
   root.append(section);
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
     "Certified TV broadcasts and audience history"));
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
     pair("Certified shows",String(circuit.ownShowCount),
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
     "Not enough certified attendance to compare yet."));
    if(circuit.targetName&&circuit.targetName!==circuit.name)
     rivalry.append(el("small","ppw-ratings-circuit-target",
      "NEXT COMPANY TO CATCH · "+circuit.targetName));
    rivalry.append(el("small","ppw-ratings-circuit-disclaimer",
     "Rolling 13-week certified circuit results. Real TV viewers only move "+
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
   compare.setAttribute("aria-label","Certified TV ratings comparison");
   const cards=el("div","ppw-ratings-war-faceoff-scores");
   const scoreCard=(name:string,rating:number|null,kind:"OWNER"|"RIVAL",showName?:string,transfer?:number|null)=>{
    const tile=el("div","ppw-ratings-war-score");tile.dataset.side=kind;
    const brand=promotionBrand(name);const mark=el("span","ppw-v22-ratings-crest",brand.key==="custom"&&/^[A-Z]{2,5}$/.test(name)?name:brand.mark);mark.setAttribute("aria-hidden","true");
    if(fictionalPromotionLogoSources[brand.key]){const logo=createPromotionLogo(brand.key,90);if(logo){logo.loading="eager";logo.onload=()=>mark.replaceChildren(logo);mark.append(logo);}}tile.append(mark);
    tile.append(el("span","",kind==="OWNER"?"YOUR PROMOTION":"CHALLENGER"),
     el("strong","ppw-ratings-war-promotion",name),
     el("b","ppw-ratings-war-rating",rating===null?"—":formatTvRating(rating)),
     el("small","",rating===null?"No recent certified TV result":showName??"Household rating"));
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
    "SAME BROADCAST SLOT · COMPARISON":"CERTIFIED TV · COMPARISON"),cards);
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
     circuit.name+" has no recent certified TV broadcast. Compare the "+
      "actual circuit attendance above, or select another broadcaster below.":
     "No certified same-slot TV challenger yet. Select a broadcaster "+
      "below to compare public TV standings."));
   section.append(compare);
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
     trend.append(el("p","ppw-business-muted","The first certified TV broadcast will appear here."));
     return trend;
    }
    const table=el("table","ppw-ratings-war-audience");
    table.setAttribute("aria-label",name+" certified TV audience history");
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
    "No certified TV broadcasts in the last six weeks."));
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
   section.append(next);root.append(section);
  }
  if(pane==="COMMERCIAL"){
   const section=el("section","ppw-business-panel ppw-commercial-desk");
   const day=["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
   const now=(view.year-1)*52+view.week-1;
   section.append(el("h2","","Commercials"),
    el("p","ppw-business-muted","Broadcast networks, streaming services and sponsors."));
   for(const bid of view.commercialBids??[]){
    if(bid.kind!==commercialKind)continue;
    const result=bid.status==="PENDING"?"Sealed until World Lock":
     bid.status==="SIGNED"?"Signed":bid.status==="EXPIRED"?"Expired":"Unavailable at settlement";
    section.append(el("p","ppw-commercial-note",
     (COMMERCIAL_COMPANIES[bid.offerCode]?.name??bid.offerCode)+" · "+result));
   }
   const rows=el("div","ppw-commercial-deal-tabs");
   for(const [kind,label] of [["BROADCAST","Networks & streaming"],["SPONSOR","Sponsors"]] as const){
    const choice=button(label,()=>{commercialKind=kind;draw();});
    choice.setAttribute("aria-pressed",String(commercialKind===kind));
    rows.append(choice);
   }
   section.append(rows);
   // A rating belongs to the certified TV episode, not the show's 0–100
   // quality score. PPV purchases are reported separately.
   if(commercialKind==="BROADCAST"){
    const episodes=view.shows.filter(show=>show.bookingClass==="REGULAR"&&show.audience?.format==="TV"&&
     show.audience.householdRating!==null).slice(0,6);
    const audience=el("section","ppw-commercial-market-trend");
    const latest=episodes[0];
    audience.append(el("small","","YOUR TV AUDIENCE"),
     el("strong","",latest?.audience?.householdRating!==null&&latest?
      formatTvRating(latest.audience!.householdRating!)+" · "+latest.name:
      "Awaiting a certified TV broadcast"));
    if(typeof view.averageTvRating==="number"&&view.recentTvEpisodes)
     audience.append(el("small","",
      view.recentTvEpisodes+" recent episodes · "+formatTvRating(view.averageTvRating)+
      " average household rating"));
    section.append(audience);
   }
   const ppv=view.shows.find(s=>s.bookingClass==="PREMIUM"&&s.audience?.format==="PPV"&&
    typeof s.audience.ppvBuys==="number");
   if(ppv){
    const premium=el("section","ppw-commercial-market-trend");
    premium.append(el("small","","YOUR PAY-PER-VIEW AUDIENCE"),
     el("strong","",ppv.audience!.ppvBuys!.toLocaleString("en-GB")+" PPV buys · "+ppv.name));
    if(view.averagePpvBuys!=null&&view.recentPremiumShows>1)premium.append(el("small","",
     Math.round(view.averagePpvBuys).toLocaleString("en-GB")+" average buys across "+view.recentPremiumShows+" recent PPVs"));
    section.append(premium);
   }
   const current=view.commercialAgreements.filter(d=>d.kind===commercialKind);
   const sponsorBonus=(code:string)=>{
    const terms=sponsorBonusTerms(code,view!.tier);
    const fraction=(rate:number)=>new Intl.NumberFormat("en-GB",{style:"percent",maximumFractionDigits:1}).format(rate);
    const lines=[];
    if(terms.hardcoreRate)lines.push(fraction(terms.hardcoreRate)+" for a certified hardcore match");
    if(terms.crowd)lines.push(fraction(terms.crowd.rate)+" at "+terms.crowd.crowd+"/100 crowd response");
    if(terms.tv)lines.push(fraction(terms.tv.rate)+" at "+formatTvRating(terms.tv.target)+" TV rating");
    return lines.length?"Weekly performance bonus · "+lines.join(" · "):null;
   };
   if(commercialKind==="BROADCAST"&&view.mandateCancellation)
    section.append(el("p","ppw-business-runway-warning",
     commercialCompanyName(view.mandateCancellation)+" ended its agreement after the cure period. Review new offers below."));
   if(current.length)section.append(el("h3","","Your partner"));
   for(const deal of current){
    const item=el("article","ppw-commercial-offer");
    item.append(commercialPartnerBrand(deal.offerCode));
    item.append(el("p","ppw-commercial-voice",deal.networkReview?
     broadcasterReaction(deal.networkReview):
     partnerResponse(deal.offerCode,{
      tier:view.tier,averageTvRating:view.averageTvRating,
      crowd:view.recentAverageCrowd,current:true
     })));
    if(deal.networkReview){
     const review=deal.networkReview;
     const status=review.status==="OFF_WEEK"?"SCHEDULED OFF WEEK":
      review.missedConsecutively>=3?"AT RISK":
      review.status==="OFF_SLOT"?"OFF-SLOT BROADCAST":
      review.status==="NO_TV"?"NO CERTIFIED TV":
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
     if((review.slotWinStreak??0)>=2)line.append(el("small","",
      review.slotWinStreak+" consecutive broadcasts gained audience share against rival TV"));
     item.append(line);
    }
    item.append(el("strong","",
     money(deal.currentWeeklyIncome??deal.weeklyIncome)+" weekly guarantee"));
    if(deal.mandateTarget){
     const progress=deal.mandateProgress;
     const state=progress?.stage??"ON_TRACK";
     const heading=state==="WARNING"?"Mandate warning":state==="PROBATION"?"Network probation":
      state==="NOTICE"?"Contract notice":"13-week network mandate";
     const mandate=el("div","ppw-commercial-partner-review");
     mandate.append(el("strong","",heading),
      el("small","",String(progress?.delivered??0)+" of "+String(progress?.scheduled??0)+
       " scheduled episodes have reached "+formatTvRating(deal.mandateTarget)+". Target is 75%."));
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
    item.append(el("small","ppw-commercial-status",
     Math.max(0,deal.endWeekIndex-now+1)+" weeks left on this agreement"));
    const uplift=deal.weeklyIncome-deal.baselineIncome;
    item.append(el("small","", "After the final week, recurring income returns to "+money(deal.baselineIncome)+" per week"+
     (uplift>0?" unless you sign a new deal. Plan for "+money(uplift)+" less per week.":".")));
    if(deal.kind==="SPONSOR"){
     item.append(el("small","", "Sponsor preference · "+
      (COMMERCIAL_COMPANIES[deal.offerCode]?.preference??"Certified show performance determines bonuses")));
     const terms=sponsorBonus(deal.offerCode);
     if(terms)item.append(el("small","",terms));
    }
    if(deal.kind==="BROADCAST"&&typeof deal.airingDay==="number"&&typeof deal.airingHour==="number"){
     item.append(el("span","ppw-commercial-slot",
      "Your contracted TV night · "+(day[deal.airingDay-1]??"Weekly")+
       " at "+String(deal.airingHour).padStart(2,"0")+":00 · "+
       broadcastScheduleLabel(deal.regularSchedule)));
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
    section.append(item);
   }
   const brands=Object.entries(COMMERCIAL_COMPANIES)
    .filter(([code])=>code.startsWith(commercialKind+"_"));
   // A signed deal gets priority over a catalogue of unavailable options.
   const market=document.createElement("details");
   market.className="ppw-commercial-market-browser";
   market.open=current.length===0;
   market.append(el("summary","ppw-commercial-market-trigger",
    current.length?"Explore other "+(commercialKind==="BROADCAST"?"networks":"sponsors")+
     " · "+Math.max(0,brands.length-current.length):
     "Available "+(commercialKind==="BROADCAST"?"networks":"sponsors")));
   const marketBody=el("div","ppw-commercial-market-body");
   marketBody.append(el("p","ppw-commercial-world-note",
    "Partners are exclusive in this World. Stronger audiences attract better offers."));
   for(const [code,identity] of brands){
    if(current.some(d=>d.offerCode===code&&d.endWeekIndex>now))continue;
    const reserved=(view.partnerInventory??[]).find(d=>d.offerCode===code&&d.endWeekIndex>now);
    const offer=view.commercialOffers.find(d=>d.code===code);
    const qualified=(view.commercialQualified??view.commercialOffers).find(d=>d.code===code);
    const offeredReach=view.mediaReach==null?null:Math.min(100,
     view.mediaReach+(qualified?.reachIncrease??0));
    const item=el("article","ppw-commercial-offer");
    item.dataset.availability=reserved?"TAKEN":offer?"AVAILABLE":"LOCKED";
    item.append(commercialPartnerBrand(code));
    item.append(el("p","ppw-commercial-voice",partnerResponse(code,{
     tier:view.tier,reach:offeredReach,averageTvRating:view.averageTvRating,
     crowd:view.recentAverageCrowd,current:false,
     heldBy:reserved?.promotionName??null
    })));
    if(reserved){
     item.append(el("span","ppw-commercial-status",
      "Exclusive partner of "+reserved.promotionName+" · "+
      Math.max(0,reserved.endWeekIndex-now+1)+" weeks remaining"));
    }else if(current.some(d=>d.endWeekIndex>now)){
     item.append(el("span","ppw-commercial-status",
      "Your current "+(commercialKind==="BROADCAST"?"network":"sponsor")+
      " agreement runs until expiry"));
    }else if(offer){
     item.append(el("strong","",money(offer.weeklyIncome)+"/week · "+
      offer.termWeeks+" weeks"));
     const ending=current.find(d=>d.endWeekIndex===now);
     const baseline=ending?.baselineIncome??(offer.kind==="BROADCAST"?view.weeklyMediaIncome:view.weeklySponsorIncome);
     if(baseline!==null){
      const change=offer.weeklyIncome-baseline;
      item.append(el("small","",change===0?"Same income as your current weekly rate":
       money(Math.abs(change))+(change>0?" more":" less")+" each week for the term"));
     }
     if(offer.kind==="BROADCAST"){
      const renewal=ending?.offerCode===code?ending:undefined;
      const offeredDay=renewal?.airingDay??identity.preferredDay;
      const offeredHour=renewal?.airingHour===null||renewal?.airingHour===undefined?
       identity.airtime:String(renewal.airingHour).padStart(2,"0")+":00";
      const offerWeek=now+Number(view.commercialMarketShared||!!ending);
      const signedRivals=(view.partnerInventory??[]).filter(agreement=>
       agreement.kind==="BROADCAST"&&agreement.offerCode!==renewal?.offerCode&&
       agreement.startWeekIndex<=offerWeek&&agreement.endWeekIndex>=offerWeek&&
       agreement.airingDay===offeredDay&&agreement.airingHour===Number(offeredHour.slice(0,2)));
      const facts=el("div","ppw-network-facts");
      const timing=el("div","ppw-network-timing");
      timing.append(arenaPulseIcon("tv"),el("strong","",(day[offeredDay-1]??"Weekly")+" · "+offeredHour),
       el("span","",identity.window==="PRIME"?"Prime time":identity.window==="OFF_PEAK"?"Off peak":"Fixed slot"));
      const measures=el("dl","");
      for(const [label,value] of [["Rating target",broadcasterRatingTarget(code,view.tier,offeredReach).toFixed(2)],
       ["Distribution reach","+"+Math.round(offer.reachIncrease)]]){
       const result=el("div","");result.append(el("dt","",label),el("dd","",value));measures.append(result);
      }
      const slot=el("p","ppw-network-occupancy",signedRivals.length?
       signedRivals.map(rival=>rival.promotionName).join(", ")+" already signed for this slot":
       "No rival network agreements in this slot");
      slot.dataset.occupied=String(!!signedRivals.length);
      facts.append(timing,measures,slot);
      item.append(el("span","ppw-network-open",view.commercialMarketShared?"Open to bids":"Open offer"),facts);
      if(offer.renewalConfidence)item.append(el("small","",offer.renewalConfidence==="STRONG"?
       "Consistent delivery improved your renewal offer.":
       "Recent mandate warnings reduced your renewal offer."));
      if(offer.mandateTarget){
       const mandate=document.createElement("details");
       mandate.append(el("summary","ppw-commercial-slot",
        "13-week mandate · "+formatTvRating(offer.mandateTarget)+" rating"),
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
      const sign=button(commercialBusy?"Negotiating…":ending?"Bid for next term":"Sign "+identity.name,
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
       (COMMERCIAL_TIER_RATING_TARGET[view.tier]??.25)*requirements.ratingRatio;
      item.append(el("small","", "Entry requirements · "+requirements.shows+" certified shows, "+
       requirements.crowd+" average crowd response"+
       (requirements.tiers?" · "+requirements.tiers.map(t=>t.toLowerCase()).join(" or ")+" tier":"")+
       (target!==null?" · "+target.toLocaleString("en-GB",{maximumFractionDigits:3})+
        " average TV rating when at least two recent TV results are available":"")));
     }
    }
    marketBody.append(item);
   }
   market.append(marketBody);section.append(market);
   root.append(section);
  }
  if(pane==="TERRITORIES"){
   const section=el("section","ppw-business-panel");
   section.append(el("h2","","Your markets"),
    el("p","ppw-business-muted",
     "Build local following by running shows. Compare venue hire, travel and potential gate before committing to a new market."));
   const planner=el("a","ppw-business-action","Compare venues in Planner") as HTMLAnchorElement;
   planner.href="#/planner";section.append(planner);
   if(!view.territories.length)section.append(el("p","ppw-business-muted",
    "No territory trading figures are available yet."));
   for(const t of view.territories){
    const card=el("article","ppw-business-territory");
    card.append(el("h3","",t.name+(t.isHome?" · Home market":"")));
    if(t.strongestRival&&t.rivalLiveStrength!==null){
     const difference=Math.round(t.liveStrength-t.rivalLiveStrength);
     card.append(el("p","ppw-business-muted",
      "Strongest local rival: "+t.strongestRival+" · "+
      (difference>0?"Your following leads by "+difference:
       difference<0?"Their following leads by "+(-difference):
       "Local support is level")+" strength point"+(Math.abs(difference)===1?"":"s")+
      ". Completed shows here can change the balance."));
    }else card.append(el("p","ppw-business-muted",
     "No active rival currently records an audience in this territory."));
    for(const [label,n] of [
     ["Awareness",t.awareness],["Live strength",t.liveStrength],["Loyalty",t.loyalty]
    ] as const){
     const line=el("div","ppw-business-territory-row");
     line.append(el("span","",label),el("strong","",Math.round(n)+" / 100"));
     const track=el("div","ppw-business-meter");
     const fill=el("span","");
     fill.style.width=Math.min(100,Math.max(0,n))+"%";
     track.append(fill);line.append(track);card.append(line);
    }
    section.append(card);
   }
   root.append(section);
  }
 }
 void refresh();
 return {refresh,navigate:(next:typeof pane)=>{
  pane=next;selectedBudget=null;draw();
 },canNavigate:()=>!!view&&!loading&&!error&&!commercialBusy&&!featureBusy&&!rescueBusy&&!spendingBusy&&!spendingDraft&&!rescueReviewed&&!requestingDayFor};
}
