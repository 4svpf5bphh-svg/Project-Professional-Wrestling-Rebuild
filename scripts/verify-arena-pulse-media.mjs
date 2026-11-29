import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {resolve} from "node:path";
const root=resolve(process.argv.find(a=>a.startsWith("--root="))?.slice(7)??process.cwd());
const manifest=JSON.parse(await readFile(new URL("../arena-pulse-approved-media.json",import.meta.url),"utf8"));
let failed=0;
for(const [path,expected] of Object.entries(manifest)){
 try{
  const bytes=await readFile(resolve(root,path));
  const hash=createHash("sha256").update(bytes).digest("hex");
  if(bytes.length!==expected.bytes||hash!==expected.sha256)throw Error("checksum mismatch");
  console.log("OK "+path);
 }catch(e){failed++;console.error("MISSING OR INVALID "+path+" · "+e.message);}
}
if(failed){console.error(failed+" approved files missing or invalid. Do not accept Arena Pulse for release.");process.exitCode=1;}
else console.log(Object.keys(manifest).length+" approved media files verified.");
