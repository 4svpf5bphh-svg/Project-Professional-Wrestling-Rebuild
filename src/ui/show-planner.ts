import {venuePreview} from "./arena-preferences.js";
import {showProgramme} from "../domain/show-delivery.js";
import {seriesNight} from "../domain/show-calendar.js";
import {appendRightHand} from "./right-hand.js";
import {openPpvPosterEditor,type PosterEditReply,type PosterMutation} from "./custom-ppv-poster.js";
import type {AnnualPosterEdition} from "../domain/custom-ppv-poster.js";
import {activateWorkspaceRoot} from "./workspace-root.js";
import type {PlannedShow,PlannerVenue,PlannerView,PlannerWeek,PlanWeekInput} from "../db/planner-workspace.js";
import type {CreativeWeekOutline} from "../domain/creative-outline.js";


import type {CalendarPlanningTarget} from "./world-calendar.js";
import {venuePressureCount,freeVenueDays} from "./planner-venue-pressure.js";
import {buildSixWeekProduction,type SixWeekBuild} from "../domain/six-week-production-board.js";
import {formatDollars as formatMoney} from "./money-format.js";
import {previewEventFinances} from "../domain/event-financial-preview.js";
import {PRODUCTION_LEVELS,type ProductionLevel} from "../domain/staff-production.js";
import {localShowPressure} from "../domain/legacy-show-economics.js";
const ticketStrategies=["ACCESSIBLE","STANDARD","PREMIUM","PRESTIGE"] as const;
const tickets=(n:number)=>n.toLocaleString("en-GB");
/** MPR11.8: the agreed supershow belongs to its own week. Older cached
 * projections without a week keep the previous current-week behaviour. */
const sharedOn=(data:{sharedEvent?:{year?:number;week?:number;name:string;status:"NEGOTIATING"|"SUBMITTED"}},
 week:{year:number;week:number;offset:number})=>{
 const shared=data.sharedEvent;
 if(!shared)return undefined;
 if(typeof shared.year!=="number"||typeof shared.week!=="number")return week.offset===0?shared:undefined;
 return shared.year===week.year&&shared.week===week.week?shared:undefined;
};

export interface PlannerPort {
 load():Promise<PlannerView>;
 savePoster?(input:PosterMutation):Promise<PosterEditReply>;
 save(input:Omit<PlanWeekInput,"worldId"|"promotionId"|"playerId">):Promise<unknown>;
 saveCreativeOutline?(input:{requestId:string;expectedRevision:number;
  notes:CreativeWeekOutline[]}):Promise<unknown>;
 openCard(draftId:string,programmeId?:string,replaceEntry?:boolean):void;
 openCalendar?():void;
 openSupershow?(trigger:HTMLElement):void;
 openDeals?(target?:CalendarPlanningTarget):void;
}
const node=(tag:string,text="",className="")=>{
 const x=document.createElement(tag);x.textContent=text;x.className=className;return x;};
