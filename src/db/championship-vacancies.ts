import {applyWorldCommand} from "./world-commands.js";
import type {SqlRows} from "./world-operations.js";
import type {TransactionPool} from "./transaction.js";
import {foundingHomeActiveSql} from "./founding-guest-rights.js";
import {reignPeopleSql} from "./interim-championships.js";
import type {CompletedShowReceipt} from "../domain/completed-show-receipt.js";
import type {SegmentCrowdContext} from "../simulation/legacy/segment-crowd.js";

export const titleVacancyReasons=["VOLUNTARY","UNABLE_TO_DEFEND","PROMOTION_DECISION"] as const;
type ManualReason=typeof titleVacancyReasons[number];
export interface VacateChampionshipInput{
 worldId:string;promotionId:string;championshipId:string;playerId:string;
 requestId:string;expectedRevision:number;reason:ManualReason;
}

export async function vacatePromotionChampionship(pool:TransactionPool,input:VacateChampionshipInput){
 if(!titleVacancyReasons.includes(input.reason))throw new Error("Choose why the reign is ending");
 return applyWorldCommand(pool,{...input,commandType:"VACATE_CHAMPIONSHIP",requiresOpenWeek:true,
  execute:async tx=>{
   const rows=await tx.query<{reign_id:string}>(`
    WITH closing AS (
     UPDATE ppw_championship_reigns r
     SET status='ENDED',ended_week_index=(w.year-1)*52+w.week-1,end_reason=$5
     FROM ppw_championships c JOIN ppw_worlds w USING(world_id)
     WHERE c.world_id=$1 AND c.promotion_id=$2 AND c.championship_id=$3
      AND r.world_id=c.world_id AND r.promotion_id=c.promotion_id
      AND r.championship_id=c.championship_id AND r.reign_id=c.current_reign_id
      AND r.status='ACTIVE' AND c.status='ACTIVE' AND w.next_lock_at>clock_timestamp()
      AND EXISTS(SELECT FROM ppw_promotion_controls control
       JOIN ppw_memberships m USING(world_id,player_id)
       JOIN ppw_promotions p USING(world_id,promotion_id)
       WHERE control.world_id=c.world_id AND control.promotion_id=c.promotion_id AND control.active
        AND control.player_id=$4 AND m.status='ACTIVE' AND p.lifecycle='ACTIVE')
      AND NOT EXISTS(SELECT FROM ppw_booking_drafts d
       JOIN ppw_card_slots s ON s.world_id=d.world_id AND s.draft_id=d.draft_id
       WHERE d.world_id=c.world_id AND d.promotion_id=c.promotion_id
        AND (d.year,d.week)>=(w.year,w.week)
        AND (d.status='SUBMITTED' OR (d.status='DRAFT' AND d.lock_ready_fingerprint IS NOT NULL))
        AND s.kind='MATCH' AND s.payload->>'championshipId'=c.championship_id)
     RETURNING r.reign_id,w.year,w.week
    ), vacant AS (
     UPDATE ppw_championships c SET current_reign_id=NULL
     FROM closing WHERE c.world_id=$1 AND c.promotion_id=$2 AND c.championship_id=$3
     RETURNING closing.*
    ), cycle AS (
     UPDATE ppw_interim_title_cycles i SET closed_week_index=(v.year-1)*52+v.week-1,
      close_reason='LINEAL_VACANCY' FROM vacant v
     WHERE (i.world_id,i.promotion_id,i.championship_id)=($1,$2,$3) AND i.closed_week_index IS NULL
     RETURNING i.interim_reign_id,i.closed_week_index
    ), interim_ended AS (
     UPDATE ppw_championship_reigns r SET status='ENDED',ended_week_index=cycle.closed_week_index
     FROM cycle WHERE (r.world_id,r.promotion_id,r.championship_id,r.reign_id)=($1,$2,$3,cycle.interim_reign_id)
      AND r.status='ACTIVE'
    )
    INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
    SELECT $1,year,week,'CHAMPIONSHIP_VACATED',jsonb_build_object(
     'promotionId',$2::text,'championshipId',$3::text,'reignId',reign_id,'reason',$5::text)
    FROM vacant RETURNING payload->>'reignId' AS reign_id
   `,[input.worldId,input.promotionId,input.championshipId,input.playerId,input.reason]);
   if(rows.length!==1)throw new Error("Choose a held title without a confirmed championship match in your promotion");
   return {championshipId:input.championshipId,endedReignId:rows[0]!.reign_id};
  }});
}

