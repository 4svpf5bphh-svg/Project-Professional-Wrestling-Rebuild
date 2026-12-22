import {motionOpportunity,type MotionScope} from "./motion-announcements.js";
import {promotionBrand} from "./broadcast-identity.js";
import {createPromotionLogo} from "./promotion-logo.js";
import {createChoiceDialog} from "./choice-dialog.js";
import {CHALLENGE_LABELS,CHALLENGE_METRICS,ratingsChallengePreview,type ChallengeMetric} from "../domain/ratings-challenge.js";
import {FORFEITS,type Forfeit} from "../domain/rival-night.js";
import type {readRatingsChallenges,changeRatingsChallenge} from "../db/ratings-challenges.js";
import {confirmAction} from "./confirm-action.js";

export type RatingsChallengePort={
 load:()=>ReturnType<typeof readRatingsChallenges>;
 motionScope?:MotionScope;
 change:(input:Parameters<typeof changeRatingsChallenge>[2])=>ReturnType<typeof changeRatingsChallenge>;
};
const node=(tag:string,text:string,className="")=>{
 const element=document.createElement(tag);
 element.textContent=text;
 element.className=className;
 return element;
};
const button=(label:string,action:()=>void)=>{
 const element=document.createElement("button");
 element.type="button";element.className="ppw-business-action";
 element.textContent=label;element.onclick=action;
 return element;
};

export function mountRatingsChallenges(port:RatingsChallengePort){
 const section=node("section","","ppw-ratings-circuit");
 section.setAttribute("aria-label","Promoter challenges");
 const heading=node("h3","Promoter challenges");
 const messages=node("p","","ppw-business-muted");
 messages.setAttribute("aria-live","polite");
 const controls=node("div","","ppw-ratings-challenge-controls");
 const archive=node("div","","ppw-ratings-challenge-archive");
 section.append(heading,messages,controls,archive);
 let pending=false;
 let lastRequest:{key:string;requestId:string}|null=null;
 const refresh=async(announce=false)=>{
  const launch=announce?motionOpportunity(port.motionScope):undefined;
  try{
   const view=await port.load();
   if(!section.isConnected)return;
   controls.replaceChildren();
   archive.replaceChildren();
   const submit=async(action:unknown,preview:string,label:string)=>{
    if(pending)return;
    pending=true;
    try{
     if(!await confirmAction(preview,{title:"Review challenge",confirm:label}))return;
     const key=JSON.stringify(action);
     if(lastRequest?.key!==key)lastRequest={key,requestId:crypto.randomUUID()};
     const result=await port.change({action,expectedRevision:view.worldRevision,requestId:lastRequest.requestId});
     messages.textContent=result.status==="STALE"?"The World changed. Review the current invitation and try again.":"Challenge updated.";
     lastRequest=null;
     await refresh();
    }catch(error){
     messages.textContent=error instanceof Error?error.message:"Challenge unavailable.";
    }finally{pending=false;}
   };
   if(view.preparing){
    controls.append(node("p","Promoter challenges open in competitive Week 1, when preparation closes.","ppw-business-muted"));
   }else if(view.canEdit&&view.eligible.length){
    const form=node("div","","ppw-business-filters");
    const select=(label:string,options:readonly {value:string;label:string}[])=>{
     const choice={value:options[0]!.value};
     form.append(createChoiceDialog(label,choice.value,options,value=>{choice.value=value;},false,true));
     return choice;
    };
    const opponent=select("Rival promotion",view.eligible.map(p=>({value:p.id,label:p.name})));
    const metric=select("Compare",CHALLENGE_METRICS.map(value=>({value,label:CHALLENGE_LABELS[value]})));
    const forfeit=select("Forfeit",[{value:"",label:"No forfeit"},
     ...Object.entries(FORFEITS).map(([value,item])=>({value,label:item.label}))]);
    form.append(button("Preview invitation",()=>{
     const target=view.eligible.find(p=>p.id===opponent.value);
     if(!target)return;
     const selected=metric.value as ChallengeMetric;
     const stake=(forfeit.value||null) as Forfeit|null;
     const preview=ratingsChallengePreview(view.name,target.name,selected,(view.year-1)*52+view.week-1,stake);
     void submit({kind:"INVITE",opponentId:target.id,metric:selected,preview,...(stake?{forfeit:stake}:{})},preview,"Send invitation");
    }));
    controls.append(form);
   }else if(!view.eligible.length)controls.append(node("p","Another human-managed promotion can accept a challenge.","ppw-business-muted"));
   else if(!view.canEdit)controls.append(node("p","Challenges reopen with the next booking window.","ppw-business-muted"));
   for(const group of ["Invitations","Active challenges","History"]){
    const rows=view.rows.filter(row=>(row.status==="INVITED"?"Invitations":row.status==="ACTIVE"?"Active challenges":"History")===group);
    if(rows.length)archive.append(node("h3",group));
    for(const row of rows){
    const card=node("article","","ppw-business-choice");
    card.append(node("h4",row.challenger+" vs "+row.opponent),
     node("p",row.preview,"ppw-business-muted"));
    const state={INVITED:"Awaiting acceptance",ACTIVE:"In progress",DECLINED:"Declined",
     EXPIRED:"Invitation expired",SETTLED:"Completed",VOID:"Void · insufficient shows"}[row.status];
    card.append(node("strong",state));
    if(row.status==="SETTLED"||row.status==="VOID"){
     card.append(node("p",row.challenger+" · "+(row.challengerAverage??"—")+" ("+row.challengerCount+" shows)"),
      node("p",row.opponent+" · "+(row.opponentAverage??"—")+" ("+row.opponentCount+" shows)"));
     if(row.status==="SETTLED")card.append(node("p",row.challengerAverage===row.opponentAverage?"Tie":
      (row.challengerAverage!>row.opponentAverage!?row.challenger:row.opponent)+" wins"));
    }
    archive.append(card);
    if(view.canEdit&&row.status==="INVITED"&&row.opponentId===view.promotionId){
     const actions=(["ACCEPT","DECLINE"] as const).map(kind=>{
      const label=kind==="ACCEPT"?"Accept challenge":"Decline challenge";
      return {label,run:()=>void submit({kind,challengeId:row.id,preview:row.preview},row.preview,label)};
     });
     for(const action of actions)card.append(button(action.label,action.run));
     const currentWeek=(view.year-1)*52+view.week-1;
     if(launch&&row.startWeek>currentWeek&&view.eligible.some(p=>p.id===row.challengerId)){
      launch.show(card,{id:"challenge:"+row.id,kind:"challenge",label:"Promoter challenge",title:row.challenger,
       description:row.preview,actions,artwork:()=>createPromotionLogo(promotionBrand(row.challenger).key,100)});
     }
    }
    }
   }
  }catch(error){
   messages.textContent=error instanceof Error?error.message:"Challenge unavailable.";
  }finally{launch?.finish();}
 };
 const load=button("Open challenges",()=>{
  load.remove();
  void refresh(true);
 });
 controls.append(load);
 return section;
}
