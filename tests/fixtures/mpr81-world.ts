import {saveRightHandGuidance} from "../../src/db/right-hand-guidance.js";
import {createHash} from "node:crypto";
import {withWorldTransaction,type TransactionPool} from "../../src/db/transaction.js";
import {worldStaff} from "../../src/domain/world-staff.js";
import {saveRightHandPreference,rightHandRolloverSql} from "../../src/db/right-hand.js";
import {seedMilestone8World,promotionId,managerId,disposableDatabaseUrl} from "./milestone8-local-world.js";

export async function seedFidelityWorld(pool:TransactionPool,worldId:string){
 disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL);
 await seedMilestone8World(pool,worldId,{commercial:true,secondManager:true});
 await saveRightHandPreference(pool,{worldId,promotionId,playerId:managerId},{character:"BRICK",editorialOptIn:false});
 // Established fixture manager. Keep the in-desk advice enabled while
 // exercising contracts and locker-room interactions after onboarding.
 await saveRightHandGuidance(pool,worldId,managerId,promotionId,{enabled:false});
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

/** Independent final-week scenario based on the signed MPR7 accounts fixture. */
export async function seedCommercialReview(pool:TransactionPool,world:string){
 disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL);
 await withWorldTransaction(pool,async tx=>{
  const args=[world,promotionId];
  await tx.query("UPDATE ppw_worlds SET week=4 WHERE world_id=$1",[world]);
  await tx.query("UPDATE ppw_promotions SET weekly_media_income=30000,weekly_sponsor_income=2500 WHERE world_id=$1 AND promotion_id=$2",args);
  await tx.query(`UPDATE ppw_commercial_deals SET end_week_index=3,mandate_target=.25,
   mandate_progress='{"stage":"ON_TRACK","scheduled":3,"delivered":3,"assessedWeek":2,"missedReviews":0}'
   WHERE world_id=$1 AND promotion_id=$2 AND kind='BROADCAST'`,args);
  await tx.query(`INSERT INTO ppw_commercial_deals
   (world_id,deal_id,promotion_id,kind,offer_code,status,baseline_income,agreed_income,start_week_index,end_week_index,source)
   VALUES($1,'sponsor',$2,'SPONSOR','SPONSOR_LOCAL','ACTIVE',2000,2500,0,3,'HUMAN')`,args);
  for(const week of [1,2,3]){
   const id="comparison-"+week;
   const json=JSON.stringify({worldId:world,promotionId,showId:id,year:1,week,resolutionId:"certified-"+id,
    crowdResponse:82,matches:[],segments:[]});
   await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,show_day,booking_class,event_type,show_name)
    VALUES($1,$3,$2,1,$4,'SUBMITTED',6,'REGULAR','REGULAR','Weekly review')`,[...args,id,week]);
   await tx.query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
    VALUES($1,$2,$3,1,$4,$5,82,$6::jsonb,$7)`,[...args,id,week,"certified-"+id,json,createHash("sha256").update(json).digest("hex")]);
   await tx.query(`INSERT INTO ppw_show_economics(world_id,show_id,promotion_id,year,week,attendance,expected_demand,
    gate_revenue,venue_cost,production_cost,travel_cost,appearance_fees,total_cost,net_result,incremental_cash,
    audience_format,tv_household_rating,estimated_viewers)
    VALUES($1,$3,$2,1,$4,2300,2450,30000,8500,25000,1000,3500,38000,-8000,-4500,'TV',.34,340000)`,[...args,id,week]);
  }
 });
}
