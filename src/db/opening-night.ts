import {COMMERCIAL_COMPANIES} from "../domain/commercial-offers.js";
import {composeConfirmedSigningNews,type WorldNewsStory} from "./world-news.js";
import type {SqlRows} from "./world-operations.js";

export type OpeningBid={
 category:"TALENT"|"STAFF"|"BROADCAST"|"SPONSOR";
 name:string;
 status:"ACCEPTED"|"SIGNED"|"REJECTED"|"UNAVAILABLE"|"EXPIRED"|"WITHDRAWN";
 amount?:number;
 weeks?:number;
 start?:number;
 family?:"EXCLUSIVE"|"LIMITED_NON_EXCLUSIVE"|"ONE_OFF";
 dates?:number;
 guarantee?:number;
 appearance?:number;
 bonus?:number;
 rival?:string;
 reason?:string;
};

export type OpeningReport={
 bids:OpeningBid[];
 bidCount:number;
 cash:number;
 payroll:number;
 broadcastDay:number|null;
 broadcastHour:number|null;
};

export type OpeningStory=Pick<WorldNewsStory,"key"|"title"|"summary"|"promotionId"|"promotionName"|"desk"|"certainty">;

/** Snapshots only this transaction's preparation receipts. Competitive Week 1
 * shares the numeric index, so later bids must never change the opening report.
 */
