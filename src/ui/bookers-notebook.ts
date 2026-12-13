import {createChoiceDialog} from "./choice-dialog.js";
import type {readNotebook} from "../db/bookers-notebook-sql.js";
type Notes=Awaited<ReturnType<typeof readNotebook>>;
type Person=Notes[number]["people"][number];

export function openNotebook(root:HTMLElement,load:()=>Promise<Notes>,dossier:(id:string)=>void,book?: (person:Person)=>void,selected:Notes=[]){
 const dialog=document.createElement("dialog");
 dialog.className="ppw-notebook";dialog.setAttribute("aria-label","Booker's Notebook");
 const el=<K extends keyof HTMLElementTagNameMap>(tag:K,text:string)=>{
  const node=document.createElement(tag);node.textContent=text;return node;
 };
 const button=(label:string,action:()=>void)=>{
  const control=el("button",label);control.type="button";control.onclick=action;return control;
 };
 const close=()=>dialog.close();
 const header=el("header","");header.append(el("h2","Booker’s Notebook"),button("Close",close));
 const search=el("input","");search.type="search";search.placeholder="Find a wrestler";search.setAttribute("aria-label",search.placeholder);
 let type="ALL",age=12;
 let redraw=()=>{};
 const filters=el("div","");filters.className="ppw-notebook-filters";
 filters.append(
  createChoiceDialog("Observation",type,Object.entries({
   ALL:"All types",TAG:"Partners",SINGLES:"Opponents",CROWD:"Crowd",FORM:"Form",COMMITMENT:"Commitments",REQUEST:"Concerns",
  }).map(([value,label])=>({value,label})),value=>{type=value;redraw();},false,true),
  createChoiceDialog("Recency",String(age),[12,4,1].map(weeks=>({
   value:String(weeks),label:weeks===1?"1 week":weeks+" weeks",
  })),value=>{age=Number(value);redraw();},false,true),
 );
 const list=el("section","Reading your records…");
 const field=el("div","");field.className="ppw-pulse-search";field.append(search);
 dialog.append(header,field,filters,list);root.append(dialog);
 dialog.onclose=()=>dialog.remove();dialog.showModal();
 void load().then(history=>{
  const notes=[...selected,...history].slice(0,120);
  if(!dialog.isConnected)return;
  const draw=(limit=10)=>{
   const term=search.value.trim().toLowerCase();
   const matches=notes.filter(n=>n.age<=age&&
    (type==="ALL"||type===n.type||type==="CROWD"&&n.market)&&
    n.people.some(p=>p.name.toLowerCase().includes(term)));
   list.replaceChildren(el("small",matches.length?Math.min(matches.length,limit)+" of "+matches.length+" recent notes":"No observations in this selection."));
   for(const note of matches.slice(0,limit)){
    const entry=el("article","");
    for(const person of note.people)entry.append(button(person.name,()=>{close();dossier(person.personId);}));
    entry.append(el("small",note.date+" · "+note.confidence),el("p",note.observation+(note.market?" "+note.market:"")),el("p",note.next));
    if(book&&note.book){
     const focus=note.people.find(p=>p.name.toLowerCase().includes(term))!;
     entry.append(button("Book "+focus.name,()=>{close();book(focus);}));
    }
    list.append(entry);
   }
   if(matches.length>limit)list.append(button("Show more",()=>draw(limit+10)));
  };
  search.oninput=redraw=()=>draw();redraw();
 }).catch(()=>{list.textContent="Notebook unavailable. Close and reopen to retry.";});
}
