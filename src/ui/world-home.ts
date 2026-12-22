import {isRoadWeek} from "../domain/road-week.js";
import type {TryoutWrestler} from "../domain/tryout-match.js";
import type {RivalNightPort} from "./rival-night.js";
import {openingNight} from "./opening-night.js";
import {foundingFavourMaximum} from "../domain/founding-favour.js";
import {createWrestlerPortrait} from "./wrestler-portrait.js";
import {foundingRightHandPanel,rightHandPanel} from "./right-hand.js";
import {rosterBalanceAdvice} from "../domain/roster-balance.js";
import {arenaPulseIcon as v22Icon} from "./arena-pulse-icons.js";
import {confirmAction} from "./confirm-action.js";
import {careerApproaches} from "../domain/career-project.js";
/** PPW's iPhone-first landing surface. Uses an existing small overview read,
 * never polls, advances time, or invents future show and finance outcomes.
 */
import "./world-home-v22.css";
import {createWeeklyRecap,dismissWeeklyRecap,weeklyRecapDismissed} from "./weekly-recap.js";
import {createBroadcastPackageFrame} from "./broadcast-package-frame.js";
import {createAnimatedEventPoster} from "./animated-event-poster.js";
import {createStandardEventGraphic} from "./standard-event-graphic.js";
import {describeBookingCommitment} from "../domain/backstage-booking-commitment.js";
import type {HomeCompletedShow,HomeUpcomingShow,PlayerWorldOverview} from "../db/player-world-overview.js";
import type {OfficePromise} from "../db/promoter-office-sql.js";
import {removeReadAttention} from "./attention-read-state.js";
import {publishedPostShowPeriod,readPostShowUpdatesRevealed,readRingsideProgress,
 writePostShowUpdatesRevealed,type RingsideScope} from "./ringside-progress.js";
export interface WorldHomePort{
 ringsideScope?:RingsideScope;
 load():Promise<PlayerWorldOverview|null>;
 commercials?():void;
 favour?(input:{personId:string;expectedRevision:number;requestId:string}):Promise<{status:string}>;
 chooseAssistant?():void;openAssistantHistory?():void;
 setSharedDarkWeek?(input:{targetPromotionId:string;approve:boolean;requestId:string;expectedRevision:number}):Promise<unknown>;
 /** Only enabled for the selected private preview operator. Never on a timer. */
 manualAdvance?:(year:number,week:number)=>Promise<{
  status:"PUBLISHED"|"BLOCKED"|"LIMIT_REACHED";blockers:string[]}>;
 extendBooking?:(year:number,week:number)=>Promise<{status:string}>;
 onWeekPublished?():Promise<void>;
 claimWeeklyKP?():Promise<{awarded:number;reason?:string}>;
 openLegends?():void;openKayfabe?():void;openAchievements?():void;
 planner():void;roster():void;market():void;contracts():void;
 openShowtime?():void;programmes?():void;
 openProgramme?(programmeId:string,lane?:"PLAN"):void;
 openContract?(personId:string,contractId?:string):void;
 openPromisedBooking?(showId:string,promise:OfficePromise):void;
 openUnfinishedCard?():void;openUpcomingShow?(showId:string):void;openUnreadBackstage?():void;
 openBackstageThread?(personId:string,unread:boolean,conversationId?:string):void;
 contractsExpiring?():void;contractsPending?():void;
 backstage():void;results():void;openCompletedShow?(showId:string):void;business():void;staff():void;
 finances?():void;
 ratingsWar?():void;
 rivalNight?:RivalNightPort;
 territoryWar?():void;
 /** Everyone who could work a practice match during Preparation. */
 tryoutRoster?():Promise<readonly TryoutWrestler[]>;
 industry():void;calendar():void;championships():void;news?():void;
 dismissAttention?(attentionId:string):Promise<unknown>;
 dismissAttentionBatch?(attentionIds:string[]):Promise<unknown>;
 onAttentionRead?(overview:PlayerWorldOverview):void;
 openWrestler?(personId:string):void;
}
const el=(tag:string,cls="",label="")=>{
 const node=document.createElement(tag);node.className=cls;
 node.textContent=label;return node;
};
function homeEventFormat(show:HomeCompletedShow|HomeUpcomingShow):string{
 return show.broadcastFormat??(show.bookingClass==="PREMIUM"?"Premium event":"Regular event");
}
const weekLabel=(weekIndex:number)=>"Y"+(Math.floor(weekIndex/52)+1)+" W"+(weekIndex%52+1);
const seenWeekKey=(worldId:string)=>"ppw.home.lastSeenWeek."+worldId;
/** Device-local memory of the last World week shown on Home. Never authoritative. */
const lastSeenWeek=(worldId:string):number|null=>{
 try{const value=Number(globalThis.localStorage?.getItem(seenWeekKey(worldId)));
  return Number.isInteger(value)&&value>0?value:null;}catch{return null;}
};
const rememberSeenWeek=(worldId:string,index:number)=>{
 try{globalThis.localStorage?.setItem(seenWeekKey(worldId),String(index));}catch{/* private mode */}
};
const actionButton=(cls:string,label:string,action:()=>void)=>{
 const button=document.createElement("button");
 button.type="button";button.className=cls;button.textContent=label;button.onclick=action;
 return button;
};


function v22Label(label:string,arrow=false){
 const heading=el("div","label",label);
 if(arrow)heading.append(v22Icon("chev"));
 return heading;
}
function v22Primary(label:string,action:()=>void){
 const b=actionButton("primary","",action);
 b.append(el("span","",label),v22Icon("chev"));return b;
}
function v22Money(value:number|null|undefined){
 return typeof value==="number"&&Number.isFinite(value)?
  new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0}).format(value):"—";
}

interface OfficeDecision{
 category:string;headline:string;detail:string;
 action:{label:string;open:()=>void};alternative?:{label:string;open:()=>void};
}

