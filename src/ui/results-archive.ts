import {activateWorkspaceRoot} from "./workspace-root.js";
/** Promotion-private, cursor-paged archive. Search and format selection are
 * local to loaded rows; opening a tape still requests exactly its receipt. */
import type {ShowArchiveCursor,ShowArchivePage,ShowArchiveItem} from "../db/completed-show-archive.js";
import {eventArtworkSource} from "./event-artwork.js";
export interface ArchivePort{
 load(cursor:ShowArchiveCursor|null):Promise<ShowArchivePage>;
 open(showId:string):void;
 back?():void;
}
const el=(tag:string,cls:string,text="")=>{
 const node=document.createElement(tag);node.className=cls;node.textContent=text;return node;};
export async function mountResultsArchive(root:HTMLElement,port:ArchivePort){
 activateWorkspaceRoot(root,"ppw-results");root.classList.add("ppw-results-archive","ppw-v22-tapes");
 const heading=el("header","ppw-archive-hero");
 if(port.back){
  const back=el("button","ppw-archive-back","← Back") as HTMLButtonElement;
  back.type="button";back.onclick=port.back;heading.append(back);
 }
 const mast=el("div","ppw-v22-tape-mast");
 const art=el("div","ppw-v22-tape-graphic");art.setAttribute("aria-hidden","true");
 art.innerHTML='<svg viewBox="0 0 220 115"><rect x="5" y="5" width="210" height="105" rx="9" fill="#152b3c" stroke="#7891a1" stroke-width="4"/><rect x="24" y="26" width="172" height="65" rx="8" fill="#0c1a29" stroke="#617d90"/><circle cx="49" cy="59" r="20" fill="none" stroke="#7891a1" stroke-width="3"/><circle cx="171" cy="59" r="20" fill="none" stroke="#7891a1" stroke-width="3"/><text x="110" y="54" text-anchor="middle" fill="#f6cf79" font-size="19" font-weight="900" font-style="italic">PPW</text><text x="110" y="70" text-anchor="middle" fill="#a7bacb" font-size="8" font-weight="700">MASTER TAPE</text></svg>';
 mast.append(art,el("span","ppw-v22-tape-kicker","PPW / RINGSIDE ARCHIVE"),el("h1","","THE TAPE LIBRARY"),el("p","","Every certified night. Every defining moment."),el("small","ppw-v22-tape-kicker","PRIVATE SHOW ARCHIVE"));
 heading.append(mast);
 const list=el("div","ppw-archive-list"),caption=el("small","ppw-v22-tape-loaded");
 const listHeading=el("div","ppw-v22-tape-list-heading");listHeading.append(el("h2","","Your completed shows"),caption);
 const filters=el("nav","ppw-v22-tape-filters");filters.setAttribute("aria-label","Filter completed shows");
 const search=document.createElement("input");search.type="search";search.placeholder="Search loaded shows";search.setAttribute("aria-label","Search loaded shows");search.className="ppw-v22-tape-search";
 const status=el("p","ppw-muted","");
 const empty=el("p","ppw-muted","No matching loaded shows. Load older shows or change the filter.");empty.hidden=true;
 const more=el("button","ppw-archive-more","Load older shows") as HTMLButtonElement;
 more.type="button";
 const broadcasts=el("a","ppw-v22-tape-public","Public broadcast archive") as HTMLAnchorElement;broadcasts.href="#/broadcasts";
 root.replaceChildren(heading,listHeading,filters,search,list,empty,status,more,broadcasts);
 let cursor:ShowArchiveCursor|null=null;
 let total=0,busy=false,done=false,selection:"ALL"|"TV"|"PREMIUM"="ALL";
 const records:{show:ShowArchiveItem;card:HTMLButtonElement}[]=[];
 const apply=()=>{
  const q=search.value.trim().toLowerCase();
  let visible=0;
  for(const {show,card} of records){
   const match=(selection==="ALL"||selection==="TV"&&show.broadcastFormat==="TV"||selection==="PREMIUM"&&(show.bookingClass==="PREMIUM"||show.broadcastFormat==="PPV"))&&
    (!q||(show.showName??"").toLowerCase().includes(q)||("Y"+show.year+" W"+show.week).toLowerCase().includes(q));
   card.hidden=!match;if(match)visible++;
  }
  empty.hidden=!records.length||visible>0;
  caption.textContent=visible===total?total+" loaded":visible+" of "+total+" loaded";
  for(const item of filters.querySelectorAll("button"))item.setAttribute("aria-pressed",String(item.dataset.filter===selection));
 };
 for(const [key,label] of [["ALL","All shows"],["TV","Television"],["PREMIUM","Premium"]] as const){
  const pick=el("button","ppw-v22-tape-filter",label) as HTMLButtonElement;pick.type="button";pick.dataset.filter=key;pick.onclick=()=>{selection=key;apply();};filters.append(pick);
 }
 search.oninput=apply;apply();
 async function loadPage(){
  if(busy||done)return;
  busy=true;more.disabled=true;
  status.textContent="Getting the next stack of tapes…";
  try{
   const page=await port.load(cursor);
   for(const show of page.items){
    const card=el("button","ppw-archive-show") as HTMLButtonElement;
    card.type="button";
    const title=show.showName??"Weekly show";
    const premium=show.bookingClass==="PREMIUM"||show.broadcastFormat==="PPV";
    if(premium)card.dataset.premium="true";
    const art=document.createElement("img");
    art.className="ppw-archive-art";art.alt="";
    art.src=eventArtworkSource(title,"",premium);art.loading="lazy";art.decoding="async";
    const artwork=el("span","ppw-v22-tape-art");artwork.append(art,el("small","",""+(premium?"PREMIUM":show.broadcastFormat==="TV"?"TV":"EVENT")+" / MASTER TAPE"),el("span","ppw-v22-tape-play","▶"));
    const info=el("span","ppw-archive-info");
    const caption=el("span","ppw-archive-week","CERTIFIED · Y"+show.year+" W"+show.week+(premium?" · PREMIUM":show.broadcastFormat==="TV"?" · TV":""));
    const score=el("span","ppw-archive-score",String(Math.round(show.crowdResponse))+"/100 crowd");
    const meta=el("span","ppw-archive-meta",show.matchCount+" matches · "+show.angleCount+" angles");
    info.append(caption,el("strong","ppw-archive-show-name",title),meta,score,el("span","ppw-archive-open","Read ringside report ↗"));
    card.append(artwork,info);card.onclick=()=>port.open(show.showId);
    list.append(card);records.push({show,card});
   }
   total+=page.items.length;cursor=page.nextCursor;done=!cursor;
   more.hidden=done;
   status.textContent=total===0?"No completed shows have been published yet.":
    total+" completed "+(total===1?"show":"shows")+(done?" in this archive.":" loaded. Browse older shows below.");
   apply();
  }catch(e){
   status.textContent=e instanceof Error?e.message:"Unable to open the tape library.";
   more.hidden=false;
  }finally{busy=false;more.disabled=false;}
 }
 more.onclick=()=>{void loadPage();};
 await loadPage();
}
