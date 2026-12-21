import {hidesMysteryActor} from "../domain/segment-mystery.js";
import {matchStoryContinues} from "../domain/match-story-intent.js";
import {STORY_BLUEPRINTS,matchesBlueprintBeat,storyBlueprint} from "../domain/story-blueprints.js";
import {blueprintBeatSpecs,blueprintSlotMatchesSql} from "./programme-blueprint-sql.js";
import {weekDateRangeSql} from "./week-date-sql.js";
/** Factual completed programme activities and original rolling signal formula.
 * Resolves with the show's transaction. No per-programme queries; only IDs
 * linked to the settled card and a bounded ten-week history are transferred.
 */
import {certifiedProgrammeBeatSignature} from "../domain/programme-beat-signature.js";
import {certifiedFinaleDelivered,type ProgrammePayoff}
 from "../domain/programme-finales.js";
import type {SqlRows} from "./world-operations.js";
import type {CompletedShowReceipt} from "../domain/completed-show-receipt.js";
import {readCardParticipants} from "../domain/card-participants.js";
import {readCanonicalMatchLayout} from "../domain/match-sides.js";
import {programmeResultSideForLayout} from "../domain/programme-match-winners.js";
import {evaluateProgrammeSignals} from "../domain/programme-signals.js";
export interface ProgrammeResolutionInput {
 worldId:string;promotionId:string;showId:string;year:number;week:number;
 eventImportance:number;
 matches:readonly {slotId:string;executionQuality:number}[];
}
export async function settleCompletedProgrammeHistory(
 tx:SqlRows,input:ProgrammeResolutionInput,receipt:CompletedShowReceipt,
):Promise<{recorded:number;programmes:number}>{
 const index=(input.year-1)*52+input.week-1;
 if(input.worldId!==receipt.worldId||input.promotionId!==receipt.promotionId||
  input.showId!==receipt.showId||input.year!==receipt.year||input.week!==receipt.week||
  !Number.isSafeInteger(index)||!Number.isFinite(input.eventImportance)||
  input.eventImportance<0||input.eventImportance>100)
  throw new Error("Programme history show scope mismatch");
 const entries=await tx.query<{programme_id:string;slot_id:string;kind:string;
  blueprint_id?:string|null;go_home:boolean;finale_payoff:ProgrammePayoff|null;finale_planned_week_index:number|null}>([
  "SELECT a.programme_id,a.slot_id,a.kind,p.creative_intent->>'blueprintId' AS blueprint_id,",
  "f.payoff AS finale_payoff,f.planned_week_index AS finale_planned_week_index,",
  `(a.kind='SEGMENT' AND p.programme_format='RIVALRY' AND EXISTS (
   SELECT 1 FROM ppw_card_slots scene
   JOIN ppw_booking_drafts aired ON (aired.world_id,aired.draft_id)=(scene.world_id,scene.draft_id)
   JOIN ppw_programme_finales upcoming ON (upcoming.world_id,upcoming.promotion_id,upcoming.programme_id)=
    (a.world_id,a.promotion_id,a.programme_id) AND upcoming.resolved_week_index IS NULL
   JOIN ppw_booking_drafts payoff ON (payoff.world_id,payoff.promotion_id,payoff.draft_id)=
    (upcoming.world_id,upcoming.promotion_id,upcoming.show_id)
   WHERE (scene.world_id,scene.draft_id,scene.slot_id)=(a.world_id,a.draft_id,a.slot_id)
    AND scene.payload->>'kind' IN ('CONFRONTATION','CONTRACT_SIGNING')
    AND aired.booking_class='REGULAR' AND payoff.booking_class='PREMIUM'
    AND payoff.status IN ('DRAFT','SUBMITTED')
    AND (payoff.year,payoff.week,coalesce(payoff.show_day,7))>(aired.year,aired.week,coalesce(aired.show_day,0))
    AND upcoming.planned_week_index BETWEEN (aired.year-1)*52+aired.week-1 AND (aired.year-1)*52+aired.week
    AND NOT EXISTS (SELECT 1 FROM ppw_booking_drafts other
     WHERE other.world_id=aired.world_id AND other.promotion_id=aired.promotion_id
      AND other.status IN ('DRAFT','SUBMITTED') AND other.draft_id NOT IN (aired.draft_id,payoff.draft_id)
      AND (other.year,other.week,coalesce(other.show_day,7))>(aired.year,aired.week,coalesce(aired.show_day,0))
      AND (other.year,other.week,coalesce(other.show_day,7))<(payoff.year,payoff.week,coalesce(payoff.show_day,7)))
    AND 2=(SELECT count(DISTINCT person.side) FROM ppw_programme_participants person
     WHERE (person.world_id,person.promotion_id,person.programme_id)=(a.world_id,a.promotion_id,a.programme_id)
      AND (scene.payload->'actorIds' ? person.person_id OR scene.payload->'targetIds' ? person.person_id))
  )) AS go_home`,
  "FROM ppw_programme_match_activities a",
  "LEFT JOIN ppw_programme_finales f ON f.world_id=a.world_id",
  "AND f.promotion_id=a.promotion_id AND f.programme_id=a.programme_id",
  "AND f.show_id=a.draft_id AND f.slot_id=a.slot_id",
  "AND f.resolved_week_index IS NULL",
  "JOIN ppw_programmes p ON p.world_id=a.world_id",
  "AND p.promotion_id=a.promotion_id AND p.programme_id=a.programme_id",
  "WHERE a.world_id=$1 AND a.promotion_id=$2 AND a.draft_id=$3",
  "AND p.status='ACTIVE' ORDER BY a.programme_id,a.slot_id LIMIT 401"
 ].join(" "),[input.worldId,input.promotionId,input.showId]);
 if(entries.length>400)throw new Error("Too many programme links for completed card");
 if(!entries.length)return {recorded:0,programmes:0};
 const results=new Map<string,{kind:string;crowd:number;position:number}>();
 for(const m of receipt.matches)results.set(m.matchId,{
  kind:"MATCH",crowd:m.crowdResponse,position:m.position});
 for(const s of receipt.segments)if(s.outcome==="HAPPENS")
  results.set(s.slotId,{kind:"SEGMENT",crowd:s.crowdResponse,position:s.position});
 const included=entries.filter(x=>{
  const result=results.get(x.slot_id);
  if(result&&result.kind!==x.kind)throw new Error("Programme activity kind mismatch");
  return !!result;
 });
 if(!included.length)return {recorded:0,programmes:0};
 const slotIds=[...new Set(included.map(x=>x.slot_id))];
 const cards=await tx.query<{slot_id:string;payload:unknown}>([
  "SELECT slot_id,payload FROM ppw_card_slots",
  "WHERE world_id=$1 AND draft_id=$2 AND slot_id=ANY($3::text[]) LIMIT 101"
 ].join(" "),[input.worldId,input.showId,slotIds]);
 if(cards.length!==slotIds.length)throw new Error("Completed programme slot was removed");
 const bySlot=new Map(cards.map(c=>[c.slot_id,c.payload]));
 const matchLinks=included.filter(x=>x.kind==="MATCH");
 const programmeIds=[...new Set(matchLinks.map(x=>x.programme_id))];
 const programmePeople=programmeIds.length?await tx.query<{
  programme_id:string;person_id:string;side:"A"|"B"}>([
  "SELECT programme_id,person_id,side FROM ppw_programme_participants",
  "WHERE world_id=$1 AND promotion_id=$2 AND programme_id=ANY($3::text[])",
  "ORDER BY programme_id,person_id LIMIT 601"
 ].join(" "),[input.worldId,input.promotionId,programmeIds]):[];
 if(programmePeople.length>600)throw new Error("Programme participant projection exceeded");
 const resolvedMatches=new Map(receipt.matches.map(m=>[m.matchId,m]));
 const execution=new Map(input.matches.map(m=>[m.slotId,m.executionQuality]));
 const mainEvent=Math.max(...receipt.matches.map(m=>m.position),-1);
 const records=included.map(link=>{
  const result=results.get(link.slot_id)!;
  const payload=bySlot.get(link.slot_id);
  if(!payload)throw new Error("Missing completed programme payload");
  const ids=[...new Set(readCardParticipants(payload).map(p=>p.personId))].sort();
  // Keep long tag-team wrestler identifiers off Neon wire and indexes.
  // Hashes preserve the original identical-participant repetition semantics.
  const storyContinued=link.kind==="MATCH"&&
   matchStoryContinues(payload,resolvedMatches.get(link.slot_id)?.actualFinish);
  const signature=certifiedProgrammeBeatSignature({
   kind:link.kind==="MATCH"?"MATCH":"SEGMENT",personIds:ids,payload,storyContinued
  });
  const quality=execution.get(link.slot_id);
  if(link.kind==="MATCH"&&(
   quality===undefined||!Number.isFinite(quality)||quality<0||quality>100))
   throw new Error("Missing verified match execution for programme history");
  const impact=link.kind==="MATCH"?
   Math.max(0,Math.min(100,quality!*.42+result.crowd*.38+
    input.eventImportance*.2+(result.position===mainEvent?4:0))):
   Math.max(0,Math.min(100,result.crowd*.9+input.eventImportance*.1));
  const winner_side=link.kind==="MATCH"?(()=>{
   const layout=readCanonicalMatchLayout(payload);
   const match=resolvedMatches.get(link.slot_id);
   if(!match)throw new Error("Missing completed linked match");
   return programmeResultSideForLayout({
    slotId:link.slot_id,sides:layout.sides,
   },programmePeople.map(p=>({programmeId:p.programme_id,
    personId:p.person_id,side:p.side})),link.programme_id,match.actualWinnerSide);
  })():null;
  const revealBonus=link.kind==="SEGMENT"?
   (receipt.segments.find(s=>s.slotId===link.slot_id)?.certifiedReveal?.rivalryImpactBonus??0):0;
  const authorityBonus=link.kind==="SEGMENT"&&
   (payload as {scene?:{purpose?:string}}).scene?.purpose==="AUTHORITY_MAKES_MATCH"?2:0;
  return {programme_id:link.programme_id,slot_id:link.slot_id,
   week_index:index,kind:link.kind,signature,winner_side,
   story_continued:storyContinued,go_home_faceoff:link.go_home===true,
   crowd_response:result.crowd,impact:Math.min(100,Math.round((impact+(storyContinued?4:0)+(link.go_home?3:0)+revealBonus+authorityBonus)*100)/100)};
 });
 const stageCandidates=included.flatMap(link=>{
  const blueprint=link.blueprint_id?storyBlueprint(link.blueprint_id):undefined;
  const payload=bySlot.get(link.slot_id) as {kind?:string;scene?:{purpose?:string};intent?:string;matchStakes?:{kind:string};contenderStakes?:unknown};
  const record=records.find(row=>row.programme_id===link.programme_id&&row.slot_id===link.slot_id)!;
  if(!blueprint)return [];
  const scene=link.kind==="SEGMENT"?receipt.segments.find(segment=>segment.slotId===link.slot_id):undefined;
  if(payload.scene?.purpose==="SURPRISE_RETURN"&&!scene?.certifiedReturn||
     payload.scene?.purpose==="REVEAL_ATTACKER"&&!scene?.certifiedReveal)return [];
  const matches=blueprint.beats.filter(beat=>matchesBlueprintBeat(beat,{
   kind:link.kind,segmentKind:payload.kind,scenePurpose:payload.scene?.purpose,
   matchIntent:payload.intent??"COMPETITIVE",
   matchStakes:payload.contenderStakes?"CONTENDER":payload.matchStakes?.kind,
  }));
  const receiptKind=link.kind==="MATCH"?"MATCH":"SEGMENT";
  const isPayoff=link.finale_payoff!==null&&blueprint.recommendedFinales.includes(link.finale_payoff)&&
   link.finale_planned_week_index!==null&&index>=link.finale_planned_week_index&&
   certifiedFinaleDelivered({kind:receiptKind,payoff:link.finale_payoff,payload,
    winnerSide:record.winner_side,angleHappened:receiptKind==="SEGMENT",
    actualFinish:resolvedMatches.get(link.slot_id)?.actualFinish??null});
  const beat=(isPayoff?matches.find(beat=>beat.act==="PAYOFF"):undefined)??
   matches.find(beat=>beat.act!=="PAYOFF");
  if(!beat)return [];
  return [{programme_id:link.programme_id,slot_id:link.slot_id,
   blueprint_id:blueprint.id,beat_id:beat.id,position:results.get(link.slot_id)!.position}];
 });
 if(stageCandidates.length){
  const relevant=new Set(stageCandidates.map(candidate=>candidate.blueprint_id));
  const specs=STORY_BLUEPRINTS.filter(blueprint=>relevant.has(blueprint.id)).flatMap(blueprintBeatSpecs);
  const awarded=await tx.query<{programme_id:string;slot_id:string;reward_impact:number}>(`
   WITH specs AS (
    SELECT * FROM jsonb_to_recordset($6::jsonb) AS spec(
     blueprint_id text,beat_id text,act text,rank integer,options jsonb,match_intent text,match_stakes text)
   ), candidates AS (
    SELECT DISTINCT ON (candidate.programme_id,candidate.beat_id) candidate.*,spec.act,spec.rank
    FROM jsonb_to_recordset($5::jsonb) AS candidate(
     programme_id text,blueprint_id text,beat_id text,slot_id text,position integer)
    JOIN specs spec USING(blueprint_id,beat_id)
    ORDER BY candidate.programme_id,candidate.beat_id,candidate.position
   ), prior AS (
    SELECT DISTINCT programme.programme_id,spec.beat_id
    FROM (SELECT DISTINCT programme_id,blueprint_id FROM candidates) programme
    JOIN specs spec ON spec.blueprint_id=programme.blueprint_id AND spec.act<>'PAYOFF'
    JOIN ppw_programme_resolved_activities a ON a.world_id=$1 AND a.promotion_id=$2
     AND a.programme_id=programme.programme_id AND a.week_index<=$4
    JOIN ppw_card_slots slot ON slot.world_id=a.world_id AND slot.draft_id=a.show_id
     AND slot.slot_id=a.slot_id AND slot.kind=a.kind AND ${blueprintSlotMatchesSql}
   ), earlier AS (
    SELECT present.programme_id,present.beat_id,prior.beat_id AS completed
    FROM candidates present JOIN prior ON prior.programme_id=present.programme_id
    UNION
    SELECT present.programme_id,present.beat_id,other.beat_id
    FROM candidates present JOIN candidates other ON other.programme_id=present.programme_id
     AND other.position<present.position
   )
   INSERT INTO ppw_programme_blueprint_rewards
    (world_id,promotion_id,programme_id,blueprint_id,beat_id,show_id,slot_id,week_index,reward_impact)
   SELECT $1,$2,stage.programme_id,stage.blueprint_id,stage.beat_id,$3,stage.slot_id,$4,
    CASE WHEN NOT EXISTS (
     SELECT 1 FROM specs preceding
     WHERE preceding.blueprint_id=stage.blueprint_id AND preceding.rank<stage.rank
      AND preceding.act<>'TWIST'
      AND NOT EXISTS(SELECT 1 FROM earlier e WHERE e.programme_id=stage.programme_id
       AND e.beat_id=stage.beat_id AND e.completed=preceding.beat_id)
    ) THEN 8 ELSE 4 END
   FROM candidates stage
   WHERE NOT EXISTS(SELECT 1 FROM prior p
    WHERE p.programme_id=stage.programme_id AND p.beat_id=stage.beat_id)
   AND (stage.act<>'PAYOFF' OR EXISTS(
    SELECT 1 FROM earlier e JOIN specs build ON build.blueprint_id=stage.blueprint_id
     AND build.beat_id=e.completed AND build.act='BUILD'
    WHERE e.programme_id=stage.programme_id AND e.beat_id=stage.beat_id))
   ON CONFLICT DO NOTHING RETURNING programme_id,slot_id,reward_impact
  `,[input.worldId,input.promotionId,input.showId,index,JSON.stringify(stageCandidates),
   JSON.stringify(specs)]);
  for(const stage of awarded){
   const record=records.find(row=>row.programme_id===stage.programme_id&&row.slot_id===stage.slot_id)!;
   record.impact=Math.min(100,Math.round((record.impact+stage.reward_impact)*100)/100);
  }
 }
 const inserted=await tx.query<{slot_id:string}>([
  "INSERT INTO ppw_programme_resolved_activities",
  "(world_id,promotion_id,programme_id,show_id,slot_id,week_index,",
  "kind,signature,crowd_response,impact,winner_side,story_continued,go_home_faceoff)",
  "SELECT $1,$2,x.programme_id,$3,x.slot_id,x.week_index,",
  "x.kind,x.signature,x.crowd_response,x.impact,x.winner_side,x.story_continued,x.go_home_faceoff",
  "FROM jsonb_to_recordset($4::jsonb) AS x(",
  "programme_id text,slot_id text,week_index integer,kind text,",
  "signature text,crowd_response double precision,impact double precision,",
  "winner_side text,story_continued boolean,go_home_faceoff boolean)",
  "RETURNING slot_id"
 ].join(" "),[input.worldId,input.promotionId,input.showId,JSON.stringify(records)]);
 if(inserted.length!==records.length)throw new Error("Incomplete programme history");
 const ids=[...new Set(records.map(x=>x.programme_id))];
 // Only ten weeks of linked history; never fetch all World programmes.
 const history=await tx.query<{programme_id:string;week_index:number;
  signature:string;impact:number}>([
  "SELECT programme_id,week_index,signature,impact",
  "FROM ppw_programme_resolved_activities",
  "WHERE world_id=$1 AND promotion_id=$2 AND programme_id=ANY($3::text[])",
  "AND week_index BETWEEN $4 AND $5",
  "ORDER BY programme_id,week_index DESC LIMIT 4001"
 ].join(" "),[input.worldId,input.promotionId,ids,Math.max(0,index-9),index]);
 if(history.length>4000)throw new Error("Programme history window too large");
 const signals=ids.map(programme_id=>{
  const active=history.filter(x=>x.programme_id===programme_id).map(x=>({
   programmeId:programme_id,weekIndex:x.week_index,
   signature:x.signature,impact:x.impact}));
  const signal=evaluateProgrammeSignals(active,index);
  const matches=records.filter(r=>r.programme_id===programme_id&&r.kind==="MATCH");
  const segments=records.filter(r=>r.programme_id===programme_id&&r.kind==="SEGMENT");
  return {programme_id,heat:signal.heat,repetition:signal.repetition,
   match_count:matches.length,segment_count:segments.length,
   side_a_wins:matches.filter(r=>r.winner_side==="A").length,
   side_b_wins:matches.filter(r=>r.winner_side==="B").length,
   draws:matches.filter(r=>r.winner_side===null).length};
 });
 const updated=await tx.query<{programme_id:string}>([
  "UPDATE ppw_programmes p SET heat=x.heat,repetition=x.repetition,",
  "activity_count=p.activity_count+x.match_count+x.segment_count,",
  "match_count=p.match_count+x.match_count,",
  "segment_count=p.segment_count+x.segment_count,",
  "side_a_wins=p.side_a_wins+x.side_a_wins,",
  "side_b_wins=p.side_b_wins+x.side_b_wins,draws=p.draws+x.draws",
  "FROM jsonb_to_recordset($3::jsonb) AS x(",
  "programme_id text,heat double precision,repetition double precision,",
  "match_count integer,segment_count integer,side_a_wins integer,",
  "side_b_wins integer,draws integer)",
  "WHERE p.world_id=$1 AND p.promotion_id=$2 AND p.status='ACTIVE'",
  "AND p.programme_id=x.programme_id RETURNING p.programme_id"
 ].join(" "),[input.worldId,input.promotionId,JSON.stringify(signals)]);
 if(updated.length!==signals.length)throw new Error("Programme changed during results");
 // Finale certification belongs INSIDE this same completed-show transaction.
 // Never close because an angle was skipped/interrupted, a match was drawn,
 // or a previously selected segment was removed/rewritten after planning.
 const delivered=included.flatMap(link=>{
  if(!link.finale_payoff||link.finale_planned_week_index===null||
   index<link.finale_planned_week_index)return [];
  const record=records.find(r=>r.programme_id===link.programme_id&&
   r.slot_id===link.slot_id);
  const payload=bySlot.get(link.slot_id);
  if(!record||!payload)return [];
  if(!certifiedFinaleDelivered({kind:link.kind==="MATCH"?"MATCH":"SEGMENT",
   payoff:link.finale_payoff,payload,winnerSide:record.winner_side,
   actualFinish:resolvedMatches.get(link.slot_id)?.actualFinish??null,
   angleHappened:link.kind==="SEGMENT"}))return [];
  const build=history.filter(row=>row.programme_id===link.programme_id&&row.week_index<index&&row.impact>=57);
  const earned=record.crowd_response>=67&&record.impact>=63&&
   new Set(build.map(row=>row.week_index)).size>=2&&new Set(build.map(row=>row.signature)).size>=2;
  const angle=payload as {actorIds?:string[];scene?:{purpose?:string}};
  const reveal=receipt.segments.find(scene=>scene.slotId===link.slot_id)?.certifiedReveal;
  const featured=hidesMysteryActor(angle.scene?.purpose,reveal)?[]:angle.actorIds;
  const featuredPeople=earned?(link.kind==="MATCH"?readCardParticipants(payload).map(person=>person.personId):
   featured??[]):[];
  const match=resolvedMatches.get(link.slot_id);
  const winners=match?readCanonicalMatchLayout(payload).sides.find(side=>
   side.sideId===match.actualWinnerSide)?.participants.map(person=>person.personId)??[]:[];
  // A decisive winner can earn the existing finale momentum award without an
  // earned-build bonus. A wrestler can only receive one such award per week.
  const rewarded=[...new Set([...featuredPeople,...winners])];
  return [{programme_id:link.programme_id,show_id:input.showId,
   slot_id:link.slot_id,payoff:link.finale_payoff,week_index:index,
   crowd_response:record.crowd_response,winner_side:record.winner_side,rewarded,
   breakout:earned&&link.kind==="MATCH"&&record.impact>=82&&record.crowd_response>=80&&
    !["PROTECTED_FINISH","FOREIGN_OBJECT","COUNT_OUT"].includes(resolvedMatches.get(link.slot_id)?.actualFinish??"")?rewarded:[]}];
 });
 if(delivered.length){
  const settled=await tx.query<{programme_id:string}>([
   "UPDATE ppw_programme_finales f SET resolved_week_index=x.week_index,",
   "resolved_crowd_response=x.crowd_response,resolved_winner_side=x.winner_side",
   "FROM jsonb_to_recordset($3::jsonb) AS x(",
   "programme_id text,show_id text,slot_id text,payoff text,",
   "week_index integer,crowd_response double precision,winner_side text)",
   "WHERE f.world_id=$1 AND f.promotion_id=$2",
   "AND f.programme_id=x.programme_id AND f.show_id=x.show_id",
   "AND f.slot_id=x.slot_id AND f.payoff=x.payoff",
   "AND f.resolved_week_index IS NULL RETURNING f.programme_id"
  ].join(" "),[input.worldId,input.promotionId,JSON.stringify(delivered)]);
  if(settled.length!==delivered.length)
   throw new Error("Rivalry finale changed during show certification");
  const completed=await tx.query<{programme_id:string}>([
   "UPDATE ppw_programmes p SET status='COMPLETED',ended_week_index=$3",
   "WHERE p.world_id=$1 AND p.promotion_id=$2 AND p.status='ACTIVE'",
   "AND p.programme_id=ANY($4::text[]) RETURNING p.programme_id"
  ].join(" "),[input.worldId,input.promotionId,index,
   delivered.map(x=>x.programme_id)]);
  if(completed.length!==delivered.length)
   throw new Error("Unable to close all certified rivalry finales");
  const rewarded=[...new Set(delivered.flatMap(x=>x.rewarded))];
  const breakout=[...new Set(delivered.flatMap(x=>x.breakout))];
  if(rewarded.length)await tx.query(`
   UPDATE ppw_people person SET momentum=least(100,person.momentum+
    CASE WHEN person.person_id=ANY($5::text[]) AND NOT EXISTS (
     SELECT 1 FROM ppw_ledger_events e WHERE e.world_id=$1
      AND ${weekDateRangeSql("e","greatest(0,$6::integer-4)","$6::integer")}
      AND e.event_type='PROGRAMME_FINALE_DELIVERED' AND e.payload->'breakout' ? person.person_id
    ) THEN 2.4 ELSE 1.2 END)
   WHERE person.world_id=$1 AND person.person_id=ANY($2::text[]) AND person.momentum IS NOT NULL
    AND person.status<>'RETIRED'
    AND NOT EXISTS(SELECT FROM ppw_ledger_events e WHERE e.world_id=$1 AND e.year=$3 AND e.week=$4
     AND e.event_type='PROGRAMME_FINALE_DELIVERED' AND e.payload->'rewarded' ? person.person_id)
  `,[input.worldId,rewarded,input.year,input.week,breakout,index]);
  // A completed feud is an immutable historical snapshot: later bookings
  // may change these wrestlers, but never retroactively change its grade.
  await tx.query(`
   UPDATE ppw_programme_talent_baselines baseline
   SET end_popularity=person.popularity,end_momentum=person.momentum
   FROM ppw_people person
   WHERE baseline.world_id=$1 AND baseline.promotion_id=$2
    AND baseline.programme_id=ANY($3::text[])
    AND person.world_id=baseline.world_id
    AND person.person_id=baseline.person_id
    AND baseline.end_popularity IS NULL AND baseline.end_momentum IS NULL
  `,[input.worldId,input.promotionId,delivered.map(x=>x.programme_id)]);
  const events=await tx.query<{programme_id:string}>([
   "INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)",
   "SELECT $1,$2,$3,'PROGRAMME_FINALE_DELIVERED',",
   "jsonb_build_object('promotionId',$4::text,",
   "'programmeId',x.programme_id,'showId',x.show_id,",
   "'slotId',x.slot_id,'payoff',x.payoff,",
   "'winnerSide',x.winner_side,'crowdResponse',x.crowd_response,'rewarded',x.rewarded,'breakout',x.breakout)",
   "FROM jsonb_to_recordset($5::jsonb) AS x(",
   "programme_id text,show_id text,slot_id text,payoff text,",
   "week_index integer,crowd_response double precision,winner_side text,rewarded jsonb,breakout jsonb)",
   "RETURNING (payload->>'programmeId') AS programme_id"
  ].join(" "),[input.worldId,input.year,input.week,
   input.promotionId,JSON.stringify(delivered)]);
  if(events.length!==delivered.length)throw new Error("Incomplete certified finale ledger");
 }
 return {recorded:inserted.length,programmes:updated.length};
}
