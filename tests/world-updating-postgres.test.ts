import {readPlayerWorldOverview} from "../src/db/player-world-overview.js";
import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {postgresPool,withSqlClient} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {loadRingsideCommentary} from "../src/db/ringside-commentary.js";
import {openAiIncentiveModel} from "../src/domain/openai-incentive-policy.js";
import {readLiveEditorialDiagnostics} from "../src/domain/live-editorial-diagnostics.js";
import {ringsideFieldCounts} from "../src/domain/terra-editorial-diagnostics.js";
import {RINGSIDE_PROMPT_VERSION} from "../src/domain/ringside-editorial.js";
import {startWorldUpdating,processWorldUpdate} from "../src/db/world-updating.js";
import {inspectWorldResolutionReadiness} from "../src/db/world-resolution-pipeline.js";
import {publishWeeklyWorldEditorial} from "../src/db/weekly-world-editorial.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";

const url=process.env.PPW_NEON_TEST_URL;
test("World Updating: dark week publishes once, crosses year boundary, resumes without advancing again",{skip:!url},async()=>{
 const db=postgresPool(url!,2);
 const worldId="update-"+randomUUID();
 const scope={worldId,year:1,week:52};
 let calls=0;
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Updating regression",seed:123,rulesetVersion:"test"});
   await tx.query("UPDATE ppw_worlds SET year=2,week=1,phase='OPEN' WHERE world_id=$1",[worldId]);
   await startWorldUpdating(tx,scope);
  });
  const deps={terraKey:"mock",publish:async(_pool:typeof db.pool,_scope:typeof scope,key:string,_transport?:typeof fetch,terra?:string)=>{
   assert.equal(key,"");assert.equal(terra,"mock");calls++;throw Error("simulated provider failure");}};
  assert.equal((await processWorldUpdate(db.pool,{worldId,year:2,week:1},deps))?.status,"BLOCKED");
  assert.equal((await processWorldUpdate(db.pool,scope,deps))?.status,"PUBLISHED");
  assert.equal((await processWorldUpdate(db.pool,scope,deps))?.status,"PUBLISHED");
  assert.equal(calls,1);
  const rows=await withSqlClient(db.pool,tx=>tx.query("SELECT year,week,phase FROM ppw_worlds WHERE world_id=$1",[worldId]));
  assert.deepEqual(rows,[{year:2,week:1,phase:"OPEN"}]);
 }finally{await db.close();}
});

