import shots from "./shots.json";
import { identity } from "../v3/data.mjs";
export const media = (path) => "v3/media/" + path;
export const plate = async (name) => {
  const image = new Image();
  image.src = "art/" + name + ".webp";
  await image.decode();
  return image;
};
export function surface(w = 1600, h = 900) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}
// Thin affine strips follow the four projected corners, including perspective scaling.
function project(ctx, img, [tl, tr, br, bl]) {
  ctx.save();
  ctx.beginPath();
  for (const [x, y] of [tl, tr, br, bl]) ctx.lineTo(x, y);
  ctx.clip();
  const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
  const count = 96;
  for (let i = 0; i < count; i++) {
    const t = i / count,
      l = mix(tl, bl, t),
      r = mix(tr, br, t),
      next = mix(tl, bl, t + 1 / count);
    const a = r[0] - l[0],
      b = r[1] - l[1];
    ctx.setTransform(
      a / img.width,
      b / img.width,
      next[0] - l[0],
      next[1] - l[1],
      l[0],
      l[1],
    );
    ctx.drawImage(
      img,
      0,
      t * img.height,
      img.width,
      img.height / count,
      0,
      0,
      img.width,
      1.75,
    );
  }
  ctx.restore();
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
function design(brand, cfg, kind) {
  const { p, e } = cfg,
    { name, event, logo, art, accent } = brand;
  const apron = kind === "apron",
    tower = kind === "tower",
    screen = kind === "screen";
  const c = surface(
      tower ? 352 : 1200,
      apron ? 154 : screen ? 540 : tower ? 780 : 444,
    ),
    g = c.getContext("2d"),
    w = c.width,
    h = c.height;
  const gold = e ? "#ffcf80" : "#f3f9ff";
  g.fillStyle = "#050812";
  g.fillRect(0, 0, w, h);
  if (p) {
    g.globalAlpha = apron ? 0.4 : 0.9;
    g.drawImage(art, 0, 0, w, h);
    g.globalAlpha = 1;
    const wash = g.createLinearGradient(0, 0, w, 0);
    for (const [t, col] of [
      [0, accent + "c0"],
      [0.28, "#081121ad"],
      [0.5, "#02051152"],
      [0.72, "#081121ad"],
      [1, accent + "c0"],
    ])
      wash.addColorStop(t, col);
    g.fillStyle = wash;
    g.fillRect(0, 0, w, h);
    for (let side of [1, -1]) {
      g.save();
      if (side === -1) {
        g.translate(w, 0);
        g.scale(-1, 1);
      }
      for (let i = 0; i < 6; i++) {
        const x = i * w * 0.032;
        g.beginPath();
        g.moveTo(x - w * 0.065, h);
        g.lineTo(x + w * 0.045, 0);
        g.lineWidth = i === 3 ? w * 0.017 : 3;
        g.strokeStyle = i % 2 ? gold : accent;
        g.stroke();
      }
      g.restore();
    }
    glow(g, w * 0.5, h * 0.74, w * 0.39, accent, 0.38);
  }
  const text = (str, y, size, color, max = w * 0.9) => {
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "italic 800 " + size + 'px "Barlow Condensed"';
    g.shadowColor = "#020515";
    g.shadowBlur = 12;
    g.shadowOffsetY = 6;
    g.fillStyle = color;
    g.fillText(str.toUpperCase(), w / 2, y, max);
    g.shadowBlur = g.shadowOffsetY = 0;
  };
  if (tower) {
    g.drawImage(logo, 32, 255, 288, 288);
  } else if (apron) {
    if (p) for (const x of [191, 879]) g.drawImage(logo, x, 12, 130, 130);
    text(
      p === 2 ? event : name + " Wrestling",
      h * 0.5,
      p ? 114 : 82,
      p === 2 ? gold : "#e7ebfb",
      p ? 548 : 780,
    );
  } else if (screen) {
    g.drawImage(logo, 490, 16, 220, 220);
    text(p ? event : name + " Wrestling", h * 0.59, 153, gold, 1060);
    if (p) text(name + "   /   WRESTLING", h * 0.82, 54, "#f4f7ff");
  } else {
    g.drawImage(logo, 448, 9, 304, 304);
    text(name + " Wrestling", h * 0.8, 107, "#fff");
  }
  if (p)
    for (let y = 0; y < h; y += 5) {
      g.fillStyle = "#03081336";
      g.fillRect(0, y, w, 1);
    }
  return c;
}
function drape(g, cfg, brand) {
  const { v, a, p, e } = cfg;
  if (!v || !p) return;
  const y = [411, 585, 525][a] - (v === 2 ? 191 : 230);
  for (let j = 0; j <= (v === 2 && p === 2 ? 1 : 0); j++) {
    for (let x = 0; x < 1600; x += 8) {
      const top = y - 14 * ((x - 800) / 800) ** 2 - j * 98;
      g.fillStyle = brand.accent + (p === 2 ? "94" : "44");
      g.fillRect(x, top - 8, 8, 10);
      g.fillStyle = "#e0fbff";
      g.fillRect(x, top - 8, 8, 1);
      if (x % 192 === 0) {
        g.fillStyle = "#020914";
        g.fillRect(x, top - 9, 110, 12);
        g.fillStyle = e ? "#ffe3a9" : "#d2faff";
        g.font = 'italic 800 11px "Barlow Condensed"';
        g.fillText(brand.event.toUpperCase(), x + 16, top + 1);
      }
    }
  }
}
export async function paint(cfg) {
  const { v, a, m, p, b, e, f } = cfg;
  const key = a === 2 ? "s" + v + p : ["hardcam", "ringside"][a];
  const shot = shots[key],
    rig = shots["roof" + v];
  const canvas = surface(),
    g = canvas.getContext("2d");
  const stats = {};
  // Reference stills are flattened offline. Other setups use identical source passes on demand.
  if (m === 1 && v === 1 && f === 100 && b === 0 && e === 1 && p === 2) {
    g.drawImage(await plate("still" + a), 0, 0);
    return { canvas, stats: { flat: true } };
  }
  const [brand] = await Promise.all([
    identity(b, e, media),
    document.fonts.load('italic 800 48px "Barlow Condensed"'),
  ]);
  if (m === 0 || m === 2) {
    try {
      const gl = surface();
      // Copy before disposal. forceContextLoss clears the renderer's buffer.
      const engine = await import("./engine.js");
      stats.draw = await engine.draw3D(gl, cfg, brand, shot, () =>
        g.drawImage(gl, 0, 0),
      );
      if (m === 0) return { canvas, stats };
    } catch (err) {
      if (m === 0 && v === 1 && f === 100 && !b && e && p === 2) {
        g.drawImage(await plate("archive" + a), 0, 0);
        return { canvas, stats: { archive: true } };
      }
      stats.fallback = String(err);
      g.clearRect(0, 0, 1600, 900);
    }
  }
  const [crowd, layer, roof, front] = await Promise.all([
    plate("b" + v + a + "-" + f),
    m === 2 && !stats.fallback ? canvas : plate(key),
    a ? plate("roof" + v) : null,
    a === 2 ? plate("front" + v) : null,
  ]);
  const result = surface(),
    c = result.getContext("2d");
  c.drawImage(crowd, 0, 0);
  c.fillStyle = ["#2718093b", "#00081935", "#00021347"][p];
  c.fillRect(0, 0, 1600, 900);
  drape(c, cfg, brand);
  if (roof) {
    c.drawImage(roof, 0, 0);
    for (const [i, [x, y]] of rig.bulbs.entries()) {
      if (p === 0 && i % 4) {
        c.fillStyle = "#11131b";
        c.beginPath();
        c.arc(x, y, 14, 0, 7);
        c.fill();
        continue;
      }
      glow(
        c,
        x,
        y,
        p === 2 ? 89 : 50,
        p ? (i % 4 ? brand.accent : "#ffdfab") : "#ffcc92",
        0.76,
      );
    }
  }
  if (v === 2 && a !== 0) {
    // Two hung relay screens on the upper stadium concourse.
    for (const x of [139, 1461]) {
      const y = a === 2 ? 167 : 209;
      c.fillStyle = "#05080d";
      c.fillRect(x - 106, y - 55, 212, 110);
      c.fillStyle = "#818594";
      for (const dx of [-86, 86]) c.fillRect(x + dx, y - 139, 2, 85);
      c.drawImage(
        design(brand, cfg, p ? "screen" : "return"),
        x - 101,
        y - 50,
        202,
        100,
      );
    }
  }
  if (p) {
    const h = a === 1 ? 310 : 145;
    for (let i = 0; i < (p === 2 ? 6 : 3); i++) {
      const x = 90 + i * (p === 2 ? 288 : 684);
      glow(
        c,
        x,
        h + 91 * Math.cos(i * 3),
        p === 2 ? 350 : 225,
        i % 3 || !e ? brand.accent : "#ffbc65",
        p === 2 ? 0.37 : 0.19,
      );
    }
  }
  // Change the colour of the blue practicals without tinting the audience.
  if (a === 2 && b && p) c.filter = "hue-rotate(165deg)";
  c.drawImage(layer, 0, 0);
  c.filter = "none";
  if (a < 2) {
    c.save();
    c.globalCompositeOperation = "screen";
    c.globalAlpha = p === 2 ? 0.93 : 0.79;
    const apron = design(brand, cfg, "apron");
    project(c, apron, shot.planes[0]);
    // The steps occlude the narrow return, so keep that skirt plain.
    c.restore();
    if (!a && p) {
      c.save();
      c.globalCompositeOperation = "multiply";
      c.globalAlpha = 0.51;
      project(c, brand.logo, shot.planes[2]);
      c.restore();
    }
  } else {
    shot.planes.forEach((corners, i) => {
      const kind = !i ? "screen" : p === 2 && i % 2 === 0 ? "tower" : "return";
      project(c, design(brand, cfg, kind), corners);
    });
    if (p) glow(c, 800, 690, 290, brand.accent, 0.19);
    for (const [i, [x, y]] of shot.bulbs.entries())
      glow(
        c,
        x,
        y,
        p === 2 ? 52 : 29,
        i % 4 === 1 ? "#ffd997" : brand.accent,
        y > 525 && y < 615 ? 0.24 : 0.7,
      );
    c.drawImage(front, 0, 0);
  }
  const vignette = c.createRadialGradient(800, 425, 340, 800, 425, 970);
  vignette.addColorStop(0, "#00000000");
  vignette.addColorStop(1, "#01030c8c");
  c.fillStyle = vignette;
  c.fillRect(0, 0, 1600, 900);
  return { canvas: result, stats };
}
