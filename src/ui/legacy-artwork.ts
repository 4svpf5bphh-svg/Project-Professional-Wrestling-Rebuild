import "./legacy-artwork.css";

export function legacyArtwork(name:string,alt="",thumbnail=false){
 const img=document.createElement("img");
 img.className=thumbnail?"ppw-legacy-thumb":"ppw-legacy-artwork";
 img.alt=alt;
 img.decoding="async";
 img.loading="lazy";
 img.src="/branding/arena-pulse/legacy/"+name+".webp";
 return img;
}
