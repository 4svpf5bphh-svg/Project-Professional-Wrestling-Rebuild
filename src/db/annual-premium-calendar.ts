/** A small, saved annual PPV commitment within the original owner-calendaring
 * command boundary. Only identities/weeks are stored, never match cards.
 * Existing uncommitted years retain their original recurrence untouched.
 */
import {withSqlClient} from "./postgres.js";
import {applyWorldCommand} from "./world-commands.js";
import type {SqlRows} from "./world-operations.js";
import type {TransactionPool} from "./transaction.js";
import {authenticPremiumReserve,defaults,weekIndex,type ShowSeries}
 from "../domain/show-calendar.js";
import {isLateYearPlan,validateLateOwnPpv,nextAiPremiumSeason,premiumPolicy,projectYearEvents,suggestedAnnualPremiumEvents,validateAnnualPremiumEvents,
 type AnnualPremiumEvent,type PremiumPlans}
 from "../domain/annual-premium-plan.js";
import type {StandingTier} from "../domain/annual-promotion-standing.js";

export interface AnnualPremiumScope{worldId:string;promotionId:string;playerId:string}
export interface AnnualPremiumMutation extends AnnualPremiumScope{
 requestId:string;expectedRevision:number;year:number;
 events:AnnualPremiumEvent[];
}
export interface StoredAnnualPremiumPlan {
 year:number;tierAtCommit:StandingTier;events:AnnualPremiumEvent[];
 confirmedWeekIndex:number;
}
const validId=(s:unknown)=>typeof s==="string"&&s.trim().length>0&&s.length<=200;
type YearRow={year:number;events:unknown;tier_at_commit:StandingTier;
 confirmed_week_index:number};
const validYears=(year:number)=>Number.isSafeInteger(year)&&year>=1&&year<=10000;
function validatedEvents(raw:unknown):AnnualPremiumEvent[]{
 if(!Array.isArray(raw)||raw.length>52)throw new Error("Invalid stored yearly event plan");
 return raw.map((x:unknown)=>{
  if(!x||typeof x!=="object"||Array.isArray(x))throw new Error("Invalid annual event");
  const e=x as Record<string,unknown>;
  if(!validId(e.seriesId)||!Number.isSafeInteger(e.week)||
   (e.week as number)<1||(e.week as number)>52)
   throw new Error("Invalid yearly event week or identity");
  const name=e.name;
  if(name!==undefined&&(typeof name!=="string"||
   name.trim().length<1||name.trim().length>80))
   throw new Error("Invalid premium event edition name");
  return {seriesId:e.seriesId as string,week:e.week as number,
   ...(typeof name==="string"?{name:name.trim()}:{})};
 });
}
export async function readAnnualPremiumPlans(tx:SqlRows,worldId:string,
 promotionId:string,firstYear:number,lastYear:number):Promise<StoredAnnualPremiumPlan[]>{
 if(!validId(worldId)||!validId(promotionId)||!validYears(firstYear)||
  !validYears(lastYear)||lastYear<firstYear||lastYear-firstYear>2)
  throw new Error("Invalid annual plan read horizon");
 const rows=await tx.query<YearRow>(`
  SELECT year,events,tier_at_commit,confirmed_week_index
  FROM ppw_annual_premium_plans
  WHERE world_id=$1 AND promotion_id=$2 AND year BETWEEN $3 AND $4
  ORDER BY year LIMIT 4`,[worldId,promotionId,firstYear,lastYear]);
 if(rows.length>3)throw new Error("Annual plan row budget exceeded");
 return rows.map(row=>({year:row.year,events:validatedEvents(row.events),
  tierAtCommit:row.tier_at_commit,confirmedWeekIndex:row.confirmed_week_index}));
}
export function plansMap(rows:readonly StoredAnnualPremiumPlan[]):PremiumPlans{
 return new Map(rows.map(p=>[p.year,p.events]));
}
/** One indexed annual-plan JSON aggregate can ride on the existing owner
 * snapshot query, avoiding an extra Neon network round-trip on page view. */
