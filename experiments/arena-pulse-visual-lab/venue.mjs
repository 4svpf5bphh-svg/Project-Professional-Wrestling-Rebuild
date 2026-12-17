import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const pi=Math.PI;
const point=(...xyz)=>new T.Vector3(...xyz);
const unlit=(color,map)=>new T.MeshBasicMaterial({color,map:map??null,side:T.DoubleSide});
const surface=(color,metalness=0,roughness=.7)=>new T.MeshStandardMaterial({color,metalness,roughness});
function paint(w,h,render) {
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  render(canvas.getContext('2d'),w,h);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}
function generator(seed) {
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
}
function display(name,color,wide=false) {
  return paint(1024,wide?144:512,(g,w,h)=>{
    const bg=g.createLinearGradient(0,0,w,h);
    ['#081124',color,'#122049','#080e21',color,'#081124'].forEach((c,i)=>bg.addColorStop(i/5,c));
    g.fillStyle=bg;g.fillRect(0,0,w,h);
    g.fillStyle='#03061aac';g.fillRect(0,0,w,h);
    for(let i=-6;i<=6;i++) {
      g.strokeStyle=i%3?color:'#ffffff';g.lineWidth=i%3?3:10;
      g.beginPath();g.moveTo(i*86,0);g.lineTo(i*86+160,h/2);g.lineTo(i*86,h);g.stroke();
      g.save();g.translate(w,0);g.scale(-1,1);g.beginPath();g.moveTo(i*86,0);g.lineTo(i*86+160,h/2);g.lineTo(i*86,h);g.stroke();g.restore();
    }
    g.fillStyle='#030a20bd';g.fillRect(0,h*.13,w,h*.74);
    g.fillStyle=color;g.fillRect(0,0,w,6);g.fillRect(0,h-6,w,6);
    g.textAlign='center';g.textBaseline='middle';
    g.font='italic 800 '+(wide?104:218)+'px "Barlow Condensed",sans-serif';
    g.shadowColor='#05081c';g.shadowBlur=22;g.fillStyle='#fff';
    g.fillText(name.toUpperCase(),w/2,h*(wide?.46:.415),w*.88);
    if(!wide) {
      g.font='700 65px "Barlow Condensed",sans-serif';g.fillStyle=color;
      g.fillText('W R E S T L I N G',w/2,h*.72);
    }
    g.fillStyle='#0003';for(let y=0;y<h;y+=5) g.fillRect(0,y,w,1);
  });
}
function audience(random,amount,hue) {
  return paint(1536,192,(g,w,h)=>{
    for(let i=0;i<22;i++){
      const x=(i+.5)*w/22, y=38+random()*31;
      const seed=random(), light=random(), raised=random();
      if(seed>amount) continue;
      const shade=light>.95?'#e1bfa4':light>.75?hue:light>.55?'#405286':'#1e2942';
      g.fillStyle='#030617';g.fillRect(x-19,y+21,38,150);
      g.lineWidth=9;g.strokeStyle=shade;
      if(raised>.7){
        g.beginPath();g.moveTo(x-13,y+38);g.lineTo(x-21,y-18);g.moveTo(x+12,y+36);g.lineTo(x+23,y-24);g.stroke();
      }
      g.fillStyle=shade;g.beginPath();g.ellipse(x,y+47,22,39,0,0,pi*2);g.fill();
      g.fillStyle=light>.66?'#b38b7c':'#4f4c63';g.beginPath();g.ellipse(x,y+9,10,13,0,0,pi*2);g.fill();
      g.fillStyle='#060c22';g.fillRect(x-10,y,20,8);
      if(light<.085) {g.fillStyle='#fff';g.fillRect(x,y+25,4,5);}
    }
    const shadow=g.createLinearGradient(0,0,0,h);
    shadow.addColorStop(0,'#0000');shadow.addColorStop(1,'#020514');
    g.globalCompositeOperation='source-atop';g.fillStyle=shadow;g.fillRect(0,0,w,h);
  });
}

