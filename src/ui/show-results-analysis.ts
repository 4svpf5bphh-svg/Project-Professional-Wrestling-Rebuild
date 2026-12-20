import {labelPressAction} from "./press-progress.js";
import {rightHandHeading,rightHandLabel} from "./right-hand.js";
import type {HeadToHeadNight} from "../domain/head-to-head.js";
import {shareShowCard} from "./share-show-card.js";
import {GORILLA_AUDIBLE_LABELS} from "../domain/gorilla-position.js";
import {arenaPulseArt} from "./arena-pulse-media.js";
import {postShowStaffObservations} from "../domain/post-show-staff-observations.js";
import {projectPostShowScorecard} from "./post-show-scorecard.js";
import {championshipArtworkSource} from "./championship-artwork.js";
import {showBroadcastHighlights} from "../domain/show-broadcast-highlights.js";
import {showReactionWire} from "../domain/show-reaction-wire.js";
import {projectPopFeed} from "../domain/pop-social.js";
import {hotTagDisplayHandle,projectHotTagShowWrestlerPosts} from "../domain/hot-tag-wrestler-voice.js";
import {HOT_TAG_NAME,HOT_TAG_TAGLINE} from "../domain/hot-tag-news.js";
import {matchOfTheNight,showCrowdFlow} from "../domain/show-crowd-flow.js";
import type {CompletedShowView} from "../db/show-results-view.js";
import {formatTvRating} from "../domain/commercial-offers.js";
import {postShowHandoff} from "../domain/post-show-handoff.js";
import type {RightHandBrief} from "../domain/right-hand.js";
import {broadcastShowPulse} from "../domain/show-broadcast-review.js";
import type {arenaBroadcast} from "./arena-broadcast.js";
import {createReportCrowdChart,createResultsEdition,resultsPresentation} from "./results-presentation.js";
import {createWrestlerPortrait} from "./wrestler-portrait.js";
import {reaction} from "./arena-moments.js";
import {append,control,finishLabel,fractionalStars,node,type ResultsPort} from "./show-results.js";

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

