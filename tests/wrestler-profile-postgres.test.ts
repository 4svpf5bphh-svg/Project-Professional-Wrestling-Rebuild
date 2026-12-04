import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction,type TransactionPool} from "../src/db/transaction.js";
import {MeasuredQuerySession} from "../src/db/query-meter.js";
import {importOriginalGenesis} from "../src/db/import-original-genesis.js";
import {originalGenesisFixture} from "./fixtures/original-genesis.js";
import {joinWorld} from "../src/db/membership-operations.js";
import {submitPromotionClaim} from "../src/db/promotion-commands.js";
import {readWrestlerProfile} from "../src/db/wrestler-profile.js";
import {dispatchCardRpc} from "../src/web/card-rpc.js";
import {readCharacterManagerOptions} from "../src/db/character-managers.js";
import {readCanonicalSegmentContextsInTransaction} from "../src/db/canonical-segment-evaluation.js";
import {evaluateAuthoredSegmentCrowd} from "../src/simulation/legacy/segment-crowd.js";

const url=process.env.PPW_NEON_TEST_URL;
/** The comprehensive wrestler file must never become N+1 directory hydration.
 * Authority, private salary separation, exact one-person bounds and writes
 * are proved against the disposable PostgreSQL service, not a live Neon branch.
 */
