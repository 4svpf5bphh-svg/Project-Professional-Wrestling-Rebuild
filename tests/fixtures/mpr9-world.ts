import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {importOriginalGenesis} from "../../src/db/import-original-genesis.js";
import {withSqlClient} from "../../src/db/postgres.js";
import type {TransactionPool} from "../../src/db/transaction.js";
import {lockWorldWeek} from "../../src/db/world-lock.js";
import {driveWorldResolution} from "../../src/db/world-resolution-pipeline.js";
import type {OriginalGenesisSource} from "../../src/domain/original-genesis-projection.js";
import {originalGenesisFixture} from "./original-genesis.js";

function sourceFor(worldId:string,synthetic=false):OriginalGenesisSource{
 const authentic=process.env.PPW_MPR9_GENESIS;
 if(authentic&&!synthetic){
  const source=JSON.parse(readFileSync(authentic,"utf8"),(key,value)=>key==="worldId"?worldId:value) as OriginalGenesisSource;
  source.world.id=worldId;
  return source;
 }
 const source=originalGenesisFixture(worldId);
 const otherCompanies=source.promotions.slice(0,5).map((base,index)=>({
  ...base,id:"independent-"+index,name:"Independent "+(index+1),tier:"INDEPENDENT" as const,
  mediaReach:30,eventCadenceWeeks:2,
  weeklyMediaIncome:32_000,weeklySponsorIncome:19_000,weeklyFixedOverhead:4_000,
 }));
 for(const [index,company] of otherCompanies.entries()){
  const originals=source.contracts.filter(deal=>deal.promotionId==="promotion-"+index).slice(0,20);
  source.contracts.push(...originals.map((deal,slot)=>({
   ...deal,id:company.id+"-contract-"+slot,personId:"person-"+(400+index*20+slot),
   promotionId:company.id,weeklyGuarantee:900,appearanceFee:deal.family==="EXCLUSIVE"?0:200,creativeControl:"NONE" as const,
  })));
  source.promotionMarketStates.push(...source.promotionMarketStates.filter(state=>state.promotionId==="promotion-"+index)
   .map(state=>({...state,promotionId:company.id})));
  source.promotionStandings.push({...source.promotionStandings[index]!,promotionId:company.id});
 }
 source.promotions.forEach(promotion=>{promotion.playerTakeoverEligibility="LOCKED";});
 source.promotions.push(...otherCompanies);
 source.world.seed=20261019;
 return source;
}

export async function seedInvitedWorld(pool:TransactionPool,worldId:string,options?:{synthetic:boolean}){
 const source=sourceFor(worldId,options?.synthetic);
 assert.equal(source.promotions.length,13);
 const eligible=source.promotions.filter(promotion=>promotion.playerTakeoverEligibility==="STANDARD");
 assert.equal(eligible.length,5);
 await importOriginalGenesis(pool,source);
 return eligible.map(({id,name})=>({id,name}));
}

export async function certifyAiWeeks(pool:TransactionPool,worldId:string,weeks=1){
 for(let week=1;week<=weeks;week++){
  const [world]=await withSqlClient(pool,tx=>tx.query<{revision:string}>(
   "SELECT revision FROM ppw_worlds WHERE world_id=$1",[worldId]));
  const lock=await lockWorldWeek(pool,{worldId,expectedRevision:Number(world?.revision),
   requestId:"mpr9-disposable-bootstrap-lock-"+week,manualPreview:true});
  assert.equal(lock.status,"APPLIED");
  let published=false;
  for(let step=0;step<12;step++){
   const run=await driveWorldResolution(pool,{worldId,resolutionId:"mpr9-disposable-bootstrap-"+week,maxStages:6,manualRecovery:true});
   assert.notEqual(run.status,"BLOCKED",run.blockers.join(","));
   if(run.status==="PUBLISHED"){
    published=true;break;
   }
  }
  assert.ok(published,"The disposable AI week did not publish");
 }
}
