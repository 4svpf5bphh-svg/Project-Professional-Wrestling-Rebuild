// Shared in-process host. Only newly generated accounts and a fresh synthetic World in a fixed disposable database.
import assert from 'node:assert/strict'
import {randomBytes,randomUUID as uuid} from 'node:crypto'
import {seedInvitedWorld} from '../../../../tests/fixtures/mpr9-world.ts'
import {postgresPool,withSqlClient} from '../../../../src/db/postgres.ts'
import {handlePpwHostApi} from '../../../../src/web/ppw-host-api.ts'
import {inviteDigest} from '../../../../src/web/invite-session.ts'
const url=process.env.PPW_NEON_TEST_URL
if(url!=='postgres://postgres@127.0.0.1:55649/ppw_test_review')throw Error('Disposable review database required')
for(const k of Object.keys(process.env)){
 if(k.startsWith('PPW_')||k.startsWith('VERCEL_')||k.endsWith('_API_KEY'))delete process.env[k]
}
const db=postgresPool(url,8),pool=db.pool
const worldId='review-'+uuid(),key=()=>randomBytes(32).toString('hex')
const cfg=Array.from({length:7},()=>({playerId:uuid(),accessCode:key()}))
const owner=cfg[0].playerId
Object.assign(process.env,{DATABASE_URL:url,PPW_WORLD_ID:worldId,PPW_SESSION_SECRET:key(),
 PPW_PLAYER_ACCESS_HASHES:JSON.stringify(Object.fromEntries(cfg.map(c=>[c.playerId,inviteDigest(c.accessCode)]))),
 PPW_MPR9_OWNER_ID:owner,PPW_MPR9_ENABLED:'1'})
const log=console.log,tokens=[process.env.PPW_SESSION_SECRET,...cfg.map(c=>c.accessCode)]
tokens.push(...cfg.map(c=>inviteDigest(c.accessCode)))
let warnings=0,unsafeLogs=0
console.warn=console.error=(...a)=>{warnings++;unsafeLogs+=Number(tokens.some(k=>JSON.stringify(a).includes(k)))}
globalThis.fetch=()=>{throw Error('no outbound fetch')}
const p=(await seedInvitedWorld(pool,worldId)).map(c=>c.id)
const sql=(s,...args)=>withSqlClient(pool,t=>t.query(s,[worldId,...args]))
const one=async(s,...a)=>(await sql(s,...a))[0]
const rev=async()=>Number((await one('select revision from ppw_worlds where world_id=$1')).revision)
const manage='/api/join?membership=manage',leave='/api/join?membership=leave'
const call=async(a,path,body,opts={})=>{
 let method=opts.method??(body?'POST':'GET')
 let headers={host:'review.invalid',origin:'https://review.invalid','content-type':'application/json',
  ...(a?{cookie:a.cookie,'x-ppw-csrf':a.csrf}:{}),...opts.headers}
 const resp=await handlePpwHostApi(new Request('https://review.invalid'+path,{method,headers,body:body?JSON.stringify(body):undefined}),opts.storage)
 const data=await resp.json()
 return {code:resp.status,data,headers:resp.headers}
}
const session=a=>call(a,'/api/session')
async function loginRaw(body,ip='local'){
 return call(null,'/api/auth',body,{headers:{'x-real-ip':ip}})
}
const accept=async(resp)=>{
 assert.equal(resp.code,200);const set=resp.headers.get('set-cookie')
 assert.ok(['Secure','HttpOnly','SameSite=Lax','Max-Age=604800'].every(k=>set.includes(k)))
 let a={cookie:set.split(';')[0],csrf:''};tokens.push(a.cookie.split('=')[1])
 const info=await session(a);assert.equal(info.code,200);assert.equal(info.headers.get('cache-control'),'no-store')
 a.csrf=info.data.csrfToken;tokens.push(a.csrf);a.id=info.data.playerId;return a
}
const login=async i=>accept(await loginRaw(cfg[i],'cfg-'+i))
const fields=async(f={})=>({requestId:uuid(),expectedRevision:await rev(),...f})
const cmd=async(a,path,f={})=>call(a,path,await fields(f))
const join=a=>cmd(a,'/api/join')
const claim=(a,i,extra={})=>cmd(a,'/api/claim',{promotionId:p[i],...extra})
const enroll=async(a,i)=>{
 assert.equal((await join(a)).data.result?.joined,true)
 assert.equal((await claim(a,i)).data.result?.claimed,true)
 return a
}
const setCap=(a,capacity)=>cmd(a,manage,{action:'CAPACITY',capacity})
const issue=async(a,label,id=null)=>{
 const f=await fields(id?{action:'REISSUE',id}:{action:'INVITE',label})
 const issued=await call(a,manage,f)
 assert.equal(issued.data.status,'APPLIED')
 const activationCode=issued.data.activation,accessCode=key()
 assert.ok(/^[0-9a-f]{64}$/.test(activationCode));tokens.push(activationCode,accessCode,inviteDigest(activationCode),inviteDigest(accessCode))
 return {body:{activationCode,accessCode},f}
}
const guest=async(a,label,id=null)=>{
 const {body}=await issue(a,label,id)
 const actor=await accept(await loginRaw(body,label))
 return {...actor,key:body.accessCode}
}
const register=async(a,label)=>(await call(a,manage)).data.invitations.find(e=>e.label===label)
const revoke=(a,id)=>cmd(a,manage,{action:'REVOKE',id})
const card=(a,i,method,f={})=>call(a,'/api/card',{method,promotionId:p[i],worldId,...f})
const rpc=async(a,i,method,f={})=>card(a,i,method,await fields(f))
const code=async x=>(await x).code
const status=async x=>{const r=await x;return r.data.status??r.code}
const finish=async()=>{
 const saved=JSON.stringify(await sql('select * from ppw_command_receipts where world_id=$1'))
 const publicData=JSON.stringify(await sql('select * from ppw_world_news_items where world_id=$1'))
 log('leak screen', {receipts:tokens.some(t=>saved.includes(t)),logs:unsafeLogs,news:tokens.some(t=>publicData.includes(t)),diagnostics:warnings})
 await db.close()
}
export {p,assert,uuid,owner,key,cfg,db,pool,worldId,tokens,sql,one,rev,manage,leave,call,session,loginRaw,accept,login,fields,cmd,join,claim,enroll,setCap,issue,guest,register,revoke,card,rpc,code,status,log,finish}