function officeDecisions(promotion:NonNullable<PlayerWorldOverview["promotion"]>,
 weekIndex:number,bookingOpen:boolean,upcoming:HomeUpcomingShow[],port:WorldHomePort){
 const attention=promotion.attention;
 if(!attention)return [];
 const choices:OfficeDecision[]=[];
 const hold=attention.medicalHold;
 if(hold&&bookingOpen&&port.openUpcomingShow){
  const open=port.openUpcomingShow;
  const dossier=port.openWrestler;
  choices.push({category:"Card change",headline:hold.name+" cannot work "+hold.showName,
   detail:"Slot "+hold.position+" needs a decision. Estimated return "+weekLabel(hold.clearedWeekIndex)+
    ". Edit the match, move it, or book someone with eligible dates.",
   action:{label:"Review affected card",open:()=>open(hold.showId)},
   ...(dossier?{alternative:{label:"Medical report",open:()=>dossier(hold.personId)}}:{})});
 }
 const promise=attention.promise;
 if(promise){
  const chapter=describeBookingCommitment({decision:promise.decision,status:"PROMISED",
   dueWeekIndex:promise.dueWeekIndex,plannedBooking:promise.planned,
   relevantTitle:promise.title?.name,assessmentReason:null,trustDelta:0},weekIndex);
  if(chapter){
   const target=bookingOpen&&!promise.planned?upcoming.find(show=>show.status==="DRAFT"&&
    !show.ready&&show.hasVenue&&(show.year-1)*52+show.week-1<=promise.dueWeekIndex):undefined;
   const canFocus=promise.decision!=="PROMISE_TITLE_MATCH"||!!promise.title?.holderId;
   const direct=target&&canFocus?port.openPromisedBooking:undefined;
   const thread={label:"Open conversation",open:()=>port.openBackstageThread?
    port.openBackstageThread(promise.personId,false,promise.conversationId):port.backstage()};
   choices.push({category:"Backstage promise",headline:promise.name+" · "+chapter.headline,
    detail:chapter.detail,
    action:direct&&target?{label:"Book on "+target.showName,open:()=>direct(target.showId,promise)}:thread,
    ...(direct?{alternative:thread}:{})});
  }
 }
 const approach=attention.contractAlerts?.find(item=>item.kind==="OUTSIDE_APPROACH"&&!item.waiting);
 if(approach&&approach.responseWeek!==undefined){
  choices.unshift({category:"Contract approach",headline:approach.name+" has an outside approach",
   detail:"Reply by World Lock · "+weekLabel(approach.responseWeek)+
    ". Current deal ends "+weekLabel(weekIndex+approach.weeksRemaining-1)+".",
   action:{label:"Respond to "+approach.name,open:()=>port.openContract?
    port.openContract(approach.personId,approach.contractId):port.contracts()}});
 }
 const contract=(attention.contractAlerts??[]).find(item=>item.kind!=="OUTSIDE_APPROACH"&&!item.waiting);
 const programme=attention.programme;
 const nextDraft=bookingOpen?upcoming.find(show=>show.status==="DRAFT"&&
  !show.ready&&show.hasVenue&&(show.year-1)*52+show.week-1===weekIndex):undefined;
 const openDraft=port.openUpcomingShow;
 const renewal:OfficeDecision|null=contract?{
  category:"Contract",
  headline:contract.kind==="DATES_EXHAUSTED"?contract.name+" has no dates left":
   contract.name+"'s contract expires "+(contract.weeksRemaining<=1?"this week":
    "after "+contract.weeksRemaining+" weeks, including this week"),
  detail:contract.kind==="DATES_EXHAUSTED"?
   (contract.nextTermStart==null?
    "Review the terms for extra dates or prepare a card without this wrestler.":
    "The next term begins "+weekLabel(contract.nextTermStart)+". The current term has no bookable dates."):
   "Last contracted week: "+weekLabel(weekIndex+Math.max(0,contract.weeksRemaining-1))+
   ". Review renewal terms before committing future bookings.",
  action:{label:"Review "+contract.name+"'s contract",open:()=>port.openContract?
   port.openContract(contract.personId):(port.contractsExpiring??port.contracts)()},
  ...(nextDraft&&openDraft?{alternative:{label:"Review "+nextDraft.showName+" card",
   open:()=>openDraft(nextDraft.showId)}}:{})
 }:null;
 const urgentRenewal=contract&&(contract.kind==="DATES_EXHAUSTED"||contract.weeksRemaining<=1);
 if(renewal&&urgentRenewal)choices.push(renewal);
 const development=attention.development;
 const openDossier=port.openWrestler;
 if(development&&openDossier&&development.recent!=="MIXED"){
  const cooled=development.recent==="COOL";
  choices.push({category:"Career development",
   headline:development.name+(cooled?" needs a fresh opening":" connected with the crowd"),
   detail:careerApproaches[development.approach].opportunity,
   action:{label:"Review development",open:()=>openDossier(development.personId)}});
 }
 if(programme&&port.openProgramme){
  const open=port.openProgramme;
  choices.push({category:programme.titleName?"Title rivalry":"Rivalry",
   headline:programme.titleName??programme.cast,
   detail:[programme.titleName?programme.cast:null,
    programme.heat===null?null:Math.round(programme.heat)+"/100 heat",
    programme.payoffWeekIndex===undefined?null:
     "Payoff planned for "+weekLabel(programme.payoffWeekIndex)].filter(Boolean).join(" · "),
   action:{label:"Plan next chapter",open:()=>open(programme.programmeId,"PLAN")},
   alternative:{label:"Review story and bookings",open:()=>open(programme.programmeId)}});
 }
 if(renewal&&!urgentRenewal)choices.push(renewal);
 return choices.slice(0,3);
}
export function mountWorldHome(root:HTMLElement,port:WorldHomePort,initialOverview?:PlayerWorldOverview){
 let overview:PlayerWorldOverview|null=initialOverview??null;
 let signing=false;
 let loading=false,error="",loaded=!!initialOverview;
 let progressedFrom:{year:number;week:number}|null=null;
 let expiredOnScreen:string|null=null;
 let claimingKP=false;
 let revealedUpdatesAt:string|null=null;
 const dismissing=new Set<string>();
 let clearing=false,readingUpdates=false;
 let clockTimer:ReturnType<typeof setInterval>|null=null;
 function clearClock(){if(clockTimer!==null){clearInterval(clockTimer);clockTimer=null;}}
 function startClock(node:HTMLElement,world:PlayerWorldOverview["world"],
  onDeadline:()=>void,opening=false){
  const target=opening?world.bookingOpensEpoch!:world.nextLockEpoch;
  if(world.phase!=="OPEN"||!Number.isFinite(target)||
   !Number.isFinite(world.serverEpoch))return;
  const origin=Date.now(),serverStart=world.serverEpoch;
  const tick=()=>{
   if(!root.isConnected||!root.contains(node)){clearClock();return false;}
   const seconds=Math.max(0,Math.ceil(target-
    (serverStart+(Date.now()-origin)/1000)));
   if(seconds===0){node.textContent=opening?"Opening the new week…":"Booking deadline reached · check World status";
    clearClock();onDeadline();return false;}
   const days=Math.floor(seconds/86400),hours=Math.floor(seconds%86400/3600),
    mins=Math.floor(seconds%3600/60),secs=seconds%60;
   node.textContent=(opening?"Booking opens in ":"Booking closes in ")+(days?days+"d ":"")+
    String(hours).padStart(2,"0")+":"+String(mins).padStart(2,"0")+
    ":"+String(secs).padStart(2,"0");
   return true;
  };
  if(tick())clockTimer=setInterval(tick,1000);
 }
 const control=(title:string,summary:string,action:()=>void,icon:string)=>{
  const b=el("button","ppw-home-tile") as HTMLButtonElement;
  b.type="button";b.onclick=action;
  b.append(el("span","ppw-home-icon",icon));
  const content=el("span","ppw-home-tile-copy");
  content.append(el("strong","",title));
  if(summary)content.append(el("small","",summary));
  b.append(content,el("span","ppw-home-arrow","→"));
  return b;
 };
 async function load(){
  if(loading)return;
  loading=true;draw();
  try{
   const previous=overview?.world;
   const updated=await port.load();
   if(updated&&previous){
    const before=(previous.year-1)*52+previous.week;
    const after=(updated.world.year-1)*52+updated.world.week;
    if(after>before)progressedFrom={year:previous.year,week:previous.week};
   }
   // MPR11.8: when the World advanced since this player last saw Home (for
   // example a scheduled World Lock overnight), say so once on the hero card.
   if(updated?.world&&typeof updated.world.id==="string"&&updated.world.id){
    const seen=lastSeenWeek(updated.world.id);
    const now=(updated.world.year-1)*52+updated.world.week;
    if(!previous&&seen!==null&&now>seen)progressedFrom={year:Math.floor((seen-1)/52)+1,week:(seen-1)%52+1};
    rememberSeenWeek(updated.world.id,now);
   }
   overview=updated;error="";loaded=true;
  }
  catch(e){error=e instanceof Error?e.message:"Your promotion is unavailable";}
  finally{loading=false;draw();}
 }
 async function dismissNews(id:string){
  if(!port.dismissAttention||dismissing.has(id)||clearing)return;
  dismissing.add(id);
  try{
   await port.dismissAttention(id);
   removeReadAttention(overview,[id]);
   if(overview)port.onAttentionRead?.(overview);
   error="";
  }catch(e){error=e instanceof Error?e.message:"Unable to dismiss the update";}
  finally{dismissing.delete(id);draw();}
 }
 async function clearResolvedUpdates(){
  if(!port.dismissAttentionBatch||clearing||dismissing.size)return;
  const attention=overview?.promotion?.attention;
  const keys=[...(attention?.offerResults??[]),...(attention?.dateDecisions??[]),
   ...(attention?.businessUpdates??[]).filter(x=>x.kind!=="COMMERCIAL_EXPIRED"&&
    (overview?((overview.world.year-x.year)*52+overview.world.week-x.week)<=2:true)),
   ...(attention?.titleNews??[]),
   ...(attention?.injuryNews??[]),...(attention?.medicalClearances??[])]
   .slice(0,10).map(item=>item.id);
  if(keys.length<2||keys.length>10)return;
  clearing=true;error="";draw();
  try{
   await port.dismissAttentionBatch(keys);
   removeReadAttention(overview,keys);
   if(overview)port.onAttentionRead?.(overview);
  }catch(e){error=e instanceof Error?e.message:"Could not clear the updates";}
  finally{clearing=false;draw();}
 }
 function draw(){
  clearClock();root.classList.add("ppw-home","v22-home");root.replaceChildren();
  root.dataset.office="";
  if(error){
   const feedback=el("p","ppw-alert ppw-error",error);
   feedback.setAttribute("role","alert");
   root.append(feedback);
  }
  if(!loaded){
   root.append(el("p","ppw-home-small",loading?
    "Getting your promotion up to date…":"No promotion details are available."));
   if(!loading)root.append(control("Retry connection","Try the connection again",()=>void load(),"↻"));
   return;
  }
  if(!overview){
   root.append(el("p","ppw-home-small",
    "The selected promotion is unavailable. Return to the promotion list or sign in again."));
   root.append(control("Try again","Refresh promotion",()=>void load(),"↻"));
   return;
  }
  const {world,promotion}=overview;
  const key=world.year+":"+world.week;
  const deadlineDue=world.phase==="OPEN"&&(
   expiredOnScreen===key||
   (Number.isFinite(world.nextLockEpoch)&&Number.isFinite(world.serverEpoch)
    &&world.nextLockEpoch<=world.serverEpoch));
  const bookingOpen=world.phase==="OPEN"&&!deadlineDue;
  // With the daily lock, booking closes at 8pm and always reopens at 8:30pm UK time.
  const opensAt=world.phase==="OPEN"?world.bookingOpensEpoch:undefined;
  const reopening=world.dailyLock?"Booking reopens at "+new Date((opensAt??world.nextLockEpoch+1800)*1000)
   .toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"})+".":"";
  const upcoming=promotion?.upcomingShows??[];
  const currentShows=upcoming.filter(show=>show.year===world.year&&show.week===world.week);
  const unfinished=currentShows.find(show=>!show.ready&&show.status!=="SUBMITTED");
  const upcomingAction=(show:HomeUpcomingShow)=>show.hasVenue&&port.openUpcomingShow?
   ()=>port.openUpcomingShow!(show.showId):port.calendar;
  const officeActions=promotion?officeDecisions(promotion,
   (world.year-1)*52+world.week-1,bookingOpen,upcoming,port):[];

  // V22 Home is a new document structure, not the old dashboard restyled.
  // Reuse the authenticated overview and existing route/action ports.
  const masthead=el("h1","sectionhead");
  masthead.append(v22Icon("crown"),document.createTextNode("Promoter’s Office"));
  root.append(masthead);
  if(world.preparationWeek&&promotion?.founding){
   const office=promotion.founding;
   const guest=office.guests.find(g=>g.id===office.guestId);
   const hero=el("section","hero ppw-home-hero ppw-preparation");
   hero.append(el("span","tag","PREPARATION · WEEK 1 OPENS NEXT"),
    el("h2","showname","Opening night"));
   if(world.nextLockEpoch>0)hero.append(el("p","ppw-home-countdown",deadlineDue?
    "Preparation deadline reached. "+(reopening||"Waiting for World Lock."):
    "Bids close "+new Date(world.nextLockEpoch*1000).toLocaleString(undefined,{
     weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit",timeZoneName:"short",
    })+"."));
   const finances=el("section","ppw-favour ppw-prep-finances");
   finances.append(el("h2","sectionhead","Preparation budget"));
   const figures=el("dl","ppw-prep-figures");
   for(const [label,amount] of [["Available cash",promotion.cash],["Weekly commitments",office.weeklyCost]] as const){
    const figure=el("div");
    figure.append(el("dt","",label),el("dd","",v22Money(amount)));figures.append(figure);
   }
   finances.append(figures);
   if(office.bonus>0)finances.append(el("small","","Founding recruitment bonuses paid · "+v22Money(office.bonus)));
   root.append(hero,finances);

   const character=promotion.rightHand?.character;
   if(!character){
    const choose=el("section","ppw-favour ppw-prep-first");
    choose.append(el("h2","sectionhead","Choose your Right Hand"),
     el("p","","Pick Brick or Syble as your private adviser on money, signings, commercial deals and booking. They can also call in a one-time guest favour."),
     v22Primary("Choose your Right Hand",()=>port.chooseAssistant?.()));
    root.append(choose);
    return;
   }
   const adviser=character==="BRICK"?"Brick":"Syble";
   const brick=character==="BRICK";
   const hasCommercial=(kind:"BROADCAST"|"SPONSOR")=>office.commercialSigned?.includes(kind)||
    office.commercialPending?.includes(kind);
   const commercialAction=port.commercials??port.business;
   const balance=office.rosterBalance&&rosterBalanceAdvice(office.rosterBalance,character);
   root.append(foundingRightHandPanel(character,[
    ...(balance?[{title:"Heels and faces",label:"Open your roster",open:port.roster,advice:balance}]:[]),
    {title:"Finances",label:"Review finances",open:port.finances??port.business,
     advice:brick?"Boss, set aside "+v22Money(office.weeklyCost)+" for this week’s wages and overhead. Then work out what you can pay for another name.":
      "Darling, ring-fence "+v22Money(office.weeklyCost)+" for this week. Price any new deal across its whole term before you commit."},
    {title:"Recruitment",label:"Open Talent Market",open:port.market,
     advice:brick?"Check who can carry the first card. Buy dates for a gap you can point to. Offers are decided before Week 1.":
      "Start with the division that needs cover. Compare the cost of purchased dates with a weekly guarantee. You’ll have an answer before Week 1."},
    {title:"Broadcasters and sponsors",label:"Review commercial deals",open:commercialAction,
     advice:hasCommercial("BROADCAST")&&hasCommercial("SPONSOR")?
      (brick?"Both deals are in hand or bid for. Check the TV day against your roster.":"You’ve covered both desks. Review the schedule and leave room for the outcome of any sealed bids."):
      (brick?"Pick a TV night your roster can work. Then check what a sponsor pays you each week.":"Compare reach, weekly income and the airing day before you bid. Keep a second choice in mind if another promoter wins.")},
    {title:"Creative",label:"Review the calendar",open:port.calendar,
     advice:brick?"Give your opening card one clear main event. Check who can work the date before you promise anyone a spot.":
      "Give the crowd a reason to come back after Opening Night. Decide which story the main event starts and where you want it to go."},
   ]));

   if(port.tryoutRoster){
    const tryout=el("section","ppw-favour ppw-prep-tryout"),seen="ppw-tryout:"+world.id+":"+promotion.id;
    let watched=false;
    try{watched=localStorage.getItem(seen)==="1";}catch{/* Private browsing: offer it as new. */}
    tryout.append(el("h2","sectionhead","Tryout match"),
     el("p","","Pick two of your roster, choose how it ends and ring the bell. It's practice, so nothing counts."),
     v22Primary(watched?"Run another tryout":"Book a tryout match",()=>{
      void import("./tryout-match.js").then(({openTryoutMatch})=>{
       if(tryout.isConnected)openTryoutMatch(root,character,port.tryoutRoster!,()=>{
        try{localStorage.setItem(seen,"1");}catch{/* Nothing depends on it. */}
       });
      }).catch(()=>undefined);
     }));
    root.append(tryout);
   }

   const setup=el("section","ppw-favour");
   setup.append(el("h2","sectionhead","Set up your promotion"),
    el("p","","Recruitment, commercial and staff bids settle at the next World Lock. Then booking opens for competitive Week 1."));
   const commercialStatus=(kind:"BROADCAST"|"SPONSOR")=>office.commercialSigned?.includes(kind)?"Secured":
    office.commercialPending?.includes(kind)?"Bid pending":"Open";
   const options=el("div","dashstrip");
   options.append(actionButton("","Broadcasters & sponsors",commercialAction),
    actionButton("","Staff Office",port.staff),actionButton("","Talent Market",port.market),
    actionButton("","Roster",port.roster),actionButton("","Championships",port.championships),
    actionButton("","Calendar",port.calendar));
   setup.append(el("small","ppw-prep-status","Broadcast · "+commercialStatus("BROADCAST")+"  /  Sponsor · "+commercialStatus("SPONSOR")+
    (office.pendingStaff?"  /  Staff bids · "+office.pendingStaff:"")),options);
   const panel=el("section","ppw-favour");
   panel.append(el("h2","sectionhead","Calling in a Favour"));
   const premium=office.guests.some(g=>g.terms.termWeeks===10);
   const guestNote="Home commitments come first. Check availability for your show date and confirm the card to reserve the appearance.";
   if(guest){
    const actions=el("div","ppw-favour-actions");
    if(port.openContract)actions.append(actionButton("ppw-pulse-secondary","View contract",
     ()=>port.openContract!(guest.id,"favour:"+promotion.id+":"+guest.id)));
    if(port.openWrestler)actions.append(actionButton("ppw-pulse-secondary","Open guest dossier",()=>port.openWrestler!(guest.id)));
    panel.append(el("strong","",guest.name+" · Signed"),
     el("p","","Three dates in Weeks 1–"+guest.terms.termWeeks+". Book them on your card when competition opens."),
     ...(premium?[el("p","",guestNote)]:[]),actions);
   }else{
    panel.append(el("p","",premium?adviser+" can bring in one guest for three dates over ten competitive weeks. Unused dates expire after Week 10. You can continue preparation without signing.":
     adviser+" can secure an optional guest for three dates over six weeks. Regular shows start in Weeks 1, 3 and 5. Unused dates expire after Week 6."));
    if(premium)panel.append(el("p","",guestNote));
    for(const g of office.guests){
     const terms=g.terms;
     const price=v22Money(terms.signingBonus)+" to sign · "+v22Money(terms.weeklyGuarantee)+" per week · "+v22Money(terms.appearanceFee)+" per appearance";
     const total=v22Money(foundingFavourMaximum(terms))+" maximum";
     const market=g.market===undefined?null:v22Money(g.market)+" normal appearance rate";
     const row=el("article","ppw-favour-row");
     const face=el("div","ppw-favour-face",g.name.split(" ").slice(0,2).map(n=>n[0]).join(""));
     const img=createWrestlerPortrait(g.name,100,g.id);
     if(img){img.onerror=()=>img.remove();face.append(img);}
     const info=el("div","");
     info.append(el("strong","",g.name),el("small","",(g.division==="MEN"?"Men’s division":"Women’s division")+
      (g.homePromotion?" · "+g.homePromotion:"")),el("p","",price));
     if(market)info.append(el("small","",total+" · "+market));
     const stats=[g.popularity!=null?"Popularity "+Math.round(g.popularity):null,
      g.inRingQuality!=null?"In-ring "+Math.round(g.inRingQuality):null].filter(Boolean);
     if(stats.length)info.append(el("small","",stats.join(" · ")));
     const options=el("div","ppw-favour-actions");
     if(port.openWrestler){
      const dossier=actionButton("","View dossier",()=>port.openWrestler!(g.id));
      dossier.setAttribute("aria-label","View dossier · "+g.name);
      options.append(dossier);
     }
     const sign=actionButton("","Call "+g.name,async()=>{
      if(signing||!port.favour||!await confirmAction(premium?price+". "+total+". Three appearances in Weeks 1–10. Unused dates expire after Week 10. "+guestNote+" This uses your only favour.":
       price+". Three non-exclusive dates over six competitive weeks as a special attraction. This uses your only favour.",{title:"Sign "+g.name+"?",confirm:"Sign guest"}))return;
      if(signing||!sign.isConnected)return;
      signing=true;sign.disabled=true;
      try{
       const receipt=await port.favour({personId:g.id,requestId:crypto.randomUUID(),expectedRevision:world.revision});
       await load();
       if(receipt.status==="STALE")error="The World changed. Check the terms and try again.";
      }catch(e){error=e instanceof Error?e.message:"Unable to sign the guest.";}
      finally{signing=false;draw();}
     });
     sign.disabled=signing||deadlineDue;
     options.append(sign);row.append(face,info,options);panel.append(row);
    }
   }
   root.append(setup,panel);
   const tools=el("div","dashstrip ppw-prep-tools");
   tools.append(actionButton("","Refresh World",()=>void load()));
   if(port.openShowtime)tools.append(actionButton("","Open Control Room",port.openShowtime));
   root.append(tools);
   return;
  }
  const regularDue=promotion?.regularShowDue;
  const needsRegular=regularDue&&!currentShows.some(show=>show.bookingClass==="REGULAR");
  const focus=needsRegular?undefined:unfinished??currentShows[0]??
   (regularDue===undefined?(upcoming.find(show=>!show.ready)??upcoming[0]):undefined);
  const legacyNext=regularDue===undefined?promotion?.nextShow:null;
  // MPR11.8: an agreed joint supershow is visible from the day it is agreed.
  const supershow=promotion?.sharedSupershow&&typeof promotion.sharedSupershow.year==="number"?promotion.sharedSupershow:null;
  const supershowOffset=supershow?(supershow.year-1)*52+supershow.week-((world.year-1)*52+world.week):null;
  const supershowThisWeek=supershow&&supershowOffset===0?supershow:null;
  const hero=el("section","hero ppw-home-hero");
  if(progressedFrom){
   const advanced=el("p","ppw-home-world-advanced",
    "The World has advanced to Year "+world.year+" · Week "+world.week+". Year "+
     progressedFrom.year+" · Week "+progressedFrom.week+" is complete.");
   advanced.setAttribute("role","status");hero.append(advanced);
  }
  hero.setAttribute("aria-label",needsRegular?"Show due this week":"Next show");
  const format=focus?homeEventFormat(focus):null;
  hero.append(el("span","tag",focus?"NEXT SHOW · "+format:legacyNext?"NEXT SHOW":needsRegular?"BOOKING OBLIGATION":"THIS WEEK"),
   el("h2","showname"+(!focus&&!legacyNext?" v22-empty-show":""),focus?.showName.toUpperCase()??legacyNext?.showName.toUpperCase()??(needsRegular?(regularDue.format==="TV"?"TV SHOW DUE THIS WEEK":"LIVE SHOW DUE THIS WEEK"):
    supershowThisWeek?supershowThisWeek.name.toUpperCase():regularDue===null?"OFF WEEK":"NO SHOW SCHEDULED")));
  const meta=el("div","meta");
  const phaseText=opensAt?"RESULTS ARE IN":deadlineDue?"DEADLINE REACHED":world.phase==="OPEN"?"WORLD OPEN":
   world.phase==="LOCKED"?"CARDS LOCKED":world.phase==="UPDATING"?"WORLD UPDATING":"WORLD PROCESSING";
  const phase=el("strong","status ppw-home-phase-tag",phaseText);
  phase.dataset.phase=deadlineDue?"due":world.phase.toLowerCase();
  meta.append(v22Icon("calendar"),el("span","ppw-home-period","Y"+(focus?.year??legacyNext?.year??world.year)+
   " W"+(focus?.week??legacyNext?.week??world.week)),el("i","sep"),
   v22Icon("pin"),el("span","",promotion?.homeMarketName??"Market not reported"),el("i","sep"),phase);
  hero.append(meta);
  const longTestWindow=bookingOpen&&Number.isFinite(world.nextLockEpoch)&&
   Number.isFinite(world.serverEpoch)&&world.nextLockEpoch-world.serverEpoch>30*86400;
  const detail=el("p","ppw-home-countdown",opensAt?reopening:deadlineDue?reopening?"The shows are airing. "+reopening:"Booking deadline reached":bookingOpen?
   longTestWindow?"Booking is open":Number.isFinite(world.nextLockEpoch)&&Number.isFinite(world.serverEpoch)?"Booking closes soon":"Booking is open":
   world.phase==="UPDATING"?"Results appear once the show airs.":
   "Check the World for the latest status.");
  hero.append(detail);
  if(supershow&&supershowOffset!==null&&supershowOffset>=0){
   const timing=supershowOffset===0?"This week":supershowOffset===1?"Next week":"In "+supershowOffset+" weeks";
   const link=actionButton("ppw-home-supershow","ANNUAL SUPERSHOW · "+supershow.name+" · "+timing+
    (supershow.partnerName?" · with "+supershow.partnerName:""),port.planner);
   link.setAttribute("aria-label","Annual supershow "+supershow.name+", Year "+supershow.year+" Week "+supershow.week+", "+timing+". Open planner");
   hero.append(link);
  }
  // MPR11.9 PPV build-up: a countdown from four weeks out, unless the agreed
  // supershow is the nearer big event. The week before is the go-home show.
  const ppv=promotion?.nextPpv&&typeof promotion.nextPpv.year==="number"?promotion.nextPpv:null;
  const ppvOffset=ppv?(ppv.year-1)*52+ppv.week-((world.year-1)*52+world.week):null;
  if(ppv&&ppvOffset!==null&&ppvOffset>=0&&ppvOffset<=4&&
   (supershowOffset===null||supershowOffset<0||ppvOffset<supershowOffset)){
   const timing=ppvOffset===0?"This week":ppvOffset===1?"Next week · go-home show this week":
    "In "+ppvOffset+" weeks";
   const link=actionButton("ppw-home-ppv-countdown","PPV · "+ppv.name+" · "+timing,port.planner);
   link.dataset.weeks=String(ppvOffset);
   link.setAttribute("aria-label","Your PPV "+ppv.name+", Year "+ppv.year+" Week "+ppv.week+", "+timing+". Open planner");
   hero.append(link);
   // The chosen Right Hand nudges the build in their own voice.
   const adviser=promotion?.rightHand?.character;
   if(adviser==="BRICK"||adviser==="SYBLE"){
    const brick=adviser==="BRICK";
    const line=ppvOffset===0?(brick?"Brick: Tonight's the payoff, boss. Let the main event breathe.":
      "Syble: Big night, darling. Make the main event feel worth the price."):
     ppvOffset===1?(brick?"Brick: Go-home week, boss. Send them home wanting the match, not having seen it.":
      "Syble: Go-home week, darling. One last image on the poster before the night."):
     (brick?"Brick: Pick the main event now, boss, and give it a chapter every week until "+ppv.name+".":
      "Syble: Name your headliners now, darling. "+ppv.name+" sells on who's on the poster.");
    hero.append(el("p","ppw-home-ppv-nudge",line));
   }
  }
  const primary=bookingOpen?
   focus?v22Primary(focus.ready||focus.status==="SUBMITTED"?"Review confirmed card":focus.hasVenue?"Prepare card":"Choose venue",upcomingAction(focus)):
    legacyNext&&!legacyNext.ready?v22Primary("Prepare card",port.openUnfinishedCard??port.planner):
    v22Primary(needsRegular?"Plan this week’s show":regularDue===null?"View show calendar":"Plan a show",
     regularDue===null?port.calendar:port.planner):
   v22Primary("Check World status",()=>void load());
  if(!bookingOpen){primary.disabled=loading;primary.setAttribute("aria-label","Refresh World status");}
  if(bookingOpen)primary.setAttribute("aria-label",primary.textContent+" · BOOKING OPEN"+
   (focus?" · "+focus.showName+" "+format+" · "+(focus.ready?"Ready":focus.hasVenue?"Edit card":"Choose venue"):""));
  if(bookingOpen&&focus)primary.dataset.ppwUpcomingShow=focus.showName;
  hero.append(primary);
  const strip=el("div","dashstrip");
  const check=actionButton("", "",()=>void load());
  check.append(v22Icon("globe"),document.createTextNode(loading?"Checking status…":"World status"));
  check.setAttribute("aria-label","Check World status");check.disabled=loading;
  strip.append(check);
  const calendar=actionButton("","",port.calendar);
  calendar.append(v22Icon("calendar"),document.createTextNode("Calendar"));
  const opening=promotion?.openingNight?openingNight(overview,port,
   focus?.bookingClass==="REGULAR"?upcomingAction(focus):port.planner):null;
  if(opening)root.append(opening.card);
  strip.append(calendar);hero.append(strip);root.append(hero);
  opening?.offer();
  if(promotion&&port.chooseAssistant){
   const existing=promotion.rightHand;
   const firstNight=existing&&bookingOpen&&(needsRegular||focus||legacyNext)&&!existing.items.length&&!existing.continuity&&
    !promotion.latestShow&&!promotion.latestShows?.length&&!(focus?.ready||focus?.status==="SUBMITTED");
   const advice=firstNight?{
    ...existing,items:[{
     category:focus?.hasVenue?"BOOK" as const:"VENUE" as const,id:focus?.showId??promotion.id,
     title:focus?.hasVenue?"Build the first card":"Size up your first venue",
     copy:existing.character==="BRICK"?
      focus?.hasVenue?"Pick the match you’d put on the poster. Check who has dates, then give the opener a job of its own.":
       "Book a room you can fill. Check what the building costs before spending your gate on the card.":
      focus?.hasVenue?"Choose one match to sell the show, then check appearance fees before adding more names.":
       "Compare the gate forecast and hire cost for two venues before putting tickets on sale.",
     detail:focus?focus.showName+(focus.hasVenue?" has a venue.":" still needs a venue."):
      promotion.homeMarketName?"Start with the available venues in "+promotion.homeMarketName+".":"Planner shows your available venues and estimated gate."
    }]
   }:existing;
   const assistant=rightHandPanel(advice,{
    compact:true,preferences:port.chooseAssistant,history:promotion.rightHand?port.openAssistantHistory:undefined,
    open:item=>{
     switch(item.category){
      case "MEDICAL":if(item.personId&&port.openWrestler)port.openWrestler(item.personId);else port.roster();break;
      case "CONTRACT":if(item.personId&&port.openContract)port.openContract(item.personId,item.id);else port.contracts();break;
      case "BOOK":if(port.openUpcomingShow)port.openUpcomingShow(item.id);else port.planner();break;
      case "VENUE":port.planner();break;
      case "PROGRAMME":if(port.openProgramme)port.openProgramme(item.id,"PLAN");else port.programmes?.();break;
      case "STAFF":port.staff();break;
      case "FINANCE":(port.finances??port.business)();break;
     }
    }
   });
   if(assistant)root.append(assistant);
  }

  if(opensAt)startClock(detail,world,()=>void load(),true);
  if(bookingOpen&&!longTestWindow)startClock(detail,world,()=>{expiredOnScreen=key;draw();});
  if(progressedFrom&&!promotion){
   const status=el("p","ppw-home-week-notice",
    "The World has advanced to Year "+world.year+" · Week "+world.week+".");
   status.setAttribute("role","status");masthead.after(status);
  }
  if(!promotion){
   root.append(el("p","ppw-home-small","Choose a promotion to take charge of talent, bookings and business."));
   return;
  }

  const foundingGuest=promotion.foundingGuest;
  if(foundingGuest){
   const guestPanel=el("section","panel ppw-favour");
   guestPanel.setAttribute("aria-label","Right Hand guest agreement");
   const dates=foundingGuest.remaining+" "+(foundingGuest.remaining===1?"date":"dates");
   guestPanel.append(el("h2","sectionhead",foundingGuest.name+" · Right Hand guest"));
   guestPanel.append(el("p","",foundingGuest.expired?
    "Agreement expired after Week 10."+(foundingGuest.remaining?" "+dates+" unused.":" All three dates used."):
    dates+" remaining through Week 10. Home commitments come first."));
   if(foundingGuest.expired){
    if(port.openWrestler)guestPanel.append(actionButton("ppw-pulse-secondary","View guest dossier",()=>port.openWrestler!(foundingGuest.personId)));
   }else if(port.openContract){
    guestPanel.append(actionButton("ppw-pulse-secondary","View guest agreement",()=>port.openContract?.(foundingGuest.personId,
     "favour:"+promotion.id+":"+foundingGuest.personId)));
   }
   root.append(guestPanel);
  }

  const priorities=el("section","ppw-home-priorities");
  priorities.setAttribute("aria-label","At your desk");
  // MPR12 4.2: the same optional goal for every manager this week. MPR12.1
  // moves it above Needs attention so it is seen without scrolling past jobs.
  // 21 Dec: the Booker's Challenge is offered in the Booking Room only.
  root.append(priorities);
  const recap=promotion.weeklyRecap;
  const recapScope=JSON.stringify([world.id,port.ringsideScope?.playerId??promotion.id,promotion.id]);
  if(recap&&!weeklyRecapDismissed(recapScope,recap)){
   const priority=officeActions[0];
   const next=priority?.action??{
    label:focus?focus.ready?"Review confirmed card":"Review next card":"Open Planner",
    open:focus?upcomingAction(focus):port.planner
   };
   const deck=createWeeklyRecap(recap,{next,advice:priority?.headline,
    results:port.openCompletedShow??port.results,ratings:port.ratingsWar,
    isRevealed:showId=>readRingsideProgress(port.ringsideScope,showId).full,
    dismiss:()=>{dismissWeeklyRecap(recapScope,recap);deck.remove();primary.focus();}
   });
   root.append(deck);
  }

  if(overview.sharedWeekReadiness?.length){
   const panel=el("details","panel ppw-home-recovery") as HTMLDetailsElement;
   const managers=overview.sharedWeekReadiness;
   const recovery=overview.sharedDarkRecovery&&port.setSharedDarkWeek;
   const readyCount=managers.filter(manager=>manager.scheduledOff||manager.ready||manager.submitted).length;
   const summary=el("summary","ppw-home-recovery-summary");
   summary.append(el("strong","",recovery?"Booking conflict recovery":"Shared World readiness"),
    el("small","",readyCount+" of "+overview.sharedWeekReadiness.length+" promotions ready"));
   panel.append(summary);
   const feedback=el("p","ppw-home-small");feedback.setAttribute("role","status");
   for(const manager of managers){
    const row=el("div","ppw-home-recovery-row");
    row.append(el("strong","",manager.name),el("p","ppw-home-small",
     manager.scheduledOff?"Scheduled off-week":recovery&&manager.approvals>0?
     "Recovery votes saved. Current booking conflicts will be checked before recovery.":manager.ready?"Card confirmed":
     !manager.available?"Manager unavailable":"Card needs attention"));
    if(recovery&&(manager.approvedByYou||(!manager.scheduledOff&&!manager.confirmed&&
     managers.every(voter=>voter.available)&&(!manager.submitted||managers.length===2)))){
     const approve=!manager.approvedByYou;
     const action=actionButton("primary",approve?"Approve dark week":"Withdraw approval",async()=>{
      if(approve&&!await confirmAction("All "+managers.length+" managers must agree. "+manager.name+
       " will keep its contracts and skip this week’s shows.",
       {title:"Approve a dark week?",confirm:"Approve dark week"}))return;
      if(!action.isConnected)return;
      action.disabled=true;
      try{
       const result=await recovery({targetPromotionId:manager.promotionId,approve,
        requestId:crypto.randomUUID(),expectedRevision:world.revision});
       const stale=(result as {status?:string}).status==="STALE";
       await load();
       const updated=root.querySelector<HTMLDetailsElement>(".ppw-home-recovery");
       if(updated){
        updated.open=true;
        const status=updated.querySelector<HTMLElement>('[role="status"]');
        if(stale&&status)status.textContent="The World changed. Review the current approvals and try again.";
       }
      }catch(e){
       feedback.textContent=e instanceof Error?e.message:"Approval could not be saved.";
       action.disabled=false;
      }
     });
     action.setAttribute("aria-label",action.textContent+" for "+manager.name);
     row.append(action);
    }
    panel.append(row);
   }
   panel.append(feedback);root.append(panel);
  }

  const pair=el("div","pair");
  const pr=promotion.promoterPrestige;
  const prestige=port.openAchievements?actionButton("panel prestige ppw-home-prestige-small","",port.openAchievements):
   el("section","panel prestige ppw-home-prestige-small");
  prestige.dataset.finish=promotion.milestoneFrame?.toLowerCase()??"standard";
  if(pr)prestige.setAttribute("aria-label","View your "+pr.rank.toLowerCase()+" promoter prestige and "+pr.earnedCount+" earned achievements");
  prestige.append(v22Label("Promoter prestige",!!port.openAchievements));
  const statrow=el("div","statrow");
  const crest=el("div","crest ppw-prestige-crest-shield","★");crest.setAttribute("aria-hidden","true");
  const rank=el("div","v22-prestige-copy");
  rank.append(el("strong","ppw-prestige-crest-rank",pr?.rank.replaceAll("_"," ")??"Not available"));
  const count=el("div","count");
  if(pr)count.append(el("span","ppw-home-achievement-badge",pr.earnedCount+" / "+pr.total),document.createTextNode(" achievements"));
  else count.textContent="Achievement progress pending";
  rank.append(count);statrow.append(crest,rank);prestige.append(statrow);
  const progress=el("div","progress");
  if(pr)progress.setAttribute("aria-label",pr.earnedCount+" of "+pr.total+" achievements");
  const fill=el("i");
  fill.style.width=pr&&pr.total>0?Math.max(0,Math.min(100,pr.earnedCount/pr.total*100))+"%":"0%";
  progress.append(fill);prestige.append(progress);
  if(pr?.nextUp){
   const next=el("div","v22-prestige-next");
   next.append(el("span","","Up next"),el("b","",pr.nextUp.label),el("small","",pr.nextUp.recorded));
   prestige.append(next);
   prestige.setAttribute("aria-label",prestige.getAttribute("aria-label")+". Up next: "+pr.nextUp.label+", "+pr.nextUp.recorded);
  }
  pair.append(prestige);

  const ratings=el("section","v22-ratings-panel ppw-home-competition");
  ratings.setAttribute("aria-label","Your current promotional competition");
  const war=actionButton("panel","",port.ratingsWar??port.business);
  war.setAttribute("aria-label","Open Ratings War");
  war.append(v22Label("Ratings war",true));
  const comparison=promotion.competition;
  const ownBroadcast=comparison?.ownLatestShow;
  const latestTv=ownBroadcast&&promotion.latestShows?.find(show=>show.bookingClass!=="PREMIUM"&&
   show.year===ownBroadcast.year&&show.week===ownBroadcast.week&&show.showName===ownBroadcast.showName);
  const ratingsRevealed=latestTv&&readRingsideProgress(port.ringsideScope,latestTv.showId).full;
  if(!ratingsRevealed){
   const preview=el("div","v22-rating-context");
   if(comparison){
    preview.append(el("strong","ppw-home-ratings-promotion",comparison.name));
    if(comparison.humanManaged)preview.append(el("span","","HUMAN MANAGER"));
    if(comparison.provisional)preview.append(el("span","","Provisional peer"));
    if(ownBroadcast)preview.append(el("span","",ownBroadcast.showName));
    if(comparison.rivalLatestShow)preview.append(el("span","",comparison.rivalLatestShow.showName));
    if(!ownBroadcast&&!comparison.rivalLatestShow&&comparison.ownAvgAttendance!=null&&comparison.rivalAvgAttendance!=null)
     preview.append(el("span","","Attendance: "+Math.round(comparison.ownAvgAttendance).toLocaleString("en-US")+
      " vs "+Math.round(comparison.rivalAvgAttendance).toLocaleString("en-US")));
   }
   preview.append(el("span","",ownBroadcast?"Ratings appear after your results reveal":"Awaiting broadcast"));
   war.append(preview);
  }else{
   const value=(rating:number|null|undefined)=>typeof rating==="number"&&Number.isFinite(rating)?rating.toFixed(2):"—";
   const own=value(comparison?.ownLatestShow?.tvRating),other=value(comparison?.rivalLatestShow?.tvRating);
   const rival=el("div","rival");
   const ownRating=el("strong","rating"+(own==="—"?" ppw-home-ratings-pending":" ppw-home-ratings-tv"),own);
   ownRating.title=promotion.name+" · Last TV rating";
   ownRating.setAttribute("aria-label",promotion.name+" · "+(own==="—"?"No TV rating":own+" TV rating"));
   const spark=document.createElementNS("http://www.w3.org/2000/svg","svg");
   spark.setAttribute("class","spark");spark.setAttribute("viewBox","0 0 56 29");
   spark.setAttribute("aria-hidden","true");
   // A comparison icon, not an invented historical trend: the two bars
   // use the actual certified ratings already in the Home projection.
   const ownNumber=comparison?.ownLatestShow?.tvRating;
   const rivalNumber=comparison?.rivalLatestShow?.tvRating;
   if(typeof ownNumber==="number"&&typeof rivalNumber==="number"&&Number.isFinite(ownNumber)&&Number.isFinite(rivalNumber)){
    const max=Math.max(ownNumber,rivalNumber,0.01);
    const bar=(x:number,n:number,colour:string)=>{const height=Math.max(2,Math.min(23,23*n/max));return '<rect x="'+x+'" y="'+(26-height)+'" width="12" height="'+height+'" rx="2" fill="'+colour+'"/>';};
    spark.innerHTML=bar(13,ownNumber,"#79d8e7")+bar(31,rivalNumber,"#e9c785");
   }else spark.innerHTML='<path d="M7 4V25H50" stroke="#718ca0" stroke-width="2" fill="none"/>';
   rival.append(ownRating,spark);war.append(rival);
   const sub=el("div","sub");
   if(comparison){
    sub.append(el("span","ppw-home-ratings-promotion",comparison.name+" "),
     el("span",other==="—"?"ppw-home-ratings-pending":"ppw-home-ratings-tv",other),document.createTextNode(" · Last TV"));
   }else{
    sub.append(el("span","ppw-home-ratings-pending","Awaiting broadcast"));
   }
   war.append(sub);
   // Preserve certified context when a direct TV comparison is unavailable.
   // Do not pretend that a provisional peer or a missing rating is a result.
   if(comparison&&(comparison.humanManaged||comparison.provisional||own==="—"||other==="—")){
    const context=el("div","v22-rating-context");
    if(comparison.humanManaged)context.append(el("span","", "HUMAN MANAGER"));
    if(comparison.provisional)context.append(el("span","","Provisional peer"));
    if(comparison.ownLatestShow)context.append(el("span","",comparison.ownLatestShow.showName+" · "+(own==="—"?"TV rating pending":own+" TV rating")));
    if(comparison.rivalLatestShow)context.append(el("span","",comparison.rivalLatestShow.showName+" · "+(other==="—"?"TV rating pending":other+" TV rating")));
    if(comparison.ownAvgAttendance!=null&&comparison.rivalAvgAttendance!=null)
     context.append(el("span","","Attendance: "+Math.round(comparison.ownAvgAttendance).toLocaleString("en-US")+" vs "+Math.round(comparison.rivalAvgAttendance).toLocaleString("en-US")));
    war.append(context);
   }
  }
  ratings.append(war);
  // MPR11.8: the results reveal has its own button, not a line inside the
  // Ratings War tile (which opens Ratings War).
  if(!ratingsRevealed&&ownBroadcast){
   const reveal=actionButton("ppw-home-reveal-results","Reveal your show results",
    latestTv&&port.openCompletedShow?()=>port.openCompletedShow!(latestTv.showId):port.results);
   reveal.setAttribute("aria-label","Reveal results for "+ownBroadcast.showName);
   ratings.append(reveal);
  }
  pair.append(ratings);root.append(pair);

  // Every other week has its own decision: one wrestler, one territory.
  if(port.territoryWar&&bookingOpen&&!world.preparationWeek&&isRoadWeek((world.year-1)*52+world.week-1)){
   const off=overview.sharedWeekReadiness?.find(entry=>entry.promotionId===promotion.id)?.scheduledOff;
   const road=el("section","panel ppw-road-week");
   const trip=overview.roadTrip,joint=supershowThisWeek;
   road.append(...(trip?[el("h2","",trip.name+" is on the road"),
    el("p","","They're going to "+trip.place+" to win fans for you"+(off?".":", so they'll miss this week's show.")+" You can change your mind until World Lock."),
    v22Primary("See or change the trip",port.territoryWar)]:[el("h2","","It's a road week"),
    el("p","",(joint?joint.name+" is this week, so send one wrestler who isn't on its card":(off?"You have no show, so send":"Send")+" one wrestler")+" to win fans in a territory."+(off||joint?"":" They'll miss this week's show.")+" They'll come back with a story."),
    v22Primary("Send someone on the road",port.territoryWar)]));
   hero.after(road);
  }

  // Calls, records and forfeits only exist between two players. A forfeit
  // shows at once; the rest waits for a tap, so Home needs no extra read.
  if(port.rivalNight&&!world.preparationWeek&&((overview.sharedWeekReadiness?.length??0)>1||comparison?.humanManaged)){
   const region=el("section","ppw-rival-night"),banner=el("div","ppw-forfeit-flags");
   region.setAttribute("aria-label","Between promoters");
   hero.before(banner);root.append(region);
   const rival=port.rivalNight;
   const show=()=>Promise.all([rival.load(),import("./rival-night.js")]).then(([view,{mountRivalNight}])=>{
    if(region.isConnected)mountRivalNight(region,banner,rival,view);
   });
   if(overview.forfeitDue)void show().catch(()=>{region.remove();banner.remove();});
   else{
    const card=el("section","panel ppw-rival-open"),note=el("p","","Call their main event, or hold up a sign at their last show.");
    const open=actionButton("primary","See what they're up to",()=>{
     open.disabled=true;
     void show().catch(()=>{open.disabled=false;note.textContent="That didn't load. Try again.";});
    });
    note.setAttribute("role","status");
    card.append(v22Label("Between promoters",true),note,open);region.append(card);
   }
  }

  const attention=promotion.attention;
  const programme=attention?.programme;
  // An empty panel says nothing. Rivalries stays one tap away in the list below.
  if(programme){
   const champ=el("section","champ");
   champ.append(v22Label(programme.titleName?"Title rivalry":"Rivalries"),
    el("h2","",(programme.titleName??programme.cast).toUpperCase()),
    el("p","",[programme.titleName?programme.cast:null,
     programme.heat===null?null:Math.round(programme.heat)+"/100 heat"].filter(Boolean).join(" · ")),
    v22Primary("Plan next chapter",
     port.openProgramme?()=>port.openProgramme!(programme.programmeId,"PLAN"):port.programmes??port.championships));
   root.append(champ);
  }

  const minirow=el("div","minirow");
  const promise=attention?.promise;
  if(promise){
   const chapter=describeBookingCommitment({decision:promise.decision,status:"PROMISED",
    dueWeekIndex:promise.dueWeekIndex,plannedBooking:promise.planned,relevantTitle:promise.title?.name,
    assessmentReason:null,trustDelta:0},(world.year-1)*52+world.week-1);
   const promisePanel=actionButton("panel","",port.openBackstageThread?
    ()=>port.openBackstageThread!(promise.personId,false,promise.conversationId):port.backstage);
   promisePanel.append(v22Label("Backstage promise",true),
    el("strong","v22-promise-name",promise.name),
    el("div","sub",(chapter?.headline??"Booking promise")+" · Due "+weekLabel(promise.dueWeekIndex)));
   minirow.append(promisePanel);
  }else minirow.dataset.single="true";
  const cashPanel=actionButton("panel","",port.finances??port.business);
  cashPanel.append(v22Label("Cash in bank",true),el("strong","money",v22Money(promotion.cash)),
   el("div","sub",promotion.lastWeeklyNet===null||promotion.lastWeeklyNet===undefined?"Weekly result pending":
    (promotion.lastWeeklyNet>=0?"+":"−")+v22Money(Math.abs(promotion.lastWeeklyNet))+" last week"));
  minirow.append(cashPanel);root.append(minirow);

  const lower=el("section","lower");lower.setAttribute("aria-label","Schedule and business");
  lower.append(el("h2","sectionhead","Schedule and business"));
  const urgentRows=el("div","panel list ppw-priority-list");
  const list=el("div","panel list");
  const row=(label:string,summary:string,icon:string,action:()=>void,ariaLabel?:string)=>{
   const button=actionButton("","",action);
   const copy=el("span","copy");copy.append(el("strong","",label));
   if(summary)copy.append(el("small","",summary));
   button.append(v22Icon(icon),copy,v22Icon("chev"));
   if(ariaLabel)button.setAttribute("aria-label",ariaLabel);
   list.append(button);return button;
  };
  for(const choice of officeActions.filter(choice=>choice.category==="Contract approach")){
   const urgent=row(choice.headline,choice.detail,"briefcase",choice.action.open,choice.action.label);
   urgentRows.append(urgent);
   urgent.classList.add("ppw-home-contract-approach");
  }
  const unread=attention?.backstageUnreadCount??0;
  const backstageDecision=attention?.pendingBackstage===true;
  const soleRequest=attention?.backstageRequests?.length===1?attention.backstageRequests[0]:null;
  const openBackstage=unread===0&&backstageDecision&&soleRequest&&port.openBackstageThread?
   ()=>port.openBackstageThread!(soleRequest.personId,true):
   unread>0||backstageDecision?port.openUnreadBackstage??port.backstage:port.backstage;
  const decisionText=backstageDecision?(soleRequest?soleRequest.name+" needs your decision":"A private conversation needs your decision"):"";
  const backstage=row("Backstage",unread>0?unread+" unread message"+(unread===1?"":"s")+" · "+(decisionText||"Review conversations"):
   decisionText||"Review promises and conversations",
   "chat",openBackstage,unread>0?"Open Backstage, "+unread+" unread message"+(unread===1?"":"s"):"Open Backstage messages");
  backstage.classList.add("ppw-home-backstage-action");
  if(unread||backstageDecision)urgentRows.append(backstage);
  const completed=promotion.latestShows??[];
  for(const show of completed){
   const report=row((show.bookingClass==="PREMIUM"?"Last PPV":"Last show")+" · "+show.showName,
    `Year ${show.year} · Week ${show.week}`,"tv",port.openCompletedShow?()=>port.openCompletedShow!(show.showId):port.results,
    "Read "+show.showName+" · "+homeEventFormat(show));
   report.classList.add("ppw-home-recent-show");report.dataset.bookingClass=show.bookingClass.toLowerCase();
  }
  for(const show of upcoming){
   if(show===focus)continue;
   const status=show.status==="SUBMITTED"?"Submitted":show.ready?"Ready":!show.hasVenue?"Choose venue":bookingOpen?"Edit card":"View card";
   const event=row(show.showName+" · "+homeEventFormat(show),status,"calendar",upcomingAction(show),
    show.showName+" "+homeEventFormat(show)+" · "+status);
   event.classList.add("ppw-home-recent-show");event.dataset.bookingClass=show.bookingClass.toLowerCase();event.dataset.ppwUpcomingShow=show.showName;
  }
  if(!programme&&(port.programmes??port.championships))
   row("Rivalries","Nothing running. Start one","crown",(port.programmes??port.championships)!,"Open Rivalries");
  row("Business","Review finances and commitments","coin",port.business);
  lower.append(list);
  // Preserve the actual decision context and both action paths, rather than
  // synthesising a simplified contract/promise from the approved example.
  const opportunities=officeActions.filter(choice=>["Career development","Rivalry","Title rivalry"].includes(choice.category));
  if(officeActions.length){
   for(const choice of officeActions.filter(choice=>choice.category!=="Contract approach"&&!opportunities.includes(choice))){
    urgentRows.append(row(choice.headline,choice.detail||choice.category,"clipboard",choice.action.open,choice.action.label));
    if(choice.alternative)urgentRows.append(row(choice.alternative.label,choice.category,"clipboard",choice.alternative.open));
   }
  }
  const moreActions=el("div","v22-secondary-actions ppw-home-show-controls");
  const last=promotion.latestShow;
  const lastAction=actionButton("",completed.length?"Results archive":"Last Show",port.results);
  if(!completed.length)lastAction.setAttribute("aria-label",last?"Last show · LATEST SHOW · "+last.showName:"Last show · RESULTS ARCHIVE");
  moreActions.append(lastAction,actionButton("",upcoming.length?"Show calendar":"Next Show",upcoming.length?port.calendar:
   legacyNext&&!legacyNext.ready?port.openUnfinishedCard??port.planner:port.planner));
  
  lower.append(moreActions);root.append(lower);

  // Purchased event art remains an actual live component. The approved
  // generic arena hero never replaces the owner's purchased presentation.
  const posterEvent=upcoming.find(show=>show.posterStyle);
  const name=promotion.flagshipName??completed.find(show=>show.bookingClass==="REGULAR")?.showName??
   focus?.showName??legacyNext?.showName??last?.showName;
  const featured=upcoming.find(show=>show.showName===name)??completed.find(show=>show.showName===name);
  const televised=featured?.broadcastFormat==="TV";
  const poster=posterEvent?createAnimatedEventPoster({style:posterEvent.posterStyle,
   eventName:posterEvent.showName,promotionName:promotion.name,compact:true}):null;
  const frame=name?createBroadcastPackageFrame({style:promotion.broadcastPackageStyle??null,
   promotion:promotion.name,show:name,kind:"OPEN",compact:true,televised}):null;
  if(poster||frame||name){
   const art=el("section","v22-event-presentation ppw-home-show-spotlight");
   art.setAttribute("aria-label","Your shows");
   if(poster)art.append(poster);
   else if(frame){frame.classList.add("ppw-home-broadcast-frame");
    art.dataset.broadcastPackage=frame.dataset.broadcastPackage??"standard";art.append(frame);}
   else{
    art.dataset.broadcastPackage="standard";
    const kind=featured?.bookingClass==="PREMIUM"?"PPV":televised?"TV":"LIVE";
    art.append(createStandardEventGraphic({
     eventName:name!,
     promotionName:promotion.name,
     kind,
     variant:"compact",
    }));
   }
   root.append(art);
  }
  // News belongs to its dedicated department. Home shows the next card,
  // actual player decisions and recent consequences, not a duplicate feed.
  const brief=el("section","ppw-home-brief");
  const notices=el("section","ppw-home-notices");
  brief.setAttribute("aria-label","Needs attention");
  const briefHead=el("header","ppw-home-brief-title");
  const attentionHeading=el("h3","","Needs attention");
  briefHead.append(attentionHeading);
  brief.append(briefHead);
  brief.append(notices);
  const items:{title:string;detail:string;action:()=>void;icon:string;
   level:string;noticeId?:string;personId?:string;personName?:string}[]=[];
  // Tolerate previously cached session projections and historical test fixtures.
  // Unavailable telemetry must never be interpreted as a confirmed alert.
   if(attention?.unseenLegends&&port.openLegends){
    items.push({title:"Legend revealed in the World",detail:
     attention.unseenLegends+" new historic arrival"+(attention.unseenLegends===1?" is":"s are")+
     " ready for your reveal. All promotions can pursue these free agents.",
     action:port.openLegends,icon:"★",level:"priority"});
   }
   if(attention?.kpClaimAvailable){
    items.push({title:"Claim your show rewards",detail:
     "Collect the Kayfabe Points from your shows. Unclaimed rewards keep building up.",
     action:()=>{if(claimingKP)return;
      if(!port.claimWeeklyKP){port.openKayfabe?.();return;}
      claimingKP=true;
      void port.claimWeeklyKP().then(()=>load())
       .catch(e=>{error=e instanceof Error?e.message:"Could not claim points";})
       .finally(()=>{claimingKP=false;draw();});
     },icon:"★",level:"priority"});
   }
  // The next-show tile above is already the single booking action.
  // Only retain this fallback when an older overview cannot supply its
  // draft-show identity despite reporting an unfinished card.
  if(bookingOpen&&attention?.unpreparedShow&&!promotion.nextShow)
   items.push({title:"Finish your booking card",detail:
    "Review and confirm your current card.",
    action:port.openUnfinishedCard??port.planner,icon:"▤",level:"priority"});
  // Backstage's hero already owns wrestler, network and staff messages.
  // Avoid duplicates in the general Notifications list.
  const contractAlerts=(attention?.contractAlerts??[]).slice(0,5);
  const featuredContract=officeActions.some(choice=>choice.category==="Contract")?
   contractAlerts.find(item=>item.kind!=="OUTSIDE_APPROACH"&&!item.waiting):undefined;
  for(const item of contractAlerts){
   // The owner already placed this proposal. Only an outcome, not
   // an outgoing offer, can create a fresh decision for the owner.
   if(item.waiting||item===featuredContract)continue;
   if(item.kind==="OUTSIDE_APPROACH"&&item.responseWeek!==undefined){
    if(officeActions.some(choice=>choice.headline===item.name+" has an outside approach"))continue;
    items.push({title:item.name+" has an outside approach",
     detail:"Reply by World Lock · "+weekLabel(item.responseWeek)+
      ". Current deal ends "+weekLabel(((world.year-1)*52+world.week-1)+item.weeksRemaining-1)+".",
     action:()=>port.openContract?port.openContract(item.personId,item.contractId):port.contracts(),
     icon:"◈",level:"priority"});
    continue;
   }
   const noDates=item.kind==="DATES_EXHAUSTED";
   const when=item.weeksRemaining<=1?"this week":
    "after "+item.weeksRemaining+" weeks, including this week";
   const title=noDates?item.name+" has no contracted dates left":
    item.name+"'s contract expires "+when;
   const detail=noDates?
    (item.nextTermStart==null?"No bookable appearances remain. Open Contracts to offer more dates.":
     "The current term has no dates left. The agreed renewal begins in Year "+(Math.floor(item.nextTermStart/52)+1)+" Week "+(item.nextTermStart%52+1)+"."):
    "The agreement expires "+when+". Review renewal terms.";
   items.push({title,detail,action:
    noDates?port.contracts:port.contractsExpiring??port.contracts,
    icon:noDates?"◇":"◈",level:noDates?"priority":"important"});
  }
  if(attention?.expiringTalent&&contractAlerts.length===0)
   items.push({title:"Contracts approaching expiry",detail:
    "Additional wrestler contracts approach expiry. Review all expiring agreements.",
    action:port.contractsExpiring??port.contracts,icon:"◈",level:"important"});
  if(promotion.financialDistress&&promotion.financialDistress!=="HEALTHY")
   items.push({title:"Financial pressure · "+promotion.financialDistress.replaceAll("_"," ").toLowerCase(),detail:
    "Current financial outlook: "+promotion.financialDistress+". Review commitments and runway.",
    action:port.finances??port.business,icon:"!",level:"important"});
  for(const item of items){
   const entry=control(item.title,"",item.action,item.icon);
   entry.classList.add("ppw-home-action-"+item.level);
   if(item.noticeId&&port.dismissAttention){
    const holder=el("div","ppw-home-action-with-dismiss");
    const dismiss=el("button","ppw-home-wire-dismiss","Dismiss") as HTMLButtonElement;
    dismiss.type="button";dismiss.disabled=clearing||dismissing.has(item.noticeId);
    dismiss.onclick=()=>void dismissNews(item.noticeId!);
    holder.append(entry);
    if(item.personId&&item.personName&&port.openWrestler){
     const dossier=el("button","ppw-home-wire-button",
      "View "+item.personName+"'s wrestler dossier") as HTMLButtonElement;
     dossier.type="button";
     dossier.onclick=()=>port.openWrestler!(item.personId!);
     holder.append(dossier);
    }
    holder.append(dismiss);notices.append(holder);
   }else notices.append(entry);
  }
  // One inbox entry covers the thread and its unread replies. Alternative
  // actions point to the same decision and never inflate the total.
  const reviewCount=items.length+officeActions.length-opportunities.length+Number(unread>0||backstageDecision);
  // All counts reflect the existing, authenticated overview response.
  briefHead.append(el("span","ppw-home-notification-count",
   reviewCount?reviewCount+" TO REVIEW":"ALL CLEAR"));
  if(!reviewCount)notices.append(el("p","ppw-home-brief-clear","No management issues require attention right now."));
  priorities.append(brief);
  if(urgentRows.childElementCount)priorities.append(urgentRows);
  // Secondary news is one compact inbox; accepted offers already have their
  // own primary action and acknowledgement above the dashboard.
  const inboxBody=el("div","ppw-home-inbox-body");
  const results=attention?.offerResults??[];
  if(results.length){
   const wire=el("section","ppw-home-wire");
   wire.append(el("span","ppw-home-brand","THE CONTRACT WIRE"),
    el("h3","","Decisions received"));
   for(const item of results){
    const entry=el("article","ppw-home-wire-item");
    entry.append(el("span","ppw-home-wire-status "+(item.status==="ACCEPTED"?
     "ppw-home-wire-accepted":"ppw-home-wire-declined"),
      item.status==="ACCEPTED"?"ACCEPTED":item.counteroffer?"COUNTEROFFER":"DECLINED"),
     el("strong","",item.name+(item.status==="ACCEPTED"?
      (item.renewal?" agreed to renew":" has signed"):item.counteroffer?" proposed different terms":" declined the offer")),
     el("p","",item.status==="ACCEPTED"?
      item.renewal&&item.startWeekIndex!=null?
       "The new terms start in Year "+(Math.floor(item.startWeekIndex/52)+1)+" Week "+(item.startWeekIndex%52+1)+".":
       "The terms have been agreed. Review your current contracts and upcoming dates.":
      item.counteroffer?"Open Contracts to review the wrestler’s proposed terms.":
      "The agreement did not go ahead. You can review the terms before approaching them again."));
    const actions=el("div","ppw-home-wire-actions");
    const open=el("button","ppw-home-wire-button","Open Contracts") as HTMLButtonElement;
    open.type="button";open.onclick=port.contracts;
    actions.append(open);
    if(port.openWrestler){
     const person=el("button","ppw-home-wire-button","View "+item.name) as HTMLButtonElement;
     person.type="button";
     person.onclick=()=>port.openWrestler?.(item.personId);
     person.setAttribute("aria-label","View "+item.name+"'s wrestler dossier");
     actions.append(person);
    }
    if(port.dismissAttention){
     const dismissButton=el("button","ppw-home-wire-dismiss","Dismiss update") as HTMLButtonElement;
     dismissButton.type="button";dismissButton.disabled=clearing||dismissing.has(item.id);
     dismissButton.setAttribute("aria-label","Dismiss "+item.name+"'s contract update");
     dismissButton.onclick=()=>void dismissNews(item.id);
     actions.append(dismissButton);
    }
    entry.append(actions);wire.append(entry);
   }
   inboxBody.append(wire);
  }
  const dateDecisions=attention?.dateDecisions??[];
  if(dateDecisions.length){
   const wire=el("section","ppw-home-wire");
   wire.append(el("span","ppw-home-brand","THE CONTRACT WIRE"),
    el("h3","","Additional dates decided"));
   for(const item of dateDecisions){
    const accepted=item.status==="ACCEPTED";
    const entry=el("article","ppw-home-wire-item");
    entry.append(el("span","ppw-home-wire-status "+(accepted?
     "ppw-home-wire-accepted":"ppw-home-wire-declined"),
      accepted?"ACCEPTED":"DECLINED"),
     el("strong","",item.name+(accepted?" accepted additional dates":" declined additional dates")),
     el("p","",accepted?
      "Contract "+item.contractId+" · +"+item.additionalDates+" dates agreed"+
       (item.additionalPayment>0?" for $"+item.additionalPayment.toLocaleString("en-GB"):" at no extra cost")+
       ". Year "+item.year+", Week "+item.week+".":
      "Contract "+item.contractId+" · +"+item.additionalDates+
       " proposed dates declined. Year "+item.year+", Week "+item.week+"."));
    const actions=el("div","ppw-home-wire-actions");
    const open=el("button","ppw-home-wire-button","Open Contract Desk") as HTMLButtonElement;
    open.type="button";open.onclick=port.contractsPending??port.contracts;actions.append(open);
    if(port.dismissAttention){
     const dismiss=el("button","ppw-home-wire-dismiss","Dismiss update") as HTMLButtonElement;
     dismiss.type="button";dismiss.disabled=clearing||dismissing.has(item.id);
     dismiss.onclick=()=>void dismissNews(item.id);
     actions.append(dismiss);
    }
    entry.append(actions);wire.append(entry);
   }
   inboxBody.append(wire);
  }
  // The Backstage hub owns wrestler/staff messages and settled outcomes;
  // never duplicate these as Home notifications.
  // Expired agreements are auditable in Commercials, but they are NOT
  // current attention. Show only recent non-commercial business changes.
  const businessUpdates=(attention?.businessUpdates??[]).filter(item=>
   item.kind!=="COMMERCIAL_EXPIRED"&&
   ((world.year-item.year)*52+world.week-item.week)>=0&&
   ((world.year-item.year)*52+world.week-item.week)<=2);
  if(businessUpdates.length){
   const wire=el("section","ppw-home-wire");
   wire.append(el("span","ppw-home-brand","THE BUSINESS WIRE"),
    el("h3","","Company updates"));
   const label:Record<string,string>={HEALTHY:"Healthy",WATCH:"On watch",
    DISTRESSED:"Under pressure",CRISIS:"In crisis"};
   for(const item of businessUpdates){
    const annual=item.kind==="ANNUAL_REVIEW";
    const delta=item.prestigeDelta;
    const improved=annual?delta!==null&&delta>=0:item.after==="HEALTHY";
    const title=annual?"Your annual company review is in":
     "Your financial outlook has changed";
    const detail=annual?(delta===null?
     "Your company reputation has been evaluated. Review the ratings in Business.":
     "Your prestige "+(delta>=0?"rose by ":"fell by ")+
     Math.abs(delta).toLocaleString("en-GB",{maximumFractionDigits:1})+
     " points. Review your fan, business and talent reputation in Business."):
     "Your financial position moved from "+(label[item.before??""]??"its previous status")+
     " to "+(label[item.after??""]??"a new status")+
     ". Review your latest income, spending and runway.";
    const entry=el("article","ppw-home-wire-item");
    entry.append(el("span","ppw-home-wire-status "+
     (improved?"ppw-home-wire-accepted":"ppw-home-wire-declined"),
     annual?"YEAR-END REVIEW":"FINANCIAL UPDATE"),
     el("strong","",title),
     el("p","",detail),
     el("small","ppw-home-small","Year "+item.year+" · Week "+item.week));
    const actions=el("div","ppw-home-wire-actions");
    const open=el("button","ppw-home-wire-button",
     "Open Business") as HTMLButtonElement;
    open.type="button";open.onclick=port.business;actions.append(open);
    if(port.dismissAttention){
     const dismiss=el("button","ppw-home-wire-dismiss","Dismiss update") as HTMLButtonElement;
     dismiss.type="button";dismiss.disabled=clearing||dismissing.has(item.id);
     dismiss.setAttribute("aria-label","Dismiss "+title.toLowerCase());
     dismiss.onclick=()=>void dismissNews(item.id);actions.append(dismiss);
    }
    entry.append(actions);wire.append(entry);
   }
   inboxBody.append(wire);
  }
  const titleNews=attention?.titleNews??[];
  const showUpdates=el("details","ppw-home-show-updates") as HTMLDetailsElement;
  const postShowPeriod=publishedPostShowPeriod(overview);
  const updatesWeek=postShowPeriod?
   postShowPeriod.publishedYear+":"+postShowPeriod.publishedWeek+":"+
   postShowPeriod.worldYear+":"+postShowPeriod.worldWeek:null;
  showUpdates.open=postShowPeriod!==null&&(port.ringsideScope?
   readPostShowUpdatesRevealed(port.ringsideScope,postShowPeriod):
   revealedUpdatesAt===updatesWeek);
  showUpdates.ontoggle=()=>{
   if(!showUpdates.isConnected||!postShowPeriod)return;
   if(port.ringsideScope)writePostShowUpdatesRevealed(port.ringsideScope,postShowPeriod,showUpdates.open);
   else revealedUpdatesAt=showUpdates.open?updatesWeek:null;
  };
  showUpdates.append(el("summary","","Reveal post-show updates"));
  if(titleNews.length){
   const wire=el("section","ppw-home-wire");
   wire.append(el("span","ppw-home-brand","THE TITLE PICTURE"),
    el("h3","","New champions"));
   for(const item of titleNews){
    const entry=el("article","ppw-home-wire-item");
    entry.append(el("span","ppw-home-wire-status ppw-home-wire-accepted",
     item.holderType==="TEAM"?"TAG TITLE":"SINGLES TITLE"),
     el("strong","",item.winnerName+" won "+item.titleName),
     el("p","","A championship change at Year "+item.year+
      ", Week "+item.week+". Explore the title and its reign history."));
    const actions=el("div","ppw-home-wire-actions");
    const go=el("button","ppw-home-wire-button","Open Championships") as HTMLButtonElement;
    go.type="button";go.onclick=port.championships;actions.append(go);
    if(item.personId&&port.openWrestler){
     const person=el("button","ppw-home-wire-button","View "+item.winnerName) as HTMLButtonElement;
     person.type="button";person.onclick=()=>port.openWrestler?.(item.personId!);
     actions.append(person);
    }
    if(port.dismissAttention){
     const dismiss=el("button","ppw-home-wire-dismiss","Dismiss update") as HTMLButtonElement;
     dismiss.type="button";dismiss.disabled=clearing||dismissing.has(item.id);
     dismiss.setAttribute("aria-label","Dismiss "+item.titleName+" title change");
     dismiss.onclick=()=>void dismissNews(item.id);actions.append(dismiss);
    }
    entry.append(actions);wire.append(entry);
   }
   showUpdates.append(wire);
  }
  const injuryNews=attention?.injuryNews??[];
  if(injuryNews.length){
   const wire=el("section","ppw-home-wire");
   wire.append(el("span","ppw-home-brand","THE MEDICAL REPORT"),
    el("h3","","Recent match injuries"));
   for(const item of injuryNews){
    const entry=el("article","ppw-home-wire-item");
    entry.append(el("span","ppw-home-wire-status ppw-home-wire-declined",
     item.severity+" INJURY"),
     el("strong","",item.name+" suffered an injury"),
     el("p","","A "+item.severity.toLowerCase()+" injury was recorded at Year "+
      item.year+", Week "+item.week+". The original report estimated "+
      item.originalWeeksOut+" week"+(item.originalWeeksOut===1?"":"s")+
      " out. Open the wrestler dossier for current medical clearance."));
    const actions=el("div","ppw-home-wire-actions");
    if(port.openWrestler){
     const person=el("button","ppw-home-wire-button","View "+item.name) as HTMLButtonElement;
     person.type="button";person.onclick=()=>port.openWrestler?.(item.personId);
     actions.append(person);
    }else{
     const open=el("button","ppw-home-wire-button","Open Roster") as HTMLButtonElement;
     open.type="button";open.onclick=port.roster;actions.append(open);
    }
    if(port.dismissAttention){
     const dismiss=el("button","ppw-home-wire-dismiss","Dismiss update") as HTMLButtonElement;
     dismiss.type="button";dismiss.disabled=clearing||dismissing.has(item.id);
     dismiss.setAttribute("aria-label","Dismiss "+item.name+"'s injury update");
     dismiss.onclick=()=>void dismissNews(item.id);actions.append(dismiss);
    }
    entry.append(actions);wire.append(entry);
   }
   showUpdates.append(wire);
  }
  const clearanceNotices=attention?.medicalClearances??[];
  if(clearanceNotices.length){
   const wire=el("section","ppw-home-wire");
   wire.append(el("span","ppw-home-brand","THE MEDICAL REPORT"),
    el("h3","","Cleared to return"));
   for(const item of clearanceNotices){
    const entry=el("article","ppw-home-wire-item");
    entry.append(el("span","ppw-home-wire-status","MEDICALLY CLEARED"),
     el("strong","",item.name+" is available again"),
     el("p","","Cleared at Year "+item.year+", Week "+item.week+
      " following a "+item.severity.toLowerCase()+" injury."));
    const actions=el("div","ppw-home-wire-actions");
    const open=el("button","ppw-home-wire-button","View "+item.name) as HTMLButtonElement;
    open.type="button";
    open.onclick=()=>port.openWrestler?port.openWrestler(item.personId):port.roster();
    actions.append(open);
    if(port.dismissAttention){
     const dismiss=el("button","ppw-home-wire-dismiss","Dismiss update") as HTMLButtonElement;
     dismiss.type="button";dismiss.disabled=clearing||dismissing.has(item.id);
     dismiss.setAttribute("aria-label","Dismiss "+item.name+"'s clearance update");
     dismiss.onclick=()=>void dismissNews(item.id);actions.append(dismiss);
    }
    entry.append(actions);wire.append(entry);
   }
   showUpdates.append(wire);
  }
  if(showUpdates.childElementCount>1)inboxBody.append(showUpdates);
  const resolvedCount=(attention?.offerResults??[]).length+dateDecisions.length+
   businessUpdates.length+titleNews.length+injuryNews.length+clearanceNotices.length;
  if(inboxBody.childElementCount){
   // Keep read-back and spoiler controls in the existing notification inbox.
   // Routine notices stay closed, including after a fresh sign-in.
   const inbox=document.createElement("details");
   inbox.className="ppw-home-updates";
   inbox.open=readingUpdates||results.some(item=>!!item.counteroffer);
   inbox.ontoggle=()=>{if(inbox.isConnected)readingUpdates=inbox.open;};
   inbox.append(el("summary","ppw-home-updates-head",results.some(item=>!!item.counteroffer)?
    "Review counteroffer":"Read notifications"),inboxBody);
   brief.append(inbox);
  }
  if(port.dismissAttentionBatch&&resolvedCount>1){
   const clear=el("button","ppw-home-clear-resolved",
    clearing?"Clearing updates…":"Clear "+Math.min(resolvedCount,10)+" resolved updates") as HTMLButtonElement;
   clear.type="button";clear.disabled=clearing||dismissing.size>0;
   clear.setAttribute("aria-label","Clear all resolved updates");
   clear.onclick=()=>void clearResolvedUpdates();
   inboxBody.append(clear);
  }
  const privateControls=root.querySelector(".ppw-manual-test");
  if(privateControls)root.append(privateControls);
 }
 if(initialOverview)draw();else void load();
 return {refresh:load};
}
