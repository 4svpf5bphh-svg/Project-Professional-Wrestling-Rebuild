import test from "node:test";
import assert from "node:assert/strict";
import {postgresPool,withSqlClient} from "../src/db/postgres.js";
import {claimOpenAiPreview,settleOpenAiPreview,requestOpenAiEditorialPreview,
 estimateTerraPreviewMicropounds,claimOpenAiMonthlyPreview,OPENAI_MONTHLY_CAP_MICROPOUNDS}
 from "../src/db/openai-editorial-preview.js";
const url=process.env.PPW_NEON_TEST_URL;
test("Paid OpenAI comparisons are off unless separately opted in",async()=>{
 const {paidPreviewEnabled}=await import("../src/db/openai-editorial-preview.js");
 assert.equal(paidPreviewEnabled({OPENAI_API_KEY:"fixture"}),false);
 assert.equal(paidPreviewEnabled({PPW_ALLOW_PAID_AI_PREVIEW:"YES"}),false);
 assert.equal(paidPreviewEnabled({PPW_ALLOW_PAID_AI_PREVIEW:"YES",OPENAI_API_KEY:"fixture"}),true);
 let queried=false,called=false;
 const pool={connect:async()=>{queried=true;throw Error("No SQL allowed");}};
 const result=await requestOpenAiEditorialPreview({
  key:"fixture",enabled:false,pool:pool as never,
  body:{max_completion_tokens:400,messages:[]},
  transport:async()=>{called=true;throw Error("No paid API allowed");}
 });
 assert.equal(result.status,403);assert.equal(queried,false);assert.equal(called,false);
});
test("Paid preview caps simultaneous multiplayer calls and never touches Groq usage",{
 skip:!url?"Disposable PostgreSQL not configured":false
},async()=>{
 const db=postgresPool(url!,4);
 try{
  await withSqlClient(db.pool,sql=>sql.query(
   "DELETE FROM ppw_openai_preview_daily_usage WHERE usage_day=timezone('UTC',now())::date",[]));
  const claims=await Promise.all(Array.from({length:8},
   ()=>claimOpenAiPreview(db.pool,10000)));
  assert.equal(claims.filter(Boolean).length,4,"four paid previews per UTC day");
  await settleOpenAiPreview(db.pool,claims.find(Boolean)!,{
   ok:true,usage:{inputTokens:500,outputTokens:350}});
  const stats=await withSqlClient(db.pool,sql=>sql.query<{
   call_count:number;reserved_tokens:number;input:string;output:string}>(
   "SELECT call_count,reserved_tokens,reported_input_tokens::text AS input,"+
   "reported_output_tokens::text AS output FROM ppw_openai_preview_daily_usage "+
   "WHERE usage_day=timezone('UTC',now())::date",[]));
  assert.deepEqual(stats[0],{
   call_count:4,reserved_tokens:30850,input:"500",output:"350"});
  let invoked=false;
  const blocked=await requestOpenAiEditorialPreview({
   key:"fixture",enabled:true,pool:db.pool,
   body:{max_completion_tokens:500,messages:[]},
   transport:async()=>{invoked=true;return new Response("Unexpected");}});
  assert.equal(blocked.status,429);assert.equal(invoked,false);
 }finally{
  await withSqlClient(db.pool,sql=>sql.query(
   "DELETE FROM ppw_openai_preview_daily_usage WHERE usage_day=timezone('UTC',now())::date",[]))
   .finally(()=>db.close());
 }
});

test("Terra request reserves conservative money and strips unsupported temperature",()=>{
 const body=JSON.stringify({messages:[{role:"user",content:"Nine-card Ascension"}],
  max_completion_tokens:3600});
 const reserved=estimateTerraPreviewMicropounds(body,3600);
 assert.ok(reserved>18000&&reserved<50000);
 assert.ok(reserved<OPENAI_MONTHLY_CAP_MICROPOUNDS);
 assert.throws(()=>estimateTerraPreviewMicropounds(body,9000),/budget/);
});
test("Monthly preview budget is shared and blocks before the paid request",{
 skip:!url?"Disposable PostgreSQL not configured":false
},async()=>{
 const db=postgresPool(url!,4);
 try{
  await withSqlClient(db.pool,sql=>sql.query(
   "DELETE FROM ppw_openai_preview_monthly_usage WHERE usage_month=date_trunc('month',timezone('UTC',now()))::date",[]));
  const claims=await Promise.all(Array.from({length:12},
   ()=>claimOpenAiMonthlyPreview(db.pool,300000)));
  assert.equal(claims.filter(Boolean).length,10,"£3 aggregate budget is atomic");
  let invoked=false;
  const blocked=await requestOpenAiEditorialPreview({
   key:"fixture",enabled:true,pool:db.pool,
   body:{max_completion_tokens:500,messages:[]},
   transport:async()=>{invoked=true;return new Response("Unexpected");}
  });
  assert.equal(blocked.status,429);assert.equal(invoked,false);
 }finally{
  await withSqlClient(db.pool,sql=>sql.query(
   "DELETE FROM ppw_openai_preview_monthly_usage WHERE usage_month=date_trunc('month',timezone('UTC',now()))::date",[])).finally(()=>db.close());
 }
});

