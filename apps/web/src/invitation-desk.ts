import {confirmAction} from "../../../src/ui/confirm-action.js";

type Register={
 capacity:number;eligible:number;managers:number;revision:number;admissionOpen?:boolean;
 invitations:{id:string;label:string;status:"ACTIVE"|"INVITED"|"EXPIRED"|"REVOKED"|"SUSPENDED";promotion:string|null;generation:number}[];
};
type Reply={status:string;activation?:string;result?:{transferPending?:boolean}};
const endpoint="/api/join?membership=manage";

function element<K extends keyof HTMLElementTagNameMap>(tag:K,text=""){
 const node=document.createElement(tag);node.textContent=text;return node;
}
function action(text:string,run:()=>void,secondary=false){
 const b=element("button",text);b.type="button";
 b.className=secondary?"ppw-pulse-secondary":"ppw-access-button";b.onclick=run;return b;
}

export function mountInvitationDesk(root:HTMLElement,send:(path:string,body:Record<string,unknown>)=>Promise<Reply>){
 let register:Register|null=null,busy=false,message="",activation:string|null=null;
 let invitationLabel="";
 const status=element("p");status.setAttribute("role","status");
 const pane=element("div");
 root.classList.add("ppw-invitation-desk");
 root.append(element("h2","World invitations"),pane,status);

 async function read(){
  const response=await fetch(endpoint,{credentials:"same-origin",cache:"no-store"});
  if(!response.ok)throw new Error("The invitation register is unavailable.");
  register=await response.json() as Register;
 }
 async function run(fields?:Record<string,unknown>){
  if(busy)return;
  busy=true;message="";render();
  try{
   if(fields&&register){
    const result=await send(endpoint,{...fields,requestId:crypto.randomUUID(),expectedRevision:register.revision});
    if(result.status==="STALE")message="The World changed. Review the updated register and try again.";
    else if(result.activation){
     activation=result.activation;
     invitationLabel="";
     message="Invitation created. Share it privately within 24 hours.";
    }else{
     message=fields.action==="INVITE"||fields.action==="REISSUE"?
      "The invitation was recorded. Issue a fresh code if you did not receive the first one.":
      result.result?.transferPending?"Access suspended. Handover is pending.":"Membership settings saved.";
    }
   }
   await read();
  }catch(error){
   message=error instanceof Error?error.message:"Membership settings are unavailable.";
  }finally{busy=false;render();}
 }
 function render(){
  if(!root.isConnected)return;
  pane.replaceChildren();
  status.textContent=busy?"Checking the invitation register…":message;
  if(!register){
   if(!busy)pane.append(action("Load invitations",()=>void run(),true));
   return;
  }
  const refresh=action("Refresh invitations",()=>void run(),true);
  refresh.disabled=busy;
  pane.append(element("p",register.managers+" of "+register.capacity+" manager seats filled"),refresh);
  if(activation){
   const copy=action("Copy invitation code",async()=>{
    try{
     await navigator.clipboard.writeText(activation!);
     status.textContent="Invitation copied.";
    }catch{
     const input=pane.querySelector<HTMLInputElement>("[data-invitation-code]");
     input?.focus();input?.select();
     status.textContent="Copy the selected code.";
    }
   },true);
   const secret=element("input");secret.type="password";secret.readOnly=true;secret.value=activation;
   secret.dataset.invitationCode="";secret.setAttribute("aria-label","New invitation code");
   pane.append(secret,copy,action("Hide invitation code",()=>{
    activation=null;message="";render();
   },true));
  }
  const capacity=element("select");
  capacity.id="ppw-invitation-capacity";
  for(let n=2;n<=Math.min(5,register.eligible);n++){
   const option=element("option",n+" managers");option.value=String(n);
   option.selected=n===register.capacity;option.disabled=n<register.managers;
   capacity.append(option);
  }
  const paused=register.admissionOpen===false;
  if(paused)pane.append(element("p","New admissions are paused."));
  capacity.disabled=busy||paused;
  const capacityLabel=element("label","World capacity");capacityLabel.htmlFor=capacity.id;
  const save=action("Save capacity",()=>void run({action:"CAPACITY",capacity:Number(capacity.value)}));
  save.disabled=busy||paused||capacity.options.length===0;
  const invite=element("form");invite.className="ppw-access-form";
  const label=element("label","Private invitation label");label.htmlFor="ppw-invitation-label";
  const name=element("input");name.id=label.htmlFor;name.maxLength=48;name.required=true;name.value=invitationLabel;
  name.oninput=()=>{invitationLabel=name.value;};
  const submit=element("button","Create invitation");submit.type="submit";submit.className="ppw-access-button";
  name.disabled=submit.disabled=busy||paused;
  invite.append(label,name,submit);
  invite.onsubmit=event=>{event.preventDefault();void run({action:"INVITE",label:invitationLabel});};
  pane.append(capacityLabel,capacity,save,invite);
  for(const entry of register.invitations){
   const row=element("div");row.className="ppw-home-recovery-row";
   const statusLabel={ACTIVE:"Active",INVITED:"Pending",EXPIRED:"Expired",REVOKED:"Revoked",SUSPENDED:"Access suspended · transfer pending"}[entry.status];
   row.append(element("strong",entry.label),element("p",
    entry.promotion&&entry.promotion!==entry.label?entry.promotion+" · "+statusLabel:statusLabel));
   if(entry.status==="REVOKED"||entry.status==="INVITED"||entry.status==="EXPIRED"){
    const renew=action("Issue fresh code",()=>void run({action:"REISSUE",id:entry.id}),true);
    renew.disabled=busy||paused;row.append(renew);
   }
   if(entry.status==="SUSPENDED"){
    const retry=action("Retry handover",()=>void run({action:"FINALIZE",id:entry.id,generation:Math.max(0,entry.generation-1)}),true);
    retry.disabled=busy;row.append(retry);
   }
   if(entry.status!=="REVOKED"&&entry.status!=="SUSPENDED"){
    const revoke=action("Revoke access",async()=>{
     if(await confirmAction("The manager loses access immediately. The promotion stays reserved until confirmed cards and signed partnerships can settle.",
      {title:"Revoke "+entry.label+"?",confirm:"Revoke access"}))
      await run({action:"REVOKE",id:entry.id,generation:entry.generation});
    },true);
    revoke.disabled=busy;revoke.dataset.destructive="";row.append(revoke);
   }
   pane.append(row);
  }
 }
 void run();
}
