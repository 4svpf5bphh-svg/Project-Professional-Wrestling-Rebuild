import {arenaBroadcast} from "./arena-broadcast.js";
import {broadcastAngleStakesLine} from "../domain/broadcast-stakes.js";
import {labelPressAction} from "./press-progress.js";
import {rightHandHeading} from "./right-hand.js";
import type {RightHandBrief} from "../domain/right-hand.js";
import type {HeadToHeadNight} from "../domain/head-to-head.js";
import {shareShowCard} from "./share-show-card.js";
import {ppvPosterUrl} from "../domain/custom-ppv-poster.js";
import {posterImage,rememberCertifiedPoster} from "./custom-ppv-poster.js";
import {AFTER_BELL} from "../domain/booking-psychology.js";
import {GORILLA_AUDIBLE_LABELS} from "../domain/gorilla-position.js";
import {formatTvRating} from "../domain/commercial-offers.js";
import {activateWorkspaceRoot} from "./workspace-root.js";
import {broadcastIntrosEnabled,cinematicOffer,playBroadcastIntro,type CinematicScope} from "./cinematic-player.js";
import {premiumIntro,televisionIntro} from "../domain/broadcast-intros.js";
import {readRingsideProgress,writeRingsideProgress} from "./ringside-progress.js";
import {backToTop} from "./back-to-top.js";
import {arenaPulseArt} from "./arena-pulse-media.js";
/** PPW Ringside: a results broadcast, not a spreadsheet of resolution receipts.
 * Player-authored finishes remain sovereign; editorial copy is derived from
 * verified scores, written stories and the original locked card.
 */
import type {PublicCompletedShow,PublicShowEntry} from "../db/public-completed-show.js";
import type {CompletedShowView,CompletedWeekShow,ShowResultEntry} from "../db/show-results-view.js";
import {segmentTemperature} from "../domain/segment-temperature.js";
import {certifiedPayoffLine}
 from "../domain/verified-programme-broadcast.js";
import {postShowHandoff,type NextStepDestination,type PostShowNextStep} from "../domain/post-show-handoff.js";
import {postShowStaffObservations} from "../domain/post-show-staff-observations.js";
import {projectPostShowScorecard} from "./post-show-scorecard.js";
import type {RingsideCopy} from "../domain/ringside-editorial.js";
import {createWrestlerPortrait} from "./wrestler-portrait.js";
import {championshipArtworkSource} from "./championship-artwork.js";
import {showBroadcastHighlights} from "../domain/show-broadcast-highlights.js";
import {writeFinalBellEditorial} from "../domain/show-broadcast-editorial.js";
import {showReactionWire} from "../domain/show-reaction-wire.js";
import {projectPopFeed} from "../domain/pop-social.js";
import {hotTagDisplayHandle,projectHotTagShowWrestlerPosts} from "../domain/hot-tag-wrestler-voice.js";
import {HOT_TAG_NAME,HOT_TAG_TAGLINE} from "../domain/hot-tag-news.js";
import "./show-results.css";
import "./ringside-broadcast.css";
import {createReportCrowdChart,createResultsEdition,resultsPresentation} from "./results-presentation.js";
import {createBroadcastPackageFrame} from "./broadcast-package-frame.js";
import {createAnimatedEventPoster} from "./animated-event-poster.js";
import {eventPosterByStyle} from "../domain/event-poster-skins.js";
import {createStandardEventGraphic} from "./standard-event-graphic.js";
import {promotionBrand} from "./broadcast-identity.js";
import {createPromotionLogo,fictionalPromotionLogoSources} from "./promotion-logo.js";
import {matchOfTheNight,showCrowdFlow} from "../domain/show-crowd-flow.js";
import {isNoWinnerMatchFinish,MATCH_FINISH_LABELS} from "../simulation/legacy/match-finishes.js";
import {certifiedMatchFeature,missingCertifiedResultFacts,shortResultColour} from "../domain/show-result-colour.js";
import {broadcastShowPulse,certifiedAudienceFeedback,reviewCompletedEntry}
 from "../domain/show-broadcast-review.js";

const label=(s:string)=>s.replaceAll("_"," ").toLowerCase()
 .replace(/(^|\s)\S/g,x=>x.toUpperCase());
