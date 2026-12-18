import {
  halls,
  names,
  colors,
  cameras,
  events,
  logo,
  identity,
  plate,
} from "./data.mjs";
export const file = (k) => window.labFiles[k] || k;
export const url = (k) => file("media/" + k);
export const motion = matchMedia("(prefers-reduced-motion: reduce)");
export const modes = ["V2 live", "V3 live", "V3 plates"];
export const cfg = {
  tier: 2,
  brand: 0,
  ppv: 1,
  cam: 0,
  mode: motion.matches ? 2 : 1,
};
export const tests = {};
export function stage({ tier, brand, ppv, cam }) {
  const [name, size, capacity] = halls[tier];
  return `<div class="stage" style="--accent:${colors[brand]}">
 <div class="feed"><img alt="${name}" src="${file(plate(tier, brand, ppv, cam))}"><canvas hidden></canvas></div>
 <div class="bug"><img alt="" src="${url(logo(brand))}">${names[brand]} <span> / ${ppv ? "PPV" : "TV"}</span></div>
 <div class="lower"><b>${events[ppv]}</b><span>${name} · ${(0.85 * capacity).toLocaleString("en-US")} / ${capacity.toLocaleString("en-US")}</span></div></div>
 <div class="readout"><b id="angle">${cameras[cam]}</b><span id="stats" role="status">Preparing feed…</span></div>`;
}
export function mount(config, onEnd) {
  const { tier, brand, ppv, mode } = config,
    root = document.querySelector(".stage"),
    canvas = root.querySelector("canvas"),
    img = root.querySelector(".feed img"),
    stat = document.querySelector("#stats");
  let active = true,
    engine,
    raf,
    elapsed = 0,
    last = 0,
    frames = 0,
    angle = -1,
    lost = false,
    loaded = false,
    seen = true,
    done = false;
  const seq = onEnd ? [5, 3, 1, 0] : [config.cam],
    duration = onEnd ? 6000 : 3200;
  const play = !!onEnd || config.test;
  const controller = new AbortController(),
    options = { signal: controller.signal };
  function draw() {
    const time = Math.min(1, elapsed / duration) * seq.length,
      index = Math.min(seq.length - 1, Math.floor(time)),
      cam = seq[index];
    const t = play ? (1 - Math.cos(Math.PI * (time - index))) / 2 : scrub;
    if (cam !== angle) {
      angle = cam;
      document.querySelector("#angle").textContent = cameras[cam];
      if (!engine) img.src = file(plate(tier, brand, ppv, cam));
    }
    if (engine) {
      const width = Math.min(
        1120,
        Math.round(root.clientWidth * Math.min(devicePixelRatio, 1.5)),
      );
      const { calls, triangles } = engine.draw(
        width,
        Math.round((width * 660) / 960),
        cam,
        t,
      );
      stat.textContent =
        modes[mode] +
        " · " +
        calls +
        " calls · " +
        (triangles / 1000).toFixed(1) +
        "k tris";
      canvas.hidden = false;
      img.hidden = true;
    } else {
      img.style.transform =
        "scale(" + (1 + 0.068 * t) + ") translateX(" + -t * 1.6 + "%)";
      stat.textContent = lost
        ? "WebGL unavailable · V3 plate"
        : "V3 plate · 960 × 660";
    }
  }
  function tick(now) {
    if (!active || !seen || document.hidden || done || !loaded) return;
    if (!last || now - last >= 32) {
      if (last) {
        elapsed += now - last;
        frames++;
      }
      last = now;
      draw();
      if (elapsed >= duration) {
        done = true;
        if (onEnd) onEnd();
        else {
          const key = [tier, brand, ppv, config.cam].join("");
          if (!lost)
            (tests[key] ??= {})[mode] = ((frames * 1000) / elapsed).toFixed(1);
          config.endTest?.();
        }
        return;
      }
    }
    raf = requestAnimationFrame(tick);
  }
  function resume() {
    cancelAnimationFrame(raf);
    last = 0;
    if (!active || !loaded || document.hidden || !seen) return;
    draw();
    if (!done && play && !motion.matches) raf = requestAnimationFrame(tick);
  }
  function release() {
    if (!engine) return;
    engine.dispose();
    engine = null;
    if (mode === 0 && !lost)
      canvas
        .getContext("webgl2")
        ?.getExtension("WEBGL_lose_context")
        ?.loseContext();
  }
  function fallback() {
    if (!active || lost) return;
    lost = true;
    release();
    canvas.hidden = true;
    img.hidden = false;
    angle = -1;
    loaded = true;
    resume();
  }
  // Handle a camera change without rebuilding the room or its texture atlases.
  let scrub = 0;
  const slider = document.querySelector("#travel");
  if (slider && !play)
    slider.addEventListener(
      "input",
      () => {
        scrub = slider.valueAsNumber / 100;
        resume();
      },
      options,
    );
  canvas.addEventListener("webglcontextlost", fallback, options);
  document.addEventListener("visibilitychange", resume, options);
  const observer = new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    resume();
  });
  observer.observe(root);
  const resize = new ResizeObserver(resume);
  resize.observe(root);
  async function load() {
    try {
      if (mode !== 2) {
        const [lib, venue] = await Promise.all([
          import(window.labFiles["engine.js"] ?? "./engine.js"),
          identity(brand, ppv, url),
          document.fonts.load("italic 800 48px Barlow Condensed"),
          document.fonts.load("700 48px Barlow Condensed"),
        ]);
        if (!active) return;
        if (
          !canvas.getContext("webgl2", {
            alpha: true,
            antialias: true,
            preserveDrawingBuffer: true,
            powerPreference: "low-power",
          })
        )
          return fallback();
        engine =
          mode === 0
            ? lib.previous(
                canvas,
                { brand: venue, accent: venue.accent },
                [0, 0, 1, 2][tier],
                85,
                ppv,
              )
            : lib.current(canvas, venue, tier, 85, ppv);
      } else await img.decode();
      loaded = true;
      resume();
    } catch (err) {
      console.warn("Plate fallback", err.message);
      fallback();
    }
  }
  load();
  const stop = () => {
    active = false;
    cancelAnimationFrame(raf);
    controller.abort();
    observer.disconnect();
    resize.disconnect();
    release();
  };
  stop.camera = (cam) => {
    config.cam = seq[0] = cam;
    scrub = 0;
    if (slider) slider.value = 0;
    resume();
  };
  return stop;
}
