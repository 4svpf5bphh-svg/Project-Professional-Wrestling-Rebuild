import {createHash} from "node:crypto";
import {AccessChanged,requireSignedEffect} from "../db/world-access-authorization.js";
import {MAX_POSTER_INPUT_BYTES,type PpvPosterFit} from "../domain/custom-ppv-poster.js";
import {annualPosterShowId,abandonPpvPoster,authorisedPpvPoster,claimPpvPosterCleanup,completePpvPosterCleanup,
 PosterRejection,reservePpvPoster,savePpvPoster,type PosterScope} from "../db/custom-ppv-posters.js";
import type {TransactionPool} from "../db/transaction.js";
import {InvalidPpvPoster,optimisePpvPoster} from "./ppv-poster-image.js";
import type {PpvPosterStorage} from "./ppv-poster-storage.js";

const validId=(value:string|null):value is string=>!!value?.trim()&&value.length<=200;
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const headers={"cache-control":"private, no-store","x-content-type-options":"nosniff",
 "cross-origin-resource-policy":"same-origin","referrer-policy":"no-referrer"};
const json=(status:number,data:unknown)=>Response.json(data,{status,headers});

export async function handlePpvPoster(req:Request,pool:TransactionPool,session:{worldId:string;playerId:string},
 params:URLSearchParams,storage?:PpvPosterStorage){
 const action=params.get("poster"),promotionId=params.get("promotionId");
 if(!validId(promotionId))return json(400,{error:"Invalid poster promotion."});
 if(!storage)return json(503,{error:"Custom poster storage is currently unavailable."});
 const scope:PosterScope={...session,promotionId};
 try{
  if(action==="cleanup"&&req.method==="POST"){
   const assets=await claimPpvPosterCleanup(pool,scope);
   if(assets.length)await requireSignedEffect(pool);
   const removed=await Promise.all(assets.map(async id=>{
    try{await storage.delete(id);return id;}
    catch{return null;}
   }));
   const deleted=removed.filter(id=>id!==null);
   await completePpvPosterCleanup(pool,scope,deleted);
   return json(200,{removed:deleted.length,retry:assets.length-deleted.length,more:assets.length===4});
  }
  const rawYear=params.get("editionYear"),rawWeek=params.get("editionWeek"),seriesId=params.get("editionSeries");
  const planning=req.method==="POST"&&(rawYear!==null||rawWeek!==null||seriesId!==null);
  const year=Number(rawYear),week=Number(rawWeek);
  if(planning&&(!validId(seriesId)||!Number.isSafeInteger(year)||year<1||year>10000||
   !Number.isSafeInteger(week)||week<1||week>52))
   return json(400,{error:"Invalid confirmed PPV edition."});
  const edition=planning?{year,week,seriesId:seriesId!}:undefined;
  const showId=edition?annualPosterShowId(promotionId,edition):params.get("showId");
  if(!validId(showId))return json(400,{error:"Invalid premium event."});
  const event={...scope,showId,edition};
  if(action==="image"&&req.method==="GET"){
   const id=params.get("id")??"";
   if(!uuid.test(id))return json(404,{error:"Poster unavailable."});
   const bytes=await authorisedPpvPoster(pool,event,id);
   if(!bytes)return json(404,{error:"Poster unavailable."});
   await requireSignedEffect(pool);
   const content=await storage.get(id,bytes);
   return content?new Response(content,{headers:{...headers,"content-type":"image/webp","content-length":String(bytes)}}):
    json(404,{error:"Poster unavailable."});
  }
  if(req.method!=="POST"||(action!=="upload"&&action!=="remove"))return json(405,{error:"Invalid poster action."});
  const requestId=params.get("requestId")??"";
  const revision=params.get("expectedRevision"),expectedRevision=Number(revision);
  if(!uuid.test(requestId)||!revision||!/^\d+$/.test(revision)||!Number.isSafeInteger(expectedRevision))
   return json(400,{error:"Invalid poster change."});
  const edit={...event,requestId,expectedRevision};
  if(action==="remove")return json(200,await savePpvPoster(pool,edit));
  const fit=params.get("fit") as PpvPosterFit|null;
  if(fit!=="fit"&&fit!=="crop")return json(400,{error:"Choose fit or crop for this poster."});
  if(Number(req.headers.get("content-length"))>MAX_POSTER_INPUT_BYTES)
   return json(413,{error:"Choose an image up to 4 MiB."});
  const raw=Buffer.from(await req.arrayBuffer());
  if(raw.length>MAX_POSTER_INPUT_BYTES)return json(413,{error:"Choose an image up to 4 MiB."});
  const upload={...edit,contentDigest:createHash("sha256").update(raw).digest("hex")};
  const reservation=await reservePpvPoster(pool,upload,fit);
  if("result" in reservation)return json(200,reservation.result);
  const {pending}=reservation;
  let mayHaveObject=false,attached=false;
  try{
   const type=req.headers.get("content-type")?.toLowerCase()??"application/octet-stream";
   const image=await optimisePpvPoster(raw,type);
   await requireSignedEffect(pool);
   mayHaveObject=true;
   await storage.put(pending.id,image.data);
   const result=await savePpvPoster(pool,upload,{...pending,bytes:image.data.length,width:image.width,height:image.height});
   attached=result.status!=="STALE"&&result.result.poster?.id===pending.id;
   return json(200,result);
  }finally{
   // If the DB reply was lost after commit, this only touches PENDING rows.
   if(!attached)await abandonPpvPoster(pool,event,pending.id,mayHaveObject).catch(()=>{});
  }
 }catch(error){
  if(error instanceof AccessChanged)return json(401,{error:"Sign in required"});
  if(error instanceof PosterRejection)return json(error.status,{error:error.message});
  if(error instanceof InvalidPpvPoster)return json(422,{error:error.message});
  if(error instanceof Error&&error.message==="World booking deadline passed")
   return json(409,{error:"This event’s poster is locked."});
  return json(503,{error:"Poster storage is unavailable. Try again."});
 }
}
