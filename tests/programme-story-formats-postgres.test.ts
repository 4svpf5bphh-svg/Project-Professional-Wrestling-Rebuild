import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction,type TransactionPool} from "../src/db/transaction.js";
import {MeasuredQuerySession} from "../src/db/query-meter.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {startProgramme,readProgrammeWorkspace,saveProgrammeCreativeIntent}
 from "../src/db/programme-workspace.js";
import {saveCardEditorAsActor,showCardEditorAsActor}
 from "../src/api/world-service.js";
import {STORY_BLUEPRINTS} from "../src/domain/story-blueprints.js";
import {angleCastStageReadiness,angleCastingReadiness} from "../src/ui/card-booking-readiness.js";
import {buildEditorSegment,restoreEditorSegment} from "../src/ui/card-segment-model.js";
import {buildBookedMatch,restoreEditorMatch} from "../src/ui/card-editor-model.js";
import {startBlueprintBeatBooking} from "../src/ui/story-blueprint-starter.js";

const url=process.env.PPW_NEON_TEST_URL;
test("one owner can create and reopen solo, relationship and five-person faction stories without fabricating an opponent",
 {skip:!url?"No disposable PostgreSQL":false},async()=>{
 const db=postgresPool(url!,4),suffix=randomUUID();
 const worldId="story-formats-"+suffix,promotionId="creative-"+suffix,
  playerId="manager-"+suffix,visitorId="visitor-"+suffix;
 const ids=Array.from({length:5},(_,i)=>"actor-"+i+"-"+suffix);
 const scope={worldId,promotionId,playerId};
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Real Story Cast",seed:431,rulesetVersion:"test"});
   await addPromotion(tx,worldId,{id:promotionId,name:"CWA",tier:"LOCAL"});
   for(const user of [playerId,visitorId])
    await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[user]);
   await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) "+
    "VALUES($1,$2,'ACTIVE')",[worldId,playerId]);
   await tx.query("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id) "+
    "VALUES($1,$2,$3)",[worldId,playerId,promotionId]);
   for(const [i,id] of ids.entries()){
    await tx.query("INSERT INTO ppw_people(world_id,person_id,name,booking_division) "+
     "VALUES($1,$2,$3,'MEN')",[worldId,id,"Character "+(i+1)]);
    await tx.query("INSERT INTO ppw_contracts("+
     "world_id,contract_id,person_id,promotion_id,family,status,remaining_dates,expires_week_index)"+
     " VALUES($1,$2,$3,$4,'EXCLUSIVE','SIGNED',NULL,52)",
     [worldId,"contract-"+i+"-"+suffix,id,promotionId]);
   }
  });
  const person=(id:string)=>({kind:"PERSON" as const,refId:id});
  const solo=await startProgramme(db.pool,{...scope,requestId:"solo",
   expectedRevision:0,programmeFormat:"SOLO",
   sideA:[person(ids[0]!)],sideB:[]});
  assert.equal(solo.status,"APPLIED");
  if(solo.status!=="APPLIED")return;
  assert.equal(solo.result.participants,1);
  assert.equal((await startProgramme(db.pool,{...scope,requestId:"solo",
   expectedRevision:0,programmeFormat:"SOLO",
   sideA:[person(ids[0]!)],sideB:[]})).status,"REPLAYED");
  const relationship=await startProgramme(db.pool,{...scope,requestId:"mentor",
   expectedRevision:1,programmeFormat:"RELATIONSHIP",
   sideA:[person(ids[0]!),person(ids[1]!)],sideB:[]});
  assert.equal(relationship.status,"APPLIED");
  const faction=await startProgramme(db.pool,{...scope,requestId:"faction",
   expectedRevision:2,programmeFormat:"FACTION",
   sideA:ids.map(person),sideB:[]});
  assert.equal(faction.status,"APPLIED");
  assert.equal(faction.status==="APPLIED"?faction.result.participants:0,5);
  const original=await startProgramme(db.pool,{...scope,requestId:"rival",
   expectedRevision:3,sideA:[person(ids[0]!),person(ids[1]!)],sideB:[person(ids[2]!)]});
  assert.equal(original.status,"APPLIED","Existing two-sided feuds retain the default");
  const view=await readProgrammeWorkspace(db.pool,scope);
  assert.equal(view.programmes.length,4);
  assert.deepEqual(view.programmes.map(p=>p.programmeFormat).sort(),
   ["FACTION","RELATIONSHIP","RIVALRY","SOLO"]);
  const meter=new MeasuredQuerySession("solo-relationship-faction-roster-read");
  const bounded:TransactionPool={async connect(){
   const connection=await db.pool.connect();
   return {release(){connection.release();},
    async query<T extends Record<string,unknown>>(sql:string,args:readonly unknown[]=[]){
     return meter.execute(()=>connection.query<T>(sql,args));
    }};
  }};
  const measured=await readProgrammeWorkspace(bounded,scope);
  assert.equal(measured.programmes.length,4);
  meter.assertBudget({maxQueries:7,maxResultBytes:90_000});
  const soloView=view.programmes.find(p=>p.programmeId===solo.result.programmeId)!;
  assert.equal(soloView.sideA[0]?.name,"Character 1");
  assert.deepEqual(soloView.sideB,[]);
  assert.equal(view.programmes.find(p=>p.programmeFormat==="FACTION")?.sideA.length,5);
  assert.deepEqual(view.programmes.find(p=>p.programmeFormat==="RIVALRY")?.sideB
   .map(x=>x.name),["Character 3"]);
  await assert.rejects(startProgramme(db.pool,{...scope,requestId:"duplicate",
   expectedRevision:4,programmeFormat:"SOLO",
   sideA:[person(ids[0]!)],sideB:[]}),/already exists/);
  await assert.rejects(startProgramme(db.pool,{...scope,requestId:"foreign",
   expectedRevision:4,programmeFormat:"FACTION",
   sideA:[...ids.slice(0,4).map(person),person("foreign")],sideB:[]}),/current roster/);
  await assert.rejects(readProgrammeWorkspace(db.pool,{...scope,
   playerId:visitorId}),/not accessible/);
  const intent=await saveProgrammeCreativeIntent(db.pool,{...scope,
   requestId:"solo-story",expectedRevision:4,
   programmeId:solo.result.programmeId,
   creativeIntent:{blueprintId:"UNDERDOG",motivation:"Wants to earn respect",
    audienceGoal:"Sympathy",destination:"The Lottery"}});
  assert.equal(intent.status,"APPLIED");
  // An actual saved on-screen segment advances the original Programme
  // card association. It is never a second storyline or a fabricated result.
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("INSERT INTO ppw_booking_drafts"+
    "(world_id,draft_id,promotion_id,year,week,status) "+
    "VALUES($1,$2,$3,1,1,'DRAFT')",
    [worldId,"show-"+suffix,promotionId]);
   await tx.query("INSERT INTO ppw_card_slots"+
    "(world_id,draft_id,slot_id,position,kind,payload) "+
    "VALUES($1,$2,'solo-interview',0,'SEGMENT',$3::jsonb)",
    [worldId,"show-"+suffix,JSON.stringify({kind:"INTERVIEW",
     scene:{purpose:"BUILD_CHARACTER",location:"INTERVIEW_AREA"}})]);
   await tx.query("INSERT INTO ppw_programme_match_activities"+
    "(world_id,promotion_id,programme_id,draft_id,slot_id,kind) "+
    "VALUES($1,$2,$3,$4,'solo-interview','SEGMENT')",
    [worldId,promotionId,solo.result.programmeId,"show-"+suffix]);
  });
  const saved=(await readProgrammeWorkspace(db.pool,scope)).programmes
   .find(p=>p.programmeId===solo.result.programmeId)!;
  assert.equal(saved.plannedActivity[0]?.kind,"SEGMENT");
  assert.equal(saved.plannedActivity[0]?.segmentKind,"INTERVIEW");
  assert.equal(saved.activityCount,0,
   "An editable chapter must not yet count as a certified result");
  assert.equal(saved.blueprintProgress?.played,0);
  assert.equal(saved.blueprintProgress?.booked,1,
   "The real saved interview prepares the matching underdog beat, but cannot earn it until certified");
  assert.equal(saved.blueprintProgress?.beats[0]?.status,"BOOKED");
  // A real match featuring the solo wrestler and an active existing
  // rivalry must honour the booker's explicit character journey. This is
  // the actual authenticated card-save path, not a forged link in SQL.
  const draftId="solo-match-"+suffix;
  await withWorldTransaction(db.pool,tx=>tx.query(
   "INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status)"+
   " VALUES($1,$2,$3,1,2,'DRAFT')",[worldId,draftId,promotionId]));
  const context={pool:db.pool,actor:{playerId}};
  const match={matchType:"SINGLES",
   participants:[{personId:ids[0]!,contractId:"contract-0-"+suffix},
    {personId:ids[2]!,contractId:"contract-2-"+suffix}],
   scriptedWinner:ids[0]!,plannedFinish:"CLEAN_PIN",
   plannedLengthMinutes:16,intent:"COMPETITIVE"};
  const savedMatch=await saveCardEditorAsActor(context,{...scope,showId:draftId,
   requestId:"explicit-solo-bout",expectedRevision:5,
   matches:[{slotId:"main",payload:match,programmeId:solo.result.programmeId}],
   segments:[],runningOrder:["main"]});
  assert.equal(savedMatch.status,"APPLIED");
  const matchLinks=async()=>withWorldTransaction(db.pool,tx=>tx.query<{
   programme_id:string}>("SELECT programme_id FROM ppw_programme_match_activities"+
    " WHERE world_id=$1 AND draft_id=$2 AND kind='MATCH'",
    [worldId,draftId]));
  assert.deepEqual(await matchLinks(),[{programme_id:solo.result.programmeId}],
   "The explicit solo story takes precedence over an automatic feud on this match");
  const loaded=await showCardEditorAsActor(context,worldId,promotionId,draftId);
  assert.deepEqual(loaded.matchProgrammeLinks,
   [{slotId:"main",programmeId:solo.result.programmeId}]);
  assert.equal(loaded.programmes.find(p=>p.programmeId===solo.result.programmeId)
   ?.programmeFormat,"SOLO");
  // Removing that optional story choice restores automatic original rivalry
  // matching for the identical, still-unchanged canonical bout.
  const resaved=await saveCardEditorAsActor(context,{...scope,showId:draftId,
   requestId:"return-to-rivalry",expectedRevision:6,
   matches:[{slotId:"main",payload:match,programmeId:null}],
   segments:[],runningOrder:["main"]});
  assert.equal(resaved.status,"APPLIED");
  assert.ok(original.status==="APPLIED");
  const rivalId=original.result.programmeId;
  assert.deepEqual(await matchLinks(),[{programme_id:rivalId}],
   "The original two-sided rivalry is rediscovered when no explicit story is selected");

  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`INSERT INTO ppw_stables
    (world_id,promotion_id,stable_id,name,status,formed_week_index)
    VALUES($1,$2,'night-shift','Night Shift','ACTIVE',0)`,[worldId,promotionId]);
   await tx.query(`INSERT INTO ppw_stable_memberships
    (world_id,promotion_id,stable_id,membership_id,person_id,joined_week_index)
    VALUES($1,$2,'night-shift','founding-member',$3,0)`,[worldId,promotionId,ids[0]]);
  });
  // Reuse the signed Booking Room projection, save each catalogue beat via
  // the actor-scoped card command, then reopen the actual saved slots.
  let card=await showCardEditorAsActor(context,worldId,promotionId,draftId);
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_people SET career_stage='VETERAN' WHERE world_id=$1 AND person_id=$2",[worldId,ids[0]]);
   await tx.query(`INSERT INTO ppw_championships(world_id,promotion_id,championship_id,name,division,booking_division,prestige,status)
    VALUES($1,$2,'catalogue-title','Catalogue Championship','SINGLES','MEN',50,'ACTIVE')`,[worldId,promotionId]);
   await tx.query(`INSERT INTO ppw_championship_reigns(world_id,promotion_id,championship_id,reign_id,holder_type,person_id,status,start_week_index)
    VALUES($1,$2,'catalogue-title','catalogue-reign','PERSON',$3,'ACTIVE',0)`,[worldId,promotionId,ids[4]]);
   await tx.query(`UPDATE ppw_championships SET current_reign_id='catalogue-reign'
    WHERE world_id=$1 AND promotion_id=$2 AND championship_id='catalogue-title'`,[worldId,promotionId]);
  });
  const beats=STORY_BLUEPRINTS.flatMap(blueprint=>blueprint.beats.map(beat=>({
   blueprintId:blueprint.id,beatId:beat.id,type:beat.type,stakes:beat.type==="MATCH"?beat.stakes:undefined,
  })));
  const matchSlot={slotId:"main",payload:match};
  for(const {blueprintId,beatId,stakes} of beats.filter(beat=>beat.type==="MATCH")){
   const story=card.programmes.find(p=>p.programmeId===rivalId);
   assert.ok(story);
   const booking=startBlueprintBeatBooking("main",{blueprintId,beatId},story);
   assert.ok(booking?.type==="MATCH");
   const draft=booking.match;
   if(stakes==="CONTENDER")draft.contenderStakes={championshipId:"catalogue-title",weeks:4};
   if(stakes==="LOSER_LEAVES_TOWN")draft.matchStakes={kind:stakes};
   if(stakes==="CAREER_ON_THE_LINE")draft.matchStakes={kind:stakes,atRiskSide:"A",confirmed:true};
   const payload=buildBookedMatch(draft);
   const result=await saveCardEditorAsActor(context,{...scope,showId:draftId,
    requestId:`blueprint-match-${blueprintId}-${beatId}`,expectedRevision:card.worldRevision,
    matches:[{slotId:"main",payload}],segments:[],runningOrder:["main"]});
   assert.equal(result.status,"APPLIED");
   card=await showCardEditorAsActor(context,worldId,promotionId,draftId);
   assert.deepEqual(card.matchProgrammeLinks,[{slotId:"main",programmeId:rivalId}]);
   assert.deepEqual(buildBookedMatch(restoreEditorMatch("main",card.slots[0]!.payload)),payload);
  }
  const scenes=beats.filter(beat=>beat.type==="SEGMENT");
  for(let offset=0;offset<scenes.length;offset+=12){
   const story=card.programmes.find(p=>p.programmeId===rivalId);
   assert.ok(story);
   const segments=scenes.slice(offset,offset+12).map(reference=>{
    const slotId=`${reference.blueprintId}-${reference.beatId}`;
    const booking=startBlueprintBeatBooking(slotId,reference,story);
    assert.ok(booking?.type==="SEGMENT");
    const {angle}=booking;
    if(angleCastStageReadiness(angle).label==="CHOOSE FACTION")angle.stableId="night-shift";
    if(angleCastingReadiness(angle).label==="CHOOSE REACTION")angle.stableDecision="ACCEPTED";
    if(angle.scene?.purpose==="RESPECT_HANDSHAKE"||angle.scene?.purpose==="REFUSED_HANDSHAKE")
     angle.sourceMatchSlotId="main";
    assert.ok(angleCastingReadiness(angle).complete,slotId);
    return {slotId,payload:buildEditorSegment(angle),programmeId:angle.programmeId};
   });
   // A bout can certify a single handshake decision. Verify the two Book it
   // routes independently when both happen to be in this catalogue batch.
   const batches=segments.some(x=>x.payload.scene?.purpose==="RESPECT_HANDSHAKE")?
    [segments.filter(x=>x.payload.scene?.purpose!=="RESPECT_HANDSHAKE"),
     segments.filter(x=>x.payload.scene?.purpose==="RESPECT_HANDSHAKE")]:[segments];
   for(const batch of batches.filter(items=>items.length)){
    const announcements=batch.filter(item=>item.payload.scene?.purpose==="AUTHORITY_MAKES_MATCH");
    const later=batch.filter(item=>item.payload.scene?.purpose!=="AUTHORITY_MAKES_MATCH");
    const result=await saveCardEditorAsActor(context,{...scope,showId:draftId,
     requestId:`blueprint-catalogue-${offset}-${batch[0]!.slotId}`,expectedRevision:card.worldRevision,
     matches:[matchSlot],segments:batch,runningOrder:[...announcements.map(x=>x.slotId),matchSlot.slotId,...later.map(x=>x.slotId)]});
    assert.equal(result.status,"APPLIED");
    card=await showCardEditorAsActor(context,worldId,promotionId,draftId);
    assert.deepEqual(card.programmeLinks.sort((a,b)=>a.slotId.localeCompare(b.slotId)),
     batch.map(({slotId})=>({slotId,programmeId:rivalId})).sort((a,b)=>a.slotId.localeCompare(b.slotId)));
    for(const {slotId,payload} of batch){
     const slot=card.slots.find(item=>item.slotId===slotId);
     assert.ok(slot,slotId);
     assert.deepEqual(buildEditorSegment(restoreEditorSegment(slotId,slot.payload)),payload,slotId);
    }
   }
  }
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_ledger_events","ppw_command_receipts",
    "ppw_programme_match_activities","ppw_card_slots","ppw_booking_drafts",
    "ppw_programme_finales","ppw_programme_creative_agreements",
    "ppw_programme_side_refs","ppw_programme_participants","ppw_programmes",
    "ppw_stable_memberships","ppw_stables",
    "ppw_championship_reigns","ppw_championships","ppw_contracts","ppw_people","ppw_promotion_controls","ppw_memberships",
    "ppw_promotions"])
    await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[worldId]);
   for(const user of [playerId,visitorId])
    await tx.query("DELETE FROM ppw_players WHERE player_id=$1",[user]);
   await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[worldId]);
  });
  db.close();
 }
});
