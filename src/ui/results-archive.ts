import type {CinematicScope} from "./cinematic-player.js";
import {createAnimatedEventPoster} from "./animated-event-poster.js";
import {certifiedPosterThumbnail} from "./custom-ppv-poster.js";
import {ppvPosterUrl} from "../domain/custom-ppv-poster.js";
import {activateWorkspaceRoot} from "./workspace-root.js";
/** Paginated, promotion-private Ringside back catalogue.
 * Show rows are small metadata projections; only opening a show loads its receipt.
 */
import type {ShowArchiveCursor,ShowArchivePage} from "../db/completed-show-archive.js";
import {readRingsideProgress} from "./ringside-progress.js";
import {eventArtworkSource} from "./event-artwork.js";
import {backToTop} from "./back-to-top.js";
export interface ArchivePort{
 load(cursor:ShowArchiveCursor|null):Promise<ShowArchivePage>;
 onPage?(shows:ShowArchivePage["items"]):void;
 open(showId:string):void;
 back?():void;
 posterScope?:CinematicScope;
}
const el=(tag:string,cls:string,text="")=>{
 const node=document.createElement(tag);node.className=cls;node.textContent=text;return node;};
export async function mountResultsArchive(root:HTMLElement,port:ArchivePort){
 activateWorkspaceRoot(root,"ppw-results");root.classList.add("ppw-results-archive");
 const heading=el("header","ppw-archive-hero");
 if(port.back){
  const back=el("button","ppw-archive-back","← Back") as HTMLButtonElement;
  back.type="button";back.onclick=port.back;heading.append(back);
 }
 heading.classList.add("ppw-v22-ringside-top","ppw-v22-tape-top");
 const copy=el("div","");copy.append(el("span","ppw-eyebrow","PPW / BROADCAST CENTRE"),el("h1","","THE TAPE LIBRARY"),el("p","ppw-muted","Your certified shows. Revisit every chapter."));heading.append(copy);
 const list=el("div","ppw-archive-list");
 const status=el("p","ppw-muted","");
 const more=el("button","ppw-archive-more","Load older shows") as HTMLButtonElement;
 more.type="button";
 const top=backToTop(copy.querySelector("h1")!);
 top.hidden=true;
 root.replaceChildren(heading,list,status,more,top);
 let cursor:ShowArchiveCursor|null=null;
 let total=0,busy=false,done=false;
 async function loadPage(){
  if(busy||done)return;
  busy=true;more.disabled=true;
  status.textContent="Getting the next stack of tapes…";
  try{
   const page=await port.load(cursor);
   if(root.isConnected)port.onPage?.(page.items);
   for(const show of page.items){
    const card=el("button","ppw-archive-show") as HTMLButtonElement;
    card.type="button";
    const title=show.showName??"Weekly show";
    const premium=show.bookingClass==="PREMIUM";
    if(premium)card.dataset.premium="true";
    const art=el("span","ppw-archive-cover");
    art.setAttribute("aria-hidden","true");
    const poster=show.customPoster;
    const cached=poster?certifiedPosterThumbnail(port.posterScope,
     ppvPosterUrl(poster.promotionId,show.showId,poster.id),poster.fit):null;
    const cover=cached??createAnimatedEventPoster({style:show.eventPosterStyle,eventName:title,
     promotionName:show.promotionName??"",compact:true,completed:true});
    if(cover)art.append(cover);
    else{
     const source=eventArtworkSource(title,show.promotionName??"",premium);
     const fallback=document.createElement("img");
     fallback.className="ppw-archive-art";fallback.alt="";
     fallback.loading="lazy";fallback.decoding="async";
     fallback.src=/\/custom-(weekly|premium)\.svg$/.test(source)?
      "/branding/arena-pulse/home-arena.webp":source;
     art.append(fallback);
    }
    const info=el("span","ppw-archive-info");
    const caption=el("span","ppw-archive-week","Y"+show.year+" W"+show.week+
     (premium?" · PPV":""));
    const read=readRingsideProgress(port.posterScope,show.showId).full;
    const score=read?el("span","ppw-archive-score",String(Math.round(show.crowdResponse))+"/100"):null;
    const meta=el("span","ppw-archive-meta",
     show.matchCount+(show.matchCount===1?" match":" matches")+" · "+
     show.angleCount+(show.angleCount===1?" angle":" angles"));
    info.append(caption,el("strong","ppw-archive-show-name",title),meta,
     el("span","ppw-archive-open","Read ringside report ↗"));
    card.append(art,info);
    if(score)card.append(score);
    card.onclick=()=>port.open(show.showId);
    list.append(card);
   }
   total+=page.items.length;cursor=page.nextCursor;done=!cursor;
   more.hidden=done;
   top.hidden=total<4;
   status.textContent=total===0?"No completed shows have been published yet.":
    total+" completed "+(total===1?"show":"shows")+
    (done?" in this archive.":" loaded. Browse older shows below.");
  }catch(e){
   status.textContent=e instanceof Error?e.message:"Unable to open the tape library.";
   more.hidden=false;
  }finally{busy=false;more.disabled=false;}
 }
 more.onclick=()=>{void loadPage();};
 await loadPage();
}
