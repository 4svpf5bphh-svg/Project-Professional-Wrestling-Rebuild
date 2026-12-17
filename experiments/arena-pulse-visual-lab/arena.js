function arenaScene(venue, fill, quality) {
  const vertices = [];
  const {width:w, depth:d, tiers, accent} = venue;
  const rgb = hex => hex.match(/\w\w/g).map(channel=>parseInt(channel,16)/255);
  function quad(a,b,c,e,color) {
    const channels = rgb(color);
    for (const v of [a,b,c,a,c,e]) vertices.push(...v,...channels);
  }
  function box(x,y,z,sx,sy,sz,color) {
    const a=[x,y,z], b=[x+sx,y,z], c=[x+sx,y,z+sz], d=[x,y,z+sz];
    const top = [a,b,c,d].map(([px,py,pz])=>[px,py+sy,pz]);
    quad(...top,color);
    const dark = '#'+rgb(color).map(channel=>Math.round(channel*173).toString(16).padStart(2,'0')).join('');
    [a,b,c,d].forEach((v,i)=>quad(v,[a,b,c,d][(i+1)%4],top[(i+1)%4],top[i],dark));
  }
  box(-w/2,-0.16,-d/2,w,0.15,d,'#1b2939');
  box(-3.2,0,-3.2,6.4,0.95,6.4,'#223a50');
  box(-3.05,0.96,-3.05,6.1,0.06,6.1,'#adbed1');
  box(-1.9,1.026,-0.17,3.8,0.004,0.34,'#8d9fb5');
  for (const x of [-3,2.68]) {
    const z = x < 0 ? 3.3 : -4.82;
    for (let step=0;step<3;step++) {
      const offset=x<0?step:2-step;
      box(x,0,z+offset*0.34,0.66,(3-step)*0.24,0.34,'#6d7b8a');
    }
  }
  for (const x of [-5.75,5.65]) {
    box(x,0.3,-d/2+3,0.1,0.6,d-6,'#0e1420');
    box(x-0.018,0.91,-d/2+3,0.14,0.055,d-6,'#73899e');
  }
  for (const x of [-3.15,3.15]) {
    for (const z of [-3.15,3.15]) box(x-0.09,0,z-0.09,0.18,2.35,0.18,'#9fadc1');
  }
  for (const y of [1.36,1.72,2.08]) {
    for (const end of [-3.1,3.1]) {
      box(-3.12,y,end,6.25,0.028,0.035,accent);
      box(end,y,-3.12,0.035,0.028,6.25,accent);
    }
  }
  const stageZ = -d * 0.42;
  if (tiers===3) {
    for (const x of [-6,5.6]) box(x,0,stageZ-1.15,0.4,3.5,0.6,'#455060');
    box(-6,3.5,stageZ-1.15,12,0.24,0.64,'#635760');
  }
  if (tiers>7) {
    for (const side of [-1,1]) {
      box(side*7-1.55,0.13,stageZ-1,3.1,7.2,0.6,'#233957');
      for (let level=0;level<12;level++) {
        box(side*7-1.47,level*0.55+0.4,stageZ-0.34,2.93,0.11,0.09,accent);
      }
    }
    box(-9,7.5,stageZ-1,18,0.23,0.3,accent);
  }
  box(-2,0.025,stageZ,4,0.17,-4-stageZ,'#444357');
  box(-5,0,stageZ-1,10,0.66,2.5,'#303754');
  box(-4.8,0.6,stageZ-1.1,9.6,4.4,0.35,'#203048');
  for (let i=0;i<18;i++) {
    const hue = i%5===0 ? '#eef7ff' : i%3===0 ? '#336274' : accent;
    box(-4.45+i*0.5,0.98+(i%4)*0.21,stageZ-0.71,0.3,3.0-(i%4)*0.42,0.05,hue);
  }
  for (let i=0;i<14;i++) {
    const z = -4 + (stageZ+4)*i/13;
    for (const x of [-2.02,1.98]) box(x,0.21,z,0.04,0.04,0.2,accent);
  }
  for (const side of [-1,1]) {
    for (let row=0; row<tiers; row++) {
      const x = side*(w/3.1+row*0.78);
      const y = row*0.41+0.12;
      box(x-0.34,y-0.1,-d/2+2,0.68,0.13,d-4,'#29364a');
      if (row%3===0) box(x-0.34,y+0.03,-d/2+2,0.034,0.036,d-4,'#4e6479');
      const spacing = quality==='high' ? 0.49 : quality==='medium' ? 0.74 : 1.3;
      for (let seat=0; seat*spacing<d-4; seat++) {
        const noise = (seat*103+row*71+side*33+2087) % 101 / 101;
        if (noise>fill) continue;
        const z = -d/2+2+seat*spacing;
        box(x-0.1,y+0.025,z,0.22,0.34,0.23,['#586b89','#ad856e','#526074','#406c78','#947569'][seat%5]);
        if (quality!=='low') {
          const px=x+0.007, py=y+0.43, pz=z+0.11;
          const skin=['#ae8f79','#8c654f','#be9e85','#765647'][seat%4];
          const top=[px,py+0.09,pz], bottom=[px,py-0.075,pz];
          const rim=[[px+0.08,py,pz],[px,py,pz+0.075],[px-0.08,py,pz],[px,py,pz-0.075]];
          rim.forEach((point,i)=>quad(top,point,rim[(i+1)%4],bottom,skin));
        }
      }
    }
  }
  const trussY = 5.6+tiers*0.23;
  for (const x of [-5.5,5.5]) {
    box(x,trussY,-9,0.13,0.16,15,'#43536a');
    for(let i=0;i<7;i++) box(x-0.18,trussY-0.22,-8+i*2,0.48,0.28,0.34,'#a5c2d7');
  }
  for (const z of [-9,5.8]) box(-5.5,trussY,z,11.14,0.16,0.13,'#43536a');
  return {vertices:new Float32Array(vertices),stageZ,trussY};
}

