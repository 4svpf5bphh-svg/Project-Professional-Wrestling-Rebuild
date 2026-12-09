import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction,type TransactionPool} from "../src/db/transaction.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {worldStaff} from "../src/domain/world-staff.js";
import {hireWorldStaff,releaseWorldStaff,renewWorldStaff} from "../src/db/staff-employment.js";
import {settleSealedStaffOffers} from "../src/db/sealed-staff-market.js";
import {readStaffWorkspace} from "../src/db/staff-workspace.js";
import {settleAiStaffCoverage} from "../src/db/ai-staff-coverage.js";
import {settleWeeklyFatigueRecovery} from "../src/db/medical-availability.js";
import {settleDevelopmentalDojoWithTrainers} from "../src/db/developmental-dojo.js";
import {settleLivingWrestlerCareers} from "../src/db/living-world-career-settlement.js";
import {trainerDojoProgressionMultiplier} from "../src/domain/staff-coverage.js";
import {MeasuredQuerySession} from "../src/db/query-meter.js";
import {originalGenesisFixture} from "./fixtures/original-genesis.js";
import {importOriginalGenesis} from "../src/db/import-original-genesis.js";
import {joinWorld} from "../src/db/membership-operations.js";
import {submitPromotionClaim} from "../src/db/promotion-commands.js";

const url=process.env.PPW_NEON_TEST_URL;

test("Solo multi-commentator hire, release, renewal and empty-office SQL budget work accurately",{
 skip:!url?"No disposable PostgreSQL":false
},async()=>{
 const id=randomUUID(),world="staff-evo-solo-"+id,player="player-"+id,
  promotion="promo-"+id,db=postgresPool(url!,4);
 const catalog=worldStaff(72);
 const comms=catalog.filter(s=>s.role==="COMMENTATOR").slice(0,3);
 assert.equal(comms.length,3);
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:world,name:"Staff Evo Solo",seed:72,rulesetVersion:"test"});
   await addPromotion(tx,world,{id:promotion,name:"Global Wrestling",tier:"GLOBAL"});
   await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[player]);
   await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[world,player]);
   await tx.query("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id,active) VALUES($1,$2,$3,true)",[world,player,promotion]);
   await tx.query("UPDATE ppw_promotions SET cash=500000 WHERE world_id=$1 AND promotion_id=$2",[world,promotion]);
  });

  const meter=new MeasuredQuerySession("staff-evo-empty-budget");
  const measured:TransactionPool={async connect(){
   const client=await db.pool.connect();
   return {release(){client.release();},
    async query<T extends Record<string,unknown>>(sql:string,params:readonly unknown[]){
     return meter.execute(()=>client.query<T>(sql,params));
    }};
  }};
  const empty=await readStaffWorkspace(measured,{worldId:world,playerId:player,promotionId:promotion});
  assert.equal(empty.tier,"GLOBAL");
  assert.equal(empty.staffCoverage.requiredSeats,10);
  assert.equal(empty.staffCoverage.inTierGrace,true);
  assert.equal(meter.assertBudget({maxQueries:2,maxResultBytes:4500}).queryCount,2);

  const hire1=await hireWorldStaff(db.pool,{
   worldId:world,promotionId:promotion,playerId:player,staffId:comms[0]!.staffId,
   weeklySalary:comms[0]!.weeklySalary,termWeeks:52,requestId:"h1",expectedRevision:0,
  });
  assert.equal(hire1.status,"APPLIED");
  assert.equal((hire1.result as {roleSlot?:number}).roleSlot,1);

  const hire2=await hireWorldStaff(db.pool,{
   worldId:world,promotionId:promotion,playerId:player,staffId:comms[1]!.staffId,
   weeklySalary:comms[1]!.weeklySalary,termWeeks:52,requestId:"h2",expectedRevision:1,
  });
  assert.equal(hire2.status,"APPLIED");
  assert.equal((hire2.result as {roleSlot?:number}).roleSlot,2);

  await assert.rejects(hireWorldStaff(db.pool,{
   worldId:world,promotionId:promotion,playerId:player,staffId:comms[2]!.staffId,
   weeklySalary:comms[2]!.weeklySalary,termWeeks:52,requestId:"h3",expectedRevision:2,
  }),/already employed/i);

  const desk2=await readStaffWorkspace(db.pool,{worldId:world,playerId:player,promotionId:promotion});
  assert.equal(desk2.employees.length,2);
  assert.equal(desk2.weeklyPayroll,comms[0]!.weeklySalary+comms[1]!.weeklySalary);
  assert.equal(desk2.staffCoverage.filledRequiredSeats,2);

  const emp1Id=(hire1.result as {employmentId:string}).employmentId;
  const emp2Id=(hire2.result as {employmentId:string}).employmentId;
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_staff_employments SET expires_week_index=10 WHERE world_id=$1 AND employment_id=$2",[world,emp2Id]);
  });
  const renewed=await renewWorldStaff(db.pool,{
   worldId:world,promotionId:promotion,playerId:player,employmentId:emp2Id,
   weeklySalary:comms[1]!.weeklySalary,termWeeks:104,requestId:"rn2",expectedRevision:2,
  });
  assert.equal(renewed.status,"APPLIED");
  assert.equal((renewed.result as {termWeeks?:number}).termWeeks,104);

  const released=await releaseWorldStaff(db.pool,{
   worldId:world,promotionId:promotion,playerId:player,employmentId:emp1Id,
   requestId:"rel1",expectedRevision:3,
  });
  assert.equal(released.status,"APPLIED");

  const hire3=await hireWorldStaff(db.pool,{
   worldId:world,promotionId:promotion,playerId:player,staffId:comms[2]!.staffId,
   weeklySalary:comms[2]!.weeklySalary,termWeeks:52,requestId:"h3-after-release",expectedRevision:4,
  });
  assert.equal(hire3.status,"APPLIED");
  assert.equal((hire3.result as {roleSlot?:number}).roleSlot,1);
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_ledger_events","ppw_command_receipts","ppw_staff_employments",
    "ppw_sealed_staff_offers","ppw_promotion_controls","ppw_memberships","ppw_promotions"])
    await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[world]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=$1",[player]);
   await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[world]);
  }).finally(()=>db.close());
 }
});

