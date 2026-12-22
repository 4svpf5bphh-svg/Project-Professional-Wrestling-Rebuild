import {approvedPromoterCharacter} from "../domain/universe-content-mapping.js";
import {openChoiceDialog} from "./choice-dialog.js";
import {OWN_WORDS_LIMIT,OWN_WORDS_OPTION,promoterOwnWords,promoterChoices,type PromoterSelection,type PromoterStatement,type PromoterTopic} from "../domain/promoter-dialogue.js";

type Pending={id:string;text:string;year:number;week:number};
export type ConfirmPromoterStatement=(selection:PromoterSelection)=>Promise<
 {status:"APPLIED"|"REPLAYED";revision:number;result:Pending}|{status:"STALE";revision:number}>;
type Window={open:boolean;revision:number;bookingWeek:number;pending:Pending|null};

function node<K extends keyof HTMLElementTagNameMap>(tag:K,text="",className=""){
 const item=document.createElement(tag);
 item.textContent=text;
 item.className=className;
 return item;
}
function action(label:string){
 const button=node("button",label,"ppw-industry-button");
 button.type="button";
 return button;
}
export function promoterStatementAction(input:{
 source:PromoterTopic;parent:PromoterStatement|null;window:Window;
 confirm:ConfirmPromoterStatement;onSaved:(pending:Pending,revision:number)=>void;
}){
 const {source,parent}=input;
 const target=parent?.promotionName??source.promotionName;
 const trigger=action(parent?"Reply publicly":"Comment on "+target);
 trigger.setAttribute("aria-haspopup","dialog");
 trigger.onclick=()=>{
  const content=node("div","","ppw-choice-content ppw-promoter-choice");
  const preview=node("p",parent?parent.text:source.title,"ppw-promoter-preview");
  const choices=node("div","","ppw-choice-options");
  const message=node("p","","ppw-promoter-status");
  message.setAttribute("role","status");
  const confirm=action("Confirm statement");
  confirm.disabled=true;
  let ownText:string|null=null,selected:number|null=null,requestId="",saving=false;
  const options=promoterChoices(source,target,parent);
  const buttons=options.map((option,index)=>{
   const button=action("");
   button.append(node("strong",option.label),node("span",option.text));
   button.setAttribute("aria-pressed","false");
   button.onclick=()=>{
    if(saving||selected===index)return;
    selected=index;requestId=crypto.randomUUID();message.textContent="";
    preview.textContent=option.text;
    for(const [i,choice] of buttons.entries())choice.setAttribute("aria-pressed",String(i===index));
    confirm.disabled=false;
   };
   return button;
  });
  choices.append(...buttons);
  const own=node("label","Or say it in your own words","ppw-promoter-own");
  const field=node("textarea");
  field.rows=3;field.maxLength=OWN_WORDS_LIMIT;field.autocapitalize="sentences";
  const left=node("small",OWN_WORDS_LIMIT+" characters left","ppw-industry-muted");
  own.append(field,left);
  const useOwnWords=()=>{
   if(saving)return;
   const words=promoterOwnWords(field.value);
   left.textContent=OWN_WORDS_LIMIT-field.value.length+" characters left";
   for(const choice of buttons)choice.setAttribute("aria-pressed","false");
   if(selected!==OWN_WORDS_OPTION||requestId==="")requestId=crypto.randomUUID();
   selected=OWN_WORDS_OPTION;ownText=words;
   preview.textContent=words??(parent?parent.text:source.title);
   message.textContent=field.value.trim().length>1&&!words?"Links can't be printed. Try it without one.":"";
   confirm.disabled=!words;
  };
  field.oninput=()=>{requestId="";useOwnWords();};
  field.onfocus=()=>{if(field.value)useOwnWords();};
  content.append(preview,choices,own,node("p","Your exact words will appear in the next published edition.","ppw-industry-muted"),confirm,message);
  const dialog=openChoiceDialog(parent?"Reply to "+parent.authorName:"Public statement about "+target,trigger,content);
  dialog.classList.add("ppw-promoter-dialog");
  dialog.addEventListener("cancel",event=>{if(saving)event.preventDefault();});
  confirm.onclick=async()=>{
   if(selected===null||saving)return;
   saving=true;
   const selectedOption=selected;
   const text=selectedOption===OWN_WORDS_OPTION?ownText!:options[selectedOption]!.text;
   const close=dialog.querySelector("header button") as HTMLButtonElement;
   const lock=(disabled:boolean)=>{confirm.disabled=disabled;close.disabled=disabled;field.disabled=disabled;for(const button of buttons)button.disabled=disabled;};
   lock(true);
   message.textContent="Saving statement…";
   try{
    const saved=await input.confirm({
     year:parent?.year??source.year,week:parent?.week??source.week,storyId:source.id,
     targetId:parent?.promotionId??source.promotionId,parentId:parent?.id??null,option:selectedOption,text,
     revision:input.window.revision,bookingWeek:input.window.bookingWeek,requestId,
    });
    if(saved.status==="STALE")throw Error("The World changed. Reopen the edition and try again.");
    dialog.close();
    input.onSaved(saved.result,saved.revision);
   }catch(error){
    message.textContent=error instanceof Error?error.message:"The statement could not be saved.";
    saving=false;lock(false);
   }
  };
 };
 return trigger;
}