test("Successful Terra request settles a measured charge; failed request retains a safe reserve",{
 skip:!url?"Disposable PostgreSQL not configured":false
},async()=>{
 const db=postgresPool(url!,4);
 const day="timezone('UTC',now())::date";
 const month="date_trunc('month',timezone('UTC',now()))::date";
 try{
  await withSqlClient(db.pool,sql=>sql.query(
   "DELETE FROM ppw_openai_preview_daily_usage WHERE usage_day="+day,[]));
  await withSqlClient(db.pool,sql=>sql.query(
   "DELETE FROM ppw_openai_preview_monthly_usage WHERE usage_month="+month,[]));
  let calls=0;
  const successful=await requestOpenAiEditorialPreview({
   key:"test-only",enabled:true,pool:db.pool,
   body:{max_completion_tokens:750,temperature:1.05,messages:[{role:"user",content:"fixture"}]},
   transport:async(_url,init)=>{
    calls++;
    const body=JSON.parse(String(init?.body)) as Record<string,unknown>;
    assert.equal(body.model,"gpt-6.1-terra");
    assert.equal(body.reasoning_effort,"low");
    assert.equal(body.temperature,undefined);
    assert.equal(body.store,false);
    return new Response(JSON.stringify({
     usage:{prompt_tokens:500,completion_tokens:800},
     choices:[{message:{content:"valid fixture"}}]
    }),{status:200});
   }
  });
  assert.equal(successful.status,200);
  const first=await withSqlClient(db.pool,sql=>sql.query<{
   spent:string;reserved:string;calls:number;inp:string;out:string
  }>(
   "SELECT spent_micropounds::text AS spent,reserved_micropounds::text AS reserved,"+
   "call_count AS calls,reported_input_tokens::text AS inp,"+
   "reported_output_tokens::text AS out "+
   "FROM ppw_openai_preview_monthly_usage WHERE usage_month="+month,[]));
  assert.deepEqual(first[0],{
   spent:"9000",reserved:"0",calls:1,inp:"500",out:"800"
  });
  const rejected=await requestOpenAiEditorialPreview({
   key:"test-only",enabled:true,pool:db.pool,
   body:{max_completion_tokens:750,messages:[{role:"user",content:"second fixture"}]},
   transport:async()=>{calls++;return new Response("Temporary provider failure",{status:502});}
  });
  assert.equal(rejected.status,502);
  assert.equal(calls,2);
  const last=await withSqlClient(db.pool,sql=>sql.query<{
   spent:string;reserved:string;calls:number
  }>(
   "SELECT spent_micropounds::text AS spent,reserved_micropounds::text AS reserved,"+
   "call_count AS calls FROM ppw_openai_preview_monthly_usage WHERE usage_month="+month,[]));
  assert.equal(last[0]?.reserved,"0");
  assert.equal(last[0]?.calls,2);
  assert.ok(Number(last[0]?.spent)>Number(first[0]?.spent),
   "Unknown billable failure conservatively consumes the reserved allowance");
 }finally{
  await withSqlClient(db.pool,sql=>sql.query(
   "DELETE FROM ppw_openai_preview_daily_usage WHERE usage_day="+day,[]));
  await withSqlClient(db.pool,sql=>sql.query(
   "DELETE FROM ppw_openai_preview_monthly_usage WHERE usage_month="+month,[]))
   .finally(()=>db.close());
 }
});

