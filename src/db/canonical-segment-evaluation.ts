import {originalPersonaBaseline} from "../domain/portable-persona.js";
/** Read only the submitted, World-locked card and canonical people.
 * This is an evaluation projection, not permission to write World results.
 */
import {PROGRAMME_HEAT_BANDS} from "../domain/programme-signals.js";
import {earnedProgrammeBuildSql} from "./programme-build-sql.js";
import type {TransactionPool} from "./transaction.js";
import type {SqlRows} from "./world-operations.js";
import {withWorldTransaction} from "./transaction.js";
import {readCardParticipants} from "../domain/card-participants.js";
import {validateAuthoredSegments,type AuthoredSegment}
 from "../simulation/legacy/show-segments.js";
import {buildBookedSegmentPayload} from "../domain/segment-booking.js";
import type {SegmentCreativeBeat} from "../domain/segment-creative-beats.js";
import {isAuthorityMatchPurpose,isReturnPurpose,isRevealAttackerPurpose,returnCandidateIds,type AngleScene} from "../domain/angle-scene.js";
import type {OpenMysteryAttackContext} from "../domain/segment-mystery.js";
import type {ReturnMedicalRecord} from "../domain/segment-return.js";
import type {SpecialMomentSku} from "../domain/special-moments.js";
import {validatePostMatchLinks} from "../domain/post-match-links.js";
import type {SegmentCrowdContext}
 from "../simulation/legacy/segment-crowd.js";
