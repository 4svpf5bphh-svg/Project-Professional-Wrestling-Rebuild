import assert from "node:assert/strict";
import test from "node:test";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {proposeBackstageRest,settleBackstagePromises} from "../src/db/backstage-conversations.js";
import {readBackstagePromiseBook} from "../src/db/backstage-promise-book.js";
import {readPortablePersonaWorkspace} from "../src/db/portable-persona-workspace.js";
import {readWrestlerProfile} from "../src/db/wrestler-profile.js";

const url=process.env.PPW_NEON_TEST_URL;

test("MPR10 Discuss rest agrees for fatigued talent, declines for fresh talent, blocks duplicates and enforces tenure privacy",{
 skip:!url?"Disposable PostgreSQL required":false,
},async()=>{
 const db=postgresPool(url!,3),worldId="mpr10-rest-"+randomUUID();
 const scope={worldId,promotionId:"company",playerId:worldId+"-owner"};
 const rival={worldId,promotionId:"company",playerId:worldId+"-outsider"};
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"MPR10 rest fixture",seed:101,rulesetVersion:"test"});
   await addPromotion(tx,worldId,{id:scope.promotionId,name:"Company",tier:"INDEPENDENT"});
   await tx.query("INSERT INTO ppw_players(player_id) VALUES($1),($2)",[scope.playerId,rival.playerId]);
   await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE'),($1,$3,'ACTIVE')",
    [worldId,scope.playerId,rival.playerId]);
   await tx.query("INSERT INTO ppw_promotion_controls(world_id,promotion_id,player_id,active) VALUES($1,$2,$3,true)",
    [worldId,scope.promotionId,scope.playerId]);
   await tx.query(`INSERT INTO ppw_people(world_id,person_id,name,status,fatigue,wear,career_stage,morale)
    VALUES($1,'tired','Tired Vet','ACTIVE',70,40,'PRIME',55),
          ($1,'fresh','Fresh Prospect','ACTIVE',12,10,'PROSPECT',55)`,[worldId]);
   await tx.query(`INSERT INTO ppw_contracts(world_id,contract_id,promotion_id,person_id,status,family,
    remaining_dates,expires_week_index,role_expectation,weekly_guarantee,appearance_fee)
    VALUES($1,'c-tired',$2,'tired','SIGNED','EXCLUSIVE',NULL,10,'MID_CARD',1500,0),
          ($1,'c-fresh',$2,'fresh','SIGNED','LIMITED_NON_EXCLUSIVE',8,1,'LOWER_CARD',0,900)`,
    [worldId,scope.promotionId]);
  });

  // Outsider cannot propose rest for another manager's promotion.
  await assert.rejects(proposeBackstageRest(db.pool,{
   ...rival,personId:"tired",weeks:2,requestId:"outsider-req",expectedRevision:0,
  }),/active contracted wrestler/i);

  // Fatigued wrestler agrees to 2-week rest; replaying same requestId is idempotent.
  const first=await proposeBackstageRest(db.pool,{
   ...scope,personId:"tired",weeks:2,requestId:"rest-tired-1",expectedRevision:0,
  });
  assert.equal(first.status,"APPLIED");
  if(first.status==="APPLIED"){
   assert.equal(first.result.agreed,true);
   assert.equal(first.result.status,"PROMISED");
   assert.equal(first.result.decision,"AGREE_REST");
   assert.equal(first.result.dueWeekIndex,2);
   assert.equal(first.result.moraleDelta,0);
  }
  const replay=await proposeBackstageRest(db.pool,{
   ...scope,personId:"tired",weeks:2,requestId:"rest-tired-1",expectedRevision:0,
  });
  assert.equal(replay.status,"REPLAYED");
  for(const changed of [{personId:"fresh",weeks:2},{personId:"tired",weeks:1}] as const){
   await assert.rejects(proposeBackstageRest(db.pool,{
    ...scope,...changed,requestId:"rest-tired-1",expectedRevision:0,
   }),/Request ID collision/);
  }
  await assert.rejects(proposeBackstageRest(db.pool,{
   ...scope,personId:"fresh",weeks:2,requestId:"rest-outside-term",expectedRevision:1,
  }),/contract ends/);

  // Duplicate rest proposal while active rest is in place is rejected.
  await assert.rejects(proposeBackstageRest(db.pool,{
   ...scope,personId:"tired",weeks:1,requestId:"rest-tired-dup",expectedRevision:1,
  }),/already active/i);

  // Dossier, Promise Book and Backstage thread all reflect the agreed rest.
  const dossier=await readWrestlerProfile(db.pool,{...scope,personId:"tired"});
  assert.equal(dossier.backstageWork?.restThrough,2);
  const promises=await readBackstagePromiseBook(db.pool,{...scope,view:"OUTSTANDING"});
  assert.ok(promises.entries.some(e=>e.personId==="tired"&&e.commitment==="Agreed rest"));
  const thread=await readPortablePersonaWorkspace(db.pool,{...scope,personId:"tired"});
  assert.equal(thread.conversations.length,1);
  assert.equal(thread.conversations[0]?.assessmentReason,"MANAGER_INITIATED_REST");

  // Fresh prospect politely declines rest without invented morale penalty.
  const declined=await proposeBackstageRest(db.pool,{
   ...scope,personId:"fresh",weeks:1,requestId:"rest-fresh-1",expectedRevision:1,
  });
  assert.equal(declined.status,"APPLIED");
  if(declined.status==="APPLIED"){
   assert.equal(declined.result.agreed,false);
   assert.equal(declined.result.status,"DECLINED");
   assert.equal(declined.result.decision,"DECLINE");
   assert.equal(declined.result.dueWeekIndex,null);
   assert.equal(declined.result.moraleDelta,0);
  }
  const freshThread=await readPortablePersonaWorkspace(db.pool,{...scope,personId:"fresh"});
  assert.equal(freshThread.conversations[0]?.assessmentReason,"MANAGER_INITIATED_REST_DECLINED");

  // World Lock settlement honours the agreed rest when unbooked.
  await withWorldTransaction(db.pool,async tx=>{
   assert.deepEqual(await settleBackstagePromises(tx,worldId,2),{settled:1,broken:0});
   const [row]=await tx.query<{status:string;assessment_reason:string;trust_delta:number}>(
    "SELECT status,assessment_reason,trust_delta FROM ppw_backstage_requests WHERE world_id=$1 AND request_id='rest-tired-1'",
    [worldId]);
   assert.deepEqual(row,{status:"FULFILLED",assessment_reason:"REST_HONOURED",trust_delta:0});
   const [morale]=await tx.query<{morale:number}>(
    "SELECT morale FROM ppw_people WHERE world_id=$1 AND person_id='fresh'",[worldId]);
   assert.equal(morale?.morale,55);
  });
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_backstage_requests","ppw_ledger_events","ppw_command_receipts",
    "ppw_contracts","ppw_people","ppw_promotion_controls","ppw_memberships","ppw_promotions","ppw_worlds"])
    await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_players WHERE player_id IN ($1,$2)",[scope.playerId,rival.playerId]);
  }).finally(()=>db.close());
 }
});
