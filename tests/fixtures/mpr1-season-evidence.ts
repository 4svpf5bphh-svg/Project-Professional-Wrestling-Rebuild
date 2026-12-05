import {withWorldTransaction,type TransactionPool} from "../../src/db/transaction.js";

/** Disposable comparison only. Query the same immutable facts on both revisions. */
export async function captureMpr1Season(pool:TransactionPool,world:string){
 return withWorldTransaction(pool,async tx=>{
  await tx.query("SET TRANSACTION READ ONLY",[]);
  const shows=await tx.query<{
   promotion:string;week:number;name:string|null;format:string;cadence:number;outcome:string;
   deal:string|null;matches:number;angles:number;booked:number;delivered:number;
   shortest:number|null;stars475:number;stars5:number;attendance:number|null;net:string|null;
   tier:string;programme:string|null;status:string|null;slot:number|null;target:number|null;
  }>(`
   SELECT d.promotion_id AS promotion,d.week,d.show_name AS name,d.booking_class AS format,
    p.tier,p.event_cadence_weeks AS cadence,
    to_jsonb(e)->'programme_delivery'->>'format' AS programme,
    to_jsonb(e)->'programme_delivery'->>'status' AS status,
    (to_jsonb(e)->'programme_delivery'->>'slotMinutes')::int AS slot,
    (to_jsonb(e)->'programme_delivery'->>'targetMinutes')::int AS target,CASE WHEN s.show_id IS NOT NULL THEN 'CERTIFIED' ELSE d.status END AS outcome,
    deal.offer_code AS deal,card.matches,card.angles,card.booked,card.delivered,
    card.shortest,card.stars475,card.stars5,e.attendance,e.net_result::text AS net
   FROM ppw_booking_drafts d
   JOIN ppw_promotions p USING(world_id,promotion_id)
   LEFT JOIN ppw_completed_shows s ON (s.world_id,s.show_id)=(d.world_id,d.draft_id)
   LEFT JOIN ppw_show_economics e ON (e.world_id,e.show_id)=(s.world_id,s.show_id)
   LEFT JOIN LATERAL (
    SELECT offer_code FROM ppw_commercial_deals c
    WHERE (c.world_id,c.promotion_id)=(d.world_id,d.promotion_id) AND c.kind='BROADCAST'
     AND d.booking_class='REGULAR' AND d.week-1 BETWEEN c.start_week_index AND c.end_week_index
    ORDER BY c.start_week_index DESC,c.deal_id DESC LIMIT 1
   ) deal ON true
   LEFT JOIN LATERAL (
    SELECT count(*) FILTER (WHERE slot.kind='MATCH')::int AS matches,
     count(*) FILTER (WHERE slot.kind='SEGMENT')::int AS angles,
     coalesce(sum(CASE WHEN slot.kind='MATCH' THEN coalesce((slot.payload->>'plannedLengthMinutes')::int,14)
      ELSE coalesce((slot.payload->>'durationMinutes')::int,5) END),0)::int AS booked,
     coalesce(sum(CASE WHEN slot.kind='MATCH' THEN f.actual_minutes
      WHEN a.authored_outcome='HAPPENS' THEN coalesce((slot.payload->>'durationMinutes')::int,5)
      ELSE 0 END),0)::int AS delivered,
     min(f.actual_minutes) AS shortest,
     count(*) FILTER (WHERE f.rating_stars=4.75)::int AS stars475,
     count(*) FILTER (WHERE f.rating_stars=5)::int AS stars5
    FROM ppw_card_slots slot
    LEFT JOIN ppw_completed_match_report_facts f
     ON (f.world_id,f.show_id,f.match_id)=(slot.world_id,slot.draft_id,slot.slot_id)
    LEFT JOIN ppw_completed_show_segments a
     ON (a.world_id,a.show_id,a.slot_id)=(slot.world_id,slot.draft_id,slot.slot_id)
    WHERE (slot.world_id,slot.draft_id)=(d.world_id,d.draft_id)
   ) card ON true
   WHERE d.world_id=$1 AND d.year=1 AND (s.show_id IS NOT NULL OR d.status='CANCELLED')
   ORDER BY d.promotion_id,d.week,d.booking_class
  `,[world]);
  const cohorts=new Map<string,(typeof shows)[number][]>();
  for(const show of shows){
   const key=show.promotion+"/"+show.format+"/"+(show.name?.startsWith("Monday Night Raw")?"RAW":"other");
   const cohort=cohorts.get(key)??[];
   cohort.push(show);
   cohorts.set(key,cohort);
  }
  const groups=Object.fromEntries([...cohorts].map(([key,rows])=>{
   const cert=rows.filter(x=>x.outcome==="CERTIFIED");
   const total=(field:"matches"|"angles"|"booked"|"delivered"|"stars475"|"stars5")=>
    cert.reduce((sum,show)=>sum+show[field],0);
   return [key,{cadence:rows[0]!.cadence,certified:cert.length,cancelled:rows.length-cert.length,
    tier:rows[0]!.tier,deals:[...new Set(cert.map(x=>x.deal))],
    slots:[...new Set(cert.map(x=>x.slot))],
    delivery:Object.fromEntries(["FULFILLED","MARGINAL","SHORT","OVERRUN"].map(status=>
     [status,cert.filter(show=>show.status===status).length])),
    oneMatch:cert.filter(x=>x.matches===1).length,matches:total("matches"),angles:total("angles"),
    booked:total("booked"),delivered:total("delivered"),stars475:total("stars475"),stars5:total("stars5")}];
  }));
  const slotMix:Record<string,{
   shows:number;matches:number;angles:number;booked:number;delivered:number;target:number;oneMatch:number;
   fulfilled:number;marginal:number;short:number;overrun:number;
  }>={};
  for(const show of shows){
   if(!show.programme||show.outcome!=="CERTIFIED")continue;
   const key=show.slot===null?show.programme:show.programme+"/"+show.slot;
   const totals=slotMix[key]??={shows:0,matches:0,angles:0,booked:0,delivered:0,target:0,
    oneMatch:0,fulfilled:0,marginal:0,short:0,overrun:0};
   totals.shows++;
   totals.matches+=show.matches;
   totals.angles+=show.angles;
   totals.booked+=show.booked;
   totals.delivered+=show.delivered;
   totals.target+=show.target??0;
   if(show.matches===1)totals.oneMatch++;
   if(show.status==="FULFILLED")totals.fulfilled++;
   if(show.status==="MARGINAL")totals.marginal++;
   if(show.status==="SHORT")totals.short++;
   if(show.status==="OVERRUN")totals.overrun++;
  }
  const continuity=await tx.query(`
   SELECT status,count(*)::int AS weeks FROM ppw_week_continuity_assessments
   WHERE world_id=$1 GROUP BY status ORDER BY status`,[world]);
  const news=await tx.query(`
   SELECT n.week,count(*)::int AS articles,count(DISTINCT n.story_key)::int AS keys
   FROM ppw_world_news_items n WHERE n.world_id=$1 AND n.desk='OFFICIAL'
    AND n.story_key LIKE 'match:%' AND n.week BETWEEN 37 AND 42
   GROUP BY n.week ORDER BY n.week`,[world]);
  return {groups,slotMix,continuity,news,lateSeason:shows.filter(x=>x.week>=37&&x.week<=42),
   shortest:shows.filter(x=>x.outcome==="CERTIFIED"&&x.matches===1).slice(0,20)};
 });
}
