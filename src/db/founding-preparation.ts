import type {RosterBalance} from "../domain/roster-balance.js";
import {dailyDeadlineSql,dailyReopeningSql} from "./daily-lock.js";
import {publishAiMediaPlays} from "./promoter-media-plays.js";
import {canAcceptTerms,marketWeeklyValue,validateOfferTerms,type OfferTerms} from "../domain/contract-economics.js";
import {premiumFavourTerms} from "../domain/founding-favour.js";
import {readContractCandidate,settleFoundingRecruitment} from "./manual-contract-offers.js";
import {applyWorldCommand,canonicalCommandFingerprint} from "./world-commands.js";
import {negotiateCommercialMarket} from "./weekly-commercial-settlement.js";
import {queueAiMarketBids} from "./ai-market-bids.js";
import {settleAiStaffCoverage} from "./ai-staff-coverage.js";
import {settleSealedStaffOffers} from "./sealed-staff-market.js";
import {recordOpeningNight} from "./opening-night.js";
import {unsuspendedSql} from "./world-access-authorization.js";
import type {TransactionPool} from "./transaction.js";

export type FoundingGuest={id:string;name:string;division:"MEN"|"WOMEN";terms:OfferTerms;
 homeContractId?:string;homePromotion?:string;market?:number;recognition?:number};
export type FoundingOffice={
 guests:(FoundingGuest&{popularity?:number;inRingQuality?:number})[];
 guestId:string|null;bonus:number;weeklyCost:number;pending:number;
 commercialPending?:("BROADCAST"|"SPONSOR")[];commercialSigned?:("BROADCAST"|"SPONSOR")[];
 pendingStaff?:number;rosterBalance?:RosterBalance[];
};
export function callInFavour(pool:TransactionPool,input:{
 worldId:string;playerId:string;promotionId:string;personId:string;expectedRevision:number;requestId:string
}){
 const {worldId,playerId,promotionId,personId}=input;
 return applyWorldCommand(pool,{...input,commandType:"CALL_IN_FAVOUR",requiresOpenWeek:true,
  requestFingerprint:canonicalCommandFingerprint({promotionId,personId}),
  async execute(tx){
   const [row]=await tx.query<{guest:FoundingGuest;character:string}>(`
    SELECT offer.guest,r.character FROM ppw_founding_promotions f
    JOIN ppw_worlds w USING(world_id)
    JOIN ppw_promotion_controls c USING(world_id,promotion_id,player_id,tenure_id)
    JOIN ppw_memberships m USING(world_id,player_id)
    JOIN ppw_right_hand_preferences r USING(world_id,promotion_id,player_id)
    CROSS JOIN LATERAL jsonb_array_elements(f.guests) AS offer(guest)
    WHERE offer.guest->>'id'=$4 AND f.world_id=$1 AND f.promotion_id=$2 AND f.player_id=$3 AND c.active
     AND m.status='ACTIVE' AND w.preparation_week IS NOT NULL AND f.guest_id IS NULL
     AND ${unsuspendedSql("c.world_id","c.player_id")}`,[worldId,promotionId,playerId,personId]);
   const guest=row?.guest;
   if(!row||!guest)throw Error("Choose your Right Hand and an available founding guest during preparation.");
   const {person,commitments,status}=await readContractCandidate(tx,worldId,personId);
   const terms=guest.terms;
   validateOfferTerms(terms,0);
   const market=marketWeeklyValue(person);
   const home=guest.homeContractId;
   const [incumbent]=commitments;
   const expected=premiumFavourTerms(market,terms.creativeControl);
   const valid=home
    ?commitments.length===1&&incumbent?.contractId===home&&incumbent.family==="EXCLUSIVE"&&
     incumbent.startWeekIndex<=0&&incumbent.expiresWeekIndex>=9&&guest.market===market&&
     canonicalCommandFingerprint(terms)===canonicalCommandFingerprint(expected)
    :!commitments.length&&!canAcceptTerms(person,terms,commitments,0)&&market===terms.appearanceFee;
   if(status!=="ACTIVE"||!valid)throw Error("This guest is no longer available on these terms.");
   const contractId="favour:"+promotionId+":"+personId;
   const signed=await tx.query(`
    WITH paid AS (
     UPDATE ppw_promotions SET cash=cash-$5 WHERE world_id=$1 AND promotion_id=$2
      AND lifecycle='ACTIVE' AND administration_since_week IS NULL AND cash>=$5
      AND ($12::text IS NULL OR EXISTS(SELECT 1 FROM ppw_contracts home
       JOIN ppw_promotions p ON (p.world_id,p.promotion_id)=(home.world_id,home.promotion_id)
       WHERE home.world_id=$1 AND home.contract_id=$12 AND home.person_id=$3
        AND home.promotion_id<>$2 AND p.lifecycle='ACTIVE' AND home.creative_control=$11))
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
      appearance_fee,signing_bonus,role_expectation,creative_control,founding_home_contract_id)
     SELECT $1,$4,$3,promotion_id,'LIMITED_NON_EXCLUSIVE','SIGNED',$10,0,$9,$10,$6,$7,$5,
      'SPECIAL_ATTRACTION',$11,$12 FROM booked RETURNING promotion_id
    )
    INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
    SELECT $1,1,1,'FOUNDING_FAVOUR_SIGNED',jsonb_build_object('promotionId',promotion_id,
     'personId',$3::text,'amount',$5::bigint,'adviser',$8::text,'contractId',$4::text)
    FROM signed RETURNING event_id`,[worldId,promotionId,personId,contractId,terms.signingBonus,
     terms.weeklyGuarantee,terms.appearanceFee,row.character,terms.termWeeks-1,terms.dateEntitlement,
     terms.creativeControl,home??null]);
   if(!signed.length)throw Error("Check guest availability and your signing budget.");
   return {contractId,personId,terms};
  }
 });
}

