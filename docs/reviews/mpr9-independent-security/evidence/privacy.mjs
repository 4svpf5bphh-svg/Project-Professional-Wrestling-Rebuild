// Compare positive and negative read controls and trace markers across a change of controller.
import {p,assert,uuid,owner,key,cfg,worldId,sql,one,manage,call,session,loginRaw,login,fields,join,claim,enroll,setCap,guest,revoke,card,rpc,code,status,log,finish} from './base.mjs'
const a=await enroll(await login(0),0),b=await enroll(await login(1),1)
const person=(await one("select person_id from ppw_contracts where world_id=$1 and promotion_id=$2 and status='SIGNED' order by contract_id limit 1",p[1])).person_id
const notes=[{year:1,week:3,note:'Fixture outline marker'}]
const plan={weeklyWageLimit:112233,showTalentLimit:332211,cashReserve:443322}
assert.equal(await status(rpc(b,1,'setSpendingPlan',plan)),'APPLIED')
const original=await fields({notes})
log('save outline',await status(card(b,1,'saveCreativeOutline',original)))
await sql("insert into ppw_persona_change_requests(world_id,request_id,person_id,promotion_id,requested_gimmick_id,submitted_week_index,status,reason,assessed_resistance) values($1,'pitch-sample',$2,$3,'fixture_pitch',0,'DECLINED','ICONIC_PERSONA_PROTECTED',75)",person,p[1])
await sql("insert into ppw_backstage_requests(world_id,request_id,promotion_id,person_id,kind,created_week_index,status,decision,responded_week_index) values($1,'answered-sample',$2,$3,'CONTRACT',0,'ANSWERED','TALK',0)",p[1],person)
await sql("insert into ppw_backstage_requests(world_id,request_id,promotion_id,person_id,kind,created_week_index,status,decision,responded_week_index,due_week_index) values($1,'promise-sample',$2,$3,'MOMENTUM',0,'PROMISED','PROMISE_APPEARANCE',0,3)",p[1],person)
await sql("insert into ppw_staff_continuity_settings(world_id,promotion_id,owner_player_id,allow_unfinished_fallback) values($1,$2,$3,true)",p[1],b.id)
await sql("insert into ppw_programmes(world_id,promotion_id,programme_id,status,repetition,started_week_index) values($1,$2,'plan-sample','ACTIVE',0,0)",p[1])
const asset=uuid()
await sql("insert into ppw_ppv_poster_assets(world_id,promotion_id,player_id,show_id,request_id,fit,asset_id,state,cleanup_after,bytes,width,height) values($1,$2,$3,'future','poster','fit',$4,'ATTACHED',null,100,20,20)",p[1],b.id,asset)
await sql("insert into ppw_booking_drafts(world_id,promotion_id,draft_id,year,week,status,booking_class,event_type,custom_poster_id,show_name) values($1,$2,'future',1,4,'DRAFT','PREMIUM','MAJOR',$3,'Fixture card marker')",p[1],asset)
const marks=['Fixture outline marker','fixture_pitch','answered-sample','promise-sample','plan-sample','Fixture card marker','443322']
// Numbers in brackets identify matching markers in the array above, starting at zero.
const screen=async(actor,i,label)=>{
 let found=[]
 for(const method of ['planner','backstage','programmes','industryNews','contracts','staff','notebook','business','rightHandHistory','sharedSupershow','talentSharing']){
 const r=await card(actor,i,method,method==='backstage'&&i===1?{personId:person}:{})
 if(method==='rightHandHistory')assert.deepEqual(r.data,[])
 const matched=marks.map((m,j)=>JSON.stringify(r.data).includes(m)?j:'').join('')
 found.push(method+'='+r.code+(matched?'['+matched+']':''))
 }
 log(label,found.join(' '))
}
let gets=0;const storage={get:async()=>{gets++;return null},delete:async()=>{throw Error()}}
const poster='/api/card?poster=image&showId=future&promotionId='+p[1]+'&id='+asset
await call(b,poster,undefined,{storage});const before=gets
await call(a,poster,undefined,{storage});log('object read count owner then rival',before,gets)
await screen(b,1,'incumbent');await screen(a,1,'rival2')
log('identity,media,profile,commentary',await code(call(a,'/api/identity?route=promotion-identity',{action:'RENAME',promotionId:p[1],name:'Marker Promotion'})),await code(call(a,'/api/identity?route=media-scrum',{action:'READ',promotionId:p[1],showId:'future'})),await code(call(a,'/api/profile',{action:'SET_NAME',name:'Test Owner',playerId:b.id})),await code(call(a,'/api/results-commentary',{worldId,showId:'future',promotionId:p[1]})))
log('profile binding', (await session(a)).data.ownerName,(await session(b)).data.ownerName)
await setCap(a,5)
const g=await enroll(await guest(a,'guest'),2)
await screen(g,1,'rival3')
const h=await enroll(await guest(a,'four'),3),j=await enroll(await guest(a,'five'),4)
await screen(j,1,'rival5');await screen(j,4,'own5')
const assets=async()=>one("select cash,debt,(select count(*) from ppw_contracts where world_id=$1 and promotion_id=$2 and status='SIGNED') as signed,(select count(*) from ppw_championships where world_id=$1 and promotion_id=$2) as titles from ppw_promotions where world_id=$1 and promotion_id=$2",p[1])
const snapshot=await assets()
const r=await revoke(a,'promotion:'+p[1]);log('revoke',r.code,r.data.status,await code(session(b)))
log('after',await one("select (select count(*) from ppw_booking_drafts where world_id=$1 and promotion_id=$2) drafts,(select state from ppw_ppv_poster_assets where world_id=$1 and promotion_id=$2) poster,(select handover_private from ppw_programmes where world_id=$1 and promotion_id=$2 limit 1) hidden,(select count(*) from ppw_staff_continuity_settings where world_id=$1 and promotion_id=$2) staff",p[1]))
const successor=await guest(a,'successor');await join(successor)
const listing=(await session(successor)).data.availablePromotions.find(x=>x.id===p[1])
log('public listing keys',Object.keys(listing??{}))
log('successor claim',(await claim(successor,1)).data.result,'stable assets',JSON.stringify(snapshot)===JSON.stringify(await assets()),snapshot)
await screen(successor,1,'successor')
log('poster after',await code(call(successor,poster,undefined,{storage})),gets)
const record=(await call(a,manage)).data.invitations.find(r=>r.status==='REVOKED')
const renewed=await guest(a,'again',record.id)
log('reissue same identity',renewed.id===b.id,'prior cookie/key',await code(session(b)),await code(loginRaw(cfg[1],'cfg-1')),'join',await status(join(renewed)),'claim',(await claim(renewed,1)).data.result)
const saved=await card(renewed,1,'saveCreativeOutline',original)
log('old receipt after reissue',saved.code,saved.data.status,JSON.stringify(saved.data).includes(marks[0]),'new read',await code(card(renewed,1,'planner')))
await finish()
