import shots from "./arena-shots.json" with {type:"json"};
import { promotionBrand } from "./broadcast-identity.js";
export const palettes = [
  ["Midnight Blue", "#4389ff", "#081e62", "#2553cc"],
  ["Inferno Red", "#ff443f", "#780919", "#ef1e30"],
  ["Emerald Green", "#18eca0", "#00462f", "#00bc74"],
  ["Royal Purple", "#b280ff", "#441283", "#8e49f4"],
  ["Prestige Gold", "#ffcb60", "#65400a", "#efb547"],
  ["Classic White", "#f3f7ff", "#485469", "#ffffff"],
  ["Steel and Cyan", "#35e7ff", "#173a52", "#18cdee"],
  ["Orange and Graphite", "#ff842f", "#342e30", "#ff6715"],
];
const cache = new Map();
export function load(url) {
  if (cache.has(url)) {
    const value = cache.get(url);
    cache.delete(url);
    cache.set(url, value);
    return value;
  }
  const image = new Image();
  image.src = "/arena/v1/" + url;
  const task = image
    .decode()
    .then(() => image)
    .catch((err) => {
      cache.delete(url);
      throw err;
    });
  cache.set(url, task);
  if (cache.size > 6) cache.delete(cache.keys().next().value);
  return task;
}
function surface(w = 1600, h = 900) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c.getContext("2d", { willReadFrequently: true });
}
function glow(g, x, y, r, color, alpha = 1) {
  const grad = g.createRadialGradient(x, y, 0, x, y, r);
  for (const [offset, opacity] of [
    [0, "ff"],
    [0.09, "98"],
    [0.32, "3c"],
    [1, "00"],
  ])
    grad.addColorStop(offset, color + opacity);
  g.save();
  g.globalCompositeOperation = "lighter";
  g.globalAlpha = alpha;
  g.fillStyle = grad;
  g.fillRect(x - r, y - r, 2 * r, 2 * r);
  g.restore();
}
const font = 'px "Barlow Condensed",sans-serif';
function identity(cfg, color = cfg.color) {
  const [, accent, base, rope] = palettes[color];
  return { ...cfg, accent, base, rope, mark: promotionBrand(cfg.name).mark };
}
function type(g, word, x, y, size, max, ink) {
  g.save();
  g.translate(x, y);
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  g.font = "italic 800 " + size + font;
  const text = word.toUpperCase(),
    metrics = g.measureText(text);
  g.scale(Math.min(1, max / (metrics.width + size * 0.16)), 1);
  g.fillStyle = ink;
  g.fillText(
    text,
    0,
    (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2,
  );
  g.restore();
}
function design(
  { name, event, accent, base, mark, p, eventApron, mat: matStyle },
  kind,
) {
  const apron = kind === "cloth",
    tower = kind === "tower",
    mat = kind === "canvas",
    screen = kind === "screen",
    sign = kind === "sign";
  const w = tower ? 320 : mat ? 420 : apron ? 1440 : 840,
    h = apron ? 178 : mat ? 420 : tower ? 700 : sign ? 176 : 400;
  const g = surface(w, h);
  if (mat) {
    g.fillStyle = "#fff";
    g.fillRect(0, 0, w, h);
    g.lineWidth = 10;
    g.strokeStyle = base;
    g.beginPath();
    if (matStyle === 2) g.rect(23, 98, 374, 224);
    else g.arc(210, 210, 185, 0, Math.PI * 2);
    g.stroke();
    type(g, mark, 210, 210, 196, 337, base);
    return g.canvas;
  }
  const bg = g.createLinearGradient(0, 0, w, 0);
  for (const [pos, color] of [
    [0, base],
    [0.19, base],
    [0.5, "#050916"],
    [0.81, base],
    [1, base],
  ])
    bg.addColorStop(pos, color);
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  const steel = g.createLinearGradient(0, h * 0.15, 0, h * 0.85);
  for (const [n, c] of [
    [0, "#eaf1ff"],
    [0.47, "#ffffff"],
    [0.5, "#cad7e9"],
    [1, "#f8faff"],
  ])
    steel.addColorStop(n, c);
  for (const side of [1, -1]) {
    g.save();
    if (side < 0) {
      g.translate(w, 0);
      g.scale(-1, 1);
    }
    if (!apron || p) {
      glow(g, 0, h * 0.6, w * 0.36, accent, 0.56);
      for (let i = 0; i < 6; i++) {
        g.strokeStyle = i === 2 ? "#f5faff" : accent;
        g.lineWidth = i === 3 ? w * 0.028 : w * 0.005;
        g.beginPath();
        g.moveTo(w * (0.04 * i - 0.12), h);
        g.lineTo(w * (0.04 * i - 0.035), 0);
        g.stroke();
      }
    }
    g.restore();
  }
  g.fillStyle = accent;
  for (const y of [3, h - 7]) g.fillRect(0, y, w, 4);
  if (apron || sign) {
    const lines = wrap(apron && !eventApron ? name : event, apron ? 27 : 20);
    lines.forEach((line, i) =>
      type(
        g,
        line,
        w / 2,
        h * (lines.length === 2 ? 0.29 + i * 0.42 : 0.5),
        h * (lines.length === 2 ? 0.53 : 0.81),
        w * (p ? 0.79 : 0.93),
        steel,
      ),
    );
  } else if (screen) {
    type(g, mark, w / 2, 66, 94, w * 0.6, accent);
    wrap(event, 18).forEach((line, i, lines) =>
      type(
        g,
        line,
        w / 2,
        lines.length === 1 ? 202 : 157 + i * 92,
        lines.length === 1 ? 195 : 116,
        w * 0.84,
        steel,
      ),
    );
    g.fillStyle = accent;
    g.fillRect(154, 304, w - 308, 5);
    wrap(name, 30).forEach((line, i, lines) =>
      type(
        g,
        line,
        w / 2,
        lines.length === 1 ? 348 : 334 + i * 32,
        lines.length === 1 ? 56 : 39,
        w * 0.76,
        "white",
      ),
    );
  } else {
    if (tower) {
      g.translate(w / 2, h / 2);
      g.rotate(-Math.PI / 2);
    }
    type(
      g,
      mark,
      tower ? 0 : w / 2,
      tower ? 0 : h / 2,
      tower ? 285 : 308,
      tower ? h * 0.86 : w * 0.75,
      steel,
    );
  }
  if (!apron) {
    g.fillStyle = "#00041825";
    for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1);
  }
  return g.canvas;
}
function wrap(text, limit) {
  if (text.length <= limit) return [text];
  const mid = Math.floor(text.length / 2);
  for (let i = 0; i < text.length * 0.2; i++)
    for (const j of [mid - i, mid + i])
      if (text[j] === " ") return [text.slice(0, j), text.slice(j + 1)];
  return [text.slice(0, mid), text.slice(mid)];
}
function rgb(hex) {
  return hex
    .slice(1)
    .match(/../g)
    .map((x) => parseInt(x, 16));
}
function practicals(g, accent) {
  // Only the blue lighting contribution on the isolated stage pass.
  const image = g.getImageData(0, 0, 1600, 900),
    d = image.data,
    col = rgb(accent);
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const blue = d[i + 2] - d[i];
    if (blue <= 5) continue;
    const min = d[i];
    for (let j = 0; j < 3; j++) d[i + j] = min + (blue * col[j]) / 235;
  }
  g.putImageData(image, 0, 0);
}
function ropes(g, mask, ink) {
  // Both Cycles rope silhouettes fit entirely inside this rectangle.
  const bounds = [370, 300, 990, 280];
  const m = surface(bounds[2], bounds[3]);
  m.drawImage(mask, -bounds[0], -bounds[1]);
  const alpha = m.getImageData(0, 0, bounds[2], bounds[3]).data;
  const frame = g.getImageData(...bounds),
    d = frame.data,
    col = rgb(ink);
  for (let i = 0; i < alpha.length; i += 4) {
    if (!alpha[i]) continue;
    const amount = alpha[i] / 255,
      shine = Math.max(0, d[i + 1] - 191) * 0.8;
    for (let j = 0; j < 3; j++)
      d[i + j] += amount * ((col[j] / 255 - 1) * (d[i + j] - shine));
  }
  g.putImageData(frame, bounds[0], bounds[1]);
  m.canvas.width = 1;
}
function ribbon(g, { venue, v, p, a, event, accent, mark }) {
  if (!v || !p) return;
  const y = [411, 585, 525][a] - [0, 230, 191, 0, 173, 220][venue];
  for (let x = 0; x < 1600; x += 160) {
    const height = (X) =>
      y -
      14 *
        (venue >= 3 ? (1.8 * Math.abs(X - 800)) / 800 : ((X - 800) / 800) ** 2);
    g.save();
    g.translate(x, height(x) - 7);
    g.rotate(Math.atan((height(x + 160) - height(x)) / 160));
    g.fillStyle = accent;
    g.fillRect(0, 0, 160, 11);
    g.fillStyle = "#090e1b";
    g.fillRect(0, 1, 156, 10);
    type(g, p === 2 ? event : mark, 78, 6, 12, 138, "#fff");
    g.restore();
  }
}
export async function paint(options) {
  const { venue, a, p, f } = options,
    v = venue % 3;
  const cfg = identity({ ...options, v }),
    stageIdentity = identity(cfg, options.stage),
    { accent } = identity(cfg, options.lights),
    { rope } = identity(cfg, options.ropes);
  const key = a === 2 ? "s" + v + p : ["hardcam", "ringside"][a],
    shot = shots[key];
  const plate = (k) => load(k + ".webp");
  const [stands, layer, rig, front, mask] = await Promise.all([
    load("b" + venue + a + "-" + f + ".webp"),
    plate(key),
    a && venue !== 5 ? plate("roof" + v) : null,
    a === 2 && f
      ? load("front" + v + "-" + Number(f <= 10) + ".webp")
      : null,
    a !== 2 ? load(key + ".png") : null,
    document.fonts.load('italic 800 72px "Barlow Condensed"'),
  ]);
  const g = surface();
  g.drawImage(stands, 0, 0);
  g.fillStyle = ["#32170340", "#0814282a", "#02071730"][p];
  g.fillRect(0, 0, 1600, 900);
  ribbon(g, cfg);
  if (rig) {
    g.drawImage(rig, 0, 0);
    shots["roof" + v].bulbs.forEach(([x, y], i) => {
      if (!p && i % 4) {
        g.fillStyle = "#151721";
        g.beginPath();
        g.arc(x, y, 13, 0, 7);
        g.fill();
      } else
        glow(
          g,
          x,
          y,
          p === 2 ? 106 : 58,
          p && i % 4 ? accent : "#ffe0b8",
          0.74,
        );
    });
  }
  if (v === 2 && a && p) {
    for (const x of [139, 1461]) {
      const y = a === 2 ? 167 : 209;
      g.fillStyle = "#05080d";
      g.fillRect(x - 106, y - 55, 212, 110);
      g.fillStyle = "#818594";
      for (const dx of [-86, 86]) g.fillRect(x + dx, y - 139, 2, 85);
      g.drawImage(design(stageIdentity, "screen"), x - 101, y - 50, 202, 100);
    }
  }
  if (p)
    for (let i = 0; i < (p === 2 ? 6 : 3); i++)
      glow(
        g,
        90 + i * (p === 2 ? 285 : 682),
        [115, 245, 195][a] + 72 * Math.cos(i * 3),
        p === 2 ? 348 : 225,
        accent,
        p === 2 ? 0.45 : 0.21,
      );
  if (a !== 2) {
    g.drawImage(layer, 0, 0);
    ropes(g, mask, rope);
    project(g, design(cfg, "cloth"), shot.planes[0], "cloth");
    if (!a && p && cfg.mat !== 1)
      project(g, design(cfg, "canvas"), shot.planes[2], "canvas");
  } else {
    const stage = surface();
    stage.drawImage(layer, 0, 0);
    practicals(stage, stageIdentity.accent);
    g.drawImage(stage.canvas, 0, 0);
    stage.canvas.width = 1;
    shot.planes.forEach((quad, i) =>
      project(
        g,
        design(
          stageIdentity,
          !i ? (p ? "screen" : "sign") : i % 2 ? "return" : "tower",
        ),
        quad,
        "led",
      ),
    );
    if (p) glow(g, 800, 696, 315, accent, 0.23);
    shot.bulbs.forEach(([x, y], i) =>
      glow(
        g,
        x,
        y,
        p === 2 ? 56 : 30,
        p && i % 4 !== 1 ? accent : "#ffe6b0",
        y > 525 && y < 615 ? 0.27 : 0.68,
      ),
    );
    if (front) g.drawImage(front, 0, 0);
  }
  const vignette = g.createRadialGradient(800, 425, 335, 800, 425, 1020);
  vignette.addColorStop(0, "#00000000");
  vignette.addColorStop(1, "#01030ca1");
  g.fillStyle = vignette;
  g.fillRect(0, 0, 1600, 900);
  return g.canvas;
}
// Invert the unit square -> Blender TL, TR, BR, BL homography once.
// Sample centres in the destination. Each texel is written once, regardless of DPR.
export function inverse([[x, y], [a, b], [c, d], [e, f]]) {
  const dx = x - a + c - e,
    dy = y - b + d - f,
    det = (a - c) * (f - d) - (e - c) * (b - d);
  const g = (dx * (f - d) - dy * (e - c)) / det,
    h = ((a - c) * dy - (b - d) * dx) / det;
  const u = a * (1 + g) - x,
    v = e * (1 + h) - x,
    s = b * (1 + g) - y,
    t = f * (1 + h) - y;
  return [
    t - y * h,
    x * h - v,
    v * y - x * t,
    y * g - s,
    u - x * g,
    x * s - u * y,
    s * h - t * g,
    v * g - u * h,
    u * t - s * v,
  ];
}
export function project(ctx, texture, quad, material) {
  const [a, b, c, d, e, f, g, h, i] = inverse(quad);
  const xs = quad.map((p) => p[0]),
    ys = quad.map((p) => p[1]);
  const left = Math.max(0, Math.floor(Math.min(...xs))),
    top = Math.max(0, Math.floor(Math.min(...ys)));
  const w = Math.min(ctx.canvas.width, Math.ceil(Math.max(...xs))) - left,
    H = Math.min(ctx.canvas.height, Math.ceil(Math.max(...ys))) - top;
  const pixels = ctx.getImageData(left, top, w, H),
    out = pixels.data;
  const { width, height } = texture,
    src = texture.getContext("2d").getImageData(0, 0, width, height).data;
  for (let row = 0; row < H; row++) {
    const y = top + row + 0.5;
    for (let col = 0; col < w; col++) {
      const x = left + col + 0.5,
        k = (row * w + col) * 4,
        z = g * x + h * y + i;
      const u = (x * a + b * y + c) / z,
        v = (x * d + e * y + f) / z;
      if (u < 0 || u >= 1 || v < 0 || v >= 1) continue;
      const tx = u * (width - 1),
        ty = v * (height - 1),
        X = tx | 0,
        Y = ty | 0,
        fx = tx - X,
        fy = ty - Y;
      const j = 4 * (X + width * Y),
        m = j + width * 4;
      // Modulate print with the lit skirt folds, preserve the mat's existing light.
      const gain =
        material === "cloth" ? Math.min(1.05, 0.76 + out[k + 1] * 0.008) : 1;
      for (let n = 0; n < 3; n++) {
        const ink =
          (src[j + n] * (1 - fx) + src[j + 4 + n] * fx) * (1 - fy) +
          (src[m + n] * (1 - fx) + src[m + 4 + n] * fx) * fy;
        out[k + n] =
          material === "canvas"
            ? out[k + n] * (0.54 + (0.46 * ink) / 255)
            : material === "cloth"
              ? ink * gain + out[k + n] * 0.44
              : ink * 0.91 + out[k + n] * 0.09;
      }
    }
  }
  ctx.putImageData(pixels, left, top);
  texture.width = 1;
}
