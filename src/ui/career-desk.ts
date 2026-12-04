import {developmentalDojo,type DojoPort} from "./developmental-dojo.js";
import type {DirectoryFilter} from "../db/wrestler-directory.js";
import type {WrestlerDirectoryData} from "./roster-market.js";
import type {WrestlerProfilePort} from "./wrestler-profile.js";
import {careerDevelopmentPanel,type ProjectDecision} from "./career-project.js";
import {careerApproaches,isCareerApproach} from "../domain/career-project.js";

interface Port extends Partial<DojoPort> {
 directory(filter:DirectoryFilter):Promise<WrestlerDirectoryData>;
 profile:WrestlerProfilePort["load"];
 save:NonNullable<WrestlerProfilePort["saveProject"]>;
 dossier(id:string):void;
 back?():void;
}
const el=(tag:string,cls="",copy="")=>{const x=document.createElement(tag);x.className=cls;x.textContent=copy;return x;};
const button=(copy:string,action:()=>void)=>{const x=el("button","ppw-v22-career-button",copy) as HTMLButtonElement;x.type="button";x.onclick=action;return x;};
export async function mountCareerDesk(root:HTMLElement,port:Port){
 root.replaceChildren();root.classList.add("ppw-v22-career-desk");
 const hero=el("header","ppw-v22-career-hero");
 hero.append(el("span","","ROSTER"),el("h1","","Talent Development"));
 const metrics=el("div","ppw-v22-career-metrics"),portfolio=el("section","ppw-v22-career-portfolio"),picker=el("section","ppw-v22-career-picker"),panel=el("section","ppw-v22-career-panel"),message=el("p","ppw-v22-career-message");
 const top=el("div","ppw-v22-career-top");
 top.append(button("‹ Back",()=>{if(port.back)port.back();else location.hash="#/roster";}));
 const makingStars=el("section","ppw-v22-development-projects");
 makingStars.append(el("h2","","Making Stars"),metrics,portfolio,picker,message,panel);
 const dojo=port.dojo&&port.changeDojo?developmentalDojo({dojo:port.dojo,changeDojo:port.changeDojo}):null;
 message.setAttribute("role","status");root.append(top,hero);
 let selectWorkspace=(training:boolean)=>{};
 if(dojo){
  const nav=el("nav","ppw-v22-development-tabs");
  nav.setAttribute("aria-label","Talent development workspaces");
  const projects=button("Making Stars",()=>selectWorkspace(false));
  const training=button("Developmental Dojo",()=>selectWorkspace(true));
  selectWorkspace=(showDojo:boolean)=>{
   makingStars.hidden=showDojo;dojo.hidden=!showDojo;dojo.open=showDojo;
   projects.setAttribute("aria-pressed",String(!showDojo));
   training.setAttribute("aria-pressed",String(showDojo));
  };
  nav.append(projects,training);root.append(nav,dojo);
  selectWorkspace(false);
 }
 root.append(makingStars);
 let selected:string|null=null,revision=0,offset=0,query="",picking=false,saving=false;
 let directory:WrestlerDirectoryData|null=null;let generation=0;
 const select=async(id:string)=>{
  selected=id;paint();const ticket=++generation;panel.replaceChildren(el("p","","Opening development project…"));message.textContent="";
  try{const view=await port.profile(id);if(ticket!==generation||!root.isConnected)return;
   revision=view.worldRevision;panel.replaceChildren(el("h2","",view.persona.personaName||view.name),careerDevelopmentPanel(view,decision=>void save(id,decision)),button("View dossier",()=>port.dossier(id)));
  }catch(e){if(ticket===generation)panel.replaceChildren(el("p","",e instanceof Error?e.message:"Unable to open project"));}
 };
 const save=async(id:string,decision:ProjectDecision)=>{
  if(saving||id!==selected)return;saving=true;message.textContent="Saving…";
  try{const result=await port.save({...decision,personId:id,expectedRevision:revision,requestId:crypto.randomUUID()});if(result.status==="STALE")throw Error("The World changed. Review the project before trying again.");
   await load();if(selected===id)await select(id);message.textContent="Career project updated.";
  }catch(e){message.textContent=e instanceof Error?e.message:"Unable to save project";}finally{saving=false;}
 };
 const paint=()=>{
  if(!directory)return;const projects=directory.careerPortfolio??[];
  metrics.replaceChildren();for(const [n,label] of [[projects.length+"/3","Slots used"],["8","Review weeks"],["4","Approaches"]]){const box=el("div");box.append(el("strong","",n),el("small","",label));metrics.append(box);}
  const sectionHead=el("header","ppw-v22-career-sectionhead");sectionHead.append(el("h2","","Project portfolio"),el("p","","Private to your promotion"));portfolio.replaceChildren(sectionHead);
  for(const p of projects){const choice=button(p.name,()=>void select(p.id));choice.setAttribute("aria-pressed",String(selected===p.id));choice.append(el("small","",isCareerApproach(p.approach)?careerApproaches[p.approach].title+(p.paused?" · Paused":""):p.paused?"Paused":"Active"));portfolio.append(choice);}
  if(!projects.length)portfolio.append(el("p","","No private projects yet."));
  portfolio.append(button(picking?"Close roster picker":"Choose roster wrestler",()=>{picking=!picking;paint();}));
  picker.replaceChildren();picker.hidden=!picking;if(!picking)return;
  const form=document.createElement("form"),search=document.createElement("input");search.type="search";search.value=query;search.placeholder="Find a wrestler";search.setAttribute("aria-label","Search roster for career development");
  const submit=button("Search",()=>{});submit.type="submit";form.onsubmit=e=>{e.preventDefault();query=search.value;offset=0;void load();};form.append(search,submit);picker.append(form);
  for(const p of directory.people)picker.append(button(p.ringName||p.name,()=>{picking=false;paint();void select(p.personId);}));
  if(!directory.people.length)picker.append(el("p","","No matching wrestlers."));
  const paging=el("div","ppw-v22-career-paging");const prev=button("Previous",()=>{offset=Math.max(0,offset-25);void load();});prev.disabled=offset===0;const next=button("Next",()=>{offset+=25;void load();});next.disabled=!directory.hasMore;paging.append(prev,next);picker.append(paging);
 };
 let loading=0;const load=async()=>{const ticket=++loading;try{const result=await port.directory({view:"ROSTER",search:query,offset,limit:25,sort:"NAME"});if(ticket!==loading||!root.isConnected)return;directory=result;paint();}catch(e){if(ticket===loading)message.textContent=e instanceof Error?e.message:"Unable to load career portfolio";}};
 await load();if(directory&&!selected){const first=(directory as WrestlerDirectoryData).careerPortfolio?.[0];if(first)await select(first.id);}
}
