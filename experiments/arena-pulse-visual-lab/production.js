// One active venue. Switching to the plate renderer releases all live GPU buffers.
function mountProduction(stage,bench) {
  const live=$('.arena-webgl',stage);
  const backing=$('.venue-layers',stage);
  const status=$('.arena-metrics',stage);
  const listeners=new AbortController();
  const {signal}=listeners;
  let engine,failed=false,disposed=false,version=0,request=0,configKey='',layerKey='';
  let started=0,lastFrame=0,elapsed=0,frames=0,work=0,scale=1,automatic=false;
  let rendererName='Layered 2.5D';
  const current=state.arena;
  const angle=()=>['Hard camera','Entrance','Ringside'].indexOf(current.camera);
  function detach(){
    engine?.dispose();
    engine=null;
    live.hidden=true;
    backing.hidden=false;
  }
  function render(progress=0){
    const startedAt=performance.now();
    const lighting=current.production==='PPV lighting';
    const quality=canvasCoefficients[settings.quality];
    stage.classList.toggle('house-light',!lighting);
    rendererName=engine?'Three.js':'Layered 2.5D';
    if(engine){
      const ratio=Math.min(quality.ratio*scale,1800/stage.clientWidth);
      const w=Math.max(1,Math.round(stage.clientWidth*ratio)),h=Math.max(1,Math.round(stage.clientHeight*ratio));
      engine.draw(w,h,angle(),progress);
      live.hidden=false;
      backing.hidden=true;
      status.textContent=rendererName+' · '+w+'×'+h+' · '+quality.fps+' fps target'+(automatic?' · scaled':'');
    } else {
      const key=[current.venue,angle(),current.fill].join('-');
      if(layerKey!==key){
        backing.innerHTML=plates(current.venue,angle(),current.fill);
        layerKey=key;
      }
      backing.style.setProperty('--drift',progress);
      status.textContent=rendererName+(failed&&current.mode==='3d'?' · WebGL fallback':'')+' · '+quality.fps+' fps target';
    }

    if(started) work+=performance.now()-startedAt;
  }
  function draw(){
    const key=[current.mode,current.venue,current.fill,current.production,settings.quality].join('-');
    if(key===configKey){render();return;}
    configKey=key;
    detach();
    const ticket=++version;
    scale=1;automatic=false;
    render();
    if(current.mode!=='3d'||failed) return;
    status.textContent='Preparing live camera…';
    import(embedded.engine??'./venue.js').then(module=>{
      if(ticket!==version||disposed||failed)return;
      engine=module.theatre(live,venues[current.venue],current.venue,current.fill,current.production==='PPV lighting');
      render();
    }).catch(()=>{
      if(ticket!==version||disposed)return;
      failed=true;detach();render();
    });
  }
  function stop(){
    cancelAnimationFrame(request);
    if(frames>1){
      const fps=1000*frames/Math.max(1,elapsed);
      const cell=bench.querySelector('[data-mode="'+current.mode+'"]');
      cell.textContent=rendererName+' · '+frames+' frames · '+fps.toFixed(1)+' fps window · '+(work/frames).toFixed(2)+' ms/frame CPU';
    }
    started=lastFrame=frames=work=elapsed=request=0;
    stage.classList.remove('firing');
    stage.removeAttribute('aria-busy');
  }
  function tick(now){
    if(motion()||disposed){stop();return;}
    if(!started)started=now;
    elapsed=now-started;
    if(elapsed>=4000){stop();render();return;}
    const {fps}=canvasCoefficients[settings.quality];
    if(!lastFrame||now-lastFrame>=1000/fps-2){
      if(engine&&frames===5&&elapsed>7000/fps){scale=.72;automatic=true;}
      render(Math.sin(elapsed/4000*Math.PI));
      frames++;
      lastFrame=now;
    }
    request=requestAnimationFrame(tick);
  }
  function play(){
    stop();
    if(motion()){render();return;}
    stage.setAttribute('aria-busy','true');
    if(current.pyro){
      const fx=$('.bursts',stage);
      fx.innerHTML=Array.from({length:60},(_,i)=>'<i style="--side:'+(i%2?1:-1)+';--flight:'+(i*39%80-40)+'px;--delay:'+(i*53%500)+'ms"></i>').join('');
      void fx.offsetWidth;
      stage.classList.add('firing');
    }
    request=requestAnimationFrame(tick);
  }
  const resize=new ResizeObserver(()=>{if(!document.hidden&&!disposed)render();});
  resize.observe(stage);
  live.addEventListener('webglcontextlost',event=>{
    event.preventDefault();stop();failed=true;version++;detach();render();
    status.textContent+=' · context lost';
  },{signal});
  live.addEventListener('webglcontextrestored',()=>{failed=false;configKey='';draw();},{signal});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else render();},{signal});
  return {draw,play,stop,destroy(){disposed=true;version++;stop();resize.disconnect();listeners.abort();detach();}};
}