export function mountPlanner(root:HTMLElement,port:PlannerPort,onBack?:()=>void,
 openUnfinishedCard=false,initialTarget?:CalendarPlanningTarget,
 focusedProgrammeId?:string,bookThisWeek=false){
 let cardRoutePending=openUnfinishedCard;
 let bookRoutePending=bookThisWeek;
 let focusTarget=initialTarget;
 let data:PlannerView|null=null,error="",busy=false,editing:PlannerWeek|null=null;
 let arenaAngle=2;
 let productionLevel:ProductionLevel="STANDARD";
 let selectedDraft="",marketId="",venueId="",day=5,strategy:PlanWeekInput["ticketStrategy"]="STANDARD";
 let selectedSeriesId="";
 // Retain the exact World command identity if the server committed a plan
 // but the mobile connection died before the receipt reached the browser.
 let pendingSave:{fingerprint:string;requestId:string}|null=null;
 let pendingOutline:{fingerprint:string;requestId:string}|null=null;
 let pendingStoryProgrammeId:string|null=null;
 const outlinedNotes=new Map<string,string>();
 let outlineExpanded=false,outlineWeekKey:string|null=null;
 const button=(label:string,action:()=>void,disabled=false)=>{
  const b=node("button",label,"ppw-planner-button") as HTMLButtonElement;
  b.type="button";b.disabled=disabled;b.onclick=action;return b;};
 const unplannedEvents=(week:PlannerWeek)=>week.scheduled.filter(event=>
  !week.shows.some(show=>show.bookingClass===(event.eventType==="MAJOR"?"PREMIUM":"REGULAR")));
 async function refresh(){
  busy=true;draw();let navigated=false;
  try{
   data=await port.load();error="";
   if(!root.isConnected)return;
   if(bookRoutePending){
    bookRoutePending=false;
    const current=data.weeks.find(week=>week.offset===0);
    if(current){
     const scheduled=unplannedEvents(current);
     // Count saved and scheduled shows before choosing. A confirmed TV
     // card and an unplanned PPV still represent two distinct events.
     if(!sharedOn(data,current)&&current.shows.length+scheduled.length===1){
      const draft=current.shows[0];
      if(draft?.venueId&&(current.canEdit||draft.ready||draft.status==="SUBMITTED")){
       navigated=true;port.openCard(draft.draftId,undefined,true);return;
      }
      if(current.canEdit){
       edit(current,draft,scheduled[0]?.seriesId??draft?.showSeriesId??"");return;
      }
     }
    }
   }
   // A performed Blueprint is different from an already booked one.
   // Open the EXACT future card verified by this owner-only planner read,
   // never whichever unfinished broadcast happens to exist this week.
   if(cardRoutePending&&focusTarget?.draftId){
    const target=focusTarget;focusTarget=undefined;cardRoutePending=false;
    const week=data.weeks.find(w=>w.year===target.year&&w.week===target.week);
    const draft=week?.shows.find(s=>s.draftId===target.draftId);
    if(draft){
     navigated=true;port.openCard(draft.draftId);return;
    }
    error="That booked story chapter is no longer in your booking window. Review the show calendar.";
   }
   if(focusTarget){
    const target=focusTarget;focusTarget=undefined;
    const week=data.weeks.find(w=>w.year===target.year&&w.week===target.week);
    const draft=week?.shows.find(s=>s.draftId===target.draftId||
     (!!s.showSeriesId&&s.showSeriesId===target.seriesId));
    const scheduled=week?.scheduled.some(s=>s.seriesId===target.seriesId);
    if(week?.canEdit&&(draft?.status==="DRAFT"||!draft&&(scheduled||!target.seriesId))){
     edit(week,draft,target.seriesId);
    }else if(!week)error="This event is outside the advance booking window.";
    else if(draft?.status==="SUBMITTED")error="This show has already been submitted.";
    else error="This event is no longer available for planning.";
   }
   if(cardRoutePending){
    cardRoutePending=false;
    // Treat broadcaster off-weeks as off-weeks. Only a saved draft or
    // a confirmed scheduled TV/PPV may receive the next story chapter.
    const weeks=[...data.weeks].sort((a,b)=>a.offset-b.offset);
    const next=weeks.flatMap<{week:PlannerWeek;
     draft?:PlannerWeek["shows"][number];seriesId:string}>(week=>{
     if(!week.canEdit)return [];
     const regular=week.shows.find(s=>
      s.status==="DRAFT"&&s.bookingClass==="REGULAR");
     const dueRegular=week.scheduled.find(s=>s.eventType==="REGULAR"&&
      !week.shows.some(show=>show.bookingClass==="REGULAR"));
     const premium=week.shows.find(s=>
      s.status==="DRAFT"&&s.bookingClass==="PREMIUM");
     const duePremium=week.scheduled.find(s=>s.eventType==="MAJOR"&&
      !week.shows.some(show=>show.bookingClass==="PREMIUM"));
     if(regular)return [{week,draft:regular,seriesId:regular.showSeriesId??""}];
     if(dueRegular)return [{week,draft:undefined,seriesId:dueRegular.seriesId}];
     if(premium)return [{week,draft:premium,seriesId:premium.showSeriesId??""}];
     if(duePremium)return [{week,draft:undefined,seriesId:duePremium.seriesId}];
     return [];
    })[0];
    if(next&&data.canEdit){
     if(next.draft?.venueId){
      navigated=true;port.openCard(next.draft.draftId,focusedProgrammeId);
      return;
     }
     // Remain on Planner; let finally redraw when busy=false.
     edit(next.week,next.draft,next.seriesId,focusedProgrammeId??null);
     return;
    }
    error="There isn't an unfinished show card this week. Check your schedule below."+
     (focusedProgrammeId?
      " No editable television or premium show is scheduled in this booking window.":"");
   }
  }catch(e){error=e instanceof Error?e.message:"Planner unavailable";}
  finally{busy=false;if(!navigated)draw();}
 }
 async function save(){
  if(!data||!editing||busy)return;
  const venue=data.venues.find(v=>v.venueId===venueId);
  if(!venue){error="Choose a venue.";draw();return;}
  const input:Omit<PlanWeekInput,"worldId"|"promotionId"|"playerId"|"requestId">={
   expectedRevision:data.worldRevision,
   year:editing.year,week:editing.week,
   eventType:editing.scheduled.find(s=>s.seriesId===selectedSeriesId)?.eventType??"REGULAR",
   showSeriesId:selectedSeriesId||undefined,
   day,venueId,marketId:venue.marketId,ticketStrategy:strategy,productionLevel,
   ...(selectedDraft?{draftId:selectedDraft}:{})
  };
  const fingerprint=JSON.stringify(input);
  if(!pendingSave||pendingSave.fingerprint!==fingerprint)
   pendingSave={fingerprint,requestId:crypto.randomUUID()};
  const requestId=pendingSave.requestId;
  busy=true;error="";draw();
  let openAfterSave:{draftId:string;programmeId:string}|null=null;
  try{
   const response=await port.save({requestId,...input});
   const status=response&&typeof response==="object"&&"status" in response?
    response.status:null;
   if(status==="STALE"){
    // The other manager changed the World. This edit stays visible and cannot
    // accidentally claim success or replace the booker's chosen venue/day.
    pendingSave=null;
    data=await port.load();
    editing=data.weeks.find(w=>w.year===input.year&&w.week===input.week)??editing;
    throw new Error("Plans have changed. Review the updated schedule before saving.");
   }
   if(status!=="APPLIED"&&status!=="REPLAYED")
    throw new Error("The show was not confirmed. Retry without changing your choices.");
   // If the acknowledgement arrived but refreshing failed, the *same*
   // requestId can be retried and safely REPLAYED, never creating a second
   // weekly/PPV draft or charging twice.
   const refreshed=await port.load();
   if(pendingStoryProgrammeId){
    const planned=refreshed.weeks.find(w=>w.year===input.year&&w.week===input.week)?.shows.find(show=>show.status==="DRAFT"&&
      (!input.showSeriesId||show.showSeriesId===input.showSeriesId)&&
      (!input.draftId||show.draftId===input.draftId));
    if(planned)openAfterSave={draftId:planned.draftId,programmeId:pendingStoryProgrammeId};
   }
   data=refreshed;editing=null;selectedDraft="";pendingSave=null;
   pendingStoryProgrammeId=null;error="";
  }catch(e){error=e instanceof Error?e.message:"Could not save show";}
  finally{busy=false;if(!openAfterSave)draw();}
  if(openAfterSave)port.openCard(openAfterSave.draftId,openAfterSave.programmeId);
 }
 function edit(week:PlannerWeek,draft?:PlannerWeek["shows"][number],
  seriesId="",storyProgrammeId:string|null=null){
  pendingSave=null;pendingStoryProgrammeId=storyProgrammeId;
  editing=week;selectedDraft=draft?.draftId??"";
  selectedSeriesId=draft?.showSeriesId??seriesId;
  venueId=draft?.venueId??data?.venues.find(v=>v.home)?.venueId??data?.venues[0]?.venueId??"";
  marketId=data?.venues.find(v=>v.venueId===venueId)?.marketId??"";
  const selected=week.scheduled.find(x=>x.seriesId===selectedSeriesId);
  const premium=draft?.bookingClass==="PREMIUM"||selected?.eventType==="MAJOR";
  const slot=data?.broadcastSlot,index=(week.year-1)*52+week.week-1;
  const fixed=!premium&&slot&&index>=slot.startWeekIndex&&index<=slot.endWeekIndex;
  // If weekly TV owns Saturday, the premium weekend opener belongs
  // on Sunday instead. Saturday/Sunday remain changeable by the player.
  const regular=week.scheduled.find(x=>x.eventType==="REGULAR");
  const normal=seriesNight(data?.promotionName??"",regular?.seriesId);
  const saturdayTv=(!(slot&&index>=slot.startWeekIndex&&index<=slot.endWeekIndex)&&normal===6)||week.shows.some(x=>x.bookingClass==="REGULAR"&&x.day===6)||
   Boolean(slot&&index>=slot.startWeekIndex&&index<=slot.endWeekIndex&&slot.day===6);
  day=fixed?slot.day:draft?.day??(premium?(saturdayTv?7:6):normal??5);
  strategy=draft?.ticketStrategy??"STANDARD";
  productionLevel=draft?.productionLevel??"STANDARD";draw();
 }
 function posterAction(showName:string,target:AnnualPosterEdition,show?:PlannedShow){
  const save=port.savePoster,promotionId=data?.promotionId;
  if(!save||!promotionId||!data)return null;
  const exact=(entry:AnnualPosterEdition)=>entry.year===target.year&&entry.week===target.week&&entry.seriesId===target.seriesId;
  const fromPlan=()=>data?.confirmedPremium?.some(exact)===true;
  const attachment=()=>data?.annualPosters?.find(exact);
  const saved=()=>show?show.customPoster:attachment()?.poster;
  const editable=()=>!!data?.canEdit&&(show?show.status==="DRAFT":fromPlan());
  if(!show&&!fromPlan())return null;
  if(!data.customPosterUploads)return node("p","Poster storage is unavailable. The event uses its usual artwork.","ppw-muted");
  const label=()=>saved()?(editable()?"Change poster":"View poster"):"Upload PPV poster";
  if(!saved()&&!editable())return null;
  const action=button(label(),()=>openPpvPosterEditor({
   trigger:action,mount:root,promotionId,showName,showId:show?.draftId??attachment()?.showId??"",
   edition:show?undefined:target,poster:saved(),editable:editable(),revision:data!.worldRevision,save,
   update:reply=>{
    data!.worldRevision=reply.revision;
    const result=reply.result;
    if(show)show.customPoster=result?.poster??undefined;
    else{
     const other=(data!.annualPosters??[]).filter(item=>!exact(item));
     data!.annualPosters=result?.poster?[...other,{...target,showId:result.showId,poster:result.poster}]:other;
    }
    action.textContent=label();
   },
   refresh:async()=>{
    data=await port.load();
    const week=data.weeks.find(w=>w.year===target.year&&w.week===target.week);
    const canEdit=show?week?.shows.find(draft=>draft.draftId===show.draftId)?.status==="DRAFT":
     fromPlan()&&!week?.shows.some(draft=>draft.bookingClass==="PREMIUM"&&draft.status!=="CANCELLED");
    return {revision:data.worldRevision,editable:!!data.customPosterUploads&&data.canEdit&&canEdit};
   }
  }),busy);
  return action;
 }
 const outlineKey=(year:number,week:number)=>year+"-"+week;
 function outlineNotes():CreativeWeekOutline[]{
  if(!data)return [];
  return data.weeks.flatMap(w=>{
   const fromServer=data!.creativeOutline?.find(n=>
    n.year===w.year&&n.week===w.week)?.note??"";
   const note=(outlinedNotes.get(outlineKey(w.year,w.week))??fromServer).trim();
   return note?[{year:w.year,week:w.week,note}]:[];
  });
 }
 async function saveOutline(){
  if(!data||busy||!port.saveCreativeOutline)return;
  const notes=outlineNotes();
  const fingerprint=JSON.stringify({revision:data.worldRevision,notes});
  if(!pendingOutline||pendingOutline.fingerprint!==fingerprint)
   pendingOutline={fingerprint,requestId:crypto.randomUUID()};
  const requestId=pendingOutline.requestId;
  busy=true;error="";draw();
  try{
   const outcome=await port.saveCreativeOutline({
    requestId,expectedRevision:data.worldRevision,notes});
   const status=outcome&&typeof outcome==="object"&&"status" in outcome?
    outcome.status:null;
   if(status==="STALE"){
    pendingOutline=null;data=await port.load();
    throw new Error("The World changed. Review your outline and save again.");
   }
   if(status!=="APPLIED"&&status!=="REPLAYED")
    throw new Error("Creative outline was not confirmed. Retry to keep your plan.");
   data=await port.load();
   pendingOutline=null;outlinedNotes.clear();outlineExpanded=false;error="";
  }catch(e){error=e instanceof Error?e.message:"Unable to save creative outline";}
  finally{busy=false;draw();}
 }
 function outlineEditor(){
  const section=node("section","","ppw-planner-outline");
  const notes=data?.creativeOutline??[];
  section.append(node("h3","Story notes"));
  const toggle=button(outlineExpanded?"Hide outline editor":
   notes.length?"Edit "+notes.length+" week notes":"Plan future story beats",()=>{
    outlineExpanded=!outlineExpanded;draw();},busy);
  section.append(toggle);
  if(!outlineExpanded){
   for(const note of notes)section.append(
    node("p","Week "+note.week+" · "+note.note,"ppw-planner-outline-note"));
   return section;
  }
  const weeks=data?.weeks??[];
  const active=weeks.find(w=>outlineKey(w.year,w.week)===outlineWeekKey)??weeks[0];
  const choices=node("div","","ppw-planner-outline-weeks");
  choices.setAttribute("role","group");
  choices.setAttribute("aria-label","Choose a week to plan");
  for(const week of weeks){
   const key=outlineKey(week.year,week.week);
   const pick=button("W"+week.week+(week.major?" · PPV":""),()=>{
    outlineWeekKey=key;draw();},busy);
   pick.setAttribute("aria-label","Creative outline for Year "+week.year+
    " Week "+week.week);
   pick.setAttribute("aria-pressed",String(active?.year===week.year&&
    active?.week===week.week));
   choices.append(pick);
  }
  section.append(choices);
  if(active){
   const label=node("label","","ppw-planner-outline-label");
   label.append(node("span","Year "+active.year+" · Week "+active.week+
    (active.major?" · PPV week":"")));
   const area=document.createElement("textarea");
   area.maxLength=240;area.rows=3;area.disabled=busy||!data?.canEdit;
   area.setAttribute("aria-label","Creative intention for Year "+active.year+
    " Week "+active.week);
   const key=outlineKey(active.year,active.week);
   area.value=outlinedNotes.get(key)??notes.find(n=>
    n.year===active.year&&n.week===active.week)?.note??"";
   area.placeholder="What should this week achieve for your story?";
   area.oninput=()=>{outlinedNotes.set(key,area.value);pendingOutline=null;};
   label.append(area);section.append(label);
  }
  if(port.saveCreativeOutline)section.append(button(busy?"Saving…":
   "Save creative outline",()=>void saveOutline(),busy||!data?.canEdit));
  return section;
 }
 // MPR11.9: a regular show is only "TV" while a broadcast deal covers that week.
 function onAir(year:number,week:number){
  const slot=data?.broadcastSlot,index=(year-1)*52+week-1;
  return Boolean(slot&&index>=slot.startWeekIndex&&index<=slot.endWeekIndex);
 }
 function buildBoard(snapshot:SixWeekBuild){
  const source=data!;
  const section=node("section","","ppw-planner-production-board");
  section.setAttribute("aria-label","Booking window and PPV build");
  section.append(node("span","THIS WEEK + SIX FUTURE WEEKS","ppw-planner-board-kicker"),
   node("h2","Production board"));
  const summary=node("p",
   snapshot.preparedShows+" prepared for World Lock · "+
   snapshot.submittedShows+" submitted · "+
   snapshot.needsActionWeeks+" week"+(snapshot.needsActionWeeks===1?"":"s")+
   " need booking or confirmation. Prepared drafts stay drafts.",
   "ppw-planner-board-summary");
  const metrics=node("div","","ppw-pulse-production-metrics");
  for(const [value,label] of [[snapshot.preparedShows,"Prepared drafts"],[snapshot.submittedShows,"Submitted"],[snapshot.needsActionWeeks,"Weeks needing work"]] as const){
   const tile=node("div","","ppw-pulse-production-metric");
   tile.append(node("strong",String(value)),node("small",label));metrics.append(tile);
  }
  section.append(metrics);
  const supershow=source.sharedEvent&&typeof source.sharedEvent.year==="number"?source.sharedEvent:undefined;
  const supershowOffset=supershow?(supershow.year-1)*52+supershow.week-((source.year-1)*52+source.week):null;
  if(supershow&&supershowOffset!==null&&supershowOffset>=0&&
   (!snapshot.nextPremium||supershowOffset<=snapshot.nextPremium.offset)){
   // MPR11.8: an agreed joint supershow is the next big event from the day it is agreed.
   const event=node("section","","ppw-planner-board-premium");
   const timing=supershowOffset===0?"This week":supershowOffset===1?"Next week":"In "+supershowOffset+" weeks";
   event.append(node("span","ANNUAL SUPERSHOW","ppw-pulse-event-tag"),node("h3",supershow.name),
    node("p","Year "+supershow.year+" Week "+supershow.week+" · "+timing+
     (supershow.partnerName?" · with "+supershow.partnerName:"")));
   if(port.openSupershow){const open=button("Open shared card",()=>port.openSupershow?.(open),busy);event.append(open);}
   section.append(event);
  }else if(snapshot.nextPremium){
   const ppv=snapshot.nextPremium;
   const event=node("section","","ppw-planner-board-premium");
   const timing=ppv.offset===0?"This week":ppv.offset===1?"Next week":"In "+ppv.offset+" weeks";
   event.append(node("span","NEXT PPV","ppw-pulse-event-tag"),node("h3",ppv.name),
    node("p","Year "+ppv.year+" Week "+ppv.week+" · "+timing));
   const review=button("Review PPV week",()=>{
    const target=root.querySelector<HTMLElement>("#ppw-planner-week-"+ppv.year+"-"+ppv.week);
    if(target){target.scrollIntoView({block:"start"});target.focus({preventScroll:true});}
   },busy);
   event.append(review);section.append(event);
  }else{
   section.append(node("p","No confirmed PPV falls within this booking window. "+
    "Your annual calendar controls premium event dates.","ppw-planner-board-summary"));
  }
  const tiles=node("div","","ppw-planner-board-weeks");
  tiles.setAttribute("aria-label","Select a booking week");
  const selection=node("p","","ppw-pulse-week-selection");
  selection.setAttribute("role","status");
  for(const [index,week] of snapshot.weeks.entries()){
   const scheduled=source.weeks.find(w=>w.year===week.year&&w.week===week.week);
   // MPR11.9: the regular show the week before a PPV is its go-home show.
   const goHome=Boolean(snapshot.weeks[index+1]?.isPremium)&&!week.isPremium;
   const hasTv=Boolean(scheduled?.scheduled.some(s=>s.eventType==="REGULAR")||
    scheduled?.shows.some(s=>s.bookingClass==="REGULAR"));
   const hasPpv=Boolean(scheduled?.scheduled.some(s=>s.eventType==="MAJOR")||
    scheduled?.shows.some(s=>s.bookingClass==="PREMIUM"));
   const regularLabel=onAir(week.year,week.week)?"TV":"LIVE EVENT";
   const kind=hasTv&&hasPpv?regularLabel+" + PPV":hasPpv?"PPV":hasTv?regularLabel+(goHome?" · GO-HOME":""):"OFF WEEK";
   const tile=button("",()=>{
    const target=root.querySelector<HTMLElement>("#ppw-planner-week-"+week.key);
    for(const other of tiles.querySelectorAll<HTMLButtonElement>("button"))other.setAttribute("aria-pressed",String(other===tile));
    selection.textContent="Year "+week.year+" · Week "+week.week+" — "+week.label;
    if(target){target.scrollIntoView({block:"start"});target.focus({preventScroll:true});}
    else selection.textContent+=". No scheduled card to open.";
   },busy);
   tile.setAttribute("aria-pressed",String(week.year===source.year&&week.week===source.week));
   tile.classList.add("ppw-planner-board-tile");
   tile.dataset.state=week.state;
   tile.dataset.premium=String(week.isPremium);
   tile.dataset.hasBoth=String(hasTv&&hasPpv);
   if(goHome&&hasTv)tile.dataset.goHome="true";
   tile.setAttribute("aria-label","Year "+week.year+" Week "+week.week+
    ", "+(week.premiumName?"PPV "+week.premiumName+", ":"")+week.label);
   tile.replaceChildren(
    node("strong","W"+week.week),
    node("small","Y"+week.year+" · "+kind),
    node("span",week.label,"ppw-planner-board-state"));
   tiles.append(tile);
  }
  const shortcuts=node("nav","","ppw-v22-production-tabs");shortcuts.setAttribute("aria-label","Production workspaces");
  const go=(label:string,target:string)=>button(label,()=>root.querySelector<HTMLElement>(target)?.scrollIntoView({block:"start",behavior:"auto"}));
  const production=go("Production board",".ppw-planner-board-weeks");production.setAttribute("aria-pressed","true");const story=go("Storyline build",".ppw-planner-stories, .ppw-planner-outline");story.setAttribute("aria-pressed","false");for(const b of [production,story])b.addEventListener("click",()=>{production.setAttribute("aria-pressed",String(b===production));story.setAttribute("aria-pressed",String(b===story));});shortcuts.append(production,story);
  section.append(shortcuts,node("h3","The booking window","ppw-v22-production-section-title"),tiles,selection,summary);
  if(snapshot.programmes.length){
   const stories=node("section","","ppw-planner-stories");
   stories.append(node("h3","Storyline build"),
    node("p","Active Programmes stay visible even before their next chapter is booked. "+
     "Only actual linked matches and angles count as chapters; drafts remain provisional.",
     "ppw-planner-board-summary"));
   for(const lane of snapshot.programmes){
    const row=node("div","","ppw-planner-story-lane");
    row.append(node("strong",lane.name,"ppw-planner-story-title"));
    if(!lane.chapters.length)row.append(node("small",
     "No future chapters booked yet","ppw-planner-story-empty"));
    const weeks=node("div","","ppw-planner-story-weeks");
    for(const week of snapshot.weeks){
     const chapter=lane.chapters.find(c=>c.year===week.year&&c.week===week.week);
     const scheduled=source.weeks.find(w=>w.year===week.year&&w.week===week.week);
     const editable=scheduled?.canEdit===true&&source.canEdit;
     const draft=editable?scheduled?.shows.find(show=>
      show.draftId===chapter?.editableDraftId&&show.status==="DRAFT"&&show.venueId)??(
       !chapter?scheduled?.shows.find(show=>show.status==="DRAFT"&&show.venueId):undefined):undefined;
     const missing=editable&&!draft&&!chapter?scheduled?.scheduled.find(event=>
      !scheduled.shows.some(show=>show.bookingClass===
       (event.eventType==="MAJOR"?"PREMIUM":"REGULAR"))):undefined;
     const label=chapter?(chapter.finalePayoff?"Finale":
      chapter.matches&&chapter.segments?"Match + angle":
      chapter.matches?"Match":"Angle"):(draft||missing?"+":"—");
     const cell=draft||missing?
      button(label,()=>{
       if(draft)port.openCard(draft.draftId,lane.programmeId);
       else if(scheduled&&missing)edit(scheduled,undefined,missing.seriesId,
        lane.programmeId);
      },busy):node("span",label);
     cell.classList.add("ppw-planner-story-beat");
     if(draft||missing)cell.classList.add("ppw-planner-story-action");
     cell.dataset.submitted=String(chapter?.submitted??false);
     cell.dataset.hasChapter=String(Boolean(chapter));
     cell.dataset.finale=String(Boolean(chapter?.finalePayoff));
     cell.title="Year "+week.year+" Week "+week.week+(chapter?
      (chapter.finalePayoff?" · Planned on-screen payoff":"")+
      (chapter.submitted?" · Submitted":" · Draft"):" · No chapter booked");
     if(draft||missing)cell.setAttribute("aria-label",
      chapter?"Edit booked storyline chapter · "+lane.name+" · Year "+week.year+" Week "+week.week:
      "Plan week "+week.week+", year "+week.year+" · "+lane.name);
     weeks.append(cell);
    }
    row.append(weeks);stories.append(row);
   }
   if(snapshot.programmeCount>snapshot.programmes.length)
    stories.append(node("p","Showing "+snapshot.programmes.length+" of "+
     snapshot.programmeCount+" active or booked Programmes.","ppw-planner-board-summary"));
   section.append(stories);
  }else{
   section.append(node("p","Create a Programme or book a match or angle linked "+
    "to an existing storyline to build your next PPV.",
    "ppw-planner-board-summary"));
  }
  section.append(outlineEditor());
  const pending=source.weeks.find(w=>w.canEdit&&(
   w.shows.some(show=>show.status==="DRAFT"&&!show.ready)||
   w.scheduled.some(event=>!w.shows.some(show=>show.bookingClass===
    (event.eventType==="MAJOR"?"PREMIUM":"REGULAR")))||
   !w.shows.length&&w.required));
  if(pending){
   const draft=pending.shows.find(show=>show.status==="DRAFT"&&!show.ready&&show.venueId);
   const unplanned=pending.scheduled.find(s=>!pending.shows.some(show=>
    show.bookingClass===(s.eventType==="MAJOR"?"PREMIUM":"REGULAR")));
   const action=draft?()=>port.openCard(draft.draftId):()=>edit(pending,undefined,
    unplanned?.seriesId??pending.scheduled[0]?.seriesId??"");
   section.append(button(draft?"Continue Week "+pending.week+" card":
    "Plan Week "+pending.week+" show",action,busy||!source.canEdit||!draft&&!source.venues.length));
  }
  return section;
 }
 function draw(){
  activateWorkspaceRoot(root,"ppw-planner");root.replaceChildren();
  const header=node("header","","ppw-planner-header");
  const subhead=node("div","","ppw-v22-production-head");
  if(onBack)subhead.append(button("← Back",onBack));else subhead.append(node("span"));
  subhead.append(node("span",(data?.promotionName??"PPW")+" / PRODUCTION CONTROL"),node("strong",data?"W"+data.week:""));header.append(subhead);
  if(port.openCalendar){const calendar=button("Show Calendar",()=>port.openCalendar?.());calendar.classList.add("ppw-v22-production-calendar-link");header.append(calendar);}
  if(port.openSupershow&&!editing){
   const shared=button("Annual supershow",()=>port.openSupershow?.(shared));
   header.append(shared);
  }
  const title=node("div","","ppw-pulse-planner-title");
  const graphic=node("div","","ppw-pulse-planner-graphic");
  graphic.setAttribute("aria-hidden","true");
  for(let i=0;i<9;i++)graphic.append(node("span",""));
  title.append(node("span","CREATIVE / PRODUCTION BOARD","ppw-pulse-event-tag"),
   node("h1","Show Planner"),node("p","From the first booking to the final bell."),
   node("span","CURRENT WEEK + SIX FUTURE WEEKS","ppw-v22-production-window"),graphic);
  header.append(title);
  root.append(header);
  if(error)root.append(node("p",error,"ppw-planner-error"));
  if(!data){root.append(button(busy?"Loading…":"Retry",()=>void refresh(),busy));return;}
  if(!busy&&!editing)appendRightHand(root,data.rightHand,"Event planning");
  const summary=node("p",data.promotionName+" · Year "+data.year+", Week "+data.week,"ppw-planner-summary");
  summary.classList.add("ppw-v22-production-context");
  const homeMarketId=data.homeMarketId;
  const home=data.venues.find(v=>v.marketId===homeMarketId);
  const marketContext=node("p","HOME MARKET  /  "+(home?.marketName??"Not assigned")+" · "+(home?"Your promotion\u0027s local audience and venue territory":"See Business for your promotion identity"),"ppw-planner-home-market");
  const progress=buildSixWeekProduction(data.weeks,data.activeProgrammes??[]);
  if(!editing&&!bookThisWeek)root.append(buildBoard(progress));
  if(editing)root.append(summary,marketContext);
  if(editing){
   const form=node("section","","ppw-planner-form");
   form.append(node("h2","Year "+editing.year+" · Week "+editing.week));
   const markets=new Map<string,{name:string;home:boolean}>();
   for(const v of data.venues)markets.set(v.marketId,{
    name:v.marketName,home:v.marketId===data.homeMarketId});
   const choices=[...markets.entries()].sort((a,b)=>Number(b[1].home)-
    Number(a[1].home)||a[1].name.localeCompare(b[1].name));
   const market=document.createElement("select");
   market.setAttribute("aria-label","Show market");
   for(const [id,meta] of choices){
    const o=document.createElement("option");o.value=id;
    o.textContent=(meta.home?"★ YOUR HOME · ":"")+meta.name;
    market.append(o);
   }
   market.value=marketId;
   market.onchange=()=>{
    marketId=market.value;
    venueId=data!.venues.find(v=>v.marketId===marketId)?.venueId??"";
    draw();
   };
   const venues=document.createElement("select");
   venues.setAttribute("aria-label","Show venue");venues.disabled=busy;
   for(const v of data.venues.filter(v=>v.marketId===marketId)){
    const option=document.createElement("option");option.value=v.venueId;
    const competing=venuePressureCount(data!,editing.year,editing.week,day,v.venueId);
    option.textContent=v.name+" · "+v.capacity.toLocaleString("en-GB")+
     " seats · "+formatMoney(v.weeklyHireCost)+" hire"+
     (competing?" · Other interest: "+competing:"");
    venues.append(option);
   }
   venues.value=venueId;venues.onchange=()=>{venueId=venues.value;draw();};
   form.append(node("p","Booking: "+
    (editing.scheduled.find(s=>s.seriesId===selectedSeriesId)?.name??
    "Weekly show"),"ppw-planner-calendar-label"));
   form.append(node("label","Market"),market,node("label","Venue"),venues);
   const currentVenue=data.venues.find(v=>v.venueId===venueId);
   if(currentVenue){
    const context=node("section","","ppw-planner-market-context");
    context.append(node("span","MARKET INTELLIGENCE","ppw-planner-context-kicker"),
     node("h3",currentVenue.marketName+
      (currentVenue.home?" / HOME ADVANTAGE":" / AWAY SHOW")),
     node("p",currentVenue.home?
      "Your promotion's established territory. These are current local market signals, not an attendance forecast.":
      "Away-market awareness and audience loyalty may differ. This is current local information, not a promised turnout."));
    const figures=node("div","","ppw-planner-market-metrics");
    for(const [label,value] of [
     ["Local awareness",currentVenue.awareness],
     ["Live-show strength",currentVenue.liveStrength],
     ["Loyalty",currentVenue.loyalty],
     ["Audience potential",currentVenue.audiencePotential],
     ["Wrestling interest",currentVenue.wrestlingInterest],
     ["Spending power",currentVenue.spendingIndex]
    ] as const){
     const stat=node("div","","ppw-planner-market-stat");
     stat.append(node("span",label),node("strong",Math.round(value).toString()));
     const rail=node("span","","ppw-planner-market-rail");
     const bar=node("span","","ppw-planner-market-fill");
     bar.style.width=Math.min(100,Math.max(0,value))+"%";
     rail.append(bar);stat.append(rail);figures.append(stat);
    }
    context.append(figures);
    const rival=currentVenue.strongestRival;
    const competition=node("div","","ppw-planner-competition");
    if(rival){
     competition.append(node("span","LOCAL COMPETITION","ppw-planner-context-kicker"),
      node("strong",rival.name+" · "+rival.tier.replaceAll("_"," ").toLowerCase()+
       (rival.basedHere?" · Local promotion":"")),
      node("p","Their local strength: "+Math.round(rival.liveStrength)+"/100 · Yours: "+
       Math.round(currentVenue.liveStrength)+"/100. Consider your following before choosing this market.",
       "ppw-planner-market-note"));
    }else competition.append(node("p","No other active promotion has an established local following here.",
     "ppw-planner-market-note"));
    const venueBrief=node("section","","ppw-planner-venue-brief");
    venueBrief.append(node("span","THE BUILDING","ppw-planner-context-kicker"),
     node("strong",currentVenue.name));
    const venueStats=node("div","","ppw-planner-venue-stats");
    for(const [caption,score] of [
     ["Prestige",currentVenue.prestige],
     ["Production suitability",currentVenue.productionSuitability]
    ] as const){
     const tile=node("div","","ppw-planner-venue-score");
     tile.append(node("span",caption),
      node("strong",score===null?"Not rated":Math.round(score)+"/100"));
     venueStats.append(tile);
    }
    venueBrief.append(venueStats);
    context.append(venueBrief);
    context.append(competition,node("p",
     "Venue capacity: "+currentVenue.capacity.toLocaleString("en-GB")+
     " · Hire cost: "+formatMoney(currentVenue.weeklyHireCost)+
     ". Choose a venue that suits your event and finances.",
     "ppw-planner-market-note"));
    form.append(context);
   }
   const selected=editing.scheduled.find(x=>x.seriesId===selectedSeriesId);
   const planned=editing.shows.find(x=>x.draftId===selectedDraft);
   const premium=selected?.eventType==="MAJOR"||planned?.bookingClass==="PREMIUM";
   if(premium){
    const poster=posterAction(planned?.showName??selected?.name??"Premium event",
     {year:editing.year,week:editing.week,seriesId:selectedSeriesId},planned);
    if(poster)form.append(poster);
   }
   const contract=data.broadcastSlot,idx=(editing.year-1)*52+editing.week-1;
   const fixed=!premium&&contract&&idx>=contract.startWeekIndex&&idx<=contract.endWeekIndex;
   if(fixed)day=contract.day;
   const weekdays=["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
   form.append(node("label",fixed?"Contracted TV day":"Show day"));
   if(fixed){
    const lock=node("div",weekdays[contract.day-1]+" · "+
     String(contract.hour).padStart(2,"0")+":00","ppw-planner-day-locked");
    lock.setAttribute("aria-label","Contracted TV day: "+weekdays[contract.day-1]+
     " at "+String(contract.hour).padStart(2,"0")+":00");
    form.append(lock,node("p",contract.networkName+" · Fixed by your broadcast agreement.",
     "ppw-planner-calendar-label"));
    if(data.eventFinance){
     const target=showProgramme({bookingClass:"REGULAR",tier:data.eventFinance.tier,
      seriesName:selected?.name,offerCode:contract.offerCode}).targetMinutes;
     form.append(node("p","Aim for "+target+" min of matches and angles. Below "+Math.ceil(target*.82)+
      " min on air, expect "+(planned?.legacyBroadcastValuation?"":"fewer viewers and ")+"no network bonus. Three straight misses trigger a warning.","ppw-planner-calendar-label"));
    }
    const rivals=(data.sameNight??[]).filter(r=>idx>=r.startWeekIndex&&idx<=r.endWeekIndex);
    if(rivals.length){
     // MPR11.9 3.7b: head to head in the same TV window. Main events show once announced (card ready).
     const night=node("div","","ppw-planner-same-night");
     night.append(node("span","HEAD TO HEAD","ppw-planner-context-kicker"));
     for(const rival of rivals){
      const card=rival.announced.find(a=>a.weekIndex===idx);
      night.append(node("p",rival.promotionName+" · "+rival.networkName+" · "+
       (card?"Announced main event: "+card.mainEvent:"Card not announced yet"),"ppw-planner-same-night-rival"));
     }
     night.append(node("p","Same night, same hour: the stronger show wins viewers in the Ratings War. Put your best match on top to fight for the night, or ask for another broadcast day to avoid them.",
      "ppw-planner-calendar-label"));
     form.append(night);
    }
    if(port.openDeals)form.append(button("Request another broadcast day",()=>
     port.openDeals?.({year:editing!.year,week:editing!.week,
      seriesId:selectedSeriesId,...(selectedDraft?{draftId:selectedDraft}:{})})));
   }else{
    const choices=node("div","","ppw-planner-day-grid");
    choices.setAttribute("role","group");choices.setAttribute("aria-label","Show day");
    for(let d=1;d<=7;d++){
     const pick=button(weekdays[d-1]!,()=>{day=d;draw();},busy);
     pick.classList.add("ppw-planner-day-choice");
     pick.setAttribute("aria-pressed",String(day===d));
     choices.append(pick);
    }
    form.append(choices);
    if(premium)form.append(node("p",
     "PPVs normally run on Saturday or Sunday. Any day is available.",
     "ppw-planner-calendar-label"));
   }
   const contenders=venuePressureCount(data,editing.year,editing.week,day,venueId);
   if(contenders){
    const warning=node("section","","ppw-planner-contention");
    warning.setAttribute("role","status");
    warning.append(node("strong","Other promotions are eyeing this venue"),
     node("p",contenders+" other "+(contenders===1?"promotion has":"promotions have")+
      " planned a show here on the same day. Neither booking has priority yet. "+
      "You can keep your choice, or avoid a possible clash."));
    const ownDays=new Set(editing.shows.filter(s=>s.draftId!==selectedDraft)
     .flatMap(s=>s.day===null?[]:[s.day]));
    const freeDays=freeVenueDays(data,editing.year,editing.week,venueId)
     .filter(d=>!ownDays.has(d));
    const alternative=fixed?undefined:freeDays.find(d=>d!==day);
    if(alternative){
     const dayName=["","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"][alternative];
     warning.append(button("Try "+dayName+" instead",()=>{day=alternative;draw();}));
    }
    const otherVenue=data.venues.find(v=>v.marketId===marketId&&v.venueId!==venueId&&
     venuePressureCount(data!,editing!.year,editing!.week,day,v.venueId)===0);
    if(otherVenue)warning.append(button("Choose "+otherVenue.name+" instead",()=>{
     venueId=otherVenue.venueId;draw();
    }));
    form.append(warning);
   }else{
    form.append(node("p","No other promotion currently has a show planned at this "+
     "venue on this day. Venue arrangements remain provisional until the booking deadline.",
     "ppw-planner-venue-clear"));
   }
   const ticket=document.createElement("select");ticket.setAttribute("aria-label","Ticket strategy");
   for(const value of ticketStrategies){
    const opt=document.createElement("option");opt.value=value;opt.textContent=value.toLowerCase();ticket.append(opt);
   }
   ticket.value=strategy;
   const production=document.createElement("select");
   production.setAttribute("aria-label","Show production");
   for(const level of PRODUCTION_LEVELS){
    const option=document.createElement("option");
    option.value=level;
    option.textContent=level[0]+level.slice(1).toLowerCase();
    production.append(option);
   }
   production.value=productionLevel;
   production.onchange=()=>{productionLevel=production.value as ProductionLevel;draw();};
   const preview=currentVenue?venuePreview({
    name:data.promotionName,event:planned?.showName??selected?.name??(premium?"Premium event":"Weekly show"),
    style:data.arenaStyle,level:productionLevel,venueId:currentVenue.venueId,capacity:currentVenue.capacity,
    angle:arenaAngle,changeAngle:index=>{arenaAngle=index;}
   }):undefined;
   const finance=node("section","","ppw-planner-event-finance");
   const economics=data.eventFinance;
   if(economics&&currentVenue&&data.homeMarketId){
    const target=(editing!.year-1)*52+editing!.week-1;
    const recentPremiumEvents=(economics.recentPremiumWeeks??[]).filter(week=>week>=target-6&&week<target).length;
    const quote=(venue:PlannerVenue,ticketStrategy:typeof strategy)=>previewEventFinances({
     ...economics,recentPremiumEvents,legacyBroadcastValuation:planned?.legacyBroadcastValuation,capacity:venue.capacity,weeklyHireCost:venue.weeklyHireCost,
     away:!venue.home,marketId:venue.marketId,eventType:premium?"MAJOR":"REGULAR",
     ticketStrategy,productionLevel,premium,market:venue,local:venue,
     localShowPressure:localShowPressure(economics.recentLocalShows??[],venue.marketId,target),
    },{people:[],participants:0,appearanceFees:0});
    const showComparison=()=>{
     const open=[...finance.querySelectorAll<HTMLDetailsElement>("details")].map(detail=>detail.open);
     const current=quote(currentVenue,strategy);
     preview?.setAttendance(current.attendance);
     finance.replaceChildren(node("h3","Box office estimate"),
      node("p","Before the cast is booked. This uses local ticket demand and base costs. Cast, staff savings and rival shows can change the result."));
     if(premium)finance.append(node("p",(recentPremiumEvents?
      "PPV estimate accounts for "+recentPremiumEvents+" certified premium event"+
       (recentPremiumEvents===1?"":"s")+" in the preceding six weeks.":
      "No certified premium events in the preceding six weeks.")+
      " Unknown future events and booking stakes are not assumed."));
     const figures=node("dl","","ppw-planner-finance-figures");
     for(const [label,value] of [
      ["Estimated gate",formatMoney(current.gate)],
      ...(premium?[["Estimated PPV buys",tickets(current.buys??0)],
       ["Estimated PPV distribution",formatMoney(current.ppv)],["Estimated net before talent",formatMoney(current.net)]]:[]),
      ["Hire, production and base travel",formatMoney(current.costs)],
      ["Of which production",formatMoney(current.production)],
      ["Tickets to break even",tickets(current.breakEven)],
      ["Estimated attendance",tickets(current.attendance)+" / "+tickets(currentVenue.capacity)],
      ["Sellout result before talent",formatMoney(current.selloutNet)]
     ])figures.append(node("dt",label),node("dd",value));
     finance.append(figures);
     if(current.breakEven>currentVenue.capacity)
      finance.append(node("p","Even a sellout falls short of base costs at this ticket price.","ppw-planner-finance-risk"));
     else if(current.net<0)finance.append(node("p","Projected event income falls short of base costs.","ppw-planner-finance-risk"));
     const gates=node("details","","ppw-planner-finance-comparison") as HTMLDetailsElement;
     gates.open=open[0]??false;
     gates.append(node("summary","Compare ticket prices"));
     for(const choice of ticketStrategies){
      const option=quote(currentVenue,choice);
      const label=choice[0]+choice.slice(1).toLowerCase();
      gates.append(node("p",label+" · "+formatMoney(option.ticketYield)+" a seat · "+
       tickets(option.attendance)+" expected · "+formatMoney(option.net)+" after base costs"));
     }
     finance.append(gates);
     const alternatives=data!.venues.filter(v=>v.venueId!==venueId&&v.marketId===marketId);
     if(!alternatives.length)return;
     const venues=node("details","","ppw-planner-finance-comparison") as HTMLDetailsElement;
     venues.open=open[1]??false;
     venues.append(node("summary","Compare venues in "+currentVenue.marketName));
     for(const venue of alternatives){
      const option=quote(venue,strategy);
      const rival=venuePressureCount(data!,editing!.year,editing!.week,day,venue.venueId);
      const row=node("div","","ppw-planner-finance-venue");
      row.append(node("strong",venue.name),node("p",tickets(venue.capacity)+" seats · "+
       formatMoney(venue.weeklyHireCost)+" hire · "+formatMoney(option.net)+" after base costs"+
       (rival?" · shared venue interest":"")),button("Choose "+venue.name,()=>{venueId=venue.venueId;draw();},busy));
      venues.append(row);
     }
     finance.append(venues);
    };
    showComparison();
    ticket.onchange=()=>{strategy=ticket.value as typeof strategy;showComparison();};
   }else ticket.onchange=()=>{strategy=ticket.value as typeof strategy;};
   form.append(node("label","Ticket strategy"),ticket,node("label","Show production"),production);
   if(preview)form.append(preview.root);
   if(finance.hasChildNodes())form.append(finance);
   const savePlan=button(busy?"Saving…":"Save show",()=>void save(),busy);
   savePlan.dataset.ppwAction="primary";
   form.append(savePlan,
    button("Cancel",()=>{editing=null;pendingSave=null;draw();},busy));
   root.append(form);return;
  }
  for(const week of data.weeks){
   // A contract may license Friday airtime, but fortnightly television
   // doesn't make off-weeks compulsory. Keep the seven-week timeline above;
   // render detailed booking forms only for due/actually booked weeks.
   if(!week.required&&!week.shows.length)continue;
   const card=node("section","","ppw-planner-week");
   card.id="ppw-planner-week-"+week.year+"-"+week.week;
   card.tabIndex=-1;
   const state=progress.weeks.find(w=>w.year===week.year&&w.week===week.week)?.state;
   const status=state==="NO_SHOW_DUE"?"NO TV OR PPV DUE":
    state==="SUBMITTED"?"SUBMITTED":
    state==="READY_FOR_LOCK"?"PREPARED FOR WORLD LOCK":
    state==="CARD_IN_PROGRESS"?"FINISH YOUR CARD":
    state==="PARTIALLY_BOOKED"?"BOOKING IN PROGRESS":
    week.required?"SHOW NEEDS PLANNING":"NO SHOW PLANNED";
   card.dataset.bookingState=state==="SUBMITTED"||state==="READY_FOR_LOCK"?"ready":
    state==="CARD_IN_PROGRESS"?"attention":
    state==="PARTIALLY_BOOKED"?"booked":"empty";
   card.append(node("span",status,"ppw-planner-booking-state"));
   const hasTv=week.scheduled.some(s=>s.eventType==="REGULAR")||
    week.shows.some(show=>show.bookingClass==="REGULAR");
   const hasPpv=week.scheduled.some(s=>s.eventType==="MAJOR")||
    week.shows.some(show=>show.bookingClass==="PREMIUM");
   const shared=sharedOn(data,week);
   const eventCount=week.shows.length+unplannedEvents(week).length+Number(!!shared);
   card.append(node("h2",bookThisWeek&&week.offset===0?
    (eventCount>1?"Choose this week’s event":eventCount===0?"No show this week":"This week’s event"):
    "Year "+week.year+" · Week "+week.week),
    node("p",hasTv&&hasPpv?(onAir(week.year,week.week)?"TV":"Live event")+" and PPV scheduled this week":
     hasPpv?"PPV week":hasTv?(onAir(week.year,week.week)?"Television week":"Live event week"):shared?"Shared supershow week":"Optional show week"));
   const contracted=data.broadcastSlot,weekIndex=(week.year-1)*52+week.week-1;
   const dueTV=week.scheduled.find(s=>s.eventType==="REGULAR");
   const normal=seriesNight(data.promotionName,dueTV?.seriesId);
   if(dueTV&&contracted&&weekIndex>=contracted.startWeekIndex&&
    weekIndex<=contracted.endWeekIndex)
    card.append(node("span",contracted.networkName+" · "+
     (dueTV.cadenceWeeks===1?"Weekly":dueTV.cadenceWeeks===2?
      "Alternate-week":"Every "+dueTV.cadenceWeeks+" weeks")+" TV "+
     ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"][contracted.day-1]+" "+
     String(contracted.hour).padStart(2,"0")+":00"+
     (normal&&normal!==contracted.day?" · replaces "+["Mon","Tue","Wed","Thu","Fri","Sat","Sun"][normal-1]:""),"ppw-planner-week-tv-slot"));
   if(week.scheduled?.length)card.append(node("p",
    "On the calendar: "+week.scheduled.map(s=>s.name+" ("+
     (s.role==="FLAGSHIP"?"A":s.role==="SECONDARY"?"B":s.role==="PREMIUM"?"PPV":s.role)+")").join(" · "),
    "ppw-planner-calendar-label"));
   for(const show of week.shows){
    // Actual themed show art is displayed when opening the show or Results,
    // not repeated for every future fixture in the operational Planner.
    const event=node("article","","ppw-pulse-event-card");
    event.dataset.bookingClass=show.bookingClass;
    event.dataset.state=show.status==="SUBMITTED"?"submitted":show.ready?"prepared":"draft";
    event.setAttribute("aria-label",show.showName+" · "+(show.bookingClass==="PREMIUM"?"Premium event":"Regular event"));
    event.append(node("span",show.bookingClass==="PREMIUM"?"PREMIUM EVENT":"REGULAR EVENT","ppw-pulse-event-tag"),
     node("strong",show.showName,"ppw-planner-week-show-name"));
    const dayName=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"][(show.day??0)-1];
    event.append(node("p",
     (dayName??"Day unassigned")+" · "+(show.venueName??"Venue not chosen")+" · "+
     (show.marketName??"Market not chosen")+" · "+show.slots+" card slots · "+
     (show.productionLevel??"STANDARD").toLowerCase()+" production"+
     (show.status==="SUBMITTED"?" · Submitted · read-only.":show.ready?" · Prepared for World Lock":" · Draft")));
    const competing=show.venueId&&show.day!==null?
     venuePressureCount(data,week.year,week.week,show.day,show.venueId):0;
    if(competing)event.append(node("p",competing+" other "+
     (competing===1?"promotion is":"promotions are")+
     " planning to use this venue on the same day. The venue remains contested "+
     "until bookings close.","ppw-planner-week-contention"));
    if(show.venueId&&(week.canEdit&&show.status==="DRAFT"||show.ready||show.status==="SUBMITTED"))
     event.append(button(week.canEdit&&show.status==="DRAFT"?"Edit card":"View card",
      ()=>port.openCard(show.draftId),busy));
    else if(show.status!=="SUBMITTED"){
     if(!show.venueId)event.append(node("p","Confirm a venue to start booking the card."));
     else if(!week.canEdit)event.append(node("p","Booking is closed during World Lock."));
    }
    if(week.canEdit&&show.status==="DRAFT")
     event.append(button("Change venue / date",()=>edit(week,show),busy));
    if(show.bookingClass==="PREMIUM"){
     const poster=posterAction(show.showName,{year:week.year,week:week.week,seriesId:show.showSeriesId??""},show);
     if(poster)event.append(poster);
    }
    card.append(event);
   }
   if(shared&&port.openSupershow){
    const event=node("article","","ppw-pulse-event-card");
    event.dataset.bookingClass="PREMIUM";
    event.append(node("span","SHARED SUPERSHOW","ppw-pulse-event-tag"),
     node("strong",shared.name,"ppw-planner-week-show-name"),
     node("p",shared.status==="SUBMITTED"?"Submitted":"Joint card · Both managers confirm"));
    const action=button("Open shared card",()=>port.openSupershow?.(action),busy);
    event.append(action);card.append(event);
   }
   if(week.canEdit){
    for(const s of unplannedEvents(week)){
      card.append(button(s.eventType==="MAJOR"?
       "Book PPV · "+s.name:"Plan "+s.name,
       ()=>edit(week,undefined,s.seriesId),busy||!data.venues.length));
      if(s.eventType==="MAJOR"){
       const poster=posterAction(s.name,{year:week.year,week:week.week,seriesId:s.seriesId});
       if(poster)card.append(poster);
      }
    }

   }
   root.append(card);
  }
  if(!editing&&bookThisWeek)root.append(buildBoard(progress));
  if(!editing)root.append(summary,marketContext);
 }
 void refresh();
}
