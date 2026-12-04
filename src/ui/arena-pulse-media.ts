/** Static approved art only. Missing optional media never hides game text. */
export function arenaPulseArt(kind:"hot"|"world"|"championship"|"crowd"|"backstage"|"home-arena",className=""){
 const image=document.createElement("img");
 image.className="ppw-pulse-approved-art "+className;
 image.alt="";image.loading="lazy";image.decoding="async";
 image.onerror=()=>image.remove();
 const dimensions={hot:[760,147],world:[760,188],championship:[394,360],crowd:[268,134],backstage:[445,263],"home-arena":[338,229]} as const;
 [image.width,image.height]=dimensions[kind];
 image.src="/branding/arena-pulse/"+kind+".webp";
 return image;
}
