import {v22Emblem,v22CompetitionNav} from "./v22-heritage-ui.js";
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
   el("p","ppw-muted","Who works well together? This is verified in-ring cooperation, not scripted animosity."));
  header.classList.add("ppw-v22-competition-mast");header.append(v22Emblem("network"));root.append(header,v22CompetitionNav("connections"));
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
  const field=el("label","ppw-field");
  field.append(el("span","","Roster wrestler"));
  const choose=document.createElement("select");
  choose.setAttribute("aria-label","Inspect roster wrestler connections");
  choose.disabled=loading;
  for(const p of view.roster){
   const option=document.createElement("option");
   option.value=p.personId;option.textContent=p.name;
   option.selected=p.personId===view.selectedPersonId;choose.append(option);
  }
  choose.value=view.selectedPersonId??"";
  choose.onchange=()=>void load(choose.value);
  field.append(choose);root.append(field);
  if(view.selectedPersonId&&port.openWrestler){
   const scout=el("button","ppw-connections-button","View wrestler dossier ↗") as HTMLButtonElement;
   scout.type="button";scout.onclick=()=>port.openWrestler?.(view!.selectedPersonId!);
   root.append(scout);
  }
  const list=el("section","ppw-connections-list");
  list.append(el("h2","","Recent connections"));
  const overview=el("section","ppw-pulse-world-overview");
  for(const [label,value] of [["Connections listed",view.connections.length],["Established partnerships",view.connections.filter(c=>c.established).length]] as const){
   const tile=el("div","ppw-pulse-world-metric");tile.append(el("small","",label),el("strong","",String(value)));overview.append(tile);
  }
  list.append(overview);
  if(!view.connections.length)
   list.append(el("p","ppw-muted","No established partnership or verified recent tag appearances yet."));
  for(const c of view.connections){
   const card=el("article","ppw-connection-card");
   card.dataset.connection=c.established?"established":"recent";
   card.append(el("span","ppw-connection-status",
    c.established?"ESTABLISHED PARTNERSHIP":"RECENT TEAMMATES"),
    el("h3","",c.name));
   if(port.openWrestler){
    const scout=el("button","ppw-connections-button","View "+c.name+"'s dossier ↗") as HTMLButtonElement;
    scout.type="button";scout.onclick=()=>port.openWrestler?.(c.personId);
    card.append(scout);
   }
   const facts=el("div","ppw-connection-facts ppw-v22-competition-stats");
   const metric=(label:string,value:string)=>{const cell=el("span","");cell.append(el("small","",label),el("strong","",value));return cell;};
   facts.append(metric("Recent tag shows",String(c.recentTagMatches)),metric("Familiarity",c.established?String(c.familiarity):"Not established"));
   if(c.established){
    facts.append(metric("Professional trust",c.professionalTrust.toFixed(1)));
    card.append(el("p","ppw-connection-verdict",
     c.professionalTrust>=70?"They have earned the trust to work together again.":
     c.professionalTrust<=30?"Recent work has left this partnership under strain.":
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
   card.append(facts);list.append(card);
  }
  root.append(list);
  root.append(el("p","ppw-muted",
   "Professional confidence changes only after independently verified tag matches. Winning, feuding and staged betrayals do not create real-life dislike."));
 }
 void load();
 return {refresh:()=>load(requested)};
}