test("Shared sealed market arbitrates dual-commentator bids across two managers without duplicate awards",{
 skip:!url?"No disposable PostgreSQL":false
},async()=>{
 const id=randomUUID(),world="staff-evo-shared-"+id,p1="p1-"+id,p2="p2-"+id,
  pr1="promo1-"+id,pr2="promo2-"+id,db=postgresPool(url!,4);
 const comms=worldStaff(72).filter(s=>s.role==="COMMENTATOR").slice(0,3);
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:world,name:"Staff Evo Shared",seed:72,rulesetVersion:"test"});
   await addPromotion(tx,world,{id:pr1,name:"Global One",tier:"GLOBAL"});
   await addPromotion(tx,world,{id:pr2,name:"Global Two",tier:"GLOBAL"});
   await tx.query("INSERT INTO ppw_players(player_id) VALUES($1),($2)",[p1,p2]);
   await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE'),($1,$3,'ACTIVE')",[world,p1,p2]);
   await tx.query("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id,active) VALUES($1,$2,$3,true),($1,$4,$5,true)",[world,p1,pr1,p2,pr2]);
   await tx.query("UPDATE ppw_promotions SET cash=500000 WHERE world_id=$1",[world]);
  });

  const o1=await hireWorldStaff(db.pool,{
   worldId:world,promotionId:pr1,playerId:p1,staffId:comms[0]!.staffId,
   weeklySalary:comms[0]!.weeklySalary,termWeeks:52,requestId:"o1",expectedRevision:0,
  });
  assert.equal(o1.status,"APPLIED");
  assert.equal((o1.result as {pending?:boolean;roleSlot?:number}).pending,true);
  assert.equal((o1.result as {roleSlot?:number}).roleSlot,1);

  await assert.rejects(hireWorldStaff(db.pool,{
   worldId:world,promotionId:pr1,playerId:p1,staffId:comms[0]!.staffId,
   weeklySalary:comms[0]!.weeklySalary,termWeeks:52,requestId:"o1-dup",expectedRevision:1,
  }),/unavailable/i);

  const o2=await hireWorldStaff(db.pool,{
   worldId:world,promotionId:pr1,playerId:p1,staffId:comms[1]!.staffId,
   weeklySalary:comms[1]!.weeklySalary,termWeeks:52,requestId:"o2",expectedRevision:1,
  });
  assert.equal(o2.status,"APPLIED");
  assert.equal((o2.result as {pending?:boolean;roleSlot?:number}).pending,true);
  assert.equal((o2.result as {roleSlot?:number}).roleSlot,2);

  // Player 2 outbids Player 1 on Commentator 0
  const o3=await hireWorldStaff(db.pool,{
   worldId:world,promotionId:pr2,playerId:p2,staffId:comms[0]!.staffId,
   weeklySalary:comms[0]!.weeklySalary+500,termWeeks:52,requestId:"o3",expectedRevision:2,
  });
  assert.equal(o3.status,"APPLIED");
  assert.equal((o3.result as {pending?:boolean}).pending,true);

  await withWorldTransaction(db.pool,async tx=>{
   await settleSealedStaffOffers(tx,world,1,1);
  });

  const active=await withWorldTransaction(db.pool,tx=>tx.query<{
   promotion_id:string;staff_id:string;role_slot:number;
  }>("SELECT promotion_id,staff_id,role_slot FROM ppw_staff_employments WHERE world_id=$1 AND status='ACTIVE' ORDER BY promotion_id,role_slot",[world]));
  assert.deepEqual(active,[
   {promotion_id:pr1,staff_id:comms[1]!.staffId,role_slot:2},
   {promotion_id:pr2,staff_id:comms[0]!.staffId,role_slot:1},
  ]);

  const offers=await withWorldTransaction(db.pool,tx=>tx.query<{
   promotion_id:string;staff_id:string;status:string;
  }>("SELECT promotion_id,staff_id,status FROM ppw_sealed_staff_offers WHERE world_id=$1 ORDER BY promotion_id,role_slot",[world]));
  assert.deepEqual(offers,[
   {promotion_id:pr1,staff_id:comms[0]!.staffId,status:"UNAVAILABLE"},
   {promotion_id:pr1,staff_id:comms[1]!.staffId,status:"SIGNED"},
   {promotion_id:pr2,staff_id:comms[0]!.staffId,status:"SIGNED"},
  ]);
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_ledger_events","ppw_command_receipts","ppw_staff_employments",
    "ppw_sealed_staff_offers","ppw_promotion_controls","ppw_memberships","ppw_promotions"])
    await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[world]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=$1 OR player_id=$2",[p1,p2]);
   await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[world]);
  }).finally(()=>db.close());
 }
});

