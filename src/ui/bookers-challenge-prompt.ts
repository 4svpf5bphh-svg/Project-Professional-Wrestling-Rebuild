import "./choice-dialog.css";
import {BOOKERS_CHALLENGE_BONUS} from "../domain/bookers-challenge.js";

/** 21 Dec owner request: the Booker's Challenge lives on the booking screen
 * only, offered once per show as a pop-up the manager accepts or declines.
 * The choice is a device preference (presentation only): judging and the KP
 * bonus stay server-side and unchanged.
 */
export type ChallengeChoice="ACCEPTED"|"DECLINED";
const key=(showId:string)=>"ppw.bookersChallenge."+showId;
const offered=new Set<string>();

export function challengeChoice(showId:string):ChallengeChoice|null{
 try{
  const value=localStorage.getItem(key(showId));
  return value==="ACCEPTED"||value==="DECLINED"?value:null;
 }catch{return null;}
}

function saveChoice(showId:string,choice:ChallengeChoice){
 try{localStorage.setItem(key(showId),choice);}catch{/* private mode: session-only */}
}

/** Automatic offers wait until the manager has seen the booking room once.
 * Browser automation (navigator.webdriver) opts in explicitly via
 * window.__ppwChallengePrompt so unrelated booking specs are not blocked. */
export function shouldOfferChallenge(showId:string){
 if(offered.has(showId)||challengeChoice(showId))return false;
 const automated=typeof navigator!=="undefined"&&navigator.webdriver&&
  !(globalThis as {__ppwChallengePrompt?:boolean}).__ppwChallengePrompt;
 return !automated;
}

export function openChallengePrompt(showId:string,challenge:{title:string;line:string},
 onChoice:(choice:ChallengeChoice)=>void){
 offered.add(showId);
 const dialog=document.createElement("dialog");
 dialog.className="ppw-choice-dialog ppw-challenge-prompt";
 dialog.setAttribute("aria-label","The Booker's Challenge");
 const kicker=document.createElement("span");
 kicker.className="ppw-challenge-prompt-kicker";
 kicker.textContent="THE BOOKER'S CHALLENGE · +"+BOOKERS_CHALLENGE_BONUS+" KP";
 const heading=document.createElement("h2");heading.textContent=challenge.title;
 const line=document.createElement("p");line.textContent=challenge.line;
 const ask=document.createElement("p");ask.className="ppw-challenge-prompt-ask";
 ask.textContent="Take it on for this show? Meet it and earn a "+BOOKERS_CHALLENGE_BONUS+
  " KP bonus with this week's reward. Nothing is lost if you fall short.";
 const actions=document.createElement("div");actions.className="ppw-confirm-actions";
 const option=(label:string,value:ChallengeChoice)=>{
  const control=document.createElement("button");
  control.type="button";control.textContent=label;
  control.onclick=()=>dialog.close(value);
  actions.append(control);return control;
 };
 option("Not this week","DECLINED");
 const accept=option("Take the challenge","ACCEPTED");
 accept.classList.add("ppw-challenge-prompt-accept");
 dialog.append(kicker,heading,line,ask,actions);
 dialog.onkeydown=event=>event.stopPropagation();
 dialog.addEventListener("close",()=>{
  dialog.remove();
  // Escape or backdrop counts as "not now" for this visit, without saving.
  const value=dialog.returnValue;
  if(value==="ACCEPTED"||value==="DECLINED"){saveChoice(showId,value);onChoice(value);}
 },{once:true});
 document.body.append(dialog);
 dialog.showModal();
 accept.focus({preventScroll:true});
}
