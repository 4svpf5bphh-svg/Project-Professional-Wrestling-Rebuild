const $ = (selector, root=document) => root.querySelector(selector);
const main=$('#main');
const settingsDialog=$('#settings-dialog');
const systemMotion=matchMedia('(prefers-reduced-motion: reduce)');
const settings={sound:false,motion:systemMotion.matches,quality:'medium'};
const icons = {
  screen:'<rect x="3" y="5" width="18" height="13" rx="2"/><path d="M8 22h8M12 18v4m-4-9 2-2 3 3 3-4"/>',
  play:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>',
  cube:'<path d="m12 2 9 5v10l-9 5-9-5V7zm0 10 9-5M12 12 3 7m9 5v10"/>',
  profile:'<circle cx="12" cy="8" r="3"/><path d="M5 21v-2a7 7 0 0 1 14 0v2M3 7V3h4m10 0h4v4"/>',
  award:'<path d="M8 4h8v6a4 4 0 0 1-8 0zm0 2H4v3a4 4 0 0 0 4 4m8-7h4v3a4 4 0 0 1-4 4m-4 1v5m-5 2h10"/>',
  news:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h10M7 12h4m3 0h3M7 16h4m3 0h3"/>',
  layers:'<path d="m12 3 9 5-9 5-9-5zm-9 9 9 5 9-5M3 16l9 5 9-5"/>',
  sound:'<path d="M3 9v6h4l5 4V5L7 9zm13-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',
  diagonal:'<path d="M6 18 18 6M8 6h10v10"/>'
};
const icon = key => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">'+icons[key]+'</svg>';
const esc = value => String(value??'').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const src = path => embedded[path] ?? 'media/'+path;
const img = (path,alt='',classes='',lazy=false) => '<img class="'+classes+'" alt="'+esc(alt)+'" '+(lazy?'loading="lazy" ':'')+'src="'+esc(src(path))+'">';
const btn = (action,label,style='') => '<button type="button" class="'+style+'" data-action="'+action+'">'+label+'</button>';
const select = (action,label,values,current) => '<label class="control"><span>'+label+'</span><select data-select="'+action+'">'+values.map((label,index)=>'<option value="'+index+'"'+(index===current?' selected':'')+'>'+esc(label)+'</option>').join('')+'</select></label>';
const kicker = text => '<span class="eyebrow">'+esc(text)+'</span>';
const number = value => value.toLocaleString('en-US');
const motion = () => settings.motion || document.hidden;

let edition=2;
let route='';
let arenaController;
let animation;
let clock;
let deadline=0;
const state = {
  studio:{card:0,treatment:0,lower:false}, watch:{segment:0,beat:0,rate:1,paused:true,left:0},
  arena:{venue:1,mode:'3d',fill:85,production:'PPV lighting',camera:'Hard camera',pyro:false},
  portraits:{person:0,effect:1,alignment:0}, honours:{moment:0,treatment:1}, media:{story:0},
  interface:{tab:0,adviser:'Brick',beat:0}, sound:{attendance:85,connection:68,quality:82,event:0}
};

