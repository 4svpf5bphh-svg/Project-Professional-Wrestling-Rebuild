import {originalPersonaBaseline} from "../src/domain/portable-persona.js";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import test from "node:test";
import {saveCardEditorAsActor,showCardEditorAsActor,startProgrammeAsActor} from "../src/api/world-service.js";
import {readCertifiedProgrammeNews} from "../src/db/ai-programme-news.js";
import {EMPTY_RINGSIDE_MEMORY} from "../src/db/ringside-continuity.js";
import {showReactionWire} from "../src/domain/show-reaction-wire.js";
import {reviewCompletedEntry} from "../src/domain/show-broadcast-review.js";
import {projectHotTagShowWrestlerPosts} from "../src/domain/hot-tag-wrestler-voice.js";
import {postShowVoiceBrief} from "../src/domain/postshow-voice-batch.js";
import {verifiedSlotStoryThreads} from "../src/domain/ringside-story-threads.js";
import {postgresPool} from "../src/db/postgres.js";
import {resolveCanonicalShow} from "../src/db/resolve-canonical-show.js";
import {readCompletedShowView} from "../src/db/show-results-view.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {settleBackstagePromises} from "../src/db/backstage-conversations.js";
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

test("return scenes certify scoped absence and cleared injury, respect medical holds, and keep ordinary appearances playable",{
 skip:!url?"No disposable PostgreSQL":false,
},async()=>{
 const key=randomUUID(),db=postgresPool(url!,3),playerId="return-owner-"+key;
 const worldId="mpr14-return-"+key,promotionId="local";
 const people=[
  {personId:"absent",contractId:"c-absent",name:"Alex Stone"},
  {personId:"injured",contractId:"c-injured",name:"Bill Reyes"},
  {personId:"active-inj",contractId:"c-active-inj",name:"Casey Kane"},
  {personId:"ordinary",contractId:"c-ordinary",name:"Devon Lake"},
  {personId:"target",contractId:"c-target",name:"Ellis King"},
  {personId:"attacker",contractId:"c-attacker",name:"Frank Moss"},
 ] as const;
 const [absent,injured,activeInj,ordinary,target,attacker]=people;
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Return Test",seed:141,rulesetVersion:"test"});
   await addPromotion(tx,worldId,{id:promotionId,name:"Return Wrestling",tier:"LOCAL"});
   await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[playerId]);
   await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[worldId,playerId]);
   await tx.query("INSERT INTO ppw_promotion_controls(world_id,promotion_id,player_id) VALUES($1,$2,$3)",
    [worldId,promotionId,playerId]);
   await tx.query("INSERT INTO ppw_venues(world_id,venue_id,name) VALUES($1,'hall','Return Hall')",[worldId]);
   for(const p of people){
    await tx.query(`INSERT INTO ppw_people(world_id,person_id,name,booking_division,
     in_ring_quality,match_craft,presentation,stamina,safety,fatigue,wear,popularity,recognition,momentum,default_alignment)
     VALUES($1,$2,$3,'MEN',78,80,75,88,96,5,5,65,70,70,'FACE')`,[worldId,p.personId,p.name]);
    await tx.query(`INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,
     family,status,expires_week_index) VALUES($1,$2,$3,$4,'EXCLUSIVE','SIGNED',52)`,
     [worldId,p.contractId,p.personId,promotionId]);
   }
   // Week 1 completed show establishes prior physical appearances for absent & injured.
   await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,show_day,venue_id,show_name,event_importance)
    VALUES($1,'show-w1',$2,1,1,'SUBMITTED',3,'hall','Week 1',65),
          ($1,'show-w5',$2,1,5,'SUBMITTED',3,'hall','Week 5',65),
          ($1,'show-w6',$2,1,6,'DRAFT',3,'hall','Week 6',65)`,[worldId,promotionId]);
   await tx.query(`INSERT INTO ppw_completed_shows(world_id,show_id,promotion_id,year,week,resolution_id,crowd_response,receipt_digest,receipt_json)
    VALUES($1,'show-w1',$2,1,1,'r-w1',70,$3,'{}'::jsonb),
          ($1,'show-w5',$2,1,5,'r-w5',70,$4,'{}'::jsonb)`,[worldId,promotionId,"a".repeat(64),"b".repeat(64)]);
   // 'absent' last appeared in Week 1 (week_index 0). 'ordinary' appeared in Week 5 (week_index 4).
   await tx.query(`INSERT INTO ppw_completed_show_segments(world_id,show_id,slot_id,position,kind,authored_outcome,crowd_response,story_json)
    VALUES($1,'show-w1','w1-seg',0,'PROMO','HAPPENS',70,$2::jsonb),
          ($1,'show-w5','w5-seg',0,'PROMO','HAPPENS',70,$3::jsonb)`,[
    worldId,
    JSON.stringify({slotId:"w1-seg",position:0,kind:"PROMO",outcome:"HAPPENS",headline:"W1",summary:"W1",actorIds:[absent.personId,injured.personId],targetIds:[]}),
    JSON.stringify({slotId:"w5-seg",position:0,kind:"PROMO",outcome:"HAPPENS",headline:"W5",summary:"W5",actorIds:[ordinary.personId],targetIds:[]}),
   ]);
   // 'injured' cleared on Week 6 (week_index 5); 'active-inj' still medically absent until Week 9 (week_index 8).
   await tx.query(`INSERT INTO ppw_medical_absences(world_id,person_id,show_id,match_id,injured_week_index,cleared_week_index,weeks_out,severity,status)
    VALUES($1,$2,'show-w1','m1',0,5,5,'MAJOR','RECOVERED'),
          ($1,$3,'show-w5','m2',4,8,4,'MODERATE','ACTIVE')`,
    [worldId,injured.personId,activeInj.personId]);
   await tx.query("UPDATE ppw_worlds SET year=1,week=6 WHERE world_id=$1",[worldId]);
  });
  const context={pool:db.pool,actor:{playerId}};
  const bout=assignPerformer(assignPerformer(newEditorMatch("main","SINGLES"),0,0,
   {personId:target.personId,contractId:target.contractId}),1,0,
   {personId:attacker.personId,contractId:attacker.contractId});
  // Active injury must still be rejected by Booking Room save.
  let blockedReturn=newEditorSegment("blocked-ret","INTERRUPTION");
  blockedReturn=addSegmentPerson(addSegmentPerson(blockedReturn,"actors",{personId:activeInj.personId,contractId:activeInj.contractId}),
   "targets",{personId:target.personId,contractId:target.contractId});
  blockedReturn.scene={...blockedReturn.scene!,purpose:"SURPRISE_RETURN"};
  await assert.rejects(()=>saveCardEditorAsActor(context,{worldId,promotionId,showId:"show-w6",
   requestId:"blocked-injury-return",expectedRevision:0,
   matches:[{slotId:bout.slotId,payload:buildBookedMatch(bout)}],
   segments:[{slotId:blockedReturn.slotId,payload:buildEditorSegment(blockedReturn)}],
   runningOrder:[bout.slotId,blockedReturn.slotId],
  }),/injured|medical|cleared/i);

  // Save 3 return scenes on Week 6: 5-week absence (Interruption), cleared injury (Rescue), and changed absence (Attack, appeared Week 5).
  let retAbsent=newEditorSegment("ret-absent","INTERRUPTION");
  retAbsent=addSegmentPerson(addSegmentPerson(retAbsent,"actors",{personId:absent.personId,contractId:absent.contractId}),
   "targets",{personId:target.personId,contractId:target.contractId});
  retAbsent.scene={...retAbsent.scene!,purpose:"SURPRISE_RETURN"};

  let retInjured=newEditorSegment("ret-injured","RESCUE");
  retInjured=addSegmentPerson(addSegmentPerson(addSegmentPerson(retInjured,"actors",{personId:attacker.personId,contractId:attacker.contractId}),
   "actors",{personId:injured.personId,contractId:injured.contractId}),
   "targets",{personId:target.personId,contractId:target.contractId});
  retInjured.scene={...retInjured.scene!,purpose:"SURPRISE_RETURN"};

  let retOrdinary=newEditorSegment("ret-ordinary","ATTACK");
  retOrdinary=addSegmentPerson(addSegmentPerson(retOrdinary,"actors",{personId:ordinary.personId,contractId:ordinary.contractId}),
   "targets",{personId:target.personId,contractId:target.contractId});
  retOrdinary.scene={...retOrdinary.scene!,purpose:"SURPRISE_RETURN"};

  const segments=[retAbsent,retInjured,retOrdinary].map(s=>({slotId:s.slotId,payload:buildEditorSegment(s)}));
  const runningOrder=[bout.slotId,...segments.map(s=>s.slotId)];
  const saved=await saveCardEditorAsActor(context,{worldId,promotionId,showId:"show-w6",
   requestId:"book-returns",expectedRevision:0,
   matches:[{slotId:bout.slotId,payload:buildBookedMatch(bout)}],segments,runningOrder});
  assert.equal(saved.status,"APPLIED");

  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_booking_drafts SET status='SUBMITTED' WHERE world_id=$1 AND draft_id='show-w6'",[worldId]);
   await tx.query("UPDATE ppw_worlds SET phase='RESOLVING',injury_rate_multiplier=0 WHERE world_id=$1",[worldId]);
   await tx.query(`INSERT INTO ppw_week_resource_clearances(world_id,year,week,eligible_promotions,inspected_slots,command_request_id)
    VALUES($1,1,6,1,$2,'return-check')`,[worldId,runningOrder.length]);
  });
  assert.equal(await resolveCanonicalShow(db.pool,{worldId,promotionId,showId:"show-w6",year:1,week:6,resolutionId:"return-check"}),"RECORDED");
  const view=await readCompletedShowView(db.pool,{worldId,promotionId,showId:"show-w6",playerId});
  const bySlot=new Map(view.entries.map(e=>[e.slotId,e]));
  assert.equal(bySlot.get("ret-absent")?.segmentContext?.certifiedReturn?.basis,"ABSENCE");
  assert.equal(bySlot.get("ret-absent")?.segmentContext?.certifiedReturn?.weeksAway,5);
  assert.match(bySlot.get("ret-absent")!.summary,/returns after 5 weeks away/);
  assert.equal(bySlot.get("ret-injured")?.segmentContext?.certifiedReturn?.basis,"CLEARED_INJURY");
  assert.equal(bySlot.get("ret-injured")?.segmentContext?.certifiedReturn?.personId,injured.personId);
  assert.match(bySlot.get("ret-injured")!.summary,/returns after recovering from injury/);
  // Appeared Week 5 -> plays out cleanly as an ordinary attack with no false return certification.
  assert.equal(bySlot.get("ret-ordinary")?.segmentContext?.certifiedReturn,undefined);
  assert.doesNotMatch(bySlot.get("ret-ordinary")!.summary,/returns after/i);
  const broadcast=buildVerifiedRingsideFallback(view);
  assert.match(broadcast.slots.find(s=>s.slotId==="ret-absent")!.recap,/5 weeks away/);
  assert.match(broadcast.slots.find(s=>s.slotId==="ret-injured")!.recap,/recovering from injury/);
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_medical_absences","ppw_gimmick_presentations","ppw_crowd_following",
    "ppw_wrestler_relationship_changes","ppw_wrestler_relationships",
    "ppw_promotion_alignment_changes","ppw_promotion_wrestler_alignments",
    "ppw_completed_match_evidence","ppw_completed_match_report_facts",
    "ppw_completed_show_matches","ppw_completed_show_segments","ppw_gorilla_show_logs","ppw_completed_shows",
    "ppw_week_resource_clearances","ppw_ledger_events","ppw_command_receipts","ppw_card_slots","ppw_booking_drafts",
    "ppw_contracts","ppw_people","ppw_venues","ppw_promotion_controls","ppw_memberships","ppw_promotions","ppw_worlds"])
    await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=$1",[playerId]);
  }).finally(()=>db.close());
 }
});

test("mystery attacks stay private across Results, Ringside, News and Wire until a certified reveal pays off",{
 skip:!url?"No disposable PostgreSQL":false,
},async()=>{
 const key=randomUUID(),db=postgresPool(url!,3),playerId="mystery-owner-"+key;
 const worldId="mpr14-mystery-"+key,promotionId="local";
 const people=[
  {personId:"ally",contractId:"c-ally",name:"Marcus Vance"},
  {personId:"victim",contractId:"c-victim",name:"Elena Cruz"},
  {personId:"other",contractId:"c-other",name:"Owen Shaw"},
 ] as const;
 const [ally,victim,other]=people;
 const read=<T extends Record<string,unknown>>(sql:string,args:readonly unknown[]=[]) =>
  withWorldTransaction(db.pool,tx=>tx.query<T>(sql,[worldId,...args]));
 const rewards=()=>read(`SELECT popularity,overness,gimmick_reception,
  (SELECT count(*)::int FROM ppw_crowd_following f WHERE (f.world_id,f.person_id)=(p.world_id,p.person_id)) following
  FROM ppw_people p WHERE world_id=$1 AND person_id=$2`,[ally.personId]);
 const merchandise=async(showId:string)=>{
  const [row]=await read<{sellers:{personId:string}[]|null}>(`
   SELECT payload->'merchandiseSellers' AS sellers FROM ppw_ledger_events
   WHERE world_id=$1 AND event_type='SHOW_EVENT_ECONOMICS' AND payload->>'showId'=$2`,[showId]);
  assert.ok(row?.sellers?.length,"The certified show sold merchandise");
  return row.sellers.map(seller=>seller.personId);
 };
 const certify=async(week:number,slotCount:number)=>{
  const showId="show-w"+week,resolutionId="mys-w"+week;
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_worlds SET phase='RESOLVING',injury_rate_multiplier=0 WHERE world_id=$1",[worldId]);
   await tx.query(`UPDATE ppw_booking_drafts SET status='SUBMITTED',booking_expected_demand=500,
    booking_ticket_yield=30,booking_snapshot_fingerprint=repeat('a',64)
    WHERE world_id=$1 AND draft_id=$2`,[worldId,showId]);
   await tx.query(`INSERT INTO ppw_week_resource_clearances(world_id,year,week,eligible_promotions,inspected_slots,command_request_id)
    VALUES($1,1,$2,1,$3,$4)`,[worldId,week,slotCount,resolutionId]);
   await tx.query(`INSERT INTO ppw_show_resolutions(world_id,show_id,promotion_id,resolved_week_index,
    command_request_id,performers_count,dates_charged) VALUES($1,$2,$3,$4,$5,3,3)`,
    [worldId,showId,promotionId,week-1,resolutionId]);
  });
  assert.equal(await resolveCanonicalShow(db.pool,{worldId,promotionId,showId,year:1,week,resolutionId}),"RECORDED");
  return readCompletedShowView(db.pool,{worldId,promotionId,showId,playerId});
 };
 const open=async(week:number)=>{
  const [row]=await read<{revision:number}>(`UPDATE ppw_worlds SET phase='OPEN',week=$2,revision=revision+1
   WHERE world_id=$1 RETURNING revision`,[week]);
  return Number(row!.revision);
 };
 const assertPrivateBroadcast=async(view:Awaited<ReturnType<typeof readCompletedShowView>>)=>{
  const news=await withWorldTransaction(db.pool,tx=>readCertifiedProgrammeNews(tx,worldId,1,view.week));
  for(const [surface,projection] of Object.entries({
   Results:view.entries,Ringside:buildVerifiedRingsideFallback(view),
   threads:verifiedSlotStoryThreads(view,EMPTY_RINGSIDE_MEMORY),Wire:showReactionWire(view),
   review:view.entries.map(entry=>reviewCompletedEntry(entry,view.showId)),
   "Hot Tag":projectHotTagShowWrestlerPosts(view),"voice brief":postShowVoiceBrief(view),News:news,
  })) assert.ok(!JSON.stringify(projection).includes(ally.name),surface+" disclosed unaired casting");
 };
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Mystery Test",seed:142,rulesetVersion:"test"});
   await addPromotion(tx,worldId,{id:promotionId,name:"Mystery Wrestling",tier:"LOCAL"});
   await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[playerId]);
   await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[worldId,playerId]);
   await tx.query("INSERT INTO ppw_promotion_controls(world_id,promotion_id,player_id) VALUES($1,$2,$3)",
    [worldId,promotionId,playerId]);
   await tx.query("UPDATE ppw_worlds SET show_economics_enabled=true WHERE world_id=$1",[worldId]);
   await tx.query(`INSERT INTO ppw_markets(world_id,market_id,name,audience_potential,wrestling_interest,spending_index)
    VALUES($1,'metro','Metro',85,70,100)`,[worldId]);
   await tx.query("UPDATE ppw_promotions SET home_market_id='metro',media_reach=65,cash=100000 WHERE world_id=$1",[worldId]);
   await tx.query(`INSERT INTO ppw_promotion_market_states(world_id,promotion_id,market_id,awareness,live_strength,loyalty)
    VALUES($1,$2,'metro',70,60,55)`,[worldId,promotionId]);
   await tx.query(`INSERT INTO ppw_venues(world_id,venue_id,name,market_id,capacity,weekly_hire_cost)
    VALUES($1,'hall','Mystery Hall','metro',1000,1000)`,[worldId]);
   for(const p of people){
    await tx.query(`INSERT INTO ppw_people(world_id,person_id,name,booking_division,
     in_ring_quality,match_craft,presentation,stamina,safety,fatigue,wear,popularity,recognition,momentum,default_alignment)
     VALUES($1,$2,$3,'MEN',78,80,75,88,96,5,5,68,70,70,'FACE')`,[worldId,p.personId,p.name]);
    await tx.query(`INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,
     family,status,expires_week_index) VALUES($1,$2,$3,$4,'EXCLUSIVE','SIGNED',52)`,
     [worldId,p.contractId,p.personId,promotionId]);
   }
   // Make ally and victim active tag partners so the reveal earns the meaningful ally bonus.
   await tx.query(`INSERT INTO ppw_tag_teams(world_id,team_id,name,status,formed_week_index)
    VALUES($1,'partners','The Pact','ACTIVE',0)`,[worldId]);
   await tx.query(`INSERT INTO ppw_tag_team_members(world_id,team_id,person_id,active)
    VALUES($1,'partners',$2,true),($1,'partners',$3,true)`,[worldId,ally.personId,victim.personId]);
   await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,show_day,
     venue_id,show_name,event_importance,market_id,event_type,ticket_strategy)
    VALUES($1,'show-w1',$2,1,1,'DRAFT',3,'hall','Shadow Night',65,'metro','REGULAR','STANDARD'),
          ($1,'show-w2',$2,1,2,'DRAFT',3,'hall','After the Attack',65,'metro','REGULAR','STANDARD'),
          ($1,'show-w3',$2,1,3,'DRAFT',3,'hall','Unmasked Night',65,'metro','REGULAR','STANDARD')`,[worldId,promotionId]);
  });
  const context={pool:db.pool,actor:{playerId}};
  const started=await startProgrammeAsActor(context,{worldId,promotionId,requestId:"start-mystery-rivalry",
   expectedRevision:0,sideA:[{kind:"PERSON",refId:ally.personId},{kind:"PERSON",refId:other.personId}],
   sideB:[{kind:"PERSON",refId:victim.personId}]});
  assert.equal(started.status,"APPLIED");
  const {programmeId}=started.result;
  const makeBout=(slotId:string)=>assignPerformer(assignPerformer(newEditorMatch(slotId,"SINGLES"),0,0,victim),1,0,other);
  const chapter=(slotId:string)=>addSegmentPerson(newEditorSegment(slotId,"PROMO"),"actors",victim);
  const bout1=makeBout("m1");
  const baseline=await rewards();
  let mysteryAttack=newEditorSegment("mys-1","ATTACK");
  mysteryAttack=addSegmentPerson(addSegmentPerson(mysteryAttack,"actors",{personId:ally.personId,contractId:ally.contractId}),
   "targets",{personId:victim.personId,contractId:victim.contractId});
  mysteryAttack.scene={...mysteryAttack.scene!,location:"PARKING_LOT",purpose:"MYSTERY_ATTACK"};
  const saved1=await saveCardEditorAsActor(context,{worldId,promotionId,showId:"show-w1",
   requestId:"book-mystery",expectedRevision:started.revision,
   matches:[{slotId:bout1.slotId,payload:buildBookedMatch(bout1)}],
   segments:[{slotId:mysteryAttack.slotId,payload:buildEditorSegment(mysteryAttack),programmeId}],
   runningOrder:[bout1.slotId,mysteryAttack.slotId]});
  assert.equal(saved1.status,"APPLIED");
  const view1=await certify(1,2);
  const atkEntry=view1.entries.find(e=>e.slotId==="mys-1")!;
  assert.equal(atkEntry.segmentContext?.mysteryAttack,true);
  assert.deepEqual(atkEntry.actorIds,[]);
  assert.deepEqual(atkEntry.segmentContext?.actorNames,[]);
  assert.ok(!JSON.stringify(atkEntry).includes(ally.name));
  assert.ok(!JSON.stringify(atkEntry).includes(ally.personId));
  assert.deepEqual(atkEntry.programmeChapters,[]);
  await assertPrivateBroadcast(view1);
  assert.deepEqual(await rewards(),baseline);
  assert.ok(!(await merchandise("show-w1")).includes(ally.personId));
  const [openRow]=await withWorldTransaction(db.pool,tx=>tx.query<{attacker_person_id:string;revealed_show_id:string|null;programme_id:string}>(
   "SELECT attacker_person_id,revealed_show_id,programme_id FROM ppw_rivalry_mystery_attacks WHERE world_id=$1",[worldId]));
  assert.equal(openRow?.attacker_person_id,ally.personId);
  assert.equal(openRow?.revealed_show_id,null);

  assert.equal(openRow?.programme_id,programmeId);
  const revision2=await open(2),bout2=makeBout("m2"),interim=chapter("interim-promo");
  const saved2=await saveCardEditorAsActor(context,{worldId,promotionId,showId:"show-w2",
   requestId:"book-interim",expectedRevision:revision2,
   matches:[{slotId:bout2.slotId,payload:buildBookedMatch(bout2)}],
   segments:[{slotId:interim.slotId,payload:buildEditorSegment(interim),programmeId}],
   runningOrder:[bout2.slotId,interim.slotId]});
  assert.equal(saved2.status,"APPLIED");
  const view2=await certify(2,2);
  assert.deepEqual(await read(`SELECT slot_id FROM ppw_programme_resolved_activities
   WHERE world_id=$1 AND programme_id=$2 AND show_id='show-w2' ORDER BY slot_id`,[programmeId]),
   [{slot_id:interim.slotId},{slot_id:bout2.slotId}]);
  assert.deepEqual(view2.entries.find(e=>e.slotId===interim.slotId)?.programmeChapters,[]);
  assert.deepEqual(view2.entries.find(e=>e.slotId===bout2.slotId)?.programmeChapters,[]);
  await assertPrivateBroadcast(view2);
  assert.deepEqual(await rewards(),baseline);
  assert.ok(!(await merchandise("show-w2")).includes(ally.personId));

  const revision=await open(3),bout3=makeBout("m3");
  const opening=chapter("before-reveal"),closing=chapter("after-reveal");
  let reveal=newEditorSegment("rev-3","CONFRONTATION");
  reveal=addSegmentPerson(addSegmentPerson(reveal,"actors",{personId:ally.personId,contractId:ally.contractId}),
   "targets",{personId:victim.personId,contractId:victim.contractId});
  reveal.scene={...reveal.scene!,purpose:"REVEAL_ATTACKER"};
  const interrupted={...reveal,slotId:"interrupted-reveal",outcome:"INTERRUPTED" as const};
  const saved3=await saveCardEditorAsActor(context,{worldId,promotionId,showId:"show-w3",
   requestId:"book-reveal",expectedRevision:Number(revision),
   matches:[{slotId:bout3.slotId,payload:buildBookedMatch(bout3)}],
   segments:[opening,interrupted,reveal,closing].map(segment=>({slotId:segment.slotId,payload:buildEditorSegment(segment),programmeId})),
   runningOrder:[opening.slotId,bout3.slotId,interrupted.slotId,reveal.slotId,closing.slotId]});
  assert.equal(saved3.status,"APPLIED");
  const view3=await certify(3,5);
  const attemptedReveal=view3.entries.find(e=>e.slotId===interrupted.slotId)!;
  assert.deepEqual(attemptedReveal.actorIds,[]);
  assert.deepEqual(attemptedReveal.programmeChapters,[]);
  assert.ok(!JSON.stringify(attemptedReveal).includes(ally.name));
  assert.deepEqual(view3.entries.find(e=>e.slotId===opening.slotId)?.programmeChapters,[]);
  assert.equal(view3.entries.find(e=>e.slotId===closing.slotId)?.programmeChapters?.[0]?.programmeId,programmeId);
  const revEntry=view3.entries.find(e=>e.slotId==="rev-3")!;
  assert.equal(revEntry.segmentContext?.certifiedReveal?.meaningful,true);
  assert.equal(revEntry.segmentContext?.certifiedReveal?.meaningfulReason,"ALLY_OR_STABLEMATE");
  assert.match(revEntry.headline,/Marcus Vance is revealed as the mystery attacker/);
  assert.match(revEntry.summary,/trusted ally/);
  assert.equal(revEntry.programmeChapters?.[0]?.programmeId,programmeId);
  assert.ok(Number((await rewards())[0]?.following)>0);
  assert.ok((await merchandise("show-w3")).includes(ally.personId));
  for(const showId of ["show-w1","show-w2"]){
   await assertPrivateBroadcast(await readCompletedShowView(db.pool,{worldId,promotionId,showId,playerId}));
  }
  // Exercise the AI news path, which normally draws its cast from the programme sides.
  await read("UPDATE ppw_programmes SET ai_authored=true WHERE world_id=$1 AND programme_id=$2",[programmeId]);
  await read("UPDATE ppw_booking_drafts SET booking_origin='AI' WHERE world_id=$1 AND draft_id='show-w2'");
  const aiNews=await withWorldTransaction(db.pool,tx=>readCertifiedProgrammeNews(tx,worldId,1,2));
  assert.ok(aiNews.some(story=>story.showId==="show-w2"),"AI desks still report the aired chapter");
  assert.ok(!JSON.stringify(aiNews).includes(ally.name));
  const [settledRow]=await withWorldTransaction(db.pool,tx=>tx.query<{revealed_show_id:string|null;reveal_bonus:number|null}>(
   "SELECT revealed_show_id,reveal_bonus FROM ppw_rivalry_mystery_attacks WHERE world_id=$1",[worldId]));
  assert.equal(settledRow?.revealed_show_id,"show-w3");
  assert.equal(settledRow?.reveal_bonus,8);
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_rivalry_mystery_attacks","ppw_programme_blueprint_rewards","ppw_programme_resolved_activities",
    "ppw_programme_match_activities","ppw_programme_talent_baselines","ppw_programme_side_refs",
    "ppw_programme_participants","ppw_programmes","ppw_show_economics","ppw_show_resolutions",
    "ppw_gimmick_presentations","ppw_crowd_following",
    "ppw_wrestler_relationship_changes","ppw_wrestler_relationships",
    "ppw_promotion_alignment_changes","ppw_promotion_wrestler_alignments",
    "ppw_individual_field_career_effects","ppw_completed_match_evidence","ppw_completed_match_report_facts",
    "ppw_completed_show_matches","ppw_completed_show_segments","ppw_gorilla_show_logs","ppw_completed_shows",
    "ppw_week_resource_clearances","ppw_ledger_events","ppw_command_receipts","ppw_card_slots","ppw_booking_drafts",
    "ppw_tag_team_members","ppw_tag_teams","ppw_contracts","ppw_people","ppw_venues",
    "ppw_promotion_controls","ppw_memberships","ppw_promotion_market_states","ppw_promotions","ppw_markets","ppw_worlds"])
    await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=$1",[playerId]);
  }).finally(()=>db.close());
 }
});