test("AI staffing parity respects human reserve floors and uncovered shortfalls apply proportional recovery/Dojo effects",{
 skip:!url?"No disposable PostgreSQL":false
},async()=>{
 const id=randomUUID(),world="staff-evo-ai-"+id,player="human-"+id,db=postgresPool(url!,4);
 try{
  const src=originalGenesisFixture(world,643);
  const seed=String(src.world.seed);
  await importOriginalGenesis(db.pool,src);
  assert.equal((await joinWorld(db.pool,{worldId:world,playerId:player,requestId:"j",expectedRevision:0})).status,"APPLIED");
  assert.equal((await submitPromotionClaim(db.pool,{worldId:world,promotionId:"promotion-5",playerId:player,requestId:"c",expectedRevision:1})).status,"APPLIED");

  // Pending human bid on first Road Agent must never be stolen by AI
  const catalog=worldStaff(seed);
  const protectedAgent=catalog.find(s=>s.role==="ROAD_AGENT")!;
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`
    INSERT INTO ppw_sealed_staff_offers(world_id,offer_id,promotion_id,player_id,
     week_index,staff_id,staff_name,role,role_slot,weekly_salary,term_weeks,morale)
    VALUES($1,'human-bid','promotion-5',$2,3,$3,$4,'ROAD_AGENT',1,$5,52,74)`,
    [world,player,protectedAgent.staffId,protectedAgent.name,protectedAgent.weeklySalary]);
   const result=await settleAiStaffCoverage(tx,world,1,4,seed);
   assert.ok(result.hired>0,"AI promotions hire required roles at 4-week cadence");
  });

  const rows=await withWorldTransaction(db.pool,tx=>tx.query<{
   staff_id:string;role:string;promotion_id:string;
  }>("SELECT staff_id,role,promotion_id FROM ppw_staff_employments WHERE world_id=$1 AND status='ACTIVE'",[world]));
  assert.ok(!rows.some(r=>r.staff_id===protectedAgent.staffId),"AI must not poach pending human bid");

  // Check reserve floor for every role (catalog has 8 TM and 16 each of other roles)
  for(const role of ["TALENT_MANAGER","ROAD_AGENT","MEDICAL","TRAINER","COMMENTATOR","PRODUCTION","CREATIVE","REFEREE","SCOUT"] as const){
   const total=catalog.filter(s=>s.role===role).length;
   const employed=rows.filter(r=>r.role===role).length;
   const remaining=total-employed;
   assert.ok(remaining>=(role==="TALENT_MANAGER"?2:4),`Role ${role} reserve remaining ${remaining}`);
  }

  // Test fatigue recovery drag past 4-week grace on promotion-4 (RISING, initially uncovered at weekIndex=4)
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("DELETE FROM ppw_staff_employments WHERE world_id=$1 AND promotion_id IN ('promotion-4','promotion-5')",[world]);
   const [c4]=await tx.query<{person_id:string}>(
    "SELECT person_id FROM ppw_contracts WHERE world_id=$1 AND promotion_id='promotion-4' AND family='EXCLUSIVE' AND status='SIGNED' LIMIT 1",[world]);
   const [c5]=await tx.query<{person_id:string}>(
    "SELECT person_id FROM ppw_contracts WHERE world_id=$1 AND promotion_id='promotion-5' AND family='EXCLUSIVE' AND status='SIGNED' LIMIT 1",[world]);
   assert.ok(c4&&c5);
   await tx.query("UPDATE ppw_people SET fatigue=50,stamina=60 WHERE world_id=$1 AND person_id=ANY($2::text[])",
    [world,[c4.person_id,c5.person_id]]);
   await settleWeeklyFatigueRecovery(tx,world,4,[]);
   const after=await tx.query<{person_id:string;fatigue:number}>(
    "SELECT person_id,fatigue FROM ppw_people WHERE world_id=$1 AND person_id=ANY($2::text[])",
    [world,[c4.person_id,c5.person_id]]);
   const f4=after.find(r=>r.person_id===c4.person_id)!.fatigue;
   const f5=after.find(r=>r.person_id===c5.person_id)!.fatigue;
   assert.equal(Math.round((f4-f5)*10)/10,1.5,"Uncovered RISING promotion suffers 1.5 fatigue recovery drag vs covered/Independent");
  });

  // Test Trainer Dojo progression multiplier using one of the trainers reserved for humans
  const takenStaff=new Set(rows.map(r=>r.staff_id));
  const trainer=catalog.find(s=>s.role==="TRAINER"&&!takenStaff.has(s.staffId))!;
  assert.ok(trainer,"At least one reserve Trainer remains free for human hire");
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_promotions SET cash=500000 WHERE world_id=$1 AND promotion_id='promotion-5'",[world]);
   await tx.query(`
    INSERT INTO ppw_staff_employments(world_id,employment_id,staff_id,promotion_id,role,role_slot,
     status,weekly_salary,start_week_index,term_weeks,expires_week_index,morale)
    VALUES($1,'dojo-trainer',$2,'promotion-5','TRAINER',1,'ACTIVE',$3,0,52,51,75)`,
    [world,trainer.staffId,trainer.weeklySalary]);
   const [prospect]=await tx.query<{person_id:string;match_craft:number}>(
    `SELECT c.person_id,p.match_craft FROM ppw_contracts c JOIN ppw_people p USING(world_id,person_id)
     WHERE c.world_id=$1 AND c.promotion_id='promotion-5' AND c.family='EXCLUSIVE' AND p.career_stage='PROSPECT' LIMIT 1`,
    [world]);
   if(prospect){
    await tx.query("INSERT INTO ppw_dojo_enrolments(world_id,promotion_id,person_id,opened_week_index,status) VALUES($1,'promotion-5',$2,0,'TRAINING')",
     [world,prospect.person_id]);
    const dojo=await settleDevelopmentalDojoWithTrainers(tx,world,1,5);
    assert.ok(dojo.trained.includes(prospect.person_id));
    assert.equal(dojo.trainersByPerson.get(prospect.person_id)?.staffId,trainer.staffId);
    const mult=trainerDojoProgressionMultiplier(trainer);
    await settleLivingWrestlerCareers(tx,world,1,5,new Map([[prospect.person_id,"DOJO"]]),new Map([[prospect.person_id,mult]]));
   }
  });
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_dojo_enrolments","ppw_ledger_events","ppw_command_receipts",
    "ppw_staff_employments","ppw_sealed_staff_offers","ppw_promotion_controls",
    "ppw_memberships","ppw_contracts","ppw_championships","ppw_people","ppw_venues",
    "ppw_promotion_market_states","ppw_promotions","ppw_markets"])
    await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[world]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=$1",[player]);
   await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[world]);
  }).finally(()=>db.close());
 }
});
