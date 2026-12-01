import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const manifest=JSON.parse(await readFile(new URL("../PPW-V22.2-belts-manifest.json",import.meta.url),"utf8"));
assert.equal(manifest.length,4);
for(const file of manifest){
 const path=process.argv.includes("--dist")?file.path.replace("apps/web/public/","dist/web/"):file.path;
 const bytes=await readFile(new URL("../"+path,import.meta.url));
 assert.equal(bytes.length,file.bytes,path);
 assert.equal(createHash("sha256").update(bytes).digest("hex"),file.sha256,path);
 assert.equal(bytes.toString("ascii",0,4),"RIFF",path);
 assert.equal(bytes.toString("ascii",8,12),"WEBP",path);
 console.log("OK "+path);
}
console.log("Four V22.2 championship assets verified.");
