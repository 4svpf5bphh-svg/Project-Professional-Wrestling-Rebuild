import { merch, award } from "./goods.js";
import { arena } from "./arena.js";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { belt } from "./belt.js";

export function texture(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
export function mesh(parent, geo, mat, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(geo, mat);
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}
export const metal = (color, r = 0.28, m = 0.87, opts = {}) =>
  new T.MeshStandardMaterial({ color, metalness: m, roughness: r, ...opts });
export const box = (p, m, x, y, z, w, h, d) =>
  mesh(p, new T.BoxGeometry(w, h, d), m, x, y, z);
export function batch(root) {
  const sets = new Map();
  root.updateMatrixWorld();
  root.traverse((o) => {
    if (o.isMesh && !o.userData.keep) {
      const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
      if (!sets.has(o.material)) sets.set(o.material, []);
      sets.get(o.material).push(g.index ? g.toNonIndexed() : g);
    }
  });
  const group = new T.Group();
  for (const [mat, list] of sets) mesh(group, mergeGeometries(list), mat);
  return group;
}
function studio() {
  const env = texture(1024, 512, (c, w, h) => {
    c.fillStyle = "#10121b";
    c.fillRect(0, 0, w, h);
    for (let [x, y, a, b, color] of [
      [0, 145, 1024, 125, "#454751"],
      [0, 332, 1024, 124, "#2c2220"],
      [100, 60, 252, 142, "#fff6dc"],
      [390, 85, 26, 290, "white"],
      [607, 134, 110, 170, "#a4bfff"],
      [740, 65, 66, 165, "white"],
      [829, 226, 24, 211, "#ffd199"],
      [860, 153, 180, 38, "#fffafa"],
      [60, 260, 230, 19, "white"],
      [330, 365, 174, 24, "#fff2cc"],
    ]) {
      c.fillStyle = color;
      c.fillRect(x, y, a, b);
    }
  });
  env.mapping = T.EquirectangularReflectionMapping;
  return env;
}
export function view(host, kind, opt, fail, canvas, context) {
  const r = new T.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
    canvas,
    context,
  });
  const el = r.domElement,
    scene = new T.Scene(),
    cam = new T.PerspectiveCamera(33, 1, 0.05, 100);
  const live = kind === "B";
  if (live) {
    scene.background = new T.Color(0x060718);
    scene.fog = new T.FogExp2(0x12122d, 0.021);
    cam.fov = 42;
  }
  const light = new T.DirectionalLight(0xfff0ce, 2.2);
  scene.add(light, new T.HemisphereLight(0xffecdc, 0x7481bf, 0.66));
  scene.environment = studio();
  scene.environmentIntensity = 1.9;
  r.toneMapping = T.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.14;
  host.append(el);
  el.onwebglcontextlost = () => {
    alive = false;
    cancelAnimationFrame(raf);
    ro.disconnect();
    fail();
  };
  let obj,
    raf,
    zoom = 1,
    yaw = -0.15,
    pitch = 0.14,
    key = 2,
    alive = true,
    disposed = false;
  function clear() {
    if (!obj) return;
    const maps = new Set();
    obj.traverse((o) => {
      if (o.isMesh) {
        o.geometry.dispose();
        for (const v of Object.values(o.material))
          if (v?.isTexture) maps.add(v);
        o.material.dispose();
      }
    });
    maps.forEach((t) => t.dispose());
    scene.remove(obj);
  }
  function draw() {
    if (!alive) return;
    obj.rotation.set(pitch, yaw, kind === "C" ? -0.075 : 0, "YXZ");
    cam.position.z =
      Math.max(
        kind === "I" ? 6.65 : 5.9,
        (kind === "C" ? 9.35 : 5.45) / cam.aspect,
      ) / zoom;
    light.position.set(key, 2.1, 4);
    scene.environmentRotation.y = key * 0.38;
    if (live) {
      const d = Math.min(16, Math.max(8, 13 / zoom));
      const angle = yaw;
      cam.position.set(
        d * Math.sin(angle),
        2.2 + Math.max(0.015, Math.min(0.68, pitch + 0.105)) * d,
        d * Math.cos(angle),
      );
      cam.lookAt(0, 2.77, -1);
      obj.rotation.set(0, 0, 0);
    }
    r.render(scene, cam);
    host.dataset.calls = r.info.render.calls;
    host.dataset.tris = r.info.render.triangles;
  }
  function resize() {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (w && h) {
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
      r.setPixelRatio(Math.min(devicePixelRatio, live ? 1.35 : 2, 1536 / w));
      r.setSize(w, h);
      draw();
    }
  }
  // A fast interaction pass on software WebGL, then full quality at rest.
  let restore,
    animating = false;
  function inspect() {
    if (live) {
      if (!moving) draw();
      return;
    }
    clearTimeout(restore);
    const first = !animating;
    animating = true;
    if (first) {
      r.setPixelRatio(Math.min(1, 768 / host.clientWidth));
      obj.userData.detail?.(false);
    }
    draw();
    restore = setTimeout(() => {
      animating = false;
      obj.userData.detail?.(true);
      if (alive) resize();
    }, 350);
  }
  function update(values) {
    clearTimeout(restore);
    animating = false;
    clear();
    obj = live
      ? arena(values, draw)
      : kind === "I"
        ? award(values)
        : kind === "H"
          ? merch(values, draw)
          : belt(values);
    scene.add(obj);
    resize();
  }
  update(opt);
  let moving = live && !matchMedia("(prefers-reduced-motion:reduce)").matches;
  let start = 0,
    frames = 0;
  function step(ms) {
    if (!alive || !moving) return;
    if (!start) start = ms;
    obj.userData.tick(ms / 1000);
    draw();
    frames++;
    if (ms - start > 2800) {
      const fps = (1000 * (frames - 1)) / (ms - start);
      host.dataset.fps = fps.toFixed(1);
      if (fps < 12 && !document.hidden) {
        moving = false;
        host.querySelector("small").textContent =
          "Low frame rate · Motion paused";
        document.querySelector("#still").click();
        return;
      }
      frames = 0;
      start = 0;
    }
    raf = requestAnimationFrame(step);
  }
  if (moving) raf = requestAnimationFrame(step);

  const ro = new ResizeObserver(resize);
  ro.observe(host);
  el.onpointerdown = (e) => {
    el.setPointerCapture(e.pointerId);
    let x = e.clientX,
      y = e.clientY;
    el.onpointermove = (ev) => {
      if (!el.hasPointerCapture(ev.pointerId)) return;
      yaw += (ev.clientX - x) * 0.012;
      pitch = T.MathUtils.clamp(pitch + (ev.clientY - y) * 0.01, -1.3, 1.3);
      x = ev.clientX;
      y = ev.clientY;
      inspect();
    };
  };
  return {
    update,
    motion(on) {
      cancelAnimationFrame(raf);
      moving = on;
      start = 0;
      frames = 0;
      if (on) raf = requestAnimationFrame(step);
    },
    control: (z, k, reset) => {
      zoom = z;
      key = k;
      if (reset) {
        yaw = -0.15;
        pitch = 0.14;
      }
      inspect();
    },
    dispose() {
      if (disposed) return;
      clearTimeout(restore);
      disposed = true;
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      clear();
      scene.environment.dispose();
      r.dispose();
      el.onwebglcontextlost = null;
      r.forceContextLoss();
      el.remove();
    },
  };
}