import {certifiedFinaleDelivered,type ProgrammePayoff} from "../domain/programme-finales.js";
import {crowdFollowingSql} from "./crowd-following.js";
import {characterManagerRights,managerCapabilitySql} from "./character-managers.js";
import type {CharacterManagerContext} from "../domain/character-managers.js";
import {incidentRestrictedSql} from "./backstage-incident-availability.js";
export interface CanonicalSegmentScope {
 worldId:string;promotionId:string;showId:string;year:number;week:number;
}
export async function readCanonicalSegmentContexts(
 pool:TransactionPool,scope:CanonicalSegmentScope,
):Promise<SegmentCrowdContext[]>{
 return withWorldTransaction(pool,tx=>readCanonicalSegmentContextsInTransaction(tx,scope));
}
export async function readCanonicalSegmentContextsInTransaction(
 tx:SqlRows,scope:CanonicalSegmentScope,
):Promise<SegmentCrowdContext[]>{
  const world=await tx.query<{phase:string}>(
   "SELECT phase FROM ppw_worlds WHERE world_id=$1 AND year=$2 AND week=$3 FOR UPDATE",
   [scope.worldId,scope.year,scope.week]);
  if(world.length!==1||world[0]!.phase!=="RESOLVING")
   throw new Error("World is not resolving this segment card");
  const show=await tx.query<{draft_id:string}>(
   "SELECT draft_id FROM ppw_booking_drafts WHERE world_id=$1 AND promotion_id=$2 AND draft_id=$3 AND year=$4 AND week=$5 AND status='SUBMITTED' FOR UPDATE",
   [scope.worldId,scope.promotionId,scope.showId,scope.year,scope.week]);
  if(show.length!==1)throw new Error("Canonical submitted show required");
  // A single bounded read, including only the participants of matches that
  // actually anchor post-match angles. Never hydrate full bout layouts, style
  // notes or unrelated match payloads into the segment evaluation path.
  const slots=await tx.query<{slot_id:string;position:number;kind:string;payload:unknown}>(
   [
    "SELECT slot_id,position,kind,payload FROM (",
    " SELECT slot_id,position,kind,payload FROM ppw_card_slots",
    " WHERE world_id=$1 AND draft_id=$2 AND kind='SEGMENT'",
    " UNION ALL",
    " SELECT slot_id,position,kind,jsonb_build_object('participants',payload->'participants',",
    " 'sides',payload->'sides','afterBell',payload->>'afterBell') AS payload",
    " FROM ppw_card_slots",
    " WHERE world_id=$1 AND draft_id=$2 AND kind='MATCH'",
    " AND slot_id IN (",
    " SELECT payload->>'sourceMatchSlotId' FROM ppw_card_slots",
    " WHERE world_id=$1 AND draft_id=$2 AND kind='SEGMENT'",
    " AND payload ? 'sourceMatchSlotId'",
    " )",
    " ) linked ORDER BY position LIMIT 101",
   ].join(" "),[scope.worldId,scope.showId]);
  if(slots.length>100)throw new Error("Card exceeds maximum slots");
  const segments:AuthoredSegment[]=[],allIds=new Set<string>();
  for(const slot of slots){
   if(slot.kind!=="SEGMENT")continue;
   if(!slot.payload||typeof slot.payload!=="object"||Array.isArray(slot.payload))
    throw new Error("Invalid canonical segment payload");
   const p=slot.payload as Record<string,unknown>;
   const participants=readCardParticipants(p);
   const ids=new Set(participants.map(x=>x.personId));
   const actorIds=p.actorIds,targetIds=p.targetIds;
   if(!Array.isArray(actorIds)||!Array.isArray(targetIds)||
    !actorIds.every(x=>typeof x==="string"&&ids.has(x))||
    !targetIds.every(x=>typeof x==="string"&&ids.has(x)))
    throw new Error("Segment roles must reference contracted card participants");
   const segment=buildBookedSegmentPayload({slotId:slot.slot_id,position:slot.position,
    kind:p.kind as AuthoredSegment["kind"],actorIds,targetIds,
    ...(p.durationMinutes===undefined?{}:{durationMinutes:p.durationMinutes as number}),
    outcome:p.outcome as AuthoredSegment["outcome"],
    ...(p.targetPresence===undefined?{}:{
     targetPresence:p.targetPresence as AuthoredSegment["targetPresence"]}),
    ...(p.videoPurpose===undefined?{}:{videoPurpose:p.videoPurpose as AuthoredSegment["videoPurpose"]}),
    ...(p.creativeBeat===undefined?{}:{creativeBeat:p.creativeBeat as SegmentCreativeBeat}),
    ...(p.scene===undefined?{}:{scene:p.scene as AngleScene}),
    ...(p.scriptedActions===undefined?{}:{scriptedActions:p.scriptedActions as import("../domain/angle-sequence.js").AuthoredAngleAction[]}),
    ...(p.specialMoment===undefined?{}:{specialMoment:p.specialMoment as SpecialMomentSku}),
    ...(p.sourceMatchSlotId===undefined?{}:{sourceMatchSlotId:p.sourceMatchSlotId as string}),
    ...(p.turnTargetAlignment===undefined?{}:{
     turnTargetAlignment:p.turnTargetAlignment as AuthoredSegment["turnTargetAlignment"]}),
    ...(p.stableId===undefined?{}:{stableId:p.stableId as string}),
    ...(p.stableDecision===undefined?{}:{
     stableDecision:p.stableDecision as AuthoredSegment["stableDecision"]}),
    ...(p.vacatedChampionshipId===undefined?{}:{
     vacatedChampionshipId:p.vacatedChampionshipId as string})},participants);
   segments.push(segment);
   for(const id of ids)allIds.add(id);
  }
  validatePostMatchLinks(
   slots.filter(s=>s.kind==="MATCH").map(s=>({slotId:s.slot_id,payload:s.payload})),
   slots.filter(s=>s.kind==="SEGMENT").map(s=>({slotId:s.slot_id,payload:s.payload})),
   slots.map(s=>s.slot_id));
  validateAuthoredSegments(segments,allIds);
  if(!segments.length)return [];
  // Only the submitted show's explicitly linked active stories affect its
  // segment score. One indexed, capped read; never scan World-wide feuds.
  const links=await tx.query<{slot_id:string;programme_id:string;heat:number|null;
   repetition:number;status:string;blueprint_id:string|null;payoff:ProgrammePayoff|null;earned:boolean|null}>([
   "SELECT a.slot_id,a.programme_id,p.heat,p.repetition,p.status,f.payoff,p.creative_intent->>'blueprintId' AS blueprint_id,",
   `CASE WHEN f.payoff IS NOT NULL AND p.heat>=${PROGRAMME_HEAT_BANDS.payoffReady}
    THEN ${earnedProgrammeBuildSql("p","$4-1","SEGMENT")} END AS earned`,
   "FROM ppw_programme_match_activities a",
   "JOIN ppw_programmes p ON p.world_id=a.world_id",
   "AND p.promotion_id=a.promotion_id AND p.programme_id=a.programme_id",
   "LEFT JOIN ppw_programme_finales f ON (f.world_id,f.promotion_id,f.programme_id,f.show_id,f.slot_id)=",
   "(a.world_id,a.promotion_id,a.programme_id,a.draft_id,a.slot_id)",
   "AND f.resolved_week_index IS NULL AND f.planned_week_index<=$4",
   "WHERE a.world_id=$1 AND a.promotion_id=$2 AND a.draft_id=$3",
   "AND a.kind='SEGMENT' ORDER BY a.slot_id LIMIT 101",
  ].join(" "),[scope.worldId,scope.promotionId,scope.showId,(scope.year-1)*52+scope.week-1]);
  if(links.length>100)throw new Error("Excess segment programme links");
  const linked=new Map<string,Array<(typeof links)[number]>>();
  const segmentIds=new Set(segments.map(x=>x.slotId));
  for(const link of links){
   if(!segmentIds.has(link.slot_id))
    throw new Error("Orphan segment programme link");
   const group=linked.get(link.slot_id)??[];
   group.push(link);linked.set(link.slot_id,group);
  }
  const currentWeekIndex=(scope.year-1)*52+scope.week-1;
  const returnIds=[...new Set(segments.filter(s=>isReturnPurpose(s.scene?.purpose))
   .flatMap(s=>returnCandidateIds(s.kind,s.actorIds)))];
  const revealIds=[...new Set(segments.filter(s=>isRevealAttackerPurpose(s.scene?.purpose))
   .flatMap(s=>s.actorIds))];
  const hasAuthorityScene=segments.some(s=>isAuthorityMatchPurpose(s.scene?.purpose));
  const people=await tx.query<{person_id:string;name:string;popularity:number|null;
   presentation:number|null;momentum:number|null;recognition:number|null;alignment:string|null;
   overness:number|null;gimmick_reception:number|null;local_following:number;
   primary_style:string|null;character_manager:CharacterManagerContext|null;
   last_appeared_week_index:number|null;medical_absence:ReturnMedicalRecord|null;
    open_mystery_attacks:OpenMysteryAttackContext[]|null;
    authority_name:string|null;exile_week_index:number|null}>(`
   SELECT p.person_id,p.name,p.popularity,p.presentation,p.momentum,p.recognition,
    coalesce(a.alignment,p.default_alignment) AS alignment,
    identity.persona->>'primaryStyle' AS primary_style,
    coalesce(p.overness,coalesce(p.popularity,50)*0.55+
    coalesce(p.momentum,50)*0.45) AS overness,p.gimmick_reception,
    ${crowdFollowingSql("fan","$4")} AS local_following,
    CASE WHEN guide.person_id IS NOT NULL THEN jsonb_build_object('clientId',p.person_id,
     'managerId',guide.person_id,'presentation',guide.presentation,'recognition',coalesce(guide.recognition,50),
     'timing',coalesce(guide.wrestling_manager_skill,guide.match_craft),'trust',coalesce(working.professional_trust,55),
     'affinity',coalesce(working.affinity,0)) END AS character_manager,
    CASE WHEN p.person_id=ANY($5::text[]) THEN (
     SELECT max((sh.year-1)*52+sh.week-1)::integer FROM ppw_completed_shows sh
     WHERE sh.world_id=$1 AND sh.promotion_id=$3 AND (sh.year-1)*52+sh.week-1<$4
      AND (
       EXISTS(SELECT 1 FROM ppw_individual_field_career_effects e
        WHERE e.world_id=sh.world_id AND e.show_id=sh.show_id AND e.person_id=p.person_id)
       OR EXISTS(SELECT 1 FROM ppw_tag_match_career_effects e
        WHERE e.world_id=sh.world_id AND e.show_id=sh.show_id AND e.person_id=p.person_id)
       OR EXISTS(SELECT 1 FROM ppw_completed_show_segments seg
        LEFT JOIN ppw_card_slots cs ON cs.world_id=seg.world_id AND cs.draft_id=seg.show_id
         AND cs.slot_id=seg.slot_id AND cs.kind='SEGMENT'
        WHERE seg.world_id=sh.world_id AND seg.show_id=sh.show_id
         AND seg.kind<>'VIDEO_PACKAGE' AND seg.authored_outcome IN ('HAPPENS','INTERRUPTED')
         AND (seg.story_json @> jsonb_build_object('actorIds',jsonb_build_array(p.person_id))
          OR (seg.story_json @> jsonb_build_object('targetIds',jsonb_build_array(p.person_id))
           AND (seg.kind NOT IN ('PROMO','INTERVIEW','CHALLENGE')
            OR coalesce(cs.payload->>'targetPresence','MENTIONED')='ON_SCREEN'))))
      )
    ) END AS last_appeared_week_index,
    CASE WHEN p.person_id=ANY($5::text[]) AND med.person_id IS NOT NULL THEN jsonb_build_object(
     'injuredWeekIndex',med.injured_week_index,'clearedWeekIndex',med.cleared_week_index,
     'weeksOut',med.weeks_out,'severity',med.severity,'status',med.status) END AS medical_absence,
    CASE WHEN p.person_id=ANY($6::text[]) THEN (
     SELECT coalesce(jsonb_agg(jsonb_build_object(
      'attackShowId',ma.attack_show_id,'attackSlotId',ma.attack_slot_id,
      'attackWeekIndex',ma.attack_week_index,'attackerPersonId',ma.attacker_person_id,
      'victimPersonId',ma.victim_person_id,'programmeId',ma.programme_id,
      'sharedAllyOrStable',(
       EXISTS(SELECT 1 FROM ppw_tag_team_members tm1
        JOIN ppw_tag_team_members tm2 ON tm2.world_id=tm1.world_id AND tm2.team_id=tm1.team_id
        WHERE tm1.world_id=$1 AND tm1.person_id=ma.attacker_person_id AND tm2.person_id=ma.victim_person_id)
       OR EXISTS(SELECT 1 FROM ppw_stable_memberships sm1
        JOIN ppw_stable_memberships sm2 ON sm2.world_id=sm1.world_id AND sm2.promotion_id=sm1.promotion_id
         AND sm2.stable_id=sm1.stable_id
        WHERE sm1.world_id=$1 AND sm1.promotion_id=$3
         AND sm1.person_id=ma.attacker_person_id AND sm2.person_id=ma.victim_person_id)
      ),
      'workingFamiliarity',coalesce((SELECT rel.familiarity FROM ppw_wrestler_relationships rel
       WHERE rel.world_id=$1 AND rel.person_a_id=least(ma.attacker_person_id,ma.victim_person_id)
        AND rel.person_b_id=greatest(ma.attacker_person_id,ma.victim_person_id)),0),
      'workingAffinity',coalesce((SELECT rel.affinity FROM ppw_wrestler_relationships rel
       WHERE rel.world_id=$1 AND rel.person_a_id=least(ma.attacker_person_id,ma.victim_person_id)
        AND rel.person_b_id=greatest(ma.attacker_person_id,ma.victim_person_id)),0),
      'sameActiveRivalry',EXISTS(SELECT 1 FROM ppw_programmes pr
       JOIN ppw_programme_participants pp1 ON (pp1.world_id,pp1.promotion_id,pp1.programme_id)=(pr.world_id,pr.promotion_id,pr.programme_id)
       JOIN ppw_programme_participants pp2 ON (pp2.world_id,pp2.promotion_id,pp2.programme_id)=(pr.world_id,pr.promotion_id,pr.programme_id)
       WHERE pr.world_id=$1 AND pr.promotion_id=$3 AND pr.status='ACTIVE'
        AND pp1.person_id=ma.attacker_person_id AND pp2.person_id=ma.victim_person_id),
      'attackerIsChampion',EXISTS(SELECT 1 FROM ppw_championship_reigns cr
       WHERE cr.world_id=$1 AND cr.promotion_id=$3 AND cr.status='ACTIVE' AND cr.person_id=ma.attacker_person_id)
     ) ORDER BY ma.attack_week_index DESC,ma.attack_show_id),'[]'::jsonb)
     FROM ppw_rivalry_mystery_attacks ma
     WHERE ma.world_id=$1 AND ma.promotion_id=$3 AND ma.attacker_person_id=p.person_id
      AND ma.revealed_show_id IS NULL AND ma.attack_week_index<=$4
    ) END AS open_mystery_attacks,
    CASE WHEN $7 THEN (
     SELECT nullif(btrim(profile.display_name),'') FROM ppw_promotion_controls ctrl
     JOIN ppw_player_profiles profile ON profile.player_id=ctrl.player_id
     WHERE ctrl.world_id=$1 AND ctrl.promotion_id=$3 AND ctrl.active LIMIT 1
    ) END AS authority_name,
    CASE WHEN p.person_id=ANY($5::text[]) THEN (
     SELECT max(ex.exiled_week_index) FROM ppw_rivalry_exiles ex
     WHERE ex.world_id=$1 AND ex.promotion_id=$3 AND ex.person_id=p.person_id
      AND ex.returned_show_id IS NULL AND ex.until_week_index>=$4 AND ex.exiled_week_index<=$4
    ) END AS exile_week_index
   FROM ppw_people p LEFT JOIN ppw_promotion_wrestler_alignments a
    ON (a.world_id,a.promotion_id,a.person_id)=(p.world_id,$3,p.person_id)
    AND a.wrestler_approved AND a.approval_receipt_id IS NOT NULL
    AND $4 BETWEEN a.starts_week_index AND a.expires_week_index
   LEFT JOIN ppw_portable_personas identity ON (identity.world_id,identity.person_id)=(p.world_id,p.person_id)
   LEFT JOIN ppw_crowd_following fan ON (fan.world_id,fan.promotion_id,fan.person_id,fan.context)
    =(p.world_id,$3,p.person_id,'SEGMENT')
   LEFT JOIN ppw_medical_absences med ON (med.world_id,med.person_id)=(p.world_id,p.person_id)
   LEFT JOIN ppw_character_managers pair ON (pair.world_id,pair.promotion_id,pair.client_id)
    =(p.world_id,$3,p.person_id) AND pair.assigned_week_index<=$4
    AND ${characterManagerRights("p","$3","$4",false)}
   LEFT JOIN ppw_people guide ON (guide.world_id,guide.person_id)=(pair.world_id,pair.manager_id)
    AND guide.person_id=ANY($2::text[]) AND guide.status='ACTIVE'
    AND ${managerCapabilitySql("guide")}
    AND NOT ${incidentRestrictedSql("guide.world_id","guide.person_id","$4")}
    AND ${characterManagerRights("guide","$3","$4",false)}
   LEFT JOIN ppw_wrestler_relationships working ON (working.world_id,working.person_a_id,working.person_b_id)
    =(p.world_id,least(p.person_id,guide.person_id),greatest(p.person_id,guide.person_id))
   WHERE p.world_id=$1 AND p.person_id=ANY($2::text[])`,
   [scope.worldId,[...allIds],scope.promotionId,currentWeekIndex,returnIds,revealIds,hasAuthorityScene]);
  if(people.length!==allIds.size)throw new Error("Missing canonical segment performer");
  const byId=new Map(people.map(p=>[p.person_id,p]));
  const authorityName=people[0]?.authority_name??null;
  return segments.map(segment=>({
   segment,
   blueprintId:(linked.get(segment.slotId)??[]).find(link=>link.status==="ACTIVE")?.blueprint_id,
   ...(isAuthorityMatchPurpose(segment.scene?.purpose)?{authorityName}:{}),
   ...(isReturnPurpose(segment.scene?.purpose)?{
    earlyExileReturn:returnCandidateIds(segment.kind,segment.actorIds).some(id=>byId.get(id)?.exile_week_index!=null),
    returnContext:{
     currentWeekIndex,
     histories:returnCandidateIds(segment.kind,segment.actorIds).map(id=>{
      const row=byId.get(id)!;
      return {personId:id,lastAppearedWeekIndex:row.last_appeared_week_index,
       medicalAbsence:row.medical_absence,exileWeekIndex:row.exile_week_index};
     }),
    }}:{}),
   ...(isRevealAttackerPurpose(segment.scene?.purpose)?{mysteryContext:{
    currentWeekIndex,
    openAttacks:segment.actorIds.flatMap(id=>byId.get(id)?.open_mystery_attacks??[]),
   }}:{}),
   characterManagers:[...segment.actorIds,...segment.targetIds].flatMap(id=>{
    const guide=byId.get(id)!.character_manager;
    return guide?[guide]:[];
   }),
   performers:[...new Set([...segment.actorIds,...segment.targetIds])].map(id=>{
    const p=byId.get(id)!;
    if(p.popularity===null||p.presentation===null||p.momentum===null)
     throw new Error("Missing segment performer scoring context");
    return {personId:id,name:p.name,popularity:p.popularity,
     presentation:p.presentation,momentum:p.momentum,overness:p.overness??50,
     gimmickReception:p.gimmick_reception??50,recognition:p.recognition??p.popularity,
     alignment:p.alignment,localFollowing:p.local_following,
     primaryStyle:p.primary_style??originalPersonaBaseline(p.name??id,null).primaryStyle};
   }),
   // Unknown historical heat remains neutral; known active heat and
   // repetition are not silently discarded.
   storylineHeat:(()=>{
    const active=(linked.get(segment.slotId)??[])
     .filter(x=>x.status==="ACTIVE"&&x.heat!==null);
    return active.length?active.reduce((n,x)=>n+x.heat!,0)/active.length:50;
   })(),
   repetitionCount:(()=>{
    const active=(linked.get(segment.slotId)??[]).filter(x=>x.status==="ACTIVE");
    return active.length?Math.floor(
     active.reduce((n,x)=>n+x.repetition,0)/(active.length*14)):0;
   })(),
   earnedFinale:(linked.get(segment.slotId)??[]).some(link=>
    link.status==="ACTIVE"&&link.earned&&link.payoff&&certifiedFinaleDelivered({
     kind:"SEGMENT",payoff:link.payoff,payload:segment,winnerSide:null,angleHappened:segment.outcome==="HAPPENS"
    })),
  }));
}