function finishLabel(entry:Pick<ShowResultEntry,"outcome"|"type">):string{
 if(entry.type==="SEGMENT")return entry.outcome==="HAPPENS"?"On air":
  entry.outcome==="REFUSED"?"Declined":"Cut short";
 const labels:Record<string,string>={
  CLEAN_PIN:"Pinfall",FLASH_PIN:"Surprise pin",SUBMISSION:"Tap-out",
  DISQUALIFICATION:"Disqualification",...MATCH_FINISH_LABELS,FOREIGN_OBJECT:"Controversial win",
  PROTECTED_FINISH:"Disputed decision",INJURY_STOPPAGE:"Referee stoppage",
  OVER_THE_TOP_ROPE:"Final elimination",
  RETRIEVAL:"Prize retrieval",TABLE_BREAK:"Table break",TEN_COUNT:"Ten-count knockout",
  VERBAL_SURRENDER:"I quit"};
 return labels[entry.outcome]??"Decision";
}
function node(tag:string,className:string,content=""):HTMLElement{
 const el=document.createElement(tag);el.className=className;
 if(content)el.textContent=content;return el;
}
function append(parent:HTMLElement,...children:HTMLElement[]){
 parent.append(...children);return parent;
}
function control(label:string,css:string,action:()=>void){
 const button=document.createElement("button");
 button.type="button";button.className=css;button.textContent=label;
 button.onclick=action;return button;
}
export type ResultsNavigation={weekShows?:readonly CompletedWeekShow[];openShow?:(showId:string)=>void;openArchive?:()=>void;back?:()=>void;backLabel?:string};
function showError(root:HTMLElement,e:unknown){
 root.replaceChildren(node("p","ppw-alert ppw-error",
  e instanceof Error?e.message:"Unable to load show results"));
}
function entryIcon(entry:ShowResultEntry){
 if(entry.type==="MATCH")return "◈";
 if(entry.outcome==="REFUSED")return "×";
 if(entry.outcome==="INTERRUPTED")return "↯";
 return "✦";
}
/** The results show audited portraits; the running-order editor stays small. */
function matchPortraits(entry:ShowResultEntry,conceal=false):HTMLElement|null{
 const ctx=entry.segmentContext;
 const people=ctx?[...ctx.actorNames.map((name,i)=>({name,personId:entry.actorIds[i]!})),
  ...(ctx.targetPresence==="ON_SCREEN"?ctx.targetNames.map((name,i)=>({name,personId:entry.targetIds[i]!})):[])]:[];
 const sides=entry.type==="MATCH"?entry.matchContext?.sideParticipants:people.map(person=>[person]);
 if(!sides?.length)return null;
 const strip=node("div","ppw-result-lineup");
 strip.setAttribute("aria-label",ctx?"On screen":"Match competitors");
 if(sides.length>=3&&sides.every(side=>side.length===1))strip.dataset.individualField="true";
 if(sides.length===2&&sides.some(side=>side.length>1))strip.dataset.teamField="true";
 for(const [index,side] of sides.slice(0,4).entries()){
  if(!ctx&&index&&strip.dataset.individualField!=="true"){
   const versus=node("span","ppw-result-vs","VS");
   versus.setAttribute("aria-hidden","true");strip.append(versus);
  }
  const group=node("div","ppw-result-team");
  const teamName=entry.matchContext?.teamNames?.[index];
  if(teamName)group.setAttribute("aria-label",teamName);
  group.style.setProperty("--ppw-result-side-size",String(Math.min(3,side.length)));
  for(const person of side.slice(0,3)){
   const competitor=node("div","ppw-result-competitor");
   const photoWell=node("span","ppw-result-photo");
   const fallback=node("span","ppw-result-photo-fallback",
    person.name.trim().split(" ").slice(0,2).map(x=>x[0]?.toUpperCase()??"").join(""));
   photoWell.append(fallback);
   const photo=createWrestlerPortrait(person.name,140,person.personId);
   if(photo){
    photo.style.opacity="0";
    photo.addEventListener("load",()=>{fallback.hidden=true;photo.style.opacity="1";});
    photo.addEventListener("error",()=>{photo.remove();fallback.hidden=false;});
    photoWell.append(photo);
   }
   if(!conceal&&entry.matchContext?.winnerNames.includes(person.name)){
    competitor.dataset.winner="true";
    photoWell.append(node("small","ppw-pulse-winner","WINNER"));
   }
   competitor.append(photoWell,node("span","ppw-result-competitor-name",person.name));
   group.append(competitor);
  }
  if(side.length>3)group.append(node("span","ppw-result-more",
   "+"+(side.length-3)+" more"));
  strip.append(group);
 }
 if(sides.length>4)strip.append(node("span","ppw-result-more",
  "+"+(sides.length-4)+" entrants / sides"));
 return strip;
}
/** Exact quarter-star (or other fractional) scores, with no rounding to whole stars. */
function fractionalStars(rating:number){
 const row=node("span","ppw-pulse-stars");
 row.setAttribute("aria-hidden","true");
 for(let index=0;index<5;index++){
  const star=node("span","ppw-pulse-star");
  star.style.setProperty("--fill",Math.max(0,Math.min(1,rating-index))*100+"%");
  row.append(star);
 }
 return row;
}
function angleThermometer(score:number){
 const warmth=segmentTemperature(score);
 if(!warmth)return null;
 const wrap=node("div","ppw-pulse-thermometer");wrap.dataset.temperature=warmth.tone;
 const tube=node("span","ppw-pulse-thermometer-tube");tube.setAttribute("aria-hidden","true");
 const fill=node("span","ppw-pulse-thermometer-fill");fill.style.height=Math.max(0,Math.min(100,score*20))+"%";
 tube.append(fill);
 const words=node("div","ppw-pulse-temperature-copy");
 words.append(node("small","","ANGLE HEAT"),node("strong","",warmth.label),
  node("span","ppw-segment-score-detail","Certified angle execution · "+score.toFixed(2)+" / 5 · "+warmth.description));
 wrap.append(tube,words);return wrap;
}
function renderCertifiedEntry(entry:ShowResultEntry,show:CompletedShowView,cinematicScope?:CinematicScope,broadcast=false){
 const review=reviewCompletedEntry(entry,show.showId,false);
 const details=document.createElement("details");
 details.className="ppw-result-entry "+(entry.type==="MATCH"?
  "ppw-result-match":"ppw-result-angle")+
  " ppw-tone-"+review.tone.toLowerCase();
 details.open=true;
 const summary=document.createElement("summary");
 const meta=node("span","ppw-result-meta");
 append(meta,node("span","ppw-result-category",
  entryIcon(entry)+"  "+review.tag.toUpperCase()),
  ...(!broadcast?[node("span","ppw-result-meter",String(Math.round(entry.crowdResponse))+" / 100 crowd response")]:[]));
 if(entry.matchContext?.isMainEvent)
  append(meta,node("span","ppw-result-main-event","MAIN EVENT"));
 if(entry.fallout?.ratingStars!==undefined){
  const score=entry.fallout.ratingStars;
  const rating=node("span","ppw-result-rating","★ "+score.toFixed(2)+" / 5");
  rating.append(fractionalStars(score));meta.append(rating);
 }
 if(entry.fallout?.actualMinutes!==undefined)
  append(meta,node("span","ppw-result-minutes",
   entry.fallout.actualMinutes+" MIN"));
 if(entry.fallout?.linkedProgrammes)
  append(meta,node("span","ppw-result-programme",
   "● "+entry.fallout.linkedProgrammes+" "+(entry.fallout.linkedProgrammes===1?
    "STORY":"STORIES")));
 const heading=node("span","ppw-result-headline",entry.fallout?.narration?
  certifiedMatchFeature(entry,show.showId).headline:review.headline);
 if(entry.fallout?.title?.changed)
  append(meta,node("span","ppw-result-flag ppw-flag-gold","NEW CHAMPION"));
 if(entry.fallout?.injuries.length)
  append(meta,node("span","ppw-result-flag ppw-flag-medical","MEDICAL UPDATE"));
 const trail=node("span","ppw-result-trail",
  "CARD "+String(entry.position+1)+"  ·  "+finishLabel(entry));
 append(summary,meta,heading);
 const portraits=!broadcast&&entry.type==="MATCH"?matchPortraits(entry):null;
 if(portraits)summary.append(portraits);
 summary.append(trail);
 append(details,summary);
 const body=node("div","ppw-result-story");
 if(entry.type==="MATCH"){
  const winners=entry.matchContext?.winnerNames??[];
  if(winners.length&&!portraits&&!(broadcast&&entry.matchContext?.sideParticipants?.length))body.append(node("p","ppw-result-verdict",
   winners.join(" & ")+(winners.length===1?" wins":" win")));
  else if(!winners.length&&(isNoWinnerMatchFinish(entry.outcome)||
   entry.outcome==="INJURY_STOPPAGE"&&entry.matchContext))
   body.append(node("p","ppw-result-verdict","No winner"));
 }
 if(entry.type==="SEGMENT"&&typeof entry.segmentRatingStars==="number"){
  const thermometer=angleThermometer(entry.segmentRatingStars);
  if(broadcast)thermometer?.querySelector(".ppw-pulse-thermometer-tube")?.remove();
  if(thermometer)body.append(thermometer);
 }
 const narrative=node("div","ppw-ringside-slot");
 narrative.dataset.slotId=entry.slotId;
 // A paid full-show article may take considerably longer than the results
 // read. Keep the certified narrative available from the first render,
 // including when another request holds the editorial claim.
 narrative.textContent=shortResultColour(entry,show.showId);
 append(body,narrative);
 if(entry.segmentContext?.stakes)
  body.append(node("p","ppw-ringside-audience-note",broadcastAngleStakesLine(entry.segmentContext.stakes)));
 const afterBell=entry.fallout?.afterBell;
 if(afterBell)append(body,node("p","ppw-ringside-audience-note",afterBell.held?
  "Medical took priority over the booked post-match beat.":
  AFTER_BELL[afterBell.beat].text+" · "+afterBell.minutes+" min"));
 const payoff=entry.programmeChapters?.map(certifiedPayoffLine).find(Boolean);
 if(payoff)append(body,node("p","ppw-ringside-audience-note",payoff));
 if(entry.audienceReaction){
  const response=entry.audienceReaction;
  const feedback=certifiedAudienceFeedback(entry);
  if(feedback)body.append(node("p","ppw-ringside-audience-note",feedback));
  const investment=node("small","ppw-ringside-investment","Story investment · "+(response.investment>=70?"Strong":
   response.investment>=52?"Steady":"Low"));
  investment.title="Estimated engagement based on the buildup, stakes and crowd reaction.";
  investment.setAttribute("aria-description",investment.title);
  body.append(investment);

 }
 if(review.bulletins.length){
  append(body,node("h3","ppw-result-fallout-title","CONFIRMED FALLOUT"));
  const bullets=document.createElement("ul");bullets.className="ppw-result-fallout";
  for(const bulletin of review.bulletins)
   append(bullets,node("li","",bulletin));
  append(body,bullets);
 }
 if(entry.type==="MATCH"&&entry.fallout?.ratingStars===5){
  const offer=cinematicOffer(cinematicScope,"five-star",[show.showId,entry.slotId],
   "Watch the Five-Star Club cinematic");
  if(offer)body.append(offer);
 }
 for(const moment of show.careerBreakthroughs?.filter(m=>m.slotId===entry.slotId)??[]){
  const offer=cinematicOffer(cinematicScope,"breakthrough",[show.showId,entry.slotId,moment.personId],
   "Watch A Star Is Born · "+moment.name);
  if(offer)body.append(offer);
 }
 // The certified programme context still informs the editorial writer and
 // continuity checks. Do not interrupt every result with a redundant,
 // mechanical rivalry box (or mislabel a solo character story as a feud).
 append(details,body);
 return details;
}

function resultsHeader(navigation?:ResultsNavigation){
 const top=node("header","ppw-v22-ringside-top");
 const copy=node("div","");
 copy.append(node("span","ppw-eyebrow","PPW / BROADCAST CENTRE"),node("h1","","Show Results"));
 if(navigation?.openArchive)copy.append(control("Tape Library →","ppw-v22-ringside-archive",navigation.openArchive));
 top.append(copy);
 if(navigation?.back){
  const back=control("‹","ppw-v22-ringside-back",navigation.back);
  back.setAttribute("aria-label",navigation.backLabel??"Back to previous screen");
  top.append(back);
 }
 return top;
}

function weekNavigation(show:CompletedShowView,navigation?:ResultsNavigation){
 const related=(show.weekShows??navigation?.weekShows)?.filter(item=>item.year===show.year&&item.week===show.week)??[];
 const shows=node("nav","ppw-ringside-week");shows.setAttribute("aria-label","Certified shows this week");
 if(navigation?.openShow&&related.length>1){
  for(const item of related){
   const format=item.bookingClass==="PREMIUM"?"PPV":item.broadcastFormat??"Live event";
   const label=node("span","ppw-ringside-week-format",format);
   const active=item.showId===show.showId;
   const link=active?node("span","ppw-ringside-week-link"):
    control("","ppw-ringside-week-link",()=>navigation.openShow!(item.showId));
   if(active)link.setAttribute("aria-current","page");
   link.append(label,node("strong","",item.showName));shows.append(link);
  }
 }
 return shows;
}

function applyResultsPresentation(root:HTMLElement,show:CompletedShowView){
 root.classList.remove("ppw-editorial-ready");
 const poster=show.bookingClass==="PREMIUM"?eventPosterByStyle(show.eventPosterStyle):null;
 const skin=resultsPresentation(show.resultsSkin);
 if(poster&&!skin)root.dataset.premiumPoster=poster.style.toLowerCase().replaceAll("_","-");
 else delete root.dataset.premiumPoster;
 if(skin)root.dataset.resultsSkin=skin;
 else delete root.dataset.resultsSkin;
 return poster;
}

function resultsMasthead(show:CompletedShowView,published=false){
 const showType=show.bookingClass==="PREMIUM"?"PPV":show.audience?.format==="TV"?"TV":"Live event";
 if(!published)return node("p","ppw-ringside-meta","Year "+show.year+" · Week "+show.week+" · "+showType);
 const masthead=node("section","ppw-ringside-masthead");
 masthead.append(node("span","ppw-ringside-certification","Published World results"),
  node("span","","Y"+show.year+" · W"+show.week+" · "+showType));
 return masthead;
}