/** Preparation precedes index zero. A legacy save in period 2 pays only
 * its remaining obligation. Only the founders incur preparation costs. Any guest guarantee begins with the competitive term. */
export function advancePreparation(pool:TransactionPool,worldId:string,week:number,expectedRevision:number,requireDeadline=false){
 if(week!==1&&week!==2)throw Error("Invalid preparation week");
 return applyWorldCommand(pool,{worldId,playerId:"system",requestId:"founding-preparation:"+week,
  expectedRevision,commandType:"ADVANCE_PREPARATION",
  async execute(tx){
   const [state]=await tx.query<{ready:number;seed:string;due:boolean}>(`
    -- Both seats must have been claimed. A later suspension ends eligibility for
    -- further choices without stranding the operator in preparation.
    SELECT (SELECT count(*)::integer FROM ppw_founding_promotions f
     WHERE f.world_id=w.world_id AND f.tenure_id IS NOT NULL) AS ready,
     w.next_lock_at<=clock_timestamp() AS due,
     w.seed::text AS seed
    FROM ppw_worlds w WHERE w.world_id=$1 AND w.preparation_week=$2 AND w.phase='OPEN'`,[worldId,week]);
   if(state?.ready!==2)throw Error("Refresh Home and check both founding managers have claimed their companies.");
   if(requireDeadline&&!state.due)throw Error("World deadline not reached");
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
   await negotiateCommercialMarket(tx,worldId,1,1,true);
   await settleSealedStaffOffers(tx,worldId,1,1,true);
   await settleFoundingRecruitment(tx,worldId);
   await settleAiStaffCoverage(tx,worldId,1,1,state.seed,true);
   if(await queueAiMarketBids(tx,worldId,-1,state.seed,true))await settleFoundingRecruitment(tx,worldId,true);
   await recordOpeningNight(tx,worldId);
   await publishAiMediaPlays(tx,worldId,state.seed,-1);
   await tx.query(`UPDATE ppw_worlds SET preparation_week=NULL,
     booking_opens_at=CASE WHEN daily_lock THEN ${dailyReopeningSql()} END,
     next_lock_at=CASE WHEN daily_lock THEN ${dailyDeadlineSql} ELSE clock_timestamp()+interval '1 day' END
    WHERE world_id=$1`,[worldId]);
   return {completedPreparation:week};
  }
 });
}
