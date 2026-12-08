import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {postgresPool,withSqlClient} from "../src/db/postgres.js";
import {withWorldTransaction,type TransactionPool} from "../src/db/transaction.js";
import {createWorld,addPromotion,type SqlRows} from "../src/db/world-operations.js";
import {rightHandRolloverSql,saveRightHandPreference,readRightHandHistory,readRightHandResults} from "../src/db/right-hand.js";
import {readPlayerWorldOverview} from "../src/db/player-world-overview.js";
import {readContractDesk} from "../src/db/contract-desk-workspace.js";
import {readSixWeekPlanner} from "../src/db/planner-workspace.js";
import {readStaffWorkspace} from "../src/db/staff-workspace.js";
import {readProgrammeWorkspace} from "../src/db/programme-workspace.js";
import {processWorldUpdate,startWorldUpdating} from "../src/db/world-updating.js";
import {MeasuredQuerySession} from "../src/db/query-meter.js";
import {openAiIncentiveModel,openAiIncentiveRoute} from "../src/domain/openai-incentive-policy.js";
import {rightHandAdvice,type RightHandEvidence} from "../src/domain/right-hand.js";

const url=process.env.PPW_NEON_TEST_URL;
const installOwner=async(tx:SqlRows,worldId:string,promotionId:string,playerId:string,tier:"GLOBAL"|"LOCAL")=>{
 await addPromotion(tx,worldId,{id:promotionId,name:promotionId,tier});
 await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[playerId]);
 await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[worldId,playerId]);
 await tx.query("INSERT INTO ppw_promotion_controls(world_id,promotion_id,player_id,active) VALUES($1,$2,$3,true)",[worldId,promotionId,playerId]);
};
const mockSol={...openAiIncentiveModel("ADVICE"),key:"offline-fixture",dailyCap:200_000,validThrough:Date.now()+3_600_000};

test("Brick and Syble express the same factual priorities and actions",()=>{
 const evidence:RightHandEvidence={CONTRACT:{id:"terms",name:"Synthetic wrestler",person:"person",dates:0,expires:2,wage:100,fee:50},BOOK:{id:"show",scheduled:true,venue:"venue",hasCard:true}};
 const brick=rightHandAdvice(evidence,"BRICK",1,["BOOK"]);
 const syble=rightHandAdvice(evidence,"SYBLE",1,["BOOK"]);
 assert.notDeepEqual(brick.map(item=>item.copy),syble.map(item=>item.copy));
 assert.deepEqual(brick.map(({copy,...item})=>item),syble.map(({copy,...item})=>item));
 assert.deepEqual(rightHandAdvice({},"BRICK",1),[]);
 assert.equal(openAiIncentiveRoute({},"synthetic","ADVICE").config,undefined);
});

