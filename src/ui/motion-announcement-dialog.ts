import type {MotionAnnouncement} from "./motion-announcements.js";
import "./motion-announcement.css";

function part(tag:string,className:string,text?:string){
 const node=document.createElement(tag);
 node.className=className;
 if(text!==undefined)node.textContent=text;
 return node;
}

/** A full-screen broadcast bulletin over the current screen. It reads only the
 * certified event it is given, writes nothing and returns focus on close. */
export function openMotionAnnouncement(anchor:HTMLElement,origin:HTMLElement|null,event:MotionAnnouncement){
 const dialog=document.createElement("dialog");
 dialog.className="ppw-motion-announcement";
 dialog.dataset.kind=event.kind;
 dialog.setAttribute("aria-label",event.label+" · "+event.title);
 const stage=part("div","ppw-motion-stage");
 stage.setAttribute("aria-hidden","true");
 stage.append(part("i","ppw-motion-beam"),part("i","ppw-motion-beam ppw-motion-beam-right"),part("i","ppw-motion-sweep"));
 const card=part("div","ppw-motion-card");
 const banner=part("div","ppw-motion-banner");
 banner.append(part("span","ppw-motion-bug","PPW"),part("small","ppw-motion-label",event.label));
 const art=event.artwork?.();
 const hero=part("div","ppw-motion-hero");
 if(art){
  hero.append(part("i","ppw-motion-halo"),art);
  art.classList.add("ppw-motion-art");
 }else hero.hidden=true;
 const title=part("h2","ppw-motion-title",event.title);
 const description=part("p","ppw-motion-copy",event.description);
 card.append(banner,hero,title,description);
 if(event.facts?.length){
  const ledger=part("dl","ppw-motion-facts");
  for(const fact of event.facts){
   const row=part("div","");
   row.append(part("dt","",fact.label),part("dd","",fact.value));
   ledger.append(row);
  }
  card.append(ledger);
 }
 const actions=part("div","ppw-motion-actions");
 let response:(()=>void)|undefined;
 function button(name:string,activate:()=>void,className=""){
  const control=document.createElement("button");
  control.type="button";control.textContent=name;control.onclick=activate;
  if(className)control.className=className;
  actions.append(control);return control;
 }
 for(const action of event.actions??[])button(action.label,()=>{response=action.run;dialog.close();},"ppw-motion-action");
 const close=button(event.actions?.length?"Not now":"Continue",()=>dialog.close(),event.actions?.length?"ppw-motion-quiet":"ppw-motion-primary");
 close.autofocus=true;
 card.append(actions);dialog.append(stage,card);
 // A tap on the darkened stage closes the bulletin, as Escape does.
 dialog.addEventListener("click",clicked=>{if(clicked.target===dialog||clicked.target===stage)dialog.close();});
 const observer=new MutationObserver(()=>{if(!anchor.isConnected&&dialog.open)dialog.close();});
 const navigation=new AbortController();
 const dismiss=()=>{if(dialog.open)dialog.close();};
 addEventListener("hashchange",dismiss,{signal:navigation.signal});
 addEventListener("pagehide",dismiss,{signal:navigation.signal});
 function cleanup(){
  navigation.abort();
  observer.disconnect();
  dialog.remove();
 }
 dialog.addEventListener("close",()=>{
  cleanup();
  if(!anchor.isConnected)return;
  const target=origin?.isConnected&&origin!==document.body?origin:anchor;
  if(target===anchor&&!anchor.hasAttribute("tabindex"))anchor.tabIndex=-1;
  target.focus({preventScroll:true});
  response?.();
 },{once:true});
 document.body.append(dialog);
 try{dialog.showModal();}catch{cleanup();return false;}
 observer.observe(document.body,{subtree:true,childList:true});
 return true;
}