const canvasCoefficients = {
  low:{ratio:0.75, fps:24}, medium:{ratio:1, fps:30}, high:{ratio:1.55, fps:60}
};
function cameraFor(venue, angle, elapsed, motion) {
  if (angle==='Entrance') return [0,4.2,venue.depth*0.48];
  if (angle==='Ringside') return [8,3.7,9];
  const drift = motion ? Math.sin(elapsed/1400)*0.26 : 0;
  return [venue.width*0.46*(1+drift),venue.tiers*0.45+7.5,venue.depth*0.41*(1-drift)];
}
function projection(eye, aspect, venue) {
  const normalize = v => { const length = Math.hypot(...v); return v.map(n=>n/length); };
  const target = [0,0.9,-venue.depth*0.115];
  const back = normalize(eye.map((v,i)=>v-target[i]));
  const right = normalize([back[2],0,-back[0]]);
  const up = [back[1]*right[2],back[2]*right[0]-back[0]*right[2],-back[1]*right[0]];
  const dot = (a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);
  const factor = 1.78;
  const row = (axis, scale)=>[...axis.map(v=>v*scale),-dot(axis,eye)*scale];
  const x = row(right,factor/aspect), y=row(up,factor);
  const w = row(back,-1);
  const z = w.map((v,i)=>v*1.002-(i===3?0.201:0));
  const matrix = new Float32Array(x.flatMap((v,i)=>[v,y[i],z[i],w[i]]));
  function point(p) {
    const depth = -dot(back,p.map((v,i)=>v-eye[i]));
    return [((dot(right,p)-dot(right,eye))*factor/aspect/depth+1)/2,(1-(dot(up,p)-dot(up,eye))*factor/depth)/2,depth];
  }
  return {matrix,point};
}
function createGL(canvas) {
  const gl = canvas.getContext('webgl',{alpha:true,antialias:true,preserveDrawingBuffer:false});
  if (!gl) throw Error('WebGL unavailable');
  const shader = (type,source)=>{
    const item=gl.createShader(type);
    gl.shaderSource(item,source);
    gl.compileShader(item);
    if (!gl.getShaderParameter(item,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(item));
    return item;
  };
  const program=gl.createProgram();
  const vertex=shader(gl.VERTEX_SHADER,'attribute vec3 p;attribute vec3 c;uniform mat4 camera;varying vec3 color;void main(){gl_Position=camera*vec4(p,1.);color=c;}');
  const fragment=shader(gl.FRAGMENT_SHADER,'precision mediump float;varying vec3 color;uniform float light;void main(){gl_FragColor=vec4(color*light,1.);}');
  gl.attachShader(program,vertex);
  gl.attachShader(program,fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  for (const [index,name] of ['p','c'].entries()) {
    const location = gl.getAttribLocation(program,name);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location,3,gl.FLOAT,false,24,index*12);
  }
  const camera=gl.getUniformLocation(program,'camera');
  const light=gl.getUniformLocation(program,'light');
  return {
    upload(data){gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);},
    render(matrix,size,brightness){
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix4fv(camera,false,matrix);
      gl.uniform1f(light,brightness);
      gl.drawArrays(gl.TRIANGLES,0,size/6);
    },
    release(){gl.deleteBuffer(buffer);gl.deleteProgram(program);}
  };
}

