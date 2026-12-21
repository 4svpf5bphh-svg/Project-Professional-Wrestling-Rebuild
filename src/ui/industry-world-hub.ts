import type {CrowdSign} from "../domain/rival-night.js";
import {motionOpportunity,type MotionScope} from "./motion-announcements.js";
import {promoterTopicEligible,promoterWeek,PROMOTER_RESPONSE_WEEKS,type PromoterStatement,type PromoterTopic} from "../domain/promoter-dialogue.js";
import {pendingPromoterCard,promoterHotTagPost,promoterStatementAction,promoterStatementCard,type ConfirmPromoterStatement} from "./promoter-statement.js";
import {pulseSearchField} from "./pulse-search-field.js";
import {readRingsideProgress} from "./ringside-progress.js";
import {worldWorkspaceTabs} from "./world-workspace-tabs.js";
import type {readRivalryLedger} from "../db/rivalry-ledger.js";
import {rivalryLedgerPanel} from "./rivalry-ledger.js";
import {legacyArtwork} from "./legacy-artwork.js";
import {audienceTasteLabel} from "../domain/audience-reaction.js";
import {clearLegendRevealPortal} from "./legend-reveal-portal.js";
import type {PromoterRelationsPort} from "./promoter-relations.js";
import {activateWorkspaceRoot} from "./workspace-root.js";
import {historyBar,historyHero,historyTabs} from "./history-v22.js";
import {createChoiceDialog} from "./choice-dialog.js";
import {rivalryLedgerHash} from "../web/host-navigation.js";
import {formatTvRating} from "../domain/commercial-offers.js";
import {cinematicOffer,type CinematicScope} from "./cinematic-player.js";
import {arenaPulseArt} from "./arena-pulse-media.js";
import type {readIndustryWorldHub,readIndustryFeaturedTalent} from "../db/industry-world-hub.js";
import type {PublicCompletedShow} from "../db/public-completed-show.js";
import type {readPromotionRecordBook} from "../db/promotion-record-book.js";
import type {NewsEdition,NewsRequest,readIndustryWorldNews} from "../db/industry-news.js";
import type {readWorldTalentRankings,searchPublicWorldCareers} from "../db/world-records.js";
import type {readWorldHeritage,WorldMomentCursor} from "../db/world-honours.js";
import {createWrestlerPortrait} from "./wrestler-portrait.js";
import {certifiedCareerMoment} from "../domain/certified-career-moments.js";
import {HOT_TAG_NAME,HOT_TAG_TAGLINE,projectHotTagBroadcasterPost,dirtSheetByline} from "../domain/hot-tag-news.js";
import {hotTagReactionKey} from "../domain/hot-tag-news.js";
import {weeklyHotTagThread,weeklyEditorialAnchors,weeklyStoryPriority,weeklyHeadlinePriority,weeklyDisplayHeadline,weeklyDisplaySummary} from "../domain/weekly-world-editorial.js";
import {openPromoterDossier} from "./promoter-dossier.js";
import {backToTop} from "./back-to-top.js";
import {hotTagDisplayHandle,projectHotTagNewsWrestlerPost} from "../domain/hot-tag-wrestler-voice.js";
import {drawLegendsVault,type LegendsVaultView,type LegendsVaultPreferences} from "./legends-vault.js";
import {createWrestlerCard} from "./wrestler-card.js";
import {promotionBrand} from "./broadcast-identity.js";
import {createPromotionLogo,fictionalPromotionLogoSources} from "./promotion-logo.js";
export type IndustryHubView=Awaited<ReturnType<typeof readIndustryWorldHub>>;
export type IndustryFeaturedView=Awaited<ReturnType<typeof readIndustryFeaturedTalent>>;
export type IndustryNewsView=Awaited<ReturnType<typeof readIndustryWorldNews>>;
export type WorldRankingsView=Awaited<ReturnType<typeof readWorldTalentRankings>>;
export type WorldCareersView=Awaited<ReturnType<typeof searchPublicWorldCareers>>;
export type WorldHeritageView=Awaited<ReturnType<typeof readWorldHeritage>>;
export type PromotionRecordView=Awaited<ReturnType<typeof readPromotionRecordBook>>;
export type IndustryPromotion=IndustryHubView["promotions"][number];
export type IndustryOrder="REACH"|"FORM"|"NAME";
/** Public data already fetched with Industry; no search RPC or new DB work. */
export function visibleIndustryPromotions<T extends {
 name:string;tier:string;mediaReach:number|null;
 recentAverageCrowd:number|null;rank:number
}>(companies:readonly T[],search:string,tier:string,order:IndustryOrder):T[]{
 const phrase=search.trim().toLocaleLowerCase("en-GB");
 return companies.filter(c=>
  (tier==="ALL"||c.tier===tier||(tier==="REGIONAL"&&["RISING","INDEPENDENT","LOCAL"].includes(c.tier))||(tier==="NATIONAL_GROUP"&&["GLOBAL","NATIONAL"].includes(c.tier)))&&(!phrase||
   c.name.toLocaleLowerCase("en-GB").includes(phrase)||
   c.tier.toLocaleLowerCase("en-GB").includes(phrase)))
  .sort((a,b)=>order==="NAME"?a.name.localeCompare(b.name):
   order==="FORM"?(b.recentAverageCrowd??-1)-(a.recentAverageCrowd??-1)||
    a.rank-b.rank:a.rank-b.rank);
}
export interface IndustryHubPort{
 cinematicScope?:CinematicScope;
 motionScope?:MotionScope;
 promoterRelations?:PromoterRelationsPort;
 load():Promise<IndustryHubView>;
 news?(request:NewsRequest):Promise<IndustryNewsView>;
 confirmPromoterStatement?:ConfirmPromoterStatement;
 heritage?():Promise<WorldHeritageView>;
 legends?():Promise<LegendsVaultView>;
 legendSeen?(id:string):Promise<unknown>;
 collectLegend?(id:string):Promise<unknown>;
 olderMoments?(cursor:WorldMomentCursor,classicOnly?:boolean):Promise<{
  moments:WorldHeritageView["moments"];momentCursor:WorldMomentCursor|null}>;
 rankings?():Promise<WorldRankingsView>;
 rivalry?(rivalId:string,year:number):ReturnType<typeof readRivalryLedger>;
 careers?(search:string):Promise<WorldCareersView>;
 featured?(targetPromotionId:string):Promise<IndustryFeaturedView>;
 records?():Promise<PromotionRecordView>;
 openWrestler?(personId:string):void;
 openProgrammes?(personId:string):void;
 openOwnResults?(showId:string):void;
 raiseSign?:(showId:string,sign:CrowdSign)=>Promise<unknown>;
 publicResults?(targetPromotionId:string,showId:string):Promise<PublicCompletedShow>;
 openBusiness?():void;openPlanner?():void;openMarket?():void;back?():void;
}
const el=(tag:string,cls="",content="")=>{
 const x=document.createElement(tag);x.className=cls;x.textContent=content;return x;
};
const btn=(label:string,fn:()=>void)=>{
 const x=el("button","ppw-industry-button",label) as HTMLButtonElement;
 x.type="button";x.onclick=fn;return x;
};
function editorialThumbnail(story:IndustryNewsView["stories"][number],desk:"HOT"|"OFFICIAL"|"DIRT"){
 if(desk==="HOT")return legacyArtwork("news-hot-tag","HOT TAG illustration",true);
 if(desk==="DIRT")return legacyArtwork("news-dirt-sheets","Dirt Sheets illustration",true);
 const id=story.id;
 const category=story.sourceKind==="TITLE"?"title-news":
  id.startsWith("press:")?"press-room":
  id.startsWith("signing:")?"signing":
  id.startsWith("injury:")?"injury-update":
  id.startsWith("return:")?"return":
  id.startsWith("departure:")?"departure":
  id.startsWith("programme:official:")||id.startsWith("angle:")?"programme-update":
  id.startsWith("broadcast:clash:")?"ratings-war":
  id.startsWith("industry:")||id.startsWith("broadcast:network:")?"industry-news":"wire";
 const alt=category==="wire"?"PPW Wire":category.replaceAll("-"," ");
 return legacyArtwork("news-"+category,alt+" illustration",true);
}
function industryEraPanel(eras:IndustryHubView["era"]){
 const week=(index:number)=>"Year "+(Math.floor(index/52)+1)+" · Week "+(index%52+1);
 const pane=el("section","ppw-industry-era");
 const copy=el("div","ppw-industry-era-copy");
 copy.append(el("span","ppw-industry-kicker","Industry era"),
  el("h2","",eras.current.name),
  el("p","","Through "+week(eras.current.end)+" · "+
   (eras.current.climate>0?"Expanding event demand":"Tighter event demand")),
  el("p","ppw-industry-muted","Current audiences lean toward "+audienceTasteLabel[eras.current.trend]+"."));
 pane.append(legacyArtwork("era-"+eras.current.trend.toLowerCase()),copy);
 if(eras.next)copy.append(el("p","","Next era · "+eras.next.name+" · "+week(eras.next.start)));
 if(eras.history.length){
  const archived=el("details","ppw-industry-era-history");
  archived.append(el("summary","","Recorded eras"));
  for(const past of eras.history)
   archived.append(el("p","ppw-industry-muted",past.name+" · "+week(past.start)+" to "+week(past.end)));
  pane.append(archived);
 }
  return pane;
}

/** Actual certified publications, never real-world calendar days or
 * uncompleted future booking weeks. Reuse the existing DOM and HOT TAG
 * threads without additional queries, cards or content generation.
 */
