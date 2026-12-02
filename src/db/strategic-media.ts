import type {SqlRows} from "./world-operations.js";
import {withSqlClient} from "./postgres.js";
import type {TransactionPool} from "./transaction.js";
import {applyWorldCommand} from "./world-commands.js";
import {readHumanPartners,type PartnerScope} from "./human-promotion-partners.js";
import {publishedShowSql} from "./published-show-sql.js";
import type {WorldNewsStory} from "./world-news.js";

const kinds=["SURPRISE","CHALLENGE","MISDIRECTION","PUBLIC_RECORD"] as const;
type MediaKind=typeof kinds[number];
type MediaPlay={
 promotion_id:string;promotion_name:string;played_week:number;due_week:number;kind:MediaKind;
 a_name:string|null;b_name:string|null;evidence_show:string|null;delivered:boolean;credible_redirect:boolean;
 rival_name:string|null;evidence_name:string|null;rating:number|null;
};
const validId=(id:unknown):id is string=>typeof id==="string"&&id.length>0&&id.length<=200;
const sourceSql=`
 FROM ppw_show_economics e
 JOIN ppw_completed_shows s ON s.world_id=e.world_id AND s.show_id=e.show_id
 JOIN ppw_worlds w ON w.world_id=e.world_id
 JOIN ppw_world_news_weeks edition ON edition.world_id=s.world_id AND edition.year=s.year AND edition.week=s.week
 JOIN ppw_promotions p ON p.world_id=e.world_id AND p.promotion_id=e.promotion_id
 JOIN ppw_booking_drafts d ON d.world_id=s.world_id AND d.draft_id=s.show_id
 WHERE e.world_id=$1 AND e.promotion_id<>$2 AND e.audience_format='PPV'
  AND e.average_match_rating<3 AND ${publishedShowSql("s","w")}
  AND (e.year,e.week) IN (($3::integer,$4::integer),($5::integer,$6::integer))
  AND NOT EXISTS(SELECT 1 FROM ppw_media_plays m WHERE m.world_id=e.world_id
   AND m.promotion_id=$2 AND m.evidence_show=e.show_id)
`;
function evidenceScope(week:number){
 const last=Math.max(0,week-1),previous=Math.max(0,week-2);
 return [Math.floor(last/52)+1,last%52+1,Math.floor(previous/52)+1,previous%52+1];
}
export async function readStrategicMedia(pool:TransactionPool,scope:PartnerScope){
 return withSqlClient(pool,async tx=>{
  const {own}=await readHumanPartners(tx,scope);
  const recent=await tx.query<{kind:MediaKind;playedWeek:number;dueWeek:number;outcome:string|null;demandEffect:number|null}>(`
   SELECT kind,played_week AS "playedWeek",due_week AS "dueWeek",outcome,demand_effect AS "demandEffect"
   FROM ppw_media_plays WHERE world_id=$1 AND promotion_id=$2 AND played_week BETWEEN $3-4 AND $3
   ORDER BY played_week DESC`,[scope.worldId,scope.promotionId,own.week_index]);
  const sources=await tx.query<{showId:string;label:string}>(`
   SELECT s.show_id AS "showId",p.name||' · '||coalesce(d.show_name,'Premium event')||
    ' · '||round(e.average_match_rating::numeric,2)::text||' ★' AS label
   ${sourceSql} ORDER BY e.year DESC,e.week DESC,e.show_id LIMIT 18`,
   [scope.worldId,scope.promotionId,...evidenceScope(own.week_index)]);
  return {open:own.open,revision:own.revision,weekIndex:own.week_index,recent,sources};
 });
}

