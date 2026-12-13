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
 const filter=(name:string,values:Record<string,string>)=>{
  const select=el("select","");select.setAttribute("aria-label",name);
  for(const [value,label] of Object.entries(values))select.add(new Option(label,value));
  return select;
 };
 const type=filter("Observation",{ALL:"All types",TAG:"Partners",SINGLES:"Opponents",CROWD:"Crowd",FORM:"Form",COMMITMENT:"Commitments",REQUEST:"Concerns"});
 const age=filter("Recency",{ALL:"12 weeks",FOUR:"4 weeks",ONE:"1 week"});
 const filters=el("div","");filters.append(type,age);
 const list=el("section","Reading your records…");
 dialog.append(header,search,filters,list);root.append(dialog);
 dialog.onclose=()=>dialog.remove();dialog.showModal();
 void load().then(history=>{
  const notes=[...selected,...history].slice(0,120);
  if(!dialog.isConnected)return;
  const draw=(limit=10)=>{
   const term=search.value.trim().toLowerCase();
   const matches=notes.filter(n=>n.age<=(age.value==="ONE"?1:age.value==="FOUR"?4:12)&&
    (type.value==="ALL"||type.value===n.type||type.value==="CROWD"&&n.market)&&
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
  search.oninput=type.onchange=age.onchange=()=>draw();draw();
 }).catch(()=>{list.textContent="Notebook unavailable. Close and reopen to retry.";});
}