function publicBroadcastOpening(show:CompletedShowView){
 const premium=show.bookingClass==="PREMIUM";
 const showType=premium?"PPV EVENT":show.audience?.format==="TV"?"TELEVISION":"LIVE EVENT";
 const identity=node("header","ppw-results-show-intro ppw-ringside-marquee ppw-public-opening");
 if(premium)identity.classList.add("ppw-results-premium-intro");
 const art=document.createElement("img");
 art.className="ppw-ringside-event-art";art.alt="";art.decoding="async";
 art.src="/branding/arena-pulse/"+(premium?"weekly-match.webp":"home-arena.webp");
 art.onerror=()=>art.remove();
 identity.append(art);
 const promotionName=show.promotionName??"PPW";
 const brand=promotionBrand(promotionName);
 const crest=node("span","ppw-public-brand-crest",brand.mark);
 crest.setAttribute("aria-hidden","true");
 if(brand.mark.length>4)crest.dataset.longMark="true";
 if(fictionalPromotionLogoSources[brand.key]){
  const logo=createPromotionLogo(brand.key,90);
  if(logo){
   logo.loading="eager";
   logo.onload=()=>{crest.replaceChildren(logo);crest.classList.add("ppw-public-brand-crest-img");};
   crest.append(logo);
  }
 }
 const name=node("div","ppw-ringside-event-name");
 const brandRow=node("div","ppw-public-opening-row");
 const brandMeta=node("div","ppw-public-opening-meta");
 brandMeta.append(node("span","ppw-public-event-kind",showType),node("p","",promotionName));
 brandRow.append(crest,brandMeta);
 name.append(brandRow,node("h1","",show.showName??(premium?"Premium event":"The completed show")));
 if(show.broadcastDate)name.append(node("p","ppw-muted",show.broadcastDate));
 identity.append(name);
 identity.classList.add("ppw-ringside-opening","ppw-v22-standard-opening");
 return identity;
}

function showOpening(show:CompletedShowView,poster:ReturnType<typeof eventPosterByStyle>,customArt?:HTMLImageElement,publicView=false){
 if(publicView)return publicBroadcastOpening(show);
 let premiumOpening:HTMLElement|null=null;
 let televisionOpening:HTMLElement|null=null;
 // A permanent television identity, before the actual Results Skin report.
 // The certified narrative, manager analysis and results are untouched.
 if(poster){
  const opening=createAnimatedEventPoster({
   style:poster.style,eventName:show.showName??"Premium event",
   promotionName:show.promotionName??"PPW",completed:true
  });
  if(opening){
   const wrap=node("section","ppw-results-event-poster");
   wrap.append(opening);premiumOpening=wrap;
  }
 }else if(show.bookingClass!=="PREMIUM"&&show.broadcastPackage){
  const opening=createBroadcastPackageFrame({style:show.broadcastPackage,kind:"OPEN",
   promotion:show.promotionName??"PPW",show:show.showName??"Weekly show",
   televised:show.audience?.format==="TV",period:{year:show.year,week:show.week}});
  if(opening){
   const wrap=node("section","ppw-tv-opening-wrap");
   wrap.append(opening);televisionOpening=wrap;
  }
 }
 if(!premiumOpening&&!televisionOpening){
  const kind=show.bookingClass==="PREMIUM"?"PPV":show.audience?.format==="TV"?"TV":"LIVE";
  televisionOpening=createStandardEventGraphic({
   eventName:show.showName??(show.bookingClass==="PREMIUM"?"Premium event":"The completed show"),
   promotionName:show.promotionName??"PPW",
   kind,
   variant:"hero",
   period:{year:show.year,week:show.week},
   broadcastDate:show.broadcastDate??null,
  });
 }
 let opening=(premiumOpening??televisionOpening)!;
 if(customArt){
  const fallback=opening;
  const stage=node("section","ppw-custom-poster-stage");
  const heading=node("h1","",show.showName??"Premium event");
  stage.append(heading,customArt);
  function updateArt(){
   const loaded=customArt?.complete===true&&customArt.naturalWidth>0;
   stage.hidden=!loaded;
   fallback.hidden=loaded;
  }
  updateArt();
  if(!customArt.complete)customArt.addEventListener("load",updateArt,{once:true});
  opening=node("div","ppw-results-poster-opening");
  opening.append(stage,fallback);
 }
 opening.classList.add("ppw-ringside-opening");
 return opening;
}

/** One async bounded read. Filtering, opening reviews and highlights never refetch. */
type ResultsPort={
 load():Promise<CompletedShowView>;
 rightHand?():Promise<RightHandBrief|null>;
 commentary?():Promise<{status:"ready"|"pending"|"unavailable";review?:RingsideCopy}>;
 openPress?:(button:HTMLButtonElement)=>void;
 openNext?:(section:NextStepDestination,focus?:PostShowNextStep)=>void;
 openWrestler?:(personId:string)=>void;
 openProgrammes?:(personId:string)=>void;
 navigation?:ResultsNavigation;
 cinematicScope?:CinematicScope;
 onRead?(show:CompletedShowView):void;
};
export async function mountShowResults(root:HTMLElement,port:ResultsPort){
 activateWorkspaceRoot(root,"ppw-results");
 const loading=node("p","ppw-muted","Opening show results…");
 root.replaceChildren(loading);
 try{
  const show=await port.load();
  if(!loading.isConnected)return;
  const art=show.customPoster;
  const customArt=art?posterImage(ppvPosterUrl(art.promotionId,show.showId,art.id),art.fit,
   (show.showName??"PPV")+" poster"):undefined;
  renderResultsReport(root,show,port,customArt);
  if(customArt)rememberCertifiedPoster(port.cinematicScope,customArt);
 }catch(e){
  if(!loading.isConnected)return;
  showError(root,e);
  const retry=node("button","ppw-results-next","Retry results") as HTMLButtonElement;
  retry.type="button";retry.onclick=()=>void mountShowResults(root,port);
  root.append(retry);
 }
}
/** Rival reports open their entire certified public card directly without progressive controls or private data. */
export function renderPublicResults(root:HTMLElement,show:PublicCompletedShow,back:()=>void,backLabel:string){
 activateWorkspaceRoot(root,"ppw-results");
 root.classList.add("ppw-industry");
 const bookingClass=show.bookingClass==="PREMIUM"?"PREMIUM" as const:"REGULAR" as const;
 const audienceFormat=show.audienceFormat==="TV"||show.audienceFormat==="PPV"
  ?show.audienceFormat:bookingClass==="PREMIUM"?"PPV" as const:null;
 const audience=audienceFormat?{
  format:audienceFormat,
  householdRating:bookingClass==="REGULAR"&&audienceFormat==="TV"&&typeof show.householdRating==="number"
   ?show.householdRating:null,
  estimatedViewers:null,
  ppvBuys:bookingClass==="PREMIUM"&&audienceFormat==="PPV"&&typeof show.ppvBuys==="number"
   ?show.ppvBuys:null
 }:null;
 const entries=show.entries.map(entry=>({
  ...entry,summary:"",actorIds:[],targetIds:[]
 }));
 const result:CompletedShowView={
  showId:show.showId,promotionName:show.promotionName,showName:show.showName,broadcastDate:show.broadcastDate,
  year:show.year,week:show.week,bookingClass,crowdResponse:show.crowdResponse,
  ...(audience?{audience}:{}),
  entries,matchCount:entries.filter(entry=>entry.type==="MATCH").length,
  angleCount:entries.filter(entry=>entry.type==="SEGMENT").length
 };
 renderResultsReport(root,result,{load:async()=>result,navigation:{back,backLabel}},undefined,show.entries);
}
function renderPublicEntry(entry:PublicShowEntry){
 const card=node("article","ppw-result-entry ppw-public-result");
 const meta=node("div","ppw-public-entry-meta");
 const ratingText=entry.ratingStars===null?"":" · ★ "+entry.ratingStars.toFixed(2)+" / 5";
 meta.append(node("small","ppw-result-meta","Card "+(entry.position+1)+" · "+
  (entry.type==="MATCH"?"Match":"Angle")+" · "+Math.round(entry.crowdResponse)+" / 100 crowd"+ratingText));
 if(entry.ratingStars!==null)meta.append(fractionalStars(entry.ratingStars));
 card.append(meta,
  node("h3","ppw-result-headline",entry.headline),
  node("p","",finishLabel(entry)));
 if(entry.winner)card.append(node("p","ppw-result-verdict","WINNER · "+entry.winner));
 if(entry.programme)card.append(node("small","ppw-muted",entry.programme));
 card.tabIndex=-1;
 return card;
}

