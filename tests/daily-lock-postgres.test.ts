import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import test from "node:test";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {createWorld} from "../src/db/world-operations.js";
import {dailyReopeningSql,nextDailyLockSql,openBookingIfDue,setDailyLock} from "../src/db/daily-lock.js";
import {advancePlaytestWeek,extendPlaytestBooking} from "../src/db/manual-playtest-week.js";
import {processWorldUpdate} from "../src/db/world-updating.js";
import {runScheduledWorld} from "../src/db/world-schedule.js";
import {readPlayerWorldOverview} from "../src/db/player-world-overview.js";
import {handlePpwHostApi} from "../src/web/ppw-host-api.js";
import {inviteDigest} from "../src/web/invite-session.js";
import {managerId,seedMilestone8World} from "./fixtures/milestone8-local-world.js";

const url=process.env.PPW_NEON_TEST_URL;
const skip=!url?"Disposable PostgreSQL required":false;

test("the lock is 8pm in the UK in winter, in summer and across both clock changes",{skip},async()=>{
 const db=postgresPool(url!,1);
 try{
  for(const [at,closes,opens] of [
   // Winter: GMT. An update that ends inside the half hour waits for 8:30pm.
   ["2027-01-10T20:03:00Z","2027-01-11T20:00:00Z","2027-01-10T20:30:00Z"],
   ["2027-01-10T20:31:00Z","2027-01-11T20:00:00Z",null],
   ["2027-01-10T19:59:00Z","2027-01-11T20:00:00Z",null],
   ["2027-01-10T15:59:00Z","2027-01-10T20:00:00Z",null],
   ["2027-01-10T16:30:00Z","2027-01-11T20:00:00Z",null],
   ["2027-01-11T02:00:00Z","2027-01-11T20:00:00Z",null],
   // Summer: BST is an hour ahead of UTC.
   ["2027-07-10T19:03:00Z","2027-07-11T19:00:00Z","2027-07-10T19:30:00Z"],
   ["2027-07-10T20:03:00Z","2027-07-11T19:00:00Z",null],
   // Clocks go forward on 28 March 2027 and back on 31 October 2027.
   ["2027-03-27T20:02:00Z","2027-03-28T19:00:00Z","2027-03-27T20:30:00Z"],
   ["2027-10-30T19:02:00Z","2027-10-31T20:00:00Z","2027-10-30T19:30:00Z"],
  ] as const){
   const [row]=await withWorldTransaction(db.pool,tx=>tx.query<{closes:Date;opens:Date|null}>(
    `SELECT ${nextDailyLockSql("$1::timestamptz")} AS closes,${dailyReopeningSql("$1::timestamptz")} AS opens`,[at]));
   assert.equal(new Date(row!.closes).toISOString(),new Date(closes).toISOString(),"Closes after "+at);
   assert.equal(row!.opens&&new Date(row!.opens).toISOString(),opens&&new Date(opens).toISOString(),"Reopens after "+at);
  }
 }finally{await db.close();}
});

test("the daily lock does nothing until it is on, then runs the week and reopens booking",{skip,timeout:120_000},async()=>{
 const db=postgresPool(url!,3),worldId="daily-lock-"+randomUUID();
 const q=<T extends Record<string,unknown>>(sql:string)=>withWorldTransaction(db.pool,tx=>tx.query<T>(sql,[worldId]));
 const clock=async()=>(await q<{year:number;week:number;phase:string;on:boolean;opens:boolean;open:boolean;uk:string;years:number}>(`
  SELECT year,week,phase,daily_lock AS on,booking_opens_at IS NOT NULL AS opens,next_lock_at>clock_timestamp() AS open,
   to_char(next_lock_at AT TIME ZONE 'Europe/London','HH24:MI') AS uk,extract(epoch FROM next_lock_at-clock_timestamp())/31557600 AS years
  FROM ppw_worlds WHERE world_id=$1`))[0]!;
 let calls=0;
 const advance=async(scope:{worldId:string;year:number;week:number})=>{
  calls++;
  const editorial=await processWorldUpdate(db.pool,scope,{});
  if(editorial)return editorial;
  const result=await advancePlaytestWeek(db.pool,scope.worldId,scope.year,scope.week,true);
  return result.status==="PUBLISHED"?{...result,status:"LIMIT_REACHED"}:result;
 };
 const visit=()=>runScheduledWorld(db.pool,worldId,advance);
 try{
  await seedMilestone8World(db.pool,worldId,{commercial:true,secondManager:true});
  await q("UPDATE ppw_worlds SET next_lock_at=clock_timestamp()-interval '1 hour' WHERE world_id=$1");
  assert.deepEqual(await visit(),{status:"OFF"});
  assert.equal((await clock()).week,1);

  assert.deepEqual(await setDailyLock(db.pool,worldId,true),{enabled:true});
  let now=await clock();
  assert.deepEqual([now.on,now.open,now.uk],[true,true,"20:00"]);
  assert.ok(now.years*365.25<1.2,"The next deadline is within the coming day");
  await assert.rejects(setDailyLock(db.pool,worldId,true),/only be turned on while booking is open/);
  assert.deepEqual(await visit(),{status:"WAITING"});
  assert.equal(calls,0,"Nothing runs before the deadline");
  const overview=await readPlayerWorldOverview(db.pool,worldId,managerId);
  assert.equal(overview?.world.dailyLock,true);
  assert.equal(overview?.world.bookingOpensEpoch,undefined);

  // Nobody booked anything. 8pm passes.
  await q("UPDATE ppw_worlds SET next_lock_at=clock_timestamp()-interval '1 second' WHERE world_id=$1");
  assert.deepEqual(await visit(),{status:"PUBLISHED",year:1,week:1});
  now=await clock();
  assert.deepEqual([now.year,now.week,now.phase],[1,2,"OPEN"]);
  assert.notEqual(now.open,now.opens,"Booking is open, or waiting for 8:30pm");
  if(now.open)assert.equal(now.uk,"20:00");

  // While booking waits for 8:30pm the next week must not be locked as well.
  await q("UPDATE ppw_worlds SET next_lock_at=clock_timestamp()-interval '1 minute',booking_opens_at=clock_timestamp()+interval '10 minutes' WHERE world_id=$1");
  assert.deepEqual(await visit(),{status:"WAITING"});
  assert.equal(await openBookingIfDue(db.pool,worldId),false);
  assert.ok((await readPlayerWorldOverview(db.pool,worldId,managerId))!.world.bookingOpensEpoch);
  await q("UPDATE ppw_worlds SET booking_opens_at=clock_timestamp() WHERE world_id=$1");
  assert.deepEqual(await visit(),{status:"OPENED"});
  assert.equal(await openBookingIfDue(db.pool,worldId),false,"Only one visit opens it");
  now=await clock();
  assert.deepEqual([now.week,now.open,now.opens,now.uk],[2,true,false,"20:00"]);

  // The operator can still advance early; the schedule then waits for the next evening.
  let result=await advance({worldId,year:1,week:2});
  while(result.status==="LIMIT_REACHED")result=await advance({worldId,year:1,week:2});
  assert.equal(result.status,"PUBLISHED");
  assert.deepEqual(await visit(),{status:"WAITING"});
  assert.equal((await clock()).week,3);

  assert.deepEqual(await setDailyLock(db.pool,worldId,false),{enabled:false});
  now=await clock();
  assert.deepEqual([now.on,now.open,now.opens],[false,true,false]);
  assert.ok(now.years>4.9);
  await setDailyLock(db.pool,worldId,true);
  await extendPlaytestBooking(db.pool,worldId,1,3);
  assert.equal((await clock()).on,false,"Holding booking open also stops the daily lock");
 }finally{await db.close();}
});