export function decodeAnnualPremiumSnapshot(raw:unknown):StoredAnnualPremiumPlan[]{
 if(raw===null)return [];
 if(!Array.isArray(raw)||raw.length>3)
  throw new Error("Invalid annual planning snapshot");
 return raw.map(value=>{
  if(!value||typeof value!=="object"||Array.isArray(value))
   throw new Error("Invalid annual planning snapshot row");
  const row=value as Record<string,unknown>;
  if(!validYears(row.year as number)||typeof row.tierAtCommit!=="string"||
   !Number.isSafeInteger(row.confirmedWeekIndex)||
   (row.confirmedWeekIndex as number)<0)
   throw new Error("Invalid annual year metadata");
  return {year:row.year as number,events:validatedEvents(row.events),
   tierAtCommit:row.tierAtCommit as StandingTier,
   confirmedWeekIndex:row.confirmedWeekIndex as number};
 });
}
async function ownerSnapshot(tx:SqlRows,scope:AnnualPremiumScope){
 const rows=await tx.query<{name:string;tier:StandingTier;cadence:number;
  interval:number|null;year:number;week:number;booking_open:boolean;
  premium_plan_start_year:number}>(`
 SELECT p.name,p.tier,p.event_cadence_weeks AS cadence,
  w.major_event_interval_weeks AS interval,w.year,w.week,
  w.premium_plan_start_year,
  (w.phase='OPEN' AND w.next_lock_at>clock_timestamp()) AS booking_open
 FROM ppw_worlds w
 JOIN ppw_promotions p ON p.world_id=w.world_id AND p.promotion_id=$2
 JOIN ppw_promotion_controls c ON c.world_id=w.world_id
  AND c.promotion_id=p.promotion_id AND c.player_id=$3 AND c.active
 JOIN ppw_memberships m ON m.world_id=w.world_id
  AND m.player_id=c.player_id AND m.status='ACTIVE'
 WHERE w.world_id=$1 AND p.lifecycle='ACTIVE'`,
 [scope.worldId,scope.promotionId,scope.playerId]);
 if(rows.length!==1)throw new Error("Annual PPV plan requires the promotion owner");
 return rows[0]!;
}
export async function saveAnnualPremiumPlan(pool:TransactionPool,input:AnnualPremiumMutation){
 if(![input.worldId,input.promotionId,input.playerId,input.requestId].every(validId)||
  !validYears(input.year)||!Array.isArray(input.events))
  throw new Error("Invalid annual PPV plan");
 const events=validatedEvents(input.events);
 return applyWorldCommand(pool,{worldId:input.worldId,playerId:input.playerId,
  requestId:input.requestId,expectedRevision:input.expectedRevision,
  commandType:"SAVE_ANNUAL_PREMIUM_PLAN",requiresOpenWeek:true,
  execute:async tx=>{
   const auth=await ownerSnapshot(tx,input);
   if(!auth.booking_open)throw new Error("Annual planning is closed during World Lock");
   if(input.year!==auth.year&&input.year!==auth.year+1)
    throw new Error("Choose this World year or next year");
   if(input.year<auth.premium_plan_start_year)
    throw new Error("This saved World's current-year PPVs are grandfathered and cannot be rewritten");
   const adjacent=plansMap(await readAnnualPremiumPlans(tx,input.worldId,input.promotionId,
    Math.max(1,input.year-1),Math.min(auth.year+1,input.year+1,10000)));
   const existing=adjacent.get(input.year);
   // MPR11.9: a season that began without a confirmed plan allows one late
   // own PPV (second half, four weeks' notice) instead of closing entirely.
   const stored=await tx.query<{confirmed_week_index:number}>(`
    SELECT confirmed_week_index FROM ppw_annual_premium_plans
    WHERE world_id=$1 AND promotion_id=$2 AND year=$3`,[input.worldId,input.promotionId,input.year]);
   const late=input.year===auth.year&&auth.week>1&&
    (existing===undefined||(stored[0]!==undefined&&isLateYearPlan(input.year,stored[0].confirmed_week_index)));
   if(late)validateLateOwnPpv({currentWeek:auth.week,events,existing});
   const configured=await tx.query<{
    series_id:string;name:string;role:ShowSeries["role"];
    event_type:ShowSeries["eventType"];cadence_weeks:number;anchor_week:number;
    importance:number;active:boolean}>(`
    SELECT series_id,name,role,event_type,cadence_weeks,
     anchor_week,importance,active FROM ppw_show_series
    WHERE world_id=$1 AND promotion_id=$2 AND active
    ORDER BY series_id LIMIT 17`,[input.worldId,input.promotionId]);
   if(configured.length>16)throw new Error("Too many active show identities");
   const series:ShowSeries[]=configured.length?configured.map(s=>({
    seriesId:s.series_id,name:s.name,role:s.role,eventType:s.event_type,
    cadenceWeeks:s.cadence_weeks,anchorWeek:s.anchor_week,
    importance:s.importance,active:s.active
   })):defaults(auth.name,auth.cadence,auth.interval??4);
   const previous=adjacent.get(input.year-1)??
    (input.year>1&&input.year-1<auth.premium_plan_start_year?
     projectYearEvents(series,input.year-1):[]);
   // Nothing already booked or certified can be moved by confirming a new
   // yearly plan; even an old unlinked PPV is protected at its actual week.
   const reserved=await tx.query<{week:number;series_id:string|null;
    name:string|null}>(`
    SELECT DISTINCT week,show_series_id AS series_id,show_name AS name
    FROM ppw_booking_drafts
    WHERE world_id=$1 AND promotion_id=$2 AND year=$3
     AND booking_class='PREMIUM'
     AND (status IN ('DRAFT','SUBMITTED') OR
       EXISTS(SELECT 1 FROM ppw_completed_shows completed
        WHERE completed.world_id=ppw_booking_drafts.world_id
         AND completed.show_id=ppw_booking_drafts.draft_id))
    ORDER BY week,series_id LIMIT 54`,[input.worldId,input.promotionId,input.year]);
   if(reserved.length>52)throw new Error("Too many previously booked PPVs");
   const locked=reserved.map(r=>({week:r.week,seriesId:r.series_id,name:r.name}));
   const now=weekIndex(auth.year,auth.week);
   // No retroactive change to existing yearly dates or certified history.
   if(input.year===auth.year){
    const priorEvents=existing??(late?[]:projectYearEvents(series,input.year));
    for(const e of priorEvents.filter(e=>weekIndex(input.year,e.week)<now)){
     if(!events.some(x=>x.week===e.week&&x.seriesId===e.seriesId&&
      x.name===e.name))
      throw new Error("Past PPV calendar dates cannot be rewritten");
    }
   }
   validateAnnualPremiumEvents({year:input.year,tier:auth.tier,
    events,series,previous,next:adjacent.get(input.year+1),existing,
    grandfathered:locked,originalName:auth.name});
   await tx.query(`
    INSERT INTO ppw_annual_premium_plans(world_id,promotion_id,year,
     events,tier_at_commit,confirmed_week_index)
    VALUES($1,$2,$3,$4::jsonb,$5,$6)
    ON CONFLICT(world_id,promotion_id,year) DO UPDATE SET
     events=EXCLUDED.events,tier_at_commit=EXCLUDED.tier_at_commit,
     confirmed_week_index=EXCLUDED.confirmed_week_index`,
    [input.worldId,input.promotionId,input.year,
     JSON.stringify([...events].sort((a,b)=>a.week-b.week||
       a.seriesId.localeCompare(b.seriesId))),auth.tier,now]);
   return {year:input.year,events,status:"CONFIRMED" as const,
    band:premiumPolicy(auth.tier)};
  }});
}

