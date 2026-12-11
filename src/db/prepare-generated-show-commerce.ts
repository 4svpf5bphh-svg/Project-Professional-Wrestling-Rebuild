/** World-only AI/delegated-staff commercial planning.
 * Executed ONCE before resource clearance; keeps the author's match card
 * and winner untouched, refuses to reprice any ready player show.
 */
import type {TransactionPool} from "./transaction.js";
import {applyWorldCommand} from "./world-commands.js";
import {snapshotPreparedShowDemands} from "./prepared-show-demand.js";
import {preparedDraftFingerprint} from "../domain/prepared-show.js";
import {originalAiTicketStrategy,type EventType,type TicketStrategy,type ShowTier}
 from "../domain/legacy-show-economics.js";
import {eventProductionBudget} from "../domain/event-financial-preview.js";
import {staffAlumnusSql,worldStaffWithAlumni} from "../domain/alumni-staff-catalog.js";
import {demandWithProduction,effectiveProductionCost,type ProductionLevel} from "../domain/staff-production.js";
import {evaluateStaffCoverage} from "../domain/staff-coverage.js";

export interface PrepareGeneratedShowCommerceInput{
 worldId:string;requestId:string;expectedRevision:number;
}
type Candidate={
 draft_id:string;promotion_id:string;status:string;booking_origin:string;
 booking_class:"REGULAR"|"PREMIUM";
 production_level:ProductionLevel|null;market_id:string|null;venue_id:string|null;event_type:EventType|null;
 ticket_strategy:TicketStrategy|null;booking_expected_demand:number|null;
 booking_ticket_yield:string|null;management_mode:string;tier:ShowTier;
 ai_financial_caution:number|null;major_event_interval_weeks:number|null;
 venue_market_id:string|null;venue_status:string|null;
 event_importance:number|null;home_market_id:string|null;
 controller_player_id:string|null;authorised_staff:boolean;
 show_day:number|null;commercial_support:number;cash:number;
 staff_grace_until_week_index:number|null;
 production_staff_id:string|null;production_alumnus:unknown;
 production_recent_ended_week:number|null;
};

