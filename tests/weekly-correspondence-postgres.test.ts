import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {postgresPool,withSqlClient} from "../src/db/postgres.js";
import {withWorldTransaction,type TransactionPool} from "../src/db/transaction.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {decideBackstageRequest} from "../src/db/backstage-conversations.js";
import {dispatchCardRpc} from "../src/web/card-rpc.js";
import {startWorldUpdating,processWorldUpdate} from "../src/db/world-updating.js";
import {inspectWorldResolutionReadiness} from "../src/db/world-resolution-pipeline.js";
import {readPortablePersonaWorkspace} from "../src/db/portable-persona-workspace.js";
import {GEMINI_DIALOGUE_MODEL,type GeminiEditorialConfig} from "../src/domain/gemini-editorial-policy.js";
import {openAiIncentiveModel,type OpenAiIncentive} from "../src/domain/openai-incentive-policy.js";

const url=process.env.PPW_NEON_TEST_URL;

function meteredPool(base:TransactionPool){
 let statements=0,rows=0,sqlBytes=0,writes=0;
 const pool:TransactionPool={
  async connect(){
   const client=await base.connect();
   return {
    release:()=>client.release(),
    async query<T extends Record<string,unknown>>(sql:string,params:readonly unknown[]=[]){
     const res=await client.query<T>(sql,params);
     const trimmed=sql.trim().toUpperCase();
     if(!["BEGIN","COMMIT","ROLLBACK"].includes(trimmed)){
      statements++;
      rows+=res.length;
      sqlBytes+=Buffer.byteLength(JSON.stringify(res),"utf8");
      if(/^(?:INSERT|UPDATE|DELETE|WITH\b[\s\S]*?\b(?:INSERT|UPDATE|DELETE)\b)/.test(trimmed))writes++;
     }
     return res;
    }
   };
  }
 };
 return {
  pool,
  read:()=>({statements,rows,sqlBytes,writes}),
  reset:()=>{statements=0;rows=0;sqlBytes=0;writes=0;}
 };
}

async function cleanupWorld(pool:TransactionPool,worldId:string,playerIds:readonly string[]){
 await withWorldTransaction(pool,async tx=>{
  for(const table of [
   "ppw_world_update_dialogue_jobs","ppw_world_update_jobs","ppw_world_update_runs",
   "ppw_completed_show_matches","ppw_completed_show_segments","ppw_completed_shows",
   "ppw_card_slots","ppw_booking_drafts",
   "ppw_backstage_promotion_trust","ppw_backstage_requests","ppw_command_receipts",
   "ppw_ledger_events","ppw_contracts","ppw_people","ppw_promotion_controls",
   "ppw_memberships","ppw_promotions"
  ])await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[worldId]);
  if(playerIds.length)await tx.query("DELETE FROM ppw_players WHERE player_id=ANY($1::text[])",[playerIds]);
  await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[worldId]);
  await tx.query("DELETE FROM ppw_openai_incentive_daily_usage",[]);
  await tx.query("DELETE FROM ppw_gemini_monthly_usage",[]);
 });
}

