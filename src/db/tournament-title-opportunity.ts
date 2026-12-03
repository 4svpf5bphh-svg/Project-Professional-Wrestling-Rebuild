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
   ON (t.tournament_id,t.championship_id,t.winner_person_id)=(x.id,x.championship,x.challenger)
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
  WHERE (world_id,promotion_id,tournament_id,championship_id,winner_person_id)=($1,$2,$3,$4,$5)
   AND status='COMPLETE' AND contract_prize AND opportunity_redeemed_show_id IS NULL
   AND $6 BETWEEN opportunity_expires_week-${TITLE_OPPORTUNITY_WEEKS}+1 AND opportunity_expires_week
  RETURNING tournament_id`,
 [scope.worldId,scope.promotionId,opportunity.id,opportunity.championshipId,opportunity.challengerId,
  weekIndex,scope.showId,slotId]);
 if(redeemed.length!==1)throw new Error("The tournament title opportunity is unavailable for this match");
}
