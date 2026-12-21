import {workingPartnershipIsStrained} from "../domain/working-relationship-evolution.js";
import {createChoiceDialog} from "./choice-dialog.js";
import {talentWorkspaceFrame} from "./talent-workspace-frame.js";
/** Small-screen wrestler-to-wrestler professional connections, original PPW
 * evidence rules. Match chemistry is NEVER equivalent to personal hostility.
 */
import type {readWorkingConnections} from "../db/working-connections-workspace.js";
export type WorkingConnectionsView=Awaited<ReturnType<typeof readWorkingConnections>>;
export interface WorkingConnectionsPort {
 load(personId?:string):Promise<WorkingConnectionsView>;
 openWrestler?(personId:string):void;
}
const el=(tag:string,cls="",label="")=>{
 const x=document.createElement(tag);x.className=cls;x.textContent=label;return x;
};
export function mountWorkingConnections(root:HTMLElement,
 port:WorkingConnectionsPort,onBack?:()=>void){
 let view:WorkingConnectionsView|null=null,loading=false,error="",requested:string|undefined;
 async function load(personId?:string){
  requested=personId;loading=true;render();
  try{view=await port.load(personId);error="";}
  catch(e){error=e instanceof Error?e.message:"Connections are unavailable";}
  finally{loading=false;render();}
 }
 function render(){
  root.classList.add("ppw-editor","ppw-working-connections");
  root.replaceChildren();
  const header=el("header","ppw-connections-header");
  if(onBack){
   const back=el("button","ppw-connections-button","← Back to card") as HTMLButtonElement;
   back.type="button";back.onclick=onBack;header.append(back);
  }
  header.append(el("span","ppw-eyebrow","THE LOCKER ROOM / RELATIONSHIPS"),
   el("h1","","Working connections"),
   el("p","ppw-muted","Review tag teammates and established professional connections."));
  root.append(header,talentWorkspaceFrame("connections",header));
  if(error)root.append(el("p","ppw-alert ppw-error",error));
  if(!view){
   const retry=el("button","ppw-connections-button",loading?"Loading…":"Retry") as HTMLButtonElement;
   retry.type="button";retry.disabled=loading;retry.onclick=()=>void load(requested);
   root.append(retry);return;
  }
  if(!view.roster.length){
   root.append(el("p","ppw-muted","No signed wrestlers on your current roster."));
   return;
  }
  const inspect=el("section","ppw-v22-connections-inspect");inspect.append(el("span","ppw-eyebrow","INSPECT WRESTLER"));const selected=view.roster.find(p=>p.personId===view?.selectedPersonId);
  const summary=el("div","ppw-v22-connection-selection");summary.append(el("strong","",selected?.name??"Choose a wrestler"),createChoiceDialog("Change wrestler",view.selectedPersonId??"",view.roster.map(p=>({value:p.personId,label:p.name})),id=>void load(id),loading));inspect.append(summary);root.append(inspect);
  if(view.selectedPersonId&&port.openWrestler){
   const scout=el("button","ppw-connections-button","View wrestler dossier ↗") as HTMLButtonElement;
   scout.type="button";scout.onclick=()=>port.openWrestler?.(view!.selectedPersonId!);
   inspect.append(scout);
  }
  const list=el("section","ppw-connections-list");
  list.append(el("h2","","Recent connections"));
  const overview=el("section","ppw-pulse-world-overview");
  for(const [label,value] of [["Connections listed",view.connections.length],["Established connections",view.connections.filter(c=>c.established).length]] as const){
   const tile=el("div","ppw-pulse-world-metric");tile.append(el("small","",label),el("strong","",String(value)));overview.append(tile);
  }
  list.append(overview);
  if(!view.connections.length)
   list.append(el("p","ppw-muted","No established connections or recent tag teammates yet."));
  for(const c of view.connections){
   const card=el("article","ppw-connection-card");
   card.dataset.connection=c.established?"established":"recent";
   card.append(el("span","ppw-connection-status",
    c.established?"ESTABLISHED CONNECTION":"RECENT TEAMMATES"),
    el("h3","",c.name));
   if(port.openWrestler){
    const scout=el("button","ppw-connections-button","View "+c.name+"'s dossier ↗") as HTMLButtonElement;
    scout.type="button";scout.onclick=()=>port.openWrestler?.(c.personId);
    card.append(scout);
   }
   const facts=el("div","ppw-connection-facts");
   facts.append(el("span","","Recent tag shows · "+c.recentTagMatches),
    el("span","","Familiarity · "+(c.established?c.familiarity:"Not established")));
   if(c.established){
    facts.append(el("span","","Professional trust · "+Math.round(c.professionalTrust)));
    card.append(el("p","ppw-connection-verdict",
     c.professionalTrust>=70?"They have earned the trust to work together again.":
     workingPartnershipIsStrained(c.professionalTrust,c.lastDevelopment?.kind)?"This professional connection is under strain.":
     "A workable connection, with trust still being earned between the ropes."));
    if(c.tags.length)card.append(el("p","ppw-muted","Background · "+c.tags.join(", ")));
    if(c.lastDevelopment)
     card.append(el("p","ppw-muted",
      (c.lastDevelopment.kind==="STRAIN"?
       "Professional confidence strained":"Working partnership improved")+
      " · Y"+(Math.floor(c.lastDevelopment.weekIndex/52)+1)+
      " W"+(c.lastDevelopment.weekIndex%52+1)));
   }else card.append(el("p","ppw-muted",
    "A recent teammate, but no established professional relationship yet."));
   card.insertBefore(facts,card.querySelector(".ppw-connection-verdict"));if(c.established){const meter=document.createElement("progress");meter.max=100;meter.value=c.professionalTrust;meter.setAttribute("aria-label",c.name+" professional trust");meter.className="ppw-v22-trust-track";card.append(meter);}list.append(card);
  }
  root.append(list);
  root.append(el("p","ppw-muted",
   "Tag matches between teammates can improve or strain professional trust. Singles bouts and matches against each other build in-ring chemistry."));
 }
 void load();
 return {refresh:()=>load(requested)};
}
