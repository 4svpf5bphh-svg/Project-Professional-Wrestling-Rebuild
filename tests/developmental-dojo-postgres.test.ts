import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import test from "node:test";
import {changeDojoPlace,readDevelopmentalDojo,settleDevelopmentalDojo} from "../src/db/developmental-dojo.js";
import {settleLivingWrestlerCareers} from "../src/db/living-world-career-settlement.js";
import {readBusinessWorkspace} from "../src/db/business-workspace.js";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {addPromotion,createWorld} from "../src/db/world-operations.js";

const url=process.env.PPW_NEON_TEST_URL;
test("A contracted prospect completes paid training and graduates with the same World identity",{
 skip:!url?"No disposable PostgreSQL":false,
},async()=>{
 const worldId="dojo-"+randomUUID(),promotionId="training",playerId=worldId+"-owner";
 const scope={worldId,promotionId,playerId},pool=postgresPool(url!,3);
 try{
  await withWorldTransaction(pool.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Dojo fixture",seed:12,rulesetVersion:"test"});
   await addPromotion(tx,worldId,{id:promotionId,name:"Training Wrestling",tier:"LOCAL"});
   await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[playerId]);
   await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[worldId,playerId]);
   await tx.query("INSERT INTO ppw_promotion_controls(world_id,promotion_id,player_id) VALUES($1,$2,$3)",[worldId,promotionId,playerId]);
   await tx.query("UPDATE ppw_promotions SET cash=10000 WHERE world_id=$1",[worldId]);
   await tx.query(`INSERT INTO ppw_people(world_id,person_id,name,career_stage,career_experience,
    biological_age,development_aptitude,wear,popularity,recognition,match_craft,safety,stamina,presentation,in_ring_quality)
    SELECT $1,'prospect-'||n,'Prospect '||n,'PROSPECT',22,21,80,0,25,25,50,45,62,52,49
    FROM generate_series(1,4) n`,[worldId]);
   await tx.query(`INSERT INTO ppw_contracts(world_id,promotion_id,person_id,contract_id,family,status,
    start_week_index,expires_week_index)
    SELECT $1,$2,p.person_id,p.person_id,'EXCLUSIVE','SIGNED',0,51 FROM ppw_people p WHERE p.world_id=$1`,[worldId,promotionId]);
  });
  assert.equal((await readDevelopmentalDojo(pool.pool,scope)).trainer,false);
  const enroll=(personId:string,expectedRevision:number)=>changeDojoPlace(pool.pool,{...scope,personId,
   expectedRevision,action:"ENROL",requestId:"enrol-"+personId});
  await assert.rejects(enroll("prospect-1",0),/employed trainer/);
  await withWorldTransaction(pool.pool,tx=>tx.query(`INSERT INTO ppw_staff_employments
   (world_id,employment_id,staff_id,promotion_id,role,status,weekly_salary,start_week_index,expires_week_index)
   VALUES($1,'trainer-term','alumnus:retired-trainer',$2,'TRAINER','ACTIVE',500,0,51)`,[worldId,promotionId]));
  assert.equal((await readDevelopmentalDojo(pool.pool,scope)).prospects.length,4);
  assert.equal((await enroll("prospect-1",0)).status,"APPLIED");
  await assert.rejects(changeDojoPlace(pool.pool,{...scope,personId:"prospect-1",
   action:"GRADUATE",expectedRevision:1,requestId:"premature"}),/finished training/);
  await withWorldTransaction(pool.pool,async tx=>{
   for(let week=1;week<=8;week++){
    if(week===2||week===4){
     const id="card-"+week;
     await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status)
      VALUES($1,$2,$3,1,$4,'SUBMITTED')`,[worldId,id,promotionId,week]);
     await tx.query(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
      VALUES($1,$2,'match',0,'MATCH','{"participants":[{"personId":"prospect-1"},{"personId":"prospect-2"}]}')`,[worldId,id]);
     await tx.query(`INSERT INTO ppw_completed_shows(world_id,show_id,promotion_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
      VALUES($1,$2,$3,1,$4,$2,75,'{}',repeat('a',64))`,[worldId,id,promotionId,week]);
     await tx.query(`INSERT INTO ppw_completed_show_matches(world_id,show_id,match_id,position,crowd_response,actual_finish,actual_winner_side)
      VALUES($1,$2,'match',0,75,'CLEAN_PIN','B')`,[worldId,id]);
    }
    const lessons=await settleDevelopmentalDojo(tx,worldId,1,week);
    assert.deepEqual(lessons,["prospect-1"]);
    assert.deepEqual(await settleDevelopmentalDojo(tx,worldId,1,week),[]);
    await settleLivingWrestlerCareers(tx,worldId,1,week,new Map(lessons.map(id=>[id,"DOJO"])));
   }
   await tx.query("UPDATE ppw_worlds SET week=9 WHERE world_id=$1",[worldId]);
  });
  const dojo=await readDevelopmentalDojo(pool.pool,scope);
  assert.deepEqual(dojo.places.map(p=>[p.personId,p.status,p.lessons,p.matchWeeks]),[["prospect-1","READY",8,2]]);
  assert.equal((await changeDojoPlace(pool.pool,{...scope,personId:"prospect-1",
   action:"GRADUATE",expectedRevision:1,requestId:"graduation"})).status,"APPLIED");
  const graduate=(await readDevelopmentalDojo(pool.pool,scope)).places[0];
  assert.equal(graduate?.status,"GRADUATED");
  assert.equal((await readBusinessWorkspace(pool.pool,scope)).cash,7600);
  await withWorldTransaction(pool.pool,async tx=>{
   const [ledger]=await tx.query<{amount:string}>(`SELECT sum((payload->>'amount')::bigint)::text AS amount
    FROM ppw_ledger_events WHERE world_id=$1 AND event_type='DOJO_STIPEND_PAID'`,[worldId]);
   assert.equal(ledger?.amount,"2400");
   const [person]=await tx.query<{match_craft:number;career_experience:number}>(`
    SELECT match_craft,career_experience FROM ppw_people WHERE world_id=$1 AND person_id='prospect-1'`,[worldId]);
   assert.ok(person!.match_craft>51);
   assert.equal(person!.career_experience,24);
  });
 }finally{await pool.close();}
});
