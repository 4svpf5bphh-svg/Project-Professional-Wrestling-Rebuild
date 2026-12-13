import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {postgresPool,withSqlClient} from "../src/db/postgres.js";
import {readBackstagePromiseBook} from "../src/db/backstage-promise-book.js";
import {settleBackstagePromises} from "../src/db/backstage-conversations.js";
import {listAvailablePromotions} from "../src/db/available-promotions.js";
import {invalidStorySql} from "../src/db/story-commitments.js";
import {readStoryTerms} from "../src/domain/story-commitment.js";
import {seedMilestone8World,promotionId,rivalPromotionId} from "./fixtures/milestone8-local-world.js";

const url=process.env.PPW_NEON_TEST_URL;
test("A title condition requires an explicit, bounded, lineal match agreement",()=>{
 const ids=["a","b"],terms={kind:"LAST_CHANCE",weeks:4,championId:"a",challengerId:"b",programmeId:"programme"};
 const base={championshipId:"gold",storyClause:terms};
 assert.deepEqual(readStoryTerms({dialogue:"Last chance!"},ids),{});
 assert.deepEqual(readStoryTerms(base,ids),{storyClause:terms});
 for(const fields of [{championshipId:null},{storyOverride:"a".repeat(32)},{championshipContest:"INTERIM"},
  {storyClause:{...terms,weeks:52}},{storyClause:{...terms,challengerId:"c"}},{storyClause:{...terms,kind:"TEXT"}}])
  assert.throws(()=>readStoryTerms({...base,...fields},ids));
 assert.throws(()=>readStoryTerms(base,[...ids,"c"]));
});

