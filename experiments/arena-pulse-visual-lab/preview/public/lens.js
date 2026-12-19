// Bounded 3D reconstruction. A vertex is a ray from the real camera intersecting
// the Cycles depth buffer. Forward-project the mesh from a second camera.
const vertex = `#version 300 es
precision highp float;
uniform sampler2D depthMap;
uniform vec2 shift;
uniform vec2 count;
out vec2 texel;
out float distanceM;
void main(){
 int cols=int(count.x);
 vec2 st=vec2(gl_VertexID%cols,gl_VertexID/cols)/(count-1.);
 texel=st;
 vec2 focal=vec2(30./36.,30./36.*16./9.);
 vec2 ray=(st-.5)/focal;
 float radius=8./max(.08,texture(depthMap,st).r);
 float z=radius/length(vec3(ray,1.));
 distanceM=z;
 vec2 coord=(ray*z-shift)/z+shift/21.;
 gl_Position=vec4(2.*coord*focal*vec2(1.,-1.)*1.085,1.-5./z,1.)*z;
}`;
const fragment = `#version 300 es
precision highp float;
uniform sampler2D plate;
uniform sampler2D ids;
uniform float time;
in vec2 texel;
in float distanceM;
out vec4 frag;
void main(){
 vec3 rgb=texture(plate,texel).rgb;
 vec3 uv=texture(ids,texel).rgb;
 float surface=floor((uv.b*255.+.1)/16.);
 float shift=.5+.5*sin(1.65*time+texel.x*15.);
 float amount=exp(-45.*pow(abs(texel.x-.5-.45*cos(time*1.35+texel.y)),2.));
 float factor=1.+.28*amount*smoothstep(12.,32.,distanceM);
 if(surface>=1. && surface<=3.){
  float stripe=fract(.23*time-uv.r-.22*uv.g);
  factor+=.18*shift+.29*smoothstep(.86,.98,stripe)-.10;
  rgb+=.055*vec3(.7,.82,1.)*smoothstep(.87,.99,stripe);
 }
 frag=vec4(rgb*factor,1.);
}`;
export async function createLens(canvas, source, report, failed) {
  const gl = canvas.getContext("webgl2", {
    antialias: false,
    alpha: false,
    powerPreference: "low-power",
  });
  if (!gl || gl.getParameter(gl.MAX_TEXTURE_SIZE) < 1920)
    throw Error("WebGL 2 unavailable");
  const program = gl.createProgram();
  for (const [kind, code] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const loc = (k) => gl.getUniformLocation(program, k);
  const mobile = matchMedia("(max-width: 850px)").matches;
  const w = mobile ? 152 : 230,
    h = Math.round((w * 9) / 16);
  canvas.width = mobile ? 800 : 1152;
  canvas.height = (canvas.width * 9) / 16;
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.enable(gl.DEPTH_TEST);
  gl.uniform2f(loc("count"), w, h);
  const tris = new Uint32Array((w - 1) * (h - 1) * 6);
  let n = 0;
  for (let y = 0; y < h - 1; y++)
    for (let x = 0; x < w - 1; x++) {
      const i = x + y * w;
      tris.set([i, i + w, i + 1, i + 1, i + w, i + w + 1], n);
      n += 6;
    }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, tris, gl.STATIC_DRAW);
  async function img(file) {
    const image = new Image();
    image.src = "media/" + file;
    await image.decode();
    return image;
  }
  const [depth, labels] = await Promise.all([
    img("depth.png"),
    img("surfaces.png"),
  ]);
  function upload(slot, name, pixels, filter) {
    gl.activeTexture(gl.TEXTURE0 + slot);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    for (const prop of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, prop, filter);
    for (const prop of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, prop, gl.CLAMP_TO_EDGE);
    gl.uniform1i(loc(name), slot);
  }
  upload(0, "plate", source, gl.LINEAR);
  upload(1, "depthMap", depth, gl.LINEAR);
  upload(2, "ids", labels, gl.NEAREST);
  const camera = loc("shift"),
    clock = loc("time");
  let lastClock = 0,
    active = false,
    still = false,
    tick = 0,
    frames = 0,
    t0 = 0,
    drag,
    x = 0,
    y = 0;
  function draw(ms) {
    if (!active || document.hidden) return;
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(camera, x, y);
    if (!still) lastClock = ms * 0.001;
    gl.uniform1f(clock, lastClock);
    gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_INT, 0);
    if (still) return;
    frames++;
    if (ms - t0 >= 1200) {
      const fps = Math.round((1000 * frames) / (ms - t0));
      report(fps);
      if (fps < 12) {
        still = true;
        return;
      }
      t0 = ms;
      frames = 0;
    }
    tick = requestAnimationFrame(draw);
  }
  function update() {
    gl.activeTexture(gl.TEXTURE0);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, source);
    if (still) draw(0);
  }
  function stop() {
    active = false;
    cancelAnimationFrame(tick);
  }
  document.addEventListener("visibilitychange", () => {
    cancelAnimationFrame(tick);
    if (!document.hidden && active) {
      t0 = performance.now();
      frames = 0;
      tick = requestAnimationFrame(draw);
    }
  });
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    drag = [e.clientX, e.clientY, x, y];
  };
  canvas.onpointermove = (e) => {
    if (!drag) return;
    x = Math.min(
      0.3,
      Math.max(
        -0.3,
        drag[2] + ((e.clientX - drag[0]) * 1.55) / canvas.clientWidth,
      ),
    );
    y = Math.min(
      0.145,
      Math.max(
        -0.145,
        drag[3] + ((e.clientY - drag[1]) * 0.88) / canvas.clientHeight,
      ),
    );
    if (still) draw(0);
  };
  canvas.onlostpointercapture = () => {
    drag = null;
  };
  canvas.onwebglcontextlost = () => {
    stop();
    failed();
  };
  return {
    update,
    stop,
    start(reduce) {
      if (gl.isContextLost()) throw Error("Context unavailable");
      stop();
      still = reduce;
      active = true;
      frames = 0;
      t0 = performance.now();
      x = y = 0;
      update();
      if (!still) tick = requestAnimationFrame(draw);
    },
  };
}
