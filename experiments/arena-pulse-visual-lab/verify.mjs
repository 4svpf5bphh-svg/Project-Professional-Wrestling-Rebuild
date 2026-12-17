import { strict as assert } from 'node:assert';
import { createServer } from 'node:http';
import { mkdir, readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import { chromium, webkit } from 'playwright';

const root=fileURLToPath(new URL('.',import.meta.url));
const dist=resolve(root,'dist');
execFileSync(process.execPath,[resolve(root,'build.mjs'),dist],{stdio:'inherit'});
const captures=resolve(dist,'evidence');
if(process.env.LAB_CAPTURE) await mkdir(captures,{recursive:true});
const mime={'.js':'text/javascript','.jpg':'image/jpeg','.html':'text/html; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp'};
const server=createServer(async (request,response)=>{
  try {
    const pathname=new URL(request.url,'http://localhost').pathname;
    const path=resolve(dist,'.'+(pathname==='/'?'/index.html':pathname));
    if(!path.startsWith(dist+sep)) throw Error('Outside build');
    const bytes=await readFile(path);
    response.setHeader('Content-Type',mime[extname(path)]??'application/octet-stream');
    response.setHeader('Cache-Control','public, max-age=3600');
    response.end(bytes);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const origin='http://127.0.0.1:'+server.address().port;
const routes=['home','studio','watch','arena','portraits','honours','media','interface','sound'];
const timeout=6000;
const readyArt=page=>page.evaluate(async()=>{
  await document.fonts.ready;
  await Promise.allSettled([...document.images].filter(i=>i.loading!=='lazy'||i.complete).map(i=>i.decode()));
});
async function capture(page,name) {
  if(!process.env.LAB_CAPTURE) return;
  await readyArt(page);
  await page.screenshot({path:resolve(captures,name+'.jpg'),type:'jpeg',quality:83,fullPage:true,animations:'disabled'});
}
async function visible(locator) {await locator.waitFor({state:'visible',timeout});}
async function findText(locator,pattern) {await visible(locator);assert.match(await locator.textContent(),pattern);}
function action(page,id) {return page.locator('[data-action="'+id+'"]');}
function choose(page,id,index) {return page.locator('[data-select="'+id+'"]').selectOption(String(index));}
async function hash(page,id) {
  await page.evaluate(value=>{location.hash=value;},id);
  await page.waitForFunction(value=>value==='home'?Boolean(document.querySelector('.home-hero')):document.querySelector('.stage')?.dataset.scene===value,id);
}
async function run(engine,label) {
  const options=label==='chromium'?{executablePath:process.env.LAB_CHROMIUM,args:['--enable-unsafe-swiftshader']}:{};
  const browser=await engine.launch(options);
  try {
    const errors=[];
    const unexpected=[];
    const instrument=page=>{
      page.on('pageerror',error=>errors.push(String(error)));
      page.on('request',request=>{if(!request.url().startsWith(origin+'/')&&!request.url().startsWith('data:')) unexpected.push(request.url());});
    };
    const desktop=await browser.newContext({viewport:{width:1440,height:1000}});
    const page=await desktop.newPage();
    instrument(page);
    await page.addInitScript(()=>{
      const Context=window.AudioContext||window.webkitAudioContext;
      window.cuesStarted=0;
      if(Context) {
        for(const name of ['createOscillator','createBufferSource']) {
          const original=Context.prototype[name];
          Context.prototype[name]=function(...args) {
            const node=original.apply(this,args);
            const originalStart=node.start;
            node.start=function(...parameters){window.cuesStarted++;return originalStart.apply(this,parameters);};
            return node;
          };
        }
      }
    });
    await page.goto(origin);
    assert.equal(await page.locator('.module').count(),8);
    await readyArt(page);
    const transferred=()=>page.evaluate(()=>{
      const entries=[...performance.getEntriesByType('navigation'),...performance.getEntriesByType('resource')].filter(e=>e.name.startsWith(location.origin));
      return {entries:entries.length,bodyBytes:entries.reduce((n,e)=>n+e.encodedBodySize,0),transferBytes:entries.reduce((n,e)=>n+e.transferSize,0)};
    });
    const cold=await transferred();
    await capture(page,'00-home-desktop');
    await page.goto('about:blank');
    await page.goto(origin);
    await readyArt(page);
    const warm=await transferred();

    await action(page,'compare').click();
    await page.getByRole('link',{name:'Enter Broadcast Studio'}).click();
    await findText(page.locator('.stage h2'),/Singles showcase/i);
    for(let i=1;i<6;i++) await choose(page,'card',i);
    await choose(page,'card',4);
    await choose(page,'broadcast',1);
    await findText(page.locator('.stage'),/PAY-PER-VIEW/);
    await action(page,'lower').click();
    assert.equal(await page.locator('.namebar small').count(),2);
    await capture(page,'01-broadcast-ppv');
    await choose(page,'card',1);
    await choose(page,'broadcast',2);
    assert.equal(await page.locator('.match-person').count(),4);
    await choose(page,'card',2);
    assert.equal(await page.locator('.match-person').count(),3);
    await choose(page,'card',3);
    assert.equal(await page.locator('.match-person').count(),4);
    for(let i=0;i<2;i++) {
      await action(page,'replay').click();
      assert.equal(await page.locator('.stage').evaluate(el=>el.classList.contains('is-playing')),true);
    }
    if(label==='chromium'&&await action(page,'fullscreen').count()) {
      await action(page,'fullscreen').click();
      await page.waitForFunction(()=>Boolean(document.fullscreenElement));
      await page.evaluate(()=>document.exitFullscreen());
    }

    await hash(page,'watch');
    await choose(page,'rate',3);
    await action(page,'watch-play').click();
    await page.waitForFunction(()=>document.querySelector('.watch-call'));
    await action(page,'watch-play').click();
    const frozen=await page.locator('.watch-call').innerText();
    await new Promise(done=>setTimeout(done,1800));
    assert.equal(await page.locator('.watch-call').innerText(),frozen);
    await action(page,'segment-4').click();
    await action(page,'watch-play').click();
    await page.waitForFunction(()=>document.querySelector('.watch-call')?.textContent.includes('INTERFERENCE'));
    await findText(page.locator('.watch-call'),/Brock Lesnar/);
    await page.waitForFunction(()=>document.querySelector('.result-strip'));
    await findText(page.locator('.result-strip'),/Bobby Roode[\s\S]*Schoolboy roll-up[\s\S]*78/);
    await action(page,'segment-6').click();
    await page.waitForFunction(()=>document.querySelector('.result-strip'));
    await action(page,'watch-play').click();
    await findText(page.locator('.result-strip'),/AJ Styles[\s\S]*Submission[\s\S]*Atlas World Championship[\s\S]*94/);
    await capture(page,'02-watch-main-event');
    await action(page,'watch-results').click();
    assert.equal(await page.locator('.show-ledger li').count(),4);
    await findText(page.locator('.show-ledger'),/88[\s\S]*7,420[\s\S]*Interference · Brock Lesnar/);
    await capture(page,'02b-watch-results');
    await action(page,'watch-replay').click();
    await findText(page.locator('.watch-title'),/Saturday Night Collision/i);
    await page.evaluate(()=>{
      Object.defineProperty(document,'hidden',{configurable:true,value:true});
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await new Promise(done=>setTimeout(done,1500));
    assert.equal(await page.locator('.watch-call').count(),0);
    await page.evaluate(()=>{
      delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForFunction(()=>document.querySelector('.watch-call'));

    await hash(page,'arena');
    await findText(page.locator('.camera-label'),/The Meridian/);
    const gl=await page.locator('.arena-webgl').isVisible();
    if(label==='chromium') assert.equal(gl,true);
    await action(page,'arena-play').click();
    await page.waitForFunction(()=>document.querySelector('[data-mode="3d"]')?.textContent.includes('fps window'));
    const advanced=await page.locator('[data-mode="3d"]').innerText();
    await choose(page,'renderer',1);
    await action(page,'arena-play').click();
    await page.waitForFunction(()=>document.querySelector('[data-mode="2d"]')?.textContent.includes('fps window'));
    const lightweight=await page.locator('[data-mode="2d"]').innerText();
    const twoDPlate=await page.locator('.arena-metrics').innerText();
    await capture(page,'03b-arena-layered');
    await choose(page,'renderer',0);
    await choose(page,'venue',2);
    await findText(page.locator('.camera-label'),/Crown Stadium/);
    await capture(page,'03-arena-stadium');
    await choose(page,'venue',0);
    await choose(page,'production',0);
    await choose(page,'camera',2);
    const attendance=page.locator('[data-range="fill"]');
    await attendance.fill('25');
    await findText(page.locator('.arena-attendance'),/113 \/ 450 seated/);
    await action(page,'pyro').click();
    await action(page,'arena-stop').click();
    let recovery='unavailable';
    if(gl) {
      const lost=await page.locator('.arena-webgl').evaluate(canvas=>{
        const extension=canvas.getContext('webgl').getExtension('WEBGL_lose_context');
        if(!extension) return false;
        canvas.addEventListener('webglcontextlost',()=>setTimeout(()=>extension.restoreContext(),700),{once:true});
        extension.loseContext();
        return true;
      });
      if(lost) {
        await page.waitForFunction(()=>document.querySelector('.arena-metrics').textContent.includes('context lost'));
        await page.waitForFunction(()=>document.querySelector('.arena-metrics').textContent.startsWith('WebGL 3D'));
        recovery='verified';
      }
    }

    await hash(page,'portraits');
    await choose(page,'person',2);
    await choose(page,'portrait-effect',1);
    await choose(page,'alignment',1);
    await page.locator('.stage').hover({position:{x:240,y:100}});
    assert.notEqual(await page.locator('.stage').evaluate(el=>el.style.getPropertyValue('--px')),'');
    await findText(page.locator('.portrait-copy'),/Bret Hart/);
    await capture(page,'04-portrait-depth');
    await hash(page,'honours');
    for(let i=0;i<6;i++) await choose(page,'honour',i);
    await findText(page.locator('.honour-copy'),/Hall of Fame induction/);
    await choose(page,'honour',0);
    await choose(page,'metal',1);
    await action(page,'celebrate').click();
    await capture(page,'05-championship');
    await hash(page,'media');
    for(let i=0;i<8;i++) await choose(page,'story',i);
    await findText(page.locator('.audience-number'),/1.04M/);
    await choose(page,'story',6);
    assert.equal(await page.locator('.rating-bars span').count(),2);
    await capture(page,'06-rating-wars');
    await hash(page,'interface');
    await action(page,'notify').click();
    await findText(page.locator('.notification'),/5 minutes/);
    await action(page,'tab-1').click();
    await visible(page.getByRole('link',{name:'Watch the show'}));
    await action(page,'tab-2').click();
    await action(page,'adviser').click();
    await action(page,'advice').click();
    await findText(page.locator('.advice-line'),/plant next week/);
    await capture(page,'07-interface-advice');
    await action(page,'tab-3').click();
    await page.locator('summary').first().click();
    await visible(page.getByText(/Chicago base/));
    await hash(page,'sound');
    await action(page,'cue-bell').click();
    assert.equal(await page.evaluate(()=>window.cuesStarted),0);
    await action(page,'enable-audio').click();
    await visible(page.getByRole('button',{name:'Mute sound'}));
    for(const sample of ['bell','count','cheer','boo','shock','pyro','sting','celebration','tap']) await action(page,'cue-'+sample).click();
    assert.ok(await page.evaluate(()=>window.cuesStarted)>=9);
    await choose(page,'event',2);
    await page.locator('[data-range="attendance"]').fill('100');
    await findText(page.locator('.response output'),/87%/);
    await capture(page,'08-sound');
    await action(page,'enable-audio').click();
    const cues=await page.evaluate(()=>window.cuesStarted);
    await action(page,'cue-bell').click();
    assert.equal(await page.evaluate(()=>window.cuesStarted),cues);

    await page.getByRole('button',{name:'Settings'}).click();
    await page.getByLabel('Reduce motion').check();
    await page.getByLabel('Visual quality').selectOption('low');
    await page.getByRole('button',{name:'Close settings'}).click();
    await hash(page,'studio');
    await action(page,'replay').click();
    assert.equal(await page.locator('.stage').evaluate(el=>el.getAnimations({subtree:true}).length),0);
    assert.equal(await page.locator('.stage').getAttribute('data-quality'),'low');
    await page.getByRole('button',{name:'Settings'}).click();
    await page.getByLabel('Visual quality').selectOption('high');
    await page.getByRole('button',{name:'Close settings'}).click();
    assert.equal(await page.locator('.stage').getAttribute('data-quality'),'high');

    const fallback=await desktop.newPage();
    instrument(fallback);
    await fallback.addInitScript(()=>{
      const native=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(kind,...options) {
        return kind.startsWith('webgl')?null:native.call(this,kind,...options);
      };
    });
    await fallback.goto(origin+'/#arena');
    await fallback.waitForFunction(()=>document.querySelector('.arena-metrics').textContent.includes('WebGL fallback'));
    await action(fallback,'compare').click();
    await findText(fallback.locator('.arena-metrics'),/Layered 2D · WebGL unavailable/);
    await fallback.close();

    const blocked=await desktop.newPage();
    instrument(blocked);
    await blocked.route('**/*brock-lesnar-portrait.webp',route=>route.abort());
    await blocked.goto(origin+'/#studio');
    await action(blocked,'compare').click();
    await blocked.locator('.missing-image').waitFor({state:'attached'});
    await findText(blocked.locator('.match-person').last(),/Brock Lesnar/);
    assert.equal(await blocked.locator('.match-person .portrait-image').last().getAttribute('data-initials'),'BL');

    await blocked.close();
    const offline=await browser.newContext({offline:true});
    const portable=await offline.newPage();
    const requests=[];
    portable.on('request',request=>requests.push(request.url()));
    const offlinePath=resolve(dist,'arena-pulse-v2.html');
    const offlineHtml=await readFile(offlinePath,'utf8');
    // Some managed browser installations disallow local file navigation.
    // Execute the same document with every external connection disabled.
    await portable.setContent(offlineHtml,{waitUntil:'load'});
    await hash(portable,'studio');
    await readyArt(portable);
    assert.ok(await portable.locator('.cast img').first().evaluate(img=>img.naturalWidth)>0);
    assert.deepEqual(requests.filter(url=>!url.startsWith('data:')),[]);
    await hash(portable,'arena');
    await portable.waitForFunction(()=>document.querySelector('.arena-metrics').textContent.startsWith('Three.js'));
    await offline.close();

    for(const width of [320,390,430]) {
      const mobile=await browser.newContext({viewport:{width,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
      const phone=await mobile.newPage();
      instrument(phone);
      await phone.goto(origin);
      assert.equal(await phone.locator('html').getAttribute('data-motion'),'reduced');
      for(const route of routes) {
        await hash(phone,route);
        if(width===390&&route!=='home') {
          if(route==='arena')await choose(phone,'renderer',1);
          if(route==='media')await choose(phone,'story',5);
          await readyArt(phone);
          if(process.env.LAB_CAPTURE) await phone.locator('.stage').screenshot({path:resolve(captures,'phone-'+route+'.jpg'),quality:90});
          await action(phone,'compare').tap();
          await action(phone,'compare').tap();
          assert.equal(await phone.locator('.stage').getAttribute('data-edition'),'2');
        }
        assert.equal(await phone.evaluate(()=>document.documentElement.scrollWidth),width,'overflow '+route+' '+width);
      }
      await hash(phone,'home');
      if(width===390) await capture(phone,'00b-home-mobile');
      await phone.locator('.module-watch').tap();
      await visible(action(phone,'watch-play'));
      await action(phone,'watch-results').tap();
      await findText(phone.locator('.show-ledger'),/7,420/);
      if(width===390) await capture(phone,'02c-results-mobile');
      await mobile.close();
    }
    await page.getByRole('button',{name:'Settings'}).click();
    await page.getByLabel('Reduce motion').uncheck();
    await page.getByLabel('Visual quality').selectOption('medium');
    await page.getByRole('button',{name:'Close settings'}).click();
    await action(page,'compare').click();
    await page.bringToFront();
    const samples=await verifyDirection(page,label);
    assert.deepEqual(errors,[]);
    assert.deepEqual(unexpected,[]);
    const homeFile=await readFile(resolve(dist,'index.html'));
    console.log(JSON.stringify({label,samples,browserVersion:browser.version(),cold,warm,advanced,lightweight,twoDPlate,recovery,
      staticHtml:homeFile.byteLength,gzipHtml:gzipSync(homeFile).byteLength,portableHtml:(await stat(offlinePath)).size},null,2));
  } finally {await browser.close();}
}
try {
  await run(chromium,'chromium');
  if(process.env.LAB_WEBKIT) await run(webkit,'webkit');
} finally {server.close();}

async function verifyDirection(page,label) {
  const samples=[];
  await page.bringToFront();
  const frameProbe=await page.evaluate(()=>new Promise(done=>{
    let start;
    let count=0;
    function frame(now){
      start??=now;
      count++;
      if(now-start>=500)done(count);
      else requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }));
  assert.ok(frameProbe>6,'Browser animation callbacks throttled during benchmark');
  const stage=page.locator('.stage');
  async function pair(name){
    assert.equal(await stage.getAttribute('data-edition'),'2');
    if(!process.env.LAB_CAPTURE)return;
    await readyArt(page);
    await stage.screenshot({path:resolve(captures,name+'-v2.jpg'),animations:'disabled',quality:89});
    await action(page,'compare').click();
    assert.equal(await stage.getAttribute('data-edition'),'1');
    await readyArt(page);
    await stage.screenshot({path:resolve(captures,name+'-v1.jpg'),animations:'disabled',quality:89});
    await action(page,'compare').click();
  }
  await choose(page,'card',0);
  await choose(page,'broadcast',0);
  await pair('broadcast');
  await choose(page,'card',4);
  await choose(page,'broadcast',1);
  await pair('ppv');
  await choose(page,'card',3);
  await choose(page,'broadcast',2);
  assert.equal(await page.locator('.cast .cutout').count(),4);
  await hash(page,'watch');
  await action(page,'watch-replay').click();
  await visible(page.locator('.open-1'));
  await action(page,'watch-play').click();
  await pair('opening');
  await action(page,'segment-4').click();
  await action(page,'watch-play').click();
  await visible(page.locator('.run-in'));
  await findText(page.locator('.watch-call'),/Brock Lesnar/);
  await visible(page.locator('.decision'));
  await findText(page.locator('.result-strip'),/Bobby Roode[\s\S]*Schoolboy roll-up/);
  await action(page,'segment-6').click();
  await visible(page.locator('.coronation'));
  await findText(page.locator('.result-strip'),/AJ Styles[\s\S]*Submission[\s\S]*94/);
  await action(page,'watch-results').click();
  await findText(page.locator('.show-ledger'),/7,420/);
  await hash(page,'arena');
  await choose(page,'venue',1);
  await choose(page,'camera',0);
  await choose(page,'production',1);
  await page.locator('[data-range=fill]').fill('85');
  async function liveReady(){
    await page.waitForFunction(()=>document.querySelector('.arena-metrics').textContent.startsWith('Three.js'));
  }
  await liveReady();
  await pair('arena');
  await liveReady();
  for(const quality of ['medium','high']){
    await page.locator('#settings').click();
    await page.locator('#quality').selectOption(quality);
    await page.getByRole('button',{name:'Close settings'}).click();
    for(const mode of ['3d','2d']){
      await choose(page,'renderer',mode==='3d'?0:1);
      if(mode==='3d')await liveReady();
      await readyArt(page);
      await action(page,'arena-play').click();
      await page.waitForFunction(()=>!document.querySelector('.arena-view').hasAttribute('aria-busy'));
      const measured=await page.locator('[data-mode="'+mode+'"]').textContent();
      assert.match(measured,/fps window/);
      samples.push({quality,measured,display:await page.locator('.arena-metrics').textContent()});
    }
  }
  await choose(page,'renderer',0);
  await liveReady();
  if(label==='chromium'){
    await page.locator('.arena-webgl').evaluate(canvas=>{
      const gl=canvas.getContext('webgl2');
      const ext=gl.getExtension('WEBGL_lose_context');
      canvas.addEventListener('webglcontextlost',()=>setTimeout(()=>ext.restoreContext(),600),{once:true});
      ext.loseContext();
    });
    await page.waitForFunction(()=>document.querySelector('.arena-metrics').textContent.includes('context lost'));
    await liveReady();
  }
  await hash(page,'portraits');
  await choose(page,'person',0);
  await pair('entrance');
  await hash(page,'honours');
  await pair('champion');
  await hash(page,'media');
  await choose(page,'story',5);
  await pair('press');
  await hash(page,'interface');
  await action(page,'tab-2').click();
  await pair('office');
  return samples;
}
