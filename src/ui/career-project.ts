import {careerApproaches,careerProjectReview,developmentRead,type CareerApproach} from "../domain/career-project.js";
import type {CareerProjectEdit} from "../db/career-projects.js";
import type {readWrestlerProfile} from "../db/wrestler-profile.js";
import {wrestlerLabel} from "./wrestler-card.js";

type Profile=Awaited<ReturnType<typeof readWrestlerProfile>>;
export type ProjectDecision=Pick<CareerProjectEdit,"action"|"approach"|"mentorId">;
const el=(tag:string,text?:string,cls?:string)=>{
 const node=document.createElement(tag);
 if(text)node.textContent=text;
 if(cls)node.className=cls;
 return node;
};
const when=(index:number)=>"Y"+(Math.floor(index/52)+1)+" W"+(index%52+1);
const button=(label:string,action:()=>void,secondary=false)=>{
 const node=el("button",label,"ppw-profile-action"+(secondary?" ppw-career-secondary":""));
 node.setAttribute("type","button");
 node.onclick=action;
 return node;
};

export function careerDevelopmentPanel(view:Profile,save:((decision:ProjectDecision)=>void)|undefined){
 const panel=el("section",undefined,"ppw-profile-section ppw-development ppw-v22-career");
 panel.id="wrestler-career-development";
 panel.tabIndex=-1;
 const mast=el("div",undefined,"ppw-v22-career-mast");mast.append(el("span","PPW / PRIVATE DEVELOPMENT","ppw-v22-career-kicker"),el("h2","Career development"),el("strong","Making stars"),el("p","Build a career through evidence, not guaranteed wins."));panel.append(mast);
 const metrics=el("div",undefined,"ppw-v22-career-metrics");
 for(const [label,value] of [["Project slots",view.careerProjectCount==null?"—":view.careerProjectCount+"/3"],["Review window","8 weeks"],["Approaches","4"]] as const){const tile=el("div",undefined,"ppw-pulse-world-metric");tile.append(el("small",label),el("strong",value));metrics.append(tile);}panel.append(metrics);
 const assessment=developmentRead({
  ring:view.inRingQuality,craft:view.matchCraft,presentation:view.presentation,
  aptitude:view.developmentAptitude??null,popularity:view.popularity,recognition:view.recognition
 });
 const assessmentDetails=el("details",undefined,"ppw-development-assessment");
 assessmentDetails.append(el("summary","Scouting assessment"));
 for(const fact of [assessment.strength,assessment.risk,assessment.potential,assessment.reach,assessment.firstOpportunity]){
  if(fact)assessmentDetails.append(el("p",fact));
 }
 panel.append(assessmentDetails);
 const project=view.careerProject;
 if(project){
  const route=careerApproaches[project.approach];
  const review=careerProjectReview(project,view.currentWeekIndex);
  const lead=el("div",undefined,"ppw-development-brief");
  lead.append(el("span",review.state,"ppw-development-status"),el("h3",route.title),
   el("p",route.opportunity));
  if(project.mentorName){
   const mentor=view.careerMentors?.find(m=>m.id===project.mentorId);
   const situation=!mentor?"No remaining deal with your promotion":
    !mentor.available?"Currently unavailable":
    mentor.accepted?"Discussed in Backstage":
    mentor.trust!=null&&mentor.trust>=58?"Established working trust":"Still building working trust";
   lead.append(el("p",project.mentorName+" · "+situation,"ppw-development-mentor"));
   if(mentor&&['FEATURED','UPPER_CARD','MAIN_EVENT','SPECIAL_ATTRACTION'].includes(mentor.role))
    lead.append(el("p","The veteran also has a "+wrestlerLabel(mentor.role).toLowerCase()+" role to maintain."));
  }
  panel.append(lead);
  const weeks=el("ul",undefined,"ppw-development-results");
  for(const item of review.weeks.slice().reverse()){
   const response={CONNECTED:item.result==="LOSS"?"Crowd connected in defeat":"Crowd connected",MIXED:"Mixed reaction",COOL:"Crowd cooled"}[item.response];
   const row=el("li");
   row.dataset.response=item.response;
   row.append(el("span",when(item.weekIndex)),el("strong",item.showName),
    el("span",response+" · "+Math.round(item.crowd)+"/100"+
     (item.stars===null?"":" · "+item.stars.toFixed(2)+"★")+
     (item.matchCraftLesson?" · Match craft lesson":"")));
   weeks.append(row);
  }
  panel.append(el("p",review.connected+" strong "+(review.connected===1?"week":"weeks")+
   " in the past eight","ppw-development-progress"));
  if(weeks.children.length){
   const rail=el("div",undefined,"ppw-development-rail");
   rail.setAttribute("aria-hidden","true");
   for(let index=Math.max(project.startedWeekIndex,view.currentWeekIndex-8);
    index<view.currentWeekIndex;index++){
    const marker=el("span");
    marker.dataset.response=review.weeks.find(item=>item.weekIndex===index)?.response??"NONE";
    rail.append(marker);
   }
   panel.append(rail,weeks);
  }
  if(review.latest?.response==="COOL")panel.append(el("p",
   "Try a smaller role, a more experienced opponent or a fresh angle on the next card."));
  if(!view.onYourRoster)panel.append(el("p","A new deal is needed to book them again."));
  else if(view.medicalWeeksRemaining)panel.append(el("p",
   "Medical clearance is expected in "+view.medicalWeeksRemaining+" weeks. Review the project when they can return."));
 }
 if(!save||!view.canEditCareerProject)return panel;
 if(project){
  const actions=el("div",undefined,"ppw-development-actions");
  actions.append(button(project.paused?"Resume project":"Pause project",
   ()=>save({action:project.paused?"RESUME":"PAUSE"}),true));
  const abandon=el("details");
  abandon.append(el("summary","Abandon project"),el("p","This frees a project slot and clears its progress notes."));
  abandon.append(button("Abandon this project",()=>save({action:"ABANDON"}),true));
  panel.append(actions,abandon);
 }
 if(!view.onYourRoster||view.status==="RETIRED")return panel;
 const count=view.careerProjectCount??0;
 if(!project&&count>=3){
  panel.append(el("p","All three career project slots are in use."));
  return panel;
 }
 const editor=el("details",undefined,"ppw-development-editor") as HTMLDetailsElement;
 editor.append(el("summary",project?"Revise approach":"Start a career project"));
 if(!project)editor.append(el("p",count+" of 3 project slots in use"));
 const controls=el("fieldset",undefined,"ppw-development-approaches");
 controls.append(el("legend","Choose an approach"));
 const mentorList=el("fieldset",undefined,"ppw-development-approaches") as HTMLFieldSetElement;
 mentorList.append(el("legend","Choose a veteran"));
 let approach:CareerApproach|undefined=project?.approach;
 let mentorId=project?.mentorId??undefined;
 const confirm=button(project?"Save approach":"Start project",()=>save({
  action:"SET",approach,mentorId:approach==="MENTORSHIP"?mentorId:undefined
 })) as HTMLButtonElement;
 const refresh=()=>{
  mentorList.hidden=approach!=="MENTORSHIP";
  confirm.disabled=!approach||(approach==="MENTORSHIP"&&!mentorId);
 };
 for(const key of Object.keys(careerApproaches) as CareerApproach[]){
  const label=el("label");
  const input=document.createElement("input");
  input.type="radio";input.name="career-approach-"+view.personId;input.checked=approach===key;
  input.onchange=()=>{approach=key;refresh();};
  label.append(input,el("span",careerApproaches[key].title));
  controls.append(label);
 }
 const options=view.careerMentors??[];
 if(!options.length)mentorList.append(el("p",
  view.careerStage==="PROSPECT"||view.careerStage==="PRIME"?
   "A signed veteran with remaining dates in this division is needed.":
   "The match-craft programme is designed for prospects and prime wrestlers. Choose another approach."));
 for(const mentor of options){
  const label=el("label");
  const input=document.createElement("input");
  input.type="radio";input.name="career-mentor-"+view.personId;input.checked=mentorId===mentor.id;
  input.onchange=()=>{mentorId=mentor.id;refresh();};
  label.append(input,el("span",mentor.name+
   (mentor.accepted?" · Asked to mentor":mentor.available?"":" · Currently unavailable")));
  mentorList.append(label);
 }
 if(mentorId&&!options.some(m=>m.id===mentorId))mentorId=undefined;
 editor.append(controls,mentorList,confirm);panel.append(editor);
 refresh();
 return panel;
}
