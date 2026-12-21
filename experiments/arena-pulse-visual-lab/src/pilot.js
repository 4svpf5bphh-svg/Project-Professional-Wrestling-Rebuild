import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
export async function setup(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.setSize(390, 190);
  renderer.setClearColor(0x192d36);
  const camera = new T.OrthographicCamera(-195, 195, 95, -95, 1, 1000);
  camera.position.set(195, -165, 400);
  camera.lookAt(195, -95, 0);
  const [{ scene }, map] = await Promise.all([
    new GLTFLoader().loadAsync("test.glb"),
    new T.TextureLoader().loadAsync("bake.webp"),
  ]);
  map.colorSpace = T.SRGBColorSpace;
  scene.traverse((m) => {
    if (!m.isMesh) return;
    const p = m.geometry.attributes.position,
      uv = [];
    for (let i = 0; i < p.count; i++)
      uv.push(p.getX(i) / 390, 1 + p.getY(i) / 190);
    m.geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    m.material = new T.MeshBasicMaterial({ map });
  });
  const ray = new T.Raycaster();
  return {
    draw(t) {
      scene.rotation.x = 0.08 * t;
      renderer.render(scene, camera);
    },
    hit(x, y) {
      ray.setFromCamera(new T.Vector2(x / 195 - 1, 1 - y / 95), camera);
      return Number(ray.intersectObject(scene)[0]?.object.name.slice(-3));
    },
  };
}
