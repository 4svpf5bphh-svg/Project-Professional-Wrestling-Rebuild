/** The exclusive exception is valid only for the exact incumbent agreement.
 * It is used in event booking and settlement, never in market validation. */
export function foundingHomeActiveSql(contract:string,week:string){
 return `(${contract}.founding_home_contract_id IS NULL OR EXISTS(
  SELECT 1 FROM ppw_contracts home
  JOIN ppw_promotions p ON (p.world_id,p.promotion_id)=(home.world_id,home.promotion_id)
  WHERE home.world_id=${contract}.world_id AND home.contract_id=${contract}.founding_home_contract_id
   AND home.person_id=${contract}.person_id AND home.promotion_id<>${contract}.promotion_id
   AND home.family='EXCLUSIVE' AND home.status='SIGNED' AND p.lifecycle='ACTIVE'
   AND ${week} BETWEEN home.start_week_index AND home.expires_week_index))`;
}

export function otherExclusiveSql(contract:string,other:string){
 return `${other}.contract_id IS DISTINCT FROM ${contract}.founding_home_contract_id`;
}

export function foundingGuestOnCardSql(contract:string,promotion:string){
 return `(${contract}.founding_home_contract_id IS NOT NULL AND ${contract}.promotion_id=${promotion})`;
}

export function cardSlotAppearanceSql(payload:string,person:string){
 return `(coalesce(${payload}->>'kind','')<>'VIDEO_PACKAGE' AND (
  (${payload}->'participants' @> jsonb_build_array(jsonb_build_object('personId',${person}))
   AND NOT (coalesce(${payload}->>'kind','') IN ('PROMO','INTERVIEW','CHALLENGE')
    AND coalesce(${payload}->>'targetPresence','')<>'ON_SCREEN'
    AND coalesce(${payload}->'targetIds','[]'::jsonb) ? ${person}))
  OR (${payload}->'interference'->>'personId'=${person} AND ${payload}->'interference' ? 'contractId')))`;
}

/** An existing confirmed card wins. One clear travel day separates home
 * and guest bookings. The bounded date window also includes Sunday/Monday. */
export function foundingGuestConflictSql(world:string,person:string,week:string,show:string){
 return `CASE WHEN (${week}) BETWEEN 0 AND 10 THEN EXISTS (
   SELECT 1 FROM ppw_contracts permit
   JOIN ppw_booking_drafts target ON target.world_id=permit.world_id AND target.draft_id=${show}
   JOIN ppw_booking_drafts other ON other.world_id=target.world_id
   JOIN ppw_card_slots slot ON (slot.world_id,slot.draft_id)=(other.world_id,other.draft_id)
   WHERE permit.world_id=${world} AND permit.person_id=${person}
    AND permit.founding_home_contract_id IS NOT NULL AND permit.status IN ('SIGNED','EXPIRED')
    AND other.draft_id<>target.draft_id
    AND other.year=1 AND other.week BETWEEN greatest(1,target.week-1) AND target.week+1
    AND (other.status='SUBMITTED' OR (other.status='DRAFT' AND other.lock_ready_fingerprint IS NOT NULL))
    AND (target.promotion_id=permit.promotion_id OR other.promotion_id=permit.promotion_id)
    AND abs((other.week-target.week)*7+other.show_day-target.show_day)<=
     CASE WHEN other.promotion_id=target.promotion_id THEN 0 ELSE 1 END
    AND ${cardSlotAppearanceSql("slot.payload",person)}
  ) ELSE false END`;
}

/** Project only booking blockers, never the other card's identity or cast. */
export function foundingSlotConflictSql(world:string,show:string,week:string,payload:string){
 return `((${week}) BETWEEN 0 AND 10 AND EXISTS (
  SELECT 1 FROM ppw_contracts f WHERE f.world_id=${world}
   AND f.founding_home_contract_id IS NOT NULL AND f.status IN ('SIGNED','EXPIRED')
   AND ${cardSlotAppearanceSql(payload,"f.person_id")}
   AND ${foundingGuestConflictSql(world,"f.person_id",week,show)}
 ))`;
}

export function foundingSlotUsesGuestSql(world:string,promotion:string,payload:string){
 return `EXISTS(SELECT 1 FROM ppw_contracts f WHERE f.world_id=${world} AND f.promotion_id=${promotion}
  AND f.founding_home_contract_id IS NOT NULL AND ${cardSlotAppearanceSql(payload,"f.person_id")})`;
}

/** Confirmed uses are provisional. Actual dates are charged by the existing
 * show settlement, which leaves cancelled and unplayed dates unspent. */
export function foundingDateUnavailableSql(contract:string,show:string){
 return `CASE WHEN ${contract}.founding_home_contract_id IS NOT NULL THEN
  ${contract}.remaining_dates <= (
   SELECT count(*) FROM ppw_booking_drafts other
   WHERE other.world_id=${contract}.world_id AND other.promotion_id=${contract}.promotion_id
    AND other.year=1 AND other.week BETWEEN 1 AND 10 AND other.draft_id<>${show}
    AND (other.status='SUBMITTED' OR (other.status='DRAFT' AND other.lock_ready_fingerprint IS NOT NULL))
    AND NOT EXISTS (SELECT 1 FROM ppw_show_resolutions r
     WHERE (r.world_id,r.show_id)=(other.world_id,other.draft_id))
    AND EXISTS (SELECT 1 FROM ppw_card_slots slot
     WHERE (slot.world_id,slot.draft_id)=(other.world_id,other.draft_id)
      AND ${cardSlotAppearanceSql("slot.payload",`${contract}.person_id`)}
      AND (slot.payload->'participants' @>
       jsonb_build_array(jsonb_build_object('contractId',${contract}.contract_id))))
  ) ELSE false END`;
}