test("Weekly correspondence: zero sync RPC AI, batched Hydrogen+Sol routing, intervening events, two-manager confidentiality, publication boundary and measured workload",{
 skip:!url?"Disposable PostgreSQL not configured":false
},async()=>{
 const db=postgresPool(url!,6),suffix=randomUUID();
 const worldId="weekly-corr-"+suffix;
 const promoA="cwa-"+suffix,promoB="gwf-"+suffix;
 const playerA="mgrA-"+suffix,playerB="mgrB-"+suffix;
 const finch="finch-"+suffix,punk="punk-"+suffix,taker="taker-"+suffix,mjf="mjf-"+suffix,rivalStar="rivalstar-"+suffix;
 const reqFinch="req-finch-"+suffix,reqPunk="req-punk-"+suffix,reqTaker="req-taker-"+suffix;
 const reqMjfIncoming="req-mjf-in-"+suffix,reqRival="req-rival-"+suffix,reqRivalIncoming="req-rival-in-"+suffix;
 const showA="show-a-"+suffix;

 const hydrogen:GeminiEditorialConfig={key:"gem-fixture",monthlyCapMicrousd:8_000_000,model:GEMINI_DIALOGUE_MODEL};
 const sol:OpenAiIncentive={...openAiIncentiveModel("DIALOGUE"),key:"sol-fixture",dailyCap:200_000,validThrough:Date.now()+3_600_000};

 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Two-Manager Weekly Correspondence",seed:77,rulesetVersion:"test"});
   await addPromotion(tx,worldId,{id:promoA,name:"Chaotic Wrestling Alliance",tier:"REGIONAL"});
   await addPromotion(tx,worldId,{id:promoB,name:"Global Wrestling Federation",tier:"REGIONAL"});
   await tx.query("INSERT INTO ppw_players(player_id) VALUES($1),($2)",[playerA,playerB]);
   await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE'),($1,$3,'ACTIVE')",[worldId,playerA,playerB]);
   await tx.query("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id,active) VALUES($1,$2,$3,true),($1,$4,$5,true)",[worldId,playerA,promoA,playerB,promoB]);
   await tx.query("UPDATE ppw_worlds SET year=1,week=1,phase='OPEN' WHERE world_id=$1",[worldId]);
   await tx.query(`INSERT INTO ppw_people(world_id,person_id,name,morale,momentum,recognition,fatigue,safety,career_stage) VALUES
    ($1,$2,'Leo Finch',62,58,45,20,88,'PROSPECT'),
    ($1,$3,'CM Punk',42,64,85,30,78,'VETERAN'),
    ($1,$4,'The Undertaker',74,80,95,40,95,'VETERAN'),
    ($1,$5,'MJF',44,50,90,25,80,'PRIME'),
    ($1,$6,'Leo Finch',70,70,75,20,85,'PRIME')`,
    [worldId,finch,punk,taker,mjf,rivalStar]);
   for(const [cid,pid,promo] of [
    ["c1-"+suffix,finch,promoA],["c2-"+suffix,punk,promoA],["c3-"+suffix,taker,promoA],
    ["c4-"+suffix,mjf,promoA],["c5-"+suffix,rivalStar,promoB]
   ]){
    await tx.query("INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,family,status,remaining_dates,expires_week_index) VALUES($1,$2,$3,$4,'EXCLUSIVE','SIGNED',NULL,52)",[worldId,cid,pid,promo]);
   }
   await tx.query("INSERT INTO ppw_backstage_promotion_trust(world_id,promotion_id,person_id,trust) VALUES($1,$2,$3,64),($1,$2,$4,34),($1,$2,$5,72),($1,$6,$7,65)",
    [worldId,promoA,finch,punk,taker,promoB,rivalStar]);
   // Week 1 incoming requests for Manager A (routine MORALE + complex CONTRACT & TITLE_AMBITION) and Manager B (routine CREATIVE)
   await tx.query(`INSERT INTO ppw_backstage_requests(world_id,request_id,promotion_id,person_id,kind,created_week_index,status,personality_voice,relevant_title) VALUES
    ($1,$2,$3,$4,'MORALE',0,'PENDING',true,NULL),
    ($1,$5,$3,$6,'CONTRACT',0,'PENDING',true,NULL),
    ($1,$7,$3,$8,'TITLE_AMBITION',0,'PENDING',true,'CWA World Championship'),
    ($1,$9,$10,$11,'CREATIVE',0,'PENDING',true,'Rival Ace Private Cup')`,
    [worldId,reqFinch,promoA,finch,reqPunk,punk,reqTaker,taker,reqRival,promoB,rivalStar]);
   // Prior broken promise for CM Punk in Promotion A only (must NEVER leak to Promotion B)
   await tx.query(`INSERT INTO ppw_backstage_requests(world_id,request_id,promotion_id,person_id,kind,created_week_index,responded_week_index,settled_week_index,decision,due_week_index,status,personality_voice) VALUES
    ($1,$2,$3,$4,'CREATIVE',0,0,0,'PROMISE_SEGMENT',0,'BROKEN',true)`,
    [worldId,"prior-broken-"+suffix,promoA,punk]);
  });

  // 1. Week 1: Manager A responds via Backstage decision RPC — ZERO AI provider calls synchronously!
  const ctxA={pool:db.pool,actor:{playerId:playerA}};
  const d1=await dispatchCardRpc(ctxA,"backstageDecision",{
   worldId,promotionId:promoA,requestId:"rpc-1-"+suffix,expectedRevision:0,conversationId:reqFinch,decision:"TALK"
  });
  assert.equal((d1 as {status:string}).status,"APPLIED");
  const d2=await decideBackstageRequest(db.pool,{worldId,promotionId:promoA,playerId:playerA,requestId:"rpc-2-"+suffix,expectedRevision:1,conversationId:reqPunk,decision:"EXPLORE_RENEWAL"});
  assert.equal(d2.status,"APPLIED");
  const d3=await decideBackstageRequest(db.pool,{worldId,promotionId:promoA,playerId:playerA,requestId:"rpc-3-"+suffix,expectedRevision:2,conversationId:reqTaker,decision:"DECLINE"});
  assert.equal(d3.status,"APPLIED");
  const dB=await decideBackstageRequest(db.pool,{worldId,promotionId:promoB,playerId:playerB,requestId:"rpc-4-"+suffix,expectedRevision:3,conversationId:reqRival,decision:"TALK"});
  assert.equal(dB.status,"APPLIED");

  // 2. Certify Week 1 show for Promotion A (Leo Finch wins vs MJF at CWA Weekly) + insert Week 2 incoming messages
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,show_day,booking_class,show_name) VALUES($1,$2,$3,1,1,'SUBMITTED',5,'REGULAR','CWA Weekly')",
    [worldId,showA,promoA]);
   await tx.query("INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload) VALUES($1,$2,'m1',1,'MATCH',$3::jsonb)",
    [worldId,showA,JSON.stringify({participants:[{personId:finch,side:"A"},{personId:mjf,side:"B"}]})]);
   await tx.query("INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest) VALUES($1,$2,$3,1,1,'res-a',82,'{}'::jsonb,repeat('a',64))",
    [worldId,promoA,showA]);
   await tx.query("INSERT INTO ppw_completed_show_matches(world_id,show_id,match_id,position,crowd_response,actual_finish,actual_winner_side) VALUES($1,$2,'m1',1,82,'CLEAN','A')",
    [worldId,showA]);
   // Week 2 new incoming messages (created_week_index = 1): MJF loss streak in Promo A (complex), the rival Leo Finch booking omission in Promo B (routine)
   await tx.query(`INSERT INTO ppw_backstage_requests(world_id,request_id,promotion_id,person_id,kind,created_week_index,status,personality_voice,observed_losses,observed_absent_weeks) VALUES
    ($1,$2,$3,$4,'LOSS_STREAK',1,'PENDING',true,3,NULL),
    ($1,$5,$6,$7,'BOOKING_OMISSION',1,'PENDING',true,NULL,3)`,
    [worldId,reqMjfIncoming,promoA,mjf,reqRivalIncoming,promoB,rivalStar]);
   // Move World clock to Week 2 and start World Updating
   await tx.query("UPDATE ppw_worlds SET year=1,week=2,phase='OPEN' WHERE world_id=$1",[worldId]);
   await startWorldUpdating(tx,{worldId,year:1,week:1});
  });

  // Verify early disclosure fence BEFORE dialogue/public stages finish: Week 2 incoming messages are hidden!
  const beforeA=await readPortablePersonaWorkspace(db.pool,{worldId,promotionId:promoA,playerId:playerA,personId:mjf});
  assert.equal(beforeA.conversations.length,0,"Week 2 incoming message must NOT be disclosed during UPDATING");

  // 3. Drive World Updating with metered pool and inspect exact provider batches & confidentiality!
  const meter=meteredPool(db.pool);
  const dispatches:Array<{provider:"HYDROGEN"|"SOL";promotion:string;keys:string[];items:number;requestBytes:number}>=[];
  const transport:typeof fetch=async(inputUrl,init)=>{
   const href=String(inputUrl);
   const rawBody=String(init?.body??"");
   const parsed=JSON.parse(rawBody);
   if(href.includes(GEMINI_DIALOGUE_MODEL)){
    assert.equal(parsed.generationConfig.thinkingConfig.thinkingLevel,"LOW");
    const items=JSON.parse(parsed.contents[0].parts[0].text) as Array<{key:string;mode:string;promotion:string;wrestler:{name:string};interveningCertifiedEvents?:Array<{showName:string;result:string}>}>;
    const promoSet=new Set(items.map(i=>i.promotion));
    assert.equal(promoSet.size,1,"Never combine two human promotions in one Hydrogen request");
    const promo=items[0]!.promotion;
    if(promo==="Global Wrestling Federation"){
     assert.ok(items.every(i=>i.wrestler.name==="Leo Finch"));
     assert.match(rawBody,/Rival Ace Private Cup/);
     assert.doesNotMatch(rawBody,/Chaotic Wrestling Alliance|CM Punk|The Undertaker|MJF|CWA Weekly|BROKEN/);
    }else{
     assert.doesNotMatch(rawBody,/Global Wrestling Federation|Rival Ace/);
     // Verify Leo Finch's reply carries his intervening certified win at CWA Weekly
     const finchItem=items.find(i=>i.wrestler.name==="Leo Finch"&&i.mode==="REPLY");
     assert.ok(finchItem?.interveningCertifiedEvents?.some(e=>e.showName==="CWA Weekly"&&e.result==="WON"));
    }
    dispatches.push({provider:"HYDROGEN",promotion:promo,keys:items.map(i=>i.key),items:items.length,requestBytes:Buffer.byteLength(rawBody)});
    const out=Object.fromEntries(items.map(i=>[i.key,
     i.mode==="INCOMING"
      ?`Sitting out 3 weeks at ${i.promotion} has been rough, and I'm ready to get back in the ring.`
      :promo==="Chaotic Wrestling Alliance"&&i.wrestler.name==="Leo Finch"
       ?"Coming off that win at CWA Weekly, I appreciate you hearing me out and I'm ready to build on it."
       :`I appreciate you taking the time to hear my pitch at ${i.promotion}.`
    ]));
    return new Response(JSON.stringify({
     candidates:[{finishReason:"STOP",content:{parts:[{text:JSON.stringify(out)}]}}],
     usageMetadata:{promptTokenCount:680,candidatesTokenCount:140,thoughtsTokenCount:220,totalTokenCount:1040}
    }),{status:200,headers:{"content-type":"application/json"}});
   }
   assert.equal(parsed.model,"gpt-6.1-sol");
   assert.equal(parsed.reasoning_effort,"low");
   const items=JSON.parse(parsed.messages[1].content) as Array<{key:string;mode:string;promotion:string;wrestler:{name:string}}>;
   assert.equal(new Set(items.map(i=>i.promotion)).size,1,"Never combine two human promotions in one Sol request");
   assert.equal(items[0]!.promotion,"Chaotic Wrestling Alliance");
   assert.doesNotMatch(rawBody,/Global Wrestling Federation|Rival Ace/);
   dispatches.push({provider:"SOL",promotion:items[0]!.promotion,keys:items.map(i=>i.key),items:items.length,requestBytes:Buffer.byteLength(rawBody)});
   const out=Object.fromEntries(items.map(i=>[i.key,
    i.wrestler.name==="CM Punk"
     ?"After that missed booking earlier, talk is cheap—put real terms on the Contract Desk and we'll see."
     :i.wrestler.name==="The Undertaker"
      ?"You gave me a straight answer on the CWA World Championship. I'll earn my way back into that conversation."
      :"Three losses is 3 too many for someone carrying Chaotic Wrestling Alliance on my back. Where is this going?"
   ]));
   return new Response(JSON.stringify({
    choices:[{finish_reason:"stop",message:{content:JSON.stringify(out)}}],
    usage:{prompt_tokens:920,completion_tokens:310,total_tokens:1230,completion_tokens_details:{reasoning_tokens:160}}
   }),{status:200,headers:{"content-type":"application/json"}});
  };

  const updateScope={worldId,year:1,week:1};
  const deps={
   dialogueRoutine:hydrogen,
   dialogueComplex:{selected:true,config:sol},
   transport,
   generate:async()=>({status:"ready" as const,review:{showHeadline:"H",opening:"O",closing:"C",slots:[]}})
  };
  // Stage 1: SHOW job for Promo A
  const s1=await processWorldUpdate(db.pool,updateScope,deps);
  assert.equal(s1?.steps[0]?.action,"PREPARE_SHOW_ARTICLE");

  // Stage 2 & 3: DIALOGUE jobs (Promo A and Promo B separately!) — meter EXACT incremental SQL workload!
  meter.reset();
  const s2=await processWorldUpdate(meter.pool,updateScope,deps);
  assert.equal(s2?.steps[0]?.action,"PREPARE_WRESTLER_CORRESPONDENCE");
  assert.equal(s2?.editorial?.state,"READY");
  const promo1Meter=meter.read();

  meter.reset();
  const s3=await processWorldUpdate(meter.pool,updateScope,deps);
  assert.equal(s3?.steps[0]?.action,"PREPARE_WRESTLER_CORRESPONDENCE");
  assert.equal(s3?.editorial?.state,"READY");
  const promo2Meter=meter.read();

  // Verify early disclosure is STILL blocked while phase = UPDATING (after dialogue finished, before PUBLIC!)
  const stillUpdatingA=await readPortablePersonaWorkspace(db.pool,{worldId,promotionId:promoA,playerId:playerA,personId:finch});
  assert.equal(stillUpdatingA.conversations.find(c=>c.conversationId===reqFinch)?.editorialReply,undefined);
  assert.equal(stillUpdatingA.conversations.find(c=>c.conversationId===reqFinch)?.awaitingWeeklyReply,true);
  const stillUpdatingMjf=await readPortablePersonaWorkspace(db.pool,{worldId,promotionId:promoA,playerId:playerA,personId:mjf});
  assert.equal(stillUpdatingMjf.conversations.length,0);

  // Simulate a manager who already read the original message in Week 1.
  await withSqlClient(db.pool,tx=>tx.query("UPDATE ppw_backstage_requests SET read_week_index=0 WHERE world_id=$1 AND request_id=$2",[worldId,reqFinch]));
  // Stage 4: PUBLIC edition -> reopens World to Week 2 OPEN for BOTH human managers simultaneously!
  const s4=await processWorldUpdate(db.pool,updateScope,deps);
  assert.equal(s4?.status,"PUBLISHED");

  // Verify exact batching: Promo A = 1 Hydrogen (1 routine item) + 1 Sol (3 complex items); Promo B = 1 Hydrogen (2 routine items), 0 Sol!
  assert.equal(dispatches.length,3);
  assert.equal(dispatches.filter(d=>d.provider==="HYDROGEN").length,2);
  assert.equal(dispatches.filter(d=>d.provider==="SOL").length,1);

  // Verify Hydrogen thinking tokens were billed on shared Gemini monthly ledger (2 calls x (680*3 + 360*15) = 2 x 7440 = 14880 microusd)
  const [gemLedger]=await withSqlClient(db.pool,tx=>tx.query<{call_count:number;spent_microusd:string;reported_input_tokens:string;reported_output_tokens:string}>(
   "SELECT call_count,spent_microusd::text,reported_input_tokens::text,reported_output_tokens::text FROM ppw_gemini_monthly_usage",[]));
  assert.equal(gemLedger?.call_count,2);
  assert.equal(gemLedger?.reported_input_tokens,"1360");
  assert.equal(gemLedger?.reported_output_tokens,"720"); // 2 * (140 visible + 220 thinking)
  assert.equal(gemLedger?.spent_microusd,"14880");

  // Verify Sol usage recorded on separate SOL_ASTRA group ledger
  const oaiLedger=await withSqlClient(db.pool,tx=>tx.query<{model_group:string;total_tokens:string}>(
   "SELECT model_group,total_tokens::text FROM ppw_openai_incentive_daily_usage ORDER BY model_group",[]));
  assert.deepEqual(oaiLedger,[{model_group:"SOL_ASTRA",total_tokens:"1230"}]);

  // Verify BOTH human players see their published Week 2 correspondence, with zero reads/writes/calls on reopen!
  meter.reset();
  const viewFinch=await readPortablePersonaWorkspace(meter.pool,{worldId,promotionId:promoA,playerId:playerA,personId:finch});
  const threadReadMeter=meter.read();
  assert.equal(threadReadMeter.writes,0,"Opening Backstage must execute zero writes");
  assert.ok(threadReadMeter.statements<=10,"Backstage thread read stays within <=10 SQL budget");
  assert.match(viewFinch.conversations.find(c=>c.conversationId===reqFinch)?.editorialReply??"",/CWA Weekly/);
  assert.equal(viewFinch.conversations.find(c=>c.conversationId===reqFinch)?.awaitingWeeklyReply,undefined);
  assert.equal(viewFinch.roster.find(p=>p.personId===finch)?.latestIncoming?.read_week_index,null,"Published reply must appear unread even if the original message was read");

  const viewPunk=await readPortablePersonaWorkspace(db.pool,{worldId,promotionId:promoA,playerId:playerA,personId:punk});
  assert.match(viewPunk.conversations.find(c=>c.conversationId===reqPunk)?.editorialReply??"",/Contract Desk/);

  const viewTaker=await readPortablePersonaWorkspace(db.pool,{worldId,promotionId:promoA,playerId:playerA,personId:taker});
  assert.match(viewTaker.conversations.find(c=>c.conversationId===reqTaker)?.editorialReply??"",/CWA World Championship/);

  const viewMjf=await readPortablePersonaWorkspace(db.pool,{worldId,promotionId:promoA,playerId:playerA,personId:mjf});
  assert.match(viewMjf.conversations.find(c=>c.conversationId===reqMjfIncoming)?.editorialMessage??"",/3 too many/);

  const viewRival=await readPortablePersonaWorkspace(db.pool,{worldId,promotionId:promoB,playerId:playerB,personId:rivalStar});
  assert.match(viewRival.conversations.find(c=>c.conversationId===reqRival)?.editorialReply??"",/Global Wrestling Federation/);
  assert.match(viewRival.conversations.find(c=>c.conversationId===reqRivalIncoming)?.editorialMessage??"",/3 weeks/);

  // Re-running inbox read stays strictly within 5 SQL statements and 0 writes
  meter.reset();
  await readPortablePersonaWorkspace(meter.pool,{worldId,promotionId:promoA,playerId:playerA,inboxOnly:true});
  const inboxMeter=meter.read();
  assert.equal(inboxMeter.statements,5);
  assert.equal(inboxMeter.writes,0);

  // Assert bounded incremental SQL workload for weekly correspondence stages
  assert.ok(promo1Meter.statements<=20,`Promo 1 dialogue stage statements=${promo1Meter.statements}`);
  assert.ok(promo2Meter.statements<=16,`Promo 2 dialogue stage statements=${promo2Meter.statements}`);
  console.info("MPR5B weekly correspondence measured workload:",JSON.stringify({
   promoA_HydrogenAndSol:promo1Meter,
   promoB_HydrogenOnly:promo2Meter,
   backstageInboxRead:inboxMeter,
   backstageThreadRead:threadReadMeter,
   dispatches
  }));
 }finally{
  await cleanupWorld(db.pool,worldId,[playerA,playerB]).finally(()=>db.close());
 }
});

