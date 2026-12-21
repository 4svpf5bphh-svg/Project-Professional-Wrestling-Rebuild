import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import test from "node:test";
import {saveCardEditorAsActor,showCardEditorAsActor} from "../src/api/world-service.js";
import {postgresPool} from "../src/db/postgres.js";
import {resolveCanonicalShow} from "../src/db/resolve-canonical-show.js";
import {readCompletedShowView} from "../src/db/show-results-view.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {addPromotion,createWorld} from "../src/db/world-operations.js";
import {buildVerifiedRingsideFallback} from "../src/domain/ringside-editorial.js";
import {SEGMENT_BOOKING_RULES} from "../src/domain/segment-booking.js";
import {SEGMENT_KINDS,type SegmentKind} from "../src/simulation/legacy/show-segments.js";
import {assignPerformer,buildBookedMatch,changeMatchStipulation,newEditorMatch} from "../src/ui/card-editor-model.js";
import {addSegmentPerson,buildEditorSegment,newEditorSegment,restoreEditorSegment} from "../src/ui/card-segment-model.js";

const url=process.env.PPW_NEON_TEST_URL;

test("the signed Booking Room saves and certifies every existing angle kind on one card",{
 skip:!url?"No disposable PostgreSQL":false,
},async()=>{
 const key=randomUUID(),db=postgresPool(url!,3),playerId="catalogue-owner-"+key;
 const scope={worldId:"mpr14-angle-catalogue-"+key,promotionId:"local",showId:"catalogue"};
 const {worldId,promotionId,showId}=scope;
 const names=["Alex Stone","Bill Reyes","Casey Kane","Devon Lake","Ellis King","Frank Moss","Glen Fox","Harley Shaw"] as const;
 const people=names.map((_,i)=>({personId:"w"+i,contractId:"deal-"+i}));
 const alex=people[0]!,bill=people[1]!,casey=people[2]!,devon=people[3]!;
 const ellis=people[4]!,frank=people[5]!,glen=people[6]!,harley=people[7]!;
 const bout=changeMatchStipulation(assignPerformer(assignPerformer(
  newEditorMatch("cage","SINGLES"),0,0,alex),1,0,bill),"STEEL_CAGE");
 const secondBout=assignPerformer(assignPerformer(newEditorMatch("second-bout","SINGLES"),0,0,casey),1,0,devon);
 const matches=[bout,secondBout].map(match=>({slotId:match.slotId,payload:buildBookedMatch(match)}));
 function book(kind:SegmentKind){
  const rules=SEGMENT_BOOKING_RULES[kind];
  let angle={...newEditorSegment("scene-"+kind,kind),durationMinutes:2};
  const actors=kind==="STABLE_EXIT"?[glen]:kind==="PROMO"?[ellis]:
   kind==="POST_MATCH_ASSAULT"?[casey]:kind==="RESCUE"?[casey,devon]:
   kind==="STABLE_INVITATION"||kind==="STABLE_RECONCILIATION"?[devon]:people.slice(0,rules.minActors);
  const targets=kind==="STABLE_INVITATION"?[frank]:kind==="STABLE_RECONCILIATION"?[harley]:
   kind==="POST_MATCH_ASSAULT"?[bill]:rules.minTargets?[glen]:[];
  for(const performer of actors)angle=addSegmentPerson(angle,"actors",performer);
  for(const performer of targets)angle=addSegmentPerson(angle,"targets",performer);
  if(kind==="PROMO"){
   angle.scene={...angle.scene!,purpose:"VACATE_CHAMPIONSHIP"};
   angle.vacatedChampionshipId="belt";
  }
  if(kind==="POST_MATCH_ASSAULT")angle.sourceMatchSlotId=bout.slotId;
  if(kind==="VIDEO_PACKAGE")angle.videoPurpose="RETURN_HYPE";
  if(kind==="STABLE_EXIT"||kind==="STABLE_INVITATION"||kind==="STABLE_RECONCILIATION")angle.stableId="faction";
  if(kind==="STABLE_INVITATION"||kind==="STABLE_RECONCILIATION")angle.stableDecision="ACCEPTED";
  return {slotId:angle.slotId,payload:buildEditorSegment(angle)};
 }
 function handshake(kind:"CELEBRATION"|"CONFRONTATION",source:string,initiator:typeof alex,target:typeof bill){
  const refusal=kind==="CONFRONTATION";
  let angle=newEditorSegment(refusal?"refused-handshake":"respect-handshake",kind);
  angle=addSegmentPerson(addSegmentPerson(angle,"actors",initiator),"targets",target);
  angle.scene={...angle.scene!,purpose:refusal?"REFUSED_HANDSHAKE":"RESPECT_HANDSHAKE"};
  angle.sourceMatchSlotId=source;
  return {slotId:angle.slotId,payload:buildEditorSegment(angle)};
 }
 const segments=[...SEGMENT_KINDS.map(book),handshake("CELEBRATION",bout.slotId,alex,bill),
  handshake("CONFRONTATION",secondBout.slotId,casey,devon)];
 const runningOrder=[...matches.map(match=>match.slotId),...segments.map(segment=>segment.slotId)];
 const q=<T extends Record<string,unknown>>(sql:string,args:readonly unknown[]=[]) =>
  withWorldTransaction(db.pool,tx=>tx.query<T>(sql,[worldId,...args]));
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Rivalry Catalogue",seed:140,rulesetVersion:"test"});
   await addPromotion(tx,worldId,{id:promotionId,name:"Catalogue Wrestling",tier:"LOCAL"});
   await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[playerId]);
   await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[worldId,playerId]);
   await tx.query("INSERT INTO ppw_promotion_controls(world_id,promotion_id,player_id) VALUES($1,$2,$3)",
    [worldId,promotionId,playerId]);
   await tx.query("INSERT INTO ppw_venues(world_id,venue_id,name) VALUES($1,'hall','Catalogue Hall')",[worldId]);
   for(const [i,person] of people.entries()){
    await tx.query(`INSERT INTO ppw_people(world_id,person_id,name,booking_division,
     in_ring_quality,match_craft,presentation,stamina,safety,fatigue,wear,popularity,recognition,momentum,default_alignment)
     VALUES($1,$2,$3,'MEN',78,80,75,88,96,5,5,65,70,70,'FACE')`,[worldId,person.personId,names[i]]);
    await tx.query(`INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,
     family,status,expires_week_index) VALUES($1,$2,$3,$4,'EXCLUSIVE','SIGNED',52)`,
     [worldId,person.contractId,person.personId,promotionId]);
   }
   await tx.query(`INSERT INTO ppw_stables(world_id,promotion_id,stable_id,name,status,formed_week_index)
    VALUES($1,$2,'faction','The Syndicate','ACTIVE',0)`,[worldId,promotionId]);
   await tx.query(`INSERT INTO ppw_stable_memberships(world_id,promotion_id,stable_id,membership_id,person_id,joined_week_index)
    VALUES($1,$2,'faction','devon',$3,0),($1,$2,'faction','glen',$4,0)`,
    [worldId,promotionId,devon.personId,glen.personId]);
   await tx.query(`INSERT INTO ppw_championships(world_id,promotion_id,championship_id,name,division,status,prestige)
    VALUES($1,$2,'belt','Heritage Championship','SINGLES','ACTIVE',70)`,[worldId,promotionId]);
   await tx.query(`INSERT INTO ppw_championship_reigns(world_id,promotion_id,championship_id,reign_id,
    holder_type,person_id,start_week_index,status)
    VALUES($1,$2,'belt','reign','PERSON',$3,0,'ACTIVE')`,[worldId,promotionId,ellis.personId]);
   await tx.query("UPDATE ppw_championships SET current_reign_id='reign' WHERE world_id=$1",[worldId]);
   await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,show_day,venue_id,show_name,event_importance)
    VALUES($1,$2,$3,1,1,'DRAFT',3,'hall','Catalogue Night',65)`,[worldId,showId,promotionId]);
  });
  const context={pool:db.pool,actor:{playerId}};
  const result=await saveCardEditorAsActor(context,{...scope,requestId:"book-every-angle",expectedRevision:0,
   matches,segments,runningOrder});
  assert.equal(result.status,"APPLIED");
  const saved=await showCardEditorAsActor(context,worldId,promotionId,showId);
  assert.deepEqual(saved.slots.map(slot=>slot.slotId),runningOrder);
  for(const [i,slot] of saved.slots.slice(matches.length).entries())
   assert.deepEqual(buildEditorSegment(restoreEditorSegment(slot.slotId,slot.payload)),segments[i]!.payload);
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_booking_drafts SET status='SUBMITTED' WHERE world_id=$1",[worldId]);
   await tx.query("UPDATE ppw_worlds SET phase='RESOLVING',injury_rate_multiplier=0 WHERE world_id=$1",[worldId]);
   await tx.query(`INSERT INTO ppw_week_resource_clearances(world_id,year,week,eligible_promotions,inspected_slots,command_request_id)
    VALUES($1,1,1,1,$2,'angle-catalogue')`,[worldId,runningOrder.length]);
  });
  const resolution={...scope,year:1,week:1,resolutionId:"angle-catalogue"};
  assert.equal(await resolveCanonicalShow(db.pool,resolution),"RECORDED");
  const show=await readCompletedShowView(db.pool,{...scope,playerId});
  assert.deepEqual(show.entries.map(entry=>entry.slotId),runningOrder);
  const angles=show.entries.filter(entry=>entry.type==="SEGMENT");
  assert.deepEqual(angles.map(entry=>entry.segmentKind),segments.map(segment=>segment.payload.kind));
  for(const [i,entry] of angles.entries()){
   const expected=segments[i]!.payload;
   assert.equal(entry.outcome,"HAPPENS",entry.slotId);
   assert.deepEqual(entry.actorIds,expected.actorIds,entry.slotId);
   assert.deepEqual(entry.targetIds,expected.targetIds,entry.slotId);
   assert.deepEqual(entry.segmentContext?.scene,expected.scene,entry.slotId);
   assert.ok(Number.isFinite(entry.crowdResponse),entry.slotId);
   assert.ok(Number.isFinite(entry.segmentRatingStars),entry.slotId);
   assert.ok(entry.summary.trim(),entry.slotId);
   assert.doesNotMatch(entry.headline+" "+entry.summary,/[A-Z]{3,}_[A-Z]/,entry.slotId);
  }
  const broadcast=buildVerifiedRingsideFallback(show);
  assert.deepEqual(broadcast.slots.map(slot=>slot.slotId),runningOrder);
  assert.match(broadcast.slots.find(slot=>slot.slotId==="respect-handshake")!.recap,/shake hands after the match/);
  assert.match(broadcast.slots.find(slot=>slot.slotId==="refused-handshake")!.recap,/refuses.+handshake/);
  assert.deepEqual((await q<{person_id:string}>(`SELECT person_id FROM ppw_stable_memberships
   WHERE world_id=$1 AND stable_id='faction' AND active ORDER BY person_id`)).map(member=>member.person_id),
   [devon.personId,frank.personId,harley.personId].sort());
  const [title]=await q<{current_reign_id:string|null}>("SELECT current_reign_id FROM ppw_championships WHERE world_id=$1");
  assert.equal(title?.current_reign_id,null);
  assert.equal((await q("SELECT 1 FROM ppw_contracts WHERE world_id=$1")).length,people.length);
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_championships SET current_reign_id=NULL WHERE world_id=$1",[worldId]);
   for(const table of ["ppw_gimmick_presentations","ppw_crowd_following",
    "ppw_wrestler_relationship_changes","ppw_wrestler_relationships",
    "ppw_promotion_alignment_changes","ppw_promotion_wrestler_alignments",
    "ppw_completed_match_evidence","ppw_completed_match_report_facts",
    "ppw_completed_show_matches","ppw_completed_show_segments","ppw_gorilla_show_logs","ppw_completed_shows",
    "ppw_week_resource_clearances","ppw_ledger_events","ppw_command_receipts","ppw_card_slots","ppw_booking_drafts",
    "ppw_championship_reigns","ppw_championships","ppw_stable_memberships","ppw_stables","ppw_contracts",
    "ppw_people","ppw_venues","ppw_promotion_controls","ppw_memberships","ppw_promotions","ppw_worlds"])
    await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=$1",[playerId]);
  }).finally(()=>db.close());
 }
});
