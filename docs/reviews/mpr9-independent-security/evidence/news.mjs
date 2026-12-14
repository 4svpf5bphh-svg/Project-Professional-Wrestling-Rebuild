// Read-only statement counts and publication markers around takeover with a stub completed record.
import {p,worldId,sql,one,leave,call,session,login,cmd,enroll,setCap,guest,card,code,status,log,finish} from './base.mjs'
import pg from 'pg'
const a=await enroll(await login(0),0),b=await enroll(await login(1),1)
await sql("update ppw_worlds set week=2 where world_id=$1")
await sql("insert into ppw_world_news_weeks(world_id,year,week) values($1,1,1)")
await sql("insert into ppw_world_news_items(world_id,year,week,story_key,desk,certainty,promotion_id,promotion_name,title,summary,source_kind) values($1,1,1,'event:fixture','OFFICIAL','CONFIRMED',$2,'Fixture','Public marker','The crowd watched the show.','EVENT')",p[1])
await sql("insert into ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,booking_class,show_day,show_name,event_type) values($1,'past',$2,1,1,'SUBMITTED','REGULAR',2,'Fixture Past','REGULAR'),($1,'future',$2,1,4,'DRAFT','REGULAR',2,'Private marker','REGULAR')",p[1])
// Same synthetic receipt shape as tests/public-completed-show-postgres.test.ts.
await sql("update ppw_booking_drafts set booking_origin='PLAYER' where world_id=$1 and draft_id='past'")
const participants=await sql(`select person_id as "personId", contract_id as "contractId"
 from ppw_contracts where world_id=$1 and promotion_id=$2 order by person_id limit 2`,p[1])
const match={matchType:'SINGLES',family:'INDIVIDUAL',participants,
 sides:participants.map((participant,i)=>({sideId:i?'B':'A',participants:[participant]})),
 scriptedWinnerSide:'A',plannedFinish:'CLEAN_PIN',intent:'COMPETITIVE',plannedLengthMinutes:14}
const receipt={worldId,promotionId:p[1],showId:'past',year:1,week:1,resolutionId:'stub',crowdResponse:75,
 matches:[{matchId:'main',position:0,crowdResponse:90,actualFinish:'SUBMISSION',actualWinnerSide:'B'}],segments:[]}
await sql("insert into ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload) values($1,'past','main',0,'MATCH',$2::jsonb)",JSON.stringify(match))
await sql(`insert into ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
 values($1,$2,'past',1,1,'stub',75,$3::jsonb,repeat('a',64))`,p[1],JSON.stringify(receipt))
const publicRead=()=>code(card(a,0,'publicResults',{targetPromotionId:p[1],targetShowId:'past'}))
const image=()=>one("select md5(to_jsonb(c)::text) as hash from ppw_completed_shows c where world_id=$1 and show_id='past'")
const prior=await image()
// Count calls in this fixture process without retaining SQL or arguments.
const original=pg.Client.prototype.query;let calls=0
pg.Client.prototype.query=function(...args){calls++;return original.apply(this,args)}
const views=async(actor,i)=>{
 let totals=[]
 for(const m of ['session','revision','notebook','industryNews','contracts']){
 calls=0
 const reply=m==='session'?await session(actor):m==='revision'?await call(actor,'/api/session?view=revision'):await card(actor,i,m)
 totals.push([m,reply.code,calls])
 if(m==='industryNews')log('news public/private',JSON.stringify(reply.data).includes('Public marker'),JSON.stringify(reply.data).includes('Private marker'))
 }
 log('counts',totals)
}
process.env.PPW_MPR9_ENABLED='0';await views(a,0)
process.env.PPW_MPR9_ENABLED='1';await views(a,0)
await setCap(a,5)
for(let j=2;j<5;j++){const x=await enroll(await guest(a,'guest'+j),j);if(j!==3)await views(x,j)}
log('public before',await publicRead())
log('handover',await status(cmd(b,leave,{confirm:true})))
log('public during AI',await publicRead())
const successor=await enroll(await guest(a,'successor'),1)
await views(successor,1)
log('public after',await publicRead())
log('history retained',prior.hash===(await image()).hash,await sql("select draft_id from ppw_booking_drafts where world_id=$1"))
pg.Client.prototype.query=original
await finish()