export async function recordOpeningNight(tx:SqlRows,worldId:string){
 const founders=await tx.query<{
  promotion_id:string;name:string;cash:number;payroll:number;broadcast_day:number|null;broadcast_hour:number|null;
  broadcaster:string|null;sponsor:string|null;
  bid_count:number;bids:(OpeningBid&{code?:string})[];
 }>(`
  WITH talent AS (
   SELECT b.promotion_id,b.offer_id,b.person_id,b.terms,b.status,b.rejection_reason,n.name
   FROM ppw_contract_offers b JOIN ppw_people n USING(world_id,person_id)
   JOIN ppw_founding_promotions f USING(world_id,promotion_id)
   WHERE b.world_id=$1 AND b.submitted_week_index=0 AND NOT b.ai_bid AND b.source_contract_id IS NULL
  ), outcomes AS (
   SELECT t.promotion_id,t.offer_id,'TALENT' AS category,t.status,
    jsonb_strip_nulls(jsonb_build_object('category','TALENT','name',t.name,'status',t.status,
    'start',c.start_week_index,'weeks',c.expires_week_index-c.start_week_index+1,
    'family',c.family,'dates',c.date_entitlement,'guarantee',c.weekly_guarantee,'appearance',c.appearance_fee,
    'bonus',c.signing_bonus,'rival',rival.name,'reason',t.rejection_reason)) AS bid
   FROM talent t LEFT JOIN ppw_contracts c ON c.world_id=$1 AND c.contract_id='offer:'||t.offer_id
   LEFT JOIN LATERAL (
    SELECT p.name FROM talent other JOIN ppw_promotions p ON p.world_id=$1 AND p.promotion_id=other.promotion_id
    WHERE t.status='REJECTED' AND other.person_id=t.person_id AND other.promotion_id<>t.promotion_id
     AND other.status='ACCEPTED' ORDER BY p.promotion_id LIMIT 1
   ) rival ON true
   UNION ALL
   SELECT b.promotion_id,b.offer_id,'STAFF',b.status,jsonb_strip_nulls(jsonb_build_object(
    'category','STAFF','name',b.staff_name,'status',b.status,'amount',e.weekly_salary,'weeks',e.term_weeks))
   FROM ppw_sealed_staff_offers b LEFT JOIN ppw_staff_employments e
    ON e.world_id=b.world_id AND e.employment_id=b.offer_id
   WHERE b.world_id=$1 AND b.week_index=0
   UNION ALL
   SELECT b.promotion_id,b.offer_id,b.kind,b.status,jsonb_strip_nulls(jsonb_build_object(
    'category',b.kind,'code',b.offer_code,'status',b.status,
    'amount',d.agreed_income,'weeks',d.end_week_index-d.start_week_index+1))
   FROM ppw_sealed_commercial_offers b LEFT JOIN ppw_commercial_deals d
    ON d.world_id=b.world_id AND d.deal_id=b.offer_id
   WHERE b.world_id=$1 AND b.week_index=0
  )
  SELECT f.promotion_id,p.name,p.cash::float8,
   coalesce((SELECT sum((e.payload->>'amount')::bigint) FROM ppw_ledger_events e
    WHERE e.world_id=f.world_id AND e.year=1 AND e.week=1 AND e.event_type='FOUNDING_PREPARATION_PAID'
     AND e.payload->>'promotionId'=f.promotion_id),0)::float8 AS payroll,
   tv.offer_code AS broadcaster,tv.airing_day AS broadcast_day,tv.airing_hour AS broadcast_hour,
   sponsor.offer_code AS sponsor,
   (SELECT count(*)::int FROM outcomes b WHERE b.promotion_id=f.promotion_id) AS bid_count,
   coalesce((SELECT jsonb_agg(recent.bid ORDER BY recent.category,recent.offer_id) FROM (
    SELECT b.category,b.offer_id,b.bid FROM outcomes b WHERE b.promotion_id=f.promotion_id
    ORDER BY (b.status IN ('SIGNED','ACCEPTED')) DESC,(b.category<>'TALENT') DESC,b.offer_id LIMIT 24
   ) recent),'[]') AS bids
  FROM ppw_founding_promotions f JOIN ppw_promotions p USING(world_id,promotion_id)
  LEFT JOIN ppw_commercial_deals tv ON (tv.world_id,tv.promotion_id)=(f.world_id,f.promotion_id)
   AND tv.kind='BROADCAST' AND tv.status='ACTIVE' AND 0 BETWEEN tv.start_week_index AND tv.end_week_index
  LEFT JOIN ppw_commercial_deals sponsor ON (sponsor.world_id,sponsor.promotion_id)=(f.world_id,f.promotion_id)
   AND sponsor.kind='SPONSOR' AND sponsor.status='ACTIVE' AND 0 BETWEEN sponsor.start_week_index AND sponsor.end_week_index
  WHERE f.world_id=$1 ORDER BY f.promotion_id`,[worldId]);
 const reports=founders.map(f=>({
  promotion_id:f.promotion_id,
  report:{bids:f.bids.map(({code,...bid})=>({...bid,name:code?(COMMERCIAL_COMPANIES[code]?.name??code):bid.name})),
   bidCount:f.bid_count,cash:f.cash,payroll:f.payroll,broadcastDay:f.broadcast_day,broadcastHour:f.broadcast_hour} satisfies OpeningReport,
 }));
 const landscape=await tx.query<{
  promotion_id:string;name:string;tier:string;parent_name:string|null;broadcaster:string|null;
  sponsor:string|null;cadence:number|null;staff_roles:string[];founder:boolean;
 }>(`
  SELECT p.promotion_id,p.name,p.tier,parent.name AS parent_name,
   tv.offer_code AS broadcaster,sponsor.offer_code AS sponsor,
   p.event_cadence_weeks AS cadence,f.promotion_id IS NOT NULL AS founder,
   ARRAY(SELECT DISTINCT payload->>'role' FROM ppw_ledger_events e
    WHERE e.world_id=p.world_id AND e.year=1 AND e.week=1 AND e.event_type='STAFF_HIRED'
     AND e.payload->>'promotionId'=p.promotion_id ORDER BY 1 LIMIT 6) AS staff_roles
  FROM ppw_promotions p LEFT JOIN ppw_promotions parent
   ON parent.world_id=p.world_id AND parent.promotion_id=p.parent_promotion_id
  LEFT JOIN ppw_founding_promotions f ON (f.world_id,f.promotion_id)=(p.world_id,p.promotion_id)
  LEFT JOIN ppw_commercial_deals tv ON (tv.world_id,tv.promotion_id)=(p.world_id,p.promotion_id)
   AND tv.kind='BROADCAST' AND tv.status='ACTIVE' AND 0 BETWEEN tv.start_week_index AND tv.end_week_index
  LEFT JOIN ppw_commercial_deals sponsor ON (sponsor.world_id,sponsor.promotion_id)=(p.world_id,p.promotion_id)
   AND sponsor.kind='SPONSOR' AND sponsor.status='ACTIVE' AND 0 BETWEEN sponsor.start_week_index AND sponsor.end_week_index
  WHERE p.world_id=$1 AND p.lifecycle='ACTIVE'
  ORDER BY founder DESC,p.promotion_id LIMIT 24`,[worldId]);
 const signings=await tx.query<{
  eventId:string;personId:string;personName:string;promotionId:string;promotionName:string;
  family:string;headliner:boolean;
 }>(`
  SELECT e.event_id::text AS "eventId",n.person_id AS "personId",n.name AS "personName",
   p.promotion_id AS "promotionId",p.name AS "promotionName",c.family,
   coalesce(greatest(n.popularity,n.recognition)>=75,false) AS headliner
  FROM ppw_ledger_events e
  JOIN ppw_contracts c ON c.world_id=e.world_id AND c.contract_id='offer:'||(e.payload->>'offerId')
  JOIN ppw_people n ON (n.world_id,n.person_id)=(c.world_id,c.person_id)
  JOIN ppw_promotions p ON (p.world_id,p.promotion_id)=(c.world_id,c.promotion_id)
  WHERE e.world_id=$1 AND e.year=1 AND e.week=1 AND e.event_type='CONTRACT_SIGNED'
  ORDER BY n.popularity DESC NULLS LAST,e.event_id LIMIT 32`,[worldId]);
 const byPerson=new Map<string,typeof signings>();
 for(const signed of signings)byPerson.set(signed.personId,[...(byPerson.get(signed.personId)??[]),signed]);
 const publicStories:OpeningStory[]=landscape.flatMap(p=>{
  const broadcaster=p.broadcaster&&COMMERCIAL_COMPANIES[p.broadcaster]?.name;
  const sponsor=p.sponsor&&COMMERCIAL_COMPANIES[p.sponsor]?.name;
  if(!p.founder&&!broadcaster&&!sponsor&&!p.staff_roles.length)return [];
  const title=broadcaster?p.name+" opens on "+broadcaster:p.founder?p.name+" opens with a house show":
   sponsor?sponsor+" backs "+p.name:p.name+" adds to its backroom team";
  const copy=[
   broadcaster?broadcaster+" takes the company’s regular programming from Week 1. The first delivery will give the network its first audience figures of this World.":
    p.founder?"The opening commitment is to the live crowd. The first gate and the card that draws it will shape the company’s case for television.":null,
   sponsor?sponsor+" has signed on as a sponsor for the opening stretch.":null,
   !p.founder&&p.staff_roles.length?"The company has filled "+p.staff_roles.map(role=>role.toLowerCase().replaceAll("_"," ")).join(" and ")+" vacancies ahead of the opening fixtures.":null,
  ].filter(Boolean);
  return [{key:"opening:show:"+p.promotion_id,desk:"OFFICIAL",certainty:"CONFIRMED",
   promotionId:p.promotion_id,promotionName:p.name,title,summary:copy.join(" ")}];
 });
 const incumbents=landscape.filter(p=>!p.founder&&!p.parent_name);
 const top=incumbents.filter(p=>p.tier==="GLOBAL"||p.tier==="NATIONAL").slice(0,4);
 const independents=landscape.filter(p=>p.tier==="INDEPENDENT").slice(0,5);
 for(const [key,group,title,summary] of [
  ["established",top,"The established names set the opening pace",
   "The national and global promotions enter with established distribution and audiences. Their first certified results will show how much of that reach translates into viewers and paying crowds across this World."],
  ["independents",independents,"A crowded field for the independents",
   "The independent circuit brings new offices and established operations into the same calendar. The first shows will give fans a basis for comparing their cards and give promoters the evidence to pursue wider distribution."],
 ] as const){
  const lead=group[0];
  if(lead)publicStories.push({key:"opening:"+key,desk:"OFFICIAL",certainty:"CONFIRMED",
   promotionId:lead.promotion_id,promotionName:lead.name,title,
   summary:group.map(p=>p.name).join(", ")+". "+summary});
 }
 for(const group of byPerson.values()){
  const first=group[0]!;
  const otherNames=[...new Set(group.map(s=>s.promotionName))];
  if(otherNames.length>1&&group.every(s=>s.family!=="EXCLUSIVE")){
   publicStories.push({key:"opening:shared-signing:"+group.map(s=>s.eventId).join(","),desk:"OFFICIAL",certainty:"CONFIRMED",
    promotionId:first.promotionId,promotionName:first.promotionName,
    title:first.personName+" signs with "+otherNames.join(" and "),
    summary:first.personName+" signed non-exclusive agreements with "+otherNames.join(" and ")+
     ". The promotions can use the wrestler when available. None controls their full schedule."});
   continue;
  }
  publicStories.push(...composeConfirmedSigningNews(group.map(s=>({...s,eventType:"CONTRACT_SIGNED"})))
   .map(({showId,sourceKind,rumourSubject,...story})=>story));
 }
 const shared=[...byPerson.values()].find(group=>new Set(group.map(s=>s.promotionId)).size>1&&
  group.every(s=>s.family!=="EXCLUSIVE"));
 const house=landscape.find(p=>p.founder&&!p.broadcaster);
 const television=landscape.find(p=>p.founder&&p.broadcaster);
 if(shared){
  const first=shared[0]!;
  publicStories.push({key:"opening:dirt:shared",desk:"DIRT",certainty:"SPECULATION",
   promotionId:first.promotionId,promotionName:first.promotionName,
   title:"Which crowd gets "+first.personName+" first?",
   summary:"Both signings are public. The interesting question is which booker can make the first appearance count. Neither promotion has confirmed a match."});
 }
 if(house)publicStories.push({key:"opening:dirt:gate",desk:"DIRT",certainty:"SPECULATION",
  promotionId:house.promotion_id,promotionName:house.name,title:"A live gate puts "+house.name+" under the microscope",
  summary:"With a house-show opener, the local crowd holds the first verdict. A strong paid gate could help the new office pitch for TV later. The venue and card will tell us how ambitious that first bet is."});
 if(television)publicStories.push({key:"opening:dirt:television",desk:"DIRT",certainty:"SPECULATION",
  promotionId:television.promotion_id,promotionName:television.name,title:"Can "+television.name+" give viewers a reason to return?",
  summary:"The opening distribution is secure. Keeping a weekly audience is a different job. Watch for a clear programme through the first few cards and a main event that gives the next episode something to sell."});
 if(!house&&!television&&incumbents[0]){
  const p=incumbents[0];
  publicStories.push({key:"opening:dirt:incumbents",desk:"DIRT",certainty:"SPECULATION",
   promotionId:p.promotion_id,promotionName:p.name,title:"Can the old guard hold its audience?",
   summary:"Opening bills and early crowds will tell us which promotions can turn their established names into momentum."});
 }
 await tx.query(`WITH reports AS (
  UPDATE ppw_founding_promotions f SET opening_report=x.report
  FROM jsonb_to_recordset($2::jsonb) AS x(promotion_id text,report jsonb)
  WHERE f.world_id=$1 AND f.promotion_id=x.promotion_id AND f.opening_report IS NULL
 )
 UPDATE ppw_worlds SET opening_news=$3::jsonb WHERE world_id=$1 AND opening_news IS NULL`,
 [worldId,JSON.stringify(reports),JSON.stringify(publicStories)]);
}
