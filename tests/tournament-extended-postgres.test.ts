import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import test from "node:test";
import {showCardEditorAsActor,saveCardEditorAsActor} from "../src/api/world-service.js";
import {postgresPool} from "../src/db/postgres.js";
import {settleCertifiedTournamentBouts} from "../src/db/tournament-booking.js";
import {createTournament,readTournamentWorkspace} from "../src/db/tournament-workspace.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {addPromotion,createWorld} from "../src/db/world-operations.js";
import {isTournamentBlockBout} from "../src/domain/tournament-bracket.js";
import type {CompletedShowReceipt} from "../src/domain/completed-show-receipt.js";

const url=process.env.PPW_NEON_TEST_URL;

for(const format of ["SINGLES_ELIMINATION","TWO_BLOCKS"] as const){
 test(`A full ${format} draw certifies all fifteen fixtures with a bounded archive`,{
  skip:!url?"No disposable PostgreSQL":false,
 },async()=>{
  const worldId="draw-"+randomUUID(),promotionId="home",playerId=worldId+"-owner";
  const scope={worldId,promotionId,playerId};
  const entrants=Array.from({length:format==="TWO_BLOCKS"?8:16},(_,index)=>"seed-"+(index+1));
  const pool=postgresPool(url!,3),actor={pool:pool.pool,actor:{playerId}};
  try{
   await withWorldTransaction(pool.pool,async tx=>{
    await createWorld(tx,{id:worldId,name:"Extended draw fixture",seed:12,rulesetVersion:"test"});
    await addPromotion(tx,worldId,{id:promotionId,name:"Home Wrestling",tier:"LOCAL"});
    await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[playerId]);
    await tx.query(`INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')`,[worldId,playerId]);
    await tx.query("INSERT INTO ppw_promotion_controls(world_id,promotion_id,player_id) VALUES($1,$2,$3)",
     [worldId,promotionId,playerId]);
    await tx.query(`INSERT INTO ppw_markets(world_id,market_id,name,audience_potential,wrestling_interest,spending_index)
     VALUES($1,'m','Shared market',65,70,90)`,[worldId]);
    await tx.query(`INSERT INTO ppw_venues(world_id,venue_id,name,market_id) VALUES($1,'hall','Arena','m')`,[worldId]);
    await tx.query(`INSERT INTO ppw_people(world_id,person_id,name,booking_division)
     SELECT $1,id,id,'MEN' FROM unnest($2::text[]) id`,[worldId,entrants]);
    await tx.query(`INSERT INTO ppw_contracts(world_id,promotion_id,person_id,contract_id,family,status,
     start_week_index,expires_week_index)
     SELECT $1,$2,p.person_id,p.person_id,'EXCLUSIVE','SIGNED',0,51 FROM ppw_people p WHERE p.world_id=$1`,[worldId,promotionId]);
    await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,show_day,venue_id,market_id)
     SELECT $1,'show-'||n,$2,1,n,'DRAFT',3,'hall','m' FROM generate_series(1,5)n`,[worldId,promotionId]);
   });
   const created=await createTournament(pool.pool,{...scope,requestId:"draw",expectedRevision:0,
    name:"Promotion Cup",division:"MEN",entrants,format,annual:true});
   assert.equal(created.status,"APPLIED");
   if(created.status!=="APPLIED")throw new Error("Draw failed");
   const {tournamentId}=created.result;
   const expected=format==="TWO_BLOCKS"?[[1,2,7,8],[3,4,9,10],[5,6,11,12],[13,14],[15]]:
    [[1,2,3,4],[5,6,7,8],[9,10,11,12],[13,14],[15]];
   for(const [index,ids] of expected.entries()){
    const week=index+1,showId="show-"+week;
    const view=await showCardEditorAsActor(actor,worldId,promotionId,showId);
    assert.deepEqual(view.tournamentBouts.map(b=>b.boutNo),ids);
    const matches=view.tournamentBouts.map(bout=>{
     const a=bout.personA.personId,b=bout.personB.personId;
     const draw=format==="TWO_BLOCKS"&&isTournamentBlockBout(format,bout.boutNo);
     return {slotId:"bout-"+bout.boutNo,payload:{matchType:"SINGLES",
      participants:[{personId:a,contractId:a},{personId:b,contractId:b}],plannedLengthMinutes:15,
      scriptedWinner:draw?null:a,plannedFinish:draw?"TIME_LIMIT_DRAW":"CLEAN_PIN",
      tournamentId,tournamentFormat:format,tournamentBoutNo:bout.boutNo}};
    });
    const saved=await saveCardEditorAsActor(actor,{worldId,promotionId,showId,requestId:showId,
     expectedRevision:view.worldRevision,matches,runningOrder:matches.map(m=>m.slotId)});
    assert.equal(saved.status,"APPLIED");
    const receipt:CompletedShowReceipt={worldId,promotionId,showId,year:1,week,resolutionId:showId,
     crowdResponse:70,segments:[],matches:matches.map((m,position)=>({
      matchId:m.slotId,position,crowdResponse:70,actualFinish:m.payload.plannedFinish,
      actualWinnerSide:m.payload.scriptedWinner?"A":null
     }))};
    assert.deepEqual(await withWorldTransaction(pool.pool,tx=>settleCertifiedTournamentBouts(tx,receipt)),{settled:matches.length});
   }
   const [draw]=(await readTournamentWorkspace(pool.pool,scope)).tournaments;
   assert.equal(draw?.winnerPersonId,entrants[0]);
   assert.equal(draw?.status,"COMPLETE");
   assert.equal(draw?.bouts.length,15);
   assert.ok(draw?.bouts.every(match=>match.resolvedWeekIndex!==null));
   if(format==="TWO_BLOCKS"){
    assert.deepEqual(draw?.crossover?.map(block=>block.map(entrant=>entrant.points)),[[3,3,3,3],[3,3,3,3]]);
    assert.deepEqual(draw?.bouts.slice(12,14).map(bout=>[bout.personA,bout.personB]),
     [[entrants[0],entrants[5]],[entrants[4],entrants[1]]]);
   }
  }finally{await pool.close();}
 });
}