test("Known OpenAI 429 billing refusal releases only the monthly MONEY reservation",{
 skip:!url?"Disposable PostgreSQL not configured":false
},async()=>{
 const db=postgresPool(url!,4);
 const day="timezone('UTC',now())::date";
 const month="date_trunc('month',timezone('UTC',now()))::date";
 try{
  await withSqlClient(db.pool,sql=>sql.query(
   "DELETE FROM ppw_openai_preview_daily_usage WHERE usage_day="+day,[]));
  await withSqlClient(db.pool,sql=>sql.query(
   "DELETE FROM ppw_openai_preview_monthly_usage WHERE usage_month="+month,[]));
  let calls=0;
  const denied=await requestOpenAiEditorialPreview({
   key:"fixture",enabled:true,pool:db.pool,
   body:{max_completion_tokens:750,messages:[{role:"user",content:"fixture"}]},
   transport:async()=>{
    calls++;
    return new Response(JSON.stringify({error:{type:"insufficient_quota",
     code:"credit_balance_exhausted",message:"Do not expose any private key"}}),
     {status:429});
   }
  });
  assert.equal(denied.status,429);
  assert.equal(denied.headers.get("x-ppw-openai-error-kind"),"CREDITS");
  assert.equal(denied.headers.get("x-ppw-openai-error-code"),
   "credit_balance_exhausted");
  assert.equal(calls,1,"Never automatically retry a credit error");
  const monthly=await withSqlClient(db.pool,sql=>sql.query<{
   spent:string;reserved:string;calls:number
  }>(
   "SELECT spent_micropounds::text AS spent,reserved_micropounds::text AS reserved,"+
   "call_count AS calls FROM ppw_openai_preview_monthly_usage WHERE usage_month="+month,[]));
  assert.deepEqual(monthly[0],{spent:"0",reserved:"0",calls:1});
  const daily=await withSqlClient(db.pool,sql=>sql.query<{
   call_count:number;failed_calls:number
  }>("SELECT call_count,failed_calls FROM ppw_openai_preview_daily_usage "+
   "WHERE usage_day="+day,[]));
  assert.deepEqual(daily[0],{call_count:1,failed_calls:1},
   "Keep daily attempt limit to stop unlimited credit-rejection retries");
 }finally{
  await withSqlClient(db.pool,sql=>sql.query(
   "DELETE FROM ppw_openai_preview_daily_usage WHERE usage_day="+day,[]));
  await withSqlClient(db.pool,sql=>sql.query(
   "DELETE FROM ppw_openai_preview_monthly_usage WHERE usage_month="+month,[]))
   .finally(()=>db.close());
 }
});
test("Unclassified 429 retains the conservative reserve to avoid undercounting",{
 skip:!url?"Disposable PostgreSQL not configured":false
},async()=>{
 const db=postgresPool(url!,4);
 const month="date_trunc('month',timezone('UTC',now()))::date";
 const day="timezone('UTC',now())::date";
 try{
  await withSqlClient(db.pool,sql=>sql.query(
   "DELETE FROM ppw_openai_preview_daily_usage WHERE usage_day="+day,[]));
  await withSqlClient(db.pool,sql=>sql.query(
   "DELETE FROM ppw_openai_preview_monthly_usage WHERE usage_month="+month,[]));
  const resp=await requestOpenAiEditorialPreview({
   key:"fixture",enabled:true,pool:db.pool,
   body:{max_completion_tokens:750,messages:[]},
   transport:async()=>new Response(JSON.stringify({error:{message:"Not enough"}}),
    {status:429})
  });
  assert.equal(resp.headers.get("x-ppw-openai-error-kind"),"UNKNOWN_429");
  const usage=await withSqlClient(db.pool,sql=>sql.query<{spent:string}>(
   "SELECT spent_micropounds::text AS spent FROM ppw_openai_preview_monthly_usage "+
   "WHERE usage_month="+month,[]));
  assert.ok(Number(usage[0]!.spent)>0,
   "Do not silently refund an error whose billing status cannot be classified");
 }finally{
  await withSqlClient(db.pool,sql=>sql.query(
   "DELETE FROM ppw_openai_preview_daily_usage WHERE usage_day="+day,[]));
  await withSqlClient(db.pool,sql=>sql.query(
   "DELETE FROM ppw_openai_preview_monthly_usage WHERE usage_month="+month,[]))
   .finally(()=>db.close());
 }
});

