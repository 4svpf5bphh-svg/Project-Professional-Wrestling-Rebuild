import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction,type TransactionPool} from "../src/db/transaction.js";
import {confirmPromoterStatement,publishPromoterWeek} from "../src/db/promoter-dialogue.js";
import {readIndustryWorldNews} from "../src/db/industry-news.js";
import {publishWeeklyWorldEditorial} from "../src/db/weekly-world-editorial.js";
import {estimateTerraStandardUsd} from "../src/domain/paid-editorial-cost.js";
import {openAiIncentiveModel} from "../src/domain/openai-incentive-policy.js";
import {OWN_WORDS_OPTION,promoterChoices,type PromoterStatement,type PromoterTopic} from "../src/domain/promoter-dialogue.js";
import {managerId,promotionId,rivalManagerId,rivalPromotionId,seedMilestone8World} from "./fixtures/milestone8-local-world.js";
import {closePressFixtureWeek,firstPressSubjects,pressAiB} from "./fixtures/promoter-press.js";

const url=process.env.PPW_NEON_TEST_URL;
const fakeTerra={...openAiIncentiveModel("MEDIA"),key:"disposable-test-only",dailyCap:2_000_000,validThrough:Date.now()+600_000};
type News=Awaited<ReturnType<typeof readIndustryWorldNews>>;
function selection(view:News,source:PromoterTopic,parent:PromoterStatement|null,targetId:string,index=0){
 const {revision,bookingWeek}=view.publicStatementWindow;
 return {year:parent?.year??source.year,week:parent?.week??source.week,storyId:source.id,targetId,
  parentId:parent?.id??null,option:index,text:promoterChoices(source,parent?.promotionName??source.promotionName,parent)[index]!.text,
  revision,bookingWeek,requestId:randomUUID()};
}
const topic=(s:News["stories"][number]):PromoterTopic=>({...s,showId:s.showId||null});
function measure(pool:TransactionPool){
 const data={queries:0,rows:0,bytes:0,writes:0};
 return {data,pool:{async connect(){
  const conn=await pool.connect();
  return {release:()=>conn.release(),async query<T extends Record<string,unknown>>(sql:string,params:readonly unknown[]){
   data.queries++;
   if(/\b(?:INSERT INTO|UPDATE|DELETE FROM)\s+ppw_/i.test(sql))data.writes++;
   const result=await conn.query<T>(sql,params);
   data.rows+=result.length;
   data.bytes+=Buffer.byteLength(JSON.stringify(result));
   return result;
  }};
 }}};
}

