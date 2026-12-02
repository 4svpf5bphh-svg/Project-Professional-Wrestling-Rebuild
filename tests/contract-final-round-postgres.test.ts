import assert from "node:assert/strict";
import test from "node:test";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {joinWorld} from "../src/db/membership-operations.js";
import {submitPromotionClaim} from "../src/db/promotion-commands.js";
import {submitManualContractOffer,withdrawManualContractOffer} from "../src/db/manual-contract-offers.js";
import {readContractDesk} from "../src/db/contract-desk-workspace.js";
import {settlePendingWorldContracts} from "../src/db/world-contract-desk-resolution.js";
import type {OfferTerms} from "../src/domain/contract-economics.js";

const url=process.env.PPW_NEON_TEST_URL;
for(const reverse of [false,true]){
 test("A sealed final round resolves once after both owners can answer ("+
  (reverse?"reverse order":"forward order")+")",{skip:!url},async()=>{
  const world="final-round-"+randomUUID();
  const players=["promoter-a-"+world,"promoter-b-"+world];
  const promotions=["a","b"];
  const sharedTerms:OfferTerms={family:"EXCLUSIVE",termWeeks:13,dateEntitlement:13,
   roleExpectation:"MAIN_EVENT",creativeControl:"NONE",startWeekIndex:0,
   weeklyGuarantee:6500,appearanceFee:0,signingBonus:0};
  const db=postgresPool(url!,3);
  const setClock=(week:number,phase:"OPEN"|"RESOLVING")=>withWorldTransaction(db.pool,
   tx=>tx.query("UPDATE ppw_worlds SET week=$2,phase=$3,next_lock_at=clock_timestamp()+interval '1 minute' WHERE world_id=$1",
    [world,week,phase]));
  try{
   await withWorldTransaction(db.pool,async tx=>{
    await createWorld(tx,{id:world,name:"Sealed final round",seed:12,rulesetVersion:"test"});
    for(const id of promotions)await addPromotion(tx,world,{id,name:id,tier:"NATIONAL"});
    await tx.query("UPDATE ppw_promotions SET cash=200000,media_reach=80 WHERE world_id=$1",[world]);
    await tx.query(`INSERT INTO ppw_people(world_id,person_id,name,status,recognition,popularity,
     in_ring_quality,match_craft,presentation,stamina,fatigue,career_stage,morale,contract_priorities)
     VALUES($1,'star','Signed wrestling fixture','ACTIVE',80,80,80,80,80,90,0,'PRIME',70,
      '{"money":65,"role":20,"prestige":5,"schedule":5,"loyalty":0,"exposure":5}')`,[world]);
   });
   for(const i of [0,1]){
    await joinWorld(db.pool,{worldId:world,playerId:players[i]!,requestId:"join-"+i,expectedRevision:i*2});
    await submitPromotionClaim(db.pool,{worldId:world,playerId:players[i]!,promotionId:promotions[i]!,
     requestId:"claim-"+i,expectedRevision:i*2+1});
   }
   await setClock(1,"OPEN");
   for(const [position,i] of (reverse?[1,0]:[0,1]).entries()){
    const result=await submitManualContractOffer(db.pool,{worldId:world,playerId:players[i]!,
     promotionId:promotions[i]!,personId:"star",requestId:"opening-"+i,expectedRevision:4+position,
     terms:sharedTerms});
    assert.equal(result.status,"APPLIED");
   }
   await setClock(1,"RESOLVING");
   const settle=(week:number)=>settlePendingWorldContracts(db.pool,{worldId:world,year:1,week,resolutionId:"signed-week-"+week});
   assert.equal((await settle(1)).accepted,0);
   assert.equal((await settle(1)).answered,0,"The final round does not block publication");
   await setClock(2,"OPEN");
   const readFirst=()=>readContractDesk(db.pool,world,players[0]!,promotions[0]!);
   const before=await readFirst();
   assert.deepEqual(before.offers.map(o=>[o.offer_id,o.final_week_index,o.final_terms_revised]),
    [["opening-0",1,false]]);
   assert.ok(!JSON.stringify(before).includes("opening-1"));
   const final={worldId:world,playerId:players[0]!,promotionId:promotions[0]!,personId:"star",
    requestId:"final-submit",expectedRevision:7,finalOfferId:"opening-0",
    terms:{...sharedTerms,startWeekIndex:1,weeklyGuarantee:10500,signingBonus:4200}};
   await assert.rejects(submitManualContractOffer(db.pool,{...final,finalOfferId:"opening-1"}),
    /unavailable or already revised/);
   assert.equal((await submitManualContractOffer(db.pool,final)).status,"APPLIED");
   assert.equal((await submitManualContractOffer(db.pool,final)).status,"REPLAYED");
   await assert.rejects(submitManualContractOffer(db.pool,{...final,requestId:"final-again",expectedRevision:8}),
    /unavailable or already revised/);
   const other=await readContractDesk(db.pool,world,players[1]!,promotions[1]!);
   assert.deepEqual(other.offers.map(o=>[o.offer_id,(o.terms as OfferTerms).weeklyGuarantee,o.final_terms_revised]),
    [["opening-1",6500,false]]);
   if(reverse)await withdrawManualContractOffer(db.pool,{worldId:world,playerId:players[1]!,
    promotionId:promotions[1]!,offerId:"opening-1",requestId:"withdraw",expectedRevision:8});
   await setClock(2,"RESOLVING");
   const outcome=await settle(2);
   assert.equal(outcome.accepted,1);
   assert.equal(outcome.rejected,reverse?0:1);
   assert.equal((await settle(2)).answered,0);
   const records=await withWorldTransaction(db.pool,tx=>tx.query(`
    SELECT c.promotion_id,c.start_week_index,c.expires_week_index,c.weekly_guarantee::text,p.cash::text
    FROM ppw_contracts c JOIN ppw_promotions p USING(world_id,promotion_id)
    WHERE c.world_id=$1`,[world]));
   assert.deepEqual(records,[{promotion_id:"a",start_week_index:2,expires_week_index:14,
    weekly_guarantee:"10500",cash:"195800"}]);
  }finally{
   await withWorldTransaction(db.pool,async tx=>{
    for(const table of ["ppw_ledger_events","ppw_contract_offers","ppw_command_receipts",
     "ppw_contracts","ppw_people","ppw_promotion_controls","ppw_memberships","ppw_promotions","ppw_worlds"])
     await tx.query(`DELETE FROM ${table} WHERE world_id=$1`,[world]);
    await tx.query("DELETE FROM ppw_players WHERE player_id=ANY($1::text[])",[players]);
   }).finally(()=>db.close());
  }
 });
}
