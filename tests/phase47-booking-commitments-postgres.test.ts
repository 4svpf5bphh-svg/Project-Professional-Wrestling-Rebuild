import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {decideBackstageRequest,publishBackstageRequests,settleBackstagePromises}
 from "../src/db/backstage-conversations.js";
import {closeUnavailableBackstageRequests}
 from "../src/db/backstage-closure.js";
import {readPortablePersonaWorkspace} from "../src/db/portable-persona-workspace.js";
import {publishBackstageMemories} from "../src/db/backstage-memories.js";
import {readPlayerWorldOverview} from "../src/db/player-world-overview.js";

const url=process.env.PPW_NEON_TEST_URL;
/** Authoritative private messages -> real authored draft -> certified match
 * and angle -> medical interruption / broken promise -> exact-once trust.
 * A different promotion's certified injury does not become an appearance
 * for the player promotion. Never uses live Neon or actual World advance.
 */
test("Phase 47 booking commitments distinguish draft, verified delivery, injured wrestler, rejection and broken word",{
 skip:!url?"Disposable PostgreSQL required":false
},async()=>{
 const id=randomUUID(),worldId="phase47-commitment-"+id,
  promotionId="cwa",otherPromotion="visitors",
  owner="booker-"+id,rival="second-manager-"+id;
 const context={worldId,promotionId,playerId:owner};
 const db=postgresPool(url!,4);
 const query=<T extends Record<string,unknown>>(sql:string,params:readonly unknown[]=[]) =>
  withWorldTransaction(db.pool,tx=>tx.query<T>(sql,params));
 const revision=async()=>Number((await query<{revision:string|number}>(
  "SELECT revision FROM ppw_worlds WHERE world_id=$1",[worldId]))[0]!.revision);
 const people=[
  ["a","Agreed Wrestler"],["b","Agreed Speaker"],
  ["c","Injured Wrestler"],["d","Forgotten Wrestler"],
  ["e","Title Challenger"],["f","Medical Contact"],
  ["g","Declined Request"]
 ] as const;
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Wrestler story consequences",seed:4722,
    rulesetVersion:"test"});
   await addPromotion(tx,worldId,{id:promotionId,name:"CWA",tier:"LOCAL"});
   await addPromotion(tx,worldId,{id:otherPromotion,name:"Visitors",tier:"LOCAL"});
   await tx.query("INSERT INTO ppw_players(player_id) VALUES($1),($2)",[owner,rival]);
   await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status)"+
    " VALUES($1,$2,'ACTIVE'),($1,$3,'ACTIVE')",[worldId,owner,rival]);
   await tx.query("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id)"+
    " VALUES($1,$2,$3)",[worldId,owner,promotionId]);
   for(const [personId,name] of people){
    await tx.query("INSERT INTO ppw_people("+
     "world_id,person_id,name,booking_division,status)"+
     " VALUES($1,$2,$3,'MEN','ACTIVE')",[worldId,personId,name]);
    await tx.query("INSERT INTO ppw_contracts("+
     "world_id,contract_id,person_id,promotion_id,family,status,"+
     "remaining_dates,expires_week_index)"+
     " VALUES($1,$2,$3,$4,'EXCLUSIVE','SIGNED',NULL,52)",
     [worldId,"contract-"+personId,personId,promotionId]);
   }
   // Their separate visitors' appearances are legitimate shared rights,
   // not an impossible booking under another company's exclusive contract.
   await tx.query("UPDATE ppw_contracts SET family='LIMITED_NON_EXCLUSIVE',"+
    "remaining_dates=6 WHERE world_id=$1 AND person_id IN ('c','f')",[worldId]);
   for(const personId of ["c","f"])
    await tx.query("INSERT INTO ppw_contracts("+
     "world_id,contract_id,person_id,promotion_id,family,status,"+
     "remaining_dates,expires_week_index)"+
     " VALUES($1,$2,$3,$4,'LIMITED_NON_EXCLUSIVE','SIGNED',6,52)",
     [worldId,"visitors-"+personId,personId,otherPromotion]);
   for(const [personId,kind] of [
    ["a","MORALE"],["b","CREATIVE"],["c","MORALE"],["d","MORALE"],
    ["e","TITLE_AMBITION"],["g","MORALE"]
   ]){
    await tx.query("INSERT INTO ppw_backstage_requests("+
     "world_id,request_id,promotion_id,person_id,kind,created_week_index)"+
     " VALUES($1,$2,$3,$4,$5,0)",
     [worldId,"request-"+personId,promotionId,personId,kind]);
   }
   // Real future card materialises only after the manager decides to book it.
   await tx.query("INSERT INTO ppw_booking_drafts("+
    "world_id,draft_id,promotion_id,year,week,status,show_name)"+
    " VALUES($1,'ascension',$2,1,2,'DRAFT','CWA Ascension'),"+
    "($1,'injury-show',$3,1,1,'DRAFT','Visitors: Fight Night')",
    [worldId,promotionId,otherPromotion]);
  });
  for(const [personId,decision] of [
   ["a","PROMISE_APPEARANCE"],["b","PROMISE_SEGMENT"],
   ["c","PROMISE_APPEARANCE"],["d","PROMISE_APPEARANCE"],
   ["e","TALK"],["g","DECLINE"]
  ] as const){
   const response=await decideBackstageRequest(db.pool,{...context,
    requestId:"reply-"+personId,conversationId:"request-"+personId,
    decision,expectedRevision:await revision()});
   assert.equal(response.status,"APPLIED",personId);
  }
  await assert.rejects(readPortablePersonaWorkspace(db.pool,{
   ...context,playerId:rival,personId:"a"}),/denied/);
  const initial=await readPortablePersonaWorkspace(db.pool,{...context,personId:"a"});
  assert.equal(initial.conversations[0]?.status,"PROMISED");
  assert.equal(initial.conversations[0]?.plannedBooking,null,
   "A verbal commitment never creates a draft booking");
  const office=()=>readPlayerWorldOverview(db.pool,worldId,owner);
  const rivalOffice=()=>readPlayerWorldOverview(db.pool,worldId,rival);
  const outstanding=(await office())?.promotion?.attention.promise;
  assert.equal(outstanding?.conversationId,"request-a");
  assert.equal(outstanding?.decision,"PROMISE_APPEARANCE");
  assert.equal(outstanding?.planned,null);
  assert.equal((await rivalOffice())?.promotion?.attention.promise,undefined);
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("INSERT INTO ppw_card_slots("+
    "world_id,draft_id,slot_id,position,kind,payload) VALUES"+
    "($1,'ascension','main',1,'MATCH',$2::jsonb),"+
    "($1,'ascension','speaking',2,'SEGMENT',$3::jsonb),"+
    "($1,'injury-show','injury-match',1,'MATCH',$4::jsonb)",
    [worldId,JSON.stringify({participants:[
     {personId:"a",contractId:"contract-a"}]}),
     JSON.stringify({participants:[{personId:"b",contractId:"contract-b"}]}),
     JSON.stringify({participants:[
      {personId:"c",contractId:"visitors-c"},
      {personId:"f",contractId:"visitors-f"}]})]);
  });
  const bookedA=(await readPortablePersonaWorkspace(db.pool,{...context,
   personId:"a"})).conversations[0]!;
  assert.deepEqual(bookedA.plannedBooking,{
   showName:"CWA Ascension",year:1,week:2,status:"DRAFT",kind:"MATCH"});
  assert.deepEqual((await office())?.promotion?.attention.promise?.planned,bookedA.plannedBooking);
  const bookedB=(await readPortablePersonaWorkspace(db.pool,{...context,
   personId:"b"})).conversations[0]!;
  assert.equal(bookedB.plannedBooking?.kind,"SEGMENT");
  const unbooked=(await readPortablePersonaWorkspace(db.pool,{...context,
   personId:"d"})).conversations[0]!;
  assert.equal(unbooked.plannedBooking,null,
   "A different wrestler's match must not fulfil the promise");
  const title=(await readPortablePersonaWorkspace(db.pool,{...context,
   personId:"e"})).conversations[0]!;
  assert.equal(title.decision,"TALK");
  assert.equal(title.plannedBooking,null,
   "Listening to title ambitions grants no automatic championship match");
  const turnedDown=(await readPortablePersonaWorkspace(db.pool,{...context,
   personId:"g"})).conversations[0]!;
  assert.equal(turnedDown.status,"DECLINED");
  assert.equal(turnedDown.decision,"DECLINE");
  assert.equal(turnedDown.plannedBooking,null,
   "A manager's refusal does not secretly create or schedule a match");
  // Two real certified records: the player show keeps A and B's promises,
  // a different promotion records C's legitimate injury after the reply.
  await withWorldTransaction(db.pool,async tx=>{
   for(const [show,promotion,week,digest] of [
    ["ascension",promotionId,2,"a".repeat(64)],
    ["injury-show",otherPromotion,1,"b".repeat(64)]
   ] as const){
    await tx.query("INSERT INTO ppw_completed_shows("+
     "world_id,promotion_id,show_id,year,week,resolution_id,"+
     "crowd_response,receipt_json,receipt_digest)"+
     " VALUES($1,$2,$3,1,$4,$5,65,'{}'::jsonb,$6)",
     [worldId,promotion,show,week,"resolution-"+show,digest]);
   }
   for(const [show,slot] of [
    ["ascension","main"],["injury-show","injury-match"]
   ] as const)
    await tx.query("INSERT INTO ppw_completed_show_matches("+
     "world_id,show_id,match_id,position,crowd_response,"+
     "actual_finish,actual_winner_side)"+
     " VALUES($1,$2,$3,1,70,'PIN','A')",[worldId,show,slot]);
   await tx.query("INSERT INTO ppw_completed_show_segments("+
    "world_id,show_id,slot_id,position,kind,authored_outcome,crowd_response)"+
    " VALUES($1,'ascension','speaking',2,'PROMO','HAPPENS',68)",
    [worldId]);
   await tx.query("INSERT INTO ppw_medical_absences("+
    "world_id,person_id,show_id,match_id,injured_week_index,"+
    "cleared_week_index,weeks_out,severity,status) VALUES"+
    "($1,'c','injury-show','injury-match',0,4,4,'MODERATE','ACTIVE'),"+
    "($1,'f','injury-show','injury-match',0,4,4,'MODERATE','ACTIVE')",
    [worldId]);
   await tx.query("UPDATE ppw_people SET status='INJURED'"+
    " WHERE world_id=$1 AND person_id IN ('c','f')",[worldId]);
  });
  // The World itself now generates a genuine medical-support message for
  // injured, *contracted* talent rather than silently dropping them from the
  // active roster. It must not invent a booking or close the request.
  const generated=await withWorldTransaction(db.pool,tx=>
   publishBackstageRequests(tx,worldId,1));
  assert.equal(generated.newMessages,1);
  const incomingView=await readPortablePersonaWorkspace(db.pool,{...context,
   personId:"f"});
  const incoming=incomingView.conversations[0]!;
  assert.equal(incomingView.roster.find(p=>p.personId==="f")?.isCurrent,true,
   "Injury cannot turn a signed wrestler into an unreplyable former contact");
  assert.equal(incomingView.canEdit,true);
  assert.equal(incoming.kind,"MEDICAL_SUPPORT");
  assert.equal(incoming.status,"PENDING");
  assert.equal((await withWorldTransaction(db.pool,tx=>
   closeUnavailableBackstageRequests(tx,worldId,1))).closed,0);
  await withWorldTransaction(db.pool,tx=>tx.query(
   "UPDATE ppw_worlds SET week=2 WHERE world_id=$1",[worldId]));
  await withWorldTransaction(db.pool,tx=>tx.query(`
   INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,show_name)
    VALUES($1,'medical-return',$2,1,2,'DRAFT','Early comeback');
  `,[worldId,promotionId]));
  await withWorldTransaction(db.pool,tx=>tx.query(`
   INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
    VALUES($1,'medical-return','early-slot',0,'MATCH',
     '{"participants":[{"personId":"c","contractId":"contract-c"}]}'::jsonb)
  `,[worldId]));
  assert.deepEqual((await office())?.promotion?.attention.medicalHold,{
   showId:"medical-return",showName:"Early comeback",personId:"c",name:"Injured Wrestler",
   position:1,clearedWeekIndex:4
  });
  await withWorldTransaction(db.pool,tx=>tx.query(
   "INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id) VALUES($1,$2,$3)",
   [worldId,rival,otherPromotion]));
  assert.equal((await rivalOffice())?.promotion?.id,otherPromotion);
  assert.equal((await rivalOffice())?.promotion?.attention.promise,undefined);
  assert.equal((await rivalOffice())?.promotion?.attention.medicalHold,undefined);
  const heard=await decideBackstageRequest(db.pool,{...context,
   conversationId:incoming.conversationId,requestId:"talk-medical",
   expectedRevision:await revision(),decision:"TALK"});
  assert.equal(heard.status,"APPLIED");
  const medical=(await readPortablePersonaWorkspace(db.pool,{...context,
   personId:"f"})).conversations[0]!;
  assert.equal(medical.status,"ANSWERED");
  assert.equal(medical.decision,"TALK");
  // No future card or unverified statement can substitute for settlement.
  const settled=await withWorldTransaction(db.pool,tx=>
   settleBackstagePromises(tx,worldId,2));
  assert.equal(settled.settled,4);
  assert.equal(settled.broken,1);
  const status=await query<{person_id:string;status:string;
   assessment_reason:string|null;trust_delta:number}>(
   "SELECT person_id,status,assessment_reason,trust_delta"+
   " FROM ppw_backstage_requests WHERE world_id=$1 ORDER BY person_id",[worldId]);
  const byId=Object.fromEntries(status.map(x=>[x.person_id,x]));
  assert.equal(byId.a?.status,"FULFILLED");
  assert.equal(byId.b?.status,"FULFILLED");
  assert.equal(byId.c?.status,"EXCUSED");
  assert.equal(byId.c?.assessment_reason,"MEDICAL_UNAVAILABLE");
  assert.equal(byId.c?.trust_delta,0);
  assert.equal(byId.d?.status,"BROKEN");
  assert.equal(byId.d?.assessment_reason,"UNFULFILLED_COMMITMENT");
  assert.equal(byId.d?.trust_delta,-3);
  assert.equal(byId.e?.status,"ANSWERED");
  assert.equal(byId.f?.status,"ANSWERED");
  assert.equal(byId.g?.status,"DECLINED");
  assert.equal(byId.g?.trust_delta,0);
  await withWorldTransaction(db.pool,tx=>publishBackstageMemories(tx,worldId,2));
  const refusedMemory=await query<{kind:string}>(
   "SELECT kind FROM ppw_backstage_memories"+
   " WHERE world_id=$1 AND person_id='g'",[worldId]);
  assert.deepEqual(refusedMemory,[{kind:"REQUEST_DECLINED"}],
   "Refusal is remembered as a private decision, never a false promise");
  const trust=await query<{person_id:string;trust:number}>(
   "SELECT person_id,trust FROM ppw_backstage_promotion_trust"+
   " WHERE world_id=$1 ORDER BY person_id",[worldId]);
  assert.deepEqual(trust.map(x=>[x.person_id,x.trust]),[["a",52],["b",52],["d",47]],
   "Certified fulfilment and a missed commitment change trust. Excused or declined requests do not");
  assert.equal((await withWorldTransaction(db.pool,tx=>
   settleBackstagePromises(tx,worldId,3))).settled,0,
   "No replay double-charges trust or rewrites certified consequences");
  const done=(await readPortablePersonaWorkspace(db.pool,{...context,
   personId:"a"})).conversations[0]!;
  assert.equal(done.status,"FULFILLED");
  assert.equal(done.plannedBooking,null,
   "A completed show is never offered as a still-outstanding draft");
  assert.equal((await office())?.promotion?.attention.promise,undefined);
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of [
    "ppw_medical_absences","ppw_backstage_promotion_trust",
    "ppw_backstage_memories","ppw_backstage_requests",
    "ppw_completed_show_segments","ppw_completed_show_matches",
    "ppw_completed_shows","ppw_card_slots","ppw_booking_drafts",
    "ppw_ledger_events","ppw_command_receipts","ppw_contracts",
    "ppw_people","ppw_promotion_controls","ppw_memberships",
    "ppw_promotions"
   ])await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=ANY($1::text[])",
    [[owner,rival]]);
   await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[worldId]);
  }).finally(()=>db.close());
 }
});

