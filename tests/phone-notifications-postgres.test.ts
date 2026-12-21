import assert from "node:assert/strict";
import test from "node:test";
import {createECDH,randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {notifyBookingClosing,notifyRivalMove,notifyShowsReady,removePushDevice,savePushDevice} from "../src/db/phone-notifications.js";

const url=process.env.PPW_NEON_TEST_URL;
test("each notification reaches the right manager once",{skip:!url?"Disposable PostgreSQL required":false},async()=>{
 const db=postgresPool(url!,3),worldId="phone-"+randomUUID();
 const player=(club:string)=>worldId+"-"+club;
 const sql=(text:string,params:readonly unknown[]=[])=>withWorldTransaction(db.pool,tx=>tx.query(text,[worldId,...params]));
 const pair=()=>{const key=createECDH("prime256v1");key.generateKeys();return key;};
 const signing=pair(),keys={publicKey:signing.getPublicKey().toString("base64url"),
  privateKey:signing.getPrivateKey().toString("base64url").padStart(43,"A"),subject:"https://example.test"};
 const device=(name:string)=>({endpoint:"https://web.push.apple.com/"+name,p256dh:pair().getPublicKey().toString("base64url"),
  auth:Buffer.alloc(16,7).toString("base64url")});
 let calls:string[]=[],status=201;
 const transport=(async(target:string)=>{calls.push(target.split("/").at(-1)!);return new Response(null,{status});}) as unknown as typeof fetch;
 const sent=async(work:Promise<unknown>)=>{calls=[];await work;return [...calls].sort();};
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Phone fixture",seed:43,rulesetVersion:"test"});
   for(const club of ["alpha","bravo"]){
    await addPromotion(tx,worldId,{id:club,name:club.toUpperCase(),tier:"INDEPENDENT"});
    await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[player(club)]);
    await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[worldId,player(club)]);
    await tx.query("INSERT INTO ppw_promotion_controls(world_id,promotion_id,player_id,active) VALUES($1,$2,$3,true)",[worldId,club,player(club)]);
    await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,booking_class,show_name)
     VALUES($1,$2,$2,1,1,'DRAFT','REGULAR',$2)`,[worldId,club]);
   }
   await tx.query("UPDATE ppw_worlds SET next_lock_at=clock_timestamp()+interval '1 day' WHERE world_id=$1",[worldId]);
  });
  const scope=(club:string)=>({worldId,playerId:player(club)});
  await assert.rejects(savePushDevice(db.pool,scope("alpha"),{endpoint:"https://evil.test/x"}),/could not be read/);
  await assert.rejects(savePushDevice(db.pool,scope("stranger"),device("s")),/Join the World/);
  for(const club of ["alpha","bravo"])await savePushDevice(db.pool,scope(club),device(club));

  assert.deepEqual(await sent(notifyBookingClosing(db.pool,worldId,keys,transport)),[],"a day is not soon");
  await sql("UPDATE ppw_worlds SET next_lock_at=clock_timestamp()+interval '2 hours' WHERE world_id=$1");
  await sql("UPDATE ppw_booking_drafts SET lock_ready_by_player_id=$2,lock_ready_fingerprint=repeat('a',64) WHERE world_id=$1 AND draft_id='alpha'",[player("alpha")]);
  assert.deepEqual(await sent(notifyBookingClosing(db.pool,worldId,keys,transport)),["bravo"],"a confirmed show is left alone");
  assert.deepEqual(await sent(notifyBookingClosing(db.pool,worldId,keys,transport)),[],"once a week");

  const move={key:"move:r1",body:"wants an answer.",url:"/",target:null};
  assert.deepEqual(await sent(notifyRivalMove(db.pool,{...scope("alpha"),promotionId:"alpha"},move,keys,transport)),["bravo"]);
  assert.deepEqual(await sent(notifyRivalMove(db.pool,{...scope("alpha"),promotionId:"alpha"},move,keys,transport)),[],"a retry is silent");

  await sql(`INSERT INTO ppw_completed_shows(world_id,show_id,promotion_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
   VALUES($1,'alpha','alpha',1,1,'resolved',72,'{"matches":[]}'::jsonb,repeat('0',64))`);
  assert.deepEqual(await sent(notifyShowsReady(db.pool,worldId,1,1,keys,transport)),["alpha"]);
  assert.deepEqual(await sent(notifyShowsReady(db.pool,worldId,1,1,keys,transport)),[]);

  status=410;
  await sent(notifyRivalMove(db.pool,{...scope("alpha"),promotionId:"alpha"},{...move,key:"move:r2"},keys,transport));
  assert.deepEqual((await sql("SELECT endpoint FROM ppw_push_devices WHERE world_id=$1")).map(row=>row.endpoint),["https://web.push.apple.com/alpha"]);
  await removePushDevice(db.pool,scope("bravo"),"https://web.push.apple.com/alpha");
  assert.equal((await sql("SELECT 1 FROM ppw_push_devices WHERE world_id=$1")).length,1,"nobody removes another manager's phone");
  await removePushDevice(db.pool,scope("alpha"),"https://web.push.apple.com/alpha");
  assert.equal((await sql("SELECT 1 FROM ppw_push_devices WHERE world_id=$1")).length,0);
 }finally{await db.close();}
});
