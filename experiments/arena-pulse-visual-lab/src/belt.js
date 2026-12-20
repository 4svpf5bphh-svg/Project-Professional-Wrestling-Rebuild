import { TessellateModifier } from "three/addons/modifiers/TessellateModifier.js";
import * as T from "three";
import { metal, mesh, texture, batch } from "./view.js";
const tau = Math.PI * 2;
function engraving(o, side) {
  const map = texture(side ? 512 : 1536, side ? 512 : 1536, (c, w) => {
    c.scale(w / 1000, w / 1000);
    c.translate(500, 500);
    c.fillStyle = "#17151b";
    c.fillRect(-500, -500, 1000, 1000);
    const gold = ["#ffc75a", "#e6f2ff", "#ff9866"][o.alloy],
      dark = ["#331500", "#111630", "#420d00"][o.alloy];
    const g = c.createLinearGradient(-150, -480, 150, 480);
    [gold, "#fffde0", gold, "#fff1ba", gold, "#fffade", gold].forEach((v, i) =>
      g.addColorStop(i / 6, v),
    );
    const arc = (r, width = 3, col = g) => {
      c.beginPath();
      c.arc(0, 0, r, 0, tau);
      c.lineWidth = width;
      c.strokeStyle = col;
      c.stroke();
    };
    function label(text, y, size, max = 750) {
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = size + "px Anton, sans-serif";
      c.strokeStyle = "#040305";
      c.lineWidth = 11;
      c.strokeText(text.toUpperCase(), 0, y, max);
      c.fillStyle = g;
      c.fillText(text.toUpperCase(), 0, y, max);
    }
    for (let i = 0; i < 180; i++) {
      c.rotate(tau / 180);
      c.fillStyle = i % 3 === 0 ? gold : dark;
      c.fillRect(-2, 208, 4, 310);
      c.beginPath();
      c.ellipse(0, 330, 24, 120, 0.38, 0, tau);
      c.strokeStyle = gold;
      c.lineWidth = 1.5;
      c.stroke();
    }
    c.fillStyle = dark;
    c.beginPath();
    c.arc(0, 0, 361, 0, tau);
    c.fill();
    for (const r of [466, 432, 401, 374, 362, 347, 278, 268, 252])
      arc(r, r === 362 ? 12 : 4);
    for (let i = 0; i < 36; i++) {
      c.rotate(tau / 36);
      c.fillStyle = gold;
      c.beginPath();
      for (let j = 0; j < 10; j++) {
        const a = (tau * j) / 10,
          r = j % 2 ? 7 : 17;
        c.lineTo(r * Math.sin(a), 310 - r * Math.cos(a));
      }
      c.fill();
    }
    c.fillStyle = "#101421";
    c.beginPath();
    c.arc(0, 0, 241, 0, tau);
    c.fill();
    c.strokeStyle = gold;
    c.lineWidth = 3;
    for (let i = 1; i < 6; i++) {
      c.beginPath();
      c.ellipse(0, 0, 40 * i, 238, 0, 0, tau);
      c.stroke();
      for (const sign of [-1, 1]) {
        c.beginPath();
        c.ellipse(
          0,
          sign * i * 40,
          Math.sqrt(238 ** 2 - (i * 40) ** 2),
          14,
          0,
          0,
          tau,
        );
        c.stroke();
      }
    }
    c.fillStyle = "#090910";
    c.fillRect(-222, -80, 444, 160);
    label(o.brand, 0, 132, side ? 480 : 435);
    if (!side) {
      for (const sign of [-1, 1]) {
        c.save();
        c.translate(0, sign * 205);
        c.beginPath();
        for (const [x, y] of [
          [-398, -60],
          [-304, -66],
          [0, -81],
          [304, -66],
          [398, -60],
          [366, 0],
          [394, 68],
          [0, 56],
          [-394, 68],
          [-366, 0],
        ])
          c.lineTo(x, y);
        c.closePath();
        c.lineWidth = 12;
        c.strokeStyle = g;
        c.stroke();
        c.fillStyle = "#0c0a0c";
        c.fill();
        label(sign === -1 ? o.title : o.line, -3, 98, 648);
        c.restore();
      }
    }
  });
  const bump = map.clone();
  bump.colorSpace = T.NoColorSpace;
  return metal(0xffffff, 0.34, 0.52, { map, bumpMap: bump, bumpScale: 0.012 });
}
export function belt(o) {
  const root = new T.Group(),
    gold = metal([0xffba43, 0xddeaff, 0xe68455][o.alloy], 0.21),
    rim = metal(0xfff4da, 0.16),
    black = metal(0x161017, 0.31, 0.54),
    ruby = metal([0xb60920, 0x146bf9, 0x029969][o.shape], 0.15, 0.35);
  const grain = texture(512, 512, (c) => {
    let seed = 73;
    const pixels = c.createImageData(512, 512);
    for (let i = 0; i < 512 * 512; i++) {
      seed = (seed * 16807) % 2147483647;
      const grey = Math.round((seed % 100) * 2.55);
      pixels.data[i * 4] =
        pixels.data[i * 4 + 1] =
        pixels.data[i * 4 + 2] =
          grey;
      pixels.data[i * 4 + 3] = 255;
    }
    c.putImageData(pixels, 0, 0);
  });
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
  grain.repeat.set(1.5, 1.5);
  grain.colorSpace = T.NoColorSpace;
  const leather = metal(
    [0x211c1e, 0x631924, 0x173162, 0xe6ddcb][o.strap],
    0.65,
    0.04,
    { bumpMap: grain, bumpScale: 0.022 },
  );
  function relief(group, pts, z, d, m, b = 0.03, print = false) {
    const shape = new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y)));
    const geo = new T.ExtrudeGeometry(shape, {
      depth: d,
      bevelSegments: 3,
      bevelThickness: b,
      bevelSize: b,
    });
    if (print) {
      geo.computeBoundingBox();
      const { min, max } = geo.boundingBox;
      const { position: p, uv } = geo.attributes;
      for (let i = 0; i < p.count; i++)
        uv.setXY(
          i,
          (p.getX(i) - min.x) / (max.x - min.x),
          (p.getY(i) - min.y) / (max.y - min.y),
        );
    }
    mesh(group, new TessellateModifier(0.27, 9).modify(geo), m, 0, 0, z);
  }
  const edge = [
    [-4, 0.32],
    [-3.84, 0.47],
    [-2.87, 0.5],
    [-2.73, 0.64],
    [-1.63, 0.7],
    [-1.32, 0.96],
    [-0.76, 1.06],
    [0, 1.24],
    [0.76, 1.06],
    [1.32, 0.96],
    [1.63, 0.7],
    [2.73, 0.64],
    [2.87, 0.5],
    [3.84, 0.47],
    [4, 0.32],
  ];
  relief(
    root,
    [
      ...edge,
      ...edge
        .slice()
        .reverse()
        .map(([x, y]) => [x, -y]),
    ],
    -0.12,
    0.14,
    leather,
    0.045,
  );
  const trim = new T.Group();
  root.add(trim);
  const stud = new T.SphereGeometry(1, 10, 7);
  function dot(p, x, y, z, r, m) {
    const bead = mesh(p, stud, m, x, y, z);
    bead.scale.set(r, r, r * 0.55);
    if (r < 0.03) trim.attach(bead);
  }
  for (const sign of [-1, 1]) {
    for (let i = 1; i < edge.length; i++) {
      const [x, y] = edge[i - 1],
        [a, b] = edge[i],
        n = Math.ceil(Math.hypot(x - a, y - b) * 20);
      for (let j = 0; j < n; j++)
        dot(
          root,
          x + ((a - x) * j) / n,
          sign * (y + ((b - y) * j) / n - 0.02),
          0.065,
          0.012,
          rim,
        );
    }
    for (let x = 3; x < 3.91; x += 0.24)
      for (const y of [-0.26, 0, 0.26]) {
        dot(root, x * sign, y, 0.06, 0.082, gold);
        dot(root, x * sign, y, 0.09, 0.046, sign < 0 ? black : rim);
      }
  }
  const mini = engraving(o, true);
  for (const i of [-1, 0, 1]) {
    const p = new T.Group();
    root.add(p);
    p.position.x = i * 2.22;
    if (i) p.scale.set(0.405, 0.48, 0.72);
    const form = i ? 1 : +o.shape,
      n = [12, 64, 8][form],
      pts = [];
    for (let k = 0; k < n; k++) {
      const a = (tau * (k + (form === 2 ? 0.5 : 0))) / n;
      pts.push([
        Math.sin(a) * 1.36 * (form === 0 ? 1 + 0.06 * Math.cos(4 * a) : 1),
        Math.cos(a) * (form === 0 && k === 6 ? 1.19 : 1.1),
      ]);
    }
    for (const [s, z, d, m] of [
      [1, 0.07, 0.056, gold],
      [0.955, 0.139, 0.02, black],
      [0.921, 0.165, 0.02, rim],
      [0.885, 0.19, 0.034, gold],
      [0.837, 0.23, 0.012, i ? mini : engraving(o, false)],
    ])
      relief(
        p,
        pts.map(([x, y]) => [x * s, y * s]),
        z,
        d,
        m,
        0.014,
        s === 0.837,
      );
    pts.forEach(([x, y], j) => {
      const [a, b] = pts[(j + 1) % n],
        count = Math.ceil(Math.hypot(x - a, y - b) * 13);
      for (let k = 0; k < count; k++)
        dot(
          p,
          (x + ((a - x) * k) / count) * 0.972,
          (y + ((b - y) * k) / count) * 0.972,
          0.16,
          0.026,
          rim,
        );
      if (j % (form === 1 ? 4 : 1) === 0) {
        dot(p, x * 0.88, y * 0.88, 0.24, 0.077, gold);
        mesh(
          p,
          new T.IcosahedronGeometry(0.056, 0),
          ruby,
          x * 0.88,
          y * 0.88,
          0.275,
        );
      }
    });
  }
  root.remove(trim);
  const model = batch(root);
  const details = batch(trim).children.slice();
  model.add(...details);
  model.userData.detail = (visible) => {
    for (const bead of details) bead.visible = visible;
  };
  for (const { geometry: g } of model.children) {
    const { position: p, normal: n } = g.attributes;
    for (const v of [n, p])
      for (let i = 0; i < v.count; i++) {
        const a = p.getX(i) / 4.6,
          x = v === p ? 0 : v.getX(i),
          z = v.getZ(i) + (v === p ? 4.6 : 0);
        v.setXYZ(
          i,
          x * Math.cos(a) + z * Math.sin(a),
          v.getY(i),
          z * Math.cos(a) - x * Math.sin(a) - (v === p ? 4.6 : 0),
        );
      }
  }
  return model;
}
