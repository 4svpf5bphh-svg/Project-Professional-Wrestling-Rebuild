import {pressCategories,pressDate,type PressCategory,type PressOption} from "../domain/promoter-media-plays.js";
import type {GuidanceTopic} from "../domain/right-hand-guidance.js";
import {mountSharedSupershow,type SharedSupershowPort} from "./shared-supershow.js";
import type {readStrategicMedia} from "../db/strategic-media.js";
import type {readTalentSharing} from "../db/talent-sharing.js";
import {createChoiceDialog} from "./choice-dialog.js";
import {isTelevisionGambit,televisionGambits,televisionGambitCost} from "../domain/television-gambits.js";
import {arenaPulseIcon} from "./arena-pulse-icons.js";
import {openPromoterDossier,type PromoterDossierBroadcast} from "./promoter-dossier.js";
import {resolvePublicPromoterDossier,type PublicPromoterDossierInput} from "../domain/universe-content-mapping.js";
import type {PromoterStatement} from "../domain/promoter-dialogue.js";
import "./promoter-relations.css";

export interface PromoterRelationsDirectory{
 promotions:readonly PublicPromoterDossierInput[];
 broadcasts:readonly PromoterDossierBroadcast[];
 statements?:readonly PromoterStatement[];
 openResult?:(promotionId:string,showId:string,isYours:boolean)=>void;
}

type Relations=Awaited<ReturnType<typeof readTalentSharing>>;
type TalentChoice={personId:string;name:string};
type TalentOffer=TalentChoice&{lender:string;dates:number;fee:number;invitedShowId?:string|null};
const programmes={EXCHANGE:"Talent exchange",EXCURSION:"Development excursion",INVASION:"Invited invasion"} as const;
export interface PromoterRelationsPort extends SharedSupershowPort{
 mentor?:(root:HTMLDialogElement,topic:GuidanceTopic,trigger:HTMLElement)=>void;
 load(partnerPromotionId?:string):Promise<Relations>;
 loadMedia():Promise<Awaited<ReturnType<typeof readStrategicMedia>>>;
 playMedia(action:Record<string,unknown>,revision:number,requestId:string):Promise<{status:string;revision:number}>;
 search(lender:string,search:string,partnerPromotionId?:string):Promise<TalentChoice[]>;
 change(action:Record<string,unknown>,revision:number,requestId:string,partnerPromotionId?:string):Promise<{status:string;revision:number}>;
}
const currency=(value:number)=>"$"+value.toLocaleString("en-GB");
const date=(week:number)=>"Y"+(Math.floor(week/52)+1)+" W"+(week%52+1);

function element<K extends keyof HTMLElementTagNameMap>(tag:K,text=""){
 const result=document.createElement(tag);
 result.textContent=text;
 return result;
}

