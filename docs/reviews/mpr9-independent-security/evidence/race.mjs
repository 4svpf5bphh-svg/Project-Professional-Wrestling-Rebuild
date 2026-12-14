// Observe contenders sharing a revision. SQL wait barriers require an otherwise idle disposable database.
import {p,assert,uuid,db,pool,worldId,sql,one,rev,call,session,login,fields,cmd,join,claim,enroll,setCap,guest,register,revoke,code,status,log,finish} from './base.mjs'
import {lockWorldWeek} from '../../../../src/db/world-lock.ts'
import {setTimeout as wait} from 'node:timers/promises'
const a=await enroll(await login(0),0),b=await login(1),c=await guest(a,'race'),d=await guest(a,'waiting')
for(const u of [b,c,d])assert.equal(await status(join(u)),'APPLIED')
const count=async()=>one("select count(*)::int seats,count(distinct player_id)::int players,count(distinct promotion_id)::int companies from ppw_promotion_controls where world_id=$1 and active")
const run=async(label,pairs)=>{
 const expect=await rev()
 const f=pairs.map(([u,i])=>({requestId:uuid(),expectedRevision:expect,promotionId:p[i]}))
 const race=await Promise.all(pairs.map(([u,i],j)=>call(u,'/api/claim',f[j])))
 const winner=race.findIndex(r=>r.data.result?.claimed)
 const loser=1-winner
 assert.notEqual(winner,-1)
 const again=await call(pairs[winner][0],'/api/claim',f[winner])
 const changed=await call(pairs[winner][0],'/api/claim',{...f[winner],promotionId:p[0]})
 const retry=await claim(...pairs[loser])
 log(label,race.map(r=>r.data.status).sort(),again.data.status,changed.code,retry.data.result,await count())
 return winner
}
const i=await run('seat',[[b,1],[c,2]])
const rest=[c,b][i]
log('expand',await status(setCap(a,5)))
const j=await run('company',[[rest,3],[d,3]])
const last=[d,rest][j]
await run('account',[[last,4],[last,[2,1][i]]])
log('capacity shrink',await code(setCap(a,2)),'unjoined reason',(await cmd(await login(5),'/api/claim',{promotionId:'promotion-0'})).data.result?.reason)
const e=await guest(a,'waiting2');await join(e)
log('ineligible for member',await code(cmd(e,'/api/claim',{promotionId:'promotion-0'})))
const vacant=(await one("select promotion_id from ppw_promotions p where world_id=$1 and takeover_eligibility='STANDARD' and not exists(select from ppw_promotion_controls c where c.world_id=$1 and p.promotion_id=c.promotion_id and c.active)")).promotion_id
await sql("insert into ppw_booking_drafts(world_id,promotion_id,draft_id,year,week,status) values($1,$2,'unsafe',1,4,'SUBMITTED')",vacant)
log('pending', (await cmd(e,'/api/claim',{promotionId:vacant})).data.result)
await sql("delete from ppw_booking_drafts where world_id=$1 and draft_id='unsafe'")
const id=(await register(a,'waiting2')).id
const conn=await pool.connect()
const tx=(s,...params)=>conn.query(s,params)
async function block(query){
 await tx('begin')
 const [{pid}]=await tx('select pg_backend_pid() pid')
 await tx(query,worldId)
 return async(n=1)=>{
 for(let attempt=0;attempt<250;attempt++){
 const [{waiters}]=await (async()=>{const obs=await pool.connect();try{return await obs.query("select count(*)::int waiters from pg_stat_activity where datname=current_database() and wait_event_type='Lock' and pid<>$1",[pid])}finally{obs.release()}})()
 if(waiters>=n)return
 await wait(15)
 }
 throw Error('barrier not reached')
 }
}
// Queue at the World lock in a known order. A profile write uses a separate row barrier.
const worldLock='select 1 from ppw_worlds where world_id=$1 for update'
let barrier=await block(worldLock)
let first=revoke(a,id);await barrier()
let second=cmd(e,'/api/claim',{promotionId:vacant});await barrier(2)
await tx('commit')
log('revoke vs claim',await status(first),await status(second),await code(session(e)),await count())
const profile=name=>call(c,'/api/profile',{action:'SET_NAME',name})
assert.equal(await code(profile('Prior Name')),200)
barrier=await block("select 1 from ppw_player_profiles where player_id in (select player_id from ppw_world_access where world_id=$1 and label='race') for update")
const write=profile('Later Name')
await barrier()
const cid=(await register(a,'race')).id
log('profile suspended while revoke',await status(revoke(a,cid)),await code(session(c)))
await tx('commit')
log('pending profile completion',await code(write),await one("select display_name,status from ppw_world_access join ppw_player_profiles using(player_id) where world_id=$1 and label='race'"))
const late=await login(6)
await sql("update ppw_worlds set next_lock_at=clock_timestamp()+interval '1 second' where world_id=$1")
barrier=await block(worldLock)
const queued=join(late);await barrier();await tx('select pg_sleep(1.05)');await tx('commit')
log('queued past deadline',await code(queued),await one("select count(*)::int members from ppw_memberships where world_id=$1 and player_id=$2",late.id))
await sql("update ppw_worlds set next_lock_at=clock_timestamp()+interval '1 day' where world_id=$1")
barrier=await block(worldLock)
const lock=lockWorldWeek(pool,{worldId,...await fields(),manualPreview:true})
await barrier()
const removal=revoke(a,'promotion:'+p[3]);await barrier(2)
await tx('commit');conn.release()
log('phase-only lock vs revoke',(await lock).status,await code(removal),await one('select phase,year,week from ppw_worlds where world_id=$1'),await count())
await finish()
