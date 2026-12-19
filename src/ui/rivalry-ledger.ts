import {createChoiceDialog} from "./choice-dialog.js";
import type {IndustryHubView} from "./industry-world-hub.js";
import type {readRivalryLedger} from "../db/rivalry-ledger.js";

const count=new Intl.NumberFormat("en-GB");
function text(tag:string,value:string){
 const el=document.createElement(tag);el.textContent=value;return el;
}
const categories:Record<string,string>={
 MATCH:"Match of the year",ANGLE:"Angle of the year",WRESTLER_MEN:"Men's wrestler of the year",
 WRESTLER_WOMEN:"Women's wrestler of the year",PROMOTION:"Promotion of the year",
 PPV:"PPV of the year",PROMOTER:"Promoter of the year",
};

export function rivalryLedgerPanel(view:IndustryHubView,
 load:(rivalId:string,year:number)=>ReturnType<typeof readRivalryLedger>){
 const panel=document.createElement("section");
 panel.className="ppw-industry-list ppw-rivalry-ledger";
 const form=document.createElement("form");
 const choices=view.promotions.filter(company=>!company.isYours).map(company=>({
  value:company.promotionId,label:company.name
 }));
 let rivalId=choices[0]?.value??"";
 const rivalLabel=document.createElement("div");
 rivalLabel.className="ppw-rivalry-choice";
 function paintChoice(){
  const choice=createChoiceDialog("Rival promotion",rivalId,choices,id=>{
   rivalId=id;paintChoice();rivalLabel.querySelector("button")?.focus({preventScroll:true});
  });
  rivalLabel.replaceChildren(choice);
 }
 paintChoice();
 const year=document.createElement("input");
 year.type="number";year.min="1";year.max=String(view.year);year.step="1";
 year.value=String(view.year);year.required=true;year.setAttribute("aria-label","World year");
 const submit=text("button","Compare season") as HTMLButtonElement;
 submit.className="ppw-industry-button";
 const yearLabel=text("label","World year");yearLabel.append(year);
 form.append(rivalLabel,yearLabel,submit);
 const report=document.createElement("div");
 report.setAttribute("aria-live","polite");
 const cache=new Map<string,Awaited<ReturnType<typeof readRivalryLedger>>>();
 form.onsubmit=async event=>{
  event.preventDefault();
  const key=rivalId+":"+year.value;
  submit.disabled=true;
  report.replaceChildren(text("p","Opening the season record…"));
  try{
   const season=cache.get(key)??await load(rivalId,year.valueAsNumber);
   if(cache.size>=20)cache.delete(cache.keys().next().value!);
   cache.set(key,season);
   const {wins,losses,draws}=season.headToHead;
   report.replaceChildren(text("h3",season.ownName+" vs "+season.rivalName+" · Year "+season.year),
    text("p",wins+losses+draws?
     "Head-to-head television · "+wins+" wins · "+losses+" losses · "+draws+" draws":
     "No head-to-head television results this season."));
   const companies=document.createElement("div");companies.className="ppw-rivalry-companies";
   for(const company of season.promotions){
    const card=document.createElement("article");
    const number=(n:number|null)=>n===null?"—":count.format(n);
    card.append(text("h4",company.name),text("p",company.shows+" shows"),
     text("p","Largest crowd · "+number(company.attendance)),
     text("p","Highest match rating · "+(company.stars===null?"—":company.stars.toFixed(2)+"★")),
     text("p","Most PPV buys · "+number(company.buys)));
    for(const honour of season.honours.filter(item=>item.promotionId===company.promotionId))
     card.append(text("p",(categories[honour.category]??"Annual honour")+" · "+honour.name));
    companies.append(card);
   }
   report.append(companies);
   if(season.shared.length)report.append(text("h4","Shared events"));
   for(const show of season.shared){
    report.append(text("p",show.name+" · Week "+show.week+" · "+Math.round(show.crowd)+"/100 crowd"+
     (show.attendance===null?"":" · "+count.format(show.attendance)+" in attendance")+
     (show.buys===null?"":" · "+count.format(show.buys)+" PPV buys")));
   }
  }catch(error){
   report.replaceChildren(text("p",error instanceof Error?error.message:"Season record unavailable."));
  }finally{submit.disabled=false;}
 };
 panel.append(text("h3","Rivalry Ledger"));
 if(choices.length)panel.append(form,report);
 else panel.append(text("p","No other promotion is available to compare."));
 return panel;
}
