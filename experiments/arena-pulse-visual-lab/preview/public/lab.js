const $=s=>document.querySelector(s), main=$('main'), media='media/lab/'
const names={C:'Championship vault'}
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
 function fallback(){host.innerHTML='<img src="'+media+('fallback'+id+'.webp')+'" alt=""><small>Still view · 3D unavailable</small>';$('.tools').hidden=true}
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
 ;({C:vault})[id]()
}else home()