function mountArena(stage, getState) {
  const owner = new AbortController();
  const options = {signal:owner.signal};
  const canvas=stage.querySelector('.arena-webgl');
  const overlay=stage.querySelector('.arena-overlay');
  const nameplate=stage.querySelector('.apron-brand');
  const led=stage.querySelector('.led-brand');
  const stats=stage.querySelector('.arena-metrics');
  const context=overlay.getContext('2d');
  const flat=document.createElement('canvas');
  let gpu, scene, dataKey, cachedPlate, start=0, last=0, raf=0, frames=0, measured=[], average=0;
  let glStatus = '';
  let flatBuildMs=0;
  const bench= stage.parentElement.querySelector('[data-arena-benchmark]');
  function setup() {
    try { gpu=createGL(canvas); glStatus=''; if(scene) gpu.upload(scene.vertices); }
    catch { glStatus=' · WebGL unavailable'; }
  }
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    gpu=null;
    glStatus=' · WebGL context lost';
    draw();
  },options);
  canvas.addEventListener('webglcontextrestored',()=>{setup();draw();},options);
  const reduce=()=>settings.motion;
  function draw(time=0) {
    const startWork=performance.now();
    const state=getState();
    const venue=venues[state.venue];
    const quality=settings.quality;
    const config=canvasCoefficients[quality];
    const epoch = start ? time-start : 0;
    const motion = Boolean(time)&&!reduce();
    const active = state.mode==='3d';
    if(active&&!gpu&&!glStatus) setup();
    const render3d=active&&Boolean(gpu);
    const width=Math.round(stage.clientWidth*config.ratio);
    const height=Math.round(stage.clientHeight*config.ratio);
    if(!width||!height) return;
    for (const surface of [canvas,overlay,flat]) {
      if(surface.width!==width||surface.height!==height) {
        surface.width=width;surface.height=height;
        cachedPlate=null;
      }
    }
    canvas.hidden=!render3d;
    stage.classList.toggle('flat-arena',!render3d);
    const key=[state.venue,state.fill,quality].join(':');
    if(key!==dataKey) {
      scene=arenaScene(venue,state.fill/100,quality);
      dataKey=key;
      cachedPlate=null;
      gpu?.upload(scene.vertices);
    }
    const proj=projection(cameraFor(venue,state.camera,epoch,motion&&render3d),width/height,venue);
    const light=state.production==='House lights' ? 0.72 : 1.2;
    if(render3d) gpu.render(proj.matrix,scene.vertices.length,light);
    context.clearRect(0,0,width,height);
    if(!render3d) {
      const plateKey=[key,state.camera,light].join(':');
      if(cachedPlate!==plateKey) {
        const beginPlate=performance.now();
        const plate=flat.getContext('2d');
        plate.clearRect(0,0,width,height);
        const points=[];
        const data=scene.vertices;
        for(let i=0;i<data.length;i+=18) {
          const polygon=[0,6,12].map(j=>proj.point([data[i+j],data[i+j+1],data[i+j+2]]));
          if(polygon.some(p=>p[2]<=0.3)) continue;
          points.push({polygon,depth:polygon.reduce((sum,p)=>sum+p[2],0),color:[3,4,5].map(j=>Math.min(255,Math.round(data[i+j]*255*light)))});
        }
        points.sort((a,b)=>b.depth-a.depth);
        for(const {polygon,color} of points) {
          plate.beginPath();
          polygon.forEach(([x,y],i)=>i?plate.lineTo(x*width,y*height):plate.moveTo(x*width,y*height));
          plate.closePath();
          plate.fillStyle='rgb('+color.join(',')+')';
          plate.fill();
        }
        cachedPlate=plateKey;
        flatBuildMs=performance.now()-beginPlate;
      }
      context.save();
      if(motion) context.translate(Math.sin(epoch/680)*2.5,0);
      context.drawImage(flat,0,0);
      context.restore();
    }
    function attach(element,world) {
      const [x,y,depth]=proj.point(world);
      element.hidden=depth<1||x<0.02||x>0.98||y<0.03||y>0.91;
      element.style.left=(x*100)+'%';
      element.style.top=(y*100)+'%';
    }
    attach(nameplate,[0,0.62,3.28]);
    attach(led,[0,3.17,scene.stageZ-0.6]);
    function beam(from,to,color,spread) {
      const [x,y] = proj.point(from).map((v,i)=>v*(i===0?width:height));
      const [a,b] = proj.point(to).map((v,i)=>v*(i===0?width:height));
      const gradient=context.createLinearGradient(x,y,a,b);
      gradient.addColorStop(0,color);gradient.addColorStop(1,'transparent');
      context.fillStyle=gradient;
      context.beginPath();context.moveTo(x,y);context.lineTo(a-spread,b);context.lineTo(a+spread,b);context.fill();
    }
    if(state.production==='PPV lighting') {
      const shift=motion?Math.sin(epoch/740)*2.5:0;
      beam([-5.4,scene.trussY,-4],[2+shift,0,4],'#7be6ff99',width*0.08);
      beam([5.4,scene.trussY,-5],[-2-shift,0,2],'#ffe1a57a',width*0.1);
      if(quality!=='low') beam([4.7,4,scene.stageZ],[2+shift,0,-4],'#cab5ff80',width*0.07);
    }
    const pyro=motion && state.pyro && epoch<2200;
    if(pyro) {
      for(let i=0;i<(quality==='low'?18:50);i++) {
        const t=(epoch/900+i*0.041)%1.4;
        const side=i%2===0?1:-1;
        const p=proj.point([side*(4.3+Math.sin(i*41)*t),1+t*7-t*t*5,scene.stageZ+i%6*0.12]);
        context.fillStyle=i%3===0?'#fff5c5':'#ffa857';
        context.fillRect(p[0]*width,p[1]*height,2,3);
      }
    }
    if(time) {
      measured.push(performance.now()-startWork);
      frames++;
    }
    const elapsed=Math.max(1,performance.now()-startWork);
    stats.textContent=(render3d?'WebGL 3D':'Layered 2D')+(active&&!render3d?glStatus:'')+
      ' · '+width+'×'+height+' · '+(scene.vertices.length/18).toLocaleString()+' triangles · '+elapsed.toFixed(1)+' ms CPU'+
      (render3d?'':' · plate '+flatBuildMs.toFixed(1)+' ms');
  }
  function loop(now) {
    if(document.hidden||reduce()) { stop(); return; }
    if(!start) start=now;
    if(now-start>=2500) { stop(); return; }
    const interval=1000/canvasCoefficients[settings.quality].fps;
    if(!last||now-last>=interval-2) { last=now;draw(now); }
    raf=requestAnimationFrame(loop);
  }
  function stop() {
    cancelAnimationFrame(raf);
    raf=0;
    if(frames>0) {
      average = measured.reduce((a,b)=>a+b,0)/frames;
      const index=getState().mode;
      const seconds=Math.max(0.001,(performance.now()-start)/1000);
      const cell=bench.querySelector('[data-mode="'+index+'"]');
      const renderer=(!gpu && index==='3d')?'2D fallback':index.toUpperCase();
      cell.textContent=renderer+' · '+frames+' frames · '+(frames/seconds).toFixed(0)+' fps window · '+average.toFixed(2)+' ms/frame CPU';
    }
    frames=0;measured=[];start=0;last=0;
  }
  const resize=new ResizeObserver(()=>draw());
  resize.observe(stage);
  document.addEventListener('visibilitychange',()=>{if(document.hidden) stop();},options);
  draw();
  return {
    draw,
    play(){stop();draw();if(!reduce()&&!document.hidden) raf=requestAnimationFrame(loop);},
    stop,
    destroy(){stop();resize.disconnect();owner.abort();gpu?.release();}
  };
}