test("World Updating: all human shows are queued, failure is isolated, and concurrent attempts cannot double-dispatch",{skip:!url},async()=>{
 const db=postgresPool(url!,4),worldId="update-"+randomUUID(),scope={worldId,year:1,week:1};
 const owner="owner-"+worldId,rival="rival-"+worldId;
 const read=(sql:string)=>withSqlClient(db.pool,tx=>tx.query(sql,[worldId]));
 const cards=[["tv","home",5,"REGULAR"],["premium","home",7,"PREMIUM"],["rival-tv","rival",6,"REGULAR"],["rival-premium","rival",7,"PREMIUM"],["ai-tv","ai",4,"REGULAR"]] as const;
 let release=()=>{},started=()=>{};
 const gate=new Promise<void>(resolve=>{release=resolve});
 const entered=new Promise<void>(resolve=>{started=resolve});
 let calls:string[]=[],publicCalls=0;
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Multi-show update",seed:17,rulesetVersion:"test"});
   for(const id of ["home","rival","ai"])await addPromotion(tx,worldId,{id,name:id,tier:"LOCAL"});
   for(const [player,promotion] of [[owner,"home"],[rival,"rival"]]){
    await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[player]);
    await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[worldId,player]);
    await tx.query("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id,active) VALUES($1,$2,$3,true)",[worldId,player,promotion]);
   }
   for(const [show,promotion,day,kind] of cards){
    await tx.query("INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,show_day,booking_class) VALUES($1,$2,$3,1,1,'SUBMITTED',$4,$5)",[worldId,show,promotion,day,kind]);
    await tx.query("INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest) VALUES($1,$2,$3,1,1,$4,70,$5::jsonb,$6)",[worldId,promotion,show,"result-"+show,JSON.stringify({worldId,promotionId:promotion,showId:show,year:1,week:1,resolutionId:"result-"+show,crowdResponse:70,matches:[],segments:[]}),"a".repeat(64)]);
   }
   await tx.query("UPDATE ppw_worlds SET year=1,week=2,phase='OPEN' WHERE world_id=$1",[worldId]);
   await startWorldUpdating(tx,scope);
  });
  assert.deepEqual(await read("SELECT show_id FROM ppw_world_update_jobs WHERE world_id=$1 ORDER BY show_day,show_id"),[{show_id:"tv"},{show_id:"rival-tv"},{show_id:"premium"},{show_id:"rival-premium"}]);
  const noDispatch:typeof fetch=async()=>{throw Error("Viewer must not dispatch Terra");};
  const viewer={worldId,playerId:owner,promotionId:"home",showId:"tv"};
  assert.deepEqual(await loadRingsideCommentary(db.pool,viewer,"mock",noDispatch,"OPENAI"),{status:"pending"});
  await assert.rejects(loadRingsideCommentary(db.pool,{...viewer,playerId:rival},"mock",noDispatch,"OPENAI"),/unavailable to this controller/);
  const deps={terraKey:"mock",groqKey:"mock",
   generate:async(_pool:typeof db.pool,s:{showId:string})=>{
    calls.push(s.showId);
    if(s.showId==="tv"){started();await gate;}
    if(s.showId==="premium")return loadRingsideCommentary(db.pool,{...viewer,showId:s.showId},
     "mock",noDispatch,"OPENAI","UPDATE");
    return {status:"ready" as const,review:{showHeadline:"Headline",opening:"Opening",closing:"Closing",slots:[]}};
   },
   publish:async()=>{publicCalls++;throw Error("simulated public provider failure");}
  };
  const first=processWorldUpdate(db.pool,scope,deps);
  await Promise.race([entered,first.then(()=>{throw Error("Mock editorial did not start");})]);
  const waiting=await processWorldUpdate(db.pool,scope,deps);
  assert.equal(waiting?.status,"BLOCKED");
  assert.equal(waiting?.editorial?.state,"PROCESSING");
  assert.ok((waiting?.editorial?.retryAfterSeconds??0)>0);
  release();
  assert.equal((await first)?.status,"LIMIT_REACHED");
  await withSqlClient(db.pool,tx=>tx.query("UPDATE ppw_world_update_jobs SET state='PROCESSING',claim_until=clock_timestamp()-interval '1 second' WHERE world_id=$1 AND show_id='rival-tv'",[worldId]));
  assert.equal((await inspectWorldResolutionReadiness(db.pool,worldId)).editorialProgress?.state,"RECOVERY_AVAILABLE");
  const recovered=await processWorldUpdate(db.pool,scope,deps);
  assert.equal(recovered?.status,"LIMIT_REACHED");
  assert.equal(recovered?.editorial?.state,"RECOVERED");
  await withSqlClient(db.pool,tx=>tx.query(`INSERT INTO ppw_ringside_reports
   (world_id,promotion_id,show_id,prompt_version,receipt_digest,model,state,claim_token,claim_until)
   VALUES($1,'home','premium',$2,repeat('a',64),'gpt-6.1-terra','PENDING','interrupted',
    clock_timestamp()+interval '60 seconds')`,[worldId,RINGSIDE_PROMPT_VERSION]));
  const fallback=await processWorldUpdate(db.pool,scope,deps);
  assert.equal(fallback?.status,"LIMIT_REACHED");
  assert.equal(fallback?.editorial?.state,"FALLBACK");
  assert.deepEqual(await read("SELECT state,editorial_diagnostics FROM ppw_ringside_reports WHERE world_id=$1"),[{state:"FAILED",
   editorial_diagnostics:[{model:"gpt-6.1-terra",outcome:"FAILED",reason:"INTERRUPTED",
    elapsedMs:null,providerCalls:null,inputTokens:null,outputTokens:null}]}]);
  assert.equal((await processWorldUpdate(db.pool,scope,deps))?.status,"LIMIT_REACHED");
  assert.equal((await processWorldUpdate(db.pool,scope,deps))?.status,"PUBLISHED");
  assert.equal((await processWorldUpdate(db.pool,scope,deps))?.status,"PUBLISHED");
  assert.deepEqual(calls,["tv","rival-tv","premium","rival-premium"]);
  assert.equal(publicCalls,1);
  assert.deepEqual(await loadRingsideCommentary(db.pool,{...viewer,showId:"premium"},"mock",noDispatch,"OPENAI"),{status:"unavailable"});
  assert.deepEqual(await read("SELECT show_id,state FROM ppw_world_update_jobs WHERE world_id=$1 ORDER BY show_day,show_id"),[{show_id:"tv",state:"READY"},{show_id:"rival-tv",state:"READY"},{show_id:"premium",state:"FALLBACK"},{show_id:"rival-premium",state:"READY"}]);
  const home=await readPlayerWorldOverview(db.pool,worldId,owner);
  const away=await readPlayerWorldOverview(db.pool,worldId,rival);
  assert.deepEqual(home?.promotion?.latestShows?.map(show=>show.showId),["tv","premium"]);
  assert.deepEqual(away?.promotion?.latestShows?.map(show=>show.showId),["rival-tv","rival-premium"]);
  assert.deepEqual(await read("SELECT year,week,phase FROM ppw_worlds WHERE world_id=$1"),[{year:1,week:2,phase:"OPEN"}]);
 }finally{release();await db.close();}
});

