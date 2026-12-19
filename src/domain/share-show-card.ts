/** MPR12 4.3 Shareable show card: a poster-style summary of one certified
 * show for players to post. Certified facts only: the card in running order,
 * star ratings where certified, the crowd score and the broadcast figure.
 */
export type ShareCardEntry={type:"MATCH"|"SEGMENT";headline:string;crowdResponse:number;stars:number|null;main?:boolean};
export type ShareCardInput={promotionName:string;showName:string;year:number;week:number;
 bookingClass?:"REGULAR"|"PREMIUM";crowdResponse:number;broadcast?:string|null;
 posterStyle?:string|null;entries:ShareCardEntry[]};
export type ShareCardPalette={top:string;bottom:string;accent:string;ink:string};

const PALETTES:Record<string,ShareCardPalette>={
 THUNDER_STRIKE:{top:"#101a3a",bottom:"#05070f",accent:"#ffd447",ink:"#f4f6ff"},
 HIGH_NOON:{top:"#5a2f12",bottom:"#1b0e06",accent:"#f6b45a",ink:"#fff4e3"},
 NEON_NIGHTS:{top:"#2b0a4a",bottom:"#07020f",accent:"#ff4fd8",ink:"#f6e9ff"},
 SPOTLIGHT_SHOWDOWN:{top:"#222222",bottom:"#050505",accent:"#f2f2f2",ink:"#ffffff"},
 EMPIRE:{top:"#3a0d12",bottom:"#0d0304",accent:"#d9b25f",ink:"#fff6e5"},
 INFERNO:{top:"#5c1205",bottom:"#120201",accent:"#ff7a1a",ink:"#fff0e6"},
 RETRO_BROADCAST:{top:"#1d3b4a",bottom:"#0a1419",accent:"#f0c66b",ink:"#f7f1e1"},
 VEGAS_LIGHTS:{top:"#3d1035",bottom:"#0e030c",accent:"#ffcf4d",ink:"#fff5fb"},
 ECLIPSE:{top:"#1a1a2e",bottom:"#020205",accent:"#c9a4ff",ink:"#f1ecff"},
 RIOT_SIGNAL:{top:"#3b0a0a",bottom:"#0a0a0a",accent:"#ff3b3b",ink:"#ffffff"},
 STEELWORKS:{top:"#2e3338",bottom:"#0b0d0f",accent:"#9fb3c8",ink:"#eef3f8"},
 FROZEN_CROWN:{top:"#123247",bottom:"#040d14",accent:"#9be7ff",ink:"#effbff"},
 LASER_GRID:{top:"#071f2b",bottom:"#01080c",accent:"#38f2c3",ink:"#e9fffa"},
 CROWN_THEATRE:{top:"#3a1446",bottom:"#0c0410",accent:"#e8c46a",ink:"#fff7e8"},
 TIDAL_FORCE:{top:"#0a3a4a",bottom:"#020e12",accent:"#4fd6ff",ink:"#eafcff"},
 BLOOD_MOON:{top:"#4a0710",bottom:"#0f0103",accent:"#ff4a5c",ink:"#fff0f1"},
 CIRCUIT_BREAKER:{top:"#0f2a17",bottom:"#020a04",accent:"#7dff6b",ink:"#f0fff0"},
 AFTERSHOCK:{top:"#2f2a0a",bottom:"#0b0902",accent:"#ffe14a",ink:"#fffbe6"},
};
const DEFAULT:ShareCardPalette={top:"#152238",bottom:"#05080f",accent:"#86e5ef",ink:"#f4f8ff"};
export function shareCardPalette(style?:string|null):ShareCardPalette{
 return (style&&PALETTES[style])||DEFAULT;
}
export const SHARE_CARD_MAX_ENTRIES=10;
export function shareCardStars(stars:number|null){
 if(stars===null||!Number.isFinite(stars))return "";
 return stars.toFixed(2)+"★";
}
export function shareCardFileName(input:Pick<ShareCardInput,"promotionName"|"showName"|"year"|"week">){
 const slug=(input.promotionName+" "+input.showName).toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,60)||"show";
 return slug+"-y"+input.year+"-w"+input.week+".png";
}
/** Running-order lines, keeping the main event even when the card is long. */
export function shareCardEntries(entries:readonly ShareCardEntry[]):ShareCardEntry[]{
 if(entries.length<=SHARE_CARD_MAX_ENTRIES)return [...entries];
 const main=entries.findIndex(e=>e.main);
 const keep=entries.slice(0,SHARE_CARD_MAX_ENTRIES);
 if(main>=SHARE_CARD_MAX_ENTRIES)keep[SHARE_CARD_MAX_ENTRIES-1]=entries[main]!;
 return keep;
}