test("preparation waits another day for a founder who has not joined",{skip},async()=>{
 const db=postgresPool(url!,2),worldId="daily-prep-"+randomUUID();
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Preparing",seed:7,rulesetVersion:"test"});
   await tx.query("INSERT INTO ppw_promotions(world_id,promotion_id,name,tier) VALUES($1,'late','Late Founder','LOCAL')",[worldId]);
   await tx.query("INSERT INTO ppw_founding_promotions(world_id,promotion_id,grants) VALUES($1,'late','{}')",[worldId]);
   await tx.query(`UPDATE ppw_worlds SET preparation_week=1,daily_lock=true,
    next_lock_at=clock_timestamp()-interval '1 second' WHERE world_id=$1`,[worldId]);
  });
  const run=()=>runScheduledWorld(db.pool,worldId,async()=>assert.fail("Preparation never runs shows"));
  assert.deepEqual(await run(),{status:"PREPARATION_EXTENDED"});
  assert.deepEqual(await run(),{status:"WAITING"});
 }finally{await db.close();}
});

test("only the deployment's own secret can start a scheduled update",{skip},async()=>{
 const db=postgresPool(url!,1),worldId="daily-host-"+randomUUID(),names=["DATABASE_URL","PPW_WORLD_ID","PPW_SESSION_SECRET",
  "PPW_PLAYER_ACCESS_HASHES","CRON_SECRET","VERCEL_ENV","VERCEL_GIT_COMMIT_REF","PPW_MANUAL_ADVANCE_ENABLED","PPW_MAIN_WORLD_APPROVED","PPW_MAIN_WORLD_ID"];
 const before=names.map(name=>process.env[name]);
 const visit=(authorization?:string)=>handlePpwHostApi(new Request("https://ppw.example/api/playtest-week",{
  headers:{host:"ppw.example",...(authorization?{authorization}:{})}}));
 try{
  await withWorldTransaction(db.pool,tx=>createWorld(tx,{id:worldId,name:"Scheduled",seed:7,rulesetVersion:"test"}));
  Object.assign(process.env,{DATABASE_URL:url,PPW_WORLD_ID:worldId,PPW_SESSION_SECRET:"a"+randomUUID()+"b"+randomUUID(),
   PPW_PLAYER_ACCESS_HASHES:JSON.stringify({owner:inviteDigest("a-high-entropy-access-code-"+randomUUID())})});
  delete process.env.CRON_SECRET;
  assert.equal((await visit("Bearer undefined")).status,401,"An unset secret never matches");
  process.env.CRON_SECRET="scheduled-"+randomUUID();
  assert.equal((await visit()).status,401);
  assert.equal((await visit("Bearer wrong")).status,401);
  assert.equal((await visit("Bearer "+process.env.CRON_SECRET)).status,403,"Never on a preview or a local host");
  Object.assign(process.env,{VERCEL_ENV:"production",VERCEL_GIT_COMMIT_REF:"main",PPW_MANUAL_ADVANCE_ENABLED:"YES",
   PPW_MAIN_WORLD_APPROVED:"YES",PPW_MAIN_WORLD_ID:worldId});
  const answer=await visit("Bearer "+process.env.CRON_SECRET);
  assert.equal(answer.status,200);
  assert.deepEqual(await answer.json(),{status:"OFF"});
 }finally{
  names.forEach((name,i)=>{if(before[i]===undefined)delete process.env[name];else process.env[name]=before[i];});
  await db.close();
 }
});
