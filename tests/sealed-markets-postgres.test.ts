import assert from "node:assert/strict";
import test from "node:test";
import {createHash,randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {hireWorldStaff} from "../src/db/staff-employment.js";
import {worldStaff} from "../src/domain/world-staff.js";
import {signCommercialDeal} from "../src/db/commercial-deals.js";
import {settleCommercialWorldWeek} from "../src/db/weekly-commercial-settlement.js";
import {settleSealedCommercialOffers} from "../src/db/sealed-commercial-market.js";
import {settleSealedStaffOffers} from "../src/db/sealed-staff-market.js";
import {readPlayerWorldOverview} from "../src/db/player-world-overview.js";
import {dismissResolvedOfferAttention} from "../src/db/player-attention-dismissals.js";
import {readBusinessWorkspace} from "../src/db/business-workspace.js";
import {readStaffWorkspace} from "../src/db/staff-workspace.js";

const url=process.env.PPW_NEON_TEST_URL;
test("exclusive staff, broadcaster and sponsor awards are sealed, private, replay safe and order independent",{
 skip:!url?"No disposable PostgreSQL":false
},async()=>{
 const db=postgresPool(url!,4);
 try{
  for(const reversed of [false,true]){
   const worldId="sealed-market-"+randomUUID(),seed=8213;
   const low="first",high="second";
   const players=new Map([[low,worldId+"-a"],[high,worldId+"-b"]]);
   const staff=worldStaff(seed).find(member=>member.role==="ROAD_AGENT")!;
   await withWorldTransaction(db.pool,async tx=>{
    await createWorld(tx,{id:worldId,name:"Two-Manager Market",seed,rulesetVersion:"test"});
    for(const p of [low,high]){
     await addPromotion(tx,worldId,{id:p,name:p,tier:"INDEPENDENT"});
     await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[players.get(p)]);
     await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[worldId,players.get(p)]);
     await tx.query("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id) VALUES($1,$2,$3)",[worldId,players.get(p),p]);
    }
    await tx.query("UPDATE ppw_worlds SET week=4 WHERE world_id=$1",[worldId]);
    await tx.query(`UPDATE ppw_promotions SET cash=1000000,weekly_media_income=1000,
     weekly_sponsor_income=1000,media_reach=37,weekly_fixed_overhead=1000,management_mode='HUMAN'
     WHERE world_id=$1`,[worldId]);
    await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,show_day,event_type)
     SELECT $1,promotion_id||'-'||n,promotion_id,1,n,'SUBMITTED',5,'REGULAR'
     FROM ppw_promotions CROSS JOIN generate_series(1,3) n WHERE world_id=$1`,[worldId]);
    await tx.query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,
     crowd_response,receipt_json,receipt_digest)
     SELECT world_id,promotion_id,draft_id,year,week,draft_id,
      CASE WHEN promotion_id=$2 THEN 88 ELSE 77 END,'{}',repeat('a',64)
     FROM ppw_booking_drafts WHERE world_id=$1`,[worldId,high]);
    await tx.query(`INSERT INTO ppw_show_economics(world_id,show_id,promotion_id,year,week,attendance,
     expected_demand,gate_revenue,venue_cost,production_cost,travel_cost,appearance_fees,
     total_cost,net_result,incremental_cash,audience_format,tv_household_rating,estimated_viewers)
     SELECT world_id,show_id,promotion_id,year,week,300,300,10000,1000,3000,1000,0,
      5000,5000,5000,'TV',CASE WHEN promotion_id=$2 THEN .25 ELSE .15 END,120000
     FROM ppw_completed_shows WHERE world_id=$1`,[worldId,high]);
   });
   try{
    const order=reversed?[high,low]:[low,high];
    const scope=(promotionId:string)=>({worldId,promotionId,playerId:players.get(promotionId)!});
    const bookStaff=(promotionId:string,expectedRevision:number)=>hireWorldStaff(db.pool,{
     ...scope(promotionId),requestId:"staff-"+promotionId,expectedRevision,staffId:staff.staffId,
     weeklySalary:staff.weeklySalary+(promotionId===high?100:0),termWeeks:52
    });
    let revision=0;
    for(const offerCode of ["BROADCAST_STABLE","SPONSOR_LOCAL"]){
     for(const promotionId of order){
      const args={...scope(promotionId),requestId:offerCode+"-"+promotionId,expectedRevision:revision,offerCode};
      const result=await signCommercialDeal(db.pool,args);
      assert.equal(result.status,"APPLIED");
      if(result.status!=="APPLIED")throw Error("Missing commercial receipt");
      assert.equal(result.result.pending,true);
      assert.equal((await signCommercialDeal(db.pool,args)).status,"REPLAYED");
      revision=result.revision;
      if(promotionId===order[0]){
       const rival=await readBusinessWorkspace(db.pool,scope(order[1]!));
       assert.equal(rival.commercialBids.length,offerCode==="BROADCAST_STABLE"?0:1);
       assert.ok(rival.commercialOffers.some(offer=>offer.code===offerCode));
      }
     }
    }
    // One Global revision gets the first of these concurrent submissions.
    // The stale manager retries against the new revision and remains eligible.
    const raced=await Promise.all(order.map(p=>bookStaff(p,revision)));
    assert.deepEqual(raced.map(r=>r.status).sort(),["APPLIED","STALE"]);
    revision=raced.find(r=>r.status==="APPLIED")!.revision;
    const stale=order[raced.findIndex(r=>r.status==="STALE")]!;
    const retry=await bookStaff(stale,revision);
    assert.equal(retry.status,"APPLIED");
    if(retry.status!=="APPLIED"||!retry.result.accepted)throw Error("Retry not accepted");
    assert.equal(retry.result.pending,true);
    for(const p of [low,high]){
     const office=await readStaffWorkspace(db.pool,scope(p));
     assert.equal(office.employees.length,0);
     assert.equal(office.staffOffers.length,1);
     assert.equal(office.staffOffers[0]!.weeklySalary,staff.weeklySalary+(p===high?100:0));
    }
    const offers=()=>withWorldTransaction(db.pool,async tx=>({
     staff:await tx.query(`SELECT promotion_id,staff_id,weekly_salary::integer,start_week_index
      FROM ppw_staff_employments WHERE world_id=$1`,[worldId]),
     commercial:await tx.query(`SELECT promotion_id,offer_code,start_week_index,airing_day
      FROM ppw_commercial_deals WHERE world_id=$1 ORDER BY offer_code`,[worldId]),
    }));
    assert.deepEqual(await offers(),{staff:[],commercial:[]});
    const settle=()=>withWorldTransaction(db.pool,async tx=>{
     await tx.query("SELECT world_id FROM ppw_worlds WHERE world_id=$1 FOR UPDATE",[worldId]);
     await settleCommercialWorldWeek(tx,worldId,1,4);
     await settleSealedStaffOffers(tx,worldId,1,4);
    });
    await settle();
    assert.deepEqual(await offers(),{
     staff:[{promotion_id:high,staff_id:staff.staffId,weekly_salary:staff.weeklySalary+100,start_week_index:4}],
     commercial:[
      {promotion_id:high,offer_code:"BROADCAST_STABLE",start_week_index:4,airing_day:6},
      {promotion_id:high,offer_code:"SPONSOR_LOCAL",start_week_index:4,airing_day:null},
     ]
    });
    const settled=await offers();
    await settle();
    assert.deepEqual(await offers(),settled);
    const loser=await readBusinessWorkspace(db.pool,scope(low));
    assert.deepEqual(loser.commercialBids.map(b=>b.status),["UNAVAILABLE","UNAVAILABLE"]);
    assert.equal((await readStaffWorkspace(db.pool,scope(low))).staffOffers[0]!.status,"UNAVAILABLE");
    await withWorldTransaction(db.pool,tx=>tx.query("UPDATE ppw_worlds SET week=5 WHERE world_id=$1",[worldId]));
    const ownNotices=async(promotionId:string)=>(await readPlayerWorldOverview(
     db.pool,worldId,players.get(promotionId)!
    ))?.promotion?.attention.marketResults??[];
    const winnerNotices=await ownNotices(high),loserNotices=await ownNotices(low);
    assert.deepEqual(winnerNotices.map(n=>n.status),["SIGNED","SIGNED","SIGNED"]);
    assert.deepEqual(loserNotices.map(n=>n.status),["UNAVAILABLE","UNAVAILABLE","UNAVAILABLE"]);
    await assert.rejects(dismissResolvedOfferAttention(db.pool,{...scope(low),attentionId:winnerNotices[0]!.id}),/unavailable/);
    assert.equal((await dismissResolvedOfferAttention(db.pool,{...scope(high),attentionId:winnerNotices[0]!.id})).firstDismissal,true);
    assert.equal((await ownNotices(high)).length,2);
    assert.equal((await ownNotices(low)).length,3);

   }finally{
    await withWorldTransaction(db.pool,async tx=>{
     for(const table of ["ppw_player_attention_dismissals","ppw_sealed_commercial_offers","ppw_sealed_staff_offers","ppw_ledger_events",
      "ppw_staff_employments","ppw_commercial_deals","ppw_show_economics","ppw_completed_shows",
      "ppw_booking_drafts","ppw_command_receipts","ppw_promotion_controls","ppw_memberships","ppw_promotions"])
      await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[worldId]);
     await tx.query("DELETE FROM ppw_players WHERE player_id=ANY($1::text[])",[[...players.values()]]);
     await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[worldId]);
    });
   }
  }
 }finally{await db.close();}
});