test("one wrestler dossier uses seven bounded SQL reads, preserves rival privacy and guards edits",{
 skip:!url?"No disposable PostgreSQL":false
},async()=>{
 const world="profile-"+randomUUID(),player="controller-"+randomUUID();
 const db=postgresPool(url!,4),promotionId="promotion-0";
 try{
  await importOriginalGenesis(db.pool,originalGenesisFixture(world,96));
  await joinWorld(db.pool,{worldId:world,playerId:player,
   requestId:"join",expectedRevision:0});
  await submitPromotionClaim(db.pool,{worldId:world,playerId:player,
   promotionId,requestId:"claim",expectedRevision:1});
  await withWorldTransaction(db.pool,tx=>tx.query(
   "UPDATE ppw_people SET portable_gimmick_id=NULL WHERE world_id=$1 AND person_id='person-0'",
   [world]));
  const meter=new MeasuredQuerySession("single-wrestler-profile");
  const measured:TransactionPool={async connect(){
   const client=await db.pool.connect();
   return {release(){client.release();},
    async query<T extends Record<string,unknown>>(sql:string,params:readonly unknown[]){
     return meter.execute(()=>client.query<T>(sql,params));
    }};
  }};
  const scope={worldId:world,playerId:player,promotionId,personId:"person-0"};
  const owned=await readWrestlerProfile(measured,scope);
  assert.equal(meter.assertBudget({maxQueries:7,maxResultBytes:5500}).queryCount,7);
  assert.equal(owned.onYourRoster,true);
  assert.equal(owned.canEdit,true);
  assert.equal(owned.name,"Wrestler 0");
  assert.ok(owned.overness>=0&&owned.overness<=100);
  assert.equal(owned.gimmickReception,50,
   "An unplayed original character starts with neutral reception");
  await withWorldTransaction(db.pool,tx=>tx.query(
   "UPDATE ppw_people SET overness=82.5,gimmick_reception=68 WHERE world_id=$1 AND person_id='person-0'",
   [world]));
  const connected=await readWrestlerProfile(db.pool,scope);
  assert.equal(connected.overness,82.5);
  assert.equal(connected.gimmickReception,68);
  assert.equal(owned.contracts.find(c=>c.isYours)?.weeklyGuarantee,18000);
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("INSERT INTO ppw_backstage_memories (world_id,promotion_id,person_id,memory_id,kind,occurred_week_index,importance,source_id) VALUES($1,$2,'person-0','trust-break','PROMISE_BROKEN',0,5,'recorded-breach')",[world,promotionId]);
   await tx.query("INSERT INTO ppw_backstage_requests (world_id,request_id,promotion_id,person_id,kind,created_week_index,status) VALUES($1,'creative-idea',$2,'person-0','CREATIVE',0,'PENDING')",[world,promotionId]);
  });
  const motivated=await readWrestlerProfile(db.pool,scope);
  assert.equal(motivated.motivation?.kind,"CREATIVE");
  assert.equal(motivated.motivation?.next,"BACKSTAGE");
  // A true signed same-promotion partner is available in the original
  // genesis roster every eighth worker. An accepted wrestler-originated
  // creative idea must retain its named, non-fictional follow-through.
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_backstage_requests SET status='ANSWERED',decision='TALK',responded_week_index=0 WHERE world_id=$1 AND request_id='creative-idea'",[world]);
   await tx.query("INSERT INTO ppw_backstage_requests (world_id,request_id,promotion_id,person_id,related_person_id,kind,created_week_index,status,decision,responded_week_index,rival_verified_matches) VALUES ($1,'accepted-rival',$2,'person-0','person-8','RIVALRY_PITCH',0,'ANSWERED','EXPLORE_RIVALRY',0,3)",[world,promotionId]);
  });
  const accepted=await readWrestlerProfile(db.pool,scope);
  assert.equal(accepted.motivation?.kind,"RIVALRY_FOLLOW_THROUGH");
  assert.equal(accepted.motivation?.next,"PROGRAMMES");
  assert.match(accepted.motivation!.title,/Wrestler 8/);
  await withWorldTransaction(db.pool,tx=>tx.query(
   "UPDATE ppw_backstage_requests SET follow_through_week_index=0,follow_through_kind='RIVALRY_PROGRAMME_STARTED' WHERE world_id=$1 AND request_id='accepted-rival'",
   [world]));
  assert.notEqual((await readWrestlerProfile(db.pool,scope)).motivation?.kind,
   "RIVALRY_FOLLOW_THROUGH","Real follow-through clears the active idea");
  const outsider=await readWrestlerProfile(db.pool,{...scope,personId:"person-5"});
  assert.equal(outsider.onYourRoster,false);
  assert.equal(outsider.canEdit,false);
  assert.equal(outsider.motivation,null);
  assert.ok(outsider.contracts.every(c=>c.weeklyGuarantee===null&&c.appearanceFee===null),
   "Rival contract payments must never leak");
  await assert.rejects(readWrestlerProfile(db.pool,{...scope,playerId:"stranger"}),
   /access denied/i);
  const context={pool:db.pool,actor:{playerId:player}};
  await assert.rejects(dispatchCardRpc(context,"saveWrestlerRepertoire",{
   worldId:world,promotionId,personId:"person-5",
   requestId:"outside-edit",expectedRevision:2,primaryStyle:"BRAWLER",
   secondaryStyle:null,signatureMoves:["Dropkick"],finishingMoves:["Suplex"]}),
   /only your current roster|not available/i);
  const result=await dispatchCardRpc(context,"saveWrestlerRepertoire",{
   worldId:world,promotionId,personId:"person-0",
   requestId:"own-edit",expectedRevision:2,primaryStyle:"BRAWLER",
   secondaryStyle:null,signatureMoves:["Dropkick"],finishingMoves:["Suplex"]
  }) as {status:string;revision:number};
  assert.equal(result.status,"APPLIED");
  const updated=await readWrestlerProfile(db.pool,scope);
  assert.equal(updated.persona.primaryStyle,"BRAWLER");
  assert.deepEqual(updated.persona.signatureMoves.map(m=>m.name),["Dropkick"]);
  assert.deepEqual(updated.persona.finishingMoves.map(m=>m.name),["Suplex"]);
  assert.equal(updated.worldRevision,3);
  const retry=await dispatchCardRpc(context,"saveWrestlerRepertoire",{
   worldId:world,promotionId,personId:"person-0",
   requestId:"own-edit",expectedRevision:2,primaryStyle:"BRAWLER",
   secondaryStyle:null,signatureMoves:["Dropkick"],finishingMoves:["Suplex"]
  }) as {status:string};
  assert.equal(retry.status,"REPLAYED");
  assert.equal((await readWrestlerProfile(db.pool,scope)).worldRevision,3);
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`INSERT INTO ppw_crowd_following(world_id,promotion_id,person_id,context,week_index,carry,support,resistance)
    VALUES($1,'promotion-0','person-0','MATCH',0,1.8,1.2,0),
     ($1,'promotion-1','person-0','SEGMENT',0,-2.1,0,-1.2)`,[world]);
   await tx.query(String.raw`
    INSERT INTO ppw_programmes(world_id,promotion_id,programme_id,status,heat,repetition,started_week_index)
    VALUES($1,'promotion-0','local-story','ACTIVE',48,0,0),
          ($1,'promotion-1','other-story','ACTIVE',53,0,0)`,[world]);
   await tx.query(String.raw`
    INSERT INTO ppw_programme_participants(world_id,promotion_id,programme_id,person_id,side)
    VALUES($1,'promotion-0','local-story','person-0','A'),
          ($1,'promotion-1','other-story','person-0','A')`,[world]);
   await tx.query(String.raw`
    INSERT INTO ppw_programme_side_refs(world_id,promotion_id,programme_id,side,position,ref_kind,ref_id)
    VALUES($1,'promotion-0','local-story','B',0,'PERSON','person-8'),
          ($1,'promotion-1','other-story','B',0,'PERSON','person-1')`,[world]);
   await tx.query(String.raw`
    INSERT INTO ppw_backstage_requests(world_id,request_id,promotion_id,person_id,kind,
     created_week_index,status,decision,responded_week_index,due_week_index)
    VALUES($1,'local-promise','promotion-0','person-0','CREATIVE',0,'PROMISED','PROMISE_SEGMENT',0,2),
          ($1,'other-promise','promotion-1','person-0','CREATIVE',0,'PROMISED','PROMISE_APPEARANCE',0,1)`,[world]);
  });
  const dossier=await readWrestlerProfile(db.pool,scope);
  assert.deepEqual(dossier.crowdFollowing,{matches:1.8,segments:0},"A rival crowd trend cannot leak into this dossier");
  assert.deepEqual(dossier.activeProgrammes,[{id:"local-story",format:"RIVALRY",opposition:["Wrestler 8"],title:null}]);
  assert.equal(dossier.commitment?.headline,"Promo/angle still to book");
  assert.match(dossier.commitment!.detail,/Y1 W3/);
  assert.equal(dossier.recentAchievement,null);
  const pairing={worldId:world,promotionId,personId:"person-0",managerId:"person-8",
   requestId:"assign-character-manager",expectedRevision:3};
  await assert.rejects(dispatchCardRpc(context,"assignCharacterManager",{...pairing,
   managerId:"person-1"}),/available contracted manager/);
  const options=await readCharacterManagerOptions(db.pool,scope);
  assert.ok(options.some(p=>p.personId==="person-8"));
  assert.ok(!options.some(p=>p.personId==="person-1"));
  assert.equal((await dispatchCardRpc(context,"assignCharacterManager",pairing) as {status:string}).status,"APPLIED");
  assert.equal((await dispatchCardRpc(context,"assignCharacterManager",pairing) as {status:string}).status,"REPLAYED");
  assert.deepEqual((await readWrestlerProfile(db.pool,scope)).characterManager,
   {personId:"person-8",name:"Wrestler 8",available:true});
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("SAVEPOINT character_scene",[]);
   await tx.query("UPDATE ppw_worlds SET phase='RESOLVING' WHERE world_id=$1",[world]);
   await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status)
    VALUES($1,'paired-promo',$2,1,1,'SUBMITTED')`,[world,promotionId]);
   await tx.query(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
    VALUES($1,'paired-promo','promo',0,'SEGMENT',$2::jsonb)`,[world,JSON.stringify({
     kind:"PROMO",outcome:"HAPPENS",actorIds:["person-0","person-8"],targetIds:[],
     participants:[{personId:"person-0",contractId:"actor-right"},{personId:"person-8",contractId:"guide-right"}],
    })]);
   await tx.query(`UPDATE ppw_people SET presentation=CASE WHEN person_id='person-0' THEN 38 ELSE 95 END,
    match_craft=90 WHERE world_id=$1 AND person_id IN ('person-0','person-8')`,[world]);
   const scene={worldId:world,promotionId,showId:"paired-promo",year:1,week:1};
   const [helped]=evaluateAuthoredSegmentCrowd(await readCanonicalSegmentContextsInTransaction(tx,scene));
   assert.equal(helped?.managerSupport?.managerId,"person-8");
   assert.ok(helped!.managerSupport!.impact>0);
   await tx.query("UPDATE ppw_contracts SET status='EXPIRED' WHERE world_id=$1 AND person_id='person-8'",[world]);
   const [fallback]=evaluateAuthoredSegmentCrowd(await readCanonicalSegmentContextsInTransaction(tx,scene));
   assert.equal(fallback?.managerSupport,undefined);
   assert.equal(fallback?.outcome,"HAPPENS");
   assert.ok(fallback!.crowdResponse<helped!.crowdResponse);
   await tx.query("ROLLBACK TO SAVEPOINT character_scene",[]);
  });
  await assert.rejects(dispatchCardRpc({pool:db.pool,actor:{playerId:"stranger"}},"assignCharacterManager",{
   ...pairing,requestId:"rival-manager-attempt",expectedRevision:4}),/owned roster contract/);
  await dispatchCardRpc(context,"assignCharacterManager",{...pairing,managerId:null,
   requestId:"end-character-manager",expectedRevision:4});
  assert.equal((await readWrestlerProfile(db.pool,scope)).characterManager,null);
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of [
    "ppw_programme_side_refs","ppw_programme_participants","ppw_programmes",
    "ppw_backstage_memories","ppw_backstage_requests",
    "ppw_portable_persona_history","ppw_portable_personas",
    "ppw_contract_offers","ppw_contract_renewal_proposals",
    "ppw_contract_date_requests","ppw_ledger_events","ppw_command_receipts",
    "ppw_promotion_controls","ppw_memberships","ppw_contracts",
    "ppw_championships","ppw_people","ppw_venues",
    "ppw_promotion_market_states","ppw_promotions","ppw_markets"
   ])await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[world]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=$1",[player]);
   await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[world]);
  }).finally(()=>db.close());
 }
});
