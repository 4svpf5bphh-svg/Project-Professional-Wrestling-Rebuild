export const MAX_PRIVATE_PORTRAIT_BYTES=48*1024;
export const MAX_PRIVATE_PORTRAIT_INPUT=2*1024*1024;
export const MAX_PRIVATE_PORTRAIT_SLOTS=16;
export function privatePortraitUrl(worldId:string,promotionId:string,personId:string,revision:number,
 action:"image"|"upload"|"remove"="image"){
 return "/api/card?"+new URLSearchParams({portrait:action,worldId,promotionId,personId,revision:String(revision)});
}
