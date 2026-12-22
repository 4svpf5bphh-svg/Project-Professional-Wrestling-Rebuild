import assert from "node:assert/strict";
import test from "node:test";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {darkMatchWorkSql,settleDarkMatches,type DarkMatchView} from "../src/db/dark-match.js";
import {dispatchCardRpc} from "../src/web/card-rpc.js";

const url=process.env.PPW_NEON_TEST_URL;
test("a dark match uses free wrestlers only and settles once, off the record",{skip:!url?"Disposable PostgreSQL required":false},async()=>{
 const db=postgresPool(url!,3),worldId="dark-"+randomUUID(),player=worldId+"-p";
 const rpc=(method:string,params:Record<string,unknown>={},playerId=player)=>
  dispatchCardRpc({pool:db.pool,actor:{playerId}},method,{worldId,promotionId:"alpha",...params});
 const read=(show="tv",search="")=>rpc("darkMatch",{targetShowId:show,search}) as unknown as Promise<DarkMatchView>;
 let requests=0;
 const plan=async(featuredId:string|null,opponentId:string|null,winnerId:string|null,show="tv")=>
  rpc("planDarkMatch",{targetShowId:show,featuredId,opponentId,winnerId,requestId:"r"+(++requests),expectedRevision:(await read(show)).worldRevision});
 const sql=(text:string,params:readonly unknown[]=[])=>withWorldTransaction(db.pool,tx=>tx.query(text,[worldId,...params]));
 const settle=(index:number)=>withWorldTransaction(db.pool,tx=>settleDarkMatches(tx,worldId,index));
 const stored=async(show="tv")=>(await sql("SELECT status,crowd,report,kind FROM ppw_dark_matches WHERE world_id=$1 AND show_id=$2",[show]))[0]!;
 const morale=async(id:string)=>(await sql("SELECT morale FROM ppw_people WHERE world_id=$1 AND person_id=$2",[id]))[0]!.morale;
 const complete=(show:string,week:number)=>sql(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
  VALUES($1,'alpha',$2,1,$3,'res-'||$2,50,'{}',repeat('a',64))`,[show,week]);
 const at=(week:number)=>sql("UPDATE ppw_worlds SET year=1,week=$2,next_lock_at=clock_timestamp()+interval '1 day' WHERE world_id=$1",[week]);
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Dark match fixture",seed:43,rulesetVersion:"test"});
   await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[player]);
   await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[worldId,player]);
   for(const club of ["alpha","house"])await addPromotion(tx,worldId,{id:club,name:club.toUpperCase(),tier:"INDEPENDENT"});
   await tx.query("INSERT INTO ppw_promotion_controls(world_id,promotion_id,player_id,active) VALUES($1,'alpha',$2,true)",[worldId,player]);
   for(const [show,club,week] of [["tv","alpha",10],["next","alpha",11],["other","house",10]] as const)
    await tx.query("INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week) VALUES($1,$2,$3,1,$4)",[worldId,show,club,week]);
   for(const [id,club,division,popularity] of [["booked","alpha","MEN",80],["idle","alpha","MEN",60],["spare","alpha","MEN",50],["her","alpha","WOMEN",70],
    ["theirs","house","MEN",90],["rookie",null,"MEN",40],["other_free",null,"WOMEN",45],["star",null,"MEN",88]] as const){
    await tx.query(`INSERT INTO ppw_people(world_id,person_id,name,booking_division,popularity,in_ring_quality,morale,status,contract_priorities)
     VALUES($1,$2,initcap($2),$3,$4,60,50,'ACTIVE','{"money":10,"role":50,"prestige":1,"schedule":1,"loyalty":1,"exposure":1}')`,[worldId,id,division,popularity]);
    if(club)await tx.query(`INSERT INTO ppw_contracts(world_id,contract_id,promotion_id,person_id,status,family,start_week_index,expires_week_index)
     VALUES($1,'c-'||$3,$2,$3,'SIGNED','EXCLUSIVE',0,200)`,[worldId,club,id]);
   }
   await tx.query("INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload) VALUES($1,'tv','s1',0,'MATCH',$2::jsonb)",
    [worldId,JSON.stringify({participants:[{personId:"booked",contractId:"c-booked"}]})]);
  });
  await at(10);
  const open=await read();
  assert.equal(open.canAct,true);assert.equal(open.plan,null);
  assert.deepEqual(open.roster.map(p=>p.personId),["her","idle","spare"],"nobody already on the card");
  assert.deepEqual(open.unsigned.map(p=>p.personId),["other_free","rookie"],"nobody signed elsewhere");
  assert.deepEqual((await read("tv","rook")).unsigned.map(p=>p.personId),["rookie"]);
  assert.deepEqual((await read("tv","%")).unsigned,[],"search text is only text");
  // A card can be built weeks ahead, and so can its dark match. Availability is for the week of the show.
  const ahead=await read("next");
  assert.equal(ahead.canAct,true);
  assert.deepEqual(ahead.roster.map(p=>p.personId),["booked","her","idle","spare"]);
  await plan("rookie","booked","booked","next");
  assert.equal((await read("next")).plan?.featured.name,"Rookie");
  assert.ok(!(await read()).plan,"this week's show keeps its own");
  await sql("INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload) VALUES($1,'next','s1',0,'MATCH','{\"participants\":[{\"personId\":\"booked\"}]}'::jsonb)");
  assert.equal((await read("next")).plan?.needed,"Booked");
  await sql("DELETE FROM ppw_card_slots WHERE world_id=$1 AND draft_id='next'");
  assert.equal(await settle(9),0,"nothing happens before the show");
  assert.equal((await read("next")).plan?.needed,null);
  await plan(null,null,null,"next");
  await assert.rejects(read("other"),/denied/);
  await assert.rejects(rpc("darkMatch",{targetShowId:"tv"},"stranger"),/denied/);
  await assert.rejects(plan("theirs","idle","idle"),/free this week/);
  await assert.rejects(plan("booked","idle","idle"),/free this week/);
  await assert.rejects(plan("rookie","other_free","rookie"),/free this week/,"the opponent must be yours");
  await assert.rejects(plan("other_free","idle","idle"),/same division/);
  await assert.rejects(plan("rookie","idle","spare"),/different wrestlers and a winner/);
  const before=await sql("SELECT * FROM ppw_card_slots WHERE world_id=$1");
  await plan("idle","spare","idle");
  await plan(null,null,null);
  assert.equal((await read()).plan,null);
  await plan("rookie","idle","idle");
  assert.equal((await read()).plan?.kind,"TRYOUT");
  assert.deepEqual(await sql("SELECT * FROM ppw_card_slots WHERE world_id=$1"),before,"the card is untouched");
  assert.equal((await sql(`SELECT ${darkMatchWorkSql("9")} AS due`))[0]!.due,true);
  await complete("tv",10);
  assert.equal(await settle(9),1);assert.equal(await settle(9),0,"a repeat settles nothing");
  const done=await stored();
  assert.equal(done.status,"DONE");
  assert.match(String(done.report),/^Idle beat Rookie/);
  assert.match(String(done.report),/where they would fit on the card/);
  assert.equal(await morale("rookie"),50);assert.equal(await morale("idle"),50);
  // A return lifts someone who has been left out, but not week after week.
  await at(11);
  const told=(await read("next")).last;
  assert.deepEqual([told?.featured,told?.opponent,told?.status,told?.report===done.report],["Rookie","Idle","DONE",true],"only the promoter reads it, in the Booking Room");
  await plan("spare","idle","spare","next");
  await complete("next",11);
  assert.equal(await settle(10),1);assert.equal(await morale("spare"),52);
  await sql("INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week) VALUES($1,'third','alpha',1,12),($1,'fourth','alpha',1,13)");
  await at(12);await plan("spare","idle","spare","third");await complete("third",12);
  assert.equal(await settle(11),1);assert.equal(await morale("spare"),52);
  assert.equal((await read("tv")).canAct,false);
  await assert.rejects(plan("rookie","idle","rookie","tv"),/no longer open/);
  // Injury, or a show that never ran, calls it off with no penalty.
  await at(13);await plan("rookie","spare","rookie","fourth");
  await sql("UPDATE ppw_people SET status='INJURED' WHERE world_id=$1 AND person_id='rookie'");
  await complete("fourth",13);
  assert.equal(await settle(12),0);assert.equal((await stored("fourth")).status,"CALLED_OFF");
  // A big name never works a tryout, however the request arrives.
  await sql("INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week) VALUES($1,'fifth','alpha',1,14),($1,'sixth','alpha',1,15)");
  await at(14);
  assert.deepEqual((await read("fifth","star")).unsigned,[]);
  await assert.rejects(plan("star","idle","idle","fifth"),/free this week/);
  // With nobody at your side, an empty dark match stays empty.
  const pick=async(show:string)=>rpc("planDarkMatch",{targetShowId:show,pick:true,requestId:"r"+(++requests),expectedRevision:(await read(show)).worldRevision});
  await assert.rejects(pick("fifth"),/denied/);
  await complete("fifth",14);
  assert.equal((await sql(`SELECT ${darkMatchWorkSql("13")} AS due`))[0]!.due,false);
  assert.equal(await settle(13),0);assert.equal(await stored("fifth"),undefined);
  // The Right Hand picks when asked, and fills an empty one at World Lock.
  await sql("INSERT INTO ppw_right_hand_preferences(world_id,promotion_id,player_id,character) VALUES($1,'alpha',$2,'BRICK')",[player]);
  await at(15);
  await pick("sixth");
  const picked=await read("sixth");
  assert.equal(picked.rightHand,"Brick");assert.equal(picked.plan?.rightHand,true);
  assert.notEqual(picked.plan?.featured.personId,"star");
  await plan(null,null,null,"sixth");
  await complete("sixth",15);
  assert.equal((await sql(`SELECT ${darkMatchWorkSql("14")} AS due`))[0]!.due,true);
  assert.equal(await settle(14),1);assert.equal(await settle(14),0);
  assert.equal((await stored("sixth")).status,"DONE");
  assert.equal((await sql("SELECT right_hand FROM ppw_dark_matches WHERE world_id=$1 AND show_id='sixth'"))[0]!.right_hand,true);
 }finally{await db.close();}
});