export async function prepareGeneratedWorldShowCommerce(
 pool:TransactionPool,input:PrepareGeneratedShowCommerceInput,
){
 return applyWorldCommand(pool,{
  worldId:input.worldId,playerId:"system",requestId:input.requestId,
  expectedRevision:input.expectedRevision,
  commandType:"PREPARE_GENERATED_WORLD_SHOW_COMMERCE",
  execute:async tx=>{
   const worlds=await tx.query<{seed:string|number;year:number;week:number;phase:string;
     show_economics_enabled:boolean;major_event_interval_weeks:number|null}>(`
    SELECT seed,year,week,phase,show_economics_enabled,major_event_interval_weeks
    FROM ppw_worlds WHERE world_id=$1`,[input.worldId]);
   if(worlds.length!==1||worlds[0]!.phase!=="RESOLVING"||
    !worlds[0]!.show_economics_enabled)
    throw new Error("Original commercial preparation requires a resolving enabled World");
   const {seed,year,week,major_event_interval_weeks:majorInterval}=worlds[0]!;
   if(majorInterval===null)throw new Error("Missing original major-event calendar cadence");
   const gates=await tx.query<{cleared:boolean;resolved:boolean;certified:boolean}>(`
    SELECT EXISTS(SELECT 1 FROM ppw_week_resource_clearances
      WHERE world_id=$1 AND year=$2 AND week=$3) AS cleared,
      EXISTS(SELECT 1 FROM ppw_show_resolutions WHERE world_id=$1
       AND resolved_week_index=$4) AS resolved,
      EXISTS(SELECT 1 FROM ppw_week_resolution_seals
       WHERE world_id=$1 AND year=$2 AND week=$3) AS certified`,
    [input.worldId,year,week,(year-1)*52+week-1]);
   if(gates.length!==1||gates[0]!.cleared||gates[0]!.resolved||gates[0]!.certified)
    throw new Error("Commercial preparation must precede World resource clearance");
   const submitted=await tx.query<Candidate>(`
    SELECT d.draft_id,d.promotion_id,d.status,d.booking_origin,d.booking_class,d.market_id,d.show_day,
      d.venue_id,d.event_type,d.ticket_strategy,d.production_level,d.booking_expected_demand,
      d.booking_ticket_yield::text,p.management_mode,p.tier,p.ai_financial_caution,
      w.major_event_interval_weeks,v.market_id AS venue_market_id,
      v.status AS venue_status,d.event_importance,p.home_market_id,p.cash::float8 AS cash,p.staff_grace_until_week_index,
      (coalesce(p.weekly_media_income,0)+coalesce(p.weekly_sponsor_income,0))::float8 AS commercial_support,
      prod.staff_id AS production_staff_id,prod.alumnus AS production_alumnus,
      (SELECT max(ended.ended_week_index) FROM ppw_staff_employments ended
        WHERE ended.world_id=d.world_id AND ended.promotion_id=d.promotion_id
         AND ended.role='PRODUCTION' AND ended.status='ENDED'
         AND ended.ended_week_index <= (d.year-1)*52+d.week-1
         AND ended.ended_week_index > (d.year-1)*52+d.week-5) AS production_recent_ended_week,
      c.player_id AS controller_player_id,
      EXISTS(SELECT 1 FROM ppw_week_continuity_assessments a
        JOIN ppw_staff_continuity_settings s ON s.world_id=a.world_id
          AND s.promotion_id=a.promotion_id AND s.owner_player_id=a.controller_player_id
        WHERE a.world_id=d.world_id AND a.year=d.year AND a.week=d.week
          AND a.promotion_id=d.promotion_id
          AND a.status='STAFF_FALLBACK_ELIGIBLE'
          AND s.allow_unfinished_fallback) AS authorised_staff
    FROM ppw_booking_drafts d
    JOIN ppw_worlds w ON w.world_id=d.world_id
    JOIN ppw_promotions p ON p.world_id=d.world_id
      AND p.promotion_id=d.promotion_id AND p.lifecycle='ACTIVE'
    LEFT JOIN LATERAL (
      SELECT employee.staff_id,${staffAlumnusSql("employee")} AS alumnus
      FROM ppw_staff_employments employee
      WHERE employee.world_id=d.world_id AND employee.promotion_id=d.promotion_id
       AND employee.role='PRODUCTION' AND employee.status='ACTIVE'
       AND employee.start_week_index <= (d.year-1)*52+d.week-1
       AND employee.expires_week_index >= (d.year-1)*52+d.week-1
      LIMIT 1) prod ON true
    LEFT JOIN ppw_promotion_controls c ON c.world_id=d.world_id
      AND c.promotion_id=d.promotion_id AND c.active
    LEFT JOIN ppw_venues v ON v.world_id=d.world_id AND v.venue_id=d.venue_id
    WHERE d.world_id=$1 AND d.year=$2 AND d.week=$3 AND d.status='SUBMITTED'
    ORDER BY d.promotion_id,d.booking_class DESC,d.draft_id LIMIT 257`,
    [input.worldId,year,week]);
   if(submitted.length>256)throw new Error("World submission population exceeds bound");
   const needAiVenue=submitted.some(d=>d.management_mode==="AI"&&d.controller_player_id===null&&
    (d.booking_expected_demand===null||d.booking_ticket_yield===null));
   const venues=needAiVenue?await tx.query<{
    venue_id:string;market_id:string;capacity:number;cost:number;
   }>(`
    SELECT venue_id,market_id,capacity,weekly_hire_cost::double precision AS cost
    FROM ppw_venues WHERE world_id=$1 AND status='ACTIVE' AND market_id IS NOT NULL
     AND capacity IS NOT NULL AND weekly_hire_cost IS NOT NULL
    ORDER BY weekly_hire_cost,venue_id LIMIT 257`,[input.worldId]):[];
   if(venues.length>256)throw new Error("Venue catalogue limit exceeded");
   const venuesById=new Map(venues.map(v=>[v.venue_id,v]));
   const staffPool=needAiVenue&&submitted.some(d=>d.production_staff_id!==null)?
    worldStaffWithAlumni(seed,[],submitted.flatMap(d=>d.production_alumnus?[d.production_alumnus]:[])):[];
   const commerceWeekIndex=(year-1)*52+week-1;
   const occupied=new Map<string,number>();
   for(const draft of submitted){
    const key=draft.show_day+":"+draft.venue_id;
    occupied.set(key,(occupied.get(key)??0)+1);
   }
   const pending=submitted.filter(d=>d.booking_expected_demand===null||d.booking_ticket_yield===null);
   if(!pending.length)throw new Error("No AI/staff shows needed commercial preparation");
   type Slot={slot_id:string;position:number;kind:string;payload:unknown};
   const slotsByDraft=new Map((await tx.query<{draft_id:string;slots:Slot[]}>(`
    SELECT requested.draft_id,jsonb_agg(to_jsonb(slot) ORDER BY slot.position) AS slots
    FROM unnest($2::text[]) requested(draft_id)
    CROSS JOIN LATERAL (
     SELECT slot_id,position,kind,payload FROM ppw_card_slots
     WHERE world_id=$1 AND draft_id=requested.draft_id ORDER BY position LIMIT 101
    ) slot GROUP BY requested.draft_id`,[input.worldId,pending.map(d=>d.draft_id)])).map(row=>[row.draft_id,row.slots]));
   const normalEventType:EventType=((year-1)*52+week)%majorInterval===0?"MAJOR":"REGULAR";
   const plans=pending.map(d=>{
    // Premium shows carry their own calendar identity, regardless of the
    // old promotion-wide normal-show importance cadence.
    const eventType:EventType=d.booking_class==="PREMIUM"?
     "MAJOR":d.event_type??normalEventType;
    const ai=d.management_mode==="AI"&&d.controller_player_id===null;
    const staff=d.booking_origin==="STAFF_FALLBACK"&&
      d.controller_player_id!==null&&d.authorised_staff;
    if(!ai&&!staff)
     throw new Error("Missing owner-authored show commercial plan; cannot invent player choices");
    if(d.venue_status!=="ACTIVE"||!d.venue_market_id||!d.home_market_id)
     throw new Error("AI or staff show lacks a booked original venue and market");
    if(d.market_id&&d.market_id!==d.venue_market_id)
     throw new Error("Booked show market and venue disagree");
    if(d.event_type&&d.event_type!==eventType)
     throw new Error("World calendar and generated show importance disagree");
    if(d.ai_financial_caution===null)
     throw new Error("Original promotion commercial profile missing");
    const strategy=d.ticket_strategy??originalAiTicketStrategy(d.tier,eventType,
      d.ai_financial_caution);
    return {draft:d,ai,eventType,ticketStrategy:strategy,financialCaution:d.ai_financial_caution,
     promotionId:d.promotion_id,showId:d.draft_id,
     marketId:d.venue_market_id,slots:slotsByDraft.get(d.draft_id)??[],
     compareTicketStrategies:ai&&d.ticket_strategy===null};
   });
   const snapshots=await snapshotPreparedShowDemands(tx,input.worldId,plans,"SUBMITTED");
   const updates:{draft_id:string;promotion_id:string;market_id:string;event_type:EventType;
    ticket_strategy:TicketStrategy;demand:number;ticket_yield:number;venue_id:string|null;
    fingerprint:string;production_level:ProductionLevel|null}[]=[];
   for(const {draft:d,ai,eventType,marketId,slots,financialCaution} of plans){
    const snapshot=snapshots.get(d.draft_id)!;
    let productionChoice=d.production_level;
    // Travel, TV/PPV distribution and payroll are common to these venues.
    // Compare the lines that can move using the same frozen demand and budget.
    const booked=d.venue_id===null?undefined:venuesById.get(d.venue_id);
    let alternative:typeof booked;
    // Explicitly planned logistics stay in place when freezing the card.
    if(ai&&booked&&(d.ticket_strategy===null||d.production_level===null)){
     const employee=d.production_staff_id===null?null:
      staffPool.find(s=>s.staffId===d.production_staff_id)??null;
     const prodCoverage=employee?null:evaluateStaffCoverage({
      tier:d.tier,
      weekIndex:commerceWeekIndex,
      staffGraceUntilWeekIndex:d.staff_grace_until_week_index??null,
      activeRoles:[],
      recentVacancies:d.production_recent_ended_week===null?[]:[{role:"PRODUCTION",endedWeekIndex:d.production_recent_ended_week}],
     });
     const caution=.2+financialCaution/200;
     const premium=d.booking_class==="PREMIUM";
     const contribution=(venue:NonNullable<typeof booked>,level:ProductionLevel,
      quote:Pick<typeof snapshot,"expectedDemand"|"ticketYield">)=>{
      const demand=d.production_level===null?demandWithProduction(quote.expectedDemand,level,premium):quote.expectedDemand;
      const gate=(draw:number)=>Math.round(Math.min(venue.capacity,draw)*quote.ticketYield);
      const productionBudget=eventProductionBudget(d.tier,eventType,venue.cost,gate(demand),d.commercial_support,level,venue.capacity);
      const production=effectiveProductionCost(productionBudget,employee,prodCoverage?.productionSurchargeRate??0).cost;
      const typicalGate=gate(demand*.94);
      const downside=gate(demand*.76)-venue.cost-production;
      const typical=typicalGate-venue.cost-production;
      return {downside,typicalGate,production,value:typical*(1-caution)+downside*caution};
     };
     const defaultLevel=d.production_level??"STANDARD";
     const current=contribution(booked,defaultLevel,snapshot);
     const reserveAllowance=Math.min(Math.max(0,d.cash)*.025,
      Math.max(2500,current.typicalGate*.12,booked.cost*.5));
     const levels:readonly ProductionLevel[]=d.production_level!==null?[d.production_level]:
      premium?["STANDARD","LEAN","PREMIUM"]:["STANDARD","LEAN"];
     const quotes=snapshot.ticketQuotes??[snapshot];
     let best=current.value;
     let bestQuote=snapshot;
     for(const venue of venues){
      if(venue.market_id!==booked.market_id||
       venue.venue_id!==booked.venue_id&&(occupied.get(d.show_day+":"+venue.venue_id)??0)>0)continue;
      for(const quote of quotes)for(const level of levels){
       const offer=contribution(venue,level,quote);
       if(level==="PREMIUM"&&(d.cash<4*offer.production||offer.downside<=0))continue;
       if(offer.downside<current.downside-reserveAllowance||
        offer.value<=best+Math.max(250,current.production*.01))continue;
       best=offer.value;
       bestQuote={...snapshot,...quote};
       alternative=venue.venue_id===booked.venue_id?undefined:venue;
       productionChoice=level;
      }
     }
     snapshot.expectedDemand=bestQuote.expectedDemand;
     snapshot.ticketYield=bestQuote.ticketYield;
     snapshot.ticketStrategy=bestQuote.ticketStrategy;
    }
    if(productionChoice==="STANDARD")productionChoice=null;
    if(productionChoice!==null&&d.production_level===null){
     snapshot.expectedDemand=demandWithProduction(snapshot.expectedDemand,productionChoice,d.booking_class==="PREMIUM");
     snapshot.productionLevel=productionChoice;
    }
    const venueId=alternative?.venue_id??d.venue_id;
    if(alternative){
     const previous=d.show_day+":"+d.venue_id;
     occupied.set(previous,(occupied.get(previous)??1)-1);
     occupied.set(d.show_day+":"+venueId,1);
    }
    const fingerprint=preparedDraftFingerprint({
      worldId:input.worldId,promotionId:d.promotion_id,showId:d.draft_id,
      year,week,day:d.show_day,venueId,slots,commercial:snapshot});
    updates.push({draft_id:d.draft_id,promotion_id:d.promotion_id,market_id:marketId,event_type:eventType,
     ticket_strategy:snapshot.ticketStrategy,demand:snapshot.expectedDemand,ticket_yield:snapshot.ticketYield,
     venue_id:venueId,fingerprint,production_level:productionChoice});
   }
   const updated=await tx.query<{draft_id:string}>(`
    UPDATE ppw_booking_drafts d SET market_id=f.market_id,event_type=f.event_type,ticket_strategy=f.ticket_strategy,
     event_importance=coalesce(d.event_importance,CASE WHEN f.event_type='MAJOR' THEN 85 ELSE 58 END),
     booking_expected_demand=f.demand,booking_ticket_yield=f.ticket_yield,venue_id=f.venue_id,
     booking_snapshot_fingerprint=f.fingerprint,production_level=f.production_level,capacity_production_budget=true,revision=d.revision+2
    FROM jsonb_to_recordset($4::jsonb) f(draft_id text,promotion_id text,market_id text,event_type text,
     ticket_strategy text,demand integer,ticket_yield numeric,venue_id text,fingerprint text,production_level text)
    WHERE d.world_id=$1 AND d.year=$2 AND d.week=$3 AND d.draft_id=f.draft_id AND d.promotion_id=f.promotion_id
     AND d.status='SUBMITTED' AND d.booking_expected_demand IS NULL
    RETURNING d.draft_id`,[input.worldId,year,week,JSON.stringify(updates)]);
   if(updated.length!==updates.length)throw new Error("Generated show commercial plan changed");
   const updatedIds=updates.map(d=>d.draft_id);
   await tx.query(`
    INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
     VALUES($1,$2,$3,'GENERATED_SHOW_COMMERCIAL_PLANS',
      jsonb_build_object('count',$4::integer,'showIds',$5::text[]))`,
    [input.worldId,year,week,updatedIds.length,updatedIds]);
   return {year,week,preparedShows:updatedIds};
  },
 });
}
