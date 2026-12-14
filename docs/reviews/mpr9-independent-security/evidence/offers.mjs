// Compare signed bids and isolate queued instructions, expiry and register capacity.
import {p,uuid,sql,one,rev,manage,leave,call,login,cmd,enroll,issue,guest,register,card,code,status,log,finish} from './base.mjs'
const a=await enroll(await login(0),0),b=await enroll(await guest(a,'other'),1)
const personId='sample'
await sql("insert into ppw_people(world_id,person_id,name,status,recognition,popularity,in_ring_quality,match_craft,presentation,stamina,fatigue,career_stage,morale,contract_priorities) values($1,$2,'Fixture Worker','ACTIVE',85,80,85,85,90,80,0,'PRIME',80,$3::jsonb)",personId,JSON.stringify({money:60,role:10,prestige:10,schedule:10,loyalty:5,exposure:5}))
const terms={family:'LIMITED_NON_EXCLUSIVE',roleExpectation:'MAIN_EVENT',creativeControl:'CONSULTATION',startWeekIndex:0,termWeeks:13,dateEntitlement:5,weeklyGuarantee:8000,appearanceFee:5000,signingBonus:4000}
const actors=[a,b],same=await rev()
const bids=actors.map((x,i)=>({personId,terms:{...terms,weeklyGuarantee:8000+i*100},requestId:uuid(),expectedRevision:same}))
const submit=i=>card(actors[i],i,'submitContractOffer',bids[i])
const r=await Promise.all([submit(0),submit(1)])
log('same revision',r.map(v=>v.data.status??v.code))
const j=r.findIndex(v=>v.data.status==='STALE')
if(j!==-1){bids[j].expectedRevision=await rev();log('retry',await status(submit(j)))}
log('replay changed terms',await status(card(a,0,'submitContractOffer',{...bids[0],terms:{...terms,weeklyGuarantee:9000}})))
for(let i=0;i<2;i++){
 const desk=await card(actors[i],i,'contracts')
 log('desk',i,desk.code,desk.data.summary?.pendingOffers,bids.map(bid=>JSON.stringify(desk.data).includes(bid.requestId)))
}
const remaining=()=>sql("select promotion_id,terms->>'weeklyGuarantee' pay from ppw_contract_offers where world_id=$1 order by promotion_id")
log('before',await remaining())
await sql("insert into ppw_delegated_contract_renewals(world_id,request_id,promotion_id,owner_player_id,contract_id,source_start_week_index,created_week_index,strategy,max_weekly_guarantee,max_appearance_fee) select world_id,'queued',promotion_id,$3,contract_id,start_week_index,0,'EXISTING_TERMS',10000,1000 from ppw_contracts where world_id=$1 and promotion_id=$2 and status='SIGNED' order by contract_id limit 1",p[1],b.id)
await sql("insert into ppw_contract_expiry_instructions(world_id,promotion_id,owner_player_id,contract_id,source_start_week_index) select world_id,promotion_id,$3,contract_id,start_week_index from ppw_contracts where world_id=$1 and promotion_id=$2 and status='SIGNED' order by contract_id offset 1 limit 1",p[1],b.id)
log('self leave',await status(cmd(b,leave,{confirm:true})),await remaining(),await one("select status,(select count(*) from ppw_contract_expiry_instructions where world_id=$1) instructions from ppw_delegated_contract_renewals where world_id=$1"))
await issue(a,'pending')
await sql("insert into ppw_world_access(world_id,player_id,label,status,activation_hash,activation_expires_at) select $1,gen_random_uuid()::text,'Expired '||i,'INVITED',md5(i::text)||md5(i::text),clock_timestamp()-interval '1 day' from generate_series(1,62) i")
const reg=await call(a,manage)
log('full register',reg.data.invitations.length,reg.data.managers,await code(cmd(a,manage,{action:'INVITE',label:'New'})),await status(cmd(a,manage,{action:'REISSUE',id:reg.data.invitations.find(e=>e.status==='EXPIRED').id})))
await finish()