test("certified promotion dialogue covers both managers, exact consent, threads, takeover and metered Terra",{
 skip:!url?"Disposable PostgreSQL required":false,
},async t=>{
 const external=t.mock.method(globalThis,"fetch",()=>{throw Error("Provider transport must be mocked");});
 const db=postgresPool(url!,4),worldId="mpr6-dialogue-"+randomUUID();
 const allowanceSchema="mpr6_allowance_"+randomUUID().replaceAll("-","");
 const allowanceUrl=new URL(url!);
 allowanceUrl.searchParams.set("options","-csearch_path="+allowanceSchema+",public");
 const allowanceDb=postgresPool(allowanceUrl.href,2);
 const a={worldId,playerId:managerId,promotionId};
 const b={worldId,playerId:rivalManagerId,promotionId:rivalPromotionId};
 const sql=<T extends Record<string,unknown>>(statement:string,params:readonly unknown[]=[worldId])=>
  withWorldTransaction(db.pool,tx=>tx.query<T>(statement,params));
 try{
  // Mirror just the provider allowance table in this fixture's search path.
  // Production shares allowance across features, while disposable suites
  // verify their individual accounting concurrently in the same database.
  await sql("CREATE SCHEMA "+allowanceSchema,[]);
  await sql("CREATE TABLE "+allowanceSchema+".ppw_openai_incentive_daily_usage "+
   "(LIKE public.ppw_openai_incentive_daily_usage INCLUDING ALL)",[]);
  await seedMilestone8World(db.pool,worldId,{companies:4,secondManager:true});
  await closePressFixtureWeek(db.pool,worldId,1,firstPressSubjects);
  const [oneA,oneB]=await Promise.all([readIndustryWorldNews(db.pool,a),readIndustryWorldNews(db.pool,b)]);
  assert.deepEqual(oneA.promoters,oneB.promoters);
  assert.deepEqual(new Set(oneA.promoters.map(x=>x.targetId)),new Set(firstPressSubjects));
  const bToAI=oneB.promoters.find(x=>x.targetId===b.promotionId)!;
  const aToB=topic(oneA.stories.find(x=>x.promotionId===b.promotionId)!);
  const choices=[selection(oneA,aToB,null,b.promotionId,2),selection(oneB,bToAI.source,bToAI,bToAI.promotionId,1)] as const;
  await assert.rejects(confirmPromoterStatement(db.pool,a,{...choices[0],text:"I never approved this."}),/preview changed/);
  await assert.rejects(confirmPromoterStatement(db.pool,{...a,playerId:b.playerId},choices[0]),/Owner permission/);
  const saved=await Promise.all([confirmPromoterStatement(db.pool,a,choices[0]),confirmPromoterStatement(db.pool,b,choices[1])]);
  assert.ok(saved.every(r=>r.status==="APPLIED"));
  assert.equal((await confirmPromoterStatement(db.pool,a,choices[0])).status,"REPLAYED");
  await assert.rejects(confirmPromoterStatement(db.pool,a,{...choices[0],requestId:randomUUID()}),/already confirmed/);
  const pendingA=await readIndustryWorldNews(db.pool,a),pendingB=await readIndustryWorldNews(db.pool,b);
  assert.equal(pendingA.publicStatementWindow.pending?.text,choices[0].text);
  assert.equal(pendingB.publicStatementWindow.pending?.text,choices[1].text);
  assert.doesNotMatch(JSON.stringify(pendingA),new RegExp(choices[1].text.slice(0,20)));
  assert.doesNotMatch(JSON.stringify(pendingB),new RegExp(choices[0].text.slice(0,20)));
  assert.ok(pendingA.promoters.every(s=>s.authorType==="AI"));
  await closePressFixtureWeek(db.pool,worldId,2,[pressAiB],true);
  assert.deepEqual((await readIndustryWorldNews(db.pool,b)).promoters,oneB.promoters,"new edition is fenced during World Updating");
  assert.equal((await readIndustryWorldNews(db.pool,b)).publicStatementWindow.pending?.text,choices[1].text);
  await sql("UPDATE ppw_world_update_runs SET state='COMPLETE',public_state='FALLBACK',public_claim_token=NULL,public_claim_until=NULL,finished_at=now() WHERE world_id=$1 AND week=2");
  await sql("UPDATE ppw_worlds SET phase='OPEN' WHERE world_id=$1");
  const two=await readIndustryWorldNews(db.pool,b);
  const firstHuman=two.promoters.find(s=>s.authorType==="HUMAN"&&s.promotionId===a.promotionId)!;
  const secondHuman=two.promoters.find(s=>s.authorType==="HUMAN"&&s.promotionId===b.promotionId)!;
  assert.equal(firstHuman.text,choices[0].text);
  assert.equal(secondHuman.text,choices[1].text);
  assert.equal(secondHuman.parent?.text,bToAI.text);
  assert.ok(firstHuman.ownerId&&!firstHuman.ownerId.includes(a.playerId));
  assert.ok(two.promoters.some(s=>s.year===1&&s.week===2&&s.authorType==="AI"&&s.targetId===pressAiB));
  const humanReply=selection(two,firstHuman.source,firstHuman,firstHuman.promotionId,3);
  assert.equal((await confirmPromoterStatement(db.pool,b,humanReply)).status,"APPLIED");
  await closePressFixtureWeek(db.pool,worldId,3,[a.promotionId],true);
  const promptBodies:string[]=[];
  let modelQuote="";
  let incremental={inputBytes:0,inputEstimate:0,extraCompletionCap:0,outputBytes:0,outputEstimate:0};
  const meter=measure(allowanceDb.pool);
  const transport:typeof fetch=async(_url,init)=>{
   const body=String(init?.body);
   promptBodies.push(body);
   const request=JSON.parse(body);
   const content=JSON.parse(request.messages[1].content);
   assert.equal(request.model,fakeTerra.model);
   assert.doesNotMatch(body,/disposable-test-only|fixture-lease|author_player_id/);
   const replies=content.promoters;
   assert.ok(replies.length>=1&&replies.length<=2);
   const last=replies.find((x:{parent?:{text?:string}})=>x.parent?.text===choices[1].text);
   assert.ok(last,"exact published human quote accompanies the next edition's reply");
   modelQuote="I’ll listen when "+last.targetName+" has something to say about the wrestling. The press room can wait for the bell like everybody else.";
   const coreOutput={s0:{headline:"A breakout wakes up Crown Wrestling"}};
   const output:Record<string,unknown>={...coreOutput,[last.key]:{
    speaker:last.speaker,target:last.target,source:last.source,parent:last.parent.id,text:modelQuote,
   }};
   for(const other of replies.filter((x:{key:string})=>x.key!==last.key))
    output[other.key]={speaker:"wrong",target:other.target,source:other.source,parent:null,text:"I signed a wrestler yesterday."};
   const core=structuredClone(request);
   core.max_completion_tokens-=replies.length*150;
   core.messages[0].content=core.messages[0].content.split(" Fictional promoter statements are separate")[0];
   core.messages[1].content=JSON.stringify(content.edition);
   for(const slot of replies){
    delete core.response_format.json_schema.schema.properties[slot.key];
    core.response_format.json_schema.schema.required=core.response_format.json_schema.schema.required.filter((key:string)=>key!==slot.key);
   }
   const inputBytes=Buffer.byteLength(body)-Buffer.byteLength(JSON.stringify(core));
   const outputBytes=Buffer.byteLength(JSON.stringify(output))-Buffer.byteLength(JSON.stringify(coreOutput));
   incremental={inputBytes,inputEstimate:Math.ceil(inputBytes/3),extraCompletionCap:replies.length*150,
    outputBytes,outputEstimate:Math.ceil(outputBytes/3)};
   return new Response(JSON.stringify({choices:[{finish_reason:"stop",message:{content:JSON.stringify(output)}}],
    usage:{prompt_tokens:1550,completion_tokens:95,total_tokens:1645}}));
  };
  const scope={worldId,year:1,week:3};
  const authored=await publishWeeklyWorldEditorial(meter.pool,scope,"",transport,undefined,"fixture-lease-3",fakeTerra);
  assert.equal(authored.state,"READY");
  assert.equal((await publishWeeklyWorldEditorial(db.pool,scope,"",transport,undefined,"fixture-lease-3",fakeTerra)).state,"SKIPPED");
  assert.equal(promptBodies.length,1);
  const allowance=await withWorldTransaction(allowanceDb.pool,tx=>tx.query(
   "SELECT model_group,total_tokens::integer AS tokens FROM ppw_openai_incentive_daily_usage",[]));
  assert.deepEqual(allowance,[{model_group:"TERRA_LUNA",tokens:1645}]);
  assert.ok(!(await readIndustryWorldNews(db.pool,a)).promoters.some(s=>s.text===modelQuote));
  await sql("UPDATE ppw_world_update_runs SET state='COMPLETE',public_state='READY',public_claim_token=NULL,public_claim_until=NULL,finished_at=now() WHERE world_id=$1 AND week=3");
  await sql("UPDATE ppw_worlds SET phase='OPEN' WHERE world_id=$1");
  const readMeter=measure(db.pool);
  const third=await readIndustryWorldNews(readMeter.pool,b);
  assert.ok(third.promoters.some(s=>s.text===modelQuote&&s.parent?.text===choices[1].text));
  assert.ok(third.promoters.some(s=>s.text===humanReply.text&&s.parent?.text===firstHuman.text));
  assert.ok(third.promoters.every(s=>!s.text.includes("signed a wrestler")));
  assert.deepEqual(third.promoters,(await readIndustryWorldNews(db.pool,a)).promoters);
  assert.equal(readMeter.data.queries,5);
  const ignored=oneA.promoters.find(s=>s.targetId===a.promotionId)!;
  assert.ok(!third.promoters.some(s=>s.authorType==="HUMAN"&&s.parent?.id===ignored.id));
  await closePressFixtureWeek(db.pool,worldId,4,[]);
  await closePressFixtureWeek(db.pool,worldId,5,[]);
  const taken=secondHuman.targetId;
  await sql("UPDATE ppw_promotion_controls SET active=false WHERE world_id=$1 AND player_id=$2",[worldId,b.playerId]);
  await sql("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id) VALUES($1,$2,$3)",[worldId,b.playerId,taken]);
  await sql("UPDATE ppw_promotions SET name='Rebranded Grappling' WHERE world_id=$1 AND promotion_id=$2",[worldId,taken]);
  const after=await readIndustryWorldNews(db.pool,a);
  const earlier=third.promoters.filter(s=>s.promotionId===taken&&s.authorType==="AI");
  assert.ok(earlier.length>0);
  assert.deepEqual(after.promoters.filter(s=>earlier.some(old=>old.id===s.id)),earlier);
  assert.ok(after.promoters.some(s=>s.authorType==="AI"&&s.parent&&
   after.promoters.some(old=>old.id===s.parent!.id&&old.authorType==="AI")));
  assert.equal(external.mock.callCount(),0);
  t.diagnostic(JSON.stringify({transportCalls:promptBodies.length,promptBytes:Buffer.byteLength(promptBodies[0]!),
   mockedUsage:{input:1550,output:95},incremental,
   illustrativePreviewUsd:estimateTerraStandardUsd(incremental.inputEstimate,incremental.outputEstimate),
   worstCasePreviewUsd:estimateTerraStandardUsd(incremental.inputEstimate,incremental.extraCompletionCap),
   editorialSql:meter.data,newsSql:readMeter.data,newsBytes:Buffer.byteLength(JSON.stringify(third))}));
 }finally{
  await allowanceDb.close();
  try{await sql("DROP SCHEMA IF EXISTS "+allowanceSchema+" CASCADE",[]);}
  finally{await db.close();}
 }
});

