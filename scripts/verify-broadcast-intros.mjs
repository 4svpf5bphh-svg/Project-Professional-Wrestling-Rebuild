/** Verify the approved mobile encodes at the source and in dist/web. */
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFile,readdir} from "node:fs/promises";
import {resolve} from "node:path";

const root=resolve(process.argv.find(arg=>arg.startsWith("--root="))?.slice(7)??process.cwd());
const dist=process.argv.includes("--dist");
const manifestPath=resolve(root,"broadcast-intros-volume-1.json");
const publicRoot=resolve(root,dist?"dist/web":"apps/web/public");
const mediaPath=resolve(publicRoot,"cinematics/broadcast-v1");
const expected=[
 "arena-pulse","prime-time-combat","saturday-night-territory","midnight-frequency",
 "prizefight","renegade-tv","the-grand-stage","bookervision-2002","strong-style-network",
 "lucha-fiesta","premium-live","vegas-lights",
];
const filename=id=>"intro-"+id+".mp4";
const sha256=bytes=>createHash("sha256").update(bytes).digest("hex");

function inspectMp4(bytes){
 let metadata,mediaOffset;
 const boxes=new Map();
 for(let offset=0;offset<bytes.length;){
  assert.ok(offset+8<=bytes.length,"truncated MP4 header");
  const size=bytes.readUInt32BE(offset);
  assert.ok(size>=8&&offset+size<=bytes.length,"invalid MP4 box size");
  const type=bytes.toString("ascii",offset+4,offset+8);
  if(type==="moov")metadata=bytes.subarray(offset+8,offset+size);
  if(type==="mdat")mediaOffset??=offset;
  boxes.set(type,offset);
  offset+=size;
 }
 assert.equal(boxes.get("ftyp"),0,"expected MP4 file signature");
 assert.ok(metadata&&mediaOffset!==undefined&&boxes.get("moov")<mediaOffset,"expected fast-start MP4");
 const video=metadata.indexOf("avc1");
 assert.ok(video>=4&&video+32<=metadata.length,"expected H.264 video track");
 assert.ok(metadata.includes("mp4a"),"expected AAC audio track");
 return {width:metadata.readUInt16BE(video+28),height:metadata.readUInt16BE(video+30)};
}

try{
 const manifest=JSON.parse(await readFile(manifestPath,"utf8"));
 assert.equal(manifest.version,1,"expected Broadcast Experience Volume 1 manifest");
 assert.deepEqual(Object.keys(manifest.assets).sort(),expected.slice().sort(),"expected all 12 approved intros");
 const files=(await readdir(mediaPath)).sort();
 assert.deepEqual(files,expected.map(filename).sort(),"expected exactly 12 approved MP4s");
 let total=0;
 for(const id of expected){
  const entry=manifest.assets[id];
  assert.match(entry.sourceSha256,/^[0-9a-f]{64}$/,"expected verified original SHA-256");
  assert.match(entry.sha256,/^[0-9a-f]{64}$/,"expected mobile copy SHA-256");
  assert.ok(Number.isFinite(entry.durationSeconds)&&entry.durationSeconds>3,"expected duration in seconds");
  assert.ok(Number.isFinite(entry.ssim)&&entry.ssim>0&&entry.ssim<=1,"expected measured SSIM");
  const bytes=await readFile(resolve(mediaPath,filename(id)));
  assert.equal(bytes.length,entry.bytes,id+" size mismatch");
  assert.equal(sha256(bytes),entry.sha256,id+" checksum mismatch");
  const size=inspectMp4(bytes);
  assert.deepEqual(size,{width:entry.width,height:entry.height},id+" dimensions mismatch");
  assert.ok(size.width>0&&size.width*16===size.height*9,id+" must be portrait 9:16");
  total+=bytes.length;
  console.log("OK "+filename(id)+" · "+bytes.length+" bytes");
 }
 console.log("Verified 12 "+(dist?"built":"source")+" broadcast introductions · "+total+" bytes");
 const manifests=resolve(root,"docs/development/mpr10-1");
 const films=JSON.parse(await readFile(resolve(manifests,"cinematic-manifest.json"),"utf8"));
 const portraits=JSON.parse(await readFile(resolve(manifests,"promoter-manifest.json"),"utf8"));
 assert.equal(films.schema_version,1);
 assert.equal(portraits.schema_version,1);
 assert.deepEqual(films.assets.map(x=>x.file).sort(),["cinematics/five-star.mp4","cinematics/legend.mp4"]);
 assert.deepEqual(portraits.assets.map(x=>x.promoter_id).sort(),[
  "andy-quildan","delirious","jack-mercer","marcus-kane","naoki-sugabayashi",
  "salvador-lutteroth","taro-okada","tony-khan","victoria-sterling","vince-mcmahon"]);
 let ownerBytes=0;
 for(const entry of [...films.assets,...portraits.assets]){
  const isPortrait=Boolean(entry.promoter_id);
  const file=isPortrait?"branding/promoters/"+entry.promoter_id+"-portrait.webp":entry.file;
  const bytes=await readFile(resolve(publicRoot,file));
  assert.match(entry.source_sha256,/^[0-9a-f]{64}$/);
  assert.equal(bytes.length,entry.bytes,file+" byte count");
  assert.equal(sha256(bytes),entry.sha256,file+" checksum");
  if(isPortrait){
   assert.equal(entry.proposed_runtime_path,"/"+file);
   assert.equal(bytes.toString("ascii",0,4),"RIFF");
   assert.equal(bytes.toString("ascii",8,16),"WEBPVP8 ");
   assert.equal(bytes.subarray(23,26).toString("hex"),"9d012a");
   assert.deepEqual([bytes.readUInt16LE(26)&16383,bytes.readUInt16LE(28)&16383],
    [entry.width,entry.height],file+" dimensions");
   assert.deepEqual([entry.width,entry.height],[480,640]);
  }else{
   assert.equal(entry.runtime_path,"apps/web/public/"+file);
   assert.deepEqual(inspectMp4(bytes),{width:540,height:960});
  }
  ownerBytes+=bytes.length;
 }
 console.log("Verified 10 approved promoter portraits and 2 milestone films · "+ownerBytes+" bytes");
 const overlays=JSON.parse(await readFile(resolve(root,"src/ui/approved-portrait-overlays.json"),"utf8"));
 assert.equal(Object.keys(overlays).length,235,"Incomplete approved portrait registry");
 const credits=await readFile(resolve(publicRoot,"approved-portrait-credits.html"),"utf8");
 for(const [id,entry] of Object.entries(overlays)){
  assert.ok(credits.includes(`id="${id}"`),"Missing credit for "+id);
  assert.match(id,/^(?:(?:person-|ppw-manager-)[a-z0-9-]+|legend:[a-z0-9-]+:[0-9]+)$/);
  assert.match(entry.sha256,/^[0-9a-f]{64}$/);
  assert.equal(entry.path,"/assets/approved-portraits/"+id.replaceAll(":","-")+"-"+entry.sha256.slice(0,12)+".webp");
  assert.ok(entry.source&&entry.author&&entry.licence&&entry.transformation,"missing portrait provenance");
  const bytes=await readFile(resolve(publicRoot,entry.path.slice(1)));
  assert.equal(sha256(bytes),entry.sha256,"Mismatch for approved portrait "+id);
 }
 console.log("Verified "+Object.keys(overlays).length+" individually approved wrestler and Legend overlays");
}catch(error){
 console.error("Broadcast Experience Volume 1 media verification failed · "+error.message);
 process.exitCode=1;
}
