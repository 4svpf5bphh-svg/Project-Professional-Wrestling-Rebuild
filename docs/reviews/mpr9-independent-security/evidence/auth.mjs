// Compare sign-in, pause, role and logout decisions. Each login group represents a separate synthetic client.
import {p,uuid,owner,key,cfg,worldId,sql,one,manage,leave,call,session,loginRaw,accept,login,cmd,join,claim,enroll,issue,guest,register,revoke,card,code,status,log,finish} from './base.mjs'
const a=await enroll(await login(0),0),b=await enroll(await login(1),1)
log('roles',await code(call(a,manage)),await code(call(b,manage)),await code(call(a,'/api/admin')),await code(call(b,'/api/admin-preview')),await code(call(a,'/api/playtest-week')),await code(call(b,'/api/playtest-booking')))
log('CSRF origin world owner-leave',await code(join({...b,csrf:''})),await code(call(b,'/api/join',{}, {headers:{origin:'https://else.invalid'}})),await code(card(b,1,'planner',{worldId:uuid()})),await code(cmd(a,leave,{confirm:true})))
const {body,f}=await issue(a,'third')
const replay=await call(a,manage,f)
log('replay',replay.data.status,'new secret',!!replay.data.activation,'changed label',await code(call(a,manage,{...f,label:'different'})))
const responses=await Promise.all([loginRaw(body,'third'),loginRaw({...body,accessCode:key()},'third')])
const g=await accept(responses.find(r=>r.code===200))
log('one use',responses.map(x=>x.code).sort(),await code(loginRaw(body,'third')))
const old=await issue(a,'expired')
await sql("update ppw_world_access set activation_expires_at=now()-interval '1 second' where world_id=$1 and label='expired'")
log('expired',await code(loginRaw(old.body,'expired')),(await register(a,'expired')).status)
const waiting=await issue(a,'waiting')
process.env.PPW_MPR9_ADMISSION_OPEN='0'
const c=await login(2)
log('pause existing,redeem,invite,guest join,configured join',await code(session(g)),await code(loginRaw(waiting.body,'later')),await code(cmd(a,manage,{action:'INVITE',label:'paused'})),await code(join(g)),await status(join(c)))
log('pause revoke configured',await status(revoke(a,'promotion:'+p[1])),await code(session(b)),await code(loginRaw(cfg[1],'cfg-1')))
log('pause configured claim', (await claim(c,1)).data.result)
process.env.PPW_MPR9_ENABLED='0'
log('disabled manage,configured cookie,configured login,guest cookie,guest join,departed join',await code(call(a,manage)),await code(session(b)),await code(loginRaw(cfg[1],'cfg-1')),await code(session(g)),await status(join(g)),await code(join(b)))
process.env.PPW_MPR9_ENABLED='1';process.env.PPW_MPR9_ADMISSION_OPEN='1'
log('back on',await code(session(b)))
delete process.env.PPW_MPR9_OWNER_ID
log('no owner',await code(call(a,manage)),(await session(a)).data.canLeaveWorld)
process.env.PPW_MPR9_OWNER_ID=owner
const logout=await call(c,'/api/auth',undefined,{method:'DELETE'})
log('logout',logout.code,logout.headers.get('set-cookie').includes('Max-Age=0'),await code(session(c)))
const rate=[]
for(let n=0;n<9;n++)rate.push(await code(loginRaw(cfg[4],'rate-fixture')))
log('local login throttle',rate)
await finish()