test("Daily token cap independently limits Terra even below four attempts",{
 skip:!url?"Disposable PostgreSQL not configured":false
},async()=>{
 const db=postgresPool(url!,4);
 const day="timezone('UTC',now())::date";
 try{
  await withSqlClient(db.pool,sql=>sql.query(
   "DELETE FROM ppw_openai_preview_daily_usage WHERE usage_day="+day,[]));
  const claims=await Promise.all(Array.from({length:4},
   ()=>claimOpenAiPreview(db.pool,25000)));
  assert.equal(claims.filter(Boolean).length,2,
   "50k daily token budget is independent of the four-attempt cap");
 }finally{
  await withSqlClient(db.pool,sql=>sql.query(
   "DELETE FROM ppw_openai_preview_daily_usage WHERE usage_day="+day,[]))
   .finally(()=>db.close());
 }
});
test("An already-expired deadline never calls OpenAI or consumes monthly money",{
 skip:!url?"Disposable PostgreSQL not configured":false
},async()=>{
 const db=postgresPool(url!,4);
 const day="timezone('UTC',now())::date";
 const month="date_trunc('month',timezone('UTC',now()))::date";
 try{
  await withSqlClient(db.pool,sql=>sql.query(
   "DELETE FROM ppw_openai_preview_daily_usage WHERE usage_day="+day,[]));
  await withSqlClient(db.pool,sql=>sql.query(
   "DELETE FROM ppw_openai_preview_monthly_usage WHERE usage_month="+month,[]));
  const controller=new AbortController();controller.abort();
  let calls=0;
  await assert.rejects(()=>requestOpenAiEditorialPreview({
   key:"fixture",enabled:true,pool:db.pool,signal:controller.signal,
   body:{max_completion_tokens:750,messages:[]},
   transport:async()=>{calls++;return new Response("Not called");}
  }));
  assert.equal(calls,0);
  const ledger=await withSqlClient(db.pool,sql=>sql.query<{
   spent:string;reserved:string
  }>("SELECT spent_micropounds::text AS spent,reserved_micropounds::text AS reserved "+
   "FROM ppw_openai_preview_monthly_usage WHERE usage_month="+month,[]));
  assert.deepEqual(ledger[0],{spent:"0",reserved:"0"});
 }finally{
  await withSqlClient(db.pool,sql=>sql.query(
   "DELETE FROM ppw_openai_preview_daily_usage WHERE usage_day="+day,[]));
  await withSqlClient(db.pool,sql=>sql.query(
   "DELETE FROM ppw_openai_preview_monthly_usage WHERE usage_month="+month,[]))
   .finally(()=>db.close());
 }
});

test("Gemini credit allowance is shared atomically across simultaneous requests",{
 skip:!url?"Disposable PostgreSQL not configured":false
},async()=>{
 const {claimGeminiEditorial}=await import("../src/db/gemini-editorial.js");
 const db=postgresPool(url!,4),month="date_trunc('month',timezone('UTC',now()))::date";
 try{
  await withSqlClient(db.pool,sql=>sql.query("DELETE FROM ppw_gemini_monthly_usage WHERE usage_month="+month,[]));
  const claims=await Promise.all(Array.from({length:12},()=>claimGeminiEditorial(db.pool,10000,50000)));
  assert.equal(claims.filter(Boolean).length,5);
  assert.equal(await claimGeminiEditorial(db.pool,1,50000),null);
 }finally{
  await withSqlClient(db.pool,sql=>sql.query("DELETE FROM ppw_gemini_monthly_usage WHERE usage_month="+month,[])).finally(()=>db.close());
 }
});