function publicSummaryStrip(show:CompletedShowView){
 const strip=node("section","ppw-public-summary");
 strip.setAttribute("aria-label","Certified show summary");
 const tile=(caption:string,value:string)=>{
  const item=node("div","ppw-public-summary-stat");
  item.append(node("small","",caption),node("strong","",value));
  return item;
 };
 strip.append(tile("SHOW CROWD",Math.round(show.crowdResponse)+"/100"));
 if(show.bookingClass==="PREMIUM"){
  const buys=show.audience?.ppvBuys;
  strip.append(tile("PPV BUYS",typeof buys==="number"?buys.toLocaleString("en-GB"):"Unavailable"));
 }else if(show.audience?.format==="TV"&&typeof show.audience.householdRating==="number"){
  strip.append(tile("TV RATING",formatTvRating(show.audience.householdRating)));
 }
 strip.append(tile("CERTIFIED CARD",
  show.matchCount+(show.matchCount===1?" match":" matches")+" · "+
  show.angleCount+(show.angleCount===1?" angle":" angles")));
 return strip;
}

function renderResultsReport(root:HTMLElement,show:CompletedShowView,port:ResultsPort,
 customArt?:HTMLImageElement,publicEntries?:readonly PublicShowEntry[]){
 const {navigation,cinematicScope}=port;
 const isPublic=Boolean(publicEntries);
 const poster=isPublic?null:applyResultsPresentation(root,show);
 if(isPublic){
  root.classList.remove("ppw-editorial-ready");
  delete root.dataset.premiumPoster;
  delete root.dataset.resultsSkin;
 }
 const opening=showOpening(show,poster,customArt,isPublic);
 const skin=isPublic?null:resultsPresentation(show.resultsSkin);
 const intro=node("div","ppw-v22-ringside-intro");
 intro.append(resultsMasthead(show,isPublic),opening);
 if(skin)intro.append(createResultsEdition(skin,"card",show));
 if(isPublic)intro.append(node("p","ppw-industry-privacy",
  "Published results include certified outcomes. Private reports and future creative remain private."));
 const top=resultsHeader(navigation),related=weekNavigation(show,navigation);
 const sections=node("nav","ppw-results-sections");
 sections.setAttribute("aria-label","Show report sections");
 const full=node("section","ppw-results-page"+(isPublic?" ppw-public-results":""));full.dataset.page="full";
 const timeline=node("section","ppw-result-timeline");
 timeline.append(node("h2","ppw-broadcast-section-title","Full show"));
 const entries=new Map<string,HTMLElement>();
 const commentary={status:"loading" as "loading"|"ready"|"pending"|"unavailable",copy:undefined as RingsideCopy|undefined};
 let started=false,fullyRevealed=false;
 const toTop=backToTop(top.querySelector("h1")!);
 toTop.hidden=true;
 if(isPublic){
  full.append(publicSummaryStrip(show),timeline);
  for(const publicEntry of publicEntries!){
   const card=renderPublicEntry(publicEntry);
   card.dataset.slotId=publicEntry.slotId;
   timeline.append(card);
  }
  if(!publicEntries!.length)timeline.append(node("p","ppw-muted","There are no recorded card items."));
  toTop.hidden=publicEntries!.length===0;
  root.replaceChildren(top,intro,full,toTop);
  return;
 }
 const arena=arenaBroadcast(show,matchPortraits);
 const stage=node("div","ppw-arena-stage");
 if(arena&&!skin&&!customArt&&!poster&&!opening.querySelector(".ppw-tv-frame"))arena.cover(opening);
 const progress=readRingsideProgress(cinematicScope,show.showId);
 const liveStatus=node("p","ppw-ringside-reveal-status");
 liveStatus.setAttribute("role","status");
 const revealActions=node("div","ppw-ringside-experience-actions");
 const next=control("Reveal next segment","ppw-results-next",startProgressiveResults);
 revealActions.append(next);
 const revealProgress=skin?document.createElement("progress"):null;
 if(revealProgress){
  revealProgress.className="ppw-report-reveal-progress";
  revealProgress.max=Math.max(1,show.entries.length);
  revealProgress.setAttribute("aria-label","Segments revealed");
 }
 full.append(timeline,stage,liveStatus,...(revealProgress?[revealProgress]:[]),revealActions);
 root.replaceChildren(top,...(related.childElementCount?[related]:[]),intro,sections,full,toTop);
 function updateEditorial(){
  if(!full.isConnected)return;
  const review=commentary.copy;
  if(review){
   for(const slot of review.slots){
    const entry=entries.get(slot.slotId);
    const result=show.entries.find(item=>item.slotId===slot.slotId);
    if(entry&&result)renderSlotEditorial(entry,slot,result);
   }
   if(fullyRevealed)insertRingsideEditorial(root,show,review);
  }else if(fullyRevealed){
   if(commentary.status==="pending"){
    const status=root.querySelector(".ppw-ringside-ai-status");
    if(status)status.textContent="Ringside article · Preparing";
    const waiting=root.querySelector(".ppw-ringside-await");
    if(waiting)waiting.textContent="The certified results are ready. Reopen this report later for the editorial.";
   }else if(commentary.status==="unavailable")markRingsideFallback(root,show);
  }
 }
 async function readEditorial(){
  if(started)return;
  started=true;
  try{
   const result=await port.commentary?.();
   const copy=result?.review;
   if(result?.status==="ready"&&Array.isArray(copy?.slots)&&copy.slots.length===show.entries.length&&
    copy.slots.every((slot,index)=>slot.slotId===show.entries[index]?.slotId)){
    commentary.status="ready";commentary.copy=copy;
   }else commentary.status=result?.status==="pending"?"pending":"unavailable";
  }catch{commentary.status="unavailable";}
  updateEditorial();
 }
 let count=0;
 function appendNext(first=false){
  const entry=show.entries[count]!;
  const details=renderCertifiedEntry(entry,show,cinematicScope,!!arena);
  arena?.result(details,entry,finishLabel(entry),first);
  details.dataset.slotId=entry.slotId;
  const copy=commentary.copy?.slots[count];
  if(copy)renderSlotEditorial(details,copy,entry);
  entries.set(entry.slotId,details);
  timeline.append(details);count++;
  return details;
 }
 function complete(){
  intro.hidden=false;fullyRevealed=true;
  timeline.hidden=false;
  const main=show.entries.find(entry=>entry.type==="MATCH"&&entry.matchContext?.isMainEvent);
  const sides=main?.matchContext?.sides.filter(side=>side.length).map(side=>side.join(" & "));
  const posterCard=opening.querySelector(".ppw-event-poster");
  if(posterCard&&sides&&sides.length>=2){
   const caption=posterCard.querySelector(".ppw-ep-main-label");
   const match=posterCard.querySelector(".ppw-ep-main");
   if(caption)caption.textContent="MAIN EVENT";
   const card=posterCard.querySelector<HTMLElement>(".ppw-ep-card");
   if(card)card.hidden=false;
   if(match)match.textContent=sides.join(" vs ");
  }
  revealActions.remove();liveStatus.remove();revealProgress?.remove();
  toTop.hidden=show.entries.length===0;
  mountCompletedContent(root,show,port,full,timeline,sections,entries);
  root.append(toTop);
  updateEditorial();
  if(show.entries.length)void readEditorial();
 }
 function showProgress(){
  timeline.hidden=count===0;
  toTop.hidden=count===0;
  liveStatus.textContent=count+" of "+show.entries.length+" segments revealed";
  if(revealProgress)revealProgress.value=count;
 }
 let phase:"ready"|"arena"|"entrance"|"bill"="ready";
 function present(){
  if(!arena)return reveal(false);
  if(!stage.isConnected)return;
  const walkout=phase!=="entrance"?arena.entrance(show.entries[count]!):null;
  if(!count&&phase==="ready"){
   intro.hidden=true;phase="arena";next.textContent="Continue";
   arena.start(stage,present);
  }else if(walkout){
   phase="entrance";next.textContent="Continue";
   stage.replaceChildren(walkout);
  }else{
   phase="bill";next.textContent="Reveal result";
   stage.replaceChildren(arena.upcoming(show.entries[count]!));
  }
  stage.scrollIntoView({block:"start",behavior:"instant"});
 }
 function startProgressiveResults(){
  if(phase==="bill"){
   stage.replaceChildren();phase="ready";next.textContent="Reveal next segment";reveal(false);return;
  }
  if(phase==="arena"||phase==="entrance")return present();
  const kind=show.bookingClass==="PREMIUM"?"PPV":show.audience?.format==="TV"?"TV":null;
  if(kind&&count===0&&cinematicScope&&show.bookingClass&&
   !readRingsideProgress(cinematicScope,show.showId).introHandled&&broadcastIntrosEnabled(cinematicScope,kind)){
   writeRingsideProgress(cinematicScope,show.showId,{revealed:0,full:false,introHandled:true});
   const id=kind==="PPV"?premiumIntro(show.eventPosterStyle):televisionIntro(show.broadcastPackage);
   const played=playBroadcastIntro({id,promotion:show.promotionName??"PPW",
    show:show.showName??(kind==="PPV"?"Premium event":"Weekly show")},()=>{
     if(full.isConnected)present();
    });
   if(played)return;
  }
  present();
 }
 function reveal(skip:boolean){
  let focus:HTMLElement|undefined;
  if(skip)while(count<show.entries.length)appendNext();
  else if(count<show.entries.length){
   const details=appendNext(true);
   focus=details.querySelector("summary")??details;
  }
  const completeShow=count===show.entries.length;
  writeRingsideProgress(cinematicScope,show.showId,{revealed:count,full:completeShow,introHandled:true});
  if(completeShow){
   complete();port.onRead?.(show);
   if(skip)focus=timeline.querySelector("h2")??undefined;
  }else{showProgress();void readEditorial();}
  if(focus){
   if(focus.tagName==="H2")focus.tabIndex=-1;
   focus.focus({preventScroll:true});
   focus.scrollIntoView({block:"start",behavior:"instant"});
  }
 }
 const saved=progress.full?show.entries.length:Math.min(progress.revealed,show.entries.length);
 while(count<saved)appendNext();
 if(progress.full||count===show.entries.length){
  writeRingsideProgress(cinematicScope,show.showId,{revealed:count,full:true,introHandled:true});
  complete();
  if(progress.full)port.onRead?.(show);
 }else{
  showProgress();
  if(arena&&!count)next.textContent="Start show";
  next.hidden=show.entries.length===0;
  if(count>0)void readEditorial();
 }
}