test("an expired public editorial claim falls back once and an old worker cannot dispatch after recovery",{
 skip:!url,
},async()=>{
 const db=postgresPool(url!,3),worldId="expired-edition-"+randomUUID(),scope={worldId,year:1,week:1};
 const read=(sql:string)=>withSqlClient(db.pool,tx=>tx.query(sql,[worldId]));
 let providerCalls=0;
 const transport:typeof fetch=async()=>{providerCalls++;throw Error("No duplicate provider call");};
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Interrupted editorial",seed:12,rulesetVersion:"test"});
   await tx.query("UPDATE ppw_worlds SET week=2,phase='OPEN' WHERE world_id=$1",[worldId]);
   await tx.query("INSERT INTO ppw_world_news_weeks(world_id,year,week) VALUES($1,1,1)",[worldId]);
   await startWorldUpdating(tx,scope);
   await tx.query(`UPDATE ppw_world_update_runs SET public_state='PROCESSING',public_claim_token='expired',
    public_claim_until=clock_timestamp()-interval '1 second' WHERE world_id=$1`,[worldId]);
   await tx.query("INSERT INTO ppw_weekly_world_editorial(world_id,year,week,state) VALUES($1,1,1,'PENDING')",[worldId]);
  });
  const [first,second]=await Promise.all([
   processWorldUpdate(db.pool,scope,{groqKey:"mock",transport}),
   processWorldUpdate(db.pool,scope,{groqKey:"mock",transport})
  ]);
  assert.ok([first,second].some(r=>r?.editorial?.state==="FALLBACK"));
  assert.deepEqual(await read("SELECT state,diagnostic FROM ppw_weekly_world_editorial WHERE world_id=$1"),
   [{state:"FAILED",diagnostic:"INTERRUPTED"}]);
  assert.deepEqual(await read("SELECT phase,week,revision::text FROM ppw_worlds WHERE world_id=$1"),
   [{phase:"OPEN",week:2,revision:"1"}]);
  assert.equal((await processWorldUpdate(db.pool,scope,{groqKey:"mock",transport}))?.status,"PUBLISHED");
  assert.equal(providerCalls,0);
  // Simulate the alternative race in which the old invocation had not
  // created its nested claim before the recovery completed.
  await read("DELETE FROM ppw_weekly_world_editorial WHERE world_id=$1");
  assert.equal((await publishWeeklyWorldEditorial(db.pool,scope,"mock",transport,undefined,"expired")).state,"SKIPPED");
  assert.deepEqual(await read("SELECT state FROM ppw_weekly_world_editorial WHERE world_id=$1"),[]);
 }finally{await db.close();}
});

