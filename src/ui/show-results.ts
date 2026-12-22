import {darkMatchNote} from "./dark-match.js";
import {CROWD_SIGNS,type CrowdSign} from "../domain/rival-night.js";
import {bellCallMatch,bellCallPanel,playReport,type BellCall,type Playback} from "./ringside-playback.js";
import {arenaBroadcast} from "./arena-broadcast.js";
import {broadcastAngleStakesLine} from "../domain/broadcast-stakes.js";
import {describeMatchStakesOutcome} from "../domain/match-stakes.js";
import type {RightHandBrief} from "../domain/right-hand.js";
import {ppvPosterUrl} from "../domain/custom-ppv-poster.js";
import {posterImage,rememberCertifiedPoster} from "./custom-ppv-poster.js";
import {AFTER_BELL} from "../domain/booking-psychology.js";
import {formatTvRating} from "../domain/commercial-offers.js";
import {activateWorkspaceRoot} from "./workspace-root.js";
import {broadcastIntrosEnabled,cinematicOffer,playBroadcastIntro,type CinematicScope} from "./cinematic-player.js";
import {premiumIntro,televisionIntro} from "../domain/broadcast-intros.js";
import {readRingsideProgress,writeRingsideProgress} from "./ringside-progress.js";
import {backToTop} from "./back-to-top.js";
/** PPW Ringside: a results broadcast, not a spreadsheet of resolution receipts.
 * Player-authored finishes remain sovereign; editorial copy is derived from
 * verified scores, written stories and the original locked card.
 */
import type {PublicCompletedShow,PublicShowEntry} from "../db/public-completed-show.js";
import type {CompletedShowView,CompletedWeekShow,ShowResultEntry} from "../db/show-results-view.js";
import {segmentTemperature} from "../domain/segment-temperature.js";
import {certifiedPayoffLine}
 from "../domain/verified-programme-broadcast.js";
import type {NextStepDestination,PostShowNextStep} from "../domain/post-show-handoff.js";
import type {RingsideCopy} from "../domain/ringside-editorial.js";
import {createWrestlerPortrait} from "./wrestler-portrait.js";
import {writeFinalBellEditorial} from "../domain/show-broadcast-editorial.js";
import "./show-results.css";
import "./ringside-broadcast.css";
import {createResultsEdition,resultsPresentation} from "./results-presentation.js";
import {createBroadcastPackageFrame} from "./broadcast-package-frame.js";
import {createAnimatedEventPoster} from "./animated-event-poster.js";
import {eventPosterByStyle} from "../domain/event-poster-skins.js";
import {createStandardEventGraphic} from "./standard-event-graphic.js";
import {promotionBrand} from "./broadcast-identity.js";
import {createPromotionLogo,fictionalPromotionLogoSources} from "./promotion-logo.js";
import {isNoWinnerMatchFinish,MATCH_FINISH_LABELS} from "../simulation/legacy/match-finishes.js";
import {certifiedMatchFeature,missingCertifiedResultFacts,shortResultColour} from "../domain/show-result-colour.js";
import {broadcastShowPulse,certifiedAudienceFeedback,reviewCompletedEntry}
 from "../domain/show-broadcast-review.js";

const label=(s:string)=>s.replaceAll("_"," ").toLowerCase()
 .replace(/(^|\s)\S/g,x=>x.toUpperCase());
