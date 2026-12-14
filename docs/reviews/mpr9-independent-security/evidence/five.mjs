// Three- and five-manager voting, membership changes and readiness. Placeholder hashes model state only.
import {p,assert,db,pool,worldId,sql,one,session,login,fields,join,claim,enroll,setCap,guest,revoke,card,rpc,code,status,log,finish} from './base.mjs'
import {prepareManualWeekContinuity,recoverSharedDarkWeek} from '../../../../src/db/shared-dark-week.ts'
import {withWorldTransaction} from '../../../../src/db/transaction.ts'
import {inspectWeekConflicts} from '../../../../src/db/week-conflicts.ts'
const a=await enroll(await login(0),0),b=await enroll(await login(1),1)
const actors=[a,b]
const more=async()=>{const i=actors.length;actors.push(await enroll(await guest(a,'guest'+i),i))}
const vote=(i,target=0,approve=true,f={})=>rpc(actors[i],i,'setSharedDarkWeek',{targetPromotionId:p[target],approve,...f})
const rows=async()=>(await session(a)).data.overview.sharedWeekReadiness
const counts=async()=>{const [r]=await rows();return r.approvals}
const state=()=>one("select week,phase,(select count(*)::int from ppw_playtest_dark_weeks where world_id=$1) as dark from ppw_worlds where world_id=$1")
const prepare=async(week)=>{const c=await pool.connect();try{
 await c.query('begin',[]);await prepareManualWeekContinuity(c,worldId,1,week)
 return (await c.query('select count(*)::int n from ppw_playtest_dark_weeks where world_id=$1',[worldId]))[0].n
}catch(err){return err.message.slice(0,36)}finally{await c.query('rollback',[]);c.release()}}
log('missing cover',await prepare(1))
await setCap(a,5)
await sql("insert into ppw_booking_drafts(world_id,promotion_id,draft_id,year,week) values($1,$2,'plan',1,1)",p[0])
await vote(0);await vote(1)
log('two votes',await counts())
await more()
log('after third claim',await counts())
await vote(0);await vote(1);await vote(2)
log('three votes',await counts())
await more();await more()
log('after fifth claim',await counts())
await sql("update ppw_promotion_controls set ai_head_booker=true where world_id=$1 and promotion_id<>$2 and active",p[0])
const f=await fields()
log('replay change duplicate',await status(vote(1,0,true,f)),await status(vote(1,0,true,f)),await code(vote(1,0,false,f)),await status(vote(1)),await counts())
for(const i of [2,3,4])await vote(i)
log('missing affected',await counts(),await prepare(1))
await vote(0);log('all',await counts(),await prepare(1),await state())
await vote(2,0,false);log('withdrawn',await counts(),await prepare(1))
await vote(2)
await sql("update ppw_booking_drafts set revision=revision+1 where world_id=$1")
log('edit',await counts(),await prepare(1))
await sql("update ppw_memberships set status='INACTIVE' where world_id=$1 and player_id=$2",actors[3].id)
log('inactive membership active access',await code(session(actors[3])),await code(card(actors[3],3,'contracts')),await code(vote(0)),(await rows()).map(x=>x.available))
await sql("update ppw_memberships set status='ACTIVE' where world_id=$1 and player_id=$2",actors[3].id)
await sql("update ppw_booking_drafts set lock_ready_fingerprint=repeat('b',64),lock_ready_by_player_id=$2 where world_id=$1",a.id)
log('ordinary ready',await code(vote(1)),await prepare(1),await state())
await sql("insert into ppw_booking_drafts(world_id,promotion_id,draft_id,year,week,lock_ready_fingerprint,lock_ready_by_player_id) select world_id,promotion_id,'plan-'||promotion_id,1,1,repeat('a',64),player_id from ppw_promotion_controls where world_id=$1 and promotion_id<>$2 and active",p[0])
log('all ready',(await rows()).filter(x=>x.ready).length,await prepare(1),await state())
await sql("update ppw_worlds set phase='RESOLVING' where world_id=$1")
await sql("update ppw_booking_drafts set lock_ready_fingerprint=null,lock_ready_by_player_id=null,status='SUBMITTED' where world_id=$1 and draft_id='plan'")
log('five submitted',await code(vote(1)))
await sql("update ppw_booking_drafts set status='DRAFT' where world_id=$1 and draft_id='plan'")
for(let i=0;i<5;i++)assert.equal(await status(vote(i)),'APPLIED')
log('genuine missing',await counts(),await state())
await sql("insert into ppw_week_resolution_seals(world_id,year,week,certified_promotions) values($1,1,1,1)")
log('sealed',await code(vote(0)),await code(join(await login(5))))
await sql("update ppw_worlds set phase='OPEN' where world_id=$1")
log('open but sealed',await code(join(await login(6))),await code(revoke(a,'promotion:'+p[1])))
await sql("update ppw_promotion_controls set active=false where world_id=$1")
log('no controller',await prepare(1))
await finish()