export function mountCompletedContent(root:HTMLElement,show:CompletedShowView,port:ResultsPort,full:HTMLElement,
 timeline:HTMLElement,sections:HTMLElement,storyLinks:ReadonlyMap<string,HTMLElement>,
 fullShowTab:HTMLElement,postShowTab:HTMLElement,arena?:ReturnType<typeof arenaBroadcast>){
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
 const entriesById=new Map(show.entries.map(entry=>[entry.slotId,entry]));
 const crowdFlow=node("section","ppw-crowd-flow");
 if(flowScores.length){
  if(arena)append(crowdFlow,append(node("div","sd-flow-head"),node("h2","ppw-crowd-flow-heading","THE CROWD FLOW"),
   node("span","","Opening bell → Main event")));
  else append(crowdFlow,node("span","ppw-eyebrow","PPW / AUDIENCE RESPONSE"),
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
    // Scale to the night's own range, as Head-to-Head does, so a 68-97 show
    // reads as a shape rather than a flat line near the top of the chart.
    const values=flowScores.map(point=>point.crowdResponse);
    const low=Math.max(0,Math.min(...values)-6),high=Math.min(100,Math.max(...values)+4);
    const span=Math.max(10,high-low);
    const points=flowScores.map((point,index)=>({
     x:10+940*index/(flowScores.length-1),y:148-136*(point.crowdResponse-low)/span,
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
   if(arena){
    const entry=entriesById.get(point.slotId);
    const band=reaction(point.crowdResponse,entry?.audienceReaction?.reason);
    const copy=node("span","sd-flow-copy");
    copy.append(node("b","",entry?.headline??point.title));
    if(band){
     const label=node("small","",band.phrase);label.style.color=band.tint;copy.append(label);
    }
    append(button,node("span","ppw-flow-slot",String(flowScores.indexOf(point)+1)),copy,
     node("span","ppw-flow-score",String(Math.round(point.crowdResponse))));
   }else append(button,node("span","ppw-flow-score",
    String(Math.round(point.crowdResponse))),
    graph,
    node("span","ppw-flow-slot",String(point.position+1)),
    node("span","ppw-flow-kind",kind.toUpperCase()));
   if(point.markers.length&&!arena)button.append(node("span","ppw-flow-markers",point.markers.join(" · ")));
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
  // Show Director keeps Hot Tag to four voices; the rest stay one tap away.
  const extra=arena?Array.from(wall.children).slice(4):[];
  if(extra.length){
   const more=node("details","sd-more-reactions");
   const rest=node("div","ppw-crowd-noise-wall ppw-pop-timeline");
   rest.append(...extra);
   more.append(node("summary","","More reactions ("+extra.length+")"),rest);
   noise.append(more);
  }
 }
 const highlights=node("section","ppw-ringside-moments");
 const featured=showBroadcastHighlights(show.entries,2);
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
  const character=brief?.character??show.assistantCharacter;
  if(character)management.dataset.character=character.toLowerCase();
  management.replaceChildren(character?
   rightHandHeading(character,"Post-show management brief",(show.year-1)*52+show.week-1,true):
   append(node("div","ppw-right-hand-header"),
    node("h2","",rightHandLabel(character)+" · Post-show management brief")));
  const {actions,highlights}=postShowHandoff({...show,assistantCharacter:character});
  const voice=brief?.items.find(item=>item.category==="RESULTS"&&item.id===show.showId);
  if(brief?.continuity)management.append(node("p","ppw-right-hand-continuity",brief.continuity));
  if(brief?.secondOpinion){
   const second=node("p","ppw-right-hand-second",brief.secondOpinion.copy);
   second.dataset.character=brief.secondOpinion.character.toLowerCase();
   management.append(second);
  }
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
  else if(character)management.append(node("p","ppw-post-show-guidance",character==="SYBLE"?
   "I see room to build from this card. There's no urgent call to make.":
   "Nobody needs an emergency rewrite. Take a breath and build from what worked."));
  for(const highlight of highlights.slice(0,Math.max(0,(arena?3:4)-actions.length))){
   const item=node("article","ppw-post-show-highlight");
   item.append(node("h3","",highlight.headline),node("p","",highlight.detail));
   management.append(item);
  }
 };
 renderDebrief();
 let requestedBrief=false;
 const snapshot=projectPostShowScorecard(show);
 const quickGrid=node("dl","sd-score-grid");
 const quickFact=(label:string,value:string,detail?:string)=>{
  const cell=node("div","");
  cell.append(node("dt","",label),node("dd","",value));
  if(detail)cell.append(node("small","",detail));
  quickGrid.append(cell);
 };
 if(arena){
  quickFact("Overall crowd rating",show.crowdResponse+" / 100");
  if(show.economics){
   const economy=show.economics;
   const capacity=show.arenaSnapshot?.capacity??economy.attendanceBasis?.venueCapacity;
   const occupied=capacity&&capacity>0?Math.round(Math.min(100,economy.attendance*100/capacity)):null;
   quickFact("Attendance",economy.attendance.toLocaleString("en-GB"),occupied===null?undefined:
    occupied+"% of "+capacity!.toLocaleString("en-GB"));
   const result=BigInt(economy.netResult);
   quickFact("Event P&L",(result<0n?"−$":"$")+(result<0n?-result:result).toLocaleString("en-GB"));
  }
  const audience=show.audience;
  if(audience?.format==="TV"){
   const war=audience.ratingsWarChange;
   if(audience.householdRating!==null)quickFact("TV rating",formatTvRating(audience.householdRating),
    typeof war==="number"&&war!==0?"Ratings War "+(war>0?"+":"")+war.toFixed(2).replace(/0$/,""):undefined);
   if(audience.estimatedViewers!==null)quickFact("Estimated viewers",audience.estimatedViewers.toLocaleString("en-GB"));
  }else if(audience?.format==="PPV"&&audience.ppvBuys!==null)
   quickFact("PPV buys",audience.ppvBuys.toLocaleString("en-GB"));
  if(snapshot.medical.length)quickFact("Recorded injuries",String(snapshot.medical.length),
   snapshot.medical.map(injury=>injury.name).join(" · "));
 }
 const overview=node("details","ppw-manager-snapshot");
 overview.setAttribute("aria-label","The night in numbers");
 const summary=node("summary","ppw-manager-snapshot-toggle");
 if(arena){
  overview.removeAttribute("aria-label");
  summary.append(node("span","ppw-manager-snapshot-hint","Segment ratings and event finances"));
 }else summary.append(node("span","ppw-eyebrow","CERTIFIED / THIS SHOW"),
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
 // Show Director's Crowd Flow lists every segment; keep its analysis to the facts.
 if(arena)overview.append(facts);
 else overview.append(scoreWrap,pulseRow,facts);
 const delivery=show.economics?.programmeDelivery;
 let deliveryNote:HTMLElement|null=null;
 if(delivery){
  const result=delivery.status==="SHORT"?"Short programme":
   delivery.status==="OVERRUN"?"Broadcast overrun":delivery.status==="MARGINAL"?"Timing warning":"Programme fulfilled";
  const loss=delivery.audienceLossPercent;
  const risk=loss?" Short runtime cut the TV audience by "+loss+
   "% before competition. No network bonus. Check Business → Commercials for your next review.":"";
  const note=delivery.demandLoss>0?" A short programme reduced local repeat demand.":"";
  deliveryNote=node("p","ppw-manager-snapshot-note",
   result+" · "+delivery.deliveredMinutes+" of "+delivery.targetMinutes+" programme minutes · "+
   "Audience satisfaction "+delivery.satisfaction+"/100."+note+risk);
  // A short or overrun programme is a warning: Show Director keeps it outside the folded figures.
  if(!arena)overview.append(deliveryNote);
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
 if(!arena){
  if(highlights.childElementCount)full.insertBefore(highlights,timeline);
  full.insertBefore(feature,timeline);
 }
 const after=node("section","ppw-results-page");after.dataset.page="after";
 const officialDispatch=show.shortform?.news?node("section","ppw-news-story ppw-postshow-dispatch"):null;
 if(officialDispatch&&show.shortform?.news)
  officialDispatch.append(node("span","ppw-news-desk","OFFICIAL / CERTIFIED POST-SHOW WIRE"),
   node("h3","",show.shortform.news.headline),
   node("p","",show.shortform.news.summary));
 const handoffHeading=skin?createResultsEdition(skin,"aftermath",show):
  node("h2","ppw-ringside-handoff-heading","AFTER THE BELL");
 if(arena){
  const mast=node("div","sd-section-mast");
  const title=node("div","");
  const venue=show.arenaSnapshot!;
  title.append(node("div","sd-kicker",venue.promotionName+" Management · "+venue.showName),handoffHeading,
   node("p","",venue.venueName+" · Year "+show.year+", Week "+show.week));
  mast.append(title,node("span","",show.bookingClass==="PREMIUM"?"PPV":show.audience?.format==="TV"?"TV":"Live event"));
  after.append(mast);
 }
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
 const comparison=show.headToHead?[headToHeadPanel(show.headToHead)]:[];
 const staff=crew.childElementCount>1?[crew]:[];
 const wire=officialDispatch?[officialDispatch]:[];
 const feed=reactions.length||wrestlerPosts.length?[noise]:[];
 const shareStrip=share.childElementCount?[share]:[];
 const audience=audiencePanel?[audiencePanel]:[];
 if(arena){
  const numbers=node("section","sd-numbers");
  numbers.setAttribute("aria-label","The night in numbers");
  numbers.append(node("h2","sd-after-heading","The night in numbers"),quickGrid,...(deliveryNote?[deliveryNote]:[]),overview);
  const ringside=node("details","ppw-manager-snapshot sd-ringside-report");
  ringside.append(node("summary","ppw-manager-snapshot-toggle","Ringside report"),feature);
  const dispatch=officialDispatch?node("details","ppw-manager-snapshot sd-wire-dispatch"):null;
  if(dispatch)dispatch.append(node("summary","ppw-manager-snapshot-toggle","Official Wire dispatch"),officialDispatch!);
  after.append(numbers,management,...crowdSections,...comparison,...staff,ringside,...(dispatch?[dispatch]:[]),...feed);
 }
 else after.append(handoffHeading,...shareStrip,management,...audience,overview,
  ...comparison,...staff,...crowdSections,...wire,...feed);
 if(show.bookingClass==="PREMIUM"&&openPress){
  const press=node("section","ppw-media-scrum");
  press.append(node("span","ppw-eyebrow","FROM THE PRESS ROOM"),
   node("h2","","Meet the Press"));
  const action=node("button","ppw-results-next") as HTMLButtonElement;
  labelPressAction(action,show.pressProgress);
  action.type="button";action.onclick=()=>openPress(action);
  press.append(action);after.append(press);
 }
 if(arena){
  after.append(...shareStrip);
  const actions=node("div","sd-after-actions");
  actions.append(control("Final Bell","ppw-results-next sd-back",()=>{
   changePage(1);
   const summary=full.querySelector<HTMLElement>(".sd-summary");
   summary?.focus({preventScroll:true});
   summary?.scrollIntoView({block:"start",behavior:"instant"});
  }));
  if(port.navigation?.back)actions.append(control("Return to management","ppw-results-next sd-primary",port.navigation.back));
  after.append(actions);
 }
 const afterBody=arena?arena.wrap(after):after;
 if(arena)afterBody.classList.add("sd-after");
 root.append(afterBody);
 changePage=(index:1|2)=>{
  full.hidden=index!==1;
  afterBody.hidden=index!==2;
  if(index===2&&!requestedBrief&&show.hasRightHandReview&&port.rightHand){
   requestedBrief=true;
   void port.rightHand().then(brief=>{
    if(brief&&management.isConnected)renderDebrief(brief);
   }).catch(()=>{});
  }
  fullShowTab.setAttribute("aria-pressed",String(index===1));
  postShowTab.setAttribute("aria-pressed",String(index===2));
  sections.scrollIntoView({block:"start",behavior:"instant"});
 };
 afterBody.hidden=true;
 return (index:1|2)=>{
  changePage(index);
  (index===2?handoffHeading:fullShowTab).focus({preventScroll:true});
 };
}
function metric(value:string,caption:string){
 return append(node("div","ppw-result-pulse-stat"),
  node("strong","",value),node("span","",caption));
}
