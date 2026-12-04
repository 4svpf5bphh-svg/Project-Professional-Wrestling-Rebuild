import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {disposableUrl,childEnv,plan} from '../scripts/ppw.mjs';
test('disposable database validation rejects remote and overridden destinations',()=>{
  assert.equal(disposableUrl('postgres://local:local@127.0.0.1:5432/ppw_test_one','postgres'),'postgres://local:local@127.0.0.1:5432/ppw_test_one');
  assert.equal(disposableUrl('postgres://local:local@[::1]:5432/ppw_m8_one','signed'),'postgres://local:local@[::1]:5432/ppw_m8_one');
  for(const raw of [undefined,'postgres://user:secret@remote.example/ppw_test','postgres://localhost/ppw_test','postgres://127.0.0.1/production','postgres://127.0.0.1/ppw_test?host=remote.example','postgres://127.0.0.1/ppw_test#override','https://127.0.0.1/ppw_test','postgres://127.0.0.1/ppw_m8']){
    assert.throws(()=>disposableUrl(raw,'postgres'),/disposable loopback/);
  }
});
test('children receive only explicitly authorised test credentials',()=>{
  const source={PATH:'/bin',PPW_NEON_TEST_URL:'postgres://127.0.0.1/ppw_test',PPW_M8_DATABASE_URL:'postgres://127.0.0.1/ppw_m8',PPW_M8_FULL_JOURNEY:'1',DATABASE_URL:'production',GROQ_API_KEY:'secret',OPENAI_API_KEY:'secret',VERCEL_TOKEN:'secret',PGHOST:'remote',NODE_OPTIONS:'--require evil',GITHUB_TOKEN:'secret'};
  const clean=childEnv(source);
  assert.equal(clean.PATH,'/bin');
  for(const key of Object.keys(source).filter(k=>k!=='PATH'))assert.equal(clean[key],undefined);
  assert.equal(childEnv(source,'postgres').PPW_NEON_TEST_URL,source.PPW_NEON_TEST_URL);
  const report={...source,PPW_BALANCE_FOUNDATIONS:'tiers'};
  assert.equal(childEnv(report,'postgres').PPW_BALANCE_FOUNDATIONS,'tiers');
  assert.equal(childEnv(report,'signed').PPW_BALANCE_FOUNDATIONS,undefined);
  const signed=childEnv(source,'signed');
  assert.equal(signed.PPW_M8_DATABASE_URL,source.PPW_M8_DATABASE_URL);
  assert.equal(signed.PPW_M8_FULL_JOURNEY,'1');
  assert.equal(signed.PPW_NEON_TEST_URL,undefined);
});
test('targeted commands are deterministic and production commands are unavailable',()=>{
  assert.deepEqual(plan(['verify','quick']),[['npm',['run','typecheck']],['npm',['run','web:build']],['node',['scripts/verify-legend-release-bundle.mjs']]]);
  assert.deepEqual(plan(['verify','postgres']),[['npm',['run','test:postgres'],'postgres']]);
  assert.deepEqual(plan(['verify','browser','tests/browser/iphone-host.spec.ts']),[['npm',['run','test:browser','--','tests/browser/iphone-host.spec.ts']]]);
  assert.equal(plan(['playtest','milestone8-multiplayer.spec.ts'])[0][2],'signed');
  assert.equal(plan(['benchmark','world','.','8','one'])[0][2],'signed');
  for(const args of [['deploy'],['verify','browser','--config'],['verify','unit','extra'],['playtest','--grep'],['benchmark','world','.','99','one'],['verify','postgres','--help']])assert.throws(()=>plan(args),/Invalid command/);
});
test('help and invalid commands return appropriate process status',()=>{
  const run=(...args)=>spawnSync(process.execPath,['scripts/ppw.mjs',...args],{encoding:'utf8'});
  assert.equal(run('help').status,0);
  assert.match(run('help').stdout,/development only/);
  assert.equal(run('deploy').status,1);
});