export function finishLabel(entry:Pick<ShowResultEntry,"outcome"|"type">):string{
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
export function node(tag:string,className:string,content=""):HTMLElement{
 const el=document.createElement(tag);el.className=className;
 if(content)el.textContent=content;return el;
}
export function append(parent:HTMLElement,...children:HTMLElement[]){
 parent.append(...children);return parent;
}
export function control(label:string,css:string,action:()=>void){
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
export function fractionalStars(rating:number){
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
  node("span","ppw-segment-score-detail","Angle execution · "+score.toFixed(2)+" / 5 · "+warmth.description));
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
 // Show Director draws the segment's billing, result, stars and crowd itself.
 // Keep the certified heading for focus, navigation and screen readers only.
 if(broadcast)summary.className="sd-entry-summary";
 const portraits=!broadcast&&entry.type==="MATCH"?matchPortraits(entry):null;
 if(portraits)summary.append(portraits);
 summary.append(trail);
 append(details,summary);
 const body=node("div","ppw-result-story");
 if(entry.type==="MATCH"&&!broadcast){
  const winners=entry.matchContext?.winnerNames??[];
  if(winners.length&&!portraits)body.append(node("p","ppw-result-verdict",
   winners.join(" & ")+(winners.length===1?" wins":" win")));
  else if(!winners.length&&(isNoWinnerMatchFinish(entry.outcome)||
   entry.outcome==="INJURY_STOPPAGE"&&entry.matchContext))
   body.append(node("p","ppw-result-verdict","No winner"));
 }
 if(!broadcast&&entry.type==="SEGMENT"&&typeof entry.segmentRatingStars==="number"){
  const thermometer=angleThermometer(entry.segmentRatingStars);
  if(thermometer)body.append(thermometer);
 }
 const narrative=node("div","ppw-ringside-slot");
 narrative.dataset.slotId=entry.slotId;
 // A paid full-show article may take considerably longer than the results
 // read. Keep the certified narrative available from the first render,
 // including when another request holds the editorial claim.
 if(broadcast){
  const text=entry.summary.trim()||shortResultColour(entry,show.showId);
  narrative.append(node("h3","sd-story-heading",entry.headline),
   ...text.split(/\n\s*\n/).map(paragraph=>node("p","",paragraph)));
 }else narrative.textContent=shortResultColour(entry,show.showId);
 append(body,narrative);
 // Show Director gathers the certified crowd and story notes in one panel.
 const notes=broadcast?node("div","sd-notes"):body;
 if(broadcast)body.append(notes);
 if(entry.segmentContext?.stakes)
  notes.append(node("p","ppw-ringside-audience-note",broadcastAngleStakesLine(entry.segmentContext.stakes)));
 const afterBell=entry.fallout?.afterBell;
 if(afterBell)append(notes,node("p","ppw-ringside-audience-note",afterBell.held?
  "Medical took priority over the booked post-match beat.":
  AFTER_BELL[afterBell.beat].text+" · "+afterBell.minutes+" min"));
 if(entry.programmeChapters?.some(chapter=>chapter.storyBeatLanded))
  notes.append(node("p","ppw-ringside-audience-note","Story beat landed"));
 if(entry.programmeChapters?.some(chapter=>chapter.storyContinued))
  notes.append(node("p","ppw-ringside-audience-note","The rivalry is far from over."));
 if(entry.programmeChapters?.some(chapter=>chapter.goHome))
  notes.append(node("p","ppw-ringside-audience-note","Go-home face-off"));
 if(entry.segmentContext?.certifiedReturn){
  const returned=entry.segmentContext.certifiedReturn;
  notes.append(node("p","ppw-ringside-audience-note",returned.basis==="CLEARED_INJURY"?
   returned.personName+" returned after recovering from injury":returned.basis==="EXILE"?
   returned.personName+" returned early from exile":
   returned.personName+" returned after "+returned.weeksAway+" weeks away"));
 }
 if(entry.segmentContext?.mysteryAttack&&entry.outcome==="HAPPENS")
  notes.append(node("p","ppw-ringside-audience-note","Identity unknown — attacker remained hidden"));
 if(entry.segmentContext?.certifiedReveal){
  const reveal=entry.segmentContext.certifiedReveal;
  notes.append(node("p","ppw-ringside-audience-note",reveal.attackerName+" revealed as the mystery attacker"));
 }
 if(entry.segmentContext?.scene?.purpose==="AUTHORITY_MAKES_MATCH"&&!entry.segmentContext.stakes&&entry.outcome==="HAPPENS")
  notes.append(node("p","ppw-ringside-audience-note",(entry.segmentContext.authorityName??"Management")+" made the match official"));
 if(entry.matchContext?.matchStakes){
  const stakes=entry.matchContext.matchStakes;
  notes.append(node("p","ppw-ringside-audience-note",stakes.label+" · "+describeMatchStakesOutcome({
   kind:stakes.kind,triggered:stakes.triggered,loserName:stakes.loserName})));
 }
 if(entry.matchContext?.contenderStakes){
  const stakes=entry.matchContext.contenderStakes;
  const winner=entry.matchContext.winnerNames.join(" & ");
  notes.append(node("p","ppw-ringside-audience-note",stakes.earned&&winner?
   "No. 1 contender: "+winner+" earned a shot at the "+stakes.championshipName+" within "+stakes.weeks+" weeks":
   "No. 1 contender eliminator for the "+stakes.championshipName+" ended without a challenger"));
 }
 const payoff=entry.programmeChapters?.map(certifiedPayoffLine).find(Boolean);
 if(payoff)append(notes,node("p","ppw-ringside-audience-note",payoff));
 if(entry.audienceReaction){
  const response=entry.audienceReaction;
  const feedback=certifiedAudienceFeedback(entry,show.entries.slice(0,Math.max(0,show.entries.indexOf(entry))));
  if(feedback)notes.append(node("p","ppw-ringside-audience-note",feedback));
  const investment=node("small","ppw-ringside-investment","Story investment · "+(response.investment>=70?"Strong":
   response.investment>=52?"Steady":"Low"));
  investment.title="Estimated engagement based on the buildup, stakes and crowd reaction.";
  investment.setAttribute("aria-description",investment.title);
  notes.append(investment);

 }
 if(broadcast&&!notes.childElementCount)notes.remove();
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
 const shows=node("nav","ppw-ringside-week");shows.setAttribute("aria-label","Shows this week");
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
export type ResultsPort={
 load():Promise<CompletedShowView>;
 posterSource?:(showId:string,poster:NonNullable<CompletedShowView["customPoster"]>)=>string;
 rightHand?():Promise<RightHandBrief|null>;
 commentary?():Promise<{status:"ready"|"pending"|"unavailable";review?:RingsideCopy}>;
 openPress?:(button:HTMLButtonElement)=>void;
 openNext?:(section:NextStepDestination,focus?:PostShowNextStep)=>void;
 openWrestler?:(personId:string)=>void;
 openProgrammes?:(personId:string)=>void;
 /** Set the mood of a rivalry's next chapter. Never touches the result. */
 bellCall?:(input:{programmeId:string;slotId:string;choice:BellCall})=>Promise<unknown>;
 navigation?:ResultsNavigation;
 cinematicScope?:CinematicScope;
 onRead?(show:CompletedShowView):void;
};
export async function mountShowResults(root:HTMLElement,port:ResultsPort){
 activateWorkspaceRoot(root,"ppw-results");
 const loading=node("p","ppw-muted","Opening show results…");
 root.replaceChildren(loading);
 try{
  // Results skins are retired: every completed show uses the Show Director
  // presentation, whatever legacy selection an account still holds.
  const show:CompletedShowView={...await port.load(),resultsSkin:null};
  if(!loading.isConnected)return;
  const art=show.customPoster;
  const customArt=art?posterImage(port.posterSource?.(show.showId,art)??ppvPosterUrl(art.promotionId,show.showId,art.id),art.fit,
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
export interface PublicWatchPort{
 scope?:CinematicScope;
 raiseSign?:(showId:string,sign:CrowdSign)=>Promise<unknown>;
}
export function renderPublicResults(root:HTMLElement,show:PublicCompletedShow,back:()=>void,backLabel:string,
 watch:PublicWatchPort={}){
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
 renderResultsReport(root,result,{load:async()=>result,cinematicScope:watch.scope,navigation:{back,backLabel}},undefined,show.entries,
  show.sign===undefined||!watch.raiseSign?undefined:{current:show.sign,raise:sign=>watch.raiseSign!(show.showId,sign)});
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

type SignPort={current:CrowdSign|null;raise:(sign:CrowdSign)=>Promise<unknown>};
function crowdSignPicker(port:SignPort,promotion:string){
 const panel=node("section","ppw-crowd-signs");
 panel.setAttribute("aria-label","Hold up a sign");
 const status=node("p","ppw-muted",port.current?"Your sign is up. "+promotion+" will see it with their results.":
  promotion+" will see it with their results. One sign a show.");
 status.setAttribute("role","status");
 const list=node("div","ppw-crowd-sign-list");
 const buttons=(Object.keys(CROWD_SIGNS) as CrowdSign[]).map(sign=>{
  const button=control(CROWD_SIGNS[sign],"ppw-crowd-sign",()=>{
   for(const other of buttons)other.disabled=true;
   void port.raise(sign).then(()=>{
    for(const other of buttons)other.setAttribute("aria-pressed",String(other===button));
    status.textContent="Your sign is up. "+promotion+" will see it with their results.";
   }).catch(error=>{status.textContent=error instanceof Error?error.message:"The sign didn't go up. Try again.";})
    .finally(()=>{for(const other of buttons)other.disabled=false;});
  });
  button.setAttribute("aria-pressed",String(port.current===sign));
  return button;
 });
 list.append(...buttons);
 panel.append(node("h2","ppw-broadcast-section-title","Hold up a sign"),status,list);
 return panel;
}
/** A rival's show opens unspoiled. Results come one at a time, or all at once. */
function mountPublicWatch(full:HTMLElement,timeline:HTMLElement,toTop:HTMLElement,show:CompletedShowView,
 entries:readonly PublicShowEntry[],scope:CinematicScope|undefined,signs?:SignPort){
 const progress=readRingsideProgress(scope,show.showId);
 let count=0;
 const add=()=>{
  const entry=entries[count++]!,card=renderPublicEntry(entry);
  card.dataset.slotId=entry.slotId;timeline.append(card);return card;
 };
 const stage=node("section","ppw-public-stage");
 const finish=()=>{
  while(count<entries.length)add();
  stage.remove();timeline.hidden=false;
  full.prepend(publicSummaryStrip(show));
  if(!entries.length)timeline.append(node("p","ppw-muted","Nothing was on this card."));
  else if(signs)timeline.after(crowdSignPicker(signs,show.promotionName??"They"));
  toTop.hidden=entries.length===0;
  writeRingsideProgress(scope,show.showId,{revealed:count,full:true});
 };
 full.append(timeline,stage);
 if(!entries.length||progress.full)return finish();
 while(count<Math.min(progress.revealed,entries.length-1))add();
 const upcoming=()=>{
  const entry=entries[count]!,match=entry.type==="MATCH",last=count===entries.length-1;
  const title=match?entry.headline:"Something is about to happen";
  const reveal=control(match?"Ring the bell":"Roll it","ppw-results-next",()=>{
   const card=add();timeline.hidden=false;
   writeRingsideProgress(scope,show.showId,{revealed:count,full:count===entries.length});
   if(count===entries.length)finish();else upcoming();
   card.focus({preventScroll:true});card.scrollIntoView({block:"start",behavior:"instant"});
  });
  timeline.hidden=count===0;
  stage.replaceChildren(node("p","ppw-eyebrow",(last&&match?"Main event · ":"")+"Segment "+(count+1)+" of "+entries.length),
   node("h2","ppw-public-stage-title",title),
   ...(!count?[node("p","ppw-muted","Watch it the way the crowd did. Nothing is given away until the bell.")]:[]),
   reveal,control("Go straight to the results","ppw-ringside-text-button",()=>{
    finish();full.scrollIntoView({block:"start",behavior:"instant"});
   }));
 };
 upcoming();
}

function publicSummaryStrip(show:CompletedShowView){
 const strip=node("section","ppw-public-summary");
 strip.setAttribute("aria-label","Show summary");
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
 strip.append(tile("THE CARD",
  show.matchCount+(show.matchCount===1?" match":" matches")+" · "+
  show.angleCount+(show.angleCount===1?" angle":" angles")));
 return strip;
}

function renderResultsReport(root:HTMLElement,show:CompletedShowView,port:ResultsPort,
 customArt?:HTMLImageElement,publicEntries?:readonly PublicShowEntry[],signs?:SignPort){
 const {navigation,cinematicScope}=port;
 const isPublic=Boolean(publicEntries);
 const poster=isPublic?null:applyResultsPresentation(root,show);
 if(isPublic){
  root.classList.remove("ppw-editorial-ready");
  delete root.dataset.premiumPoster;
  delete root.dataset.resultsSkin;
 }
 const arena=isPublic?undefined:arenaBroadcast(show);
 const skin=isPublic?null:resultsPresentation(show.resultsSkin);
 const opening=arena&&!skin&&!poster&&!customArt&&!show.broadcastPackage?
  arena.opening():showOpening(show,poster,customArt,isPublic);
 const intro=node("div","ppw-v22-ringside-intro");
 intro.append(resultsMasthead(show,isPublic),opening);
 if(skin)intro.append(createResultsEdition(skin,"card",show));
 if(isPublic)intro.append(node("p","ppw-industry-privacy",
  "Published results include the outcomes. Private reports and future creative remain private."));
 const top=resultsHeader(navigation),related=weekNavigation(show,navigation);
 const sections=node("nav","ppw-results-sections");
 sections.setAttribute("aria-label","Show report sections");
 const full=node("section","ppw-results-page"+(isPublic?" ppw-public-results":""));full.dataset.page="full";
 const timeline=node("section","ppw-result-timeline");
 timeline.append(node("h2","ppw-broadcast-section-title","Full show"));
 if(arena)timeline.firstElementChild!.classList.add("sd-full-heading");
 const entries=new Map<string,HTMLElement>();
 const commentary={status:"loading" as "loading"|"ready"|"pending"|"unavailable",copy:undefined as RingsideCopy|undefined};
 let started=false,fullyRevealed=false;
 const toTop=backToTop(top.querySelector("h1")!);
 toTop.hidden=true;
 if(isPublic){
  mountPublicWatch(full,timeline,toTop,show,publicEntries!,cinematicScope,signs);
  root.replaceChildren(top,intro,full,toTop);
  return;
 }
 const stage=node("div","ppw-arena-stage");
 const progress=readRingsideProgress(cinematicScope,show.showId);
 const liveStatus=node("p","ppw-ringside-reveal-status"+(arena?" sd-reveal-status":""));
 liveStatus.setAttribute("role","status");
 const revealActions=node("div","ppw-ringside-experience-actions");
 const next=control("Reveal next segment","ppw-results-next",startProgressiveResults);
 revealActions.append(next);
 const watch=control("Watch the match","ppw-results-next",startPlayback);
 watch.hidden=true;
 let playback:Playback|null=null;
 // Only a segment revealed live, in order, gets an after-the-bell call.
 const bellCall=arena&&port.bellCall?bellCallMatch(show.entries):null;
 if(arena)revealActions.prepend(watch);
 const revealProgress=skin?document.createElement("progress"):null;
 if(revealProgress){
  revealProgress.className="ppw-report-reveal-progress";
  revealProgress.max=Math.max(1,show.entries.length);
  revealProgress.setAttribute("aria-label","Segments revealed");
 }
 const actions=arena?arena.wrap(revealActions):revealActions;
 if(show.darkMatch)full.append(darkMatchNote(show.darkMatch));
 full.append(timeline,stage,liveStatus,...(revealProgress?[revealProgress]:[]),actions);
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
    if(waiting)waiting.textContent="The results are ready. Reopen this report later for the editorial.";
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
  if(arena){
   details.classList.add("sd-entry");
   const story=details.querySelector(".ppw-result-story")!;
   const report=arena.result(entry,finishLabel(entry),count,first);
   story.prepend(report);
  }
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
  actions.remove();liveStatus.remove();revealProgress?.remove();
  toTop.hidden=show.entries.length===0;
  let requestedPage:1|2=1;
  let selectPage:((index:1|2)=>void)|undefined;
  const select=(index:1|2)=>{requestedPage=index;selectPage?.(index);};
  if(arena){
   const summary=arena.finalBell(finishLabel,slotId=>{
    const moment=entries.get(slotId);
    if(moment instanceof HTMLDetailsElement)moment.open=true;
    moment?.querySelector<HTMLElement>("summary")?.focus({preventScroll:true});
    (moment?.querySelector<HTMLElement>(".sd-report")??moment)?.scrollIntoView({block:"start",behavior:"instant"});
   },()=>select(2));
   summary.querySelector<HTMLElement>(".sd-summary")!.tabIndex=-1;
   full.insertBefore(summary,timeline);
  }
  const fullTab=control("Full show","ppw-results-section-tab",()=>select(1));
  fullTab.setAttribute("aria-pressed","true");
  const afterTab=control("After the Bell","ppw-results-section-tab",()=>select(2));
  afterTab.setAttribute("aria-pressed","false");
  // Show Director moves between pages from the Final Bell and After the Bell.
  if(!arena)sections.append(fullTab,afterTab);
  void import("./show-results-analysis.js").then(({mountCompletedContent})=>{
   if(!full.isConnected)return;
   selectPage=mountCompletedContent(root,show,port,full,timeline,sections,entries,fullTab,afterTab,arena);
   if(requestedPage===2)selectPage(2);
   root.append(toTop);
   updateEditorial();
  }).catch(()=>{
   if(full.isConnected)sections.append(node("p","ppw-error","After the Bell could not open. Reopen the show to retry."));
  });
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
  // The ringside report is usually ready by the time the first match is under way.
  void readEditorial();
  if(!count&&phase==="ready"){
   intro.hidden=true;phase="arena";next.textContent="Continue";
   stage.replaceChildren(arena.arena());
  }else{
   const walkout=phase!=="entrance"?arena.entrance(show.entries[count]!,count):null;
   phase=walkout?"entrance":"bill";
   next.textContent=walkout?"Continue":"Reveal result";
   watch.hidden=!!walkout||!playbackText(show.entries[count]!);
   watch.textContent=show.entries[count]!.type==="MATCH"?"Watch the match":"Watch the scene";
   next.classList.toggle("ppw-ringside-secondary",!watch.hidden);
   stage.replaceChildren(walkout??arena.bill(show.entries[count]!,count));
  }
  stage.scrollIntoView({block:"start",behavior:"instant"});
 }
 /** The ringside report word for word when it has arrived, or the certified account. */
 function playbackText(entry:ShowResultEntry){
  return commentary.copy?.slots.find(slot=>slot.slotId===entry.slotId)?.recap.trim()||entry.summary.trim();
 }
 function startPlayback(){
  const entry=show.entries[count];
  if(!arena||!entry||phase!=="bill")return;
  watch.hidden=true;next.classList.remove("ppw-ringside-secondary");
  next.textContent="Skip to the result";
  actions.classList.add("sd-playing");
  playback=playReport(entry,playbackText(entry),()=>{next.textContent="See the result";});
  stage.replaceChildren(arena.live(entry,count,playback.element));
  stage.scrollIntoView({block:"start",behavior:"instant"});
 }
 function startProgressiveResults(){
  if(phase==="bill"){
   playback?.stop();playback=null;actions.classList.remove("sd-playing");watch.hidden=true;next.classList.remove("ppw-ringside-secondary");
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
   if(arena&&bellCall&&details.dataset.slotId===bellCall.slotId)
    details.after(arena.wrap(bellCallPanel(choice=>port.bellCall!({programmeId:bellCall.programmeId,slotId:bellCall.slotId,choice}))));
  }
  const completeShow=count===show.entries.length;
  writeRingsideProgress(cinematicScope,show.showId,{revealed:count,full:completeShow,introHandled:true});
  if(completeShow){
   complete();port.onRead?.(show);
   if(skip)focus=timeline.querySelector("h2")??undefined;
   else if(arena&&focus){
    const finalBell=full.querySelector<HTMLElement>(".sd-summary");
    if(finalBell){
     const summaryButton=control("Show summary","ppw-results-next sd-view-summary",()=>{
      finalBell.focus({preventScroll:true});
      finalBell.scrollIntoView({block:"start",behavior:"instant"});
     });
     entries.get(show.entries[count-1]!.slotId)?.after(arena.wrap(summaryButton));
    }
   }
  }else{showProgress();void readEditorial();}
  if(focus){
   if(focus.tagName==="H2")focus.tabIndex=-1;
   focus.focus({preventScroll:true});
   const report=focus.closest(".sd-entry")?.querySelector<HTMLElement>(".sd-report");
   (report??focus).scrollIntoView({block:"start",behavior:"instant"});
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
 if(status)status.textContent="RINGSIDE ARTICLE";
 const headline=region.querySelector(".ppw-final-bell-headline");
 if(headline)headline.textContent=copy.showHeadline;
 region.append(node("p","ppw-final-bell-paragraph",copy.opening));
 const full=region.closest(".sd-after")?region:root.querySelector<HTMLElement>('.ppw-results-page[data-page="full"]');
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
 if(status)status.textContent="OFFICIAL RESULT";
 const editorial=writeFinalBellEditorial(show);
 const header=region.querySelector(".ppw-final-bell-headline");
 if(header)header.textContent=editorial.headline;
 region.append(...editorial.paragraphs.map(paragraph=>node("p","ppw-final-bell-paragraph",paragraph)));
}
