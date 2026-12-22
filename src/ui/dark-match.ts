import type {DarkMatchPerson,DarkMatchResult,DarkMatchView} from "../db/dark-match.js";
import "./dark-match.css";

export interface DarkMatchPort{
 load(search:string):Promise<DarkMatchView>;
 /** Null clears the match, and PICK leaves it to the Right Hand. Resolves with the new World revision. */
 save(plan:{featuredId:string;opponentId:string;winnerId:string}|"PICK"|null):Promise<number>;
}
const el=(tag:string,cls="",...children:(string|Node)[])=>{
 const node=document.createElement(tag);node.className=cls;node.append(...children);return node;
};
const button=(label:string,action:()=>void,secondary=false)=>{
 const node=el("button","ppw-dark-button"+(secondary?" is-secondary":""),label) as HTMLButtonElement;
 node.type="button";node.onclick=action;return node;
};

const IDLE="Book one to open the night, before the cameras roll";

/** One optional match before the broadcast. Nothing loads until it is opened. */
export function createDarkMatchPanel(port:DarkMatchPort,onSaved:(revision:number)=>void):HTMLElement{
 const root=document.createElement("details");root.className="ppw-dark";
 const state=el("small","",IDLE);
 root.append(el("summary","",el("strong","","Dark match"),state));
 const body=el("div","ppw-dark-body");root.append(body);
 let view:DarkMatchView|null=null,busy=false,editing=false,error="",notice="",search="";
 let kind:"TRYOUT"|"RETURN"="TRYOUT",featuredId="",opponentId="",winner:"FEATURED"|"OPPONENT"="FEATURED";
 const load=async()=>{
  busy=true;error="";render();
  try{view=await port.load(search);}catch{error="The dark match couldn't be loaded. Try again.";}
  busy=false;render();
 };
 const save=async(plan:Parameters<DarkMatchPort["save"]>[0],done:string|(()=>string))=>{
  if(busy)return;
  busy=true;error="";notice="";render();
  try{
   onSaved(await port.save(plan));
   view=await port.load(search);editing=false;notice=typeof done==="string"?done:done();
   if(!plan)featuredId=opponentId="";
  }catch(e){error=e instanceof Error?e.message:"That couldn't be saved. Try again.";}
  busy=false;render();
 };
 const select=(label:string,people:readonly DarkMatchPerson[],value:string,change:(id:string)=>void)=>{
  const node=document.createElement("select");
  const blank=document.createElement("option");blank.value="";blank.textContent=people.length?"Choose a wrestler":"Nobody is free that week";
  node.append(blank);
  for(const person of people){
   const option=document.createElement("option");option.value=person.personId;option.textContent=person.name;node.append(option);
  }
  node.value=value;node.disabled=busy||!people.length;
  node.onchange=()=>{change(node.value);render();};
  return el("label","ppw-dark-field",el("span","",label),node);
 };
 const choice=<T extends string>(legend:string,options:readonly (readonly [T,string,string])[],value:T,change:(value:T)=>void)=>{
  const group=el("fieldset","ppw-dark-choice",el("legend","",legend));
  for(const [id,label,detail] of options){
   const radio=document.createElement("input");radio.type="radio";radio.name="ppw-dark-"+legend;radio.checked=value===id;radio.disabled=busy;
   radio.setAttribute("aria-label",label);radio.onchange=()=>{change(id);render();};
   group.append(el("label","",radio,el("span","",el("strong","",label),...(detail?[el("small","",detail)]:[]))));
  }
  return group;
 };
 function render(){
  const focused=body.contains(document.activeElement)?document.activeElement?.getAttribute("aria-label"):null;
  body.replaceChildren(el("p","ppw-dark-lead",
   "A match for the people in the building only. It uses no running time and no contract dates, costs nothing, and never touches your ratings, records or stars."));
  if(error){const alert=el("p","ppw-dark-error",error);alert.setAttribute("role","alert");body.append(alert);}
  if(notice){const status=el("p","ppw-dark-notice",notice);status.setAttribute("role","status");body.append(status);}
  if(!view){body.append(busy?el("p","","Loading…"):button("Try again",()=>void load(),true));return;}
  const plan=view.plan;
  if(view.last)body.append(darkMatchNote(view.last));
  state.textContent=plan?plan.featured.name+" vs "+plan.opponent.name:view.rightHand&&view.canAct?view.rightHand+" will pick one if you don't":IDLE;
  if(plan&&!editing){
   const winnerName=plan.winnerId===plan.featured.personId?plan.featured.name:plan.opponent.name;
   body.append(el("p","ppw-dark-plan",el("strong","",plan.featured.name+" vs "+plan.opponent.name),
    el("span","",(plan.kind==="TRYOUT"?"Tryout":"Ring return")+" · "+winnerName+" to win"+(plan.rightHand?" · "+(view.rightHand??"Your Right Hand")+"'s pick":""))));
   if(plan.needed)body.append(el("p","ppw-dark-error",plan.needed+" is on your card now, so this won't go ahead. Change it or take them off the card."));
   if(view.canAct){
    const actions=el("div","ppw-dark-actions",button("Change it",()=>{
     editing=true;notice="";kind=plan.kind;featuredId=plan.featured.personId;opponentId=plan.opponent.personId;
     winner=plan.winnerId===featuredId?"FEATURED":"OPPONENT";render();},true),
     button("Remove it",()=>void save(null,"The dark match has been removed."),true));
    for(const node of actions.querySelectorAll("button"))node.disabled=busy;
    body.append(actions);
   }
   return;
  }
  if(!view.canAct){body.append(el("p","ppw-dark-muted","This show is closed, so its dark match can't be changed."));return;}
  if(view.rightHand&&!plan){
   const name=view.rightHand,pick=button("Let "+name+" pick",()=>void save("PICK",()=>name+" has booked it. Change it if you'd rather."),true);
   pick.disabled=busy;
   body.append(el("div","ppw-dark-handover",el("p","","Leave this empty and "+name+" will pick one at World Lock, from whoever isn't needed."),pick));
  }
  const known=(people:readonly DarkMatchPerson[],...extra:(DarkMatchPerson|undefined)[])=>
   [...people,...extra.filter((p):p is DarkMatchPerson=>!!p&&!people.some(other=>other.personId===p.personId))];
  const unsigned=known(view.unsigned,plan?.kind==="TRYOUT"?plan.featured:undefined);
  const roster=known(view.roster,plan?.opponent,plan?.kind==="RETURN"?plan.featured:undefined);
  const featuredList=kind==="TRYOUT"?unsigned:roster;
  const featured=featuredList.find(p=>p.personId===featuredId);
  if(!featured)featuredId="";
  const opponents=roster.filter(p=>p.personId!==featuredId&&(!featured?.division||!p.division||p.division===featured.division));
  const opponent=opponents.find(p=>p.personId===opponentId);
  if(!opponent)opponentId="";
  body.append(choice("What is it for?",[
   ["TRYOUT","Tryout","Look at lower-card or enhancement talent nobody has signed"],
   ["RETURN","Ring return","A match for someone you've left off the card"]] as const,kind,value=>{kind=value;featuredId="";}));
  if(kind==="TRYOUT"){
   const box=document.createElement("input");box.type="search";box.value=search;box.placeholder="Search by name";
   box.setAttribute("aria-label","Search unsigned wrestlers");box.maxLength=60;box.disabled=busy;
   box.onchange=()=>{search=box.value.trim();void load();};
   body.append(el("label","ppw-dark-field",el("span","","Find someone unsigned"),box));
   if(search&&!unsigned.length)body.append(el("p","ppw-dark-muted","Nobody by that name is up for a tryout. Bigger names want a contract first."));
  }
  body.append(select(kind==="TRYOUT"?"Wrestler on trial":"Wrestler returning",featuredList,featuredId,id=>{featuredId=id;}),
   select("Opponent from your roster",opponents,opponentId,id=>{opponentId=id;}));
  if(featured&&opponent)body.append(choice("Who wins?",[["FEATURED",featured.name,""],["OPPONENT",opponent.name,""]] as const,winner,value=>{winner=value;}));
  const go=button(busy?"Saving…":"Book the dark match",()=>void save({featuredId,opponentId,
   winnerId:winner==="FEATURED"?featuredId:opponentId},"Booked. You'll read how it went here after the show."));
  go.disabled=busy||!featured||!opponent;
  body.append(el("div","ppw-dark-actions",go,...(plan?[button("Keep it as it was",()=>{editing=false;render();},true)]:[])));
  if(focused)body.querySelector<HTMLElement>(`[aria-label="${CSS.escape(focused)}"]`)?.focus({preventScroll:true});
 }
 root.addEventListener("toggle",()=>{if(root.open&&!view&&!busy)void load();});
 return root;
}

/** The promoter's private note on the last one. */
function darkMatchNote(result:DarkMatchResult):HTMLElement{
 const note=el("aside","ppw-dark-note",el("small","","Last time, before the cameras rolled"+(result.rightHand?" · your Right Hand's pick":"")),
  el("strong","",result.featured+" vs "+result.opponent));
 note.setAttribute("aria-label","Dark match");
 note.append(el("p","",result.status==="DONE"&&result.report?result.report:
  "The dark match was called off. One of them was needed elsewhere or wasn't fit to wrestle."));
 return note;
}