test("quiet editions, replay and stale ownership preserve owner agency",{skip:!url},async()=>{
 const db=postgresPool(url!,4),worldId="mpr6-quiet-"+randomUUID();
 const a={worldId,playerId:managerId,promotionId};
 try{
  await seedMilestone8World(db.pool,worldId,{companies:4,secondManager:true});
  await closePressFixtureWeek(db.pool,worldId,1,[]);
  assert.deepEqual((await readIndustryWorldNews(db.pool,a)).promoters,[]);
  await closePressFixtureWeek(db.pool,worldId,2,[rivalPromotionId]);
  const two=await readIndustryWorldNews(db.pool,a);
  const ready=selection(two,topic(two.stories.find(s=>s.promotionId===rivalPromotionId)!),null,rivalPromotionId);
  const chosen={...ready,option:OWN_WORDS_OPTION,text:"My nan could book a better main event. She's 84."};
  for(const text of ["","x".repeat(141)," padded","see www.example.com","two\nlines"])
   await assert.rejects(confirmPromoterStatement(db.pool,a,{...chosen,text}),/Choose a public promoter statement/);
  assert.equal((await confirmPromoterStatement(db.pool,a,chosen)).status,"APPLIED");
  await withWorldTransaction(db.pool,tx=>tx.query("UPDATE ppw_promotion_controls SET active=false WHERE world_id=$1 AND player_id=$2",[worldId,a.playerId]));
  await closePressFixtureWeek(db.pool,worldId,3,[]);
  const states=await withWorldTransaction(db.pool,async tx=>{
   await publishPromoterWeek(tx,{worldId,year:1,week:3});
   return tx.query("SELECT state FROM ppw_promoter_statements WHERE world_id=$1 AND author_player_id IS NOT NULL",[worldId]);
  });
  assert.deepEqual(states,[{state:"EXPIRED"}]);
 }finally{await db.close();}
});


test("an exhausted dialogue envelope keeps published fallback and makes no transport call",{skip:!url},async()=>{
 const db=postgresPool(url!,4),worldId="mpr6-budget-"+randomUUID();
 const viewer={worldId,playerId:managerId,promotionId};
 try{
  await seedMilestone8World(db.pool,worldId,{companies:4,secondManager:true});
  await closePressFixtureWeek(db.pool,worldId,1,firstPressSubjects,true);
  const transport:typeof fetch=async()=>{throw Error("Budget exhaustion cannot dispatch");};
  const result=await publishWeeklyWorldEditorial(db.pool,{worldId,year:1,week:1},"",transport,undefined,
   "fixture-lease-1",{...fakeTerra,dailyCap:100});
  assert.equal(result.providerCalls,0);
  assert.equal(result.state,"FAILED");
  await withWorldTransaction(db.pool,tx=>tx.query("UPDATE ppw_worlds SET phase='OPEN' WHERE world_id=$1",[worldId]));
  const view=await readIndustryWorldNews(db.pool,viewer);
  assert.equal(view.promoters.length,2);
  assert.ok(view.promoters.every(post=>post.authorType==="AI"&&post.text.length>0));
 }finally{await db.close();}
});
