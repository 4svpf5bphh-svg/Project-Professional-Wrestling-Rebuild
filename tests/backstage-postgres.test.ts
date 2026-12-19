import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {readPortablePersonaWorkspace} from "../src/db/portable-persona-workspace.js";
import {readBackstagePromiseBook} from "../src/db/backstage-promise-book.js";
import {publishBackstageRequests,settleBackstagePromises}
 from "../src/db/backstage-conversations.js";
import {dispatchCardRpc} from "../src/web/card-rpc.js";
import {backstageMessage} from "../src/domain/backstage-conversations.js";
import {plannedPromiseBookingSql} from "../src/db/backstage-promise-sql.js";
import type {BackstageManagementContext} from "../src/domain/backstage-management-context.js";
import {recordCompletedShowInTransaction} from "../src/db/completed-show-results.js";
const url=process.env.PPW_NEON_TEST_URL;
test("certified merchandise starts an early contract conversation and manager promises require the same scene",{
 skip:!url?"No disposable PostgreSQL":false,
},async()=>{
 const worldId="ambitions-"+randomUUID(),playerId=worldId+"-owner",promotionId="home";
 const db=postgresPool(url!,3);
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Living ambitions",seed:43,rulesetVersion:"test"});
   await addPromotion(tx,worldId,{id:promotionId,name:"Crown",tier:"LOCAL"});
   await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[playerId]);
   await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[worldId,playerId]);
   await tx.query("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id) VALUES($1,$2,$3)",[worldId,playerId,promotionId]);
   await tx.query("UPDATE ppw_worlds SET week=13 WHERE world_id=$1",[worldId]);
   await tx.query(`INSERT INTO ppw_people(world_id,person_id,name,career_stage,contract_priorities,recognition,momentum,morale)
    VALUES($1,'seller','Seller','PRIME','{"money":90,"prestige":30}',50,60,60),
     ($1,'partner','Partner','VETERAN','{"money":30,"prestige":70}',55,60,61)`,[worldId]);
   await tx.query(`INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,family,status,expires_week_index,weekly_guarantee)
    VALUES($1,'seller-contract','seller',$2,'EXCLUSIVE','SIGNED',20,2000),
     ($1,'partner-contract','partner',$2,'EXCLUSIVE','SIGNED',32,2000)`,[worldId,promotionId]);
   await tx.query(`INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
    SELECT $1,1,played,'SHOW_EVENT_ECONOMICS',jsonb_build_object('promotionId',$2::text,'merchandiseSellers',
     jsonb_build_array(jsonb_build_object('personId','seller','amount',1100))) FROM generate_series(10,11) played`,[worldId,promotionId]);
  });
  const published=await withWorldTransaction(db.pool,tx=>publishBackstageRequests(tx,worldId,12));
  assert.equal(published.newMessages,1);
  const [subject]=await withWorldTransaction(db.pool,tx=>tx.query<{
   request_id:string;kind:string;management_context:BackstageManagementContext|null;
  }>("SELECT request_id,kind,management_context FROM ppw_backstage_requests WHERE world_id=$1",[worldId]));
  assert.equal(subject?.kind,"CONTRACT");
  assert.equal(subject?.management_context?.merchandiseGross,2200);
  assert.match(backstageMessage("CONTRACT",{managementContext:subject!.management_context}),/\$2,200/);
  await dispatchCardRpc({pool:db.pool,actor:{playerId}},"backstageDecision",{worldId,promotionId,
   conversationId:subject!.request_id,decision:"DECLINE",requestId:"decline-sale-talk",expectedRevision:0});
  assert.equal((await withWorldTransaction(db.pool,tx=>publishBackstageRequests(tx,worldId,13))).newMessages,0);
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("SAVEPOINT paired_promise",[]);
   await tx.query(`INSERT INTO ppw_backstage_requests(world_id,promotion_id,request_id,person_id,kind,status,
    created_week_index,responded_week_index,decision,due_week_index,management_context)
    VALUES($1,$2,'on-screen-promise','seller','CREATIVE','PROMISED',12,12,'PROMISE_SEGMENT',14,'{"managerId":"partner"}')`,[worldId,promotionId]);
   await tx.query(`INSERT INTO ppw_booking_drafts(world_id,promotion_id,draft_id,year,week,status)
    VALUES($1,$2,'current-show',1,13,'DRAFT')`,[worldId,promotionId]);
   await tx.query(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
    VALUES($1,'current-show','p',0,'SEGMENT','{"kind":"PROMO","actorIds":["seller"],"targetIds":["partner"],"targetPresence":"MENTIONED","participants":[{"personId":"seller"},{"personId":"partner"}]}')`,[worldId]);
   const read=()=>tx.query<{booked:string|null}>(`SELECT booked.draft_id AS booked FROM ppw_backstage_requests r
    LEFT JOIN LATERAL (${plannedPromiseBookingSql("r","12")}) booked ON true
    WHERE r.world_id=$1 AND r.request_id='on-screen-promise'`,[worldId]);
   assert.equal((await read())[0]!.booked,null);
   await tx.query(`UPDATE ppw_card_slots SET payload=jsonb_set(
    jsonb_set(payload,'{actorIds}','["seller","partner"]'),'{targetIds}','[]')
    WHERE world_id=$1 AND draft_id='current-show'`,[worldId]);
   assert.equal((await read())[0]!.booked,"current-show");
   await tx.query("UPDATE ppw_worlds SET phase='RESOLVING' WHERE world_id=$1",[worldId]);
   await tx.query("UPDATE ppw_booking_drafts SET status='SUBMITTED' WHERE world_id=$1 AND draft_id='current-show'",[worldId]);
   await recordCompletedShowInTransaction(tx,{worldId,promotionId,showId:"current-show",year:1,week:13,
    resolutionId:"paired-promo",crowdResponse:68,matches:[],segments:[{
     slotId:"p",position:0,kind:"PROMO",outcome:"HAPPENS",crowdResponse:68,
    }]});
   assert.deepEqual(await settleBackstagePromises(tx,worldId,12),{settled:1,broken:0});
   assert.deepEqual(await settleBackstagePromises(tx,worldId,12),{settled:0,broken:0});
   await tx.query("ROLLBACK TO SAVEPOINT paired_promise",[]);
  });
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_card_slots","ppw_booking_drafts","ppw_backstage_requests","ppw_ledger_events",
    "ppw_command_receipts","ppw_contracts","ppw_people","ppw_promotion_controls","ppw_memberships","ppw_promotions","ppw_worlds"])
    await tx.query(`DELETE FROM ${table} WHERE world_id=$1`,[worldId]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=$1",[playerId]);
  }).finally(()=>db.close());
 }
});
test("Backstage: incoming privacy, reply, booker-authored promise and verified match settlement",
 {skip:!url?"No disposable PostgreSQL":false},async()=>{
 const db=postgresPool(url!,4),id=randomUUID();
 const worldId="backstage-"+id,promotionId="home-"+id,
  playerId="owner-"+id,outsiderId="outsider-"+id,
  one="worker1-"+id,two="worker2-"+id,contract1="c1-"+id,
  contract2="c2-"+id,showId="show-"+id;
 const read=<T extends Record<string,unknown>>(sql:string,params:unknown[]=[]) =>
  withWorldTransaction(db.pool,tx=>tx.query<T>(sql,params));
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Backstage world",seed:42,rulesetVersion:"test"});
   await addPromotion(tx,worldId,{id:promotionId,name:"My promotion",tier:"LOCAL"});
   await tx.query("INSERT INTO ppw_players(player_id) VALUES($1),($2)",[playerId,outsiderId]);
   await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE'),($1,$3,'ACTIVE')",
    [worldId,playerId,outsiderId]);
   await tx.query("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id) VALUES($1,$2,$3)",
    [worldId,playerId,promotionId]);
   await tx.query("INSERT INTO ppw_people(world_id,person_id,name,booking_division,popularity,recognition,morale,momentum) VALUES($1,$2,'First Worker','MEN',30,20,20,10),($1,$3,'Second Worker','MEN',30,20,20,10)",[worldId,one,two]);
   // Stage at request time determines the voice; a later promotion must not
   // rewrite an archived wrestler conversation.
   await tx.query("UPDATE ppw_people SET career_stage=CASE WHEN person_id=$2 THEN 'PROSPECT' ELSE 'VETERAN' END WHERE world_id=$1 AND person_id IN ($2,$3)",[worldId,one,two]);
   await tx.query("INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,family,status,remaining_dates,expires_week_index) VALUES($1,$2,$3,$4,'EXCLUSIVE','SIGNED',NULL,52),($1,$5,$6,$4,'EXCLUSIVE','SIGNED',NULL,52)",
    [worldId,contract1,one,promotionId,contract2,two]);
  });
  const generated=await withWorldTransaction(db.pool,tx=>publishBackstageRequests(tx,worldId,0));
  assert.equal(generated.newMessages,1);
  assert.equal((await withWorldTransaction(db.pool,tx=>publishBackstageRequests(tx,worldId,0))).newMessages,0);
  assert.equal((await withWorldTransaction(db.pool,tx=>publishBackstageRequests(tx,worldId,1))).newMessages,1);
  await withWorldTransaction(db.pool,tx=>tx.query(
   "UPDATE ppw_worlds SET week=2 WHERE world_id=$1",[worldId]));
  const scope={worldId,promotionId,playerId};
  const inbox=await readPortablePersonaWorkspace(db.pool,scope);
  assert.equal(inbox.roster.filter(p=>p.latestIncoming?.status==="PENDING").length,2);
  assert.equal(inbox.conversations.length,1);
  assert.equal(inbox.conversations[0]!.careerStageAtRequest,"PROSPECT");
  assert.equal(inbox.backstageProfile?.traits.length,2);
  assert.equal(inbox.roster.find(x=>x.personId===one)?.latestIncoming?.
   career_stage_at_request,"PROSPECT");
  await withWorldTransaction(db.pool,tx=>tx.query(
   "UPDATE ppw_people SET career_stage='PRIME' WHERE world_id=$1 AND person_id=$2",
   [worldId,one]));
  const unchanged=await readPortablePersonaWorkspace(db.pool,{...scope,personId:one});
  assert.equal(unchanged.conversations[0]?.careerStageAtRequest,"PROSPECT");
  await assert.rejects(readPortablePersonaWorkspace(db.pool,{...scope,playerId:outsiderId}),/denied/);
  const context={pool:db.pool,actor:{playerId}};
  const outsiderRead=await dispatchCardRpc({pool:db.pool,actor:{playerId:outsiderId}},
   "markBackstageRead",{worldId,promotionId,showId,personId:inbox.personId});
  assert.equal((outsiderRead as {readCount:number}).readCount,0);
  assert.equal((await dispatchCardRpc(context,"markBackstageRead",
   {worldId,promotionId,showId,personId:inbox.personId}) as {readCount:number}).readCount,1);
  assert.equal((await dispatchCardRpc(context,"markBackstageRead",
   {worldId,promotionId,showId,personId:inbox.personId}) as {readCount:number}).readCount,0);
  assert.equal((await readPortablePersonaWorkspace(db.pool,scope)).
   roster.find(x=>x.personId===inbox.personId)?.latestIncoming?.read_week_index,1);
  const conversationId=inbox.conversations[0]!.conversationId;
  await assert.rejects(dispatchCardRpc({pool:db.pool,actor:{playerId:outsiderId}},
   "backstageDecision",{worldId,promotionId,showId,conversationId,
    requestId:"bad-"+id,expectedRevision:0,decision:"TALK"}),/unavailable/);
  await assert.rejects(dispatchCardRpc(context,"backstageDecision",
   {worldId,promotionId,showId,conversationId,
    requestId:"invalid-"+id,expectedRevision:0,decision:"MEDIATE"}),/does not offer/);
  const done=await dispatchCardRpc(context,"backstageDecision",
   {worldId,promotionId,showId,conversationId,
    requestId:"promise-"+id,expectedRevision:0,decision:"PROMISE_APPEARANCE",
    playerId:outsiderId}) as {status:string;result:{status:string}};
  assert.equal(done.status,"APPLIED");assert.equal(done.result.status,"PROMISED");
  const replay=await dispatchCardRpc(context,"backstageDecision",
   {worldId,promotionId,showId,conversationId,
    requestId:"promise-"+id,expectedRevision:0,decision:"PROMISE_APPEARANCE"});
  assert.equal((replay as {status:string}).status,"REPLAYED");
  const second=await readPortablePersonaWorkspace(db.pool,{...scope,personId:
   inbox.roster.find(x=>x.personId!==inbox.personId)!.personId});
  const answered=await dispatchCardRpc(context,"backstageDecision",
   {worldId,promotionId,showId,conversationId:second.conversations[0]!.conversationId,
    requestId:"second-"+id,expectedRevision:1,decision:"PROMISE_APPEARANCE"});
  assert.equal((answered as {status:string}).status,"APPLIED");
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week) VALUES($1,$2,$3,1,2)",
    [worldId,showId,promotionId]);
   await tx.query("INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload) VALUES($1,$2,$3,1,'MATCH',$4::jsonb)",
    [worldId,showId,"slot-"+id,JSON.stringify({participants:[
     {personId:inbox.personId,contractId:inbox.personId===one?contract1:contract2}]})]);
   await tx.query("INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest) VALUES($1,$2,$3,1,2,$4,60,'{}'::jsonb,$5)",
    [worldId,promotionId,showId,"res-"+id,"a".repeat(64)]);
   await tx.query("INSERT INTO ppw_completed_show_matches(world_id,show_id,match_id,position,crowd_response,actual_finish,actual_winner_side) VALUES($1,$2,$3,1,60,'PIN','A')",
    [worldId,showId,"slot-"+id]);
  });
  const promiseBook=await readBackstagePromiseBook(db.pool,{...scope,view:"OUTSTANDING"});
  assert.deepEqual(promiseBook.entries.find(p=>p.personId===inbox.personId)?.bookingFocus,{
   personId:inbox.personId,name:"First Worker",decision:"PROMISE_APPEARANCE",title:null,showId,
  });
  await assert.rejects(readBackstagePromiseBook(db.pool,{...scope,playerId:outsiderId,view:"OUTSTANDING"}),/denied/);
  // MPR11.9 3.6b: a close friend of both workers is on the roster. Only the
  // broken promise ripples to them.
  const friend="friend-"+id;
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("INSERT INTO ppw_people(world_id,person_id,name,booking_division,popularity,recognition,morale,momentum) VALUES($1,$2,'Close Friend','MEN',30,20,40,10)",[worldId,friend]);
   await tx.query("INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,family,status,remaining_dates,expires_week_index) VALUES($1,$2,$3,$4,'EXCLUSIVE','SIGNED',NULL,52)",
    [worldId,"cf-"+id,friend,promotionId]);
   for(const other of [one,two]){
    const [a,b]=[friend,other].sort();
    await tx.query("INSERT INTO ppw_wrestler_relationships(world_id,person_a_id,person_b_id,affinity) VALUES($1,$2,$3,60)",[worldId,a,b]);
   }
  });
  const settled=await withWorldTransaction(db.pool,tx=>settleBackstagePromises(tx,worldId,3));
  assert.equal(settled.settled,2);
  const rippled=await read<{trust:number;morale:number}>(`SELECT t.trust,p.morale FROM ppw_people p
   JOIN ppw_backstage_promotion_trust t ON t.world_id=p.world_id AND t.person_id=p.person_id
   WHERE p.world_id=$1 AND p.person_id=$2`,[worldId,friend]);
  assert.deepEqual(rippled,[{trust:49,morale:39}]);
  await withWorldTransaction(db.pool,tx=>tx.query("UPDATE ppw_people SET status='RETIRED' WHERE world_id=$1 AND person_id=$2",[worldId,friend]));
  const statuses=await read<{person_id:string;status:string}>(
   "SELECT person_id,status FROM ppw_backstage_requests WHERE world_id=$1",[worldId]);
  assert.equal(statuses.find(x=>x.person_id===inbox.personId)!.status,"FULFILLED");
  assert.equal(statuses.find(x=>x.person_id!==inbox.personId)!.status,"BROKEN");
  const trust=()=>read<{person_id:string;trust:number}>(
   "SELECT person_id,trust FROM ppw_backstage_promotion_trust WHERE world_id=$1 ORDER BY person_id",[worldId]);
  const known=await trust();
  assert.equal(known.find(x=>x.person_id===inbox.personId)!.trust,52);
  const brokenId=inbox.personId===one?two:one;
  assert.equal(known.find(x=>x.person_id===brokenId)!.trust,47);
  const readMorale=()=>read<{person_id:string;morale:number}>(
   "SELECT person_id,morale FROM ppw_people WHERE world_id=$1 ORDER BY person_id",[worldId]);
  const morale=await readMorale();
  assert.equal(morale.find(x=>x.person_id===inbox.personId)!.morale,22);
  assert.equal(morale.find(x=>x.person_id===brokenId)!.morale,20);
  assert.equal((await withWorldTransaction(db.pool,tx=>settleBackstagePromises(tx,worldId,4))).settled,0);
  assert.deepEqual(await trust(),known);
  assert.deepEqual(await readMorale(),morale);
  const last=await readPortablePersonaWorkspace(db.pool,scope);
  assert.equal(last.conversations[0]!.status,"FULFILLED");
  // A wrestler-initiated creative request is fulfilled only by an authored,
  // actually completed promo/angle. A match cannot satisfy that promise.
  await withWorldTransaction(db.pool,tx=>tx.query(
   "UPDATE ppw_people SET morale=65,momentum=42,recognition=80 WHERE world_id=$1 AND person_id=$2",
   [worldId,inbox.personId]));
  const again=await withWorldTransaction(db.pool,tx=>publishBackstageRequests(tx,worldId,9));
  assert.equal(again.newMessages,1);
  await withWorldTransaction(db.pool,tx=>tx.query(
   "UPDATE ppw_worlds SET week=10 WHERE world_id=$1",[worldId]));
  const creative=(await readPortablePersonaWorkspace(db.pool,scope)).conversations.at(-1)!;
  assert.equal(creative.kind,"CREATIVE");
  const replied=await dispatchCardRpc(context,"backstageDecision",
   {worldId,promotionId,showId,conversationId:creative.conversationId,
    requestId:"creative-"+id,expectedRevision:2,decision:"PROMISE_SEGMENT"});
  assert.equal((replied as {status:string}).status,"APPLIED");
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week) VALUES($1,$2,$3,1,10)",
    [worldId,"creative-show-"+id,promotionId]);
   await tx.query("INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload) VALUES($1,$2,$3,1,'SEGMENT',$4::jsonb)",
    [worldId,"creative-show-"+id,"creative-slot-"+id,
     JSON.stringify({participants:[{personId:inbox.personId,contractId:
      inbox.personId===one?contract1:contract2}]})]);
   await tx.query("INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest) VALUES($1,$2,$3,1,10,$4,60,'{}'::jsonb,$5)",
    [worldId,promotionId,"creative-show-"+id,"creative-resolution-"+id,"b".repeat(64)]);
   await tx.query("INSERT INTO ppw_completed_show_segments(world_id,show_id,slot_id,position,kind,authored_outcome,crowd_response) VALUES($1,$2,$3,1,'PROMO','HAPPENS',60)",
    [worldId,"creative-show-"+id,"creative-slot-"+id]);
  });
  assert.equal((await withWorldTransaction(db.pool,tx=>settleBackstagePromises(tx,worldId,9))).settled,1);
  const final=(await readPortablePersonaWorkspace(db.pool,scope)).conversations.at(-1)!;
  assert.equal(final.status,"FULFILLED");
  assert.equal(final.trustDelta,0,"A repeat kept promise still closes within the reward cooldown");
  assert.deepEqual(await trust(),known);
  assert.equal((await readMorale()).find(x=>x.person_id===inbox.personId)!.morale,65);
  const archive=await dispatchCardRpc(context,"backstageArchive",
   {worldId,promotionId,showId,personId:inbox.personId,archived:true});
  assert.equal((archive as {archivedThroughWeekIndex:number}).archivedThroughWeekIndex,9);
  assert.equal((await readPortablePersonaWorkspace(db.pool,scope)).roster
   .find(x=>x.personId===inbox.personId)?.latestIncoming?.archived,true);
  await assert.rejects(dispatchCardRpc({pool:db.pool,actor:{playerId:outsiderId}},
   "backstageArchive",{worldId,promotionId,showId,personId:inbox.personId,
    archived:false}),/unavailable/);
  await dispatchCardRpc(context,"backstageArchive",
   {worldId,promotionId,showId,personId:inbox.personId,archived:false});
  assert.equal((await readPortablePersonaWorkspace(db.pool,scope)).roster
   .find(x=>x.personId===inbox.personId)?.latestIncoming?.archived,false);
  await dispatchCardRpc(context,"backstageArchive",
   {worldId,promotionId,showId,personId:inbox.personId,archived:true});
  // New conversation revives a thread without polling or an archive reset.
  await withWorldTransaction(db.pool,tx=>tx.query(
   "INSERT INTO ppw_backstage_requests(world_id,request_id,promotion_id,person_id,kind,created_week_index) VALUES($1,$2,$3,$4,'CREATIVE',20)",
   [worldId,"reopened-"+id,promotionId,inbox.personId]));
  assert.equal((await readPortablePersonaWorkspace(db.pool,scope)).roster
   .find(x=>x.personId===inbox.personId)?.latestIncoming?.archived,false);
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_wrestler_relationships","ppw_backstage_thread_archives","ppw_backstage_promotion_trust","ppw_backstage_requests","ppw_completed_show_matches",
    "ppw_completed_show_segments","ppw_completed_shows","ppw_card_slots",
    "ppw_booking_drafts","ppw_ledger_events","ppw_command_receipts",
    "ppw_contracts","ppw_people","ppw_promotion_controls",
    "ppw_memberships","ppw_promotions"])
    await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=ANY($1::text[])",
    [[playerId,outsiderId]]);
   await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[worldId]);
  }).finally(()=>db.close());
 }
});

test("Backstage character pitch uses four cold completed matches and never automatically edits gimmicks",
 {skip:!url?"No disposable PostgreSQL":false},async()=>{
 const db=postgresPool(url!,3),key=randomUUID();
 const worldId="gimmick-"+key,promotionId="promotion-"+key,
  playerId="booker-"+key,personId="worker-"+key,contractId="contract-"+key;
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Creative concern",seed:64,rulesetVersion:"test"});
   await addPromotion(tx,worldId,{id:promotionId,name:"The promotion",tier:"LOCAL"});
   await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[playerId]);
   await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",
    [worldId,playerId]);
   await tx.query("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id) VALUES($1,$2,$3)",
    [worldId,playerId,promotionId]);
   await tx.query("INSERT INTO ppw_people(world_id,person_id,name,booking_division,popularity,recognition,morale,momentum) VALUES($1,$2,'Wrestler','MEN',35,30,70,70)",
    [worldId,personId]);
   await tx.query("INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,family,status,remaining_dates,expires_week_index) VALUES($1,$2,$3,$4,'EXCLUSIVE','SIGNED',NULL,52)",
    [worldId,contractId,personId,promotionId]);
   for(let week=3;week<=6;week++){
    const showId="show-"+week+"-"+key,slotId="match-"+week+"-"+key;
    await tx.query("INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week) VALUES($1,$2,$3,1,$4)",
     [worldId,showId,promotionId,week]);
    await tx.query("INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload) VALUES($1,$2,$3,1,'MATCH',$4::jsonb)",
     [worldId,showId,slotId,JSON.stringify({participants:[{personId,contractId}]})]);
    await tx.query("INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest) VALUES($1,$2,$3,1,$4,$5,42,'{}'::jsonb,$6)",
     [worldId,promotionId,showId,week,"res-"+showId,"d".repeat(64)]);
    await tx.query("INSERT INTO ppw_completed_show_matches(world_id,show_id,match_id,position,crowd_response,actual_finish,actual_winner_side) VALUES($1,$2,$3,1,42,'PIN','A')",
     [worldId,showId,slotId]);
   }
   await tx.query("UPDATE ppw_worlds SET week=10 WHERE world_id=$1",[worldId]);
  });
  assert.equal((await withWorldTransaction(db.pool,tx=>publishBackstageRequests(tx,worldId,9))).newMessages,1);
  const scope={worldId,promotionId,playerId};
  const thread=(await readPortablePersonaWorkspace(db.pool,scope)).conversations[0]!;
  assert.equal(thread.kind,"GIMMICK_PITCH");
  assert.equal(thread.observedMatchShows,4);
  assert.equal(thread.averageCrowd,42);
  assert.equal((await withWorldTransaction(db.pool,tx=>publishBackstageRequests(tx,worldId,9))).newMessages,0);
  const command={worldId,promotionId,showId:"ignored",
   conversationId:thread.conversationId,decision:"CONSIDER_REPACKAGE",
   requestId:"gimmick-choice-"+key,expectedRevision:0};
  const response=await dispatchCardRpc({pool:db.pool,actor:{playerId}},"backstageDecision",command);
  assert.equal((response as {status:string}).status,"APPLIED");
  const next=(await readPortablePersonaWorkspace(db.pool,scope)).conversations[0]!;
  assert.equal(next.status,"ANSWERED");
  assert.equal(next.decision,"CONSIDER_REPACKAGE");
  const count=await withWorldTransaction(db.pool,tx=>tx.query<{count:string}>(
   "SELECT count(*)::text AS count FROM ppw_portable_personas WHERE world_id=$1",[worldId]));
  assert.equal(Number(count[0]!.count),0,"Chat may not silently replace a wrestler's character");
  assert.equal((await dispatchCardRpc({pool:db.pool,actor:{playerId}},
   "backstageDecision",command) as {status:string}).status,"REPLAYED");
  await withWorldTransaction(db.pool,async tx=>{
   for(let week=36;week<=38;week++){
    const showId="cold-promo-"+week+"-"+key,slotId="promo-"+week+"-"+key;
    await tx.query("INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week) VALUES($1,$2,$3,1,$4)",[worldId,showId,promotionId,week]);
    await tx.query("INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload) VALUES($1,$2,$3,0,'SEGMENT',jsonb_build_object('actorIds',jsonb_build_array($4::text)))",[worldId,showId,slotId,personId]);
    await tx.query("INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest) VALUES($1,$2,$3,1,$4,$5,45,'{}'::jsonb,$6)",[worldId,promotionId,showId,week,"res-"+showId,"d".repeat(64)]);
    await tx.query("INSERT INTO ppw_completed_show_segments(world_id,show_id,slot_id,position,kind,authored_outcome,crowd_response) VALUES($1,$2,$3,0,'PROMO','HAPPENS',45)",[worldId,showId,slotId]);
   }
   await tx.query("UPDATE ppw_worlds SET week=39 WHERE world_id=$1",[worldId]);
  });
  assert.equal((await withWorldTransaction(db.pool,tx=>publishBackstageRequests(tx,worldId,38))).newMessages,1);
  const second=(await readPortablePersonaWorkspace(db.pool,scope)).conversations.find(item=>item.status==="PENDING");
  assert.equal(second?.kind,"GIMMICK_PITCH");
  assert.equal(second?.observedMatchShows,3);
  assert.equal(second?.averageCrowd,45);
  assert.notEqual(second?.conversationId,thread.conversationId);
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_backstage_thread_archives","ppw_backstage_promotion_trust",
    "ppw_backstage_requests","ppw_completed_show_segments","ppw_completed_show_matches","ppw_completed_shows",
    "ppw_card_slots","ppw_booking_drafts","ppw_ledger_events","ppw_command_receipts",
    "ppw_contracts","ppw_people","ppw_promotion_controls","ppw_memberships",
    "ppw_promotions"])await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=$1",[playerId]);
   await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[worldId]);
  }).finally(()=>db.close());
 }
});
