import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { theatre } from "v3-camera";
const vec = ([x, y, z]) => new T.Vector3(x, z, -y);
export async function draw3D(canvas, cfg, brand, shot, copy) {
  const { v, p, a, m, f } = cfg;
  if (m === 0) {
    const scene = theatre(canvas, brand, [0, 2, 3][v], f, p === 2, shot);
    try {
      const stats = { ...scene.draw(1600, 900, [0, 2, 1][a]) };
      copy();
      return stats;
    } finally {
      scene.dispose();
    }
  }
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const { scene } = await loader.loadAsync(
    "art/" + (a === 2 ? "s" + v + p : "ring") + ".glb",
  );
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  try {
    renderer.setSize(1600, 900, false);
    renderer.toneMapping = T.ACESFilmicToneMapping;
    const cam = new T.PerspectiveCamera(
      (2 * Math.atan((Math.tan((shot.fov * Math.PI) / 360) * 9) / 16) * 180) /
        Math.PI,
      16 / 9,
      0.045,
      120,
    );
    cam.position.copy(vec(shot.loc));
    cam.lookAt(vec(shot.aim));
    const key = new T.DirectionalLight(0xfff4de, 2.15);
    key.position.set(4, 8, -3);
    const rim = new T.DirectionalLight(0x93c6ff, 1.8);
    rim.position.set(-3, 4, 5);
    scene.add(key, rim, new T.HemisphereLight(0xc7ddff, 0x6f7994, 1));
    for (const sign of [-1, 1]) {
      const fill = new T.PointLight(brand.accent, 80, 11);
      fill.position.set(sign * 4, 4, a === 2 ? -shot.aim[1] + 4 : 0);
      scene.add(fill);
    }
    renderer.render(scene, cam);
    copy();
    return { ...renderer.info.render };
  } finally {
    scene.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
    renderer.dispose();
    renderer.forceContextLoss();
  }
}
