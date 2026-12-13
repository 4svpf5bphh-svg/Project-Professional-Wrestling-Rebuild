import type {HeritageRule} from "../domain/championship-heritage-rule.js";
import {activeInterimJoin,reignPeopleSql} from "./interim-championships.js";
import type {AiCertifiedLineup} from "../domain/ai-booking-history.js";
import type {AiCardInput} from "../domain/ai-world-card.js";
import {weekDateRangeSql} from "./week-date-sql.js";
import type {SqlRows} from "./world-operations.js";
import type {CertifiedContenderResult} from "../domain/earned-contenders.js";
/** Targeted canonical title, programme and established-team context.
 * Bounded reads are per WORLD stage, never per show/match.
 * Nothing is inferred from an absent championship or unknown programme.
 */
type AiSinglesTitle={championshipId:string;holderId:string|null;heat:number;
 bookingDivision:"MEN"|"WOMEN"|null};
type AiInterimSingles=AiSinglesTitle&{linealId:string;unificationOpen:boolean};
type AiTagTitle=NonNullable<AiCardInput["tagTitles"]>[number];

export interface AiBookingContext{
 programmes:Map<string,Array<{aId:string;bId:string;kind:"PROGRAMME";
  programmeId:string;heat:number}>>;
 championships:Map<string,AiSinglesTitle[]>;
 interimSingles:Map<string,AiInterimSingles[]>;titleRules:Map<string,Map<string,HeritageRule>>;
 partners:Map<string,string[]>;
 teams:readonly {teamId:string;aId:string;bId:string}[];
 tagChampionships:Map<string,AiTagTitle[]>;
 /** Verified 13-week singles evidence; one read shared among all AI clubs. */
 recentSingles:Map<string,CertifiedContenderResult[]>;
 recentTags:Map<string,CertifiedContenderResult[]>;
 lineups:Map<string,AiCertifiedLineup[]>;
}
export async function readWorldAiBookingContext(
 tx:SqlRows,worldId:string,promotionIds:readonly string[],weekIndex:number,headBookerIds:readonly string[]=[],
):Promise<AiBookingContext>{
 if(!Number.isSafeInteger(weekIndex)||weekIndex<0||
  promotionIds.length>128||new Set(promotionIds).size!==promotionIds.length)
  throw new Error("Invalid AI booking context batch");
 const programmeRows=await tx.query<{promotion_id:string;programme_id:string;heat:number;
    a_id:string;b_id:string}>(`
   SELECT p.promotion_id,p.programme_id,coalesce(p.heat,50) AS heat,
    max(CASE WHEN r.side='A' THEN r.person_id END) AS a_id,
    max(CASE WHEN r.side='B' THEN r.person_id END) AS b_id
   FROM ppw_programmes p
   JOIN ppw_programme_participants r ON r.world_id=p.world_id
    AND r.promotion_id=p.promotion_id AND r.programme_id=p.programme_id
   WHERE p.world_id=$1 AND p.promotion_id=ANY($2::text[])
    AND p.status='ACTIVE' AND NOT p.ai_authored AND (p.heat IS NOT NULL OR p.promotion_id=ANY($3::text[]))
   GROUP BY p.promotion_id,p.programme_id,p.heat
   HAVING count(*)=2 AND count(*) FILTER(WHERE r.side='A')=1
     AND count(*) FILTER(WHERE r.side='B')=1
   ORDER BY p.promotion_id,p.heat DESC,p.programme_id LIMIT 257`,
   [worldId,promotionIds,headBookerIds]);
 const titleRows=await tx.query<{promotion_id:string;championship_id:string;person_id:string|null;
   prestige:number;booking_division:"MEN"|"WOMEN"|null;interim_person_id:string|null;cycle_open:boolean;
   unify_by_week_index:number|null;heritage_rule:HeritageRule|null}>(`
   SELECT c.promotion_id,c.championship_id,r.person_id,c.prestige,c.booking_division,c.heritage_rule,
    interim.person_id AS interim_person_id,(cycle.opened_week_index IS NOT NULL) AS cycle_open,
    cycle.unify_by_week_index
    FROM ppw_championships c
    LEFT JOIN ppw_championship_reigns r ON r.world_id=c.world_id
     AND r.promotion_id=c.promotion_id
     AND r.championship_id=c.championship_id
     AND r.reign_id=c.current_reign_id
    ${activeInterimJoin}
    WHERE c.world_id=$1 AND c.promotion_id=ANY($2::text[])
     AND c.status='ACTIVE' AND c.division='SINGLES'
     AND (c.current_reign_id IS NULL OR
      (r.status='ACTIVE' AND r.holder_type='PERSON' AND r.person_id IS NOT NULL))
   ORDER BY c.promotion_id,c.prestige DESC,c.championship_id LIMIT 257`,
   [worldId,promotionIds]);
 const teamRows=await tx.query<{team_id:string;person_a:string;person_b:string}>(`
   SELECT g.team_id,min(t.person_id) AS person_a,max(t.person_id) AS person_b
   FROM ppw_tag_teams g
    JOIN ppw_tag_team_members t ON t.world_id=g.world_id
     AND t.team_id=g.team_id AND t.active
   WHERE g.world_id=$1 AND g.status='ACTIVE'
   GROUP BY g.team_id
   HAVING count(*)=2 ORDER BY g.team_id LIMIT 513`,[worldId]);
 const tagTitleRows=await tx.query<{promotion_id:string;championship_id:string;team_id:string|null;
   prestige:number;booking_division:"MEN"|"WOMEN"|null;interim_team_id:string|null;cycle_open:boolean;
   unify_by_week_index:number|null;lineal_people:string[];heritage_rule:HeritageRule|null}>(`
   SELECT c.promotion_id,c.championship_id,r.team_id,c.prestige,c.booking_division,c.heritage_rule,
    interim.team_id AS interim_team_id,(cycle.opened_week_index IS NOT NULL) AS cycle_open,
    cycle.unify_by_week_index,${reignPeopleSql("r")} AS lineal_people
   FROM ppw_championships c LEFT JOIN ppw_championship_reigns r
     ON r.world_id=c.world_id AND r.promotion_id=c.promotion_id
    AND r.championship_id=c.championship_id
    AND r.reign_id=c.current_reign_id
   ${activeInterimJoin}
   WHERE c.world_id=$1 AND c.promotion_id=ANY($2::text[])
    AND c.status='ACTIVE' AND c.division='TAG'
    AND (c.current_reign_id IS NULL OR
      (r.status='ACTIVE' AND r.holder_type='TEAM' AND r.team_id IS NOT NULL))
   ORDER BY c.promotion_id,c.prestige DESC,c.championship_id LIMIT 257`,
   [worldId,promotionIds]);
 // Replace the former singles-only query with a compact, date-bounded
 // projection. The match receipt is necessary, and only identities cross SQL.
 const lineupRows=await tx.query<{p:string;w:number;s:string[][];f:boolean}>(`
  WITH recent AS (
   SELECT c.promotion_id,c.year,c.week,s.payload,
     row_number() OVER(PARTITION BY c.promotion_id ORDER BY c.year DESC,c.week DESC,
      c.show_id,m.position DESC) AS rn
   FROM ppw_completed_shows c
   JOIN ppw_completed_show_matches m USING(world_id,show_id)
   JOIN ppw_card_slots s ON s.world_id=m.world_id AND s.draft_id=m.show_id AND s.slot_id=m.match_id
   WHERE c.world_id=$1 AND c.promotion_id=ANY($2::text[])
     AND ${weekDateRangeSql("c","$3","$4")}
  )
  SELECT promotion_id AS p,(year-1)*52+week-1 AS w,
   CASE WHEN jsonb_typeof(payload->'sides')='array'
    THEN (SELECT jsonb_agg((SELECT jsonb_agg(person->>'personId')
     FROM jsonb_array_elements(side->'participants') person))
     FROM jsonb_array_elements(payload->'sides') side)
    WHEN payload->>'matchType'='TAG' AND jsonb_array_length(payload->'participants')=4
    THEN jsonb_build_array(
     jsonb_build_array(payload#>>'{participants,0,personId}',payload#>>'{participants,1,personId}'),
     jsonb_build_array(payload#>>'{participants,2,personId}',payload#>>'{participants,3,personId}'))
    ELSE (SELECT jsonb_agg(jsonb_build_array(person->>'personId'))
     FROM jsonb_array_elements(payload->'participants') person) END AS s,
   payload ?| ARRAY['programmeId','championshipId'] AS f
  FROM recent WHERE rn<=80`,[worldId,promotionIds,Math.max(0,weekIndex-8),weekIndex-1]);
 const lineups=new Map<string,AiCertifiedLineup[]>();
 for(const row of lineupRows){
  if(!row.s||row.s.length<2||row.s.some(side=>!side?.length||side.some(id=>!id)))continue;
  const history=lineups.get(row.p)??[];
  history.push({weekIndex:row.w,sides:row.s,featured:row.f});
  lineups.set(row.p,history);
 }
 // Read up to 32 recent career entries per AI promotion in the same batch.
 const formRows=await tx.query<{promotion_id:string;show_id:string;match_id:string;
    person_id:string;performer_side:string;won:boolean|null;week_index:number;
    format:"SINGLES"|"TAG";
    popularity_before:number;rating_stars:number|null;
    title_match:boolean;major_event:boolean}>(`
    WITH ranked AS (
    SELECT s.promotion_id,s.show_id,e.match_id,e.person_id,
     e.performer_side,e.won,e.format,(s.year-1)*52+s.week-1 AS week_index,
     row_number() OVER(PARTITION BY s.promotion_id
      ORDER BY s.year DESC,s.week DESC,s.show_id,e.match_id,e.person_id)
      AS form_rank,
     coalesce((e.before_stats->>'popularity')::double precision,50)
      AS popularity_before,
     f.rating_stars::double precision AS rating_stars,
     EXISTS(SELECT 1 FROM ppw_championship_contests t
      WHERE t.world_id=s.world_id AND t.show_id=s.show_id
       AND t.slot_id=e.match_id) AS title_match,
     coalesce(d.event_type='MAJOR',false) AS major_event
    FROM ppw_completed_shows s
    JOIN (
     SELECT world_id,show_id,match_id,person_id,performer_side,won,
      before_stats,'SINGLES'::text AS format
     FROM ppw_individual_field_career_effects
     UNION ALL
     SELECT world_id,show_id,match_id,person_id,performer_side,won,
      before_stats,'TAG'::text AS format
     FROM ppw_tag_match_career_effects
    ) e ON e.world_id=s.world_id AND e.show_id=s.show_id
    LEFT JOIN ppw_booking_drafts d ON d.world_id=s.world_id
     AND d.draft_id=s.show_id
    LEFT JOIN ppw_completed_match_report_facts f ON f.world_id=s.world_id
     AND f.show_id=s.show_id AND f.match_id=e.match_id
    WHERE s.world_id=$1 AND s.promotion_id=ANY($2::text[])
     AND ${weekDateRangeSql("s","$3","$4")}
    )
    SELECT promotion_id,show_id,match_id,person_id,performer_side,won,
     format,week_index,popularity_before,rating_stars,title_match,major_event
    FROM ranked WHERE form_rank<=32
    ORDER BY promotion_id,form_rank LIMIT 4096`,
    [worldId,promotionIds,Math.max(0,weekIndex-13),weekIndex-1]);
 if(programmeRows.length>256||titleRows.length>256||teamRows.length>512||
  tagTitleRows.length>256||formRows.length>4096)
  throw new Error("AI World booking context exceeds indexed bounds");
 const programmes=new Map<string,AiBookingContext["programmes"] extends Map<string,infer V>?V:never>();
 for(const row of programmeRows){
  const list=programmes.get(row.promotion_id)??[];
  list.push({aId:row.a_id,bId:row.b_id,kind:"PROGRAMME",
   programmeId:row.programme_id,heat:row.heat});
  programmes.set(row.promotion_id,list);
 }
 const titleRules=new Map<string,Map<string,HeritageRule>>();
 for(const title of [...titleRows,...tagTitleRows])if(title.heritage_rule){
  let rules=titleRules.get(title.promotion_id);
  if(!rules){rules=new Map();titleRules.set(title.promotion_id,rules);}
  rules.set(title.championship_id,title.heritage_rule);
 }
 const championships=new Map<string,AiSinglesTitle[]>();
 const interimSingles=new Map<string,AiInterimSingles[]>();
 for(const row of titleRows){
  if(row.cycle_open){
   if(row.person_id){
    const entries=interimSingles.get(row.promotion_id)??[];
    entries.push({championshipId:row.championship_id,holderId:row.interim_person_id,
     linealId:row.person_id,heat:row.prestige,bookingDivision:row.booking_division,
     unificationOpen:row.unify_by_week_index!==null&&weekIndex<=row.unify_by_week_index});
    interimSingles.set(row.promotion_id,entries);
   }
   continue;
  }
  const list=championships.get(row.promotion_id)??[];
  list.push({championshipId:row.championship_id,holderId:row.person_id,heat:row.prestige,bookingDivision:row.booking_division});
  championships.set(row.promotion_id,list);
 }
 const partners=new Map<string,string[]>();
 for(const row of teamRows){
  const a=partners.get(row.person_a)??[],b=partners.get(row.person_b)??[];
  a.push(row.person_b);b.push(row.person_a);
  partners.set(row.person_a,a);partners.set(row.person_b,b);
 }
 const tagChampionships=new Map<string,AiTagTitle[]>();
 for(const row of tagTitleRows){
  const entries=tagChampionships.get(row.promotion_id)??[];
  const unify=row.cycle_open&&row.interim_team_id&&row.team_id&&
   row.unify_by_week_index!==null&&weekIndex<=row.unify_by_week_index;
  entries.push({championshipId:row.championship_id,heat:row.prestige,bookingDivision:row.booking_division,
   holderTeamId:row.cycle_open?row.interim_team_id:row.team_id,
   ...(row.cycle_open?{championshipContest:unify?"UNIFICATION":"INTERIM",
    unificationOpponentTeamId:unify?row.team_id!:undefined,
    excludedPeople:unify?undefined:row.lineal_people}:{})});
  tagChampionships.set(row.promotion_id,entries);
 }
 const recentSingles=new Map<string,CertifiedContenderResult[]>();
 const grouped=new Map<string,Array<(typeof formRows)[number]>>();
 for(const row of formRows){
  const key=row.promotion_id+"\u0000"+row.show_id+"\u0000"+row.match_id+"\u0000"+row.format;
  const group=grouped.get(key)??[];group.push(row);grouped.set(key,group);
 }
 for(const group of grouped.values())for(const row of group){
  if(row.format!=="SINGLES")continue;
  const rivals=group.filter(x=>x.performer_side!==row.performer_side);
  if(!rivals.length)continue;
  const entries=recentSingles.get(row.promotion_id)??[];
  entries.push({id:row.person_id,format:"SINGLES",
   weekIndex:Number(row.week_index),won:row.won,
   opponentStrength:rivals.reduce((sum,x)=>sum+Number(x.popularity_before),0)/rivals.length,
   ratingStars:row.rating_stars===null?null:Number(row.rating_stars),
   titleMatch:row.title_match,majorEvent:row.major_event});
  recentSingles.set(row.promotion_id,entries);
 }
 const recentTags=new Map<string,CertifiedContenderResult[]>();
 const keyFor=(a:string,b:string)=>a<b?a+"\u0000"+b:b+"\u0000"+a;
 const teamsByPair=new Map(teamRows.map(t=>[keyFor(t.person_a,t.person_b),t.team_id]));
 for(const group of grouped.values()){
  if(group[0]?.format!=="TAG")continue;
  for(const side of new Set(group.map(x=>x.performer_side))){
   const teammates=group.filter(x=>x.performer_side===side);
   if(teammates.length!==2||teammates[0]!.won!==teammates[1]!.won)continue;
   const teamId=teamsByPair.get(keyFor(teammates[0]!.person_id,
    teammates[1]!.person_id));
   if(!teamId)continue;
   const foes=group.filter(x=>x.performer_side!==side);
   if(!foes.length)continue;
   const first=teammates[0]!;
   const records=recentTags.get(first.promotion_id)??[];
   records.push({id:teamId,format:"TAG",weekIndex:Number(first.week_index),
    won:first.won,opponentStrength:foes.reduce((sum,x)=>
     sum+Number(x.popularity_before),0)/foes.length,
    ratingStars:first.rating_stars===null?null:Number(first.rating_stars),
    titleMatch:first.title_match,majorEvent:first.major_event});
   recentTags.set(first.promotion_id,records);
  }
 }
 return {programmes,championships,interimSingles,titleRules,partners,
  teams:teamRows.map(r=>({teamId:r.team_id,aId:r.person_a,bId:r.person_b})),
  tagChampionships,recentSingles,recentTags,lineups};
}
