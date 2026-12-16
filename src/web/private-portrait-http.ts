import {readPrivatePortrait,savePrivatePortrait} from "../db/private-portraits.js";
import type {TransactionPool} from "../db/transaction.js";
import {AccessChanged} from "../db/world-access-authorization.js";
import {MAX_PRIVATE_PORTRAIT_BYTES,MAX_PRIVATE_PORTRAIT_INPUT} from "../domain/private-portrait.js";
import {PPV_POSTER_TYPES} from "../domain/custom-ppv-poster.js";
import {decodeStill} from "./ppv-poster-image.js";
import {legendPortraitSource} from "../ui/legend-portrait-assets.js";

const headers={"cache-control":"private, no-store","x-content-type-options":"nosniff",
 "cross-origin-resource-policy":"same-origin","referrer-policy":"no-referrer"};
const fail=(status:number,error:string)=>Response.json({error},{status,headers});

export async function optimisePrivatePortrait(input:Buffer,type:string){
 if(!input.length||input.length>MAX_PRIVATE_PORTRAIT_INPUT||!PPV_POSTER_TYPES.some(t=>t===type))
  throw Error("Invalid portrait");
 const {image,metadata}=await decodeStill(input,type,8_000_000);
 if(Math.min(metadata.width,metadata.height)<96||Math.max(metadata.width,metadata.height)>4096)
  throw Error("Invalid dimensions");
 const fitted=image.autoOrient().resize(240,312,{fit:"cover",position:"north",withoutEnlargement:true});
 for(const quality of [78,65,52]){
  const thumbnail=await fitted.clone().webp({quality}).toBuffer();
  if(thumbnail.length<=MAX_PRIVATE_PORTRAIT_BYTES)return thumbnail;
 }
 throw Error("Portrait too large");
}

export async function handlePrivatePortrait(req:Request,pool:TransactionPool,
 session:{worldId:string;playerId:string},params:URLSearchParams){
 const action=params.get("portrait"),promotionId=params.get("promotionId"),personId=params.get("personId");
 if(params.get("worldId")!==session.worldId||!promotionId||!personId||promotionId.length>200||personId.length>200||
  legendPortraitSource(personId))return fail(404,"Portrait unavailable.");
 const scope={...session,promotionId,personId};
 if(req.method==="GET"&&action==="image"){
  const image=await readPrivatePortrait(pool,scope);
  return image?new Response(Uint8Array.from(image),{headers:{...headers,"content-type":"image/webp"}}):
   fail(404,"Portrait unavailable.");
 }
 const requestId=req.headers.get("x-ppw-request-id"),expectedRevision=Number(params.get("revision"));
 if(req.method!=="POST"||!["upload","remove"].includes(action??"")||!requestId||requestId.length>200||
  !params.has("revision")||!Number.isSafeInteger(expectedRevision)||expectedRevision<0)return fail(400,"Invalid portrait request.");
 let image:Buffer|null=null;
 if(action==="upload"){
  if(Number(req.headers.get("content-length"))>MAX_PRIVATE_PORTRAIT_INPUT)return fail(413,"Choose an image up to 2 MiB.");
  try{image=await optimisePrivatePortrait(Buffer.from(await req.arrayBuffer()),req.headers.get("content-type")??"");}
  catch(error){
   if(error instanceof Error&&error.message==="Portrait too large")return fail(413,"This photo still exceeds the 48 KiB portrait limit after compression. Crop the face more closely or use a less detailed image.");
   return fail(400,"Use a still JPEG, PNG or WebP, 96–4096 px per side, up to 8 megapixels and 2 MiB.");
  }
 }
 try{
  const result=await savePrivatePortrait(pool,{...scope,expectedRevision,requestId},image);
  if(result.status==="STALE")return fail(409,"Refresh the dossier before editing this portrait.");
  return Response.json(result,{headers});
 }catch(error){
  if(error instanceof AccessChanged)throw error;
  if(error instanceof Error&&error.message==="Portrait slots full")return fail(409,"Remove a private portrait to free one of your 16 slots.");
  return fail(403,"Only the current manager of contracted talent can edit a portrait during open booking.");
 }
}
