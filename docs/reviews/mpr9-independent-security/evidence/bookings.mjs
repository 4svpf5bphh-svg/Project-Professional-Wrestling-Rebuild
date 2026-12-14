// Observe normal signed saves with current, future or unconfirmed programme-linked bookings.
import {p,assert,db,pool,worldId,sql,one,leave,login,fields,cmd,join,enroll,revoke,card,rpc,code,status,log,finish} from './base.mjs'
// A real signed match save and confirmation. No fabricated ready hash.
const a=await enroll(await login(0),0),b=await enroll(await login(1),1)
const variant=process.argv[2]??'current'
assert.ok(['current','future','linked'].includes(variant))
const showId='booking'
const week=variant==='future'?4:1
await sql('update ppw_worlds set show_economics_enabled=false where world_id=$1')
await sql(`insert into ppw_booking_drafts
 (world_id,promotion_id,draft_id,year,week,status,show_day,venue_id,market_id,event_importance)
 select world_id,$2,$3,1,$4,'DRAFT',3,venue_id,market_id,65
 from ppw_venues where world_id=$1 order by venue_id limit 1`,p[1],showId,week)
const participants=await sql(`select c.person_id as "personId", c.contract_id as "contractId"
 from ppw_contracts c join ppw_people s using(world_id,person_id)
 where c.world_id=$1 and promotion_id=$2 and c.status='SIGNED' and s.status='ACTIVE'
 and c.start_week_index=0 and c.expires_week_index>=4 and s.booking_division='MEN'
 order by c.person_id limit 2`,p[1])
assert.equal(participants.length,2)
if(variant==='linked'){
 const prog=await fields({sideA:[{kind:'PERSON',refId:participants[0].personId}],
  sideB:[{kind:'PERSON',refId:participants[1].personId}]})
 const start=f=>card(b,1,'startProgramme',f)
 log('programme creation, replay, changed title',await status(start(prog)),await status(start(prog)),
  await code(start({...prog,championshipId:'changed'})))
}
const payload={matchType:'SINGLES',family:'INDIVIDUAL',participants,
 sides:participants.map((x,i)=>({sideId:i?'B':'A',participants:[x]})),
 scriptedWinnerSide:'A',plannedFinish:'CLEAN_PIN',intent:'COMPETITIVE',plannedLengthMinutes:18}
const saved=await rpc(b,1,'save',{showId,matches:[{slotId:'main',payload}],segments:[],runningOrder:['main']})
assert.equal(saved.data.status,'APPLIED')
if(variant!=='linked')assert.equal(await status(rpc(b,1,'ready',{showId})),'APPLIED')
const snapshot=()=>one(`select lock_ready_fingerprint is not null as ready, md5(to_jsonb(d)::text) as hash,
 (select count(*)::int from ppw_programme_match_activities where world_id=$1) as links
 from ppw_booking_drafts d where world_id=$1 and draft_id=$2`,showId)
const before=await snapshot()
log(variant,before.ready,before.links,'rival read',await code(card(a,1,'load',{showId})))
log('revoke and leave',await code(revoke(a,'promotion:'+p[1])),await code(cmd(b,leave,{confirm:true})))
log('own read, save note',await code(card(b,1,'load',{showId})),
 await status(rpc(b,1,'saveCreativeOutline',{notes:[{year:1,week:2,note:'Fixture plan'}]})))
log('card preserved',before.hash===(await snapshot())?.hash)
if(variant==='linked' && before.links){
 const {revokeWorldAccess}=await import('../../../../src/db/invited-access.ts')
 try{await revokeWorldAccess(pool,{worldId,playerId:a.id,...await fields()},{promotionId:p[1]})}
 catch(e){log('constraint',e.code,e.constraint)}
}
await finish()