/** Explicit player-authored voluntary championship vacancy via a certified
 * promo or interview. Runs inside the show certification transaction AFTER
 * match title contests so a champion who already lost the belt earlier on the
 * same card cannot vacate the new champion's reign. */
export async function settleCertifiedPromoTitleVacancies(
 tx:SqlRows,receipt:CompletedShowReceipt,segments:readonly SegmentCrowdContext[],
):Promise<number>{
 const outcomeBySlot=new Map(receipt.segments.map(s=>[s.slotId,s.outcome]));
 const candidates=segments
  .filter(({segment})=>segment.scene?.purpose==="VACATE_CHAMPIONSHIP"&&
   Boolean(segment.vacatedChampionshipId)&&
   ["PROMO","INTERVIEW"].includes(segment.kind)&&
   outcomeBySlot.get(segment.slotId)==="HAPPENS")
  .sort((a,b)=>a.segment.position-b.segment.position);
 if(!candidates.length)return 0;
 const weekIndex=(receipt.year-1)*52+receipt.week-1;
 let vacated=0;
 for(const {segment} of candidates){
  const championshipId=segment.vacatedChampionshipId!;
  const rows=await tx.query<{reign_id:string}>(`
   WITH target AS (
    SELECT c.world_id,c.promotion_id,c.championship_id,r.reign_id
    FROM ppw_championships c
    JOIN ppw_championship_reigns r ON (r.world_id,r.promotion_id,r.championship_id,r.reign_id)=
     (c.world_id,c.promotion_id,c.championship_id,c.current_reign_id)
    WHERE c.world_id=$1 AND c.promotion_id=$2 AND c.championship_id=$3
     AND c.status='ACTIVE' AND r.status='ACTIVE'
     AND ${reignPeopleSql("r")} && $4::text[]
    FOR UPDATE OF c
   ), closing AS (
    UPDATE ppw_championship_reigns r
    SET status='ENDED',ended_week_index=$5,end_reason='VOLUNTARY'
    FROM target t
    WHERE (r.world_id,r.promotion_id,r.championship_id,r.reign_id)=
     (t.world_id,t.promotion_id,t.championship_id,t.reign_id)
     AND r.status='ACTIVE'
    RETURNING r.reign_id
   ), vacant AS (
    UPDATE ppw_championships c SET current_reign_id=NULL
    FROM closing WHERE c.world_id=$1 AND c.promotion_id=$2 AND c.championship_id=$3
    RETURNING closing.reign_id
   ), cycle AS (
    UPDATE ppw_interim_title_cycles i SET closed_week_index=$5,close_reason='LINEAL_VACANCY'
    FROM vacant WHERE (i.world_id,i.promotion_id,i.championship_id)=($1,$2,$3)
     AND i.closed_week_index IS NULL
    RETURNING i.interim_reign_id
   ), interim_ended AS (
    UPDATE ppw_championship_reigns r SET status='ENDED',ended_week_index=$5
    FROM cycle WHERE (r.world_id,r.promotion_id,r.championship_id,r.reign_id)=
     ($1,$2,$3,cycle.interim_reign_id) AND r.status='ACTIVE'
   )
   INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
   SELECT $1,$6,$7,'CHAMPIONSHIP_VACATED',jsonb_build_object(
    'promotionId',$2::text,'championshipId',$3::text,'reignId',reign_id,
    'reason','VOLUNTARY','showId',$8::text,'slotId',$9::text)
   FROM vacant RETURNING payload->>'reignId' AS reign_id
  `,[receipt.worldId,receipt.promotionId,championshipId,[...segment.actorIds],
   weekIndex,receipt.year,receipt.week,receipt.showId,segment.slotId]);
  vacated+=rows.length;
 }
 return vacated;
}

