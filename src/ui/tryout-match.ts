import {MATCH_FINISH_LABELS} from "../simulation/legacy/match-finishes.js";
import {TRYOUT_FINISHES,TRYOUT_PACES,tryoutCrowd,tryoutReport,tryoutVerdict,type TryoutFinish,type TryoutPace,
 type TryoutPlan,type TryoutWrestler} from "../domain/tryout-match.js";
import type {RightHandCharacter} from "../domain/right-hand.js";
import {playReport,type Playback} from "./ringside-playback.js";
import {el,reaction} from "./arena-moments.js";
import {rightHandPortrait} from "./right-hand.js";
import {createWrestlerPortrait} from "./wrestler-portrait.js";
import "./arena-broadcast.css";
import "./tryout-match.css";

type Candidate=TryoutWrestler&{managerOnly?:boolean;medicalWeeksRemaining?:number|null};
const action=(label:string,run:()=>void,secondary=false)=>{
 const button=el("button","ppw-tryout-action"+(secondary?" is-secondary":""),label) as HTMLButtonElement;
 button.type="button";button.onclick=run;return button;
};

/** Book two of your own, choose the ending, ring the bell, watch. */
export function openTryoutMatch(host:HTMLElement,character:RightHandCharacter,load:()=>Promise<readonly Candidate[]>,onWatched:()=>void){
 const returnTo=document.activeElement;
 const dialog=document.createElement("dialog");
 dialog.className="ppw-tryout arena-broadcast";dialog.setAttribute("aria-label","Tryout match");
 const body=el("div","ppw-tryout-body");
 let playback:Playback|undefined;
 dialog.append(action("Close",()=>dialog.close(),true),body);
 dialog.onclose=()=>{playback?.stop();dialog.remove();if(returnTo instanceof HTMLElement&&returnTo.isConnected)returnTo.focus();};
 host.append(dialog);dialog.showModal();
 const showOnly=(...nodes:HTMLElement[])=>{
  playback?.stop();body.replaceChildren(...nodes);dialog.scrollTop=0;
  const heading=body.querySelector("h2");
  if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}
 };
 let roster:Candidate[]=[],first="",second="",winner="",pace:TryoutPace="FAST",finish:TryoutFinish="CLEAN_PIN";
 const person=(id:string)=>roster.find(p=>p.personId===id)!;

 function choose(){
  const picker=(label:string,value:string,options:readonly Candidate[],change:(id:string)=>void)=>{
   const field=el("label","ppw-tryout-pick",el("span","",label));
   const select=document.createElement("select");
   for(const p of options)select.append(new Option(p.name,p.personId,false,p.personId===value));
   select.onchange=()=>change(select.value);
   const face=createWrestlerPortrait(person(value).name,160,value);
   if(face){face.alt="";face.onerror=()=>face.remove();field.prepend(face);}
   field.append(select);return field;
  };
  const group=<T extends string>(title:string,name:string,options:readonly {id:T;label:string;detail?:string}[],value:T,change:(id:T)=>void)=>{
   const set=el("fieldset","ppw-tryout-options",el("legend","",title));
   for(const option of options){
    const input=document.createElement("input");
    input.type="radio";input.name="ppw-tryout-"+name;input.checked=option.id===value;input.onchange=()=>change(option.id);
    set.append(el("label","",input,el("span","",el("strong","",option.label),...(option.detail?[el("small","",option.detail)]:[]))));
   }
   return set;
  };
  const repaint=(selector:string)=>{choose();body.querySelector<HTMLElement>(selector)?.focus();};
  const opponents=roster.filter(p=>p.personId!==first&&p.division===person(first).division);
  if(!opponents.some(p=>p.personId===second))second=opponents[0]!.personId;
  if(winner!==first&&winner!==second)winner=first;
  const pair=el("div","ppw-tryout-pair",
   picker("In one corner",first,roster.filter(p=>roster.some(o=>o.personId!==p.personId&&o.division===p.division)),
    id=>{first=id;repaint(".ppw-tryout-pick:first-child select");}),
   picker("In the other",second,opponents,id=>{second=id;repaint(".ppw-tryout-pick:last-child select");}));
  showOnly(el("div","sd-kicker","Tryout · behind closed doors"),el("h2","","Book your first match"),
   el("p","ppw-tryout-note","Practice only. It doesn't count towards anything and nobody can get hurt."),pair,
   group("Who wins?","winner",[first,second].map(id=>({id,label:person(id).name})),winner,id=>{winner=id;}),
   group("What sort of match?","pace",TRYOUT_PACES,pace,id=>{pace=id;}),
   group("How does it end?","finish",TRYOUT_FINISHES,finish,id=>{finish=id;}),
   action("Ring the bell",ring));
 }
 function ring(){
  const plan:TryoutPlan={winner:person(winner),loser:person(winner===first?second:first),pace,finish};
  const crowd=tryoutCrowd(plan);
  const next=action("Skip to the result",()=>result(plan,crowd));
  const played=playReport({slotId:"tryout:"+first+":"+second,crowdResponse:crowd},tryoutReport(plan),()=>{next.textContent="See the result";});
  showOnly(el("div","sd-live",el("div","sd-kicker","Tryout match"),
   el("h2","",person(first).name+" vs "+person(second).name),played.element),el("div","ppw-tryout-dock",next));
  playback=played;
 }
 function result(plan:TryoutPlan,crowd:number){
  const photo=createWrestlerPortrait(plan.winner.name,220,plan.winner.personId);
  if(photo){photo.alt="";photo.onerror=()=>photo.remove();}
  const how=plan.finish==="CHEAT"?"By fair means or foul":plan.finish==="FLASH_PIN"?"Quick pin":
   MATCH_FINISH_LABELS[plan.finish]??TRYOUT_FINISHES.find(f=>f.id===plan.finish)!.label;
  const adviser=el("section","ppw-tryout-adviser",rightHandPortrait(character,"ppw-right-hand-avatar"),
   el("div","",el("strong","",character==="BRICK"?"Brick":"Syble"),el("p","",tryoutVerdict(plan,character))));
  showOnly(el("div","sd-kicker","Winner"),el("h2","",plan.winner.name),...(photo?[el("div","ppw-tryout-winner",photo)]:[]),
   el("p","ppw-tryout-how",how+" · "+(reaction(crowd)?.phrase??"")),adviser,
   action("Try another match",choose),action("Back to the office",()=>dialog.close(),true));
  onWatched();
 }
 showOnly(el("p","","Finding out who is in the building…"));
 void load().then(people=>{
  if(!dialog.isConnected)return;
  roster=people.filter(p=>!p.managerOnly&&!(p.medicalWeeksRemaining&&p.medicalWeeksRemaining>0));
  const known=(p:Candidate)=>p.popularity??0;
  const lead=[...roster].sort((a,b)=>known(b)-known(a)).find(p=>roster.some(o=>o!==p&&o.division===p.division));
  if(!lead){showOnly(el("h2","","You need two wrestlers"),el("p","","Sign two people from the same division, then come back and try them out."));return;}
  first=winner=lead.personId;
  // Start with a natural pairing when the roster offers one.
  second=(roster.find(p=>p!==lead&&p.division===lead.division&&p.alignment!==lead.alignment)??
   roster.find(p=>p!==lead&&p.division===lead.division)!).personId;
  choose();
 }).catch(()=>{
  if(dialog.isConnected)showOnly(el("h2","","The ring isn't ready"),el("p","","Your roster didn't load. Close this and try again."));
 });
}