test("Sol recovers each field through the real weekly claim, report cache and owner read",{skip:!url},async t=>{
 const db=postgresPool(url!,4),worldId="sol-editorial-"+randomUUID(),owner="manager-"+worldId;
 const scope={worldId,year:1,week:43},viewer={worldId,playerId:owner,promotionId:"home",showId:"five"};
 const config={...openAiIncentiveModel("RESULTS"),key:"synthetic-sol",dailyCap:200_000,validThrough:Date.now()+600_000};
 const validMatch='Reed kept moving. The way she made Vale chase her was "mean" in the best way.';
 const validAngle="Reed gave the room a reason to go quiet.";
 const drafts={
  five:{showHeadline:"Nobody got to sit down",opening:"Three title changes transformed the night.",closing:"It finally felt like a rivalry.",
   slots:{
    card_0:{headline:"Reed sets the tempo",recap:validMatch},
    card_1:{headline:"No need to shout",recap:validAngle},
    card_2:{headline:"Card 3 takes its time",recap:"Both came out with something to prove. Crowd score: 84/100."},
    card_3:{headline:"The long way around",recap:"Eva Vale won the match by submission."},
    card_4:{headline:"The room got quiet",recap:'Hana Reed announced, "I signed the new contract and the rematch is official."'}
   }},
  single:{showHeadline:"First bell",opening:"Focus paid off.",closing:"Reed put in a shift.",slots:{card_0:{headline:"The room woke up",recap:"Eva Vale won the match."}}},
  all:{showHeadline:"<script>",opening:null,closing:"The rematch is confirmed in the private plans.",
   slots:{card_0:{headline:"Eva Vale won the match",recap:"Eva Vale won by disqualification."}}}
 };
 const cards=["five","single","all","malformed"] as const;
 const bodies:string[]=[];
 let caseIndex=0;
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Synthetic Ringside recovery",seed:43,rulesetVersion:"test"});
   await addPromotion(tx,worldId,{id:"home",name:"Crown Wrestling",tier:"LOCAL"});
   await addPromotion(tx,worldId,{id:"rival",name:"Rival Wrestling",tier:"LOCAL"});
   for(const [player,promotion] of [[owner,"home"],[owner+"-second","rival"]]){
    await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[player]);
    await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[worldId,player]);
    await tx.query("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id,active) VALUES($1,$2,$3,true)",[worldId,player,promotion]);
   }
   await tx.query("INSERT INTO ppw_people(world_id,person_id,name) VALUES($1,'reed','Hana Reed'),($1,'vale','Eva Vale')",[worldId]);
   const participants=["reed","vale"].map(personId=>({personId,contractId:"deal-"+personId}));
   const match={matchType:"SINGLES",family:"INDIVIDUAL",participants,intent:"TECHNICAL",
    plannedFinish:"CLEAN_PIN",plannedLengthMinutes:14,scriptedWinnerSide:"A",scriptedWinner:"reed"};
   const promo={kind:"PROMO",participants:participants.slice(0,1),actorIds:["reed"],targetIds:[]};
   for(const [i,showId] of cards.entries()){
    const promotionId=i%2?"rival":"home",bookingClass=i<2?"REGULAR":"PREMIUM";
    const matches=(i===0?[0,2,3]:[0]).map(position=>({matchId:"m"+position,position,crowdResponse:78,
     actualFinish:"CLEAN_PIN",actualWinnerSide:"A"}));
    const segments=(i===0?[1,4]:[]).map(position=>({slotId:"a"+position,position,kind:"PROMO",outcome:"HAPPENS",crowdResponse:79}));
    const receipt={worldId,promotionId,showId,year:1,week:43,resolutionId:"receipt-"+showId,crowdResponse:78.6,matches,segments};
    await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,show_day,booking_class,show_name)
     VALUES($1,$2,$3,1,43,'SUBMITTED',$4,$5,$2)`,[worldId,showId,promotionId,i+2,bookingClass]);
    await tx.query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
     VALUES($1,$2,$3,1,43,$4,78.6,$5::jsonb,repeat('a',64))`,[worldId,promotionId,showId,receipt.resolutionId,JSON.stringify(receipt)]);
    for(const m of matches){
     await tx.query(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
      VALUES($1,$2,$3,$4,'MATCH',$5::jsonb)`,[worldId,showId,m.matchId,m.position,JSON.stringify(match)]);
     await tx.query(`INSERT INTO ppw_completed_show_matches(world_id,show_id,match_id,position,crowd_response,actual_finish,actual_winner_side)
      VALUES($1,$2,$3,$4,78,'CLEAN_PIN','A')`,[worldId,showId,m.matchId,m.position]);
    }
    for(const a of segments){
     await tx.query(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
      VALUES($1,$2,$3,$4,'SEGMENT',$5::jsonb)`,[worldId,showId,a.slotId,a.position,JSON.stringify(promo)]);
     await tx.query(`INSERT INTO ppw_completed_show_segments(world_id,show_id,slot_id,position,kind,authored_outcome,crowd_response)
      VALUES($1,$2,$3,$4,'PROMO','HAPPENS',79)`,[worldId,showId,a.slotId,a.position]);
    }
   }
   await tx.query("UPDATE ppw_worlds SET week=44,phase='OPEN' WHERE world_id=$1",[worldId]);
   await startWorldUpdating(tx,scope);
  });
  const mock:typeof fetch=async(_url,request)=>{
   const body=String(request?.body);
   const sent=JSON.parse(body);
   const key=cards[caseIndex++]!;
   assert.equal(sent.model,config.model);
   assert.equal(sent.store,false);
   assert.equal(Object.keys(sent.response_format.json_schema.schema.properties.slots.properties).length,key==="five"?5:1);
   bodies.push(body);
   return new Response(JSON.stringify({choices:[{finish_reason:"stop",
    message:{content:key==="malformed"?"{":JSON.stringify(drafts[key])}}],
    usage:{prompt_tokens:1957,completion_tokens:1053,total_tokens:3010}}));
  };
  const deps={resultsIncentive:{selected:true,config},transport:mock};
  const started=performance.now();
  for(const _ of cards)assert.equal((await processWorldUpdate(db.pool,scope,deps))?.status,"LIMIT_REACHED");
  assert.deepEqual(await loadRingsideCommentary(db.pool,viewer,undefined,mock),{status:"pending"});
  assert.equal((await processWorldUpdate(db.pool,scope,deps))?.status,"PUBLISHED");
  const mixed=await loadRingsideCommentary(db.pool,viewer,undefined,mock);
  assert.ok(mixed.status==="ready");
  assert.equal(mixed.review.slots[0]?.recap,validMatch+" Hana Reed won by clean pinfall.");
  assert.equal(mixed.review.slots[1]?.recap,validAngle);
  assert.doesNotMatch(mixed.review.slots[2]!.headline,/card 3/i);
  assert.match(mixed.review.slots[2]!.recap,/Hana Reed/);
  assert.doesNotMatch(mixed.review.slots[2]!.recap,/84|crowd score/i);
  assert.deepEqual(await loadRingsideCommentary(db.pool,viewer,undefined,mock),mixed);
  assert.equal(mixed.review.slots[3]?.headline,"The long way around");
  assert.match(mixed.review.slots[3]!.recap,/Hana Reed/);
  assert.equal(mixed.review.slots[4]?.headline,"The room got quiet");
  assert.doesNotMatch(mixed.review.slots[4]!.recap,/contract|rematch/i);
  assert.equal(mixed.review.closing,drafts.five.closing);
  assert.notEqual(mixed.review.opening,drafts.five.opening);
  const saved=await withSqlClient(db.pool,tx=>tx.query<{show_id:string;state:string;editorial_diagnostics:unknown}>(`
   SELECT show_id,state,editorial_diagnostics FROM ppw_ringside_reports WHERE world_id=$1 ORDER BY show_id`,[worldId]));
  const get=(id:string)=>readLiveEditorialDiagnostics(saved.find(s=>s.show_id===id)?.editorial_diagnostics)[0]!;
  assert.equal(saved.find(s=>s.show_id==="five")?.state,"READY");
  assert.equal(get("five").providerCalls,1);
  assert.equal(get("five").fields!.slice(7,9),"iI");
  assert.doesNotMatch(JSON.stringify(saved),/84\/100|I signed the new contract/);
  assert.equal(get("five").complete,true);
  assert.equal(get("five").outcome,"RECOVERED");
  assert.deepEqual(ringsideFieldCounts(get("five").fields!),{accepted:7,cleaned:2,fallback:4});
  assert.deepEqual(ringsideFieldCounts(get("single").fields!),{accepted:4,cleaned:0,fallback:1});
  assert.deepEqual(ringsideFieldCounts(get("all").fields!),{accepted:0,cleaned:0,fallback:5});
  assert.equal(get("malformed").reason,"INVALID_OUTPUT");
  assert.equal(get("malformed").complete,true);
  assert.equal(saved.find(s=>s.show_id==="malformed")?.state,"FAILED");
  assert.equal((await processWorldUpdate(db.pool,scope,deps))?.status,"PUBLISHED");
  assert.equal(bodies.length,4);
  t.diagnostic(JSON.stringify({promptBytes:bodies.map(b=>Buffer.byteLength(b)),
   completionCeilings:bodies.map(b=>JSON.parse(b).max_completion_tokens),
   elapsedMs:Math.round(performance.now()-started),fields:get("five").fields}));
 }finally{await db.close();}
});
