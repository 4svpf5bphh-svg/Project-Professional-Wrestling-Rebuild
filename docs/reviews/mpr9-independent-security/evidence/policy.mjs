// Compare never-enabled and previously enabled policy states with the same test identity.
import {p,cfg,sql,one,manage,call,session,loginRaw,login,join,claim,enroll,guest,revoke,card,code,status,log,finish} from './base.mjs'
delete process.env.PPW_MPR9_ENABLED
const a=await enroll(await login(0),0),b=await enroll(await login(1),1),c=await login(2)
await join(c)
log('cold default',await code(call(a,manage)),(await session(a)).data.canManageInvitations,(await claim(c,2)).data.result,await code(card(b,1,'planner')))
process.env.PPW_MPR9_ENABLED='1'
log('unclaimed listed', (await call(a,manage)).data.invitations.length)
const {person_id:person,contract_id:contract}=await one("select person_id,contract_id from ppw_contracts where world_id=$1 and promotion_id=$2 and status='SIGNED' order by contract_id limit 1",p[1])
await sql("insert into ppw_kp_wallets(player_id,balance,lifetime_earned) select player_id,54321,54321 from ppw_memberships where world_id=$1 and player_id=$2",b.id)
await sql("insert into ppw_programmes(world_id,promotion_id,programme_id,status,repetition,started_week_index) values($1,$2,'private-plan','ACTIVE',0,0)",p[1])
await sql("insert into ppw_programme_creative_agreements(world_id,promotion_id,programme_id,person_id,contract_id,decided_week_index,expires_week_index,match_type,permitted_outcome,own_people,opponent_people,approved,score) values($1,$2,'private-plan',$3,$4,0,3,'SINGLES','WIN_ONLY',array[$3],array['person-421'],true,75)",p[1],person,contract)
await sql("insert into ppw_backstage_free_agent_replies(world_id,promotion_id,mail_id,person_id,player_id,decision,responded_week_index) values($1,$2,'backstage-world:'||md5('fixture'),$3,$4,'PASS',0)",p[1],person,b.id)
const kp=async actor=>{const r=await card(actor,1,'kpWorkspace');return [r.code,JSON.stringify(r.data).includes('54321')]}
log('KP own and rival',await kp(b),await kp(a))
log('revoke',await status(revoke(a,'promotion:'+p[1])))
log('retention',await one("select (select count(*) from ppw_programme_creative_agreements where world_id=$1) creative,(select count(*) from ppw_backstage_free_agent_replies where world_id=$1) reply"))
const record=(await call(a,manage)).data.invitations.find(x=>x.status==='REVOKED')
const renewed=await guest(a,'again',record.id)
await enroll(renewed,1)
log('same person KP',await kp(renewed),'prior still denied',await code(session(b)),await code(loginRaw(cfg[1],'cfg-1')))
process.env.PPW_MPR9_ENABLED='0'
log('flag off configured after restored membership',await code(session(b)),await code(loginRaw(cfg[1],'cfg-1')),await code(card(b,1,'contracts')))
process.env.PPW_MPR9_ENABLED='1'
log('restored guard',await code(session(b)),await code(card(renewed,1,'contracts')))
await finish()
