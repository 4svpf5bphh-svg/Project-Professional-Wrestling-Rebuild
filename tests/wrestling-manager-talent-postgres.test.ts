import assert from "node:assert/strict";
import test from "node:test";
import {randomUUID} from "node:crypto";
import {originalEmergencyAcceptance,recruitStrategicAiRosters} from "../src/db/living-world-promotions.js";
import {postgresPool,withSqlClient} from "../src/db/postgres.js";
import {settleCertifiedWorldLegends} from "../src/db/legends-settlement.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {seedMilestone8World,promotionId,rivalPromotionId} from "./fixtures/milestone8-local-world.js";
import {chooseAiManagedPromo,type AiRosterCandidate} from "../src/domain/ai-world-card.js";
import {deterministicSeedFromText} from "../src/simulation/legacy/rng.js";
import {certifyLegendWeek,heenanPersonId,seedHeenanAngleEvidence,seedHeenanHistory} from "./fixtures/heenan-legend.js";

const database=process.env.PPW_NEON_TEST_URL;
test("Heenan enters the released World only after certified evidence, the Immortal gate and the global cooldown",{
 skip:!database?"Requires disposable PostgreSQL":false
},async()=>{
 const db=postgresPool(database!,3),world="manager-legend-"+randomUUID();
 try{
  await seedMilestone8World(db.pool,world);
  await withWorldTransaction(db.pool,async tx=>{
   await seedHeenanHistory(tx,world);
   await seedHeenanAngleEvidence(tx,world,2,52);
  });
  const certify=(year:number,week:number)=>withWorldTransaction(db.pool,tx=>certifyLegendWeek(tx,world,year,week));
  await assert.rejects(withWorldTransaction(db.pool,tx=>settleCertifiedWorldLegends(tx,world,2,52)),
   /before certified World results/);
  assert.deepEqual((await certify(2,52)).unlocked,[]);
  assert.deepEqual((await certify(3,1)).unlocked,["steve-austin"]);
  assert.deepEqual((await certify(3,2)).unlocked,[]);
  assert.deepEqual((await certify(3,3)).unlocked,[]);
  const arrivals=()=>withSqlClient(db.pool,tx=>tx.query(`SELECT u.year,u.week,u.evidence_value,u.ai_eligible_from_week_index,
   p.booking_division,p.manager_only,
   p.wrestling_manager_skill,persona.persona->'signatureMoves' AS moves
   FROM ppw_people p JOIN ppw_portable_personas persona USING(world_id,person_id)
   JOIN ppw_world_legend_unlocks u ON u.world_id=p.world_id AND p.person_id=ANY(u.person_ids)
   WHERE p.world_id=$1 AND p.person_id=$2`,[world,heenanPersonId]));
  assert.deepEqual(await arrivals(),[]);
  assert.deepEqual((await certify(3,4)).unlocked,["bobby-heenan"]);
  assert.deepEqual(await arrivals(),[{year:3,week:4,evidence_value:1050,ai_eligible_from_week_index:108,
   booking_division:null,manager_only:true,wrestling_manager_skill:98,moves:[]}]);
  assert.deepEqual(await withWorldTransaction(db.pool,tx=>settleCertifiedWorldLegends(tx,world,3,4)),
   {processed:false,unlocked:[]});
  assert.deepEqual((await certify(3,7)).unlocked,[]);
 }finally{await db.close();}
});

