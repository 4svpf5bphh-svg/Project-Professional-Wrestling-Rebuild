import type {ShowResultEntry} from "../db/show-results-view.js";
import {el,reaction,reduced} from "./arena-moments.js";

const ABBREVIATION=/(?:^|[\s("“‘])(?:Mr|Mrs|Ms|Dr|St|Jr|Sr|vs|No|Prof|Sgt|Lt|Capt|[A-Z])\.$/;

/** The practice match report, cut only at sentence ends.
 * Joining the pieces back together returns the original text. */
export function reportLines(text:string):string[]{
 const lines:string[]=[];
 let line="";
 for(const piece of text.match(/[\s\S]*?[.!?…]+["”’')]*(?=\s|$)|[\s\S]+$/g)??[]){
  line+=piece;
  if(ABBREVIATION.test(line.trimEnd()))continue;
  lines.push(line);line="";
 }
 if(line)lines.push(line);
 return lines.filter(part=>part.length);
}

/** How long one line stays up before the next arrives. */
export const lineDelay=(line:string)=>Math.min(6500,Math.max(1700,900+line.trim().length*42));

function seed(id:string){
 let hash=2166136261;
 for(let i=0;i<id.length;i++)hash=Math.imul(hash^id.charCodeAt(i),16777619)>>>0;
 return hash;
}

/** The room moves while the match runs and settles on the certified level with
 * the last line. It is presentation only: nothing here feeds back into a result. */
export function crowdPath(slotId:string,final:number,lines:number):number[]{
 const count=Math.max(1,lines),end=Math.max(0,Math.min(100,Number.isFinite(final)?final:0));
 const start=Math.max(8,Math.min(end,46)-10);
 let hash=seed(slotId);
 return Array.from({length:count},(_,index)=>{
  if(index===count-1)return end;
  hash=Math.imul(hash^(index+1),16777619)>>>0;
  const swing=(hash%17)-8;
  return Math.round(Math.max(4,Math.min(98,start+(end-start)*((index+1)/count)*.85+swing)));
 });
}

export interface Playback{element:HTMLElement;stop():void}

/** Play the practice match out before its winner is shown. */
export function playReport(entry:Pick<ShowResultEntry,"slotId"|"crowdResponse"|"audienceReaction">,text:string,onFinished:()=>void):Playback{
 const lines=reportLines(text.trim());
 const path=crowdPath(entry.slotId,entry.crowdResponse,lines.length);
 const word=el("strong","reaction"),fill=el("i"),rail=el("div","rail",fill);
 const meter=el("section","meter sd-live-meter",
  el("div","reading",el("div","",el("div","sd-kicker","The crowd"),word)),rail);
 meter.setAttribute("aria-hidden","true");
 const copy=el("div","sd-play-copy");copy.setAttribute("aria-live","polite");
 const element=el("section","sd-play",meter,copy);
 let index=0,timer:ReturnType<typeof setTimeout>|undefined,done=false;
 let paragraph=el("p");copy.append(paragraph);
 const show=()=>{
  const line=lines[index]!;
  // A blank line in the report starts a new paragraph here too.
  if(index&&/^\s*\n\s*\n/.test(line)){paragraph=el("p");copy.append(paragraph);}
  for(const earlier of copy.querySelectorAll(".sd-line-now"))earlier.classList.remove("sd-line-now");
  paragraph.append(el("span","sd-line-now",line));
  const mood=reaction(path[index]!,entry.audienceReaction?.reason);
  if(mood){
   word.textContent=mood.phrase;meter.dataset.level=String(mood.level);
   meter.style.setProperty("--heat",mood.tint);
   meter.style.setProperty("--response",String(path[index]!/100));
  }
  index++;
 };
 const finish=()=>{if(done)return;done=true;clearTimeout(timer);onFinished();};
 const step=()=>{
  clearTimeout(timer);
  if(done)return;
  if(index>=lines.length)return finish();
  show();
  const latest=copy.querySelector(".sd-line-now");
  latest?.scrollIntoView?.({block:"nearest",behavior:"smooth"});
  if(index>=lines.length)return finish();
  timer=setTimeout(()=>{if(element.isConnected)step();else done=true;},lineDelay(lines[index-1]!));
 };
 if(reduced()){while(index<lines.length)show();queueMicrotask(finish);}
 else queueMicrotask(step);
 // Fast readers tap the report to bring the next line on.
 copy.onclick=()=>{if(!done)step();};
 return {element,stop(){done=true;clearTimeout(timer);}};
}
