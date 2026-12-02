import "./choice-dialog.css";

/** A top-layer confirmation with a safe focus default and native Escape. */
export function confirmAction(message:string,{title,confirm,destructive=false}:{
 title:string;confirm:string;destructive?:boolean;
}):Promise<boolean>{
 const trigger=document.activeElement instanceof HTMLElement?document.activeElement:null;
 const dialog=document.createElement("dialog");
 dialog.className="ppw-choice-dialog ppw-confirm-action";
 dialog.setAttribute("aria-label",title);
 const heading=document.createElement("h2");
 heading.textContent=title;
 const copy=document.createElement("p");
 copy.textContent=message;
 const actions=document.createElement("div");
 actions.className="ppw-confirm-actions";
 const option=(label:string,value:string)=>{
  const control=document.createElement("button");
  control.type="button";
  control.textContent=label;
  control.onclick=()=>dialog.close(value);
  actions.append(control);
  return control;
 };
 const cancel=option("Cancel","cancel");
 const accept=option(confirm,"confirm");
 if(destructive)accept.classList.add("ppw-confirm-destructive");
 dialog.append(heading,copy,actions);
 dialog.onkeydown=event=>event.stopPropagation();
 return new Promise(resolve=>{
  dialog.addEventListener("close",()=>{
   dialog.remove();
   if(trigger?.isConnected)trigger.focus({preventScroll:true});
   resolve(dialog.returnValue==="confirm");
  },{once:true});
  document.body.append(dialog);
  dialog.showModal();
  cancel.focus({preventScroll:true});
 });
}
