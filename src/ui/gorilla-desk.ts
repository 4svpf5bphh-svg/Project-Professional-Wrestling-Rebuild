import {confirmAction} from "./confirm-action.js";
/** Pre-show Gorilla clipboard. It never opens a second live booking deadline. */
import type {readGorillaWorkspace} from "../db/gorilla-workspace.js";
import {GORILLA_AUDIBLES,GORILLA_AUDIBLE_LABELS,MAX_GORILLA_AUDIBLES,type GorillaAudible,
 type GorillaMatchInstruction,type GorillaCrowdDirective,type GorillaTimingDirective}
 from "../domain/gorilla-position.js";
const audibleAdvice:Record<GorillaAudible,string>={
 EXTEND_HOT_MATCH:"Two spare minutes for a hot standard match. The extra work can dull a tired finish.",
 RECOVER_CROWD:"A skilled Road Agent can talk a cold audience back into the show.",
 CALL_IT_IN_THE_RING:"A veteran and a skilled agent improvise the route to the booked finish. Poor timing can cost crowd response and fatigue.",
 GO_HOME_EARLY:"A skilled agent can cut two minutes when the card or wrestlers are under pressure. A hot crowd may feel shortchanged.",
 PROTECT_THE_FINISH:"A skilled agent frames a disputed result. Fans who wanted a decisive ending may still turn on it.",
 LET_THE_MOMENT_BREATHE:"Hold the camera for one spare minute after a strong, booked aftermath. The bell-to-bell time stays the same.",
};
const audibleOptions:readonly (readonly ["NONE"|GorillaAudible,string])[]=[
 ["NONE","No audible"],...GORILLA_AUDIBLES.map(audible=>[audible,GORILLA_AUDIBLE_LABELS[audible]] as const),
];
type View=Awaited<ReturnType<typeof readGorillaWorkspace>>;
export interface GorillaDeskPort{
 load():Promise<View>;
 save(input:{requestId:string;expectedRevision:number;showId:string;
  matches:GorillaMatchInstruction[]}):Promise<unknown>;
 back():void;
 showId?:string;
}
const el=(tag:string,cls="",text="")=>{
 const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;
};
const btn=(name:string,action:()=>void,disabled=false)=>{
 const b=el("button","ppw-staff-button",name) as HTMLButtonElement;
 b.type="button";b.disabled=disabled;b.onclick=action;return b;
};
function select<T extends string>(label:string,options:readonly (readonly [T,string])[],value:T,
 action:(v:T)=>void,disabled:boolean){
 const field=el("fieldset","ppw-gorilla-field ppw-v22-gorilla-field");field.setAttribute("aria-label",label);
 field.append(el("legend","",label));
 const grid=el("div","ppw-v22-gorilla-choices");
 for(const [key,name] of options){
  const option=btn(name,()=>action(key),disabled);option.setAttribute("aria-pressed",String(key===value));option.dataset.directive=key;grid.append(option);
 }
 field.append(grid);return field;
}
export function mountGorillaDesk(root:HTMLElement,port:GorillaDeskPort){
 let view:View|null=null,showId="",busy=false,error="",notice="";
 // Local card-by-card edits must survive switching show tabs. They remain
 // client-only until the booker explicitly saves the selected show.
 const edits=new Map<string,Map<string,GorillaMatchInstruction>>();
 const baselines=new Map<string,string>();
 let choices=new Map<string,GorillaMatchInstruction>();
 const pendingSaves=new Map<string,{fingerprint:string;requestId:string}>();
 const snapshot=(values:Map<string,GorillaMatchInstruction>)=>
  JSON.stringify([...values.values()].sort((a,b)=>a.matchId.localeCompare(b.matchId)));
 const loadChoices=(id:string)=>{
  if(!edits.has(id)){
   const matches=view?.shows.find(s=>s.showId===id)?.matches??[];
   const values=new Map(matches.map(m=>[m.matchId,{matchId:m.matchId,
    protectScript:m.protectScript,crowdChoice:m.crowdChoice,
    timingChoice:m.timingChoice,audible:m.audible??null}]));
   edits.set(id,values);baselines.set(id,snapshot(values));
  }
  choices=edits.get(id)!;
 };
 const isDirty=(id:string)=>edits.has(id)&&snapshot(edits.get(id)!)!==baselines.get(id);
 const anyDirty=()=>[...edits.keys()].some(isDirty);
 const goBack=async()=>{
  if(anyDirty()&&!await confirmAction("Leaving Gorilla Position will discard your unsaved show instructions.",
   {title:"Leave Gorilla Position?",confirm:"Leave Gorilla Position",destructive:true}))return;
  if(!root.isConnected)return;
  port.back();
 };
 async function reload(selected="",preserveOther=false):Promise<boolean>{
  const prior=preserveOther?[...edits.entries()].filter(([id])=>id!==selected&&isDirty(id)):[] as
   [string,Map<string,GorillaMatchInstruction>][];
  const previousView=view;
  busy=true;draw();
  try{
   const fresh=await port.load();view=fresh;error="";
   edits.clear();baselines.clear();
   for(const [id,values] of prior){
    const next=fresh.shows.find(s=>s.showId===id);
    const previous=previousView?.shows.find(s=>s.showId===id);
    const signatures=new Map(previous?.matches.map(m=>[m.matchId,m.scriptSignature]));
    if(!next||next.matches.length!==values.size||next.matches.some(m=>
     !values.has(m.matchId)||signatures.get(m.matchId)!==m.scriptSignature))continue;
    // Rebase only valid saved-slot IDs on the newly received World revision.
    // Never carry options onto a different match or an unavailable show.
    loadChoices(id);
    edits.set(id,values);
   }
   showId=port.showId??(fresh.shows.some(s=>s.showId===selected)?selected:fresh.shows[0]?.showId??"");
   loadChoices(showId);
   return true;
  }catch(e){
   error=e instanceof Error?e.message:"Gorilla clipboard could not load";
   return false;
  }finally{busy=false;draw();}
 }
 const edit=(id:string,values:Partial<GorillaMatchInstruction>)=>{
  const existing=choices.get(id);if(existing){
   choices.set(id,{...existing,...values});pendingSaves.delete(showId);notice="";
  }
  draw();
  if(values.audible!==undefined){
   const card=[...root.querySelectorAll<HTMLElement>(".ppw-gorilla-match")]
    .find(element=>element.dataset.matchId===id);
   card?.querySelector<HTMLButtonElement>(".ppw-gorilla-audibles [aria-pressed='true']")?.focus({preventScroll:true});
  }
 };
 async function save(){
  if(!view?.canEdit||!showId||busy||!isDirty(showId))return;
  const revision=view.worldRevision,target=showId;
  const matches=[...choices.values()].sort((a,b)=>a.matchId.localeCompare(b.matchId));
  const fingerprint=JSON.stringify({revision,target,matches});
  const previous=pendingSaves.get(target);
  if(!previous||previous.fingerprint!==fingerprint)
   pendingSaves.set(target,{fingerprint,requestId:crypto.randomUUID()});
  const requestId=pendingSaves.get(target)!.requestId;
  busy=true;error="";notice="";draw();
  try{
   const outcome=await port.save({requestId,expectedRevision:revision,
    showId:target,matches}) as {status?:string};
   if(outcome.status==="STALE"){
    pendingSaves.delete(target);
    throw Error("The World changed. Refresh the clipboard and review your instructions before saving again.");
   }
   if(outcome.status!=="APPLIED"&&outcome.status!=="REPLAYED")
    throw Error("The save is not confirmed. Retry without changing these instructions.");
   // After a confirmed receipt, reload authoritative data. If that read
   // fails, the same request ID is retained for safe replay.
   if(!await reload(target,true))
    throw Error("Save confirmed but the refreshed clipboard was unavailable. Retry the same request to recover its receipt.");
   pendingSaves.delete(target);
   notice="Gorilla contingencies saved before World Lock.";
  }catch(e){error=e instanceof Error?e.message:"Gorilla instructions were not saved";}
  finally{busy=false;draw();}
 }
 function draw(){
  root.classList.add("ppw-editor","ppw-staff","ppw-gorilla-desk");
  root.replaceChildren();
  const head=el("header","ppw-staff-head");
  const hero=el("div","ppw-pulse-gorilla-hero");
  const monitor=el("div","ppw-pulse-gorilla-monitor");
  monitor.setAttribute("aria-hidden","true");
  monitor.append(el("small","","PRODUCTION"),el("strong","","PPW"),el("span","","STANDBY"));
  hero.append(el("span","ppw-staff-kicker","PPW / GORILLA POSITION"),
   el("h1","","Gorilla Position"),
   el("p","ppw-staff-muted","The final instructions before the curtain rises."),
   el("span","ppw-v22-production-window","STANDING POLICY · "+(view?.policy.replaceAll("_"," ")??"LOADING")),monitor);
  hero.querySelector("h1")?.setAttribute("aria-label","At the curtain");
  const subhead=el("div","ppw-v22-production-head");subhead.append(btn("← Staff Office",goBack),el("span","","PRODUCTION CONTROL"),el("strong","",view?"W"+view.week:""));head.append(subhead,hero);
  if(!port.showId)root.append(head);
  if(error)root.append(el("p","ppw-alert ppw-error",error));
  if(notice)root.append(el("p","ppw-alert ppw-success",notice));
  if(!view){if(!busy)root.append(btn("Retry",()=>void reload()));return;}
  const strip=el("div","ppw-v22-gorilla-status");
  for(const [label,detail] of [[view.canEdit?"PRE-SHOW":"WORLD LOCKED","Y"+view.year+" · W"+view.week],[view.shows.length+(view.shows.length===1?" CARD":" CARDS"),"Saved show drafts"]]){const tile=el("div","");tile.append(el("strong","",label),el("small","",detail));strip.append(tile);}
  if(!port.showId)root.append(strip);
  if(anyDirty())root.append(el("p","ppw-gorilla-unsaved",
   "Unsaved production notes. Changes take effect only after you save them before World Lock."));
  const refresh=btn("Refresh clipboard",async()=>{
   if(anyDirty()&&!await confirmAction("Reloading the World clipboard will discard your unsaved instructions.",
    {title:"Refresh the clipboard?",confirm:"Refresh clipboard",destructive:true}))return;
   if(!root.isConnected)return;
   pendingSaves.clear();void reload(showId);
  },busy);
  refresh.classList.add("ppw-gorilla-refresh");
  if(!port.showId||error)root.append(refresh);
  if(!view.canEdit)root.append(el("p","ppw-staff-lock",
   "The World is locked; these instructions can only be changed during an open week."));
  if(!view.shows.length){root.append(el("p","ppw-staff-panel",
   "No scheduled show card is saved yet. Book a match in Planner first."));return;}
  const navigator=el("section","ppw-staff-panel");
  const tabs=el("div","ppw-gorilla-shows");
  for(const show of view.shows){
   const tab=btn("Y"+show.year+" W"+show.week+" · "+show.name+
    (isDirty(show.showId)?" · UNSAVED":""),()=>{
    showId=show.showId;loadChoices(showId);notice="";error="";draw();},busy);
   tab.setAttribute("aria-pressed",String(showId===show.showId));
   tabs.append(tab);
  }
  navigator.append(el("h2","","Upcoming cards"),tabs);
  if(!port.showId)root.append(navigator);
  const show=view.shows.find(s=>s.showId===showId);
  if(!show){
   if(port.showId)root.append(el("p","ppw-staff-panel","Save a show card before setting audibles."));
   return;
  }
  const block=el("section","ppw-staff-panel");
  block.append(el("span","ppw-gorilla-eyebrow","SHOW PRODUCTION / "+
   (show.status==="SUBMITTED"?"PREPARED":"DRAFT CARD")),
   el("h2","",show.name+" · Tactical audibles"),
   el("p","ppw-staff-muted",
    "Authorize up to two calls on saved matches. The headset log explains which calls Gorilla used."));
  if(!show.matches.length)block.append(el("p","ppw-staff-muted",
   "No matches have been saved on this card yet."));
  const disabled=busy||!view.canEdit||!show.canEdit;
  const calls=[...choices.values()].filter(i=>i.audible).length;
  block.append(el("p","ppw-staff-muted",calls+" of "+MAX_GORILLA_AUDIBLES+" calls selected"));
  for(const match of show.matches){
   const current=choices.get(match.matchId)??match;
   const card=el("article","ppw-gorilla-match");card.dataset.matchId=match.matchId;
   card.append(el("span","ppw-gorilla-match-number","MATCH "+(match.position+1)),
    el("strong","",(match.position+1)+". "+match.description));
   if(match.unavailable.length)card.append(el("p","ppw-staff-lock",
    "Medical concern: "+match.unavailable.join(", ")+
    " may be unavailable. Review this booking before the deadline. Staff cannot force an injured wrestler to compete."));
   const protect=el("label","ppw-gorilla-protect");
   const check=el("input") as HTMLInputElement;
   check.type="checkbox";check.checked=current.protectScript;check.disabled=disabled;
   check.onchange=()=>edit(match.matchId,{protectScript:check.checked});
   protect.append(check,el("span","","Protect this match's booked presentation"));
   card.append(protect);
   if(current.protectScript)card.append(el("p","ppw-gorilla-locked-note",
    "Protected: the crowd and timing contingencies below are held, not executed. "+
    "Untick protection to use them."));
   const audible=select("Tactical call",audibleOptions,current.audible??"NONE",
    v=>edit(match.matchId,{audible:v==="NONE"?null:v}),
    disabled||current.protectScript||!current.audible&&calls>=MAX_GORILLA_AUDIBLES);
   audible.classList.add("ppw-gorilla-audibles");
   if(current.audible)audible.append(el("p","ppw-staff-muted",audibleAdvice[current.audible]));
   card.append(audible);
   if(!port.showId)card.append(
    select<GorillaCrowdDirective>("Exceptional crowd response",[
     ["DELEGATE","Use the standing instruction"],
     ["PROTECT_SCRIPT","Stick to the booked broadcast"],
     ["RESET_COMMENTARY","Reset commentary if the crowd turns cold"],
     ["LET_CROWD_BREATHE","Let the crowd's big moment breathe"]
    ],current.crowdChoice,
    v=>edit(match.matchId,{crowdChoice:v}),disabled||current.protectScript),
    select<GorillaTimingDirective>("Verified major timing overrun",[
     ["DELEGATE","Use the standing instruction"],
     ["PROTECT_SCRIPT","Preserve all transitions"],
     ["TIGHTEN_TRANSITIONS","Tighten only unscripted transitions"]
    ],current.timingChoice,
    v=>edit(match.matchId,{timingChoice:v}),disabled||current.protectScript));
   block.append(card);
  }
  const actions=el("div","ppw-gorilla-actions");
  actions.append(btn(busy?"Saving…":port.showId?"Save audibles":"Save match contingencies",()=>void save(),
   disabled||!show.matches.length||!isDirty(showId)));
  if(isDirty(showId))actions.append(btn("Discard changes",()=>{
   if(!view)return;
   edits.delete(showId);baselines.delete(showId);loadChoices(showId);
   pendingSaves.delete(showId);error="";notice="";draw();
  },disabled));
  if(port.showId)actions.append(btn("Back to booking",goBack,busy));
  block.append(actions);root.append(block);
  const guarantees=el("section","ppw-staff-panel ppw-v22-gorilla-guarantees");guarantees.append(el("span","ppw-gorilla-eyebrow","AUTHORIAL GUARANTEES"),el("p","ppw-staff-muted","Scripted winners, finishes, running order, title transfers, contracts and medical facts remain protected. Extra match time uses spare airtime and adds fatigue. Commentary recovery needs an employed Road Agent."));if(!port.showId)root.append(guarantees);
 }
 void reload(port.showId);
 return goBack;
}