/** MPR12 4.1: both human weekly shows on the same night, card by card. */
export function headToHeadPanel(night:HeadToHeadNight):HTMLElement{
 const panel=node("section","ppw-head-to-head");
 panel.dataset.winner=night.winner.toLowerCase();
 panel.setAttribute("aria-label","Head-to-Head Night");
 const names=node("div","ppw-h2h-names");
 const side=(who:"own"|"rival",s:HeadToHeadNight["own"])=>{
  const box=node("div","ppw-h2h-side ppw-h2h-"+who);
  box.append(node("strong","",s.promotionName),node("small","",s.showName),
   node("span","ppw-h2h-figure",s.rating!==null&&night.measure==="TV"?
    formatTvRating(s.rating)+" rating":Math.round(s.crowd)+" / 100 crowd"));
  return box;
 };
 names.append(side("own",night.own),node("span","ppw-h2h-vs","VS"),side("rival",night.rival));
 const ns="http://www.w3.org/2000/svg";
 const svg=document.createElementNS(ns,"svg");
 svg.setAttribute("class","ppw-h2h-chart");svg.setAttribute("viewBox","0 0 300 100");
 svg.setAttribute("preserveAspectRatio","none");svg.setAttribute("aria-hidden","true");
 const values=night.line.flatMap(p=>[p.own,p.rival]);
 const low=Math.max(0,Math.min(...values)-5),high=Math.min(100,Math.max(...values)+5);
 const span=Math.max(1,high-low),steps=Math.max(1,night.line.length-1);
 for(const who of ["rival","own"] as const){
  const path=document.createElementNS(ns,"polyline");
  path.setAttribute("class","ppw-h2h-line ppw-h2h-line-"+who);
  path.setAttribute("points",night.line.map((p,i)=>
   (night.line.length===1?150:6+288*i/steps).toFixed(1)+","+(94-88*(p[who]-low)/span).toFixed(1)).join(" "));
  svg.append(path);
 }
 const legend=node("p","ppw-h2h-legend","Running crowd average, card item by card item.");
 panel.append(node("span","ppw-eyebrow","SAME NIGHT / SAME AUDIENCE"),
  node("h2","ppw-h2h-title","HEAD-TO-HEAD NIGHT"),names,svg,legend,
  node("p","ppw-h2h-verdict",night.verdict));
 return panel;
}

