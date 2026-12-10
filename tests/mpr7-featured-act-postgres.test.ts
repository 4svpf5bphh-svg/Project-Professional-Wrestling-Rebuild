import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction,type TransactionPool} from "../src/db/transaction.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {prepareAiFeaturedActs} from "../src/db/featured-acts.js";
import {settleRecurringWorldFinances} from "../src/db/weekly-recurring-finances.js";
import {readBusinessWorkspace} from "../src/db/business-workspace.js";
import {MeasuredQuerySession} from "../src/db/query-meter.js";
import {dispatchCardRpc} from "../src/web/card-rpc.js";

const url=process.env.PPW_NEON_TEST_URL;
test("featured acts use an owner-fenced quote, shared AI economics and one recurring cash receipt",{
 skip:!url?"Disposable PostgreSQL required":false,
},async()=>{
 const world="feature-"+randomUUID(),owner=world+"-owner",other=world+"-other";
 const db=postgresPool(url!,3);
 const scope={worldId:world,promotionId:"human",playerId:owner};
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:world,name:"Featured act test",seed:11,rulesetVersion:"test"});
   for(const id of ["human","rival","ai"])
    await addPromotion(tx,world,{id,name:id,tier:"INDEPENDENT"});
   await tx.query(`UPDATE ppw_worlds SET week=2,show_economics_enabled=true,
    next_lock_at=clock_timestamp()+interval '1 hour' WHERE world_id=$1`,[world]);
   await tx.query(`UPDATE ppw_promotions SET cash=10000,media_reach=60,
    weekly_media_income=1000,weekly_sponsor_income=100,weekly_fixed_overhead=200,
    management_mode='AI' WHERE world_id=$1`,[world]);
   for(const [promotion,player] of [["human",owner],["rival",other]]){
    await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[player]);
    await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[world,player]);
    await tx.query("INSERT INTO ppw_promotion_controls(world_id,promotion_id,player_id,active) VALUES($1,$2,$3,true)",[world,promotion,player]);
   }
   for(const [promotion,person,score] of [["human","hot",90],["human","cold",30],["ai","ai-hot",90]] as const){
    await tx.query(`INSERT INTO ppw_people(world_id,person_id,name,status,overness,recognition,gimmick_reception,momentum)
     VALUES($1,$2,$2,'ACTIVE',$3,$3,$3,$3)`,[world,person,score]);
    await tx.query(`INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,
     family,status,expires_week_index,weekly_guarantee)
     VALUES($1,$2,$2,$3,'EXCLUSIVE','SIGNED',52,0)`,[world,person,promotion]);
   }
   for(const [promotion,people] of [["human",["hot","cold"]],["ai",["ai-hot"]]] as const){
    await tx.query(`INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
     VALUES($1,1,1,'SHOW_EVENT_ECONOMICS',$2::jsonb)`,[world,JSON.stringify({
      promotionId:promotion,merchandiseExposure:4000,merchandiseSellers:people.map(personId=>({personId,amount:100})),
     })]);
   }
  });
  const start=await readBusinessWorkspace(db.pool,scope);
  assert.deepEqual(start.featuredAct?.options.map(o=>[o.personId,o.cost]),[["cold",250],["hot",250]]);
  await assert.rejects(readBusinessWorkspace(db.pool,{...scope,playerId:other}),/not available|not accessible|not owned|access/i);
  const meter=new MeasuredQuerySession("featured-act-command");
  const measured:TransactionPool={async connect(){
   const client=await db.pool.connect();
   return {release:()=>client.release(),query:(sql,params)=>meter.execute(()=>client.query(sql,params))};
  }};
  const command={worldId:world,promotionId:"human",personId:"cold",requestId:"plan",
   expectedRevision:start.worldRevision};
  await assert.rejects(dispatchCardRpc({pool:db.pool,actor:{playerId:other}},"setFeaturedAct",command),/Only your/);
  await assert.rejects(dispatchCardRpc({pool:db.pool,actor:{playerId:owner}},"setFeaturedAct",
   {...command,personId:"ai-hot"}),/Choose a recent seller/);
  const applied=await dispatchCardRpc({pool:measured,actor:{playerId:owner}},"setFeaturedAct",command) as {status:string;revision:number};
  assert.equal(applied.status,"APPLIED");
  console.log("MPR7 featured act edit",JSON.stringify(meter.assertBudget({maxQueries:10,maxResultBytes:3000})));
  const changed=await dispatchCardRpc({pool:db.pool,actor:{playerId:owner}},"setFeaturedAct",
   {...command,requestId:"change",personId:"hot",expectedRevision:applied.revision}) as {status:string;revision:number};
  assert.equal(changed.status,"APPLIED");
  await withWorldTransaction(db.pool,async tx=>{
   await prepareAiFeaturedActs(tx,world,1);
   await tx.query("UPDATE ppw_worlds SET next_lock_at=clock_timestamp()-interval '1 second' WHERE world_id=$1",[world]);
  });
  assert.equal((await dispatchCardRpc({pool:db.pool,actor:{playerId:owner}},"setFeaturedAct",command) as {status:string}).status,"REPLAYED");
  await assert.rejects(dispatchCardRpc({pool:db.pool,actor:{playerId:owner}},"setFeaturedAct",
   {...command,requestId:"late",personId:null,expectedRevision:changed.revision}),/deadline/);
  const planned=await readBusinessWorkspace(db.pool,scope);
  assert.equal(planned.featuredAct?.commitment?.personId,"hot");
  assert.equal(planned.cash,10000);
  await assert.rejects(withWorldTransaction(db.pool,async tx=>{
   await settleRecurringWorldFinances(tx,world,1,2);
   throw Error("test rollback");
  }),/test rollback/);
  await withWorldTransaction(db.pool,async tx=>{
   await settleRecurringWorldFinances(tx,world,1,2);
   await tx.query("UPDATE ppw_worlds SET week=3 WHERE world_id=$1",[world]);
  });
  const postings=await withWorldTransaction(db.pool,tx=>tx.query<{
   promotion:string;cash:number;net:number;feature:{personId:string;cost:number;net:number}|null;
  }>(`
   SELECT p.promotion_id AS promotion,p.cash::float8,(e.payload->>'net')::float8 AS net,
    e.payload->'featuredAct' AS feature FROM ppw_ledger_events e
   JOIN ppw_promotions p ON p.world_id=e.world_id AND p.promotion_id=e.payload->>'promotionId'
   WHERE e.world_id=$1 AND e.event_type='PROMOTION_RECURRING_FINANCES'
   ORDER BY p.promotion_id`,[world]));
  assert.equal(postings.length,3);
  const [ai,human,rival]=postings;
  assert.equal(ai?.feature?.personId,"ai-hot");
  assert.equal(human?.feature?.personId,"hot");
  assert.equal(ai?.feature?.net,human?.feature?.net);
  assert.ok(human!.feature!.net>0);
  assert.equal(rival?.feature,null);
  assert.ok(postings.every(p=>p.cash===10000+p.net));
  const settled=await readBusinessWorkspace(db.pool,scope);
  assert.equal(settled.featuredAct?.commitment,null);
  assert.equal(settled.featuredAct?.lastReceipt?.receipt.cost,250);
  assert.equal(settled.rollingFourWeeks.byCategory.find(r=>r.category==="FEATURED_ACT_COST")?.amount,-250);
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`UPDATE ppw_worlds SET next_lock_at=clock_timestamp()+interval '1 hour'
    WHERE world_id=$1`,[world]);
   await tx.query(`INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
    VALUES($1,1,2,'SHOW_EVENT_ECONOMICS',
     '{"promotionId":"human","merchandiseExposure":4000,"merchandiseSellers":[{"personId":"hot","amount":100}]}'::jsonb)`,[world]);
  });
  const funded=await dispatchCardRpc({pool:db.pool,actor:{playerId:owner}},"setFeaturedAct",
   {...command,personId:"hot",requestId:"subsequent",expectedRevision:settled.worldRevision}) as {status:string};
  assert.equal(funded.status,"APPLIED");
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`INSERT INTO ppw_completed_shows
    (world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
    VALUES($1,'human','injury-fixture',1,3,'resolution',60,'{}',repeat('f',64))`,[world]);
   await tx.query(`INSERT INTO ppw_medical_absences
    (world_id,person_id,show_id,match_id,injured_week_index,cleared_week_index,weeks_out,severity,status)
    VALUES($1,'hot','injury-fixture','match',2,6,4,'MODERATE','ACTIVE')`,[world]);
   await settleRecurringWorldFinances(tx,world,1,3);
   await tx.query("UPDATE ppw_worlds SET week=4 WHERE world_id=$1",[world]);
  });
  const injury=await readBusinessWorkspace(db.pool,scope);
  assert.equal(injury.featuredAct?.commitment,null);
  assert.deepEqual(injury.featuredAct?.lastReceipt?.receipt,{
   personId:"hot",contacts:1000,cost:250,gross:0,fulfilment:0,net:-250,status:"UNAVAILABLE",
  });
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_ledger_events","ppw_command_receipts","ppw_medical_absences","ppw_completed_shows","ppw_contracts",
    "ppw_promotion_controls","ppw_memberships","ppw_people","ppw_promotions","ppw_worlds"])
    await tx.query(`DELETE FROM ${table} WHERE world_id=$1`,[world]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=ANY($1::text[])",[[owner,other]]);
  }).finally(()=>db.close());
 }
});
