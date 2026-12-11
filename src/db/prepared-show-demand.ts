/** Frozen original ticket demand before weekly competition and seeded attendance. */
import type {SqlRows} from "./world-operations.js";
import {readCardParticipants} from "../domain/card-participants.js";
import {originalExpectedDemand,originalTicketYield,ticketStrategies,
 type EventType,type TicketStrategy,type TicketContext} from "../domain/legacy-show-economics.js";
import type {ProductionLevel} from "../domain/staff-production.js";
import {localShowPressureSql} from "./local-show-history-sql.js";

export interface CommercialSnapshot{
 marketId:string;ticketStrategy:TicketStrategy;eventType:EventType;
 expectedDemand:number;ticketYield:number;productionLevel?:ProductionLevel;capacityProductionBudget?:true;
}
export interface CommercialSlot{payload:unknown}
type TicketQuote=Pick<CommercialSnapshot,"ticketStrategy"|"expectedDemand"|"ticketYield">;
type QuotedSnapshot=CommercialSnapshot&{ticketQuotes?:readonly TicketQuote[]};
type ShowDemandPlan={
 promotionId:string;showId:string;slots:readonly CommercialSlot[];
 marketId?:string;eventType?:EventType;ticketStrategy?:TicketStrategy;compareTicketStrategies?:boolean;
};
type CrowdPull=readonly[recognition:number|null,popularity:number|null,presentation:number|null];
type DemandRow={
 draft_id:string;promotion_id:string;market_id:string|null;event_type:EventType|null;ticket_strategy:TicketStrategy|null;
 production_level:ProductionLevel|null;premium:boolean;media_reach:number|null;venue_market_id:string|null;
 venue_status:string|null;capacity:number|null;audience_potential:number|null;wrestling_interest:number|null;
 spending_index:number|null;awareness:number|null;live_strength:number|null;loyalty:number|null;
 title_prestige:number;event_prestige:number;local_show_pressure:number;
 participant_ids:string[];people:CrowdPull[];
};

export async function snapshotPreparedShowDemand(
 tx:SqlRows,worldId:string,promotionId:string,showId:string,
 slots:readonly CommercialSlot[],status:"DRAFT"|"SUBMITTED"="DRAFT",
):Promise<CommercialSnapshot>{
 const snapshots=await snapshotPreparedShowDemands(tx,worldId,[{promotionId,showId,slots}],status);
 return snapshots.get(showId)!;
}

/** Quote the pending plans without writing them. Venue, audience and cast facts
 * remain scoped to the canonical World and draft. */
