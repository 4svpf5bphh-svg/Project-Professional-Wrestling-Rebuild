import type {CompletedShowReceipt} from "../domain/completed-show-receipt.js";
import {isDecisiveChampionshipFinish} from "../domain/championship-finish.js";
import type {SqlRows} from "./world-operations.js";

export const TITLE_OPPORTUNITY_WEEKS=12;

type Scope={worldId:string;promotionId:string;showId:string};
type Opportunity={id:string;championshipId:string;challengerId:string};

/** Optional on the booked singles contest. Legacy earned matches still use
 * the ordinary title rules and carry no tournament contract metadata. */
export async function assertTitleOpportunities(tx:SqlRows,scope:Scope,
 weekIndex:number,opportunities:readonly Opportunity[]){
 if(!opportunities.length)return;
 const ids=opportunities.map(o=>o.id);
 if(ids.length!==new Set(ids).size)throw new Error("A title opportunity can be redeemed only once");
 const eligible=await tx.query<{tournament_id:string}>(`
  SELECT t.tournament_id FROM ppw_tournaments t
  JOIN unnest($3::text[],$4::text[],$5::text[]) x(id,championship,challenger)
   ON (t.tournament_id,t.championship_id,coalesce(t.opportunity_holder_id,t.winner_person_id))=(x.id,x.championship,x.challenger)
  WHERE (t.world_id,t.promotion_id)=($1,$2) AND t.status='COMPLETE' AND t.contract_prize
   AND $6 BETWEEN t.opportunity_expires_week-${TITLE_OPPORTUNITY_WEEKS}+1 AND t.opportunity_expires_week
   AND t.opportunity_redeemed_show_id IS NULL`,
 [scope.worldId,scope.promotionId,ids,opportunities.map(o=>o.championshipId),
  opportunities.map(o=>o.challengerId),weekIndex]);
 if(eligible.length!==ids.length)throw new Error("The tournament title opportunity is unavailable for this match");
}

export async function redeemTitleOpportunity(tx:SqlRows,scope:Scope,
 weekIndex:number,opportunity:Opportunity,slotId:string){
 const redeemed=await tx.query(`
  UPDATE ppw_tournaments SET opportunity_redeemed_show_id=$7,opportunity_redeemed_slot_id=$8
  WHERE (world_id,promotion_id,tournament_id,championship_id,coalesce(opportunity_holder_id,winner_person_id))=($1,$2,$3,$4,$5)
   AND status='COMPLETE' AND contract_prize AND opportunity_redeemed_show_id IS NULL
   AND $6 BETWEEN opportunity_expires_week-${TITLE_OPPORTUNITY_WEEKS}+1 AND opportunity_expires_week
  RETURNING tournament_id`,
 [scope.worldId,scope.promotionId,opportunity.id,opportunity.championshipId,opportunity.challengerId,
  weekIndex,scope.showId,slotId]);
 if(redeemed.length!==1)throw new Error("The tournament title opportunity is unavailable for this match");
}

type Defence={id:string;slotId:string;people:readonly string[]};

export async function titleOpportunityDefenders(tx:SqlRows,scope:Scope,weekIndex:number,
 defences:readonly Defence[]){
 if(!defences.length)return new Map<string,string>();
 const ids=defences.map(d=>d.id);
 const holders=await tx.query<{id:string;holder:string}>(`
  SELECT t.tournament_id AS id,coalesce(t.opportunity_holder_id,t.winner_person_id) AS holder
  FROM ppw_tournaments t WHERE (t.world_id,t.promotion_id)=($1,$2) AND t.tournament_id=ANY($3::text[])
   AND t.status='COMPLETE' AND t.contract_prize AND t.opportunity_redeemed_show_id IS NULL
   AND $4 BETWEEN t.opportunity_expires_week-${TITLE_OPPORTUNITY_WEEKS}+1 AND t.opportunity_expires_week`,
 [scope.worldId,scope.promotionId,ids,weekIndex]);
 const byId=new Map(holders.map(h=>[h.id,h.holder]));
 if(defences.some(defence=>!defence.people.includes(byId.get(defence.id)??"")))
  throw new Error("A title opportunity defence must include its current holder");
 return byId;
}

export async function settleTitleOpportunityDefences(tx:SqlRows,receipt:CompletedShowReceipt,
 defences:readonly Defence[]){
 if(!defences.length)return;
 const weekIndex=(receipt.year-1)*52+receipt.week-1;
 const holders=await titleOpportunityDefenders(tx,receipt,weekIndex,defences);
 const transfers=defences.flatMap(defence=>{
  const bout=receipt.matches.find(match=>match.matchId===defence.slotId);
  if(!bout)throw new Error("Title opportunity defence lacks a certified match");
  const winner=bout.actualWinnerSide==="A"?defence.people[0]:bout.actualWinnerSide==="B"?defence.people[1]:null;
  if(!winner||winner===holders.get(defence.id)||!isDecisiveChampionshipFinish(bout.actualFinish))return [];
  return [{id:defence.id,winner}];
 });
 if(!transfers.length)return;
 const updated=await tx.query(`
  UPDATE ppw_tournaments t SET opportunity_holder_id=x.winner
  FROM jsonb_to_recordset($3::jsonb) x(id text,winner text)
  WHERE (t.world_id,t.promotion_id,t.tournament_id)=($1,$2,x.id)
   AND t.contract_prize AND t.opportunity_redeemed_show_id IS NULL
  RETURNING t.tournament_id`,[receipt.worldId,receipt.promotionId,JSON.stringify(transfers)]);
 if(updated.length!==transfers.length)throw new Error("Title opportunity defence could not settle");
}
