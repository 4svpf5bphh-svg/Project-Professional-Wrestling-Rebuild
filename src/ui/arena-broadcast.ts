import {CROWD_SIGNS,isCrowdSign} from "../domain/rival-night.js";
import type {CompletedShowView,ShowResultEntry} from "../db/show-results-view.js";
import {arenaVenue} from "../domain/arena-style.js";
import {formatTvRating} from "../domain/commercial-offers.js";
import {isNoWinnerMatchFinish} from "../simulation/legacy/match-finishes.js";
import {segmentTemperature} from "../domain/segment-temperature.js";
import {occupancy,paint} from "./arena-render.js";
import {el,meter,reduced,titleWin} from "./arena-moments.js";
import {premiumChampionshipArtworkSource} from "./championship-artwork.js";
import {directorIdentity} from "./show-director-identity.js";
import {createWrestlerPortrait} from "./wrestler-portrait.js";
import "./arena-broadcast.css";

const formats:Record<string,string>={
 SINGLES:"Singles match","2v2":"Tag team match","3-WAY":"Triple threat","4-WAY":"Fatal four-way",
 PROMO:"In-ring promo",INTERVIEW:"Backstage interview",DEBUT:"On the ramp",
};
const human=(s:string)=>s.toLowerCase().replaceAll("_"," ").replace(/^./,c=>c.toUpperCase());
const format=(e:ShowResultEntry)=>{
 const code=e.matchContext?.stipulatedRules?.format??e.matchContext?.format??e.segmentKind;
 const label=code?(formats[code]??human(code)):e.type==="MATCH"?"Match":"Angle";
 const stipulation=e.matchContext?.stipulatedRules?.stipulation;
 return stipulation?label+" · "+stipulation:label;
};
const minutes=(e:ShowResultEntry)=>e.type==="MATCH"?e.fallout?.actualMinutes:e.segmentMinutes;
const stars=(e:ShowResultEntry)=>e.type==="MATCH"?e.fallout?.ratingStars:e.segmentRatingStars;
const number=(n:number)=>n.toLocaleString("en-GB");
const kicker=(label:string)=>el("div","sd-kicker",label);
const portrait=(name:string,id?:string)=>createWrestlerPortrait(name,220,id);
const contest=(e:ShowResultEntry)=>e.matchContext?.sides.filter(side=>side.length).map(side=>side.join(" & ")).join(" vs ")??"";