test("Title promises use certified evidence, current reign, eligible dates and a single trust receipt",
 {skip:!url},async()=>{
 const db=postgresPool(url!),worldId=randomUUID(),owner=randomUUID(),rival=randomUUID();
 try{
  await seedMilestone8World(db.pool,worldId,{commercial:true,secondManager:true,companies:3,ownerIds:[owner,rival]});
  await withSqlClient(db.pool,async tx=>{
   const sql=(statement:string,...args:unknown[])=>tx.query(statement,[worldId,...args]);
   await sql("UPDATE ppw_promotions SET takeover_eligibility='STANDARD',weekly_media_income=30000,weekly_sponsor_income=2000 WHERE world_id=$1 AND promotion_id='rival-2'");
   const [choice]=await listAvailablePromotions(db.pool,worldId);
   assert.equal(choice?.weekly?.margin,12000);
   assert.equal(choice?.weekly?.broadcastEnd,51);
   assert.equal(choice?.broadcastNetwork,"BROADCAST_GROWTH");
   const [p]=await sql("SELECT programme_id FROM ppw_programmes WHERE world_id=$1 AND promotion_id=$2",promotionId);
   const draft=async(week:number,kind?:string)=>{
    const payload={championshipId:"crown-world",participants:[{personId:"samoa-joe"},{personId:"will-ospreay"}],
     ...(kind?{storyClause:{kind,championId:"samoa-joe",challengerId:"will-ospreay",programmeId:p!.programme_id,weeks:2}}:{})};
    await sql("INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload) VALUES($1,$2,'main',1,'MATCH',$3::jsonb)","tv-"+week,JSON.stringify(payload));
    await sql("INSERT INTO ppw_programme_match_activities(world_id,promotion_id,programme_id,draft_id,slot_id,kind) VALUES($1,$2,$3,$4,'main','MATCH')",promotionId,p!.programme_id,"tv-"+week);
   };
   const certify=async(week:number,finish?:string)=>{
    const show="tv-"+week;
    await sql("INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest) VALUES($1,$2,$3,1,$4,$5,70,'{}',$6)",promotionId,show,week,"result-"+week,"a".repeat(64));
    if(!finish)return;
    const won=["CLEAN_PIN","SUBMISSION","FLASH_PIN"].includes(finish);
    await sql("INSERT INTO ppw_completed_show_matches(world_id,show_id,match_id,position,crowd_response,actual_finish,actual_winner_side) VALUES($1,$2,'main',1,70,$3,$4)",show,finish,won?"A":null);
    await sql("INSERT INTO ppw_championship_contests(world_id,promotion_id,championship_id,show_id,slot_id,prior_reign_id,winner_person_id,title_changed) VALUES($1,$2,'crown-world',$3,'main','initial-reign',$4,false)",promotionId,show,won?"samoa-joe":null);
   };
   const story=()=>sql("SELECT status,reason,trust_delta FROM ppw_story_commitments WHERE world_id=$1");
   const settle=(week:number)=>settleBackstagePromises(tx,worldId,week);
   const scenarios=[
    ["expired","LAST_CHANCE","FULFILLED",0],["missed","RETURN_MATCH","BROKEN",-3],
    ["no show","RETURN_MATCH","EXCUSED",0],["injured","RETURN_MATCH","EXCUSED",0],
    ["vacant","LAST_CHANCE","EXCUSED",0],["interrupted","RETURN_MATCH","EXCUSED",0],
    ["override","LAST_CHANCE","BROKEN",-1],["draw","RETURN_MATCH","FULFILLED",2]
   ] as const;
   for(const finish of ["TIME_LIMIT_DRAW","FLASH_PIN","NO_CONTEST","INJURY_STOPPAGE"]){
    await tx.query("BEGIN",[]);
    try{
     await draft(1,"LAST_CHANCE");await certify(1,finish);
     await settle(0);
     assert.deepEqual(await story(),[],finish);
    }finally{await tx.query("ROLLBACK",[]);}
   }
   for(const [scenario,kind,status,delta] of scenarios){
    await tx.query("BEGIN",[]);
    try{
     await draft(1,kind);await draft(2);
     await settle(0);
     assert.deepEqual(await story(),[]);
     await certify(1,"SUBMISSION");await settle(0);await settle(0);
     assert.equal((await story()).length,1);
     const invalid=(now:number)=>sql(`SELECT ${invalidStorySql("$2","$3::integer")} AS blocked FROM ppw_card_slots s WHERE s.world_id=$1 AND s.draft_id='tv-2'`,promotionId,now);
     assert.deepEqual(await invalid(1),[{blocked:kind==="LAST_CHANCE"}]);
     assert.deepEqual(await invalid(3),[{blocked:false}]);
     if(scenario==="injured")await sql("INSERT INTO ppw_medical_absences(world_id,person_id,show_id,match_id,injured_week_index,cleared_week_index,weeks_out,severity,status) VALUES($1,'will-ospreay','tv-1','main',0,4,4,'MODERATE','ACTIVE')");
     if(scenario==="vacant")await sql("UPDATE ppw_championships SET current_reign_id=NULL WHERE world_id=$1");
     if(scenario==="override")await sql("UPDATE ppw_card_slots SET payload=payload||jsonb_build_object('storyOverride',(SELECT commitment_id FROM ppw_story_commitments WHERE world_id=$1)) WHERE world_id=$1 AND draft_id='tv-2'");
     if(scenario==="override"||scenario==="vacant")assert.deepEqual(await invalid(1),[{blocked:false}]);
     if(scenario!=="no show")await certify(2,scenario==="draw"?"TIME_LIMIT_DRAW":scenario==="override"?"CLEAN_PIN":scenario==="interrupted"?"INJURY_STOPPAGE":undefined);
     await settle(1);await settle(2);await settle(2);
     const outcome=await story();
     assert.equal(outcome[0]!.status,status,scenario);
     assert.equal(outcome[0]!.trust_delta,delta,scenario);
     assert.deepEqual(await sql("SELECT count(*)::int n FROM ppw_ledger_events WHERE world_id=$1 AND payload->>'conversationId' LIKE 'story:%'"),[{n:1}]);
     if(scenario==="draw")await tx.query("COMMIT",[]);
    }finally{if(scenario!=="draw")await tx.query("ROLLBACK",[]);}
    if(scenario==="draw")break;
   }
  });
  const query={worldId,playerId:rival,promotionId,view:"HISTORY" as const};
  await assert.rejects(readBackstagePromiseBook(db.pool,query),/access denied/);
  assert.equal((await readBackstagePromiseBook(db.pool,{...query,promotionId:rivalPromotionId})).entries.length,0);
  assert.ok((await readBackstagePromiseBook(db.pool,{...query,playerId:owner})).entries.some(e=>e.id.startsWith("story:")));
 }finally{await db.close();}
});
