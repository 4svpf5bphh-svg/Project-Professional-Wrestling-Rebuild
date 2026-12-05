export const MAX_POSTER_INPUT_BYTES=4*1024*1024;
export const MAX_POSTER_BYTES=300*1024;
export const PPV_POSTER_TYPES=["image/jpeg","image/png","image/webp"] as const;

export type PpvPosterFit="fit"|"crop";
export type AnnualPosterEdition={year:number;week:number;seriesId:string};
export type AnnualPosterAttachment=AnnualPosterEdition&{showId:string;poster:CustomPpvPoster};
export interface CustomPpvPoster {id:string;fit:PpvPosterFit}

export function ppvPosterUrl(promotionId:string,showId:string,id:string){
 return "/api/card?"+new URLSearchParams({poster:"image",promotionId,showId,id});
}
