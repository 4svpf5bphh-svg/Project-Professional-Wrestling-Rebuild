import {careerLine,workingLine} from "../domain/career-episodes.js";
import {rightHandPanel} from "./right-hand.js";
import {talentFace} from "./talent-facts.js";
import type {readLockerRoom} from "../db/locker-room.js";
import {wrestlerInitials,wrestlerLabel} from "./wrestler-card.js";
import {backToTop} from "./back-to-top.js";
import type {readBackstagePromiseBook,PromiseBookView,PromiseBookCursor} from "../db/backstage-promise-book.js";
/** The wrestler owns their character. Edits are proposals, not overrides.
 * Compact phone-like conversation shows the actual wrestler's response.
 */
import type {readPortablePersonaWorkspace}
 from "../db/portable-persona-workspace.js";
type View=Awaited<ReturnType<typeof readPortablePersonaWorkspace>>;
import {describeWrestlerRivalryMemory} from "../domain/verified-wrestler-rivalry-memory.js";
import {livingWrestlerMotivation} from "../domain/living-character-motivation.js";
import {describeBookingCommitment} from "../domain/backstage-booking-commitment.js";
import {managementWeek} from "../domain/backstage-management-context.js";
import {BACKSTAGE_CHOICES,BACKSTAGE_LABELS,backstageManagerReply,backstageMessage,backstageReply,
 type BackstageDecision} from "../domain/backstage-conversations.js";
import type {WorldMail,WorldMailAction} from "../db/backstage-world-mail.js";
import type {StaffConsultation} from "../domain/staff-consultation.js";
import type {PromiseBookingFocus} from "../domain/backstage-booking-commitment.js";
import {backstageCurveballChoices,backstageCurveballReactions,originalCurveballTerms,
 type BackstageCurveballResponse} from "../domain/backstage-curveballs.js";
import {staffDebateReaction} from "../domain/backstage-staff-dialogue.js";
import {STORY_FOLLOW_UPS,type StoryFollowUpChoice}
 from "../domain/programme-story-follow-up.js";
