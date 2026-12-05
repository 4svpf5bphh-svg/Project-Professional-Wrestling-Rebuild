/** Static approved art only. Missing optional media never hides game text. */
const dimensions={hot:[760,147],world:[760,188],championship:[394,360],crowd:[268,134],
 backstage:[445,263],"home-arena":[338,229],"weekly-match":[1440,480],"weekly-angle":[1440,480]} as const;

export function arenaPulseArt(kind:keyof typeof dimensions,className=""){
 const image=document.createElement("img");
 image.className="ppw-pulse-approved-art "+className;
 image.alt="";image.loading="lazy";image.decoding="async";
 image.onerror=()=>image.remove();
 [image.width,image.height]=dimensions[kind];
 image.src="/branding/arena-pulse/"+kind+".webp";
 return image;
}