test("weekly briefs stay private through publication, match live facts and remember signed renewals",{skip:!url},async()=>{
 const db=postgresPool(url!,4),worldId="right-hand-"+randomUUID();
 const owner={worldId,promotionId:"home",playerId:"player-"+worldId};
 const rival={worldId,promotionId:"rival",playerId:"rival-"+worldId};
 const sql=(query:string,params:unknown[]=[])=>
  withSqlClient(db.pool,tx=>tx.query(query,[worldId,...params]));
 const readHome=(playerId:string,pool=db.pool)=>readPlayerWorldOverview(pool,worldId,playerId);
 const meter=new MeasuredQuerySession("assignment2-right-hand-home");
 const measured:TransactionPool={async connect(){
  const client=await db.pool.connect();
  return {release:()=>client.release(),
   query:<T extends Record<string,unknown>>(query:string,params:readonly unknown[])=>
    meter.execute(()=>client.query<T>(query,params))};
 }};
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Assistant fixtures",seed:19,rulesetVersion:"test"});
   await installOwner(tx,worldId,owner.promotionId,owner.playerId,"GLOBAL");
   await installOwner(tx,worldId,rival.promotionId,rival.playerId,"LOCAL");
   await tx.query("INSERT INTO ppw_people(world_id,person_id,name) VALUES($1,'home-worker','Home-canary'),($1,'rival-worker','Rival-canary')",[worldId]);
   await tx.query(`INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,family,status,
    start_week_index,expires_week_index,remaining_dates) VALUES
    ($1,'home-contract','home-worker','home','LIMITED_NON_EXCLUSIVE','SIGNED',0,2,2),
    ($1,'rival-contract','rival-worker','rival','LIMITED_NON_EXCLUSIVE','SIGNED',0,2,2)`,[worldId]);
   await tx.query(`INSERT INTO ppw_programmes(world_id,promotion_id,programme_id,status,heat,repetition,activity_count)
    VALUES($1,'home','hot','ACTIVE',55,2,2)`,[worldId]);
   await tx.query("INSERT INTO ppw_venues(world_id,venue_id,name,capacity) VALUES($1,'test-venue','Test Venue',150)",[worldId]);
   await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,show_day,venue_id,booking_expected_demand)
    VALUES($1,'past','home',1,1,'SUBMITTED',2,'test-venue',NULL),($1,'current','home',1,2,'DRAFT',3,'test-venue',500)`,[worldId]);
   await tx.query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
    VALUES($1,'home','past',1,1,'receipt',72,$2::jsonb,repeat('b',64))`,[worldId,
     JSON.stringify({worldId,promotionId:"home",showId:"past",year:1,week:1,resolutionId:"receipt",crowdResponse:72,matches:[],segments:[]})]);
   await tx.query(`INSERT INTO ppw_medical_absences(world_id,person_id,show_id,match_id,
    injured_week_index,cleared_week_index,weeks_out,severity,status)
    VALUES($1,'home-worker','past','injury-match',0,2,2,'MINOR','ACTIVE')`,[worldId]);
  });
  assert.equal((await readHome(owner.playerId))?.promotion?.rightHand,undefined);
  await assert.rejects(saveRightHandPreference(db.pool,{...owner,playerId:rival.playerId},
   {character:"SYBLE",editorialOptIn:true}),/control required/i);
  await saveRightHandPreference(db.pool,owner,{character:"BRICK",editorialOptIn:false});
  await saveRightHandPreference(db.pool,rival,{character:"SYBLE",editorialOptIn:true});
  assert.equal((await readHome(owner.playerId))?.promotion?.rightHand?.character,"BRICK");
  assert.deepEqual((await readHome(owner.playerId))?.promotion?.rightHand?.items,[]);
  const scope={worldId,year:1,week:1};
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_worlds SET week=2 WHERE world_id=$1",[worldId]);
   await tx.query(rightHandRolloverSql,[worldId,1,1,"{}",true]);
   await startWorldUpdating(tx,scope);
  });
  assert.deepEqual((await readHome(owner.playerId))?.promotion?.rightHand?.items,[]);
  assert.equal(await readRightHandResults(db.pool,owner,"past"),null);
  assert.equal((await processWorldUpdate(db.pool,scope,{}))?.status,"LIMIT_REACHED");
  assert.equal((await processWorldUpdate(db.pool,scope,{}))?.status,"PUBLISHED");
  assert.equal((await processWorldUpdate(db.pool,scope,{}))?.status,"PUBLISHED");
  const home=(await readHome(owner.playerId,measured))?.promotion?.rightHand;
  const abroad=(await readHome(rival.playerId))?.promotion?.rightHand;
  assert.ok(home?.items.some(item=>item.category==="STAFF"));
  assert.ok(home?.items.some(item=>item.category==="BOOK"));
  assert.ok(home?.items.some(item=>item.category==="VENUE"));
  assert.ok(home?.items.some(item=>item.category==="PROGRAMME"));
  assert.match(JSON.stringify(home),/Home-canary/);
  assert.doesNotMatch(JSON.stringify(home),/Rival-canary|"RESULTS"/);
  assert.match(JSON.stringify(abroad),/Rival-canary/);
  assert.doesNotMatch(JSON.stringify(abroad),/Home-canary/);
  assert.equal(meter.assertBudget({maxQueries:1,maxResultBytes:5000}).queryCount,1);
  console.log(JSON.stringify(meter.sample()));
  assert.equal((await readRightHandResults(db.pool,owner,"past"))?.items[0]?.category,"RESULTS");
  assert.equal(await readRightHandResults(db.pool,rival,"past"),null);
  assert.equal(await readRightHandResults(db.pool,{...owner,playerId:rival.playerId},"past"),null);
  const desk=()=>readContractDesk(db.pool,worldId,owner.playerId,owner.promotionId);
  assert.equal((await desk()).rightHand?.items[0]?.id,"home-contract");
  assert.ok((await readStaffWorkspace(db.pool,owner)).rightHand?.items.some(item=>item.category==="STAFF"));
  assert.equal(home?.items[0]?.category,"MEDICAL");
  assert.ok(!abroad?.items.some(item=>item.category==="MEDICAL"));
  assert.equal((await readProgrammeWorkspace(db.pool,owner)).rightHand?.items[0]?.id,"hot");
  assert.equal((await readSixWeekPlanner(db.pool,owner)).rightHand?.items[0]?.category,"BOOK");

  await saveRightHandPreference(db.pool,owner,{character:"SYBLE",editorialOptIn:false});
  const restyled=(await readHome(owner.playerId))?.promotion?.rightHand;
  assert.equal(restyled?.character,"SYBLE");
  assert.deepEqual(restyled?.items.map(item=>item.id),home?.items.map(item=>item.id));
  assert.equal((await sql("SELECT count(*)::integer AS packets FROM ppw_right_hand_packets WHERE world_id=$1"))[0]?.packets,2);
  await sql(`INSERT INTO ppw_contract_date_requests(world_id,request_id,contract_id,promotion_id,person_id,additional_dates,status,created_week_index)
   VALUES($1,'request','home-contract','home','home-worker',2,'PENDING',1)`);
  await sql("UPDATE ppw_booking_drafts SET revision=revision+1,status='SUBMITTED' WHERE world_id=$1 AND draft_id='current'");
  await sql("UPDATE ppw_programmes SET status='INACTIVE' WHERE world_id=$1 AND programme_id='hot'");
  assert.equal((await desk()).rightHand,undefined);
  assert.equal((await readSixWeekPlanner(db.pool,owner)).rightHand,undefined);
  assert.equal((await readProgrammeWorkspace(db.pool,owner)).rightHand,undefined);
  assert.equal((await readHome(owner.playerId))?.promotion?.rightHand?.items.some(i=>i.category==="CONTRACT"),false);
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`INSERT INTO ppw_contract_renewal_proposals(world_id,proposal_id,contract_id,promotion_id,person_id,status,created_week_index,proposed_terms)
    VALUES($1,'signed-next','home-contract','home','home-worker','ACCEPTED',1,
     '{"family":"LIMITED_NON_EXCLUSIVE","termWeeks":12,"dateEntitlement":8}')`,[worldId]);
   await tx.query("UPDATE ppw_worlds SET week=3 WHERE world_id=$1",[worldId]);
   await tx.query(rightHandRolloverSql,[worldId,1,2,"{}",false]);
  });
  const next=(await readHome(owner.playerId))?.promotion?.rightHand;
  assert.ok(!next?.items.some(item=>item.category==="MEDICAL"));
  assert.match(next?.continuity??"",/signed terms/);
  const archive=await readRightHandHistory(db.pool,owner);
  assert.equal(archive[0]?.character,"BRICK");
  assert.ok(archive[0]?.items.some(item=>item.id==="home-contract"));
  assert.doesNotMatch(JSON.stringify(archive),/Rival-canary|"RESULTS"/);
 }finally{await db.close();}
});

