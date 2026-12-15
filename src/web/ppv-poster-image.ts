import sharp from "sharp";
import {MAX_POSTER_BYTES,MAX_POSTER_INPUT_BYTES,PPV_POSTER_TYPES} from "../domain/custom-ppv-poster.js";

const MAX_PIXELS=16_000_000;
export class InvalidPpvPoster extends Error {}

function imageType(input:Buffer){
 if(input.subarray(0,3).equals(Buffer.from([0xff,0xd8,0xff])))return PPV_POSTER_TYPES[0];
 if(input.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return PPV_POSTER_TYPES[1];
 if(input.toString("ascii",0,4)==="RIFF"&&input.toString("ascii",8,12)==="WEBP")return PPV_POSTER_TYPES[2];
 return null;
}

// Some PNG decoders discard the APNG animation before reporting metadata.
function animatedPng(input:Buffer){
 for(let offset=8;offset+12<=input.length;){
  const size=input.readUInt32BE(offset),chunk=input.toString("ascii",offset+4,offset+8);
  if(chunk==="acTL")return true;
  if(chunk==="IEND")return false;
  offset+=12+size;
 }
 return false;
}

export async function decodeStill(input:Buffer,contentType:string,limit:number){
 const type=imageType(input);
 if(!type||(contentType!=="application/octet-stream"&&contentType!==type))
  throw new InvalidPpvPoster("Choose a JPEG, PNG or WebP image.");
 const image=sharp(input,{limitInputPixels:limit,failOn:"warning",animated:true});
 const metadata=await image.metadata();
 if("image/"+metadata.format!==type||!metadata.width||!metadata.height||
  metadata.width*metadata.height>limit||(metadata.pages??1)>1||
  (type==="image/png"&&animatedPng(input)))
  throw new InvalidPpvPoster("Choose a still image of up to "+limit/1_000_000+" megapixels.");
 return {image,metadata};
}

export async function optimisePpvPoster(input:Buffer,contentType:string){
 if(input.length>MAX_POSTER_INPUT_BYTES)throw new InvalidPpvPoster("Choose an image up to 4 MiB.");
 try{
  const {image}=await decodeStill(input,contentType,MAX_PIXELS);
  for(const [size,quality] of [[1200,82],[1200,66],[900,66],[640,55]] as const){
   const {data,info}=await image.clone().autoOrient()
    .resize({width:size,height:size,fit:"inside",withoutEnlargement:true})
    .webp({quality}).toBuffer({resolveWithObject:true});
   if(data.length<=MAX_POSTER_BYTES)return {data,width:info.width,height:info.height};
  }
 }catch(error){
  if(error instanceof InvalidPpvPoster)throw error;
  throw new InvalidPpvPoster("The image could not be decoded as a still JPEG, PNG or WebP within the size limits.");
 }
 throw new InvalidPpvPoster("The image could not be reduced to 300 KiB. Try a smaller image.");
}
