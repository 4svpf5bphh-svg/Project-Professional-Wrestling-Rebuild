import {getVercelOidcToken} from "@vercel/oidc";
import {BlobNotFoundError,del,get,put} from "@vercel/blob";

export interface PpvPosterStorage {
 put(id:string,data:Buffer):Promise<void>;
 get(id:string,bytes:number):Promise<ReadableStream<Uint8Array>|null>;
 delete(id:string):Promise<void>;
}

const objectPath=(id:string)=>"ppw-posters/"+id+".webp";

export async function vercelPpvPosterStorage(storeId:string):Promise<PpvPosterStorage>{
 const oidcToken=await getVercelOidcToken();
 if(!oidcToken)throw new Error("Poster store identity is unavailable");
 return {
  async put(id,data){
   await put(objectPath(id),data,{storeId,oidcToken,access:"private",contentType:"image/webp",
    allowOverwrite:false,addRandomSuffix:false,abortSignal:AbortSignal.timeout(10_000)});
  },
  async get(id,bytes){
   const result=await get(objectPath(id),{storeId,oidcToken,access:"private",abortSignal:AbortSignal.timeout(5_000)});
   if(result?.statusCode!==200)return null;
   if(result.blob.size===bytes&&result.blob.contentType==="image/webp")return result.stream;
   await result.stream.cancel();
   return null;
  },
  async delete(id){
   try{await del(objectPath(id),{storeId,oidcToken,abortSignal:AbortSignal.timeout(5_000)});}
   catch(error){if(!(error instanceof BlobNotFoundError))throw error;}
  }
 };
}