export async function snapshotPreparedShowDemands(
 tx:SqlRows,worldId:string,plans:readonly ShowDemandPlan[],status:"DRAFT"|"SUBMITTED",
):Promise<Map<string,QuotedSnapshot>>{
 if(plans.length>256)throw Error("World submission population exceeds bound");
 if(!plans.length)return new Map();
 const compare=new Set(plans.filter(plan=>plan.compareTicketStrategies).map(plan=>plan.showId));
 const inputs=plans.map(({promotionId,showId,slots,marketId,eventType,ticketStrategy})=>{
  if(slots.length<1||slots.length>100)throw Error("Invalid booking card size");
  const titles=new Set<string>();
  const participants=new Set<string>();
  for(const {payload} of slots){
   const title=(payload as {championshipId?:unknown}|null)?.championshipId;
   if(typeof title==="string")titles.add(title);
   for(const person of readCardParticipants(payload))participants.add(person.personId);
  }
  if(participants.size<2||participants.size>100)throw Error("Original booked card requires valid wrestlers");
  return {promotion_id:promotionId,draft_id:showId,market_id:marketId,event_type:eventType,
   ticket_strategy:ticketStrategy,title_ids:[...titles],participant_ids:[...participants].sort()};
 });
 const rows=await tx.query<DemandRow>(`
 WITH planned AS (
  SELECT * FROM jsonb_to_recordset($3::jsonb) i(promotion_id text,draft_id text,market_id text,
   event_type text,ticket_strategy text,title_ids text[],participant_ids text[])
 )
 SELECT d.draft_id,d.promotion_id,market.id AS market_id,coalesce(plan.event_type,d.event_type) AS event_type,
   coalesce(plan.ticket_strategy,d.ticket_strategy) AS ticket_strategy,d.production_level,
   d.booking_class='PREMIUM' AS premium,p.media_reach,v.market_id AS venue_market_id,v.status AS venue_status,v.capacity,
   m.audience_potential,m.wrestling_interest,m.spending_index,ps.awareness,ps.live_strength,ps.loyalty,plan.participant_ids,
   coalesce((SELECT jsonb_agg(jsonb_build_array(person.recognition,person.popularity,person.presentation)
    ORDER BY person.person_id) FROM ppw_people person
    WHERE person.world_id=d.world_id AND person.person_id=ANY(plan.participant_ids)),'[]') AS people,
   coalesce((SELECT max(c.prestige) FROM ppw_championships c WHERE c.world_id=d.world_id
    AND c.promotion_id=d.promotion_id AND c.championship_id=ANY(plan.title_ids) AND c.status='ACTIVE'),0) AS title_prestige,
   coalesce(series.earned_prestige,0) AS event_prestige,
   ${localShowPressureSql("d.world_id","d.promotion_id","(d.year-1)*52+d.week-1","market.id")} AS local_show_pressure
 FROM planned plan JOIN ppw_booking_drafts d ON d.world_id=$1 AND d.promotion_id=plan.promotion_id AND d.draft_id=plan.draft_id
 JOIN ppw_worlds w ON w.world_id=d.world_id AND w.show_economics_enabled
 JOIN ppw_promotions p ON p.world_id=d.world_id AND p.promotion_id=d.promotion_id
 CROSS JOIN LATERAL (SELECT coalesce(plan.market_id,d.market_id) AS id) market
 LEFT JOIN ppw_venues v ON v.world_id=d.world_id AND v.venue_id=d.venue_id
 LEFT JOIN ppw_markets m ON m.world_id=d.world_id AND m.market_id=market.id
 LEFT JOIN ppw_promotion_market_states ps ON ps.world_id=d.world_id
  AND ps.promotion_id=d.promotion_id AND ps.market_id=market.id
 LEFT JOIN ppw_show_series series ON series.world_id=d.world_id
  AND series.promotion_id=d.promotion_id AND series.series_id=d.show_series_id AND series.active
 WHERE d.status=$2`,[worldId,status,JSON.stringify(inputs)]);
 if(rows.length!==plans.length)throw Error("Prepared show needs an original market, event type, ticket strategy and matching active venue");
 return new Map(rows.map(x=>{
  if(!x.market_id||!x.event_type||!x.ticket_strategy||x.venue_status!=="ACTIVE"||x.venue_market_id!==x.market_id||
   x.capacity===null||x.media_reach===null||x.audience_potential===null||x.wrestling_interest===null||
   x.spending_index===null||x.awareness===null||x.live_strength===null||x.loyalty===null)
   throw Error("Prepared show needs an original market, event type, ticket strategy and matching active venue");
  if(x.people.length!==x.participant_ids.length||x.people.some(p=>p.some(value=>value===null)))
   throw Error("Original booking star drawing-power data missing");
  const context:TicketContext={
   promotionId:x.promotion_id,marketId:x.market_id,day:1,eventType:x.event_type,
   ticketStrategy:x.ticket_strategy,mediaReach:x.media_reach,premium:x.premium,productionLevel:x.production_level??undefined,
   titlePrestige:x.title_prestige,eventPrestige:x.event_prestige,localShowPressure:x.local_show_pressure,
   market:{audiencePotential:x.audience_potential,wrestlingInterest:x.wrestling_interest,spendingIndex:x.spending_index},
   local:{awareness:x.awareness,liveStrength:x.live_strength,loyalty:x.loyalty},
   people:x.people.map(([recognition,popularity,presentation])=>({recognition:recognition!,popularity:popularity!,presentation:presentation!})),
  };
  const quote=(ticketStrategy:TicketStrategy):TicketQuote=>({
   ticketStrategy,expectedDemand:originalExpectedDemand({...context,ticketStrategy}),
   ticketYield:originalTicketYield(ticketStrategy,context.market.spendingIndex),
  });
  const snapshot:QuotedSnapshot={
   marketId:x.market_id,eventType:x.event_type,...quote(x.ticket_strategy),
   ...(x.production_level===null?{}:{productionLevel:x.production_level}),
   capacityProductionBudget:true,
   ...(compare.has(x.draft_id)?{ticketQuotes:ticketStrategies.map(quote)}:{}),
  };
  return [x.draft_id,snapshot];
 }));
}