export function openPromoterRelations(
 port:PromoterRelationsPort,
 trigger:HTMLElement,
 initial:"TALENT"|"SHARED"|"MEDIA"|"PROMOTERS"="TALENT",
 directory?:PromoterRelationsDirectory
){
 if(!trigger.isConnected)return;
 const panel=element("dialog");
 panel.className="ppw-choice-dialog ppw-relations";
 panel.setAttribute("aria-label","Promoter Relations");
 const header=element("header");
 const close=element("button","Close");
 close.type="button";close.onclick=()=>panel.close();
 const title=element("h2","Promoter Relations");
 title.prepend(arenaPulseIcon("briefcase"));
 header.append(title,close);
 const body=element("section");
 const feedback=element("p");feedback.setAttribute("role","status");feedback.hidden=true;
 panel.append(header,feedback,body);
 panel.onclose=()=>{panel.remove();if(trigger.isConnected)trigger.focus();};
 document.body.append(panel);
 panel.showModal();
 close.focus();
 let view:Relations|undefined;
 let talentPartner:string|undefined;
 let editing=false;
 let busy=false;
 let weeks=8;
 let programme:keyof typeof programmes="EXCHANGE";
 let terms:TalentOffer[]=[];
 let error="";
 const button=(text:string,click:()=>void)=>{
  const b=element("button",text);
  b.type="button";b.className="ppw-industry-button";b.disabled=busy;b.onclick=click;
  return b;
 };
 const field=(label:string,value:number,min:number,max:number,change:(n:number)=>void)=>{
  const wrap=element("label",label);
  const input=element("input");input.type="number";input.min=String(min);input.max=String(max);
  input.value=String(value);input.oninput=()=>change(input.valueAsNumber);
  wrap.append(input);return wrap;
 };
 function updateFeedback(){feedback.textContent=error;feedback.hidden=!error;}
 async function refresh(){
  busy=true;render();
  try{view=await port.load(talentPartner);}catch(e){error=e instanceof Error?e.message:"Could not open Promoter Relations";}
  finally{busy=false;render();}
 }
 async function act(kind:string,fields:Record<string,unknown>={}){
  if(!view||busy)return;
  error="";busy=true;render();
  const pact=view.pact;
  try{
   const result=await port.change({kind,...(pact?{pactId:pact.id,version:pact.version}:{}),...fields},
    view.revision,crypto.randomUUID(),view.partner?.id);
   if(result.status==="STALE"){
    error="The World changed. Review the current terms and try again.";
   }else editing=false;
   view=await port.load(talentPartner);
  }catch(e){error=e instanceof Error?e.message:"The agreement could not be saved";}
  finally{busy=false;render();}
 }
 function chooseWrestler(lender:string,label:string,onPick?:(choice:TalentChoice)=>void){
  const search=element("input");search.type="search";
  search.setAttribute("aria-label","Search "+label+" wrestlers");
  const matches=element("div");
  const find=button("Search",()=>void runSearch());
  async function runSearch(){
   find.disabled=true;matches.replaceChildren(element("p","Searching…"));
   try{
    const choices=await port.search(lender,search.value.trim(),view?.partner?.id);
    const pick=createChoiceDialog("Wrestler from "+label,"",
     choices.map(c=>({label:c.name,value:c.personId})),id=>{
      const selected=choices.find(c=>c.personId===id);
      if(!selected)return;
      if(onPick){onPick(selected);return;}
      const old=terms.find(t=>t.lender===lender);
      terms=[...terms.filter(t=>t.lender!==lender),
       {...selected,lender,dates:programme==="INVASION"?1:old?.dates??4,
        fee:old?.fee??(programme==="INVASION"?750:0),invitedShowId:old?.invitedShowId}];
      render();
     });
    matches.replaceChildren(choices.length?pick:element("p","No eligible wrestlers found."));
    pick.querySelector("button")?.click();
   }catch(e){matches.replaceChildren(element("p",e instanceof Error?e.message:"Search failed"));}
   finally{find.disabled=false;}
  }
  search.placeholder="Search wrestlers";
  search.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();void runSearch();}};
  const line=element("div");line.className="ppw-relation-search";
  line.append(search,find);
  return [line,matches];
 }
 let tab:"TALENT"|"MEDIA"|"SHARED"|"PROMOTERS"=initial;
 const sharedBody=element("div");
 sharedBody.className="ppw-supershow-body";
 let sharedMounted=false;
 let media:Awaited<ReturnType<typeof readStrategicMedia>>|undefined;
 let mediaKind="";
 let pressCategory:PressCategory="PROMOTE";
 let pressChoice="";

 let televisionTarget="";
 let subjectA:TalentChoice|undefined;
 let subjectB:TalentChoice|undefined;
 let evidenceShow="";
 async function showMedia(){
  tab="MEDIA";error="";
  if(media||busy){render();return;}
  busy=true;render();
  try{media=await port.loadMedia();}
  catch(e){error=e instanceof Error?e.message:"Could not open media plays";}
  finally{
   const focused=panel.contains(document.activeElement)&&
    (document.activeElement as HTMLElement)?.dataset.relationsTab==="MEDIA";
   busy=false;render();
   if(focused)body.querySelector<HTMLButtonElement>('[data-relations-tab="MEDIA"]')?.focus({preventScroll:true});
  }
 }
 async function publishPress(choice:PressOption){
  if(!media||busy)return;
  busy=true;error="";render();
  try{
   const result=await port.playMedia({kind:"PRESS",pressOption:choice.id,preview:choice.text},
    media.revision,crypto.randomUUID());
   error=result.status==="STALE"?"The World changed. Review the new preview.":"Statement published.";
   media=await port.loadMedia();
  }catch(e){error=e instanceof Error?e.message:"The statement could not be published";}
  finally{busy=false;render();}
 }
 async function publishMedia(){
  if(!media||busy)return;
  busy=true;error="";render();
  try{
   const outcome=await port.playMedia({kind:mediaKind,personA:subjectA?.personId,
    personB:subjectB?.personId,evidenceShow,targetShow:televisionTarget},media.revision,crypto.randomUUID());
   if(outcome.status==="STALE")error="The World changed. Review your media play before trying again.";
   media=await port.loadMedia();
  }catch(e){error=e instanceof Error?e.message:"Media play could not be saved";}
  finally{busy=false;render();}
 }
 function renderMedia(){
  if(!view)return;
  body.append(element("h3","Media Plays"));
  if(!media){body.append(busy?element("p","Opening the press desk…"):button("Retry",()=>void showMedia()));return;}
  const labels:{[kind:string]:string}={SURPRISE:"Plant buzz about a surprise win",CHALLENGE:"Issue a match challenge",
   MISDIRECTION:"Plant a title-match rumour",PUBLIC_RECORD:"Cite a rival’s PPV results",
   TV_TITLE:televisionGambits.TV_TITLE.label,TV_SHOWCASE:televisionGambits.TV_SHOWCASE.label,
   MYSTERY_DEBUT:televisionGambits.MYSTERY_DEBUT.label};
  const timeline=element("div");timeline.className="ppw-tv-timeline";
  for(const play of media.recent){
   const row=element("article");row.className="ppw-tv-history";
   const name=element("strong",labels[play.kind]??play.kind);
   const state=element("small",play.outcome?play.outcome[0]+play.outcome.slice(1).toLowerCase():"Scheduled");
   state.dataset.tone=play.outcome==="DELIVERED"?"good":play.outcome==="MISSED"||!play.outcome?"pending":"neutral";
   const detail=play.outcome?
    play.ratingChange!=null?"TV audience "+(play.ratingChange>0?"+":"")+play.ratingChange.toFixed(2)+" rating points":
    play.demandEffect?"next regular show demand "+(play.demandEffect>0?"+":"")+play.demandEffect+"%":
    isTelevisionGambit(play.kind)?"No change to the advertised slot":"Result recorded":
    "Due at the end of "+date(play.dueWeek);
   row.append(arenaPulseIcon(isTelevisionGambit(play.kind)?"tv":"chat"),name,
    element("p",play.outcome&&!isTelevisionGambit(play.kind)?state.textContent+" · "+detail:detail),state);
   timeline.append(row);
  }
  for(const entry of media.press?.history??[]){
   const row=element("article");row.className="ppw-press-history";
   const head=element("div");head.className="ppw-press-history-head";
   head.append(element("strong",pressCategories[entry.category]),
    element("small",pressDate(entry.playedWeek)));
   const copy=element("p",entry.text);copy.className="ppw-press-history-body";
   row.append(head,copy);
   if(entry.promise){
    const promise=element("div");promise.className="ppw-press-history-promise";
    const status=element("small",entry.outcome==="DELIVERED"?"Delivered":entry.outcome==="MISSED"?"Missed":
     entry.outcome==="VOID"?"Void · no comparable evidence":"Pending · due "+pressDate(entry.dueWeek));
    status.dataset.tone=entry.outcome==="DELIVERED"?"good":entry.outcome==="MISSED"||!entry.outcome?"pending":"neutral";
    promise.append(element("p",entry.promise),status);
    row.append(promise);
   }
   timeline.append(row);
  }
  if(timeline.childElementCount)body.append(timeline);
  if(media.press?.relationships?.length){
   const record=element("section");
   record.append(element("h4","Public relations"));
   for(const rival of media.press.relationships){
    const entry=element("p",rival.name+" · "+(rival.score<=-2?"Heated":rival.score>=2?"Cordial":"Neutral")+
     " · "+rival.interactions+" recent public "+(rival.interactions===1?"interaction":"interactions"));
    record.append(entry);
   }
   body.append(record);
  }
  if(!media.open)return;
  const press=media.press;
  if(press?.used||media.recent.some(p=>p.playedWeek===media!.weekIndex)){
   body.append(element("p","Your promotion has used its Media Play for this period."));
   return;
  }
  const tvReady=!!media.upcomingTv?.length&&!media.recent.some(p=>isTelevisionGambit(p.kind)&&
   p.playedWeek>media!.weekIndex-4);
  const campaignCategories:Partial<Record<string,PressCategory>>={
   TV_TITLE:"PROMOTE",TV_SHOWCASE:"PROMOTE",MYSTERY_DEBUT:"SPECULATION",
   PUBLIC_RECORD:"SHOT",CHALLENGE:"PROMISE",SURPRISE:"SPECULATION",MISDIRECTION:"SPECULATION",
  };
  const campaigns=Object.entries(labels).filter(([value])=>tvReady||!isTelevisionGambit(value));
  if(press){
   const categories=(Object.keys(pressCategories) as PressCategory[]).filter(category=>
    press.options.some(option=>option.category===category)||
    (press.index>=0&&campaigns.some(([value])=>campaignCategories[value]===category)));
   if(categories.length&&!categories.includes(pressCategory))pressCategory=categories[0]!;
   const menu=categories.map(category=>({value:category,label:pressCategories[category]}));
   body.append(element("p","One optional play · "+pressDate(press.index)),
    createChoiceDialog("Media category",pressCategory,menu,value=>{
     pressCategory=value as PressCategory;pressChoice="";mediaKind="";render();
    },busy));
   const available=press.options.filter(choice=>choice.category===pressCategory);
   if(available.length)body.append(createChoiceDialog("Public angle",pressChoice,
    available.map(choice=>({value:choice.id,label:choice.label})),value=>{pressChoice=value;mediaKind="";render();},busy));
   else if(pressCategory==="PROMISE"&&!press.history.some(entry=>entry.promise&&!entry.outcome))
    body.append(element("small","Public promises need a scheduled event, an eligible prospect or a comparable rival."));
   const choice=available.find(option=>option.id===pressChoice);
   if(choice){
    const preview=element("article");
    preview.className="ppw-relations-statement-preview";
    preview.append(element("h4",press.author+" · "+pressDate(press.index)),element("blockquote",choice.text));
    if(choice.evidence&&choice.evidence!==view.own.name)preview.append(element("p",choice.evidence));
    if(choice.promise)preview.append(element("p",choice.promise.label),element("small",
     "Your Right Hand · Delivery adds 1% next-show demand, a miss costs 1% and a void carries no effect."));
    else preview.append(element("small",choice.category==="SPECULATION"?"Public teaser":"Public statement"));
    const publish=button("Publish statement",()=>void publishPress(choice));
    publish.dataset.action="primary";preview.append(publish);body.append(preview);
   }
  }
  const availableCampaigns=press?campaigns.filter(([value])=>press.index>=0&&campaignCategories[value]===pressCategory):campaigns;
  if(!availableCampaigns.length)return;
  body.append(createChoiceDialog("Media play",mediaKind,availableCampaigns
   .map(([value,label])=>({value,label})),value=>{mediaKind=value;pressChoice="";render();},busy));
  if(!mediaKind)return;
  const tvPlay=isTelevisionGambit(mediaKind)?mediaKind:null;
  if(tvPlay){
   if(!tvReady)return;
   const days=["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
   const plan=element("article");plan.className="ppw-tv-plan";
   const heading=element("h4","Broadcast commitment");heading.prepend(arenaPulseIcon("tv"));
   const ledger=element("dl");
   const fact=(label:string,value:string)=>{const item=element("div");item.append(element("dt",label),element("dd",value));return item;};
   ledger.append(fact("Production",currency(televisionGambitCost(tvPlay,media.weeklyOverhead))),
    fact("Delivery","Up to +0.16 rating"),fact("Miss","Up to −0.10 rating"));
   plan.append(heading,createChoiceDialog("Advertised broadcast",televisionTarget,media.upcomingTv
    .map(show=>({value:show.id,label:show.name+" · "+days[show.day-1]+" "+String(show.hour).padStart(2,"0")+":00"})),
    id=>{televisionTarget=id;render();},busy),ledger,
    element("p",televisionGambits[tvPlay].delivery),
    element("small","Production is charged when the show airs. The rating effect applies at the advertised airtime."));
   body.append(plan);
  }
  if(mediaKind==="SURPRISE"||mediaKind==="CHALLENGE"||mediaKind==="MYSTERY_DEBUT"){
   if(mediaKind!=="MYSTERY_DEBUT")body.append(element("p",mediaKind==="SURPRISE"?
    "Deliver a win by the end of next week. Delivery boosts demand by 3%. A missed promise costs 3%.":
    "Book the two wrestlers against each other by the end of next week. Delivery boosts demand by 3%. A missed promise costs 3%."));
   const subjects=mediaKind==="CHALLENGE"?[1,2]:[1];
   for(const position of subjects){
    const subject=position===1?subjectA:subjectB;
    const group=element("fieldset");group.append(element("legend",mediaKind==="MYSTERY_DEBUT"?"Private debut choice":"Wrestler "+position),
     ...(subject?[element("strong",subject.name)]:[]),
     ...chooseWrestler(view.own.id,view.own.name,choice=>{
      if(position===1)subjectA=choice;else subjectB=choice;
      render();
     }));
    body.append(group);
   }
  }else if(mediaKind==="MISDIRECTION")body.append(element("p",
   "A title match or a four-star diversion earns 1% demand. An exposed tease costs 1%."));
  else if(mediaKind==="PUBLIC_RECORD"){
   body.append(element("p","Use a recent public PPV below 3 stars. A substantiated claim earns 1% demand."));
   if(media.sources.length)body.append(createChoiceDialog("Public PPV result",evidenceShow,
    media.sources.map(s=>({value:s.showId,label:s.label})),id=>{evidenceShow=id;render();},busy));
   else body.append(element("p","No eligible public results this week."));
  }
  const publish=button("Make media play",()=>void publishMedia());
  publish.disabled=busy||((mediaKind==="SURPRISE"||mediaKind==="MYSTERY_DEBUT")&&!subjectA)||
   (!!tvPlay&&!media.upcomingTv.some(show=>show.id===televisionTarget))||
   (mediaKind==="CHALLENGE"&&(!subjectA||!subjectB||subjectA.personId===subjectB.personId))||
   (mediaKind==="PUBLIC_RECORD"&&!evidenceShow);
  publish.dataset.action="primary";body.append(publish);
 }
 function showNoPartner(){
  const unavailable=element("p","No other human-managed promotion is available for an agreement. Media plays are open to you.");
  unavailable.setAttribute("role","status");body.append(unavailable);
 }
 function render(){
  body.replaceChildren();updateFeedback();
  if(!view){
   body.append(busy?element("p","Opening promoter relations…"):button("Retry",()=>void refresh()));
   return;
  }
  const tabs=element("nav");tabs.setAttribute("aria-label","Promoter Relations desks");
  const select=(next:typeof tab)=>{
   tab=next;error="";
   if(next==="MEDIA")void showMedia();
   else render();
   tabsFor(next)?.focus({preventScroll:true});
  };
  const tabsFor=(next:typeof tab)=>body.querySelector<HTMLButtonElement>(`[data-relations-tab="${next}"]`);
  const talentTab=button("Talent sharing",()=>select("TALENT"));
  const mediaTab=button("Media plays",()=>select("MEDIA"));
  talentTab.setAttribute("aria-pressed",String(tab==="TALENT"));
  mediaTab.setAttribute("aria-pressed",String(tab==="MEDIA"));
  const sharedTab=button("Annual supershow",()=>select("SHARED"));
  sharedTab.setAttribute("aria-pressed",String(tab==="SHARED"));
  const rivals=directory?.promotions.filter(p=>!p.isYours)??[];
  const promotersTab=rivals.length?button("Promoters",()=>select("PROMOTERS")):null;
  if(promotersTab)promotersTab.setAttribute("aria-pressed",String(tab==="PROMOTERS"));
  for(const [control,desk,icon] of [
   [talentTab,"TALENT","briefcase"],[sharedTab,"SHARED","crown"],[mediaTab,"MEDIA","tv"],
   ...(promotersTab?[[promotersTab,"PROMOTERS","chat"] as const]:[])
  ] as const){
   control.dataset.relationsTab=desk;
   if(desk===tab)control.disabled=false;
   control.prepend(arenaPulseIcon(icon));
  }
  tabs.append(talentTab,sharedTab,mediaTab,...(promotersTab?[promotersTab]:[]));body.append(tabs);
  if(tab==="PROMOTERS"){
   body.append(element("h3","Rival promoters"),element("p",
    "Public creative leadership, voice traits and 12-week form for active World promotions. Contracts and private talks stay confidential."));
   const list=element("div");list.className="ppw-relations-promoters";
   for(const promo of rivals){
    const row=element("article");row.className="ppw-relations-promoter-row";
    const info=element("div");info.className="ppw-relations-promoter-info";
    const dossier=resolvePublicPromoterDossier(promo);
    info.append(
     element("strong",dossier.promoterName+" · "+promo.promotionName),
     element("small",promo.tier+" · #"+promo.rank+" reach"+
      (promo.publicIdentity?" · "+promo.publicIdentity:"")+
      (promo.recentAverageCrowd!==null?" · Form "+promo.recentAverageCrowd.toFixed(1)+"/100":""))
    );
    const open=button("Dossier",()=>{
     openPromoterDossier({
      promotion:promo,
      broadcasts:directory?.broadcasts??[],
      statements:directory?.statements,
      trigger:open,
      openResult:directory?.openResult?(promotionId,showId,isYours)=>{
       panel.close();directory.openResult?.(promotionId,showId,isYours);
      }:undefined
     });
    });
    const avatar=element("div",dossier.monogram);
    avatar.className="ppw-relations-promoter-avatar";avatar.setAttribute("aria-hidden","true");
    if(dossier.portraitAssetPath){
     const portrait=element("img");
     portrait.alt="";portrait.loading="lazy";portrait.decoding="async";
     portrait.onload=()=>avatar.querySelector("span")?.remove();
     portrait.onerror=()=>portrait.remove();
     const fallback=element("span",dossier.monogram);
     avatar.replaceChildren(fallback,portrait);
     portrait.src=dossier.portraitAssetPath;
    }
    row.append(avatar,info,open);
    list.append(row);
   }
   if(!rivals.length)list.append(element("p","No rival promotions listed yet."));
   body.append(list);
   return;
  }
  if(tab==="SHARED"){
   body.append(element("h3","Annual supershow"),element("p",
    "Two human promotions can co-promote one premium event per year. Agree the date, venue and budget, then both approve the card. Split the gate and shared costs. Each promotion covers its own wrestler fees."));
   // A suspended controller can still be a party to a confirmed Supershow.
   if(view.hasOtherHumanController===false){showNoPartner();return;}
   body.append(sharedBody);
   if(!sharedMounted){
    sharedMounted=true;
    mountSharedSupershow(sharedBody,{...port,openResults:id=>{panel.close();port.openResults(id);}});
   }
   return;
  }
  if(tab==="MEDIA"){renderMedia();return;}
  body.append(element("h3","Talent sharing"),element("p",
   "Trade guest appearances or arrange a paid loan with another human manager. Both approve the terms. For example, offer up to four guest dates in an eight-week pact while the wrestler stays under their existing contract."));
  const {own,partner,pact,open}=view;
  if((view.partners?.length??0)>1&&!pact){
   body.append(createChoiceDialog("Partner promotion",partner?.id??"",
    view.partners.map(p=>({label:p.name,value:p.id})),id=>{
     talentPartner=id;terms=[];editing=false;void refresh();
    },busy));
  }
  if(!partner){
   if(view.partners?.length)body.append(element("p","Choose a partner promotion."));
   else showNoPartner();
   return;
  }
  const partners=element("div");partners.className="ppw-relation-partners";
  partners.append(arenaPulseIcon("briefcase"),element("strong",own.name),element("span","&"),element("strong",partner.name));
  body.append(partners);
  if(view.partnerAvailable===false){
   body.append(element("p","The partner manager’s access is suspended. Signed terms remain in effect."));
   if(pact)body.append(element("p",date(pact.startsWeek)+" – "+date(pact.endsWeek)),
    ...pact.terms.map(term=>element("p",term.name+" · "+term.used+" of "+term.dates+" dates · "+currency(term.fee)+" per date")));
   return;
  }
  if(editing&&open){
   body.append(createChoiceDialog("Talent programme",programme,Object.entries(programmes)
    .map(([value,label])=>({value,label})).filter(option=>option.value!=="INVASION"||!!view?.invasionShows?.length||pact?.programme==="INVASION"),
    value=>{
     programme=value as keyof typeof programmes;terms=[];weeks=programme==="INVASION"?2:8;render();
    },busy));
   body.append(element("p",programme==="EXCURSION"?
    "Agree at least two guest dates. Three-star matches develop craft. Two qualifying shows also build momentum for the return.":
    programme==="INVASION"?
     "Invite one named wrestler for one paid appearance on an agreed television card. Both managers must approve the show and the fee.":
     "Trade guest dates or agree a paid loan. The borrowing promotion covers the appearance charge and the loan fee."));
   for(const promotion of programme==="INVASION"?[pact?.terms[0]?.lender===own.id?own:partner]:[own,partner]){
    const side=element("fieldset");
    side.append(element("legend",promotion.name+" lends"));
    const term=terms.find(t=>t.lender===promotion.id);
    if(term){
     side.append(element("strong",term.name),...(programme==="INVASION"?[]:
      [field("Guest dates",term.dates,programme==="EXCURSION"?2:1,4,n=>term.dates=n)]),
      field("Loan fee per appearance",term.fee,0,1000000,n=>term.fee=n),
      button("Remove "+term.name,()=>{terms=terms.filter(t=>t!==term);render();}));
    }
    if(programme==="INVASION"&&term){
     const existing=pact?.terms.find(t=>t.lender===promotion.id)?.invitedShowId;
     const shows=promotion.id===own.id&&existing?[{id:existing,name:pact?.terms[0]?.invitedShowName??"Agreed television card"}]:
      (view.invasionShows??[]).map(show=>({id:show.id,name:show.name+" · "+date(show.week)}));
     side.append(createChoiceDialog("Invited broadcast",term.invitedShowId??"",
      shows.map(show=>({value:show.id,label:show.name})),id=>{term.invitedShowId=id;render();},busy));
    }
    side.append(...chooseWrestler(promotion.id,promotion.name));body.append(side);
   }
   const send=button(pact?"Send counteroffer":"Send proposal",()=>void act(pact?"COUNTER":"PROPOSE",{terms,weeks,programme}));
   if(programme==="INVASION"&&(!terms[0]?.invitedShowId||terms[0].fee<=0))send.disabled=true;
   body.append(...(programme==="INVASION"?[]:[field("Agreement length in weeks",weeks,programme==="EXCURSION"?2:1,8,n=>weeks=n)]),
    send,
    button("Back to agreement",()=>{editing=false;render();}));
   return;
  }
  function edit(){
   terms=pact?.terms.map(t=>({...t}))??[];
   programme=pact?.programme??"EXCHANGE";
   weeks=pact?pact.endsWeek-pact.startsWeek+1:8;
   editing=true;render();
  }
  if(!pact){
   body.append(element("p","No current talent sharing agreement."));
   if(open)body.append(button("Propose talent sharing",edit));
   return;
  }
  const title=pact.status==="PROPOSED"?"Awaiting approval":
   pact.status==="AGREED"?"Agreed · activates at World Lock":"Active";
  body.append(element("h4",programme==="EXCHANGE"&&pact.programme==="EXCHANGE"?title:
   (programmes[pact.programme]??programmes.EXCHANGE)+" · "+title),
   element("p",date(pact.startsWeek)+" to "+date(pact.endsWeek)));
  if(pact.status==="PROPOSED")body.append(element("p","Respond by World Lock · "+date(pact.decisionWeek)));
  for(const term of pact.terms){
   const row=element("article");row.className="ppw-relation-term";row.append(element("strong",term.name),
    element("p",(term.lender===own.id?own.name:partner.name)+" lends · "+(term.dates-term.used)+" of "+term.dates+" dates left"),
    element("p",currency(term.appearanceFee)+" appearance charge · "+currency(term.fee)+" loan fee"),
    ...(term.invitedShowName?[element("p","Invited broadcast · "+term.invitedShowName)]:[]),
    ...(pact.status==="ACTIVE"&&!term.available?[element("p","Unavailable this week")]:[]));
   body.append(row);
  }
  if(!open)return;
  if(pact.status==="PROPOSED"){
   if(!pact.approvedYou)body.append(button("Accept terms",()=>void act("APPROVE")));
   body.append(button("Counteroffer",edit),button(pact.approvedYou?"Withdraw proposal":"Decline proposal",
    ()=>void act(pact.approvedYou?"WITHDRAW":"DECLINE")));
  }else if(pact.cancellation==="AGREED"){
   body.append(element("p","Both managers agreed to cancel after current-week appearances."));
  }else if(pact.cancellation==="YOU"){
   body.append(element("p","Awaiting the other manager’s consent to cancel."),
    button("Withdraw cancellation request",()=>void act("KEEP")));
  }else{
   body.append(button(pact.cancellation==="PARTNER"?"Agree to cancel":"Request cancellation",()=>void act("CANCEL")));
  }
 }
 void refresh().then(async()=>{
  if(initial==="MEDIA")await showMedia();
  if(view&&panel.open)port.mentor?.(panel,"relations",close);
 });
}
