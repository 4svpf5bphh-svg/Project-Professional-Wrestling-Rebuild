import {canAcceptTerms,marketWeeklyValue,validateOfferTerms,type OfferTerms} from "../domain/contract-economics.js";
import {readContractCandidate} from "./manual-contract-offers.js";
import {applyWorldCommand,canonicalCommandFingerprint} from "./world-commands.js";
import {settleSealedCommercialOffers} from "./sealed-commercial-market.js";
import {settleSealedStaffOffers} from "./sealed-staff-market.js";
import {unsuspendedSql} from "./world-access-authorization.js";
import type {TransactionPool} from "./transaction.js";

export type FoundingGuest={id:string;name:string;division:"MEN"|"WOMEN";terms:OfferTerms};
export type FoundingOffice={
 guests:(FoundingGuest&{popularity?:number;inRingQuality?:number})[];
 guestId:string|null;bonus:number;weeklyCost:number;pending:number;
 commercialPending?:("BROADCAST"|"SPONSOR")[];commercialSigned?:("BROADCAST"|"SPONSOR")[];
 pendingStaff?:number;
};
export function callInFavour(pool:TransactionPool,input:{
 worldId:string;playerId:string;promotionId:string;personId:string;expectedRevision:number;requestId:string
}){
 const {worldId,playerId,promotionId,personId}=input;
 return applyWorldCommand(pool,{...input,commandType:"CALL_IN_FAVOUR",requiresOpenWeek:true,
  requestFingerprint:canonicalCommandFingerprint({promotionId,personId}),
  async execute(tx){
   const [row]=await tx.query<{guests:FoundingGuest[];character:string}>(`
    SELECT f.guests,r.character FROM ppw_founding_promotions f
    JOIN ppw_worlds w USING(world_id)
    JOIN ppw_promotion_controls c USING(world_id,promotion_id,player_id,tenure_id)
    JOIN ppw_memberships m USING(world_id,player_id)
    JOIN ppw_right_hand_preferences r USING(world_id,promotion_id,player_id)
    WHERE f.world_id=$1 AND f.promotion_id=$2 AND f.player_id=$3 AND c.active
     AND m.status='ACTIVE' AND w.preparation_week IS NOT NULL AND f.guest_id IS NULL
     AND ${unsuspendedSql("c.world_id","c.player_id")}`,[worldId,promotionId,playerId]);
   const guest=row?.guests.find(g=>g.id===personId);
   if(!row||!guest)throw Error("Choose your Right Hand and an available founding guest during preparation.");
   const {person,commitments,status}=await readContractCandidate(tx,worldId,personId);
   const terms=guest.terms;
   validateOfferTerms(terms,0);
   if(status!=="ACTIVE"||commitments.length||canAcceptTerms(person,terms,commitments,0)||
    marketWeeklyValue(person)!==terms.appearanceFee)throw Error("This guest is no longer available on these terms.");
   const contractId="favour:"+promotionId+":"+personId;
   const signed=await tx.query(`
    WITH paid AS (
     UPDATE ppw_promotions SET cash=cash-$5 WHERE world_id=$1 AND promotion_id=$2
      AND lifecycle='ACTIVE' AND administration_since_week IS NULL AND cash>=$5
      AND NOT EXISTS(SELECT FROM ppw_contract_offers WHERE world_id=$1 AND person_id=$3 AND status='PENDING')
      AND NOT EXISTS(SELECT FROM ppw_medical_absences WHERE world_id=$1 AND person_id=$3 AND status='ACTIVE')
     RETURNING promotion_id
    ), booked AS (
     UPDATE ppw_founding_promotions f SET guest_id=$3 FROM paid
     WHERE f.world_id=$1 AND f.promotion_id=paid.promotion_id AND f.guest_id IS NULL
     RETURNING f.promotion_id
    ), signed AS (
     INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,family,status,
      remaining_dates,start_week_index,expires_week_index,date_entitlement,weekly_guarantee,
      appearance_fee,signing_bonus,role_expectation,creative_control)
     SELECT $1,$4,$3,promotion_id,'LIMITED_NON_EXCLUSIVE','SIGNED',3,0,5,3,$6,$7,$5,
      'SPECIAL_ATTRACTION','NONE' FROM booked RETURNING promotion_id
    )
    INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
    SELECT $1,1,1,'FOUNDING_FAVOUR_SIGNED',jsonb_build_object('promotionId',promotion_id,
     'personId',$3::text,'amount',$5::bigint,'adviser',$8::text,'contractId',$4::text)
    FROM signed RETURNING event_id`,[worldId,promotionId,personId,contractId,terms.signingBonus,
     terms.weeklyGuarantee,terms.appearanceFee,row.character]);
   if(!signed.length)throw Error("Check guest availability and your signing budget.");
   return {contractId,personId,terms};
  }
 });
}

