import {
 rightHandGuidance,type GuidanceAction,type GuidancePreferences,type GuidanceTopic,
} from "../../../src/domain/right-hand-guidance.js";
import type {RightHandCharacter} from "../../../src/domain/right-hand.js";
import {rightHandPortrait} from "../../../src/ui/right-hand.js";
import type {HostSection} from "../../../src/web/host-navigation.js";
import "../../../src/ui/right-hand-guidance.css";

const routes:Partial<Record<HostSection,readonly [GuidanceTopic,string]>>={
 home:["home","overview"],roster:["roster","wrestlerDirectory"],market:["market","wrestlerDirectory"],
 contracts:["contracts","contracts"],business:["business","business"],finances:["finances","business"],
 "business-events":["finances","business"],"business-activity":["finances","business"],
 "business-territories":["business","business"],commercials:["broadcast","business"],
 staff:["staff","staff"],planner:["planner","planner"],book:["planner","planner"],card:["planner","load"],
 programmes:["programmes","programmes"],calendar:["calendar","calendar"],championships:["championships","championships"],
 backstage:["backstage","backstage"],results:["results","resultsArchive"],news:["media","industryNews"],
 industry:["industry","industry"],promotions:["industry","industry"],broadcasts:["industry","industry"],
 records:["industry","industry"],"world-moments":["industry","worldHeritage"],
 "annual-awards":["industry","worldHeritage"],"hall-of-fame":["industry","worldHeritage"],
 legends:["collection","legendsVault"],collection:["collection","legendsVault"],wallet:["kayfabe","kpWorkspace"],
 kayfabe:["kayfabe","kpWorkspace"],achievements:["kayfabe","achievements"],
 settings:["settings",""],admin:["control",""],career:["development","wrestlerDirectory"],
 teams:["teams","tagTeams"],stables:["teams","stables"],connections:["teams","workingConnections"],
 tournaments:["tournaments","tournaments"],"ratings-war":["standing","business"],"business-standing":["standing","business"],
 gorilla:["gorilla","gorillaWorkspace"],notifications:["notifications","overview"],
};

type MentorOptions={
 character:RightHandCharacter;
 preferences:()=>GuidancePreferences;
 save:(action:GuidanceAction)=>Promise<void>;
 active:()=>boolean;
};

function control(label:string,action:()=>void){
 const b=document.createElement("button");
 b.type="button";b.textContent=label;b.className="ppw-right-hand-button";b.onclick=action;
 return b;
}
function openBriefing(topic:GuidanceTopic,options:MentorOptions,trigger:HTMLElement,manual:boolean,parent?:HTMLDialogElement){
 if(!options.active()||!trigger.isConnected||document.querySelector(".ppw-mentor-dialog[open]")||
  [...document.querySelectorAll("dialog[open]")].some(dialog=>dialog!==parent))return;
 const [title,brick,syble]=rightHandGuidance[topic];
 const dialog=document.createElement("dialog");
 dialog.className="ppw-mentor-dialog";
 dialog.setAttribute("aria-labelledby","ppw-mentor-heading");
 dialog.setAttribute("aria-describedby","ppw-mentor-advice");
 const header=document.createElement("header");
 const identity=document.createElement("div");
 const name=document.createElement("p");
 name.textContent=options.character==="BRICK"?"Brick · Right Hand":"Syble · Right Hand";
 const heading=document.createElement("h2");heading.id="ppw-mentor-heading";heading.textContent=title;
 identity.append(name,heading);
 header.append(rightHandPortrait(options.character,"ppw-right-hand-avatar"),identity);
 const advice=document.createElement("p");advice.id="ppw-mentor-advice";
 advice.textContent=options.character==="BRICK"?brick:syble;
 const notice=document.createElement("p");notice.hidden=true;notice.setAttribute("role","alert");
 const actions=document.createElement("div");actions.className="ppw-mentor-actions";
 async function finish(decision:"read"|"dismissed"){
  if(!dialog.open||proceed.disabled)return;
  if(manual&&decision==="read"){dialog.close();return;}
  proceed.disabled=dismiss.disabled=true;
  notice.hidden=true;
  try{
   await options.save({topic,decision});
   if(dialog.open)dialog.close();
  }catch{
   if(!dialog.isConnected)return;
   notice.textContent="Couldn’t save your preference. Try again or close this briefing.";
   notice.hidden=false;
   close.hidden=false;
  }finally{proceed.disabled=dismiss.disabled=false;}
 }
 const proceed=control("Continue",()=>void finish("read"));
 proceed.autofocus=true;
 const dismiss=control("Don’t show again",()=>void finish("dismissed"));
 const close=control("Close",()=>dialog.close());
 close.hidden=true;
 actions.append(proceed,dismiss,close);
 dialog.append(header,advice,notice,actions);
 dialog.addEventListener("cancel",event=>{
  if(manual||!notice.hidden)return;
  event.preventDefault();
  void finish("read");
 });
 dialog.addEventListener("close",()=>{
  dialog.remove();
  if(trigger.isConnected)trigger.focus({preventScroll:true});
 },{once:true});
 const closeWithParent=()=>dialog.close();
 parent?.addEventListener("close",closeWithParent,{once:true});
 dialog.addEventListener("close",()=>parent?.removeEventListener("close",closeWithParent),{once:true});
 document.body.append(dialog);
 dialog.showModal();
}