test("Promises preserve a prior eligible event and distinguish rival collisions and exhausted service from omission", {
 skip:!url?"Disposable PostgreSQL required":false
},async()=>{
 const db=postgresPool(url!,3),world="promise-availability-"+randomUUID();
 const people=[
  ["collision",2],["capacity",1],["free",2],["terminated",2],["shared-date",2],["own-segment",1]
 ] as const;
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:world,name:"Fair promises",seed:12,rulesetVersion:"test"});
   await addPromotion(tx,world,{id:"home",name:"Home",tier:"LOCAL"});
   await addPromotion(tx,world,{id:"away",name:"Away",tier:"LOCAL"});
   for(const [person,capacity] of people){
    await tx.query("INSERT INTO ppw_people(world_id,person_id,name,weekly_service_capacity) VALUES($1,$2,$2,$3)",
     [world,person,capacity]);
    await tx.query(`INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,
     family,status,remaining_dates,expires_week_index) VALUES($1,$2,$3,'home','LIMITED_NON_EXCLUSIVE','SIGNED',2,10),
     ($1,$4,$3,'away','LIMITED_NON_EXCLUSIVE','SIGNED',2,10)`,[world,"h-"+person,person,"a-"+person]);
    await tx.query(`INSERT INTO ppw_backstage_requests(world_id,request_id,promotion_id,
     person_id,kind,status,decision,created_week_index,responded_week_index,due_week_index,source_contract_id)
     VALUES($1,$2,'home',$2,'MORALE','PROMISED','PROMISE_APPEARANCE',$3,$3,2,$4)`,
     [world,person,person==="terminated"?0:1,"h-"+person]);
   }
   for(const [show,promo,week,day,cast] of [
    ["earlier","home",1,3,[]],["qualifier","home",2,3,["own-segment"]],
    ["same-day","away",2,3,["collision"]],
    ["other-day","away",2,4,["capacity","free","shared-date"]]
   ] as const){
    await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,show_day,status,booking_class)
     VALUES($1,$2,$3,1,$4,$5,'SUBMITTED',$6)`,[world,show,promo,week,day,show==="other-day"?"PREMIUM":"REGULAR"]);
    await tx.query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,
     resolution_id,crowd_response,receipt_json,receipt_digest)
     VALUES($1,$3,$2,1,$4,'certified-'||$2,60,'{}',repeat('b',64))`,[world,show,promo,week]);
    await tx.query(`INSERT INTO ppw_show_resolutions(world_id,show_id,promotion_id,resolved_week_index,
     command_request_id,performers_count,dates_charged,appearance_person_ids)
     VALUES($1,$2,$3,$4,'certified-'||$2,$5,$5,$6)`,[world,show,promo,week-1,cast.length,JSON.stringify(cast)]);
   }
   // The rival charged a shared appearance against the source agreement.
   await tx.query(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
    VALUES($1,'other-day','charged-shared',0,'MATCH',
    '{"participants":[{"personId":"shared-date","contractId":"h-shared-date"}]}')`,[world]);
   await tx.query(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
    VALUES($1,'qualifier','own-angle',0,'SEGMENT',
    '{"participants":[{"personId":"own-segment","contractId":"h-own-segment"}]}')`,[world]);
   assert.equal((await settleBackstagePromises(tx,world,0)).settled,0);
   await tx.query(`UPDATE ppw_contracts SET status='TERMINATED'
    WHERE world_id=$1 AND contract_id='h-terminated'`,[world]);
   await tx.query(`UPDATE ppw_contracts SET remaining_dates=0
    WHERE world_id=$1 AND contract_id IN ('h-shared-date','h-own-segment')`,[world]);
   assert.equal((await settleBackstagePromises(tx,world,1)).settled,0);
   assert.deepEqual(await settleBackstagePromises(tx,world,2),{settled:6,broken:3});
   assert.deepEqual(await settleBackstagePromises(tx,world,2),{settled:0,broken:0});
   const rows=await tx.query<{person_id:string;status:string;assessment_reason:string;trust_delta:number;
    first_opportunity_week_index:number|null}>(`SELECT person_id,status,assessment_reason,trust_delta,
    first_opportunity_week_index FROM ppw_backstage_requests WHERE world_id=$1`,[world]);
   const byPerson=new Map(rows.map(row=>[row.person_id,row]));
   for(const id of ["collision","capacity","shared-date"]){
    assert.equal(byPerson.get(id)?.assessment_reason,"EXTERNAL_BOOKING_UNAVAILABLE");
    assert.equal(byPerson.get(id)?.trust_delta,0);
   }
   for(const [id,first] of [["free",1],["terminated",0],["own-segment",1]] as const){
    assert.equal(byPerson.get(id)?.status,"BROKEN");
    assert.equal(byPerson.get(id)?.first_opportunity_week_index,first);
    assert.equal(byPerson.get(id)?.trust_delta,-3);
   }
  });
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_backstage_promotion_trust","ppw_backstage_requests","ppw_ledger_events",
    "ppw_show_resolutions","ppw_completed_shows","ppw_card_slots","ppw_booking_drafts",
    "ppw_contracts","ppw_people","ppw_promotions","ppw_worlds"])
    await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[world]);
  }).finally(()=>db.close());
 }
});
