import "./world-calendar.css";
import type {AnnualPosterAttachment,AnnualPosterEdition} from "../domain/custom-ppv-poster.js";
import {openPpvPosterEditor,type PosterEditReply,type PosterMutation} from "./custom-ppv-poster.js";
import {activeRightHandCharacter,appendRightHand} from "./right-hand.js";
import type {RightHandCharacter} from "../domain/right-hand.js";
import {confirmAction} from "./confirm-action.js";
import {eventDesign} from "./broadcast-identity.js";
import {createPromotionLogo} from "./promotion-logo.js";
import {promotionBrand} from "./broadcast-identity.js";
import {seriesDue,weekIndex,type ShowSeries,type ShowRole}
 from "../domain/show-calendar.js";
import {lateOwnPpvWindow,validateAnnualPremiumEvents,type AnnualPremiumEvent,
 type PremiumPolicy} from "../domain/annual-premium-plan.js";
import type {StandingTier} from "../domain/annual-promotion-standing.js";
import type {CalendarBooking,PremiumCalendarEdition}
 from "../db/calendar-workspace.js";
import {calendarBookingForSeries,calendarBookingLocation,calendarBookingState}
 from "./calendar-booked-show.js";
import {yearWeekEvents} from "./calendar-week-agenda.js";
import {calendarSeriesPreview,setSeriesCadence,SERIES_CADENCES}
 from "./calendar-series-preview.js";
export interface CalendarPlanningTarget {
 year:number;week:number;seriesId:string;draftId?:string;
}
export interface CalendarPort{
 openPlanner?(target:CalendarPlanningTarget):void;
 openCard?(draftId:string):void;
 load():Promise<{promotionId?:string;promotionName:string;year:number;week:number;worldRevision:number;
 customPosterUploads?:boolean;canEdit:boolean;eventPosterStyle?:string|null;broadcastPackage?:string|null;series:ShowSeries[];
 broadcastSlot?:{offerCode:string;networkName:string;day:number;hour:number;
  startWeekIndex:number;endWeekIndex:number}|null;
 bookings?:CalendarBooking[];premiumEditions?:PremiumCalendarEdition[];annualPosters?:AnnualPosterAttachment[];
 annual?:{tier:StandingTier;policyStartYear?:number;policy:PremiumPolicy;
  recommended?:number;character?:RightHandCharacter|null;recentPpvNet?:number|null;previousCap?:number|null;
  years:{
  year:number;confirmed:boolean;events:AnnualPremiumEvent[];
  suggested:AnnualPremiumEvent[]}[]};
 weeks:{year:number;week:number;offset:number;shows:ShowSeries[]}[];
 /** MPR11.8: next agreed joint supershow. */
 sharedSupershow?:{name:string;status:"NEGOTIATING"|"SUBMITTED";year:number;week:number;partnerName:string|null}|null;
 worldWeeks?:{year:number;week:number;offset:number;events:{
 promotionId:string;promotionName:string;seriesId:string;name:string;
 role:ShowRole;eventType:string;importance:number}[]}[]}>;
 savePoster?(input:PosterMutation):Promise<PosterEditReply>;
 cleanupPosters?():Promise<{removed:number;retry:number;more:boolean}>;
 save(input:{requestId:string;expectedRevision:number;series:ShowSeries}):Promise<unknown>;
 archive(input:{requestId:string;expectedRevision:number;seriesId:string}):Promise<unknown>;
 saveAnnual?(input:{requestId:string;expectedRevision:number;
  year:number;events:AnnualPremiumEvent[]}):Promise<unknown>;
 renameBooked?(input:{requestId:string;expectedRevision:number;draftId:string;
  year:number;week:number;name:string}):Promise<unknown>;
}
const node=(tag:string,text="",css="")=>{
 const el=document.createElement(tag);el.textContent=text;el.className=css;return el;};
const label=(role:ShowRole)=>role==="FLAGSHIP"?"A show · Flagship":
 role==="SECONDARY"?"B show · Secondary":role==="DEVELOPMENTAL"?"Developmental":
 role==="PREMIUM"?"Premium PPV":"Special / PPV";
