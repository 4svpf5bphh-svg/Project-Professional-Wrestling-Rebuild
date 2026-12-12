import {withWorldTransaction,type TransactionPool} from "../../src/db/transaction.js";
import {worldStaff} from "../../src/domain/world-staff.js";
import {saveRightHandPreference,rightHandRolloverSql} from "../../src/db/right-hand.js";
import {seedMilestone8World,promotionId,managerId,disposableDatabaseUrl} from "./milestone8-local-world.js";

export async function seedFidelityWorld(pool:TransactionPool,worldId:string){
 disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL);
 await seedMilestone8World(pool,worldId,{commercial:true,secondManager:true});
 await saveRightHandPreference(pool,{worldId,promotionId,playerId:managerId},{character:"BRICK",editorialOptIn:false});
 await withWorldTransaction(pool,async tx=>{
  const args=[worldId,promotionId];
  await tx.query("UPDATE ppw_venues SET capacity=12500 WHERE world_id=$1 AND venue_id='arena-1'",[worldId]);
  await tx.query("UPDATE ppw_people SET overness=78 WHERE world_id=$1 AND person_id='samoa-joe'",[worldId]);
  await tx.query(`UPDATE ppw_people SET contract_priorities='{"money":25,"role":10,"prestige":10,"schedule":10,"loyalty":40,"exposure":5}' WHERE world_id=$1`,[worldId]);
  await tx.query(`INSERT INTO ppw_backstage_requests(world_id,request_id,promotion_id,person_id,kind,created_week_index,source_contract_id)
   VALUES($1,'concern',$2,'chris-sabin','MORALE',0,'deal-chris-sabin')`,args);
  await tx.query(`INSERT INTO ppw_wrestler_relationships(world_id,person_a_id,person_b_id,professional_trust,familiarity)
   VALUES($1,'alex-shelley','chris-sabin',78,72)`,[worldId]);
  await tx.query(`INSERT INTO ppw_career_projects(world_id,promotion_id,person_id,slot,approach,mentor_id,started_week_index,paused)
   VALUES($1,$2,'samoa-joe',1,'TELEVISION',null,0,false),($1,$2,'alex-shelley',2,'MENTORSHIP','aj-styles',0,true)`,args);
  await tx.query(`INSERT INTO ppw_staff_employments(world_id,employment_id,staff_id,role,promotion_id,status,weekly_salary,start_week_index,expires_week_index,term_weeks,morale)
   VALUES($1,'trainer',$3,'TRAINER',$2,'ACTIVE',750,0,51,52,75)`,[...args,worldStaff(8213).find(x=>x.role==="TRAINER")!.staffId]);
  await tx.query(`INSERT INTO ppw_people(world_id,person_id,name,career_stage,career_experience,biological_age,development_aptitude,wear,popularity,recognition,momentum,match_craft,safety,stamina,presentation,in_ring_quality)
   SELECT $1,'prospect-'||n,'Prospect '||n,'PROSPECT',22,21,80,0,25,25,55,50,45,62,52,49 FROM generate_series(1,2) n`,[worldId]);
  await tx.query(`INSERT INTO ppw_contracts(world_id,promotion_id,person_id,contract_id,family,status,start_week_index,expires_week_index)
   SELECT $1,$2,p.person_id,p.person_id,'EXCLUSIVE','SIGNED',0,51 FROM ppw_people p WHERE world_id=$1 AND p.career_stage='PROSPECT'`,args);
  await tx.query(`INSERT INTO ppw_dojo_enrolments(world_id,promotion_id,person_id,opened_week_index,status,lessons,match_weeks)
   VALUES($1,$2,'prospect-1',0,'TRAINING',0,0)`,args);
  await tx.query(`INSERT INTO ppw_markets(world_id,market_id,name,audience_potential,wrestling_interest,spending_index)
   VALUES($1,'road','Pacific Northwest',65,77,98)`,[worldId]);
  await tx.query(`INSERT INTO ppw_promotion_market_states(world_id,promotion_id,market_id,awareness,live_strength,loyalty)
   VALUES($1,$2,'road',58,60,48)`,args);
  await tx.query(`INSERT INTO ppw_venues(world_id,venue_id,name,market_id,capacity,weekly_hire_cost,prestige,production_suitability)
   VALUES($1,'forum','Cascadia Forum','road',1450,5100,50,70)`,[worldId]);
  await tx.query(rightHandRolloverSql,[worldId,1,0,"{}",true]);
 });
}
