import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction,type TransactionPool} from "../src/db/transaction.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {setStaffContinuityAsActor} from "../src/api/world-service.js";
import {lockWorldWeek} from "../src/db/world-lock.js";
import {recordWeekContinuity} from "../src/db/week-continuity.js";
import {prepareDelegatedSameTermsRenewals} from "../src/db/staff-auto-renewals.js";
import {hireWorldTalentManager} from "../src/db/staff-employment.js";
import {MeasuredQuerySession} from "../src/db/query-meter.js";
const url=process.env.PPW_NEON_TEST_URL;

test("Consent-based Talent Manager proposes unchanged expiring deals once, without signing them",{
 skip:!url?"No disposable PostgreSQL":false
},async()=>{
 const id=randomUUID(),world="talent-manager-"+id,player="manager-"+id,
  promo="human-"+id,uncontrolled="other-"+id,db=postgresPool(url!,3);
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:world,name:"Delegated renewal",seed:6,rulesetVersion:"test"});
   await addPromotion(tx,world,{id:promo,name:"Managed",tier:"LOCAL"});
   await addPromotion(tx,world,{id:uncontrolled,name:"Unmanaged",tier:"LOCAL"});
   await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[player]);
   await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[world,player]);
   await tx.query("INSERT INTO ppw_promotion_controls(world_id,promotion_id,player_id) VALUES($1,$2,$3)",[world,promo,player]);
   await tx.query("UPDATE ppw_worlds SET week=11 WHERE world_id=$1",[world]);
   await tx.query("UPDATE ppw_promotions SET cash=100000 WHERE world_id=$1 AND promotion_id=$2",[world,promo]);
   await tx.query(`
    INSERT INTO ppw_people(world_id,person_id,name)
    VALUES($1,'a','Signed Wrestler'),($1,'b','Unmanaged Wrestler'),($1,'c','One Off')`,[world]);
   await tx.query(`
    INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,
      family,status,remaining_dates,start_week_index,expires_week_index,
      date_entitlement,weekly_guarantee,appearance_fee,role_expectation,creative_control)
    VALUES ($1,'a-contract','a',$2,'LIMITED_NON_EXCLUSIVE','SIGNED',2,0,12,6,4000,7000,'FEATURED','CONSULTATION'),
      ($1,'b-contract','b',$3,'LIMITED_NON_EXCLUSIVE','SIGNED',2,0,12,6,4000,7000,'FEATURED','CONSULTATION'),
      ($1,'c-contract','c',$2,'ONE_OFF','SIGNED',1,10,10,1,0,5000,'REGULAR','NONE')`,
    [world,promo,uncontrolled]);
  });
  const hired=await hireWorldTalentManager(db.pool,{worldId:world,
   promotionId:promo,playerId:player,requestId:"hire",expectedRevision:0,
   staffId:"staff-001"});
  assert.equal(hired.status,"APPLIED");
  const actor={pool:db.pool,actor:{playerId:player}};
  const consent=await setStaffContinuityAsActor(actor,{worldId:world,
   promotionId:promo,requestId:"manager-consent",expectedRevision:1,
   allowUnfinishedFallback:false,autoRenewSameTerms:true});
  assert.equal(consent.status,"APPLIED");
  await withWorldTransaction(db.pool,tx=>tx.query(
   "UPDATE ppw_worlds SET next_lock_at=clock_timestamp()-interval '1 second' WHERE world_id=$1",[world]));
  assert.equal((await lockWorldWeek(db.pool,{worldId:world,requestId:"lock",
   expectedRevision:2})).status,"APPLIED");
  const result=await recordWeekContinuity(db.pool,{worldId:world,
   requestId:"continuity",expectedRevision:3});
  assert.equal(result.status,"APPLIED");
  assert.equal((await recordWeekContinuity(db.pool,{worldId:world,
   requestId:"continuity",expectedRevision:3})).status,"REPLAYED");
  const proposals=await withWorldTransaction(db.pool,tx=>tx.query<{
   proposal_id:string;contract_id:string;promotion_id:string;
   status:string;created_week_index:number;
   proposed_terms:{family:string;termWeeks:number;dateEntitlement:number;
     weeklyGuarantee:number;appearanceFee:number;creativeControl:string}
  }>(`
   SELECT proposal_id,contract_id,promotion_id,status,created_week_index,proposed_terms
   FROM ppw_contract_renewal_proposals WHERE world_id=$1`,[world]));
  assert.equal(proposals.length,1);
  const p=proposals[0]!;
  assert.equal(p.contract_id,"a-contract");
  assert.equal(p.promotion_id,promo);
  assert.equal(p.status,"PENDING");
  assert.equal(p.created_week_index,10);
  assert.equal(p.proposed_terms.family,"LIMITED_NON_EXCLUSIVE");
  assert.equal(p.proposed_terms.termWeeks,13);
  assert.equal(p.proposed_terms.dateEntitlement,6);
  assert.equal(p.proposed_terms.weeklyGuarantee,4000);
  assert.equal(p.proposed_terms.appearanceFee,7000);
  assert.equal(p.proposed_terms.creativeControl,"CONSULTATION");
  const unchanged=await withWorldTransaction(db.pool,tx=>tx.query<{
   remaining_dates:number;expires_week_index:number
  }>("SELECT remaining_dates,expires_week_index FROM ppw_contracts WHERE world_id=$1 AND contract_id='a-contract'",[world]));
  assert.deepEqual(unchanged,[{remaining_dates:2,expires_week_index:12}]);
  const ledger=await withWorldTransaction(db.pool,tx=>tx.query<{
   payload:{proposalCount:number;scope:string}
  }>("SELECT payload FROM ppw_ledger_events WHERE world_id=$1 AND event_type='STAFF_SAME_TERMS_RENEWALS'",[world]));
  assert.deepEqual(ledger.map(x=>x.payload),
   [{proposalCount:1,scope:"CONSENTED_OWNER"}]);
  // Past implementations silently dropped the 201st eligible renewal.
  // Verify an entire promotion-sized batch is saved in one transaction.
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`
    INSERT INTO ppw_people(world_id,person_id,name)
    SELECT $1,'additional-'||g,'Talent '||g FROM generate_series(1,205) AS g
   `,[world]);
   await tx.query(`
    INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,
      family,status,remaining_dates,start_week_index,expires_week_index,
      date_entitlement,weekly_guarantee,appearance_fee,role_expectation,creative_control)
    SELECT $1,'contract-extra-'||g,'additional-'||g,$2,
     'LIMITED_NON_EXCLUSIVE','SIGNED',2,0,12,6,4000,7000,'FEATURED','CONSULTATION'
    FROM generate_series(1,205) AS g
   `,[world,promo]);
  });
  const batched=await withWorldTransaction(db.pool,tx=>
   prepareDelegatedSameTermsRenewals(tx,world,10));
  assert.equal(batched.proposed,205);
  assert.equal(batched.candidateCount,205);
  assert.equal(batched.reachedBatchCap,false);
  const repeats=await withWorldTransaction(db.pool,tx=>
   prepareDelegatedSameTermsRenewals(tx,world,10));
  assert.equal(repeats.proposed,0);
  const all=await withWorldTransaction(db.pool,tx=>
   tx.query<{total:number}>(`
    SELECT count(*)::integer AS total FROM ppw_contract_renewal_proposals
     WHERE world_id=$1 AND status='PENDING'`,[world]));
  assert.equal(all[0]!.total,206);
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_contract_renewal_proposals","ppw_ledger_events",
    "ppw_week_logistics_authorizations","ppw_week_continuity_assessments",
    "ppw_staff_continuity_settings","ppw_staff_employments","ppw_command_receipts",
    "ppw_contracts","ppw_people","ppw_promotion_controls",
    "ppw_memberships","ppw_promotions"])
    await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[world]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=$1",[player]);
   await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[world]);
  }).finally(()=>db.close());
 }
});