test("Sol advice opt-in uses one shared-ledger claim per promotion with expiry recovery and quiet-week fallback",{skip:!url},async()=>{
 const db=postgresPool(url!,5),worldId="right-hand-claims-"+randomUUID();
 const scope={worldId,year:1,week:1},home={worldId,promotionId:"home",playerId:"home-"+worldId};
 const rival={worldId,promotionId:"rival",playerId:"rival-"+worldId};
 const quiet={worldId,promotionId:"quiet",playerId:"quiet-"+worldId};
 const payloads:{body:string;bytes:number;model:string;max:number}[]=[];
 const measuredFrom=performance.now();
 let release=()=>{},started=()=>{};
 const gate=new Promise<void>(resolve=>{release=resolve;});
 const entered=new Promise<void>(resolve=>{started=resolve;});
 const transport:typeof fetch=async(_uri,options)=>{
  const body=String(options?.body),request=JSON.parse(body);
  assert.doesNotMatch(body,/home-worker|rival-worker|Home-canary|Rival-canary/);
  payloads.push({body,bytes:Buffer.byteLength(body),model:request.model,max:request.max_completion_tokens});
  started();await gate;
  return Response.json({choices:[{finish_reason:"stop",message:{content:JSON.stringify({alternate:["FINANCE"]})}}],
   usage:{prompt_tokens:244,completion_tokens:70,total_tokens:314}});
 };
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Assistant dispatch regression",seed:31,rulesetVersion:"test"});
   for(const manager of [home,rival,quiet])await installOwner(tx,worldId,manager.promotionId,manager.playerId,"LOCAL");
   await tx.query("UPDATE ppw_promotions SET last_weekly_net=-245 WHERE world_id=$1 AND promotion_id<>'quiet'",[worldId]);
  });
  for(const manager of [home,rival,quiet])
   await saveRightHandPreference(db.pool,manager,{character:manager===rival?"SYBLE":"BRICK",editorialOptIn:true});
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_worlds SET week=2 WHERE world_id=$1",[worldId]);
   await tx.query(rightHandRolloverSql,[worldId,1,1,"{}",true]);
   await startWorldUpdating(tx,scope);
  });
  const deps={advice:mockSol,transport};
  const first=processWorldUpdate(db.pool,scope,deps);
  await Promise.race([entered,first.then(()=>{throw Error("No mocked advice dispatch");})]);
  assert.equal((await processWorldUpdate(db.pool,scope,deps))?.status,"BLOCKED");
  assert.equal((await readPlayerWorldOverview(db.pool,worldId,home.playerId))?.promotion?.rightHand?.items.length,0);
  release();
  assert.equal((await first)?.editorial?.state,"READY");
  assert.equal((await processWorldUpdate(db.pool,scope,deps))?.editorial?.state,"READY");
  assert.equal((await processWorldUpdate(db.pool,scope,deps))?.status,"PUBLISHED");
  assert.equal((await processWorldUpdate(db.pool,scope,deps))?.status,"PUBLISHED");
  assert.equal(payloads.length,2);
  assert.equal(payloads[0]?.body,payloads[1]?.body,"equivalent evidence uses the same request for Brick and Syble");
  assert.equal(payloads[0]?.model,"gpt-6.1-sol");
  assert.equal(payloads[0]?.max,400);
  assert.ok(payloads[0]!.bytes<1800);
  const rows=await withSqlClient(db.pool,tx=>tx.query(`SELECT promotion_id,editorial_state,alternate_categories
   FROM ppw_right_hand_packets WHERE world_id=$1 AND week_index=1 ORDER BY promotion_id`,[worldId]));
  assert.deepEqual(rows,[
   {promotion_id:"home",editorial_state:"READY",alternate_categories:["FINANCE"]},
   {promotion_id:"rival",editorial_state:"READY",alternate_categories:["FINANCE"]},
  ]);
  const next={...scope,week:2};
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_worlds SET week=3 WHERE world_id=$1",[worldId]);
   await tx.query(rightHandRolloverSql,[worldId,1,2,"{}",true]);
   await startWorldUpdating(tx,next);
   await tx.query(`UPDATE ppw_right_hand_packets SET editorial_state='PROCESSING',claim_token=$2,
    claim_until=clock_timestamp()-interval '1 second' WHERE world_id=$1 AND week_index=2 AND promotion_id='rival'`,
    [worldId,randomUUID()]);
  });
  assert.equal((await processWorldUpdate(db.pool,next,deps))?.editorial?.state,"FALLBACK");
  assert.equal((await processWorldUpdate(db.pool,next,{...deps,advice:{...mockSol,dailyCap:1}}))?.editorial?.state,"FALLBACK");
  assert.equal((await processWorldUpdate(db.pool,next,deps))?.status,"PUBLISHED");
  assert.equal(payloads.length,2,"an expired claim and an allowance rejection have no transport");
  console.log(JSON.stringify({mockEditorial:payloads.map(({bytes,model,max})=>({bytes,model,max})),
   elapsedMs:Math.round(performance.now()-measuredFrom)}));
 }finally{release();await db.close();}
});
