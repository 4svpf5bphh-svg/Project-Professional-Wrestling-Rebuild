import type {CompletedShowView} from "../db/show-results-view.js";
import {broadcastPackageByStyle,type BroadcastPackageStyle} from "../domain/broadcast-packages.js";
import {eventPosterByStyle} from "../domain/event-poster-skins.js";
import {shareCardPalette} from "../domain/share-show-card.js";
import {resultsPresentation} from "./results-presentation.js";

type Identity={
 key:string;label:string;tone:string;accent:string;flash:string;
 wipe?:"rise"|"iris"|"cut";art?:string;ink?:string;
};
const arenaArt="/branding/arena-pulse/";
const standard:Identity={key:"arena-pulse",label:"Arena Pulse",tone:"#133965",accent:"#71d5ff",flash:"#d82943",art:arenaArt+"home-arena.webp"};
const premium:Identity={key:"premium-live",label:"Premium Live",tone:"#553423",accent:"#ffda93",flash:"#d9a054",wipe:"iris"};
const tv:Record<BroadcastPackageStyle,Omit<Identity,"key"|"label"|"art">>={
 PRIME_TIME_COMBAT:{tone:"#133965",accent:"#71d5ff",flash:"#d82943"},
 SATURDAY_NIGHT_TERRITORY:{tone:"#453525",accent:"#f1d7a4",flash:"#b05933",wipe:"cut"},
 MIDNIGHT_FREQUENCY:{tone:"#351965",accent:"#56ffe7",flash:"#ff49bc",wipe:"rise"},
 PRIZEFIGHT:{tone:"#42101b",accent:"#fff",flash:"#f52e46",wipe:"cut"},
 RENEGADE_TV:{tone:"#332719",accent:"#ffe178",flash:"#ea5439",wipe:"cut"},
 THE_GRAND_STAGE:{tone:"#553423",accent:"#ffda93",flash:"#d9a054",wipe:"iris"},
 BOOKERVISION_2002:{tone:"#24366c",accent:"#9dd7ff",flash:"#8677ff",wipe:"rise"},
 STRONG_STYLE_NETWORK:{tone:"#3c2028",accent:"#fff7f7",flash:"#dc3e55",wipe:"cut"},
 LUCHA_FIESTA:{tone:"#3b2052",accent:"#fff281",flash:"#ff54a1",wipe:"rise"},
};
const legacy:Record<NonNullable<ReturnType<typeof resultsPresentation>>,Identity>={
 "territory-tv":{key:"territory-tv",label:"Territory TV",tone:"#3a432c",accent:"#eadab1",flash:"#af693f",wipe:"cut"},
 "fight-night":{key:"fight-night",label:"Fight Night",tone:"#41252a",accent:"#f6f3e8",flash:"#d5554d",wipe:"cut"},
 "underground-zine":{key:"underground-zine",label:"Underground Zine",tone:"#382344",accent:"#f3db73",flash:"#ea658b",wipe:"rise"},
 "retro-booker-02":{key:"retro-booker-02",label:"Retro Booker ’02",tone:"#242f58",accent:"#bfdafa",flash:"#8c91e1",wipe:"rise"},
};

/** Cosmetics are already resolved by the signed results projection. This only
 * selects presentation tokens. The existing opening still owns poster fit. */
export function directorIdentity(show:CompletedShowView):Identity{
 const report=resultsPresentation(show.resultsSkin);
 if(report)return legacy[report];
 if(show.bookingClass==="PREMIUM"){
  const poster=eventPosterByStyle(show.eventPosterStyle);
  if(!poster)return premium;
  if(poster.style==="VEGAS_LIGHTS")return {key:"vegas-lights",label:poster.label,tone:"#611341",
   accent:"#ffe49b",flash:"#ff527b",wipe:"iris"};
  const palette=shareCardPalette(poster.style);
  return {key:poster.style.toLowerCase().replaceAll("_","-"),label:poster.label,
   tone:palette.top,accent:palette.accent,flash:palette.accent,ink:palette.bottom,wipe:"iris"};
 }
 const pack=broadcastPackageByStyle(show.broadcastPackage);
 if(!pack)return standard;
 const key=pack.style.toLowerCase().replaceAll("_","-");
 return {...tv[pack.style],key,label:pack.label,art:"/assets/mpr2-tv/"+key+".jpg"};
}