/** Certified rollover, after accepted renewals, contract expiry and retirement.
 * An injury alone never ends a reign. A legal remaining nonexclusive date
 * counts, including a valid Right Hand favour agreement with remaining dates
 * inside its active term. Once a favour agreement expires or exhausts all
 * appearances without a separate live contract, the title vacates cleanly. */
export async function settleDepartedChampions(tx:SqlRows,worldId:string,year:number,week:number){
 const current=(year-1)*52+week-1;
 const liveRightsSql=`EXISTS(SELECT FROM ppw_contracts live
      WHERE live.world_id=r.world_id AND live.person_id=p.person_id
       AND live.status='SIGNED'
       AND $2+1 BETWEEN live.start_week_index AND live.expires_week_index
       AND (
        -- A direct home agreement can still have dates after a rival signing.
        (live.promotion_id=r.promotion_id
         AND (live.family='EXCLUSIVE' OR live.remaining_dates>0)
         AND ${foundingHomeActiveSql("live","$2+1")})
        OR (live.promotion_id=booking.parent_promotion_id
         AND (live.remaining_dates>0 OR (live.family='EXCLUSIVE' AND live.remaining_dates IS NULL))
         AND EXISTS(SELECT FROM ppw_wrestler_promotion_affiliations a
          WHERE a.world_id=r.world_id AND a.person_id=p.person_id
           AND a.promotion_id=r.promotion_id AND a.basis='PARENT_COMPANY')
         AND NOT EXISTS(SELECT FROM ppw_contracts conflict
          WHERE conflict.world_id=live.world_id AND conflict.person_id=live.person_id
           AND conflict.promotion_id<>live.promotion_id AND conflict.family='EXCLUSIVE'
           AND conflict.status='SIGNED' AND $2+1 BETWEEN conflict.start_week_index AND conflict.expires_week_index))
       ))`;
 return tx.query<{promotion_id:string;championship_id:string;reign_id:string;reason:string}>(`
  WITH invalid AS (
   SELECT r.world_id,r.promotion_id,r.championship_id,r.reign_id,
    CASE WHEN r.holder_type='TEAM' AND count(holder.person_id)<2 THEN 'TEAM_DISSOLVED'
     WHEN bool_or(holder.status='RETIRED') THEN 'RETIRED'
     WHEN bool_or(holder.favour_expired) THEN 'FAVOUR_EXPIRED'
     WHEN bool_or(holder.departed) THEN 'EXCLUSIVE_DEPARTURE' END AS reason
   FROM ppw_championships c
   JOIN ppw_championship_reigns r ON (r.world_id,r.promotion_id,r.championship_id,r.reign_id)=
    (c.world_id,c.promotion_id,c.championship_id,c.current_reign_id)
   JOIN ppw_promotions booking ON (booking.world_id,booking.promotion_id)=(r.world_id,r.promotion_id)
   LEFT JOIN LATERAL (
    SELECT p.person_id,p.status,
     NOT ${liveRightsSql}
     AND EXISTS(SELECT FROM ppw_contracts fav
      WHERE fav.world_id=r.world_id AND fav.promotion_id=r.promotion_id
       AND fav.person_id=p.person_id AND fav.contract_id LIKE 'favour:%'
       AND (fav.status='EXPIRED' OR fav.expires_week_index<=$2
        OR coalesce(fav.remaining_dates,0)<=0
        OR NOT ${foundingHomeActiveSql("fav","$2+1")})) AS favour_expired,
     NOT ${liveRightsSql}
     AND EXISTS(SELECT FROM ppw_contracts gone
      WHERE gone.world_id=r.world_id AND gone.person_id=p.person_id
       AND gone.family='EXCLUSIVE'
       AND (((gone.promotion_id=r.promotion_id OR
        (gone.promotion_id=booking.parent_promotion_id AND EXISTS(
         SELECT FROM ppw_wrestler_promotion_affiliations a
         WHERE a.world_id=r.world_id AND a.person_id=p.person_id
          AND a.promotion_id=r.promotion_id AND a.basis='PARENT_COMPANY')))
        AND gone.expires_week_index=$2)
        OR (gone.promotion_id<>r.promotion_id AND gone.status='SIGNED'
         AND $2+1 BETWEEN gone.start_week_index AND gone.expires_week_index))) AS departed
    FROM ppw_people p
    WHERE p.world_id=r.world_id AND (p.person_id=r.person_id OR EXISTS(
     SELECT FROM ppw_tag_team_members t JOIN ppw_tag_teams team USING(world_id,team_id)
     WHERE t.world_id=r.world_id AND t.team_id=r.team_id AND t.person_id=p.person_id
      AND t.active AND team.status='ACTIVE'))
   ) holder ON true
   WHERE c.world_id=$1 AND c.status='ACTIVE' AND r.status='ACTIVE'
   GROUP BY r.world_id,r.promotion_id,r.championship_id,r.reign_id,r.holder_type
  ), ended AS (
   UPDATE ppw_championship_reigns r SET status='ENDED',ended_week_index=$2,end_reason=i.reason
   FROM invalid i WHERE i.reason IS NOT NULL
    AND (r.world_id,r.promotion_id,r.championship_id,r.reign_id)=
    (i.world_id,i.promotion_id,i.championship_id,i.reign_id)
    AND r.status='ACTIVE'
   RETURNING r.promotion_id,r.championship_id,r.reign_id,r.end_reason
  ), vacant AS (
   UPDATE ppw_championships c SET current_reign_id=NULL FROM ended e
   WHERE (c.world_id,c.promotion_id,c.championship_id)=($1,e.promotion_id,e.championship_id)
   RETURNING e.*
  ), cycle AS (
   UPDATE ppw_interim_title_cycles i SET closed_week_index=$2,close_reason='LINEAL_VACANCY'
   FROM vacant v
   WHERE (i.world_id,i.promotion_id,i.championship_id)=($1,v.promotion_id,v.championship_id)
    AND i.closed_week_index IS NULL
   RETURNING i.promotion_id,i.championship_id,i.interim_reign_id
  ), interim_ended AS (
   UPDATE ppw_championship_reigns r SET status='ENDED',ended_week_index=$2
   FROM cycle
   WHERE (r.world_id,r.promotion_id,r.championship_id,r.reign_id)=
    ($1,cycle.promotion_id,cycle.championship_id,cycle.interim_reign_id)
    AND r.status='ACTIVE'
  )
  INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
  SELECT $1,$3,$4,'CHAMPIONSHIP_VACATED',jsonb_build_object(
   'promotionId',promotion_id,'championshipId',championship_id,'reignId',reign_id,'reason',end_reason)
  FROM vacant
  RETURNING payload->>'promotionId' AS promotion_id,payload->>'championshipId' AS championship_id,
   payload->>'reignId' AS reign_id,payload->>'reason' AS reason
 `,[worldId,current,year,week]);
}

