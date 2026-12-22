import {nextDailyLockSql,openBookingIfDue} from "./daily-lock.js";
import {advancePreparation} from "./founding-preparation.js";
import {withSqlClient} from "./postgres.js";
import {withWorldTransaction,type TransactionPool} from "./transaction.js";

export type ScheduledRunStatus="OFF"|"OPENED"|"WAITING"|"PREPARATION_COMPLETE"|"PREPARATION_EXTENDED"|"PUBLISHED"|"BLOCKED"|"CONTINUES";
export interface ScheduledRun{status:ScheduledRunStatus;year?:number;week?:number;blockers?:string[]}
type Advance=(scope:{worldId:string;year:number;week:number})=>Promise<{status:string;steps:readonly unknown[];blockers:string[]}>;

/** One scheduled visit. It does nothing unless the operator has turned the daily
 * lock on and 8pm has passed. An unfinished update resumes on the next visit. */
export async function runScheduledWorld(pool:TransactionPool,worldId:string,advance:Advance,budgetMs=180_000):Promise<ScheduledRun>{
 const until=Date.now()+budgetMs;
 if(await openBookingIfDue(pool,worldId))return {status:"OPENED"};
 const [world]=await withSqlClient(pool,tx=>tx.query<{year:number;week:number;phase:string;preparation_week:number|null;
  revision:string;daily_lock:boolean;due:boolean;claimed:boolean}>(`
  SELECT year,week,phase,preparation_week,revision,daily_lock,
   next_lock_at<=clock_timestamp() AND booking_opens_at IS NULL AS due,
   NOT EXISTS(SELECT FROM ppw_founding_promotions f WHERE f.world_id=w.world_id AND f.tenure_id IS NULL) AS claimed
  FROM ppw_worlds w WHERE world_id=$1`,[worldId]));
 if(!world?.daily_lock)return {status:"OFF"};
 if(world.phase==="OPEN"&&!world.due)return {status:"WAITING"};
 if(world.preparation_week){
  // A founder who has not joined yet must still be able to, so preparation gets another day.
  if(!world.claimed){
   await withWorldTransaction(pool,tx=>tx.query(`UPDATE ppw_worlds SET next_lock_at=${nextDailyLockSql()},revision=revision+1
    WHERE world_id=$1 AND preparation_week IS NOT NULL AND daily_lock AND next_lock_at<=clock_timestamp()`,[worldId]));
   return {status:"PREPARATION_EXTENDED"};
  }
  const opened=await advancePreparation(pool,worldId,world.preparation_week,Number(world.revision),true);
  return {status:opened.status==="STALE"?"CONTINUES":"PREPARATION_COMPLETE"};
 }
 // While reports are prepared the World clock already shows the new week.
 const index=(world.year-1)*52+world.week-1-(world.phase==="UPDATING"?1:0);
 const year=Math.floor(index/52)+1,week=index%52+1;
 while(Date.now()<until){
  const result=await advance({worldId,year,week});
  if(result.status==="PUBLISHED")return {status:"PUBLISHED",year,week};
  if(result.status!=="LIMIT_REACHED"||!result.steps.length)return {status:"BLOCKED",year,week,blockers:result.blockers};
 }
 return {status:"CONTINUES",year,week};
}