function mountCompletedContent(root:HTMLElement,show:CompletedShowView,port:ResultsPort,full:HTMLElement,
 timeline:HTMLElement,sections:HTMLElement,storyLinks:ReadonlyMap<string,HTMLElement>){
 const {openNext,openPress,openWrestler,openProgrammes}=port;
 const skin=resultsPresentation(show.resultsSkin);
 const pulse=broadcastShowPulse(show.entries);
 let changePage:(page:1|2)=>void=()=>{};
 const scoreWrap=node("div","ppw-result-score-wrap");
 append(scoreWrap,node("span","ppw-result-score",String(Math.round(show.crowdResponse))),
  node("span","ppw-result-score-label","CROWD / 100"));
 let audiencePanel:HTMLElement|null=null;
 if(show.audience||show.bookingClass==="PREMIUM"){
  const report=show.audience??{format:"PPV" as const,householdRating:null,estimatedViewers:null,ppvBuys:null};
  const block=node("section","ppw-result-broadcast-audience");
  block.setAttribute("aria-label","Broadcast performance");
  const title=node("div","ppw-audience-head");
  title.append(node("span","ppw-result-audience-label","BROADCAST PERFORMANCE"),
   node("span","ppw-audience-format",report.format==="TV"?
    typeof report.ratingsWarChange==="number"&&report.ratingsWarChange!==0?
     "TV WAR "+(report.ratingsWarChange>0?"+":"")+report.ratingsWarChange.toFixed(2).replace(/0$/,""):
     "TELEVISION":"PAY-PER-VIEW"));
  const metrics=node("div","ppw-audience-metrics");
  const metric=(caption:string,value:string)=>{
   const item=node("div","ppw-audience-metric");
   item.append(node("small","",caption),node("strong","",value));
   return item;
  };
  if(report.format==="TV"&&report.householdRating!==null){
   metrics.append(metric("TV RATING",formatTvRating(report.householdRating)));
   if(report.estimatedViewers!==null){
    const viewers=metric("EST. VIEWERS",new Intl.NumberFormat("en-GB",{
     notation:"compact",maximumFractionDigits:1
    }).format(report.estimatedViewers).replace(/m$/,"M").replace(/k$/,"K"));
    const precise=report.estimatedViewers.toLocaleString("en-GB")+" estimated viewers";
    viewers.setAttribute("aria-label",precise);viewers.title=precise;
    metrics.append(viewers);
   }
  }else if(report.format==="PPV")
   metrics.append(metric("EST. PPV BUYS",typeof report.ppvBuys==="number"?
    report.ppvBuys.toLocaleString("en-GB"):"Unavailable"));
  if(metrics.childElementCount){
   block.append(title,metrics);
   audiencePanel=block;
  }
 }

 const pulseRow=node("div","ppw-result-pulse");
 append(pulseRow,
  metric(String(show.matchCount),"MATCHES"),
  metric(String(show.angleCount),"ANGLES"),
  metric(String(pulse.hotMoments),"HOT MOMENTS"));
 // Verified operational numbers live in optional manager analysis, not the headline.
 const flowScores=showCrowdFlow(show);
 const crowdFlow=node("section","ppw-crowd-flow");
 if(flowScores.length){
  append(crowdFlow,node("span","ppw-eyebrow","PPW / AUDIENCE RESPONSE"),
   node("h2","ppw-crowd-flow-heading","THE CROWD FLOW"),
   ...(skin?[]:[arenaPulseArt("crowd","ppw-pulse-crowd-art")]),
   node("p","ppw-crowd-flow-detail","How the crowd responded from opening bell to closing moment."));
  if(flowScores.length>1&&skin)crowdFlow.append(createReportCrowdChart(flowScores));
  else if(flowScores.length>1){
   const chart=document.createElement("canvas");
   chart.className="ppw-crowd-curve";
   chart.setAttribute("aria-hidden","true");
   chart.width=960;chart.height=160;
   const ctx=chart.getContext("2d");
   if(ctx){
    const points=flowScores.map((point,index)=>({
     x:10+940*index/(flowScores.length-1),y:148-136*point.crowdResponse/100,
    }));
    ctx.lineWidth=3;
    ctx.strokeStyle="#86e5ef";
    ctx.beginPath();
    for(const [index,{x,y}] of points.entries()){
     if(index===0)ctx.moveTo(x,y);
     else ctx.lineTo(x,y);
    }
    ctx.stroke();
    for(const [{x,y},point] of points.map((coordinates,index)=>[coordinates,flowScores[index]!] as const)){
     ctx.beginPath();
     ctx.arc(x,y,point.markers.length||point.standout?6:3,0,2*Math.PI);
     ctx.fillStyle=point.markers.length||point.standout?"#ffdb88":"#86e5ef";
     ctx.fill();
    }
    crowdFlow.append(chart);
   }
  }
  const bars=node("div","ppw-crowd-flow-bars");
  bars.setAttribute("role","group");
  bars.setAttribute("aria-label","Crowd response for each completed card item");
  for(const point of flowScores){
   const button=document.createElement("button");button.type="button";
   button.className="ppw-crowd-flow-point"+
    (point.standout?" ppw-flow-peak":"")+
    (point.cold?" ppw-flow-cold":"");
   const kind=point.kind==="MATCH"?"match":"angle";
   button.setAttribute("aria-label","Card "+(point.position+1)+", "+kind+
    ", "+point.title+", crowd "+point.crowdResponse.toFixed(1)+" out of 100"+
    (point.markers.length?", "+point.markers.join(", "):""));
   button.title=point.title;
   const graph=node("span","ppw-flow-track");
   const fill=node("span","ppw-flow-fill");
   fill.style.width=Math.min(100,Math.max(0,point.crowdResponse))+"%";
   append(graph,fill);
   append(button,node("span","ppw-flow-score",
    String(Math.round(point.crowdResponse))),
    graph,
    node("span","ppw-flow-slot",String(point.position+1)),
    node("span","ppw-flow-kind",kind.toUpperCase()));
   if(point.markers.length)button.append(node("span","ppw-flow-markers",point.markers.join(" · ")));
   button.onclick=()=>openMoment(point.slotId);
   append(bars,button);
  }
  append(crowdFlow,bars);
 }
 const feature=node("section","ppw-final-bell ppw-ringside-dispatch");
 feature.dataset.showId=show.showId;
 append(feature,node("span","ppw-eyebrow","PPW / RINGSIDE"),
  node("span","ppw-ringside-ai-status","Ringside article · loading"),
  node("h2","ppw-final-bell-headline","THE NIGHT AT RINGSIDE"),
  node("p","ppw-ringside-await","The results are final. Loading your saved ringside article."));
 const reactions=projectPopFeed(show,showReactionWire(show));
 const wrestlerPosts=projectHotTagShowWrestlerPosts(show).map(post=>
  show.shortform?.wrestler?.personId===post.personId&&
  show.shortform.wrestler.slotId===post.slotId?
   {...post,text:show.shortform.wrestler.text}:post);
 const noise=node("section","ppw-crowd-noise ppw-pop-social");
 if(reactions.length||wrestlerPosts.length){
  append(noise,arenaPulseArt("hot","ppw-pulse-hot-tag-art"),
   node("span","ppw-pop-kicker",HOT_TAG_TAGLINE),
   node("h2","ppw-crowd-noise-title ppw-pop-title",HOT_TAG_NAME),
   node("p","ppw-pop-intro","Wrestler voices and fans react to tonight's completed show."));
  const wall=node("div","ppw-crowd-noise-wall ppw-pop-timeline");
  wall.setAttribute("aria-label","HOT TAG fictional wrestling social timeline");
  for(const post of wrestlerPosts){
   const card=node("article","ppw-crowd-noise-card ppw-pop-post ppw-pop-wrestler-post");
   const head=node("div","ppw-pop-post-head");
   const avatar=node("span","ppw-pop-avatar","🎤");
   const image=createWrestlerPortrait(post.displayName,70,post.personId);
   if(image)avatar.replaceChildren(image);
   const who=node("div","ppw-pop-who");
   who.append(node("strong","ppw-pop-display-name",post.displayName),
    node("small","ppw-pop-handle",hotTagDisplayHandle(post,wrestlerPosts)+" · Wrestler"));
   head.append(avatar,who,node("span","ppw-pop-mood","✓"));
   card.append(head,node("p","ppw-crowd-noise-quote ppw-pop-copy",post.text));
   const metrics=node("div","ppw-pop-metrics");
   metrics.append(node("span","","❤️ "+post.likes.toLocaleString("en-GB")),
    node("span","","💬 "+post.replies.toLocaleString("en-GB")),
    node("span","","🔁 "+post.reposts.toLocaleString("en-GB")));
   card.append(metrics);
   const actions=node("div","ppw-pop-wrestler-actions");
   const moment=node("button","ppw-pop-wrestler-action","See moment") as HTMLButtonElement;
   moment.type="button";
   moment.onclick=()=>openMoment(post.slotId);
   actions.append(moment);
   if(openWrestler){
    const dossier=node("button","ppw-pop-wrestler-action","View dossier") as HTMLButtonElement;
    dossier.type="button";
    dossier.onclick=()=>openWrestler(post.personId);
    actions.append(dossier);
   }
   if(openProgrammes){
    const develop=node("button","ppw-pop-wrestler-action","Develop programme") as HTMLButtonElement;
    develop.type="button";
    develop.onclick=()=>openProgrammes(post.personId);
    actions.append(develop);
   }
   card.append(actions);
   wall.append(card);
  }
  for(const reaction of reactions){
   const card=document.createElement("button");card.type="button";
   card.className="ppw-crowd-noise-card ppw-pop-post ppw-reaction-"+reaction.mood.toLowerCase();
   card.setAttribute("aria-label","Open source result for "+reaction.identity.handle+": "+reaction.text);
   const head=node("span","ppw-pop-post-head");
   head.append(node("span","ppw-pop-avatar",reaction.identity.avatar));
   const who=node("span","ppw-pop-who");
   who.append(node("strong","ppw-pop-display-name",reaction.identity.displayName),
    node("small","ppw-pop-handle",reaction.identity.handle+" · After the bell"));
   head.append(who,node("span","ppw-pop-mood",reaction.emoji));
   card.append(head,node("span","ppw-crowd-noise-quote ppw-pop-copy",reaction.text));
   if(reaction.reply&&reaction.replyIdentity){
    const reply=node("span","ppw-crowd-noise-reply ppw-pop-reply");
    append(reply,node("span","ppw-crowd-noise-reply-voice",
     reaction.replyIdentity.avatar+" "+reaction.replyIdentity.handle),
     node("span","ppw-crowd-noise-reply-text",reaction.reply.text));
    card.append(reply);
   }
   const metrics=node("span","ppw-pop-metrics");
   metrics.append(node("span","",reaction.emoji+" "+reaction.likes.toLocaleString("en-GB")),
    node("span","","💬 "+reaction.comments.toLocaleString("en-GB")),
    node("span","","🔁 "+reaction.reposts.toLocaleString("en-GB")));
   card.append(metrics,node("span","ppw-crowd-noise-read","OPEN THE RECORDED MOMENT ↗"));
   card.onclick=()=>openMoment(reaction.slotId);
   wall.append(card);
  }
  noise.append(wall);
 }
 const highlights=node("section","ppw-ringside-moments");
 const featured=showBroadcastHighlights(show.entries,2);
 const entriesById=new Map(show.entries.map(entry=>[entry.slotId,entry]));
 function openMoment(slotId:string){
  changePage(1);
  const target=storyLinks.get(slotId);
  if(target instanceof HTMLDetailsElement)target.open=true;
  target?.querySelector("summary")?.focus({preventScroll:true});
  target?.scrollIntoView({block:"start",behavior:"instant"});
 }
 const careerMoments=show.careerBreakthroughs??[];
 const bestMatch=matchOfTheNight(show.entries);
 if(featured.length||careerMoments.length||bestMatch){
  append(highlights,node("h2","ppw-ringside-heading","The moments that mattered"));
  if(bestMatch){
   const card=node("article","ppw-ringside-moment ppw-ringside-best-match");
   const copy=node("div","ppw-ringside-moment-copy");
   const stars=bestMatch.fallout!.ratingStars!;
   append(copy,node("small","ppw-eyebrow","Match of the night"),
    node("h3","",bestMatch.headline),
    fractionalStars(stars),
    node("p","",stars.toFixed(2)+" / 5 stars · "+Math.round(bestMatch.crowdResponse)+" / 100 crowd"),
    control("Read the match","ppw-ringside-text-button",()=>openMoment(bestMatch.slotId)));
   card.append(copy);highlights.append(card);
  }
  for(const moment of careerMoments){
   const card=node("article","ppw-ringside-moment");
   const copy=node("div","ppw-ringside-moment-copy");
   append(copy,node("h3","",moment.name+" breaks through"),
    node("p","","A featured performance after two earlier weeks of strong support."),
    control("Read the breakthrough match","ppw-ringside-text-button",()=>openMoment(moment.slotId)));
   card.append(copy);highlights.append(card);
  }
  for(const item of featured){
   if(item.category==="MATCH"&&item.slotId===bestMatch?.slotId)continue;
   const article=node("article","ppw-ringside-moment");
   article.dataset.slotId=item.slotId;
   article.dataset.category=item.category;
   const entry=entriesById.get(item.slotId);
   if(entry?.type==="SEGMENT")article.dataset.editorial="angle";
   const title=entry?.fallout?.title;
   if(item.category==="CHAMPIONSHIP"&&title?.division){
    article.classList.add("ppw-ringside-title-change");
    const art=document.createElement("img");
    art.className="ppw-ringside-belt";art.alt="";art.decoding="async";
    art.src=championshipArtworkSource(title.name,title.division,show.promotionName??"");
    article.append(art);
   }else if(entry){
    const person=entry.performerIdentities?.find(p=>p.personId===entry.actorIds[0]);
    const caption=person?.ringName??entry.segmentContext?.actorNames[0]??
     entry.matchContext?.winnerNames[0];
    const photo=caption&&createWrestlerPortrait(caption,140,person?.personId);
    if(photo){
     photo.classList.add("ppw-ringside-moment-portrait");
     photo.addEventListener("error",()=>photo.remove(),{once:true});
     article.append(photo);
    }
   }
   const copy=node("div","ppw-ringside-moment-copy");
   append(copy,node("h3","",item.headline),node("p","",item.detail),
    control("Read the moment","ppw-ringside-text-button",()=>openMoment(item.slotId)));
   article.append(copy);highlights.append(article);
  }
 }
 if(!show.entries.length)timeline.append(node("p","ppw-muted","There are no recorded card items."));
 const report=show.staffReport;
 const observations=report?postShowStaffObservations(show)
  .filter(observation=>observation.key!=="standout"):[];
 const management=node("section","ppw-post-show-brief ppw-right-hand-panel");
 management.setAttribute("aria-label","Post-show review");
 const renderDebrief=(brief?:RightHandBrief)=>{
  const character=brief?.character??show.assistantCharacter??"BRICK";
  management.dataset.character=character.toLowerCase();
  management.replaceChildren(rightHandHeading(character,"POST-SHOW MANAGEMENT BRIEF",(show.year-1)*52+show.week-1,true));
  const {actions,highlights}=postShowHandoff({...show,assistantCharacter:character});
  const voice=brief?.items.find(item=>item.category==="RESULTS"&&item.id===show.showId);
  if(voice)management.append(node("p","ppw-right-hand-voice",voice.copy));
  else if(!observations.length&&report?.recommendation)
   management.append(node("p","ppw-road-agent-next",report.recommendation));
  const choices=node("div","ppw-next-show-actions");
  for(const task of actions){
   const item=node("article","ppw-next-show-choice");
   const copy=node("div","ppw-next-show-copy");
   copy.append(node("span","ppw-eyebrow",task.eyebrow),
    node("h3","",task.headline),node("p","",task.detail));
   item.append(copy);
   const action=task.personId&&openWrestler&&task.destination==="roster"?()=>openWrestler(task.personId!):
    openNext?()=>openNext(task.destination,task):
    task.evidenceSlotId&&storyLinks.has(task.evidenceSlotId)?()=>openMoment(task.evidenceSlotId!):null;
   if(action)item.append(control(task.action,"ppw-next-show-route",action));
   choices.append(item);
  }
  if(choices.childElementCount)management.append(choices);
  else management.append(node("p","ppw-post-show-guidance",character==="SYBLE"?
   "I see room to build from this card. There's no urgent call to make.":
   "Nobody needs an emergency rewrite. Take a breath and build from what worked."));
  for(const highlight of highlights.slice(0,4-actions.length)){
   const item=node("article","ppw-post-show-highlight");
   item.append(node("h3","",highlight.headline),node("p","",highlight.detail));
   management.append(item);
  }
 };
 renderDebrief();
 if(show.hasRightHandReview&&port.rightHand)
  void port.rightHand().then(brief=>{if(brief&&management.isConnected)renderDebrief(brief);}).catch(()=>{});
 const snapshot=projectPostShowScorecard(show);
 const overview=node("details","ppw-manager-snapshot");
 overview.setAttribute("aria-label","The night in numbers");
 const summary=node("summary","ppw-manager-snapshot-toggle");
 summary.append(node("span","ppw-eyebrow","CERTIFIED / THIS SHOW"),
  node("h3","","The night in numbers"),
  node("span","ppw-manager-snapshot-hint","Ratings, audience, injuries and event finances"));
 overview.append(summary);
 const facts=node("div","ppw-manager-snapshot-grid");
 const fact=(label:string,value:string,detail:string)=>{
  const tile=node("article","ppw-manager-snapshot-fact");
  tile.append(node("small","",label),node("strong","",value),
   node("p","",detail));facts.append(tile);
 };
 if(snapshot.bestMatch)fact("TOP-RATED MATCH",
  snapshot.bestMatch.value.toFixed(2)+"★",snapshot.bestMatch.headline);
 if(snapshot.lowestRatedMatch)fact("LOWEST-RATED MATCH",
  snapshot.lowestRatedMatch.value.toFixed(2)+"★",
  snapshot.lowestRatedMatch.headline);
 if(snapshot.crowdPeak)fact("BIGGEST CROWD RESPONSE",
  Math.round(snapshot.crowdPeak.value)+"/100",snapshot.crowdPeak.headline);
 if(snapshot.crowdLow)fact("QUIETEST MOMENT",
  Math.round(snapshot.crowdLow.value)+"/100",snapshot.crowdLow.headline);
 if(snapshot.medical.length)fact("RECORDED INJURIES",
  String(snapshot.medical.length),
  snapshot.medical.map(x=>x.name+" · "+(x.weeksOut===null?
   "return date not recorded":x.weeksOut+" weeks out")).join(" / "));
 if(snapshot.titleChanges.length)fact("TITLE CHANGES",
  String(snapshot.titleChanges.length),
  snapshot.titleChanges.map(x=>x.winner+" · "+x.name).join(" / "));
 if(show.economics){
  const number=(value:string)=>BigInt(value).toLocaleString("en-GB");
  const usd=(value:string)=>"$"+number(value);
  fact("LIVE ATTENDANCE",show.economics.attendance.toLocaleString("en-GB"),
   show.economics.bookedDemand===undefined?"Recorded event attendance":
    show.economics.bookedDemand.toLocaleString("en-GB")+" tickets in demand when confirmed, before venue capacity and weekly competition");
  fact("TICKET GATE",usd(show.economics.gateRevenue),"Recorded ticket receipts");
  if(show.economics.ppvRevenue!==undefined)
   fact("PPV DISTRIBUTION",usd(show.economics.ppvRevenue),"Net proceeds from certified buys");
  if(show.economics.merchandiseGross!==undefined)
   fact("MERCHANDISE SALES",usd(show.economics.merchandiseGross),
    usd(show.economics.merchandiseCost??"0")+" fulfilment");
  fact("EVENT COST",usd(show.economics.totalCost),
   "Includes "+usd(show.economics.productionCost)+" production, plus venue, travel and talent"+
    (show.economics.merchandiseGross!==undefined?" and merchandise fulfilment":""));
  fact("EVENT PROFIT / LOSS",
   (BigInt(show.economics.netResult)<0n?"−$":"$")+
    number(BigInt(show.economics.netResult)<0n?
     (-BigInt(show.economics.netResult)).toString():show.economics.netResult),
   "Ticket gate"+(show.economics.ppvRevenue!==undefined?" and PPV proceeds":"")+
    (show.economics.merchandiseGross!==undefined?" plus merchandise sales":"")+" less event costs");
 }
 overview.append(scoreWrap,pulseRow,facts);
 const delivery=show.economics?.programmeDelivery;
 if(delivery){
  const result=delivery.status==="SHORT"?"Short programme":
   delivery.status==="OVERRUN"?"Broadcast overrun":delivery.status==="MARGINAL"?"Timing warning":"Programme fulfilled";
  const loss=delivery.audienceLossPercent;
  const risk=loss?" Short runtime cut the TV audience by "+loss+
   "% before competition. No network bonus. Check Business → Commercials for your next review.":"";
  const note=delivery.demandLoss>0?" A short programme reduced local repeat demand.":"";
  overview.append(node("p","ppw-manager-snapshot-note",
   result+" · "+delivery.deliveredMinutes+" of "+delivery.targetMinutes+" programme minutes · "+
   "Audience satisfaction "+delivery.satisfaction+"/100."+note+risk));
 }
 if(show.economics?.attendanceBasis){
  const {attendance,bookedDemand,attendanceBasis}=show.economics;
  const context=[];
  if(bookedDemand!==undefined&&attendanceBasis.competitiveDemand<bookedDemand)
   context.push("Competing shows reduced demand to "+attendanceBasis.competitiveDemand.toLocaleString("en-GB")+" before attendance variation.");
  if(attendance===attendanceBasis.venueCapacity)
   context.push("The venue sold out at "+attendance.toLocaleString("en-GB")+" seats.");
  if(context.length)overview.append(node("p","ppw-manager-snapshot-note",context.join(" ")));
 }
 if(show.economics)overview.append(node("p","ppw-manager-snapshot-note",
  "Appearance fees are included in event costs but already settled by World accounting. "+
  "Event profit/loss is not a second cash payment; weekly salaries and other business costs are separate."));
 if(openNext&&show.economics&&BigInt(show.economics.netResult)<0n)
  overview.append(control("Review cash and commitments","ppw-ringside-text-button",()=>openNext("finances")));
 if(!facts.childElementCount)overview.append(node("p","ppw-muted",
  "This show has no detailed certified ratings or business figures to compare."));
 const crew=node("details","ppw-manager-snapshot ppw-show-crew");
 crew.setAttribute("aria-label","Crew and Gorilla notes");
 crew.append(node("summary","ppw-manager-snapshot-toggle","Crew and Gorilla notes"));
 if(report){
  const office=node("div","ppw-post-show-road-agent");
  office.append(node("span","ppw-eyebrow","FROM THE LOCKER ROOM"),
   node("h3","",report.reporter+" · Road Agent"),
   node("strong","",report.headline),
   node("p","ppw-road-agent-voice",report.praise),
   node("p","ppw-road-agent-voice",report.concern));
  if(observations.length){
   const specific=node("div","ppw-road-agent-observations");
   specific.append(node("strong","","On my desk tonight"));
   for(const observation of observations){
    const line=node("article","ppw-road-agent-observation");
    // Replace an existing certified staff observation instead of adding
    // another box: the Road Agent sounds human without repeating advice.
    const rewritten=show.shortform?.roadAgent?.slotId===observation.slotId?
     show.shortform.roadAgent.note:observation.note;
    line.append(node("h4","",observation.headline),
     node("p","",rewritten));
    if(observation.slotId&&storyLinks.has(observation.slotId))
     line.append(control("See the recorded moment","ppw-ringside-text-button",()=>openMoment(observation.slotId!)));
    specific.append(line);
   }
   office.append(specific);
  }
  crew.append(office);
 }
 const gorilla=show.gorillaLog;
 const position=gorilla?node("section","ppw-staff-show-report ppw-gorilla-log"):null;
 if(position&&gorilla){
  append(position,node("span","ppw-eyebrow","PPW / GORILLA POSITION"),
   node("h2","","AT THE CURTAIN"),
   node("p","",gorilla.staffName+" · "+
    gorilla.policy.replaceAll("_"," ").toLowerCase()),
   node("p","","The crew's account of what happened between the curtain and the ring."));
  if(!gorilla.incidents.length&&!gorilla.audibles?.length)position.append(node("p","",
   "The crew kept the show on course. No production intervention was needed."));
  for(const audible of gorilla.audibles??[]){
   const line=node("article","ppw-gorilla-incident");
   const source=show.entries.find(entry=>entry.slotId===audible.matchId);
   line.append(node("strong","",GORILLA_AUDIBLE_LABELS[audible.audible]+
    " · "+(audible.misfired?"Misfired":audible.applied?"Called":"Held")),node("p","",source?.headline??""),
    node("p","",audible.reason));
   if(audible.extraMinutes)line.append(node("p","",
    (audible.extraMinutes>0?"+":"")+audible.extraMinutes+" minutes in the ring"));
   if(audible.aftermathMinutes)line.append(node("p","",
    "+"+audible.aftermathMinutes+" minute after the bell"));
   if(audible.extraFatigue)line.append(node("p","",
    (audible.extraFatigue>0?"+":"")+audible.extraFatigue+" fatigue per wrestler"));
   if(audible.crowdImpact)line.append(node("p","",
    (audible.crowdImpact>0?"+":"")+audible.crowdImpact+" to the show's crowd response"));
   position.append(line);
  }
  for(const incident of gorilla.incidents.slice(0,12)){
   const line=node("article","ppw-gorilla-incident");
   const source=show.entries.find(entry=>entry.position===incident.position);
   line.append(node("strong","",incident.kind.replaceAll("_"," ")+
    " · "+(source?.headline??"During the show")),
    node("p","",incident.evidence),
    node("p","",incident.choice.replaceAll("_"," ")+": "+incident.reason));
   position.append(line);
  }
  if(gorilla.incidents.length>12)position.append(node("p","ppw-muted",
   "Additional production incidents remain in the official show log."));
  if(gorilla.crowdAdjustment>0)position.append(node("p","",
   "Production recovered its rhythm, and the building responded."));
 }
 if(highlights.childElementCount)full.insertBefore(highlights,timeline);
 full.insertBefore(feature,timeline);
 const after=node("section","ppw-results-page");after.dataset.page="after";
 const officialDispatch=show.shortform?.news?node("section","ppw-news-story ppw-postshow-dispatch"):null;
 if(officialDispatch&&show.shortform?.news)
  officialDispatch.append(node("span","ppw-news-desk","OFFICIAL / CERTIFIED POST-SHOW WIRE"),
   node("h3","",show.shortform.news.headline),
   node("p","",show.shortform.news.summary));
 const handoffHeading=skin?createResultsEdition(skin,"aftermath",show):
  node("h2","ppw-ringside-handoff-heading","AFTER THE BELL");
 handoffHeading.tabIndex=-1;
 const crowdSections=flowScores.length?[crowdFlow]:[];
 if(position)crew.append(position);
 // MPR12 4.3: a one-tap poster of the owner's certified show.
 const share=node("div","ppw-share-show-card");
 if(!root.classList.contains("ppw-industry")){
  const status=node("p","ppw-share-show-status");status.setAttribute("role","status");
  const button=control("Share show card","ppw-results-next ppw-share-show-button",()=>{
   button.disabled=true;
   void shareShowCard(show,status).finally(()=>{button.disabled=false;});
  }) as HTMLButtonElement;
  share.append(button,status);
 }
 after.append(handoffHeading,...(share.childElementCount?[share]:[]),management,...(audiencePanel?[audiencePanel]:[]),overview,
  ...(show.headToHead?[headToHeadPanel(show.headToHead)]:[]),
  ...(crew.childElementCount>1?[crew]:[]),...crowdSections,
  ...(officialDispatch?[officialDispatch]:[]),
  ...(reactions.length||wrestlerPosts.length?[noise]:[]));
 if(show.bookingClass==="PREMIUM"&&openPress){
  const press=node("section","ppw-media-scrum");
  press.append(node("span","ppw-eyebrow","FROM THE PRESS ROOM"),
   node("h2","","Meet the Press"));
  const action=node("button","ppw-results-next") as HTMLButtonElement;
  labelPressAction(action,show.pressProgress);
  action.type="button";action.onclick=()=>openPress(action);
  press.append(action);after.append(press);
 }
 const goButton=(label:string,dest:1|2,className="ppw-results-next")=>
  control(label,className,()=>{
   changePage(dest);
   if(dest===2)handoffHeading.focus({preventScroll:true});
   else fullShowTab.focus({preventScroll:true});
  });
 const fullShowTab=goButton("Full show",1,"ppw-results-section-tab");
 const postShowTab=goButton("After the Bell",2,"ppw-results-section-tab");
 sections.append(fullShowTab,postShowTab);
 root.append(after);
 changePage=(index:1|2)=>{
  full.hidden=index!==1;
  after.hidden=index!==2;
  fullShowTab.setAttribute("aria-pressed",String(index===1));
  postShowTab.setAttribute("aria-pressed",String(index===2));
  sections.scrollIntoView({block:"start",behavior:"instant"});
 };
 fullShowTab.setAttribute("aria-pressed","true");
 postShowTab.setAttribute("aria-pressed","false");
 after.hidden=true;
}
function metric(value:string,caption:string){
 return append(node("div","ppw-result-pulse-stat"),
  node("strong","",value),node("span","",caption));
}

