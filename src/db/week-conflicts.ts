import {foundingHomeActiveSql,otherExclusiveSql,foundingGuestConflictSql} from "./founding-guest-rights.js";
import {incidentRestrictedSql} from "./backstage-incident-availability.js";
import {jointContractRightSql} from "./shared-supershow.js";
import {guestRightExistsSql,guestRightSql} from "./talent-sharing.js";
import {noRegularShowRequiredSql,premiumOnlyWeekSql} from "./premium-only-week.js";
import type {SqlRows} from "./world-operations.js";
import {createHash} from "node:crypto";
import {appearancesFromSlots,exileRestrictedAppearances} from "../domain/card-participants.js";
import {uniqueShowAppearances} from "../domain/appearance-policy.js";
import type {ResourceClaim} from "../domain/resource-arbitration.js";
import {verifyFactionWarRosters} from "./faction-development.js";
import {normalizeBookableMatch} from "../domain/bookable-match.js";

export type WeekBlockerCode =
  | "MISSING_SHOW" | "MISSING_SCHEDULE" | "EMPTY_CARD" | "INVALID_CARD"
  | "VENUE_DAY_CONFLICT" | "WRESTLER_DAY_CONFLICT"
  | "VENUE_UNAVAILABLE" | "WRESTLER_UNAVAILABLE"
  | "CONTRACT_UNAVAILABLE" | "WRESTLER_WEEK_CAPACITY" | "FOUNDING_GUEST_TRAVEL_CONFLICT";
export interface WeekBlocker {
  code:WeekBlockerCode;
  promotionIds:string[];
  showIds:string[];
  resourceId?:string;
  day?:number;
}
export interface WeekConflictReport {
  year:number; week:number; activePromotions:number; submittedShows:number;
  inspectedSlots:number; blockers:WeekBlocker[];
  /** Internal server-only arbitration inputs, never a player read model. */
  worldSeed:string;arbitrationClaims:ResourceClaim[];
  /** Unsettled uses of each signed deal, including shared parent deals. */
  reservedContractDates:Map<string,number>;
  foundingGuestShows?:Map<string,Set<string>>;
  /** Hash over all current-week card/venue/contract evidence, not claims only. */
  stateFingerprint:string;
  /** Strict schedule, venue registry, signed date entitlement and capacity
   * checks; NOT creative approvals or future AI/staff show fallbacks. */
  provisionalClear:boolean;sharedPending:boolean;
}

/** Read-only server-side inspection. Must be called inside the trusted World
 * transaction, holding the World row lock. Never expose other promotions'
 * confidential cards in a player-facing response.
 *
 * At most four indexed, bounded queries after the World clock lookup.
 * This runs at weekly resolution, never per player/promotion screen.
 */
