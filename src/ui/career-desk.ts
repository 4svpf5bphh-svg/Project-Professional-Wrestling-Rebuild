import {talentFace} from "./talent-facts.js";
import {openChoiceDialog} from "./choice-dialog.js";
import {legacyArtwork} from "./legacy-artwork.js";
import {arenaPulseArt} from "./arena-pulse-media.js";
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
 const hero=el("header","ppw-v22-career-hero ppw-legacy-art-surface");
 const heading=el("h1","","Talent Development");
 const art=arenaPulseArt("backstage","ppw-legacy-artwork");
 art.alt="";
 const dojoArt=legacyArtwork("developmental-dojo");
 hero.append(art,heading);
 const portfolio=el("section","ppw-v22-career-portfolio"),panel=el("section","ppw-v22-career-panel"),message=el("p","ppw-v22-career-message");
 const top=el("div","ppw-v22-career-top");
 top.append(button("‹ Back",()=>{if(port.back)port.back();else location.hash="#/roster";}));
 const makingStars=el("section","ppw-v22-development-projects");
 makingStars.append(el("h2","","Making Stars"),
  el("p","ppw-v22-career-message","Plan a career push for a signed wrestler. Choose a focus, then review their certified matches and audience response."),portfolio,message,panel);
 const openProjects=()=>{
  selectWorkspace(false);
  portfolio.querySelector<HTMLButtonElement>("[aria-haspopup=dialog]")?.focus();
 };
 const dojo=port.dojo&&port.changeDojo?developmentalDojo({dojo:port.dojo,changeDojo:port.changeDojo},openProjects,port.dossier):null;
 message.setAttribute("role","status");root.append(top,hero);
 let selectWorkspace=(training:boolean)=>{};
 if(dojo){
  const nav=el("nav","ppw-v22-development-tabs");
  nav.setAttribute("aria-label","Talent development workspaces");
  const projects=button("Making Stars",()=>selectWorkspace(false));
  const training=button("Developmental Dojo",()=>selectWorkspace(true));
  selectWorkspace=(showDojo:boolean)=>{
   makingStars.hidden=showDojo;dojo.panel.hidden=!showDojo;
   hero.replaceChildren(showDojo?dojoArt:art,heading);
   projects.setAttribute("aria-pressed",String(!showDojo));
   training.setAttribute("aria-pressed",String(showDojo));
   if(showDojo)dojo.open();
  };
  nav.append(projects,training);root.append(nav,dojo.panel);
  selectWorkspace(false);
 }
 root.append(makingStars);
 let selected:string|null=null,revision=0,saving=false;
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
  const sectionHead=el("header","ppw-v22-career-sectionhead");
  sectionHead.append(el("h2","","Project portfolio"),el("p","",projects.length+" of 3 career project slots used"));
  const choose=button("Choose roster wrestler",()=>openPicker(choose));
  choose.setAttribute("aria-haspopup","dialog");
  portfolio.replaceChildren(sectionHead,choose);
  for(const p of projects){
   const card=el("article","ppw-project-card");
   const choice=button("",async()=>{await select(p.id);panel.scrollIntoView({block:"start"});});
   choice.setAttribute("aria-pressed",String(selected===p.id));
   const title=el("span","",p.name);
   title.append(el("small","",isCareerApproach(p.approach)?careerApproaches[p.approach].title:"Career project"));
   choice.append(talentFace(p.name,p.id),title,el("b","",p.paused?"Paused":"Active"));
   const rail=el("div","ppw-development-rail");
   let strong=0;
   for(let i=directory.currentWeekIndex-8;i<directory.currentWeekIndex;i++){
    const marker=el("span");
    marker.dataset.response=p.form?.find(([week])=>week===i)?.[1]??"NONE";
    if(marker.dataset.response==="CONNECTED")strong++;
    rail.append(marker);
   }
   card.append(choice,el("p","",strong+" strong weeks · last eight"+(p.mentor?" · Mentor: "+p.mentor:"")),rail,
    button("Review project",()=>choice.click()),button("Dossier",()=>port.dossier(p.id)));
   portfolio.append(card);
  }
  const candidates=directory.people.filter(p=>!p.managerOnly&&!p.development&&p.momentum!=null&&p.popularity!=null&&p.momentum>p.popularity)
   .sort((a,b)=>b.momentum!-a.momentum!).slice(0,3);
  const watch=el("section","ppw-project-watch");
  watch.append(el("h3","","Breakout candidates"),el("p","","Loaded roster · momentum above current popularity"));
  for(const p of candidates){
   const row=button("",()=>port.dossier(p.personId));
   row.append(talentFace(p.name,p.personId),el("span","",p.name),el("small","","Momentum "+p.momentum+" · Popularity "+p.popularity));
   watch.append(row);
  }
  if(!candidates.length)watch.append(el("p","","No matches on this roster page."));
  portfolio.append(watch);
  if(!projects.length&&dojo)portfolio.append(button("Open structured prospect training",()=>{
   selectWorkspace(true);
   root.querySelector<HTMLButtonElement>(".ppw-v22-development-tabs [aria-pressed=true]")?.focus();
  }));
 };
 const roster=(search="",offset=0)=>port.directory({view:"ROSTER",search,offset,limit:25,sort:"NAME"});
 function openPicker(trigger:HTMLButtonElement){
  const content=el("div","ppw-choice-content");
  const form=document.createElement("form");
  form.className="ppw-v22-career-search";
  const search=document.createElement("input");
  search.type="search";search.placeholder="Search roster";
  search.setAttribute("aria-label","Search roster for career development");
  const submit=button("Search",()=>{});submit.type="submit";
  const options=el("div","ppw-choice-options");
  const paging=el("div","ppw-v22-career-paging");
  const previous=button("Previous",()=>void find(query,offset-25));
  const next=button("Next",()=>void find(query,offset+25));
  form.append(search,submit);paging.append(previous,next);content.append(form,options,paging);
  const dialog=openChoiceDialog("Choose roster wrestler",trigger,content,search);
  let query="",offset=0,request=0;
  function show(result:WrestlerDirectoryData){
   options.replaceChildren(...result.people.map(person=>button(person.ringName||person.name,()=>{
    dialog.close();void select(person.personId).then(()=>{
     portfolio.querySelector<HTMLElement>('[aria-haspopup="dialog"]')?.focus({preventScroll:true});
    });
   })));
   if(!result.people.length)options.append(el("p","","No matching wrestlers."));
   previous.disabled=offset===0;next.disabled=!result.hasMore;
   options.scrollTop=0;
  }
  async function find(text:string,page:number){
   const ticket=++request;
   previous.disabled=true;next.disabled=true;
   options.replaceChildren(el("p","","Searching roster…"));
   try{
    const result=await roster(text,page);
    if(!dialog.open||ticket!==request)return;
    query=text;offset=page;show(result);
   }catch(error){
    if(dialog.open&&ticket===request)options.replaceChildren(el("p","",
     error instanceof Error?error.message:"Unable to search the roster"));
   }
  }
  form.onsubmit=event=>{event.preventDefault();void find(search.value,0);};
  if(directory)show(directory);
 }
 const load=async()=>{
  try{const result=await roster();if(!root.isConnected)return;directory=result;paint();}
  catch(e){message.textContent=e instanceof Error?e.message:"Unable to load career portfolio";}
 };
 await load();if(directory&&!selected){const first=(directory as WrestlerDirectoryData).careerPortfolio?.[0];if(first)await select(first.id);}
}