export function theatre(canvas,venue,tier,fill,production) {
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true,powerPreference:'low-power'});
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(44,1,.08,95);
  const room=new T.Group(),ring=new T.Group();
  scene.add(room,ring);
  const batches=new Map();
  let group=room;
  function place(geometry,mat,x,y,z,rot=0,pitch=0) {
    geometry.rotateX(pitch);geometry.rotateY(rot);geometry.translate(x,y,z);
    if(!batches.has(mat)) batches.set(mat,[]);
    batches.get(mat).push(geometry);
  }
  function flush(){
    for(const [mat,geos] of batches) {
      const merged=mergeGeometries(geos);
      group.add(new T.Mesh(merged,mat));
      for(const geo of geos) geo.dispose();
    }
    batches.clear();
  }
  const box=(m,x,y,z,w,h,d,r=0)=>place(new T.BoxGeometry(w,h,d),m,x,y,z,r);
  const plane=(m,x,y,z,w,h,r=0,pitch=0)=>place(new T.PlaneGeometry(w,h),m,x,y,z,r,pitch);
  function pole(m,a,b,r,segments=8) {
    const start=point(...a),end=point(...b),dir=end.clone().sub(start);
    const geo=new T.CylinderGeometry(r,r,dir.length(),segments);
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(point(0,1,0),dir.normalize()));
    place(geo,m,...start.lerp(end,.5).toArray());
  }
  const random=generator(4321);
  const accent=venue.accent, title=venue.brand.name.split(' ')[0], grand=tier===2;
  const dark=surface(0x151b2c),steel=surface(0x909db9,.68,.25),pads=surface(0x080b14,.1,.34);
  const led=unlit(accent),ice=unlit('#daeaff'), gold=unlit('#ffd698');
  const screen=unlit('white',display(title,accent)),strip=unlit('white',display(title+' Wrestling',accent,true));
  const height=[6,10,14][tier],stage=[-11,-18,-23][tier];
  const glowMap=paint(128,128,g=>{
    const grad=g.createRadialGradient(64,64,0,64,64,64);
    for(const [pos,c] of [[0,'#fff'],[.08,'#ffffffc0'],[.26,'#ffffff38'],[1,'#ffffff00']]) grad.addColorStop(pos,c);
    g.fillStyle=grad;g.fillRect(0,0,128,128);
  });
  const lights=new Map();
  function halo(x,y,z,size,color){
    if(!lights.has(color)) lights.set(color,new T.SpriteMaterial({map:glowMap,color,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
    const sprite=new T.Sprite(lights.get(color));sprite.scale.set(size,size,1);sprite.position.set(x,y,z);room.add(sprite);
  }
  const beams=[];
  function beam(x,y,z,dx,dy,dz,color,radius){
    const geo=new T.CylinderGeometry(.048,radius,1,20,1,true);
    geo.translate(0,-.5,0);
    const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      uniforms:{hue:{value:new T.Color(color)}},
      vertexShader:'varying vec2 v; varying float edge;void main(){edge=abs(dot(normalMatrix*normal,normalize((modelViewMatrix*vec4(position,1.)).xyz)));v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 v;varying float edge;uniform vec3 hue;void main(){gl_FragColor=vec4(hue,.48*edge*pow(v.y,1.5));}'});
    const mesh=new T.Mesh(geo,mat);mesh.position.set(x,y,z);room.add(mesh);
    beams.push({mesh,target:point(dx,dy,dz)});
    halo(x,y,z,2.6,color);
  }
  for(let i=0;i<420;i++){
    const a=random()*pi*2,r=8+random()*(tier+1)*4;
    if(Math.cos(a)<0&&Math.abs(Math.sin(a))<.53) continue;
    if(fill>random()*100) box(random()>.74?gold:ice,Math.sin(a)*r,1+(r-8)*.54+random(),Math.cos(a)*r,.046,.058,.038);
  }
  const floor=surface(0x161a28,.28,.41);
  box(floor,0,-.15,0,75,.29,75);
  // Tiered bowl with alternating aisles, advertising fascia and banks of spectators.
  const stands=[4,12,21][tier];
  const spectators=Array.from({length:5},()=>new T.MeshBasicMaterial({map:audience(random,fill/100,accent),side:T.DoubleSide,alphaTest:.42}));
  for(let row=0;row<stands;row++){
    const radius=7.8+row*.92, y=.16+row*.38+Math.floor(row/6)*.76;
    const sectors=16, span=2*pi/sectors;
    for(let k=0;k<sectors;k++){
      const angle=k*span, x=radius*Math.sin(angle),z=radius*Math.cos(angle);
      if(z<0&&Math.abs(x)<4.3+radius*.19) continue;
      const width=radius*2*Math.tan(span/2);
      box(dark,x,y-.19,z,width,.44,1,angle);
      if(row%6===0&&row) plane(strip,x-Math.sin(angle)*.55,y-.52,z-Math.cos(angle)*.55,width,.76,angle+pi);
      plane(spectators[(k+row)%5],x,y+.39,z,width*.94,1.45,angle);
      if(k%2===0) box(led,x+Math.cos(angle)*width*.48,y+.046,z-Math.sin(angle)*width*.48,.08,.055,.36,angle);
      if(fill>45&&random()>.63) halo(x,y+1.2,z,.36,'#d9ecff');
    }
  }
  // Suspended lighting trusses and vertical supports.
  for(const z of [stage+1,-5,4,10]){
    for(const offset of [0,.45]) pole(steel,[-15,height+offset,z],[15,height+offset,z],.062);
    for(let i=-15;i<15;i++) pole(steel,[i,height+(i%2===0?0:.45),z],[i+1,height+(i%2===0?.45:0),z],.04);
    for(let x=-12;x<=12;x+=2) {
      box(pads,x,height-.25,z,.49,.52,.55);box(ice,x,height-.54,z,.38,.06,.4);
      halo(x,height-.56,z,1.75,accent);
    }
  }
  box(dark,0,.42,stage,21,.84,5);
  box(dark,0,4,stage-1,23,9,1);
  const sw=[6,11.6,13.5][tier],sh=sw*.44;
  plane(screen,0,sh*.5+2.35,stage+.05,sw,sh);
  box(led,0,2.31,stage+.04,sw,.09,.1);
  box(pads,0,1.5,stage+.1,3.4,1.5,.25);
  const rampLength=-stage-3.8;
  const ramp=surface(0x66718b,.52,.22);
  plane(ramp,0,.43,stage+rampLength/2,3.7,Math.hypot(.84,rampLength),0,-pi/2-.84/rampLength);
  for(const side of [-1,1]){
    for(let i=0;i<=tier*3+1;i++){
      const x=side*(sw/2+.65+i*.96),h=(i%3===1?.67:1)*(sh+1.4);
      box(dark,x,h/2+.84,stage+.1,.88,h,.55);
      for(let j=-1;j<=1;j++) box(j===0?ice:led,x+j*.24,h/2+.84,stage+.4,.1,h*.98,.07);
      halo(x,h+.85,stage+.5,2.4,accent);
    }
    for(let i=0;i<26;i++){
      const z=stage+rampLength*(i+.5)/26,y=.88*(1-(i+.5)/26);
      box(i%4===0?ice:led,side*1.84,y+.055,z,.12,.085,rampLength/27);
      box(pads,side*1.85,y*.5,z,.26,y+.02,rampLength/26);
      if(i%3===0) box(steel,0,y+.025,z,3.5,.025,.036);
    }
    for(let i=0;i<5;i++){
      box(pads,side*5.87,.54,-4+i*2.2,.24,1.05,2.16);
      box(steel,side*5.87,1.07,-4+i*2.2,.25,.055,2.15);
      plane(strip,side*5.74,.56,-4+i*2.2,2.1,.43,-side*pi/2);
    }
    for(let z=stage+2;z<-5;z+=2) box(dark,side*2.56,.46,z,.2,.91,1.98);
    if(production) {
      for(let i=0;i<4;i++) beam(side*(2.4+i*1.65),sh+2.6,stage+.55,side*(9-i*4),.4,-1,i%2?accent:'#ededff',1.8);
      for(let i=0;i<3;i++) beam(side*(4+i*3),height-.61,-5,-side*(1+i*3),.5,2,i===0?'#cadcff':accent,2.55);
    }
    if(grand) {
      plane(screen,side*13,6,stage+3.5,8,5,-side*.68);
      box(gold,side*12,9,stage+3.5,7,.1,.14,-side*.68);
    }
    for(let i=0;i<4;i++) box(pads,side*6.1,height-1-i*.47,-4,.76,.43,.7);
  }
  // Camera desk with monitors.
  box(dark,-4.56,.42,1.1,1,.84,2.7);
  for(let i=0;i<3;i++) box(steel,-4.55,.96,.3+i*.84,.14,.33,.54);
  flush();
  group=ring;
  const canvasMat=surface(0xffffff);
  canvasMat.map=paint(768,768,(g,w,h)=>{
    const grad=g.createRadialGradient(384,384,22,384,384,530);
    grad.addColorStop(0,'#e3ebff');grad.addColorStop(.74,'#bccde4');grad.addColorStop(1,'#677993');
    g.fillStyle=grad;g.fillRect(0,0,w,h);
    for(let i=0;i<32000;i++){g.fillStyle=random()>.5?'#fff2':'#0001';g.fillRect(random()*w,random()*h,2,2);}
    g.strokeStyle='#2234505c';g.lineWidth=4;g.strokeRect(10,10,748,748);
    g.fillStyle='#21335155';g.textAlign='center';g.font='italic 800 138px "Barlow Condensed"';g.fillText(title.toUpperCase(),384,420,600);
  });
  box(pads,0,.52,0,6.14,1.04,6.14);
  plane(canvasMat,0,1.05,0,6.12,6.12,0,-pi/2);
  for(const side of [-1,1]){
    plane(strip,0,.56,side*3.08,6,.86,side===1?0:pi);
    plane(strip,side*3.08,.56,0,6,.86,side*pi/2);
    for(let n=0;n<3;n++){
      const y=1.42+n*.39;
      pole(n===1?ice:led,[side*2.97,y,-2.97],[side*2.97,y,2.97],.028);
      pole(n===1?ice:led,[-2.97,y,side*2.97],[2.97,y,side*2.97],.028);
    }
    for(const end of [-1,1]){
      const x=side*3.09,z=end*3.09;
      pole(steel,[x,0,z],[x,2.42,z],.11,16);
      box(pads,x,1.08,z,.29,2.15,.29);
      box(led,x,1.1,z+end*.15,.09,1.9,.025);
      for(let n=0;n<3;n++){
        const y=1.42+n*.39;
        pole(pads,[x,y,z],[side*2.76,y,end*2.76],.128,12);
        pole(steel,[side*2.8,y,end*2.8],[side*2.76,y,end*2.76],.13,12);
      }
    }
    for(let i=0;i<4;i++){
      box(steel,side*2.52,.12*(4-i),side*(3.25+i*.32),.87,.24*(4-i),.315);
      box(pads,side*2.52,.24*(4-i),side*(3.25+i*.32),.85,.025,.3);
    }
  }
  flush();
  scene.add(new T.HemisphereLight(0xbbd5ff,0x424174,production?1.05:.7));
  const key=new T.DirectionalLight(0xffefe4,1.44);key.position.set(2,7,4);scene.add(key);
  for(const x of [-3,3]){
    const light=new T.PointLight(accent,production?88:14,14);
    light.position.set(x,3,stage+4);scene.add(light);
  }
  scene.fog=new T.FogExp2(0x0d1740,production?.024:.034);
  function draw(width,height,angle,t=0,layer='all'){
    if(canvas.width!==width||canvas.height!==height) renderer.setSize(width,height,false);
    camera.aspect=width/height;
    const narrow=camera.aspect<1.34;
    const [origin,target,fov]=[
      [[4.8,4.7,10.7],[0,1.97,-2.1],43],
      [[0,2.26,-4.12],[0,3.6,stage],43],
      [[-4.27,1.58,5.7],[.1,1.95,-.3],48]
    ][angle];
    camera.position.set(...origin);camera.position.x+=t*1.55;camera.position.z-=t*1.4;
    camera.fov=fov+(narrow?14:0);camera.lookAt(...target);camera.updateProjectionMatrix();
    beams.forEach(({mesh,target},i)=>{
      const direction=target.clone().sub(mesh.position);
      direction.x+=Math.sin(i*1.3+t*4)*2.7;
      mesh.scale.y=direction.length();
      mesh.quaternion.setFromUnitVectors(point(0,-1,0),direction.normalize());
    });
    room.visible=layer!=='ring';ring.visible=layer!=='room';
    renderer.setClearColor(0x03081a,layer==='ring'?0:1);
    renderer.render(scene,camera);
    return renderer.info.render;
  }
  function dispose(){
    const resources=new Set();
    scene.traverse(node=>{
      if(node.geometry) resources.add(node.geometry);
      if(node.material) {resources.add(node.material);if(node.material.map)resources.add(node.material.map);}
    });
    resources.forEach(resource=>resource.dispose());
    renderer.dispose();
  }
  return {draw,dispose};
}
