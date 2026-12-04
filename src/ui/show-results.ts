import {ppvPosterUrl} from "../domain/custom-ppv-poster.js";
import {posterImage,rememberCertifiedPoster} from "./custom-ppv-poster.js";
import {AFTER_BELL} from "../domain/booking-psychology.js";
import {GORILLA_AUDIBLE_LABELS} from "../domain/gorilla-position.js";
import {formatTvRating} from "../domain/commercial-offers.js";
import {tvAudienceContext} from "../domain/show-audience.js";
import {audienceResponseNote,audienceTasteLabel,performerCrowdNote} from "../domain/audience-reaction.js";
import {activateWorkspaceRoot} from "./workspace-root.js";
import {cinematicOffer,type CinematicScope} from "./cinematic-player.js";
import {readRingsideProgress,writeRingsideProgress} from "./ringside-progress.js";
import {arenaPulseArt} from "./arena-pulse-media.js";
/** PPW Ringside: a results broadcast, not a spreadsheet of resolution receipts.
 * Player-authored finishes remain sovereign; editorial copy is derived from
 * verified scores, written stories and the original locked card.
 */
import type {CompletedShowView,CompletedWeekShow,ShowResultEntry} from "../db/show-results-view.js";
import {projectShowBreakdown} from "./show-breakdown.js";
import {segmentTemperature} from "../domain/segment-temperature.js";
import {programmeManagementNote,certifiedPayoffLine}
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
import {projectHotTagShowWrestlerPosts} from "../domain/hot-tag-wrestler-voice.js";
import {HOT_TAG_NAME,HOT_TAG_TAGLINE} from "../domain/hot-tag-news.js";
import "./territory-results-skin.css";
import "./fight-night-results-skin.css";
import "./underground-zine-results-skin.css";
import "./retro-booker-results-skin.css";
import "./results-skin-contrast.css";
import "./show-results.css";
import "./ringside-broadcast.css";
import {createBroadcastPackageFrame} from "./broadcast-package-frame.js";
import {createAnimatedEventPoster} from "./animated-event-poster.js";
import {eventPosterByStyle} from "../domain/event-poster-skins.js";
import {eventArtworkSource} from "./event-artwork.js";
import {matchOfTheNight,showCrowdFlow} from "../domain/show-crowd-flow.js";
import {isNoWinnerMatchFinish,MATCH_FINISH_LABELS} from "../simulation/legacy/match-finishes.js";
import {replayVerifiedMatchFinish} from "../domain/show-finish-replay.js";
import {certifiedMatchFeature,shortResultColour} from "../domain/show-result-colour.js";
import {broadcastShowPulse,reviewCompletedEntry}
 from "../domain/show-broadcast-review.js";

const label=(s:string)=>s.replaceAll("_"," ").toLowerCase()
 .replace(/(^|\s)\S/g,x=>x.toUpperCase());