test("Weekly correspondence: interrupted World Updating and provider failures recover cleanly with deterministic fallbacks and zero duplicate calls",{
 skip:!url?"Disposable PostgreSQL not configured":false
},async()=>{
 const db=postgresPool(url!,5),suffix=randomUUID();
 const worldId="weekly-fail-"+suffix,promoId="cwa-"+suffix,playerId="mgr-"+suffix,personId="p-"+suffix;
 const req1="req1-"+suffix,req2="req2-"+suffix;
 const sol:OpenAiIncentive={...openAiIncentiveModel("DIALOGUE"),key:"sol-fixture",dailyCap:200_000,validThrough:Date.now()+3_600_000};
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Failure & Recovery",seed:19,rulesetVersion:"test"});
   await addPromotion(tx,worldId,{id:promoId,name:"CWA",tier:"LOCAL"});
   await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[playerId]);
   await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[worldId,playerId]);
   await tx.query("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id,active) VALUES($1,$2,$3,true)",[worldId,playerId,promoId]);
   await tx.query("INSERT INTO ppw_people(world_id,person_id,name,morale,momentum) VALUES($1,$2,'CM Punk',40,50)",[worldId,personId]);
   await tx.query("INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,family,status,remaining_dates,expires_week_index) VALUES($1,$2,$3,$4,'EXCLUSIVE','SIGNED',NULL,52)",[worldId,"c-"+suffix,personId,promoId]);
   await tx.query(`INSERT INTO ppw_backstage_requests(world_id,request_id,promotion_id,person_id,kind,created_week_index,responded_week_index,decision,status,personality_voice) VALUES
    ($1,$2,$3,$4,'CONTRACT',0,0,'TALK','ANSWERED',true),
    ($1,$5,$3,$4,'LOSS_STREAK',1,NULL,NULL,'PENDING',true)`,[worldId,req1,promoId,personId,req2]);
   await tx.query("UPDATE ppw_worlds SET year=1,week=2,phase='OPEN' WHERE world_id=$1",[worldId]);
   await startWorldUpdating(tx,{worldId,year:1,week:1});
   // Simulate an interrupted worker that claimed items as PENDING and then crashed before expiring
   await tx.query(`UPDATE ppw_world_update_dialogue_jobs SET state='PROCESSING',claim_token='dead-worker',
    claim_until=clock_timestamp()-interval '1 second' WHERE world_id=$1`,[worldId]);
   await tx.query(`UPDATE ppw_backstage_requests SET editorial_reply_state='PENDING' WHERE world_id=$1 AND request_id=$2`,[worldId,req1]);
   await tx.query(`UPDATE ppw_backstage_requests SET editorial_message_state='PENDING' WHERE world_id=$1 AND request_id=$2`,[worldId,req2]);
  });

  // Inspection must report RECOVERY_AVAILABLE for expired dialogue job!
  const readiness=await inspectWorldResolutionReadiness(db.pool,worldId);
  assert.equal(readiness.editorialProgress?.state,"RECOVERY_AVAILABLE");

  let providerCalls=0;
  const transport:typeof fetch=async()=>{providerCalls++;return new Response("Provider down",{status:502});};
  const updateScope={worldId,year:1,week:1};
  // Recovery closes pending claims as FAILED without repeating the expired attempt!
  const recovered=await processWorldUpdate(db.pool,updateScope,{dialogueComplex:{selected:true,config:sol},transport});
  assert.equal(recovered?.steps[0]?.action,"PREPARE_WRESTLER_CORRESPONDENCE");
  assert.equal(recovered?.editorial?.state,"FALLBACK");
  assert.equal(providerCalls,0,"Expired interrupted correspondence attempt must not repeat provider call");

  // World completes and publishes cleanly!
  const pub=await processWorldUpdate(db.pool,updateScope,{});
  assert.equal(pub?.status,"PUBLISHED");
  const rows=await withSqlClient(db.pool,tx=>tx.query<{request_id:string;editorial_reply_state:string|null;editorial_message_state:string|null}>(
   "SELECT request_id,editorial_reply_state,editorial_message_state FROM ppw_backstage_requests WHERE world_id=$1 ORDER BY request_id",[worldId]));
  assert.equal(rows.find(r=>r.request_id===req1)?.editorial_reply_state,"FAILED");
  assert.equal(rows.find(r=>r.request_id===req2)?.editorial_message_state,"FAILED");
 }finally{
  await cleanupWorld(db.pool,worldId,[playerId]).finally(()=>db.close());
 }
});

