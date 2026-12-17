#!/usr/bin/env node
import {spawnSync} from 'node:child_process';
import {existsSync, mkdtempSync, openSync, closeSync, readFileSync, statSync, readSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=dirname(dirname(fileURLToPath(import.meta.url)));
const help='PPW development only\nstatus | setup [browser] | verify quick|unit|browser [test paths]|postgres|year|three-years | playtest [milestone{8,9,10,11,12,14,15,16,17}-*.spec.ts] | benchmark world <app-root> <2|8|13> <replicate> | benchmark browser <app-root> <replicate> | compare <baseline> | checkpoint | review <baseline> | release-check <baseline>';
export function disposableUrl(raw,kind){
  const message='Use an explicitly configured disposable loopback '+kind+' database (no URL overrides).';
  let url;
  try{url=new URL(raw);}catch{throw new Error(message);}
  const name=kind==='signed'?/^\/ppw_m8(?:_[a-z0-9_]+)?$/:/^\/ppw_test(?:_[a-z0-9_]+)?$/;
  if(!['postgres:','postgresql:'].includes(url.protocol)||!['127.0.0.1','[::1]'].includes(url.hostname)||!name.test(url.pathname)||url.search||url.hash)
    throw new Error(message);
  return url.href;
}
export function childEnv(source,kind){
  // Allowlist ordinary execution settings; never forward inherited provider,
  // deployment, production DB, GitHub or cloud credentials to test processes.
  const env={};
  for(const key of ['PATH','HOME','USER','LOGNAME','SHELL','TMPDIR','TMP','TEMP','LANG','LC_ALL','TZ','CI','SystemRoot','SYSTEMROOT','ComSpec','PATHEXT','APPDATA','LOCALAPPDATA','PLAYWRIGHT_BROWSERS_PATH','XDG_CACHE_HOME','XDG_RUNTIME_DIR','DISPLAY','WAYLAND_DISPLAY','HTTP_PROXY','HTTPS_PROXY','NO_PROXY','http_proxy','https_proxy','no_proxy'])
    if(source[key]!==undefined)env[key]=source[key];
  // Prevent npm from loading a developer's credential-bearing user config.
  env.NPM_CONFIG_USERCONFIG=process.platform==='win32'?'NUL':'/dev/null';
  if(kind==='postgres'){
    env.PPW_NEON_TEST_URL=disposableUrl(source.PPW_NEON_TEST_URL,kind);
    for(const key of ['PPW_BALANCE_SEED','PPW_BALANCE_WEEKS','PPW_BALANCE_COMPANIES','PPW_BALANCE_GENESIS','PPW_BALANCE_FOUNDING','PPW_BALANCE_OVERNESS','PPW_BALANCE_FOUNDATIONS','PPW_BALANCE_MPR7','PPW_BALANCE_MPR8_SHOCK','PPW_BALANCE_MPR8_POLICY','PPW_BALANCE_SQL_PROFILE','PPW_MPR9_GENESIS'])
      if(source[key]!==undefined)env[key]=source[key];
  }
  if(kind==='signed'){
    env.PPW_M8_DATABASE_URL=disposableUrl(source.PPW_M8_DATABASE_URL,kind);
    for(const key of ['PPW_M8_CHROMIUM','PPW_M8_BROWSER','PPW_M8_WIDTH','PPW_M8_REDUCED_MOTION','PPW_M8_RECORD','PPW_M8_FULL_JOURNEY','PPW_M8_TITLE_WINNER','PPW_M8_COMMERCIAL','PPW_M8_NO_WINNER_FINISHES','PPW_M8_COLD_START','PPW_M8_STATIC_ROOT','PPW_M8_REPORT_DIR','PPW_M8_APP_ROOT','PPW_M8_BASELINE','PPW_M8_EVIDENCE','PPW_M8_KEYBOARD','PPW_M8_EXISTING_WORLD','PPW_M8_BROWSER_WORLD','PPW_M11_VARIANT','PPW_M11_FIXTURE','PPW_M11_BENCHMARK_PROJECTS','PPW_M12_REVERSE_OFFERS','PPW_M15_REVERSE','PPW_M15_ORDINARY','PPW_M16_TACTICS','PPW_M17_MEASURE_WRITES','PPW_M17_BENCHMARK_COMPANIES','PPW_M17_IDLE_SECONDS','PPW_M17_BROWSER_REPETITIONS','PPW_PC0_GENESIS','PPW_MPR9_GENESIS','PPW_MPR11_GENESIS'])
      if(source[key]!==undefined)env[key]=source[key];
  }
  return env;
}
export function plan(args){
  const [command='help',mode,...rest]=args;
  if(command==='verify'){
    if(mode==='quick'&&!rest.length)return [['npm',['run','typecheck']],['npm',['run','web:build']],['node',['scripts/verify-legend-release-bundle.mjs']]];
    if(mode==='unit'&&!rest.length)return [['npm',['test']]];
    if(mode==='browser'&&rest.every(x=>/^tests\/browser\/[a-zA-Z0-9_.-]+\.spec\.ts$/.test(x)))return [['npm',['run','test:browser','--',...rest]]];
    if(['postgres','year','three-years'].includes(mode)&&!rest.length)return [['npm',['run',mode==='postgres'?'test:postgres':mode==='year'?'test:world-year':'test:world-three-years'],'postgres']];
  }
  if(command==='playtest'){
    const names=[mode,...rest].filter(x=>x!==undefined);
    if(names.every(x=>/^(?:milestone(?:8|9|10|11|12|14|15|16|17)-[a-z0-9-]+|promoters-cut2-backstage|promoters-cut3-industry)\.spec\.ts$/.test(x)))
      return [['npm',['exec','--','playwright','test','--config','playwright.milestone8.config.ts',...names],'signed']];
  }
  if(command==='benchmark'){
    if(mode==='world'&&rest.length===3&&['2','8','13'].includes(rest[1])&&/^[a-z0-9]{1,12}$/.test(rest[2]))
      return [['npm',['exec','--','tsx','scripts/measure-milestone8.ts',...rest],'signed']];
    if(mode==='browser'&&rest.length===2&&/^[a-z0-9]{1,16}$/.test(rest[1]))
      return [['npm',['exec','--','tsx','scripts/measure-milestone8-browser.ts',...rest],'signed']];
  }
  throw new Error('Invalid command or arguments. '+help);
}
function git(args){
  const result=spawnSync('git',args,{cwd:root,encoding:'utf8',maxBuffer:2*1024*1024});
  if(result.status!==0)throw new Error('git '+args[0]+' failed; inspect the checkout.');
  return result.stdout.trim();
}
function run(program,args,kind){
  const env=childEnv(process.env,kind);
  const dir=mkdtempSync(join(tmpdir(),'ppw-dev-'));
  const log=join(dir,'output.log');
  const fd=openSync(log,'wx',0o600);
  const started=Date.now();
  let result;
  try{result=spawnSync(program,args,{cwd:root,env,stdio:['ignore',fd,fd],shell:false});}
  finally{closeSync(fd);}
  // Read only the last 64 KiB of large logs, and emit at most 20 short lines.
  const bytes=statSync(log).size, count=Math.min(bytes,65536);
  const buffer=Buffer.alloc(count), reader=openSync(log,'r');
  try{readSync(reader,buffer,0,count,bytes-count);}finally{closeSync(reader);}
  const lines=buffer.toString('utf8').replace(/\x1b\[[0-?]*[ -/]*[@-~]/g,'').split(/\r?\n/);
  const redact=s=>s.replace(/(?:postgres(?:ql)?|https?):\/\/[^\s"'<>]+/gi,'[URL omitted]').replace(/(?:sk-|gsk_|Bearer\s+)[A-Za-z0-9_-]+/gi,'[credential omitted]').slice(0,400);
  const summary=lines.filter(l=>/^\s*(?:[#ℹ] (?:tests|pass|fail|skipped|duration_ms)|\d+ (?:passed|failed|skipped)|not ok|error TS\d+|\d+\) tests\/browser\/|Error:|TimeoutError:|Signed journey control failed:|Expected:|Received:|FAIL\b|✓ built)/i.test(l));
  // Playwright's bounded summary previously discarded source locations.
  // Preserve only repository test-file paths + line/column, not call-log
  // payloads, SQL values, session contents or screenshots.
  const locations=result.status===0?[]:lines.flatMap(line=>
    [...line.matchAll(/(?:^|[\\/\s(])(tests[\\/]browser[\\/][a-zA-Z0-9_.-]+\.spec\.ts:\d+:\d+)/g)].map(match=>"Failure location: "+match[1]));
  const display=[...(result.status===0?summary:summary.length?summary:lines.filter(Boolean)).slice(-20),...new Set(locations)].slice(-26);
  console.log(program+' '+args.slice(0,3).join(' ')+' | exit '+(result.status??'signal/error')+' | '+Math.round((Date.now()-started)/1000)+'s | '+bytes+' log bytes');
  for(const line of display)console.log(redact(line));
  console.log('Private local log: '+log);
  if(result.error)console.error('Could not start command: '+result.error.code);
  return result.status??1;
}
function status(){
  console.log('HEAD '+git(['rev-parse','HEAD']));
  console.log('Branch '+(git(['branch','--show-current'])||'(detached)'));
  console.log(git(['status','--short','--branch']).split('\n').slice(0,35).join('\n'));
  console.log('Node '+process.version+' | dependencies '+(existsSync(join(root,'node_modules'))?'present':'missing'));
  console.log('Handover: docs/development/CURRENT.md; verify current remote PR and CI separately.');
}
function comparison(ref){
  if(!ref||ref.startsWith('-')||! /^[a-zA-Z0-9_./-]+$/.test(ref))throw new Error('Supply an explicit local baseline SHA or ref.');
  const sha=git(['rev-parse','--verify',ref+'^{commit}']);
  console.log('Baseline '+sha+' | HEAD '+git(['rev-parse','HEAD']));
  console.log(git(['diff','--stat',sha,'HEAD']).split('\n').slice(-25).join('\n'));
  const names=git(['diff','--name-only',sha,'HEAD']).split('\n').filter(Boolean);
  console.log('Changed paths: '+names.length+' | migrations: '+names.filter(n=>n.startsWith('db/migrations/')).length);
  console.log('Uncommitted changes:\n'+(git(['status','--short'])||'(none)'));
}
function main(args){
  const [command='help',mode,...rest]=args;
  if(command==='help'&&!mode){console.log(help);return 0;}
  if(command==='status'&&!mode){status();return 0;}
  if(command==='setup'&&!rest.length&&(!mode||mode==='browser')){
    if(Number(process.versions.node.split('.')[0])<24)throw new Error('Use Node 24 or later (CI uses 24).');
    if(!existsSync(join(root,'node_modules','typescript','package.json'))){
      const code=run('npm',['install','--no-audit','--no-fund']);if(code)return code;
    }
    if(mode==='browser')return run('npm',['exec','--','playwright','install','chromium']);
    console.log('Dependencies ready. For services use existing onboarding helpers. For browser installation: setup browser. See docs/development/WORKFLOW.md.');
    return 0;
  }
  if(command==='checkpoint'&&!mode){
    status();console.log('Review the diff; explicitly stage selected files, commit, and push the authorised development branch. No automatic writes.');return 0;
  }
  if(['compare','review','release-check'].includes(command)&&mode&&!rest.length){
    comparison(mode);
    if(command==='review')console.log('Inspect full affected diff, exact-head CI, signed gameplay evidence, cost budgets and actual screenshots. Local summary is not acceptance.');
    if(command==='release-check'){
      const config=JSON.parse(readFileSync(join(root,'vercel.json'),'utf8'));
      if(Object.hasOwn(config,'crons')||config.git?.deploymentEnabled?.['**']!==false||config.git?.deploymentEnabled?.main!==true)throw new Error('Manual World Lock or deployment safeguards differ from required configuration.');
      if(git(['status','--porcelain']))throw new Error('Release preflight requires a clean checkout.');
      console.log('Local configuration passed. Still require exact-head CI, independent acceptance, backup/rollback, idle World, migration checks and explicit owner authority. No release performed.');
    }
    return 0;
  }
  for(const [program,argv,kind] of plan(args)){const code=run(program,argv,kind);if(code)return code;}
  return 0;
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
  try{process.exitCode=main(process.argv.slice(2));}catch(error){console.error(error.message);process.exitCode=1;}
}