import {buildIncentiveEditorialRequest,requestOpenAiIncentiveEditorial} from "../src/db/openai-incentive-editorial.js";
import {openAiIncentiveModel,openAiIncentiveRoute} from "../src/domain/openai-incentive-policy.js";
const incentiveBody={
 max_completion_tokens:400,messages:[{role:"system",content:"Synthetic fixture instruction"},
  {role:"user",content:"Synthetic fixture facts"}],response_format:{type:"json_schema"}
};
const sol={...openAiIncentiveModel("RESULTS"),key:"isolated-fixture",validThrough:Date.now()+3_600_000,dailyCap:10_000};
test("Incentive routing requires independently verified project, balance, privacy and allowance",()=>{
 const env={PPW_MAIN_WORLD_ID:"fixture",PPW_MAIN_WORLD_APPROVED:"YES",VERCEL_ENV:"production",VERCEL_GIT_COMMIT_REF:"main",
  PPW_OPENAI_INCENTIVE_RESULTS:"YES",PPW_OPENAI_INCENTIVE_PROJECT_APPROVED:"YES",
  PPW_OPENAI_INCENTIVE_POSITIVE_BALANCE_VERIFIED:"YES",PPW_OPENAI_INCENTIVE_PRIVATE_SHARING_APPROVED:"YES",
  PPW_OPENAI_INCENTIVE_KEY:"isolated-fixture",PPW_OPENAI_INCENTIVE_VERIFIED_UNTIL:new Date(sol.validThrough).toISOString(),
  PPW_OPENAI_INCENTIVE_CAP_SOL_ASTRA:"120000"};
 assert.equal(openAiIncentiveRoute(env,"fixture","RESULTS").config?.model,"gpt-6.1-sol");
 for(const override of [{PPW_OPENAI_INCENTIVE_KEY:""},{PPW_OPENAI_INCENTIVE_CAP_SOL_ASTRA:"250000"},
  {PPW_OPENAI_INCENTIVE_PRIVATE_SHARING_APPROVED:"NO"},{PPW_OPENAI_INCENTIVE_POSITIVE_BALANCE_VERIFIED:"NO"},
  {PPW_OPENAI_INCENTIVE_VERIFIED_UNTIL:"2025-01-01"},{VERCEL_GIT_COMMIT_REF:"branch"},
  {OPENAI_API_KEY:"isolated-fixture"}]){
  assert.deepEqual(openAiIncentiveRoute({...env,...override},"fixture","RESULTS"),{selected:true});
 }
 assert.deepEqual(openAiIncentiveRoute(env,"other","RESULTS"),{selected:true});
 assert.deepEqual(openAiIncentiveRoute(env,"fixture","MEDIA"),{selected:false});
 const request=buildIncentiveEditorialRequest(sol,{...incentiveBody,tools:[{}],temperature:1,store:true});
 assert.equal(request?.model,"gpt-6.1-sol");
 assert.equal(request?.store,false);
 assert.doesNotMatch(JSON.stringify(request),/tools|temperature/);
});

test("Incentive allowance is atomic by UTC group, includes reasoning and retains unknown usage",{
 skip:!url?"Disposable PostgreSQL not configured":false
},async()=>{
 const db=postgresPool(url!,5);
 const clear=()=>withSqlClient(db.pool,sql=>sql.query("DELETE FROM ppw_openai_incentive_daily_usage",[]));
 const totals=()=>withSqlClient(db.pool,sql=>sql.query<{model_group:string;total_tokens:string}>(`
  SELECT model_group,total_tokens::text FROM ppw_openai_incentive_daily_usage
  WHERE usage_day=timezone('UTC',clock_timestamp())::date ORDER BY model_group`,[]));
 try{
  await clear();
  await withSqlClient(db.pool,sql=>sql.query(`
   INSERT INTO ppw_openai_incentive_daily_usage VALUES(timezone('UTC',clock_timestamp())::date-1,'SOL_ASTRA',200000)`,[]));
  let started=0;
  let start!:()=>void,finish!:()=>void;
  const inFlight=new Promise<void>(resolve=>{start=resolve;});
  const update=new Promise<void>(resolve=>{finish=resolve;});
  const body=incentiveBody;
  const base={pool:db.pool,body,signal:new AbortController().signal,fence:async()=>true};
  const waiting=requestOpenAiIncentiveEditorial({...base,config:sol,transport:async(_url,init)=>{
   started++;
   const sent=JSON.parse(String(init?.body));
   assert.equal(sent.model,"gpt-6.1-sol");assert.equal(sent.store,false);
   start();await update;
   return new Response(JSON.stringify({usage:{prompt_tokens:250,completion_tokens:140,total_tokens:390,
    completion_tokens_details:{reasoning_tokens:120}}}));
  }});
  await inFlight;
  try{
   const blocked=await requestOpenAiIncentiveEditorial({...base,config:{...sol,...openAiIncentiveModel("DIALOGUE")},
    transport:async()=>{started++;return new Response(null);}});
   assert.equal(blocked.status,429);
   assert.equal(blocked.headers.get("x-ppw-budget-exhausted"),"true");
   const media=await requestOpenAiIncentiveEditorial({...base,config:{...sol,...openAiIncentiveModel("MEDIA")},
    transport:async()=>new Response(null,{status:502})});
   assert.equal(media.status,502);
  }finally{finish();}
  assert.equal((await waiting).status,200);
  const after=await totals();
  assert.equal(started,1);assert.deepEqual(after[0],{model_group:"SOL_ASTRA",total_tokens:"390"});
  assert.ok(Number(after[1]?.total_tokens)>5000);
  let fences=0;
  await assert.rejects(requestOpenAiIncentiveEditorial({...base,config:sol,fence:async()=>++fences===1,
   transport:async()=>{throw Error("lost fence dispatched");}}),/claim expired or was superseded/);
  assert.deepEqual(await totals(),after);
  await assert.rejects(requestOpenAiIncentiveEditorial({...base,config:sol,
   transport:async()=>{throw new DOMException("Timed out","TimeoutError");}}),{name:"TimeoutError"});
  assert.ok(Number((await totals())[0]?.total_tokens)>5000);
 }finally{await clear().finally(()=>db.close());}
});