function newsEditionPeriod(news:IndustryNewsView|null,view:IndustryHubView):NewsEdition{
 const edition=news?.selectedEdition??news?.latestEdition;
 if(edition)return edition;
 return [...(news?.stories??[]),...(news?.awards??[]),...(news?.voices??[])].reduce<NewsEdition|null>(
  (last,item)=>!last||item.year>last.year||item.year===last.year&&item.week>last.week?
   {year:item.year,week:item.week}:last,null)??{year:view.year,week:view.week};
}
function arrangeNewsEditions(
 section:HTMLElement,news:IndustryNewsView|null,
 view:IndustryHubView,official:boolean,controls:HTMLElement,
){
 if(!news)return;
 const issue=newsEditionPeriod(news,view);
 const key=(year:number,week:number)=>year*52+week;
 const now=key(issue.year,issue.week);
 const datedNodes=new Map<number,HTMLElement[]>();
 let emptyMessage:HTMLElement|null=null;
 const add=(n:HTMLElement)=>{
  const year=Number(n.dataset.newsYear),week=Number(n.dataset.newsWeek);
  if(!Number.isSafeInteger(year)||year<1||
    !Number.isSafeInteger(week)||week<1||week>52)return;
  const k=key(year,week),items=datedNodes.get(k)??[];
  items.push(n);datedNodes.set(k,items);
 };
 // The original newsroom explicitly identifies saved owner-verified
 // post-show remarks. Keep that heading after dividing stories by week.
 const appendIssue=(target:HTMLElement,items:readonly HTMLElement[])=>{
  let dispatchLabelled=false;
  if(official){
   const topBlocks=items.filter(item=>
    item.classList.contains("ppw-news-features")||item.classList.contains("ppw-news-unopened"));
   const articles=items.filter(item=>
    item.classList.contains("ppw-news-story")&&
    !item.classList.contains("ppw-news-voice")&&
    !item.classList.contains("ppw-news-unopened"));
   const voices=items.filter(item=>item.classList.contains("ppw-news-voice"));
   const digests=items.filter(item=>item.classList.contains("ppw-news-digest"));
   const other=items.filter(item=>
    !topBlocks.includes(item)&&!articles.includes(item)&&!voices.includes(item)&&!digests.includes(item));
   articles.sort((a,b)=>
    (Number(b.dataset.newsPriority??0)-Number(a.dataset.newsPriority??0))||
    (a.dataset.newsKey??"").localeCompare(b.dataset.newsKey??""));
   const topArticle=articles[0];
   if(topArticle){
    let archiveLink:HTMLElement|null=null;
    for(const article of articles){
     const existing=article.querySelector<HTMLElement>(":scope > .ppw-v22-news-archive");
     if(existing&&article!==topArticle)archiveLink=existing;
     article.classList.toggle("ppw-news-lead",article===topArticle);
    }
    if(archiveLink)topArticle.append(archiveLink);
   }
   for(const item of [...topBlocks,...articles,...other])target.append(item);
   for(const item of voices){
    if(!dispatchLabelled){
     target.append(el("span","ppw-news-voices-heading",
      "THE PROMOTION / POST-SHOW DISPATCHES"));
     dispatchLabelled=true;
    }
    target.append(item);
   }
   for(const item of digests)target.append(item);
   return;
  }
  const lead=items.find(item=>item.classList.contains("ppw-news-lead"));
  if(lead)target.append(lead);
  for(const item of items){
   if(item===lead)continue;
   if(item.classList.contains("ppw-news-voice")&&!dispatchLabelled){
    target.append(el("span","ppw-news-voices-heading",
     "THE PROMOTION / POST-SHOW DISPATCHES"));
    dispatchLabelled=true;
   }
   target.append(item);
  }
 };
 for(const n of [...section.children]){
  if(!(n instanceof HTMLElement))continue;
  if(n.classList.contains("ppw-news-voices")){
   for(const article of [...n.querySelectorAll<HTMLElement>(":scope > .ppw-news-voice")])
    add(article);
   n.remove();
  }else if(n.dataset.newsYear&&n.dataset.newsWeek){
   add(n);n.remove();
  }else if(n.classList.contains("ppw-industry-empty")){
   emptyMessage=n;n.remove();
  }
 }
 const current=el("div","ppw-news-edition-current");
 const banner=el("header","ppw-news-edition-banner");
 const latestSelected=!news.latestEdition||issue.year===news.latestEdition.year&&issue.week===news.latestEdition.week;
 banner.append(el("strong","ppw-news-edition-label",latestSelected?"THIS WEEK":"FROM THE ARCHIVE"),
  el("span","ppw-news-edition-clock","YEAR "+issue.year+" · WEEK "+issue.week),
  el("span","ppw-news-edition-context",(latestSelected?"Latest published":"Archive")+" · Y"+issue.year+" W"+issue.week),
  controls);
 section.append(banner,current);
 const currentItems=datedNodes.get(now)??[];
 appendIssue(current,currentItems);
 if(!currentItems.length)current.append(emptyMessage??el("p","ppw-industry-empty",official?
  "No confirmed stories filed in this edition.":"No fresh dirt-sheet stories in this edition."));

}
export function mountIndustryWorldHub(root:HTMLElement,port:IndustryHubPort,initialLegends?:LegendsVaultView){
 let route=typeof window==="undefined"?"":window.location.hash;
 const routeView=(hash:string):"STANDINGS"|"BROADCASTS"|"OFFICIAL"|"DIRT"|"HOT"|"RECORDS"|"HERITAGE"|"LEGENDS"=>
    hash==="#/industry/legends"||hash==="#/legends"?"LEGENDS":
    hash==="#/broadcasts"?"BROADCASTS":
    hash==="#/records"||hash===rivalryLedgerHash?"RECORDS":
    ["#/hall-of-fame","#/annual-awards","#/world-moments"].includes(hash)?"HERITAGE":
    hash==="#/news/dirt"?"DIRT":hash==="#/news"||hash==="#/news/hot"?"OFFICIAL":"STANDINGS";
 let view:IndustryHubView|null=null,loading=false,error="",
  active=routeView(route),search="",tier="ALL",sort:IndustryOrder="REACH";
 let watched:PublicCompletedShow|null=null,watching=false,watchError="";
 let selectedHumanRival:string|undefined;
 let publicResultsRenderer:typeof import("./show-results.js").renderPublicResults|undefined;
 const ownUnopened=(promotionId:string,showId:string)=>promotionId===view?.ownPromotionId&&
  Boolean(showId)&&!readRingsideProgress(port.cinematicScope,showId).full;
 async function readRivalResult(targetPromotionId:string,showId:string){
  if(!port.publicResults||watching)return;
  watching=true;watchError="";watched=null;render();
  try{
   const [result,{renderPublicResults}]=await Promise.all([
    port.publicResults(targetPromotionId,showId),import("./show-results.js")
   ]);
   watched=result;publicResultsRenderer=renderPublicResults;
  }catch(e){watchError=e instanceof Error?e.message:"Completed results unavailable";}
  finally{watching=false;render();}
 }
 function programmeResultButton(story: {promotionId:string;showId:string},compact=false) {
  if(!story.showId)return null;
  const open=story.promotionId===view?.ownPromotionId?
   (port.openOwnResults?()=>port.openOwnResults?.(story.showId):null):
   (port.publicResults?()=>void readRivalResult(story.promotionId,story.showId):null);
  if(!open)return null;
  if(!compact)return btn("Read Results",open);
  const link=el("a","ppw-news-results-link","Read results") as HTMLAnchorElement;
  link.href=story.promotionId===view?.ownPromotionId?"#/results":"#/broadcasts";
  link.onclick=event=>{event.preventDefault();open();};
  return link;
 }
 function renderPublicShow(){
  const back=()=>{
   watched=null;watchError="";watching=false;render();
  };
  if(watched&&publicResultsRenderer){
   const destination=active==="BROADCASTS"?"Broadcasts":active==="OFFICIAL"||active==="DIRT"||active==="HOT"?"News":"Promotions";
   publicResultsRenderer(root,watched,back,"← Back to "+destination,{scope:port.cinematicScope,raiseSign:port.raiseSign});return;
  }
  activateWorkspaceRoot(root,"ppw-industry");
  const section=el("section","ppw-public-results");
  section.append(btn("← Back",back));
  if(watching)section.append(el("p","ppw-industry-muted","Opening completed results…"));
  if(watchError)section.append(el("p","ppw-alert ppw-error",watchError));
  root.replaceChildren(section);
 }
 let records:PromotionRecordView|null=null,recordsBusy=false,recordsError="";
 let recordsTab:"MY"|"WORLD"|"SEARCH"="MY",division:"MEN"|"WOMEN"="MEN";
 const recordScope=()=>route===rivalryLedgerHash&&port.rivalry?"RIVALRY":recordsTab;
 let archiveFocus:string|undefined;
 let recordOrder:"WINS"|"MATCHES"|"RATING"="WINS";
 let rankings:WorldRankingsView|null=null,rankingBusy=false,rankingError="";
 let careerSearch="",careerResults:WorldCareersView|null=null,
  careerBusy=false,careerError="";
 async function loadRankings(){
  if(!port.rankings||rankingBusy||rankings)return;
  rankingBusy=true;rankingError="";render();
  try{rankings=await port.rankings();}
  catch(e){rankingError=e instanceof Error?e.message:"Rankings unavailable";}
  finally{rankingBusy=false;render();}
 }
 async function findCareers(){
  if(!port.careers||careerBusy)return;
  if(careerSearch.trim().length<2){
   careerError="Enter at least two letters";render();return;
  }
  careerBusy=true;careerError="";render();
  try{careerResults=await port.careers(careerSearch.trim());}
  catch(e){careerError=e instanceof Error?e.message:"Career search unavailable";}
  finally{careerBusy=false;render();}
 }
 let news:IndustryNewsView|null=null,newsBusy=false,newsError="";
 let newsPeriod:NewsEdition|undefined,newsPage=1,newsRequest=0,loadedNewsKey="",focusEdition=false;
 const currentEditions=new Map<string,IndustryNewsView>();
 const newsDesk=()=>active==="DIRT"?"DIRT" as const:"OFFICIAL" as const;
 const newsKey=()=>[newsDesk(),newsPeriod?.year,newsPeriod?.week,newsPage].join("/");
 const tierName=(tier:string|null|undefined)=>tier?tier.charAt(0)+tier.slice(1).toLowerCase():"";
 function announcePublishedLead(launch:ReturnType<typeof motionOpportunity>){
  if(!launch||!news?.latestEdition||!view||active!=="OFFICIAL"||newsPeriod||newsPage!==1)return;
  const issue=newsEditionPeriod(news,view);
  if(issue.year!==news.latestEdition.year||issue.week!==news.latestEdition.week)return;
  const current=root.querySelector<HTMLElement>(".ppw-news-official .ppw-news-edition-current");
  const article=current?.querySelector<HTMLElement>(".ppw-news-lead");
  const lead=article&&news.stories.find(story=>"story:"+story.id===article.dataset.newsKey&&
   story.desk==="OFFICIAL"&&story.certainty==="CONFIRMED"&&story.year===issue.year&&story.week===issue.week);
  const wire=()=>{
   const art=document.createElement("img");art.src="/branding/arena-pulse/wire.webp";art.alt="PPW Wire";return art;
  };
  if(article&&lead&&(lead.id.startsWith("title:")||lead.id.startsWith("event:")&&lead.sourceKind==="EVENT")){
   launch.show(article,{id:"wire:"+issue.year+":"+issue.week+":"+lead.id,kind:"news",label:"Breaking news",
    title:weeklyDisplayHeadline(lead),description:weeklyDisplaySummary(lead),artwork:wire});
   return;
  }
  const scale=["LOCAL","INDEPENDENT","RISING","NATIONAL","GLOBAL"];
  const milestone=(news.headlines??view.headlines).find(story=>story.kind==="PROMOTION_TIER_CHANGED"&&
   story.promotionId===view!.ownPromotionId&&story.year===issue.year&&story.week===issue.week&&
   story.fromTier&&story.toTier&&scale.indexOf(story.fromTier)>=0&&scale.indexOf(story.toTier)>scale.indexOf(story.fromTier));
  if(!milestone)return;
  const target=Array.from(current?.querySelectorAll<HTMLElement>("[data-news-key]")??[])
   .find(card=>card.dataset.newsKey==="headline:"+milestone.kind+":"+milestone.id);
  if(target)launch.show(target,{id:"milestone:"+milestone.id,kind:"milestone",label:"Promotion milestone",
   title:milestone.promotionName??"Your promotion",description:"Promoted to "+tierName(milestone.toTier)+" stature.",
   facts:[{label:"Stature",value:tierName(milestone.fromTier)+" → "+tierName(milestone.toTier)}],artwork:wire});
 }
 async function loadNews(){
  const key=newsKey();
  if(!port.news||key===loadedNewsKey){focusEdition=false;return;}
  const launch=active==="OFFICIAL"&&!newsPeriod&&newsPage===1&&!focusEdition?
   motionOpportunity(port.motionScope):undefined;
  const request=++newsRequest;
  loadedNewsKey=key;newsError="";
  const cached=currentEditions.get(key);
  if(cached){
   newsBusy=false;news=cached;render();
   announcePublishedLead(launch);launch?.finish();
   return;
  }
  newsBusy=true;news=null;render();
  try{
   const result=await port.news({desk:newsDesk(),edition:newsPeriod,page:newsPage});
   if(request===newsRequest){news=result;currentEditions.set(key,result);}
  }catch(e){
   if(request!==newsRequest)return;
   loadedNewsKey="";
   newsError=e instanceof Error?e.message:"World News could not load";
  }finally{
   if(request===newsRequest){
    newsBusy=false;render();
    announcePublishedLead(launch);
    if(focusEdition){focusEdition=false;root.querySelector<HTMLElement>('[data-news-focus="editions"]')?.focus({preventScroll:true});}
   }
   launch?.finish();
  }
 }
 function selectEdition(period?:NewsEdition){
  focusEdition=true;newsPeriod=period;newsPage=1;currentEditions.clear();void loadNews();
 }
 function newsEditionControls(current:NewsEdition,latest:NewsEdition){
  const picker=document.createElement("details");
  picker.className="ppw-news-edition-picker";
  const trigger=el("summary","ppw-v22-edition-button","Week "+current.week+" ▾");
  trigger.setAttribute("aria-label","Browse published editions");trigger.dataset.newsFocus="editions";
  const form=document.createElement("form");
  const year=document.createElement("input");
  year.type="number";year.min="1";year.max=String(latest.year);year.required=true;year.value=String(current.year);year.setAttribute("aria-label","Year");
  const yearLabel=el("label","","Year");yearLabel.append(year);
  const week=document.createElement("select");week.setAttribute("aria-label","Week");
  const weekLabel=el("label","","Week");weekLabel.append(week);
  const setWeeks=()=>{
   const max=Number(year.value)===latest.year?latest.week:52;
   const wanted=Math.min(Number(week.value)||current.week,max);
   week.replaceChildren(...Array.from({length:max},(_,i)=>new Option(String(i+1),String(i+1))));
   week.value=String(wanted);
  };
  year.onchange=setWeeks;setWeeks();
  const open=el("button","ppw-industry-button","Open edition");
  form.append(yearLabel,weekLabel,open,btn("Latest edition",()=>selectEdition()));
  form.onsubmit=event=>{
   event.preventDefault();
   selectEdition({year:Number(year.value),week:Number(week.value)});
  };
  picker.append(trigger,form);
  return picker;
 }
 let heritage:WorldHeritageView|null=null,heritageBusy=false,heritageError="";
 let heritageTab:"AWARDS"|"HALL"|"MOMENTS"=
  route==="#/hall-of-fame"?"HALL":route==="#/world-moments"?"MOMENTS":"AWARDS";
 let olderMoments:WorldHeritageView["moments"]=[],olderBusy=false,olderError="";
 const heritageYears:Partial<Record<"AWARDS"|"HALL"|"MOMENTS",number>>={};
 let momentFilter="ALL";
 let moreMoments:WorldMomentCursor|null=null;
 let classicMoments:WorldHeritageView["moments"]=[],classicCursor:WorldMomentCursor|null=null;
 let classicLoaded=false,classicBusy=false,classicError="";
 async function loadClassics(year:number){
  if(!port.olderMoments||classicBusy||classicLoaded&&!classicCursor)return;
  classicBusy=true;classicError="";render();
  try{
   const page=await port.olderMoments(classicCursor??{year:year+1,week:1,key:" "},true);
   classicMoments.push(...page.moments);classicCursor=page.momentCursor;classicLoaded=true;
  }catch(error){classicError=error instanceof Error?error.message:"The vault could not open.";}
  finally{classicBusy=false;render();}
 }
 async function loadOlderMoments(){
  if(!port.olderMoments||!moreMoments||olderBusy)return;
  olderBusy=true;olderError="";render();
  try{
   const page=await port.olderMoments(moreMoments);
   olderMoments.push(...page.moments);
   moreMoments=page.momentCursor;
  }catch(e){olderError=e instanceof Error?e.message:"Older World Moments unavailable";}
  finally{olderBusy=false;render();}
 }
 async function loadHeritage(){
  if(!port.heritage||heritageBusy||heritage)return;
  heritageBusy=true;heritageError="";render();
  try{
   heritage=await port.heritage();
   olderMoments=[];moreMoments=heritage.momentCursor;
  }
  catch(e){heritageError=e instanceof Error?e.message:"World history unavailable";}
  finally{heritageBusy=false;render();}
 }
 const vaultPreferences:LegendsVaultPreferences={filter:"ALL",query:"",page:0};
 let legends:LegendsVaultView|null=initialLegends??null,legendsBusy=false,legendsError="";
 let revealingLegend:string|null=null,inspectingCard:string|null=null,legendNotice="";
 let revealBusy=false,revealReturnScroll=0;
 const rarity:Record<string,number>={IMMORTAL:4,ICON:3,LEGEND:2,CULT:1};
 const nextLegend=(v:LegendsVaultView)=>v.entries
  .filter(e=>e.unlocked&&!e.revealSeen)
  .sort((a,b)=>(rarity[b.tier]??0)-(rarity[a.tier]??0)||
   (a.year??0)-(b.year??0)||(a.week??0)-(b.week??0)||
   a.id.localeCompare(b.id))[0]?.id??null;
 const retainScroll=()=>{
  const current=revealReturnScroll;
  render();
  if(typeof window!=="undefined")requestAnimationFrame(()=>window.scrollTo(0,current));
 };
 if(legends)revealingLegend=nextLegend(legends);
 async function loadLegends(){
  if(!port.legends||legendsBusy||legends)return;
  legendsBusy=true;legendsError="";render();
  try{
   legends=await port.legends();
   revealingLegend=nextLegend(legends);
  }catch(e){legendsError=e instanceof Error?e.message:"Legends Vault unavailable";}
  finally{legendsBusy=false;render();}
 }
 async function finishReveal(id:string,navigateMarket=false,dossierPersonId?:string){
  if(revealBusy)return;
  revealBusy=true;
  const alreadySeen=legends?.entries.find(e=>e.id===id)?.revealSeen===true;
  try{
   if(!alreadySeen&&port.legendSeen)await port.legendSeen(id);
   if(legends)legends={...legends,entries:legends.entries.map(e=>e.id===id?
    {...e,revealSeen:true}:e)};
   revealingLegend=legends?nextLegend(legends):null;
   legendNotice="";legendsError="";
  }catch(e){
   legendsError=e instanceof Error?e.message:"Could not save reveal acknowledgement";
   revealingLegend=id;
  }finally{
   revealBusy=false;
   if(!root.isConnected)return;
   if(revealingLegend)retainScroll();
   else if(dossierPersonId&&!legendsError){
    // Both dialogs portal to <body>. Remove the reveal first so the dossier
    // is the only active modal and closing it cannot expose a stale reveal.
    clearLegendRevealPortal();
    port.openWrestler?.(dossierPersonId);
   }
   else if(navigateMarket&&!legendsError)port.openMarket?.();
   else retainScroll();
  }
 }
 async function collectLegend(id:string){
  if(!port.collectLegend)return;
  legendsBusy=true;legendNotice="";legendsError="";render();
  try{
   await port.collectLegend(id);
   if(port.legends)legends=await port.legends();
   legendNotice="Card permanently added to your personal collection.";
  }catch(e){legendsError=e instanceof Error?e.message:"Card could not be collected";}
  finally{legendsBusy=false;render();}
 }
 let rivalryPanel:HTMLElement|undefined;
 const loadRecords=async()=>{
  if(!port.records||recordsBusy||records)return;
  recordsBusy=true;recordsError="";render();
  try{records=await port.records();}
  catch(e){recordsError=e instanceof Error?e.message:"Records could not load";}
  finally{recordsBusy=false;render();}
 };
 const featuredCache=new Map<string,IndustryFeaturedView>();
 const featuredBusy=new Set<string>();
 async function showFeatured(promotionId:string,container:HTMLElement){
  if(!port.featured)return;
  container.replaceChildren();
  const available=featuredCache.get(promotionId);
  if(available){
   container.append(el("h3","","Featured wrestlers"));
   if(!available.people.length)container.append(el("p","ppw-industry-muted",
    "No signed wrestlers are currently listed for this promotion."));
   for(const person of available.people){
    container.append(createWrestlerCard({
     personId:person.personId,name:person.name,promotion:available.promotionName,
     ringName:person.name,
     division:person.division,gimmickId:person.gimmickId,
     primaryStyle:person.primaryStyle,alignment:person.alignment,
     popularity:person.popularity,recognition:person.recognition,
     momentum:person.momentum,inRingQuality:person.inRingQuality,
     matchCraft:person.matchCraft,presentation:person.presentation
    },{context:"MARKET",compact:true,label:"VIEW WRESTLER DOSSIER",
     ...(port.openWrestler?{onSelect:()=>port.openWrestler?.(person.personId)}:{})}));
   }
   if(available.moreThanEight)container.append(el("p","ppw-industry-muted",
    "Showing the promotion's eight most prominent active wrestlers."));
   return;
  }
  if(featuredBusy.has(promotionId)){
   container.append(el("p","ppw-industry-muted","Checking the roster…"));return;
  }
  featuredBusy.add(promotionId);
  container.append(el("p","ppw-industry-muted","Checking the roster…"));
  try{
   featuredCache.set(promotionId,await port.featured(promotionId));
   if(container.isConnected)void showFeatured(promotionId,container);
  }catch(e){
   if(container.isConnected){
    container.replaceChildren(el("p","ppw-industry-muted",
     e instanceof Error?e.message:"Unable to read this roster"),
     btn("Try again",()=>void showFeatured(promotionId,container)));
   }
  }finally{featuredBusy.delete(promotionId);}
 }
 async function load(){
  if(loading)return;
  loading=true;render();
  try{
   const latest=await port.load();
   if(view&&(latest.year!==view.year||latest.week!==view.week)){
    rivalryPanel=undefined;
    loadedNewsKey="";currentEditions.clear();
    if(active==="OFFICIAL"||active==="DIRT"||active==="HOT")void loadNews();
    classicMoments=[];classicCursor=null;classicLoaded=false;
   }
   view=latest;error="";
  }
  catch(e){error=e instanceof Error?e.message:"Could not load Industry";}
  finally{loading=false;render();}
 }
 function recordPortrait(name:string,id:string){const box=el("span","hi-portrait",name.split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase());const image=createWrestlerPortrait(name,86,id);if(image){image.alt="";image.onerror=()=>image.remove();box.append(image);}return box;}
 function archiveChoice(label:string,current:string,options:readonly (readonly [string,string])[],select:(value:string)=>void){
  return createChoiceDialog(label,current,options.map(([value,label])=>({value,label})),value=>{
   archiveFocus=label;select(value);
  });
 }
 function render(){
  // A published edition can finish after a keyboard user has reached the
  // toolbar. Restore the replaced control without scrolling or re-reading.
  const focused=document.activeElement;
  const keepFocus=focused instanceof HTMLElement&&focused!==root&&root.contains(focused)&&
   root.classList.contains("ppw-news-layout")&&!watching&&!watched&&!watchError;
  const key=keepFocus?focused.dataset.newsFocus:undefined;
  const choiceLabel=focused instanceof HTMLElement&&root.contains(focused)?
   focused.closest<HTMLElement>("[data-choice-label]")?.dataset.choiceLabel:undefined;
  paint();
  if(archiveFocus||choiceLabel){
   const target=archiveFocus??choiceLabel;
   archiveFocus=undefined;
   if(root.classList.contains("ppw-v22-history"))Array.from(root.querySelectorAll<HTMLElement>("[data-choice-label]"))
    .find(field=>field.dataset.choiceLabel===target)?.querySelector<HTMLElement>(".ppw-choice-trigger")?.focus({preventScroll:true});
  }
  if(keepFocus&&!focused.isConnected&&document.activeElement===document.body&&
   root.classList.contains("ppw-news-layout")){
   const next=key?Array.from(root.querySelectorAll<HTMLElement>("[data-news-focus]"))
    .find(control=>control.dataset.newsFocus===key):undefined;
   (next??root).focus({preventScroll:true});
  }
 }
 function paint(){
  // Detached workspaces must never close a newer screen’s global modal.
  if(!root.isConnected)return;
  clearLegendRevealPortal();
  if(watching||watched||watchError){renderPublicShow();return;}
  activateWorkspaceRoot(root,"ppw-industry");root.replaceChildren();
  const newsLayout=active==="OFFICIAL"||active==="DIRT"||active==="HOT";
  root.classList.toggle("ppw-news-layout",newsLayout);
  const history=active==="RECORDS"||active==="HERITAGE";root.classList.toggle("ppw-v22-history",history);root.classList.toggle("ppw-v22-legend-vault",active==="LEGENDS");
  const head=el("header",active==="BROADCASTS"?"ppw-v22-broadcast-head":"ppw-industry-head");
  head.dataset.worldView=active.toLowerCase();
  if(active==="HERITAGE")head.dataset.heritage=heritageTab.toLowerCase();
  if(port.back&&active!=="BROADCASTS"){
   const back=btn("← Back",()=>port.back?.());
   back.classList.add("ppw-industry-header-back");
   if(newsLayout)back.dataset.newsFocus="back";
   head.append(back);
  }
  const headings:Record<string,[string,string]>={
   STANDINGS:["THE WORLD / COMPANIES",route==="#/industry"?"Industry":"Promotions"],
   BROADCASTS:["THE WORLD / COMPLETED SHOWS","Recent Broadcasts"],
   RECORDS:["THE WORLD / THE ARCHIVE","Record Book"],
   LEGENDS:["THE WORLD / COLLECTIBLES","Legends Vault"],
   OFFICIAL:["THE PPW WIRE / THE RECORD","World News"],
   DIRT:["THE PPW WIRE / THE RUMOUR MILL","World News"],
    HOT:["PPW MEDIA / FAN REACTION","Hot Tag"],
   HERITAGE:["THE WORLD / THE LEGACY",
    heritageTab==="HALL"?"Hall of Fame":heritageTab==="MOMENTS"?"World Moments":"Annual Awards"]
  };
  const heading=headings[active]??headings.STANDINGS!;
  if(active==="BROADCASTS"){heading[0]="PPW / INDUSTRY";heading[1]="Broadcasts";}
  if(newsLayout)head.append(el("h1","ppw-visually-hidden",active==="OFFICIAL"?"PPW Wire":active==="DIRT"?"Dirt Sheets":"Hot Tag"));
  if(!newsLayout){head.append(el("span",active==="BROADCASTS"?"ppw-v22-broadcast-kicker":"ppw-industry-kicker",heading[0]),el("h1","",heading[1]));if(active!=="BROADCASTS")head.append(el("p","ppw-industry-muted",view?view.worldName+" · Year "+view.year+" · Week "+view.week:"The shared wrestling World."));}
  if(active==="BROADCASTS"&&view){const status=el("span","ppw-v22-world-week","W"+view.week);status.dataset.phase=String(view.phase??"").toLowerCase();head.append(status);}
  if(active==="STANDINGS"){const art=arenaPulseArt("world","ppw-pulse-world-art");art.alt="PPW World — PPW Media Desk";head.prepend(art);}

  const promoterDirectory=()=>view?{
   promotions:view.promotions.map(p=>({
    promotionId:p.promotionId,promotionName:p.name,ownerName:p.ownerName,
    managementMode:p.managementMode,humanControlled:p.humanControlled,isYours:p.isYours,tier:p.tier,rank:p.rank,
    mediaReach:p.mediaReach,homeMarket:p.homeMarket,publicIdentity:p.publicIdentity,
    recentAverageCrowd:p.recentAverageCrowd,recentShowCount:p.recentShowCount
   })),
   broadcasts:view.broadcasts,
   statements:news?.promoters,
   openResult:(promotionId:string,showId:string,isYours:boolean)=>{
    if(isYours)port.openOwnResults?.(showId);
    else void readRivalResult(promotionId,showId);
   }
  }:undefined;
  const relationsAction=(label:string,media=false)=>{
   const action=btn(label,()=>{void import("./promoter-relations.js").then(module=>
    module.openPromoterRelations(port.promoterRelations!,action,media?"MEDIA":undefined,promoterDirectory()));});
   action.dataset.newsFocus=media?"media-play":"promoter-relations";
   return action;
  };
  if(history){
   root.append(historyBar(()=>port.back?.(),view?.kpBalance,false),
    historyHero(active==="RECORDS"?"records":heritageTab==="HALL"?"hall":heritageTab==="MOMENTS"?"moments":"awards",true),
    historyTabs(active==="RECORDS"?"records":heritageTab==="HALL"?"hall-of-fame":heritageTab==="MOMENTS"?"world-moments":"annual-awards"));
  }
  else if(active==="LEGENDS"){root.append(historyBar(()=>port.back?.(),legends?.balance??view?.kpBalance,true));if(!legends)root.append(head);}else root.append(head);
  if(error)root.append(el("p","ppw-alert ppw-error",error));
  if(active==="LEGENDS"){
   const section=el("section","ppw-industry-list ppw-legends");
   if(legends){
    const content=el("div","ppw-legend-content");
    section.append(content);
    drawLegendsVault(content,legends,{
     showReveal:id=>{revealReturnScroll=window.scrollY;revealingLegend=id;inspectingCard=null;retainScroll();},
     showCard:id=>{revealReturnScroll=window.scrollY;inspectingCard=id;revealingLegend=null;retainScroll();},
     closeCard:()=>{inspectingCard=null;retainScroll();},
     closeReveal:id=>{void finishReveal(id);},
     collect:id=>{if(!legendsBusy)void collectLegend(id);},
     openWrestler:port.openWrestler,
     goToMarket:id=>{void finishReveal(id,true);},
     goToDossier:(id,personId)=>{void finishReveal(id,false,personId);}
    },revealingLegend,inspectingCard,port.cinematicScope,vaultPreferences);
   }
   if(legendsBusy)section.append(el("p","ppw-industry-muted","Reading the World Legends…"));
   if(legendsError)section.append(el("p","ppw-alert ppw-error",legendsError),
    btn("Retry",()=>{legends=null;void loadLegends();}));
   if(legendNotice)section.append(el("p","ppw-alert ppw-success",legendNotice));
   root.append(section);
   return;
  }
  if(newsLayout||active==="STANDINGS"||active==="BROADCASTS"){
   root.append(worldWorkspaceTabs(newsLayout?"news":active==="BROADCASTS"?"broadcasts":"industry",
    port.promoterRelations?relationsAction("Promoter Relations"):undefined));
  }
  if(!view){if(!loading)root.append(btn("Retry",()=>void load()));return;}
    if(newsLayout){
    const nav=el("nav","ppw-industry-nav ppw-v22-media-tabs");
   nav.setAttribute("aria-label","News desks");
   for(const [key,label] of [["OFFICIAL","Official News"],["DIRT","Dirt Sheets"]] as const){
    const b=btn(label,()=>{if(active===key)return;const hash=key==="DIRT"?"#/news/dirt":"#/news";if(location.hash!==hash)location.hash=hash;else{active=key;render();void loadNews();}});
    b.dataset.newsFocus=key;
    b.setAttribute("aria-current",active===key?"page":"false");
    nav.append(b);
   }
   root.append(nav);
  }
  if(active==="STANDINGS"){
   const overview=el("section","ppw-pulse-world-overview");
   overview.setAttribute("aria-label","Public World overview");
   for(const [label,value] of [["Promotions listed",view.promotions.length],["Recent broadcasts",view.broadcasts.length]] as const){
    const tile=el("div","ppw-pulse-world-metric");tile.append(el("small","",label),el("strong","",String(value)));overview.append(tile);
   }
   const intro=el("section","ppw-v22-world-intro");
    intro.append(el("span","ppw-industry-kicker","THE WRESTLING INDUSTRY"),el("p","ppw-industry-muted","Follow the companies, broadcasts and stories shaping your wrestling World."));
    intro.insertBefore(el("p","ppw-v22-world-clock",(view.phase==="OPEN"?"● World open":"World "+String(view.phase??"").toLowerCase())+" · Year "+view.year+", Week "+view.week),intro.children[1]??null);
    root.append(intro);
    const own=view.promotions.find(p=>p.isYours);
    if(own){
     const rivals=view.promotions.filter(p=>!p.isYours&&p.humanControlled);
     const rival=rivals.find(p=>p.promotionId===selectedHumanRival)??rivals[0]??
      (own.mediaReach===null?undefined:view.promotions.filter(p=>!p.isYours&&!p.humanControlled&&(p.managementMode??"AI")==="AI"&&p.mediaReach!==null)
       .sort((a,b)=>Math.abs(a.mediaReach!-own.mediaReach!)-Math.abs(b.mediaReach!-own.mediaReach!)||a.rank-b.rank)[0]);
     if(rival){
      const comparison=el("section","ppw-public-comparison");
      comparison.setAttribute("aria-label","Competitive landscape");
      comparison.append(el("small","ppw-industry-kicker","YOUR COMPETITIVE LANDSCAPE"),
       el("h2","",rival.humanControlled?"Human rivalry":"Closest in media reach"));
      const details=el("div");
      const broadcasts=view.broadcasts;
      const identity=(p:typeof own)=>{
       const side=el("div","ppw-public-company"),brand=promotionBrand(p.name);
       const image=fictionalPromotionLogoSources[brand.key]?createPromotionLogo(brand.key,90):null;
       const meta=el("div","ppw-public-company-meta");
       meta.append(el("small","",p.isYours?"Your promotion · Human":p.humanControlled?"Human manager":"AI promotion"),
        el("small","",p.homeMarket??"Base unpublished"));
       side.append(image??el("b","",brand.mark),el("strong","ppw-public-company-name",p.name),meta);
       return side;
      };
      const showComparison=(rival:typeof own)=>{
       details.replaceChildren();
       const matchup=el("div","ppw-public-pair");
       matchup.append(identity(own),el("em","","VS"),identity(rival));details.append(matchup);
       const ownFormVisible=!broadcasts.some(show=>ownUnopened(show.promotionId,show.showId));
       for(const [label,a,b] of [["Reach rank",own.rank,rival.rank],
        ["Media reach",own.mediaReach,rival.mediaReach],
        ["Crowd / 100",ownFormVisible?own.publishedForm?.crowd:null,rival.publishedForm?.crowd],
        ["Recent shows",own.publishedForm?.shows,rival.publishedForm?.shows]] as const){
        const line=el("div","ppw-public-line");
        line.append(el("strong","",String(a??"—")),el("span","",label),el("strong","",String(b??"—")));
        details.append(line);
       }
       const last=broadcasts.find(show=>show.promotionId===rival.promotionId&&show.publicResults);
       if(last){
        const audience=last.audienceFormat==="TV"&&last.householdRating!=null?
         "TV · "+formatTvRating(last.householdRating)+" rating":last.audienceFormat==="PPV"&&last.ppvBuys!=null?
          "PPV · "+last.ppvBuys.toLocaleString("en-GB")+" buys":last.offAir?"Live event · Off air":last.audienceFormat===null?"Audience figures unavailable":"Audience pending";
        const resultRow=el("div","ppw-public-rival-result");
        const showInfo=el("div","ppw-public-rival-show");
        showInfo.append(el("strong","ppw-public-rival-show-name",last.showName),
         el("small","ppw-industry-muted",audience));
        resultRow.append(showInfo);
        if(port.publicResults){
         const readButton=btn("Read rival results",()=>void readRivalResult(rival.promotionId,last.showId));
         readButton.classList.add("ppw-public-rival-action");
         resultRow.append(readButton);
        }
        details.append(resultRow);
       }
      };
      if(rivals.length>1)comparison.append(createChoiceDialog("Human rival",rival.promotionId,
       rivals.map(p=>({value:p.promotionId,label:p.name})),id=>{
        const selected=rivals.find(p=>p.promotionId===id);
        if(!selected)return;
        selectedHumanRival=id;
        showComparison(selected);
       },false,true));
      comparison.append(details);
      showComparison(rival);
      const link=el("a","","Compare territories ›") as HTMLAnchorElement;
      link.href="#/business-territories";
      comparison.append(el("small","ppw-public-comparison-note","12-week form · Only published results count."),link);
      root.append(comparison);
     }
    }
    if(view.era)root.append(industryEraPanel(view.era));
    const section=el("section","ppw-industry-list");
   const landscape=el("div","ppw-v22-world-section");landscape.append(el("h2","","Promotion landscape"),el("small","","Reach & 12-week form"));section.append(landscape);
   const filters=el("div","ppw-industry-filters");
   const queryLabel=el("label","ppw-industry-field","Search promotions");
   const query=document.createElement("input");query.type="search";
   query.value=search;query.placeholder="Find promotions";
   query.setAttribute("aria-label","Search promotions");
   queryLabel.append(pulseSearchField(query));
   const dropdown=(label:string,values:readonly string[],current:string)=>{
    const field=el("label","ppw-industry-field ppw-industry-sort-field");
    field.append(el("span","",label));
    const select=document.createElement("select");
    select.className="ppw-pulse-select";
    select.setAttribute("aria-label",label);
    for(const value of values){
     const option=document.createElement("option");option.value=value;
     option.textContent=value==="ALL"?"Every tier":
      value==="REACH"?"Reach":
      value==="FORM"?"Form":
      value==="NAME"?"Name":value[0]+value.slice(1).toLowerCase();
     select.append(option);
    }
    select.value=current;field.append(select);filters.append(field);return select;
   };
   filters.append(queryLabel);
   const sortSelect=dropdown("Sort by",["REACH","FORM","NAME"],sort);
   const chips=el("div","ppw-v22-tier-chips");chips.setAttribute("role","group");chips.setAttribute("aria-label","Promotion tier");
   const tierButtons:HTMLButtonElement[]=[];
   for(const [key,label] of [["ALL","All"],["NATIONAL_GROUP","National"],["REGIONAL","Regional"]]){
    const chip=btn(label,()=>{tier=key;for(const b of tierButtons)b.setAttribute("aria-pressed",String(b.dataset.tier===tier));drawCompanies();});
    chip.dataset.tier=key;chip.setAttribute("aria-pressed",String(tier===key));tierButtons.push(chip);chips.append(chip);
   }filters.append(chips);
   const exact=el("details","ppw-v22-exact-tiers") as HTMLDetailsElement;const summary=el("summary","","Individual tiers");exact.append(summary);
   const options=el("div","ppw-v22-exact-tier-options");options.setAttribute("role","group");options.setAttribute("aria-label","Individual promotion tiers");
   const exactButtons:HTMLButtonElement[]=[];
   const syncTiers=()=>{for(const b of [...tierButtons,...exactButtons])b.setAttribute("aria-pressed",String(b.dataset.tier===tier));summary.textContent=exactButtons.some(b=>b.dataset.tier===tier)?"Tier: "+tier[0]+tier.slice(1).toLowerCase():"Individual tiers";};
   for(const key of ["GLOBAL","NATIONAL","RISING","INDEPENDENT","LOCAL"]){const b=btn(key[0]+key.slice(1).toLowerCase(),()=>{tier=key;syncTiers();exact.open=false;drawCompanies();summary.focus();});b.dataset.tier=key;exactButtons.push(b);options.append(b);}exact.append(options);filters.append(exact);syncTiers();
   for(const b of tierButtons)b.onclick=()=>{tier=b.dataset.tier!;syncTiers();drawCompanies();};
   section.append(filters);
   const count=el("p","ppw-industry-result-count ppw-v22-visually-hidden");
   count.setAttribute("aria-live","polite");
   const list=el("div","ppw-industry-companies");
   section.append(count,list);
   const drawCompanies=()=>{
    list.replaceChildren();
    const visible=visibleIndustryPromotions(view!.promotions,search,tier,sort);
    count.textContent=visible.length+" of "+view!.promotions.length+
     " promotions · public records only";
    for(const p of visible){
     const card=document.createElement("details");card.className="ppw-industry-company";
     if(p.isYours)card.classList.add("ppw-industry-own");
      card.dataset.promotionTier=p.tier.toLowerCase();
     const summary=document.createElement("summary");summary.className="ppw-industry-company-summary";
     const brand=promotionBrand(p.name);
     const crest=el("span","ppw-industry-company-crest",brand.mark);
     crest.setAttribute("aria-hidden","true");
     if(brand.mark.length>4)crest.dataset.longMark="true";
     if(fictionalPromotionLogoSources[brand.key]){
      const logo=createPromotionLogo(brand.key,90);
      if(logo){logo.loading="eager";
       logo.onload=()=>{crest.replaceChildren(logo);crest.classList.add("ppw-industry-company-crest-img");};
       crest.append(logo);
      }
     }
     const identity=el("span","ppw-industry-company-identity");
     identity.append(el("span","ppw-industry-company-name",p.name));
     const state=el("span","ppw-industry-company-subtitle",
      p.tier.toLowerCase()+(p.isYours?" · Your promotion":""));
     identity.append(state);
     const position=el("span","ppw-industry-company-standing",String(p.rank));
     position.append(el("small","","MEDIA RANK"));
     position.classList.add("ppw-v22-promotion-rank");
      const quick=el("span","ppw-v22-promotion-quick");
      for(const [label,value] of [["Reach",p.mediaReach===null?"—":Math.round(p.mediaReach).toLocaleString("en-GB")],["Form",p.recentAverageCrowd===null?"—":String(Math.round(p.recentAverageCrowd))]]){
       const metric=el("span","");metric.append(el("b","",value),el("small","",label));quick.append(metric);
      }
      summary.append(position,crest,identity,quick);
     card.append(summary);
     const detail=el("div","ppw-industry-company-body");
     const stats=el("div","ppw-industry-company-metrics");
     for(const [label,note] of [
      ["MEDIA REACH",p.mediaReach===null?"Not published":Math.round(p.mediaReach).toLocaleString("en-GB")],
      ["RECENT SHOWS",String(p.recentShowCount)],
      ["CROWD FORM",p.recentAverageCrowd===null?"Awaiting results":Math.round(p.recentAverageCrowd)+"/100"]
     ] as const){
      const metric=el("div","ppw-industry-company-metric");
      metric.append(el("small","",label),el("strong","",note));stats.append(metric);
     }
     detail.append(stats);
     detail.append(el("p","ppw-industry-muted","Promoter: "+p.ownerName));
     if(p.publicIdentity)detail.append(el("p","ppw-industry-muted",
      "Creative approach: "+p.publicIdentity+
      "."));
     if(!p.isYours){
      const dossierBtn=btn("Promoter dossier",()=>{
       openPromoterDossier({
        promotion:{
         promotionId:p.promotionId,promotionName:p.name,ownerName:p.ownerName,
         managementMode:p.managementMode,humanControlled:p.humanControlled,isYours:p.isYours,tier:p.tier,rank:p.rank,
         mediaReach:p.mediaReach,homeMarket:p.homeMarket,publicIdentity:p.publicIdentity,
         recentAverageCrowd:p.recentAverageCrowd,recentShowCount:p.recentShowCount
        },
        broadcasts:view!.broadcasts,
        statements:news?.promoters,
        trigger:dossierBtn,
        openPromoterRelations:port.promoterRelations?()=>{
         void import("./promoter-relations.js").then(module=>
          module.openPromoterRelations(port.promoterRelations!,dossierBtn,"PROMOTERS",promoterDirectory()));
        }:undefined,
        openResult:(promotionId,showId,isYours)=>{
         if(isYours)port.openOwnResults?.(showId);
         else void readRivalResult(promotionId,showId);
        }
       });
      });
      dossierBtn.dataset.promoterDossier=p.promotionId;
      detail.append(dossierBtn);
     }
     const appearances=view!.broadcasts.filter(show=>show.promotionId===p.promotionId).slice(0,3);
     if(appearances.length){
      detail.append(el("h3","","Recent published events"));
      for(const show of appearances){
       const row=el("div","ppw-industry-company-show");
       const unopened=ownUnopened(show.promotionId,show.showId);
       const metric=unopened?" · Results available":
        show.bookingClass==="PREMIUM"
         ?" · "+(typeof show.ppvBuys==="number"
          ?show.ppvBuys.toLocaleString("en-GB")+(show.ppvBuys===1?" PPV buy":" PPV buys")
          :"PPV buys unavailable")
         :" · Crowd "+Math.round(show.crowdResponse)+"/100";
       row.append(el("strong","",show.showName),el("small","","Y"+show.year+" W"+show.week+metric));
       if(show.isYours&&port.openOwnResults)row.append(btn("Open Results",
        ()=>port.openOwnResults?.(show.showId)));
       else if(show.publicResults&&port.publicResults)row.append(btn("Read Results",
        ()=>void readRivalResult(show.promotionId,show.showId)));
       detail.append(row);
      }
     }else detail.append(el("p","ppw-industry-muted",
      "No published broadcasts in the current public window."));
     // No wrestler identity data is transferred on opening Industry.
     // The extra bounded request happens only when this promotion expands.
     if(port.featured){
      const featured=el("section","ppw-industry-featured");
      featured.setAttribute("aria-label","Featured wrestlers for "+p.name);
      detail.append(featured);
      card.addEventListener("toggle",()=>{
       if(card.open)void showFeatured(p.promotionId,featured);
      });
     }
     detail.append(el("p","ppw-industry-privacy",
      "Public information only. Contracts, wages, cash, draft cards and condition are private."));
     card.append(detail);
     list.append(card);
    }
    if(!visible.length)list.append(el("p","ppw-industry-empty",
     "No companies match. Clear the search or choose another tier."));
    standingsTop.hidden=visible.length<5;
   };
   const standingsTop=backToTop(head);
   query.oninput=()=>{search=query.value;drawCompanies();};
   
   sortSelect.onchange=()=>{sort=sortSelect.value as IndustryOrder;drawCompanies();};
   drawCompanies();section.append(standingsTop);root.append(section);
    const network=el("section","ppw-v22-media-network");network.append(el("h2","","The PPW media network"));
    for(const [kind,href,label,subtitle] of [["dirt","#/news/dirt","Dirt Sheets","Rumours"]] as const){
     const link=el("a","ppw-v22-media-link") as HTMLAnchorElement;link.href=href;link.dataset.desk=kind;
     const image=document.createElement("img");image.src="/branding/arena-pulse/"+kind+".webp";image.alt=label;image.loading="lazy";
     link.append(image,el("span","",subtitle+" →"));network.append(link);
    }root.append(network);
   }else if(active==="HERITAGE"){
   const section=el("section","ppw-industry-list ppw-heritage");
   const historyTopTarget=root.querySelector<HTMLElement>(".hi-hero h1, .hi-hero")??root;
   let heritageCount=0;
   const awardYears=(heritageTab==="HALL"?heritage?.hall??[]:heritage?.honours??[]).map(e=>e.year);
   const seasonCoverage=heritage?.seasonCoverage??[];
   const latestYear=Math.max(0,...awardYears);
   const latestClosedYear=Math.max(0,...seasonCoverage.filter(s=>s.year<view!.year).map(s=>s.year));
   const chosenYear=heritageYears[heritageTab]??(latestYear||latestClosedYear||view.year);
   const chosenCoverage=seasonCoverage.find(s=>s.year===chosenYear);
   const missingHistory=chosenYear<view.year&&chosenCoverage&&chosenCoverage.publishedWeeks<52;
   const coverageText=missingHistory?
    "The archive has "+chosenCoverage.publishedWeeks+" of 52 published weeks for Year "+chosenYear+".":null;
   const ceremony=el("section","hi-ceremony");
   const years=[...new Set([...awardYears,...seasonCoverage.map(s=>s.year),view.year])].sort((a,b)=>b-a);
   const season=el("div","hi-archive-controls");
   season.append(archiveChoice("Season",String(chosenYear),
    years.map(year=>[String(year),"Year "+year+(year===view!.year?" · Current":"")]),
    value=>{heritageYears[heritageTab]=Number(value);render();}));
   ceremony.append(season,el("p","hi-note",heritageTab==="HALL"?
    "Inductions recognise exceptional retired careers.":
    "Seven annual honours are awarded after all 52 weeks are complete and eligibility thresholds are met."));
   if(heritageBusy)section.append(el("p","ppw-industry-muted",
    "Opening the World archives…"));
   if(heritageError)section.append(el("p","ppw-alert ppw-error",heritageError),
    btn("Retry",()=>void loadHeritage()));
   if(heritageTab==="AWARDS"){
    section.append(el("h3","hi-sr","The End-of-Year Honours"),
     el("p","hi-sr","Only a fully completed year can produce eligible winners."));section.append(ceremony);
    const labels:Record<string,string>={
     MATCH:"MATCH OF THE YEAR",ANGLE:"ANGLE OF THE YEAR",
     WRESTLER_MEN:"MEN'S WRESTLER OF THE YEAR",
     WRESTLER_WOMEN:"WOMEN'S WRESTLER OF THE YEAR",
     PROMOTION:"PROMOTION OF THE YEAR",
     PPV:"PPV OF THE YEAR",PROMOTER:"PROMOTER OF THE YEAR"
    };
    // A graphic identity for the awards, not a misleading generic cup.
    const emblem=el("div","ppw-honours-emblem");
    emblem.setAttribute("aria-hidden","true");
    emblem.append(el("span","","✦"),el("strong","","YEAR-END HONOURS"));
    emblem.classList.add("hi-sr");section.append(emblem);
    if(heritage&&!heritage.honours.some(x=>x.year===chosenYear)){
     const message=chosenYear===view.year?
      "The current season is still in progress. Year-end honours are decided after Week 52.":
      coverageText?coverageText+" Annual honours require a complete season archive.":
      chosenCoverage?"No performances met the award criteria for Year "+chosenYear+".":
      "No annual honours were recorded for Year "+chosenYear+".";
     section.append(el("div","ppw-heritage-empty-spotlight",message));
    }
    const yearHonours=(heritage?.honours??[]).filter(x=>x.year===chosenYear);
    heritageCount=yearHonours.length;
    for(const [index,award] of yearHonours.entries()){
     const card=el("article","ppw-heritage-honour");
     card.dataset.award=award.category.toLowerCase();
     const copy=el("div","hi-award-copy");copy.append(el("span","ppw-news-desk",labels[award.category]??award.category),el("strong","ppw-heritage-honour-name",award.name));card.append(el("span","hi-award-star","✦"),copy,el("span","hi-award-no",String(index+1).padStart(2,"0")));
     if(award.promotionName&&award.promotionName!==award.name)
      copy.append(el("small","ppw-industry-muted",award.promotionName));
     copy.append(el("p","ppw-heritage-proof",award.citation));
     section.append(card);
    }
   }else if(heritageTab==="HALL"){
    section.append(el("h3","hi-sr","The Hall of Fame"),
     el("p","hi-sr",
      "A permanent honour for retired wrestlers with exceptional, documented " +
      "careers. Inductions take place at completed year-end ceremonies. " +
      "This does not unlock playable legends or award points."));
    if(heritage&&!heritage.hall.some(x=>x.year===chosenYear)){
     const wall=el("div","ppw-hall-empty-wall");
     wall.append(el("span","ppw-hall-emblem","✦"),
      el("strong","",chosenYear===view.year?"THE CURRENT SEASON":"NO INDUCTEES RECORDED"),
      el("p","",chosenYear===view.year?"Retired careers are considered at the end of the season.":
       coverageText?coverageText+" Inductions require a complete season archive.":
       chosenCoverage?"No retiring wrestlers met the Hall of Fame criteria in Year "+chosenYear+".":
       "No Hall of Fame class was recorded for Year "+chosenYear+"."));
     section.append(wall);
    }
    const classYear=Math.max(0,...(heritage?.hall??[]).map(member=>member.year));
    if(classYear===view.year-1&&classYear>0&&chosenYear===classYear){
     const film=cinematicOffer(port.cinematicScope,"hall",[classYear],"Watch the Hall of Fame ceremony");
     if(film){film.classList.add("hi-ceremony-film");section.append(film);}
    }
    section.append(ceremony);
    const hallMembers=(heritage?.hall??[]).filter(x=>x.year===chosenYear);
    heritageCount=hallMembers.length;
    for(const member of hallMembers){
     const card=el("article","ppw-heritage-inductee");
     card.append(el("span","ppw-hall-induction-mark","✦"));
     const portrait=createWrestlerPortrait(member.name,96,member.personId);
     const frame=el("div","ppw-heritage-portrait");frame.append(el("span","hi-medallion-initials",member.name.split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase()));
     if(portrait){portrait.alt="Portrait of "+member.name;portrait.loading="lazy";portrait.onerror=()=>portrait.remove();frame.append(portrait);}frame.append(el("span","hi-medallion-star","✦"));card.append(frame);
     const detail=el("div","ppw-heritage-inductee-detail");
     detail.append(el("span","ppw-news-desk","CLASS OF "+member.year+" · "+member.division),
      el("strong","",member.name),
      el("small","ppw-industry-muted",`${member.wins} career ${member.wins===1?"win":"wins"} · `+
       `${member.matches} ${member.matches===1?"match":"matches"} · ${member.bestStars.toFixed(2)}★ best`));
     if(port.openWrestler)detail.append(btn("Career dossier →",
      ()=>port.openWrestler?.(member.personId)));
     card.append(detail);section.append(card);
    }
   }else{
    section.append(el("p","hi-note","Landmark matches, titles and turns from the World archives."));
    const filters=el("div","hi-archive-controls");
    filters.append(archiveChoice("Moment type",momentFilter,
     [["ALL","All"],["TITLE","Title changes"],["CLASSIC","Classic Match Vault"],["TURN","Turns"],["EVENT","Landmarks"]],
     key=>{momentFilter=key;render();if(key==="CLASSIC"&&!classicLoaded)void loadClassics(view!.year);}));
    section.append(filters);
    const vault=momentFilter==="CLASSIC"&&!!port.olderMoments;
    const visible=(vault?classicMoments:[...(heritage?.moments??[]),...olderMoments])
     .filter(x=>momentFilter==="ALL"||x.kind===momentFilter);
    heritageCount=visible.length;
    if((vault?classicLoaded:!!heritage)&&!visible.length)section.append(el("p","ppw-industry-empty",
     vault?"No World classic has entered the vault yet.":"No moments in this part of the archive."));
    for(const moment of visible){
     const card=el("article","ppw-heritage-moment");
     card.dataset.kind=moment.kind.toLowerCase();
     const date=el("span","hi-date","Y"+moment.year);date.append(el("b","","W"+moment.week));const copy=el("div","hi-moment-copy");copy.append(el("span","ppw-news-desk",({TITLE:"TITLE CHANGE",CLASSIC:"CLASSIC MATCH",TURN:"TURN",EVENT:"LANDMARK"}[moment.kind]??moment.kind)+" · "+moment.promotionName),el("strong","",moment.title),el("p","",moment.description));
     const company=view.promotions.find(x=>x.name===moment.promotionName);if(moment.showId&&company){const open=company.isYours&&port.openOwnResults?()=>port.openOwnResults?.(moment.showId):port.publicResults?()=>void readRivalResult(company.promotionId,moment.showId):null;if(open)copy.append(btn("Read linked report ↗",open));}card.append(date,copy);
     section.append(card);
    }
    if(vault){
     if(classicBusy)section.append(el("p","ppw-industry-muted","Opening the Classic Match Vault…"));
     if(classicError)section.append(el("p","ppw-alert ppw-error",classicError),
      btn("Retry the vault",()=>void loadClassics(view!.year)));
     else if(!classicBusy&&(!classicLoaded||classicCursor))section.append(btn(
      classicLoaded?"Load older classics":"Open the vault",()=>void loadClassics(view!.year)));
    }
    if(!vault&&olderBusy)section.append(el("p","ppw-industry-muted","Turning back the World clock…"));
    if(!vault&&olderError)section.append(el("p","ppw-alert ppw-error",olderError),
     btn("Retry older moments",()=>void loadOlderMoments()));
    if(!vault&&moreMoments&&!olderBusy)section.append(btn("Load older World Moments",
     ()=>void loadOlderMoments()));
   }
   if(heritageCount>=4)section.append(backToTop(historyTopTarget));
   root.append(section);
  }else if(active==="RECORDS"){
   const section=el("section","ppw-industry-list ppw-industry-record-book");
   const recordsTopTarget=root.querySelector<HTMLElement>(".hi-hero h1, .hi-hero")??root;
   let recordsCount=0;
   section.append(el("h2","hi-sr","The Record Books"));
   const controls=el("div","hi-archive-controls");
   controls.setAttribute("role","group");controls.setAttribute("aria-label","Record filters");
   const scopes:[string,string][]=[["MY","My Promotion"],["WORLD","World Rankings"],["SEARCH","Find a Career"]];
   if(port.rivalry)scopes.push(["RIVALRY","Rivalry Ledger"]);
   const tab=recordScope();
   controls.append(archiveChoice("Record scope",tab,scopes,key=>{
    if(key==="RIVALRY"){location.hash=rivalryLedgerHash;return;}
    if(key!=="MY"&&key!=="WORLD"&&key!=="SEARCH")return;
    recordsTab=key;
    if(route===rivalryLedgerHash){location.hash="#/records";return;}
    render();
    if(key==="MY")void loadRecords();
    if(key==="WORLD")void loadRankings();
   }));
   section.append(controls);
   if(tab==="MY"){
    controls.append(archiveChoice("Sort records",recordOrder,[["WINS","Most wins"],["MATCHES","Most matches"],["RATING","Top average rating"]],
     order=>{if(order==="WINS"||order==="MATCHES"||order==="RATING"){recordOrder=order;render();}}));
    section.append(el("p","ppw-industry-muted",
     "Your eight leading active wrestlers by wins."));
    if(recordsError)section.append(el("p","ppw-alert ppw-error",recordsError),
     btn("Try again",()=>void loadRecords()));
    if(recordsBusy)section.append(el("p","ppw-industry-muted","Checking promotion records…"));
    if(records&&!records.leaders.length)section.append(el("p","ppw-industry-muted",
     "No match records for the current roster yet."));
    const ordered=[...(records?.leaders??[])].sort((a,b)=>{
     const main=recordOrder==="WINS"?b.wins-a.wins:recordOrder==="MATCHES"?
      b.matches-a.matches:(b.averageStars??-1)-(a.averageStars??-1);
     return main||b.wins-a.wins||b.matches-a.matches||
      a.name.localeCompare(b.name)||a.personId.localeCompare(b.personId);
    });
    recordsCount=ordered.length;
    for(const [i,w] of ordered.entries()){
     const item=el("article","ppw-industry-record-row ppw-promotion-record-row");
     if(i===0)item.classList.add("ppw-record-leader");
     const identity=el("div","ppw-record-identity");
     identity.append(el("strong","",w.name),
      el("small","",`${w.wins} ${w.wins===1?"win":"wins"} / ${w.matches} ${w.matches===1?"match":"matches"}`+
       (w.averageStars===null?"":" · "+w.averageStars.toFixed(2)+"★ avg")));
     item.append(el("strong","ppw-record-position",String(i+1).padStart(2,"0")),recordPortrait(w.name,w.personId),identity);
     if(port.openWrestler)item.append(btn("Dossier →",()=>port.openWrestler?.(w.personId)));
     section.append(item);
    }
   }else if(tab==="RIVALRY"){
    if(port.rivalry){
     rivalryPanel??=rivalryLedgerPanel(view,port.rivalry);
     section.append(rivalryPanel);
    }
   }else if(tab==="WORLD"){
    controls.append(archiveChoice("Division",division,[["MEN","Men"],["WOMEN","Women"]],
     value=>{if(value==="MEN"||value==="WOMEN"){division=value;render();}}));
    section.append(el("p","ppw-industry-muted",
     "Top 20 in each division, ranked on recent matches, actual wins, " +
     "star ratings, crowd reception, level of competition, current form and championships. " +
     "The latest unfinished week is excluded."));
    if(rankingBusy)section.append(el("p","ppw-industry-muted","Reading the World rankings…"));
    if(rankingError)section.append(el("p","ppw-alert ppw-error",rankingError),
     btn("Retry",()=>void loadRankings()));
    const leaders=(rankings?.leaders??[]).filter(r=>r.division===division);
    recordsCount=leaders.length;
    if(rankings&&!leaders.length)section.append(el("p","ppw-industry-empty",
     "No rated, completed matches in this division's recent window yet."));
    for(const wrestler of leaders){
     const item=el("article","ppw-industry-record-row ppw-industry-world-rank");
     const rank=el("strong","ppw-world-record-rank","#"+wrestler.rank);
     const identity=el("div","ppw-industry-rank-details");
     identity.append(el("span","",wrestler.name+
      (wrestler.champion?"  ♛":"")),
      el("small","",wrestler.wins+"–"+wrestler.losses+(wrestler.draws?"–"+wrestler.draws:"")+" · "+
       (wrestler.averageStars===null?"Unrated":wrestler.averageStars.toFixed(2)+"★")+" average"));
     item.append(rank,recordPortrait(wrestler.name,wrestler.personId),identity);
     if(port.openWrestler)item.append(btn("Career →",
      ()=>port.openWrestler?.(wrestler.personId)));
     section.append(item);
    }
   }else{
    section.append(el("p","ppw-industry-muted",
     "Search wrestlers across every promotion, including former stars. " +
     "Open an existing dossier for their career history and title lineage."));
    const form=document.createElement("form");form.className="ppw-industry-filters";
    const label=el("label","ppw-industry-field","Wrestler's name");
    const input=document.createElement("input");input.type="search";
    input.value=careerSearch;input.placeholder="Search the wrestling World";
    input.autocomplete="off";
    label.append(pulseSearchField(input));
    const submit=btn("Search careers",()=>{careerSearch=input.value;void findCareers();});
    form.append(label,submit);
    form.onsubmit=e=>{e.preventDefault();careerSearch=input.value;void findCareers();};
    section.append(form);
    if(careerBusy)section.append(el("p","ppw-industry-muted","Searching public careers…"));
    if(careerError)section.append(el("p","ppw-alert ppw-error",careerError));
    if(careerResults&&!careerResults.people.length)
     section.append(el("p","ppw-industry-empty","No wrestlers found with that name."));
    recordsCount=careerResults?.people.length??0;
    for(const wrestler of careerResults?.people??[]){
     const item=el("article","ppw-industry-record-row ppw-industry-career-row");
     const identity=el("div","ppw-industry-rank-details");
     identity.append(el("span","",wrestler.name),
      el("small","",(wrestler.division??"World talent").toLowerCase()+
       " · "+(wrestler.promotionName??wrestler.status.toLowerCase())));
     item.append(recordPortrait(wrestler.name,wrestler.personId),identity);
     if(port.openWrestler)item.append(btn("View career →",
      ()=>port.openWrestler?.(wrestler.personId)));
     section.append(item);
    }
    if(careerResults?.hasMore)section.append(el("p","ppw-industry-muted",
     "Showing the first 20 matches. Refine your search for more."));
   }
   if(recordsCount>=5)section.append(backToTop(recordsTopTarget));
   root.append(section);
  }else if(active==="OFFICIAL"||active==="DIRT"||active==="HOT"){
   const section=el("section","ppw-industry-list ppw-news");
   const hot=active==="HOT",official=active==="OFFICIAL";
    section.classList.add(hot?"ppw-news-hot":official?"ppw-news-official":"ppw-news-dirt");
   // Crisp editorial mastheads preserve the established PPW desk palettes.
   // Live headlines, results and award winners are separate DOM text.
   const masthead=el("div","ppw-news-masthead");
   const art=document.createElement("img");
   art.className="ppw-news-masthead-art";
   art.src="/branding/arena-pulse/"+(hot?"hot":official?"wire":"dirt")+".webp";
    art.alt=hot?"Hot Tag · The fans have their say":official?"Official News · The PPW Wire":"Dirt Sheets · The Rumour Mill";
    art.width=760;art.height=hot?147:official?150:186;
   art.decoding="async";art.loading="eager";
   art.onerror=()=>{masthead.classList.add("ppw-news-masthead-failed");};
   masthead.append(art);
   section.append(masthead,el("h2","ppw-news-masthead-fallback",hot?"Hot Tag":official?"Official News":"Dirt Sheets"));
    for(const nav of root.querySelectorAll(":scope > .ppw-v22-world-tabs, :scope > .ppw-v22-media-tabs"))section.append(nav);
   if(newsBusy){
    const pending=el("p","ppw-industry-muted","Opening this week’s edition…");
    pending.setAttribute("role","status");section.append(pending);
   }
   if(newsError)section.append(el("p","ppw-alert ppw-error",newsError),
    btn("Retry",()=>void loadNews()));
   const upcomingResults=new Map<string,{name:string;year:number;week:number}>();
   function conceal(promotionId:string,showId:string,name:string|null,year:number,week:number){
    if(!ownUnopened(promotionId,showId))return false;
    upcomingResults.set(showId,{name:name??"Your completed show",year,week});
    return true;
   }
   const newsOwner=view.ownPromotionId,newsBroadcasts=view.broadcasts;
   const newsIssue=newsEditionPeriod(news,view);
   const currentHeadlines=(news?.selectedEdition?news.headlines:undefined)??view.headlines.filter(story=>story.year===newsIssue.year&&story.week===newsIssue.week);
   const edition=news?{
    ...news,
    awards:news.awards.filter(award=>!conceal(award.promotionId,award.showId,award.showName,award.year,award.week)),
    stories:news.stories.filter(story=>!conceal(story.promotionId,story.showId,story.showName,story.year,story.week)&&
     !(story.sourceKind==="RATINGS"&&(news?.ownShowIds?.some(id=>ownUnopened(newsOwner,id))||
     newsBroadcasts.some(show=>show.year===story.year&&show.week===story.week&&ownUnopened(show.promotionId,show.showId))))),
    voices:news.voices?.filter(voice=>!conceal(view!.ownPromotionId,voice.showId,voice.showName,voice.year,voice.week))??[]
   }:null;
   for(const [showId,show] of upcomingResults){
    const preview=el("article","ppw-news-story ppw-news-unopened");
    preview.dataset.newsYear=String(show.year);preview.dataset.newsWeek=String(show.week);
    preview.append(el("h3","ppw-news-story-title",show.name),
     el("p","ppw-industry-muted","Results available · Year "+show.year+" · Week "+show.week));
    if(port.openOwnResults)preview.append(btn("Open show",()=>port.openOwnResults?.(showId)));
    section.append(preview);
   }
   const window=edition?.publicStatementWindow;
   if(window?.pending)section.append(pendingPromoterCard(window.pending));
   const statementAction=(source:PromoterTopic,parent:PromoterStatement|null)=>{
    if(!window?.open||window.pending||!port.confirmPromoterStatement||
     !view?.promotions.some(p=>p.promotionId===(parent?.promotionId??source.promotionId)))return;
    const age=window.bookingWeek-promoterWeek(parent?.year??source.year,parent?.week??source.week);
    if(age<1||age>PROMOTER_RESPONSE_WEEKS)return;
    return promoterStatementAction({source,parent,window,confirm:port.confirmPromoterStatement,
     onSaved:(pending,revision)=>{
      if(!news)return;
      news={...news,publicStatementWindow:{...window,revision,pending}};
      currentEditions.clear();currentEditions.set(loadedNewsKey,news);
      render();
      root.querySelector<HTMLElement>(".ppw-promoter-pending")?.focus({preventScroll:true});
     }});
   };
   const replies=new Set(edition?.promoters?.flatMap(s=>s.parent?[s.parent.id]:[])??[]);
   const statementCards=new Map<string,{card:HTMLElement;statement:PromoterStatement}[]>();
   for(const statement of edition?.promoters??[]){
    if(!hot&&statement.source.desk!==(official?"OFFICIAL":"DIRT"))continue;
    const source=statement.source;
    const unseen=source.showId&&ownUnopened(source.promotionId,source.showId)||
     source.id==="broadcast:ratings:weekly"&&(news?.ownShowIds?.some(id=>ownUnopened(newsOwner,id))||
      newsBroadcasts.some(show=>show.year===source.year&&show.week===source.week&&ownUnopened(show.promotionId,show.showId)));
    if(unseen)continue;
    const reply=statement.targetId===view.ownPromotionId&&!replies.has(statement.id)?statementAction(source,statement):undefined;
    const card=promoterStatementCard(statement,hot,reply);
    if(source.year===statement.year&&source.week===statement.week){
     const key=[source.year,source.week,source.id].join("/");
     const list=statementCards.get(key)??[];list.push({card,statement});statementCards.set(key,list);
    }else section.append(card);
   }
   if(official&&newsPage===1&&edition?.awards.length){
    const latest=edition.awards[0]!;
    const lead=edition.awards.filter(a=>a.year===latest.year&&a.week===latest.week);
    const features=el("div","ppw-news-features");
    features.dataset.newsYear=String(latest.year);
    features.dataset.newsWeek=String(latest.week);
    for(const award of lead){
     const poster=el("article","ppw-news-poster ppw-legacy-art-surface");
     poster.dataset.kind=award.kind.toLowerCase();
     const art=arenaPulseArt(award.kind==="MATCH"?"weekly-match":"weekly-angle","ppw-legacy-artwork");
     art.alt="";
     poster.append(art,el("span","ppw-news-poster-mast",
      award.kind==="MATCH"?"★ MATCH OF THE WEEK":"◆ ANGLE OF THE WEEK"),
      el("span","ppw-news-poster-week","YEAR "+award.year+"  /  WEEK "+award.week));
     poster.append(el("span","ppw-news-poster-promotion",award.promotionName),
      el("strong","ppw-news-poster-title",award.title),
      el("span","ppw-news-poster-event",award.showName),
      el("strong","ppw-news-poster-rating",
       award.ratingUnit==="STARS"?award.rating.toFixed(2)+" ★":
        Math.round(award.rating)+"/100 CROWD"));
     // Awards lead to their real completed show, never a mock replay,
     // fabricated award score or rival manager's future booking.
     if(award.promotionId===view.ownPromotionId&&port.openOwnResults){
      const watch=btn("Read completed show",()=>port.openOwnResults?.(award.showId));
      watch.classList.add("ppw-news-poster-open");poster.append(watch);
     }else if((award.publicResults||view.broadcasts.some(b=>b.promotionId===award.promotionId&&
      b.showId===award.showId&&b.publicResults))&&port.publicResults){
      const watch=btn("Read rival results",()=>void readRivalResult(
       award.promotionId,award.showId));
      watch.classList.add("ppw-news-poster-open");poster.append(watch);
     }
     features.append(poster);
    }
    section.append(features);
   }
   if(official&&newsPage===1&&edition?.voices?.length){
    const dispatch=el("section","ppw-news-voices");
    dispatch.append(el("span","ppw-news-eyebrow","THE PROMOTION / POST-SHOW DISPATCHES"));
    for(const voice of edition.voices??[]){
     const article=el("article","ppw-news-story ppw-news-voice");
     article.dataset.newsYear=String(voice.year);
     article.dataset.newsWeek=String(voice.week);
     article.append(el("span","ppw-news-desk","EXCLUSIVE / AFTERMATH"),
      el("strong","ppw-news-story-title",voice.headline),
      el("p","",voice.summary),
      el("small","ppw-industry-muted",voice.promotionName+
       " · "+voice.showName+" · Year "+voice.year+" · Week "+voice.week));
     if(port.openOwnResults)
      article.append(btn("Read the completed show",()=>port.openOwnResults?.(voice.showId)));
     dispatch.append(article);
    }
    section.append(dispatch);
   }
   // A duplicated editorial source must not print the same certified article twice.
   const seenStories=new Set<string>();
   const published=(edition?.stories??[]).filter(s=>hot||s.desk===(official?"OFFICIAL":"DIRT"))
    .filter(story=>{
     const signature=[story.year,story.week,story.promotionId??story.promotionName,
      story.showId??"",story.title,story.summary].join("\\u001f");
     if(seenStories.has(signature))return false;
     seenStories.add(signature);return true;
    });
   if(!hot&&!news?.openingEdition?.length&&!newsBusy&&!newsError&&!upcomingResults.size&&!published.length&&(!official||!currentHeadlines.length))
    section.append(el("p","ppw-industry-empty",official?
     "No major headlines yet. The next completed World week will publish its highlights.":
     "No new rumours from the locker room this week. The next World Lock may give the wrestling press something to argue about."));
   const breakthroughPeople=new Set<string>();
   const editions=new Map<string,typeof published>();
   for(const story of published){
    if(official&&story.id.startsWith("breakthrough:"))
     breakthroughPeople.add(story.year+":"+story.week+":"+story.id.slice("breakthrough:".length));
    const key=story.year+":"+story.week;const items=editions.get(key)??[];items.push(story);editions.set(key,items);
   }
   const recentFallback:string[][]=[];
   const wrestlerPosts=new Map(published.flatMap(story=>{
    const post=projectHotTagNewsWrestlerPost(story,edition?.awards??[]);
    return post?[[story.id,post] as const]:[];
   }));
   const wrestlerFeed=[...wrestlerPosts.values()];
   for(const stories of [...editions.values()].reverse()){
    const fallbackThisEdition:string[]=[];
    const usedFanText=new Set<string>();
    const authoredFanText=stories.flatMap(s=>s.editorial?.fans?.flatMap(text=>text?[hotTagReactionKey(text)]:[])??[]);
    const features=weeklyEditorialAnchors(stories,edition?.awards??[]);
    const featureIds=new Set(features.map(a=>a.story.id));
    const majorIds=new Set(stories.filter(s=>official&&weeklyStoryPriority(s)>=94)
     .sort((a,b)=>weeklyStoryPriority(b)-weeklyStoryPriority(a)||a.id.localeCompare(b.id))
     .slice(0,4).map(s=>s.id));
    const isFeatured=(s:typeof stories[number])=>hot||!official||featureIds.has(s.id)||majorIds.has(s.id)||s.editorial?.threadSize!==undefined;
    const first=features[0]?.story.id;
    const ordered=[...stories].sort((a,b)=>Number(b.id===first)-Number(a.id===first)||Number(isFeatured(b))-Number(isFeatured(a))||weeklyStoryPriority(b)-weeklyStoryPriority(a)||a.id.localeCompare(b.id));
    const lead=ordered[0]?.id;let digest:HTMLElement|null=null;
    for(const story of ordered){
     const isFeature=isFeatured(story);
     const wrestler=wrestlerPosts.get(story.id);
     const broadcaster=projectHotTagBroadcasterPost(story);
     const promoterKey=[story.year,story.week,story.id].join("/");
     const promoterEntries=statementCards.get(promoterKey)??[];
     const promoters=promoterEntries.map(entry=>entry.card);
     statementCards.delete(promoterKey);
     const action=story.promotionId!==view.ownPromotionId&&promoterTopicEligible(story.sourceKind,story.id,story.desk)?
      statementAction({...story,showId:story.showId||null},null):undefined;
     const item=isFeature?el("article","ppw-news-story"):document.createElement("details");
     const commentary=story.editorial?.commentary;
     const article=el("p",official&&commentary?.trim()?"ppw-news-editorial":"",
      commentary?.trim()||weeklyDisplaySummary(story)||story.title);
     if(!isFeature){
      if(!digest){digest=el("section","ppw-news-digest");digest.dataset.newsYear=String(story.year);digest.dataset.newsWeek=String(story.week);digest.append(el("h3","ppw-news-eyebrow","ELSEWHERE THIS WEEK"));section.append(digest);}
      const brief=item;brief.className="ppw-news-brief";
      brief.append(el("summary","ppw-news-story-title",story.editorial?.headline??weeklyDisplayHeadline(story)),article,el("small","ppw-industry-muted",[story.promotionName,story.showName,"Year "+story.year,"Week "+story.week].filter(Boolean).join(" · ")));
      brief.insertBefore(editorialThumbnail(story,"OFFICIAL"),brief.children[1]??null);

      if(story.id.startsWith("press:")&&story.promotionId===view.ownPromotionId&&port.openOwnResults)brief.append(btn("Read the completed PPV",()=>port.openOwnResults?.(story.showId)));
      if(story.id.startsWith("programme:official:")){
       const open=programmeResultButton(story,true);
       if(open)brief.append(open);
      }
      brief.append(...promoters);
      if(action)brief.append(action);
      digest.append(brief);
      if(!wrestler&&!broadcaster&&!story.editorial?.fans?.some(Boolean)&&!promoterEntries.length)continue;
     }else{
      item.dataset.newsYear=String(story.year);
      item.dataset.newsWeek=String(story.week);
      item.dataset.newsPriority=String(weeklyStoryPriority(story));
      item.dataset.newsKey="story:"+story.id;
      if(story.id.startsWith("press:"))item.classList.add("ppw-news-press");
      if(story.id.startsWith("breakthrough:"))item.classList.add("ppw-news-story-career");
      item.append(editorialThumbnail(story,hot?"HOT":official?"OFFICIAL":"DIRT"));
      if(story.id===lead)item.classList.add("ppw-news-lead");
      else if(official&&story.promotionId===view.ownPromotionId)item.append(el("span","ppw-news-eyebrow","YOUR PROMOTION"));
      const wild=!official&&story.id.startsWith("wild:");
      const byline=dirtSheetByline(story.id);
      if(wild)item.classList.add("ppw-news-wild-theory");
      const attribution=!official?el("div","ppw-v22-dirt-attribution"):null;
      attribution?.append(el("div","ppw-dirt-outlet",byline.name),el("span","ppw-dirt-byline",byline.byline+" · INSIDE REPORT"));
      const officialDesk=story.id.startsWith("breakthrough:")?"CAREER BREAKTHROUGH":
       story.sourceKind==="TITLE"?"CHAMPIONSHIP":
       story.sourceKind==="MATCH"?"MATCH REPORT":
       story.sourceKind==="ANGLE"?"ANGLE":"BROADCAST";
      item.append(el("span","ppw-news-desk",official?officialDesk:story.id===lead?"THE RUMOUR MILL":"AROUND THE CIRCUIT"),
       ...(!official?[el("span","ppw-v22-rumour",wild?"Unconfirmed gossip":"Unconfirmed report"),el("span","ppw-v22-visually-hidden",wild?"IN-GAME GOSSIP":"IN-GAME RUMOUR")]:[]),
       el("strong","ppw-news-story-title",story.editorial?.headline??weeklyDisplayHeadline(story)),
       article);
      if(official&&(story.id.startsWith("title:unification:")||story.id.startsWith("event:"))){
       const label=story.id.startsWith("title:unification:")?"Unification special":"PPV special";
       item.prepend(el("span","ppw-special-issue",label));
      }

      if(attribution)item.append(attribution);
      item.append(el("small","ppw-industry-muted",[story.promotionName,story.showName,
       "Year "+story.year,"Week "+story.week].filter(Boolean).join(" · ")));
      if(official&&story.id.startsWith("breakthrough:")&&port.openWrestler){
       const personId=story.id.slice("breakthrough:".length);
       if(personId)item.append(btn("Open wrestler dossier →",()=>port.openWrestler?.(personId)));
      }

     }
    // The same HOT TAG identities used for show-result reactions now have
    // persistent-looking, locally projected threads under published stories.
    // The thread reads only the public story and makes no new server request.
    const thread=document.createElement("details");
    thread.className="ppw-hot-tag-thread";
    thread.append(el("summary","ppw-hot-tag-summary",
     "🔥 "+HOT_TAG_NAME+" · Read the reactions"));
    const content=el("div","ppw-hot-tag-thread-body");
    const threadArt=legacyArtwork("news-hot-tag","HOT TAG illustration",true);
    threadArt.className="ppw-hot-tag-thread-art";
    content.append(threadArt,el("div","ppw-hot-tag-brand",
     HOT_TAG_NAME+"  /  "+HOT_TAG_TAGLINE));
    const verified=wrestler&&story.editorial?.wrestler?.personId===wrestler.personId?
     {...wrestler,text:story.editorial.wrestler.text}:wrestler;
    const shown=new Set<string>();
    const fans=weeklyHotTagThread(story,story.editorial,new Set([...recentFallback.flat(),...usedFanText,...authoredFanText])).flatMap(p=>{
     const key=hotTagReactionKey(p.text);
     if(usedFanText.has(key))return [];
     if(p.replyTo&&!shown.has(p.replyTo)){
      if(story.editorial?.threadSize){const {replyTo:_,...standalone}=p;usedFanText.add(key);shown.add(p.handle);return [standalone];}
      return [];
     }
     usedFanText.add(key);shown.add(p.handle);
     if(!story.editorial?.fans?.some(Boolean))fallbackThisEdition.push(key);
     return [p];
    });
    const posts=[...(broadcaster?[broadcaster]:[]),
     ...(verified?[verified]:[]),...fans];
    for(const post of posts){
     const personId="personId" in post && typeof post.personId==="string"?post.personId:null;
     const wrestler=personId!==null;
     const network="networkCode" in post;
     const card=el("div","ppw-hot-tag-news-post"+
      (wrestler?" ppw-hot-tag-wrestler":network?" ppw-hot-tag-network":""));
     const avatar=el("span","ppw-hot-tag-avatar",post.avatar);
     if(personId){
      const photo=createWrestlerPortrait(post.displayName,68,personId);
      if(photo){
       photo.alt="";photo.loading="lazy";photo.onerror=()=>{photo.remove();avatar.textContent=post.avatar;};
       avatar.replaceChildren(photo);
      }
     }
     card.append(avatar);
     const copy=el("div","ppw-hot-tag-news-copy");
     copy.append(el("strong","",post.displayName),
      el("small","",(personId&&verified?hotTagDisplayHandle(verified,wrestlerFeed):post.handle)+
       (wrestler?" · Wrestler":network?" · Verified network":" · Fan reaction")));
     if("replyTo" in post&&typeof post.replyTo==="string")
      copy.append(el("small","ppw-hot-tag-reply-to","↳ Replying to "+post.replyTo));
     copy.append(el("p","",post.text),
      el("span","ppw-hot-tag-news-metrics",
       "❤️ "+post.likes.toLocaleString("en-GB")+
       "  ·  💬 "+post.replies+"  ·  🔁 "+post.reposts));
     if(personId&&port.openWrestler){
      const dossier=btn("View wrestler dossier",()=>port.openWrestler?.(personId));
      dossier.classList.add("ppw-hot-tag-dossier");
      copy.append(dossier);
     }
     // Rival promotions have public stories but must not become editable
     // player storylines. The programme desk rechecks owned roster members.
     if(personId&&view?.ownPromotionId===story.promotionId&&port.openProgrammes){
      const develop=btn("Develop rivalry",()=>port.openProgrammes?.(personId));
      develop.classList.add("ppw-hot-tag-dossier");
      copy.append(develop);
     }
     card.append(copy);content.append(card);
    }
    for(const {statement} of promoterEntries)if(!hot)content.append(promoterHotTagPost(statement));
    if(posts.length||promoterEntries.length||hot&&action){
      if(hot){
       const feature=el("article","ppw-v22-hot-story");feature.dataset.newsYear=String(story.year);feature.dataset.newsWeek=String(story.week);
       const intro=el("div","ppw-v22-fan-feature");const image=legacyArtwork("news-hot-tag");image.classList.add("ppw-v22-fan-art");const copy=el("div");copy.append(el("span","ppw-news-eyebrow","FAN REACTION · WEEK "+story.week),el("h2","",story.editorial?.headline??weeklyDisplayHeadline(story)));intro.append(image,copy);feature.append(intro);
       content.querySelectorAll(".ppw-hot-tag-thread-art,.ppw-hot-tag-brand").forEach(n=>n.remove());feature.append(content,...promoters);if(action)feature.append(action);section.append(feature);
      }else{thread.append(content);item.append(thread);}
     }
    if(isFeature&&official&&story.id.startsWith("press:")&&
      story.promotionId===view.ownPromotionId&&port.openOwnResults){
     const open=btn("Read the completed PPV",()=>port.openOwnResults?.(story.showId));
     open.classList.add("ppw-news-press-open");item.append(open);
    }
    if(isFeature&&official&&story.id.startsWith("programme:official:")){
     const open=programmeResultButton(story);
     if(open)item.append(open);
    }
    if(isFeature&&official&&story.id===lead){const archive=el("a","ppw-industry-button ppw-v22-news-archive","Recent broadcasts →") as HTMLAnchorElement;archive.href="#/broadcasts";item.append(archive);}
    if(isFeature&&!hot){
     item.append(...promoters);
     if(action)item.append(action);
     section.append(item);
    }
    }
    recentFallback.push(fallbackThisEdition.slice(0,24));
    if(recentFallback.length>12)recentFallback.shift();
   }
   for(const entries of statementCards.values())section.append(...entries.map(entry=>entry.card));
   if(official){
    // The pre-existing ledger headlines stay on the official desk; they
    // come from verified World changes, not other managers' private state.
    const titles:Record<string,(s:IndustryHubView["headlines"][number])=>string>={
     WRESTLER_RETIRED:s=>(s.personName??"A veteran")+" calls time on their in-ring career",
     WRESTLER_DEBUTED:s=>(s.personName??"A fresh face")+" enters the wrestling business",
     LEGEND_ARRIVED:s=>(s.personName??"A historic legend")+" awakens in the World talent market",
     CAREER_STAGE_CHANGED:s=>(s.personName??"A wrestler")+" enters a new career chapter",
     PROMOTION_TIER_CHANGED:s=>(s.promotionName??"A promotion")+" moves "+
      (s.toTier??"to a new level"),
     PROMOTION_RESTRUCTURED:s=>(s.promotionName??"A promotion")+" cuts costs and runs fewer shows",
     PROMOTION_ENTERED_DORMANCY:s=>(s.promotionName??"A promotion")+" suspends operations",
     PROMOTION_RECOVERED_FROM_DISTRESS:s=>(s.promotionName??"A promotion")+" finds its feet again"
    };
    const seenHeadlines=new Set<string>();
    for(const story of newsPage===1?currentHeadlines:[]){
     if(story.kind==="CAREER_BREAKTHROUGH"&&story.personId&&
      breakthroughPeople.has(story.year+":"+story.week+":"+story.personId))continue;
     const dedupKey=[story.year,story.week,story.kind,story.personId??story.promotionId??story.id].join(":");
     if(seenHeadlines.has(dedupKey))continue;
     seenHeadlines.add(dedupKey);
     const moment=certifiedCareerMoment(story);
     const isLegend=story.kind==="LEGEND_ARRIVED";
     const item=el("article","ppw-news-story"+
      (moment||isLegend?" ppw-news-story-career":"")+
      (isLegend?" ppw-news-story-legend":""));
     item.dataset.newsYear=String(story.year);
     item.dataset.newsWeek=String(story.week);
     item.dataset.newsPriority=String(weeklyHeadlinePriority(story));
     item.dataset.newsKey="headline:"+story.kind+":"+story.id;
     const deskLabel=isLegend?"LEGEND ARRIVAL":
      story.kind==="CAREER_BREAKTHROUGH"?"CAREER BREAKTHROUGH":
      moment?"CAREER NEWS":"INDUSTRY NEWS";
     item.append(el("span","ppw-news-desk",deskLabel),
      el("strong","ppw-news-story-title",moment?.title??
       titles[story.kind]?.(story)??"Industry update"));
     if(isLegend){
      const rawTier="legendTier" in story&&typeof story.legendTier==="string"?story.legendTier:"";
      const tierText=rawTier&&rawTier!=="LEGEND"?
       rawTier[0]+rawTier.slice(1).toLowerCase()+"-tier ":"";
      item.append(el("p","","A newly discovered "+tierText+"Legend has entered the shared World talent market."));
     }else if(moment)item.append(el("p","",moment.detail));
     item.prepend(legacyArtwork(story.kind==="WRESTLER_RETIRED"?"news-departure":"news-industry-news",
      story.kind==="WRESTLER_RETIRED"?"Departure illustration":"Industry news illustration",true));
     // Living-career settlement already records MAJOR vs NOTABLE using the
     // retired wrestler's reputation at the event. Never infer eligibility
     // from the headline, current stats, or a fictional retirement rumour.
     if(story.kind==="WRESTLER_RETIRED"&&story.significance==="MAJOR"&&story.personId&&moment){
      const film=cinematicOffer(port.cinematicScope,"retirement",[story.id],"Watch The Final Bell · "+story.personName);
      if(film)item.append(film);
     }
     item.append(el("small","ppw-industry-muted",
      "Year "+story.year+" · Week "+story.week));
     if(story.personId&&port.openWrestler)
      item.append(btn("Open wrestler dossier →",()=>port.openWrestler?.(story.personId!)));
     section.append(item);
    }
   }
   if(hot&&edition&&!section.querySelector(".ppw-v22-hot-story"))section.append(el("p","ppw-industry-empty","No published fan reactions in this edition."));
   if(edition&&!news?.openingEdition?.length){
    arrangeNewsEditions(section,edition,view,official,newsEditionControls(newsIssue,news?.latestEdition??newsIssue));
    if(newsPage>1||edition.hasNextPage){
     const pagination=el("nav","ppw-news-pagination");pagination.setAttribute("aria-label","Stories in this edition");
     const pageButton=(label:string,change:number)=>btn(label,()=>{
      newsPage+=change;currentEditions.clear();section.scrollIntoView({block:"start"});void loadNews();
     });
     if(newsPage>1)pagination.append(pageButton("Previous stories",-1));
     if(edition.hasNextPage)pagination.append(pageButton("More stories",1));
     section.append(pagination);
    }
   }
   if(!hot&&news?.openingEdition?.length){
    const opening=el("section","ppw-news-issue");
    opening.append(el("h2","ppw-news-voices-heading","Opening Night · Year 1, Week 1"));
    opening.append(el("p","ppw-news-edition-context","Preparation coverage"));
    for(const [index,story] of news.openingEdition.entries()){
     const article=el("article","ppw-news-story"+(index===0?" ppw-news-lead":""));
     article.append(el("small","ppw-news-desk",story.certainty==="CONFIRMED"?"PPW Wire · Confirmed":"Dirt Sheets · Speculation"),
      el("h3","ppw-news-story-title",story.title),el("p","",story.summary));
     opening.append(article);
    }
    section.append(opening);
   }
   const newsTop=backToTop(masthead);
   newsTop.hidden=(published.length+(official?view.headlines.length:0)+(official?edition?.awards.length??0:0))<3;
   section.append(newsTop);
   root.append(section);
  }else{
   const section=el("section","ppw-industry-list");
   const archive=el("div","ppw-v22-world-intro");archive.append(el("span","ppw-industry-kicker","THE BROADCAST ARCHIVE"),el("h2","","RECENT SHOWS"),el("p","ppw-industry-muted","Public results from the latest events. Regular and premium events remain separate."));section.append(archive);
   section.append(
    el("p","ppw-v22-visually-hidden","World-public show identities and crowd reactions. Rival plans, negotiations and finances remain private."));
   if(!view.broadcasts.length)section.append(el("p","ppw-industry-muted",
    "No completed broadcasts have been published yet."));
   let previousGroup="";let broadcastList:HTMLElement|null=null;
    const broadcasts=[...view.broadcasts].sort((a,b)=>b.year-a.year||b.week-a.week||Number(a.bookingClass==="PREMIUM")-Number(b.bookingClass==="PREMIUM"));
    for(const show of broadcasts){
     const group=show.year+"/"+show.week+"/"+show.bookingClass;
     if(group!==previousGroup){const title=el("div","ppw-v22-world-section ppw-v22-broadcast-group");title.append(el("h3","","Week "+show.week),el("small","",show.bookingClass==="PREMIUM"?"Premium event":"Regular broadcasts"));section.append(title);broadcastList=el("div","ppw-v22-broadcast-list");section.append(broadcastList);previousGroup=group;}
     const card=el("article","ppw-industry-broadcast");card.dataset.bookingClass=show.bookingClass.toLowerCase();
     const brand=promotionBrand(show.promotionName);const crest=el("span","ppw-industry-company-crest",brand.mark);crest.setAttribute("aria-hidden","true");
     if(brand.mark.length>4)crest.dataset.longMark="true";
     if(fictionalPromotionLogoSources[brand.key]){const logo=createPromotionLogo(brand.key,90);if(logo){logo.loading="eager";logo.onload=()=>{crest.replaceChildren(logo);crest.classList.add("ppw-industry-company-crest-img");};crest.append(logo);}}
     const identity=el("div","ppw-v22-broadcast-identity");
     const unopened=ownUnopened(show.promotionId,show.showId);
     const metric=unopened?"Results available":
      show.bookingClass==="PREMIUM"
       ?(typeof show.ppvBuys==="number"
        ?"PPV · "+show.ppvBuys.toLocaleString("en-GB")+(show.ppvBuys===1?" buy":" buys")
        :"PPV · Buys unavailable")
       :show.audienceFormat==="TV"&&typeof show.householdRating==="number"
        ?"TV · "+formatTvRating(show.householdRating)+" rating"
        :"Regular · Crowd "+Math.round(show.crowdResponse)+"/100";
     identity.append(el("strong","",show.showName),el("small","ppw-industry-muted",brand.mark+" · "+metric));
     card.append(crest,identity);
    if(show.isYours&&port.openOwnResults){const report=btn("Report",()=>port.openOwnResults?.(show.showId));report.setAttribute("aria-label","Open Results · "+show.showName);card.append(report);}
    else if(show.publicResults&&port.publicResults){const report=btn("Report",()=>void readRivalResult(show.promotionId,show.showId));report.setAttribute("aria-label","Read Results · "+show.showName);card.append(report);}
    broadcastList?.append(card);
   }
   const broadcastTop=backToTop(head.querySelector("h1")??head);
   broadcastTop.hidden=broadcasts.length<5;
   section.append(broadcastTop);
   root.append(section);
  }
 }
 function openRouteData(){
  if(active==="LEGENDS"){render();void loadLegends();return;}
  if(!view&&!loading)void load();
  if(active==="OFFICIAL"||active==="HOT"||active==="DIRT")void loadNews();
  if(active==="HERITAGE")void loadHeritage();
  if(active==="RECORDS"&&recordScope()==="MY")void loadRecords();
  if(active==="RECORDS"&&recordScope()==="WORLD")void loadRankings();
 }
 // Adjacent read-only desks share their already authorised projections.
 // No global cache; leaving the department or changing session discards them.
 function navigate(hash:string){
  const next=routeView(hash);
  if(next!==active&&(next==="OFFICIAL"||next==="DIRT"||next==="HOT")){
   if(newsDesk()!==(next==="DIRT"?"DIRT":"OFFICIAL")){newsPage=1;news=null;}
  }
  route=hash;active=next;
  heritageTab=hash==="#/hall-of-fame"?"HALL":hash==="#/world-moments"?"MOMENTS":"AWARDS";
  watched=null;watchError="";
  render();openRouteData();
 }
 openRouteData();
 return {refresh:load,navigate,canNavigate:()=>!watching&&!revealBusy&&!legendsBusy};
}
