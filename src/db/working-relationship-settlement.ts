import {wrestlerTraits} from "../domain/wrestler-personality.js";
/** Audited, World-authoritative professional partnership evolution.
 * Called only after canonical match results have been frozen. No relationship
 * changes on view, preview, booking, losing, scripted turns or personal feud.
 */
import type {SqlRows} from "./world-operations.js";
import {evolveWorkingPartnership} from "../domain/working-relationship-evolution.js";
export interface SettledWorkingTag{
 matchId:string;executionQuality:number;sideA:readonly string[];sideB:readonly string[];
}
export interface WorkingPartnershipScope{
 worldId:string;showId:string;year:number;week:number;
 matches:readonly SettledWorkingTag[];
 opponents?:readonly {matchId:string;executionQuality:number;personIds:readonly [string,string]}[];
}
const pair=(a:string,b:string)=>a<b?{person_a_id:a,person_b_id:b}:
 {person_a_id:b,person_b_id:a};
export async function settleWorkingPartnerships(tx:SqlRows,input:WorkingPartnershipScope):
 Promise<{appearances:number;developments:number}>{
 const weekIndex=(input.year-1)*52+input.week-1;
 if(!input.worldId||!input.showId||input.matches.length+(input.opponents?.length??0)>100||
  !Number.isSafeInteger(weekIndex)||weekIndex<0||input.week<1||input.week>52)
  throw new Error("Invalid settled team show");
 const teammates=input.matches.flatMap(m=>{
  const members=[...m.sideA,...m.sideB];
  if(!m.matchId||!Number.isFinite(m.executionQuality)||
   m.executionQuality<0||m.executionQuality>100||
   ![2,3].includes(m.sideA.length)||m.sideB.length!==m.sideA.length||
   new Set(members).size!==members.length||
   members.some(p=>typeof p!=="string"||!p||p.length>200))
   throw new Error("Only verified 2v2 or 3v3 completed matches develop working trust");
  // A certified trios bout establishes evidence for each of the three
  // teammate pairs. It does NOT fabricate previous weeks or reward a
  // trio simply because its name was entered in the management screen.
  return [m.sideA,m.sideB].flatMap(ids=>ids.flatMap((left,i)=>
   ids.slice(i+1).map(right=>({
    ...pair(left,right),show_id:input.showId,match_id:m.matchId,
    week_index:weekIndex,execution_quality:m.executionQuality,
   }))));
 });
 const opponents=(input.opponents??[]).map(m=>{
  const [a,b]=m.personIds;
  if(!a||!b||a===b||!m.matchId||!Number.isFinite(m.executionQuality)||
   m.executionQuality<0||m.executionQuality>100)throw new Error("Invalid verified singles opponent evidence");
  return {...pair(a,b),show_id:input.showId,match_id:m.matchId,week_index:weekIndex,
   execution_quality:m.executionQuality};
 });
 const key=(a:string,b:string)=>JSON.stringify([a,b]);
 type Appearance=(typeof teammates)[number];
 const strongest=new Map<string,Appearance&{role:"TEAMMATE"|"OPPONENT"}>();
 for(const row of [...teammates.map(a=>({...a,role:"TEAMMATE" as const})),
  ...opponents.map(a=>({...a,role:"OPPONENT" as const}))]){
  const id=key(row.person_a_id,row.person_b_id);
  if((strongest.get(id)?.execution_quality??-1)<row.execution_quality)strongest.set(id,row);
 }
 const appearances=[...strongest.values()];
 if(!appearances.length)return {appearances:0,developments:0};
 const shape=`show_id text,match_id text,person_a_id text,person_b_id text,
  week_index integer,execution_quality double precision`;
 const fields=`world_id,show_id,match_id,person_a_id,person_b_id,week_index,execution_quality`;
 const values=`$1,x.show_id,x.match_id,x.person_a_id,x.person_b_id,x.week_index,x.execution_quality`;
 const inserted=await tx.query<{count:number}>(`
  WITH teams AS (
   INSERT INTO ppw_tag_working_pair_appearances(${fields})
   SELECT ${values} FROM jsonb_to_recordset($2::jsonb) AS x(${shape}) RETURNING 1
  ), singles AS (
   INSERT INTO ppw_singles_working_pair_appearances(${fields})
   SELECT ${values} FROM jsonb_to_recordset($3::jsonb) AS x(${shape}) RETURNING 1
  )
  SELECT ((SELECT count(*) FROM teams)+(SELECT count(*) FROM singles))::integer AS count
 `,[input.worldId,JSON.stringify(teammates),JSON.stringify(opponents)]);
 const savedCount=inserted[0]?.count??0;
 if(savedCount!==teammates.length+opponents.length)
  throw new Error("Failed to retain certified working appearances");
 const pairs=appearances.map(a=>({person_a_id:a.person_a_id,person_b_id:a.person_b_id}));
 const evidence=await tx.query<{person_a_id:string;person_b_id:string;
  good_shows:string|number;good_tag_weeks:string|number;poor_shows:string|number;has_good:boolean;
  professional_trust:number|null;familiarity:number|null;
  last_improved_week_index:number|null;last_strained_week_index:number|null}>([
  "WITH pairs AS (SELECT * FROM jsonb_to_recordset($2::jsonb) AS x(person_a_id text,person_b_id text))",
  "SELECT x.person_a_id,x.person_b_id,stats.*,",
  "r.professional_trust,r.familiarity,r.last_improved_week_index,r.last_strained_week_index",
  "FROM pairs x LEFT JOIN ppw_wrestler_relationships r",
  "ON r.world_id=$1 AND r.person_a_id=x.person_a_id AND r.person_b_id=x.person_b_id",
  "CROSS JOIN LATERAL (SELECT",
  "count(DISTINCT e.week_index) FILTER(WHERE e.execution_quality>=68) AS good_shows,",
  "count(DISTINCT e.week_index) FILTER(WHERE e.teammates AND e.execution_quality>=68) AS good_tag_weeks,",
  "count(DISTINCT e.week_index) FILTER(WHERE e.execution_quality<=40",
  "AND e.week_index >=$3) AS poor_shows,",
  "coalesce(bool_or(e.execution_quality>=68),false) AS has_good",
  "FROM (SELECT week_index,execution_quality,true AS teammates FROM ppw_tag_working_pair_appearances",
  "WHERE world_id=$1 AND person_a_id=x.person_a_id AND person_b_id=x.person_b_id AND week_index BETWEEN $4 AND $5",
  "UNION ALL SELECT week_index,execution_quality,false FROM ppw_singles_working_pair_appearances",
  "WHERE world_id=$1 AND person_a_id=x.person_a_id AND person_b_id=x.person_b_id AND week_index BETWEEN $4 AND $5) e",
  ") stats"
 ].join(" "),[input.worldId,JSON.stringify(pairs),Math.max(0,weekIndex-9),
  Math.max(0,weekIndex-11),weekIndex]);
 if(evidence.length!==pairs.length)
  throw new Error("Missing accepted partner match evidence");
 const byEvidence=new Map(evidence.map(x=>[key(x.person_a_id,x.person_b_id),x]));
 const developments=appearances.flatMap(a=>{
  const k=key(a.person_a_id,a.person_b_id);
  const e=byEvidence.get(k);
  if(!e)throw new Error("Partner scoring evidence unavailable");
  const d=evolveWorkingPartnership({
   goodShows12:Number(e.good_shows),poorShows10:Number(e.poor_shows),
   hasGood12:e.has_good,currentExecution:a.execution_quality,
   currentWeekIndex:weekIndex,currentRole:a.role,goodTagWeeks:Number(e.good_tag_weeks),
   traits:[...wrestlerTraits(a.person_a_id),...wrestlerTraits(a.person_b_id)],
  },e.professional_trust!==null&&e.familiarity!==null?{
   professionalTrust:e.professional_trust,familiarity:e.familiarity,
   lastImprovedWeekIndex:e.last_improved_week_index,
   lastStrainedWeekIndex:e.last_strained_week_index,
  }:null);
  return d?[{...a,kind:d.kind,trust:d.professionalTrust,
   familiarity:d.familiarity,trust_delta:d.trustDelta,
   familiarity_delta:d.familiarityDelta,verified_shows:d.verifiedShows}]:[];
 });
 if(developments.length){
  const saved=await tx.query<{person_a_id:string}>([
   "INSERT INTO ppw_wrestler_relationships(world_id,person_a_id,person_b_id,",
   "professional_trust,familiarity,last_improved_week_index,",
   "last_strained_week_index,last_change_week_index,last_change_type)",
   "SELECT $1,x.person_a_id,x.person_b_id,x.trust,x.familiarity,",
   "CASE WHEN x.kind='IMPROVEMENT' THEN $3::integer ELSE NULL END,",
   "CASE WHEN x.kind='STRAIN' THEN $3::integer ELSE NULL END,$3,x.kind",
   "FROM jsonb_to_recordset($2::jsonb) AS x(",
   "person_a_id text,person_b_id text,trust double precision,",
   "familiarity double precision,kind text)",
   "ON CONFLICT(world_id,person_a_id,person_b_id) DO UPDATE SET",
   "professional_trust=EXCLUDED.professional_trust,",
   "familiarity=EXCLUDED.familiarity,",
   "last_change_week_index=EXCLUDED.last_change_week_index,",
   "last_change_type=EXCLUDED.last_change_type,",
   "last_improved_week_index=coalesce(EXCLUDED.last_improved_week_index,",
   "ppw_wrestler_relationships.last_improved_week_index),",
   "last_strained_week_index=coalesce(EXCLUDED.last_strained_week_index,",
   "ppw_wrestler_relationships.last_strained_week_index)",
   "RETURNING person_a_id"
  ].join(" "),[input.worldId,JSON.stringify(developments),weekIndex]);
  if(saved.length!==developments.length)throw new Error("Relationship row changed");
  const changes=await tx.query<{person_a_id:string}>([
   "INSERT INTO ppw_wrestler_relationship_changes(world_id,person_a_id,",
   "person_b_id,week_index,show_id,match_id,change_type,trust_delta,",
   "familiarity_delta,verified_shows)",
   "SELECT $1,x.person_a_id,x.person_b_id,$3,x.show_id,x.match_id,",
   "x.kind,x.trust_delta,x.familiarity_delta,x.verified_shows",
   "FROM jsonb_to_recordset($2::jsonb) AS x(",
   "person_a_id text,person_b_id text,show_id text,match_id text,",
   "kind text,trust_delta double precision,familiarity_delta double precision,",
   "verified_shows integer) RETURNING person_a_id"
  ].join(" "),[input.worldId,JSON.stringify(developments),weekIndex]);
  if(changes.length!==developments.length)
   throw new Error("Relationship career history missing");
  // One batched, factual ledger write; never publish a fabricated personal dispute.
  await tx.query([
   "INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)",
   "SELECT $1,$3,$4,CASE WHEN x.kind='IMPROVEMENT'",
   "THEN 'WRESTLER_WORKING_PARTNERSHIP_DEVELOPED'",
   "ELSE 'WRESTLER_WORKING_PARTNERSHIP_STRAINED' END,",
   "jsonb_build_object('personAId',x.person_a_id,",
   "'personBId',x.person_b_id,'sourceShowId',x.show_id,",
   "'sourceMatchId',x.match_id,'trustDelta',x.trust_delta,",
   "'familiarityDelta',x.familiarity_delta,'verifiedShows',x.verified_shows)",
   "FROM jsonb_to_recordset($2::jsonb) AS x(",
   "person_a_id text,person_b_id text,show_id text,match_id text,",
   "kind text,trust_delta double precision,familiarity_delta double precision,",
   "verified_shows integer)"
  ].join(" "),[input.worldId,JSON.stringify(developments),input.year,input.week]);
 }
 return {appearances:savedCount,developments:developments.length};
}
