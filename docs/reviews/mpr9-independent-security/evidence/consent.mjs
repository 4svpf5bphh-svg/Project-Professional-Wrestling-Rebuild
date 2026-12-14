// Two-manager cadence and conflict evidence. Preview writes roll back. Recovery never advances a week.
import {p,db,pool,worldId,sql,one,session,login,fields,enroll,rpc,code,status,log,finish} from './base.mjs'
import {prepareManualWeekContinuity,recoverSharedDarkWeek} from '../../../../src/db/shared-dark-week.ts'
import {withWorldTransaction} from '../../../../src/db/transaction.ts'
import {inspectWeekConflicts} from '../../../../src/db/week-conflicts.ts'
const a=await enroll(await login(0),0),b=await enroll(await login(1),1)
const actors=[a,b]
const vote=(i,target=0,approve=true,f={})=>rpc(actors[i],i,'setSharedDarkWeek',{targetPromotionId:p[target],approve,...f})
const rows=async()=>(await session(a)).data.overview.sharedWeekReadiness
const counts=async()=>{const [r]=await rows();return r.approvals}
const state=()=>one("select week,phase,(select count(*)::int from ppw_playtest_dark_weeks where world_id=$1) as dark from ppw_worlds where world_id=$1")
const prepare=async(week)=>{const c=await pool.connect();try{
 await c.query('begin',[]);await prepareManualWeekContinuity(c,worldId,1,week)
 return (await c.query('select count(*)::int n from ppw_playtest_dark_weeks where world_id=$1',[worldId]))[0].n
}catch(err){return err.message.slice(0,36)}finally{await c.query('rollback',[]);c.release()}}
await sql("update ppw_worlds set week=2 where world_id=$1")
await sql("insert into ppw_show_series(world_id,promotion_id,series_id,name,role,event_type,cadence_weeks,anchor_week,importance) values($1,$2,'flagship','Standard','FLAGSHIP','REGULAR',2,0,70)",p[0])
log('off weeks',(await rows()).map(r=>r.scheduledOff),await prepare(2),await code(vote(1)))
await sql("insert into ppw_booking_drafts(world_id,promotion_id,draft_id,year,week,status,booking_class,event_type) values($1,$2,'premium',1,2,'DRAFT','PREMIUM','MAJOR')",p[0])
log('unfinished premium',await prepare(2))
await sql("update ppw_booking_drafts set lock_ready_fingerprint=repeat('a',64),lock_ready_by_player_id=$2 where world_id=$1",a.id)
log('ready premium',(await rows()).map(r=>[r.scheduledOff,r.ready]),await prepare(2),await code(vote(1)),await state())
await sql("update ppw_worlds set phase='RESOLVING' where world_id=$1")
await sql("update ppw_booking_drafts set status='SUBMITTED' where world_id=$1")
const inspect=()=>withWorldTransaction(pool,t=>inspectWeekConflicts(t,worldId))
log('blockers for incomplete premium and rest week', (await inspect()).blockers.filter(x=>x.promotionIds.includes(p[0])||x.promotionIds.includes(p[1])).map(x=>x.code),await code(vote(1,1)),await code(vote(0)))
await sql("update ppw_booking_drafts set lock_ready_fingerprint=null,lock_ready_by_player_id=null where world_id=$1")
log('two unconfirmed blocked',await status(vote(0)),await status(vote(1)),await counts())
const recover=async()=>{try{return (await recoverSharedDarkWeek(pool,{worldId,year:1,week:2,...await fields()})).status}catch(err){return err.constructor.name}}
await sql("update ppw_booking_drafts set show_day=5 where world_id=$1")
log('changed dispute Home approvals vs execute',await counts(),await recover())
log('refreshed votes',await status(vote(0)),await status(vote(1)),await recover(),await state())
await finish()
