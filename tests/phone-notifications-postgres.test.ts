import assert from "node:assert/strict";
import test from "node:test";
import {createECDH,randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {notifyPlayerMove,notifyWorldAdvanced,playerMove,removePushDevice,savePushDevice} from "../src/db/phone-notifications.js";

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
   for(const club of ["alpha","bravo","delta"]){
    await addPromotion(tx,worldId,{id:club,name:club.toUpperCase(),tier:"INDEPENDENT"});
    await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[player(club)]);
    await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[worldId,player(club)]);
    await tx.query("INSERT INTO ppw_promotion_controls(world_id,promotion_id,player_id,active) VALUES($1,$2,$3,$4)",[worldId,club,player(club),club!=="delta"]);
    await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,booking_class,show_name)
     VALUES($1,$2,$2,1,1,'DRAFT','REGULAR',$2)`,[worldId,club]);
   }
   await tx.query("UPDATE ppw_worlds SET next_lock_at=clock_timestamp()+interval '1 day' WHERE world_id=$1",[worldId]);
  });
  const scope=(club:string)=>({worldId,playerId:player(club)});
  await assert.rejects(savePushDevice(db.pool,scope("alpha"),{endpoint:"https://evil.test/x"}),/could not be read/);
  await assert.rejects(savePushDevice(db.pool,scope("stranger"),device("s")),/Join the World/);
  for(const club of ["alpha","bravo"])await savePushDevice(db.pool,scope(club),device(club));

  const move=(club:string,command:Record<string,unknown>)=>notifyPlayerMove(db.pool,{...scope(club),promotionId:club},
   playerMove({requestId:"r",promotionId:club,...command})!,keys,transport);
  const propose={method:"talentPact",action:{kind:"PROPOSE"}};
  // Two players: no doubt who a private deal is for.
  assert.deepEqual(await sent(move("alpha",propose)),["bravo"]);
  assert.deepEqual(await sent(move("alpha",propose)),[],"a retry is silent");
  await sql("UPDATE ppw_promotion_controls SET active=true WHERE world_id=$1 AND promotion_id='delta'");
  await savePushDevice(db.pool,scope("delta"),device("delta"));
  // Three players: everyone hears a public move, only the partner a private one.
  assert.deepEqual(await sent(move("alpha",{method:"ready"})),["bravo","delta"]);
  assert.deepEqual(await sent(move("alpha",{method:"ready",requestId:"again"})),[],"confirming twice in a week tells nobody twice");
  assert.deepEqual(await sent(move("alpha",{...propose,requestId:"r2",partnerPromotionId:"delta"})),["delta"]);
  assert.deepEqual(await sent(move("alpha",{...propose,requestId:"r3"})),[],"an unnamed private deal is not announced to everyone");
  await sql(`INSERT INTO ppw_ratings_challenges(world_id,challenge_id,challenger_id,opponent_id,challenger_player_id,opponent_player_id,metric,preview,status,invited_week,start_week,end_week)
   VALUES($1,'c1','alpha','delta',$2,$3,'ATTENDANCE','x','ACTIVE',0,2,5)`,[player("alpha"),player("delta")]);
  assert.deepEqual(await sent(move("delta",{method:"changeRatingsChallenge",requestId:"r4",action:{kind:"ACCEPT",challengeId:"c1"}})),["alpha"]);
  assert.deepEqual(await sent(notifyWorldAdvanced(db.pool,worldId,1,1,keys,transport)),["alpha","bravo","delta"]);
  assert.deepEqual(await sent(notifyWorldAdvanced(db.pool,worldId,1,1,keys,transport)),[],"once a week");
  await sql("UPDATE ppw_worlds SET week=2 WHERE world_id=$1");
  assert.deepEqual(await sent(move("alpha",{method:"ready",requestId:"next"})),["bravo","delta"]);

  status=410;
  await sent(move("alpha",{method:"raiseCrowdSign",requestId:"r5",targetShowId:"gone"}));
  await sent(move("alpha",{...propose,requestId:"r6",partnerPromotionId:"bravo"}));
  await sent(move("alpha",{...propose,requestId:"r7",partnerPromotionId:"delta"}));
  assert.deepEqual((await sql("SELECT endpoint FROM ppw_push_devices WHERE world_id=$1")).map(row=>row.endpoint),["https://web.push.apple.com/alpha"]);
  await removePushDevice(db.pool,scope("bravo"),"https://web.push.apple.com/alpha");
  assert.equal((await sql("SELECT 1 FROM ppw_push_devices WHERE world_id=$1")).length,1,"nobody removes another manager's phone");
  await removePushDevice(db.pool,scope("alpha"),"https://web.push.apple.com/alpha");
  assert.equal((await sql("SELECT 1 FROM ppw_push_devices WHERE world_id=$1")).length,0);
 }finally{await db.close();}
});
