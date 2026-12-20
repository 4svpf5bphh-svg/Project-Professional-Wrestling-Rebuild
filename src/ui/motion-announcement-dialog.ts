import type {MotionAnnouncement} from "./motion-announcements.js";
import "./motion-announcement.css";

export function openMotionAnnouncement(anchor:HTMLElement,origin:HTMLElement|null,event:MotionAnnouncement){
 const dialog=document.createElement("dialog");
 dialog.className="ppw-motion-announcement";
 dialog.setAttribute("aria-label",event.label+" · "+event.title);
 const card=document.createElement("div");
 const label=document.createElement("small");
 label.textContent=event.label;
 const title=document.createElement("h2");
 title.textContent=event.title;
 const description=document.createElement("p");
 description.textContent=event.description;
 const art=event.artwork?.();
 if(art)card.append(art);
 card.append(label,title,description);
 const actions=document.createElement("div");
 actions.className="ppw-motion-actions";
 let response:(()=>void)|undefined;
 function button(name:string,activate:()=>void){
  const control=document.createElement("button");
  control.type="button";control.textContent=name;control.onclick=activate;
  actions.append(control);return control;
 }
 for(const action of event.actions??[])button(action.label,()=>{response=action.run;dialog.close();});
 const close=button("Dismiss",()=>dialog.close());
 close.autofocus=true;
 card.append(actions);dialog.append(card);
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
