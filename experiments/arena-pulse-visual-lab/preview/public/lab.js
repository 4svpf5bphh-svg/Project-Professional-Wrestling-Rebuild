const $=s=>document.querySelector(s), main=$('main'), media='media/lab/'
const names={C:'Championship vault',D:'Show director',E:'Tale of the tape',B:'Inside the arena',H:'Club store',I:'Hall of fame'}
const entries=Object.keys(names)
const id=location.hash.slice(1)
window.onhashchange=()=>location.reload()
const select=(key,label,choices)=>'<label>'+label+'<select id="'+key+'">'+choices.map((x,i)=>'<option value="'+i+'">'+x+'</option>').join('')+'</select></label>'
const field=(key,label,n)=>'<label>'+label+'<input id="'+key+'" maxlength="'+n+'"></label>'
const range=(key,label,min,max,start)=>'<label>'+label+'<input type="range" id="'+key+'" min="'+min+'" max="'+max+'" step=".01" value="'+start+'"></label>'
function tabs(host,items,change){
 host.innerHTML=items.map(x=>'<button>'+x+'</button>').join('')
 const buttons=Array.from(host.children)
 buttons.forEach((b,i)=>b.onclick=()=>{buttons.forEach(t=>t.classList.toggle('active',t===b));change(i)})
 buttons[0].click()
}
function info(text){
 main.insertAdjacentHTML('beforeend','<details><summary>Studio notes & performance</summary><p>'+text+'</p><p id="stats"></p><a href="three-license.txt">Three.js licence</a></details>')
 $('details').ontoggle=()=>{const s=$('.stage')?.dataset
 $('#stats').textContent='Loaded resources · '+Math.round(performance.getEntriesByType('resource').reduce((n,x)=>n+x.encodedBodySize,0)/1024)+' KiB encoded'+(s?.calls?' / '+s.calls+' draws / '+Number(s.tris).toLocaleString()+' triangles':'')}
}
async function viewer(config,setup){
 const host=$('.stage')
 function fallback(){host.innerHTML='<img src="'+(id==='B'?'media/Main-s.webp':media+'fallback'+id+'.webp')+'" alt=""><small>Still view · 3D unavailable</small>';$('.tools').hidden=true}
 await document.fonts.load('32px Anton')
 try{const {view}=await import('./view.js')
 const engine=view(host,id,config,fallback)
 setup(engine)
 $('#zoom').oninput=$('#key').oninput=()=>engine.control(+$('#zoom').value,+$('#key').value)
 $('#reset').onclick=()=>{ $('#zoom').value=1;$('#key').value=2;engine.control(1,2,true)}
 }catch(e){console.warn(e);fallback()}
}
const studio=(controls)=>'<div class="panel"><div class="stage"><small>Drag to rotate</small></div><div class="tools">'+controls+'<div class="fields">'+range('zoom','Zoom',.6,2.2,1)+range('key','Key light',-6,6,2)+'</div><button id="reset">Reset view</button></div></div>'
function vault(){
 const presets=[['CROWN','WORLD','CHAMPION',0,0,0],['ATLAS','INTERCONTINENTAL','WRESTLING',1,1,2],['PPW','TAG TEAM','CHAMPIONS',2,2,1]]
 const keys=['brand','title','line','shape','alloy','strap']
 main.insertAdjacentHTML('beforeend',studio('<div class="wrap" id="presets"></div><div class="fields">'+field('brand','Promotion',10)+field('title','Title',20)+field('line','Inscription',18)+select('shape','Plate',['Crest','Orbital','Octagon'])+select('alloy','Metal',['Gold','Platinum','Copper'])+select('strap','Leather',['Onyx','Oxblood','Navy','Ivory'])+'</div>'))
 const values=()=>Object.fromEntries(keys.map(k=>[k,$('#'+k).value]))
 let e,t
 tabs($('#presets'),['World','Continental','Tag team'],i=>{keys.forEach((k,j)=>$('#'+k).value=presets[i][j]);e?.update(values())})
 viewer(values(),v=>{e=v;keys.forEach(k=>$('#'+k).oninput=()=>{clearTimeout(t);t=setTimeout(()=>v.update(values()),140)})})
 info('Compare the <a href="media/lab/world.webp">released World belt</a>. Shared plate dies, raised bezels, gems, leather grain and a bump map for lettering. The back is plain. Try raking light at maximum zoom. Retain stills for lists and low-power devices. Reserve inspection for a title detail screen.')
}
function home(){main.innerHTML=entries.map(i=>'<a href="#'+i+'">'+names[i]+'</a>').join('')}
if(entries.includes(id)){
 main.innerHTML='<a href="./" class="tag">← All experiments &nbsp; / &nbsp; '+id+'</a><h1>'+names[id]+'</h1>'
 ;({C:vault,D:broadcast,E:roster,B:live,H:store,I:honours})[id]()
}else home()
function broadcast(){
 const sets=[['The Grand Stage','the-grand-stage','Coronation','vegas-lights','Crown Wrestling'],['Midnight Frequency','midnight-frequency','After Hours','laser-grid','Atlas Wrestling'],['Prizefight','prizefight','Final Round','inferno','Titan Combat']]
 const cues=['Opening film','House lights','Match','Angle','Crowd','Decision','Title change','Wrap']
 main.insertAdjacentHTML('beforeend','<div class="wrap" id="channels"></div><div class="panel"><section id="tv"></section><div class="tools"><small id="count"></small><h2 id="cue"></h2><div class="wrap"><button id="back">Previous</button><button class="active" id="next">Next cue →</button></div><div class="wrap" id="cues"></div><label><input type="checkbox" id="poster"> Use custom event artwork</label><p>Replay a fictional show with the same card and results across all three packages.</p></div></div>')
 const tv=$('#tv')
 let theme=0,i=0
 function render(n){
 i=(n+cues.length)%cues.length
 const [label,skin,show,art,promo]=sets[theme], custom=$('#poster').checked
 const title=custom?show:label
 $('#count').textContent='ON AIR   /   0'+(i+1)+' OF 08'
 $('#cue').textContent=cues[i]
 $('#next').textContent=i===7?'Replay':'Next cue →'
 Array.from($('#cues').children).forEach((b,j)=>b.classList.toggle('active',i===j))
 tv.className='theme'+theme
 tv.style.setProperty('--skin','url('+media+skin+'.jpg)')
 const background=['Clean','Clean','Floor-s','Walkout-s','Grid-s','Hard-s','Detail-s','Clean'][i]
 const card=[
 '<strong>'+title+'</strong><button class="play">Play intro</button>',
 '<small>Sold out • Chicago</small><strong>'+title+'</strong><span>14,280 in attendance</span>',
 '<small>World championship</small><strong class="name">Miles King</strong><i>versus</i><strong class="name">Cal Ryder</strong>',
 '<small>Backstage • Confrontation</small><strong class="name">The ultimatum</strong><span>Ryder has until midnight to choose a side.</span>',
 '<small>Ringside response</small><strong>Deafening</strong><div class="pulse"></div><span>94 / 100</span>',
 '<small>Official result • 23:48</small><strong>King wins</strong><span>Miles King slips the lariat, lands the Royal Flush and pins Cal Ryder clean.</span>',
 '<small>New world champion</small><img class="prize" src="'+media+'world.webp" alt="World belt"><strong class="name">Miles King</strong>',
 '<small>Final bell • '+title+'</small><strong>Show score 89</strong><span>14,280 fans &nbsp; / &nbsp; 1 title change</span><span>Match of the night<br>King vs Ryder &nbsp; · &nbsp; 93</span>'
 ][i]
 tv.innerHTML='<div class="venue" style="background-image:url(media/'+background+'.webp)"></div><div class="bug">'+promo+' &nbsp; / &nbsp; '+title+'</div><article>'+(i===0||i===1?'<img class="poster" alt="'+title+'" src="'+media+(custom?art+'.svg':skin+'.jpg')+'">':'')+card+'</article><div class="wipe"></div>'
 if(!i)$('.play').onclick=()=>{
 const film=document.createElement('video');film.src=media+'intro-'+skin+'.mp4';film.playsInline=true;film.controls=true;film.onended=()=>render(1);film.onerror=()=>{film.remove();$('.play').textContent='Film unavailable · Next cue'}
 tv.append(film);film.play().catch(()=>{})
 }
 }
 $('#cues').innerHTML=cues.map((name,i)=>'<button aria-label="'+name+'">'+(i+1)+'</button>').join('')
 Array.from($('#cues').children).forEach((b,j)=>b.onclick=()=>render(j))
 $('#next').onclick=()=>render(i+1);$('#back').onclick=()=>render(i-1);$('#poster').onchange=()=>render(i)
 tabs($('#channels'),sets.map(s=>s[0]),j=>{theme=j;render(i)})
 info('Three existing TV styles drive one cue sheet. Compare styles at the same cue. The lab substitutes public PPV artwork for a hypothetical private upload. No player data. Production must resolve custom art, ownership, TV or PPV intro and skip preference upstream. Keep the existing video on demand. The arena tint is a screen treatment and the original signage is baked in.')
}
async function roster(){
 const people=await fetch(media+'roster.json').then(r=>r.json())
 main.insertAdjacentHTML('beforeend','<div class="wrap" id="formats"></div><section id="match"></section><div class="wrap"><button id="prev">← Previous</button><button id="advance">Next lineup →</button><button id="fit">Show full photos</button></div><small id="sample"></small>')
 let start=0,mode=0,full=false
 function draw(){
 const n=[2,4,6][mode],m=$('#match')
 m.className='format'+mode+(full?' full':'')
 const face=k=>{
 const [name,file,key]=people[(start+k)%people.length]
 return '<div class="face"><img alt="'+name+'" src="'+media+file+'"><a href="'+media+'portraits.html#'+key+'">'+name+'</a></div>'}
 const team=k=>'<div class="side">'+Array.from({length:n/2},(_,i)=>face(k+i)).join('')+'</div>'
 m.innerHTML='<div class="bill"><img src="'+media+'crown-wrestling-emblem.svg" alt="Crown Wrestling"><small>Coronation &nbsp; / &nbsp; '+['Singles','Tag team','Six person'][mode]+'</small></div><div class="lineup">'+team(0)+'<b>VS</b>'+team(n/2)+'</div><div class="bill"><span>World title eliminator</span></div>'
 $('#sample').textContent='Lineup '+(1+start/n)+' of '+24/n+' · 24 credited portraits'
 $('#fit').textContent=full?'Fill frames':'Show full photos'
 }
 tabs($('#formats'),['Singles','Tag team','Six person'],i=>{mode=i;start=0;draw()})
 $('#advance').onclick=()=>{start=(start+[2,4,6][mode])%24;draw()}
 $('#prev').onclick=()=>{start=(start+24-[2,4,6][mode])%24;draw()}
 $('#fit').onclick=()=>{full=!full;draw()}
 info('Every format covers the same 24 evenly spaced IDs from 181 eligible approved credits. Static photography, separate moving background lights. Compare full framing against cover crops. Group shots favour readable names over tight crops. Tap a name for <a href="media/lab/portraits.html">source and licence</a>.')
}
function live(){
 main.insertAdjacentHTML('beforeend',studio('<div class="wrap" id="colors"></div><div class="fields">'+field('brand','Promotion',14)+field('title','Event',16)+'</div><div class="wrap"><button id="still">Use still</button><button id="motion">Pause LEDs</button></div>'))
 let engine,t,paused=matchMedia('(prefers-reduced-motion:reduce)').matches
 const look=[['PPW','Ignition','#ec1c33'],['Atlas','Collision','#087bff'],['Crown','Coronation','#fb9c13']]
 let tint
 const params=()=>({brand:$('#brand').value,title:$('#title').value,tint})
 tabs($('#colors'),['Ignition','Collision','Coronation'],i=>{const [b,s,c]=look[i];tint=c;$('#brand').value=b;$('#title').value=s;engine?.update(params())})
 viewer(params(),v=>{
 engine=v
 for(const k of ['brand','title'])$('#'+k).oninput=()=>{clearTimeout(t);t=setTimeout(()=>v.update(params()),160)}
 const motion=$('#motion'),still=$('#still'),stage=$('.stage')
 function set(){motion.textContent=paused?'Animate LEDs':'Pause LEDs';v.motion(!paused&&!stage.querySelector('img'))}
 motion.onclick=()=>{paused=!paused;set()}
 still.onclick=()=>{
 const img=stage.querySelector('img')
 if(img){img.remove();still.textContent='Use still';paused=true}
 else{stage.insertAdjacentHTML('beforeend','<img style="z-index:1;background:black" src="media/Main-s.webp" alt="Meridian fallback">');still.textContent='Return to 3D';paused=true}
 motion.disabled=!img
 set()}
 set()
 })
 info('Compare the 3D set with the Meridian still. Drag around the ring, adjust the zoom and try a custom event. The LED shader pauses for reduced motion and switches to a fixed PPW still below 12 fps. Repeated photographic terraces and baked floor shading save draw calls. No dynamic shadows. <a href="media/lab/arena-credits.txt">Crowd sources</a>.')
}
async function store(){
 const teams=['Crown','Atlas','Titan'],players=await fetch(media+'roster.json').then(r=>r.json())
 main.insertAdjacentHTML('beforeend',studio('<div class="wrap" id="items"></div>'+select('club','Promotion',teams)+'<h2 id="product"></h2>')+'<div class="collect"><div id="card"></div><div><h2>Ringside collection</h2><p>Photo insert &nbsp; / &nbsp; Series 01</p><button id="trade">Next card →</button></div></div>')
 let item=0,e,i=0
 function data(){
 const index=+$('#club').value
 return {brand:teams[index],index,color:['#321a57','#022a63','#841723'][index],source:['crown-wrestling','atlas-wrestling','titan-combat'][index],item}
 }
 function update(){
 const cfg=data(),[name,url,k]=players[i]
 $('#card').style.backgroundColor=cfg.color
 $('#card').innerHTML='<img alt="'+name+'" src="'+media+url+'"><a href="'+media+'portraits.html#'+k+'">'+name+'</a><small>'+cfg.brand+' / '+(i+1)+' of 24</small>'
 $('#product').textContent=cfg.brand+' · '+['Home shirt','Team cap','Replica','Tour poster','Kingpin pin'][item]
 }
 tabs($('#items'),['Shirt','Cap','Belt','Poster','Pin'],j=>{item=j;update();e?.update(data())})
 $('#club').onchange=()=>{update();e?.update(data())}
 $('#trade').onclick=()=>{i=(i+1)%24;update()}
 viewer(data(),v=>e=v)
 info('Three original PPW emblems on shared display models. Compare the interactive items with the lower-cost static roster card. The shirt and cap use fixed folds and surface decals. The pin is a Kingpin reward concept only. No transactions or entitlement changes.')
}
function honours(){
 const record=[['Annual award','Booker of the year','Crown • Season 01'],['Title milestone','365 days','World champion'],['Hall of Fame','Miles King','Class of 2026']]
 main.insertAdjacentHTML('beforeend',studio('<div class="wrap" id="season"></div><small id="type"></small><h2 id="winner"></h2><button id="reveal">Replay reveal</button><div id="history"></div>'))
 let e,current
 function reveal(){
 if(!matchMedia('(prefers-reduced-motion:reduce)').matches){
 $('.stage').animate([{opacity:.18,filter:'blur(8px)'},{opacity:1,filter:'blur(0px)'}],{duration:520})
 $('#winner').animate([{transform:'translateY(12px)',opacity:0},{transform:'none',opacity:1}],{duration:420})}}
 tabs($('#season'),['Annual','Reign','Induction'],j=>{
 const [type,label,line]=record[j]
 current={design:j,label,line}
 $('#type').textContent=type;$('#winner').textContent=label
 $('#history').innerHTML=record.slice(0,j+1).map(([t,l])=>'<p>'+t+' &nbsp; / &nbsp; '+l+'</p>').join('')
 e?.update(current);reveal()
 })
 $('#reveal').onclick=reveal
 viewer(current,v=>e=v)
 info('Move through the annual cup, reign milestone and induction to grow the display. Compare the flat history list with a lit model. The inscription can bind to an existing award record. Preserve the history when 3D is off. No changes to award rules.')
}