export function mentorVisit(root:HTMLElement,section:HostSection,options:MentorOptions,trigger:HTMLElement,input:{
 preparing:()=>boolean;ready:boolean;manualOnly:boolean;
}){
 const route=routes[section];
 if(!route)return null;
 const [base,read]=route;
 const topic=():GuidanceTopic=>section==="home"&&input.preparing()?"preparation":
  section==="commercials"&&root.querySelector("#ppw-business-SPONSOR:not([hidden])")?"sponsor":base;
 let ready=input.ready,frame=0,interacted=false;
 const attempted=new Set<GuidanceTopic>();
 const markInteraction=(event:Event)=>{
  if(event.target instanceof Element&&!event.target.closest('[role="tab"]'))interacted=true;
 };
 root.addEventListener("pointerdown",markInteraction,true);
 root.addEventListener("input",markInteraction,true);
 const offer=()=>{
  if(!ready||input.manualOnly||interacted||!root.isConnected||!options.active()||
   options.preferences().enabled===false||document.querySelector("dialog[open]"))return;
  const active=document.activeElement;
  if(active instanceof HTMLElement&&root.contains(active)&&active.matches("input,select,textarea,[contenteditable=true]"))return;
  const key=topic();
  if(attempted.has(key)||options.preferences().seen?.[key])return;
  attempted.add(key);
  openBriefing(key,options,active instanceof HTMLElement&&root.contains(active)?active:trigger,false);
 };
 const schedule=()=>{
  if(frame)return;
  frame=requestAnimationFrame(()=>{frame=0;offer();});
 };
 const observer=section==="commercials"?new MutationObserver(schedule):null;
 observer?.observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:["hidden"]});
 if(ready)schedule();
 return {
  root,
  manual:()=>openBriefing(topic(),options,trigger,true),
  read:(method:string)=>{if(method===read){ready=true;schedule();}},
  stop:()=>{
   cancelAnimationFrame(frame);observer?.disconnect();
   root.removeEventListener("pointerdown",markInteraction,true);
   root.removeEventListener("input",markInteraction,true);
  },
 };
}

export function mentorSubscreen(root:HTMLDialogElement,topic:GuidanceTopic,trigger:HTMLElement,options:MentorOptions){
 const help=control("Right Hand help",()=>openBriefing(topic,options,help,true,root));
 help.setAttribute("aria-haspopup","dialog");
 trigger.before(help);
 if(options.preferences().enabled!==false&&!options.preferences().seen?.[topic]&&
  root.open&&!root.querySelector("input:focus,select:focus,textarea:focus"))
  openBriefing(topic,options,help,false,root);
}