export interface PersonaDeskPort{
 load(personId?:string):Promise<View>;
 lockerRoom?():ReturnType<typeof readLockerRoom>;
 promises?(view:PromiseBookView,cursor?:PromiseBookCursor):ReturnType<typeof readBackstagePromiseBook>;
 consultStaff?():Promise<StaffConsultation>;
 markRead(personId:string):Promise<{readCount:number}>;
 markWorldRead?(mailId:string):Promise<{readCount:number}>;
 respondCurveball?(input:{mailId:string;decision:BackstageCurveballResponse;requestId:string;expectedRevision:number}):
  Promise<{status:string;revision:number;result?:{mailId:string;status:"COMMITTED"|"DECLINED";dueWeekIndex:number}}>;
 respondNetwork?(input:{mailId:string;decision:"COMMIT_RECOVERY"|"COMMIT_STANDARDS"|"STAND_FIRM";
  requestId:string;expectedRevision:number}):Promise<{status:string;revision:number;
  result?:{mailId:string;decision:"COMMIT_RECOVERY"|"COMMIT_STANDARDS"|"STAND_FIRM";
   status:"PENDING"|"ACKNOWLEDGED";dueWeekIndex:number}}>;
 respondStaff?(input:{mailId:string;decision:"COMMIT"|"DEFER";
  requestId:string;expectedRevision:number}):Promise<{status:string;revision:number;
  result?:{mailId:string;decision:"COMMIT"|"DEFER";
   status:"PENDING"|"ACKNOWLEDGED";dueWeekIndex:number}}>;
 respondDisagreement?(input:{mailId:string;decision:"PRIORITISE_HEALTH"|"REFRESH_PROGRAMME"|"DEFER";
  requestId:string;expectedRevision:number}):Promise<{status:string;revision:number;
  result?:{mailId:string;decision:"PRIORITISE_HEALTH"|"REFRESH_PROGRAMME"|"DEFER";
   status:"PENDING"|"ACKNOWLEDGED";dueWeekIndex:number}}>;
 respondPartner?(input:{mailId:string;decision:"INVITE"|"LEAVE";
  requestId:string;expectedRevision:number}):Promise<{status:string;revision:number;
  result?:{mailId:string;decision:"INVITE"|"LEAVE";
   outcome:"READY"|"CAUTIOUS"|"DECLINED";partnerPersonId:string}}>;
 respondFreeAgent?(input:{mailId:string;decision:"INVITE"|"PASS";
  requestId:string;expectedRevision:number}):Promise<{status:string;revision:number;
  result?:{mailId:string;personId:string;decision:"INVITE"|"PASS";
   status:"INVITED"|"DECLINED"}}>;
 chooseStoryFollowUp?(input:{mailId:string;choice:StoryFollowUpChoice;
  requestId:string;expectedRevision:number}):Promise<{status:string;revision:number;
  result?:{mailId:string;programmeId:string;choice:StoryFollowUpChoice;
   sourceShowId:string;sourceSlotId:string;sourceWeekIndex:number}}>;
 openStoryProgramme?(programmeId:string):void;
 openRecruitment?(personId:string,name:string):void;
 openContract?(personId:string):void;
 openDepartment?(action:WorldMailAction):void;
 archiveThread(personId:string,archived:boolean):Promise<unknown>;
 decide(input:{conversationId:string;decision:BackstageDecision;
  requestId:string;expectedRevision:number}):Promise<unknown>;
 proposeRest?(input:{personId:string;weeks:1|2;
  requestId:string;expectedRevision:number}):Promise<unknown>;
 request(input:{personId:string;gimmickId:string;
  requestId:string;expectedRevision:number}):Promise<unknown>;
 openWrestler?(personId:string):void;
 openPlanner?():void;
 openPromisedBooking?(focus:PromiseBookingFocus):void;
}
const el=(tag:string,cls="",label="")=>{
 const n=document.createElement(tag);n.className=cls;n.textContent=label;return n;
};
const button=(title:string,action:()=>void,disabled=false)=>{
 const x=el("button","ppw-persona-button",title) as HTMLButtonElement;
 x.type="button";x.onclick=action;x.disabled=disabled;return x;
};
export function mountPersonaDesk(root:HTMLElement,
 port:PersonaDeskPort,onBack?:()=>void,
 onOpenProgrammes?:(personId:string,opponentId:string)=>void,
 initialInboxFilter:"ALL"|"UNREAD"="ALL",initialPersonId?:string,initialConversationId?:string,
 initialTopic?:"REST"|"GIMMICK"){
 // Keep the company inbox in memory while the manager opens a wrestler thread.
 let inboxWorldMessages:WorldMail[]|null=null;
 let inboxWorldRevision:number|null=null;
 let inboxStaff:NonNullable<View["staffContacts"]>=[];
 let companyInboxPreviouslyLoaded=false;
 let staleConversation=false;
 let view:View|null=null,loading=false,error="",chosen:string|null=null,
 search="",answer:string|null=null,personId:string|undefined;
 let pane:"INBOX"|"THREAD"|"PROFILE"|"PEOPLE"|"STAFF_CONTACT"|"WORLD_THREAD"|"PROMISES"|"LOCKER_ROOM"=
  initialPersonId?(initialTopic==="GIMMICK"?"PROFILE":"THREAD"):"INBOX";
 let promiseView:PromiseBookView="OUTSTANDING";
 let promiseBook:Awaited<ReturnType<typeof readBackstagePromiseBook>>|null=null;
 let promiseBusy=false,promiseError="";
 async function loadPromises(next:PromiseBookView,cursor?:PromiseBookCursor){
  if(!port.promises||promiseBusy)return;
  promiseView=next;promiseError="";promiseBusy=true;if(!cursor)promiseBook=null;
  render();
  try{
   const page=await port.promises(next,cursor);
   promiseBook={...page,entries:cursor?[...(promiseBook?.entries??[]),...page.entries]:page.entries};
  }catch(e){promiseError=e instanceof Error?e.message:"Unable to load promises";}
  finally{promiseBusy=false;render();}
 }
 let selectedWorldMailId:string|null=null;
 let pendingCurveball:Parameters<NonNullable<PersonaDeskPort["respondCurveball"]>>[0]|null=null;
 let pendingNetwork:{mailId:string;decision:"COMMIT_RECOVERY"|"COMMIT_STANDARDS"|"STAND_FIRM";
  requestId:string;expectedRevision:number}|null=null;
 let pendingDisagreement:{mailId:string;decision:"PRIORITISE_HEALTH"|"REFRESH_PROGRAMME"|"DEFER";
  requestId:string;expectedRevision:number}|null=null;
 let pendingPartner:{mailId:string;decision:"INVITE"|"LEAVE";
  requestId:string;expectedRevision:number}|null=null;
 let pendingStory:{mailId:string;choice:StoryFollowUpChoice;
  requestId:string;expectedRevision:number}|null=null;
 let pendingRecruitment:{mailId:string;decision:"INVITE"|"PASS";
  requestId:string;expectedRevision:number}|null=null;
 let pendingStaff:{mailId:string;decision:"COMMIT"|"DEFER";
  requestId:string;expectedRevision:number}|null=null;
 let inboxFilter:"ALL"|"UNREAD"|"ACTIVE"|"HISTORY"|"ARCHIVED"|
  "STAFF"|"NETWORK"|"SCOUT"|"FREE_AGENT"|"WRESTLERS"|"DISAGREEMENTS"|"LOCKER_ROOM"|"STORIES"|"WORLD"=initialInboxFilter;
 let inboxFiltersOpen=false;
 let inboxSearch="",peopleSearch="";
 let peopleLimit=24;
 let peopleKind:"ALL"|"ROSTER"|"STAFF"="ALL";
 let peopleFocus:string|undefined;
 let threadFromPeople=false,fromRoom=false,roomScroll=0;
 let room:Awaited<ReturnType<typeof readLockerRoom>>|undefined,roomError="",roomLoading=false;
 const openRoom=async()=>{
  pane="LOCKER_ROOM";
  if(room?.revision!==view?.worldRevision)room=undefined;
  if(room||roomLoading||!port.lockerRoom){render();return;}
  roomLoading=true;roomError="";render();
  try{room=await port.lockerRoom();}
  catch(e){roomError=e instanceof Error?e.message:"Working ties unavailable.";}
  finally{roomLoading=false;if(pane==="LOCKER_ROOM")render();}
 };
 let directoryStaffId:string|undefined;
 let lastInboxScroll=0;
 let scrollToLatest=Boolean(initialPersonId&&!initialConversationId&&initialTopic!=="GIMMICK");
 let restTopicActive=initialTopic==="REST";
 let conversationToFocus=initialConversationId;
 let pendingDecision:{conversationId:string;decision:BackstageDecision;revision:number;requestId:string}|null=null;
 let pendingRest:{personId:string;weeks:1|2;revision:number;requestId:string}|null=null;
 let pendingPitch:{personId:string;gimmickId:string;revision:number;requestId:string}|null=null;
 let gimmickExpanded=initialTopic==="GIMMICK",showAllGimmicks=false;
 // Private read/archive receipts change presentation, not the wrestler's
 // simulation. Keep the current bounded inbox rather than loading it twice.
 function updateIncoming(person:string,
  transform:(incoming:NonNullable<View["roster"][number]["latestIncoming"]>)=>
   NonNullable<View["roster"][number]["latestIncoming"]>){
  if(!view)return;
  view={...view,roster:view.roster.map(w=>w.personId===person&&w.latestIncoming?
   {...w,latestIncoming:transform(w.latestIncoming)}:w)};
 }
 const returnToMessages=()=>{
  threadFromPeople=false;pane="INBOX";
  // A world-changing answer to a wrestler can create a new certified
  // company message (such as their partner speaking up). Reload only when
  // the existing revision cache has been invalidated, never on routine reads.
  if(inboxWorldMessages===null&&companyInboxPreviouslyLoaded){void load();return;}
  render();
  requestAnimationFrame(()=>{
   const inbox=root.querySelector<HTMLElement>(".ppw-backstage-contacts");
   if(inbox)inbox.scrollTop=lastInboxScroll;
  });
 };
 function openPeople(restore=false){
  threadFromPeople=false;pane="PEOPLE";
  if(inboxWorldMessages===null&&companyInboxPreviouslyLoaded){void load();return;}
  render();
  if(restore&&peopleFocus){
   const target=[...root.querySelectorAll<HTMLButtonElement>("[data-directory-person]")]
    .find(node=>node.dataset.directoryPerson===peopleFocus);
   target?.focus();
  }else root.querySelector<HTMLElement>(".ppw-people-search")?.focus({preventScroll:true});
 }
 const backFromConversation=()=>{
  if(!fromRoom)return threadFromPeople?openPeople(true):returnToMessages();
  fromRoom=false;
  void openRoom().then(()=>{
   if(pane!=="LOCKER_ROOM")return;
   window.scrollTo(0,roomScroll);
   [...root.querySelectorAll<HTMLButtonElement>("[data-talk]")].find(x=>x.dataset.talk===peopleFocus)?.focus({preventScroll:true});
  });
 };
 function renderPeople(office:View){
  const directory=el("section","ppw-backstage-people");
  directory.setAttribute("aria-label","People directory");
  const search=document.createElement("input");
  search.type="search";search.value=peopleSearch;search.placeholder="Search people";
  search.className="ppw-people-search";
  search.setAttribute("aria-label","Search Backstage people");
  const searchRow=el("div","ppw-v22-inbox-search");searchRow.append(search);
  const filters=el("div","ppw-backstage-tabs");
  filters.setAttribute("aria-label","Filter directory by role");
  const list=el("div","ppw-backstage-contacts ppw-people-list");
  const status=el("p","ppw-muted");status.setAttribute("role","status");
  const coaches=new Map((office.worldMessages??[]).filter(mail=>mail.senderStaffId&&
   (mail.kind==="SCOUT"||mail.kind==="STAFF")).map(mail=>[mail.senderStaffId!,mail.id] as const).reverse());
  const wrestlers=office.roster.filter(contact=>contact.isCurrent!==false).map(contact=>({
   id:contact.personId,name:contact.name,kind:"ROSTER",role:contact.managerOnly?"Wrestling manager":"Wrestler",
   detail:contact.latestIncoming?.archived?"Archived conversation":
    contact.latestIncoming||contact.lastMessage?"Conversation":"No messages yet",
   open:()=>{
    peopleFocus=contact.personId;threadFromPeople=true;restTopicActive=false;scrollToLatest=true;pane="THREAD";void load(contact.personId);
   }
  }));
  const staff=inboxStaff.map(contact=>({
   id:contact.staffId,name:contact.name,kind:"STAFF",
   role:contact.role==="SCOUT"?"Talent Scout":contact.role.toLowerCase().replaceAll("_"," ").replace(/(^|\s)\S/g,letter=>letter.toUpperCase()),
   detail:coaches.has(contact.staffId)?"Staff messages":"No messages yet",
   open:()=>{
    peopleFocus=contact.staffId;threadFromPeople=true;
    const mail=coaches.get(contact.staffId);
    if(mail){void openWorldMail(mail);return;}
    directoryStaffId=contact.staffId;pane="STAFF_CONTACT";render();
   }
  }));
  const people=[...wrestlers,...staff].sort((a,b)=>a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
  const more=button("Show more people",()=>{peopleLimit+=24;draw();});
  const peopleTop=backToTop(root.querySelector<HTMLElement>(".ppw-persona-header h1")??root);
  function draw(){
   const query=peopleSearch.trim().toLocaleLowerCase();
   const results=people.filter(contact=>(peopleKind==="ALL"||contact.kind===peopleKind)&&
    (contact.name+" "+contact.role).toLocaleLowerCase().includes(query));
   list.replaceChildren(...results.slice(0,peopleLimit).map(contact=>{
    const row=button("",contact.open);
    row.dataset.directoryPerson=contact.id;
    row.classList.add("ppw-directory-person");
    const initials=el("span","ppw-backstage-avatar",wrestlerInitials(contact.name));
    initials.setAttribute("aria-hidden","true");
    const copy=el("span","ppw-backstage-contact-copy");
    copy.append(el("strong","",contact.name),el("small","ppw-muted",contact.role+" · "+contact.detail));
    row.append(initials,copy);
    return row;
   }));
   status.textContent=results.length?
    Math.min(peopleLimit,results.length)+" of "+results.length+(results.length===1?" person":" people"):
    people.length?"No people match your search.":"No contracted wrestlers or employed staff yet.";
   more.hidden=results.length<=peopleLimit;
   peopleTop.hidden=Math.min(peopleLimit,results.length)<6;
  }
  for(const [kind,label] of [["ALL","All"],["ROSTER","Roster"],["STAFF","Staff"]] as const){
   const filter=button(label,()=>{
    peopleKind=kind;peopleLimit=24;
    for(const control of filters.querySelectorAll("button"))
     control.setAttribute("aria-pressed",String(control===filter));
    draw();
   });
   filter.setAttribute("aria-pressed",String(peopleKind===kind));
   filters.append(filter);
  }
  search.oninput=()=>{peopleSearch=search.value;peopleLimit=24;draw();};
  draw();directory.append(searchRow,filters,status,list,more,peopleTop);root.append(directory);
 }
 function withInboxWorldMessages(next:View,id?:string):View{
  if(!id){
   companyInboxPreviouslyLoaded=true;
   inboxWorldMessages=next.worldMessages??[];
   inboxStaff=next.staffContacts??[];
   inboxWorldRevision=next.worldRevision;
   return next;
  }
  if(inboxWorldRevision!==next.worldRevision){
   inboxWorldMessages=null;inboxStaff=[];inboxWorldRevision=null;return next;
  }
  return inboxWorldMessages!==null?
   {...next,worldMessages:inboxWorldMessages}:next;
 }
 async function load(id?:string){
  personId=id;loading=true;render();
  if(pendingDecision&&id!==view?.personId)pendingDecision=null;
  if(pendingRest&&id!==view?.personId)pendingRest=null;
  if(pendingPitch&&id!==view?.personId)pendingPitch=null;
  try{
   view=withInboxWorldMessages(await port.load(id),id);
   // An inaccessible or retired target resolves to the normal inbox.
   if(id&&pane==="THREAD"&&view.personId!==id)pane="INBOX";
   if(pane==="THREAD"&&view.personId&&
    view.roster.some(x=>x.personId===view!.personId&&x.isCurrent&&
     x.latestIncoming?.read_week_index===null)){
    const selected=view.personId;
    const marked=await port.markRead(selected);
    if(marked.readCount>0){
     const now=(view.worldYear-1)*52+view.worldWeek-1;
     updateIncoming(selected,old=>({...old,read_week_index:now}));
    }
   }
   chosen=null;search="";error="";staleConversation=false;
  }
  catch(e){error=e instanceof Error?e.message:"Unable to load wrestler identity";}
  finally{loading=false;render();}
 }
 async function archive(person:string,archived:boolean){
  if(loading)return;
  loading=true;render();
  try{
   const receipt=await port.archiveThread(person,archived);
   if(!receipt||typeof receipt!=="object"||
     !("archivedThroughWeekIndex" in receipt)||
     typeof receipt.archivedThroughWeekIndex!=="number")
    throw new Error("Could not confirm the conversation change");
   const through=receipt.archivedThroughWeekIndex;
   updateIncoming(person,old=>({...old,
    archived:old.created_week_index<=through}));
   error="";pane="INBOX";inboxFilter=archived?"ARCHIVED":"ALL";
  }catch(e){error=e instanceof Error?e.message:"Unable to update archive";}
  finally{loading=false;render();}
 }
 async function decide(conversationId:string,decision:BackstageDecision){
  if(loading||!view?.personId||!view.canEdit)return;
  const selected=view.personId,revision=view.worldRevision;
  if(!pendingDecision||pendingDecision.conversationId!==conversationId||
   pendingDecision.decision!==decision||pendingDecision.revision!==revision)
   pendingDecision={conversationId,decision,revision,requestId:crypto.randomUUID()};
  const requestId=pendingDecision.requestId;
  loading=true;error="";answer=null;render();
  try{
   const response=await port.decide({conversationId,decision,requestId,
    expectedRevision:revision}) as {status?:string};
   if(response?.status==="STALE"){pendingDecision=null;staleConversation=true;
    throw Error("The World changed. Refresh the conversation before replying.");
   }
   if(response?.status!=="APPLIED"&&response?.status!=="REPLAYED")
    throw Error("Reply not confirmed. Retrying will reuse your original message.");
   view=withInboxWorldMessages(await port.load(selected),selected);
   pendingDecision=null;scrollToLatest=true;answer=null;
  }catch(e){
   const reason=e instanceof Error?e.message:"Unable to send reply";
   error=(pendingDecision?"Your reply was not confirmed. Retrying sends the same message. ":"")+reason;
  }
  finally{loading=false;render();}
 }
 async function proposeRest(weeks:1|2){
  if(loading||!view?.personId||!view.canEdit||!port.proposeRest)return;
  const selected=view.personId,revision=view.worldRevision;
  if(!pendingRest||pendingRest.personId!==selected||
   pendingRest.weeks!==weeks||pendingRest.revision!==revision)
   pendingRest={personId:selected,weeks,revision,requestId:crypto.randomUUID()};
  const requestId=pendingRest.requestId;
  loading=true;error="";answer=null;render();
  try{
   const response=await port.proposeRest({personId:selected,weeks,requestId,
    expectedRevision:revision}) as {status?:string};
   if(response?.status==="STALE"){pendingRest=null;staleConversation=true;
    throw Error("The World changed. Refresh the conversation before proposing rest.");
   }
   if(response?.status!=="APPLIED"&&response?.status!=="REPLAYED")
    throw Error("Rest discussion not confirmed. Retrying will reuse your original offer.");
   view=withInboxWorldMessages(await port.load(selected),selected);
   pendingRest=null;restTopicActive=false;scrollToLatest=true;answer=null;
  }catch(e){
   const reason=e instanceof Error?e.message:"Unable to discuss rest";
   error=(pendingRest?"Rest discussion not confirmed. Retrying sends the same offer. ":"")+reason;
  }
  finally{loading=false;render();}
 }
 async function request(){
  if(loading||!view?.personId||!chosen||view.worldRevision===null)return;
  const name=view.personId,gimmick=chosen,revision=view.worldRevision;
  if(!pendingPitch||pendingPitch.personId!==name||pendingPitch.gimmickId!==gimmick||
   pendingPitch.revision!==revision)
   pendingPitch={personId:name,gimmickId:gimmick,revision,requestId:crypto.randomUUID()};
  loading=true;error="";answer=null;render();
  try{
   const outcome=await port.request({personId:name,gimmickId:gimmick,
    requestId:pendingPitch.requestId,expectedRevision:revision}) as {
     status?:string;result?:{accepted:boolean;reason:string}};
   if(outcome?.status==="STALE"){pendingPitch=null;staleConversation=true;
    throw Error("The World changed. Refresh the character before pitching again.");
   }
   if((outcome?.status!=="APPLIED"&&outcome?.status!=="REPLAYED")||!outcome.result)
    throw Error("Pitch not confirmed. Retry without changing your choice.");
   const result=outcome.result;
   view=withInboxWorldMessages(await port.load(name),name);chosen=null;pendingPitch=null;scrollToLatest=true;
   answer=result.accepted?
    "Agreed. This is my character now — you'll see it wherever I work.":
    result.reason==="ICONIC_PERSONA_PROTECTED"?
     "That identity means too much to me. I'm keeping it.":
    result.reason==="CREATIVE_APPROVAL_WITHHELD"?
     "You need my approval for that, and I'm not giving it.":
     "I hear the pitch, but I'm staying with the character I've built.";
  }catch(e){
   const reason=e instanceof Error?e.message:"Proposal could not be reviewed";
   error=(pendingPitch?"Character pitch not confirmed. Retrying sends the same proposal. ":"")+reason;
  }
  finally{loading=false;render();}
 }
 async function openWorldMail(mailId:string){
  if(!view)return;
  const item=view.worldMessages?.find(x=>x.id===mailId);
  if(!item)return;
  selectedWorldMailId=mailId;pane="WORLD_THREAD";error="";render();
  if(item.read||!port.markWorldRead)return;
  try{
   await port.markWorldRead(mailId);
   if(inboxWorldMessages)inboxWorldMessages=inboxWorldMessages.map(x=>
    x.id===mailId?{...x,read:true}:x);
   if(view){view={...view,worldMessages:(view.worldMessages??[]).map(x=>
    x.id===mailId?{...x,read:true}:x)};
    if(pane==="WORLD_THREAD"&&selectedWorldMailId===mailId)render();}
  }catch(e){error=e instanceof Error?e.message:"Could not mark message read";render();}
 }
 async function answerCurveball(mailId:string,decision:BackstageCurveballResponse){
  if(!view||loading||!port.respondCurveball||view.worldRevision===null)return;
  const same=pendingCurveball?.mailId===mailId&&pendingCurveball.decision===decision;
  const reply=same?pendingCurveball!:{mailId,decision,requestId:crypto.randomUUID(),
   expectedRevision:view.worldRevision};
  pendingCurveball=reply;loading=true;error="";render();
  try{
   const applied=await port.respondCurveball(reply);
   const receipt=applied.result;
   if(!["APPLIED","REPLAYED"].includes(applied.status)||receipt?.mailId!==mailId)
    throw new Error("The World changed. Reopen Backstage to check the decision.");
   const update=(messages:WorldMail[]|undefined)=>(messages??[]).map(mail=>
    mail.id===mailId&&mail.curveball?{...mail,curveball:{...mail.curveball,
     status:receipt.status,response:decision,canRespond:false}}:mail);
   view={...view,worldRevision:applied.revision,worldMessages:update(view.worldMessages)};
   if(inboxWorldMessages!==null)inboxWorldMessages=update(inboxWorldMessages);
   inboxWorldRevision=applied.revision;
   pendingCurveball=null;
  }catch(e){error=e instanceof Error?e.message:"Could not save the Backstage decision";}
  finally{loading=false;render();}
 }
 async function answerNetwork(mailId:string,decision:"COMMIT_RECOVERY"|"COMMIT_STANDARDS"|"STAND_FIRM"){
  if(!view||loading||!port.respondNetwork||view.worldRevision===null)return;
  const same=pendingNetwork?.mailId===mailId&&pendingNetwork.decision===decision;
  const request=same?pendingNetwork!:{mailId,decision,
   requestId:crypto.randomUUID(),expectedRevision:view.worldRevision};
  pendingNetwork=request;loading=true;render();
  try{
   const result=await port.respondNetwork(request);
   if(result.status!=="APPLIED"&&result.status!=="REPLAYED")
    throw new Error("The World has changed. Refresh before replying.");
   const receipt=result.result;
   if(!receipt||receipt.mailId!==request.mailId||
    receipt.decision!==request.decision||
    !["PENDING","ACKNOWLEDGED"].includes(receipt.status)||
    !Number.isSafeInteger(receipt.dueWeekIndex))
    throw new Error("Broadcaster response could not be verified. Retry your reply.");
   // Use the authenticated command receipt, not a new five-read company
   // inbox fetch. The same exact response survives a retried request.
   const update=(messages:WorldMail[]|undefined)=>(messages??[]).map(mail=>
    mail.id===receipt.mailId?{...mail,canRespond:false,
     networkResponse:{decision:receipt.decision,status:receipt.status,
      dueWeekIndex:receipt.dueWeekIndex}}:mail);
   view={...view,worldRevision:result.revision,worldMessages:update(view.worldMessages)};
   if(inboxWorldMessages!==null)inboxWorldMessages=update(inboxWorldMessages);
   inboxWorldRevision=result.revision;
   pendingNetwork=null;error="";
  }catch(e){error=e instanceof Error?e.message:"Broadcaster reply not saved";}
  finally{loading=false;render();}
 }
 async function answerStaff(mailId:string,decision:"COMMIT"|"DEFER"){
  if(!view||loading||!port.respondStaff||view.worldRevision===null)return;
  const same=pendingStaff?.mailId===mailId&&pendingStaff.decision===decision;
  const request=same?pendingStaff!:{mailId,decision,
   requestId:crypto.randomUUID(),expectedRevision:view.worldRevision};
  pendingStaff=request;loading=true;render();
  try{
   const applied=await port.respondStaff(request);
   if(applied.status!=="APPLIED"&&applied.status!=="REPLAYED")
    throw new Error("The World has changed. Refresh the conversation before replying.");
   const receipt=applied.result;
   if(!receipt||receipt.mailId!==mailId||receipt.decision!==decision||
    !["PENDING","ACKNOWLEDGED"].includes(receipt.status)||
    !Number.isSafeInteger(receipt.dueWeekIndex))
    throw Error("Staff reply not confirmed. Retrying uses your original answer.");
   const updated=(messages:WorldMail[]|undefined)=>(messages??[]).map(m=>
    m.id===receipt.mailId?{...m,canStaffRespond:false,
     staffResponse:{decision:receipt.decision,status:receipt.status,
      dueWeekIndex:receipt.dueWeekIndex}}:m);
   view={...view,worldRevision:applied.revision,
    worldMessages:updated(view.worldMessages)};
   if(inboxWorldMessages!==null)inboxWorldMessages=updated(inboxWorldMessages);
   inboxWorldRevision=applied.revision;
   if(decision==="DEFER"&&view.worldMessages?.some(m=>m.id===mailId&&m.adviceProgrammeId)){
    const keep=(messages:WorldMail[]|null|undefined)=>(messages??[]).filter(m=>m.id!==mailId);
    view={...view,worldMessages:keep(view.worldMessages)};
    inboxWorldMessages=keep(inboxWorldMessages);pane="INBOX";
   }
   pendingStaff=null;error="";
  }catch(e){error=e instanceof Error?e.message:"Staff reply not confirmed";}
  finally{loading=false;render();}
 }
 async function answerDisagreement(mailId:string,
  decision:"PRIORITISE_HEALTH"|"REFRESH_PROGRAMME"|"DEFER"){
  if(!view||loading||!port.respondDisagreement||view.worldRevision===null)return;
  const same=pendingDisagreement?.mailId===mailId&&pendingDisagreement.decision===decision;
  const request=same?pendingDisagreement!:{mailId,decision,
   requestId:crypto.randomUUID(),expectedRevision:view.worldRevision};
  pendingDisagreement=request;loading=true;render();
  try{
   const applied=await port.respondDisagreement(request);
   if(applied.status!=="APPLIED"&&applied.status!=="REPLAYED")
    throw Error("The World changed. Refresh before answering the department heads.");
   const receipt=applied.result;
   if(!receipt||receipt.mailId!==mailId||receipt.decision!==decision||
    !["PENDING","ACKNOWLEDGED"].includes(receipt.status)||
    !Number.isSafeInteger(receipt.dueWeekIndex))
    throw Error("Staff disagreement response not confirmed. Retrying uses your original choice.");
   const update=(messages:WorldMail[]|undefined)=>(messages??[]).map(m=>
    m.id===mailId?{...m,canDisagree:false,
     disagreementResponse:{decision:receipt.decision,status:receipt.status,
      dueWeekIndex:receipt.dueWeekIndex}}:m);
   view={...view,worldRevision:applied.revision,worldMessages:update(view.worldMessages)};
   if(inboxWorldMessages!==null)inboxWorldMessages=update(inboxWorldMessages);
   inboxWorldRevision=applied.revision;pendingDisagreement=null;error="";
  }catch(e){error=e instanceof Error?e.message:"Staff disagreement reply not confirmed";}
  finally{loading=false;render();}
 }
 async function answerPartner(mailId:string,decision:"INVITE"|"LEAVE"){
  if(!view||loading||!port.respondPartner||view.worldRevision===null)return;
  const same=pendingPartner?.mailId===mailId&&pendingPartner.decision===decision;
  const request=same?pendingPartner!:{mailId,decision,
   requestId:crypto.randomUUID(),expectedRevision:view.worldRevision};
  pendingPartner=request;loading=true;render();
  try{
   const applied=await port.respondPartner(request);
   if(applied.status!=="APPLIED"&&applied.status!=="REPLAYED")
    throw Error("The World changed. Refresh before speaking to this partner.");
   const receipt=applied.result;
   const original=view.worldMessages?.find(x=>x.id===mailId);
   if(!receipt||receipt.mailId!==mailId||receipt.decision!==decision||
    !original?.targetPersonId||
    receipt.partnerPersonId!==original.targetPersonId||
    !["READY","CAUTIOUS","DECLINED"].includes(receipt.outcome)||
    (decision==="LEAVE")!==(receipt.outcome==="DECLINED"))
    throw Error("Partner reply was not confirmed. Retrying uses your original answer.");
   const updated=(messages:WorldMail[]|undefined)=>(messages??[]).map(m=>
    m.id===mailId?{...m,canPartnerRespond:false,
     partnerResponse:{decision:receipt.decision,outcome:receipt.outcome}}:m);
   view={...view,worldRevision:applied.revision,worldMessages:updated(view.worldMessages)};
   if(inboxWorldMessages!==null)inboxWorldMessages=updated(inboxWorldMessages);
   inboxWorldRevision=applied.revision;pendingPartner=null;error="";
  }catch(e){error=e instanceof Error?e.message:"Could not confirm partner conversation";}
  finally{loading=false;render();}
 }
 async function answerFreeAgent(mailId:string,decision:"INVITE"|"PASS"){
  if(!view||loading||!port.respondFreeAgent||view.worldRevision===null)return;
  const same=pendingRecruitment?.mailId===mailId&&pendingRecruitment.decision===decision;
  const request=same?pendingRecruitment!:{mailId,decision,
   requestId:crypto.randomUUID(),expectedRevision:view.worldRevision};
  pendingRecruitment=request;loading=true;render();
  try{
   const applied=await port.respondFreeAgent(request);
   if(applied.status!=="APPLIED"&&applied.status!=="REPLAYED")
    throw Error("The World changed. Refresh before answering this wrestler.");
   const receipt=applied.result;
   const current=view.worldMessages?.find(m=>m.id===mailId);
   if(!receipt||!current?.targetPersonId||
    receipt.personId!==current.targetPersonId||
    receipt.mailId!==mailId||receipt.decision!==decision||
    receipt.status!==(decision==="INVITE"?"INVITED":"DECLINED"))
    throw Error("Recruitment response not confirmed. Retrying uses the same reply.");
   const updated=(messages:WorldMail[]|undefined)=>(messages??[]).map(m=>
    m.id===mailId?{...m,canFreeAgentRespond:false,
     freeAgentResponse:{decision,status:receipt.status}}:m);
   view={...view,worldRevision:applied.revision,
    worldMessages:updated(view.worldMessages)};
   if(inboxWorldMessages!==null)inboxWorldMessages=updated(inboxWorldMessages);
   inboxWorldRevision=applied.revision;
   pendingRecruitment=null;error="";
  }catch(e){error=e instanceof Error?e.message:"Recruitment reply not confirmed";}
  finally{loading=false;render();}
 }
 async function answerStory(mailId:string,choice:StoryFollowUpChoice){
  if(!view||loading||!port.chooseStoryFollowUp||view.worldRevision===null)return;
  const selected=view.worldMessages?.find(m=>m.id===mailId);
  if(!selected?.storyProgrammeId||!selected.storySource||
   !selected.canChooseStoryFollowUp)return;
  const same=pendingStory?.mailId===mailId&&pendingStory.choice===choice;
  const request=same?pendingStory!:{mailId,choice,requestId:crypto.randomUUID(),
   expectedRevision:view.worldRevision};
  pendingStory=request;loading=true;render();
  try{
   const response=await port.chooseStoryFollowUp(request);
   if(response.status!=="APPLIED"&&response.status!=="REPLAYED")
    throw Error("The World has changed. Reopen this storyline before answering.");
   const confirmed=response.result;
   if(!confirmed||confirmed.mailId!==mailId||confirmed.choice!==choice||
    confirmed.programmeId!==selected.storyProgrammeId||
    confirmed.sourceShowId!==selected.storySource.sourceShowId||
    confirmed.sourceSlotId!==selected.storySource.sourceSlotId||
    confirmed.sourceWeekIndex!==selected.storySource.sourceWeekIndex)
    throw Error("The story response could not be confirmed. Retry your original choice.");
   const updated=(items:WorldMail[]|undefined)=>(items??[]).map(m=>
    m.storyProgrammeId===confirmed.programmeId&&
    m.storySource?.sourceShowId===confirmed.sourceShowId&&
    m.storySource.sourceSlotId===confirmed.sourceSlotId?
     {...m,canChooseStoryFollowUp:false,storyFollowUp:choice}:m);
   view={...view,worldRevision:response.revision,
    worldMessages:updated(view.worldMessages)};
   if(inboxWorldMessages!==null)inboxWorldMessages=updated(inboxWorldMessages);
   inboxWorldRevision=response.revision;pendingStory=null;error="";
  }catch(e){error=e instanceof Error?e.message:"Story response could not be saved";}
  finally{loading=false;render();}
 }
 let preservedThreadScroll:number|null=null,preservedThreadPerson:string|null=null;
 const worldNeedsReply=(mail:WorldMail)=>
  (mail.canRespond===true&&!mail.networkResponse)||
  (mail.canStaffRespond===true&&!mail.staffResponse)||
  (mail.canDisagree===true&&!mail.disagreementResponse)||
  (mail.canPartnerRespond===true&&!mail.partnerResponse)||
  (mail.canFreeAgentRespond===true&&!mail.freeAgentResponse)||
  (mail.canChooseStoryFollowUp===true&&!mail.storyFollowUp)||mail.curveball?.canRespond===true;
 function render(){
  const previous=root.querySelector<HTMLElement>(".ppw-persona-chat");
  const previousDocumentScroll=window.scrollY;
  if(previous){preservedThreadScroll=previous.scrollTop;
   preservedThreadPerson=previous.dataset.personId??null;}
  root.classList.add("ppw-editor","ppw-persona-desk","ppw-messenger");
  root.classList.remove("ppw-messenger-inbox","ppw-messenger-thread",
   "ppw-messenger-profile","ppw-messenger-world_thread","ppw-messenger-promises",
   "ppw-messenger-people","ppw-messenger-staff_contact","ppw-messenger-locker_room");
  root.classList.add("ppw-messenger-"+pane.toLowerCase());
  root.replaceChildren();
  const head=el("header","ppw-persona-header");
  const atDirectory=pane==="PROFILE"||pane==="PEOPLE";
  const exit=atDirectory?returnToMessages:onBack;
   if(exit){
    const control=button(atDirectory?"‹ Chats":"‹ Back",exit);
    control.classList.add("ppw-backstage-exit");
    control.setAttribute("aria-label",atDirectory?"Back to messages":"Leave Backstage");
    head.append(control);
   }
  if(pane==="INBOX"||pane==="PROMISES"||pane==="LOCKER_ROOM"){
   const identity=el("div","ppw-v22-office-brand ppw-v22-backstage-brand");
   const title=el("h1","",pane==="PROMISES"?"Promises":pane==="LOCKER_ROOM"?"Locker Room":"Backstage");
   if(pane==="INBOX")title.setAttribute("aria-label","Messages");
   identity.append(title);head.append(identity);
  }
  else if(pane==="PEOPLE")head.append(el("h1","","People"));
  else if(pane==="PROFILE")head.append(el("h1","","Character profile"));
  else if(pane==="STAFF_CONTACT")head.append(el("h1","","Staff conversation"));
  else head.append(el("h1","","Conversation"));
  if(pane!=="THREAD"&&pane!=="WORLD_THREAD")root.append(head);
  else if(onBack){
   // From a dossier, leave the conversation without relying on a hidden
   // header or the thread's Chats button.
   const exitBar=el("nav","ppw-backstage-thread-exit");
   const leave=button("‹ Leave Backstage",onBack);
   leave.classList.add("ppw-backstage-exit");
   exitBar.append(leave);root.append(exitBar);
  }
  if(error)root.append(el("p","ppw-alert ppw-error",error));
  if(staleConversation)root.append(button("Refresh conversation",()=>void load(personId),loading));
  if(!view){root.append(button(loading?"Loading…":"Retry",()=>void load(personId),loading));return;}
  if(pane==="INBOX"||pane==="PEOPLE"||pane==="PROFILE"||pane==="PROMISES"||pane==="LOCKER_ROOM"){
   head.classList.add("ppw-backstage-art-header");
   const tabs=el("nav","ppw-backstage-tabs ppw-backstage-workspaces");
   tabs.setAttribute("aria-label","Backstage messages and contacts");
   const navigate=(label:string,active:boolean,change:()=>void)=>{
    const tab=button(label,()=>{
     change();
     const matching=Array.from(root.querySelectorAll<HTMLButtonElement>(".ppw-backstage-workspaces button"))
      .find(item=>item.textContent===label);
     if(label!=="People")matching?.focus({preventScroll:true});
    });
    tab.setAttribute("aria-pressed",String(active));
    if(active)tab.classList.add("ppw-persona-selected");
    tabs.append(tab);
   };
   navigate("Inbox",pane==="INBOX",returnToMessages);
   navigate("People",pane==="PEOPLE",()=>openPeople());
   if(port.promises){
    navigate("Promises",pane==="PROMISES",()=>{pane="PROMISES";void loadPromises(promiseView);});
   }

   navigate("Locker Room",pane==="LOCKER_ROOM",()=>void openRoom());
   root.append(tabs);
  }
  if(pane==="LOCKER_ROOM"){
   const locker=el("section","ppw-backstage-locker");
   const current=view.roster.filter(person=>person.isCurrent!==false);
   const person=(id:string)=>current.find(x=>x.personId===id);
   const active=current.filter(x=>x.latestIncoming&&!x.latestIncoming.archived);
   const pending=active.filter(x=>x.latestIncoming?.status==="PENDING");
   const pledged=current.filter(x=>x.latestIncoming?.status==="PROMISED");
   const panel=(title:string)=>{
    const block=el("section","ppw-backstage-locker-panel");
    block.append(el("h2","",title));locker.append(block);return block;
   };
   const atmosphere=panel(!current.length?"No current roster":pending.length?"Waiting to hear from you":
    pledged.length?"Promises to keep":"No pending conversations");
   atmosphere.prepend(el("small","ppw-eyebrow","LIVING LOCKER ROOM"));
   atmosphere.append(el("p","",pending.length?"Your latest private messages need a decision. A reply alone may not resolve a concern.":
    "A quiet inbox doesn’t tell you how everyone feels. Check recent work and commitments."));
   const counts=el("div","ppw-room-counts");
   for(const [number,label,go] of [
    [pending.length,"Awaiting reply",returnToMessages],
    [pledged.length,"Latest pledges",()=>{pane="PROMISES";void loadPromises("OUTSTANDING");}],
    [room?.projects.length??"—","Projects",()=>{location.hash="#/career";}]
   ] as const){
    const tile=button("",go);tile.append(el("strong","",String(number)),el("small","",label));counts.append(tile);
   }
   atmosphere.append(counts);
   const talk=(block:HTMLElement,p:typeof current[number],detail:string)=>{
    const entry=button("",()=>{
     peopleFocus=p.personId;threadFromPeople=false;fromRoom=true;roomScroll=window.scrollY;
     pane="THREAD";void load(p.personId);
    });
    entry.classList.add("ppw-backstage-locker-person");entry.dataset.talk=p.personId;
    const copy=el("span");copy.append(el("strong","",p.name),el("small","",detail));
    entry.append(talentFace(p.name,p.personId),copy,el("b","","Talk ›"));
    block.append(entry);
   };
   const concerns=panel("Needs attention");
   if(!pending.length)concerns.append(el("p","","No recent requests awaiting a response."));
   for(const p of pending.slice(0,4))talk(concerns,p,wrestlerLabel(p.latestIncoming!.kind));
   if(pending.length>4)concerns.append(button("All conversations",returnToMessages));
   const note=rightHandPanel(room?.rightHand,{compact:true});
   if(note)locker.append(note);
   const voices=panel("Influential voices");
   if(roomLoading)voices.append(el("p","","Checking working ties…"));
   if(roomError)voices.append(el("p","",roomError),button("Retry",()=>void openRoom()));
   const ties=room?.ties??[];
   const contacts=new Set(ties.flatMap(t=>[t.a,t.b]));
   for(const p of active.filter(p=>p.latestIncoming?.kind==="MENTORSHIP_PITCH"))contacts.add(p.personId);
   if(!contacts.size&&!roomLoading&&!roomError)voices.append(el("p","","No established working ties or recent mentor pitches to show."));
   const pair=el("div","ppw-room-voices");
   const seen=new Set<string>();
   for(const id of contacts){
    if(pair.childElementCount>=2)break;
    const p=person(id);if(!p)continue;
    const linked=ties.filter(t=>t.a===id||t.b===id);
    const peer=linked[0]&&person(linked[0].a===id?linked[0].b:linked[0].a);
    const key=peer?[id,peer.personId].sort().join("\0"):id;
    if(seen.has(key))continue;
    seen.add(key);
    talk(pair,p,peer?"With "+peer.name+" · Trust "+linked[0]!.trust+" · Familiarity "+linked[0]!.familiarity+(linked[0]?.change?" · "+workingLine(linked[0].change):""):"Mentorship pitch");
   }
   voices.append(pair,button("All working connections",()=>{location.hash="#/connections";}));
   const development=panel("Development & mentorship");
   for(const project of room?.projects??[]){
    const p=person(project.person);if(!p)continue;
    talk(development,p,(project.paused?"Paused · ":"")+wrestlerLabel(project.approach)+
     (project.mentor?" · Mentor: "+(person(project.mentor)?.name??"No longer on roster"):""));
   }
   if(room&&!room.projects.length)development.append(el("p","","No current career projects."));
   development.append(button("Review career projects",()=>{location.hash="#/career";}));
   const promises=panel("Commitments");
   for(const p of pledged.slice(0,3))talk(promises,p,"Outstanding · "+wrestlerLabel(p.latestIncoming!.kind));
   promises.append(el("p","","Latest conversations only. Check the Promise Book for all deadlines and agreed renewals."));
   if(port.promises)promises.append(button("Open Promise Book",()=>{pane="PROMISES";void loadPromises("OUTSTANDING");}));
   root.append(locker);
   return;
  }
  if(pane==="PEOPLE"){renderPeople(view);return;}
  if(pane==="STAFF_CONTACT"){
   const staff=inboxStaff.find(contact=>contact.staffId===directoryStaffId);
   if(!staff){openPeople();return;}
   const chat=el("section","ppw-persona-chat ppw-people-staff-thread");
   chat.setAttribute("aria-label","Conversation with "+staff.name);
   const toolbar=el("header","ppw-backstage-phone-header");
   const back=button("Back to People",()=>openPeople(true));
   const avatar=el("span","ppw-backstage-phone-avatar",wrestlerInitials(staff.name));
   avatar.setAttribute("aria-hidden","true");
   toolbar.append(back,avatar,el("strong","",staff.name));
   chat.append(toolbar,el("p","ppw-muted","No messages from "+staff.name+" yet."));
   if(port.openDepartment)chat.append(button("Open Staff Office",()=>port.openDepartment?.("STAFF")));
   root.append(chat);
   back.focus({preventScroll:true});
   return;
  }
  if(pane==="PROMISES"){
   const section=el("section","ppw-promise-book");
   const filters=el("div","ppw-backstage-tabs");
   filters.setAttribute("aria-label","Promise history filters");
   for(const [id,label] of [["OUTSTANDING","Outstanding"],["HISTORY","History"]] as const){
    const choice=button(label,()=>void loadPromises(id),promiseBusy);
    choice.setAttribute("aria-pressed",String(promiseView===id));
    if(promiseView===id)choice.classList.add("ppw-persona-selected");
    filters.append(choice);
   }
   section.append(filters);
   if(promiseError)section.append(el("p","ppw-alert",promiseError),
    button("Retry",()=>void loadPromises(promiseView),promiseBusy));
   if(promiseBusy&&!promiseBook)section.append(el("p","ppw-muted","Loading promises…"));
   if(promiseBook&&!promiseBook.entries.length)section.append(el("p","ppw-muted",
    promiseView==="OUTSTANDING"?"No outstanding promises.":"No promises have settled."));
   for(const promise of promiseBook?.entries??[]){
    const card=el("article","ppw-promise-card");
    const status=promise.status.replaceAll("_"," ");
    const name=el("div","ppw-promise-title");
    name.append(el("h2","",promise.name),el("small","ppw-promise-status",status));
    card.dataset.status=promise.status.toLowerCase();
    card.append(name,el("strong","",promise.commitment),
     el("small","ppw-muted","Made "+managementWeek(promise.made)+
      (promise.due===null?"":" · Due "+managementWeek(promise.due))),
     el("p","",promise.detail));
    if(promise.nextAction==="PLANNER"){
     const focus=promise.bookingFocus;
     if(focus&&port.openPromisedBooking)card.append(button(
      focus.showId?"Open promised booking":"Book this promise",()=>port.openPromisedBooking?.(focus)));
     else if(port.openPlanner)card.append(button("Open Show Planner",port.openPlanner));
    }
    if(promise.nextAction==="CONTRACTS"&&port.openContract)
     card.append(button("Open contract",()=>port.openContract?.(promise.personId)));
    if(promise.conversationId&&promiseView==="OUTSTANDING")card.append(button("Open conversation",()=>{
     conversationToFocus=promise.conversationId??undefined;pane="THREAD";void load(promise.personId);
    }));
    section.append(card);
   }
   const cursor=promiseBook?.next;
   if(cursor)section.append(button("Load more",()=>void loadPromises(promiseView,cursor),promiseBusy));
   if((promiseBook?.entries.length??0)>=5)section.append(backToTop(head.querySelector<HTMLElement>("h1")??head));
   root.append(section);return;
  }
  if(pane==="WORLD_THREAD"){
   const mail=view.worldMessages?.find(x=>x.id===selectedWorldMailId);
   if(!mail){pane="INBOX";render();return;}
   const chat=el("section","ppw-persona-chat ppw-backstage-world-thread");
   chat.setAttribute("aria-label","Message from "+mail.sender);
   const header=el("header","ppw-backstage-phone-header");
   const back=button(threadFromPeople?"← People":"← Messages",backFromConversation);
   back.classList.add("ppw-backstage-phone-back");
   const avatar=el("span","ppw-backstage-phone-avatar",
    wrestlerInitials(mail.sender));
   avatar.setAttribute("aria-hidden","true");
   const identity=el("span","ppw-backstage-phone-identity");
   identity.append(el("strong","",mail.sender),
    el("small","",mail.kind==="NETWORK"?"Broadcast partner":
     mail.kind==="SCOUT"?"Talent scouting":
     mail.kind==="FREE_AGENT"?"Free agent":
     mail.kind==="CURVEBALL"?(mail.action==="COMMERCIALS"?"Sponsor":"Backstage decision"):
     mail.kind==="LOCKER_ROOM"?"Locker room":"Staff Office"));
   header.append(back,avatar,identity);chat.append(header);
   chat.append(el("small","ppw-backstage-date",managementWeek(mail.createdWeekIndex)));
   const message=el("article","ppw-persona-bubble ppw-persona-in ppw-backstage-world-body");
   message.append(el("strong","",mail.subject),el("p","",mail.body));
   chat.append(message);
   if(mail.curveball){
    const detail=mail.curveball,choice=backstageCurveballChoices[detail.kind];
    const prompt=el("section","ppw-backstage-chapter ppw-backstage-curveball");
    const filming=detail.kind==="MEDIA_APPEARANCE";
    const sponsor=detail.offeredAmount!=null;
    const tension=detail.kind==="TENSION";
    const wellness=detail.kind==="WELLNESS";
    const warning=wellness&&detail.termsVersion===2&&detail.fineAmount==null&&detail.disciplineRepeats===0;
    const status={PENDING:"Reply by ",COMMITTED:"Deliver by ",DECLINED:"Passed",
     DELIVERED:"Delivered on a certified show",MISSED:"Delivery window closed",
     EXPIRED:"Reply window closed"}[detail.status];
    const incident=wellness||detail.kind==="TRAVEL";
    const receipt=wellness&&detail.status==="DECLINED"?
     detail.response==="NEGOTIATE"?"Formal warning recorded":
      detail.fineSettledAmount==null?"Fine selected · due with payroll":detail.fineSettledAmount?"Fine collected · $"+detail.fineSettledAmount:"Fine waived · eligible pay unavailable":
     incident&&detail.status==="COMMITTED"?"Current-week absence confirmed":
     incident&&detail.status==="DELIVERED"?(wellness?"Paid suspension served":"Absence covered"):
     incident&&["MISSED","EXPIRED"].includes(detail.status)?"Incident window closed":
     filming&&detail.status==="DELIVERED"?"Media appearance delivered":
     filming&&detail.status==="COMMITTED"&&detail.response==="COMMIT"?"Outside shoot confirmed · unavailable this week":
     status+(detail.status==="PENDING"||detail.status==="COMMITTED"?managementWeek(detail.dueWeekIndex):"");
    prompt.append(el("strong","",receipt));
    if(detail.status==="PENDING"||detail.status==="COMMITTED"){
     const terms=detail.termsVersion===2?choice.terms:originalCurveballTerms[detail.kind]??choice.terms;
     const fineTerms=detail.fineAmount!=null?" The fine keeps them eligible for bookings and comes from the guaranteed pay for this week.":
      warning?" A formal warning keeps them eligible for bookings. The contract has no eligible fine.":"";
     const discipline=wellness&&detail.termsVersion===2?
      (detail.disciplineRepeats?"Repeat incident. ":"First recorded incident. "):"";
     prompt.append(el("p","",sponsor?
      "A qualifying branded TV spot earns $"+detail.offeredAmount!.toLocaleString("en-GB")+
      " at 68 crowd response and costs 0.8 home-market loyalty. A lighter integration pays half at 58 crowd response and preserves loyalty.":
      discipline+terms+(wellness?fineTerms:"")));
    }
    if(detail.status==="DELIVERED"&&detail.termsVersion===2&&"outcome" in choice)
     prompt.append(el("p","",tension&&detail.response==="NEGOTIATE"?
      "Both wrestlers worked separate outings. The break supported morale and gave their working relationship room to recover.":
      choice.outcome));
    if(detail.reaction)prompt.append(el("p","",backstageCurveballReactions[detail.reaction]));
    if(detail.canRespond&&port.respondCurveball){
     prompt.append(button(choice.label,()=>void answerCurveball(mail.id,"COMMIT"),loading));
     if(filming||sponsor||tension||warning)prompt.append(button(filming?"Offer an in-house interview":tension?"Give them separate outings":warning?"Record a formal warning":"Negotiate lighter integration",
      ()=>void answerCurveball(mail.id,"NEGOTIATE"),loading));
     if(wellness&&detail.fineAmount!=null)prompt.append(button(
      "Fine $"+detail.fineAmount.toLocaleString("en-GB")+" instead",()=>void answerCurveball(mail.id,"PASS"),loading));
     if(!incident)prompt.append(button("Keep the current plans",()=>void answerCurveball(mail.id,"PASS"),loading));
     const mediation=detail.mediation;
     if(mediation)prompt.append(button("Open the mediation conversation",()=>{
      conversationToFocus=mediation.conversationId;
      pane="THREAD";void load(mediation.personId);
     },loading));
    }
    if((detail.status==="COMMITTED"||incident)&&port.openPlanner)prompt.append(
     button("Open Show Planner",port.openPlanner,loading));
    chat.append(prompt);
   }
   if(mail.kind==="STAFF"&&mail.staffDebate){
    for(const [role,staff] of [["MEDICAL",mail.staffDebate.medical],
     ["CREATIVE",mail.staffDebate.creative]] as const){
     const perspective=el("article","ppw-persona-bubble ppw-persona-in ppw-backstage-staff-voice");
     perspective.append(el("strong","",staff.name+" · "+(role==="MEDICAL"?"Medical":"Creative")),
      el("p","",staff.position));
     chat.append(perspective);
    }
   }
   if(view.canEdit&&mail.kind==="STAFF"&&mail.staffDebate&&mail.canDisagree&&!mail.disagreementResponse&&port.consultStaff){
    const consultation=el("section","ppw-persona-bubble ppw-persona-in"),details=el("div","");
    const ask=button("Ask both staff for their views",()=>{
     if(ask.disabled)return;
     ask.disabled=true;details.replaceChildren(el("p","","Consulting the team…"));
     void port.consultStaff!().then(response=>{
      if(!details.isConnected)return;
      details.replaceChildren();
      const relevant=response.revision===view?.worldRevision?response.items.filter(i=>i.mailId===mail.id):[];
      for(const item of relevant){
       const note=el("article","ppw-backstage-consultation-voice");
       note.append(el("strong","",item.staffName),el("p","",item.opinion),el("p","",item.suggestion));details.append(note);
      }
      if(!relevant.length)details.append(el("p","","No additional verified views. The original staff positions remain available."));
     }).catch(()=>{if(details.isConnected)details.replaceChildren(el("p","","Consultation unavailable. The original discussion remains available."));})
      .finally(()=>{if(ask.isConnected)ask.disabled=false;});
    });
    consultation.append(ask,details);chat.append(consultation);
   }
   if(!mail.curveball&&!mail.storyChapter&&!mail.adviceProgrammeId&&mail.kind!=="STAFF")chat.append(el("p","ppw-backstage-world-evidence",
    mail.contentConcern?"From a completed television match with a verified hardcore stipulation.":
    mail.kind==="NETWORK"?"From a certified, completed broadcast review.":
     mail.kind==="SCOUT"?"The prospect is currently uncontracted; talks are not guaranteed.":
     mail.kind==="FREE_AGENT"?"No contract or appearance has been agreed.":
      mail.kind==="LOCKER_ROOM"&&mail.staffReview?
      "From your earlier staff decision and a completed review of real workload or programme progress.":
     mail.kind==="LOCKER_ROOM"?"From actual teammate match history and an answered mediation request.":
     ""));
   if(mail.adviceProgrammeId&&port.openStoryProgramme)
    chat.append(button("Open this programme",()=>port.openStoryProgramme?.(mail.adviceProgrammeId!)));
   const actionNames:Record<WorldMailAction,string>={
    COMMERCIALS:"Review broadcaster →",CONTRACTS:"Review contracts →",
    PROGRAMMES:"Plan a creative response →",STAFF:"Open Staff Office →",
    MARKET:"View talent market →"};
   if(mail.kind==="NETWORK"&&mail.networkResponse){
    const answer=mail.networkResponse;
    chat.append(el("article","ppw-persona-bubble ppw-persona-out",
     answer.decision==="COMMIT_RECOVERY"?
      "We'll work to meet the agreed TV target. Judge our next broadcasts.":
     answer.decision==="COMMIT_STANDARDS"?
      "We hear you. We'll keep hardcore stipulations off our next TV broadcasts.":
      "We stand by our creative direction. We understand the signed terms."));
    chat.append(el("p","ppw-backstage-world-evidence",
     answer.status==="PENDING"?
      "Your promise will be measured against certified TV over the next three weeks.":
     answer.status==="KEPT"?
      answer.decision==="COMMIT_STANDARDS"?
       "Your next certified TV show honoured the agreed content standard.":
       "Your next on-target TV broadcast kept the promise.":
     answer.status==="BROKEN"?
      answer.decision==="COMMIT_STANDARDS"?
       "The review window ended without a compliant TV show. The promise was broken.":
       "The review window ended without an on-target broadcast. The promise was broken.":
     answer.status==="EXCUSED"?"The signed term ended before the deadline; the promise was excused.":
     "Your reply is recorded. The agreed network terms remain in force."));
   }
   if(mail.kind==="STAFF"&&mail.staffResponse){
    const reply=mail.staffResponse;
    const isMedical=mail.action==="STAFF",isTalent=mail.action==="CONTRACTS";
    chat.append(el("article","ppw-persona-bubble ppw-persona-out",
     reply.decision==="DEFER"?
      "Thanks for raising this. I'm not committing to a change just yet.":
     isTalent?"I authorise unchanged-terms renewal proposals at World Lock. I'll review the real negotiations.":
     isMedical?"I'll manage the workload and reduce the fatigue concerns.":
      mail.adviceProgrammeId?"I'll give this programme a fresh chapter.":"I'll freshen up these rivalries. Check our creative progress."));
    chat.append(el("p","ppw-backstage-world-evidence",
     reply.status==="PENDING"?isTalent?
      "Delegation is enabled. Any eligible unchanged renewal offers are prepared at World Lock; wrestlers still decide.":
      "We'll review the actual roster or storyline situation over the next three weeks.":
     reply.status==="KEPT"?isTalent?
      "An eligible renewal proposal was actually prepared. Staff morale improved.":
      "The genuine staff concern was resolved. Staff morale improved.":
     reply.status==="BROKEN"?isTalent?
      "No eligible renewal proposal was prepared within three weeks. Staff morale fell.":
      "The review window ended with the problem unresolved. Staff morale fell.":
     reply.status==="EXCUSED"?"The staff appointment ended before the review deadline.":
     "Your reply was received. No new workload or storyline change was made."));
   }
   if(mail.kind==="STAFF"&&mail.disagreementResponse){
    const reply=mail.disagreementResponse;
    chat.append(el("article","ppw-persona-bubble ppw-persona-out",
     reply.decision==="PRIORITISE_HEALTH"?
      "Protect their recovery. Reduce the workload until they are below the fatigue warning level.":
     reply.decision==="REFRESH_PROGRAMME"?
      "Give Creative a new chapter. I want that programme genuinely refreshed or concluded.":
      "I hear both departments. I'm not making a commitment yet."));
    if(mail.staffDebate){
     for(const [role,staff] of [["MEDICAL",mail.staffDebate.medical],
      ["CREATIVE",mail.staffDebate.creative]] as const){
      const answer=el("article","ppw-persona-bubble ppw-persona-in ppw-backstage-staff-reaction");
      answer.append(el("strong","",staff.name+" · "+(role==="MEDICAL"?"Medical":"Creative")),
       el("p","",staffDebateReaction(role,staff.personality,reply.decision)));
      chat.append(answer);
     }
    }
    chat.append(el("p","ppw-backstage-world-evidence",
     reply.status==="PENDING"?
      "The decision will be checked against real fatigue or programme changes over the next three weeks.":
     reply.status==="KEPT"?
      "The promised outcome actually occurred. The supported staff member's morale improved.":
     reply.status==="BROKEN"?
      "The three-week deadline passed without the promised change. The supported staff member's morale fell.":
     reply.status==="EXCUSED"?
      "The relevant appointment or wrestler contract ended before the review.":
      "Your answer was recorded. No match, programme or workload was changed."));
   }
   if(mail.kind==="LOCKER_ROOM"&&mail.partnerResponse){
    const reply=mail.partnerResponse;
    chat.append(el("article","ppw-persona-bubble ppw-persona-out",
     reply.decision==="INVITE"?
      "I'd like you two to try working together again. Will you give it another shot?":
      "I hear you. I won't ask for another shared match right now."));
    chat.append(el("article","ppw-persona-bubble ppw-persona-in",
     reply.outcome==="READY"?
      "I'm willing. Book us together and we'll show what we can do. It'll have to happen in the ring.":
     reply.outcome==="CAUTIOUS"?
      "I'm not ready to promise anything. Trust and condition still matter. If you pair us, keep it simple and let the match do the talking.":
      "Fair enough. I'll focus on my own work for now."));
    chat.append(el("p","ppw-backstage-world-evidence",
     "The original working relationship only changes from certified matches. This conversation made no booking or attribute change."));
   }
   if(mail.kind==="FREE_AGENT"&&mail.freeAgentResponse){
    const reply=mail.freeAgentResponse;
    chat.append(el("article","ppw-persona-bubble ppw-persona-out",
     reply.decision==="INVITE"?
      "I'm interested. Let's discuss a contract and see if we can agree terms.":
      "Thanks for getting in touch. We won't pursue a deal right now."));
    chat.append(el("p","ppw-backstage-world-evidence",
     reply.status==="INVITED"?
      "No offer has been made. Prepare the terms in Talent Market; the wrestler still decides.":
     reply.status==="PENDING"?"Your actual contract offer is awaiting a wrestler response.":
     reply.status==="ACCEPTED"?"The actual terms were accepted. Review the signed deal in Contracts.":
     reply.status==="REJECTED"?"The wrestler declined the submitted terms. Review the decision in Contracts.":
     reply.status==="WITHDRAWN"?"Your previously submitted offer was withdrawn.":
     "No contract offer was submitted."));
   }
   if(mail.storyChapter&&mail.storyFollowUp&&mail.storySource){
    const response=mail.storyFollowUp==="BUILD_ON_REACTION"?
     "Good. The crowd gave us something there. Let's follow it with a new beat, not a repeat of that scene.":
     mail.storyFollowUp==="CHANGE_PRESENTATION"?
     "Let's try a different presentation next time. Same story, a fresh angle.":
     "No rush. Let the audience sit with what they saw before we push this further.";
    chat.append(el("article","ppw-persona-bubble ppw-persona-out",response));
   }
   const actions=el("div","ppw-backstage-world-actions");
   if(mail.storyChapter&&mail.canChooseStoryFollowUp&&
    !mail.storyFollowUp&&port.chooseStoryFollowUp){
    const prompt=el("div","ppw-backstage-story-options");
    prompt.append(el("strong","","Choose the next storyline direction"),
     el("p","ppw-muted","Choose a direction. You'll decide what actually happens on the show."));
    for(const choice of Object.keys(STORY_FOLLOW_UPS) as StoryFollowUpChoice[]){
     const spec=STORY_FOLLOW_UPS[choice];
     const option=button(spec.label,()=>void answerStory(mail.id,choice),loading);
     option.classList.add("ppw-backstage-story-choice");
     option.append(el("small","",spec.explanation));
     prompt.append(option);
    }
    actions.append(prompt);
   }
   if(mail.kind==="LOCKER_ROOM"&&mail.canPartnerRespond&&!mail.partnerResponse&&port.respondPartner){
    actions.append(button("Ask them to work together",
     ()=>void answerPartner(mail.id,"INVITE"),loading));
    actions.append(button("Leave it for now",
     ()=>void answerPartner(mail.id,"LEAVE"),loading));
   }
   if(mail.kind==="STAFF"&&mail.canDisagree&&!mail.disagreementResponse&&port.respondDisagreement){
    actions.append(button("Prioritise medical recovery",
     ()=>void answerDisagreement(mail.id,"PRIORITISE_HEALTH"),loading));
    actions.append(button("Refresh the creative programme",
     ()=>void answerDisagreement(mail.id,"REFRESH_PROGRAMME"),loading));
    actions.append(button("Hear both sides",()=>void answerDisagreement(mail.id,"DEFER"),loading));
   }
   if(mail.kind==="FREE_AGENT"&&mail.canFreeAgentRespond&&
    !mail.freeAgentResponse&&port.respondFreeAgent){
    actions.append(button("Let's discuss a contract",
     ()=>void answerFreeAgent(mail.id,"INVITE"),loading));
    actions.append(button("Not right now",
     ()=>void answerFreeAgent(mail.id,"PASS"),loading));
   }
   if(mail.kind==="FREE_AGENT"&&mail.freeAgentResponse?.decision==="INVITE"&&
    mail.freeAgentResponse.status==="INVITED"&&mail.targetPersonId&&port.openRecruitment)
    actions.append(button("Prepare real contract offer",()=>
     port.openRecruitment!(mail.targetPersonId!,mail.sender),loading));
   if(mail.kind==="FREE_AGENT"&&mail.freeAgentResponse?.status==="PENDING")
    actions.append(button("Review pending offer",()=>port.openDepartment?.("CONTRACTS"),
     loading||!port.openDepartment));
   if(mail.kind==="STAFF"&&mail.staffDebate){
    actions.append(button("Review medical workload",()=>port.openDepartment?.("STAFF"),
     loading||!port.openDepartment));
    actions.append(button("Review active programmes",()=>port.openDepartment?.("PROGRAMMES"),
     loading||!port.openDepartment));
   }
   if(mail.kind==="STAFF"&&mail.canStaffRespond&&!mail.staffResponse&&port.respondStaff){
    actions.append(button(mail.action==="CONTRACTS"?
     "Authorise same-terms renewal proposals":mail.action==="STAFF"?
     "I'll rest the tired roster":mail.adviceProgrammeId?"I'll refresh this programme":"I'll refresh the rivalries",
     ()=>void answerStaff(mail.id,"COMMIT"),loading));
    actions.append(button(mail.adviceProgrammeId?"Dismiss advice":"Not now",()=>void answerStaff(mail.id,"DEFER"),loading));
   }else if(mail.adviceProgrammeId&&!mail.staffResponse&&port.respondStaff)
    actions.append(button("Dismiss advice",()=>void answerStaff(mail.id,"DEFER"),loading));

   if(mail.kind==="NETWORK"&&mail.canRespond&&!mail.networkResponse&&port.respondNetwork){
    actions.append(mail.contentConcern?
     button("Keep hardcore off our next TV show",
      ()=>void answerNetwork(mail.id,"COMMIT_STANDARDS"),loading):
     button("Promise to improve ratings",
      ()=>void answerNetwork(mail.id,"COMMIT_RECOVERY"),loading));
    actions.append(button("Stand by our show",()=>void answerNetwork(mail.id,"STAND_FIRM"),loading));
   }
   if(mail.kind==="LOCKER_ROOM"&&port.openPlanner)
    actions.append(button("Review next match booking",()=>port.openPlanner!(),loading));
   if(mail.targetPersonId&&port.openWrestler)
    actions.append(button("View wrestler dossier",()=>port.openWrestler!(mail.targetPersonId!),loading));
   if(mail.storyChapter&&mail.storyProgrammeId&&port.openStoryProgramme)
     actions.append(button("Open this exact storyline",
      ()=>port.openStoryProgramme!(mail.storyProgrammeId!),loading));
    else if(!mail.curveball)actions.append(button(actionNames[mail.action],()=>port.openDepartment?.(mail.action),
    loading||!port.openDepartment));
   actions.append(button(threadFromPeople?"Back to People":"Back to messages",backFromConversation));
   chat.append(actions);root.append(chat);return;
  }
  if(pane==="INBOX"){
   const inbox=el("section","ppw-backstage-inbox");
   const threadCount=view.roster.filter(w=>!!w.latestIncoming||!!w.lastMessage).length+
    (view.worldMessages?.length??0);
   const unreadCount=view.roster.filter(w=>w.isCurrent&&w.latestIncoming&&
    w.latestIncoming.read_week_index===null&&!w.latestIncoming.archived).length+
    (view.worldMessages??[]).filter(x=>!x.read).length;
   const status=el("div","ppw-pulse-inbox-status");
   status.append(el("span","",unreadCount+" unread"),
    el("span","",threadCount+(threadCount===1?" conversation":" conversations")));
   inbox.append(status);
   const primary=el("nav","ppw-backstage-filters");
   primary.setAttribute("aria-label","Backstage inbox views");
   const filterButton=(filter:typeof inboxFilter,label:string)=>{
    const b=button(label,()=>{
     inboxFilter=filter;
     if(inboxWorldMessages===null&&["WORLD","STAFF","NETWORK","SCOUT","FREE_AGENT","DISAGREEMENTS","STORIES"].includes(filter)){
      void load();return;
     }
     render();
    });
    const selected=filter==="ALL"?!["ACTIVE","ARCHIVED"].includes(inboxFilter):filter===inboxFilter;
    b.setAttribute("aria-pressed",String(selected));
    if(selected)b.classList.add("ppw-persona-selected");
    return b;
   };
   primary.append(filterButton("ALL","All messages"),filterButton("ACTIVE","Action Needed"));
   primary.append(filterButton("ARCHIVED","Archive"));
   const filterRail=el("div","ppw-v22-inbox-filter-rail");
   filterRail.append(primary);
   const secondary=document.createElement("details");
   secondary.className="ppw-backstage-secondary";
   secondary.open=inboxFiltersOpen;
   const channels=[["UNREAD","Unread"],["WORLD","World Mail"],
    ["WRESTLERS","Wrestlers"],["STAFF","Staff"],["NETWORK","Networks"],
    ["SCOUT","Scouting"],["FREE_AGENT","Free agents"],["STORIES","Storylines"],
    ["DISAGREEMENTS","Staff disagreements"],["LOCKER_ROOM","Locker room mail"],["HISTORY","History"]] as const;
   const filterSummary=el("summary","","Message filters");
   const activeChannel=channels.find(([filter])=>filter===inboxFilter);
   if(activeChannel)filterSummary.append(el("span","ppw-muted"," · "+activeChannel[1]));
   filterSummary.onclick=()=>{inboxFiltersOpen=!secondary.open;};
   secondary.append(filterSummary);
   const filters=el("div","ppw-backstage-secondary-options");
   for(const [filter,label] of channels)
    filters.append(filterButton(filter,label));
   secondary.append(filters);
   const contacts=el("div","ppw-backstage-secondary-row");
   contacts.append(secondary);
   filterRail.append(contacts);
   inbox.append(filterRail);
   if(inboxWorldMessages===null)inbox.append(button("Load company messages",()=>void load()));
   // Local filtering keeps the iPhone keyboard and focus in place.
   const searchInput=document.createElement("input");
   searchInput.type="search";searchInput.value=inboxSearch;
   searchInput.placeholder="Find a conversation";
   searchInput.setAttribute("aria-label","Search Backstage conversations");
   searchInput.className="ppw-backstage-inbox-search";
   const entries=el("div","ppw-backstage-contacts");
   entries.setAttribute("role","group");
   entries.setAttribute("aria-label","Private conversations");
   entries.onscroll=()=>{lastInboxScroll=entries.scrollTop;};
   const searchWrap=el("div","ppw-v22-inbox-search");
   searchWrap.append(el("span","ppw-v22-search-icon"),searchInput);
   const searchRow=el("div","ppw-backstage-search-row");
   searchRow.append(searchWrap);
   inbox.insertBefore(searchRow,filterRail);
   let count=0;
   for(const mail of [...(view.worldMessages??[])].filter(item=>
    inboxFilter==="ALL"||inboxFilter==="WORLD"||inboxFilter===item.kind||
     (inboxFilter==="STORIES"&&item.storyChapter===true)||
    (inboxFilter==="DISAGREEMENTS"&&
     (item.canDisagree||!!item.disagreementResponse||
      item.subject.startsWith("Our staff review")||
      item.subject.startsWith("The workload concern")||
      item.subject.startsWith("Creative found a new direction")||
      item.subject.startsWith("Medical after the staff review")||
      item.subject.startsWith("Creative after the staff review")||
      item.subject.startsWith("The staff disagreement")))||
    (inboxFilter==="UNREAD"&&!item.read)||
    (inboxFilter==="ACTIVE"&&worldNeedsReply(item)))){
    const item=button("",()=>void openWorldMail(mail.id));
    item.classList.add("ppw-backstage-contact","ppw-backstage-world-contact");
    if(!mail.read)item.classList.add("ppw-backstage-unread");
    if(worldNeedsReply(mail))item.dataset.needsDecision="true";
     if(mail.storyChapter)item.dataset.storyChapter="true";
    const avatar=el("span","ppw-backstage-avatar",
     wrestlerInitials(mail.sender));
    avatar.setAttribute("aria-hidden","true");
    const copy=el("span","ppw-backstage-contact-copy");
    const top=el("span","ppw-backstage-contact-top");
    top.append(el("strong","",mail.sender),el("small","ppw-backstage-contact-stamp",
     managementWeek(mail.createdWeekIndex)));
    copy.append(top,el("span","ppw-backstage-contact-preview",mail.subject));
    item.append(avatar,copy);
    if(worldNeedsReply(mail))item.append(el("span","ppw-messenger-awaiting","REPLY"));
    if(!mail.read)item.append(el("span","ppw-backstage-unread-dot",""));
    entries.append(item);count++;
   }
   for(const wrestler of [...view.roster].filter(w=>{
    if(["WORLD","STAFF","NETWORK","SCOUT","FREE_AGENT","DISAGREEMENTS","STORIES"].includes(inboxFilter))
     return false;
    if(inboxFilter==="LOCKER_ROOM")return w.latestIncoming?.kind==="PARTNERSHIP"&&
     !w.latestIncoming.archived;
    const latest=w.latestIncoming;
    if(inboxFilter==="ARCHIVED")return latest?.archived===true;
    if(latest?.archived)return false;
    if(inboxFilter==="UNREAD")return !!latest&&latest.read_week_index===null;
    if(inboxFilter==="ACTIVE")return latest?.status==="PENDING"||latest?.status==="PROMISED";
    if(inboxFilter==="HISTORY")return !!latest&&
     !["PENDING","PROMISED"].includes(latest.status);
    return !!latest||!!w.lastMessage;
   }).sort((a,b)=>
    Number(b.latestIncoming?.status==="PENDING")-
    Number(a.latestIncoming?.status==="PENDING")||
    (b.latestIncoming?.created_week_index??-1)-
    (a.latestIncoming?.created_week_index??-1)||
    a.name.localeCompare(b.name))){
    const active=wrestler.personId===view.personId;
    const last=wrestler.lastMessage;
    const incoming=wrestler.latestIncoming;
    const concern=wrestler.morale!==null&&wrestler.morale<35?
     " · Wants to talk":wrestler.momentum!==null&&wrestler.momentum<25?
     " · Career check-in":"";
    const preview=incoming&&incoming.status==="PENDING"&&
     Object.hasOwn(BACKSTAGE_CHOICES,incoming.kind)?
      backstageMessage(incoming.kind as keyof typeof BACKSTAGE_CHOICES,
       {careerStage:incoming.career_stage_at_request as
         "PROSPECT"|"PRIME"|"VETERAN"|"SPECIAL_ATTRACTION"|null,
        createdWeekIndex:incoming.created_week_index},
       incoming.request_id,incoming.personality_voice?{personId:wrestler.personId,name:wrestler.name}:undefined):null;
    const summary=preview??(incoming?" · "+(incoming.status==="PENDING"?"New message":
     incoming.status==="PROMISED"?"Awaiting your booking":
     incoming.status==="FULFILLED"?"Promise kept":
     incoming.status==="NOTED"?"Locker-room good news":
     incoming.status==="BROKEN"?"Promise broken":"Conversation history")+
     " · "+incoming.kind.replaceAll("_"," ").toLowerCase():
     last?" · "+(last.status==="ACCEPTED"?"Agreed":"Declined")+
     ": "+last.requested_gimmick_id.replaceAll("_"," ").toLowerCase():concern);
    const unread=wrestler.isCurrent&&incoming?.read_week_index===null;
    const stamp=incoming?" · "+managementWeek(incoming.last_activity_week_index??incoming.created_week_index):"";
     const item=button("",()=>{
      lastInboxScroll=entries.scrollTop;
      restTopicActive=false;scrollToLatest=true;
      pane="THREAD";if(active&&unread)void load(wrestler.personId);
       else if(active)render();else void load(wrestler.personId);
    });
    item.classList.add("ppw-backstage-contact");
    if(unread)item.classList.add("ppw-backstage-unread");
    const avatar=el("span","ppw-backstage-avatar",
     wrestlerInitials(wrestler.name));
    avatar.setAttribute("aria-hidden","true");
    avatar.style.setProperty("--messenger-hue",String([...wrestler.personId].reduce(
     (n,ch)=>(n*31+ch.charCodeAt(0))%360,0)));
    const copy=el("span","ppw-backstage-contact-copy");
    const top=el("span","ppw-backstage-contact-top");
    top.append(el("strong","",wrestler.name),
     el("small","ppw-backstage-contact-stamp",stamp.replace(/^ · /,"")));
    copy.append(top,
     el("span","ppw-backstage-contact-preview",
      summary.replace(/^ · /,"")||(wrestler.isCurrent?"Open conversation":"Former talent")));
    item.append(avatar,copy);
    if(incoming?.status==="PENDING"){
     item.dataset.needsDecision="true";
     item.append(el("span","ppw-messenger-awaiting","REPLY"));
    }
    if(unread)item.append(el("span","ppw-backstage-unread-dot",""));
    entries.append(item);
    count++;
   }
   const prioritised=Array.from(entries.children).sort((a,b)=>
    Number(b.hasAttribute("data-needs-decision"))-Number(a.hasAttribute("data-needs-decision"))||
    Number(b.classList.contains("ppw-backstage-unread"))-Number(a.classList.contains("ppw-backstage-unread")));
   entries.append(...prioritised);
   const empty=el("p","ppw-muted",count?
    "No matching conversations.":"No messages yet. Find wrestlers and staff in People.");
   const inboxTop=backToTop(head.querySelector<HTMLElement>("h1")??head);
   const updateSearch=()=>{
    const phrase=inboxSearch.trim().toLowerCase();
    let visible=0;
    for(const child of Array.from(entries.children)){
     const contact=child as HTMLButtonElement;
     const match=!phrase||contact.textContent?.toLowerCase().includes(phrase)===true;
     contact.hidden=!match;
     if(match)visible++;
    }
    empty.hidden=visible>0;
    inboxTop.hidden=visible<5;
   };
   searchInput.oninput=()=>{inboxSearch=searchInput.value;updateSearch();};
   updateSearch();
   inbox.append(entries,empty,inboxTop);
   root.append(inbox);return;
  }
  if(!view.personId){
   root.append(el("p","ppw-muted","Select a wrestler from Messages to open their conversation."));
   root.append(button("← Messages",()=>{pane="INBOX";render();}));return;
  }
  if(pane==="PROFILE"&&!view.persona){
   root.append(el("p","ppw-muted","No character notes are available yet. The conversation remains accessible."));
   if(port.openWrestler)root.append(button("Open wrestler dossier ↗",
    ()=>port.openWrestler?.(view!.personId!)));
   return;
  }
  const choice=el("label","ppw-field");
  choice.append(el("span","","Select a roster wrestler"));
  const select=document.createElement("select");
  select.disabled=loading;select.setAttribute("aria-label","Select wrestler profile");
  for(const p of view.roster){
   const o=document.createElement("option");o.value=p.personId;o.textContent=p.name;
   select.append(o);
  }
  select.value=view.personId;select.onchange=()=>void load(select.value);
  choice.append(select);
  if(pane==="PROFILE"){
   root.append(choice);
   if(port.openWrestler)root.append(button("Full wrestler dossier ↗",
    ()=>port.openWrestler?.(view!.personId!)));
   if(view.personId)root.append(button("Open conversation →",()=>{
    pane="THREAD";
    const selected=view?.roster.find(x=>x.personId===view?.personId);
    if(selected?.isCurrent&&selected.latestIncoming?.read_week_index===null)
     void load(view!.personId!);
    else render();
   }));
  }
  const persona=view.persona;
  if(pane==="PROFILE"&&view.backstageProfile){
   const profile=el("section","ppw-persona-active");
   profile.append(el("h2","","Backstage profile"),
    el("p","",view.backstageProfile.traits.join(" · ")));
   if(view.backstageProfile.ambition)profile.append(
    el("h3","",view.backstageProfile.ambition.label),
    el("p","ppw-muted",view.backstageProfile.ambition.detail));
   if(view.backstageProfile.circle.length){
    const circle=el("section","ppw-persona-moves");
    circle.append(el("h3","","Locker-room circle"));
    for(const colleague of view.backstageProfile.circle){
     const evidence=[colleague.teamWeeks>0?colleague.teamWeeks+" as teammates":"",
      colleague.opponentWeeks>0?colleague.opponentWeeks+" as opponents":""].filter(Boolean);
     circle.append(el("p","",colleague.name+" · Certified good weeks · "+evidence.join(" · ")));
    }
    profile.append(circle);
   }
   root.append(profile);
  }
  if(persona){
  const live=el("section","ppw-persona-active");
  live.append(el("span","ppw-eyebrow",view.gimmickLab?"GIMMICK LAB":"CURRENT CHARACTER"),
   el("h2","",persona.personaName),
   el("strong","ppw-persona-gimmick",persona.gimmickId.replaceAll("_"," ")),
   el("p","ppw-muted",persona.primaryStyle?
    "Style · "+persona.primaryStyle.replaceAll("_"," ")+
     (persona.secondaryStyle?" / "+persona.secondaryStyle.replaceAll("_"," "):""):
    "Wrestling style not documented yet"));
  if(view.gimmickLab){
   const lab=view.gimmickLab;
   const freshness={NEW_DIRECTION:"New direction",EVERGREEN:"Evergreen",
    COOLING:"Cooling",ESTABLISHED:"Established"}[lab.freshness];
   const status=el("div","ppw-gimmick-status");
   status.dataset.freshness=lab.freshness;
   status.append(el("strong","",freshness));
   if(lab.reception!==null){
    status.append(el("span","ppw-gimmick-reception-label","Reception "+lab.reception.toFixed(1)+"/100"));
    const meter=document.createElement("meter");meter.min=0;meter.max=100;
    meter.value=Math.max(0,Math.min(100,lab.reception));meter.low=50;meter.high=70;meter.optimum=100;
    meter.setAttribute("aria-label","Character reception");status.append(meter);
   }
   live.append(status);
   if(lab.freshness==="COOLING")live.append(el("p","ppw-muted","Recent character appearances are losing the crowd. The wrestler may ask to discuss a new direction."));
   if(lab.averageCrowd!==null)live.append(el("p","ppw-muted",
    "Recent crowd response "+lab.averageCrowd.toFixed(1)+" · "+lab.presentedWeeks+
    (lab.presentedWeeks===1?" week":" weeks")+" on screen"));
   if(lab.lastLaunch)live.append(el("p","",
    (lab.lastLaunch.kind==="TURN"?"Turn":"Repackage")+" · "+
    ({CONNECTED:"Connected",MIXED:"Mixed response",COOL:"Cool response"}[lab.lastLaunch.outcome])+
    " · "+managementWeek(lab.lastLaunch.weekIndex)));
   else if(lab.freshness==="NEW_DIRECTION"&&view.canEdit)live.append(el("p","ppw-muted",
    "Introduce the agreed character with a Video Package and choose Reinvent their identity. The certified crowd response decides how the launch lands."));
  }
  for(const [title,moves] of [["Signature moves",persona.signatureMoves],
   ["Finishers",persona.finishingMoves]] as const){
   const section=el("div","ppw-persona-moves");
   section.append(el("h3","",title));
   if(!moves.length)section.append(el("p","ppw-muted","Not documented"));
   else for(const move of moves){
    const row=el("p","",move.name+" · "+move.category.toLowerCase());
    if(move.source==="PPW_AUTHORED")row.append(
     el("small","ppw-muted"," · Custom move"));
    section.append(row);
   }
   live.append(section);
  }
  if(pane==="PROFILE")root.append(live);
  }
  if(pane==="PROFILE"&&view.documentedAlternates.length){
   const alt=el("section","ppw-persona-alternates");
   alt.append(el("h2","","Past ring identities"),
    el("p","ppw-muted","Past characters and alternate names."));
   for(const p of view.documentedAlternates)
    alt.append(el("p","",p.personaName+" · "+p.gimmickId.replaceAll("_"," ")));
   root.append(alt);
  }
  if(pane==="PROFILE"&&view.history.length){
   const history=el("section","ppw-persona-history");
   history.append(el("h2","","Character history"));
   for(const row of view.history){
    const a=row.persona;
    history.append(el("p","",a.personaName+" · "+
     a.gimmickId.replaceAll("_"," ")+" · "+ "Y"+
     (Math.floor(row.startedWeekIndex/52)+1)+" W"+(row.startedWeekIndex%52+1)+
     " – Y"+(Math.floor(row.endedWeekIndex/52)+1)+
     " W"+(row.endedWeekIndex%52+1)));
   }
   root.append(history);
  }
  if(pane==="PROFILE"){
  const now=(view.worldYear-1)*52+view.worldWeek-1;
  const cooldown=view.nextPitchWeek>now;
  if(cooldown)root.append(el("p","ppw-muted",
   "Reconsideration available in "+(view.nextPitchWeek-now)+" weeks."));
  if(view.canEdit&&!cooldown&&persona){
   // Pitching a character is deliberate, not a 24-card wall in People.
   // An accessible collapsed disclosure preserves the current gimmick
   // while letting managers opt into deeper archetype selection.
   const drawer=el("details","ppw-gimmick-drawer") as HTMLDetailsElement;
   drawer.open=gimmickExpanded;
   drawer.addEventListener("toggle",()=>{gimmickExpanded=drawer.open;});
   drawer.append(el("summary","","Pitch a new character"),
    el("p","ppw-gimmick-intro",
     "Choose a creative archetype. The wrestler can accept or reject it."));
   const filter=document.createElement("input");
   filter.type="search";filter.placeholder="Search gimmicks or families";
   filter.value=search;filter.setAttribute("aria-label","Search gimmick archetypes");
   const options=el("div","ppw-persona-options");
   const availableArchetypes=view.archetypes;
   const refreshOptions=()=>{
    options.replaceChildren();
    // Surface the catalogue's variety on first opening; the initial
    // classic Hero/Villain entries must not hide the deeper wrestling ideas.
    const eligible=availableArchetypes.filter(x=>x.id!==persona.gimmickId&&(
     !search||[x.label,x.familyLabel,x.description].some(y=>
      y.toLowerCase().includes(search.trim().toLowerCase()))));
    const familyFirst=eligible.filter(x=>x.familyLabel!=="Classic Wrestling");
    const perFamily=new Set<string>();
    const featured=familyFirst.filter(x=>{
     if(perFamily.has(x.familyLabel))return false;
     perFamily.add(x.familyLabel);return true;
    });
    const ordered=[...featured,...familyFirst.filter(x=>!featured.includes(x)),
     ...eligible.filter(x=>x.familyLabel==="Classic Wrestling")];
    const matches=(search?eligible:ordered).slice(0,showAllGimmicks||search?24:6);
    for(const p of matches){
     const item=button("",()=>{chosen=p.id;gimmickExpanded=true;render();},loading);
     item.classList.add("ppw-gimmick-choice");
     item.append(el("strong","",p.label),el("small","",p.familyLabel),
      el("span","",p.description));
     if(chosen===p.id)item.classList.add("ppw-persona-selected");
     item.setAttribute("aria-pressed",String(chosen===p.id));
     item.title=p.description;options.append(item);
    }
    if(!matches.length)options.append(el("p","ppw-muted","No matching gimmicks."));
   };
   // Keep the actual input node mounted while searching. Replacing the page
   // on every keystroke dismisses the keyboard in iPhone standalone PWAs.
   filter.oninput=()=>{search=filter.value;refreshOptions();};
   drawer.append(filter);
   const pitch=el("div","ppw-gimmick-pitch-controls");
   pitch.append(el("span","ppw-gimmick-pick-name",
    chosen?"Pitch: "+(availableArchetypes.find(x=>x.id===chosen)?.label??"Selected"):
     "Choose a character below"));
   const send=button(loading?"Asking wrestler…":"Suggest gimmick →",()=>{
    void request();},loading||!chosen);
   send.classList.add("ppw-gimmick-submit");pitch.append(send);
   drawer.append(pitch,options);
   const more=button("Browse more gimmicks",()=>{
    showAllGimmicks=!showAllGimmicks;
    more.textContent=showAllGimmicks?"Show fewer gimmicks":"Browse more gimmicks";
    refreshOptions();
   });
   more.classList.add("ppw-gimmick-more");
   if(availableArchetypes.length>7)drawer.append(more);
   refreshOptions();root.append(drawer);
  }
  }
  if(pane==="PROFILE")return;
  const contact=view.roster.find(x=>x.personId===view!.personId)?.latestIncoming;
  let archiveButton:HTMLButtonElement|null=null;
  if(contact&&view.roster.find(x=>x.personId===view!.personId)?.isCurrent){
   archiveButton=button(contact.archived?"Restore conversation":"Archive conversation",
    ()=>void archive(view!.personId!,!contact.archived),loading);
   archiveButton.classList.add("ppw-backstage-archive");
  }
  if(view.roster.find(x=>x.personId===view!.personId)?.isCurrent===false)
   root.append(el("p","ppw-muted",
    "Former talent · retained private conversation. No active contract or booking decisions."));
  const previousScroll=preservedThreadPerson===view.personId?
   preservedThreadScroll:null;
  const chat=el("section","ppw-persona-chat");
  chat.dataset.personId=view.personId;
  chat.setAttribute("aria-label","Conversation with "+view.personName);
  const chatHead=el("header","ppw-backstage-phone-header");
  chatHead.classList.add("ppw-room-thread");
  const returnToInbox=button(fromRoom?"‹ Room":threadFromPeople?"← People":"← Chats",backFromConversation);
  returnToInbox.classList.add("ppw-backstage-phone-back");
  returnToInbox.setAttribute("aria-label",fromRoom?"Back to Locker Room":threadFromPeople?"Back to People":"Back to messages");
  const monogram=el("span","ppw-backstage-phone-avatar",
   wrestlerInitials(view.personName));
  monogram.setAttribute("aria-hidden","true");
  monogram.style.setProperty("--messenger-hue",String([...view.personId].reduce(
   (n,ch)=>(n*31+ch.charCodeAt(0))%360,0)));
  const identity=el("span","ppw-backstage-phone-identity");
  identity.append(el("strong","",view.personName),el("small","","Private conversation"));
  const details=button("Dossier",()=>{
   if(port.openWrestler)port.openWrestler(view!.personId!);
   else{pane="PROFILE";render();}
  });
  details.classList.add("ppw-backstage-phone-details");
  details.setAttribute("aria-label","View "+view.personName+" wrestler dossier");
  chatHead.append(returnToInbox,monogram,identity,details);
  chat.append(chatHead);
  const currentContact=view.roster.find(x=>x.personId===view!.personId);
  const motivation=livingWrestlerMotivation({
   onRoster:currentContact?.isCurrent!==false&&!!currentContact,
   status:currentContact?.status??null,
   careerStage:currentContact?.careerStage??null,
   momentum:currentContact?.momentum,morale:currentContact?.morale,
   fatigue:currentContact?.fatigue,
   currentWeekIndex:(view.worldYear-1)*52+view.worldWeek-1,
   memories:(view.memories??[]).map(m=>({kind:m.kind,weekIndex:m.weekIndex})),
   requests:view.conversations.map(c=>{
    const related=view!.roster.find(x=>x.personId===c.relatedPersonId&&x.isCurrent);
    return {kind:c.kind,status:c.status,
     createdWeekIndex:c.createdWeekIndex,decision:c.decision,
     respondedWeekIndex:c.respondedWeekIndex,
     followThroughWeekIndex:c.followThroughWeekIndex,
     dueWeekIndex:c.dueWeekIndex,relevantTitle:c.relevantTitle,
     relatedName:related?.name??null,
     verifiedShows:c.kind==="TAG_TEAM_PITCH"||
      c.kind==="MENTORSHIP_PITCH"?c.verifiedTagShows:
      c.kind==="RIVALRY_PITCH"?c.verifiedSinglesShows:
       c.workingVerifiedShows};
   })
  });
  if(motivation){
   const drive=el("aside","ppw-backstage-current-drive");
   drive.setAttribute("aria-label","Current wrestler motivation");
   drive.dataset.motivation=motivation.kind;
   drive.append(el("small","","CURRENT DIRECTION"),
    el("strong","",motivation.title),
    el("span","",motivation.reason));
   chat.append(drive);
  }
  if(view.episodes?.length){
   const history=el("details","ppw-backstage-phone-info ppw-backstage-memories");
   history.append(el("summary","","Results & conversations"));
   for(const episode of view.episodes)history.append(el("p","",careerLine(episode)));
   chat.append(history);
  }
  const wrestlerMemories=view.memories??[];
  if(wrestlerMemories.length){
   const remembered=el("details","ppw-backstage-phone-info ppw-backstage-memories");
   remembered.append(el("summary","","What they remember"));
   const descriptions:Record<string,string>={
    PROMISE_MADE:"You gave your word about a booking",
    PROMISE_KEPT:"You followed through on a booking promise",
    PROMISE_BROKEN:"A promised booking never happened",
    PROMISE_EXCUSED:"A promised booking became impossible",
    REQUEST_DECLINED:"Their request was turned down",
    REQUEST_HEARD:"You had a conversation about their concern",
    CONTRACT_FOLLOW_THROUGH:"Real contract talks followed your conversation",
    CREATIVE_FOLLOW_THROUGH:"A creative idea led to an actual show decision",
    MEDICAL_ABSENCE:"They were injured in an actual match",
    TITLE_WON:"They won a championship match",
    TITLE_CHALLENGE:"They had a championship opportunity",
    TITLE_DEFENDED:"They successfully defended a championship",
    CHARACTER_APPROVED:"A character change was approved",
    CHARACTER_DECLINED:"A proposed character change was rejected"
   };
   for(const m of wrestlerMemories){
    const rivalry=(m.kind==="RIVALRY_MATCH"||m.kind==="RIVALRY_ANGLE")&&
     m.relatedName&&m.ownSide?
     describeWrestlerRivalryMemory({kind:m.kind,relatedName:m.relatedName,
      ownSide:m.ownSide,winnerSide:m.winnerSide,weekIndex:m.weekIndex}):null;
    remembered.append(el("p","ppw-backstage-memory",
     (rivalry??descriptions[m.kind]??"A remembered career event")+
     " · Y"+(Math.floor(m.weekIndex/52)+1)+" W"+(m.weekIndex%52+1)));
   }
   chat.append(remembered);
  }
  const info=el("details","ppw-backstage-phone-info");
  info.append(el("summary","","Conversation options"),
   el("p","",
    "Private conversations and promises stay here. Character changes belong in their character profile."));
  if(archiveButton)info.append(archiveButton);
  if(persona&&view.roster.find(x=>x.personId===view?.personId)?.isCurrent!==false)
   info.append(button("Character & gimmick →",()=>{pane="PROFILE";render();}));
  chat.append(info);
  const selectedPersonId=view.personId;
  const wrestler=view.roster.find(p=>p.personId===selectedPersonId);
  // Only durable incoming correspondence appears as a wrestler bubble.
  // Store conversations as immutable World facts; UI renders only the last
  // 30 selected messages and never generates messages on opening a thread.
  if(!view.conversations.length&&!view.history?.length&&!view.recentRequests?.length)
   chat.append(el("p","ppw-muted ppw-people-thread-empty","No messages from "+view.personName+" yet."));
  let focusedMessage:HTMLElement|undefined;
  for(const [index,item] of view.conversations.entries()){
   const requestPersona=view.history?.find(version=>version.startedWeekIndex<=item.createdWeekIndex&&
    item.createdWeekIndex<version.endedWeekIndex)?.persona;
   const initialPersona=view.history?.some(version=>version.startedWeekIndex>item.createdWeekIndex);
   const speaker=item.personality&&selectedPersonId?{personId:selectedPersonId,name:view.personName!,
    character:requestPersona?.gimmickId??(initialPersona?null:view.persona?.gimmickId)}:undefined;
   const priorConversation=view.conversations.slice(Math.max(0,index-4),index).reverse().find(prior=>
    prior.respondedWeekIndex!==null&&prior.respondedWeekIndex<item.createdWeekIndex&&
    (prior.decision==="TALK"||prior.settledWeekIndex!==null&&prior.settledWeekIndex<item.createdWeekIndex));
   const stamp=managementWeek(item.createdWeekIndex);
   const managerInitiatedRest=item.kind==="REST_REQUEST"&&
    (item.assessmentReason==="MANAGER_INITIATED_REST"||item.assessmentReason==="MANAGER_INITIATED_REST_DECLINED");
   chat.append(el("small","ppw-backstage-date",stamp));
   if(!managerInitiatedRest){
    chat.append(el("div","ppw-persona-bubble ppw-persona-in",backstageMessage(item.kind,{observedMatchShows:item.observedMatchShows,
     averageCrowd:item.averageCrowd,
     partnerName:view.roster.find(x=>x.personId===item.relatedPersonId)?.name,
     verifiedSinglesShows:item.verifiedSinglesShows,
     professionalTrust:item.professionalTrust,
     verifiedTagShows:item.verifiedTagShows,
     averageExecution:item.averageExecution,
     workingVerifiedShows:item.workingVerifiedShows,
     workingTrustDelta:item.workingTrustDelta,
     observedAbsentWeeks:item.observedAbsentWeeks,
     observedLosses:item.observedLosses,
     relevantTitle:item.relevantTitle,
     managementContext:item.managementContext,
     careerStage:item.careerStageAtRequest as
      "PROSPECT"|"PRIME"|"VETERAN"|"SPECIAL_ATTRACTION"|null,
     createdWeekIndex:item.createdWeekIndex,personality:item.personality,
     ...(item.personalityBank?{personalityBank:true}:{}),priorConversation},item.conversationId,speaker,item.editorialMessage)));
    if(item.conversationId===conversationToFocus){
     focusedMessage=chat.lastElementChild as HTMLElement;
     focusedMessage.tabIndex=-1;
    }
   }
   if(item.followThroughWeekIndex!==null)
    chat.append(el("small","ppw-backstage-promise",
     (item.followThroughKind==="RIVALRY_PROGRAMME_STARTED"?
       "Rivalry programme started":
       item.followThroughKind==="MEDIATION_MATCH_COMPLETED"?
       "Partnership back on track":
       item.followThroughKind==="MENTORSHIP_MATCH_COMPLETED"?
       "Mentoring match completed":
       item.followThroughKind==="CONTRACT_NEGOTIATION_STARTED"?
       "Actual contract negotiation opened":"Promise delivered")+" · Y"+(Math.floor(item.followThroughWeekIndex/52)+1)+
     " W"+(item.followThroughWeekIndex%52+1)));
   if(item.kind==="ROLE_USAGE"&&item.promisedRole)
    chat.append(el("small","ppw-backstage-promise",
     (item.promisedRole==="MAIN_EVENT"?"Main event":"Upper card")+
     " · "+item.observedMatchShows+" matches together; "+
     item.observedFeaturedShows+" featured"));
   if(item.decision){
    const managerLine=item.assessmentReason==="MANAGER_INITIATED_REST_DECLINED"?
     "Let’s discuss a short break from our cards to manage your workload.":
     backstageManagerReply(item.decision,item.kind,item.dueWeekIndex);
    chat.append(el("div","ppw-persona-bubble ppw-persona-out",managerLine));
    if(managerInitiatedRest&&item.conversationId===conversationToFocus){
     focusedMessage=chat.lastElementChild as HTMLElement;
     focusedMessage.tabIndex=-1;
    }
    if(item.respondedWeekIndex!==null)
     chat.append(el("small","ppw-backstage-sent-stamp","Sent · Y"+
      (Math.floor(item.respondedWeekIndex/52)+1)+" W"+
      (item.respondedWeekIndex%52+1)));
    const settled=["FULFILLED","BROKEN","EXCUSED"].includes(item.status)&&
     item.dueWeekIndex!==null;
    if(item.awaitingWeeklyReply){
     chat.append(el("small","ppw-backstage-sent-stamp","Reply due after World Lock"));
    }else{
    if(!settled&&item.editorialReply&&
     item.editorialReplyWeekIndex!=null&&item.respondedWeekIndex!=null&&
     item.editorialReplyWeekIndex>item.respondedWeekIndex)
     chat.append(el("small","ppw-backstage-sent-stamp",
      "Reply · "+managementWeek(item.editorialReplyWeekIndex)));
    const agreedRest=item.decision==="AGREE_REST";
    const initialReply=item.assessmentReason==="MANAGER_INITIATED_REST_DECLINED"?
     "I’m fresh and ready to work right now. Keep me in the mix for the cards instead.":
     agreedRest?
      (settled?"Good. Let’s check in once I’ve had a chance to recover.":
       backstageReply(item.decision,item.status,item.kind,speaker,item.editorialTone,item.editorialReply)):
     settled?"I'll look for it on the card by "+managementWeek(item.dueWeekIndex!)+".":
     item.status==="PROMISED"?
      (item.editorialReply??("I'll look for it on the card by "+managementWeek(item.dueWeekIndex!)+".")):
      backstageReply(item.decision,item.status,item.kind,speaker,item.editorialTone,item.editorialReply);
    chat.append(el("div","ppw-persona-bubble ppw-persona-in",initialReply));
    if(settled){
     if(item.settledWeekIndex!=null)chat.append(el("small","ppw-backstage-sent-stamp",
      "Follow-up · "+managementWeek(item.settledWeekIndex)));
     chat.append(el("div","ppw-persona-bubble ppw-persona-in",
      backstageReply(item.decision,item.status,item.kind,speaker,item.editorialTone,item.editorialReply)));
    }
    }
    if(item.kind==="PARTNERSHIP"&&item.decision==="MEDIATE"&&
     item.followThroughWeekIndex===null)
     chat.append(el("small","ppw-backstage-promise",
      "Words will only go so far. Book a strong tag-team performance together to help repair the damage."));
    if(item.kind==="MENTORSHIP_PITCH"&&
     item.decision==="EXPLORE_MENTORSHIP"&&
     item.followThroughWeekIndex===null&&port.openPlanner){
     // Navigate to real planner; booking and results remain player-authored.
     chat.append(button("Plan their next match →",
      ()=>port.openPlanner?.(),loading));
    }
    if(item.kind==="RIVALRY_PITCH"&&item.decision==="EXPLORE_RIVALRY"&&
     item.followThroughWeekIndex===null&&onOpenProgrammes&&view.personId){
     const opponent=view.roster.find(p=>
      p.personId===item.relatedPersonId&&p.isCurrent);
     if(opponent){
      chat.append(button("Build rivalry with "+opponent.name+" →",
       ()=>onOpenProgrammes(view!.personId!,opponent.personId),loading));
     }else{
      chat.append(el("small","ppw-backstage-promise",
       "The proposed opponent is no longer on your active roster."));
     }
    }
    const chapter=describeBookingCommitment(item,
     (view.worldYear-1)*52+view.worldWeek-1);
    if(chapter){
     const report=el("div","ppw-backstage-chapter");
     report.dataset.commitmentStage=chapter.stage;
     report.append(el("strong","",chapter.headline),
      el("span","",chapter.detail));
     if(chapter.canReviewBooking&&view.canEdit){
      const focus=item.bookingFocus;
      if(focus&&port.openPromisedBooking)report.append(button(
       focus.showId?"Open promised booking":"Book this promise",()=>port.openPromisedBooking?.(focus),loading));
      else if(port.openPlanner)report.append(button("Review booking →",()=>port.openPlanner?.(),loading));
     }
     chat.append(report);
    }
    // A title ambition is a recorded request, not a title-shot guarantee.
    if(item.kind==="TITLE_AMBITION"&&item.decision==="TALK"){
     const path=el("div","ppw-backstage-chapter");
     path.append(el("strong","","Championship goal heard"),
      el("span","","No title opportunity has been booked by this conversation."));
     if(view.canEdit&&port.openPlanner)
      path.append(button("Plan their next opportunity →",
       ()=>port.openPlanner?.(),loading));
     chat.append(path);
    }
   }else if(item.status==="NOTED"){
    chat.append(el("small","ppw-muted",
     "Locker-room update · no reply needed"));
   }else if(item.status==="EXCUSED"){
    chat.append(el("div","ppw-persona-bubble ppw-persona-in",
     item.assessmentReason==="REPLY_WINDOW_ELAPSED"?"The window to reply to this request has passed.":
      "This conversation has closed because the wrestler is no longer available under this contract."));
   }else if(view.canEdit&&wrestler?.isCurrent!==false&&
    (wrestler?.status!=="INJURED"||item.kind==="MEDICAL_SUPPORT")){
    const actions=el("div","ppw-backstage-replies ppw-backstage-composer");
    actions.append(el("span","ppw-backstage-composer-caption","YOUR REPLY · TAP A MESSAGE TO SEND"));
    for(const decision of BACKSTAGE_CHOICES[item.kind]){
     const promise=decision==="PROMISE_APPEARANCE"||decision==="PROMISE_SEGMENT"||
      decision==="PROMISE_FEATURED"||decision==="PROMISE_TITLE_MATCH";
     const pairing=decision==="PROMISE_SEGMENT"&&Boolean(item.managementContext?.managerId);
     if(decision==="PROMISE_TITLE_MATCH"&&!item.titlePromiseAvailable)continue;
     if(promise&&item.promiseAvailableThrough===null)continue;
     if(pairing&&!item.partnerAvailable)continue;
     if((decision==="EXPLORE_MENTORSHIP"||decision==="EXPLORE_TEAM"||
      decision==="EXPLORE_RIVALRY")&&item.partnerAvailable===false)continue;
     const now=(view.worldYear-1)*52+view.worldWeek-1;
     const deadline=promise&&item.promiseAvailableThrough!=null?
      Math.min(item.promiseAvailableThrough,now+(decision==="PROMISE_FEATURED"||decision==="PROMISE_TITLE_MATCH"?4:2)):null;
     const dialogue=pairing?"I'll book you together in a character segment within two weeks.":
      backstageManagerReply(decision,item.kind,deadline);
     const reply=button("",()=>void decide(item.conversationId,decision),loading);
     reply.classList.add("ppw-backstage-reply-choice");
     reply.append(el("small","ppw-backstage-reply-intent",pairing?"Promise a segment together":BACKSTAGE_LABELS[decision]),
      el("span","ppw-backstage-reply-statement",dialogue));
     reply.setAttribute("aria-label",dialogue);
     actions.append(reply);
    }
    chat.append(actions);
   }else{
    chat.append(el("p","ppw-muted",wrestler?.isCurrent===false?
     "Read-only conversation: this wrestler is no longer under contract.":
     wrestler?.status==="INJURED"&&item.kind!=="MEDICAL_SUPPORT"?
      "Replies to this request resume when the wrestler is available.":
      "Reply when the next booking window opens."));
   }
   if(wrestler?.isCurrent!==false&&item.managementContext&&
    (["PENDING","ANSWERED","PROMISED","FULFILLED"].includes(item.status))){
    const related=el("div","ppw-backstage-replies");
    const programmeId=item.activeProgrammeId===undefined?item.managementContext.programmeId:item.activeProgrammeId;
    if(programmeId&&port.openStoryProgramme)related.append(button("Review programme",
     ()=>port.openStoryProgramme?.(programmeId),loading));
    if(port.openDepartment){
     if(item.kind==="CONTRACT"&&view.personId&&port.openContract)related.append(button("Review contract",
      ()=>port.openContract?.(view!.personId!),loading));
     related.append(button("Staff advice",()=>port.openDepartment?.("STAFF"),loading));
    }
    if(related.childElementCount)chat.append(related);
   }
  }
  for(const p of [...view.recentRequests].reverse()){
   const out=el("div","ppw-persona-bubble ppw-persona-out",
    "How about a "+p.requested_gimmick_id.replaceAll("_"," ")+
    " character?");
   const response=el("div","ppw-persona-bubble ppw-persona-in",
    p.status==="ACCEPTED"?"Yes — I'll make it mine.":
    p.reason==="ICONIC_PERSONA_PROTECTED"?
     "This character is my legacy. I'm not walking away from it.":
    p.reason==="CREATIVE_APPROVAL_WITHHELD"?
     "My creative approval matters. I won't agree to that change.":
     "I'd rather keep the character that I've built.");
   chat.append(out,response);
  }
  const currentWeekIndex=(view.worldYear-1)*52+view.worldWeek-1;
  const activeRest=view.conversations.find(c=>
   c.decision==="AGREE_REST"&&c.status==="PROMISED"&&c.dueWeekIndex!==null&&c.dueWeekIndex>=currentWeekIndex);
  const pendingRestRequest=view.conversations.find(c=>c.kind==="REST_REQUEST"&&c.status==="PENDING");
  const recentRestDiscussion=view.conversations.some(c=>
   c.kind==="REST_REQUEST"&&c.createdWeekIndex>=currentWeekIndex-3);
  let restComposer:HTMLElement|undefined;
  if(wrestler?.isCurrent!==false&&wrestler?.status==="ACTIVE"&&port.proposeRest){
   if(activeRest){
    const activeNote=el("div","ppw-backstage-chapter");
    activeNote.dataset.commitmentStage="PLANNED";
    activeNote.append(el("strong","","Agreed rest in place"),
     el("span","","Off your cards through "+managementWeek(activeRest.dueWeekIndex!)+". Head Booker will skip them and omission penalties are suspended."));
    chat.append(activeNote);
   }else if(!pendingRestRequest&&!recentRestDiscussion&&view.canEdit){
    const composer=el("section","ppw-backstage-composer ppw-backstage-rest-composer");
    composer.setAttribute("aria-label","Discuss rest");
    composer.append(el("span","ppw-backstage-composer-caption","DISCUSS REST · WORKLOAD & RECOVERY"));
    const fatigueText=wrestler.fatigue!=null?"Current fatigue "+Math.round(wrestler.fatigue)+"/100. ":"";
    composer.append(el("p","ppw-backstage-rest-meta",
     fatigueText+"Agreeing a short rest keeps them off your cards through the agreed week, protects morale/omission standing and lets them recover naturally. Fresh wrestlers may decline."));
    const restActions=el("div","ppw-backstage-rest-actions");
    const oneWeek=button("Agree 1-week rest",()=>void proposeRest(1),loading);
    const twoWeeks=button("Agree 2-week rest",()=>void proposeRest(2),loading);
    restActions.append(oneWeek,twoWeeks);
    composer.append(restActions);
    chat.append(composer);
    restComposer=composer;
   }
  }
  if(answer){const reply=el("div","ppw-persona-bubble ppw-persona-in",answer);
   reply.setAttribute("role","status");chat.append(reply);}
  if(chat.querySelectorAll(".ppw-persona-bubble, .ppw-backstage-chapter").length>=4)
   chat.append(backToTop(chatHead,chat));
  root.append(chat);
  requestAnimationFrame(()=>{
   if(!root.contains(chat))return;
   if(conversationToFocus){
    conversationToFocus=undefined;
    if(focusedMessage){
     focusedMessage.focus({preventScroll:true});
     focusedMessage.scrollIntoView({block:"center"});
     scrollToLatest=false;
     return;
    }
   }
   const isSameThread=preservedThreadPerson===view?.personId;
   const shouldScrollLatest=scrollToLatest||!isSameThread;
   const latestTarget=restTopicActive&&restComposer?restComposer:
    chat.querySelector<HTMLElement>(".ppw-backstage-composer:last-of-type")??
    chat.querySelector<HTMLElement>(".ppw-persona-bubble:last-of-type")??
    (chat.lastElementChild as HTMLElement|null);
   // iPhone: the document owns the only vertical scroll. The old nested flex
   // scroller could trap touch gestures before later messages were reachable.
   // Keep the independent pane for larger screens.
   if(getComputedStyle(chat).overflowY==="visible"){
    if(shouldScrollLatest){
     latestTarget?.scrollIntoView({block:"end"});
     if(restTopicActive&&restComposer)restComposer.querySelector<HTMLButtonElement>("button")?.focus({preventScroll:true});
    }else if(previousScroll!==null)window.scrollTo(0,previousDocumentScroll);
   }else{
    chat.scrollTop=shouldScrollLatest?chat.scrollHeight:previousScroll??chat.scrollHeight;
    if(shouldScrollLatest&&restTopicActive&&restComposer)
     restComposer.querySelector<HTMLButtonElement>("button")?.focus({preventScroll:true});
   }
   scrollToLatest=false;
  });
 }
 void load(initialPersonId);
 return {refresh:()=>load(personId)};
}