test("authority match-making reads the real owner profile name, links to a later match, and falls back to Management",{
 skip:!url?"No disposable PostgreSQL":false,
},async()=>{
 const db=postgresPool(url!,3);
 const worldId="w-auth-"+randomUUID().slice(0,8);
 const playerId="p-auth-"+randomUUID().slice(0,8);
 const promotionId="prom-auth";
 const people=[
  {personId:"auth-a",contractId:"c-auth-a",name:"Helena Brooks"},
  {personId:"auth-b",contractId:"c-auth-b",name:"Dante Cross"},
 ];
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Auth World",seed:31,rulesetVersion:"test"});
   await addPromotion(tx,worldId,{id:promotionId,name:"Auth Pro",tier:"LOCAL"});
   await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[playerId]);
   await tx.query("INSERT INTO ppw_player_profiles(player_id,display_name) VALUES($1,'Victoria Sterling')",[playerId]);
   await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[worldId,playerId]);
   await tx.query("INSERT INTO ppw_promotion_controls(world_id,promotion_id,player_id) VALUES($1,$2,$3)",[worldId,promotionId,playerId]);
   await tx.query("INSERT INTO ppw_venues(world_id,venue_id,name) VALUES($1,'hall','Civic Hall')",[worldId]);
   for(const p of people){
    await tx.query(`INSERT INTO ppw_people(world_id,person_id,name,booking_division,
     in_ring_quality,match_craft,presentation,stamina,safety,fatigue,wear,popularity,recognition,momentum,default_alignment)
     VALUES($1,$2,$3,'MEN',74,78,76,84,94,5,5,72,70,65,'FACE')`,[worldId,p.personId,p.name]);
    await tx.query(`INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,
     family,status,expires_week_index) VALUES($1,$2,$3,$4,'EXCLUSIVE','SIGNED',52)`,
     [worldId,p.contractId,p.personId,promotionId]);
   }
   await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,show_day,venue_id,show_name,event_importance)
    VALUES($1,'auth-w1',$2,1,1,'DRAFT',3,'hall','Ruling Night',65),
          ($1,'auth-w2',$2,1,2,'DRAFT',3,'hall','Management Night',65)`,[worldId,promotionId]);
  });
  const context={pool:db.pool,actor:{playerId}};
  let opening=newEditorSegment("auth-seg-1","PROMO");
  opening=addSegmentPerson(addSegmentPerson(opening,"actors",{personId:people[0]!.personId,contractId:people[0]!.contractId}),
   "targets",{personId:people[1]!.personId,contractId:people[1]!.contractId});
  opening.scene={...opening.scene!,location:"IN_RING",purpose:"AUTHORITY_MAKES_MATCH"};
  const main=assignPerformer(assignPerformer(newEditorMatch("main-1","SINGLES"),0,0,
   {personId:people[0]!.personId,contractId:people[0]!.contractId}),1,0,
   {personId:people[1]!.personId,contractId:people[1]!.contractId});
  const saved1=await saveCardEditorAsActor(context,{worldId,promotionId,showId:"auth-w1",
   requestId:"book-auth-1",expectedRevision:0,
   matches:[{slotId:main.slotId,payload:buildBookedMatch(main)}],
   segments:[{slotId:opening.slotId,payload:buildEditorSegment(opening)}],
   runningOrder:[opening.slotId,main.slotId]});
  assert.equal(saved1.status,"APPLIED");
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_booking_drafts SET status='SUBMITTED' WHERE world_id=$1 AND draft_id='auth-w1'",[worldId]);
   await tx.query("UPDATE ppw_worlds SET phase='RESOLVING',injury_rate_multiplier=0 WHERE world_id=$1",[worldId]);
   await tx.query(`INSERT INTO ppw_week_resource_clearances(world_id,year,week,eligible_promotions,inspected_slots,command_request_id)
    VALUES($1,1,1,1,2,'auth-w1')`,[worldId]);
  });
  assert.equal(await resolveCanonicalShow(db.pool,{worldId,promotionId,showId:"auth-w1",year:1,week:1,resolutionId:"auth-w1"}),"RECORDED");
  const view1=await readCompletedShowView(db.pool,{worldId,promotionId,showId:"auth-w1",playerId});
  const seg1=view1.entries.find(e=>e.slotId==="auth-seg-1")!;
  assert.equal(seg1.segmentContext?.authorityName,"Victoria Sterling");
  assert.match(seg1.headline,/Victoria Sterling makes .*official/);
  assert.equal(seg1.segmentContext?.stakes?.authorityRuled,true);
  assert.equal(seg1.segmentContext?.stakes?.authorityName,"Victoria Sterling");
  assert.equal(seg1.segmentContext?.stakes?.matchName,"Helena Brooks vs Dante Cross");
  const broadcast1=buildVerifiedRingsideFallback(view1);
  assert.ok(JSON.stringify(broadcast1).includes("Victoria Sterling"));

  // Remove the player profile so Week 2 falls back to "Management" with no invented commissioner.
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("DELETE FROM ppw_player_profiles WHERE player_id=$1",[playerId]);
   await tx.query("UPDATE ppw_worlds SET phase='OPEN',year=1,week=2,revision=revision+1 WHERE world_id=$1",[worldId]);
  });
  const [{revision}]=await withWorldTransaction(db.pool,tx=>tx.query<{revision:number}>(
   "SELECT revision FROM ppw_worlds WHERE world_id=$1",[worldId]));
  let opening2=newEditorSegment("auth-seg-2","CONFRONTATION");
  opening2=addSegmentPerson(addSegmentPerson(opening2,"actors",{personId:people[0]!.personId,contractId:people[0]!.contractId}),
   "targets",{personId:people[1]!.personId,contractId:people[1]!.contractId});
  opening2.scene={...opening2.scene!,location:"OFFICE",purpose:"AUTHORITY_MAKES_MATCH"};
  const main2=assignPerformer(assignPerformer(newEditorMatch("main-2","SINGLES"),0,0,
   {personId:people[0]!.personId,contractId:people[0]!.contractId}),1,0,
   {personId:people[1]!.personId,contractId:people[1]!.contractId});
  const saved2=await saveCardEditorAsActor(context,{worldId,promotionId,showId:"auth-w2",
   requestId:"book-auth-2",expectedRevision:Number(revision),
   matches:[{slotId:main2.slotId,payload:buildBookedMatch(main2)}],
   segments:[{slotId:opening2.slotId,payload:buildEditorSegment(opening2)}],
   runningOrder:[opening2.slotId,main2.slotId]});
  assert.equal(saved2.status,"APPLIED");
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_booking_drafts SET status='SUBMITTED' WHERE world_id=$1 AND draft_id='auth-w2'",[worldId]);
   await tx.query("UPDATE ppw_worlds SET phase='RESOLVING',injury_rate_multiplier=0 WHERE world_id=$1",[worldId]);
   await tx.query(`INSERT INTO ppw_week_resource_clearances(world_id,year,week,eligible_promotions,inspected_slots,command_request_id)
    VALUES($1,1,2,1,2,'auth-w2')`,[worldId]);
  });
  assert.equal(await resolveCanonicalShow(db.pool,{worldId,promotionId,showId:"auth-w2",year:1,week:2,resolutionId:"auth-w2"}),"RECORDED");
  const view2=await readCompletedShowView(db.pool,{worldId,promotionId,showId:"auth-w2",playerId});
  const seg2=view2.entries.find(e=>e.slotId==="auth-seg-2")!;
  assert.equal(seg2.segmentContext?.authorityName,"Management");
  assert.match(seg2.headline,/Management makes .*official/);
  assert.equal(seg2.segmentContext?.stakes?.authorityRuled,true);
  assert.equal(seg2.segmentContext?.stakes?.authorityName,"Management");
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_gimmick_presentations","ppw_crowd_following",
    "ppw_wrestler_relationship_changes","ppw_wrestler_relationships",
    "ppw_promotion_alignment_changes","ppw_promotion_wrestler_alignments",
    "ppw_completed_match_evidence","ppw_completed_match_report_facts",
    "ppw_completed_show_matches","ppw_completed_show_segments","ppw_gorilla_show_logs","ppw_completed_shows",
    "ppw_week_resource_clearances","ppw_ledger_events","ppw_command_receipts","ppw_card_slots","ppw_booking_drafts",
    "ppw_contracts","ppw_people","ppw_venues","ppw_promotion_controls","ppw_memberships","ppw_promotions","ppw_worlds"])
    await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_player_profiles WHERE player_id=$1",[playerId]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=$1",[playerId]);
  }).finally(()=>db.close());
 }
});

test("number one contender matches reject the reigning champion, create a certified commitment, and fulfil on the title match",{
 skip:!url?"No disposable PostgreSQL":false,
},async()=>{
 const db=postgresPool(url!,3);
 const worldId="w-cont-"+randomUUID().slice(0,8);
 const playerId="p-cont-"+randomUUID().slice(0,8);
 const promotionId="prom-cont";
 const champ={personId:"cont-champ",contractId:"c-cont-champ",name:"Marcus King"};
 const c1={personId:"cont-a",contractId:"c-cont-a",name:"Alex Mercer"};
 const c2={personId:"cont-b",contractId:"c-cont-b",name:"Devon Reid"};
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Contender World",seed:31,rulesetVersion:"test"});
   await addPromotion(tx,worldId,{id:promotionId,name:"Contender Pro",tier:"LOCAL"});
   await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[playerId]);
   await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[worldId,playerId]);
   await tx.query("INSERT INTO ppw_promotion_controls(world_id,promotion_id,player_id) VALUES($1,$2,$3)",[worldId,promotionId,playerId]);
   await tx.query("INSERT INTO ppw_venues(world_id,venue_id,name) VALUES($1,'hall','Contender Hall')",[worldId]);
   for(const p of [champ,c1,c2]){
    await tx.query(`INSERT INTO ppw_people(world_id,person_id,name,booking_division,
     in_ring_quality,match_craft,presentation,stamina,safety,fatigue,wear,popularity,recognition,momentum,default_alignment)
     VALUES($1,$2,$3,'MEN',76,78,76,84,94,5,5,72,70,65,'FACE')`,[worldId,p.personId,p.name]);
    await tx.query(`INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,
     family,status,expires_week_index) VALUES($1,$2,$3,$4,'EXCLUSIVE','SIGNED',52)`,
     [worldId,p.contractId,p.personId,promotionId]);
   }
   await tx.query(`INSERT INTO ppw_championships(world_id,promotion_id,championship_id,name,division,booking_division,prestige,status)
    VALUES($1,$2,'world-title','World Heavyweight Championship','SINGLES','MEN',85,'ACTIVE')`,[worldId,promotionId]);
   await tx.query(`INSERT INTO ppw_championship_reigns(world_id,promotion_id,championship_id,reign_id,holder_type,person_id,status,start_week_index)
    VALUES($1,$2,'world-title','reign-1','PERSON',$3,'ACTIVE',0)`,[worldId,promotionId,champ.personId]);
   await tx.query(`UPDATE ppw_championships SET current_reign_id='reign-1' WHERE world_id=$1 AND promotion_id=$2 AND championship_id='world-title'`,
    [worldId,promotionId]);
   await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,show_day,venue_id,show_name,event_importance)
    VALUES($1,'cont-w1',$2,1,1,'DRAFT',3,'hall','Contender Night',65),
          ($1,'cont-w2',$2,1,2,'DRAFT',3,'hall','Title Night',70)`,[worldId,promotionId]);
  });
  const context={pool:db.pool,actor:{playerId}};
  // Champion cannot enter a No. 1 contender match for their own championship.
  const illegalBout={...assignPerformer(assignPerformer(newEditorMatch("bad-1","SINGLES"),0,0,champ),1,0,c1),
   contenderStakes:{championshipId:"world-title",weeks:4 as const}};
  await assert.rejects(()=>saveCardEditorAsActor(context,{worldId,promotionId,showId:"cont-w1",
   requestId:"bad-cont",expectedRevision:0,
   matches:[{slotId:illegalBout.slotId,payload:buildBookedMatch(illegalBout)}],
   segments:[],runningOrder:[illegalBout.slotId]}),/reigning champion cannot compete/i);

  // Valid contender match between two non-champions saves and resolves cleanly.
  const eliminator={...assignPerformer(assignPerformer(newEditorMatch("elim-1","SINGLES"),0,0,c1),1,0,c2),
   contenderStakes:{championshipId:"world-title",weeks:4 as const}};
  const saved1=await saveCardEditorAsActor(context,{worldId,promotionId,showId:"cont-w1",
   requestId:"book-cont-1",expectedRevision:0,
   matches:[{slotId:eliminator.slotId,payload:buildBookedMatch(eliminator)}],
   segments:[],runningOrder:[eliminator.slotId]});
  assert.equal(saved1.status,"APPLIED");
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_booking_drafts SET status='SUBMITTED' WHERE world_id=$1 AND draft_id='cont-w1'",[worldId]);
   await tx.query("UPDATE ppw_worlds SET phase='RESOLVING',injury_rate_multiplier=0 WHERE world_id=$1",[worldId]);
   await tx.query(`INSERT INTO ppw_week_resource_clearances(world_id,year,week,eligible_promotions,inspected_slots,command_request_id)
    VALUES($1,1,1,1,1,'cont-w1')`,[worldId]);
  });
  assert.equal(await resolveCanonicalShow(db.pool,{worldId,promotionId,showId:"cont-w1",year:1,week:1,resolutionId:"cont-w1"}),"RECORDED");
  await withWorldTransaction(db.pool,tx=>settleBackstagePromises(tx,worldId,0));
  const [opened]=await withWorldTransaction(db.pool,tx=>tx.query<{kind:string;person_id:string;status:string;made:number;due:number}>(
   "SELECT kind,person_id,status,made,due FROM ppw_story_commitments WHERE world_id=$1",[worldId]));
  assert.deepEqual(opened,{kind:"NUMBER_ONE_CONTENDER",person_id:c1.personId,status:"PROMISED",made:0,due:4});
  const view1=await readCompletedShowView(db.pool,{worldId,promotionId,showId:"cont-w1",playerId});
  const elimEntry=view1.entries.find(e=>e.slotId==="elim-1")!;
  assert.deepEqual(elimEntry.matchContext?.contenderStakes,{championshipName:"World Heavyweight Championship",weeks:4,earned:true});
  assert.match(elimEntry.summary,/earned a shot at the World Heavyweight Championship/);
  const broadcast1=buildVerifiedRingsideFallback(view1);
  assert.ok(JSON.stringify(broadcast1).includes("World Heavyweight Championship"));

  // Advance to Week 2: a duplicate contender bout is blocked while the commitment is open.
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_worlds SET phase='OPEN',year=1,week=2,revision=revision+1 WHERE world_id=$1",[worldId]);
  });
  const [{revision}]=await withWorldTransaction(db.pool,tx=>tx.query<{revision:number}>(
   "SELECT revision FROM ppw_worlds WHERE world_id=$1",[worldId]));
  const dupElim={...assignPerformer(assignPerformer(newEditorMatch("dup-2","SINGLES"),0,0,c1),1,0,c2),
   contenderStakes:{championshipId:"world-title",weeks:4 as const}};
  await assert.rejects(()=>saveCardEditorAsActor(context,{worldId,promotionId,showId:"cont-w2",
   requestId:"dup-cont",expectedRevision:Number(revision),
   matches:[{slotId:dupElim.slotId,payload:buildBookedMatch(dupElim)}],
   segments:[],runningOrder:[dupElim.slotId]}),/existing championship commitment/i);

  // Fulfil the commitment with the promised championship match on Week 2.
  const titleBout={...assignPerformer(assignPerformer(newEditorMatch("title-2","SINGLES"),0,0,champ),1,0,c1),
   championshipId:"world-title"};
  const saved2=await saveCardEditorAsActor(context,{worldId,promotionId,showId:"cont-w2",
   requestId:"book-title-2",expectedRevision:Number(revision),
   matches:[{slotId:titleBout.slotId,payload:buildBookedMatch(titleBout)}],
   segments:[],runningOrder:[titleBout.slotId]});
  assert.equal(saved2.status,"APPLIED");
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_booking_drafts SET status='SUBMITTED' WHERE world_id=$1 AND draft_id='cont-w2'",[worldId]);
   await tx.query("UPDATE ppw_worlds SET phase='RESOLVING',injury_rate_multiplier=0 WHERE world_id=$1",[worldId]);
   await tx.query(`INSERT INTO ppw_week_resource_clearances(world_id,year,week,eligible_promotions,inspected_slots,command_request_id)
    VALUES($1,1,2,1,1,'cont-w2')`,[worldId]);
  });
  assert.equal(await resolveCanonicalShow(db.pool,{worldId,promotionId,showId:"cont-w2",year:1,week:2,resolutionId:"cont-w2"}),"RECORDED");
  await withWorldTransaction(db.pool,tx=>settleBackstagePromises(tx,worldId,1));
  const [settled]=await withWorldTransaction(db.pool,tx=>tx.query<{status:string;reason:string|null;trust_delta:number}>(
   "SELECT status,reason,trust_delta FROM ppw_story_commitments WHERE world_id=$1",[worldId]));
  assert.deepEqual(settled,{status:"FULFILLED",reason:"CERTIFIED_TITLE_SHOT",trust_delta:2});
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_story_commitments","ppw_backstage_promotion_trust","ppw_championship_contests",
    "ppw_gimmick_presentations","ppw_crowd_following",
    "ppw_wrestler_relationship_changes","ppw_wrestler_relationships",
    "ppw_promotion_alignment_changes","ppw_promotion_wrestler_alignments",
    "ppw_completed_match_evidence","ppw_completed_match_report_facts",
    "ppw_completed_show_matches","ppw_completed_show_segments","ppw_gorilla_show_logs","ppw_completed_shows",
    "ppw_week_resource_clearances","ppw_ledger_events","ppw_command_receipts","ppw_card_slots","ppw_booking_drafts",
    "ppw_championship_reigns","ppw_championships","ppw_contracts","ppw_people","ppw_venues",
    "ppw_promotion_controls","ppw_memberships","ppw_promotions","ppw_worlds"])
    await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=$1",[playerId]);
  }).finally(()=>db.close());
 }
});

