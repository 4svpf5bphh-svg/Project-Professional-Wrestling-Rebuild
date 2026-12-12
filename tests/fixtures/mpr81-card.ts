import {randomUUID} from "node:crypto";
import type {Page} from "@playwright/test";
import {promotionId} from "./milestone8-local-world.js";

/** Author three legal slots through the same signed command as the wizard. */
export async function saveComparisonCard(page:Page,origin:string,worldId:string){
 const headers={origin,"x-ppw-csrf":(await (await page.request.get(origin+"/api/session")).json()).csrfToken};
 const command=async(method:string,fields:Record<string,unknown>={})=>
  (await page.request.post(origin+"/api/card",{headers,data:{method,worldId,promotionId,showId:"tv-1",...fields}})).json();
 const draft=await command("load");
 const person=(personId:string)=>({personId,contractId:"deal-"+personId});
 const participants=["alex-shelley","chris-sabin"].map(person);
 const result=await command("save",{requestId:randomUUID(),expectedRevision:draft.worldRevision,
  runningOrder:["speech","opener","fallout"],matches:[{slotId:"opener",payload:{
   matchType:"SINGLES",family:"INDIVIDUAL",participants,
   sides:participants.map((p,index)=>({sideId:index?"B":"A",participants:[p]})),
   scriptedWinnerSide:"B",plannedFinish:"CLEAN_PIN",intent:"COMPETITIVE",plannedLengthMinutes:17}}],
  segments:[{slotId:"speech",payload:{kind:"PROMO",actorIds:["samoa-joe"],targetIds:[],outcome:"HAPPENS",
   participants:[person("samoa-joe")],durationMinutes:6,programmeId:draft.programmes[0].programmeId,
   scene:{location:"IN_RING",visual:"NONE",purpose:"REVEAL_MOTIVATION"},
   creativeBeat:{kind:"PROMO",purpose:"STATEMENT_OF_INTENT"}}},
   {slotId:"fallout",payload:{kind:"POST_MATCH_ASSAULT",outcome:"HAPPENS",durationMinutes:4,
    actorIds:["chris-sabin"],targetIds:["alex-shelley"],participants:[...participants].reverse(),
    sourceMatchSlotId:"opener",creativeBeat:{kind:"POST_MATCH_ASSAULT",ending:"VICTIM_FIGHTS_BACK"}}}]});
 if(result.status!=="APPLIED")throw Error(result.error??"Comparison card rejected");
}
