import {forfeitDueSql} from "../src/db/rival-night.js";
import assert from "node:assert/strict";
import test from "node:test";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {settleRatingsChallenges} from "../src/db/ratings-challenges.js";
import {ratingsChallengePreview} from "../src/domain/ratings-challenge.js";
import type {RivalNightView} from "../src/db/rival-night.js";
import {dispatchCardRpc} from "../src/web/card-rpc.js";

const url=process.env.PPW_NEON_TEST_URL;
test("rivals call announced main events, raise signs and pay forfeits without seeing a planned winner",{
 skip:!url?"Disposable PostgreSQL required":false,
},async()=>{
 const db=postgresPool(url!,3),worldId="rival-night-"+randomUUID();
 const actor=(name:string)=>({pool:db.pool,actor:{playerId:worldId+"-"+name}});
 const rpc=async(name:string,method:string,params:Record<string,unknown>={})=>
  dispatchCardRpc(actor(name),method,{worldId,promotionId:name,...params});
 const night=(name:string)=>rpc(name,"rivalNight") as unknown as Promise<RivalNightView>;
 let requests=0;
 const command=async(name:string,method:string,params:Record<string,unknown>)=>
  rpc(name,method,{requestId:"r"+(++requests),expectedRevision:(await night(name)).worldRevision,...params}) as Promise<{status:string}>;
 const sql=(text:string,params:readonly unknown[]=[])=>withWorldTransaction(db.pool,tx=>tx.query(text,[worldId,...params]));
 const side=(sideId:string,personId:string)=>({sideId,participants:[{personId,contractId:"c-"+personId}]});
 const book=async(show:string,club:string,week:number,ready:boolean)=>{
  await sql(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,booking_class,show_name,lock_ready_by_player_id,lock_ready_fingerprint)
   VALUES($1,$2,$3,1,$4,'DRAFT','REGULAR',$2,CASE WHEN $6::boolean THEN $5 END,CASE WHEN $6::boolean THEN repeat('a',64) END)`,
   [show,club,week,actor(club).actor.playerId,ready]);
  await sql(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload) VALUES
   ($1,$2,'open',0,'MATCH',$3::jsonb),($1,$2,'main',1,'MATCH',$4::jsonb)`,[show,
   JSON.stringify({sides:[side("A","p3"),side("B","p4")],scriptedWinner:"p3",scriptedWinnerSide:"A"}),
   JSON.stringify({sides:[side("A","p1"),side("B","p2")],scriptedWinner:"p2",scriptedWinnerSide:"B",plannedFinish:"CLEAN_PIN"})]);
 };
 const complete=(show:string,club:string,week:number,winner:string|null)=>sql(`
  INSERT INTO ppw_completed_shows(world_id,show_id,promotion_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
  VALUES($1,$2,$3,1,$4,'resolved',72,$5::jsonb,repeat('0',64))`,[show,club,week,JSON.stringify({matches:[
   {matchId:"open",position:0,actualWinnerSide:"A"},{matchId:"main",position:1,actualWinnerSide:winner}]})]);
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Rival fixture",seed:43,rulesetVersion:"test"});
   for(const club of ["alpha","bravo","house"]){
    await addPromotion(tx,worldId,{id:club,name:club.toUpperCase(),tier:"INDEPENDENT"});
    if(club==="house")continue;
    const player=actor(club).actor.playerId;
    await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[player]);
    await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[worldId,player]);
    await tx.query("INSERT INTO ppw_promotion_controls(world_id,promotion_id,player_id,active) VALUES($1,$2,$3,true)",[worldId,club,player]);
   }
   for(const [id,name] of [["p1","Ann"],["p2","Bea"],["p3","Cat"],["p4","Dee"]])
    await tx.query("INSERT INTO ppw_people(world_id,person_id,name) VALUES($1,$2,$3)",[worldId,id,name]);
   await tx.query("UPDATE ppw_worlds SET next_lock_at=clock_timestamp()+interval '1 day' WHERE world_id=$1",[worldId]);
  });
  await book("bravo-1","bravo",1,false);
  assert.deepEqual((await night("alpha")).mainEvents,[],"an unconfirmed card stays private");
  await assert.rejects(command("alpha","callMainEvent",{targetShowId:"bravo-1",picked:["p1"]}),/main event has changed/);
  await sql("UPDATE ppw_booking_drafts SET lock_ready_by_player_id=$2,lock_ready_fingerprint=repeat('a',64) WHERE world_id=$1",[actor("bravo").actor.playerId]);
  const open=await night("alpha");
  assert.deepEqual(open.mainEvents.map(event=>event.sides.map(s=>s.label)),[["Ann","Bea"]]);
  assert.doesNotMatch(JSON.stringify(open),/scripted|planned|CLEAN_PIN|Cat|Dee/,"only the two main eventers are announced");
  assert.deepEqual((await night("bravo")).mainEvents,[],"your own card is not a call");
  await assert.rejects(command("alpha","callMainEvent",{targetShowId:"bravo-1",picked:["p3"]}),/main event has changed/);
  await command("alpha","callMainEvent",{targetShowId:"bravo-1",picked:["p1"]});
  assert.equal((await command("alpha","callMainEvent",{targetShowId:"bravo-1",picked:["p2"]})).status,"APPLIED");
  assert.equal((await night("alpha")).mainEvents[0]!.picked,1);
  await assert.rejects(command("alpha","raiseCrowdSign",{targetShowId:"bravo-1",sign:"AWESOME"}),/another player's show/,"nothing to react to yet");

  await complete("bravo-1","bravo",1,"B");
  assert.deepEqual((await night("alpha")).records,[],"nothing settles before the week is published");
  await sql("UPDATE ppw_worlds SET week=2 WHERE world_id=$1");
  assert.deepEqual((await night("alpha")).records,[]);
  await sql("INSERT INTO ppw_world_news_weeks(world_id,year,week) VALUES($1,1,1)");
  const settled=(await night("alpha")).records[0]!;
  assert.deepEqual([settled.yours,settled.theirs,settled.latest?.outcome],[{right:1,total:1},{right:0,total:0},"RIGHT"]);
  assert.deepEqual((await night("bravo")).records[0]!.theirs,{right:1,total:1});
  await command("alpha","raiseCrowdSign",{targetShowId:"bravo-1",sign:"AWESOME"});
  await command("alpha","raiseCrowdSign",{targetShowId:"bravo-1",sign:"  My nan   books better 🔥 ",design:"NEON"});
  assert.deepEqual(await sql("SELECT promotion_id,sign,design FROM ppw_crowd_signs WHERE world_id=$1"),[{promotion_id:"alpha",sign:"My nan books better 🔥",design:"NEON"}]);
  const seenBy=await night("alpha");
  assert.deepEqual(seenBy.lastShows.map(s=>[s.showId,s.sign]),[["bravo-1",{words:"My nan books better 🔥",design:"NEON"}]]);assert.deepEqual(seenBy.signs,[]);
  const received=await night("bravo");
  assert.deepEqual(received.signs.map(s=>[s.promotionName,s.sign]),[["ALPHA",{words:"My nan books better 🔥",design:"NEON"}]]);
  await assert.rejects(command("bravo","raiseCrowdSign",{targetShowId:"bravo-1",sign:"AWESOME"}),/another player's show/);
  await assert.rejects(command("alpha","raiseCrowdSign",{targetShowId:"bravo-1",sign:"x".repeat(41)}),/2 to 40 characters/);
  await assert.rejects(command("alpha","raiseCrowdSign",{targetShowId:"bravo-1",sign:"Hi there",design:"GLITTER"}),/2 to 40 characters/);

  // A recast main event makes the call void, never wrong.
  await book("bravo-2","bravo",2,true);
  await command("alpha","callMainEvent",{targetShowId:"bravo-2",picked:["p1"]});
  await sql("UPDATE ppw_card_slots SET payload=$2::jsonb WHERE world_id=$1 AND draft_id='bravo-2' AND slot_id='main'",
   [JSON.stringify({sides:[side("A","p3"),side("B","p2")]})]);
  assert.equal((await night("alpha")).mainEvents[0]!.picked,null);
  await complete("bravo-2","bravo",2,"A");
  await sql("INSERT INTO ppw_world_news_weeks(world_id,year,week) VALUES($1,1,2)");
  await sql("UPDATE ppw_worlds SET week=3 WHERE world_id=$1");
  const voided=(await night("alpha")).records[0]!;
  assert.deepEqual([voided.yours,voided.latest?.outcome],[{right:1,total:1},"VOID"]);

  // Forfeits are part of the exact text both players agree to.
  const preview=ratingsChallengePreview("ALPHA","BRAVO","ATTENDANCE",2,"NAME_SHOW");
  assert.match(preview,/names one of the loser's upcoming shows/);
  await assert.rejects(command("alpha","changeRatingsChallenge",{action:{kind:"INVITE",opponentId:"bravo",metric:"ATTENDANCE",preview}}),/preview changed/i);
  const invite=await command("alpha","changeRatingsChallenge",{action:{kind:"INVITE",opponentId:"bravo",metric:"ATTENDANCE",preview,forfeit:"NAME_SHOW"}}) as unknown as {result:{id:string}};
  await command("bravo","changeRatingsChallenge",{action:{kind:"ACCEPT",challengeId:invite.result.id,preview}});
  await sql("UPDATE ppw_ratings_challenges SET status='SETTLED',closed_week=7,challenger_count=2,opponent_count=2,challenger_average=1300,opponent_average=1050 WHERE world_id=$1");
  await sql("UPDATE ppw_worlds SET week=9 WHERE world_id=$1");
  const won=(await night("alpha")).forfeits[0]!;
  assert.deepEqual([won.youWon,won.loser,won.weeksLeft],[true,"BRAVO",4]);
  assert.equal((await night("bravo")).forfeits[0]!.youWon,false);
  const claim=(who:string,name:string)=>command(who,"nameForfeitShow",{challengeId:won.challengeId,name});
  await assert.rejects(claim("alpha","The ALPHA Appreciation Hour"),/no regular show planned/);
  await book("bravo-9","bravo",9,true);
  await assert.rejects(claim("bravo","Nice Try"),/already been claimed/);
  await assert.rejects(claim("alpha","<script>"),/ordinary punctuation/);
  await claim("alpha","The ALPHA Appreciation Hour");
  assert.deepEqual(await sql("SELECT show_name FROM ppw_booking_drafts WHERE world_id=$1 AND draft_id='bravo-9'"),[{show_name:"The ALPHA Appreciation Hour"}]);
  await assert.rejects(claim("alpha","Again"),/already been claimed/);

  // A banner forfeit is announced with the result and comes down by itself.
  await sql(`INSERT INTO ppw_ratings_challenges(world_id,challenge_id,challenger_id,opponent_id,challenger_player_id,opponent_player_id,
    metric,preview,invited_week,start_week,end_week,status,closed_week,challenger_count,opponent_count,challenger_average,opponent_average,forfeit)
   VALUES($1,'flag','alpha','bravo','a','b','CROWD','x',2,4,7,'SETTLED',8,2,2,60,71,'BANNER')`);
  await sql("UPDATE ppw_worlds SET week=10 WHERE world_id=$1");
  const flown=async()=>(await night("alpha")).forfeits.filter(item=>item.kind==="BANNER");
  assert.deepEqual((await flown()).map(item=>[item.winner,item.youWon,item.weeksLeft]),[["BRAVO",false,4]]);
  // Home's own flag agrees with the full view, so it knows when to open it.
  const due=async()=>(await sql(`SELECT ${forfeitDueSql("w","'alpha'")} AS due FROM ppw_worlds w WHERE w.world_id=$1`))[0]!.due;
  assert.equal(await due(),true);
  // Four weeks were agreed, so it flies for exactly four.
  await sql("UPDATE ppw_worlds SET week=13 WHERE world_id=$1");
  assert.deepEqual((await flown()).map(item=>item.weeksLeft),[1]);assert.equal(await due(),true);
  await sql("UPDATE ppw_worlds SET week=14 WHERE world_id=$1");
  assert.deepEqual(await flown(),[]);assert.equal(await due(),false);
  await withWorldTransaction(db.pool,tx=>settleRatingsChallenges(tx,worldId,30));
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_ratings_challenges","ppw_crowd_signs","ppw_main_event_calls","ppw_completed_shows","ppw_card_slots","ppw_booking_drafts",
    "ppw_world_news_weeks","ppw_ledger_events","ppw_command_receipts","ppw_people","ppw_promotion_controls",
    "ppw_memberships","ppw_promotions","ppw_worlds"])
    await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=ANY($1::text[])",[["alpha","bravo"].map(name=>actor(name).actor.playerId)]);
  }).finally(()=>db.close());
 }
});
