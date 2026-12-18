import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const pi = Math.PI;
const point = (...xyz) => new T.Vector3(...xyz);
const unlit = (color, map) =>
  new T.MeshBasicMaterial({ color, map: map ?? null, side: T.DoubleSide });
const surface = (color, metalness = 0, roughness = 0.7) =>
  new T.MeshStandardMaterial({ color, metalness, roughness });
function paint(w, h, render) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  render(canvas.getContext("2d"), w, h);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
function generator(seed) {
  return () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}
function display(venue, wide = false) {
  const { accent, logo, event, name, art } = venue;
  return paint(1024, wide ? 158 : 480, (g, w, h) => {
    g.fillStyle = "#080e20";
    g.fillRect(0, 0, w, h);
    g.globalAlpha = 0.54;
    g.drawImage(art, 0, 0, w, h);
    g.globalAlpha = 1;
    const wash = g.createLinearGradient(0, 0, w, 0);
    [accent, "#040a1abf", "#040a1aae", "#040a1abf", accent].forEach((c, i) =>
      wash.addColorStop(i / 4, c),
    );
    g.fillStyle = wash;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5; i++) {
      g.strokeStyle = i === 1 ? "white" : accent;
      g.lineWidth = i === 3 ? 24 : 5;
      for (const side of [-1, 1]) {
        g.save();
        g.translate(side === 1 ? 0 : w, 0);
        g.scale(side, 1);
        g.beginPath();
        g.moveTo(i * 39 - 120, 0);
        g.lineTo(i * 39, h / 2);
        g.lineTo(i * 39 - 120, h);
        g.stroke();
        g.restore();
      }
    }
    if (!wide) g.drawImage(logo, 402, 8, 220, 220);
    else for (const x of [87, 809]) g.drawImage(logo, x, 15, 128, 128);
    g.textAlign = "center";
    g.shadowColor = "black";
    g.shadowBlur = 12;
    g.font = "italic 800 " + (wide ? 112 : 157) + 'px "Barlow Condensed"';
    g.fillStyle = "white";
    g.fillText(
      (wide ? name + " Wrestling" : event).toUpperCase(),
      512,
      wide ? 118 : 362,
      wide ? 604 : 800,
    );
    if (!wide) {
      g.font = '700 50px "Barlow Condensed"';
      g.fillStyle = accent;
      g.fillText(name.toUpperCase() + "   /   WRESTLING", 512, 439);
    }
    g.fillStyle = "#0002";
    for (let y = 0; y < h; y += 5) g.fillRect(0, y, w, 1);
  });
}
// Vary crowd silhouettes, clothes and reflected light independently of seat occupancy.
function audience(random, amount, hue) {
  return paint(1536, 256, (g, w, h) => {
    for (let i = 0; i < 14; i++) {
      const x = ((i + 0.5) * w) / 14,
        y = 42 + random() * 53;
      const skin = ["#e9b694", "#844d39", "#b27659", "#f8cfaf"][
        Math.floor(random() * 4)
      ];
      const shirt = [
        "#354169",
        "#20263a",
        "#ced4de",
        hue,
        "#a85145",
        "#536489",
        "#161b29",
      ][Math.floor(random() * 7)];
      const reach = random(),
        hair = random();
      g.fillStyle = "#212537";
      g.fillRect(x - 39, 143, 78, 113);
      if (random() > amount) continue;
      g.lineCap = "round";
      g.lineWidth = 15;
      for (const side of [-1, 1]) {
        g.strokeStyle = skin;
        g.beginPath();
        g.moveTo(x + side * 29, y + 57);
        g.lineTo(x + side * 45, y + (reach > 0.73 ? 28 : 95));
        g.lineTo(x + side * 39, reach > 0.73 ? y - 33 : y + 113);
        g.stroke();
      }
      g.fillStyle = shirt;
      g.beginPath();
      g.roundRect(x - 42, y + 24, 84, 155, 25);
      g.fill();
      g.fillStyle = "#fff5";
      g.fillRect(x - 22, y + 51, 44, 9);
      g.fillStyle = skin;
      g.beginPath();
      g.ellipse(x, y + 8, 19, 26, 0, 0, pi * 2);
      g.fill();
      g.fillStyle = hair > 0.77 ? "#99765d" : "#1b1520";
      g.beginPath();
      g.ellipse(x, y - 9, 21, hair * 15 + 2, 0, 0, pi * 2);
      g.fill();
      g.fillStyle = "#26183177";
      g.fillRect(x - 13, y + 5, 26, 5);
      if (reach < 0.13) {
        g.fillStyle = "white";
        g.fillRect(x + 14, y + 24, 8, 11);
      }
    }
    const shade = g.createLinearGradient(0, 0, 0, h);
    shade.addColorStop(0, "#17213f22");
    shade.addColorStop(0.45, "#0a184963");
    shade.addColorStop(1, "#030812");
    g.globalCompositeOperation = "source-atop";
    g.fillStyle = shade;
    g.fillRect(0, 0, w, h);
  });
}