test("exact sealed terms use seeded promotion priority in either submission order",{
 skip:!url?"No disposable PostgreSQL":false
},async()=>{
 const db=postgresPool(url!,1),worldId="sealed-exact-tie",seed=8213,week=4;
 const staff=worldStaff(seed).find(member=>member.role==="ROAD_AGENT")!;
 const offer="SPONSOR_LOCAL";
 const rank=(kind:string,item:string,promotionId:string)=>createHash("sha256").update(JSON.stringify([
  "ppw-sealed-market-v1",worldId,String(seed),1,week,kind,item,promotionId,
 ])).digest("hex");
 // Find two promotion IDs where the same seeded contender beats lexical order for both items.
 const alphabetical="a";
 const later=Array.from({length:64},(_,i)=>"z-"+i).find(id=>
  rank("STAFF",staff.staffId,id)<rank("STAFF",staff.staffId,alphabetical)&&
  rank("COMMERCIAL",offer,id)<rank("COMMERCIAL",offer,alphabetical));
 assert.ok(later);
 const competitors=[alphabetical,later];
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Exact market tie",seed,rulesetVersion:"test"});
   for(const id of competitors){
    const playerId=worldId+id;
    await addPromotion(tx,worldId,{id,name:id,tier:"LOCAL"});
    await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[playerId]);
    await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[worldId,playerId]);
    await tx.query("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id) VALUES($1,$2,$3)",[worldId,playerId,id]);
   }
   await tx.query("UPDATE ppw_promotions SET cash=1000000,weekly_sponsor_income=1000 WHERE world_id=$1",[worldId]);
   for(const order of [competitors,[...competitors].reverse()]){
    await tx.query("SAVEPOINT exact_tie",[]);
    for(const id of order){
     await tx.query(`
      INSERT INTO ppw_sealed_staff_offers(world_id,offer_id,promotion_id,player_id,
       staff_id,staff_name,role,weekly_salary,term_weeks,week_index,morale)
      VALUES($1,$2,$2,$3,$4,$6,'ROAD_AGENT',$5,52,3,50)`,
      [worldId,id,worldId+id,staff.staffId,staff.weeklySalary,staff.name]);
     await tx.query(`
      INSERT INTO ppw_sealed_commercial_offers(world_id,offer_id,promotion_id,player_id,
       kind,offer_code,agreed_income,reach_increase,term_weeks,audience_fit,week_index)
      VALUES($1,$2,$2,$3,'SPONSOR',$4,1500,0,13,50,3)`,[worldId,id,worldId+id,offer]);
    }
    await settleSealedStaffOffers(tx,worldId,1,week);
    // Tie against the best AI score uses the same item/promotion key.
    await settleSealedCommercialOffers(tx,worldId,1,week,new Set(),new Map([[offer,{score:50,promotionId:"a"}]]));
    for(const table of ["ppw_staff_employments","ppw_commercial_deals"]){
     assert.deepEqual(await tx.query("SELECT promotion_id FROM "+table+" WHERE world_id=$1",[worldId]),[{promotion_id:later}]);
    }
    await tx.query("ROLLBACK TO SAVEPOINT exact_tie",[]);
    await tx.query("RELEASE SAVEPOINT exact_tie",[]);
   }
   await tx.query("DELETE FROM ppw_promotion_controls WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_memberships WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_promotions WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=ANY($1::text[])",[competitors.map(id=>worldId+id)]);
   await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[worldId]);
  });
 }finally{await db.close();}
});