export async function inspectWeekConflicts(tx:SqlRows,worldId:string):Promise<WeekConflictReport> {
  if(!worldId || worldId.length>200) throw new Error("Invalid World");
  const states=await tx.query<{year:number;week:number;phase:string;seed:string|number;shared_pending:boolean}>(
    `SELECT year,week,phase,seed,EXISTS(SELECT 1 FROM ppw_shared_supershows joint
     WHERE joint.world_id=w.world_id AND joint.year=w.year AND joint.week=w.week
      AND joint.status='NEGOTIATING') AS shared_pending
    FROM ppw_worlds w WHERE world_id=$1 FOR UPDATE`,[worldId],
  );
  if(states.length!==1 || states[0]!.phase!=="RESOLVING") throw new Error("World is not resolving");
  const {year,week}=states[0]!;
  const worldSeed=String(states[0]!.seed);
  if(!Number.isSafeInteger(year)||year<1 || !Number.isSafeInteger(week)||week<1||week>52)
    throw new Error("Invalid World clock");
  const promotions=await tx.query<{
    promotion_id:string;draft_id:string|null;booking_class:"REGULAR"|"PREMIUM"|null;show_day:number|null;venue_id:string|null;already_resolved:boolean;already_completed:boolean;recurring_ai:boolean;fixed_broadcast_day:number|null;premium_only_week:boolean;no_regular_required:boolean;
  }>(
    `SELECT p.promotion_id,(${premiumOnlyWeekSql("p")}) AS premium_only_week, CASE WHEN d.booking_class = 'REGULAR' THEN false
              ELSE (${noRegularShowRequiredSql()}) END AS no_regular_required,
            d.draft_id,d.booking_class,d.show_day,d.venue_id,
            CASE WHEN d.booking_class='REGULAR' THEN (
             SELECT terms.airing_day FROM ppw_commercial_deals terms
             WHERE terms.world_id=d.world_id AND terms.promotion_id=d.promotion_id
              AND terms.kind='BROADCAST' AND terms.status='ACTIVE'
              AND (($2::integer-1)*52+$3::integer-1) BETWEEN terms.start_week_index AND terms.end_week_index
             LIMIT 1) END AS fixed_broadcast_day,
            d.booking_origin='AI' AND d.booking_class='REGULAR' AS recurring_ai,
            (r.show_id IS NOT NULL) AS already_resolved,
            (done.show_id IS NOT NULL) AS already_completed
       FROM ppw_promotions p LEFT JOIN ppw_booking_drafts d
         ON d.world_id=p.world_id AND d.promotion_id=p.promotion_id
           AND d.year=$2 AND d.week=$3 AND d.status='SUBMITTED'
       LEFT JOIN ppw_show_resolutions r ON r.world_id=d.world_id
         AND r.show_id=d.draft_id AND r.resolved_week_index=(($2::integer-1)*52+$3::integer-1)
       LEFT JOIN ppw_completed_shows done ON done.world_id=d.world_id
         AND done.show_id=d.draft_id AND done.promotion_id=p.promotion_id
         AND done.year=$2 AND done.week=$3
      WHERE p.world_id=$1 AND p.lifecycle='ACTIVE' AND NOT EXISTS (SELECT 1 FROM ppw_playtest_dark_weeks off_week
  WHERE off_week.world_id=p.world_id
   AND off_week.promotion_id=p.promotion_id
   AND off_week.year=$2 AND off_week.week=$3)
      ORDER BY p.promotion_id,d.booking_class DESC LIMIT 257`,
    [worldId,year,week],
  );
  if(promotions.length>256) throw new Error("World has too many submitted shows for weekly inspection");
  const activePromotionIds=new Set(promotions.map(p=>p.promotion_id));
  const coveredPromotionIds=new Set(promotions.filter(p=>p.no_regular_required||p.booking_class==="REGULAR"||
    (p.booking_class==="PREMIUM"&&p.premium_only_week)).map(p=>p.promotion_id));
  const slots=await tx.query<{draft_id:string;slot_id:string;position:number;kind:string;payload:unknown}>(
    `SELECT s.draft_id,s.slot_id,s.position,s.kind,s.payload FROM ppw_card_slots s
        JOIN ppw_booking_drafts d ON d.world_id=s.world_id AND d.draft_id=s.draft_id
        JOIN ppw_promotions p ON p.world_id=d.world_id AND p.promotion_id=d.promotion_id
       WHERE d.world_id=$1 AND d.year=$2 AND d.week=$3 AND d.status='SUBMITTED'
         AND p.lifecycle='ACTIVE'
       ORDER BY s.draft_id,s.position LIMIT 20001`,
    [worldId,year,week],
  );
  if(slots.length>20000) throw new Error("World card slots exceed weekly inspection capacity");
  const blockers:WeekBlocker[]=[];
  const slotMap=new Map<string,(typeof slots)[number][]>();
  for(const slot of slots) {
    const existing=slotMap.get(slot.draft_id)??[];
    existing.push(slot);
    slotMap.set(slot.draft_id,existing);
  }
  // A booking may be submitted early. Arrival order never resolves a conflict.
  const venues=new Map<string,{promotionId:string;showId:string;day:number;venueId:string}>();
  const wrestlers=new Map<string,{promotionId:string;showId:string;day:number;personId:string}>();
  const requested:Array<{promotionId:string;showId:string;day:number;personId:string;contractId:string;alreadyResolved:boolean;alreadyCompleted:boolean;requiresExileClearance:boolean;bookingClass:"REGULAR"|"PREMIUM"}>=[];
  const venuesNeeded=new Set<string>();
  const reservedContractDates=new Map<string,number>();
  const foundingGuestShows=new Map<string,Set<string>>();
  const arbitrationClaims:ResourceClaim[]=[];
  let venueEvidence:Array<{venue_id:string;status:string}>=[];
  let contractEvidence:Array<{
    promotion_id:string;person_id:string;contract_id:string;show_id:string;
    person_status:string|null;weekly_service_capacity:number|null;
    contract_status:string|null;family:string|null;guest_remaining:number|null;
    remaining_dates:number|null;expires_week_index:number|null;
    exclusive_elsewhere:boolean;
  }>=[];
  let submittedShows=0;
  for(const id of activePromotionIds){
    if(!coveredPromotionIds.has(id))
      blockers.push({code:"MISSING_SHOW",promotionIds:[id],showIds:[]});
  }
  for(const p of promotions){
    if(p.draft_id===null){
      continue;
    }
    const showId=p.draft_id;
    submittedShows++;
    if(p.show_day===null || !Number.isInteger(p.show_day)||p.show_day<1||p.show_day>7
      || typeof p.venue_id!=="string"||p.venue_id.trim().length===0){
      blockers.push({code:"MISSING_SCHEDULE",promotionIds:[p.promotion_id],showIds:[showId]});
    } else {
      venuesNeeded.add(p.venue_id);
      arbitrationClaims.push({kind:"VENUE",resourceId:p.venue_id,day:p.show_day,
        promotionId:p.promotion_id,showId,bookingClass:p.booking_class??"REGULAR",
        ...(p.fixed_broadcast_day!=null||p.recurring_ai?{fixedBroadcastDay:p.fixed_broadcast_day??p.show_day}:{})});
      const key=p.show_day+"\u0000"+p.venue_id;
      const prev=venues.get(key);
      if(prev && prev.showId!==showId) blockers.push({
        code:"VENUE_DAY_CONFLICT",promotionIds:[prev.promotionId,p.promotion_id],
        showIds:[prev.showId,showId],resourceId:p.venue_id,day:p.show_day,
      });
      else if(!prev) venues.set(key,{promotionId:p.promotion_id,showId,day:p.show_day,venueId:p.venue_id});
    }
    const bookedSlots=slotMap.get(showId)??[];
    if(!bookedSlots.length){blockers.push({code:"EMPTY_CARD",promotionIds:[p.promotion_id],showIds:[showId]});continue;}
    if(bookedSlots.length>100){blockers.push({code:"INVALID_CARD",promotionIds:[p.promotion_id],showIds:[showId]});continue;}
    let appearances:ReturnType<typeof uniqueShowAppearances>;
    let requiresExileClearance:Set<string>;
    try {
      appearances=uniqueShowAppearances(appearancesFromSlots(bookedSlots.map(slot=>slot.payload)));
      requiresExileClearance=new Set(bookedSlots.flatMap(slot=>slot.kind==="SEGMENT"?
        exileRestrictedAppearances(slot.payload):appearancesFromSlots([slot.payload])).map(a=>a.personId));
      if(appearances.length>100) throw new Error("Too many show appearances");
    }catch{
      blockers.push({code:"INVALID_CARD",promotionIds:[p.promotion_id],showIds:[showId]});
      continue;
    }
    // Before any show settles, stale affiliations are an actionable card blocker.
    // Do not re-check historical frozen affiliations after a same-week on-air exit.
    if(!promotions.some(show=>show.already_completed||show.already_resolved)){
      const wars=slots.filter(slot=>slot.draft_id===showId&&slot.kind==="MATCH"&&
       (slot.payload as {stipulation?:string}|null)?.stipulation==="FACTION_WAR");
      if(wars.length){
        try{await verifyFactionWarRosters(tx,{worldId,promotionId:p.promotion_id},
         wars.map(slot=>({payload:normalizeBookableMatch(slot.payload)})));}
        catch(error){
          if(!(error instanceof Error)||!error.message.includes("Faction War needs"))throw error;
          blockers.push({code:"INVALID_CARD",promotionIds:[p.promotion_id],showIds:[showId]});
          continue;
        }
      }
    }
    if(p.show_day===null || p.show_day<1 || p.show_day>7)continue;
    for(const a of appearances) {
      requested.push({promotionId:p.promotion_id,showId,day:p.show_day,personId:a.personId,
        contractId:a.contractId,alreadyResolved:p.already_resolved,alreadyCompleted:p.already_completed,
        requiresExileClearance:requiresExileClearance.has(a.personId),
        bookingClass:p.booking_class??"REGULAR"});
      if(!p.already_resolved)reservedContractDates.set(a.contractId,
        (reservedContractDates.get(a.contractId)??0)+1);
      const key=p.show_day+"\u0000"+a.personId;
      const prev=wrestlers.get(key);
      if(prev && prev.showId!==showId)blockers.push({
        code:"WRESTLER_DAY_CONFLICT",promotionIds:[prev.promotionId,p.promotion_id],
        showIds:[prev.showId,showId],resourceId:a.personId,day:p.show_day,
      });
      else if(!prev)wrestlers.set(key,{promotionId:p.promotion_id,showId,day:p.show_day,personId:a.personId});
    }
  }
  // Registry validation is a single indexed batch lookup, never per venue.
  if(venuesNeeded.size){
    const venueRows=await tx.query<{venue_id:string;status:string}>(
      "SELECT venue_id,status FROM ppw_venues WHERE world_id=$1 AND venue_id=ANY($2::text[])",
      [worldId,[...venuesNeeded]],
    );
    venueEvidence=[...venueRows].sort((a,b)=>a.venue_id.localeCompare(b.venue_id,"en"));
    const byVenue=new Map(venueRows.map(v=>[v.venue_id,v.status]));
    for(const p of promotions) {
      if(p.draft_id && p.show_day!==null && typeof p.venue_id==="string" && p.venue_id.trim()
        && byVenue.get(p.venue_id)!=="ACTIVE")
        blockers.push({code:"VENUE_UNAVAILABLE",promotionIds:[p.promotion_id],
          showIds:[p.draft_id],resourceId:p.venue_id,day:p.show_day});
    }
  }
  if(requested.length>12800) throw new Error("World has too many wrestler appearances");
  if(requested.length){
    const weekIndex=(year-1)*52+week-1;
    // The unnest join checks BOTH promotion-specific contracts and global
    // exclusive rights in one round-trip. Every requested slot is validated.
    const rows=await tx.query<{
      request_position:number;
      person_status:string|null;weekly_service_capacity:number|null;
      contract_status:string|null;family:string|null;guest_remaining:number|null;joint_right:boolean|null;founding_guest?:boolean;founding_travel?:boolean;
      remaining_dates:number|null;expires_week_index:number|null;
      exclusive_elsewhere:boolean;retired_this_week?:boolean;exile_started_week_index?:number|null;
    }>(
      `SELECT (req.position-1)::integer AS request_position,
           CASE WHEN ${incidentRestrictedSql("$1","req.person_id","$5")} THEN 'TEMPORARILY_UNAVAILABLE' ELSE p.status END AS person_status,p.weekly_service_capacity,
           CASE WHEN p.status='RETIRED' THEN EXISTS(
            SELECT FROM ppw_wrestler_stake_outcomes stake
            WHERE stake.world_id=p.world_id AND stake.person_id=p.person_id
             AND stake.kind='CAREER_RETIRED' AND stake.week_index=$5
           ) END AS retired_this_week,
           (SELECT min(ex.exiled_week_index) FROM ppw_rivalry_exiles ex
            WHERE (ex.world_id,ex.promotion_id,ex.person_id)=($1,req.promotion_id,req.person_id)
             AND ex.returned_show_id IS NULL AND $5 BETWEEN ex.exiled_week_index AND ex.until_week_index
           ) AS exile_started_week_index,
           c.status AS contract_status,c.family,c.remaining_dates,c.expires_week_index,
           guest.remaining AS guest_remaining,(c.founding_home_contract_id IS NOT NULL) AS founding_guest,
           CASE WHEN ${foundingGuestConflictSql("$1","req.person_id","$5","req.show_id")} THEN true END AS founding_travel,
           CASE WHEN c.promotion_id<>req.promotion_id THEN ${jointContractRightSql("c","req.promotion_id","req.show_id")} END AS joint_right,
           NOT ${foundingHomeActiveSql("c","$5")} OR EXISTS(SELECT 1 FROM ppw_contracts x
             WHERE x.world_id=$1 AND x.person_id=req.person_id
               AND x.promotion_id<>c.promotion_id AND x.status='SIGNED'
               AND x.family='EXCLUSIVE' AND x.start_week_index <= $5
               AND x.expires_week_index >= $5 AND ${otherExclusiveSql("c","x")}) AS exclusive_elsewhere
         FROM unnest($2::text[],$3::text[],$4::text[],$6::text[]) WITH ORDINALITY AS req(promotion_id,person_id,contract_id,show_id,position)
         LEFT JOIN ppw_people p ON p.world_id=$1 AND p.person_id=req.person_id
         LEFT JOIN ppw_contracts c ON c.world_id=$1 AND c.contract_id=req.contract_id
           AND c.person_id=req.person_id AND c.start_week_index<=$5
           AND (c.promotion_id=req.promotion_id OR EXISTS (
             SELECT 1 FROM ppw_wrestler_promotion_affiliations a
             JOIN ppw_promotions target ON target.world_id=a.world_id
              AND target.promotion_id=a.promotion_id
             WHERE a.world_id=c.world_id AND a.person_id=c.person_id
              AND a.promotion_id=req.promotion_id AND a.basis='PARENT_COMPANY'
              AND target.parent_promotion_id=c.promotion_id) OR ${jointContractRightSql("c","req.promotion_id","req.show_id")} OR ${guestRightExistsSql("c","req.promotion_id","$5","req.show_id")})
         LEFT JOIN LATERAL (${guestRightSql("c","req.promotion_id","$5","req.show_id")}) guest ON c.promotion_id<>req.promotion_id AND NOT (${jointContractRightSql("c","req.promotion_id","req.show_id")})`,
      [worldId,requested.map(a=>a.promotionId),requested.map(a=>a.personId),
        requested.map(a=>a.contractId),weekIndex,requested.map(a=>a.showId)],
    );
    if(rows.length!==requested.length) throw new Error("Wrestler availability batch mismatch");
    const evidence=rows.map(({request_position,...row})=>{
      const appearance=requested[request_position];
      if(!appearance)throw Error("Invalid wrestler availability position");
      return {...row,promotion_id:appearance.promotionId,person_id:appearance.personId,
       contract_id:appearance.contractId,show_id:appearance.showId};
    });
    contractEvidence=evidence.sort((a,b)=>
      [a.promotion_id,a.person_id,a.contract_id,a.show_id].join("\u0000")
      .localeCompare([b.promotion_id,b.person_id,b.contract_id,b.show_id].join("\u0000"),"en"));
    // Retrospective certification accepts a verified same-week injury or
    // career match retirement on a show that has already been settled.
    // Unresolved shows still use the current wrestler status.
    const injured=[...new Set(evidence.filter(r=>r.person_status==="INJURED")
     .map(r=>r.person_id))];
    const medical=injured.length?await tx.query<{person_id:string}>(`
      SELECT a.person_id FROM ppw_medical_absences a
      JOIN ppw_completed_shows c ON c.world_id=a.world_id
       AND c.show_id=a.show_id
      WHERE a.world_id=$1 AND a.injured_week_index=$2
       AND a.status='ACTIVE' AND a.person_id=ANY($3::text[])
       AND c.year=$4 AND c.week=$5
      ORDER BY a.person_id LIMIT 20001`,[worldId,weekIndex,injured,year,week]):[];
    if(medical.length>20000)throw new Error("Too many verified current-week injuries");
    const injuredThisWeek=new Set(medical.map(x=>x.person_id));
    const capacity=new Map<string,number>();
    // Associating by IDs avoids relying on unspecified SQL result order.
    const byContract=new Map(rows.map(r=>[requested[r.request_position]!,r]));
    const scheduled=new Map<string,typeof requested>();
    for(const a of requested){
      const r=byContract.get(a);
      if(!r) throw new Error("Missing wrestler eligibility row");
      const wasClearedBeforeOutcome=a.alreadyResolved&&a.alreadyCompleted&&(
       r.person_status==="INJURED"&&injuredThisWeek.has(a.personId)||
       r.person_status==="RETIRED"&&r.retired_this_week);
      // A career-changing result does not invalidate appearances already
      // charged and certified in the week it took place.
      const exiled=a.requiresExileClearance&&r.exile_started_week_index!=null&&
       !(r.exile_started_week_index===weekIndex&&a.alreadyResolved&&a.alreadyCompleted);
      if(exiled||r.person_status!=="ACTIVE"&&!wasClearedBeforeOutcome)
        blockers.push({code:"WRESTLER_UNAVAILABLE",promotionIds:[a.promotionId],
          showIds:[a.showId],resourceId:a.personId,day:a.day});
      // The durable show resolution receipt proves a charged appearance.
      // A remaining balance of zero is then valid ONLY for that resolved show.
      // It must still block an unresolved show seeking a fresh appearance.
      const datesValid=r.remaining_dates!==null &&
        (r.remaining_dates>0 || (a.alreadyResolved && r.remaining_dates===0));
      const valid=r.contract_status==="SIGNED" && !r.exclusive_elsewhere
        && r.expires_week_index!==null && r.expires_week_index>=weekIndex
        && (r.family==="EXCLUSIVE"
          ? (r.remaining_dates===null || datesValid)
          : ((r.family==="ONE_OFF"||r.family==="LIMITED_NON_EXCLUSIVE") && datesValid));
      if(!valid) blockers.push({code:"CONTRACT_UNAVAILABLE",promotionIds:[a.promotionId],
        showIds:[a.showId],resourceId:a.personId,day:a.day});
      const cap=r.weekly_service_capacity??7;
      if(!Number.isSafeInteger(cap)||cap<1||cap>7) throw new Error("Invalid weekly service capacity");
      capacity.set(a.personId,cap);
      arbitrationClaims.push({kind:"WRESTLER",resourceId:a.personId,day:a.day,
        promotionId:a.promotionId,showId:a.showId,weeklyCapacity:cap,bookingClass:a.bookingClass});
      const arr=scheduled.get(a.personId)??[];
      arr.push(a);scheduled.set(a.personId,arr);
    }
    const neededByContract=new Map<string,{bookings:typeof requested;balance:number|null;
     family:string|null}>();
    const borrowed=new Set(rows.flatMap(r=>r.guest_remaining!==null||r.joint_right?
      [requested[r.request_position]!.contractId]:[]));
    for(const a of requested){
      const key=borrowed.has(a.contractId)?a.contractId:[a.promotionId,a.personId,a.contractId].join("\u0000");
      const info=byContract.get(a)!;
      const item=neededByContract.get(key)??{bookings:[],balance:info.remaining_dates,
       family:info.family};
      item.bookings.push(a);neededByContract.set(key,item);
    }
    for(const row of evidence){
      if(row.founding_guest){
        const people=foundingGuestShows.get(row.show_id)??new Set<string>();
        people.add(row.person_id);
        foundingGuestShows.set(row.show_id,people);
      }
      if(row.founding_travel)blockers.push({code:"FOUNDING_GUEST_TRAVEL_CONFLICT",
       promotionIds:[row.promotion_id],showIds:[row.show_id],resourceId:row.person_id});
    }
    for(const item of neededByContract.values()){
      if(item.balance===null)continue;
      const uncharged=item.bookings.filter(a=>!a.alreadyResolved);
      if(uncharged.length>1&&uncharged.length>item.balance){
        blockers.push({code:"CONTRACT_UNAVAILABLE",
         promotionIds:[...new Set(uncharged.map(a=>a.promotionId))],
         showIds:[...new Set(uncharged.map(a=>a.showId))],
         resourceId:uncharged[0]!.personId});
      }
    }
    const guestGroups=new Map<string,{remaining:number;bookings:typeof requested}>();
    for(const a of requested){
      if(a.alreadyResolved)continue;
      const info=byContract.get(a)!;
      if(info.guest_remaining===null)continue;
      const group=guestGroups.get(a.contractId)??{remaining:info.guest_remaining,bookings:[]};
      group.bookings.push(a);guestGroups.set(a.contractId,group);
    }
    for(const group of guestGroups.values()){
      if(group.bookings.length>group.remaining)blockers.push({
        code:"CONTRACT_UNAVAILABLE",promotionIds:[group.bookings[0]!.promotionId],
        showIds:group.bookings.map(a=>a.showId),resourceId:group.bookings[0]!.personId
      });
    }
    for(const [personId,bookings] of scheduled){
      if(bookings.length>(capacity.get(personId)??7)) blockers.push({
        code:"WRESTLER_WEEK_CAPACITY",
        promotionIds:[...new Set(bookings.map(b=>b.promotionId))],
        showIds:[...new Set(bookings.map(b=>b.showId))],resourceId:personId,
      });
    }
  }
  // No extra SQL: hash ONLY the evidence already fetched for inspection.
  // This invalidates a recorded proposal if a card script, schedule, venue
  // state, contract eligibility or capacity changes without a revision bump.
  const stateFingerprint=createHash("sha256").update(JSON.stringify({
    worldId,worldSeed,year,week,promotions,slots,venues:venueEvidence,
    contracts:contractEvidence,
  })).digest("hex");
  return {year,week,sharedPending:states[0]!.shared_pending,activePromotions:activePromotionIds.size,submittedShows,
    inspectedSlots:slots.length,blockers,worldSeed,arbitrationClaims,reservedContractDates,stateFingerprint,
    ...(foundingGuestShows.size?{foundingGuestShows}:{}),
    provisionalClear:activePromotionIds.size>0 &&
   blockers.length===0};
}