test("a seeded manager preserves original identities and only fills a funded AI screen need",{
 skip:!database?"Requires disposable PostgreSQL":false
},async()=>{
 const db=postgresPool(database!,3),world="manager-market-"+randomUUID();
 const first="ppw-manager-paul-heyman",second="ppw-manager-prince-nana";
 const managerPriority={money:55,role:62,exposure:60,prestige:52,schedule:55,loyalty:55};
 const sql=<T extends Record<string,unknown>=Record<string,unknown>>(query:string,args:unknown[]=[])=>withSqlClient(db.pool,
  tx=>tx.query<T>(query,[world,...args]));
 try{
  await seedMilestone8World(db.pool,world,{commercial:true});
  await sql("UPDATE ppw_people SET name='Prince Nana' WHERE world_id=$1 AND person_id='aj-styles'");
  await sql("SELECT ppw_seed_wrestling_managers($1)");
  await sql("SELECT ppw_seed_wrestling_managers($1)");
  const people=await sql(`SELECT person_id,manager_only,booking_division,wrestling_manager_skill FROM ppw_people
   WHERE world_id=$1 AND wrestling_manager_skill IS NOT NULL ORDER BY person_id`);
  assert.deepEqual(people,[
   {person_id:"aj-styles",manager_only:false,booking_division:"MEN",wrestling_manager_skill:79},
   {person_id:first,manager_only:true,booking_division:null,wrestling_manager_skill:91}
  ]);
  await sql(`UPDATE ppw_promotions SET weekly_media_income=120000,weekly_sponsor_income=40000,
   last_weekly_net=25000 WHERE world_id=$1`);
  await sql(`UPDATE ppw_people p SET presentation=55
   FROM ppw_contracts c WHERE p.world_id=$1 AND (p.world_id,p.person_id)=(c.world_id,c.person_id)
    AND c.promotion_id=$2`,[rivalPromotionId]);
  const index=[13,26,39].find(i=>originalEmergencyAcceptance(String(i),i,rivalPromotionId,first,managerPriority));
  assert.ok(index,"Fixture needs a deterministic accepted offer window");
  const hire=(week:number)=>withSqlClient(db.pool,tx=>recruitStrategicAiRosters(tx,world,1,week));
  assert.equal((await hire(index)).signed,0);
  // Reach the sustainable wrestling floor without counting the manager.
  await sql(`INSERT INTO ppw_people(world_id,person_id,name,booking_division,momentum,presentation,popularity)
   VALUES($1,'extra-men-a','Extra A','MEN',45,61,62),($1,'extra-women-b','Extra B','WOMEN',47,63,68)`);
  await sql(`INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,family,status,expires_week_index)
   VALUES($1,'extra-a','extra-men-a',$2,'EXCLUSIVE','SIGNED',80),
    ($1,'extra-b','extra-women-b',$2,'EXCLUSIVE','SIGNED',80)`,[rivalPromotionId]);
  // Atlas is AI in this fixture. Give it the canonical roster, which your
  // human Crown carries separately, and reserve one other manager bid.
  await sql(`INSERT INTO ppw_contract_offers(world_id,offer_id,promotion_id,person_id,submitted_week_index,terms)
   VALUES($1,'reserved',$2,$3,$4,'{}') ON CONFLICT DO NOTHING`,[promotionId,first,index]);
  await hire(index+1);
  assert.deepEqual(await sql("SELECT promotion_id FROM ppw_contracts WHERE world_id=$1 AND person_id=$2",[first]),[]);
  await sql("DELETE FROM ppw_contract_offers WHERE world_id=$1 AND offer_id='reserved'");
  assert.equal((await hire(index+1)).signed,1);
  assert.deepEqual(await sql("SELECT promotion_id FROM ppw_contracts WHERE world_id=$1 AND person_id=$2",[first]),
   [{promotion_id:rivalPromotionId}]);
  assert.equal((await hire(index+1)).signed,0);
  assert.deepEqual(await sql("SELECT person_id FROM ppw_people WHERE world_id=$1 AND person_id=$2",[second]),[]);
 }finally{await db.close();}
});

test("AI can cast a dedicated manager without selecting them for the match",()=>{
 const promotionId="screen-test",seed="fixed";
 const weekIndex=Array.from({length:30},(_,i)=>i).find(i=>
  deterministicSeedFromText(`${seed}:${promotionId}:${i}:managed-promo`)%4===0)!;
 const client:AiRosterCandidate={personId:"client",contractId:"client-deal",bookingDivision:"MEN",weeklyCapacity:2,
  momentum:56,popularity:61,recognition:59,presentation:62,matchCraft:75,ownContract:true};
 const match={participants:[{personId:"client",contractId:"client-deal"},{personId:"opponent",contractId:"opponent-deal"}]} as
  Parameters<typeof chooseAiManagedPromo>[0]["matches"][number];
 const guide={personId:"manager",contractId:"guide-deal",presentation:90,matchCraft:82,recognition:76,ownContract:true,managerOnly:true as const};
 const setup={promotionId,seed,weekIndex,matches:[match],roster:[client],dedicated:[guide]};
 const promo=chooseAiManagedPromo(setup);
 assert.equal(promo?.managerId,"manager");
 assert.deepEqual(promo?.scene.actorIds,["manager","client"]);
 assert.equal(chooseAiManagedPromo({...setup,dedicated:[{...guide,managedClients:3}]}),null);
});