/** A separate, explicit owner action to rename an ALREADY BOOKED, unready PPV.
 * The annual edition and the exact draft change atomically. Certified,
 * submitted and lock-ready cards always retain their original identity.
 * Old live Worlds without annual plans may rename the future draft alone;
 * that cannot rewrite the grandfathered calendar or a recurring series.
 */
export interface RenameBookedPremiumInput extends AnnualPremiumScope{
 requestId:string;expectedRevision:number;draftId:string;
 year:number;week:number;name:string;
}
export async function renameBookedPremiumEdition(pool:TransactionPool,
 input:RenameBookedPremiumInput){
 if(![input.worldId,input.promotionId,input.playerId,input.requestId,
  input.draftId].every(validId)||!validYears(input.year)||
  !Number.isSafeInteger(input.week)||input.week<1||input.week>52||
  typeof input.name!=="string"||!input.name.trim()||
  input.name.trim().length>80)
  throw new Error("Choose an existing editable PPV and a title up to 80 characters");
 const name=input.name.trim();
 return applyWorldCommand(pool,{
  worldId:input.worldId,playerId:input.playerId,requestId:input.requestId,
  expectedRevision:input.expectedRevision,
  commandType:"RENAME_BOOKED_PREMIUM_EDITION",requiresOpenWeek:true,
  execute:async tx=>{
   const auth=await ownerSnapshot(tx,input);
   if(!auth.booking_open)throw new Error("PPV booking is closed at World Lock");
   const target=weekIndex(input.year,input.week),now=weekIndex(auth.year,auth.week);
   if(target<now||target>now+6)
    throw new Error("A booked PPV can only be renamed in the current six-week window");
   const cards=await tx.query<{draft_id:string;show_series_id:string|null;
    show_name:string|null;status:string;ready:boolean;certified:boolean}>(`
    SELECT d.draft_id,d.show_series_id,d.show_name,d.status,
     (d.lock_ready_fingerprint IS NOT NULL) AS ready,
     EXISTS(SELECT 1 FROM ppw_completed_shows done
      WHERE done.world_id=d.world_id AND done.show_id=d.draft_id) AS certified
    FROM ppw_booking_drafts d
    WHERE d.world_id=$1 AND d.promotion_id=$2 AND d.draft_id=$3
     AND d.year=$4 AND d.week=$5 AND d.booking_class='PREMIUM'
    FOR UPDATE OF d`,[input.worldId,input.promotionId,input.draftId,
     input.year,input.week]);
   const draft=cards[0];
   if(cards.length!==1||!draft||draft.status!=="DRAFT"||
    draft.ready||draft.certified)
    throw new Error("A submitted, certified or card-ready PPV cannot be renamed");
   const rows=await tx.query<{series_id:string;name:string;event_type:string}>(`
    SELECT series_id,name,event_type FROM ppw_show_series
    WHERE world_id=$1 AND promotion_id=$2 AND active AND series_id=$3
    LIMIT 1`,[input.worldId,input.promotionId,draft.show_series_id]);
   const fallback=defaults(auth.name,auth.cadence,auth.interval??4)
    .find(x=>x.seriesId===draft.show_series_id);
   const seriesName=rows[0]?.name??fallback?.name;
   const type=rows[0]?.event_type??fallback?.eventType;
   if(type!==undefined&&type!=="MAJOR")
    throw new Error("The booked show is not a premium event");
   if(["WWE","AEW"].includes(auth.name.trim().toUpperCase())&&
    name!==seriesName)
    throw new Error("Official annual event names cannot be rewritten");
   const plans=await readAnnualPremiumPlans(tx,input.worldId,
    input.promotionId,input.year,input.year);
   if(plans.length){
    const events=plans[0]!.events;
    const match=events.find(e=>e.week===input.week&&
     (draft.show_series_id===null||e.seriesId===draft.show_series_id));
    if(!match)throw new Error("This booking is not on the saved annual PPV calendar");
    const renamed=events.map(e=>e===match?{...e,
     name:name===seriesName?undefined:name}:e);
    await tx.query(`
     UPDATE ppw_annual_premium_plans SET events=$4::jsonb
     WHERE world_id=$1 AND promotion_id=$2 AND year=$3`,
     [input.worldId,input.promotionId,input.year,JSON.stringify(renamed)]);
   }else if(input.year>=auth.premium_plan_start_year){
    throw new Error("Confirm the annual PPV calendar before renaming its booked event");
   }
   await tx.query(`
    UPDATE ppw_booking_drafts SET show_name=$4,revision=revision+1
    WHERE world_id=$1 AND promotion_id=$2 AND draft_id=$3
    AND status='DRAFT' AND lock_ready_fingerprint IS NULL`,
    [input.worldId,input.promotionId,input.draftId,name]);
   return {draftId:input.draftId,year:input.year,week:input.week,
    previousName:draft.show_name,newName:name};
  }
 });
}