function finishLabel(entry:ShowResultEntry):string{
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
export type ResultsNavigation={fullResults?:boolean;onReplay?:()=>void;weekShows?:readonly CompletedWeekShow[];openShow?:(showId:string)=>void;openArchive?:()=>void;back?:()=>void};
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
function matchPortraits(entry:ShowResultEntry):HTMLElement|null{
 const sides=entry.matchContext?.sideParticipants;
 if(entry.type!=="MATCH"||!sides?.length)return null;
 const strip=node("div","ppw-result-lineup");
 strip.setAttribute("aria-label","Match competitors");
 if(sides.length>=3&&sides.every(side=>side.length===1))strip.dataset.individualField="true";
 for(const [index,side] of sides.slice(0,4).entries()){
  if(index&&strip.dataset.individualField!=="true"){
   const versus=node("span","ppw-result-vs","VS");
   versus.setAttribute("aria-hidden","true");strip.append(versus);
  }
  const group=node("div","ppw-result-team");
  for(const person of side.slice(0,3)){
   const competitor=node("div","ppw-result-competitor");
   const photoWell=node("span","ppw-result-photo");
   const fallback=node("span","ppw-result-photo-fallback",
    person.name.trim().split(" ").slice(0,2).map(x=>x[0]?.toUpperCase()??"").join(""));
   photoWell.append(fallback);
   const photo=createWrestlerPortrait(person.name,140,person.personId);
   if(photo){
    photo.addEventListener("load",()=>{fallback.hidden=true;});
    photo.addEventListener("error",()=>{photo.remove();fallback.hidden=false;});
    photoWell.append(photo);
   }
   competitor.append(photoWell,node("span","ppw-result-competitor-name",person.name));
   if(entry.matchContext?.winnerNames.includes(person.name)){
    competitor.dataset.winner="true";competitor.append(node("small","ppw-pulse-winner","WINNER"));
   }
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
function crowdMeter(value:number){
 const row=node("div","ppw-pulse-crowd-meter");
 row.setAttribute("role","meter");row.setAttribute("aria-label","Certified crowd response");
 row.setAttribute("aria-valuemin","0");row.setAttribute("aria-valuemax","100");row.setAttribute("aria-valuenow",String(value));
 const track=node("span","ppw-pulse-crowd-track");
 const fill=node("span","ppw-pulse-crowd-fill");
 fill.style.width=Math.max(0,Math.min(100,value))+"%";track.append(fill);
 row.append(node("span","","Crowd"),track,node("strong","",Math.round(value)+"/100"));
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
/** Grounded bridges make the card read like one event when Groq is unavailable.
 * These use only completed card facts, never invent a wrestler's actions. */
function transitionFor(entries:ShowResultEntry[],index:number,showName:string):string{
 const current=entries[index]!,previous=index?entries[index-1]:null;
 const competitors=current.matchContext?.sides.flat().join(", ")??"the competitors";
 if(!previous)return current.type==="MATCH"?
  showName+" opened with a contest featuring "+competitors+".":
  showName+" opened with "+current.headline.toLowerCase()+".";
 if(current.type==="MATCH"){
  const openers=previous.type==="SEGMENT"?
   ["The talking was done; now it was time for "+competitors+".",
    "That set the scene. Next came a contest featuring "+competitors+"."]:
   ["There was more wrestling to come, with "+competitors+" up next.",
    "The bell rang again, and "+competitors+" stepped into the spotlight."];
  return openers[index%openers.length]!;
 }
 return previous.type==="MATCH"?
  ["There was barely time to digest that finish before the next chapter unfolded.",
   "Wrestling gave way to the next twist in the evening's story."][index%2]!:
  ["And the drama didn't stop there.","The stories kept moving between the bells."][index%2]!;
}
function renderCertifiedEntry(entry:ShowResultEntry,show:CompletedShowView,cinematicScope?:CinematicScope){
 const review=reviewCompletedEntry(entry,show.showId);
 const details=document.createElement("details");
 details.className="ppw-result-entry "+(entry.type==="MATCH"?
  "ppw-result-match":"ppw-result-angle")+
  " ppw-tone-"+review.tone.toLowerCase();
 details.open=true;
 const summary=document.createElement("summary");
 const meta=node("span","ppw-result-meta");
 append(meta,node("span","ppw-result-category",
  entryIcon(entry)+"  "+review.tag.toUpperCase()),
  node("span","ppw-result-meter",String(Math.round(entry.crowdResponse))+" / 100"));
 if(entry.matchContext?.isMainEvent)
  append(meta,node("span","ppw-result-main-event","MAIN EVENT"));
 if(entry.fallout?.ratingStars!==undefined)
  append(meta,node("span","ppw-result-rating",
   "★ "+entry.fallout.ratingStars.toFixed(2)+" / 5"));
 if(entry.type==="SEGMENT"&&typeof entry.segmentRatingStars==="number"){
  const warmth=segmentTemperature(entry.segmentRatingStars);
  if(warmth){
   const tag=node("span","ppw-result-angle-grade ppw-segment-temperature",
    "ANGLE · "+warmth.label.toUpperCase());
   tag.dataset.temperature=warmth.tone;
   tag.title="Certified segment execution · "+entry.segmentRatingStars.toFixed(2)+" / 5";
   append(meta,tag);
  }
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
 const portraits=matchPortraits(entry);
 if(portraits)summary.append(portraits);
 summary.append(trail);
 append(details,summary);
 const body=node("div","ppw-result-story");
 if(entry.type==="MATCH"&&typeof entry.fallout?.ratingStars==="number"){
  const verdict=node("section","ppw-pulse-official-result");
  const copy=node("div","ppw-pulse-verdict-copy");
  copy.append(node("small","","OFFICIAL RESULT"));
  const winners=entry.matchContext?.winnerNames??[];
  if(winners.length)copy.append(node("strong","ppw-result-verdict",winners.join(" & ")+(winners.length===1?" wins":" win")));
  else if(isNoWinnerMatchFinish(entry.outcome)||
   entry.outcome==="INJURY_STOPPAGE"&&entry.matchContext)
   copy.append(node("strong","ppw-result-verdict","No winner"));
  copy.append(node("span","",finishLabel(entry)));
  const rating=node("div","ppw-pulse-rating");
  rating.append(fractionalStars(entry.fallout.ratingStars),node("span","",entry.fallout.ratingStars.toFixed(2)+" / 5"));
  verdict.append(copy,rating);body.append(verdict);
 }
 if(entry.type==="SEGMENT"&&typeof entry.segmentRatingStars==="number"){
  const thermometer=angleThermometer(entry.segmentRatingStars);
  if(thermometer)body.append(thermometer);
 }
 const narrative=node("div","ppw-ringside-slot");
 narrative.dataset.slotId=entry.slotId;
 // A paid full-show article may take considerably longer than the results
 // read. Keep the certified narrative available from the first render,
 // including when another request holds the editorial claim.
 narrative.textContent=shortResultColour(entry,show.showId);
 append(body,narrative);
 const afterBell=entry.fallout?.afterBell;
 if(afterBell)append(body,node("p","ppw-ringside-audience-note",afterBell.held?
  "Medical took priority over the booked post-match beat.":
  AFTER_BELL[afterBell.beat].text+" · "+afterBell.minutes+" min"));
 const payoff=entry.programmeChapters?.map(certifiedPayoffLine).find(Boolean);
 if(payoff)append(body,node("p","ppw-ringside-audience-note",payoff));
 if(entry.managerSupport&&Math.abs(entry.managerSupport.impact)>=.5){
  const support=entry.managerSupport;
  const names=entry.performerIdentities??[];
  const guide=names.find(p=>p.personId===support.managerId),client=names.find(p=>p.personId===support.clientId);
  if(guide&&client)append(body,node("p","ppw-ringside-audience-note",support.impact>0?
   guide.ringName+" helped "+client.ringName+" connect with the crowd.":
   guide.ringName+" and "+client.ringName+" struggled to find a rhythm together."));
 }
 if(entry.audienceReaction){
  const response=entry.audienceReaction;
  append(body,node("p","ppw-ringside-audience-note",audienceResponseNote(response)),
   node("small","ppw-ringside-investment",(response.investment>=70?"Strong":
    response.investment>=52?"Steady":"Low")+" crowd investment"));
  for(const reaction of (response.performers??[]).slice(0,2)){
   const person=entry.performerIdentities?.find(p=>p.personId===reaction.personId);
   if(person)append(body,node("p","ppw-ringside-audience-note",
    person.ringName+" · "+performerCrowdNote(reaction.kind)));
  }
 }
 // The narrative already tells the authenticated, ordered angle script.
 // Do not show a second, mechanical on-screen moments panel.
 // Official finish remains verifiable without repeating the result in a huge box.
 const finish=replayVerifiedMatchFinish(entry);
 if(finish){
  const finishNotes=document.createElement("details");
  finishNotes.className="ppw-verified-finish-details ppw-finish-"+finish.tone.toLowerCase();
  finishNotes.open=true; // Offline fallback if the editorial isn't ready.
  finishNotes.append(node("summary","","Official finish · "+finish.title),
   node("p","ppw-finish-description",finish.description));
  body.append(finishNotes);
 }
 if(review.bulletins.length){
  append(body,node("h3","ppw-result-fallout-title","CONFIRMED FALLOUT"));
  const bullets=document.createElement("ul");bullets.className="ppw-result-fallout";
  for(const bulletin of review.bulletins)
   append(bullets,node("li","",bulletin));
  append(body,bullets);
 }
 body.append(crowdMeter(entry.crowdResponse));
 if(entry.type==="MATCH"&&entry.matchContext?.winnerNames.length&&typeof entry.fallout?.ratingStars!=="number")
  append(body,node("p","ppw-result-verdict",
   "WINNER  ·  "+entry.matchContext.winnerNames.join(" & ")));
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
 copy.append(node("span","ppw-eyebrow","PPW / BROADCAST CENTRE"),node("h1","","Ringside"));
 if(navigation?.openArchive)copy.append(control("Tape Library →","ppw-v22-ringside-archive",navigation.openArchive));
 top.append(copy);
 if(navigation?.back){
  const back=control("‹","ppw-v22-ringside-back",navigation.back);
  back.setAttribute("aria-label","Back to previous screen");
  top.append(back);
 }
 return top;
}

function weekNavigation(show:CompletedShowView,navigation?:ResultsNavigation){
 const related=(show.weekShows??navigation?.weekShows)?.filter(item=>item.year===show.year&&item.week===show.week)??[];
 const shows=node("nav","ppw-ringside-week");shows.setAttribute("aria-label","Certified shows this week");
 if(navigation?.openShow&&related.length){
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
 const effectiveSkin=show.resultsSkin;
 if(poster&&!effectiveSkin)root.dataset.premiumPoster=poster.style.toLowerCase().replaceAll("_","-");
 else delete root.dataset.premiumPoster;
 if(effectiveSkin==="TERRITORY_TV")root.dataset.resultsSkin="territory-tv";
 else if(effectiveSkin==="FIGHT_NIGHT")root.dataset.resultsSkin="fight-night";
 else if(effectiveSkin==="UNDERGROUND_ZINE")root.dataset.resultsSkin="underground-zine";
 else if(effectiveSkin==="RETRO_BOOKER_02")root.dataset.resultsSkin="retro-booker-02";
 else delete root.dataset.resultsSkin;
 return poster;
}

function resultsMasthead(show:CompletedShowView,full=false){
 const masthead=node("section","ppw-ringside-masthead");
 const showType=show.bookingClass==="PREMIUM"?"PPV":show.audience?.format==="TV"?"TV":"Live event";
 masthead.append(node("span","ppw-ringside-certification","Certified · "+showType),
  node("span","","Y"+show.year+" · W"+show.week));
 if(full)masthead.append(node("strong","ppw-ringside-crowd",Math.round(show.crowdResponse)+"/100 crowd"));
 return masthead;
}

function showOpening(show:CompletedShowView,poster:ReturnType<typeof eventPosterByStyle>,includeCard:boolean,customArt?:HTMLImageElement){
 let premiumOpening:HTMLElement|null=null;
 let televisionOpening:HTMLElement|null=null;
 // A permanent television identity, before the actual Results Skin report.
 // The certified narrative, manager analysis and results are untouched.
 if(poster){
  // A settled PPV cannot still be advertising an unannounced card.
  // Name participants only when the locked show certified a main event.
  const main=includeCard?show.entries.find(entry=>
   entry.type==="MATCH"&&entry.matchContext?.isMainEvent):undefined;
  const sides=main?.matchContext?.sides.filter(side=>side.length>0)
   .map(side=>side.join(" & "));
  const mainEvent=sides&&sides.length>=2?sides.join(" vs "):null;
  const opening=createAnimatedEventPoster({
   style:poster.style,eventName:show.showName??"Premium event",
   promotionName:show.promotionName??"PPW",compact:true,
   mainEvent,completed:true
  });
  if(opening){
   const wrap=node("section","ppw-results-event-poster");
   wrap.append(opening);premiumOpening=wrap;
  }
 }else if(show.bookingClass!=="PREMIUM"&&show.broadcastPackage){
  const opening=createBroadcastPackageFrame({style:show.broadcastPackage,kind:"OPEN",
   promotion:show.promotionName??"PPW",show:show.showName??"Weekly show",
   televised:show.audience?.format==="TV"});
  if(opening){
   const wrap=node("section","ppw-tv-opening-wrap");
   wrap.append(opening);televisionOpening=wrap;
  }
 }
 if(!premiumOpening&&!televisionOpening){
  const identity=node("header","ppw-results-show-intro ppw-ringside-marquee");
  if(show.bookingClass==="PREMIUM")identity.classList.add("ppw-results-premium-intro");
  const art=document.createElement("img");
  art.className="ppw-ringside-event-art";art.alt="";art.decoding="async";
  art.src=eventArtworkSource(show.showName??"",show.promotionName??"",show.bookingClass==="PREMIUM");
  identity.append(art);
  const name=node("div","ppw-ringside-event-name");
  name.append(node("p","",show.promotionName??"PPW"),
   node("h1","",show.showName??"The completed show"));
  identity.append(name);
  // Standard broadcasts use their real event artwork, not a fictitious video or purchased package.
  televisionOpening=identity;identity.classList.add("ppw-v22-standard-opening");
 }
 let opening=premiumOpening??televisionOpening;
 if(opening&&customArt){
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
 let stopOpening=()=>{};
 if(opening){
  opening.classList.add("ppw-ringside-opening");
  const play=control("Play show opening","ppw-ringside-text-button ppw-ringside-play",()=>{
   if(opening.dataset.playing){stopOpening();return;}
   opening.dataset.playing="true";
   play.textContent="Stop show opening";
  });
  stopOpening=()=>{delete opening.dataset.playing;play.textContent="Play show opening";};
  opening.append(play);
 }
 return {opening,stopOpening};
}

function renderRingsideExperience(root:HTMLElement,show:CompletedShowView,navigation:ResultsNavigation|undefined,
 scope:CinematicScope|undefined,saved:number,onReveal:(number:number)=>void,onFull:()=>void,replay:boolean,customArt?:HTMLImageElement){
 const poster=applyResultsPresentation(root,show);
 const top=resultsHeader(navigation);
 const shows=weekNavigation(show,navigation);
 const intro=node("div","ppw-v22-ringside-intro");
 intro.append(resultsMasthead(show));
 const {opening,stopOpening}=showOpening(show,poster,false,customArt);
 if(opening)intro.append(opening);
 const panel=node("section","ppw-ringside-experience");
 const heading=node("h2","","From the opening bell");
 heading.tabIndex=-1;panel.append(heading);
 const guidance=node("p","ppw-muted","Follow the certified card from the opening bell. Reveal each result when you’re ready.");
 panel.append(guidance);
 const card=node("div","ppw-result-timeline");
 const status=node("p","ppw-ringside-reveal-status");
 status.setAttribute("role","status");
 const actions=node("div","ppw-ringside-experience-actions");
 const full=control("View full results","ppw-ringside-text-button",onFull);
 let revealed=Math.min(saved,show.entries.length);
 let rendered=0;
 function appendEntry(){
  const entry=show.entries[rendered]!;
  card.append(node("p","ppw-show-transition",transitionFor(show.entries,rendered,show.showName??"The show")));
  const details=renderCertifiedEntry(entry,show,scope);
  details.dataset.slotId=entry.slotId;
  card.append(details);
  rendered++;
  return details;
 }
 const advance=control("","ppw-results-next",()=>{
  if(rendered===show.entries.length){onFull();return;}
  let result:HTMLElement|undefined;
  if(rendered<revealed){
   while(rendered<revealed)result=appendEntry();
  }else{
   result=appendEntry();
   revealed=rendered;
   onReveal(revealed);
  }
  stopOpening();
  guidance.remove();
  updateControls();
  if(result){
   const summary=result.querySelector("summary");
   summary?.focus({preventScroll:true});
   summary?.scrollIntoView({block:"start",behavior:"instant"});
  }
 });
 function updateControls(){
  if(!show.entries.length){status.textContent="This show has no recorded card items.";advance.hidden=true;return;}
  status.textContent=rendered+" of "+show.entries.length+" card "+(show.entries.length===1?"item":"items")+" revealed";
  advance.textContent=rendered===show.entries.length?"Read the full report":
   rendered<revealed?"Resume Ringside":rendered===0?"Reveal opening segment":"Reveal next segment";
  full.hidden=rendered===show.entries.length;
 }
 updateControls();
 if(show.entries.length)advance.textContent=revealed?"Resume Ringside":"Experience Ringside";
 actions.append(advance,full);
 panel.append(card,status,actions);
 root.replaceChildren(top,...(shows.childElementCount?[shows]:[]),intro,panel);
 if(replay){
  heading.focus({preventScroll:true});
  window.scrollTo({top:0,behavior:"instant"});
 }
}

/** One async bounded read. Filtering, opening reviews and highlights never refetch. */
export async function mountShowResults(root:HTMLElement,port:{
 load():Promise<CompletedShowView>;
 commentary?():Promise<{status:"ready"|"pending"|"unavailable";review?:RingsideCopy}>;
 openPress?:(button:HTMLButtonElement)=>void;
 openNext?:(section:NextStepDestination,focus?:PostShowNextStep)=>void;
 openRatings?():void;
 openWrestler?:(personId:string)=>void;
 openProgrammes?:(personId:string)=>void;
 navigation?:ResultsNavigation;
 cinematicScope?:CinematicScope;
}){
 activateWorkspaceRoot(root,"ppw-results");
 root.replaceChildren(node("p","ppw-muted","Preparing the ringside report…"));
 try{
  const show=await port.load();
  if(!root.isConnected)return;
  const art=show.customPoster;
  const customArt=art?posterImage(ppvPosterUrl(art.promotionId,show.showId,art.id),art.fit,
   (show.showName??"PPV")+" poster"):undefined;
  let progress=readRingsideProgress(port.cinematicScope,show.showId);
  let commentary:ReturnType<NonNullable<typeof port.commentary>>|undefined;
  let activeReport:Element|null=null;
  function remember(revealed:number,full:boolean){
   progress={revealed,full};
   writeRingsideProgress(port.cinematicScope,show.showId,progress);
  }
  function experience(replay=false){
   activeReport=null;
   if(replay){remember(0,false);port.navigation?.onReplay?.();}
   renderRingsideExperience(root,show,port.navigation,port.cinematicScope,progress.revealed,
    revealed=>remember(revealed,false),()=>fullResults(true),replay,customArt);
  }
  function fullResults(moveFocus=false){
   remember(show.entries.length,true);
   renderBroadcast(root,show,port.openNext,port.openPress,port.openWrestler,
    port.openRatings,port.openProgrammes,port.navigation,port.cinematicScope,()=>experience(true),customArt);
   const dispatch=root.querySelector(".ppw-ringside-dispatch");
   activeReport=dispatch;
   if(moveFocus){
    const heading=root.querySelector<HTMLElement>(".ppw-v22-ringside-top h1");
    if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}
   }
   if(!port.commentary){markRingsideFallback(root,show);return;}
   commentary??=port.commentary();
   void commentary.then(result=>{
    if(activeReport!==dispatch||!dispatch?.isConnected)return;
    if(result.status==="ready"&&result.review&&
     Array.isArray(result.review.slots)&&
     result.review.slots.length===show.entries.length&&
     result.review.slots.every((slot,i)=>slot.slotId===show.entries[i]?.slotId))
     insertRingsideEditorial(root,show,result.review);
    else if(result.status==="pending"){
     const status=dispatch.querySelector(".ppw-ringside-ai-status");
     if(status)status.textContent="RINGSIDE ARTICLE · PREPARING";
     const waiting=dispatch.querySelector(".ppw-ringside-await");
     if(waiting)waiting.textContent="The certified results are available below. Reopen this report later to read the finished article.";
    }else markRingsideFallback(root,show);
   }).catch(()=>{
    if(activeReport===dispatch&&dispatch?.isConnected)markRingsideFallback(root,show);
   });
  }
  if(port.navigation?.fullResults||progress.full)fullResults();
  else experience();
  if(customArt)rememberCertifiedPoster(port.cinematicScope,customArt);
 }catch(e){
  showError(root,e);
  const retry=node("button","ppw-results-next","Retry results") as HTMLButtonElement;
  retry.type="button";retry.onclick=()=>void mountShowResults(root,port);
  root.append(retry);
 }
}
export function renderBroadcast(root:HTMLElement,show:CompletedShowView,
 openNext?:(section:NextStepDestination,focus?:PostShowNextStep)=>void,
 openPress?:(button:HTMLButtonElement)=>void,
 openWrestler?:(personId:string)=>void,openRatings?:()=>void,
 openProgrammes?:(personId:string)=>void,navigation?:ResultsNavigation,cinematicScope?:CinematicScope,
 replay?:()=>void,customArt?:HTMLImageElement):void{
 const poster=applyResultsPresentation(root,show);
 const effectiveSkin=show.resultsSkin;
 const pulse=broadcastShowPulse(show.entries);
 let changePage:(page:1|2)=>void=()=>{};
 let revealNarrative:()=>void=()=>{};
 const scoreWrap=node("div","ppw-result-score-wrap");
 append(scoreWrap,node("span","ppw-result-score",String(Math.round(show.crowdResponse))),
  node("span","ppw-result-score-label","CROWD / 100"));
 let audiencePanel:HTMLElement|null=null;
 let audienceExplanation:HTMLElement|null=null;
 if(show.audience){
  const report=show.audience,block=node("section","ppw-result-broadcast-audience");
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
  }else if(report.format==="PPV"&&report.ppvBuys!==null)
   metrics.append(metric("EST. PPV BUYS",report.ppvBuys.toLocaleString("en-GB")));
  if(metrics.childElementCount){
   block.append(title,metrics);
   if(report.format==="TV"&&report.householdRating!==null&&report.estimatedViewers!==null){
    audienceExplanation=node("details","ppw-audience-context");
    audienceExplanation.append(node("summary","","How TV audiences are estimated"),
     node("p","",tvAudienceContext(report.householdRating,report.estimatedViewers)));
   }
   if(report.format==="TV"&&openRatings){
    const compare=document.createElement("button");
    compare.type="button";compare.className="ppw-audience-ratings-link";
    compare.textContent="Ratings War";compare.onclick=openRatings;
    compare.setAttribute("aria-label","Compare TV ratings in Ratings War");
    block.append(compare);
   }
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
   arenaPulseArt("crowd","ppw-pulse-crowd-art"),
   node("p","ppw-crowd-flow-detail","How the crowd responded from opening bell to closing moment."));
  if(flowScores.length>1){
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
    node("small","ppw-pop-handle",post.handle+" · Wrestler"));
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
 const storyLinks=new Map<string,HTMLElement>();
 function openMoment(slotId:string){
  changePage(1);revealNarrative();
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
 const timeline=node("section","ppw-result-timeline");
 append(timeline,node("h2","ppw-broadcast-section-title","THE FULL SHOW"));
 const entries:({element:HTMLElement;lead:HTMLElement;type:ShowResultEntry["type"]})[]=[];
 // Single chronological narrative: highlights always reveal their verified card slot.

 if(!show.entries.length)append(timeline,node("p","ppw-muted","There are no recorded card items."));
 for(const [index,entry] of show.entries.entries()){
  const details=renderCertifiedEntry(entry,show,cinematicScope);
  storyLinks.set(entry.slotId,details);
  const lead=node("p","ppw-show-transition",
   transitionFor(show.entries,index,show.showName??"The show"));
  entries.push({element:details,lead,type:entry.type});
  append(timeline,lead,details);
 }
 // Re-rendering the report is fully client-side; caller controls the show scope.
 const report=show.staffReport;
 const management=node("section","ppw-post-show-brief");
 management.append(node("span","ppw-eyebrow","PPW / MANAGEMENT"),
  node("h2","","POST-SHOW MANAGEMENT BRIEF"));
 // The historical show report does not claim these concerns are still live.
 for(const moment of careerMoments){
  const note=node("div","ppw-post-show-road-agent");
  note.append(node("h3","",moment.name+" earned a bigger look"),
   node("p","","The crowd has responded over several weeks. Review their next programme and current deal before making a new commitment."));
  if(openWrestler)note.append(control("View career","ppw-ringside-text-button",()=>openWrestler(moment.personId)));
  management.append(note);
 }
 const handoff=postShowHandoff(show);
 const snapshot=projectPostShowScorecard(show);
 const overview=node("section","ppw-manager-snapshot");
 overview.setAttribute("aria-label","The night in numbers");
 const summary=node("div","ppw-manager-snapshot-toggle");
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
 if(show.audience?.format==="TV"&&show.audience.estimatedViewers!==null)
  fact("TELEVISION AUDIENCE",
   show.audience.estimatedViewers.toLocaleString("en-GB")+" viewers",
   show.audience.householdRating===null?"Certified broadcast estimate":
    formatTvRating(show.audience.householdRating)+" household rating");
 if(show.audience?.format==="PPV"&&show.audience.ppvBuys!==null)
  fact("PAY-PER-VIEW BUYS",
   show.audience.ppvBuys.toLocaleString("en-GB"),
   "Certified event purchase estimate");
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
  fact("EVENT COST",usd(show.economics.totalCost),
   "Includes venue, production, travel and appearance fees");
  fact("EVENT PROFIT / LOSS",
   (BigInt(show.economics.netResult)<0n?"−$":"$")+
    number(BigInt(show.economics.netResult)<0n?
     (-BigInt(show.economics.netResult)).toString():show.economics.netResult),
   show.economics.ppvRevenue===undefined?"Ticket gate less venue, production, travel and appearance fees":
    "Ticket gate and PPV proceeds less event costs");
 }
 overview.append(scoreWrap,pulseRow,facts);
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
 if(!facts.childElementCount)overview.append(node("p","ppw-muted",
  "This show has no detailed certified ratings or business figures to compare."));
 const intro=node("div","ppw-post-show-decision-lead");
 intro.append(node("h3","","What needs your attention"));
 if(handoff.actions.length)management.append(intro);
 const choices=node("div","ppw-next-show-actions");
 for(const task of handoff.actions){
  const item=node("article","ppw-next-show-choice");
  const copy=node("div","ppw-next-show-copy");
  copy.append(node("span","ppw-eyebrow",task.eyebrow),
   node("h3","",task.headline),
   node("p","",task.detail));
  item.append(copy);
  const actionRow=node("div","ppw-next-show-buttons");
  if(task.evidenceSlotId&&storyLinks.has(task.evidenceSlotId))
   actionRow.append(control("See the recorded moment","ppw-next-show-evidence",
    ()=>openMoment(task.evidenceSlotId!)));
  if(task.personId&&openWrestler){
   const profile=node("button","ppw-next-show-evidence","Open wrestler dossier") as HTMLButtonElement;
   profile.type="button";profile.onclick=()=>openWrestler(task.personId!);
   actionRow.append(profile);
  }
  if(openNext){
   const control=node("button","ppw-next-show-route",task.action) as HTMLButtonElement;
   control.type="button";control.onclick=()=>openNext(task.destination,task);
   actionRow.append(control);
  }
  if(actionRow.childElementCount)item.append(actionRow);
  choices.append(item);
 }
 if(handoff.actions.length)management.append(choices);
 if(openNext){
  const onwards=node("div","ppw-ringside-onwards");
  if(show.economics&&BigInt(show.economics.netResult)<0n)
   onwards.append(control("Review cash and commitments","ppw-ringside-text-button",()=>openNext("finances")));
  if(show.audience?.format==="TV"&&show.audience.householdRating!==null||
   show.audience?.format==="PPV"&&show.audience.ppvBuys!==null)
   onwards.append(control("Review broadcaster and sponsor terms","ppw-ringside-text-button",()=>openNext("commercials")));
  onwards.append(control("Prepare a future event","ppw-ringside-text-button",()=>openNext("planner")),
   control("Promoter’s Office","ppw-ringside-text-button",()=>openNext("home")));
  management.append(onwards);
 }
 if(report){
  const office=node("div","ppw-post-show-road-agent");
  office.append(node("span","ppw-eyebrow","FROM THE LOCKER ROOM"),
   node("h3","",report.reporter+" · Road Agent"),
   node("strong","",report.headline),
   node("p","ppw-road-agent-voice",report.praise),
   node("p","ppw-road-agent-voice",report.concern));
  // Show the concrete evidence even when it came from the show's
  // strongest match: a real injury or nine-minute overrun still needs care.
  // These are bounded verified notes, never fabricated staff conversations.
  const observations=postShowStaffObservations(show)
   .filter(observation=>observation.key!=="standout");
  // Avoid turning a strong match into another generic 'one to build on'
  // card. The rating is already in The Night in Numbers and the report.
  if(!observations.length&&report.recommendation)
   office.append(node("p","ppw-road-agent-next",report.recommendation));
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
    specific.append(line);
   }
   office.append(specific);
  }
  management.append(office);
 }
 // Without a hired Road Agent, the factual hand-off still belongs in the
 // management brief. No extra generated staff report or database read.
 if(!report){
  const storylineNote=programmeManagementNote(show.entries.flatMap(e=>e.programmeChapters??[]));
  if(storylineNote)management.append(node("p","ppw-road-agent-continuity",
   "Storylines from tonight: "+storylineNote));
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
 const full=node("section","ppw-results-page");full.dataset.page="full";
 const reportHead=node("div","ppw-v22-ringside-intro");
 const top=resultsHeader(navigation);
 reportHead.append(resultsMasthead(show,true));
 const {opening,stopOpening}=showOpening(show,poster,true,customArt);
 if(opening)reportHead.append(opening);
 const ribbon=node("section","ppw-pulse-night-ribbon");
 ribbon.setAttribute("aria-label","Certified event highlights");
 const best=show.entries.filter(e=>e.type==="MATCH"&&typeof e.fallout?.ratingStars==="number")
  .reduce<number|null>((best,e)=>Math.max(best??0,e.fallout!.ratingStars!),null);
 const signals:[string,string][]=[["Crowd",Math.round(show.crowdResponse)+"/100"]];
 if(best!==null)signals.push(["Best match",best.toFixed(2)+" ★"]);
 if(show.audience?.format==="TV"&&show.audience.householdRating!==null)
  signals.push(["TV rating",formatTvRating(show.audience.householdRating)]);
 else if(show.audience?.format==="PPV"&&show.audience.ppvBuys!==null)
  signals.push(["PPV buys",show.audience.ppvBuys.toLocaleString("en-GB")]);
 for(const [label,value] of signals){
  const tile=node("div","ppw-pulse-night-metric");tile.append(node("strong","",value),node("span","",label));ribbon.append(tile);
 }
 reportHead.append(ribbon);
 if(replay)reportHead.append(control("Replay Ringside","ppw-ringside-text-button ppw-ringside-replay",replay));
 if(audiencePanel)full.append(audiencePanel);
 if(audienceExplanation)full.append(audienceExplanation);
 if(featured.length)full.append(highlights);
 full.append(feature);
 if(effectiveSkin==="TERRITORY_TV"){
  const station=node("header","ppw-territory-chapter-head");
  station.append(node("span","ppw-territory-eyebrow","★ PPW TERRITORY TELEVISION · FULL CARD"),
   node("h2","","THE COMPLETE NIGHT"),
   node("p","","OFFICIAL MATCHES, RESULTS & ON-AIR MOMENTS"));
  full.append(station);
 }
 if(effectiveSkin==="FIGHT_NIGHT"){
  const station=node("header","ppw-fight-chapter-head");
  station.append(node("span","ppw-fight-eyebrow","PPW / FIGHT NIGHT · OFFICIAL RECORD"),
   node("h2","","MATCH REPORT"),
   node("p","","COMPLETE CARD · IN EVENT ORDER"));
  full.append(station);
 }
 if(effectiveSkin==="UNDERGROUND_ZINE"){
  const station=node("header","ppw-zine-chapter-head");
  station.append(node("span","ppw-zine-eyebrow","THE UNDERGROUND REPORT · COMPLETE CARD"),
   node("h2","","EVERY BELL. EVERY BRAWL."),
   node("p","","THE COMPLETE SHOW · AS IT HAPPENED"));
  full.append(station);
 }
 if(effectiveSkin==="RETRO_BOOKER_02"){
  const station=node("header","ppw-retro-chapter-head");
  station.append(node("span","ppw-retro-eyebrow","FILE 02 / COMPLETE CARD"),
   node("h2","","MATCH RESULTS"),
   node("p","","WRESTLERS · FINISHES · SEGMENTS"));
  full.append(station);
 }
 // A second reading mode for the same completed show: compact certified
 // rundown vs existing immersive narrative. No extra API or World query.
 const breakdown=node("section","ppw-show-breakdown");
 breakdown.append(node("h2","ppw-broadcast-section-title","SHOW BREAKDOWN"),
  node("p","ppw-muted","Every match and angle, in running order. Tap any chapter to read its full broadcast."));
 const breakdownRows=projectShowBreakdown(show.entries);
 const portraitJobs:{card:HTMLElement;entry:ShowResultEntry}[]=[];
 const breakdownSwitch=node("div","ppw-show-breakdown-switch");
 breakdownSwitch.setAttribute("role","group");
 breakdownSwitch.setAttribute("aria-label","Full show display");
 const narrativeButton=node("button","ppw-show-breakdown-toggle","Broadcast play-by-play") as HTMLButtonElement;
 const rundownButton=node("button","ppw-show-breakdown-toggle","Show Breakdown") as HTMLButtonElement;
 narrativeButton.type="button";rundownButton.type="button";
 let compactFullShow=true;
 const setBreakdown=(compact:boolean)=>{
  compactFullShow=compact;
  breakdown.hidden=!compact;timeline.hidden=compact;
  // Portraits are created only while browsing the breakdown. Keeping a
  // hidden second copy would duplicate wrestler content for screen readers,
  // needlessly allocate images and break the original broadcast view.
  for(const job of portraitJobs){
   const existing=job.card.querySelector(".ppw-breakdown-portraits");
   if(compact&&!existing&&full.isConnected&&!full.hidden){
    const strip=matchPortraits(job.entry);
    if(strip){strip.classList.add("ppw-breakdown-portraits");job.card.append(strip);}
   }else if(!compact)existing?.remove();
  }
  narrativeButton.setAttribute("aria-pressed",String(!compact));
  rundownButton.setAttribute("aria-pressed",String(compact));
 };
 narrativeButton.onclick=()=>setBreakdown(false);
 rundownButton.onclick=()=>setBreakdown(true);
 breakdownSwitch.append(narrativeButton,rundownButton);
 for(const entry of breakdownRows){
   const real=entriesById.get(entry.slotId)!;
  const card=node("article","ppw-breakdown-card");
  card.dataset.kind=entry.kind;card.dataset.slotId=entry.slotId;
  const meta=node("div","ppw-breakdown-meta");
  meta.append(node("strong","","#"+(entry.position+1)+" · "+entry.kind),
   node("span","","CROWD "+Math.round(entry.crowd)+"/100"));
  if(entry.kind==="MATCH"&&entry.stars!==null)
   meta.append(node("span","ppw-breakdown-stars","★ "+entry.stars.toFixed(2)+"/5"));
  if(entry.kind==="ANGLE"&&entry.segmentStars!==null){
   const warmth=segmentTemperature(entry.segmentStars);
   if(warmth){
    const tag=node("span","ppw-segment-temperature",
     "ANGLE · "+warmth.label.toUpperCase());
    tag.dataset.temperature=warmth.tone;
    tag.title="Certified segment execution · "+entry.segmentStars.toFixed(2)+"/5";
    meta.append(tag);
   }
  }
  if(entry.minutes!==null)meta.append(node("span","",entry.minutes+" MIN"));
  card.append(meta,node("h3","",entry.headline),
   node("p","ppw-breakdown-cast",entry.participants));
  if(real.matchContext?.sideParticipants?.length)portraitJobs.push({card,entry:real});
  const facts=node("div","ppw-breakdown-facts");
  if(entry.winner)facts.append(node("strong","","WINNER · "+entry.winner));
  facts.append(node("span","","RESULT · "+finishLabel(real)));
  for(const moment of entry.keyMoments)facts.append(node("small","",moment));
  card.append(facts);
  const open=node("button","ppw-breakdown-open","Read the full chapter") as HTMLButtonElement;
  open.type="button";
  open.setAttribute("aria-label","Read full chapter for slot "+(entry.position+1));
  open.onclick=()=>openMoment(entry.slotId);
  card.append(open);breakdown.append(card);
 }
 // Enter the chronological broadcast; the compact rundown remains one tap away.
 revealNarrative=()=>setBreakdown(false);
 setBreakdown(false);
 full.append(breakdownSwitch,breakdown,timeline);
 const after=node("section","ppw-results-page");after.dataset.page="after";
 if(effectiveSkin==="TERRITORY_TV"){
  const station=node("header","ppw-territory-chapter-head");
  station.append(node("span","ppw-territory-eyebrow","★ PPW TERRITORY TELEVISION · AFTER THE BELL"),
   node("h2","","THE AFTERMATH"),
   node("p","","FANS, RUMOURS & PRIVATE MANAGEMENT"));
  after.append(station);
 }
 if(effectiveSkin==="FIGHT_NIGHT"){
  const station=node("header","ppw-fight-chapter-head");
  station.append(node("span","ppw-fight-eyebrow","PPW / FIGHT NIGHT · THE FALLOUT"),
   node("h2","","AFTER THE BELL"),
   node("p","","FAN REACTIONS · PRIVATE MANAGEMENT REPORT"));
  after.append(station);
 }
 if(effectiveSkin==="UNDERGROUND_ZINE"){
  const station=node("header","ppw-zine-chapter-head");
  station.append(node("span","ppw-zine-eyebrow","THE UNDERGROUND REPORT · THE AFTERMATH"),
   node("h2","","AFTER THE BELL!"),
   node("p","","THE INTERNET REACTS · THE OFFICE ASSESSES"));
  after.append(station);
 }
 if(effectiveSkin==="RETRO_BOOKER_02"){
  const station=node("header","ppw-retro-chapter-head");
  station.append(node("span","ppw-retro-eyebrow","FILE 03 / POST-SHOW DESK"),
   node("h2","","AFTER THE SHOW"),
   node("p","","FAN CHAT · BACKSTAGE NOTES · MANAGEMENT"));
  after.append(station);
 }
 const officialDispatch=show.shortform?.news?node("section","ppw-news-story ppw-postshow-dispatch"):null;
 if(officialDispatch&&show.shortform?.news)
  officialDispatch.append(node("span","ppw-news-desk","OFFICIAL / CERTIFIED POST-SHOW WIRE"),
   node("h3","",show.shortform.news.headline),
   node("p","",show.shortform.news.summary));
 const handoffHeading=node("h2","ppw-ringside-handoff-heading","AFTER THE BELL");
 handoffHeading.tabIndex=-1;
 after.append(handoffHeading,management,overview,
  ...(flowScores.length?[crowdFlow]:[]),
  ...(officialDispatch?[officialDispatch]:[]),
  ...(reactions.length||wrestlerPosts.length?[noise]:[]),
  ...(position?[position]:[]));
 if(show.bookingClass==="PREMIUM"&&openPress){
  const press=node("section","ppw-media-scrum");
  press.append(node("span","ppw-eyebrow","FROM THE PRESS ROOM"),
   node("h2","","Meet the Press"));
  const action=node("button","ppw-results-next","Revisit press conference") as HTMLButtonElement;
  action.type="button";action.onclick=()=>openPress(action);
  press.append(action);after.append(press);
 }
 const sections=node("nav","ppw-results-sections");
 sections.setAttribute("aria-label","Show report sections");
 const goButton=(label:string,dest:1|2,className="ppw-results-next")=>
  control(label,className,()=>{
   changePage(dest);
   if(dest===2)handoffHeading.focus({preventScroll:true});
   else fullShowTab.focus({preventScroll:true});
  });
 full.append(goButton("Read Post-show Brief",2));
 after.append(goButton("Back to Full Show",1));
 const fullShowTab=goButton("Full show",1,"ppw-results-section-tab");
 const postShowTab=goButton("After the Bell",2,"ppw-results-section-tab");
 sections.append(fullShowTab,postShowTab);
 const shows=weekNavigation(show,navigation);
 root.replaceChildren(top,...(shows.childElementCount?[shows]:[]),reportHead,sections,full,after);
 changePage=(index:1|2)=>{
  full.hidden=index!==1;
  after.hidden=index!==2;
  if(opening)opening.hidden=index!==1;
  fullShowTab.setAttribute("aria-pressed",String(index===1));
  postShowTab.setAttribute("aria-pressed",String(index===2));
  if(index===1)setBreakdown(compactFullShow);
  else stopOpening();
  window.scrollTo({top:0,behavior:"instant"});
 };
 changePage(1);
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
 // Verified editorial joins these scenes; mechanical interstitials belong
 // only to the offline fallback, which has no authored transitions.
 for(const bridge of root.querySelectorAll(".ppw-show-transition"))bridge.remove();
 for(const finish of root.querySelectorAll<HTMLDetailsElement>(".ppw-verified-finish-details"))
  finish.open=false; // The columnist tells the story; the source decision remains one tap away.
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
  full.insertBefore(conclusion,full.querySelector(".ppw-results-next"));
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
  const report=Array.from(root.querySelectorAll<HTMLElement>(".ppw-ringside-slot"))
   .find(el=>el.dataset.slotId===slot.slotId);
  if(report){
   // The Groq passage is a part of one chronological article. Keep its own
   // heading and paragraphs, while the immutable match receipt stays separate.
   const paragraphs=slot.recap.split(/\n\s*\n/).map(p=>p.trim()).filter(Boolean);
   report.replaceChildren(node("h3","ppw-ringside-slot-headline",slot.headline),
    ...paragraphs.map(p=>node("p","ppw-ringside-slot-paragraph",p)));
   report.hidden=false;
  }
 }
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
 for(const e of show.entries){
  const report=Array.from(root.querySelectorAll<HTMLElement>(".ppw-ringside-slot"))
   .find(x=>x.dataset.slotId===e.slotId);
  if(report){report.textContent=shortResultColour(e,show.showId);report.hidden=false;}
 }
}