test("Weekly correspondence enriches the controller's recorded decision once in World Updating without leaking rival history or early disclosure",{
 skip:!url?"Disposable PostgreSQL not configured":false
},async()=>{
 const {randomUUID}=await import("node:crypto");
 const {createWorld,addPromotion}=await import("../src/db/world-operations.js");
 const {withWorldTransaction}=await import("../src/db/transaction.js");
 const {startWorldUpdating,processWorldUpdate}=await import("../src/db/world-updating.js");
 const {readPortablePersonaWorkspace}=await import("../src/db/portable-persona-workspace.js");
 const {decideBackstageRequest}=await import("../src/db/backstage-conversations.js");
 const db=postgresPool(url!,5),suffix=randomUUID();
 const worldId="dialogue-"+suffix,promotionId="home-"+suffix,playerId="owner-"+suffix,
  rivalId="rival-"+suffix,rivalPlayer="rival-owner-"+suffix,personId="finch-"+suffix;
 const conversationId="private-conversation-"+suffix;
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Dialogue fixture",seed:41,rulesetVersion:"test"});
   await addPromotion(tx,worldId,{id:promotionId,name:"Home Wrestling",tier:"LOCAL"});
   await addPromotion(tx,worldId,{id:rivalId,name:"Rival Wrestling",tier:"LOCAL"});
   await tx.query("INSERT INTO ppw_players(player_id) VALUES($1),($2)",[playerId,rivalPlayer]);
   await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE'),($1,$3,'ACTIVE')",[worldId,playerId,rivalPlayer]);
   await tx.query("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id) VALUES($1,$3,$2),($1,$4,$5)",[worldId,promotionId,playerId,rivalPlayer,rivalId]);
   await tx.query("UPDATE ppw_worlds SET week=2 WHERE world_id=$1",[worldId]);
   await tx.query("INSERT INTO ppw_people(world_id,person_id,name,morale,momentum) VALUES($1,$2,'Leo Finch',49,50)",[worldId,personId]);
   await tx.query("INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,family,status,remaining_dates,expires_week_index) VALUES($1,$2,$3,$4,'LIMITED_NON_EXCLUSIVE','SIGNED',4,52),($1,$5,$3,$6,'LIMITED_NON_EXCLUSIVE','SIGNED',4,52)",
    [worldId,"home-contract-"+suffix,personId,promotionId,"rival-contract-"+suffix,rivalId]);
   await tx.query(`INSERT INTO ppw_backstage_requests(world_id,request_id,promotion_id,person_id,kind,created_week_index,
     responded_week_index,settled_week_index,decision,due_week_index,status,personality_voice)
    VALUES($1,$2,$3,$4,'CREATIVE',1,NULL,NULL,NULL,NULL,'PENDING',true),
     ($1,$5,$3,$4,'MORALE',0,0,0,'PROMISE_APPEARANCE',0,'BROKEN',true),
     ($1,$6,$7,$4,'LOSS_STREAK',0,0,NULL,'TALK',NULL,'ANSWERED',true)`,
    [worldId,conversationId,promotionId,personId,"own-prior-"+suffix,"rival-previous-"+suffix,rivalId]);
   await tx.query("INSERT INTO ppw_backstage_promotion_trust(world_id,promotion_id,person_id,trust) VALUES($1,$2,$3,39)",[worldId,promotionId,personId]);
  });
  // Week 2 decision saves authoritatively with zero synchronous AI dispatch.
  const decision=await decideBackstageRequest(db.pool,{worldId,promotionId,playerId,conversationId,
   requestId:"decision-"+suffix,expectedRevision:0,decision:"TALK"});
  assert.equal(decision.status,"APPLIED");
  // Simulate Week 2 rollover into World Updating (clock moves to Week 3).
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_worlds SET year=1,week=3,phase='OPEN' WHERE world_id=$1",[worldId]);
   await startWorldUpdating(tx,{worldId,year:1,week:2});
  });
  let calls=0;
  let enterTransport!:()=>void, releaseReply!:()=>void;
  const inFlight=new Promise<void>(resolve=>{enterTransport=resolve;});
  const holdReply=new Promise<void>(resolve=>{releaseReply=resolve;});
  const generatedReply="I want to see intent turn into action at Home Wrestling, rather than be left waiting again.";
  const transport:typeof fetch=async(_url,init)=>{
   calls++;
   enterTransport();
   await holdReply;
   const payload=JSON.parse(String(init?.body));
   const context=JSON.parse(payload.messages[1].content);
   assert.equal(context.length,1);
   assert.equal(context[0].decision,"TALK");
   assert.equal(context[0].wrestler.trust,39);assert.equal(context[0].wrestler.morale,49);
   assert.deepEqual(context[0].promotionHistory,[{kind:"MORALE",decision:"PROMISE_APPEARANCE",status:"BROKEN",created_week_index:0,request_id:"own-prior-"+suffix}].map(({kind,decision:d,status})=>({kind,decision:d,status})));
   assert.doesNotMatch(JSON.stringify(payload),/LOSS_STREAK|private-conversation|rival-owner|home-contract|Rival Wrestling/);
   return new Response(JSON.stringify({choices:[{finish_reason:"stop",message:{content:JSON.stringify({[context[0].key]:generatedReply})}}],
    usage:{prompt_tokens:500,completion_tokens:50,total_tokens:550}}));
  };
  const route={...sol,...openAiIncentiveModel("DIALOGUE")};
  const updateScope={worldId,year:1,week:2};
  const deps={dialogueComplex:{selected:true,config:route},transport};
  // Keep the first invocation in transport while the second checks the existing claim.
  const preparing=processWorldUpdate(db.pool,updateScope,deps);
  try{
   await Promise.race([inFlight,preparing.then(()=>{throw Error("Correspondence did not reach transport");})]);
   const concurrent=await processWorldUpdate(db.pool,updateScope,deps);
   assert.equal(concurrent?.status,"BLOCKED");
   assert.deepEqual(concurrent?.blockers,["WORLD_UPDATE_IN_PROGRESS"]);
  }finally{
   releaseReply();
   await preparing;
  }
  assert.equal(calls,1);
  assert.ok((await preparing)?.steps.some(s=>s.action==="PREPARE_WRESTLER_CORRESPONDENCE"));
  // While still in UPDATING (before PUBLIC publication), Week 3 reply is NOT disclosed early.
  const midUpdate=await readPortablePersonaWorkspace(db.pool,{worldId,promotionId,playerId,personId});
  assert.equal(midUpdate.conversations.find(item=>item.conversationId===conversationId)?.editorialReply,undefined);
  // Complete World Updating -> publishes Week 3 consistently.
  assert.equal((await processWorldUpdate(db.pool,updateScope,deps))?.status,"PUBLISHED");
  const own=await readPortablePersonaWorkspace(db.pool,{worldId,promotionId,playerId,personId});
  const rival=await readPortablePersonaWorkspace(db.pool,{worldId,promotionId:rivalId,playerId:rivalPlayer,personId});
  const reply=own.conversations.find(item=>item.conversationId===conversationId);
  assert.equal(reply?.editorialReply,generatedReply);
  assert.equal(reply?.editorialReplyWeekIndex,2);
  assert.equal(reply?.editorialTone,undefined);
  assert.equal(reply?.status,"ANSWERED");
  assert.equal(reply?.dueWeekIndex,null);
  assert.ok(rival.conversations.every(item=>item.editorialTone===undefined&&item.editorialReply===undefined));
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_world_update_dialogue_jobs","ppw_world_update_jobs","ppw_world_update_runs",
    "ppw_backstage_promotion_trust","ppw_backstage_requests","ppw_command_receipts",
    "ppw_ledger_events","ppw_contracts","ppw_people","ppw_promotion_controls","ppw_memberships","ppw_promotions"])
    await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_players WHERE player_id IN ($1,$2)",[playerId,rivalPlayer]);
   await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_openai_incentive_daily_usage",[]);
  }).finally(()=>db.close());
 }
});
