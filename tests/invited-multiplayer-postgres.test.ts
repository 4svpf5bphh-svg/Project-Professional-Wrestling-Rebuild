import {strict as assert} from "node:assert";
import {randomBytes,randomUUID} from "node:crypto";
import test from "node:test";
import {postgresPool,withSqlClient} from "../src/db/postgres.js";
import {joinWorld} from "../src/db/membership-operations.js";
import {submitPromotionClaim} from "../src/db/promotion-commands.js";
import {authenticateWorldAccess,issueWorldInvitation,readInvitationAdministration,redeemWorldInvitation,
 revokeWorldAccess,setWorldCapacity,verifyWorldAccess} from "../src/db/invited-access.js";
import {prepareManualWeekContinuity,setSharedDarkWeekConsent,sharedWeekReadinessSql} from "../src/db/shared-dark-week.js";
import {withWorldTransaction} from "../src/db/transaction.js";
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
  const suspensionTarget={self:true as const,expectedGeneration:winner.generation};
  const suspended=await revokeWorldAccess(db.pool,await scope(winner.player_id),suspensionTarget);
  assert.equal(suspended.result.transferPending,true);
  assert.equal(await verifyWorldAccess(db.pool,entry(winner.player_id),winner.generation,false),false);
  assert.equal((await readInvitationAdministration(db.pool,worldId,owner)).managers,5);
  await withSqlClient(db.pool,tx=>tx.query(`
   UPDATE ppw_booking_drafts SET lock_ready_fingerprint=NULL,lock_ready_by_player_id=NULL
   WHERE world_id=$1 AND draft_id='handover-card'`,[worldId]));
  await withSqlClient(db.pool,tx=>tx.query(`
   INSERT INTO ppw_delegated_contract_renewals
    (world_id,request_id,promotion_id,owner_player_id,contract_id,source_start_week_index,
     created_week_index,strategy,max_weekly_guarantee,max_appearance_fee)
   SELECT world_id,'pending-handover-renewal',promotion_id,$3,contract_id,start_week_index,
    1,'EXISTING_TERMS',10000,1000
   FROM ppw_contracts WHERE world_id=$1 AND promotion_id=$2 AND status='SIGNED'
   ORDER BY contract_id LIMIT 1`,[worldId,company,winner.player_id]));
  const finalized=await revokeWorldAccess(db.pool,await scope(winner.player_id),suspensionTarget);
  assert.equal(finalized.status,"REPLAYED");
  assert.equal(finalized.result.transferPending,false);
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
  await withSqlClient(db.pool,tx=>tx.query(`
   INSERT INTO ppw_booking_drafts(world_id,promotion_id,draft_id,year,week)
   VALUES($1,$2,'unconfirmed-creative',1,2)`,[worldId,target]));
  for(let index=1;index<5;index++)await vote(index);
  await assert.rejects(prepare(),/unfinished current-week show/,"The affected owner must consent");
  await vote(0);await vote(1,false);
  await assert.rejects(prepare(),/unfinished current-week show/,"A withdrawn vote no longer counts");
  await vote(1);
  await withSqlClient(db.pool,tx=>tx.query(`
   UPDATE ppw_booking_drafts SET revision=revision+1 WHERE world_id=$1 AND draft_id='unconfirmed-creative'`,[worldId]));
  await assert.rejects(prepare(),/unfinished current-week show/,"An edit invalidates approvals for the earlier draft");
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