/** Both setup periods precede index zero. Only the two founders incur preparation
 * costs. The guest's six weekly guarantees begin with their competitive term. */
export function advancePreparation(pool:TransactionPool,worldId:string,week:number,expectedRevision:number){
 if(week!==1&&week!==2)throw Error("Invalid preparation week");
 return applyWorldCommand(pool,{worldId,playerId:"system",requestId:"founding-preparation:"+week,
  expectedRevision,commandType:"ADVANCE_PREPARATION",
  async execute(tx){
   const [state]=await tx.query<{ready:number;taken:string[]}>(`
    -- Both seats must have been claimed. A later suspension ends eligibility for
    -- further choices without stranding the operator in preparation.
    SELECT (SELECT count(*)::integer FROM ppw_founding_promotions f
     WHERE f.world_id=w.world_id AND f.tenure_id IS NOT NULL) AS ready,
     ARRAY(SELECT offer_code FROM ppw_commercial_deals WHERE world_id=w.world_id AND status='ACTIVE') AS taken
    FROM ppw_worlds w WHERE w.world_id=$1 AND w.preparation_week=$2 AND w.phase='OPEN'`,[worldId,week]);
   if(state?.ready!==2)throw Error("Refresh Home and check both founding managers have claimed their companies.");
   const paid=await tx.query(`
    WITH costs AS (
     SELECT f.promotion_id,coalesce((SELECT sum(weekly_guarantee) FROM ppw_contracts c
      WHERE c.world_id=f.world_id AND c.promotion_id=f.promotion_id AND c.status='SIGNED'
       AND 0 BETWEEN start_week_index AND expires_week_index AND c.person_id IS DISTINCT FROM f.guest_id),0)::bigint wages,
      coalesce((SELECT sum(weekly_salary) FROM ppw_staff_employments s WHERE s.world_id=f.world_id
       AND s.promotion_id=f.promotion_id AND status='ACTIVE' AND 0 BETWEEN start_week_index AND expires_week_index),0)::bigint staff
     FROM ppw_founding_promotions f WHERE f.world_id=$1
    ), debits AS (
     UPDATE ppw_promotions p SET cash=cash-weekly_fixed_overhead-costs.wages-costs.staff
     FROM costs WHERE p.world_id=$1 AND p.promotion_id=costs.promotion_id AND p.lifecycle='ACTIVE'
     RETURNING p.promotion_id,weekly_fixed_overhead,costs.wages,costs.staff
    )
    INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
    SELECT $1,1,1,'FOUNDING_PREPARATION_PAID',jsonb_build_object('preparationWeek',$2::int,
     'promotionId',promotion_id,'fixedOverhead',weekly_fixed_overhead,'guarantees',wages,
     'staffCost',staff,'amount',weekly_fixed_overhead+wages+staff) FROM debits RETURNING event_id`,[worldId,week]);
   if(paid.length!==2)throw Error("Incomplete preparation payroll");
   if(week===2){
    await settleSealedCommercialOffers(tx,worldId,1,1,new Set(state.taken),new Map(),true);
    await settleSealedStaffOffers(tx,worldId,1,1,true);
   }
   await tx.query(`UPDATE ppw_worlds SET preparation_week=$2,next_lock_at=clock_timestamp()+interval '1 day'
    WHERE world_id=$1`,[worldId,week===1?2:null]);
   return {completedPreparation:week};
  }
 });
}
