/** Release-only provenance gate: the actual compiled Vercel static bundle
 * must contain the SHA256-approved 47 original Legend cards and 48 portraits.
 * Source tree assets are intentionally insufficient: they can contain the
 * older Commons fallback photos, while web:build installs the approved ZIP.
 * No network access, World reads or deployment.
 */
import {readFileSync,existsSync} from "node:fs";
import {join} from "node:path";
import {inflateRawSync} from "node:zlib";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import sharp from "sharp";

const zip=readFileSync("PPW_Legends_Fixed.zip");
let end=-1;
for(let pos=zip.length-22;pos>=Math.max(0,zip.length-65557);pos--){
 if(zip.readUInt32LE(pos)===0x06054b50){end=pos;break;}
}
assert.ok(end>=0,"Approved Legends pack is not a valid ZIP");
const count=zip.readUInt16LE(end+10);
assert.equal(count,101,"Original 47 + 48 archive no longer matches the approved edition");
let cursor=zip.readUInt32LE(end+16);
const directory=new Map();
for(let i=0;i<count;i++){
 assert.equal(zip.readUInt32LE(cursor),0x02014b50);
 const method=zip.readUInt16LE(cursor+10);
 const packed=zip.readUInt32LE(cursor+20);
 const expectedSize=zip.readUInt32LE(cursor+24);
 const nameLen=zip.readUInt16LE(cursor+28),extra=zip.readUInt16LE(cursor+30);
 const comment=zip.readUInt16LE(cursor+32);
 const pointer=zip.readUInt32LE(cursor+42);
 const name=zip.subarray(cursor+46,cursor+46+nameLen).toString("utf8");
 assert.equal(method,8,"Only approved deflate archives are accepted");
 assert.ok(!directory.has(name)&&!name.includes("..")&&!name.startsWith("/"));
 const local=pointer+30+zip.readUInt16LE(pointer+26)+zip.readUInt16LE(pointer+28);
 directory.set(name,{offset:local,length:packed,size:expectedSize});
 cursor+=46+nameLen+extra+comment;
}
function entry(name){
 const item=directory.get(name);
 assert.ok(item,"Missing source pack entry: "+name);
 const result=inflateRawSync(zip.subarray(item.offset,item.offset+item.length));
 assert.equal(result.length,item.size,"Damaged source pack entry: "+name);
 return result;
}
const manifest=JSON.parse(entry("overlay/data/legend-user-artwork-manifest.json").toString("utf8"));
assert.equal(manifest.edition,"USER_SUPPLIED_LEGENDS_ARTWORK_DRAFT_2026_10_26");
assert.equal(manifest.catalogueEntries,48);
assert.equal(manifest.entries.length,47);
assert.equal(manifest.cards,47);
assert.equal(manifest.rosterPortraits,48);
const checks=new Map();
for(const row of manifest.entries){
 checks.set(row.cardAsset,row.cardSha256);
 for(const person of row.portraits)checks.set(person.asset,person.sha256);
}
assert.equal(checks.size,95,"Incomplete or duplicated original Legend artwork");
for(const [asset,sha] of checks){
 assert.match(asset,/^\/assets\/legends\/[a-z0-9-]+\.webp$/);
 assert.match(sha,/^[a-f0-9]{64}$/);
 const source=entry("overlay/apps/web/public"+asset);
 const bundled="dist/web"+asset;
 assert.ok(existsSync(bundled),"Missing Vercel built asset: "+bundled);
 const built=readFileSync(bundled);
 assert.ok(built.length>=4096,"Placeholder asset: "+asset);
 assert.equal(createHash("sha256").update(source).digest("hex"),sha,
  "Source artwork does not match owner-approved manifest: "+asset);
 assert.equal(createHash("sha256").update(built).digest("hex"),sha,
  "The actual deployable Vercel asset differs from the owner pack: "+asset);
 assert.equal(built.toString("ascii",0,4),"RIFF");
 assert.equal(built.toString("ascii",8,12),"WEBP");
}
const taz=manifest.entries.find(x=>x.id==="taz");
assert.ok(taz,"Taz is missing from the original Legends pack");
assert.equal(taz.portraits[0].sha256,
 "b3730a15591d9356a4e50610fa2af21e45b717a0f310d3d4cd8a55429e2fbc27",
 "Taz's approved in-ring image must never regress to the old sunglasses photo");
assert.ok(existsSync("dist/web/assets/legends/undertaker-immortal-card.webp"),
 "The original Undertaker pilot must remain intact");
