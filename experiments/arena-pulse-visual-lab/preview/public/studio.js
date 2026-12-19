const width = 1920,
  height = 1080;
async function pixels(src) {
  const img = new Image();
  img.src = "media/" + src;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  return g.getImageData(0, 0, width, height).data;
}
function stamp(key, org, event, type) {
  const c = document.createElement("canvas");
  c.width = c.height = 1024;
  const g = c.getContext("2d", { willReadFrequently: true });
  const words = org.toUpperCase().split(/\s+/);
  const monogram =
    ["CP", "AW", "PPW"][type] ||
    (words.length > 1 ? words.map((w) => w[0]).join("") : words[0]).slice(0, 3);
  function text(t, x, y, w, h, slant = 0) {
    g.save();
    g.font = "200px Anton, Impact, sans-serif";
    g.fillStyle = "#fff";
    g.translate(x, y);
    g.transform(1, 0, -slant, 1, 0, 0);
    t = t.toUpperCase();
    const m = g.measureText(t);
    const top = m.actualBoundingBoxAscent,
      bottom = m.actualBoundingBoxDescent;
    g.scale(w / m.width, h / (top + bottom));
    g.fillText(t, -m.width / 2, (top - bottom) / 2);
    g.restore();
  }
  function mark(x, y, w, h) {
    text(monogram, x, y, w, h, type === 0 ? 0 : (0.13 * w) / h);
    g.save();
    g.translate(x, y);
    g.scale(w, h);
    g.fillStyle = "white";
    g.beginPath();
    if (type === 0) {
      g.moveTo(-0.45, -0.63);
      g.lineTo(-0.59, -1.06);
      g.lineTo(-0.24, -0.83);
      g.lineTo(0, -1.18);
      g.lineTo(0.24, -0.83);
      g.lineTo(0.59, -1.06);
      g.lineTo(0.45, -0.63);
    } else {
      g.moveTo(-0.57, 0.79);
      g.lineTo(0.51, 0.61);
      g.lineTo(-0.11, 0.87);
    }
    g.fill();
    g.restore();
  }
  if (key === 1) {
    mark(512, 263, 223, 157);
    text(
      event,
      512,
      565,
      Math.min(793, 102 * event.length),
      event.length > 13 ? 239 : 324,
      0.08,
    );
    text(org, 512, 828, Math.min(560, 26 * org.length), 66);
  } else if (key === 2) mark(512, 542, 707, 80);
  else if (key === 3 || key === 4) {
    mark(132, 510, 145, 383);
    mark(892, 510, 145, 383);
    text(event, 512, 496, 495, 623, 0.029);
  } else if (key === 5) mark(512, 511, 410, 163);
  else mark(512, 524, 685, 417);
  return g.getImageData(0, 0, 1024, 1024).data;
}
const palettes = {
  red: [1, 0.08, 0.025],
  blue: [0.08, 0.55, 1],
  gold: [1, 0.735, 0.205],
  violet: [0.74, 0.16, 1],
};
export async function createStudio(target) {
  const [clean, map] = await Promise.all([
    pixels("Clean.webp"),
    pixels("surfaces.png"),
    document.fonts.load("40px Anton"),
  ]);
  const g = target.getContext("2d"),
    out = g.createImageData(width, height);
  return (org, event, tone, type) => {
    const stencils = Array.from({ length: 6 }, (_, i) =>
      stamp(i + 1, org, event, type),
    );
    const rgb = palettes[tone],
      data = out.data;
    for (let p = 0; p < clean.length; p += 4) {
      const code = map[p + 2],
        id = code >> 4;
      const u = map[p] * 4 + ((code >> 2) & 3),
        v = map[p + 1] * 4 + (code & 3);
      const alpha = id ? stencils[id - 1][(v * 1024 + u) * 4 + 3] / 255 : 0;
      const r = clean[p],
        green = clean[p + 1],
        b = clean[p + 2];
      const red = Math.max(0, r - 0.53 * green - 0.47 * b);
      const k =
        id === 1 || id === 2 || id === 4 || id === 6
          ? 1
          : Math.min(1, red / 62) * 0.92;
      const illumination =
        id === 5 ? 0.52 : id === 4 ? 0.72 : id === 6 ? 0.78 : 1;
      const white =
        illumination * (252 - 34 * (v / 1024) + ((p * 17) % 89) / 9);
      for (let i = 0; i < 3; i++) {
        const base = clean[p + i] + k * red * (rgb[i] - palettes.red[i]);
        data[p + i] =
          base + alpha * (id === 5 ? -base * 0.52 : white - base * 0.89);
      }
      data[p + 3] = 255;
    }
    g.putImageData(out, 0, 0);
  };
}