test("higher-stakes stipulations enforce safety/multiplayer guards and settle exile, early return, retirement, unmasking, and hair loss",{
 skip:!url?"No disposable PostgreSQL":false,
},async()=>{
 const db=postgresPool(url!,3);
 const worldId="w-stk-"+randomUUID().slice(0,8);
 const playerId="p-stk-"+randomUUID().slice(0,8);
 const rivalPlayerId="p-stk2-"+randomUUID().slice(0,8);
 const promotionId="prom-stk";
 const rivalPromotionId="prom-stk-rival";
 const winner={personId:"stk-win",contractId:"c-stk-win",name:"Victor Creed"};
 const exiled={personId:"stk-exile",contractId:"c-stk-exile",name:"Jude Mercer"};
 const veteran={personId:"stk-vet",contractId:"c-stk-vet",name:"Arthur Hale"};
 const rookie={personId:"stk-rookie",contractId:"c-stk-rookie",name:"Toby Lane"};
 const maskedA={personId:"stk-mask-a",contractId:"c-stk-mask-a",name:"El Cometa"};
 const maskedB={personId:"stk-mask-b",contractId:"c-stk-mask-b",name:"Sombra Azul"};
 const sharedOtherHuman={personId:"stk-rival",contractId:"c-stk-rival",name:"Damien Cross"};
 const nonExcl={personId:"stk-nonexcl",contractId:"c-stk-nonexcl",name:"Owen Shaw"};
 const champ={personId:"stk-champ",contractId:"c-stk-champ",name:"Baron Cole"};
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Stakes World",seed:41,rulesetVersion:"test"});
   await addPromotion(tx,worldId,{id:promotionId,name:"Stakes Pro",tier:"LOCAL"});
   await addPromotion(tx,worldId,{id:rivalPromotionId,name:"Rival Pro",tier:"LOCAL"});
   await tx.query("INSERT INTO ppw_players(player_id) VALUES($1),($2)",[playerId,rivalPlayerId]);
   await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE'),($1,$3,'ACTIVE')",[worldId,playerId,rivalPlayerId]);
   await tx.query("INSERT INTO ppw_promotion_controls(world_id,promotion_id,player_id) VALUES($1,$2,$3),($1,$4,$5)",
    [worldId,promotionId,playerId,rivalPromotionId,rivalPlayerId]);
   await tx.query("INSERT INTO ppw_venues(world_id,venue_id,name) VALUES($1,'hall','Stakes Arena')",[worldId]);
   const rosterSpecs=[
    {p:winner,stage:"PRIME",age:30,exp:8,gimmick:"TECHNICIAN",family:"EXCLUSIVE"},
    {p:exiled,stage:"PRIME",age:29,exp:7,gimmick:"BRAWLER",family:"EXCLUSIVE"},
    {p:veteran,stage:"VETERAN",age:41,exp:18,gimmick:"VETERAN_GRINDER",family:"EXCLUSIVE"},
    {p:rookie,stage:"PROSPECT",age:22,exp:2,gimmick:"UNDERDOG",family:"EXCLUSIVE"},
    {p:maskedA,stage:"PRIME",age:28,exp:6,gimmick:"LUCHADOR",family:"EXCLUSIVE"},
    {p:maskedB,stage:"PRIME",age:27,exp:6,gimmick:"MONSTER_LUCHADOR",family:"EXCLUSIVE"},
    {p:sharedOtherHuman,stage:"VETERAN",age:40,exp:17,gimmick:"LUCHADOR",family:"EXCLUSIVE"},
    {p:nonExcl,stage:"VETERAN",age:39,exp:16,gimmick:"BRAWLER",family:"LIMITED_NON_EXCLUSIVE"},
    {p:champ,stage:"VETERAN",age:40,exp:16,gimmick:"BRAWLER",family:"EXCLUSIVE"},
   ];
   for(const s of rosterSpecs){
    await tx.query(`INSERT INTO ppw_people(world_id,person_id,name,booking_division,
     career_stage,biological_age,career_experience,portable_gimmick_id,
     in_ring_quality,match_craft,presentation,stamina,safety,fatigue,wear,popularity,recognition,momentum,default_alignment)
     VALUES($1,$2,$3,'MEN',$4,$5,$6,$7,76,78,76,84,94,5,5,74,72,66,'FACE')`,
     [worldId,s.p.personId,s.p.name,s.stage,s.age,s.exp,s.gimmick]);
    await tx.query(`INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,
     family,status,expires_week_index,remaining_dates) VALUES($1,$2,$3,$4,$5,'SIGNED',52,$6)`,
     [worldId,s.p.contractId,s.p.personId,promotionId,s.family,s.family==="EXCLUSIVE"?null:10]);
   }
   await tx.query(`INSERT INTO ppw_portable_personas(world_id,person_id,persona,provenance,introduced_week_index)
    VALUES($1,$2,$3,'LEGACY_MIGRATED',0)`,
    [worldId,maskedB.personId,JSON.stringify(originalPersonaBaseline(maskedB.name,"MONSTER_LUCHADOR"))]);
   // Second human promotion also holds a signed contract on sharedOtherHuman to verify multiplayer protection.
   await tx.query(`INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,
    family,status,expires_week_index,remaining_dates) VALUES($1,'c-rival-other',$2,$3,'LIMITED_NON_EXCLUSIVE','SIGNED',52,10)`,
    [worldId,sharedOtherHuman.personId,rivalPromotionId]);
   await tx.query(`INSERT INTO ppw_championships(world_id,promotion_id,championship_id,name,division,booking_division,prestige,status)
    VALUES($1,$2,'stakes-belt','Stakes Championship','SINGLES','MEN',80,'ACTIVE')`,[worldId,promotionId]);
   await tx.query(`INSERT INTO ppw_championship_reigns(world_id,promotion_id,championship_id,reign_id,holder_type,person_id,status,start_week_index)
    VALUES($1,$2,'stakes-belt','reign-stk','PERSON',$3,'ACTIVE',0)`,[worldId,promotionId,champ.personId]);
   await tx.query(`UPDATE ppw_championships SET current_reign_id='reign-stk' WHERE world_id=$1 AND promotion_id=$2 AND championship_id='stakes-belt'`,
    [worldId,promotionId]);
   await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,show_day,venue_id,show_name,event_importance)
    VALUES($1,'stk-w1',$2,1,1,'DRAFT',3,'hall','Stakes Night',75),
          ($1,'stk-w2',$2,1,2,'DRAFT',3,'hall','Aftermath Night',70),
          ($1,'stk-w3',$2,1,3,'DRAFT',3,'hall','Return Night',70)`,[worldId,promotionId]);
  });
  const context={pool:db.pool,actor:{playerId}};
  const makeSingles=(slotId:string,a:{personId:string;contractId:string},b:{personId:string;contractId:string},
   matchStakes:NonNullable<ReturnType<typeof buildBookedMatch>["matchStakes"]>)=>
   buildBookedMatch({...assignPerformer(assignPerformer(newEditorMatch(slotId,"SINGLES"),0,0,a),1,0,b),matchStakes});

  // Safety & multiplayer rejections.
  await assert.rejects(()=>saveCardEditorAsActor(context,{worldId,promotionId,showId:"stk-w1",requestId:"rej-nonexcl",expectedRevision:0,
   matches:[{slotId:"bad-1",payload:makeSingles("bad-1",winner,nonExcl,{kind:"LOSER_LEAVES_TOWN"})}],segments:[],runningOrder:["bad-1"]}),/exclusive contract/i);
  await assert.rejects(()=>saveCardEditorAsActor(context,{worldId,promotionId,showId:"stk-w1",requestId:"rej-champ",expectedRevision:0,
   matches:[{slotId:"bad-2",payload:makeSingles("bad-2",winner,champ,{kind:"LOSER_LEAVES_TOWN"})}],segments:[],runningOrder:["bad-2"]}),/Defend or vacate it/i);
  await assert.rejects(()=>saveCardEditorAsActor(context,{worldId,promotionId,showId:"stk-w1",requestId:"rej-rookie",expectedRevision:0,
   matches:[{slotId:"bad-3",payload:makeSingles("bad-3",winner,rookie,{kind:"CAREER_ON_THE_LINE",atRiskSide:"B",confirmed:true})}],segments:[],runningOrder:["bad-3"]}),/veteran wrestlers/i);
  await assert.rejects(()=>saveCardEditorAsActor(context,{worldId,promotionId,showId:"stk-w1",requestId:"rej-human",expectedRevision:0,
   matches:[{slotId:"bad-4",payload:makeSingles("bad-4",winner,sharedOtherHuman,{kind:"CAREER_ON_THE_LINE",atRiskSide:"B",confirmed:true})}],segments:[],runningOrder:["bad-4"]}),/another player's promotion/i);
  await assert.rejects(()=>saveCardEditorAsActor(context,{worldId,promotionId,showId:"stk-w1",requestId:"rej-unmasked",expectedRevision:0,
   matches:[{slotId:"bad-5",payload:makeSingles("bad-5",maskedA,winner,{kind:"MASK_VS_MASK"})}],segments:[],runningOrder:["bad-5"]}),/currently masked/i);

  // Week 1: book all four stipulations cleanly on one card and resolve.
  const mExile=makeSingles("m-exile",winner,exiled,{kind:"LOSER_LEAVES_TOWN"});
  const mCareer=makeSingles("m-career",rookie,veteran,{kind:"CAREER_ON_THE_LINE",atRiskSide:"B",confirmed:true});
  const mMask=makeSingles("m-mask",maskedA,maskedB,{kind:"MASK_VS_MASK"});
  const mHair=makeSingles("m-hair",champ,nonExcl,{kind:"HAIR_VS_HAIR"});
  const saved1=await saveCardEditorAsActor(context,{worldId,promotionId,showId:"stk-w1",requestId:"book-stk-1",expectedRevision:0,
   matches:[{slotId:"m-exile",payload:mExile},{slotId:"m-career",payload:mCareer},{slotId:"m-mask",payload:mMask},{slotId:"m-hair",payload:mHair}],
   segments:[],runningOrder:["m-exile","m-career","m-mask","m-hair"]});
  assert.equal(saved1.status,"APPLIED");
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_booking_drafts SET status='SUBMITTED' WHERE world_id=$1 AND draft_id='stk-w1'",[worldId]);
   await tx.query("UPDATE ppw_worlds SET phase='RESOLVING',injury_rate_multiplier=0 WHERE world_id=$1",[worldId]);
   await tx.query(`INSERT INTO ppw_week_resource_clearances(world_id,year,week,eligible_promotions,inspected_slots,command_request_id)
    VALUES($1,1,1,1,4,'stk-w1')`,[worldId]);
  });
  assert.equal(await resolveCanonicalShow(db.pool,{worldId,promotionId,showId:"stk-w1",year:1,week:1,resolutionId:"stk-w1"}),"RECORDED");

  // Verify DB state after Week 1 resolution.
  const [exileRow]=await withWorldTransaction(db.pool,tx=>tx.query<{person_id:string;until_week_index:number;returned_show_id:string|null}>(
   "SELECT person_id,until_week_index,returned_show_id FROM ppw_rivalry_exiles WHERE world_id=$1",[worldId]));
  assert.deepEqual(exileRow,{person_id:exiled.personId,until_week_index:12,returned_show_id:null});
  const [vetStatus]=await withWorldTransaction(db.pool,tx=>tx.query<{status:string}>(
   "SELECT status FROM ppw_people WHERE world_id=$1 AND person_id=$2",[worldId,veteran.personId]));
  assert.equal(vetStatus?.status,"RETIRED");
  const [unmaskedPerson]=await withWorldTransaction(db.pool,tx=>tx.query<{portable_gimmick_id:string}>(
   "SELECT portable_gimmick_id FROM ppw_people WHERE world_id=$1 AND person_id=$2",[worldId,maskedB.personId]));
  assert.equal(unmaskedPerson?.portable_gimmick_id,"MONSTER_LUCHADOR");
  const [unmaskedPersona]=await withWorldTransaction(db.pool,tx=>tx.query<{gimmick_id:string}>(
   "SELECT persona->>'gimmickId' AS gimmick_id FROM ppw_portable_personas WHERE world_id=$1 AND person_id=$2",
   [worldId,maskedB.personId]));
  assert.equal(unmaskedPersona?.gimmick_id,"MONSTER_LUCHADOR");
  const outcomes=await withWorldTransaction(db.pool,tx=>tx.query<{person_id:string;kind:string}>(
   "SELECT person_id,kind FROM ppw_wrestler_stake_outcomes WHERE world_id=$1 ORDER BY kind",[worldId]));
  assert.deepEqual(outcomes,[
   {person_id:veteran.personId,kind:"CAREER_RETIRED"},
   {person_id:nonExcl.personId,kind:"SHAVED_HEAD"},
   {person_id:maskedB.personId,kind:"UNMASKED"},
  ]);
  const view1=await readCompletedShowView(db.pool,{worldId,promotionId,showId:"stk-w1",playerId});
  for(const slotId of ["m-exile","m-career","m-mask","m-hair"]){
   const entry=view1.entries.find(e=>e.slotId===slotId)!;
   assert.equal(entry.matchContext?.matchStakes?.triggered,true);
  }
  const broadcast1=buildVerifiedRingsideFallback(view1);
  assert.ok(JSON.stringify(broadcast1).includes("Jude Mercer"));
  assert.ok(JSON.stringify(broadcast1).includes("Arthur Hale"));
  assert.ok(JSON.stringify(broadcast1).includes("Sombra Azul"));

  // Week 2: exiled wrestler is blocked from normal matches and ordinary angles,
  // unmasked wrestler cannot enter Mask vs Mask again, and SURPRISE_RETURN ends exile early.
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_worlds SET phase='OPEN',year=1,week=2,revision=revision+1 WHERE world_id=$1",[worldId]);
  });
  const [{revision:rev2}]=await withWorldTransaction(db.pool,tx=>tx.query<{revision:number}>(
   "SELECT revision FROM ppw_worlds WHERE world_id=$1",[worldId]));
  const exiledMatch=assignPerformer(assignPerformer(newEditorMatch("ex-bad","SINGLES"),0,0,winner),1,0,exiled);
  await assert.rejects(()=>saveCardEditorAsActor(context,{worldId,promotionId,showId:"stk-w2",requestId:"rej-exile-m",expectedRevision:Number(rev2),
   matches:[{slotId:"ex-bad",payload:buildBookedMatch(exiledMatch)}],segments:[],runningOrder:["ex-bad"]}),/Loser Leaves Town|exiled/i);
  await assert.rejects(()=>saveCardEditorAsActor(context,{worldId,promotionId,showId:"stk-w2",requestId:"rej-remask",expectedRevision:Number(rev2),
   matches:[{slotId:"remask-bad",payload:makeSingles("remask-bad",maskedA,maskedB,{kind:"MASK_VS_MASK"})}],segments:[],runningOrder:["remask-bad"]}),/currently masked/i);

  const w2Match=assignPerformer(assignPerformer(newEditorMatch("w2-m","SINGLES"),0,0,winner),1,0,rookie);
  let earlyReturn=newEditorSegment("w2-ret","INTERRUPTION");
  earlyReturn=addSegmentPerson(addSegmentPerson(earlyReturn,"actors",exiled),"targets",winner);
  earlyReturn.scene={...earlyReturn.scene!,purpose:"SURPRISE_RETURN"};
  const saved2=await saveCardEditorAsActor(context,{worldId,promotionId,showId:"stk-w2",requestId:"book-stk-2",expectedRevision:Number(rev2),
   matches:[{slotId:"w2-m",payload:buildBookedMatch(w2Match)}],
   segments:[{slotId:"w2-ret",payload:buildEditorSegment(earlyReturn)}],
   runningOrder:["w2-m","w2-ret"]});
  assert.equal(saved2.status,"APPLIED");
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_booking_drafts SET status='SUBMITTED' WHERE world_id=$1 AND draft_id='stk-w2'",[worldId]);
   await tx.query("UPDATE ppw_worlds SET phase='RESOLVING',injury_rate_multiplier=0 WHERE world_id=$1",[worldId]);
   await tx.query(`INSERT INTO ppw_week_resource_clearances(world_id,year,week,eligible_promotions,inspected_slots,command_request_id)
    VALUES($1,1,2,1,2,'stk-w2')`,[worldId]);
  });
  assert.equal(await resolveCanonicalShow(db.pool,{worldId,promotionId,showId:"stk-w2",year:1,week:2,resolutionId:"stk-w2"}),"RECORDED");
  const [closedExile]=await withWorldTransaction(db.pool,tx=>tx.query<{returned_show_id:string|null;early_return:boolean}>(
   "SELECT returned_show_id,early_return FROM ppw_rivalry_exiles WHERE world_id=$1",[worldId]));
  assert.deepEqual(closedExile,{returned_show_id:"stk-w2",early_return:true});
  const returnedView=await readCompletedShowView(db.pool,{worldId,promotionId,showId:"stk-w2",playerId});
  const returnedScene=returnedView.entries.find(e=>e.slotId==="w2-ret");
  assert.equal(returnedScene?.segmentContext?.certifiedReturn?.basis,"EXILE");
  assert.match(returnedScene?.summary??"",/Jude Mercer returns early from exile/);

  // Week 3: after the return angle settled, the wrestler can be booked in a match again.
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_worlds SET phase='OPEN',year=1,week=3,revision=revision+1 WHERE world_id=$1",[worldId]);
  });
  const [{revision:rev3}]=await withWorldTransaction(db.pool,tx=>tx.query<{revision:number}>(
   "SELECT revision FROM ppw_worlds WHERE world_id=$1",[worldId]));
  const w3Match=assignPerformer(assignPerformer(newEditorMatch("w3-m","SINGLES"),0,0,winner),1,0,exiled);
  const saved3=await saveCardEditorAsActor(context,{worldId,promotionId,showId:"stk-w3",requestId:"book-stk-3",expectedRevision:Number(rev3),
   matches:[{slotId:"w3-m",payload:buildBookedMatch(w3Match)}],segments:[],runningOrder:["w3-m"]});
  assert.equal(saved3.status,"APPLIED");
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_rivalry_exiles","ppw_wrestler_stake_outcomes","ppw_staff_alumni",
    "ppw_portable_personas","ppw_gimmick_presentations","ppw_crowd_following",
    "ppw_wrestler_relationship_changes","ppw_wrestler_relationships",
    "ppw_promotion_alignment_changes","ppw_promotion_wrestler_alignments",
    "ppw_completed_match_evidence","ppw_completed_match_report_facts",
    "ppw_completed_show_matches","ppw_completed_show_segments","ppw_gorilla_show_logs","ppw_completed_shows",
    "ppw_week_resource_clearances","ppw_ledger_events","ppw_command_receipts","ppw_card_slots","ppw_booking_drafts",
    "ppw_championship_reigns","ppw_championships","ppw_contracts","ppw_portable_personas","ppw_people","ppw_venues",
    "ppw_promotion_controls","ppw_memberships","ppw_promotions","ppw_worlds"])
    await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_players WHERE player_id IN ($1,$2)",[playerId,rivalPlayerId]);
  }).finally(()=>db.close());
 }
});


