import type {RivalNightView,RivalMainEvent} from "../db/rival-night.js";
import {callRecordLine,forfeitShowName} from "../domain/rival-night.js";
import {createPromotionLogo} from "./promotion-logo.js";
import {promotionBrand} from "./broadcast-identity.js";

export interface RivalNightPort{
 load():Promise<RivalNightView>;
 call(showId:string,picked:readonly string[]):Promise<unknown>;
 nameShow(challengeId:string,name:string):Promise<unknown>;
}
const el=(tag:string,className="",text="")=>{
 const node=document.createElement(tag);node.className=className;if(text)node.textContent=text;return node;
};
const OUTCOME={RIGHT:"called it",WRONG:"got it wrong",VOID:"had no result to call"} as const;

function mainEventCard(event:RivalMainEvent,port:RivalNightPort,status:HTMLElement){
 const card=el("section","panel ppw-rival-call");
 card.setAttribute("aria-label",event.promotionName+" main event");
 card.append(el("div","label","Call their main event"),
  el("h3","",event.promotionName+" · "+event.showName));
 const list=el("div","ppw-rival-sides");
 const buttons=event.sides.map((side,index)=>{
  const button=document.createElement("button");button.type="button";button.textContent=side.label;
  button.setAttribute("aria-pressed",String(event.picked===index));
  button.setAttribute("aria-label","Call "+side.label+" to win");
  button.onclick=()=>{
   for(const other of buttons)other.disabled=true;
   void port.call(event.showId,side.people).then(()=>{
    for(const other of buttons)other.setAttribute("aria-pressed",String(other===button));
    status.textContent=side.label+" to win. You can change it until World Lock.";
   }).catch(error=>{status.textContent=error instanceof Error?error.message:"Your call didn't go through. Try again.";})
    .finally(()=>{for(const other of buttons)other.disabled=false;});
  };
  return button;
 });
 list.append(...buttons);card.append(list);
 return card;
}

/** Fills one region on Home. It stays empty when there is nothing to say. */
export function mountRivalNight(root:HTMLElement,banner:HTMLElement,port:RivalNightPort,view:RivalNightView){
 root.replaceChildren();banner.replaceChildren();
 const status=el("p","ppw-rival-status");status.setAttribute("role","status");
 for(const event of view.mainEvents)root.append(mainEventCard(event,port,status));
 if(view.mainEvents.length){
  const picked=view.mainEvents.find(event=>event.picked!==null);
  status.textContent=picked?picked.sides[picked.picked!]!.label+" to win. You can change it until World Lock.":
   "Who walks out the winner? Bragging rights only.";
 }
 for(const record of view.records){
  const row=el("section","panel ppw-rival-record");
  row.append(el("div","label","Main event calls"),
   el("p","","You: "+callRecordLine(record.yours.right,record.yours.total)),
   el("p","",record.promotionName+": "+callRecordLine(record.theirs.right,record.theirs.total)));
  if(record.latest)row.append(el("small","",(record.latest.by==="YOU"?"You ":record.promotionName+" ")+
   OUTCOME[record.latest.outcome]+" at "+record.latest.showName+"."));
  root.append(row);
 }
 for(const forfeit of view.forfeits){
  if(forfeit.kind==="BANNER"&&!forfeit.youWon){
   const flag=el("section","ppw-forfeit-banner");
   flag.setAttribute("aria-label","Forfeit banner");
   const logo=createPromotionLogo(promotionBrand(forfeit.winner).key,46);
   if(logo)flag.append(logo);
   const copy=el("div");
   copy.append(el("strong","",forfeit.winner+" won"),
    el("span","","Their banner flies here for "+(forfeit.weeksLeft===1?"one more week":forfeit.weeksLeft+" more weeks")+"."));
   flag.append(copy);banner.append(flag);
  }else if(forfeit.kind==="BANNER"){
   root.append(el("p","panel ppw-forfeit-note","Your banner is flying on "+forfeit.loser+"'s Home screen."));
  }else if(forfeit.name){
   root.append(el("p","panel ppw-forfeit-note",forfeit.youWon?"You named one of "+forfeit.loser+"'s shows “"+forfeit.name+"”.":
    forfeit.winner+" named one of your shows “"+forfeit.name+"”. That was the forfeit."));
  }else if(forfeit.youWon){
   const claim=document.createElement("form");claim.className="panel ppw-forfeit-claim";
   const label=document.createElement("label");label.textContent="Name "+forfeit.loser+"'s next show";
   const input=document.createElement("input");input.type="text";input.maxLength=40;input.autocomplete="off";
   label.append(input);
   const send=document.createElement("button");send.type="submit";send.className="primary";send.textContent="Make it official";
   const note=el("p","ppw-rival-status","You won the challenge. Whatever you type is what their show is called.");
   note.setAttribute("role","status");
   claim.append(el("div","label","Forfeit"),label,note,send);
   claim.onsubmit=event=>{
    event.preventDefault();
    const name=forfeitShowName(input.value);
    if(!name){note.textContent="Use 3 to 40 letters, numbers and ordinary punctuation.";return;}
    send.disabled=true;
    void port.nameShow(forfeit.challengeId,name).then(()=>{
     label.remove();send.remove();note.textContent="Done. Their next show is now “"+name+"”.";
    }).catch(error=>{note.textContent=error instanceof Error?error.message:"The name didn't go through. Try again.";send.disabled=false;});
   };
   root.append(claim);
  }else root.append(el("p","panel ppw-forfeit-note",forfeit.winner+" won the right to name one of your shows."));
 }
 if(!root.childElementCount&&!banner.childElementCount)
  root.append(el("p","panel ppw-forfeit-note","No main event to call yet. Look again once a rival confirms their show."));
 const calls=root.querySelectorAll(".ppw-rival-call");
 calls[calls.length-1]?.append(status);
}
