import type {TransactionPool} from "./transaction.js";
import {withWorldTransaction} from "./transaction.js";

/** The daily deadline follows the UK clock, so it stays at 8pm all year. */
const london=(at:string)=>`((${at}) AT TIME ZONE 'Europe/London')`;

/** The next 8pm at least four hours away. A week the operator advances by hand
 * during the evening therefore never closes again minutes later. */
export const nextDailyLockSql=(at="clock_timestamp()")=>{
 const earliest=london(`${at}+interval '4 hours'`);
 return `((date_trunc('day',${earliest})+CASE WHEN ${earliest}::time>time '20:00'
  THEN interval '44 hours' ELSE interval '20 hours' END) AT TIME ZONE 'Europe/London')`;
};

/** An update that finishes before 8:30pm waits for it, so every player gets the new week together. */
export const dailyReopeningSql=(at="clock_timestamp()")=>`(CASE WHEN ${london(at)}::time>=time '20:00'
  AND ${london(at)}::time<time '20:30' THEN
  ((date_trunc('day',${london(at)})+interval '20 hours 30 minutes') AT TIME ZONE 'Europe/London') END)`;

/** The next deadline when a week or preparation finishes. While booking waits to
 * reopen the deadline sits in the past, which already closes every booking desk. */
export const dailyDeadlineSql=`CASE WHEN ${dailyReopeningSql()} IS NOT NULL THEN clock_timestamp()
  ELSE ${nextDailyLockSql()} END`;

/** Reopen booking once the published time has passed. Safe to call repeatedly. */
export async function openBookingIfDue(pool:TransactionPool,worldId:string):Promise<boolean>{
 return withWorldTransaction(pool,async tx=>(await tx.query(`
  UPDATE ppw_worlds SET next_lock_at=${nextDailyLockSql()},booking_opens_at=NULL,revision=revision+1
  WHERE world_id=$1 AND booking_opens_at<=clock_timestamp() AND phase IN ('OPEN','UPDATING')
  RETURNING world_id`,[worldId])).length===1);
}

/** Operator switch. Turning it off leaves booking open, as in testing. */
export async function setDailyLock(pool:TransactionPool,worldId:string,enabled:boolean):Promise<{enabled:boolean}>{
 return withWorldTransaction(pool,async tx=>{
  const saved=await tx.query(enabled?`
   UPDATE ppw_worlds SET daily_lock=true,next_lock_at=${nextDailyLockSql()},booking_opens_at=NULL,revision=revision+1
   WHERE world_id=$1 AND phase='OPEN' AND NOT daily_lock RETURNING world_id`:`
   UPDATE ppw_worlds SET daily_lock=false,booking_opens_at=NULL,revision=revision+1,
    next_lock_at=CASE WHEN phase IN ('OPEN','UPDATING') THEN clock_timestamp()+interval '5 years' ELSE next_lock_at END
   WHERE world_id=$1 AND daily_lock RETURNING world_id`,[worldId]);
  if(!saved.length)throw new Error(enabled?"The daily lock can only be turned on while booking is open.":"The daily lock is already off.");
  return {enabled};
 });
}