export function theatre(canvas, venue, tier, fill, production) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: "low-power",
  });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(44, 1, 0.08, 95);
  const room = new T.Group(),
    ring = new T.Group();
  scene.add(room, ring);
  const batches = new Map();
  let group = room;
  function place(geometry, mat, x, y, z, rot = 0, pitch = 0) {
    geometry.rotateX(pitch);
    geometry.rotateY(rot);
    geometry.translate(x, y, z);
    if (!batches.has(mat)) batches.set(mat, []);
    batches.get(mat).push(geometry);
  }
  function flush() {
    for (const [mat, geos] of batches) {
      const merged = mergeGeometries(geos);
      group.add(new T.Mesh(merged, mat));
      for (const geo of geos) geo.dispose();
    }
    batches.clear();
  }
  const box = (m, x, y, z, w, h, d, r = 0) =>
    place(new T.BoxGeometry(w, h, d), m, x, y, z, r);
  const plane = (m, x, y, z, w, h, r = 0, pitch = 0) =>
    place(new T.PlaneGeometry(w, h), m, x, y, z, r, pitch);
  function pole(m, a, b, r, segments = 8) {
    const start = point(...a),
      end = point(...b),
      dir = end.clone().sub(start);
    const geo = new T.CylinderGeometry(r, r, dir.length(), segments);
    geo.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(point(0, 1, 0), dir.normalize()),
    );
    place(geo, m, ...start.lerp(end, 0.5).toArray());
  }
  const random = generator(4321);
  const { accent } = venue,
    grand = tier === 3;
  const dark = surface(0x202639),
    steel = surface(0x9aaaca, 0.38, 0.38),
    pads = surface(0x111525, 0.12, 0.34);
  const led = unlit(accent),
    ice = unlit("#eff6ff"),
    gold = unlit("#ffcf88");
  const screen = unlit("white", display(venue)),
    strip = unlit("white", display(venue, true));
  const height = [5.4, 8, 12, 19][tier],
    stage = [-11, -15, -20, -28][tier];
  const glowMap = paint(128, 128, (g) => {
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [pos, c] of [
      [0, "#fff"],
      [0.08, "#ffffffc0"],
      [0.26, "#ffffff38"],
      [1, "#ffffff00"],
    ])
      grad.addColorStop(pos, c);
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  });
  const lights = new Map();
  function halo(x, y, z, size, color) {
    if (!lights.has(color))
      lights.set(
        color,
        new T.SpriteMaterial({
          map: glowMap,
          color,
          transparent: true,
          blending: T.AdditiveBlending,
          depthWrite: false,
        }),
      );
    const sprite = new T.Sprite(lights.get(color));
    sprite.scale.set(size, size, 1);
    sprite.position.set(x, y, z);
    room.add(sprite);
  }
  const beams = [];
  function beam(x, y, z, dx, dy, dz, color, radius) {
    const geo = new T.CylinderGeometry(0.048, radius, 1, 20, 1, true);
    geo.translate(0, -0.5, 0);
    const mat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { hue: { value: new T.Color(color) } },
      vertexShader:
        "varying vec2 v; varying float edge;void main(){edge=abs(dot(normalMatrix*normal,normalize((modelViewMatrix*vec4(position,1.)).xyz)));v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec2 v;varying float edge;uniform vec3 hue;void main(){gl_FragColor=vec4(hue,.66*edge*pow(v.y,.98));}",
    });
    const mesh = new T.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    room.add(mesh);
    beams.push({ mesh, target: point(dx, dy, dz) });
    halo(x, y, z, 2.6, color);
  }
  const floor = surface(0x252a36, 0.15, 0.58);
  box(floor, 0, -0.15, 0, 110, 0.29, 110);
  const ceiling = height;
  const stands = [4, 9, 17, 32][tier],
    roof = height + 2.5;
  const spectators = Array.from(
    { length: 6 },
    () =>
      new T.MeshBasicMaterial({
        map: audience(random, fill / 100, accent),
        side: T.DoubleSide,
        alphaTest: 0.36,
      }),
  );
  function people(x, y, z, width, a) {
    const geo = new T.PlaneGeometry(width, 1.8);
    const u = geo.attributes.uv;
    for (let i = 0; i < u.count; i++)
      u.setX(i, u.getX(i) * Math.min(1, width / 8));
    place(geo, spectators[Math.floor(random() * 6)], x, y + 0.82, z, a);
  }
  const wall = surface(
    tier === 0 ? 0x945e46 : tier === 1 ? 0x772233 : 0x303852,
  );
  const rim = tier === 1 ? gold : led;
  const radius = 8 + stands * 0.87;
  if (!grand) box(dark, 0, roof, 0, radius * 2.5, 0.3, radius * 2.6);
  for (let i = -radius; i < radius; i += 3) {
    if (!grand) box(steel, i, roof - 0.28, 0, 0.18, 0.42, radius * 2.3);
    else pole(steel, [i, roof, -radius], [i, roof + 4, 0], 0.095);
  }
  if (!tier) {
    wall.map = paint(1024, 512, (g, w, h) => {
      for (let i = 0; i < 32; i++)
        for (let j = -1; j < 26; j++) {
          g.fillStyle = random() > 0.6 ? "#d6b8a4" : "#f8ece1";
          g.fillRect(j * 40 + (i % 2) * 20, i * 16, 39, 15);
        }
    });
    for (const d of [-1, 1]) {
      plane(strip, d * 5.92, 3.1, stage - 0.65, 4.6, 0.84);
      box(steel, d * 3.25, 2.48, stage, 0.12, 5, 0.14);
    }
  }
  if (tier < 2) {
    for (const d of [-1, 1]) {
      box(wall, d * radius, roof / 2, 0, 0.32, roof, 2 * radius + 4);
      box(wall, 0, roof / 2, d * (radius + 1), 2 * radius, roof, 0.32);
      for (let z = -radius; z < radius; z += 3) {
        box(steel, d * (radius - 0.25), roof / 2, z, 0.29, roof, 0.24);
        box(
          tier ? gold : ice,
          d * (radius - 0.26),
          roof - 2,
          z + 1.5,
          0.1,
          tier ? 0.18 : 1.36,
          2.5,
        );
        if (!tier)
          for (let j = 0; j < 5; j++)
            box(
              dark,
              d * (radius - 0.35),
              roof - 2,
              z + 0.3 + j * 0.54,
              0.1,
              1.45,
              0.05,
            );
      }
    }
  }
  for (let row = 0; row < stands; row++) {
    const r = 7.3 + row * 0.87,
      y = row * 0.39 + Math.floor(row / 7) * 0.86;
    const sectors = 20,
      span = (2 * pi) / sectors;
    for (let k = 0; k < sectors; k++) {
      const a = k * span,
        s = Math.sin(a),
        c = Math.cos(a),
        x = r * s,
        z = r * c;
      if (z < 0 && Math.abs(x) < 3 + r * 0.19) continue;
      const w = r * 2 * Math.tan(span / 2);
      box(dark, x, y - 0.26, z, w, 0.51, 1, a);
      if (row === stands - 1 && tier >= 2)
        box(wall, x + s, y + 3, z + c, w + 1, 7, 1, a);
      if (row % 7 === 0 && row) {
        plane(
          tier > 1 ? strip : wall,
          x - s * 0.56,
          y - 0.55,
          z - c * 0.56,
          w,
          1,
          a + pi,
        );
        box(rim, x - s * 0.61, y - 0.03, z - c * 0.61, w, 0.082, 0.09, a);
        pole(
          steel,
          [x - s * 0.5 - (w * c) / 2, y + 0.42, z - c * 0.5 + (w * s) / 2],
          [x - s * 0.5 + (w * c) / 2, y + 0.42, z - c * 0.5 - (w * s) / 2],
          0.04,
        );
      }
      const n = Math.ceil(w / 7.6);
      for (let j = 0; j < n; j++) {
        const u = w * ((j + 0.5) / n - 0.5);
        people(x + c * u, y, z - s * u, (w / n) * 0.96, a);
      }
      if (k % 2 === 0)
        box(
          rim,
          x + c * w * 0.48,
          y + 0.04,
          z - s * w * 0.48,
          0.09,
          0.06,
          0.38,
          a,
        );
      if (random() < 0.42)
        box(ice, x - s * 0.15, y + 1.56, z - c * 0.15, 0.066, 0.078, 0.048);
    }
  }
  // Floor seating follows the runway with a clear central aisle.
  for (const d of [-1, 1])
    for (let z = -6.5; z > stage + 2.6; z -= 5) {
      people(d * 3.05, 0, z, 4.9, pi / 2);
    }
  // Pool of overhead light on the floor and soft contact under the ring.
  const spill = new T.MeshBasicMaterial({
    map: glowMap,
    color: 0xb5c9ff,
    transparent: true,
    opacity: 0.54,
    depthWrite: false,
  });
  plane(spill, 0, 0.005, 0, 18, 18, 0, -pi / 2);
  const shadow = new T.MeshBasicMaterial({
    map: glowMap,
    color: 0x01040a,
    transparent: true,
    opacity: 1,
    depthWrite: false,
  });
  for (const d of [-1, 1]) plane(shadow, d * 3, 0.012, 0, 5, 12, 0, -pi / 2);
  // Suspended lighting trusses and vertical supports.
  const span = Math.min(16, radius - 0.5);
  for (const z of [stage + 1, -4, 4]) {
    for (const offset of [0, 0.45])
      pole(
        steel,
        [-span, height + offset, z],
        [span, height + offset, z],
        0.067,
      );
    for (let i = -Math.floor(span); i < Math.floor(span); i++)
      pole(
        steel,
        [i, height + (i % 2 === 0 ? 0 : 0.45), z],
        [i + 1, height + (i % 2 === 0 ? 0.45 : 0), z],
        0.044,
      );
    for (let x = -8; x <= 8; x += tier ? 2 : 4) {
      box(pads, x, height - 0.24, z, 0.57, 0.45, 0.6);
      box(ice, x, height - 0.48, z, 0.46, 0.08, 0.46);
      halo(x, height - 0.58, z, 2.75, tier ? accent : "#ffe1b3");
    }
  }
  const sw = [5, 8, 12, 16][tier],
    sh = sw * 0.46,
    deck = tier ? 0.77 : 0.12;
  const top = deck + 2.38 + sh;
  box(dark, 0, deck / 2, stage, sw + 4, deck, 4);
  box(pads, 0, top / 2, stage - 1, sw + 1, top + 0.32, 1);
  plane(screen, 0, top - sh / 2, stage, sw, sh);
  box(led, 0, top + 0.08, stage, sw + 0.2, 0.12, 0.15);
  for (let j = 0; j < 32; j++) {
    const x = (j / 31 - 0.5) * sw;
    if (Math.abs(x) > 1.45)
      box(
        tier === 1 ? wall : dark,
        x,
        deck + 1.16,
        stage + 0.1,
        sw / 30,
        2.32,
        0.18 + random() * 0.23,
      );
  }
  const tunnel = unlit("#04040b");
  plane(tunnel, 0, deck + 1.14, stage, 2.9, 2.28);
  const length = -stage - 4.3;
  const ramp = surface(0x526080, 0.43, 0.37);
  plane(
    ramp,
    0,
    deck / 2 + 0.035,
    stage + length / 2,
    3.7,
    Math.hypot(deck, length),
    0,
    -pi / 2 - Math.atan(deck / length),
  );
  for (const side of [-1, 1]) {
    box(led, side * 1.47, deck + 1.16, stage + 0.3, 0.09, 2.32, 0.1);
    if (tier === 1) {
      // Theatre proscenium and private boxes.
      for (let j = 0; j < 12; j++)
        pole(
          wall,
          [side * (4.3 + j * 0.24), 0, stage + 0.2],
          [side * (4.3 + j * 0.24), 8, stage + 0.2],
          0.18,
        );
      box(gold, side * 4.16, 3.85, stage + 0.35, 0.18, 7.7, 0.22);
      for (let j = 0; j < 5; j++) {
        box(wall, side * 9, 4, -10 + j * 4, 2, 1.2, 3.87);
        box(gold, side * 8, 4.6, -10 + j * 4, 0.15, 0.12, 3.88);
        people(side * 8.6, 4.25, -10 + j * 4, 3.85, pi / 2);
        pole(
          gold,
          [side * 8.15, 4, -12 + j * 4],
          [side * 8.15, roof, -12 + j * 4],
          0.09,
        );
      }
    }
    if (tier >= 2) {
      const count = production ? 7 : 3;
      for (let j = 0; j < count; j++) {
        const x = side * (sw / 2 + 0.75 + j * 1.02),
          h = top * (production ? 1.23 - j * 0.103 : 0.82 - j * 0.12),
          z = stage + j * 0.55;
        box(dark, x, h / 2, z, 0.98, h, 0.8);
        for (let n = -1; n <= 1; n++)
          box(
            n ? led : ice,
            x + n * 0.31,
            h / 2,
            z + 0.44,
            n ? 0.19 : 0.076,
            h,
            0.12,
          );
        halo(x, h, z + 0.46, 3, accent);
      }
      if (grand) {
        plane(screen, side * 17, 7, stage + 7, 10, 5, -side * 0.72);
        for (let j = 0; j < 3; j++)
          pole(
            j === 1 ? ice : led,
            [side * (1 + j), 16 - j, stage],
            [side * 20, 10 - j, stage + 9],
            0.16,
          );
        for (let j = 0; j < 9; j++)
          box(ice, side * (12 + j * 0.92), 13, stage + 6, 0.52, 0.67, 0.45);
      }
    }
    for (let i = 0; i < 24; i++) {
      const z = stage + (length * (i + 0.5)) / 24,
        y = deck * (1 - (i + 0.5) / 24);
      box(
        i % 4 === 0 ? ice : led,
        side * 1.84,
        y + 0.06,
        z,
        0.1,
        0.08,
        length / 25,
      );
      box(pads, side * 1.85, y * 0.5, z, 0.23, y + 0.03, length / 24);
      if (side === 1 && i % 2 === 0)
        box(steel, 0, y + 0.05, z, 3.5, 0.03, 0.044);
    }
    for (let i = 0; i < 5; i++) {
      box(pads, side * 5.87, 0.54, -4.6 + i * 2.3, 0.24, 1.05, 2.26);
      box(steel, side * 5.87, 1.07, -4.6 + i * 2.3, 0.25, 0.055, 2.25);
      plane(
        strip,
        side * 5.74,
        0.56,
        -4.6 + i * 2.3,
        2.25,
        0.46,
        (-side * pi) / 2,
      );
    }
    for (let z = stage + 2; z < -5; z += 2) {
      box(dark, side * 2.55, 0.46, z, 0.2, 0.91, 1.98);
      box(steel, side * 2.55, 0.97, z, 0.25, 0.06, 1.98);
      if (tier > 1)
        plane(strip, side * 2.43, 0.55, z, 1.96, 0.39, (-side * pi) / 2);
    }
    if (production || tier >= 2) {
      for (let i = 0; i < (production ? tier + 2 : 1); i++)
        beam(
          side * (1.9 + i * 1.55),
          top + 0.25,
          stage + 0.5,
          side * (7 - i * 4),
          0.4,
          -1,
          i % 2 ? accent : "#ededff",
          1.36,
        );
      for (let i = 0; i < (production ? 3 : 1); i++)
        beam(
          side * (3 + i * 2.2),
          height - 0.61,
          -4,
          -side * (1 + i * 3),
          0.5,
          2,
          i === 0 ? "#cadcff" : accent,
          1.86,
        );
    }
    if (tier > 1)
      for (let i = 0; i < 5; i++)
        box(pads, side * 6.1, height - 1 - i * 0.5, -4, 0.76, 0.45, 0.7);
    // Camera pedestals and lens barrels.
    const x = side * 4.86,
      z = -3.85;
    for (const d of [-1, 0, 1])
      pole(steel, [x, 1.4, z], [x + d * 0.4, 0, z + (d ? 0.26 : -0.38)], 0.035);
    box(pads, x, 1.54, z, 0.42, 0.41, 0.72);
    pole(steel, [x, 1.54, z + 0.37], [x, 1.54, z + 0.64], 0.12);
    box(led, x, 1.77, z, 0.1, 0.06, 0.1);
  }
  for (const d of [-1, 1]) {
    // Continuous ramp fascia, staggered footlights and speaker stacks.
    for (let i = 0; i < 4; i++) {
      box(
        pads,
        d * (sw / 2 - 0.55),
        0.32 + i * 0.57,
        stage + 1,
        0.89,
        0.55,
        0.77,
      );
      pole(
        dark,
        [d * (sw / 2 - 0.55), 0.32 + i * 0.57, stage + 1.38],
        [d * (sw / 2 - 0.55), 0.32 + i * 0.57, stage + 1.43],
        0.215,
        12,
      );
    }
    for (let z = stage + 3; z < -5; z += 2.7)
      halo(
        d * 1.9,
        (deck * (-z - 4.3)) / length + 0.11,
        z,
        1.32,
        production ? accent : "#ffe2bd",
      );
    if (tier > 1) {
      plane(strip, d * 4.12, 1.46, stage + 0.42, 4.5, 0.79);
      for (let i = 0; i < 7; i++)
        halo(
          d * (2.1 + i * 0.68),
          2.88,
          stage + 0.53,
          1.4,
          production ? "#fff4cd" : accent,
        );
    }
  }
  // A stadium has room for video wings above the floor audience and a cable roof.
  if (grand) {
    for (const side of [-1, 1]) {
      const yaw = -side * 0.77;
      const x = side * 11,
        z = -10;
      box(dark, x, 7.9, z, 8.5, 4.46, 0.42, yaw);
      plane(screen, x - side * 0.2, 7.9, z + 0.21, 8.17, 3.98, yaw);
      for (const dy of [-2.13, 2.13])
        box(gold, x - side * 0.22, 7.9 + dy, z + 0.23, 8.4, 0.09, 0.11, yaw);
      for (const dx of [-2, 2])
        pole(
          steel,
          [x + dx, 10, z + dx * side],
          [x + dx, roof, z + dx * side],
          0.065,
        );
      for (let i = -8; i < 9; i++) {
        pole(
          steel,
          [side * radius, roof - 2, i * 3],
          [0, roof + 4, i * 2],
          0.085,
        );
        if (i % 3 === 0)
          halo(side * radius * 0.83, roof - 3, i * 3, 6, "#ccedff");
      }
    }
  }
  // Camera desk with monitors.
  box(dark, -4.56, 0.42, 1.1, 1, 0.84, 2.7);
  for (let i = 0; i < 3; i++)
    box(steel, -4.55, 0.96, 0.3 + i * 0.84, 0.14, 0.33, 0.54);
  flush();
  group = ring;
  const canvasMat = surface(0xffffff);
  canvasMat.map = paint(768, 768, (g, w, h) => {
    const grad = g.createRadialGradient(384, 384, 22, 384, 384, 530);
    grad.addColorStop(0, "#e3ebff");
    grad.addColorStop(0.74, "#bccde4");
    grad.addColorStop(1, "#677993");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 32000; i++) {
      g.fillStyle = random() > 0.5 ? "#fff2" : "#0001";
      g.fillRect(random() * w, random() * h, 2, 2);
    }
    g.strokeStyle = "#2234505c";
    g.lineWidth = 4;
    g.strokeRect(10, 10, 748, 748);
    g.globalAlpha = 0.57;
    g.drawImage(venue.logo, 244, 244, 280, 280);
  });
  box(pads, 0, 0.52, 0, 6.14, 1.04, 6.14);
  for (let j = -3; j <= 3; j++) {
    box(dark, j * 1.62, 0.009, 0, 0.024, 0.016, 11.4);
    box(dark, 0, 0.009, j * 1.62, 11.4, 0.016, 0.024);
  }
  plane(canvasMat, 0, 1.05, 0, 6.12, 6.12, 0, -pi / 2);
  for (const side of [-1, 1]) {
    plane(strip, 0, 0.56, side * 3.08, 6, 0.86, side === 1 ? 0 : pi);
    plane(strip, side * 3.08, 0.56, 0, 6, 0.86, (side * pi) / 2);
    for (let n = 0; n < 3; n++) {
      const y = 1.42 + n * 0.39;
      pole(
        n === 1 ? ice : led,
        [side * 2.97, y, -2.97],
        [side * 2.97, y, 2.97],
        0.028,
      );
      pole(
        n === 1 ? ice : led,
        [-2.97, y, side * 2.97],
        [2.97, y, side * 2.97],
        0.028,
      );
    }
    for (const end of [-1, 1]) {
      const x = side * 3.09,
        z = end * 3.09;
      pole(steel, [x, 0, z], [x, 2.42, z], 0.11, 16);
      box(pads, x, 1.08, z, 0.29, 2.15, 0.29);
      box(led, x, 1.1, z + end * 0.15, 0.09, 1.9, 0.025);
      for (let n = 0; n < 3; n++) {
        const y = 1.42 + n * 0.39;
        pole(pads, [x, y, z], [side * 2.76, y, end * 2.76], 0.128, 12);
        box(
          pads,
          side * 2.83,
          y,
          end * 2.83,
          0.36,
          0.24,
          0.23,
          (side * end * pi) / 4,
        );
        pole(
          steel,
          [side * 2.8, y, end * 2.8],
          [side * 2.76, y, end * 2.76],
          0.13,
          12,
        );
      }
    }
    for (let i = 0; i < 4; i++) {
      box(
        steel,
        side * 2.58,
        0.12 * (4 - i),
        -side * (3.25 + i * 0.32),
        0.87,
        0.24 * (4 - i),
        0.315,
      );
      box(
        pads,
        side * 2.58,
        0.24 * (4 - i),
        -side * (3.25 + i * 0.32),
        0.85,
        0.025,
        0.3,
      );
    }
  }
  flush();
  scene.add(new T.HemisphereLight(0xbbd5ff, 0x424174, 1.45));
  const key = new T.DirectionalLight(0xffefe4, 1.44);
  key.position.set(2, 7, 4);
  scene.add(key);
  for (const x of [-3, 3]) {
    const light = new T.PointLight(accent, production ? 76 : 26, 14);
    light.position.set(x, 3, stage + 4);
    scene.add(light);
  }
  scene.fog = new T.FogExp2(0x0d1740, 0.012);
  function draw(width, height, angle, t = 0, layer = "all") {
    if (canvas.width !== width || canvas.height !== height)
      renderer.setSize(width, height, false);
    camera.aspect = width / height;
    const [origin, target, fov] = [
      [
        [grand ? 1.1 : 2.65, tier ? 4.5 : 3.5, 10.4],
        [0, grand ? 2.55 : 2, -1],
        grand ? 56 : 49,
      ],
      [[0, 1.57, -3.65], [0, top * 0.49, stage], 48],
      [[-1.75, 1.62, 5.55], [0.15, 1.8, -0.45], 58],
      [[-6.2, Math.min(ceiling - 1.5, 8), tier ? 12 : 9], [0, 1.72, -3], 54],
      [[tier === 1 ? 7.2 : radius * 0.66, ceiling - 1.34, 1], [0, 1, -3], 61],
      [
        [0, Math.min(ceiling - 1.52, 12), grand ? 16 : tier ? 11.7 : 9.5],
        [0, grand ? 3 : 2, -3.3],
        grand ? 61 : 52,
      ],
    ][angle];
    camera.position.set(...origin);
    camera.position.x += t * (angle === 5 ? 2 : angle === 4 ? 0.32 : 1.14);
    camera.position.z -= t * (angle === 5 ? 1.6 : 0.54);
    camera.fov = fov + Math.max(0, 1.42 - camera.aspect) * 32;
    camera.lookAt(...target);
    camera.updateProjectionMatrix();
    beams.forEach(({ mesh, target }, i) => {
      const direction = target.clone().sub(mesh.position);
      direction.x += Math.sin(i * 1.3 + t * 4) * 2.7;
      mesh.scale.y = direction.length();
      mesh.quaternion.setFromUnitVectors(
        point(0, -1, 0),
        direction.normalize(),
      );
    });
    room.visible = layer !== "ring";
    ring.visible = layer !== "room";
    renderer.setClearColor(0x03081a, layer === "ring" ? 0 : 1);
    renderer.render(scene, camera);
    return renderer.info.render;
  }
  function dispose() {
    const resources = new Set();
    scene.traverse((node) => {
      if (node.geometry) resources.add(node.geometry);
      if (node.material) {
        resources.add(node.material);
        if (node.material.map) resources.add(node.material.map);
      }
    });
    resources.forEach((resource) => resource.dispose());
    renderer.dispose();
    renderer.forceContextLoss();
  }
  return { draw, dispose };
}