test("An expiry instruction beats unanswered renewals and stale delegation through the real World Lock",{
 skip:!url?"No disposable PostgreSQL":false,
},async()=>{
 const {seedMilestone8World,promotionId,rivalPromotionId}=await import("./fixtures/milestone8-local-world.js");
 const {dispatchCardRpc}=await import("../src/web/card-rpc.js");
 const {readContractDesk}=await import("../src/db/contract-desk-workspace.js");
 const {driveWorldResolution}=await import("../src/db/world-resolution-pipeline.js");
 const db=postgresPool(url!,3),worldId="expiry-instructions-"+randomUUID();
 const owner=worldId+"-owner",rival=worldId+"-rival";
 const {pool}=db, actor={pool,actor:{playerId:owner}};
 const keeper="kurt-angle",leaving="cody-rhodes",overridden="aj-styles",agreed="mickie-james";
 const revised="ricochet",tenure="asuka",contested="iyo-sky";
 const sql=<T extends Record<string,unknown>>(query:string,params:unknown[]=[])=>
  withWorldTransaction(pool,tx=>tx.query<T>(query,[worldId,...params]));
 try{
  await seedMilestone8World(pool,worldId,{secondManager:true,commercial:true,ownerIds:[owner,rival]});
  await sql(`UPDATE ppw_worlds SET week=4,offer_acceptance_threshold=0 WHERE world_id=$1`);
  await sql(`UPDATE ppw_people SET contract_priorities=
   '{"money":70,"role":10,"prestige":10,"schedule":5,"loyalty":3,"exposure":2}'::jsonb
   WHERE world_id=$1`);
  await sql(`UPDATE ppw_contracts SET remaining_dates=1,expires_week_index=3,date_entitlement=1,
   weekly_guarantee=6500,appearance_fee=5000 WHERE world_id=$1 AND person_id=ANY($2::text[])`,
   [[keeper,leaving,overridden,agreed,revised,contested]]);
  const terms={family:"LIMITED_NON_EXCLUSIVE",termWeeks:4,dateEntitlement:1,
   startWeekIndex:4,weeklyGuarantee:6500,appearanceFee:5000,roleExpectation:"REGULAR",
   creativeControl:"NONE",signingBonus:0};
  await sql(`INSERT INTO ppw_contract_renewal_proposals(world_id,proposal_id,contract_id,promotion_id,
   person_id,created_week_index,status,proposed_terms)
   VALUES($1,'already-signed','deal-'||$2,$3,$2,0,'ACCEPTED',$4::jsonb),
    ($1,'waiting-for-reply','deal-'||$5,$3,$5,0,'PENDING',$4::jsonb)`,
   [agreed,promotionId,JSON.stringify(terms),overridden]);
  await sql(`INSERT INTO ppw_contract_offers(world_id,offer_id,person_id,promotion_id,source_contract_id,
   submitted_week_index,terms,status) VALUES ($1,'our-final',$2,$3,'deal-'||$2,0,$4::jsonb,'PENDING'),
    ($1,'rival-bid',$2,$5,NULL,0,$4::jsonb,'PENDING')`,
   [contested,promotionId,JSON.stringify(terms),rivalPromotionId]);
  let revision=Number((await sql<{revision:string}>("SELECT revision FROM ppw_worlds WHERE world_id=$1"))[0]!.revision);
  const run=(method:string,requestId:string,payload:Record<string,unknown>)=>
   dispatchCardRpc(actor,method,{worldId,promotionId,requestId,expectedRevision:revision,...payload}) as
    Promise<{status:string;revision:number;result:{withdrawn?:number}}>;
  const apply=async(method:string,requestId:string,payload:Record<string,unknown>)=>{
   const result=await run(method,requestId,payload);
   assert.equal(result.status,"APPLIED");
   revision=result.revision;
   return result.result;
  };
  const expiry=(name:string)=>({contractId:"deal-"+name,letExpire:true});
  const delegation={strategy:"BALANCED",maxWeeklyGuarantee:8000,maxAppearanceFee:7000};
  await apply("setStaffContinuity","consent",{autoRenewSameTerms:true,aiHeadBooker:true,
   allowUnfinishedFallback:false,allowLogisticsFallback:false,permittedDays:[],permittedVenueIds:[]});
  await sql(`UPDATE ppw_promotion_controls SET ai_head_booker=true WHERE world_id=$1 AND player_id=$2`,[rival]);
  await apply("renewContract","queued-to-withdraw",{contractId:"deal-"+leaving,delegation});
  assert.equal((await apply("setContractExpiryInstruction","leave",expiry(leaving))).withdrawn,1);
  assert.equal((await run("renewContract","queued-to-withdraw",{contractId:"deal-"+leaving,delegation})).status,"REPLAYED");
  const stale=await run("renewContract","stale",{contractId:"deal-"+leaving,delegation,expectedRevision:revision-1});
  assert.equal(stale.status,"STALE");
  await assert.rejects(run("renewContract","new-after-veto",{contractId:"deal-"+leaving,delegation}),/Clear the let-expire instruction/);
  await assert.rejects(run("submitContractOffer","manual-after-veto",{
   personId:leaving,sourceContractId:"deal-"+leaving,terms}),/Clear the let-expire instruction/);
  await assert.rejects(run("submitContractOffer","new-deal-at-expiry",{
   personId:leaving,terms:{...terms,startWeekIndex:3}}),/Clear the let-expire instruction/);
  assert.equal((await apply("setContractExpiryInstruction","veto-other",expiry(contested))).withdrawn,1);
  assert.equal((await apply("setContractExpiryInstruction","veto-then-clear",expiry(overridden))).withdrawn,1);
  await apply("setContractExpiryInstruction","allow-again",{...expiry(overridden),letExpire:false});
  await apply("renewContract","retain-balanced",{contractId:"deal-"+revised,delegation});
  await assert.rejects(run("setContractExpiryInstruction","cannot-veto-signed",expiry(agreed)),/already signed or agreed/);
  await apply("setContractExpiryInstruction","old-tenure",expiry(tenure));
  await sql("UPDATE ppw_promotion_controls SET active=false WHERE world_id=$1 AND player_id=$2",[owner]);
  await sql("UPDATE ppw_promotion_controls SET active=true,ai_head_booker=true WHERE world_id=$1 AND player_id=$2",[owner]);
  await sql("UPDATE ppw_promotion_controls SET ai_head_booker=true WHERE world_id=$1 AND player_id=$2",[owner]);
  const renewedTenure=await readContractDesk(pool,worldId,owner,promotionId);
  assert.equal(renewedTenure.roster.find(c=>c.personId===tenure)?.letExpire,undefined);
  await assert.rejects(readContractDesk(pool,worldId,rival,promotionId),/access denied/);
  // Restore the live instruction for the main scenario and inject only the
  // exact queued work a stale writer could have persisted before settlement.
  await apply("setContractExpiryInstruction","leave-new-tenure",expiry(leaving));
  await apply("setContractExpiryInstruction","leave-contested-new-tenure",expiry(contested));
  await sql(`UPDATE ppw_delegated_contract_renewals SET status='QUEUED'
   WHERE world_id=$1 AND request_id='queued-to-withdraw'`);
  await sql(`UPDATE ppw_worlds SET next_lock_at=clock_timestamp()-interval '1 second' WHERE world_id=$1`);
  const locked=await lockWorldWeek(pool,{worldId,expectedRevision:revision,requestId:"lock"});
  const continuity=await recordWeekContinuity(pool,{worldId,expectedRevision:locked.revision,requestId:"continuity"});
  assert.equal(continuity.status,"APPLIED");
  assert.equal((await recordWeekContinuity(pool,{worldId,expectedRevision:locked.revision,requestId:"continuity"})).status,"REPLAYED");
  for(let n=0;n<4;n++){
   const step=await driveWorldResolution(pool,{worldId,resolutionId:"expiry-week",maxStages:16,deferEditorial:true});
   assert.notEqual(step.status,"BLOCKED",JSON.stringify(step));
   if((await sql<{week:number}>("SELECT week FROM ppw_worlds WHERE world_id=$1"))[0]!.week===5)break;
  }
  assert.equal((await sql<{week:number}>("SELECT week FROM ppw_worlds WHERE world_id=$1"))[0]!.week,5);
  const records=await sql<{person_id:string;status:string;start_week_index:number;remaining_dates:number}>(`
   SELECT person_id,status,start_week_index,remaining_dates FROM ppw_contracts
   WHERE world_id=$1 AND promotion_id=$2 AND person_id=ANY($3::text[])`,
   [promotionId,[leaving,contested,keeper,agreed,revised,overridden]]);
  for(const person of [leaving,contested]){
   assert.equal(records.find(c=>c.person_id===person)?.status,"EXPIRED",person);
   assert.equal(records.find(c=>c.person_id===person)?.start_week_index,0,person);
  }
  for(const person of [keeper,agreed,revised,overridden]){
   assert.equal(records.find(c=>c.person_id===person)?.status,"SIGNED",person);
   assert.equal(records.find(c=>c.person_id===person)?.start_week_index,4,person);
  }
  const offers=await sql<{offer_id:string;status:string}>(`SELECT offer_id,status FROM ppw_contract_offers
   WHERE world_id=$1 AND offer_id IN ('our-final','rival-bid','queued-to-withdraw') ORDER BY offer_id`);
  assert.deepEqual(offers,[{offer_id:"our-final",status:"WITHDRAWN"},{offer_id:"rival-bid",status:"ACCEPTED"}]);
  const free=await sql<{active:boolean}>(`SELECT EXISTS(SELECT FROM ppw_signed_service_windows
   WHERE world_id=$1 AND person_id=$2 AND 4 BETWEEN start_week_index AND expires_week_index) AS active`,[leaving]);
  assert.equal(free[0]?.active,false);
  const {readCompletedShowView}=await import("../src/db/show-results-view.js");
  const debrief=await readCompletedShowView(pool,{worldId,promotionId,playerId:owner,showId:"tv-4"},true);
  assert.deepEqual(debrief.instructedExpiries?.map(p=>p.personId),[leaving,contested]);
  await assert.rejects(readCompletedShowView(pool,{worldId,promotionId,playerId:rival,showId:"tv-4"},true),/not accessible|unavailable|not found|denied/i);
 }finally{
  // The world contains a full certified week in a disposable test database.
  await db.close();
 }
});
