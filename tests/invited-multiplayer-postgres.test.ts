import {strict as assert} from "node:assert";
import {randomBytes,randomUUID} from "node:crypto";
import test from "node:test";
import {postgresPool,withSqlClient} from "../src/db/postgres.js";
import {joinWorld} from "../src/db/membership-operations.js";
import {submitPromotionClaim} from "../src/db/promotion-commands.js";
import {authenticateWorldAccess,issueWorldInvitation,readInvitationAdministration,redeemWorldInvitation,
 revokeWorldAccess,setWorldCapacity,verifyWorldAccess} from "../src/db/invited-access.js";
import {prepareManualWeekContinuity,setSharedDarkWeekConsent,sharedWeekReadinessSql} from "../src/db/shared-dark-week.js";
import {withWorldTransaction,type TransactionPool} from "../src/db/transaction.js";
import {certifyAiWeeks,seedInvitedWorld} from "./fixtures/mpr9-world.js";

test("invited World preserves certified company assets, atomic seats and scoped consent",{skip:!process.env.PPW_NEON_TEST_URL,timeout:120_000},async()=>{
 const database=new URL(process.env.PPW_NEON_TEST_URL!);
 assert.ok(["postgres:","postgresql:"].includes(database.protocol)&&
  ["127.0.0.1","[::1]"].includes(database.hostname)&&/^\/ppw_test(?:_[a-z0-9_]+)?$/.test(database.pathname)&&
  !database.search&&!database.hash,"Use disposable loopback PostgreSQL");
 const db=postgresPool(database.href,6);
 const worldId="mpr9-"+randomUUID();
 const owner="owner-"+randomUUID();
 const manager="manager-"+randomUUID();
 const clock=async()=>Number((await withSqlClient(db.pool,tx=>tx.query<{revision:string}>(
  "SELECT revision FROM ppw_worlds WHERE world_id=$1",[worldId])))[0]?.revision);
 const scope=async(playerId:string)=>({worldId,playerId,requestId:randomUUID(),expectedRevision:await clock()});
 const entry=(playerId:string)=>({worldId,playerId});
 const key=()=>randomBytes(32).toString("hex");
 try{
  const companies=await seedInvitedWorld(db.pool,worldId);
  await certifyAiWeeks(db.pool,worldId);
  const claim=async(playerId:string,promotionId:string)=>{
   await joinWorld(db.pool,await scope(playerId));
   return submitPromotionClaim(db.pool,{...await scope(playerId),promotionId});
  };
  for(const [i,who] of [owner,manager].entries()){
   const result=await claim(who,companies[i]!.id);
   assert.equal(result.status,"APPLIED");
   assert.equal(result.result.claimed,true);
  }
  assert.equal((await readInvitationAdministration(db.pool,worldId,owner)).capacity,2);
  const third="waiting-"+randomUUID();
  const full=await claim(third,companies[2]!.id);
  assert.equal(full.status,"APPLIED");
  assert.equal(full.result.reason,"WORLD_FULL");
  await setWorldCapacity(db.pool,await scope(owner),5);
  const issue=async(label:string)=>{
   const input=await scope(owner);
   const invitation=await issueWorldInvitation(db.pool,input,{label});
   assert.ok("activation" in invitation);
   const secret=key();
   const results=await Promise.all([
    redeemWorldInvitation(db.pool,worldId,invitation.activation,secret),
    redeemWorldInvitation(db.pool,worldId,invitation.activation,key()),
    redeemWorldInvitation(db.pool,"wrong-world",invitation.activation,key()),
   ]);
   assert.equal(results.filter(Boolean).length,1);
   const access=results.find(Boolean)!;
   assert.equal((await issueWorldInvitation(db.pool,input,{label})).status,"REPLAYED");
   return access;
  };
  const expires=await issueWorldInvitation(db.pool,await scope(owner),{label:"Expires before activation"});
  assert.ok("activation" in expires);
  await withSqlClient(db.pool,tx=>tx.query(`
   UPDATE ppw_world_access SET activation_expires_at=clock_timestamp()-interval '1 second'
   WHERE world_id=$1 AND label='Expires before activation'`,[worldId]));
  assert.equal(await redeemWorldInvitation(db.pool,worldId,expires.activation,key()),null);
  assert.equal((await readInvitationAdministration(db.pool,worldId,owner)).invitations
   .find(invitation=>invitation.label==="Expires before activation")?.status,"EXPIRED");
  const guests=[await issue("Guest Three"),await issue("Guest Four"),await issue("Guest Five")];
  const waiting=await issue("Waiting");
  for(const guest of [...guests,waiting])await joinWorld(db.pool,await scope(guest.player_id));
  const company=companies[2]!.id;
  const snapshot=()=>withSqlClient(db.pool,tx=>tx.query(`
    SELECT p.cash,p.debt,p.name,
     (SELECT count(*) FROM ppw_contracts c WHERE c.world_id=p.world_id AND c.promotion_id=p.promotion_id AND c.status='SIGNED') AS signed,
     (SELECT count(*) FROM ppw_championships t WHERE t.world_id=p.world_id AND t.promotion_id=p.promotion_id) AS titles,
     (SELECT count(*) FROM ppw_completed_shows s WHERE s.world_id=p.world_id AND s.promotion_id=p.promotion_id) AS shows
    FROM ppw_promotions p WHERE p.world_id=$1 AND p.promotion_id=$2`,[worldId,company]));
  const original=await snapshot();
  assert.ok(Number(original[0]?.shows)>0);
  const [a,b]=await Promise.all(guests.slice(0,2).map(async guest=>({...await scope(guest.player_id),promotionId:company})));
  const raced=await Promise.all([submitPromotionClaim(db.pool,a!),submitPromotionClaim(db.pool,b!)]);
  assert.equal(raced.filter(result=>result.status==="APPLIED").length,1);
  const winner=raced[0]?.status==="APPLIED"?guests[0]!:guests[1]!;
  const runnerUp=raced[0]?.status==="APPLIED"?guests[1]!:guests[0]!;
  const winningInput=raced[0]?.status==="APPLIED"?a!:b!;
  assert.equal((await submitPromotionClaim(db.pool,winningInput)).status,"REPLAYED");
  await assert.rejects(submitPromotionClaim(db.pool,{...winningInput,promotionId:companies[3]!.id}),/Request ID collision/);
  await submitPromotionClaim(db.pool,{...await scope(runnerUp.player_id),promotionId:companies[3]!.id});
  await submitPromotionClaim(db.pool,{...await scope(guests[2]!.player_id),promotionId:companies[4]!.id});
  assert.deepEqual(await snapshot(),original,"The company changed controller without reseeding assets");
  await withSqlClient(db.pool,tx=>tx.query(`
   INSERT INTO ppw_booking_drafts(world_id,promotion_id,draft_id,year,week,status,lock_ready_fingerprint,lock_ready_by_player_id)
   VALUES($1,$2,'handover-card',1,2,'DRAFT',repeat('a',64),$3)`,[worldId,company,winner.player_id]));
  const {readPortablePersonaWorkspace}=await import("../src/db/portable-persona-workspace.js");
  const [contact]=await withSqlClient(db.pool,tx=>tx.query<{person_id:string}>(`
   SELECT c.person_id FROM ppw_contracts c JOIN ppw_people p USING(world_id,person_id)
   WHERE c.world_id=$1 AND c.promotion_id=$2 AND c.status='SIGNED' AND p.status='ACTIVE'
    AND 1 BETWEEN c.start_week_index AND c.expires_week_index ORDER BY c.person_id LIMIT 1`,[worldId,company]));
  assert.ok(contact);
  const formerReply="Private predecessor conversation fixture";
  await withSqlClient(db.pool,tx=>tx.query(`
   INSERT INTO ppw_backstage_requests(world_id,request_id,promotion_id,person_id,kind,created_week_index,
    status,decision,responded_week_index,due_week_index,editorial_reply_text,editorial_reply_week_index)
   VALUES($1,'private-predecessor-reply',$2,$3,'MORALE',0,'ANSWERED','TALK',1,NULL,$4,1),
    ($1,'enduring-booking-promise',$2,$3,'MORALE',1,'PROMISED','PROMISE_APPEARANCE',1,3,NULL,NULL)`,
   [worldId,company,contact.person_id,formerReply]));
  const backstage=(playerId:string)=>readPortablePersonaWorkspace(db.pool,{worldId,promotionId:company,
   playerId,personId:contact.person_id});
  assert.ok(JSON.stringify(await backstage(winner.player_id)).includes(formerReply));
  const suspensionTarget={self:true as const,expectedGeneration:winner.generation};
  const suspended=await revokeWorldAccess(db.pool,await scope(winner.player_id),suspensionTarget);
  assert.equal(suspended.result.transferPending,true);
  assert.equal(await verifyWorldAccess(db.pool,entry(winner.player_id),winner.generation,false),false);
  assert.equal((await readInvitationAdministration(db.pool,worldId,owner)).managers,5);
  await withSqlClient(db.pool,tx=>tx.query(`
   UPDATE ppw_booking_drafts SET lock_ready_fingerprint=NULL,lock_ready_by_player_id=NULL
   WHERE world_id=$1 AND draft_id='handover-card'`,[worldId]));
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`INSERT INTO ppw_programmes(world_id,promotion_id,programme_id,status,repetition,started_week_index)
    VALUES($1,$2,'handover-programme','ACTIVE',0,1)`,[worldId,company]);
   await tx.query(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
    VALUES($1,'handover-card','linked-match',0,'MATCH','{}'),
     ($1,'handover-card','linked-segment',1,'SEGMENT','{}')`,[worldId]);
   await tx.query(`INSERT INTO ppw_programme_match_activities(world_id,promotion_id,programme_id,draft_id,slot_id,kind)
    VALUES($1,$2,'handover-programme','handover-card','linked-match','MATCH'),
     ($1,$2,'handover-programme','handover-card','linked-segment','SEGMENT')`,[worldId,company]);
  });
  await withSqlClient(db.pool,tx=>tx.query(`
   INSERT INTO ppw_delegated_contract_renewals
    (world_id,request_id,promotion_id,owner_player_id,contract_id,source_start_week_index,
     created_week_index,strategy,max_weekly_guarantee,max_appearance_fee)
   SELECT world_id,'pending-handover-renewal',promotion_id,$3,contract_id,start_week_index,
    1,'EXISTING_TERMS',10000,1000
   FROM ppw_contracts WHERE world_id=$1 AND promotion_id=$2 AND status='SIGNED'
   ORDER BY contract_id LIMIT 1`,[worldId,company,winner.player_id]));
  const failingCleanup:TransactionPool={async connect(){
   const connection=await db.pool.connect();
   return {
    release:()=>connection.release(),
    async query<T extends Record<string,unknown>>(sql:string,params:readonly unknown[]){
     if(sql.startsWith("DELETE FROM ppw_booking_drafts"))throw new Error("Disposable cleanup failure");
     return connection.query<T>(sql,params);
    },
   };
  }};
  const deferred=await revokeWorldAccess(failingCleanup,await scope(winner.player_id),suspensionTarget);
  assert.equal(deferred.result.transferPending,true);
  assert.equal(await verifyWorldAccess(db.pool,entry(winner.player_id),winner.generation,false),false);
  assert.equal((await readInvitationAdministration(db.pool,worldId,owner)).managers,5);
  const finalized=await revokeWorldAccess(db.pool,await scope(winner.player_id),suspensionTarget);
  assert.equal(finalized.status,"REPLAYED");
  assert.equal(finalized.result.transferPending,false);
  assert.equal((await withSqlClient(db.pool,tx=>tx.query(`
   SELECT slot_id FROM ppw_programme_match_activities WHERE world_id=$1 AND draft_id='handover-card'`,
   [worldId]))).length,0);
  assert.deepEqual(await withSqlClient(db.pool,tx=>tx.query(
   "SELECT status FROM ppw_delegated_contract_renewals WHERE world_id=$1 AND request_id='pending-handover-renewal'",
   [worldId])),[{status:"WITHDRAWN"}],"A player who reclaims cannot revive a queued renewal from the prior tenure");
  assert.equal(await verifyWorldAccess(db.pool,entry(winner.player_id),winner.generation,false),false);
  assert.equal((await readInvitationAdministration(db.pool,worldId,owner)).managers,4);
  assert.equal((await withSqlClient(db.pool,tx=>tx.query<{mode:string;drafts:number}>(`
   SELECT management_mode AS mode,(SELECT count(*)::integer FROM ppw_booking_drafts
    WHERE world_id=$1 AND draft_id='handover-card') AS drafts FROM ppw_promotions WHERE world_id=$1 AND promotion_id=$2`,
   [worldId,company])))[0]?.drafts,0);
  assert.deepEqual(await snapshot(),original);
  const register=await readInvitationAdministration(db.pool,worldId,owner);
  const record=register.invitations.find(invite=>invite.status==="REVOKED")!;
  assert.ok(record);
  await submitPromotionClaim(db.pool,{...await scope(waiting.player_id),promotionId:company});
  const successorThread=JSON.stringify(await backstage(waiting.player_id));
  assert.ok(!successorThread.includes(formerReply)&&!successorThread.includes("private-predecessor-reply"));
  assert.ok(successorThread.includes("enduring-booking-promise"));
  assert.deepEqual(await withSqlClient(db.pool,tx=>tx.query(`
   SELECT decision,editorial_reply_text,handover_private FROM ppw_backstage_requests
   WHERE world_id=$1 AND request_id='private-predecessor-reply'`,[worldId])),
  [{decision:"TALK",editorial_reply_text:formerReply,handover_private:true}]);
  const reissue=await issueWorldInvitation(db.pool,await scope(owner),{id:record.id});
  assert.ok("activation" in reissue);
  const privateKey=key();
  const renewed=await redeemWorldInvitation(db.pool,worldId,reissue.activation,privateKey);
  assert.equal(renewed?.player_id,winner.player_id);
  assert.equal(await verifyWorldAccess(db.pool,entry(winner.player_id),winner.generation,false),false);
  assert.deepEqual(await authenticateWorldAccess(db.pool,worldId,privateKey),renewed);
  const rejoin=await claim(winner.player_id,company);
  assert.equal(rejoin.status,"APPLIED");
  assert.equal(rejoin.result.reason,"PROMOTION_TAKEN");

  // Match the new electorate with an unscheduled exceptional absence. Raw
  // fixture writes establish the test conditions, never enable a scheduler.
  await withSqlClient(db.pool,tx=>tx.query(`
   UPDATE ppw_promotions SET event_cadence_weeks=1 WHERE world_id=$1 AND takeover_eligibility='STANDARD'`,[worldId]));
  const remaining=[owner,manager,waiting.player_id,runnerUp.player_id,guests[2]!.player_id];
  const target=companies[0]!.id;
  const controlled=[companies[0]!.id,companies[1]!.id,company,companies[3]!.id,companies[4]!.id];
  await withSqlClient(db.pool,tx=>tx.query(`
   UPDATE ppw_promotion_controls SET ai_head_booker=true WHERE world_id=$1 AND promotion_id<>$2 AND active`,[worldId,target]));
  const vote=async(index:number,approve=true)=>setSharedDarkWeekConsent(db.pool,{
   ...await scope(remaining[index]!),promotionId:controlled[index]!,targetPromotionId:target,approve});
  const prepare=()=>withWorldTransaction(db.pool,tx=>prepareManualWeekContinuity(tx,worldId,1,2));
  // Without every approval the Right Hand covers the show, so nothing goes dark.
  const covered=async(message:string)=>{await prepare();assert.deepEqual(await withSqlClient(db.pool,tx=>tx.query(
   "SELECT promotion_id FROM ppw_playtest_dark_weeks WHERE world_id=$1 AND week=2",[worldId])),[],message);};
  await withSqlClient(db.pool,tx=>tx.query(`
   INSERT INTO ppw_booking_drafts(world_id,promotion_id,draft_id,year,week)
   VALUES($1,$2,'unconfirmed-creative',1,2)`,[worldId,target]));
  for(let index=1;index<5;index++)await vote(index);
  await covered("The affected owner must consent");
  await vote(0);await vote(1,false);
  await covered("A withdrawn vote no longer counts");
  await vote(1);
  await withSqlClient(db.pool,tx=>tx.query(`
   UPDATE ppw_booking_drafts SET revision=revision+1 WHERE world_id=$1 AND draft_id='unconfirmed-creative'`,[worldId]));
  await covered("An edit invalidates approvals for the earlier draft");
  for(let index=0;index<5;index++)await vote(index);
  const ready=await withSqlClient(db.pool,tx=>tx.query<{promotionId:string;approvals:number}>(
   sharedWeekReadinessSql("$1","$2","$3","$4"),[worldId,1,2,owner]));
  assert.equal(ready.length,5);assert.equal(ready.find(row=>row.promotionId===target)?.approvals,5);
  assert.deepEqual(await withSqlClient(db.pool,tx=>tx.query(
   "SELECT phase,week FROM ppw_worlds WHERE world_id=$1",[worldId])),[{phase:"OPEN",week:2}]);
  await prepare();
  assert.deepEqual(await withSqlClient(db.pool,tx=>tx.query(
   "SELECT promotion_id FROM ppw_playtest_dark_weeks WHERE world_id=$1",[worldId])),[{promotion_id:target}]);
 }finally{await db.close();}
});

test("a suspended manager's confirmed cards certify through an intervening off-week",{
 skip:!process.env.PPW_NEON_TEST_URL,
 timeout:120_000,
},async()=>{
 const database=new URL(process.env.PPW_NEON_TEST_URL!);
 assert.ok(["postgres:","postgresql:"].includes(database.protocol)&&
  ["127.0.0.1","[::1]"].includes(database.hostname)&&/^\/ppw_test(?:_[a-z0-9_]+)?$/.test(database.pathname)&&
  !database.search&&!database.hash,"Use disposable loopback PostgreSQL");
 const {dispatchCardRpc}=await import("../src/web/card-rpc.js");
 const {driveWorldResolution}=await import("../src/db/world-resolution-pipeline.js");
 const {lockWorldWeek}=await import("../src/db/world-lock.js");
 const db=postgresPool(database.href,5);
 const worldId="mpr91-frozen-"+randomUUID();
 const owners=[worldId+"-operator",worldId+"-departing"];
 const state=async()=>(await withSqlClient(db.pool,tx=>tx.query<{revision:string;week:number;phase:string}>(
  "SELECT revision,week,phase FROM ppw_worlds WHERE world_id=$1",[worldId])))[0]!;
 const command=async(playerId:string)=>({worldId,playerId,requestId:randomUUID(),
  expectedRevision:Number((await state()).revision)});
 const knownCards:string[]=[];
 try{
  const companies=await seedInvitedWorld(db.pool,worldId,{synthetic:true});
  await certifyAiWeeks(db.pool,worldId);
  for(const [i,playerId] of owners.entries()){
   await joinWorld(db.pool,await command(playerId));
   const promotionId=companies[i]!.id;
   const claim=await submitPromotionClaim(db.pool,{...await command(playerId),promotionId});
   assert.equal(claim.status,"APPLIED");
   assert.equal(claim.result.claimed,true);
   const card=(method:string,fields:Record<string,unknown>={})=>
    dispatchCardRpc({pool:db.pool,actor:{playerId}},method,{worldId,promotionId,...fields});
   const apply=async<T>(method:string,fields:Record<string,unknown>)=>{
    const result=await card(method,{...await command(playerId),...fields}) as unknown as {status:string;result:T};
    assert.equal(result.status,"APPLIED",method);
    return result.result;
   };
   const planner=await card("planner") as {venues:{home:boolean;marketId:string;venueId:string}[];
    weeks:{week:number;scheduled:{eventType:string;seriesId:string}[]}[]};
   const venue=planner.venues.find(v=>v.home)??planner.venues[0]!;
   // Pre-confirm both cards with separate casts. An injury on the first
   // card cannot make the second card's cast unavailable during suspension.
   const booked=new Set<string>();
   for(const week of [3,5]){
    const regular=planner.weeks.find(w=>w.week===week)?.scheduled.find(s=>s.eventType==="REGULAR");
    assert.ok(regular,"Fixture has a regular booking in week "+week);
    const {draftId}=await apply<{draftId:string}>("planShow",{year:1,week,day:i===0?2:4,
     marketId:venue.marketId,venueId:venue.venueId,ticketStrategy:"STANDARD",eventType:"REGULAR",showSeriesId:regular.seriesId});
    const talent=await card("talent",{showId:draftId}) as {talent:{available:boolean;guest?:boolean;
     personId:string;contractId:string;division:string}[]};
    const participants=talent.talent.filter(p=>p.available&&!p.guest&&p.division==="MEN"&&!booked.has(p.personId))
     .slice(0,2).map(({personId,contractId})=>({personId,contractId}));
    assert.equal(participants.length,2);
    for(const participant of participants)booked.add(participant.personId);
    await apply("save",{showId:draftId,runningOrder:["main"],segments:[],matches:[{slotId:"main",payload:{
     matchType:"SINGLES",family:"INDIVIDUAL",participants,scriptedWinnerSide:"A",plannedFinish:"CLEAN_PIN",
     sides:participants.map((p,k)=>({sideId:k?"B":"A",participants:[p]})),plannedLengthMinutes:14,
    }}]});
    await apply("ready",{showId:draftId,confirmReadyToRun:true});
    if(i===1)knownCards.push(draftId);
   }
  }
  const departing=owners[1]!,company=companies[1]!.id;
  const suspended=await revokeWorldAccess(db.pool,{worldId,playerId:departing},{self:true,expectedGeneration:0});
  assert.equal(suspended.result.transferPending,true);
  assert.equal(await verifyWorldAccess(db.pool,{worldId,playerId:departing},0,true),false);
  for(const week of [2,3,4,5]){
   const lock=await lockWorldWeek(db.pool,{worldId,expectedRevision:Number((await state()).revision),
    requestId:"frozen-lock-"+week,manualPreview:true,checkPlayerReadiness:true});
   assert.equal(lock.status,"APPLIED");
   let published=false;
   for(let step=0;step<12;step++){
    const run=await driveWorldResolution(db.pool,{worldId,resolutionId:"frozen-resolution-"+week,maxStages:6,manualRecovery:true});
    assert.notEqual(run.status,"BLOCKED","Week "+week+": "+run.blockers.join(","));
    if(run.status==="PUBLISHED"){published=true;break;}
   }
   assert.ok(published);
   const snapshot=await withSqlClient(db.pool,tx=>tx.query(`
    SELECT s.transfer_pending, c.active FROM ppw_account_suspensions s JOIN ppw_promotion_controls c
    USING(world_id,player_id) WHERE s.world_id=$1 AND s.player_id=$2 AND c.promotion_id=$3`,
    [worldId,departing,company]));
   assert.deepEqual(snapshot,[{transfer_pending:week<5,active:week<5}]);
  }
  const certified=await withSqlClient(db.pool,tx=>tx.query<{show_id:string;week:number}>(`
   SELECT show_id,week FROM ppw_completed_shows WHERE world_id=$1 AND show_id=ANY($2::text[]) ORDER BY week`,
   [worldId,knownCards]));
  assert.deepEqual(certified,knownCards.map((show_id,i)=>({show_id,week:3+i*2})));
  assert.equal((await state()).week,6);
  assert.equal(await verifyWorldAccess(db.pool,{worldId,playerId:departing},0,true),false);
 }finally{await db.close();}
});

test("signed profile writes commit before suspension or roll back",{
 skip:!process.env.PPW_NEON_TEST_URL,
},async()=>{
 const database=new URL(process.env.PPW_NEON_TEST_URL!);
 assert.ok(["postgres:","postgresql:"].includes(database.protocol)&&
  ["127.0.0.1","[::1]"].includes(database.hostname)&&/^\/ppw_test(?:_[a-z0-9_]+)?$/.test(database.pathname)&&
  !database.search&&!database.hash,"Use disposable loopback PostgreSQL");
 const {saveOwnerDisplayName,getOwnerDisplayName}=await import("../src/db/owner-identities.js");
 const {createWorld}=await import("../src/db/world-operations.js");
 const {AccessChanged,requireCurrentAccess,signedAccessPool}=await import("../src/db/world-access-authorization.js");
 const db=postgresPool(database.href,4);
 const worldId="mpr91-profile-"+randomUUID(),playerId=worldId+"-manager";
 const actor={worldId,playerId,configured:true,generation:0};
 let release=()=>{};
 let waiting=()=>{};
 const releasePromise=new Promise<void>(resolve=>{release=resolve;});
 const waitingPromise=new Promise<void>(resolve=>{waiting=resolve;});
 try{
  await withWorldTransaction(db.pool,tx=>createWorld(tx,{id:worldId,name:"Profile commit fixture",seed:7,rulesetVersion:"test"}));
  const initial=await withSqlClient(db.pool,tx=>requireCurrentAccess(tx,actor));
  const current=signedAccessPool(db.pool,actor,initial);
  await saveOwnerDisplayName(current,playerId,"Committed Manager");
  const delayed:TransactionPool={async connect(){
   const connection=await db.pool.connect();
   return {
    release:()=>connection.release(),
    async query<T extends Record<string,unknown>>(sql:string,params:readonly unknown[]){
     if(sql.includes("INSERT INTO ppw_player_profiles")){
      waiting();
      await releasePromise;
     }
     return connection.query<T>(sql,params);
    },
   };
  }};
  const write=assert.rejects(saveOwnerDisplayName(signedAccessPool(delayed,actor,initial),
   playerId,"Pending Manager"),AccessChanged);
  await waitingPromise;
  const suspended=await revokeWorldAccess(db.pool,actor,{self:true,expectedGeneration:0});
  assert.equal(suspended.status,"APPLIED");
  assert.equal(await verifyWorldAccess(db.pool,actor,0,true),false);
  release();
  await write;
  assert.equal(await getOwnerDisplayName(db.pool,playerId),"Committed Manager");
 }finally{
  release();
  await db.close();
 }
});
