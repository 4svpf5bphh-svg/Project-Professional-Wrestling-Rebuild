/** Verify exact owner-approved media at both the source and built release.
 * The normal development build retains fallbacks; the production build must
 * refuse missing or substituted artwork and films. No network/DB access. */
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {resolve} from "node:path";
import assert from "node:assert/strict";
const root=resolve(process.argv.find(a=>a.startsWith("--root="))?.slice(7)??process.cwd());
const dist=process.argv.includes("--dist");
const manifest=JSON.parse(await readFile(new URL("../arena-pulse-approved-media.json",import.meta.url),"utf8"));
assert.equal(Object.keys(manifest).length,39,"The approved collection must contain six films and 33 graphics");
const checks=Object.entries(manifest).map(([path,expected])=>{
 assert.match(path,/^apps\/web\/public\/(cinematics\/[a-z-]+\.mp4|branding\/arena-pulse\/(?:legacy\/)?[a-z-]+\.webp)$/);
 assert.match(expected.sha256,/^[0-9a-f]{64}$/);
 assert.ok(Number.isSafeInteger(expected.bytes)&&expected.bytes>0);
 return [dist?path.replace("apps/web/public/","dist/web/"):path,expected];
});
if(dist){
 for(const [source,alias] of [["wire","news-official-crisp"],["dirt","news-dirt-crisp"]]){
  checks.push(["dist/web/branding/"+alias+".webp",manifest["apps/web/public/branding/arena-pulse/"+source+".webp"]]);
 }
}
let failed=0;
for(const [path,expected] of checks){
 try{
  const bytes=await readFile(resolve(root,path));
  const hash=createHash("sha256").update(bytes).digest("hex");
  assert.equal(bytes.length,expected.bytes,"size mismatch");
  assert.equal(hash,expected.sha256,"checksum mismatch");
  if(path.endsWith(".webp")){
   assert.equal(bytes.toString("ascii",0,4),"RIFF");
   assert.equal(bytes.toString("ascii",8,12),"WEBP");
  }else assert.equal(bytes.toString("ascii",4,8),"ftyp");
  console.log("OK "+path);
 }catch(e){failed++;console.error("MISSING OR INVALID "+path+" · "+e.message);}
}
if(failed){console.error(failed+" approved files missing or invalid. Arena Pulse is not releasable.");process.exitCode=1;}
else console.log(checks.length+" approved "+(dist?"built":"source")+" media files verified.");