$('#brand-symbol').innerHTML=img('branding/ppw-badge.svg');
function home() {
  return '<section class="home-hero" aria-labelledby="hero-title">'+(edition===2?plates():img(heroImage,'','hero-photo'))+
    '<div class="hero-content">'+kicker(edition===2?'VISUAL EXPERIENCE LAB  /  V2':'ORIGINAL LAB  /  V1')+
    '<h1 id="hero-title">ARENA<br><em>PULSE<span>.</span></em></h1><p>Explore the next generation of PPW presentation, from the opening bell to the final shot.</p>'+
    '<a class="primary" href="#studio">'+icon('play')+' Enter Broadcast Studio</a> '+btn('compare',edition===2?'Explore V1':'Explore V2')+'</div>'+
    '<div class="hero-caption"><span></span> VISUAL EXPERIENCE LAB</div></section>'+
    '<section id="experiments" class="experiment-section" aria-labelledby="experiment-title">'+
    '<div class="section-head"><h2 id="experiment-title">The experiments</h2><span>8 INTERACTIVE DEMOS</span></div>'+
    '<div class="module-grid">'+modules.map(([id,title,desc,image,symbol],i)=>
      '<a class="module module-'+id+'" href="#'+id+'">'+(edition===2&&id==='arena'?plates(2,0):img(image,'','module-art',i>3))+
      '<div class="module-top"><span class="module-icon">'+icon(symbol)+'</span></div>'+
      '<div class="module-text"><div><h3>'+title+'</h3><p>'+desc+'</p></div>'+icon('diagonal')+'</div></a>'
    ).join('')+'</div></section>';
}
function brand(promotion) {
  return '<span class="promotion">'+img(promotion.logo,'')+'<span>'+esc(promotion.name)+'</span></span>';
}
function personImage(person) {
  return '<span class="portrait-image" data-initials="'+esc(person.name.split(' ').map(s=>s[0]).slice(0,2).join(''))+'">'+img(person.image,'')+'</span>';
}
function matchup(teams, lower=false) {
  return '<div class="matchup teams-'+teams.length+'">'+teams.map(team=>'<div class="team members-'+team.length+'">'+
    team.map(person=>'<div class="match-person">'+personImage(person)+'<div class="namebar"><strong>'+esc(person.name)+'</strong>'+
    (lower?'<small>'+esc(person.stat)+'</small>':'')+'</div></div>').join('')+'</div>').join('<b class="versus">VS</b>')+'</div>';
}
function studioScene() {
  const {card,treatment,lower}=state.studio;
  const item=cards[card];
  return '<div class="studio-look treatment-'+treatment+'" style="--promo:'+item.promotion.color+'">'+
    '<div class="broadcast-head">'+brand(item.promotion)+kicker(['TV MATCH CARD','PAY-PER-VIEW','INDEPENDENT FEED'][treatment])+'</div>'+
    '<div class="match-title">'+(item.main?kicker('MAIN EVENT'):'')+'<h2>'+esc(item.title)+'</h2><p>'+esc(item.stipulation)+'</p></div>'+
    matchup(item.teams,lower)+(item.belt?img(item.belt,'World championship','studio-belt'):'')+'</div>';
}
function showSummary() {
  return '<div class="show-ledger"><dl><div><dt>SHOW RATING</dt><dd>'+show.rating+'</dd></div><div><dt>ATTENDANCE</dt><dd>'+number(show.attendance)+'</dd></div></dl>'+
    '<ul>'+show.segments.filter(item=>item.winner).map(item=>'<li><div><strong>'+esc(item.winner)+'</strong><span>'+esc(item.finish)+'</span>'+
    (item.interference?'<span>Interference · '+esc(item.interference)+'</span>':'')+(item.titleChange?'<span>'+esc(item.titleChange)+'</span>':'')+
    '</div><b>'+item.rating+'</b></li>').join('')+'</ul></div>';
}
function watchScene() {
  const {segment,beat}=state.watch;
  const item=show.segments[segment];
  const summary=segment===show.segments.length-1;
  const finish=item.winner&&beat===2;
  const winners=finish ? item.teams.find(team=>team.map(person=>person.name).join(' & ')===item.winner) : null;
  return '<div class="watch-look'+(summary?' watch-summary':'')+(finish?' watch-finish':'')+'">'+(item.image?img(item.image,'','stage-bg'):'')+
    '<div class="broadcast-head">'+brand(show.promotion)+kicker(String(segment+1).padStart(2,'0')+' / '+show.segments.length)+'</div>'+
    '<div class="watch-title">'+kicker(item.kind)+'<h2>'+esc(item.title)+'</h2>'+
    (segment===0?'<p>'+esc(show.venue)+'</p>':'')+'</div>'+
    (summary?showSummary():item.teams&&beat===0?matchup(item.teams):item.person?'<div class="watch-person">'+personImage(item.person)+'</div>':'')+
    (winners?'<div class="finish-portraits">'+winners.map(personImage).join('')+'</div>':'')+
    (finish?'<div class="result-strip"><div>'+kicker('WINNER')+'<h3>'+esc(item.winner)+'</h3><p>'+esc(item.finish)+'</p>'+
      (item.titleChange?'<strong>'+esc(item.titleChange)+'</strong>':'')+'</div><aside>MATCH RATING<b>'+item.rating+'</b></aside></div>':
      beat>0?'<div class="watch-call"><strong>'+esc(item.moment)+'</strong>'+
      (item.interference?'<span>INTERFERENCE · '+esc(item.interference)+'</span>':'')+'<span>'+esc(item.crowd)+'</span></div>':'')+
    (finish&&item.belt?img(item.belt,'Atlas World Championship','watch-belt'):'')+'</div>';
}
function arenaSceneMarkup() {
  const venue=venues[state.arena.venue];
  return '<div class="arena-view">'+(edition===1?img(art+'home-arena.webp','','arena-backplate',true):'')+'<canvas class="arena-webgl" aria-label="Real-time three-dimensional wrestling arena"></canvas>'+
    '<canvas class="arena-overlay" aria-label="Ring, crowd, entrance ramp and production lighting"></canvas>'+
    '<span class="apron-brand">'+esc(venue.brand.name)+'</span><span class="led-brand">'+img(venue.brand.logo,'')+'</span>'+
    '<div class="camera-label">'+kicker(state.arena.camera)+'<strong>'+esc(venue.name)+'</strong><span>'+esc(venue.size)+'</span></div>'+
    '<span class="arena-attendance">'+number(Math.round(venue.capacity*state.arena.fill/100))+' / '+number(venue.capacity)+' seated</span>'+
    '<output class="arena-metrics"></output></div>';
}
function portraitsScene() {
  const {person,effect,alignment}=state.portraits;
  const item=[aj,booker,bret,brock][person];
  return '<div class="portrait-look portrait-'+effect+' align-'+alignment+' role-'+person+'">'+
    '<div class="portrait-halo"></div><div class="portrait-shadow"></div><div class="portrait-depth">'+personImage(item)+'</div>'+
    '<div class="portrait-copy">'+kicker(['Roster introduction','Titleholder entrance','Legacy introduction','Main event entrance'][person])+
    '<h2>'+esc(item.name)+'</h2><p>'+esc(item.style)+' · '+esc(item.stat)+'</p></div></div>';
}
function honoursScene() {
  const [name,person,title,detail]=honours[state.honours.moment];
  const usesBelt=[0,1,3].includes(state.honours.moment);
  const glyph=[null,null,'award',null,'layers','award'][state.honours.moment];
  return '<div class="honour-look honour-'+state.honours.treatment+' honour-moment-'+state.honours.moment+'">'+
    '<div class="honour-person">'+personImage(person)+'</div><div class="honour-metal">'+
    (usesBelt?img(belt,'Atlas World Championship'):icon(glyph))+'</div>'+
    '<div class="honour-copy">'+kicker(name)+'<h2>'+esc(person.name)+'</h2><p>'+esc(title)+'</p><span>'+esc(detail)+'</span></div>'+
    '<div class="sparks" aria-hidden="true">'+Array.from({length:settings.quality==='high'?36:settings.quality==='medium'?18:0},(_,i)=>'<i style="--x:'+((i*37)%100)+'%;--y:'+((i*29)%90)+'%;--delay:'+((i*17)%400)+'ms"></i>').join('')+'</div></div>';
}
function mediaScene() {
  const [type,title,text,person,promotion,docket]=wire[state.media.story];
  const press=state.media.story===5;
  return '<div class="wire-look wire-'+state.media.story+'">'+img(art+'wire.webp','','stage-bg')+
    '<div class="broadcast-head"><span class="wire-bug">PPW <b>WIRE</b></span>'+kicker(type)+'</div>'+
    '<div class="wire-portrait">'+personImage(person)+(press?personImage(sterling):'')+'</div>'+
    '<div class="wire-copy">'+brand(promotion)+'<h2>'+esc(title)+'</h2><p>'+esc(text)+'</p>'+
    (state.media.story===6?'<div class="rating-bars"><span style="--bar:96%">Crown <b>2.41</b></span><span style="--bar:88%">Atlas <b>2.20</b></span></div>':'')+
    (state.media.story===7?'<div class="audience-number">1.04M <small>VIEWERS</small></div>':'')+'</div>'+
    '<div class="ticker"><b>'+esc(docket)+'</b><span>'+esc(person.name)+(press?' & Victoria Sterling':'')+' · PPW Wire</span></div></div>';
}
function interfaceScene() {
  const {tab,adviser,beat}=state.interface;
  const [asset,opening,follow]=advice[adviser];
  if(tab===0) return '<div class="interface-look">'+img(art+'backstage.webp','','stage-bg')+
    '<div class="interface-copy">'+kicker('Backstage · The Meridian')+'<h2>Doors are open.</h2><p>7,420 fans in the building. The opening bell is next.</p>'+
    btn('notify','Show call time','primary')+'<div class="notification" role="status"></div></div></div>';
  if(tab===1) return '<div class="interface-look">'+img(art+'home-arena.webp','','stage-bg')+
    '<div class="interface-copy">'+kicker('Tonight on Atlas')+'<h2>Saturday Night Collision</h2><p>World Championship · Booker T vs AJ Styles</p>'+
    '<a class="primary" href="#watch">Watch the show '+icon('arrow')+'</a></div></div>';
  if(tab===2) return '<div class="interface-look advice-look">'+img(asset,'','adviser-photo')+
    '<div class="interface-copy">'+kicker('Right Hand briefing')+'<h2>'+esc(adviser)+'</h2><p class="advice-line">'+esc(beat?follow:opening)+'</p>'+
    '<div class="inline">'+btn('adviser','Switch to '+(adviser==='Brick'?'Syble':'Brick'))+btn('advice',beat?'First note':'Next note','primary')+'</div></div></div>';
  return '<div class="interface-look dossier">'+personImage(kane)+'<div class="interface-copy">'+kicker('Promoter dossier')+
    '<h2>'+kane.name+'</h2><p>Atlas Wrestling · Founder</p><details><summary>Promotion profile</summary><p>Chicago base · 8,000-seat home arena · Saturday prime-time slot</p></details>'+
    '<details><summary>Current rivalry</summary><p>Crown Wrestling leads the latest weekly ratings by 0.21 points.</p></details></div></div>';
}
const soundSamples=[
  ['bell','Ring bell','Metal strike'],['count','Referee count','Three mat strikes'],['cheer','Crowd cheer','Sustained response'],
  ['boo','Crowd boo','Low swell'],['shock','Shock reaction','Sharp burst'],['pyro','Pyrotechnics','Bass and crackle'],
  ['sting','Broadcast sting','Three notes'],['celebration','Championship','Celebration swell'],['tap','Interface feedback','Short cue']
];
function soundIntensity() {
  const {attendance,connection,quality,event}=state.sound;
  return Math.min(1,0.03+attendance/100*0.31+connection/100*0.28+quality/100*0.24+event*0.069);
}
function soundScene() {
  return '<div class="sound-look">'+img(crowdArt,'','stage-bg')+'<div class="sound-copy">'+kicker('Crowd response')+
    '<h2>Hear the arena.</h2><p id="sample-status" role="status">'+(settings.sound?'Select a cue to listen.':'Sound is off. Enable sound to audition cues.')+'</p>'+
    btn('enable-audio',settings.sound?'Mute sound':'Enable sound','primary')+'</div>'+
    '<div class="mix-meter" aria-hidden="true">'+Array.from({length:21},(_,i)=>'<i style="--bar:'+((i*23)%70+15)+'%"></i>').join('')+'</div></div>';
}
const scenes={studio:studioScene,watch:watchScene,portraits:portraitsScene,honours:honoursScene,media:mediaScene,interface:interfaceScene,sound:soundScene};
function range(action,title,value) {
  return '<label class="range"><span>'+title+' <output>'+value+'%</output></span><input type="range" min="0" max="100" value="'+value+'" data-range="'+action+'"></label>';
}
function watchControls() {
  const current=state.watch;
  return '<div class="inline">'+btn('watch-play','Play','primary')+btn('watch-next','Skip segment')+btn('watch-results','Skip to results')+
    btn('watch-replay','Replay')+'</div>'+select('rate','Playback speed',['0.75×','1×','1.5×','2×'],[0.75,1,1.5,2].indexOf(current.rate))+
    '<div class="story-track" aria-label="Show segments">'+show.segments.map(({kind},i)=>btn('segment-'+i,esc(kind))).join('')+'</div>';
}
function arenaControls() {
  const {venue,mode,fill,production,camera}=state.arena;
  return '<div class="control-row">'+select('venue','Venue',venues.map(item=>item.name),venue)+
    select('renderer','Renderer',edition===2?['Live 3D','Layered 2.5D']:['WebGL 3D','Layered 2D'],mode==='3d'?0:1)+
    select('camera','Camera',['Hard camera','Entrance','Ringside'],['Hard camera','Entrance','Ringside'].indexOf(camera))+
    select('production','Production',['House lights','PPV lighting'],production==='House lights'?0:1)+range('fill','Attendance',fill)+'</div>'+
    '<div class="inline">'+btn('arena-play','Run camera test','primary')+btn('pyro','Fire pyro')+btn('arena-stop','Stop')+'</div>'+
    '<div class="bench" data-arena-benchmark><strong>Camera test results</strong><span data-mode="3d">3D · Ready to measure</span><span data-mode="2d">2D · Ready to measure</span></div>';
}
function controls(id) {
  switch(id) {
    case 'studio': return '<div class="control-row">'+select('card','Match card',cards.map(c=>c.title),state.studio.card)+
      select('broadcast','Treatment',['Premium TV','Cinematic PPV','Gritty independent'],state.studio.treatment)+'</div><div class="inline">'+
      btn('replay','Replay entrance','primary')+btn('lower','Show statistics')+'</div>';
    case 'watch': return watchControls();
    case 'arena': return arenaControls();
    case 'portraits': return '<div class="control-row">'+select('person','Wrestler',[aj,booker,bret,brock].map(item=>item.name),state.portraits.person)+
      select('portrait-effect','Technique',['CSS rim lighting','Layered depth & camera'],state.portraits.effect)+
      select('alignment','Alignment',['Babyface','Heel'],state.portraits.alignment)+'</div><div class="inline">'+btn('replay','Replay entrance','primary')+'</div>';
    case 'honours': return '<div class="control-row">'+select('honour','Achievement',honours.map(item=>item[0]),state.honours.moment)+
      select('metal','Treatment',['Metallic lighting','Simulated 3D tilt'],state.honours.treatment)+'</div><div class="inline">'+btn('celebrate','Play reveal','primary')+'</div>';
    case 'media': return '<div class="control-row">'+select('story','Wire story',wire.map(item=>item[0]),state.media.story)+'</div><div class="inline">'+btn('replay','Replay headline','primary')+'</div>';
    case 'interface': return '<div class="tab-strip" aria-label="Interface sections">'+['Backstage','Home hero','Right Hand','Dossier'].map((label,i)=>btn('tab-'+i,label)).join('')+'</div>';
    case 'sound': return '<div class="control-row">'+range('attendance','Attendance',state.sound.attendance)+range('connection','Crowd connection',state.sound.connection)+
      range('quality','Match quality',state.sound.quality)+select('event','Story event',['Routine','Run-in','Title change'],state.sound.event)+'</div>'+
      '<div class="response"><span>Projected crowd intensity</span><meter min="0" max="1" value="'+soundIntensity()+'"></meter><output>'+Math.round(soundIntensity()*100)+'%</output></div>'+
      '<div class="audio-grid">'+soundSamples.map(([id,title,desc])=>btn('cue-'+id,icon('sound')+'<span><strong>'+title+'</strong><small>'+desc+'</small></span>')).join('')+'</div>';
    default: return '';
  }
}
function stopWatch(save=false) {
  if(save&&clock) state.watch.left=Math.max(0,deadline-performance.now());
  clearTimeout(clock);
  clock=null;
}
function updateWatchBar() {
  const current=state.watch;
  const play=$('[data-action="watch-play"]',main);
  if(!play) return;
  play.textContent=current.paused?'Play':'Pause';
  $('[data-action="watch-next"]',main).disabled=current.segment===show.segments.length-1;
  main.querySelectorAll('[data-action^="segment-"]').forEach((item,i)=>item.setAttribute('aria-current',i===current.segment?'step':'false'));
}
function watchAudio() {
  const current=state.watch;
  const item=show.segments[current.segment];
  if(current.beat===0) cue(current.segment===0?'sting':item.teams?'bell':item.person?'shock':'tap');
  if(current.beat===1) cue(item.interference?'boo':'cheer');
  if(current.beat===2) cue(item.titleChange?'celebration':'count');
}
function scheduleWatch() {
  stopWatch();
  const current=state.watch;
  if(current.paused||document.hidden||current.segment===show.segments.length-1) return;
  const duration=current.left||([2700,3300,3950][current.beat]/current.rate);
  deadline=performance.now()+duration;
  clock=setTimeout(()=>{
    clock=null;
    current.left=0;
    const segment=show.segments[current.segment];
    if(current.beat<(segment.winner?2:1)) current.beat++;
    else {current.segment++;current.beat=0;}
    if(current.segment===show.segments.length-1) current.paused=true;
    refreshScene(true);
    watchAudio();
    scheduleWatch();
  },duration);
}
function seekWatch(segment,play=!state.watch.paused) {
  stopWatch();
  Object.assign(state.watch,{segment,beat:0,left:0,paused:!play||segment===show.segments.length-1});
  refreshScene(true);
  if(play) watchAudio();
  scheduleWatch();
}
function updateAudio() {
  $('#sound-toggle').checked=settings.sound;
  if(route==='sound') refreshScene();
}
async function setSound(enable) {
  if(enable) {
    settings.sound=await unlockAudio();
    $('#audio-status').textContent=settings.sound?'Sound enabled.':'Audio is unavailable in this browser.';
  } else {
    settings.sound=false;
    muteAudio();
    $('#audio-status').textContent='Sound muted.';
  }
  updateAudio();
}
function focusMain() {
  main.focus({preventScroll:true});
  window.scrollTo(0,0);
}
function navigate() {
  const id=location.hash.slice(1);
  const next=modules.some(module=>module[0]===id)?id:'home';
  if(next!==route) {
    animation?.cancel();
    arenaController?.destroy();
    arenaController=null;
    if(route==='watch') {stopWatch(true);state.watch.paused=true;}
    route=next;
    if(route==='home') main.innerHTML=home();
    else {
      const [,title,desc,,symbol]=modules.find(module=>module[0]===route);
      main.innerHTML='<a class="back-link" href="#experiments">← All experiments</a>'+
        '<div class="comparison">'+btn('compare',edition===2?'Compare with V1':'Return to V2')+'<span>'+(edition===2?'V2 • Director’s cut':'V1 • Original')+'</span></div>'+
        '<div class="demo-heading"><div><span class="demo-icon">'+icon(symbol)+'</span><div><h1>'+title+'</h1><p>'+desc+'</p></div></div>'+
        (document.fullscreenEnabled||document.webkitFullscreenEnabled?btn('fullscreen','Full screen'):'')+'</div>'+
        '<section class="stage" aria-label="'+title+' preview"></section>'+
        '<section class="controls" aria-label="'+title+' controls">'+controls(route)+'</section>';
      refreshScene(edition===2);
    }
    focusMain();
  }
  $('#overview-link').setAttribute('aria-current',route==='home'&&id!=='experiments'?'page':'false');
  $('#experiments-link').setAttribute('aria-current',id==='experiments'?'page':'false');
  if(id==='experiments') $('#experiments')?.scrollIntoView({block:'start'});
  if(id==='home') focusMain();
}
function updateInterfaceTabs() {
  main.querySelectorAll('[data-action^="tab-"]').forEach((element,i)=>element.setAttribute('aria-pressed',i===state.interface.tab?'true':'false'));
}
function updateSoundMeter() {
  $('.response meter').value=soundIntensity();
  $('.response output').textContent=Math.round(soundIntensity()*100)+'%';
}
function refreshScene(play=false) {
  const stage=$('.stage',main);
  if(!stage) return;
  animation?.cancel();
  stage.classList.remove('is-playing','frozen');
  stage.dataset.edition=edition;
  stage.dataset.scene=route;
  stage.dataset.quality=settings.quality;
  if(route==='arena') {
    if(!arenaController) {
      stage.innerHTML=arenaSceneMarkup();
      if(edition===2){
        const view=$('.arena-view',stage);
        view.insertAdjacentHTML('afterbegin','<div class="venue-layers"></div>');
        view.insertAdjacentHTML('beforeend','<div class="bursts"></div>');
        arenaController=mountProduction(view,$('[data-arena-benchmark]',main));
      } else arenaController=mountArena($('.arena-view',stage),$('[data-arena-benchmark]',main),()=>state.arena);
    }
    const {venue,fill,camera}=state.arena;
    const current=venues[venue];
    $('.arena-view',stage).style.setProperty('--venue-accent',current.accent);
    $('.apron-brand',stage).textContent=current.brand.name;
    $('.led-brand',stage).innerHTML=img(current.brand.logo,'');
    $('.camera-label',stage).innerHTML=kicker(camera)+'<strong>'+esc(current.name)+'</strong><span>'+esc(current.size)+'</span>';
    $('.arena-attendance',stage).textContent=number(Math.round(current.capacity*fill/100))+' / '+number(current.capacity)+' seated';
    arenaController.draw();
    return;
  }
  stage.innerHTML=(edition===2&&directors[route]?directors[route]:scenes[route])();
  if(route==='watch') updateWatchBar();
  if(route==='interface') updateInterfaceTabs();
  if(route==='studio') {
    $('[data-action="lower"]',main).textContent=state.studio.lower?'Hide statistics':'Show statistics';
    $('[data-action="lower"]',main).setAttribute('aria-pressed',String(state.studio.lower));
  }
  if(play) animateScene();
}
function animateScene() {
  if(motion()) return;
  const stage=$('.stage',main);
  if(!stage) return;
  stage.classList.remove('is-playing');
  void stage.offsetWidth;
  stage.classList.add('is-playing');
  const title=$('.stage h2',main);
  animation?.cancel();
  if(edition===1&&typeof title?.animate==='function') animation=title.animate([
    {opacity:0,transform:'translateY(11px)'},{opacity:1,transform:'translateY(0)'}
  ],{duration:route==='interface'?190:410,easing:'cubic-bezier(.2,.7,.3,1)'});
}
async function fullscreen() {
  const stage=$('.stage',main);
  try {
    if(document.fullscreenElement) await document.exitFullscreen();
    else if(document.webkitFullscreenElement) document.webkitExitFullscreen();
    else if(stage.requestFullscreen) await stage.requestFullscreen();
    else stage.webkitRequestFullscreen?.();
  } catch {
    const button=$('[data-action="fullscreen"]',main);
    if(button) button.textContent='Full screen unavailable';
  }
}
main.addEventListener('click',async event=>{
  const button=event.target.closest('button[data-action]');
  if(!button) return;
  const action=button.dataset.action;
  if(action==='compare'){
    const y=scrollY;
    if(route==='watch'){stopWatch(true);state.watch.paused=true;}
    edition=3-edition;
    route='';
    navigate();
    window.scrollTo(0,y);
    $('[data-action="compare"]',main)?.focus({preventScroll:true});
    return;
  }
  if(action==='fullscreen') {await fullscreen();return;}
  if(action==='replay'||action==='celebrate') {
    animateScene();
    cue(action==='celebrate'?'celebration':route==='studio'||route==='media'?'sting':'tap');
  }
  if(action==='lower') {state.studio.lower=!state.studio.lower;refreshScene(true);}
  if(action==='watch-play') {
    const current=state.watch;
    if(current.segment===show.segments.length-1) {seekWatch(0,true);return;}
    current.paused=!current.paused;
    $('.stage').classList.toggle('frozen',current.paused);
    if(current.paused) stopWatch(true);
    else {if(!current.left) watchAudio(); scheduleWatch();}
    updateWatchBar();
  }
  if(action==='watch-next') seekWatch(Math.min(state.watch.segment+1,show.segments.length-1));
  if(action==='watch-results') seekWatch(show.segments.length-1,false);
  if(action==='watch-replay') seekWatch(0,true);
  if(action.startsWith('segment-')) seekWatch(Number(action.slice(8)));
  if(action==='arena-play'||action==='pyro') {
    state.arena.pyro=action==='pyro';
    if(state.arena.pyro) cue('pyro');
    arenaController.play();
    if(settings.motion) $('.arena-metrics').textContent+=' · Reduced motion';
  }
  if(action==='arena-stop') {arenaController.stop();arenaController.draw();}
  if(action.startsWith('tab-')) {state.interface.tab=Number(action.slice(4));refreshScene(true);cue('tap');}
  if(action==='notify') {
    const toast=$('.notification');
    toast.textContent='Call time · 5 minutes to the opening bell.';
    toast.hidden=false;
    if(!motion()) toast.animate([{opacity:0,translate:'0 8px'},{opacity:1,translate:'0 0'}],{duration:180});
    cue('tap');
  }
  if(action==='adviser'||action==='advice') {
    if(action==='adviser') {state.interface.adviser=state.interface.adviser==='Brick'?'Syble':'Brick';state.interface.beat=0;}
    else state.interface.beat=1-state.interface.beat;
    refreshScene(true);
    $('[data-action="'+action+'"]',main)?.focus({preventScroll:true});
    cue('tap');
  }
  if(action==='enable-audio') {await setSound(!settings.sound);$('[data-action="enable-audio"]',main)?.focus({preventScroll:true});}
  if(action.startsWith('cue-')) {
    if(!settings.sound) {$('#sample-status').textContent='Enable sound before playing cues.';return;}
    const sample=soundSamples.find(item=>item[0]===action.slice(4));
    cue(sample[0],soundIntensity());
    $('#sample-status').textContent='Playing '+sample[1].toLowerCase()+'.';
    const meter=$('.mix-meter');
    meter.style.setProperty('--level',String(soundIntensity()));
    meter.classList.remove('cue-pulse');
    void meter.offsetWidth;
    if(!motion()) meter.classList.add('cue-pulse');
  }
});
main.addEventListener('change',event=>{
  const {target}=event;
  if(target.dataset.range==='fill'&&edition===2&&state.arena.mode==='3d') {
    refreshScene();
    return;
  }
  const value=Number(target.value);
  if(route==='arena' && target.dataset.select) arenaController.stop();
  switch(target.dataset.select) {
    case 'card': state.studio.card=value;break;
    case 'broadcast': state.studio.treatment=value;break;
    case 'rate': {
      const previous=state.watch.rate;
      stopWatch(true);
      state.watch.rate=[0.75,1,1.5,2][value];
      state.watch.left=state.watch.left*previous/state.watch.rate;
      scheduleWatch();
      return;
    }
    case 'venue': state.arena.venue=value;break;
    case 'renderer': state.arena.mode=value===0?'3d':'2d';break;
    case 'camera': state.arena.camera=['Hard camera','Entrance','Ringside'][value];break;
    case 'production': state.arena.production=value===0?'House lights':'PPV lighting';break;
    case 'person': state.portraits.person=value;break;
    case 'portrait-effect': state.portraits.effect=value;break;
    case 'alignment': state.portraits.alignment=value;break;
    case 'honour': state.honours.moment=value;break;
    case 'metal': state.honours.treatment=value;break;
    case 'story': state.media.story=value;break;
    case 'event': state.sound.event=value;updateSoundMeter();return;
    default: return;
  }
  refreshScene(true);
});
main.addEventListener('input',({target})=>{
  if(!target.dataset.range) return;
  target.closest('label').querySelector('output').textContent=target.value+'%';
  if(route==='arena') {
    arenaController.stop();
    state.arena.fill=Number(target.value);
    if(edition===2 && state.arena.mode==='3d') return;
    refreshScene();
  } else {
    state.sound[target.dataset.range]=Number(target.value);
    updateSoundMeter();
  }
});
main.addEventListener('pointermove',event=>{
  if(route!=='portraits'||state.portraits.effect!==1||settings.quality==='low'||motion()) return;
  const stage=$('.stage',main);
  if(!stage.contains(event.target)) return;
  const bounds=stage.getBoundingClientRect();
  stage.style.setProperty('--px',((event.clientX-bounds.left)/bounds.width-0.5).toFixed(3));
  stage.style.setProperty('--py',((event.clientY-bounds.top)/bounds.height-0.5).toFixed(3));
});
main.addEventListener('pointerout',event=>{
  const stage=$('.stage',main);
  if(stage?.contains(event.target)&&!stage.contains(event.relatedTarget)) {
    stage.style.removeProperty('--px');
    stage.style.removeProperty('--py');
  }
});
document.addEventListener('error',event=>{
  if(event.target instanceof HTMLImageElement) event.target.classList.add('missing-image');
},true);
document.addEventListener('visibilitychange',()=>{
  document.documentElement.classList.toggle('suspended',document.hidden);
  if(document.hidden) {stopWatch(true);animation?.cancel();if(settings.sound) muteAudio();}
  else {
    if(settings.sound&&master) master.gain.setTargetAtTime(0.42,audioContext.currentTime,0.018);
    if(route==='watch') scheduleWatch();
  }
});
let motionOverride=false;
function applyMotion(value) {
  settings.motion=value;
  $('#motion-toggle').checked=value;
  document.documentElement.dataset.motion=value?'reduced':'full';
  if(value) {animation?.cancel();arenaController?.stop();arenaController?.draw();}
}
applyMotion(settings.motion);
systemMotion.addEventListener('change',event=>{if(!motionOverride) applyMotion(event.matches);});
$('#motion-toggle').addEventListener('change',event=>{motionOverride=true;applyMotion(event.target.checked);});
$('#quality').value=settings.quality;
$('#quality').addEventListener('change',event=>{settings.quality=event.target.value;arenaController?.stop();refreshScene();});
$('#sound-toggle').addEventListener('change',event=>setSound(event.target.checked));
$('#settings').innerHTML=icon('layers')+' <span>Settings</span>';
$('#settings').addEventListener('click',()=>settingsDialog.showModal());
$('.skip-link').addEventListener('click',event=>{event.preventDefault();main.focus();});
window.addEventListener('hashchange',navigate);
navigate();
