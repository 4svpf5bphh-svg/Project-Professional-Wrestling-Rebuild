import {talentFace} from "./talent-facts.js";
import {createChoiceDialog} from "./choice-dialog.js";
import {confirmAction} from "./confirm-action.js";
import type {changeDojoPlace,readDevelopmentalDojo} from "../db/developmental-dojo.js";

export interface DojoPort{
 dojo():ReturnType<typeof readDevelopmentalDojo>;
 changeDojo(input:Omit<Parameters<typeof changeDojoPlace>[1],"worldId"|"promotionId"|"playerId">):
  ReturnType<typeof changeDojoPlace>;
}

const el=(tag:string,text="")=>{
 const node=document.createElement(tag);
 node.textContent=text;
 return node;
};
const button=(label:string,action:()=>void)=>{
 const node=document.createElement("button");
 node.type="button";node.className="ppw-v22-career-button";node.textContent=label;node.onclick=action;
 return node;
};

export function developmentalDojo(port:DojoPort,openProjects:()=>void,dossier?:(id:string)=>void){
 const dojo=el("section");
 dojo.className="ppw-v22-career-panel ppw-dojo-panel";
 const body=el("section");
 dojo.append(el("h2","Training places"),el("p","Structured prospect training with a contracted Trainer. Complete lessons and certified match weeks to graduate."),body);
 let view:Awaited<ReturnType<typeof readDevelopmentalDojo>>|null=null,busy=false,loading=false;
 let feedback="";
 function paint(){
  if(!view)return;
  const active=view.places.filter(p=>p.status==="TRAINING"||p.status==="READY");
  const overview=el("div");overview.className="ppw-dojo-overview";
  const trainer=el("div");trainer.className="ppw-dojo-trainer";
  const trainerCopy=el("div");
  trainerCopy.append(el("small","Trainer"),el("h3",view.trainer?(view.trainerName??"Trainer active"):"No Trainer employed"));
  trainer.append(trainerCopy,button("Staff Office",()=>{location.hash="#/staff";}));
  overview.append(trainer);
  const stats=el("div");stats.className="ppw-dojo-metrics";
  for(const [label,value] of [["Occupied places",active.length+" / "+view.capacity],
   ["Weekly stipends","$"+active.filter(p=>p.status==="TRAINING"&&view!.trainer).length*view.stipend]]){
   const stat=el("div");stat.append(el("small",label!),el("strong",value!));stats.append(stat);
  }
  overview.append(stats,el("small","$"+view.stipend+" per completed training week · Graduation: "+
   view.lessonsNeeded+" lessons and "+view.matchWeeksNeeded+" match weeks"));
  body.replaceChildren(overview);
  if(!view.trainer)body.append(el("p",active.some(p=>p.status==="TRAINING")?
   "No Trainer employed. Lessons are paused until a Trainer is hired in the Staff Office. Existing placements are retained.":
   "Hire a Trainer in the Staff Office to run sessions."));
  else{
   if(!active.length&&!view.prospects.length)body.append(el("p","Sign an eligible prospect to offer a place."));
  }
  if(view.canEdit&&view.trainer&&active.length<view.capacity&&view.prospects.length){
   body.append(createChoiceDialog("Enrol a prospect","",[
    {value:"",label:"Choose a signed prospect"},
    ...view.prospects.map(person=>({value:person.personId,label:person.name}))
   ],id=>{
    const prospect=view?.prospects.find(person=>person.personId===id);
    if(prospect)void act("ENROL",id,prospect.name);
   },busy));
  }
  for(const place of view.places){
   const card=el("article");card.className="ppw-dojo-place";
   const state={TRAINING:"Training",READY:"Ready to graduate",GRADUATED:"Graduated",ENDED:"Placement ended"}[place.status];
   const heading=el("div");heading.className="ppw-dojo-place-title";
   heading.append(talentFace(place.name,place.personId),el("h3",place.name),el("small",place.status==="TRAINING"&&!view.trainer?"Awaiting Trainer":state));
   const progress=el("div");progress.className="ppw-dojo-progress";
   for(const {name,value,target} of [
    {name:"Lessons",value:place.lessons,target:view.lessonsNeeded},
    {name:"Match weeks",value:place.matchWeeks,target:view.matchWeeksNeeded},
   ]){
    const group=el("div"),label=el("label",name);
    label.append(el("b",value+"/"+target));
    const bar=document.createElement("progress");
    bar.max=target;bar.value=value;
    bar.setAttribute("aria-label",name+" for "+place.name);
    group.append(label,bar);progress.append(group);
   }
   card.append(heading,progress);
   const actions=el("div");actions.className="ppw-dojo-actions";
   if(view.canEdit&&place.status==="READY"){
    const graduate=button("Graduate "+place.name,()=>void act("GRADUATE",place.personId,place.name));
    graduate.dataset.ppwAction="primary";actions.append(graduate);
   }
   if(view.canEdit&&(place.status==="READY"||place.status==="TRAINING"))
    actions.append(button("Close placement",()=>void act("RELEASE",place.personId,place.name)));
   if(dossier)actions.append(button("Dossier",()=>dossier(place.personId)));
   if(actions.childElementCount)card.append(actions);
   body.append(card);
  }
  body.append(button("My roster",()=>{location.hash="#/roster";}));
  if(view.places.some(place=>place.status==="GRADUATED"))
   body.append(button("Plan a graduate’s career push",openProjects));
  if(feedback){
   const status=el("p",feedback);status.setAttribute("role","status");body.append(status);
  }
 }
 async function load(){
  if(loading)return;
  loading=true;
  body.replaceChildren(el("p","Opening the Dojo…"));
  try{view=await port.dojo();paint();}
  catch(error){body.replaceChildren(el("p",error instanceof Error?error.message:"The Dojo could not be opened"),
   button("Retry",()=>void load()));}
  finally{loading=false;}
 }
 async function act(action:"ENROL"|"GRADUATE"|"RELEASE",personId:string,name:string){
  if(!view||busy)return;
  const label={ENROL:"Enrol prospect",GRADUATE:"Graduate prospect",RELEASE:"Close placement"}[action];
  const description=action==="ENROL"?"Add "+name+" to the Dojo for $"+view.stipend+" per completed training week?":
   action==="GRADUATE"?"Record "+name+"’s graduation and return the training place?":
    "Close "+name+"’s training placement?";
  if(!await confirmAction(description,{title:label,confirm:label,destructive:action==="RELEASE"})||busy)return;
  busy=true;feedback="";
  try{
   const result=await port.changeDojo({action,personId,requestId:crypto.randomUUID(),expectedRevision:view.revision});
   if(result.status==="STALE")throw new Error("The World changed. Reopen the Dojo to review the available places.");
   feedback=action==="GRADUATE"?"Graduation recorded.":action==="ENROL"?"Prospect enrolled.":"Placement closed.";
   await load();
  }catch(error){feedback=error instanceof Error?error.message:"The placement could not be updated.";}
  finally{busy=false;paint();}
 }
 return {panel:dojo,open(){if(!view)void load();}};
}
