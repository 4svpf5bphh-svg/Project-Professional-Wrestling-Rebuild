/** Compact mobile rival promoter dossier dialog.
 * Strictly reuses already-loaded public Industry / Promoter Relations data:
 * zero extra SQL queries, zero AI calls, zero private manager data.
 */
import {
 resolvePublicPromoterDossier,
 type PublicPromoterDossierInput
} from "../domain/universe-content-mapping.js";
import type {PromoterStatement} from "../domain/promoter-dialogue.js";
import {promotionBrand} from "./broadcast-identity.js";
import {createPromotionLogo,fictionalPromotionLogoSources} from "./promotion-logo.js";

export interface PromoterDossierBroadcast{
 showId:string;
 promotionId:string;
 showName:string;
 bookingClass:string;
 year:number;
 week:number;
 crowdResponse:number;
 ppvBuys?:number|null;
 publicResults?:boolean;
 isYours?:boolean;
}

export interface OpenPromoterDossierInput{
 promotion:PublicPromoterDossierInput;
 broadcasts:readonly PromoterDossierBroadcast[];
 statements?:readonly PromoterStatement[];
 trigger?:HTMLElement|null;
 openPromoterRelations?:()=>void;
 openResult?:(promotionId:string,showId:string,isYours:boolean)=>void;
}

function el<K extends keyof HTMLElementTagNameMap>(tag:K,cls="",text=""){
 const node=document.createElement(tag);
 if(cls)node.className=cls;
 if(text)node.textContent=text;
 return node;
}

export function openPromoterDossier(input:OpenPromoterDossierInput){
 const dossier=resolvePublicPromoterDossier(input.promotion);
 const existing=document.querySelector<HTMLDialogElement>("dialog.ppw-promoter-dossier[open]");
 if(existing)existing.close();

 const dialog=el("dialog","ppw-choice-dialog ppw-promoter-dossier");
 dialog.setAttribute("aria-label",dossier.promoterName+" · Promoter dossier");

 const header=el("header","ppw-promoter-dossier-head");
 const brand=promotionBrand(dossier.promotionName);
 const emblem=el("div","ppw-promoter-dossier-avatar",dossier.monogram);
 emblem.setAttribute("aria-hidden","true");
 if(dossier.portraitAssetPath){
  const portrait=el("img","ppw-promoter-portrait");
  portrait.alt="";
  portrait.onload=()=>emblem.replaceChildren(portrait);
  portrait.src=dossier.portraitAssetPath;
 }else if(fictionalPromotionLogoSources[brand.key]){
  const logo=createPromotionLogo(brand.key,72);
  if(logo){
   logo.loading="eager";
   logo.onload=()=>{emblem.replaceChildren(logo);emblem.classList.add("ppw-promoter-dossier-avatar-img");};
   emblem.append(logo);
  }
 }
 const titleBlock=el("div","ppw-promoter-dossier-title");
 titleBlock.append(
  el("span","ppw-promoter-dossier-kicker",dossier.promotionName+" · "+dossier.tier),
  el("h2","",dossier.promoterName),
  el("p","ppw-promoter-dossier-role",dossier.promoterRole)
 );
 const close=el("button","ppw-industry-button ppw-promoter-dossier-close","Close");
 close.type="button";
 close.onclick=()=>dialog.close();
 header.append(emblem,titleBlock,close);

 const body=el("div","ppw-promoter-dossier-body");

 const metrics=el("div","ppw-promoter-dossier-metrics");
 for(const [label,value] of [
  ["MEDIA RANK","#"+dossier.rank],
  ["REACH",dossier.mediaReach===null?"—":Math.round(dossier.mediaReach).toLocaleString("en-GB")],
  ["FORM / 100",dossier.recentAverageCrowd===null?"—":dossier.recentAverageCrowd.toFixed(1)],
  ["SHOWS (12W)",String(dossier.recentShowCount)]
 ] as const){
  const cell=el("div","ppw-promoter-dossier-metric");
  cell.append(el("small","",label),el("strong","",value));
  metrics.append(cell);
 }
 body.append(metrics);

 const profile=el("section","ppw-promoter-dossier-card");
 profile.append(el("h3","","Public promoter profile"));
 const facts=el("dl","ppw-promoter-dossier-facts");
 const addFact=(label:string,value:string)=>{
  const row=el("div","ppw-promoter-dossier-fact");
  row.append(el("dt","",label),el("dd","",value));
  facts.append(row);
 };
 addFact("Creative approach",dossier.creativeApproach);
 addFact("Public voice",dossier.voiceStyle);
 addFact("Home territory",dossier.homeMarket);
 addFact("Control",dossier.managementLabel);
 profile.append(facts,el("p","ppw-promoter-dossier-ownership",dossier.legalOwnershipNote));
 body.append(profile);

 const promoStatements=(input.statements??[])
  .filter(s=>s.promotionId===dossier.promotionId||s.targetId===dossier.promotionId)
  .slice(0,3);
 if(promoStatements.length){
  const quotes=el("section","ppw-promoter-dossier-card");
  quotes.append(el("h3","","Recent public statements"));
  for(const s of promoStatements){
   const item=el("article","ppw-promoter-dossier-quote");
   item.append(
    el("strong","",s.authorName+" · "+s.promotionName+" (Y"+s.year+" W"+s.week+")"),
    el("p","","“"+s.text+"”"),
    el("small","","Re: "+s.targetName+" · "+s.stance)
   );
   quotes.append(item);
  }
  body.append(quotes);
 }

 const recentShows=input.broadcasts
  .filter(show=>show.promotionId===dossier.promotionId && show.publicResults)
  .slice(0,3);
 const showsSection=el("section","ppw-promoter-dossier-card");
 showsSection.append(el("h3","","Recent certified broadcasts"));
 if(recentShows.length){
  for(const show of recentShows){
   const row=el("div","ppw-promoter-dossier-show");
   const stat=show.bookingClass==="PREMIUM"&&typeof show.ppvBuys==="number"?
    show.ppvBuys.toLocaleString("en-GB")+" PPV buys":
    "Crowd "+Math.round(show.crowdResponse)+"/100";
   const info=el("div","");
   info.append(el("strong","",show.showName),el("small","","Y"+show.year+" W"+show.week+" · "+stat));
   row.append(info);
   if(input.openResult&&(show.isYours||show.publicResults)){
    const read=el("button","ppw-industry-button",show.isYours?"Open Results":"Read Results");
    read.type="button";
    read.onclick=()=>{dialog.close();input.openResult?.(show.promotionId,show.showId,Boolean(show.isYours));};
    row.append(read);
   }
   showsSection.append(row);
  }
 }else{
  showsSection.append(el("p","ppw-promoter-dossier-muted","No certified broadcasts recorded in the current 12-week window."));
 }
 body.append(showsSection);

 if(input.openPromoterRelations){
  const actions=el("div","ppw-promoter-dossier-actions");
  const openRel=el("button","ppw-industry-button","Open Promoter Relations");
  openRel.type="button";
  openRel.onclick=()=>{dialog.close();input.openPromoterRelations?.();};
  actions.append(openRel);
  body.append(actions);
 }

 body.append(el("p","ppw-promoter-dossier-privacy",
  "Public World records only. Contracts, cash, private talks and unpublished cards are never disclosed."));

 dialog.append(header,body);
 dialog.onclose=()=>{
  dialog.remove();
  if(input.trigger?.isConnected)input.trigger.focus();
 };
 document.body.append(dialog);
 dialog.showModal();
 close.focus();
 return dialog;
}