export function mountWorldCalendar(root:HTMLElement,port:CalendarPort,back:()=>void){
 let data:Awaited<ReturnType<CalendarPort["load"]>>|null=null;
 let editing:ShowSeries|null=null,busy=false,error="";
 let mode:"mine"|"world"="mine",ppvOnly=false,manageExpanded=false;
 let calendarSection="agenda";
 let posterCleanup="";
 let pendingChange:{fingerprint:string;requestId:string}|null=null;
 let yearChosen:number|null=null,yearActiveWeek:number|null=null;
 const yearlyDrafts=new Map<number,AnnualPremiumEvent[]>();
 let pendingYear:{fingerprint:string;requestId:string}|null=null;
 let pendingRename:{fingerprint:string;requestId:string}|null=null;
 const renamedDrafts=new Map<string,string>();
 const premiumEdition=(year:number,week:number)=>
  (data?.premiumEditions??[]).find(x=>x.year===year&&x.week===week)??null;
 const draftKey=(draft:PremiumCalendarEdition)=>draft.draftId;
 function button(name:string,click:()=>void,disabled=false){
  const b=node("button",name,"ppw-calendar-button") as HTMLButtonElement;
  b.type="button";b.disabled=disabled;b.onclick=click;return b;
 }
 function field(name:string,control:HTMLElement){
  const f=node("label","","ppw-calendar-field");
  f.append(node("span",name),control);return f;
 }
 async function load(){
  busy=true;render();
  try{data=await port.load();error="";}catch(e){error=e instanceof Error?e.message:"Calendar unavailable";}
  finally{busy=false;render();}
 }
 async function change(archiveId?:string){
  if(!data||busy||(!archiveId&&!editing))return;
  if(!archiveId&&editing){
   const checked=calendarSeriesPreview(editing,data.series,data.year,data.week);
   if(!checked.valid){error=checked.message;render();return;}
  }
  const input=archiveId?{expectedRevision:data.worldRevision,seriesId:archiveId}:
   {expectedRevision:data.worldRevision,series:{...editing!}};
  const fingerprint=JSON.stringify(input);
  if(!pendingChange||pendingChange.fingerprint!==fingerprint)
   pendingChange={fingerprint,requestId:crypto.randomUUID()};
  const requestId=pendingChange.requestId;
  busy=true;error="";render();
  try{
   const result=archiveId?
    await port.archive({requestId,expectedRevision:data.worldRevision,seriesId:archiveId}):
    await port.save({requestId,expectedRevision:data.worldRevision,series:{...editing!}});
   const status=result&&typeof result==="object"&&"status" in result?
    result.status:null;
   if(status==="STALE"){
    // A second manager may have changed a contract in this same World.
    // Refresh the authoritative revision without discarding this event edit.
    pendingChange=null;
    data=await port.load();
    throw new Error("The World changed. Your event choices are preserved. Review the dates and save again.");
   }
   if(status!=="APPLIED"&&status!=="REPLAYED")
    throw new Error("The calendar change was not confirmed. Your choices remain available to retry.");
   // The command receipt survives a lost HTTP reply OR failed post-save read.
   // A retry with the same ID replays the result, not a second series INSERT.
   const refreshed=await port.load();
   data=refreshed;editing=null;pendingChange=null;error="";
  }catch(e){error=e instanceof Error?e.message:"Calendar change failed";}
  finally{busy=false;render();}
 }
 function form(){
  const s=editing!,section=node("section","","ppw-calendar-form");
  section.append(node("h2",s.seriesId==="NEW"?"Create recurring event":"Edit recurring event"));
  section.append(node("p","Every date below is a future broadcast slot. Booking the venue and match card happens in Planner.",
   "ppw-calendar-form-help"));
  const name=document.createElement("input");name.type="text";name.maxLength=80;
  name.value=s.name;name.setAttribute("aria-label","Event name");
  section.append(field("Event name",name));
  const role=document.createElement("select");role.setAttribute("aria-label","Event role");
  const roles:ShowRole[]=s.role==="FLAGSHIP"?["FLAGSHIP"]:
   ["SECONDARY","DEVELOPMENTAL","SPECIAL","PREMIUM"];
  for(const value of roles){
   const option=document.createElement("option");option.value=value;option.textContent=label(value);
   role.append(option);
  }
  role.value=s.role;section.append(field("Event type",role));
  const cadence=document.createElement("select");
  cadence.setAttribute("aria-label","Repeat frequency");
  for(const option of SERIES_CADENCES){
   const item=document.createElement("option");item.value=String(option.weeks);
   item.textContent=option.label;cadence.append(item);
  }
  const custom=document.createElement("option");custom.value="custom";custom.textContent="Custom frequency";
  cadence.append(custom);
  cadence.value=SERIES_CADENCES.some(c=>c.weeks===s.cadenceWeeks)?
   String(s.cadenceWeeks):"custom";
  section.append(field("Repeat",cadence));
  const customCadence=document.createElement("input");customCadence.type="number";
  customCadence.min="1";customCadence.max="260";customCadence.step="1";
  customCadence.value=String(s.cadenceWeeks);
  customCadence.setAttribute("aria-label","Custom repeat interval in weeks");
  const customField=field("Every how many weeks?",customCadence);
  customField.hidden=cadence.value!=="custom";section.append(customField);
  const cycle=document.createElement("input");cycle.type="number";
  cycle.min="1";cycle.max=String(s.cadenceWeeks);
  cycle.step="1";cycle.value=String(s.anchorWeek+1);
  cycle.setAttribute("aria-label","First week in repeat cycle");
  const cycleLabel=node("span",s.cadenceWeeks===52?
   "Annual show week (1–52)":"First week of the repeat cycle");
  const cycleField=field("",cycle);cycleField.firstElementChild?.replaceWith(cycleLabel);
  section.append(cycleField);
  const importance=document.createElement("input");importance.type="number";
  importance.min="1";importance.max="100";importance.step="1";importance.value=String(s.importance);
  importance.setAttribute("aria-label","Event importance");
  section.append(field("Advertised show importance (1–100)",importance));
  section.append(node("p",
   "Advertised importance affects booking presentation, not earned prestige. Heritage is recognised only after certified shows.",
   "ppw-calendar-tradition"));
  const forecast=node("div","","ppw-calendar-forecast");
  forecast.setAttribute("aria-live","polite");
  section.append(forecast);
  const save=button("Save event",()=>void change(),busy);
  const refresh=()=>{
   const outcome=calendarSeriesPreview(s,data!.series,data!.year,data!.week);
   forecast.replaceChildren();
   forecast.append(node("strong","NEXT APPEARANCES","ppw-calendar-forecast-kicker"));
   if(outcome.occurrences.length){
    const dates=node("div","","ppw-calendar-forecast-dates");
    for(const date of outcome.occurrences)
     dates.append(node("span","YEAR "+date.year+" · WEEK "+date.week));
    forecast.append(dates);
   }
   const message=node("p",outcome.message,outcome.valid?
    "ppw-calendar-forecast-ok":"ppw-calendar-forecast-warning");
   forecast.append(message);
   save.disabled=busy||!outcome.valid;
   cycleLabel.textContent=s.cadenceWeeks===52?
    "Annual show week (1–52)":"First week of the repeat cycle";
   cycle.max=String(Math.max(1,s.cadenceWeeks));
  };
  name.oninput=()=>{s.name=name.value;refresh();};
  role.onchange=()=>{
   s.role=role.value as ShowRole;
   s.eventType=["SPECIAL","PREMIUM"].includes(s.role)?"MAJOR":"REGULAR";
   refresh();
  };
  cadence.onchange=()=>{
   customField.hidden=cadence.value!=="custom";
   if(cadence.value!=="custom"){
    Object.assign(s,setSeriesCadence(s,Number(cadence.value)));
    customCadence.value=String(s.cadenceWeeks);
    cycle.value=String(s.anchorWeek+1);
   }
   refresh();
  };
  customCadence.oninput=()=>{
   Object.assign(s,setSeriesCadence(s,Number(customCadence.value)));
   cycle.value=String(s.anchorWeek+1);refresh();
  };
  cycle.oninput=()=>{s.anchorWeek=Number(cycle.value)-1;refresh();};
  importance.oninput=()=>{s.importance=Number(importance.value);refresh();};
  section.append(save,button("Cancel",()=>{editing=null;error="";render();},busy));
  refresh();
  return section;
 }
 /** Year-opening PPV commitments are weeks/identities, not early match cards.
  * One compact world command on confirmation; buttons never write on tap. */
 function yearData(){
  if(!data?.annual)return null;
  if(yearChosen===null||!data.annual.years.some(x=>x.year===yearChosen))
   yearChosen=data.year;
  return data.annual.years.find(x=>x.year===yearChosen)??null;
 }
 function isProtectedYear(row:NonNullable<ReturnType<typeof yearData>>){
  return !!data?.annual&&(row.year<(data.annual.policyStartYear??1)||
   row.year===data.year&&data.week>1&&(!row.confirmed||!!(row as {late?:boolean}).late));
 }
 // MPR11.9: one own PPV may be added to a season that began without a plan.
 async function addLateOwnPpv(seriesId:string,week:number){
  if(!data||busy||!port.saveAnnual)return;
  busy=true;error="";render();
  try{
   const result=await port.saveAnnual({requestId:crypto.randomUUID(),expectedRevision:data.worldRevision,
    year:data.year,events:[{seriesId,week}]});
   const status=result&&typeof result==="object"&&"status" in result?String(result.status):"";
   if(status==="STALE")throw new Error("The World changed. Review and try again.");
   if(status!=="APPLIED"&&status!=="REPLAYED")throw new Error("Your PPV wasn't added. Review and retry.");
   data=await port.load();
  }catch(e){error=e instanceof Error?e.message:"Could not add this PPV";}
  finally{busy=false;render();}
 }
 function yearEvents(year:number):AnnualPremiumEvent[]{
  const yearRow=data?.annual?.years.find(x=>x.year===year);
  if(!yearRow)return [];
  return yearlyDrafts.get(year)??(yearRow.confirmed||isProtectedYear(yearRow)?yearRow.events:yearRow.suggested);
 }
 function changeYearEvent(year:number,week:number,seriesId:string|null){
  if(premiumEdition(year,week)){
   error="A booked or certified PPV has a protected identity. Select it to review the actual title.";
   render();return;
  }
  const previous=yearEvents(year).find(x=>x.week===week&&x.seriesId===seriesId);
  const without=yearEvents(year).filter(x=>x.week!==week);
  if(seriesId&&!previous&&!yearEvents(year).some(e=>e.week===week)&&
     without.length>=(data?.annual?.policy.maximum??52)){
   error="PPV capacity reached. Remove an unbooked date before adding one.";
   render();return;
  }
  if(seriesId)without.push(previous?{...previous}:{week,seriesId});
  // Preserve the optional edition name on an unchanged show identity.
  // Rebuilding only {seriesId,week} silently discarded that name.
  yearlyDrafts.set(year,without.sort((a,b)=>
   a.week-b.week||a.seriesId.localeCompare(b.seriesId)));
  pendingYear=null;render();
 }
 function renameYearEvent(year:number,week:number,name:string){
  if(premiumEdition(year,week))return;
  const current=yearEvents(year).find(x=>x.week===week);
  if(!current||!data)return;
  const seriesName=data.series.find(s=>s.seriesId===current.seriesId)?.name??"";
  const trimmed=name.trim();
  const revised=yearEvents(year).map(e=>e.week===week?
   {...e,name:trimmed&&trimmed!==seriesName?trimmed:undefined}:e);
  yearlyDrafts.set(year,revised);
  pendingYear=null;
 }
 async function renameBookedPremium(booking:PremiumCalendarEdition){
  if(!data||busy||!port.renameBooked)return;
  const name=(renamedDrafts.get(draftKey(booking))??booking.showName).trim();
  if(!name||name.length>80){error="Enter a PPV title up to 80 characters";render();return;}
  const input={expectedRevision:data.worldRevision,draftId:booking.draftId,
   year:booking.year,week:booking.week,name};
  const fingerprint=JSON.stringify(input);
  if(!pendingRename||pendingRename.fingerprint!==fingerprint)
   pendingRename={fingerprint,requestId:crypto.randomUUID()};
  const requestId=pendingRename.requestId;
  busy=true;error="";render();
  try{
   const result=await port.renameBooked({...input,requestId});
   const status=result&&typeof result==="object"&&"status" in result?
    String(result.status):"";
   if(status==="STALE"){
    data=await port.load();pendingRename=null;
    throw new Error("The World changed. Review the booked title before renaming.");
   }
   if(status!=="APPLIED"&&status!=="REPLAYED")
    throw new Error("The booked PPV was not renamed. Check the card and retry.");
   data=await port.load();renamedDrafts.delete(draftKey(booking));
   yearlyDrafts.delete(booking.year);pendingRename=null;error="";
  }catch(e){error=e instanceof Error?e.message:"Could not rename the booked PPV";}
  finally{busy=false;render();}
 }
 async function confirmAnnual(){
  const selected=yearData(),annual=data?.annual;
  if(!selected||!annual||!data||busy||!port.saveAnnual)return;
  const events=yearEvents(selected.year),currentYear=data.year;
  try{
   validateAnnualPremiumEvents({year:selected.year,tier:annual.tier,events,
    series:data.series,originalName:data.promotionName,
    existing:selected.confirmed?selected.events:undefined,
    next:annual.years.find(x=>x.year===selected.year+1&&x.confirmed)?.events,
    grandfathered:(data.premiumEditions??[]).filter(e=>e.year===selected.year)
     .map(e=>({week:e.week,seriesId:e.showSeriesId,name:e.showName})),
    previous:selected.year===currentYear+1?
     annual.years.find(x=>x.year===currentYear)?.events:undefined});
  }catch(e){error=e instanceof Error?e.message:"Review your annual PPV dates";render();return;}
  const input={year:selected.year,expectedRevision:data.worldRevision,events};
  const fingerprint=JSON.stringify(input);
  if(!pendingYear||pendingYear.fingerprint!==fingerprint)
   pendingYear={fingerprint,requestId:crypto.randomUUID()};
  const requestId=pendingYear.requestId;
  busy=true;error="";render();
  try{
   const result=await port.saveAnnual({...input,requestId});
   const status=result&&typeof result==="object"&&"status" in result?
    String(result.status):"";
   if(status==="STALE"){
    data=await port.load();pendingYear=null;
    throw new Error("The World changed. Your chosen PPV dates are preserved. Review and confirm again.");
   }
   if(status!=="APPLIED"&&status!=="REPLAYED")
    throw new Error("The annual calendar wasn't confirmed. Review and retry.");
   data=await port.load();yearlyDrafts.delete(selected.year);
   pendingYear=null;yearActiveWeek=null;error="";
  }catch(e){error=e instanceof Error?e.message:"Could not save the PPV year";}
  finally{busy=false;render();}
 }
 function annualPlanner(){
  if(!data?.annual)return null;
  const annual=data.annual,chosen=yearData()!;
  const rootSection=node("section","","ppw-calendar-panel ppw-calendar-year-plan");
  rootSection.append(node("span","TV + PREMIUM EVENTS","ppw-calendar-schedule-kicker"),
   node("h2","Year "+chosen.year+" · Full calendar"));
  const summary=node("p",data.promotionName+" · "+annual.tier,
   "ppw-calendar-year-subtitle");
  rootSection.append(summary);
  rootSection.append(node("p",
   chosen.year===data.year?
    "CURRENT WORLD YEAR · Actual TV recurrence and this year's events":
    "FUTURE YEAR · PPV changes affect Year "+chosen.year+" only",
   "ppw-calendar-year-context"));
  const years=node("div","","ppw-calendar-year-toggle");
  for(const row of annual.years){
   const choose=button("Year "+row.year,()=>{
    yearChosen=row.year;yearActiveWeek=null;error="";render();
   },busy);
   choose.setAttribute("aria-pressed",String(chosen.year===row.year));
   years.append(choose);
  }
  rootSection.append(years);
  const events=yearEvents(chosen.year);
  const lockedCurrent=isProtectedYear(chosen);
  const canEdit=data.canEdit&&!!port.saveAnnual&&!lockedCurrent&&!busy;
  const dated=new Map(events.map(x=>[x.week,x]));
  const cap=annual.policy.maximum,recommended=annual.recommended??annual.policy.recommended;
  const committed=chosen.confirmed||lockedCurrent;
  rootSection.append(node("p",
   (lockedCurrent?"Protected Year ":chosen.confirmed?"Confirmed for Year ":"Suggested for Year ")+chosen.year+" · "+
   events.length+" of "+cap+" dates · "+Math.max(0,cap-events.length)+" remaining",
   "ppw-calendar-year-count"));
  rootSection.append(node("p","Recommended for your finances: "+recommended+
   (recommended===1?" PPV":" PPVs"),"ppw-calendar-year-context"));
  if(annual.previousCap!=null&&annual.previousCap!==cap)
   rootSection.append(node("p","Annual tier review changed the PPV cap from "+
    annual.previousCap+" to "+cap+".","ppw-calendar-year-notice"));
  if(events.length>cap)rootSection.append(node("p",committed?
   "Existing dates remain protected. Remove unbooked dates to free capacity.":
   "Remove unbooked dates to bring this plan within the cap.","ppw-calendar-year-notice"));
  const character=annual.character===undefined?activeRightHandCharacter():annual.character;
  if(character){
   const copy=events.length>cap?
    (character==="BRICK"?"Keep the promises you made. Trim the dates you can still move.":
     "Keep the booked dates. Cut the weakest unbooked events before you expand again."):
    events.length>recommended?
     (character==="BRICK"?"Every big card needs a reason to exist. Check the gate can cover the crew and the roster.":
      "Stress-test those extra dates against a softer gate, production costs and appearance fees."):
     (character==="BRICK"?"Keep a strong card in reserve. Add a date when the crowd and the roster can carry it.":
      "Hold cash for commitments first. Add a date when demand and talent availability support it.");
   const detail=annual.recentPpvNet==null?"Check the gate, production costs and talent fees in Event Planning.":
    "Recent certified PPVs averaged $"+Math.abs(Math.round(annual.recentPpvNet)).toLocaleString("en-GB")+
     (annual.recentPpvNet<0?" in event losses.":" in event net.");
   appendRightHand(rootSection,{character,editorialOptIn:false,
    weekIndex:weekIndex(data.year,data.week),items:[{category:"VENUE",id:"annual-ppv",
     title:"Annual PPV guidance",copy,detail}]},"Annual PPV planning");
  }
  if(lockedCurrent){
   // MPR11.8: explain the protected year in plain terms, including when the
   // first own PPV arrives and what the big event is this year.
   const nextYear=chosen.year+1;
   const next=[...yearEvents(nextYear)].sort((a,b)=>a.week-b.week)[0];
   const nextName=next?(next.name??data.series.find(x=>x.seriesId===next.seriesId)?.name??"Your first PPV"):null;
   const supershow=data.sharedSupershow&&data.sharedSupershow.year===chosen.year?data.sharedSupershow:null;
   const lines=[events.length?
    "This year's PPV dates are locked now the season has started.":
    "Year "+chosen.year+"'s calendar locked when the season started, so there is no PPV of your own this year.",
    nextName?nextName+" is your first PPV, in Year "+nextYear+" Week "+next!.week+". You can still change Year "+nextYear+" below.":
     "Plan Year "+nextYear+"'s PPVs below before that season begins.",
    supershow?"This year's big event is your annual supershow, "+supershow.name+", in Week "+supershow.week+".":
     "This year, your big event is the annual supershow with a rival promotion. Propose it in Promoter Relations."];
   const notice=node("div","","ppw-calendar-year-notice ppw-calendar-protected-explainer");
   const late=(chosen as {late?:boolean}).late===true;
   const window=chosen.year===data.year&&chosen.year>=(data.annual?.policyStartYear??1)?lateOwnPpvWindow(data.week):null;
   const own=late?events[0]:undefined;
   if(own)lines[0]="Your own PPV this year: "+(own.name??data.series.find(x=>x.seriesId===own.seriesId)?.name??"PPV")+
    ", Week "+own.week+". Other dates this year stay protected.";
   else if(window&&!events.length)lines[0]="This year's calendar locked when the season started, but you can add one PPV of your own in Weeks "+
    window.from+" to "+window.to+".";
   for(const line of lines)notice.append(node("p",line));
   const majors=data.series.filter(x=>x.eventType==="MAJOR"&&x.active);
   if(window&&!events.length&&!own&&majors.length&&data.canEdit&&port.saveAnnual){
    const form=node("div","","ppw-calendar-late-ppv");
    const pickSeries=document.createElement("select");pickSeries.setAttribute("aria-label","PPV event");
    for(const m of majors){const o=document.createElement("option");o.value=m.seriesId;o.textContent=m.name;pickSeries.append(o);}
    const pickWeek=document.createElement("select");pickWeek.setAttribute("aria-label","PPV week");
    for(let w=window.from;w<=window.to;w++){const o=document.createElement("option");o.value=String(w);o.textContent="Week "+w;pickWeek.append(o);}
    form.append(pickSeries,pickWeek,button(busy?"Adding…":"Add this year's PPV",
     ()=>void addLateOwnPpv(pickSeries.value,Number(pickWeek.value)),busy));
    notice.append(form);
   }
   rootSection.append(notice);
  }
  else if(!chosen.confirmed)rootSection.append(node("p",
   "Suggested dates are not live yet. Choose your show weeks and confirm the year. Match cards and venues come later.",
   "ppw-calendar-year-notice"));
  const series=new Map(data.series.filter(x=>x.eventType==="MAJOR")
   .map(x=>[x.seriesId,x]));
  const quarters=node("div","","ppw-calendar-quarters");
  for(let quarter=0;quarter<4;quarter++){
   const part=node("section","","ppw-calendar-quarter");
   part.append(node("h3","Quarter "+(quarter+1),"ppw-calendar-quarter-heading"));
   const grid=node("div","","ppw-calendar-week-grid");
   for(let i=1;i<=13;i++){
    const week=quarter*13+i,edition=dated.get(week);
    const scheduled=yearWeekEvents({year:chosen.year,week,series:data.series,
     annualEvents:events,annualConfirmed:committed,
     bookings:data.bookings??[],premiumEditions:data.premiumEditions??[]});
    const ppv=scheduled.find(e=>e.eventType==="MAJOR");
    const television=scheduled.filter(e=>e.eventType==="REGULAR");
    const booked=ppv?.booked??false,showName=ppv?.name;
    const date=button("W"+String(week).padStart(2,"0"),()=>{
     yearActiveWeek=week;render();
     // Keep the chosen week and its booking actions together on screen.
     root.querySelector<HTMLElement>(".ppw-calendar-week-focus")
      ?.scrollIntoView({block:"nearest",behavior:"auto"});
    },busy);
    date.classList.add("ppw-calendar-week-button");
    date.dataset.hasEvent=String(Boolean(showName));
    date.dataset.booked=String(booked);
    date.dataset.hasTelevision=String(television.length>0);
    date.dataset.hasCard=String(scheduled.some(e=>e.booked));
    date.dataset.hasBoth=String(Boolean(showName)&&television.length>0);
    date.dataset.suggested=String(ppv?.status==="SUGGESTED");
    if(ppv?.booked)date.dataset.status=ppv.status;
    date.setAttribute("aria-pressed",String(week===yearActiveWeek));
    if(showName)date.append(node("small",showName,"ppw-calendar-year-major"));
    if(ppv?.booked)date.append(node("small",
     ppv.status==="CERTIFIED"?"CERTIFIED":
      ppv.status==="SUBMITTED"?"SUBMITTED":"BOOKED",
     "ppw-calendar-year-edition-state"));
    const tv=data.broadcastSlot,idx=weekIndex(chosen.year,week);
    const appearances=[showName,...television.map(e=>e.name)].filter(Boolean);
    date.setAttribute("aria-label","Year "+chosen.year+" week "+week+" — "+
     (appearances.length?appearances.join(" + "):"no shows due"));
    for(const regular of television.slice(0,2)){
     const validSlot=tv&&idx>=tv.startWeekIndex&&idx<=tv.endWeekIndex;
     // MPR11.9: without a broadcast deal the regular show is a live event.
     date.append(node("small",validSlot?"TV · "+["Mon","Tue","Wed","Thu","Fri","Sat","Sun"][tv.day-1]:"LIVE",
      "ppw-calendar-ppv-week-tv"));
    }
    if(television.some(e=>e.booked)&&!ppv?.booked)
     date.append(node("small","CARD BOOKED","ppw-calendar-year-tv-booked"));
    grid.append(date);
   }
   part.append(grid);quarters.append(part);
  }
  rootSection.append(quarters);
  const activeQuarter=yearActiveWeek===null?null:
   quarters.children[Math.floor((yearActiveWeek-1)/13)] as HTMLElement|undefined;
  // Selecting any week exposes exactly the due broadcast(s), annual PPV
  // and owner-private saved draft without another Calendar or Planner read.
  const focusWeek=yearActiveWeek??(chosen.year===data.year?data.week:null);
  if(focusWeek!==null){
   const idx=weekIndex(chosen.year,focusWeek);
   const offset=idx-weekIndex(data.year,data.week);
   const inBookingWindow=offset>=0&&offset<=6;
   const items=yearWeekEvents({year:chosen.year,week:focusWeek,
    series:data.series,annualEvents:events,annualConfirmed:committed,
    bookings:data.bookings??[],premiumEditions:data.premiumEditions??[]});
   const focus=node("section","","ppw-calendar-week-focus");
   focus.setAttribute("aria-label","Week "+focusWeek+" shows and booking");
   const focusHead=node("div","","ppw-calendar-week-focus-head");
   focusHead.append(node("strong","YEAR "+chosen.year+" · WEEK "+focusWeek),
    ...(offset===0?[node("span","THIS WEEK","ppw-calendar-now")]:[]));
   focus.append(focusHead);
   // MPR11.8: the agreed joint supershow sits in its own week on the Calendar.
   const supershow=data.sharedSupershow&&data.sharedSupershow.year===chosen.year&&
    data.sharedSupershow.week===focusWeek?data.sharedSupershow:null;
   if(supershow){
    const line=node("div","","ppw-calendar-week-focus-event ppw-calendar-week-focus-ppv");
    line.dataset.eventType="SHARED_SUPERSHOW";
    line.append(node("span","ANNUAL SUPERSHOW","ppw-calendar-week-focus-kind"),
     node("strong",supershow.name,"ppw-calendar-week-focus-title"),
     node("small",(supershow.partnerName?"Joint card with "+supershow.partnerName+" · ":"")+
      (supershow.status==="SUBMITTED"?"Card submitted":"Both managers confirm the card")));
    focus.append(line);
   }
   if(!items.length&&!supershow)focus.append(node("p","Off week · no television or PPV due.",
    "ppw-calendar-week-focus-empty"));
   for(const item of items){
    const line=node("div","",
     "ppw-calendar-week-focus-event "+
     (item.eventType==="MAJOR"?"ppw-calendar-week-focus-ppv":"ppw-calendar-week-focus-tv"));
    line.dataset.eventType=item.eventType;
    line.dataset.booked=String(item.booked);
    line.append(node("span",item.eventType==="MAJOR"?"PPV / SPECIAL":"TELEVISION",
     "ppw-calendar-week-focus-kind"),
     node("strong",item.name,"ppw-calendar-week-focus-title"));
    const description=item.status==="CERTIFIED"?"Certified":
     item.status==="SUBMITTED"?"Card submitted":
     item.booked?(item.ready?"Card ready":"Card in progress"):
     item.status==="SUGGESTED"?"Suggested annual date":
     "Scheduled · not yet booked";
    line.append(node("span",description,"ppw-calendar-week-focus-status"));
    const recurring=data.series.find(show=>show.seriesId===item.seriesId)?.name;
    if(item.eventType==="MAJOR"&&recurring&&recurring!==item.name)
     line.append(node("small","Recurring series · "+recurring,"ppw-calendar-week-focus-location"));
    if(item.eventType==="REGULAR"&&data.broadcastSlot&&
     idx>=data.broadcastSlot.startWeekIndex&&idx<=data.broadcastSlot.endWeekIndex){
     const tv=data.broadcastSlot;
     line.append(node("span",tv.networkName+" · "+
      ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"][tv.day-1]+" "+
      String(tv.hour).padStart(2,"0")+":00 · Contracted slot",
      "ppw-calendar-week-focus-airtime"));
    }
    const edition=(data.premiumEditions??[]).find(show=>show.draftId===item.draftId);
    if(edition){
     const poster=posterButton(edition,offset>=0&&data.canEdit&&item.status==="DRAFT"&&!edition.certified);
     if(poster)line.append(poster);
    }else if(item.eventType==="MAJOR"){
     const poster=annualPosterButton({year:chosen.year,week:focusWeek,seriesId:item.seriesId},item.name);
     if(poster)line.append(poster);
    }
    if(item.venueName)line.append(node("small",item.venueName,
     "ppw-calendar-week-focus-location"));
    if(inBookingWindow&&data.canEdit&&item.status==="DRAFT"&&item.draftId){
     if(offset===0&&port.openCard)line.append(button("Edit card",
      ()=>port.openCard?.(item.draftId!)));
     else if(port.openPlanner&&item.seriesId)line.append(button("Review booking",
      ()=>port.openPlanner?.({year:chosen.year,week:focusWeek,
       seriesId:item.seriesId,draftId:item.draftId!})));
    }else if(inBookingWindow&&data.canEdit&&!item.booked&&
     item.announced&&item.seriesId&&port.openPlanner){
     line.append(button(item.eventType==="MAJOR"?"Book PPV":"Plan TV show",
      ()=>port.openPlanner?.({year:chosen.year,week:focusWeek,
       seriesId:item.seriesId})));
    }else if(!item.booked&&item.announced&&offset>6)
     line.append(node("small","Booking opens within the next six World weeks.",
      "ppw-calendar-week-focus-location"));
    focus.append(line);
   }
   if(activeQuarter)activeQuarter.append(focus);
   else rootSection.insertBefore(focus,quarters);
  }
  const selectedBooking=yearActiveWeek===null?null:
   premiumEdition(chosen.year,yearActiveWeek);
  if(yearActiveWeek!==null&&canEdit&&!selectedBooking){
   const picker=node("section","","ppw-calendar-year-picker");
   picker.append(node("strong","YEAR "+chosen.year+" · WEEK "+yearActiveWeek),
    node("p","Choose a recurring series for this date, then confirm the annual plan. Booking is a separate step."));
   const choices=node("div","","ppw-calendar-year-choices");
   for(const show of series.values()){
    const selected=button(show.name,()=>{
     changeYearEvent(chosen.year,yearActiveWeek!,show.seriesId);
    });
    selected.setAttribute("aria-pressed",
     String(dated.get(yearActiveWeek)?.seriesId===show.seriesId));
    choices.append(selected);
   }
   const clear=button("Leave week free",()=>changeYearEvent(chosen.year,yearActiveWeek!,null));
   choices.append(clear);picker.append(choices);
   const currentEdition=dated.get(yearActiveWeek);
   if(currentEdition){
    const event=series.get(currentEdition.seriesId);
    const named=node("label","","ppw-calendar-year-edition");
    named.append(node("span","PPV edition name"));
    const name=document.createElement("input");
    name.type="text";name.maxLength=80;
    name.setAttribute("aria-label","PPV edition name");
    name.value=currentEdition.name??event?.name??"";
    const official=["WWE","AEW"].includes(data.promotionName.trim().toUpperCase());
    name.disabled=official;
    name.oninput=()=>{
     renameYearEvent(chosen.year,yearActiveWeek!,name.value);
     const shown=name.value.trim()||event?.name||"";
     const tile=root.querySelector<HTMLButtonElement>(
      ".ppw-calendar-week-button[aria-pressed=true]");
     if(tile&&shown){
      const title=tile.querySelector(".ppw-calendar-year-major");
      if(title)title.textContent=shown;
      const index=weekIndex(chosen.year,yearActiveWeek!);
      const dueNames=data!.series.filter(x=>x.eventType==="REGULAR"&&
       seriesDue(x,index)).map(x=>x.name);
      tile.setAttribute("aria-label","Year "+chosen.year+" week "+yearActiveWeek+
       " — "+[shown,...dueNames].join(" + "));
     }
    };
    named.append(name);
    picker.append(named);
    if(official)picker.append(node("p",
     "Official annual event names are protected.","ppw-calendar-year-footer"));
   }
   (activeQuarter??rootSection).append(picker);
  }
  // The selected week's TV/PPV identities and status already appear in the
  // single focused agenda. Only render EXTRA information when the player can
  // rename a booked draft or a confirmed annual name differs from the card.
  if(yearActiveWeek!==null&&selectedBooking){
   const week=yearActiveWeek,index=weekIndex(chosen.year,week);
   const premium=dated.get(week);
   const plannedName=premium?.name??data.series.find(s=>
    s.seriesId===premium?.seriesId)?.name;
   const offset=index-weekIndex(data.year,data.week);
   const renamable=!!port.renameBooked&&data.canEdit&&
    selectedBooking.status==="DRAFT"&&!selectedBooking.ready&&
    !selectedBooking.certified&&offset>=0&&offset<=6;
   const mismatch=!!plannedName&&plannedName!==selectedBooking.showName;
   if(mismatch||renamable){
    const detail=node("section","","ppw-calendar-year-picker ppw-calendar-booked-identity");
    if(mismatch)detail.append(node("p",
     "Booked as “"+selectedBooking.showName+"”; annual plan still says “"+
     plannedName+"”. The booked card keeps its real title.",
     "ppw-calendar-year-name-warning"));
    if(renamable){
     const named=node("label","","ppw-calendar-year-edition");
     named.append(node("span","Rename booked PPV"));
     const name=document.createElement("input");
     name.type="text";name.maxLength=80;
     name.setAttribute("aria-label","Rename booked PPV");
     name.value=renamedDrafts.get(draftKey(selectedBooking))??selectedBooking.showName;
     name.oninput=()=>{renamedDrafts.set(draftKey(selectedBooking),name.value);
      pendingRename=null;};
     named.append(name);detail.append(named,
      button("Save booked PPV title",()=>void renameBookedPremium(selectedBooking)));
     detail.append(node("small",
      "Changes this draft and its annual listing together.",
      "ppw-calendar-year-footer"));
    }
    (activeQuarter??rootSection).append(detail);
   }
  }
  if(port.saveAnnual){
   const actions=node("div","","ppw-calendar-year-actions");
   if(!lockedCurrent)actions.append(button("Use recommended dates",()=>{
    yearlyDrafts.set(chosen.year,[...chosen.suggested]);yearActiveWeek=null;
    pendingYear=null;error="";render();
   },!canEdit));
   const commit=button(chosen.confirmed?"Save revised year":"Confirm Year "+chosen.year,
    ()=>void confirmAnnual(),!canEdit);
   commit.dataset.ppwAction="primary";
   actions.append(commit);rootSection.append(actions);
  }
  rootSection.append(node("small",
   "TV follows its actual recurrence. PPV dates and names are saved per World year.",
   "ppw-calendar-year-footer"));
  return rootSection;
 }
 /** Broadcast-style public event identity; no network or invented attendance. */
 function eventTile(name:string,role:ShowRole,eventType:string,
  owner?:string){
  const major=eventType==="MAJOR";
  const card=node("div","","ppw-calendar-event "+(major?
   "ppw-calendar-event-major":"ppw-calendar-event-weekly"));
  card.dataset.eventRole=role.toLowerCase();
   const graphic=eventDesign(name,owner??data?.promotionName??"",major);
   card.dataset.eventMotif=graphic.motif;
   card.dataset.eventPromotion=graphic.brand;
   const emblem=node("span",major?"★":role==="FLAGSHIP"?"◆":"◇",
   "ppw-calendar-event-emblem");
  emblem.setAttribute("aria-hidden","true");
  const copy=node("div","","ppw-calendar-event-copy");
  copy.append(node("small",owner??(major?"PREMIUM / SPECIAL":"WEEKLY BROADCAST"),
   "ppw-calendar-event-strap"),
   node("span",label(role),"ppw-calendar-event-role"));
   const artwork=node("span","","ppw-calendar-artwork-shell");
   artwork.append(node("span",major?"PPW / SPECIAL PRESENTATION":"PPW / WEEKLY BROADCAST","ppw-event-type-line"),
    node("strong",name,"ppw-dynamic-event-heading"),
    node("span",owner??data?.promotionName??"","ppw-event-promoter-line"));
   card.append(artwork,emblem,copy);
  // Keep the promoter identity legible when third-party marks fail to load.
  const identity=node("span",promotionBrand(owner??data?.promotionName??"").mark,
   "ppw-calendar-owner-mark");
  identity.dataset.brand=graphic.brand;
  const ownerLogo=createPromotionLogo(graphic.brand,96);
  if(ownerLogo&&graphic.brand!=="njpw"&&graphic.brand!=="cmll"){
   ownerLogo.classList.add("ppw-calendar-promoter-logo");
   ownerLogo.onload=()=>{identity.dataset.logoReady="true";};
   ownerLogo.onerror=()=>{ownerLogo.remove();delete identity.dataset.logoReady;};
   identity.append(ownerLogo);
  }
  card.append(identity);
  return card;
 }
 function posterButton(edition:PremiumCalendarEdition,editable:boolean){
  const save=port.savePoster,promotionId=data?.promotionId;
  if(!save||!promotionId||(!edition.customPoster&&(!editable||!data?.customPosterUploads)))return null;
  const trigger=button(edition.customPoster?(editable?"Change poster":"View poster"):"Upload PPV poster",()=>openPpvPosterEditor({
   trigger,mount:root,showId:edition.draftId,showName:edition.showName,
   promotionId,poster:edition.customPoster,editable:editable&&!!data?.customPosterUploads,
   revision:data!.worldRevision,save,
   update:reply=>{
    data!.worldRevision=reply.revision;
    const current=data!.premiumEditions?.find(show=>show.draftId===edition.draftId);
    if(current)current.customPoster=reply.result?.poster??undefined;
    trigger.textContent=reply.result?.poster?"Change poster":"Upload PPV poster";
   },
   refresh:async()=>{
    data=await port.load();
    const current=data.premiumEditions?.find(show=>show.draftId===edition.draftId);
    return {revision:data.worldRevision,editable:!!data.customPosterUploads&&data.canEdit&&
     current?.status==="DRAFT"&&!current.certified};
   }
  }));
  return trigger;
 }

 function annualPosterButton(target:AnnualPosterEdition,showName:string){
  const save=port.savePoster,promotionId=data?.promotionId;
  if(!save||!promotionId||!data||weekIndex(target.year,target.week)<weekIndex(data.year,data.week))return null;
  function confirmed(){
   const plan=data?.annual?.years.find(year=>year.year===target.year&&year.confirmed);
   return !!plan?.events.some(event=>event.week===target.week&&event.seriesId===target.seriesId);
  }
  if(!confirmed())return node("small","Confirm this date in the annual plan to add artwork.","ppw-calendar-week-focus-location");
  if(!data.customPosterUploads)
   return node("small","Poster storage is unavailable. The event uses its usual artwork.","ppw-calendar-week-focus-location");
  const match=(item:AnnualPosterAttachment)=>item.year===target.year&&item.week===target.week&&item.seriesId===target.seriesId;
  const current=()=>data?.annualPosters?.find(match);
  const label=()=>current()?(data?.canEdit?"Change poster":"View poster"):"Upload PPV poster";
  if(!data.canEdit&&!current())return null;
  const trigger=button(label(),()=>openPpvPosterEditor({
   trigger,mount:root,showId:current()?.showId??"",showName,promotionId,
   edition:target,poster:current()?.poster,editable:!!data?.canEdit,revision:data!.worldRevision,save,
   update:reply=>{
    data!.worldRevision=reply.revision;
    const other=(data!.annualPosters??[]).filter(item=>!match(item));
    const result=reply.result;
    data!.annualPosters=result?.poster?[...other,{...target,showId:result.showId,poster:result.poster}]:other;
    trigger.textContent=label();
   },
   refresh:async()=>{
    data=await port.load();
    return {revision:data.worldRevision,editable:data.canEdit&&!!data.customPosterUploads&&confirmed()&&
     !data.premiumEditions?.some(show=>show.year===target.year&&show.week===target.week)};
   }
  }));
  return trigger;
 }

 function ownTile(s:ShowSeries,year:number,week:number,
  due:readonly ShowSeries[],owner?:string){
  const booking=calendarBookingForSeries(s,year,week,due,data?.bookings??[]);
  const savedPremium=s.eventType==="MAJOR"?premiumEdition(year,week):null;
  const actualName=savedPremium?.showName??booking?.showName??s.name;
  const card=eventTile(actualName,s.role,s.eventType,owner);
  // The annual calendar is a compact agenda; art remains on show/results.
  card.classList.add("ppw-calendar-event-compact");
  card.querySelector(".ppw-calendar-artwork-shell")?.remove();
  card.querySelector(".ppw-calendar-event-emblem")?.remove();
  card.querySelector(".ppw-calendar-owner-mark")?.remove();
  card.prepend(node("strong",actualName,"ppw-calendar-compact-title"));
  const slot=data?.broadcastSlot,index=weekIndex(year,week);
  if(s.eventType==="REGULAR"&&slot&&index>=slot.startWeekIndex&&index<=slot.endWeekIndex)
   card.append(node("span",slot.networkName+" · "+
    ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"][slot.day-1]+" "+
    String(slot.hour).padStart(2,"0")+":00","ppw-calendar-tv-slot"));
  const offset=weekIndex(year,week)-weekIndex(data!.year,data!.week);
  const near=offset>=0&&offset<=6;
  if(booking){
   card.append(node("span",calendarBookingState(booking),
    "ppw-calendar-booked-state"),
    node("span",calendarBookingLocation(booking),
     "ppw-calendar-booked-place"));
   if(offset===0&&data!.canEdit&&booking.status==="DRAFT"&&port.openCard)
    card.append(button("Open this card",()=>port.openCard?.(booking.draftId)));
   else if(near&&data!.canEdit&&booking.status==="DRAFT"&&port.openPlanner)
    card.append(button(s.eventType==="REGULAR"&&slot&&index>=slot.startWeekIndex&&
     index<=slot.endWeekIndex?"Change venue":"Change venue / day",()=>port.openPlanner?.({
     year,week,seriesId:s.seriesId,draftId:booking.draftId
    })));
  }else if(savedPremium){
   // Booked and certified PPVs remain real even if the short-term private
   // booking list did not return this edition.
   card.append(node("span",savedPremium.certified?"Certified":
    savedPremium.status==="SUBMITTED"?"Submitted for lock":
    savedPremium.ready?"Card ready":"Card in progress",
    "ppw-calendar-booked-state"));
   if(near&&data!.canEdit&&savedPremium.status==="DRAFT"){
    if(offset===0&&port.openCard)
     card.append(button("Open this card",()=>port.openCard?.(savedPremium.draftId)));
    else if(port.openPlanner)
     card.append(button("Change venue / day",()=>port.openPlanner?.({
      year,week,seriesId:s.seriesId,draftId:savedPremium.draftId
     })));
   }
  }else{
   card.append(node("span",near?"Not yet booked":"Calendar announcement",
    "ppw-calendar-unbooked-state"));
   if(near&&data!.canEdit&&port.openPlanner)
    card.append(button("Plan this show",()=>port.openPlanner?.({
     year,week,seriesId:s.seriesId
    })));
  }
  if(savedPremium){
   const poster=posterButton(savedPremium,offset>=0&&!!data?.canEdit&&savedPremium.status==="DRAFT"&&!savedPremium.certified);
   if(poster)card.append(poster);
  }else if(s.eventType==="MAJOR"){
   const poster=annualPosterButton({year,week,seriesId:s.seriesId},actualName);
   if(poster)card.append(poster);
  }
  return card;
 }

 function render(){
  root.replaceChildren();root.classList.add("ppw-world-calendar");
  const head=node("header","","ppw-calendar-header");
  const mast=node("div","","ppw-v22-calendar-hero");const graphic=node("div","","ppw-pulse-planner-graphic");graphic.setAttribute("aria-hidden","true");for(let i=0;i<9;i++)graphic.append(node("span"));
  mast.append(node("span","SHOW PRODUCTION / SEASON PLANNER","ppw-pulse-event-tag"),node("h1","The Show Calendar"),node("p","Every television night. Every major event. One season."),node("span",data?"YEAR "+data.year+" · WEEK "+data.week+" / "+data.promotionName:"SEASON PLANNER","ppw-v22-production-window"),graphic);
  mast.querySelector("h1")?.setAttribute("aria-label","Show Calendar");
  const subhead=node("div","","ppw-v22-production-head");subhead.append(button("‹ Back",back),node("span",(data?.promotionName??"PPW")+" / SHOW PRODUCTION"),node("strong",data?"W"+data.week:""));head.append(subhead,mast);
  head.append(button("Edit recurring schedule",()=>{
   manageExpanded=true;
   const section=root.querySelector<HTMLDetailsElement>(".ppw-calendar-management");
   if(section){
    section.open=true;
    section.scrollIntoView({behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?
     "auto":"smooth",block:"start"});
   }
  },busy));
  root.append(head);
  if(error)root.append(node("p",error,"ppw-calendar-error"));
  if(!data){root.append(button(busy?"Loading…":"Retry",()=>void load(),busy));return;}
  const calendarNav=node("nav","","ppw-v22-production-tabs ppw-v22-calendar-tabs");calendarNav.setAttribute("aria-label","Calendar sections");
  const jump=(key:string,name:string,selector:string,open=false)=>{const b=button(name,()=>{calendarSection=key;for(const tab of calendarNav.querySelectorAll("button"))tab.setAttribute("aria-pressed",String(tab===b));const target=root.querySelector<HTMLElement>(selector);if(open&&target instanceof HTMLDetailsElement){target.open=true;manageExpanded=true;}target?.scrollIntoView({block:"start",behavior:"auto"});});b.setAttribute("aria-pressed",String(calendarSection===key));return b;};
  calendarNav.append(jump("agenda","6-week agenda",".ppw-calendar-schedule"),jump("annual","Annual PPV plan",".ppw-v22-calendar-annual"),jump("recurring","Recurring shows",".ppw-calendar-management",true));
  if(!data.annual)calendarNav.children[1]?.setAttribute("hidden","");
  root.append(calendarNav);
  const agenda=node("section","","ppw-pulse-calendar-overview");
  agenda.setAttribute("aria-label","Upcoming booking window");
  const weeks=data.weeks.slice(0,7);
  for(const [label,value] of [["Weeks in view",weeks.length],["Scheduled shows",weeks.reduce((n,w)=>n+w.shows.length,0)]] as const){
   const tile=node("div","","ppw-pulse-world-metric");
   tile.append(node("small",label),node("strong",String(value)));agenda.append(tile);
  }
  agenda.classList.add("ppw-v22-calendar-metrics");
  const manage=node("section","","ppw-calendar-panel");
  manage.append(node("h2","My recurring events"));
  manage.append(button("+ Add event",()=>{
   editing={seriesId:"NEW",name:"",role:"SPECIAL",eventType:"MAJOR",
    cadenceWeeks:52,anchorWeek:data!.week-1,importance:85,active:true};render();
  },!data.canEdit||busy));
  for(const s of data.series){
   const line=node("div","","ppw-calendar-series");
   const description=node("div");description.append(node("strong",s.name),
    node("p",label(s.role)+" · Every "+s.cadenceWeeks+" weeks · Importance "+s.importance+" (advertised)"),
    node("small",(s.earnedPrestige??0)>0?
     "Earned prestige "+(s.earnedPrestige??0).toFixed(1)+
      " · "+(s.celebratedEditions??0)+" completed editions":
     "Tradition builds from completed editions — no artificial prestige boost",
     "ppw-calendar-tradition"));
   line.append(description,
    button("Edit",()=>{editing={...s};render();},!data.canEdit||busy));
   if(s.role!=="FLAGSHIP")line.append(button("Archive",async()=>{
    if(await confirmAction("This removes the recurring event from future scheduling.",{
     title:"Archive "+s.name+"?",confirm:"Archive event",destructive:true,
    }))void change(s.seriesId);
   },!data.canEdit||busy));
   manage.append(line);
  }
  if(editing)manage.append(form());
  const cleanup=port.cleanupPosters;
  if(cleanup&&data.customPosterUploads){
   const status=node("p",posterCleanup);status.setAttribute("role","status");
   const clean=button("Clean up unused PPV posters",async()=>{
    clean.disabled=true;status.textContent="Checking unused artwork…";
    try{
     const result=await cleanup();
     posterCleanup=result.removed+" unused "+(result.removed===1?"poster removed.":"posters removed.")+
      (result.retry?" Some artwork could not be removed. Try again in a few minutes.":"")+
      (result.more?" Run cleanup again to check the next batch.":"");
    }catch{posterCleanup="Poster cleanup is unavailable. Try again.";}
    status.textContent=posterCleanup;clean.disabled=false;
   });
   manage.append(clean,status);
  }
  const management=document.createElement("details");
  management.className="ppw-calendar-management";
  management.open=manageExpanded||!!editing||!data.series.length;
  const manageSummary=node("summary","","ppw-calendar-management-toggle");
  manageSummary.append(node("strong","Manage recurring events"),
   node("span",data.series.length+" established series · Edit weekly shows and PPVs"));
  management.append(manageSummary,manage);
  management.addEventListener("toggle",()=>{manageExpanded=management.open;});
  const upcoming=node("section","","ppw-calendar-panel ppw-calendar-schedule");
  upcoming.append(node("span","ON THE BOOKING SHEET","ppw-calendar-schedule-kicker"),
   node("h2","Upcoming weeks"));
  const tabs=node("div","","ppw-calendar-view-tabs");
  tabs.setAttribute("role","group");tabs.setAttribute("aria-label","Calendar view");
  for(const [value,title] of [["mine","My shows"],["world","Across the World"]] as const){
   const option=button(title,()=>{mode=value;render();});
   option.setAttribute("aria-pressed",String(mode===value));tabs.append(option);
  }
  upcoming.append(tabs);
  if(mode==="mine"&&data.broadcastSlot){
   const tv=data.broadcastSlot,current=weekIndex(data.year,data.week);
   if(tv.endWeekIndex>=current){
    const line=node("div","","ppw-calendar-network-term");
    const regular=data.series.find(s=>s.role==="FLAGSHIP"&&s.active);
    const cadence=regular?.cadenceWeeks===1?"WEEKLY":
     regular?.cadenceWeeks===2?"ALTERNATE-WEEK":
     "EVERY "+(regular?.cadenceWeeks??"?")+" WEEKS";
    line.append(node("strong",cadence+" TELEVISION · "+tv.networkName),
     node("span",["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"][tv.day-1]+
      " · "+String(tv.hour).padStart(2,"0")+":00 · Fixed by your contract"),
     node("small","Only due broadcasts appear on the calendar. Your contracted day and time stay fixed."));
    upcoming.append(line);
   }
  }
  if(mode==="mine"){
   const filters=node("div","","ppw-calendar-type-tabs");
   for(const [selected,title] of [[false,"All events"],[true,"PPVs & specials"]] as const){
    const option=button(title,()=>{ppvOnly=selected;render();});
    option.setAttribute("aria-pressed",String(ppvOnly===selected));filters.append(option);
   }
   upcoming.append(filters);
   let rendered=0;
   for(const w of data.weeks.slice(0,7)){
    const shows=ppvOnly?w.shows.filter(s=>s.eventType==="MAJOR"):w.shows;
    if(!shows.length)continue;
    const article=node("article","","ppw-calendar-occurrence"+
     (w.offset===0?" ppw-calendar-current":""));
    article.dataset.week=w.year+"-"+w.week;
    const heading=node("div","","ppw-calendar-week-head");
    heading.append(node("strong","YEAR "+w.year+" · WEEK "+w.week),
     ...(w.offset===0?[node("span","THIS WEEK","ppw-calendar-now")]:[]));
    article.append(heading);
    for(const s of shows)article.append(ownTile(s,w.year,w.week,w.shows));
    upcoming.append(article);rendered++;
   }
   if(!rendered)upcoming.append(node("p",ppvOnly?
    "No PPVs or specials are due in this six-week window.":
    "No shows are due in this six-week window.",
    "ppw-calendar-empty"));

  }else{
   upcoming.append(node("p","See what rival promotions have announced. Their venues and future match cards remain under wraps."));
   const filters=node("div","","ppw-calendar-type-tabs");
   for(const [selected,title] of [[false,"All events"],[true,"PPVs & specials"]] as const){
    const option=button(title,()=>{ppvOnly=selected;render();});
    option.setAttribute("aria-pressed",String(ppvOnly===selected));filters.append(option);
   }
   upcoming.append(filters);
   let rendered=0;
   for(const w of data.worldWeeks??[]){
    const visible=ppvOnly?w.events.filter(e=>e.eventType==="MAJOR"):w.events;
    if(!visible.length)continue;
    const article=node("article","","ppw-calendar-occurrence"+
     (w.offset===0?" ppw-calendar-current":""));
    article.dataset.week=w.year+"-"+w.week;
    const heading=node("div","","ppw-calendar-week-head");
    heading.append(node("strong","YEAR "+w.year+" · WEEK "+w.week));
    article.append(heading);
    const myShows=data.weeks.find(x=>x.year===w.year&&x.week===w.week)?.shows??[];
    for(const e of visible){
     const mySeries=myShows.find(s=>s.seriesId===e.seriesId);
     if(mySeries&&e.promotionId===data.promotionId)
      article.append(ownTile(mySeries,w.year,w.week,myShows,e.promotionName));
     else article.append(eventTile(e.name,e.role,e.eventType,e.promotionName));
    }
    upcoming.append(article);rendered++;
   }
   if(!rendered)upcoming.append(node("p",ppvOnly?
    "No rival premium events or specials have been announced in this window.":
    "The World has no public event announcements in this window.",
    "ppw-calendar-empty"));
  }
  const yearly=annualPlanner();
  root.append(upcoming);
  if(yearly){yearly.classList.add("ppw-v22-calendar-annual");root.append(yearly);}
  root.append(management,agenda);
 }
 void load();
}
