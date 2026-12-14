// Run on the dedicated 0244 database before other fixtures, then again after each application of 0245.
import {postgresPool,withSqlClient} from '../../../../src/db/postgres.ts';
import {seedInvitedWorld} from '../../../../tests/fixtures/mpr9-world.ts';
import {createHash} from 'node:crypto'
const url=process.env.PPW_NEON_TEST_URL
if(url!=='postgres://postgres@127.0.0.1:55649/ppw_test_review')throw Error('Disposable review database required')
for(const k of Object.keys(process.env)){
 if(k.startsWith('PPW_')||k.startsWith('VERCEL_')||k.endsWith('_API_KEY'))delete process.env[k]
}
const db=postgresPool(url),id='review-migration'
try{
 if(process.argv[2]==='seed')await seedInvitedWorld(db.pool,id)
 await withSqlClient(db.pool,async tx=>{
 const tables=await tx.query("select table_name from information_schema.tables where table_schema='public' and table_type='BASE TABLE' and table_name like 'ppw_%' and table_name not in ('ppw_world_access','ppw_world_admission_policy') order by table_name",[])
 let rows=0,filled=0;const sha=createHash('sha256')
 for(const {table_name:table} of tables){
 if(!/^ppw_[a-z0-9_]+$/.test(table))throw Error('Unexpected schema')
 const excl={ppw_shared_dark_week_consents:['evidence','recovery_evidence'],ppw_programmes:['handover_private'],ppw_command_receipts:['request_fingerprint']}[table]??[]
 const out=await tx.query('select (to_jsonb(t)-$1::text[])::text as item from '+table+' t order by 1',[excl])
 sha.update(JSON.stringify([table,out]));rows+=out.length;filled+=Number(out.length>0)
 }
 console.log(tables.length,filled,rows,sha.digest('hex'))
 })
}finally{await db.close()}
