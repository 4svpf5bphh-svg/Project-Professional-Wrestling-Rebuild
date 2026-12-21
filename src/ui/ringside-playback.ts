import type {ShowResultEntry} from "../db/show-results-view.js";
import {el,reaction,reduced} from "./arena-moments.js";

const ABBREVIATION=/(?:^|[\s("“‘])(?:Mr|Mrs|Ms|Dr|St|Jr|Sr|vs|No|Prof|Sgt|Lt|Capt|[A-Z])\.$/;

/** The report exactly as written, cut only at sentence ends.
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

/** Play the report out before the winner, headline and stars are shown. */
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

export type BellCall="LET_STAND"|"PLAN_RETALIATION"|"PURSUE_REMATCH";
export const BELL_CALLS:readonly {choice:BellCall;label:string;detail:string;done:string}[]=[
 {choice:"LET_STAND",label:"Offer a handshake",detail:"Respect. The rivalry cools into something bigger than a grudge.",
  done:"A hand is offered, and the crowd rises for both sides."},
 {choice:"PLAN_RETALIATION",label:"Order a beatdown",detail:"Bad blood. Somebody will want an answer next time.",
  done:"The beatdown starts before the music stops. This needs an answer."},
 {choice:"PURSUE_REMATCH",label:"Walk away",detail:"Unfinished. A rematch hangs in the air.",
  done:"They walk away without a word. Nobody believes it is over."},
];

/** The one match on a show that earns an after-the-bell call: the main event
 * if it belongs to a live rivalry, otherwise the last rivalry match. */
export function bellCallMatch(entries:readonly ShowResultEntry[]){
 const linked=entries.flatMap(entry=>{
  if(entry.type!=="MATCH"||entry.fallout?.afterBell)return [];
  const chapter=entry.programmeChapters?.find(item=>item.finaleCrowd===undefined&&
   (item.programmeFormat===undefined||item.programmeFormat==="RIVALRY"||item.programmeFormat==="FACTION"));
  return chapter?[{slotId:entry.slotId,programmeId:chapter.programmeId,main:entry.matchContext?.isMainEvent===true}]:[];
 });
 return linked.find(item=>item.main)??linked.at(-1)??null;
}

export function bellCallPanel(choose:(choice:BellCall)=>Promise<unknown>):HTMLElement{
 const panel=el("section","sd-bell-call");
 const title=el("h3","","The bell has rung. What happens now?");
 const status=el("p","sd-bell-status","It won't change the result. It sets the mood for their next chapter.");
 status.setAttribute("role","status");
 const buttons=BELL_CALLS.map(call=>{
  const button=document.createElement("button");button.type="button";button.className="sd-bell-choice";
  button.append(el("strong","",call.label),el("span","",call.detail));
  button.onclick=()=>{
   for(const other of buttons)other.disabled=true;
   status.textContent="Sending word to the ring…";
   void choose(call.choice).then(()=>{
    for(const other of buttons)other.remove();
    title.textContent=call.label;status.textContent=call.done;
   }).catch(error=>{
    status.textContent=error instanceof Error&&error.message?error.message:"The call didn't reach the ring. Try again.";
    for(const other of buttons)other.disabled=false;
   });
  };
  return button;
 });
 panel.append(el("div","sd-kicker","After the bell"),title,status,...buttons);
 return panel;
}