export async function submitMediaPlay(pool:TransactionPool,scope:PartnerScope&{
 requestId:string;expectedRevision:number;kind:unknown;personA?:unknown;personB?:unknown;evidenceShow?:unknown;
}){
 const {personA,personB,evidenceShow}=scope;
 if(!kinds.includes(scope.kind as MediaKind))throw Error("Choose a media play");
 const kind=scope.kind as MediaKind;
 const promise=kind==="SURPRISE"||kind==="CHALLENGE";
 if((promise&&!validId(personA))||(kind==="CHALLENGE"&&(!validId(personB)||personA===personB))||
  (kind==="PUBLIC_RECORD"&&!validId(evidenceShow)))throw Error("Choose the subjects or certified result for this play");
 return applyWorldCommand(pool,{...scope,requiresOpenWeek:true,commandType:"SUBMIT_MEDIA_PLAY",
  execute:async tx=>{
   const {own}=await readHumanPartners(tx,scope);
   const world=scope.worldId,promo=scope.promotionId,week=own.week_index;
   if(promise){
    const expected=kind==="CHALLENGE"?[personA,personB]:[personA];
    const valid=await tx.query<{person_id:string;booking_division:string}>(`
     SELECT s.person_id,s.booking_division FROM ppw_people s
     WHERE s.world_id=$1 AND s.status='ACTIVE' AND s.person_id=ANY($4::text[])
      AND EXISTS(SELECT 1 FROM ppw_contracts c WHERE c.world_id=s.world_id AND c.person_id=s.person_id
       AND c.promotion_id=$2 AND c.status='SIGNED'
       AND $3 BETWEEN c.start_week_index AND c.expires_week_index
       AND (c.family='EXCLUSIVE' OR c.remaining_dates>0))
      AND NOT EXISTS(SELECT 1 FROM ppw_media_plays m WHERE m.world_id=$1 AND m.promotion_id=$2
       AND m.outcome IS NULL AND m.due_week>=$3)
      `,[world,promo,week,expected]);
    if(valid.length!==expected.length||new Set(valid.map(p=>p.booking_division)).size!==1)
     throw Error("Choose eligible signed wrestlers in the same division and settle any earlier promise first");
   }
   if(kind==="PUBLIC_RECORD"){
    const rows=await tx.query(`SELECT s.show_id ${sourceSql} AND s.show_id=$7`,
     [world,promo,...evidenceScope(week),evidenceShow]);
    if(rows.length!==1)throw Error("Choose a recent, published rival premium result");
   }
   const written=await tx.query<{played_week:number;due_week:number}>(`
    INSERT INTO ppw_media_plays(world_id,promotion_id,played_week,due_week,kind,person_a,person_b,evidence_show)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING RETURNING played_week,due_week`,
    [world,promo,week,week+(promise?1:0),kind,promise?personA:null,
     kind==="CHALLENGE"?personB:null,kind==="PUBLIC_RECORD"?evidenceShow:null]);
   if(!written.length)throw Error("Your promotion already made its media play for this week");
   return {kind,playedWeek:week,dueWeek:written[0]!.due_week};
  }});
}

