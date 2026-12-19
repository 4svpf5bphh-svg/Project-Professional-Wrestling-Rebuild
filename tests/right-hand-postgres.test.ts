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
import {rightHandEditorialSlots,rightHandEditorialRequest,validateRightHandEditorial,RIGHT_HAND_EDITORIAL_MAX} from "../src/domain/right-hand-editorial.js";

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

test("Brick and Syble vary repeated risks while keeping the same certified facts",()=>{
 const evidence:RightHandEvidence={
  FINANCE:{id:"finance",health:"AT_RISK",cash:12340,net:-950},
  CONTRACT:{id:"terms",person:"worker",name:"Alix Vale",dates:0,expires:9,wage:60,fee:40},
  RESULTS:{id:"show",crowd:72,attendance:200,demand:250,capacity:300,best:83,bestKind:"MATCH"}
 };
 for(const character of ["BRICK","SYBLE"] as const){
  const editions=[4,5,6].map(week=>rightHandAdvice(evidence,character,week));
  assert.deepEqual(editions[1],rightHandAdvice(evidence,character,5));
  for(const category of ["FINANCE","CONTRACT","RESULTS"]){
   const items=editions.map(edition=>edition.find(item=>item.category===category)!);
   assert.equal(new Set(items.map(item=>item.copy)).size,3);
   assert.equal(new Set(items.map(item=>item.detail)).size,1);
  }
  assert.match(editions[0]![0]!.detail,/950.*12,340/);
 }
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
   await tx.query(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
    VALUES($1,'past','standout',0,'MATCH','{"participants":[{"personId":"home-worker","contractId":"home-contract","side":"A"}]}')`,[worldId]);
   await tx.query(`INSERT INTO ppw_completed_show_matches(world_id,show_id,match_id,position,crowd_response,actual_finish,actual_winner_side)
    VALUES($1,'past','standout',0,88,'PIN','A')`,[worldId]);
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
  const review=await readRightHandResults(db.pool,owner,"past");
  assert.equal(review?.items[0]?.category,"RESULTS");
  assert.match(review?.items[0]?.detail??"",/Home-canary/);
  const snapshot=await sql("SELECT evidence->'RESULTS'->'past'->'highlight' AS highlight FROM ppw_right_hand_packets WHERE world_id=$1 AND promotion_id='home'");
  assert.deepEqual(snapshot[0]?.highlight,{position:0,finish:"PIN",winnerSide:"A",weakest:88,slotCount:1,cast:[{name:"Home-canary",side:"A"}]});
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
  // MPR11.9: switching adviser keeps the same facts; each adviser orders
  // the non-urgent items by their own priorities. Medical still leads.
  assert.deepEqual(restyled?.items.map(item=>item.id).sort(),home?.items.map(item=>item.id).sort());
  assert.equal(restyled?.items[0]?.category,"MEDICAL");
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
  return Response.json({choices:[{finish_reason:"stop",message:{content:JSON.stringify({advice:[{slot:"S1",
   brick:"Trim the recurring bill first, boss. Keep enough back for the next card.",
   syble:"Protect the next card, darling. Cut recurring commitments before spending on another event."}]})}}],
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
  assert.equal(payloads[0]?.max,RIGHT_HAND_EDITORIAL_MAX);
  assert.ok(payloads[0]!.bytes<6500);
  const rows=await withSqlClient(db.pool,tx=>tx.query<{promotion_id:string;editorial_state:string;editorial_copy:unknown}>(`SELECT promotion_id,editorial_state,editorial_copy
   FROM ppw_right_hand_packets WHERE world_id=$1 AND week_index=1 ORDER BY promotion_id`,[worldId]));
  assert.equal(rows.length,2);
  assert.ok(rows.every(row=>row.editorial_state==="READY"));
  assert.deepEqual(rows[0]?.editorial_copy,rows[1]?.editorial_copy);
  const homeView=(await readPlayerWorldOverview(db.pool,worldId,home.playerId))?.promotion?.rightHand;
  const rivalView=(await readPlayerWorldOverview(db.pool,worldId,rival.playerId))?.promotion?.rightHand;
  assert.match(homeView?.items.find(i=>i.category==="FINANCE")?.copy??"",/Trim the recurring bill/);
  assert.match(rivalView?.items.find(i=>i.category==="FINANCE")?.copy??"",/Protect the next card, darling/);
  await saveRightHandPreference(db.pool,home,{character:"SYBLE",editorialOptIn:true});
  assert.match((await readPlayerWorldOverview(db.pool,worldId,home.playerId))?.promotion?.rightHand?.items.find(i=>i.category==="FINANCE")?.copy??"",/Protect the next card, darling/);
  assert.equal(payloads.length,2);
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


test("original assistant prose is per-slot, evidence-scoped, paired and safely falls back",()=>{
 const show={id:"owned-show",crowd:70,attendance:800,demand:950,capacity:1000,best:88,bestKind:"MATCH" as const,
  highlight:{position:2,finish:"PIN",winnerSide:"A",cast:[{name:"Home-canary",side:"A"},{name:"Other-canary",side:"B"}],weakest:40,slotCount:5}};
 const slots=rightHandEditorialSlots({CONTRACT:{id:"private-contract",person:"private-id",name:"Contract-canary",dates:0,expires:4,wage:100,fee:50},
  RESULTS:{"owned-show":show,"second-show":{...show,id:"second-show"}}});
 assert.equal(slots.length,3);
 const body=JSON.stringify(rightHandEditorialRequest(slots,null));
 assert.doesNotMatch(body,/private-contract|private-id|owned-show|second-show|Home-canary|Other-canary|Contract-canary/);
 assert.match(body,/winnerSide|weakest|slotCount/);
 const good={slot:"S2",brick:"Put [W1] and [W2] back in the mix, boss. Give the next chapter room to breathe.",
  syble:"Build around [W1] and [W2], darling. Make the next chapter a reason to buy a ticket."};
 const result=validateRightHandEditorial(slots,{advice:[
  {slot:"S1",brick:"Try [W9] instead.",syble:"Keep [W1] in reserve."},good,
  {slot:"S3",brick:"[W1] signed a contract.",syble:"Spend 500 on an extra date."}
 ]});
 assert.deepEqual(Object.keys(result),["RESULTS:owned-show"]);
 assert.match(result["RESULTS:owned-show"]!.BRICK,/Home-canary and Other-canary/);
 assert.match(result["RESULTS:owned-show"]!.SYBLE,/darling/);
 assert.deepEqual(Object.keys(validateRightHandEditorial(slots,{advice:[good,good]})),[]);
});

test("programme advice uses anonymous cast and chapter context without leaking names or IDs",()=>{
 const slots=rightHandEditorialSlots({PROGRAMME:{id:"secret-story",heat:79,repetition:0,activities:8,direction:null,booked:false,planned:null,previous:["SEGMENT",73,4],
 editorialContext:{blueprint:"TITLE_CHASE",format:"RELATIONSHIP",cast:[{name:"Private Alpha",side:"A"},{name:"Private Beta",side:"B"}]}}});
 const body=JSON.stringify(rightHandEditorialRequest(slots,null));
 assert.match(body,/TITLE_CHASE/);assert.match(body,/previous/);assert.match(body,/\[W1\]/);
 assert.doesNotMatch(body,/secret-story|Private Alpha|Private Beta/);
 const advice=validateRightHandEditorial(slots,{advice:[{slot:"S1",brick:"Put [W1] opposite [W2] in a short interview. Make the challenge the point, not another speech.",syble:"Let [W1] challenge [W2] on the microphone. Give the audience a reason to return."}]});
 assert.match(advice.PROGRAMME!.BRICK,/Private Alpha opposite Private Beta/);
});
