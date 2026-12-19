import {rightHandContractLead,rightHandLabel,rightHandName,type RightHandAdvice,type RightHandBrief,type RightHandCharacter,type RightHandPreference} from "../domain/right-hand.js";
import "./right-hand.css";

export {rightHandContractLead,rightHandLabel,rightHandName};

const characters={
 BRICK:{name:"Brick",role:"The traditionalist",bio:"48 · Former heavyweight main eventer. Direct, loyal and old-school.",
  quote:"You’ve got a million-dollar main eventer working meaningless matches. Sort it out, boss.",width:216,height:288},
 SYBLE:{name:"Syble",role:"The strategist",bio:"45 · Former women’s world champion. Sharp, ambitious and commercially astute.",
  quote:"You’ve got the talent, darling. Give people a reason to care.",width:221,height:290},
} as const;

function node<K extends keyof HTMLElementTagNameMap>(tag:K,className="",text=""){
 const element=document.createElement(tag);
 if(className)element.className=className;
 if(text)element.textContent=text;
 return element;
}

function button(label:string,action:()=>void,className="ppw-right-hand-button"){
 const control=node("button",className,label);control.type="button";control.onclick=action;
 return control;
}

export function rightHandPortrait(character:RightHandCharacter,className:string){
 const image=node("img",className),profile=characters[character];
 image.src="/branding/arena-pulse/right-hand-"+character.toLowerCase()+".webp";
 image.alt="";image.decoding="async";image.loading="lazy";image.width=profile.width;image.height=profile.height;
 return image;
}

const weekLabel=(weekIndex:number)=>"Y"+(Math.floor(weekIndex/52)+1)+" W"+(weekIndex%52+1);

let sessionRightHand:RightHandCharacter|null=null;

export function setActiveRightHand(character:RightHandCharacter|null|undefined){
 sessionRightHand=character==="BRICK"||character==="SYBLE"?character:null;
}

export function activeRightHandCharacter(brief?:Pick<RightHandBrief,"character">|null):RightHandCharacter|null{
 if(brief?.character==="BRICK"||brief?.character==="SYBLE")return brief.character;
 return sessionRightHand;
}


export function rightHandHeading(character:RightHandCharacter,heading:string,weekIndex:number,briefing=false){
 const header=node("div","ppw-right-hand-header");
 const copy=node("div");
 const name=characters[character].name;
 if(briefing)copy.append(node("h2","",heading),node("p","ppw-right-hand-kicker",name));
 else copy.append(node("p","ppw-right-hand-kicker",heading),node("h2","",name));
 copy.append(node("p","ppw-right-hand-date",weekLabel(weekIndex)));
 header.append(rightHandPortrait(character,"ppw-right-hand-avatar"),copy);
 return header;
}

export function foundingRightHandPanel(character:RightHandCharacter,
 topics:readonly {title:string;advice:string;label:string;open:()=>void}[]){
 const panel=node("section","ppw-right-hand-panel ppw-prep-adviser");
 panel.dataset.character=character.toLowerCase();
 panel.setAttribute("aria-label","Right Hand preparation briefing");
 const header=node("div","ppw-right-hand-header");
 const copy=node("div");
 copy.append(node("p","ppw-right-hand-kicker","Preparation briefing"),
  node("h2","",characters[character].name));
 header.append(rightHandPortrait(character,"ppw-right-hand-avatar"),copy);
 panel.append(header);
 for(const [index,topic] of topics.entries()){
  const detail=node("details","ppw-right-hand-advice");
  detail.open=index===0;
  detail.append(node("summary","",topic.title),node("p","ppw-right-hand-voice",topic.advice),
   button(topic.label,topic.open));
  panel.append(detail);
 }
 return panel;
}

type PanelOptions={
 heading?:string;
 compact?:boolean;
 open?:(item:RightHandAdvice)=>void;
 actionLabel?:string;
 preferences?:()=>void;
 history?:()=>void;
};

export function rightHandPanel(brief:RightHandBrief|undefined,options:PanelOptions={}):HTMLElement|null{
 if(!brief&&!options.preferences)return null;
 if(brief&&!brief.items.length&&!brief.continuity&&!options.preferences)return null;
 const panel=node("section","ppw-right-hand-panel");
 panel.setAttribute("aria-label",options.heading??"Your right hand");
 if(!brief){
  panel.append(node("h2","","Your right hand"),
   node("p","ppw-right-hand-fact","Choose a veteran for your private weekly briefing."),
   button("Choose your right hand",options.preferences!));
  return panel;
 }
 panel.dataset.character=brief.character.toLowerCase();
 panel.append(rightHandHeading(brief.character,options.heading??"Weekly briefing",brief.weekIndex));
 if(brief.continuity)panel.append(node("p","ppw-right-hand-continuity",brief.continuity));
 const limit=options.preferences?2:brief.archived?3:brief.items.length;
 for(const [index,item] of brief.items.slice(0,limit).entries()){
  if(options.compact&&index===0&&!brief.archived){
   const lead=node("div","ppw-advice-lead");
   lead.append(node("p","ppw-right-hand-voice",item.copy));
   const details=node("details","ppw-right-hand-advice");
   details.append(node("summary","",item.title),node("p","ppw-right-hand-fact",item.detail));
   lead.append(details);
   if(options.open)lead.append(button(options.actionLabel??"Open "+destinations[item.category],()=>options.open?.(item)));
   panel.append(lead);
   continue;
  }
  const entry=node("details","ppw-right-hand-advice");
  entry.open=index===0&&!brief.archived;
  const summary=node("summary","",item.title);
  entry.append(summary,node("p","ppw-right-hand-voice",item.copy),node("p","ppw-right-hand-fact",item.detail));
  if(options.open)entry.append(button(options.actionLabel??"Open "+destinations[item.category],()=>options.open?.(item)));
  panel.append(entry);
 }
 if(brief.secondOpinion){
  const second=node("p","ppw-right-hand-second");
  second.dataset.character=brief.secondOpinion.character.toLowerCase();
  second.textContent=brief.secondOpinion.copy;
  panel.append(second);
 }
 if(!brief.items.length&&!brief.continuity)
  panel.append(node("p","ppw-right-hand-fact","No current priorities. Check back after the next weekly update."));
 if(options.preferences||options.history){
  const tools=node("div","ppw-right-hand-tools");
  // Initial selection remains on Home; ongoing preference is in Game Settings.
  if(options.history)tools.append(button("Past briefings",options.history));
  panel.append(tools);
 }
 return panel;
}

