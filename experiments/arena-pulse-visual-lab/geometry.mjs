import fs from "node:fs";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { gzipSync } from "node:zlib";
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
await MeshoptDecoder.ready;
const results = [];
for (const file of ["office", "office-packed"]) {
  const glb = fs.readFileSync(".build/" + file + ".glb");
  const start = performance.now();
  const { scene, parser } = await loader.parseAsync(
    glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.length),
    "",
  );
  let draws = 0,
    triangles = 0;
  scene.traverse((o) => {
    if (o.isMesh) {
      draws++;
      triangles +=
        (o.geometry.index?.count || o.geometry.attributes.position.count) / 3;
    }
  });
  results.push({
    file,
    bytes: glb.length,
    gzip: gzipSync(glb).length,
    meshes: draws,
    triangles,
    extensions: parser.json.extensionsRequired,
    parseMs: Math.round(performance.now() - start),
  });
}
console.log(results);
fs.writeFileSync("evidence/geometry.json", JSON.stringify(results, null, 2));