/** Publish official PPW Wire news for certified championship vacancies (promo
 * relinquishments and contract-expiry vacancies) within the same World rollover
 * transaction. Bounded and idempotent via ON CONFLICT DO NOTHING. */
export async function publishChampionshipVacancyNews(
 tx:SqlRows,worldId:string,year:number,week:number,
):Promise<number>{
 const events=await tx.query<{
  reign_id:string;promotion_id:string;promotion_name:string;championship_name:string;
  holder_name:string|null;defenses:number;reason:string;show_id:string|null;show_name:string|null;
 }>(`
  SELECT e.payload->>'reignId' AS reign_id,
   p.promotion_id,p.name AS promotion_name,t.name AS championship_name,
   coalesce(person.name,team.name) AS holder_name,
   coalesce(r.defenses,0) AS defenses,
   coalesce(e.payload->>'reason',r.end_reason,'VOLUNTARY') AS reason,
   NULLIF(e.payload->>'showId','') AS show_id,
   d.show_name
  FROM ppw_ledger_events e
  JOIN ppw_world_news_weeks issue ON issue.world_id=e.world_id
   AND issue.year=e.year AND issue.week=e.week
  JOIN ppw_promotions p ON p.world_id=e.world_id AND p.promotion_id=e.payload->>'promotionId'
  JOIN ppw_championships t ON t.world_id=e.world_id
   AND t.promotion_id=e.payload->>'promotionId'
   AND t.championship_id=e.payload->>'championshipId'
  LEFT JOIN ppw_championship_reigns r ON r.world_id=e.world_id
   AND r.promotion_id=e.payload->>'promotionId'
   AND r.championship_id=e.payload->>'championshipId'
   AND r.reign_id=e.payload->>'reignId'
  LEFT JOIN ppw_people person ON person.world_id=r.world_id AND person.person_id=r.person_id
  LEFT JOIN ppw_tag_teams team ON team.world_id=r.world_id AND team.team_id=r.team_id
  LEFT JOIN ppw_booking_drafts d ON d.world_id=e.world_id AND d.draft_id=e.payload->>'showId'
  WHERE e.world_id=$1 AND e.year=$2 AND e.week=$3
   AND e.event_type='CHAMPIONSHIP_VACATED'
  ORDER BY e.event_id LIMIT 32
 `,[worldId,year,week]);
 if(!events.length)return 0;
 const items=events.map(ev=>{
  const holder=ev.holder_name?.trim()||"The champion";
  const defences=ev.defenses>0?" The reign closed with "+ev.defenses+
   (ev.defenses===1?" defence.":" defences."):"";
  let title:string;
  let summary:string;
  if(ev.reason==="FAVOUR_EXPIRED"){
   title=`${ev.championship_name} vacated as ${holder}’s temporary agreement ends`;
   summary=`${ev.promotion_name}’s ${ev.championship_name} is now vacant after ${holder}’s temporary guest agreement ended.${defences} The promotion will need to crown a new champion.`;
  }else if(ev.reason==="VOLUNTARY"){
   const where=ev.show_name?` at ${ev.show_name}`:"";
   title=`${holder} vacates ${ev.championship_name}${where}`;
   summary=`${holder} formally relinquished ${ev.promotion_name}’s ${ev.championship_name}${where}.${defences} The championship is now vacant.`;
  }else if(ev.reason==="RETIRED"){
   title=`${ev.championship_name} vacated following ${holder}’s retirement`;
   summary=`${ev.promotion_name}’s ${ev.championship_name} is vacant after ${holder} retired from active competition.${defences}`;
  }else if(ev.reason==="TEAM_DISSOLVED"){
   title=`${ev.championship_name} vacated after ${holder} split`;
   summary=`${ev.promotion_name}’s ${ev.championship_name} is now vacant following the end of ${holder}.${defences}`;
  }else{
   title=`${ev.championship_name} declared vacant`;
   summary=`${ev.promotion_name}’s ${ev.championship_name} is now vacant after ${holder}’s reign ended.${defences}`;
  }
  return {
   story_key:"title-vacated:"+ev.reign_id,
   desk:"OFFICIAL",
   certainty:"CONFIRMED",
   promotion_id:ev.promotion_id,
   promotion_name:ev.promotion_name,
   show_id:ev.show_id??"",
   title:title.slice(0,240),
   summary:summary.slice(0,600),
   source_kind:ev.show_id?"TITLE":"EVENT",
  };
 });
 const written=await tx.query<{story_key:string}>(`
  INSERT INTO ppw_world_news_items(world_id,year,week,story_key,desk,
   certainty,promotion_id,promotion_name,show_id,title,summary,source_kind)
  SELECT $1,$2,$3,x.story_key,x.desk,x.certainty,x.promotion_id,
   x.promotion_name,NULLIF(x.show_id,''),x.title,x.summary,x.source_kind
  FROM jsonb_to_recordset($4::jsonb) AS x(story_key text,desk text,
   certainty text,promotion_id text,promotion_name text,show_id text,
   title text,summary text,source_kind text)
  ON CONFLICT (world_id,year,week,story_key) DO NOTHING RETURNING story_key`,
  [worldId,year,week,JSON.stringify(items)]);
 return written.length;
}