function statementPortrait(statement:PromoterStatement):HTMLImageElement|undefined{
 if(statement.authorType!=="AI")return;
 const character=approvedPromoterCharacter(statement.promotionId,statement.promotionName,"AI",false);
 if(!character||statement.ownerId!=="ai:"+character.id||statement.authorName!==character.name)return;
 const photo=node("img","","ppw-promoter-statement-portrait");
 photo.src="/branding/promoters/"+character.id+"-portrait.webp";
 photo.alt="";photo.loading="lazy";photo.decoding="async";
 photo.onerror=()=>photo.remove();
 return photo;
}

export function promoterStatementCard(statement:PromoterStatement,hot:boolean,reply?:HTMLButtonElement){
 const card=node("article","","ppw-promoter-statement"+(hot?" ppw-hot-tag-promoter":""));
 card.dataset.newsYear=String(statement.year);
 card.dataset.newsWeek=String(statement.week);
 card.dataset.promoterStatement=statement.id;
 const source=node("small",statement.source.title,"ppw-industry-muted");
 const quote=node("blockquote",statement.text);
 const attribution=node("small",statement.promotionName+" owner · To "+statement.targetName,"ppw-industry-muted");
 const eyebrow=node("span",statement.source.desk==="DIRT"?"OWNER RESPONSE TO SPECULATION":"PUBLIC PROMOTER STATEMENT","ppw-news-desk");
 const byline=node("span","","ppw-promoter-byline");
 const portrait=statementPortrait(statement);
 if(portrait)byline.append(portrait);
 byline.append(node("strong",statement.authorName));
 card.append(eyebrow,byline,attribution,quote,source);
 if(statement.parent){
  const parent=node("details","","ppw-promoter-parent");
  parent.append(node("summary","In reply to "+statement.parent.authorName),node("blockquote",statement.parent.text));
  card.append(parent);
 }
 if(reply)card.append(reply);
 return card;
}

export function pendingPromoterCard(pending:Pending){
 const status=node("div","","ppw-promoter-statement ppw-promoter-pending");
 status.setAttribute("role","status");
 status.tabIndex=-1;
 status.append(node("strong","Statement confirmed"),node("small","Pending the next public edition","ppw-industry-muted"),
  node("blockquote",pending.text));
 return status;
}


export function promoterHotTagPost(statement:PromoterStatement){
 const post=node("div","","ppw-hot-tag-news-post ppw-hot-tag-promoter");
 const avatar=node("span",statement.authorName.split(/\s+/).map(word=>word[0]).slice(0,2).join(""),"ppw-hot-tag-avatar");
 const copy=node("div","","ppw-hot-tag-news-copy");
 const handle="@"+statement.promotionName.toLowerCase().replace(/[^\p{L}\p{N}]/gu,"").slice(0,28)+"Owner";
 copy.append(node("strong",statement.authorName),node("small",handle+" · Verified promoter"));
 if(statement.parent)copy.append(node("small","↳ Replying to "+statement.parent.authorName,"ppw-hot-tag-reply-to"));
 copy.append(node("p",statement.text));
 const portrait=statementPortrait(statement);
 if(portrait){avatar.textContent="";portrait.onerror=()=>avatar.textContent=statement.authorName.split(/\s+/)
  .slice(0,2).map(word=>word[0]).join("");avatar.append(portrait);}
 post.append(avatar,copy);
 return post;
}