const heenan=JSON.parse(readFileSync("data/bobby-heenan-artwork-manifest.json","utf8"));
assert.equal(heenan.status,"OWNER_APPROVED_PRIVATE_HOBBY_BUILD");
assert.equal(heenan.sourceRights,"Photographer and licence unverified; no commercial clearance asserted.");
assert.deepEqual(heenan.assets.map(asset=>asset.path),[
 "apps/web/public/assets/legends/bobby-heenan-immortal-card.webp",
 "apps/web/public/assets/legends/bobby-heenan-0-portrait.webp"
]);
for(const {path,width,height,sha256,bytes} of heenan.assets){
 for(const file of [path,path.replace(/^apps\/web\/public\//,"dist/web/")]){
  const data=readFileSync(file);
  assert.equal(data.length,bytes,file);
  assert.equal(createHash("sha256").update(data).digest("hex"),sha256,file);
  const decoded=await sharp(data).raw().toBuffer({resolveWithObject:true});
  assert.equal(decoded.info.width,width,file);
  assert.equal(decoded.info.height,height,file);
 }
}
const sw=readFileSync("dist/web/sw.js","utf8");
assert.match(sw,/ppw-static-shell-v11/);
const install=JSON.parse(readFileSync("dist/web/manifest.webmanifest","utf8"));
assert.equal(install.start_url,"/");
assert.equal(install.scope,"/");
assert.equal(install.display,"standalone");
let iconBytes=0;
for(const [file,size,purpose] of [["apple-touch-icon.png",180,null],
 ["icon-192.png",192,"any"],["icon-512.png",512,"any"],["icon-maskable.png",512,"maskable"]]){
 const bytes=readFileSync("dist/web/"+file);
 assert.equal(bytes.subarray(0,8).toString("hex"),"89504e470d0a1a0a",
  "The iPhone install must use a real PNG, not a generic P/icon fallback");
 assert.equal(bytes.readUInt32BE(16),size,file+" width");
 assert.equal(bytes.readUInt32BE(20),size,file+" height");
 assert.ok(bytes.length>2000,"PPW install icon is an empty placeholder: "+file);
 iconBytes+=bytes.length;
 assert.ok(sw.includes('"/'+file+'"'),"New PWA cache misses "+file);
 if(purpose)assert.deepEqual(install.icons.find(icon=>icon.src==="/"+file),
  {src:"/"+file,sizes:size+"x"+size,type:"image/png",purpose});
}
assert.ok(iconBytes<280_000,"PPW install icons exceed the combined local transfer budget");
for(const kind of ["match","angle"])
 assert.ok(sw.includes('"/branding/arena-pulse/weekly-'+kind+'.webp"'));
for(const file of ["ppw-intro-stage.webp","news-official-crisp.webp","news-dirt-crisp.webp"]){
 const bytes=readFileSync("dist/web/branding/"+file);
 assert.equal(bytes.toString("ascii",0,4),"RIFF",file+" has invalid WebP header");
 assert.equal(bytes.toString("ascii",8,12),"WEBP",file+" is not a real generated image");
 assert.ok(bytes.length>10000,"PPW presentation image unexpectedly tiny: "+file);
}
const approvedBrandAssets=new Map([
 ["/branding/ppw-showcase-hero.webp","2360f899774c45e59e3e9f956e0e6e5e401cef98371c96d2a7a23cbe2b1065bc"],
 ["/branding/ppw-showcase-header.webp","dc6b76bf628a4a7dd32b2734b3df18dda62a564a8c069c7f90b6c58f3222086d"],
 ["/branding/ppw-showcase-badge.webp","a24205e297e87e0d795bcd6c3629cd57d73e9a478191a7bb012bc68fb934b467"],
 ["/branding/news-official.webp","7f29dc4a176ef67182aa3ef7801917e28be9f94cf21a2db92e206ffcb180b92d"],
 ["/branding/news-dirt.webp","990e1f34a155ee9da94d4962da1b386f2844c06e1fa14bcdbe39a94a5c3f4691"],
 ["/branding/award-match.webp","470711a34170d670d9ccaf32817d94f860b42cd33cfc3cb97250fefe5917f8cf"],
 ["/branding/award-angle.webp","169137392d18c2da40962cf3775d515e4dd4b6ff0c57785a611fc0487aff4e6c"]
]);
for(const [asset,expected] of approvedBrandAssets){
 const bundled="dist/web"+asset;
 assert.ok(existsSync(bundled),"Missing owner-selected art: "+asset);
 const bytes=readFileSync(bundled);
 assert.equal(createHash("sha256").update(bytes).digest("hex"),expected,
  "The deployable PPW artwork differs from approved crop: "+asset);
 assert.equal(bytes.toString("ascii",0,4),"RIFF");
 assert.equal(bytes.toString("ascii",8,12),"WEBP");
 assert.ok(sw.includes('"' + asset + '"'),"New PWA cache misses "+asset);
}
assert.match(sw,/assets\/legends\//);
console.log("READY: deployable build contains all 95 approved original Legends assets, "+
 "including the correct Taz image, and both exact approved Bobby Heenan WebPs. "+
 "Undertaker pilot retained and iPhone cache rotated.");