export function arenaBroadcast(show:CompletedShowView){
 const s=show.arenaSnapshot,attendance=show.economics?.attendance;
 if(!s||attendance===undefined)return;
 const venue=arenaVenue(s.venueId,s.capacity),fill=occupancy(attendance,s.capacity,venue);
 if(fill===null)return;
 const identity=directorIdentity(show);
 const name=s.promotionName,event=s.showName;
 const production=["LEAN","STANDARD","PREMIUM"].indexOf(s.productionLevel);
 const premium=show.bookingClass==="PREMIUM";
 const main=premium?show.entries.find(e=>e.type==="MATCH"&&e.matchContext?.isMainEvent):undefined;
 const cache=new Map<number,Promise<HTMLCanvasElement>>();
 function wrap(child:HTMLElement){
  const box=el("div","arena-broadcast",child);
  box.dataset.directorSkin=identity.key;
  for(const [key,value] of Object.entries({tone:identity.tone,accent:identity.accent,flash:identity.flash,ink:identity.ink,wipe:identity.wipe&&"sd-"+identity.wipe})){
   if(value)box.style.setProperty("--sd-"+key,value);
  }
  return box;
 }
 function shot(angle:number,label:string,decorative=false){
  const frame=el("div","sd-shot");
  if(decorative)frame.setAttribute("aria-hidden","true");
  const canvas=document.createElement("canvas");
  canvas.width=1600;canvas.height=900;
  if(!decorative){canvas.setAttribute("role","img");canvas.setAttribute("aria-label",label);}
  frame.append(canvas);
  if(!cache.has(angle))cache.set(angle,paint({...s!.style,name,event,venue,a:angle,p:production,f:fill!}));
  void cache.get(angle)!.then(source=>{
   if(!frame.isConnected)return;
   const context=canvas.getContext("2d");
   if(context){
    context.drawImage(source,0,0);
    canvas.dataset.painted="true";
   }
  }).catch(()=>{cache.delete(angle);frame.hidden=true;});
  return frame;
 }
 function channel(label:string,completed:number,active=false){
  const line=el("div","sd-timeline");line.setAttribute("aria-hidden","true");
  show.entries.forEach((_,index)=>line.append(el("i",index<completed?"done":active&&index===completed?"now":"")));
  return el("div","sd-channel",el("div","sd-channelbar",el("span","sd-bug",identity.label),el("b","",label)),line);
 }
 function opening(){
  const art=identity.art?document.createElement("img"):null;
  if(art){art.src=identity.art!;art.alt="";art.className="sd-backdrop";}
  const type=premium?"Pay-per-view":show.audience?.format==="TV"?"Weekly television":"Live event";
  const marquee=el("section","sd-marquee",
   art??shot(2,"",true),
   el("div","sd-channelbar",el("span","","Y"+show.year+" / Week "+show.week),el("span","sd-bug",identity.label)),
   el("div","sd-wordmark",kicker(name+" / "+type),el("h1","",event),
    el("div","sd-meta",s!.venueName+" · "+show.matchCount+(show.matchCount===1?" match · ":" matches · ")+show.angleCount+(show.angleCount===1?" angle":" angles"))));
  return wrap(marquee);
 }
 function arena(){
  const attendanceLine=number(attendance!)+" in attendance";
  const facts=number(s!.capacity)+" capacity · "+Math.round(Math.min(100,attendance!*100/s!.capacity))+
   "% occupied · "+human(s!.productionLevel)+" production";
  const body=el("div","sd-arena cinematic");
  if(main&&contest(main))body.append(el("div","sd-cold-open",el("p","coldopen","Tonight · "+contest(main))));
  body.append(shot(2,"Entrance stage"),
   el("div","sd-venue",kicker(name+" · Arena Pulse"),el("h2","",s!.venueName),el("b","",attendanceLine),el("p","",facts)),
   shot(0,"Hard camera view of the full ring"));
  return wrap(el("div","",channel("Arena reveal",0),body));
 }
 function entrance(e:ShowResultEntry,index:number){
  if(e!==main||!contest(e))return null;
  const art=el("div","cinematic ppv-main-entrance",shot(2,"Entrance stage"),
   el("div","sd-venue",kicker("Main event · "+event),el("h2","",contest(e)),
    el("p","",number(attendance!)+" fans are on their feet.")));
  return wrap(el("div","",channel("Segment "+(index+1)+" of "+show.entries.length,index,true),art));
 }
 function bill(e:ShowResultEntry,index:number){
  const ctx=e.matchContext,angle=e.segmentContext,isMatch=e.type==="MATCH";
  const title=ctx?.championshipContested?e.fallout?.title:undefined;
  const label=title?.name??(ctx?.matchStakes?ctx.matchStakes.label:ctx?.contenderStakes?"No. 1 Contender · "+ctx.contenderStakes.championshipName:format(e));
  const caption=ctx?.isMainEvent?"Main event · "+format(e):isMatch?"Match introduction":"On location";
  const sides:readonly (readonly {name:string;personId?:string}[])[]=isMatch?
   ctx?.sideParticipants??ctx?.sides.map(side=>side.map(name=>({name})))??[]:
   angle?[[...angle.actorNames.map((name,i)=>({name,personId:e.actorIds[i]})),
    ...(angle.targetPresence==="ON_SCREEN"?angle.targetNames.map((name,i)=>({name,personId:e.targetIds[i]})):[])]]:[];
  const billing=el("article","bill sd-billing",
   el("div","sd-cardhead",kicker(caption),el("h2","",label)));
  if(angle?.targetPresence==="MENTIONED"&&angle.targetNames.length)
   billing.firstElementChild?.append(el("p","","Addresses "+angle.targetNames.join(" & ")));
  if(ctx&&!title&&ctx.championshipContested)billing.firstElementChild?.append(el("p","","Championship match"));
  if(ctx?.matchStakes)billing.firstElementChild?.append(el("p","",
   ctx.matchStakes.kind==="LOSER_LEAVES_TOWN"?"The loser leaves the promotion":
   ctx.matchStakes.kind==="CAREER_ON_THE_LINE"?"An in-ring career is on the line":
   ctx.matchStakes.kind==="MASK_VS_MASK"?"The loser must unmask":
    "The loser loses their hair"));
  if(ctx?.contenderStakes)billing.firstElementChild?.append(el("p","",
   ctx.contenderStakes.earned?"Winner earns a championship shot within "+ctx.contenderStakes.weeks+" weeks":
    "No. 1 contender eliminator"));
  if(sides.some(side=>side.length)){
   const faces=el("div","sd-faces");
   faces.dataset.sides=String(Math.min(4,sides.length));
   if(!isMatch&&e.segmentKind==="INTERVIEW"){
    const backdrop=document.createElement("img");
    backdrop.src="/branding/arena-pulse/backstage.webp";backdrop.alt="";backdrop.className="sd-backdrop";
    faces.append(backdrop);
   }else faces.append(shot(isMatch?0:2,"",true));
   for(const [i,side] of sides.entries()){
    const team=el("div","sd-team");
    const teamName=ctx?.teamNames?.[i];
    if(teamName)team.append(el("b","sd-team-name",teamName));
    for(const person of side){
     const photo=person.personId?portrait(person.name,person.personId):null;
     const initial=el("span","sd-no-portrait",person.name.split(/\s+/).slice(0,2).map(n=>n[0]).join(""));
     if(photo)photo.addEventListener("error",()=>photo.replaceWith(initial),{once:true});
     team.append(el("figure","",photo??initial,el("figcaption","",person.name)));
    }
    if(side.length>1)team.classList.add("sd-team-multiple");
    faces.append(team);
   }
   if(sides.length===2)faces.append(el("strong","sd-vs","VS"));
   billing.append(faces);
  }
  if(title?.priorHolderName){
   const art=document.createElement("img");
   art.src=premiumChampionshipArtworkSource(title.name,title.division??"SINGLES");art.alt="";
   billing.append(el("div","sd-stakes",art,el("div","",kicker("Defending champion"),el("b","",title.priorHolderName))));
  }
  return wrap(el("div","",channel("Segment "+(index+1)+" of "+show.entries.length,index,true),billing));
 }
 /** The segment while it is still running: who is out there, never who wins. */
 function live(e:ShowResultEntry,index:number,playback:HTMLElement){
  const names=e.type==="MATCH"?contest(e):e.segmentContext?.actorNames.join(" & ")??"";
  return wrap(el("div","",channel("Segment "+(index+1)+" of "+show.entries.length,index,true),
   el("article","sd-live",el("div","sd-cardhead",kicker(format(e)),el("h2","",names||format(e))),playback)));
 }
 function verdict(e:ShowResultEntry){
  if(e.type==="SEGMENT")return e.segmentContext?.actorNames.join(" & ")||e.headline;
  const winners=e.matchContext?.winnerNames??[];
  return winners.join(" & ")||(e.matchContext||isNoWinnerMatchFinish(e.outcome)?"No winner":e.headline);
 }
 function result(e:ShowResultEntry,finish:string,index:number,first:boolean){
  const title=titleWin(e);
  const isMatch=e.type==="MATCH";
  const winners=e.matchContext?.winnerNames??[];
  const ids=isMatch?e.matchContext?.sideParticipants?.flat().filter(p=>winners.includes(p.name))??[]:
   (e.segmentContext?.actorNames??[]).map((name,i)=>({name,personId:e.actorIds[i]}));
  const photos=ids.map(p=>portrait(p.name,p.personId)).filter((p):p is HTMLImageElement=>p!==null);
  for(const photo of photos)photo.addEventListener("error",()=>photo.remove(),{once:true});
  const heading=title?(title.division==="TAG"?"New champions":"New champion"):
   isMatch&&winners.length?(winners.length===1?"Winner":"Winners"):format(e);
  const duration=minutes(e);
  const detail=[isMatch?finish:"",duration===undefined?"":duration+" min"].filter(Boolean).join(" · ");
  const lower=el("div","sd-decision"+(title?" sd-gold":""),
   ...(photos.length?[el("div","sd-winners",...photos)]:[]),
   el("div","",kicker(heading),el("h3","ppw-result-verdict",verdict(e)),...(detail?[el("b","ppw-result-trail",detail)]:[])));
  const body=el("div","sd-report",channel("Segment "+(index+1)+" of "+show.entries.length,index+1),lower);
  if(title){
   const img=document.createElement("img");
   img.alt="";img.src=premiumChampionshipArtworkSource(title.name,title.division??"SINGLES");
   const plate=el("div","sd-celebrate",img,el("div","",kicker("Title change"),el("strong","",title.name),
    el("p","",[title.priorHolderName,title.winnerName].filter(Boolean).join(" → "))));
   if(first&&!reduced()){
    const skip=document.createElement("button");skip.type="button";skip.textContent="Skip";
    const motion=el("div","moment sd-title-motion",el("span","sd-visually-hidden",title.winnerName),skip);
    function stop(){
     const moveFocus=motion.contains(document.activeElement);
     plate.classList.remove("first-title");motion.remove();
     if(moveFocus)lower.closest("details")?.querySelector("summary")?.focus({preventScroll:true});
    }
    skip.onclick=stop;
    motion.onkeydown=event=>{if(event.key==="Escape")skip.click();};
    plate.classList.add("first-title");plate.append(motion);
    setTimeout(stop,3150);
   }
   body.append(plate);
  }
  const score=stars(e);
  if(score!==undefined){
   const bar=el("div","sd-rating");
   if(isMatch){
    const lights=el("span","sd-stars");lights.setAttribute("aria-hidden","true");
    for(let i=0;i<5;i++){
     const star=el("i","sd-star");star.style.setProperty("--fill",Math.max(0,Math.min(100,(score-i)*100))+"%");
     lights.append(star);
    }
    bar.append(lights);
   }else{
    const heat=segmentTemperature(score);
    if(heat)bar.append(el("b","ppw-segment-score-detail","Angle heat · "+heat.label+" · "+score.toFixed(2)));
   }
   bar.append(el("strong","ppw-result-rating",score.toFixed(2)+" / 5"));body.append(bar);
  }
  if(e.ringsideManager){
   const manager=e.ringsideManager;
   const art=portrait(manager.name,manager.personId);
   if(art)art.addEventListener("error",()=>art.remove(),{once:true});
   body.append(el("div","sd-ringside-manager",...(art?[art]:[]),
    el("div","",kicker("Manager at ringside"),el("b","",manager.name))));
  }
  body.append(meter(e,first));
  return wrap(body);
 }
 function finalBell(label:(e:ShowResultEntry)=>string,openMoment:(slotId:string)=>void,openAfter?:()=>void){
  const audience=show.audience;
  const metrics=[audience?.format==="PPV"&&typeof audience.ppvBuys==="number"?number(audience.ppvBuys)+" PPV buys":"",
   audience?.format==="TV"&&typeof audience.householdRating==="number"?formatTvRating(audience.householdRating)+" TV rating":"",
   audience?.format==="TV"&&typeof audience.estimatedViewers==="number"?number(audience.estimatedViewers)+" estimated viewers":"",
   number(attendance!)+" attending"].filter(Boolean);
  const summary=el("section","sd-summary",channel("Show complete",show.entries.length),
   el("div","sd-final",shot(0,"",true),kicker("Final Bell · "+event),
    el("h2","",String(Math.round(show.crowdResponse)),el("small",""," / 100 crowd")),el("div","",metrics.join(" · "))));
  const highlights=el("div","sd-bell-headlines");
  for(const e of show.entries){
   const changed=titleWin(e);
   if(changed)highlights.append(el("div","",kicker("Championship changed hands"),el("b","",changed.winnerName+" · "+changed.name)));
  }
  const best=show.entries.filter(e=>e.type==="MATCH"&&typeof e.fallout?.ratingStars==="number")
   .sort((a,b)=>b.fallout!.ratingStars!-a.fallout!.ratingStars!||b.crowdResponse-a.crowdResponse)[0];
  if(best&&show.entries.filter(e=>e.type==="MATCH").length>1)highlights.append(el("div","",kicker("Match of the night"),
   el("b","",contest(best)||best.headline),el("span","sd-bell-note",best.fallout!.ratingStars!.toFixed(2)+" / 5 · "+Math.round(best.crowdResponse)+" / 100 crowd")));
  for(const career of show.careerBreakthroughs??[])
   highlights.append(el("div","",kicker("Career breakthrough"),el("b","",career.name)));
  for(const raised of show.crowdSigns??[])
   if(isCrowdSign(raised.sign))highlights.append(el("div","sd-crowd-sign",kicker(raised.promotionName+" held up a sign"),
    el("b","",CROWD_SIGNS[raised.sign])));
  if(highlights.childElementCount)summary.append(highlights);
  if(show.entries.length)summary.append(el("h3","","Full results"));
  for(const [i,e] of show.entries.entries()){
   const button=document.createElement("button");button.type="button";button.className="sd-recap";
   const rating=stars(e);
   button.append(el("span","",String(i+1).padStart(2,"0")),el("div","",
    kicker(format(e)+(rating===undefined?"":" · "+rating.toFixed(2)+" / 5")),
    el("b","",verdict(e)+(e.type==="MATCH"?" · "+label(e):""))),"›");
   button.onclick=()=>openMoment(e.slotId);summary.append(button);
  }
  if(openAfter){
   const next=document.createElement("button");next.type="button";
   next.className="ppw-results-next sd-after-next";next.textContent="After the Bell";
   next.onclick=openAfter;
   summary.append(el("div","ppw-ringside-experience-actions",next));
  }
  return wrap(summary);
 }
 return {wrap,opening,arena,entrance,bill,live,result,finalBell};
}
