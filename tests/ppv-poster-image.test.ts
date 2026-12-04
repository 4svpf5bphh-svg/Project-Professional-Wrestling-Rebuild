import {randomBytes} from "node:crypto";
import {test} from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import {MAX_POSTER_BYTES,MAX_POSTER_INPUT_BYTES} from "../src/domain/custom-ppv-poster.js";
import {InvalidPpvPoster,optimisePpvPoster} from "../src/web/ppv-poster-image.js";

test("poster encoding bounds JPEG, PNG and WebP and strips source metadata",async()=>{
 const input=sharp(randomBytes(1500*1000*3),{raw:{width:1500,height:1000,channels:3}});
 const jpeg=await input.clone().withMetadata({orientation:6}).jpeg({quality:93}).toBuffer();
 const png=await sharp({create:{width:900,height:600,channels:3,background:"#bedfea"}}).png().toBuffer();
 const webp=await sharp(png).webp().toBuffer();
 for(const [bytes,type] of [[jpeg,"image/jpeg"],[png,"image/png"],[webp,"image/webp"]] as const){
  const encoded=await optimisePpvPoster(bytes,type);
  const meta=await sharp(encoded.data).metadata();
  assert.equal(meta.format,"webp");
  assert.ok(encoded.data.length<=MAX_POSTER_BYTES);
  assert.ok(Math.max(meta.width,meta.height)<=1200);
  assert.deepEqual([encoded.width,encoded.height],[meta.width,meta.height]);
  assert.equal(meta.exif,undefined);
  assert.equal(meta.icc,undefined);
  if(type==="image/jpeg")assert.ok(meta.height>meta.width);
 }
});
test("poster validation rejects deceptive, malformed, animated and oversized files",async()=>{
 const pixel=await sharp({create:{width:2,height:2,channels:3,background:"blue"}}).png().toBuffer();
 const huge=await sharp({create:{width:4001,height:4000,channels:3,background:"blue"}}).png().toBuffer();
 const apng=Buffer.concat([pixel.subarray(0,33),Buffer.from("000000006163544c00000000","hex"),pixel.subarray(33)]);
 for(const [bytes,type] of [
  [Buffer.from("<svg />"),"image/png"],[Buffer.from("<html>"),"application/octet-stream"],
  [pixel,"image/jpeg"],[pixel.subarray(0,30),"image/png"],[apng,"image/png"],[huge,"image/png"],
  [Buffer.alloc(MAX_POSTER_INPUT_BYTES+1),"image/webp"],
 ] as const)await assert.rejects(optimisePpvPoster(bytes,type),InvalidPpvPoster);
});
