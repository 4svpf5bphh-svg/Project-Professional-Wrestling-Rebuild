// Isolate handover gates. Placeholder hashes model state only. See bookings.mjs for genuine confirmations.
import {p,key,sql,one,rev,leave,session,loginRaw,login,cmd,join,enroll,guest,register,revoke,card,code,status,log,finish} from './base.mjs'
const a=await enroll(await login(0),0),g=await enroll(await guest(a,'third'),1)
const id=(await register(a,'third')).id
const state=()=>one("select a.status,a.generation,m.status as membership,c.active,(select count(*)::int from ppw_booking_drafts where world_id=$1) as cards from ppw_world_access a join ppw_memberships m using(world_id,player_id) join ppw_promotion_controls c using(world_id,player_id) where a.world_id=$1 and a.player_id=$2",g.id)
const test=async label=>{
 const before=await rev()
 const r=await revoke(a,id)
 const self=await cmd(g,leave,{confirm:true})
 log(label,r.code,self.code,await code(session(g)),await code(loginRaw({invited:true,accessCode:g.key},'third')),await code(card(g,1,'contracts')),await rev()-before,await state())
}
await sql("insert into ppw_booking_drafts(world_id,promotion_id,draft_id,year,week,status,lock_ready_fingerprint,lock_ready_by_player_id) values($1,$2,'sample',1,1,'DRAFT',repeat('a',64),$3)",p[1],g.id)
await test('current ready')
await sql("update ppw_booking_drafts set week=4 where world_id=$1")
await test('future ready')
await sql("update ppw_booking_drafts set status='SUBMITTED',lock_ready_fingerprint=null,lock_ready_by_player_id=null where world_id=$1")
await test('future submitted')
await sql("update ppw_booking_drafts set status='DRAFT' where world_id=$1")
for(const phase of ['LOCKED','RESOLVING']){
 await sql("update ppw_worlds set phase=$2 where world_id=$1",phase)
 await test(phase)
}
await sql("update ppw_worlds set phase='OPEN' where world_id=$1")
process.env.PPW_MPR9_ADMISSION_OPEN='0'
log('safe',await status(revoke(a,id)),await code(session(g)),await code(loginRaw({invited:true,accessCode:g.key},'third')),await state())
process.env.PPW_MPR9_ADMISSION_OPEN='1'
const restored=await guest(a,'fresh',id)
log('reissued',restored.id===g.id,await code(session(g)),await code(loginRaw({invited:true,accessCode:g.key},'third')),await code(session(restored)),(await session(restored)).data.overview.membership)
await finish()