const destinations:Record<RightHandAdvice["category"],string>={
 MEDICAL:"medical report",CONTRACT:"Contract Desk",BOOK:"booking",VENUE:"Show Planner",
 PROGRAMME:"programme",STAFF:"Staff Office",FINANCE:"Finances",RESULTS:"Results",
};

function rightHandDialog(label:string){
 const dialog=node("dialog","ppw-right-hand-dialog");
 dialog.setAttribute("aria-label",label);
 const close=button("Close",()=>dialog.close(),"ppw-right-hand-close");
 dialog.append(close);
 dialog.addEventListener("close",()=>dialog.remove(),{once:true});
 document.body.append(dialog);
 return {dialog,close};
}

export function chooseRightHand(current:RightHandPreference|undefined,
 save:(choice:RightHandPreference)=>Promise<void>){
 const {dialog,close}=rightHandDialog("Choose your right hand");
 const header=node("header","ppw-right-hand-intro");
 const title=node("h1","","Choose your ");
 title.append(node("span","","right hand."));
 header.append(node("p","ppw-right-hand-kicker","Your inner circle"),title,
  node("p","ppw-right-hand-fact","Two retired wrestlers. Decades in the business. One trusted partner in your corner."));
 const choices=node("div","ppw-right-hand-choices");
 const inputs:HTMLButtonElement[]=[];
 const privacy=node("p","ppw-right-hand-fact","AI-generated advice is included when available, using only your promotion’s scoped game context.");
 const report=node("p","ppw-right-hand-error");report.setAttribute("role","alert");
 for(const character of ["BRICK","SYBLE"] as const){
  const profile=characters[character],choice=node("article","ppw-right-hand-choice");
  choice.dataset.character=character.toLowerCase();
  const image=node("div","ppw-right-hand-portrait");
  const name=node("div","ppw-right-hand-name");
  name.append(node("strong","",profile.name),node("span","",profile.role));
  image.append(rightHandPortrait(character,""),name);
  const bio=node("div","ppw-right-hand-bio");
  const pick=button(current?.character===character?"Save "+profile.name:"Choose "+profile.name,()=>{
   if(close.disabled)return;
   close.disabled=true;
   inputs.forEach(input=>{input.disabled=true;});
   report.textContent="";
   void save({character,editorialOptIn:true}).then(()=>dialog.close()).catch(()=>{
    report.textContent="Your preference could not be saved. Try again.";
    close.disabled=false;
    inputs.forEach(input=>{input.disabled=false;});
    pick.focus();
   });
  });
  if(current?.character===character)pick.setAttribute("aria-label","Save "+profile.name+" preference");
  inputs.push(pick);
  bio.append(node("p","ppw-right-hand-fact",profile.bio),node("blockquote","","“"+profile.quote+"”"),pick);
  choice.append(image,bio);choices.append(choice);
 }
 const parity=node("section","ppw-right-hand-parity");
 parity.append(node("strong","","Same expertise. Different personalities."),
  node("p","ppw-right-hand-fact","Your choice changes how advice sounds. Both advisers use the same evidence and game rules."));
 dialog.addEventListener("cancel",event=>{if(close.disabled)event.preventDefault();});
 dialog.append(header,choices,parity,privacy,report);
 dialog.showModal();close.focus();
 return dialog;
}

export function showRightHandHistory(load:()=>Promise<RightHandBrief[]>){
 const {dialog,close}=rightHandDialog("Past briefings");
 const status=node("p","ppw-right-hand-fact","Opening past briefings…");
 status.setAttribute("role","status");
 dialog.append(node("h1","","Past briefings"),status);
 dialog.showModal();close.focus();
 void load().then(briefs=>{
  if(!dialog.open)return;
  if(!briefs.length){status.textContent="Past briefings appear after a later week opens.";return;}
  status.remove();
  for(const brief of briefs){
   const entry=rightHandPanel(brief,{heading:"Past briefing"});
   if(entry)dialog.append(entry);
  }
 }).catch(()=>{status.textContent="Past briefings are unavailable. Try again.";});
}

export function appendRightHand(root:HTMLElement,brief:RightHandBrief|undefined,
 heading?:string,open?:(item:RightHandAdvice)=>void,actionLabel?:string){
 const panel=rightHandPanel(brief,{heading,open,actionLabel});
 if(panel)root.append(panel);
}
