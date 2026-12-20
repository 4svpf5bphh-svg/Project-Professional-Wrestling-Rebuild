import * as T from "three";
import { mesh, box, metal, batch, texture } from "./view.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export function arena(o, redraw) {
  const root = new T.Group(),
    ink = o.tint;
  const basic = (color, map, opts) =>
    new T.MeshBasicMaterial({
      color,
      map: map || null,
      toneMapped: false,
      ...opts,
    });
  const iron = metal(0x363746, 0.36),
    pad = metal(0x161523, 0.51, 0.16),
    paint = metal(ink, 0.28, 0.2),
    led = basic(ink),
    hot = basic("#fff6e6");
  const banner = (w, h, label, mat = false) =>
    texture(w, h, (c) => {
      const g = c.createRadialGradient(
        w * 0.5,
        h * 0.45,
        0,
        w * 0.5,
        h * 0.45,
        w * 0.53,
      );
      g.addColorStop(0, mat ? "#fffdf8" : ink);
      g.addColorStop(1, mat ? "#9696a6" : "#070419");
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      if (!mat) {
        c.fillStyle = "#0004";
        for (let i = -w; i < w; i += 22) {
          c.beginPath();
          c.moveTo(i, 0);
          c.lineTo(i + h, h);
          c.lineTo(i + h + 9, h);
          c.fill();
        }
      }
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = "italic " + h * (mat ? 0.22 : 0.56) + "px Anton";
      c.fillStyle = mat ? "#55576d" : "white";
      c.shadowColor = "#050316";
      c.shadowBlur = mat ? 0 : 15;
      c.fillText(label, w / 2, h * 0.5, w * 0.84);
      if (h > 300 && !mat) {
        c.font = "52px Anton";
        c.fillText(o.brand.toUpperCase(), w / 2, 45, w * 0.62);
      }
    });
  const wall = basic(0xffffff, banner(1024, 512, o.title.toUpperCase()));
  const apron = basic(
    0xffffff,
    banner(
      1024,
      192,
      o.brand.toUpperCase() + "   /   " + o.title.toUpperCase(),
    ),
  );
  const clock = { value: 0 };
  for (const m of [wall, apron])
    m.onBeforeCompile = (s) => {
      s.uniforms.phase = clock;
      s.fragmentShader =
        "uniform float phase;\n" +
        s.fragmentShader.replace(
          "#include <map_fragment>",
          "#include <map_fragment>\nfloat q=abs(fract(vMapUv.x*.45+vMapUv.y*.08-phase*.25)-.5);diffuseColor.rgb+=vec3(.48)*exp(-q*q*420.);",
        );
    };
  const audience = new T.TextureLoader().load("media/lab/stands.webp", redraw);
  audience.colorSpace = T.SRGBColorSpace;
  audience.wrapS = T.RepeatWrapping;
  audience.repeat.set(3, 0.5);
  audience.offset.y = 0.5;
  const stands = basic(0xd5d6fa, audience, { side: T.BackSide });
  const floor = basic(
    0xffffff,
    texture(512, 512, (c) => {
      const grad = c.createRadialGradient(256, 256, 32, 256, 256, 270);
      ["#05050a", "#363648", "#141423", "#070816"].forEach((t, i) =>
        grad.addColorStop(i / 3, t),
      );
      c.fillStyle = grad;
      c.fillRect(0, 0, 512, 512);
      c.strokeStyle = "#070815";
      for (let i = 0; i < 512; i += 26) {
        c.strokeRect(i, 0, 1, 512);
        c.strokeRect(0, i, 512, 1);
      }
    }),
  );
  mesh(root, new T.PlaneGeometry(52, 52), floor).rotation.x = -Math.PI / 2;
  mesh(
    root,
    new T.CylinderGeometry(22, 14, 7, 80, 1, true, -2.38, 4.76),
    stands,
    0,
    3.5,
    0,
  );
  box(root, pad, 0, 0.56, 0, 6.4, 1.12, 6.4);
  const canvas = basic(0xffffff, banner(768, 768, o.brand.toUpperCase(), true));
  mesh(root, new T.PlaneGeometry(6.4, 6.4), canvas, 0, 1.13, 0).rotation.x =
    -Math.PI / 2;
  const glow = basic(
    0xd2e6ff,
    texture(128, 128, (c) => {
      let g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, "white");
      g.addColorStop(0.09, "#ffffffef");
      g.addColorStop(0.3, "#7dbdff63");
      g.addColorStop(1, "#4671ff00");
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    }),
    {
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
    },
  );
  for (let j = 0; j < 4; j++) {
    const p = new T.Group();
    root.add(p);
    p.rotation.y = (j * Math.PI) / 2;
    mesh(p, new T.PlaneGeometry(6.35, 0.98), apron, 0, 0.57, 3.21);
    mesh(p, new T.CylinderGeometry(0.088, 0.1, 2.64, 14), iron, 3, 1.32, 3);
    for (let k = 0; k < 3; k++) {
      const y = 1.55 + 0.42 * k;
      const curve = new T.QuadraticBezierCurve3(
        new T.Vector3(-2.91, y, 2.91),
        new T.Vector3(0, y - 0.12, 2.91),
        new T.Vector3(2.91, y, 2.91),
      );
      mesh(
        p,
        new T.TubeGeometry(curve, 12, 0.031, 8, false),
        k === 1 ? hot : paint,
      );
      mesh(
        p,
        new RoundedBoxGeometry(0.34, 0.26, 0.34, 2, 0.065),
        pad,
        2.83,
        y,
        2.83,
      ).rotation.y = 0.78;
    }
    for (const y of [8.35, 8.77]) box(p, iron, 0, y, 5.3, 10.66, 0.075, 0.1);
    for (let i = -10; i <= 10; i++) {
      box(p, iron, i * 0.51, 8.56, 5.3, 0.041, 0.66, 0.045).rotation.z =
        i % 2 ? 0.86 : -0.86;
      box(p, pad, i * 0.51, 8.15, 5.3, 0.29, 0.34, 0.31);
      mesh(
        p,
        new T.SphereGeometry(0.109, 8, 5),
        i % 3 ? hot : led,
        i * 0.51,
        7.96,
        5.3,
      );
      mesh(p, new T.PlaneGeometry(0.92, 0.92), glow, i * 0.51, 7.96, 5.46);
    }
    for (const s of [-1, 1]) {
      box(p, pad, 4.64 * s, 0.49, 6.8, 4.22, 1, 0.24);
      box(p, led, 4.64 * s, 1, 6.8, 4.22, 0.032, 0.24);
    }
  }
  for (let j = 0; j < 4; j++)
    box(
      root,
      iron,
      -2.64,
      0.13 * (j + 1),
      4.42 - j * 0.32,
      1.03,
      0.26 * (j + 1),
      0.32,
    );
  box(root, pad, 0, 0.37, -10, 4, 0.72, 13);
  box(root, iron, 0, 0.75, -10, 3.82, 0.05, 13);
  mesh(root, new T.PlaneGeometry(12, 5.4), wall, 0, 5.2, -15);
  for (const s of [-1, 1]) {
    box(root, led, s * 1.94, 0.79, -10, 0.075, 0.03, 13);
    box(root, led, s * 2.15, 0.69, -10, 0.025, 0.14, 13);
    for (let n = 0; n < 9; n++) {
      mesh(
        root,
        new T.SphereGeometry(0.05, 6, 4),
        hot,
        2.13 * s,
        0.84,
        -5 - n * 1.2,
      );
      mesh(
        root,
        new T.PlaneGeometry(0.76, 0.76),
        glow,
        2.13 * s,
        0.85,
        -4.91 - n * 1.2,
      );
    }
    for (let i = 0; i < 7; i++) {
      const x = s * (6.45 + i * 0.93),
        h = 8.45 - i * 0.54;
      box(root, i % 2 ? iron : paint, x, h / 2, -14 + i * 0.32, 0.82, h, 0.33);
      box(root, i % 3 ? led : hot, x, h / 2, -13.81 + i * 0.32, 0.065, h, 0.08);
    }
    for (let i = 0; i < 3; i++) {
      const beam = basic(
        i === 1 ? ink : "#9cc0ff",
        texture(16, 128, (c) => {
          let g = c.createLinearGradient(0, 0, 0, 128);
          g.addColorStop(0, "#ffffff4a");
          g.addColorStop(1, "#ffffff00");
          c.fillStyle = g;
          c.fillRect(0, 0, 16, 128);
        }),
        { blending: T.AdditiveBlending, transparent: true, depthWrite: false },
      );
      const ray = mesh(
        root,
        new T.CylinderGeometry(0.045, 0.97, 12, 12, 1, true),
        beam,
        s * (5.5 + i * 1.75),
        5.9,
        -10,
      );
      ray.rotation.z = s * (0.28 + i * 0.07);
      ray.rotation.x = -2.65;
    }
  }
  const group = batch(root);
  group.userData.tick = (t) => (clock.value = t);
  return group;
}