test("Weekly correspondence: HTTP 502 and malformed/rejected provider responses never block World Updating",{
 skip:!url?"Disposable PostgreSQL not configured":false
},async()=>{
 const db=postgresPool(url!,4),suffix=randomUUID();
 const worldId="weekly-bad-"+suffix,promoId="cwa-"+suffix,playerId="mgr-"+suffix,personId="p-"+suffix,reqId="req-"+suffix;
 const sol:OpenAiIncentive={...openAiIncentiveModel("DIALOGUE"),key:"sol-fixture",dailyCap:200_000,validThrough:Date.now()+3_600_000};
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Bad Output Fallback",seed:29,rulesetVersion:"test"});
   await addPromotion(tx,worldId,{id:promoId,name:"CWA",tier:"LOCAL"});
   await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[playerId]);
   await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[worldId,playerId]);
   await tx.query("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id,active) VALUES($1,$2,$3,true)",[worldId,playerId,promoId]);
   await tx.query("INSERT INTO ppw_people(world_id,person_id,name,morale,momentum) VALUES($1,$2,'MJF',40,50)",[worldId,personId]);
   await tx.query("INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,family,status,remaining_dates,expires_week_index) VALUES($1,$2,$3,$4,'EXCLUSIVE','SIGNED',NULL,52)",[worldId,"c-"+suffix,personId,promoId]);
   await tx.query("INSERT INTO ppw_backstage_requests(world_id,request_id,promotion_id,person_id,kind,created_week_index,responded_week_index,decision,status,personality_voice) VALUES($1,$2,$3,$4,'CONTRACT',0,0,'TALK','ANSWERED',true)",[worldId,reqId,promoId,personId]);
   await tx.query("UPDATE ppw_worlds SET year=1,week=2,phase='OPEN' WHERE world_id=$1",[worldId]);
   await startWorldUpdating(tx,{worldId,year:1,week:1});
  });
  let calls=0;
  const updateScope={worldId,year:1,week:1};
  const step1=await processWorldUpdate(db.pool,updateScope,{
   dialogueComplex:{selected:true,config:sol},
   transport:async()=>{
    calls++;
    return new Response(JSON.stringify({
     choices:[{finish_reason:"stop",message:{content:JSON.stringify({r0:"I've signed a new $500,000 contract and I'm booked to win the title!"})}}],
     usage:{prompt_tokens:400,completion_tokens:40,total_tokens:440}
    }),{status:200,headers:{"content-type":"application/json"}});
   }
  });
  assert.equal(calls,1);
  assert.equal(step1?.editorial?.state,"FALLBACK");
  assert.equal((await processWorldUpdate(db.pool,updateScope,{}))?.status,"PUBLISHED");
  const view=await readPortablePersonaWorkspace(db.pool,{worldId,promotionId:promoId,playerId,personId});
  assert.equal(view.conversations[0]?.editorialReply,undefined,"Rejected hallucination must fall back to deterministic copy");
 }finally{
  await cleanupWorld(db.pool,worldId,[playerId]).finally(()=>db.close());
 }
});