/** One bounded end-of-season read and one batch commitment within certified World Lock. */
export async function commitNextAiPremiumSeason(tx:SqlRows,worldId:string,year:number){
 if(year>=10000)return;
 const evidence=await tx.query<{
  promotion_id:string;name:string;tier:StandingTier;cadence:number;interval:number;
  start_year:number;series:ShowSeries[];current:unknown;cash:number;weekly_net:number|null;
  overhead:number;distress:string|null;talent:number;last_week:number|null;
  ppv_net:number|null;ppv_demand:number|null;tv_net:number|null;tv_demand:number|null;
 }>(`
  SELECT p.promotion_id,p.name,p.tier,p.event_cadence_weeks AS cadence,
   w.major_event_interval_weeks AS interval,w.premium_plan_start_year AS start_year,
   p.cash::float8 AS cash,p.last_weekly_net::float8 AS weekly_net,
   coalesce(p.weekly_fixed_overhead,0)::float8 AS overhead,p.financial_distress AS distress,
   plan.events AS current,coalesce(stock.series,'[]') AS series,
   form.*,talent.count AS talent
  FROM ppw_promotions p JOIN ppw_worlds w USING(world_id)
  LEFT JOIN ppw_annual_premium_plans plan ON (plan.world_id,plan.promotion_id,plan.year)=
   (p.world_id,p.promotion_id,$2)
  LEFT JOIN LATERAL (
   SELECT jsonb_agg(jsonb_build_object('seriesId',s.series_id,'name',s.name,'role',s.role,
    'eventType',s.event_type,'cadenceWeeks',s.cadence_weeks,'anchorWeek',s.anchor_week,
    'importance',s.importance,'active',s.active) ORDER BY s.series_id) AS series
   FROM ppw_show_series s
   WHERE s.world_id=p.world_id AND s.promotion_id=p.promotion_id AND s.active
  ) stock ON true
  LEFT JOIN LATERAL (
   SELECT max(e.week) FILTER(WHERE d.booking_class='PREMIUM') AS last_week,
    avg(e.net_result) FILTER(WHERE d.booking_class='PREMIUM')::float8 AS ppv_net,
    avg(e.attendance::float8/greatest(1,least(e.expected_demand,v.capacity)))
     FILTER(WHERE d.booking_class='PREMIUM') AS ppv_demand,
    avg(e.net_result) FILTER(WHERE d.booking_class='REGULAR')::float8 AS tv_net,
    avg(e.attendance::float8/greatest(1,least(e.expected_demand,v.capacity)))
     FILTER(WHERE d.booking_class='REGULAR') AS tv_demand
   FROM ppw_show_economics e
   JOIN ppw_booking_drafts d ON (d.world_id,d.draft_id)=(e.world_id,e.show_id)
   LEFT JOIN ppw_venues v ON (v.world_id,v.venue_id)=(d.world_id,d.venue_id)
   WHERE e.world_id=p.world_id AND e.promotion_id=p.promotion_id AND e.year=$2
  ) form ON true
  LEFT JOIN LATERAL (
   SELECT count(DISTINCT c.person_id)::integer AS count
   FROM ppw_contracts c JOIN ppw_people person USING(world_id,person_id)
   WHERE c.world_id=p.world_id AND c.promotion_id=coalesce(p.parent_promotion_id,p.promotion_id)
    AND c.status='SIGNED' AND person.status='ACTIVE' AND NOT person.manager_only
    AND c.start_week_index<=$2*52+3 AND c.expires_week_index>=$2*52+3
    AND (c.remaining_dates IS NULL OR c.remaining_dates>=2)
    AND (p.parent_promotion_id IS NULL OR EXISTS (
     SELECT FROM ppw_wrestler_promotion_affiliations a
     WHERE (a.world_id,a.promotion_id,a.person_id)=(p.world_id,p.promotion_id,c.person_id)))
  ) talent ON true
  WHERE p.world_id=$1 AND w.show_economics_enabled AND $2+1>=w.premium_plan_start_year
   AND p.management_mode='AI' AND p.lifecycle IN ('ACTIVE','DISTRESSED','STEWARDED')
   AND NOT EXISTS(SELECT FROM ppw_promotion_controls c
    WHERE (c.world_id,c.promotion_id)=(p.world_id,p.promotion_id) AND c.active)
   AND NOT EXISTS(SELECT FROM ppw_annual_premium_plans locked
    WHERE (locked.world_id,locked.promotion_id,locked.year)=(p.world_id,p.promotion_id,$2+1))
   AND NOT EXISTS(SELECT FROM ppw_booking_drafts d
    WHERE (d.world_id,d.promotion_id,d.year)=(p.world_id,p.promotion_id,$2+1)
     AND d.booking_class='PREMIUM' AND d.status IN ('DRAFT','SUBMITTED'))
  ORDER BY p.promotion_id LIMIT 129`,[worldId,year]);
 if(evidence.length>128)throw new Error("Annual premium planning exceeds World bounds");
 const plans=evidence.map(row=>{
  const series=row.series.length?row.series:defaults(row.name,row.cadence,row.interval??4);
  const current=row.current!==null?validatedEvents(row.current):
   year>=row.start_year?suggestedAnnualPremiumEvents(series,row.tier,year,row.name):
    ["WWE","AEW"].includes(row.name)?projectYearEvents(series,year):[];
  const reserve=authenticPremiumReserve(row.promotion_id,row.name);
  const events=nextAiPremiumSeason({tier:row.tier,series,current,
   lastDeliveredWeek:row.last_week??undefined,reserve,evidence:{
    cash:row.cash,weeklyNet:row.weekly_net,fixedOverhead:row.overhead,distress:row.distress,
    meanNet:row.ppv_net??(current.length===0?row.tv_net:null),
    meanDemand:row.ppv_demand??(current.length===0?row.tv_demand:null),availableTalent:row.talent
   }});
  return {promotion:row.promotion_id,tier:row.tier,events};
 });
 if(plans.length)await tx.query(`
  INSERT INTO ppw_annual_premium_plans(world_id,promotion_id,year,events,tier_at_commit,confirmed_week_index)
  SELECT $1,x.promotion,$2+1,x.events,x.tier,$2*52-1
  FROM jsonb_to_recordset($3::jsonb) x(promotion text,tier text,events jsonb)
  ON CONFLICT(world_id,promotion_id,year) DO NOTHING`,[worldId,year,JSON.stringify(plans)]);
}
