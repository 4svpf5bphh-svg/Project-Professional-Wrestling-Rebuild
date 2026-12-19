import {createResultsEdition,resultsPresentation} from "./results-presentation.js";
import {confirmAction} from "./confirm-action.js";
/** Kayfabe Points: an on-demand, account-owned collection and identity desk.
 * No polling, extra global navigation, or generic wrestler-card catalogue.
 */
import type {readKayfabeWorkspace,KpAction} from "../db/kayfabe-points.js";
import "./kayfabe-desk.css";
import {historyBar,historyHero,historyTabs,historySection} from "./history-v22.js";
import {controlHero} from "./control-v22.js";
import {createAnimatedEventPoster} from "./animated-event-poster.js";
import {EVENT_POSTER_SKINS,type EventPosterSku} from "../domain/event-poster-skins.js";
import {type StaffOfficeThemeSku} from "../domain/staff-office-themes.js";
import {createStaffOfficeThemePreview} from "./staff-office-theme-preview.js";
import {premiumIntro,televisionIntro,type BroadcastIntroId} from "../domain/broadcast-intros.js";
import {playBroadcastIntro} from "./cinematic-player.js";
import {type BroadcastPackageSku} from "../domain/broadcast-packages.js";
import {SPECIAL_MOMENTS} from "../domain/special-moments.js";
import {createBroadcastPackageFrame} from "./broadcast-package-frame.js";
import type {KpCreateStyle,KpCreateGimmick} from "../domain/kp-create-wrestler.js";
export type KayfabeView=Awaited<ReturnType<typeof readKayfabeWorkspace>>;
export interface KayfabePort{
 load():Promise<KayfabeView>;
 claim():Promise<unknown>;
 apply(action:KpAction):Promise<unknown>;
 back():void;backLabel?:string;
 openAchievements?:()=>void;
 mode?:"wallet"|"cosmetics"|"legacy";
}
const el=(tag:string,cls="",content="")=>{
 const n=document.createElement(tag);n.className=cls;n.textContent=content;return n;
};
const btn=(label:string,fn:()=>void,disabled=false)=>{
 const b=el("button","ppw-kp-button",label) as HTMLButtonElement;
 b.type="button";b.onclick=fn;b.disabled=disabled;return b;
};
const format=(n:number)=>n.toLocaleString("en-GB")+" KP";
function introPreview(id:BroadcastIntroId,promotion:string,show:string,description:string){
 const preview=el("div","ppw-kp-item-copy");
 const status=el("small","ppw-kp-muted");status.setAttribute("role","status");
 preview.append(el("small","",description),btn("Preview video intro",()=>{
  status.textContent="";
  if(!playBroadcastIntro({id,promotion,show},failed=>{
   if(failed)status.textContent="The intro could not play.";
  })&&window.matchMedia("(prefers-reduced-motion: reduce)").matches)
   status.textContent="Video previews are paused by your reduced-motion setting.";
 }),status);
 return preview;
}
export function mountKayfabeDesk(root:HTMLElement,port:KayfabePort){
 const mode=port.mode??"legacy";let family="results";
 let view:KayfabeView|null=null,busy=false,error="",notice="";
 let name="",division:"MEN"|"WOMEN"="MEN",alias="",staffId="";
 let createOpen=false,reviewing=false,posterIndex=0,staffThemeIndex=0,broadcastIndex=0;
 let posterTarget="ALL";
 let broadcastScene:"OPEN"|"MATCH"|"SEGMENT"="OPEN";
 let alignment:"FACE"|"HEEL"|"TWEENER"="FACE";
 let primaryStyle:KpCreateStyle="ALL_ROUNDER",gimmickId:KpCreateGimmick="AUTHENTIC";
 let signatureMove="",finishingMove="";
 const refresh=async()=>{
  busy=true;draw();
  try{view=await port.load();error="";}
  catch(e){error=e instanceof Error?e.message:"Kayfabe Points are unavailable";}
  finally{busy=false;draw();}
 };
 const run=async(action:KpAction)=>{
  if(busy)return;
  busy=true;error="";notice="";draw();
  try{
   const result=await port.apply(action) as {name?:string;market?:string};
   view=await port.load();
   if(action.kind==="CREATE_WRESTLER"){
    name="";division="MEN";alignment="FACE";primaryStyle="ALL_ROUNDER";
    gimmickId="AUTHENTIC";signatureMove="";finishingMove="";
    reviewing=false;createOpen=false;
   }
   if(action.kind==="RENAME_STAFF")alias="";
   notice=result.market==="FREE_AGENT"?
    result.name+" has entered the shared World as a free agent. Every promotion can negotiate normally.":
    action.kind==="RENAME_STAFF"?"Staff display name updated.":
    action.kind==="BUY"?"Unlocked. Your purchase is available on your account.":
    action.kind==="APPLY_BADGE"?"Milestone showcase finish applied.":
    action.kind==="CLEAR_BADGE"?"Standard milestone style restored.":
    action.kind==="APPLY_RESULTS_SKIN"?"Results skin applied.":
    action.kind==="APPLY_EVENT_POSTER"?"Default premium poster applied to all uncustomised PPVs.":
    action.kind==="SET_SERIES_EVENT_POSTER"?"This PPV now uses the selected poster.":
    action.kind==="CLEAR_SERIES_EVENT_POSTER"?"This PPV now uses your default poster.":
    action.kind==="CLEAR_EVENT_POSTER"?"Standard event artwork restored.":
    action.kind==="APPLY_STAFF_OFFICE_THEME"?"Staff Office appearance updated.":
    action.kind==="CLEAR_STAFF_OFFICE_THEME"?"Original Staff Office appearance restored.":
    action.kind==="APPLY_BROADCAST_PACKAGE"?"Broadcast package applied.":
    action.kind==="CLEAR_BROADCAST_PACKAGE"?"Standard broadcast presentation restored.":
    action.kind==="CLEAR_RESULTS_SKIN"?"Original PPW results appearance restored.":
    "Promotion crest updated.";
  }catch(e){error=e instanceof Error?e.message:"The transaction was not completed";}
  finally{busy=false;draw();}
 };
 const claim=async()=>{
  if(busy)return;
  busy=true;error="";notice="";draw();
  try{
   const result=await port.claim() as {awarded:number;reason?:string;challenges?:number};
   view=await port.load();
   const met=result.challenges??0;
   notice=result.awarded?format(result.awarded)+" earned from "+((result as {shows?:number}).shows??1)+" certified show"+(((result as {shows?:number}).shows??1)===1?"":"s")+
    (met?", including "+(met===1?"a Booker's Challenge bonus":met+" Booker's Challenge bonuses"):"")+".":
    result.reason??"No new Kayfabe Points available.";
  }catch(e){error=e instanceof Error?e.message:"Points could not be claimed";}
  finally{busy=false;draw();}
 };
 function draw(){
  root.classList.add("ppw-editor","ppw-kp");root.classList.toggle("ppw-v22-wallet",mode==="wallet");root.classList.toggle("ppw-v22-cosmetics",mode==="cosmetics");root.replaceChildren();
  const head=el("header","ppw-kp-head");
  head.append(btn(port.backLabel??"← Back to Business",port.back));
  head.append(el("span","ppw-kp-kicker","YOUR PERSONAL LEGACY"),
   el("h1","","Kayfabe Points"),
   el("p","ppw-kp-muted","Earned account-wide. A creative collection, never a shortcut to winning."));
  if(mode==="legacy")root.append(head);else if(mode==="wallet"){root.append(historyBar(port.back,view?.balance,true),historyHero("wallet"));}else{
   const hero=controlHero("KAYFABE POINTS / ACCOUNT COLLECTION","PRESENTATION\nSTUDIO","Make the show yours. Change the look, never the outcome.","Presentation Studio");hero.classList.add("ct-cosmetics-hero");if(view)hero.append(el("small","ct-cosmetics-balance",format(view.balance)+" AVAILABLE"));
   root.append(historyBar(port.back,view?.balance,true),hero,historyTabs("kayfabe",true));
  }
  if(error)root.append(el("p","ppw-alert ppw-error",error));
  if(notice)root.append(el("p","ppw-alert ppw-success",notice));
  if(!view){
   if(!busy)root.append(btn("Try again",()=>void refresh()));
   return;
  }
  const funds=el("section","ppw-kp-funds");
  funds.append(el("span","ppw-kp-kicker","AVAILABLE BALANCE"));const amount=el("strong","ppw-kp-total",view.balance.toLocaleString("en-GB")+" ");amount.append(el("small","","KP"));funds.append(amount);
  if(mode==="legacy")funds.append(el("p","ppw-kp-muted",format(view.lifetimeEarned)+" earned · "+format(view.lifetimeSpent)+" used"));
  const totals=el("div","ppw-pulse-wallet-totals");
  for(const [label,n] of [["Lifetime earned",view.lifetimeEarned],["Lifetime spent",view.lifetimeSpent]] as const){
   const tile=el("div","ppw-pulse-world-metric");tile.append(el("small","",label),el("strong","",mode==="wallet"?n.toLocaleString("en-GB"):format(n)));totals.append(tile);
  }
  funds.append(totals);
  const grant=el("div","ppw-kp-grant");
  if(view.claim){
   const last=view.claim;
   grant.append(el("strong","","Year "+last.year+" · Week "+last.week),
    el("p","ppw-kp-muted",last.waiting>0&&last.dailyCapReached?
     "Already claimed today. "+last.waiting+" certified show reward"+(last.waiting===1?" is":"s are")+" kept for tomorrow.":
     last.waiting>1?last.waiting+" certified show rewards are waiting. Unclaimed rewards keep building up until you claim.":
     last.waiting===1?"Certified show reward ready. If you forget, it keeps building up until you claim.":
     last.beforeBetaReset?"This show predates your beta KP balance.":
     "Every certified show reward has been claimed."));
   grant.append(btn("Claim "+format(view.weeklyAward*Math.max(1,last.waiting)),
    ()=>void claim(),busy||!last.eligible));
  }else grant.append(el("p","ppw-kp-muted","Points appear after your first completed, certified show."));
  funds.append(grant);
  const challenge=view.bookersChallenge;
  if(challenge){
   const box=el("div","ppw-kp-challenge");
   box.setAttribute("aria-label","The Booker's Challenge");
   box.append(el("span","ppw-kp-kicker","THE BOOKER'S CHALLENGE · +"+challenge.bonus+" KP"),
    el("strong","","This week: "+challenge.title),el("p","ppw-kp-muted",challenge.line));
   const last=challenge.last;
   if(last){
    const mark=(played:boolean,met:boolean)=>!played?"no show":met?"met it":"missed it";
    const list=el("ul","ppw-kp-challenge-results");
    list.append(el("li",last.met?"ppw-kp-challenge-met":"","You "+mark(last.played,last.met)));
    for(const rival of last.rivals)
     list.append(el("li",rival.met?"ppw-kp-challenge-met":"",rival.name+" "+mark(rival.played,rival.met)));
    box.append(el("small","ppw-kp-muted","Week "+last.week+" · "+last.title),list);
   }
   funds.append(box);
  }
  root.append(funds);
  if(mode==="wallet"){const links=el("div","ct-legacy-links");for(const [href,label,desc] of [["achievements","Trophy Room",view.achievements.filter(a=>a.earned).length+" / "+view.achievements.length+" earned"],["kayfabe","Presentation Studio",view.entitlements.length+" owned unlocks"],["collection","My Collection","Permanent card album"],["legends","Legends Vault","World discoveries"]]){const link=el("a","ct-legacy-link") as HTMLAnchorElement;link.href="#/"+href;link.append(el("b","",label),el("small","",desc+" →"));links.append(link);}root.append(historySection("Personal legacy","Account-owned rewards"),links,historySection("Creative contributions","Spend KP, not cash"));}
  const achievements=el("section","ppw-kp-section");
  const earned=view.achievements.filter(a=>a.earned).length;
  achievements.append(el("span","ppw-kp-kicker","YOUR TROPHY CABINET"),
   el("h2","","Promoter milestones"),
   el("p","ppw-kp-muted",earned+" / "+view.achievements.length+
    " earned · certified shows, profitable events and great matches. Milestones can't be bought."));
  // Purchased badge finishes only restyle genuine earned milestones. Show
  // exactly where the purchase is applied; it does not create an achievement.
  if(view.activeBadge){
   const preview=el("div","ppw-kp-active-preview ppw-kp-achievement-"+
    view.activeBadge.toLowerCase());
   preview.append(el("span","ppw-kp-active-symbol","★"),
    el("strong","","Active "+view.activeBadge.toLowerCase()+" milestone frame"),
    el("small","","Applied to unlocked achievements below. This is cosmetic; it does not alter promotion prestige or add new milestones."));
   achievements.append(preview,btn("Use standard milestone frame",()=>void run({
    kind:"CLEAR_BADGE",requestId:crypto.randomUUID()}),busy));
  }else achievements.append(el("p","ppw-kp-muted",
   "Standard milestone frame active. Apply a purchased showcase finish below whenever you like."));
  const badgeList=el("div","ppw-kp-achievements");
  for(const a of [...view.achievements.filter(a=>a.earned),
   ...view.achievements.filter(a=>!a.earned)].slice(0,3)){
   const article=el("article","ppw-kp-badge"+(a.earned?" ppw-kp-earned":"")+
    (a.earned&&view.activeBadge?" ppw-kp-achievement-"+view.activeBadge.toLowerCase():""));
   const recorded=a.earned&&a.category!=="MULTIPLAYER"?
    (typeof a.recorded==="number"&&a.recorded>=a.target?a.recorded:a.progress).toLocaleString("en-GB")+" "+a.unit:null;
   article.append(el("span","ppw-kp-badge-icon",a.earned?"★":"◇"),
    el("strong","",a.label),
    el("small","",a.earned?(recorded?a.description+" ("+recorded+")":a.description):a.progress+" / "+a.target+" "+(a.unit??"shows")));
   badgeList.append(article);
  }
  achievements.append(badgeList);
  if(port.openAchievements)achievements.append(btn(
   "Open Trophy Room · "+view.achievements.length+" achievements →",port.openAchievements));
  achievements.id="ppw-wallet-milestones";root.append(achievements);
  // Legacy crest and trophy finishes retired from new purchase flows.
  // Existing entitlements and balances stay intact.
  // Only the owner's completed shows are restyled. The World UI is unchanged.
  const resultsShop=el("section","ppw-kp-section ppw-kp-results-skins");
  resultsShop.append(el("span","ppw-kp-kicker","BROADCAST PRESENTATION"),
   el("h2","","My results skins"),
   el("p","ppw-kp-muted",
    "Customise only your own completed show reports: headlines, Full Card, HOT TAG and the Post-show Brief. Booking, dashboard and match results never change."));
  const resultsSkins=view.catalogue.filter(item=>item.kind==="RESULTS_SKIN");
  for(const skin of resultsSkins){
   const style=resultsPresentation(skin.sku);
   if(!style)continue;
   const preview=createResultsEdition(style,"preview");
   const owned=view.entitlements.includes(skin.sku);
   const active=resultsPresentation(view.activeResultsSkin)===style;
   const row=el("div","ppw-kp-results-skin-row");
   const info=el("div","ppw-kp-item-copy");
   info.append(el("strong","",skin.label),
    el("small","",owned?active?"Owned · applied to your results":"Owned · ready to apply":
     "One-time "+format(skin.price)+" · account-wide"));
   row.append(info,btn(active?"Applied":owned?"Apply":"Unlock",
    ()=>void run(owned?
     {kind:"APPLY_RESULTS_SKIN",sku:skin.sku,requestId:crypto.randomUUID()}:
     {kind:"BUY",sku:skin.sku,requestId:crypto.randomUUID()}),
    busy||active||(!owned&&view.balance<skin.price)));
   resultsShop.append(preview,row);
  }
  if(view.activeResultsSkin)resultsShop.append(btn("Use original PPW results",()=>void run({
   kind:"CLEAR_RESULTS_SKIN",requestId:crypto.randomUUID()}),busy));
  resultsShop.id="ppw-wallet-results";root.append(resultsShop);
  const momentsShop=el("section","ppw-kp-section ppw-kp-special-moments");
  momentsShop.append(el("span","ppw-kp-kicker","BOOKER'S SPECTACLES"),
   el("h2","","Unlock Special Moments"),
   el("p","ppw-kp-muted",
    "Buy an extravagant on-screen stunt once, then use it in the matching angle in Edit Card. Unlocking changes your creative choices, never the match result or rating."));
  const moments=el("div","ppw-kp-moment-list");
  for(const moment of SPECIAL_MOMENTS){
   const owned=view.entitlements.includes(moment.sku);
   const item=el("article","ppw-kp-moment");
   item.append(el("strong","",moment.label),
    el("small","","For "+moment.kind.replaceAll("_"," ").toLowerCase()+" · "+format(moment.price)),
    el("p","ppw-kp-muted",moment.description));
   item.append(btn(owned?"Unlocked":view.balance<moment.price?
    "Need "+format(moment.price-view.balance)+" KP":"Unlock · "+format(moment.price),
    ()=>void run({kind:"BUY",sku:moment.sku,requestId:crypto.randomUUID()}),
    busy||owned||view.balance<moment.price));
   moments.append(item);
  }
  momentsShop.append(moments);momentsShop.id="ppw-wallet-moments";root.append(momentsShop);
  // Keep just ONE animated preview in the DOM: 18 designs, one lightweight
  // player-controlled animation at a time, no image assets or repeated reads.
  const posterShop=el("section","ppw-kp-section ppw-kp-event-posters");
  posterShop.append(el("span","ppw-kp-kicker","PREMIUM SHOW PRESENTATION"),
   el("h2","","Animated event posters"),
   el("p","ppw-kp-muted","Real CSS/SVG animations. Each style is 1,250 KP and stays on your account. Your own PPVs and specials use their actual event names. The match card is never invented."));
  const options=view.catalogue.filter(item=>item.kind==="EVENT_POSTER");
  if(options.length){
   posterIndex=Math.min(Math.max(0,posterIndex),options.length-1);
   const selected=options[posterIndex]!;
   const picker=el("div","ppw-kp-poster-picker");
   const previous=btn("← Previous",()=>{posterIndex=(posterIndex+options.length-1)%options.length;draw();},busy);
   const next=btn("Next →",()=>{posterIndex=(posterIndex+1)%options.length;draw();},busy);
   const selector=el("select","ppw-kp-input") as HTMLSelectElement;
   selector.setAttribute("aria-label","Choose animated poster design");
   for(let i=0;i<options.length;i++){
    const option=el("option","",String(i+1).padStart(2,"0")+" · "+options[i]!.label) as HTMLOptionElement;
    option.value=String(i);selector.append(option);
   }
   selector.value=String(posterIndex);
   selector.onchange=()=>{posterIndex=Number(selector.value);draw();};
   picker.append(previous,selector,next);
   posterShop.append(picker);
   const preview=createAnimatedEventPoster({style:selected.style,eventName:selected.label,
    promotionName:view.promotionName});
   if(preview){preview.classList.add("ppw-kp-poster-showcase");posterShop.append(preview);}
   const targets=[{seriesId:"ALL",name:"Default for other PPVs",style:view.activeEventPoster},
    ...(view.premiumEventPosters??[])];
   if(!targets.some(t=>t.seriesId===posterTarget))posterTarget="ALL";
   const selectTarget=el("select","ppw-kp-input") as HTMLSelectElement;
   selectTarget.setAttribute("aria-label","Choose PPV to customise");
   for(const t of targets){
    const option=el("option","",t.name) as HTMLOptionElement;
    option.value=t.seriesId;selectTarget.append(option);
   }
   selectTarget.value=posterTarget;
   selectTarget.onchange=()=>{posterTarget=selectTarget.value;draw();};
   const targetLabel=el("label","ppw-kp-poster-target");
   targetLabel.append(el("strong","","Apply this poster to"),selectTarget);
   posterShop.append(targetLabel);
   const chosen=targets.find(t=>t.seriesId===posterTarget)!;
   posterShop.append(el("small","ppw-kp-muted",
    "Current design: "+(chosen.style??"Standard artwork")+
    ". Each PPV may use a different owned poster."));
   const intro=premiumIntro(selected.style);
   posterShop.append(introPreview(intro,view.promotionName,selected.label,intro==="vegas-lights"?
    "Dedicated Vegas Lights intro for PPV series assigned this poster.":
    "Uses the standard Premium Live intro."));
   const owned=view.entitlements.includes(selected.sku);
   const active=chosen.style===selected.style;
   const detail=el("div","ppw-kp-poster-details");
   const copy=el("div","ppw-kp-item-copy");
   copy.append(el("strong","",selected.label),
    el("small","",active?"Owned · applied":owned?"Owned · ready to apply":
     "One-time "+format(selected.price)+" · account-wide"),
    el("small","","Preview title is illustrative. Actual shows display their own event names."));
   detail.append(copy,btn(active?"Applied":owned?"Apply":"Unlock",
    ()=>void run(owned?
     posterTarget==="ALL"?{kind:"APPLY_EVENT_POSTER",sku:selected.sku as EventPosterSku,requestId:crypto.randomUUID()}:
       {kind:"SET_SERIES_EVENT_POSTER",seriesId:posterTarget,sku:selected.sku as EventPosterSku,
        requestId:crypto.randomUUID()}:
     {kind:"BUY",sku:selected.sku,requestId:crypto.randomUUID()}),
    busy||active||(!owned&&view.balance<selected.price)));
   posterShop.append(detail);
   if(posterTarget==="ALL"&&view.activeEventPoster)
    posterShop.append(btn("Use standard event artwork",
     ()=>void run({kind:"CLEAR_EVENT_POSTER",requestId:crypto.randomUUID()}),busy));
   else if(posterTarget!=="ALL"&&chosen.style)
    posterShop.append(btn("Restore default poster for "+chosen.name,
     ()=>void run({kind:"CLEAR_SERIES_EVENT_POSTER",seriesId:posterTarget,
      requestId:crypto.randomUUID()}),busy));
  }
  posterShop.id="ppw-wallet-posters";root.append(posterShop);
  // Genuine themed Staff Office preview; the live screen shares these CSS rules.
  // Only one CSS preview is mounted at once to avoid running nine animations.
  const themeShop=el("section","ppw-kp-section ppw-kp-staff-themes");
  themeShop.append(el("span","ppw-kp-kicker","STAFF OFFICE PRESENTATION"),
   el("h2","","Staff Office themes"),
   el("p","ppw-kp-muted",
    "One-time ownership and free switching across all five Staff Office sections."));
  const themes=view.catalogue.filter(i=>i.kind==="STAFF_OFFICE_THEME");
  if(themes.length){
   staffThemeIndex=Math.max(0,Math.min(staffThemeIndex,themes.length-1));
   const selected=themes[staffThemeIndex]!;
   const nav=el("div","ppw-kp-staff-theme-picker");
   const previous=btn("← Previous",()=>{staffThemeIndex=(staffThemeIndex+themes.length-1)%themes.length;draw();},busy);
   const next=btn("Next →",()=>{staffThemeIndex=(staffThemeIndex+1)%themes.length;draw();},busy);
   const picker=el("select","ppw-kp-input") as HTMLSelectElement;
   picker.setAttribute("aria-label","Choose Staff Office theme");
   for(let i=0;i<themes.length;i++){
    const option=el("option","",String(i+1).padStart(2,"0")+" · "+themes[i]!.label) as HTMLOptionElement;
    option.value=String(i);picker.append(option);
   }
   picker.value=String(staffThemeIndex);
   picker.onchange=()=>{staffThemeIndex=Number(picker.value);draw();};
   nav.append(previous,picker,next);themeShop.append(nav);
   themeShop.append(createStaffOfficeThemePreview(selected.style));
   const owned=view.entitlements.includes(selected.sku);
   const active=view.activeStaffOfficeTheme===selected.style;
   const row=el("div","ppw-kp-poster-details");
   const copy=el("div","ppw-kp-item-copy");
   copy.append(el("strong","",selected.label),
    el("small","",active?"Owned · applied":owned?"Owned · ready to apply":
     "One-time "+format(selected.price)+" · account-wide"));
   row.append(copy,btn(active?"Applied":owned?"Apply":"Unlock",
    ()=>void run(owned?
     {kind:"APPLY_STAFF_OFFICE_THEME",sku:selected.sku as StaffOfficeThemeSku,requestId:crypto.randomUUID()}:
     {kind:"BUY",sku:selected.sku,requestId:crypto.randomUUID()}),
    busy||active||(!owned&&view.balance<selected.price)));
   themeShop.append(row);
   if(view.activeStaffOfficeTheme)themeShop.append(btn("Use original Staff Office",
    ()=>void run({kind:"CLEAR_STAFF_OFFICE_THEME",requestId:crypto.randomUUID()}),busy));
  }
  themeShop.id="ppw-wallet-offices";root.append(themeShop);
  // The catalogue renders only the selected graphic and loads video on request.
  const broadcastShop=el("section","ppw-kp-section ppw-kp-broadcast-shop");
  broadcastShop.append(el("span","ppw-kp-kicker","TELEVISION IDENTITY"),
   el("h2","","Broadcast packages"),
   el("p","ppw-kp-muted",
    "Choose a TV identity for the video introduction, opening titles and match and angle graphics."));
  const tvPackages=view.catalogue.filter(p=>p.kind==="BROADCAST_PACKAGE");
  if(tvPackages.length){
   broadcastIndex=Math.min(Math.max(0,broadcastIndex),tvPackages.length-1);
   const selected=tvPackages[broadcastIndex]!;
   const navigator=el("div","ppw-kp-broadcast-picker");
   const previous=btn("← Previous",()=>{broadcastIndex=(broadcastIndex+tvPackages.length-1)%tvPackages.length;draw();},busy);
   const next=btn("Next →",()=>{broadcastIndex=(broadcastIndex+1)%tvPackages.length;draw();},busy);
   const picker=el("select","ppw-kp-input") as HTMLSelectElement;
   picker.setAttribute("aria-label","Choose broadcast package");
   for(const [i,p] of tvPackages.entries()){
    const option=el("option","",String(i+1).padStart(2,"0")+" · "+p.label) as HTMLOptionElement;
    option.value=String(i);picker.append(option);
   }
   picker.value=String(broadcastIndex);
   picker.onchange=()=>{broadcastIndex=Number(picker.value);draw();};
   navigator.append(previous,picker,next);broadcastShop.append(navigator);
   const scenes=el("div","ppw-kp-broadcast-scenes");
   for(const [label,kind] of [["Opening titles","OPEN"],["Match graphic","MATCH"],["Segment graphic","SEGMENT"]] as const){
    const control=btn(label,()=>{broadcastScene=kind;draw();},busy);
    control.setAttribute("aria-pressed",String(broadcastScene===kind));
    scenes.append(control);
   }
   broadcastShop.append(scenes);
   const preview=createBroadcastPackageFrame({
    style:selected.style,kind:broadcastScene,
    promotion:view.promotionName,show:"Ascension",
    sideA:"Samoa Joe",sideB:"Matt Riddle",
    segmentPerson:"Místico",segmentLabel:"SURPRISE DEBUT"});
   if(preview){preview.classList.add("ppw-kp-broadcast-showcase");broadcastShop.append(preview);}
   broadcastShop.append(el("small","ppw-kp-muted",
    "Sample show and wrestler names are illustrative. Your real promotion, events and card data appear in-game."));
   broadcastShop.append(introPreview(televisionIntro(selected.style),view.promotionName,"Ascension",
    "Dedicated "+selected.label+" intro."));
   const owned=view.entitlements.includes(selected.sku);
   const applied=view.activeBroadcastPackage===selected.style;
   const row=el("div","ppw-kp-poster-details");
   const copy=el("div","ppw-kp-item-copy");
   copy.append(el("strong","",selected.label),
    el("small","",applied?"Owned · applied":owned?"Owned · ready to apply":
     "One-time "+format(selected.price)+" · account-wide"));
   row.append(copy,btn(applied?"Applied":owned?"Apply":"Unlock",
    ()=>void run(owned?
      {kind:"APPLY_BROADCAST_PACKAGE",sku:selected.sku as BroadcastPackageSku,requestId:crypto.randomUUID()}:
      {kind:"BUY",sku:selected.sku,requestId:crypto.randomUUID()}),
    busy||applied||(!owned&&view.balance<selected.price)));
   broadcastShop.append(row);
   if(view.activeBroadcastPackage)broadcastShop.append(btn("Use standard broadcast graphics",
    ()=>void run({kind:"CLEAR_BROADCAST_PACKAGE",requestId:crypto.randomUUID()}),busy));
  }
  broadcastShop.id="ppw-wallet-broadcast";root.append(broadcastShop);
  const people=el("section","ppw-kp-section");
  people.append(el("span","ppw-kp-kicker","STAFF IDENTITIES"),
   el("h2","","Personalise your staff"),
   el("p","ppw-kp-muted","Change the display name of somebody you employ. Abilities, contracts and wages never change."));
  if(view.staff.length){
   const pick=el("select","ppw-kp-input") as HTMLSelectElement;
   pick.setAttribute("aria-label","Choose a staff member");
   for(const s of view.staff){
    const opt=el("option","",s.alias?(s.name&&s.name!==s.alias?s.alias+" ("+s.name+")":s.alias):s.name??"Staff member") as HTMLOptionElement;
    opt.value=s.staffId;pick.append(opt);
   }
   const selected=view.staff.some(s=>s.staffId===staffId)?staffId:view.staff[0]!.staffId;
   pick.value=selected;staffId=selected;pick.onchange=()=>{staffId=pick.value;};
   const field=el("input","ppw-kp-input") as HTMLInputElement;
   field.placeholder="New display name";field.maxLength=48;field.value=alias;
   field.setAttribute("aria-label","New staff display name");
   field.oninput=()=>{alias=field.value;};
   people.append(pick,field,btn("Rename · "+format(view.staffAliasPrice),()=>{
    const target=alias.trim();
    if(target.length<3){error="Enter a name of at least three characters.";draw();return;}
    void run({kind:"RENAME_STAFF",staffId,name:target,requestId:crypto.randomUUID()});
   },busy||view.balance<view.staffAliasPrice));
  }else people.append(el("p","ppw-kp-muted","Hire a member of staff first."));
  people.id="ppw-wallet-staff";root.append(people);
  const creation=el("section","ppw-kp-section ppw-kp-creation");
  creation.append(el("span","ppw-kp-kicker","WORLD CONTRIBUTION"),
   el("h2","","Create a Wrestler"),
   el("p","ppw-kp-muted","Design a new wrestler for the shared World. Your KP pays for their introduction, not their contract. Once finalised, they enter the free-agent market where every promotion can negotiate to hire them."));
  const quotaUsed=view.createdTalent.some(p=>p.year===view!.worldYear);
  if(!createOpen&&!quotaUsed){
   creation.append(btn("Design a Wrestler · "+format(view.createTalentPrice),
    ()=>{createOpen=true;reviewing=false;draw();},busy));
  }
  if(quotaUsed)creation.append(el("p","ppw-kp-muted",
   "Your one wrestler contribution for this World year is complete."));
  if(createOpen&&!quotaUsed){
   const draft=el("section","ppw-kp-draft");
   draft.append(el("span","ppw-kp-kicker","CHARACTER STUDIO"),
    el("p","ppw-kp-muted","Choose their character and ring identity. Every created wrestler starts as a balanced prospect with the same fixed abilities. Nothing enters the World or costs KP until you finalise."));
   function choose(label:string,options:{id:string;label:string}[],value:string,
    update:(next:string)=>void){
    const group=el("label","ppw-kp-field");
    group.append(el("span","",label));
    const select=el("select","ppw-kp-input") as HTMLSelectElement;
    select.setAttribute("aria-label",label);
    for(const option of options){
     const node=el("option","",option.label) as HTMLOptionElement;
     node.value=option.id;select.append(node);
    }
    select.value=value;select.onchange=()=>update(select.value);
    group.append(select);return group;
   }
   function field(label:string,value:string,placeholder:string,change:(s:string)=>void){
    const group=el("label","ppw-kp-field");
    group.append(el("span","",label));
    const input=el("input","ppw-kp-input") as HTMLInputElement;
    input.setAttribute("aria-label",label);input.value=value;
    input.placeholder=placeholder;input.maxLength=70;
    input.oninput=()=>change(input.value);
    group.append(input);return group;
   }
   if(!reviewing){
    const form=el("div","ppw-kp-creator-fields");
    form.append(field("Wrestler name",name,"Name your wrestler",v=>{name=v;}));
    form.append(choose("Wrestler division",[
     {id:"MEN",label:"Men's division"},{id:"WOMEN",label:"Women's division"}],
     division,v=>{division=v as typeof division;}));
    form.append(choose("Alignment",view.createOptions.alignments.map(id=>({
     id,label:id==="FACE"?"Face":id==="HEEL"?"Heel":"Tweener"})),
     alignment,v=>{alignment=v as typeof alignment;}));
    form.append(choose("Wrestling style",view.createOptions.styles,primaryStyle,
     v=>{primaryStyle=v as KpCreateStyle;}));
    form.append(choose("Character archetype",view.createOptions.gimmicks,gimmickId,
     v=>{gimmickId=v as KpCreateGimmick;}));
    form.append(field("Signature move",signatureMove,"e.g. Lightning Strike",
     v=>{signatureMove=v;}));
    form.append(field("Finishing move",finishingMove,"e.g. Comet Driver",
     v=>{finishingMove=v;}));
    draft.append(form);
    const actions=el("div","ppw-kp-creator-actions");
    actions.append(btn("Review Wrestler",()=>{
     if(name.trim().length<3||signatureMove.trim().length<3||
      finishingMove.trim().length<3){
      error="Give your wrestler a name, signature move and finisher (at least 3 characters each).";
      draw();return;
     }
     if(signatureMove.trim().toLowerCase()===finishingMove.trim().toLowerCase()){
      error="Your signature move and finisher must have different names.";draw();return;
     }
     error="";reviewing=true;draw();
    },busy),btn("Cancel",()=>{createOpen=false;reviewing=false;error="";draw();},busy));
    draft.append(actions);
   }else{
    const details=el("div","ppw-kp-creation-review");
    details.append(el("span","ppw-kp-kicker","READY TO FINALISE"),
     el("h3","",name.trim()),
     el("p","",division==="WOMEN"?"Women's division":"Men's division"),
     el("p","","Alignment · "+alignment),
     el("p","","Style · "+primaryStyle.replaceAll("_"," ")),
     el("p","","Character · "+(view.createOptions.gimmicks.find(g=>g.id===gimmickId)?.label??gimmickId)),
     el("p","","Signature · "+signatureMove.trim()),
     el("p","","Finisher · "+finishingMove.trim()),
     el("p","ppw-kp-muted","Prospect-level stats fixed for fair multiplayer. The wrestler joins the free-agent market; no contract is awarded to you."));
    draft.append(details);
    const actions=el("div","ppw-kp-creator-actions");
    actions.append(btn("Finalise · "+format(view.createTalentPrice),async()=>{
     if(!await confirmAction("Spend "+format(view!.createTalentPrice)+" to add "+name.trim()+
      " to the shared free-agent market permanently. All promotions may bid.",
      {title:"Finalise wrestler?",confirm:"Finalise wrestler",destructive:true})||!actions.isConnected)return;
     void run({kind:"CREATE_WRESTLER",name:name.trim(),division,
      alignment,primaryStyle,gimmickId,
      signatureMove:signatureMove.trim(),finishingMove:finishingMove.trim(),
      requestId:crypto.randomUUID()});
    },busy||view.balance<view.createTalentPrice));
    actions.append(btn("Edit Wrestler",()=>{reviewing=false;draw();},busy));
    draft.append(actions);
   }
   creation.append(draft);
  }
  if(view.createdTalent.length){
   const history=el("div","ppw-kp-contributions");
   for(const p of view.createdTalent)history.append(el("p","",
    p.name+" · introduced in Year "+p.year+" · World talent market"));
   creation.append(history);
  }
  creation.id="ppw-wallet-creator";root.append(creation);
  const studio=el("section","ppw-pulse-studio");
  studio.append(el("span","ppw-kp-kicker","YOUR ACCOUNT COLLECTION"),el("h2","","Presentation Studio"),
   el("p","ppw-kp-muted","Choose a collection or creative contribution. Purchases and previews use the original Kayfabe Points rules."));
  const nav=el("nav","ppw-pulse-studio-grid");nav.setAttribute("aria-label","Presentation Studio collections");
  for(const [label,id] of [["Browse results skins","results"],["Browse event posters","posters"],["Browse broadcast packages","broadcast"],["Browse office themes","offices"],["Browse special moments","moments"],["Staff identities","staff"],["Character studio","creator"],["Achievement collection","milestones"]] as const){
   const jump=btn(label,()=>{
    const target=root.querySelector<HTMLElement>("#ppw-wallet-"+id);
    if(!target)return;
    target.tabIndex=-1;target.focus({preventScroll:true});target.scrollIntoView({block:"start",behavior:"auto"});
   });
   nav.append(jump);
  }
  studio.append(nav);
  if(mode==="legacy"){funds.after(studio);}else if(mode==="wallet"){for(const node of [achievements,resultsShop,momentsShop,posterShop,themeShop,broadcastShop])node.remove();}else{
   funds.hidden=true;people.remove();creation.remove();root.insertBefore(studio,achievements);studio.replaceChildren(historySection("Choose a collection",view.entitlements.filter(x=>!x.startsWith("BADGE_")&&!x.startsWith("BRAND_")).length+" owned"),nav);const sections=[["results",resultsShop],["posters",posterShop],["broadcast",broadcastShop],["offices",themeShop],["moments",momentsShop],["milestones",achievements]] as const;
   const previewTitle=historySection("Live preview","Results skins");studio.after(previewTitle);const catalog=[["results","Results skins","RESULTS_SKIN"],["posters","Animated PPV posters","EVENT_POSTER"],["broadcast","TV broadcast packages","BROADCAST_PACKAGE"],["offices","Staff Office themes","STAFF_OFFICE_THEME"],["moments","Special moments","SPECIAL_MOMENT"]] as const;
   const update=()=>{for(const [id,node] of sections)node.hidden=id!==family;for(const node of nav.querySelectorAll<HTMLButtonElement>("button"))node.setAttribute("aria-pressed",String(node.dataset.family===family));previewTitle.querySelector("small")!.textContent=catalog.find(x=>x[0]===family)?.[1]??"Milestone frames";};nav.replaceChildren();for(const [id,label,kind] of catalog){const entries=view!.catalogue.filter(x=>x.kind===kind);const tab=btn("",()=>{family=id;update();});tab.dataset.family=id;tab.setAttribute("aria-label",label);tab.append(el("strong","",label),el("small","",entries.filter(x=>view!.entitlements.includes(x.sku)).length+" / "+entries.length+" owned"));nav.append(tab);}if(view.activeBadge||view.entitlements.some(x=>x.startsWith("BADGE_"))){const tab=btn("Milestone frames",()=>{family="milestones";update();});tab.dataset.family="milestones";nav.append(tab);}update();
  }
 }
 void refresh();
}