export async function resolveStrategicMedia(tx:SqlRows,worldId:string,year:number,week:number):Promise<WorldNewsStory[]>{
 const index=(year-1)*52+week-1;
 const rows=await tx.query<MediaPlay>(`
  SELECT a.promotion_id,p.name AS promotion_name,a.played_week,a.due_week,a.kind,
   first.name AS a_name,second.name AS b_name,a.evidence_show,
   rival.name AS rival_name,d.show_name AS evidence_name,e.average_match_rating::double precision AS rating,
   EXISTS(SELECT 1 FROM ppw_completed_shows s JOIN ppw_completed_show_matches m USING(world_id,show_id)
    JOIN ppw_card_slots slot ON slot.world_id=m.world_id AND slot.draft_id=m.show_id AND slot.slot_id=m.match_id
    WHERE s.world_id=a.world_id AND s.promotion_id=a.promotion_id AND s.year=$2 AND s.week=$3 AND
     CASE a.kind
      WHEN 'SURPRISE' THEN m.actual_winner_side IS NOT NULL AND EXISTS(
       SELECT 1 FROM jsonb_array_elements(slot.payload->'sides') side
       CROSS JOIN LATERAL jsonb_array_elements(side->'participants') member
       WHERE side->>'sideId'=m.actual_winner_side AND member->>'personId'=a.person_a)
      WHEN 'CHALLENGE' THEN
       (slot.payload->'participants') @> jsonb_build_array(jsonb_build_object('personId',a.person_a),
        jsonb_build_object('personId',a.person_b))
       AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(slot.payload->'sides') side
        WHERE side->'participants' @> jsonb_build_array(jsonb_build_object('personId',a.person_a),
         jsonb_build_object('personId',a.person_b)))
      WHEN 'MISDIRECTION' THEN slot.payload ? 'championshipId' ELSE false END
   ) AS delivered,
   CASE WHEN a.kind='MISDIRECTION' THEN EXISTS(
    SELECT 1 FROM ppw_completed_shows s JOIN ppw_completed_match_report_facts fact USING(world_id,show_id)
    WHERE s.world_id=a.world_id AND s.promotion_id=a.promotion_id AND s.year=$2 AND s.week=$3
     AND fact.rating_stars>=4) ELSE false END AS credible_redirect
  FROM ppw_media_plays a JOIN ppw_promotions p USING(world_id,promotion_id)
  LEFT JOIN ppw_people first ON first.world_id=a.world_id AND first.person_id=a.person_a
  LEFT JOIN ppw_people second ON second.world_id=a.world_id AND second.person_id=a.person_b
  LEFT JOIN ppw_show_economics e ON e.world_id=a.world_id AND e.show_id=a.evidence_show
  LEFT JOIN ppw_promotions rival ON rival.world_id=e.world_id AND rival.promotion_id=e.promotion_id
  LEFT JOIN ppw_booking_drafts d ON d.world_id=e.world_id AND d.draft_id=e.show_id
  WHERE a.world_id=$1 AND a.due_week BETWEEN $4 AND $4+1 AND a.outcome IS NULL
  ORDER BY a.promotion_id,a.played_week LIMIT 8`,[worldId,year,week,index]);
 const stories:WorldNewsStory[]=[];
 const outcomes=[];
 for(const row of rows){
  const subject=row.kind==="CHALLENGE"?row.a_name+" vs "+row.b_name:row.a_name;
  const story=(phase:string,desk:"OFFICIAL"|"DIRT",title:string,summary:string,showId="")=>{
   stories.push({key:`media:${row.promotion_id}:${row.played_week}:${phase}`,desk,
    certainty:desk==="OFFICIAL"?"CONFIRMED":"SPECULATION",promotionId:row.promotion_id,
    promotionName:row.promotion_name,showId,title:title.slice(0,240),summary:summary.slice(0,600),sourceKind:"EVENT"});
  };
  if(row.kind==="PUBLIC_RECORD"){
   if(row.rating!==null){
    story("record","OFFICIAL",row.promotion_name+" points to "+row.rival_name+"'s PPV results",
     `The certified card for ${row.evidence_name??"the premium event"} averaged ${row.rating.toFixed(2)} stars. ${row.promotion_name} has used the public result to make its case to fans.`,
     row.evidence_show??"");
    outcomes.push({promotion:row.promotion_id,played:row.played_week,outcome:"SUBSTANTIATED",effect:1});
   }
   continue;
  }
  if(row.kind==="MISDIRECTION"){
   story("rumour","DIRT",row.promotion_name+" teases a title bout",
    "An in-game kayfabe rumour was planted about a championship match on this week's card.");
   story("verdict","OFFICIAL",row.delivered?"A title bout backed up the teaser":
    row.credible_redirect?"A standout match won over fans after the title tease":"The title teaser never made it to the ring",
    row.delivered?"A certified title contest confirmed what the tease had suggested.":
     row.credible_redirect?"The promised title match was absent. A certified four-star match gave fans another reason to talk.":
     "Fans debated the bait-and-switch after the week's certified results showed no title match.");
   outcomes.push({promotion:row.promotion_id,played:row.played_week,
    outcome:row.delivered?"DELIVERED":row.credible_redirect?"MISDIRECTED":"EXPOSED",
    effect:row.delivered||row.credible_redirect?1:-1});
   continue;
  }
  if(row.played_week===index)
   story("tease",row.kind==="CHALLENGE"?"OFFICIAL":"DIRT",
    row.kind==="CHALLENGE"?row.promotion_name+" issues a challenge for "+subject:
     row.promotion_name+" teases a surprise for "+subject,
    row.kind==="CHALLENGE"?"Management challenged both wrestlers to meet by the end of next week.":
     "A planted in-game rumour hints at a win by the end of next week.");
  if(row.delivered||row.due_week===index){
   story("verdict","OFFICIAL",row.delivered?row.promotion_name+" delivers on its tease":
    row.promotion_name+" misses its public promise",
    (row.delivered?"Certified results delivered the promised outcome for ":
     "The deadline passed without the announced outcome for ")+subject+".");
   outcomes.push({promotion:row.promotion_id,played:row.played_week,
    outcome:row.delivered?"DELIVERED":"MISSED",effect:row.delivered?3:-3});
  }
 }
 if(outcomes.length)await tx.query(`
  UPDATE ppw_media_plays m SET outcome=x.outcome,demand_effect=x.effect,effect_week=$2+1
  FROM jsonb_to_recordset($3::jsonb) x(promotion text,played integer,outcome text,effect smallint)
  WHERE m.world_id=$1 AND m.promotion_id=x.promotion AND m.played_week=x.played AND m.outcome IS NULL`,
  [worldId,index,JSON.stringify(outcomes)]);
 return stories;
}

/** A single percentage applies to the next regular card. Historic settled
 * shows never read or reapply the reaction, and a dark week lets it expire. */
export function mediaDemandEffectSql(draft:string){
 const week=`((${draft}.year-1)*52+${draft}.week-1)`;
 return `CASE WHEN ${draft}.booking_class='REGULAR' THEN greatest(-3,least(3,
  coalesce((SELECT sum(m.demand_effect) FROM ppw_media_plays m WHERE m.world_id=${draft}.world_id
   AND m.promotion_id=${draft}.promotion_id AND m.effect_week=${week} AND m.demand_effect<>0),0)
  + coalesce((SELECT sum(r.demand_effect) FROM ppw_press_reactions r WHERE r.world_id=${draft}.world_id
   AND r.promotion_id=${draft}.promotion_id AND r.effect_week=${week}),0)))::integer ELSE 0 END`;
}
