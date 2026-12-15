import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import {optimisePrivatePortrait} from "../src/web/private-portrait-http.js";
import {MAX_PRIVATE_PORTRAIT_INPUT,MAX_PRIVATE_PORTRAIT_BYTES} from "../src/domain/private-portrait.js";

test("private portraits decode only bounded still photos and strip metadata",async()=>{
 const png=(width:number,height:number)=>sharp({create:{width,height,channels:3,background:"#183d55"}})
  .withMetadata().png().toBuffer();
 const sample=await png(500,500);
 const webp=await optimisePrivatePortrait(sample,"image/png");
 const info=await sharp(webp).metadata();
 assert.equal(info.format,"webp");
 assert.equal(info.width,240);
 assert.equal(info.height,312);
 assert.equal(info.exif,undefined);
 assert.ok(webp.length<=MAX_PRIVATE_PORTRAIT_BYTES);
 const animated=Buffer.concat([sample.subarray(0,33),Buffer.from("000000006163544c00000000","hex"),sample.subarray(33)]);
 for(const invalid of [Buffer.from("https://example.invalid/no"),Buffer.from("<svg onload='x()'/>"),
   sample.subarray(0,50),animated,await png(95,200),await png(4097,100),await png(3000,3000),
   Buffer.alloc(MAX_PRIVATE_PORTRAIT_INPUT+1)])
  await assert.rejects(optimisePrivatePortrait(invalid,"image/png"));
 await assert.rejects(optimisePrivatePortrait(sample,"image/jpeg"));
 await assert.rejects(optimisePrivatePortrait(sample,"application/octet-stream"));
});
