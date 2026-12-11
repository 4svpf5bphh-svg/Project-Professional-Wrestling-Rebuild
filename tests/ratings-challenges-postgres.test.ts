import assert from "node:assert/strict";
import test from "node:test";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {settleRatingsChallenges} from "../src/db/ratings-challenges.js";
import {ratingsChallengePreview} from "../src/domain/ratings-challenge.js";
import {dispatchCardRpc} from "../src/web/card-rpc.js";

const url=process.env.PPW_NEON_TEST_URL;
test("Ratings War uses the exact owner invitation and publishes certified results once",{
 skip:!url?"Disposable PostgreSQL required":false,
},async()=>{
 const db=postgresPool(url!,3),worldId="challenges-"+randomUUID();
 const actor=(name:string)=>({pool:db.pool,actor:{playerId:worldId+"-"+name}});
 const rpc=async(name:string,method:string,params:Record<string,unknown>={})=>
  dispatchCardRpc(actor(name),method,{worldId,promotionId:name,...params});
 const owners=["alpha","bravo","charlie"];
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Challenge fixture",seed:43,rulesetVersion:"test"});
   for(const club of owners){
    await addPromotion(tx,worldId,{id:club,name:club,tier:"INDEPENDENT"});
    const player=actor(club).actor.playerId;
    await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[player]);
    await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[worldId,player]);
    await tx.query("INSERT INTO ppw_promotion_controls(world_id,promotion_id,player_id,active) VALUES($1,$2,$3,true)",[worldId,club,player]);
   }
  });
  const preview=ratingsChallengePreview("alpha","bravo","ATTENDANCE",0);
  const invite={requestId:"invite",expectedRevision:0,action:{kind:"INVITE",opponentId:"bravo",metric:"ATTENDANCE",preview}};
  await assert.rejects(rpc("alpha","changeRatingsChallenge",{...invite,action:{...invite.action,preview:"different"} }),/preview changed/i);
  const opened=await rpc("alpha","changeRatingsChallenge",invite) as {status:string;result:{id:string}};
  assert.equal(opened.status,"APPLIED");
  assert.equal((await rpc("alpha","changeRatingsChallenge",invite) as {status:string}).status,"REPLAYED");
  assert.deepEqual((await rpc("charlie","ratingsChallenges") as unknown as {rows:unknown[]}).rows,[]);
  const incoming=(await rpc("bravo","ratingsChallenges") as unknown as {rows:{id:string;preview:string}[]}).rows;
  assert.deepEqual(incoming.map(row=>row.preview),[preview]);
  const accept={requestId:"accept",expectedRevision:1,action:{kind:"ACCEPT",challengeId:opened.result.id,preview}};
  await assert.rejects(rpc("charlie","changeRatingsChallenge",accept),/not available|no longer available/i);
  assert.equal((await rpc("bravo","changeRatingsChallenge",accept) as {status:string}).status,"APPLIED");
  assert.equal((await rpc("charlie","ratingsChallenges") as unknown as {rows:{status:string}[]}).rows[0]?.status,"ACTIVE");
  await withWorldTransaction(db.pool,async tx=>{
   for(const [week,club,attendance,bookingClass] of [
    [3,"alpha",1200,"REGULAR"],[4,"alpha",1400,"REGULAR"],[3,"bravo",1000,"REGULAR"],[4,"bravo",1100,"REGULAR"],
    [5,"bravo",99000,"PREMIUM"],[6,"bravo",99000,"REGULAR"],
   ] as const){
    const show=club+week;
    await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,booking_class)
     VALUES ($1,$2,$3,1,$4,'SUBMITTED',$5)`,[worldId,show,club,week,bookingClass]);
    await tx.query(`INSERT INTO ppw_completed_shows(world_id,show_id,promotion_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
     VALUES ($1,$2,$3,1,$4,'resolved',72,'{}',repeat('0',64))`,[worldId,show,club,week]);
    await tx.query(`INSERT INTO ppw_show_economics(world_id,show_id,promotion_id,year,week,
      attendance,expected_demand,gate_revenue,venue_cost,production_cost,travel_cost,appearance_fees,total_cost,net_result,incremental_cash)
     VALUES ($1,$2,$3,1,$4,$5,1500,0,0,0,0,0,0,0,0)`,[worldId,show,club,week,attendance]);
   }
   // The current edition is certified but the extra regular receipt belongs
   // to a different sealed window in normal play. Omit W6's seal to exercise
   // defense against an uncertified outlier.
   await tx.query(`INSERT INTO ppw_week_resolution_seals(world_id,year,week,certified_promotions)
    SELECT $1,1,n,3 FROM generate_series(3,5) n`,[worldId]);
   assert.deepEqual(await settleRatingsChallenges(tx,worldId,4),[]);
   const result=await settleRatingsChallenges(tx,worldId,5);
   assert.equal(result.length,1);
   assert.match(result[0]!.title,/alpha wins/);
   assert.match(result[0]!.summary,/1300 across 2 certified shows/);
   assert.match(result[0]!.summary,/1050 across 2 certified shows/);
   assert.deepEqual(await settleRatingsChallenges(tx,worldId,5),[]);
   await tx.query("UPDATE ppw_worlds SET week=7,phase='UPDATING' WHERE world_id=$1",[worldId]);
  });
  assert.deepEqual((await rpc("charlie","ratingsChallenges") as unknown as {rows:unknown[]}).rows,[]);
  await withWorldTransaction(db.pool,tx=>tx.query("UPDATE ppw_worlds SET phase='OPEN' WHERE world_id=$1",[worldId]));
  const publicResult=(await rpc("charlie","ratingsChallenges") as unknown as {rows:{status:string;challengerAverage:number}[]}).rows;
  assert.equal(publicResult[0]?.status,"SETTLED");
  assert.equal(publicResult[0]?.challengerAverage,1300);
  const newInvite=(from:string,to:string,week:number)=>({requestId:from+"-invite-at-"+week,expectedRevision:2,
   action:{kind:"INVITE",opponentId:to,metric:"CROWD",preview:ratingsChallengePreview(from,to,"CROWD",week)}});
  await assert.rejects(rpc("alpha","changeRatingsChallenge",newInvite("alpha","bravo",6)),/four-week cooldown/);
  await withWorldTransaction(db.pool,tx=>tx.query("UPDATE ppw_worlds SET week=11 WHERE world_id=$1",[worldId]));
  const [forward,reverse]=await Promise.all([
   rpc("alpha","changeRatingsChallenge",newInvite("alpha","bravo",10)),
   rpc("bravo","changeRatingsChallenge",newInvite("bravo","alpha",10)),
  ]) as {status:string;result?:{id:string}}[];
  assert.deepEqual([forward!.status,reverse!.status].sort(),["APPLIED","STALE"]);
  const reversed=reverse!.status==="APPLIED";
  const [challenger,opponent]=reversed?["bravo","alpha"]:["alpha","bravo"];
  const nextId=(reversed?reverse:forward)!.result!.id;
  const nextPreview=ratingsChallengePreview(challenger,opponent,"CROWD",10);
  await withWorldTransaction(db.pool,async tx=>{
   assert.deepEqual(await settleRatingsChallenges(tx,worldId,11),[]);
   await tx.query("UPDATE ppw_worlds SET week=13 WHERE world_id=$1",[worldId]);
  });
  await assert.rejects(rpc(opponent,"changeRatingsChallenge",{requestId:"late-accept",expectedRevision:3,
   action:{kind:"ACCEPT",challengeId:nextId,preview:nextPreview}}),/no longer available/);
  const privateHistory=(await rpc(opponent,"ratingsChallenges") as unknown as {rows:{id:string;status:string}[]}).rows;
  assert.equal(privateHistory.find(row=>row.id===nextId)?.status,"EXPIRED");
  const publicHistory=(await rpc("charlie","ratingsChallenges") as unknown as {rows:{id:string}[]}).rows;
  assert.ok(!publicHistory.some(row=>row.id===nextId));
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_ratings_challenges","ppw_show_economics","ppw_completed_shows","ppw_booking_drafts",
    "ppw_week_resolution_seals","ppw_ledger_events","ppw_command_receipts","ppw_promotion_controls",
    "ppw_memberships","ppw_promotions","ppw_worlds"])
    await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=ANY($1::text[])",[owners.map(name=>actor(name).actor.playerId)]);
  }).finally(()=>db.close());
 }
});
