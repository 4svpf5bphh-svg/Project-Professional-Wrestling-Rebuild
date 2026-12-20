import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { TessellateModifier } from "three/addons/modifiers/TessellateModifier.js";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mesh, box, metal, batch, texture } from "./view.js";
import { belt } from "./belt.js";
const turn = Math.PI * 2;
function lathe(p, m, points) {
  return mesh(
    p,
    new T.LatheGeometry(
      points.map((a) => new T.Vector2(...a)),
      80,
    ),
    m,
  );
}
function tube(p, m, points, d) {
  return mesh(
    p,
    new T.TubeGeometry(
      new T.CatmullRomCurve3(points.map((a) => new T.Vector3(...a))),
      36,
      d,
      10,
    ),
    m,
  );
}
function print(lines, bg, ink, w = 768, h = 512) {
  return texture(w, h, (c) => {
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);
    c.fillStyle = ink;
    c.textAlign = "center";
    c.textBaseline = "middle";
    lines.forEach(([s, y, size]) => {
      c.font = size * h + "px Anton";
      c.fillText(s.toUpperCase(), w / 2, h * y, w * 0.86);
    });
    c.strokeStyle = ink;
    c.lineWidth = 5;
    c.strokeRect(16, 16, w - 32, h - 32);
  });
}
export function award(o) {
  const p = new T.Group(),
    gold = metal([0xffbf56, 0xbdd7ff, 0xe59666][o.design], 0.19),
    ebony = metal(0x14141d, 0.25, 0.33);
  const gem = metal(0x941417, 0.18, 0.28);
  for (const [y, w, h, m] of [
    [-1.2, 1.87, 0.13, gold],
    [-0.94, 1.76, 0.42, ebony],
    [-0.71, 1.62, 0.044, gold],
  ]) {
    mesh(p, new RoundedBoxGeometry(w, h, w * 0.73, 3, 0.04), m, 0, y, 0);
  }
  const name = print(
    [
      [o.label, 0.32, 0.31],
      [o.line, 0.7, 0.25],
    ],
    "#f4c378",
    "#211203",
    1024,
    248,
  );
  mesh(
    p,
    new T.PlaneGeometry(1.29, 0.307),
    metal(0xffffff, 0.29, 0.62, { map: name }),
    0,
    -0.94,
    0.65,
  );
  lathe(p, gold, [
    [0, -0.68],
    [0.57, -0.68],
    [0.57, -0.61],
    [0.38, -0.59],
    [0.28, -0.51],
    [0.15, -0.36],
    [0.11, -0.17],
    [0.19, -0.12],
    [0.19, -0.05],
    [0, -0.05],
  ]);
  if (o.design === 0) {
    lathe(p, gold, [
      [0, -0.1],
      [0.22, -0.1],
      [0.46, 0.03],
      [0.58, 0.22],
      [0.7, 0.68],
      [0.78, 0.91],
      [0.8, 0.95],
      [0.8, 1.01],
      [0.74, 1.01],
      [0.72, 0.93],
      [0.52, 0.26],
      [0.34, 0.09],
      [0, 0.04],
    ]);
    for (let s of [-1, 1])
      tube(
        p,
        gold,
        [
          [s * 0.55, 0.17, 0],
          [s * 0.97, 0.52, 0],
          [s * 1.05, 0.88, 0],
          [s * 0.72, 0.82, 0],
        ],
        0.052,
      );
    for (let j = 0; j < 48; j++) {
      let a = (j * turn) / 48;
      mesh(
        p,
        new T.SphereGeometry(0.024, 8, 5),
        gold,
        0.755 * Math.sin(a),
        0.86,
        0.755 * Math.cos(a),
      );
    }
    mesh(p, new T.TorusGeometry(0.229, 0.027, 10, 48), gold, 0, 0.53, 0.656);
    mesh(
      p,
      new T.CylinderGeometry(0.22, 0.22, 0.065, 48),
      ebony,
      0,
      0.53,
      0.646,
    ).rotation.x = Math.PI / 2;
    mesh(
      p,
      new T.PlaneGeometry(0.315, 0.19),
      metal(0xfff4d9, 0.29, 0.44, {
        map: print([["PPW", 0.5, 0.67]], "#101018", "#ffce70"),
      }),
      0,
      0.53,
      0.682,
    );
  } else {
    const sides = o.design === 1 ? 8 : 5;
    for (const [scale, z, m] of [
      [1, 0, gold],
      [0.88, 0.07, ebony],
      [0.76, 0.12, gold],
    ]) {
      const pts = Array.from({ length: sides * 2 }, (_, j) => {
        const r = scale * (j % 2 ? 0.46 : 0.85),
          a = (turn * j) / (sides * 2);
        return new T.Vector2(r * Math.sin(a), r * Math.cos(a));
      });
      mesh(
        p,
        new T.ExtrudeGeometry(new T.Shape(pts), {
          depth: 0.07,
          bevelSize: 0.021,
          bevelThickness: 0.025,
          bevelSegments: 3,
        }),
        m,
        0,
        0.43,
        z,
      );
    }
    mesh(p, new T.IcosahedronGeometry(0.29, 2), gem, 0, 0.43, 0.16);
    for (let s of [-1, 1])
      for (let i = 0; i < 12; i++) {
        const a = i * 0.145;
        mesh(
          p,
          new T.SphereGeometry(1, 12, 7),
          gold,
          s * (0.26 + 0.75 * Math.sin(a)),
          0.45 - 0.91 * Math.cos(a),
          0,
        ).scale.set(0.077, 0.145, 0.032);
      }
  }
  return batch(p);
}
export function merch(o, redraw) {
  if (o.item === 2)
    return belt({
      brand: o.brand,
      title: "World",
      line: "Champion",
      shape: o.index,
      alloy: o.index,
      strap: o.index,
    });
  const p = new T.Group(),
    gold = metal(0xffc561, 0.26),
    cloth = metal(o.color, 0.86, 0.01);
  const map = new T.TextureLoader().load(
    "media/lab/" + o.source + "-emblem.svg",
    redraw,
  );
  map.colorSpace = T.SRGBColorSpace;
  const decal = metal(0xffffff, 0.6, 0.02, {
    map,
    transparent: true,
    depthWrite: false,
  });
  const text = metal(0xffffff, 0.55, 0.08, {
    map: print([[o.brand, 0.49, 0.62]], o.color, "#fff6dc", 768, 180),
  });
  if (o.item === 0) {
    const points = [
      [-0.37, 1.15],
      [-0.86, 1.02],
      [-1.44, 0.38],
      [-0.99, 0.04],
      [-0.74, 0.31],
      [-0.79, -1.21],
      [0.79, -1.21],
      [0.74, 0.31],
      [0.99, 0.04],
      [1.44, 0.38],
      [0.86, 1.02],
      [0.37, 1.15],
    ];
    const shape = new T.Shape(points.map((q) => new T.Vector2(...q)));
    shape.quadraticCurveTo(0, 0.64, -0.37, 1.15);
    const g = new T.ExtrudeGeometry(shape, {
      depth: 0.089,
      bevelSegments: 5,
      bevelThickness: 0.044,
      bevelSize: 0.028,
    });
    // Drape the shell, seams and both print layers with the same displacement.
    const drape = (g, dy = 0) => {
      const v = g.attributes.position;
      for (let i = 0; i < v.count; i++) {
        const x = v.getX(i),
          y = v.getY(i) + dy,
          t = v.getZ(i);
        const edge = Math.min(1, Math.abs(x) * 1.55);
        const fold =
          0.024 * Math.sin(18 * x + 2 * y + Math.sin(y * 4)) +
          0.008 * Math.cos(37 * x + 3 * y);
        const hem =
          0.032 * Math.sin(x * 10) * Math.pow(Math.max(0, -y) / 1.22, 3);
        v.setXYZ(
          i,
          x,
          y + hem,
          t +
            fold * (edge + 0.35) +
            0.12 * Math.cos(1.82 * x) +
            0.014 * Math.sin(11 * y - 5 * x),
        );
      }
      g.computeVertexNormals();
      return g;
    };
    const knit = texture(128, 128, (c) => {
      c.fillStyle = "#808080";
      c.fillRect(0, 0, 128, 128);
      c.fillStyle = "#bbb";
      for (let y = 0; y < 128; y += 4)
        for (let x = 0; x < 128; x += 4) c.fillRect(x, y, 2, 3);
    });
    knit.wrapS = knit.wrapT = T.RepeatWrapping;
    knit.repeat.set(3, 3);
    knit.colorSpace = T.NoColorSpace;
    cloth.bumpMap = knit;
    cloth.bumpScale = 0.003;
    mesh(
      p,
      drape(mergeVertices(new TessellateModifier(0.082, 11).modify(g))),
      cloth,
    );
    const seam = (points, m, d) => {
      const o = tube(p, m, points, d);
      drape(o.geometry);
    };
    seam(
      [
        [-0.385, 1.15, 0.14],
        [0, 0.893, 0.14],
        [0.385, 1.15, 0.14],
      ],
      cloth,
      0.044,
    );
    seam(
      [
        [-0.397, 1.12, 0.151],
        [0, 0.854, 0.151],
        [0.397, 1.12, 0.151],
      ],
      gold,
      0.009,
    );
    for (const s of [-1, 1]) {
      for (const offset of [0, 0.048])
        seam(
          [
            [s * (1.4 - offset), 0.437 + offset, 0.142],
            [s * (1.18 - offset), 0.27 + offset, 0.142],
            [s * (0.955 - offset), 0.105 + offset, 0.142],
          ],
          gold,
          0.014,
        );
      seam(
        [
          [s * 0.809, 1, 0.129],
          [s * 0.715, 0.68, 0.135],
          [s * 0.76, 0.31, 0.14],
        ],
        cloth,
        0.015,
      );
    }
    seam(
      [
        [-0.79, -1.16, 0.13],
        [0, -1.16, 0.13],
        [0.79, -1.16, 0.13],
      ],
      cloth,
      0.018,
    );
    mesh(p, drape(new T.PlaneGeometry(1, 1, 42, 42), 0.24), decal, 0, 0, 0.152);
    mesh(
      p,
      drape(new T.PlaneGeometry(1.02, 0.245, 42, 14), -0.43),
      text,
      0,
      0,
      0.15,
    );
  } else if (o.item === 1) {
    const crown = [
      [1.08, -0.42],
      [1.1, 0.02],
      [1.02, 0.48],
      [0.81, 0.75],
      [0.42, 0.91],
      [0, 0.95],
    ];
    lathe(p, cloth, crown);
    for (let i = 0; i < 6; i++) {
      const a = (i * turn) / 6 + 0.52;
      tube(
        p,
        cloth,
        crown.map(([r, y]) => [r * Math.sin(a), y, r * Math.cos(a)]),
        0.017,
      );
    }
    mesh(p, new T.SphereGeometry(0.079), cloth, 0, 0.96, 0);
    mesh(p, new T.SphereGeometry(1, 48, 16), cloth, 0, -0.41, 0.97).scale.set(
      1.08,
      0.066,
      0.93,
    );
    const patch = new T.PlaneGeometry(0.71, 0.71, 24, 24);
    const pos = patch.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i) + 0.12;
      const radius = 1.1 - (y < 0.02 ? (0.02 - y) * 0.046 : (y - 0.02) * 0.174);
      pos.setXYZ(i, x, y, Math.sqrt(radius * radius - x * x) + 0.008);
    }
    patch.computeVertexNormals();
    mesh(p, patch, decal);
  } else if (o.item === 3) {
    box(p, gold, 0, 0, 0, 1.91, 2.66, 0.1);
    const poster = new T.TextureLoader().load(
      "media/lab/" +
        ["the-grand-stage", "midnight-frequency", "prizefight"][o.index] +
        ".jpg",
      redraw,
    );
    poster.colorSpace = T.SRGBColorSpace;
    mesh(
      p,
      new T.PlaneGeometry(1.84, 2.58),
      metal(0xffffff, 0.49, 0.06, { map: poster }),
      0,
      0,
      0.055,
    );
    mesh(p, new T.PlaneGeometry(1.5, 1.5), decal, 0, 0.18, 0.07);
    mesh(p, new T.PlaneGeometry(1.66, 0.4), text, 0, -0.92, 0.08);
  } else {
    mesh(p, new T.CylinderGeometry(1.13, 1.13, 0.14, 96), gold).rotation.x =
      Math.PI / 2;
    mesh(p, new T.CylinderGeometry(1, 1, 0.15, 96), cloth).rotation.x =
      Math.PI / 2;
    mesh(p, new T.PlaneGeometry(1.28, 1.28), decal, 0, 0.16, 0.099);
    mesh(p, new T.PlaneGeometry(1.21, 0.28), text, 0, -0.54, 0.101);
    for (let i = 0; i < 60; i++)
      mesh(
        p,
        new T.SphereGeometry(0.037, 8, 6),
        gold,
        1.069 * Math.sin((i * turn) / 60),
        1.069 * Math.cos((i * turn) / 60),
        0.07,
      );
  }
  return batch(p);
}