/** The review region begins empty; an existing article is never replaced. */
function insertRingsideEditorial(root:HTMLElement,show:CompletedShowView,copy:RingsideCopy){
 const region=root.querySelector<HTMLElement>(".ppw-ringside-dispatch");
 if(!region||region.dataset.showId!==show.showId||
  copy.slots.length!==show.entries.length||
  !copy.slots.every((slot,i)=>slot.slotId===show.entries[i]?.slotId))return;
 region.querySelector(".ppw-ringside-await")?.remove();
 region.dataset.aiStatus="ready";
 root.classList.add("ppw-editorial-ready");
 const status=region.querySelector(".ppw-ringside-ai-status");
 if(status)status.textContent="RINGSIDE ARTICLE · VERIFIED RECORD";
 const headline=region.querySelector(".ppw-final-bell-headline");
 if(headline)headline.textContent=copy.showHeadline;
 region.append(node("p","ppw-final-bell-paragraph",copy.opening));
 const full=root.querySelector<HTMLElement>('.ppw-results-page[data-page="full"]');
 if(full){
  const conclusion=node("section","ppw-ringside-conclusion");
  conclusion.append(node("span","ppw-eyebrow","FINAL WORD"),
   node("p","",copy.closing));
  full.append(conclusion);
 }
 for(const slot of copy.slots){
  const moment=Array.from(root.querySelectorAll<HTMLElement>(".ppw-ringside-moment"))
   .find(el=>el.dataset.slotId===slot.slotId);
  // The belt and medical headlines come straight from their specialist receipts.
  if(moment?.dataset.editorial==="angle"&&moment.dataset.category!=="CHAMPIONSHIP"&&moment.dataset.category!=="INJURY"&&
   moment?.dataset.category!=="PAYOFF"){
   const heading=moment?.querySelector("h3"),detail=moment?.querySelector("p");
   if(heading&&detail&&!/\b(?:the action unfolded|the intention was to)\b/i.test(slot.recap)){
    const lead=slot.recap.split(/\n\s*\n/)[0]?.trim();
    if(lead&&lead.length<=460){heading.textContent=slot.headline;detail.textContent=lead;}
   }
  }
 }
}
function renderSlotEditorial(entry:HTMLElement,slot:RingsideCopy["slots"][number],result:ShowResultEntry){
 const report=entry.querySelector(".ppw-ringside-slot");
 if(!report||report.getAttribute("data-editorial")==="ready")return;
 report.setAttribute("data-editorial","ready");
 const paragraphs=slot.recap.split(/\n\s*\n/).map(p=>p.trim()).filter(Boolean);
 const text=slot.headline+" "+slot.recap;
 report.replaceChildren(node("h3","ppw-ringside-slot-headline",slot.headline),
  ...paragraphs.map(paragraph=>node("p","ppw-ringside-slot-paragraph",paragraph)));
 report.after(...missingCertifiedResultFacts(result,text).map(fact=>node("p","ppw-ringside-audience-note",fact)));
}
function markRingsideFallback(root:HTMLElement,show:CompletedShowView){
 const region=root.querySelector<HTMLElement>(".ppw-ringside-dispatch");
 if(!region||region.dataset.showId!==show.showId)return;
 region.querySelector(".ppw-ringside-await")?.remove();
 region.dataset.aiStatus="fallback";
 const status=region.querySelector(".ppw-ringside-ai-status");
 if(status)status.textContent="RECORDED RESULT · OFFICIAL REPORT";
 const editorial=writeFinalBellEditorial(show);
 const header=region.querySelector(".ppw-final-bell-headline");
 if(header)header.textContent=editorial.headline;
 region.append(...editorial.paragraphs.map(paragraph=>node("p","ppw-final-bell-paragraph",paragraph)));
}
