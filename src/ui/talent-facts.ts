import {createWrestlerPortrait} from "./wrestler-portrait.js";
import {wrestlerInitials} from "./wrestler-card.js";

export function talentFace(name:string,id:string){
 const face=document.createElement("span");
 face.className="ppw-talent-face";
 face.setAttribute("aria-hidden","true");
 face.textContent=wrestlerInitials(name);
 const photo=createWrestlerPortrait(name,150,id);
 if(photo){
  photo.onerror=()=>photo.remove();
  face.append(photo);
 }
 return face;
}

export function factRows(...facts:[string,string][]){
 const list=document.createElement("dl");
 list.className="ppw-talent-facts";
 for(const [name,value] of facts){
  const key=document.createElement("dt"),detail=document.createElement("dd");
  key.textContent=name;detail.textContent=value;
  list.append(key,detail);
 }
 return list;
}

export function disclosure(title:string,...children:HTMLElement[]){
 const box=document.createElement("details"),summary=document.createElement("summary");
 box.className="ppw-talent-fold";
 summary.textContent=title;
 box.append(summary,...children);
 return box;
}
