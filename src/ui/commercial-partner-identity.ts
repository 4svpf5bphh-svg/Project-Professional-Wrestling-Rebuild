/** Local, code-owned partner insignia: no remote imagery and no trademarks. */
import {COMMERCIAL_COMPANIES} from "../domain/commercial-offers.js";
const paths:Readonly<Record<string,string>>={
 "BROADCAST_STABLE": "<rect x=\"5\" y=\"5\" width=\"16\" height=\"16\" rx=\"4\"/><path d=\"M11 13h5m-5 4h5\"/><path d=\"M21 12h6m-6 7h6\" stroke-dasharray=\"2 3\"/>",
 "BROADCAST_GROWTH": "<circle cx=\"16\" cy=\"16\" r=\"13\"/><path d=\"m12 9 12 7-12 7z\" fill=\"currentColor\" stroke=\"none\"/>",
 "BROADCAST_TV": "<path d=\"M4 8h24v16H4z\"/><path d=\"M10 16h12M16 8V3\"/><path d=\"m10 3 6 5 6-5\"/>",
 "BROADCAST_INDIE": "<path d=\"M2 13q7-10 14 0t14 0M2 19q7-10 14 0t14 0\"/><circle cx=\"16\" cy=\"16\" r=\"3\"/>",
 "BROADCAST_ARCHIVE": "<rect x=\"6\" y=\"4\" width=\"20\" height=\"24\" rx=\"4\"/><path d=\"M12 4v24m9-16-6 4 6 4\"/>",
 "BROADCAST_GLOBAL": "<circle cx=\"16\" cy=\"16\" r=\"13\"/><path d=\"M4 16h24M16 3a22 22 0 0 1 0 26 22 22 0 0 1 0-26\"/><path d=\"m16 8 2 5 5 .5-4 3.5 1 5-4-3-4 3 1-5-4-3.5 5-.5z\"/>",
 "SPONSOR_LOCAL": "<path d=\"M19 3q1 7-5 10 1-7-3-9Q4 12 8 19q2 8 8 9 10-1 10-10Q25 11 19 3Z\"/><path d=\"M15 16q-6 7 1 11 6-4 1-11\"/>",
 "SPONSOR_PARTNER": "<path d=\"m18 2-14 18h11l-3 10 16-20H17z\"/>",
 "SPONSOR_GEAR": "<path d=\"M9 6h14l3 8-5 4v10H11V18l-5-4z\"/><path d=\"M11 6l5 6 7-6\"/>",
 "SPONSOR_FOOD": "<path d=\"M4 13q2-9 12-9t12 9M4 19h24M7 25h18\"/><path d=\"M6 16h20\" stroke-dasharray=\"2 3\"/>",
 "SPONSOR_TECH": "<rect x=\"5\" y=\"5\" width=\"22\" height=\"22\" rx=\"4\"/><path d=\"M11 11h10v10H11zM3 11h2m-2 8h2m22-8h2m-2 8h2\"/>",
 "SPONSOR_LUXURY": "<circle cx=\"16\" cy=\"16\" r=\"11\"/><path d=\"M16 7v9l5 3M11 2V0m10 2V0M11 30v2m10-2v2\"/>",
 "BROADCAST_BUFFER": "<circle cx=\"16\" cy=\"16\" r=\"10\" stroke-dasharray=\"3 4\"/><path d=\"m13 11 7 5-7 5z\"/>",
 "BROADCAST_FIGHTLOCAL": "<path d=\"M4 12 16 3l12 9v15H4zM9 16h14m-14 5h14M9 13v12m14-12v12\"/>",
 "BROADCAST_404": "<rect x=\"3\" y=\"6\" width=\"26\" height=\"20\" rx=\"3\"/><path d=\"m12 11 8 10m0-10-8 10M5 29h22\"/>",
 "BROADCAST_SLAMCAST": "<path d=\"M5 7h22v18H5zM10 10l12 12m0-12L10 22M2 4h28\"/>",
 "BROADCAST_PINNACLE": "<path d=\"m3 25 13-20 13 20zM10 25l6-10 6 10\"/>",
 "BROADCAST_DOMINION": "<circle cx=\"16\" cy=\"16\" r=\"11\"/><path d=\"M5 16h22M16 5q-10 11 0 22 10-11 0-22\"/>",
 "SPONSOR_BARE_MINIMUM": "<path d=\"M3 13v6m4-10v14m18-14v14m4-10v6M7 16h18\"/>",
 "SPONSOR_FINE_PRINT": "<path d=\"M7 3h18v26H7zM11 9h10m-10 5h10m-10 5h6m-6 5h8\"/>",
 "SPONSOR_MEATISH": "<path d=\"M3 13q3-9 13-9t13 9M3 17h26M5 21h22l-3 5H8z\"/>",
 "SPONSOR_NO_CLAIMS": "<path d=\"m16 3 11 5v9q-3 8-11 12Q8 25 5 17V8zM10 11l12 10m0-10L10 21\"/>",
 "SPONSOR_TAP_OUT": "<path d=\"m5 13 4-7h14l4 7v11H5zM3 13h26M9 24v3m14-3v3M9 18h4m6 0h4\"/>",
 "SPONSOR_INFLUENZR": "<rect x=\"8\" y=\"3\" width=\"16\" height=\"26\" rx=\"4\"/><path d=\"m16 9 2 4 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1z\"/>",
 "SPONSOR_UNSTABLE": "<path d=\"m19 2-14 17h11l-3 11 14-18H16z\"/>",
 "SPONSOR_BIG_PHARMA": "<path d=\"M10 4h12v5h2v18H8V9h2zM12 15h8m-4-4v8\"/>",
 "SPONSOR_GUILT_TRIP": "<rect x=\"5\" y=\"10\" width=\"22\" height=\"17\" rx=\"3\"/><path d=\"M12 10V5h8v5M11 10v17m10-17v17\"/>",
 "SPONSOR_BROKE_BESPOKE": "<path d=\"m5 9 7-5 4 5 4-5 7 5-4 8-4-2v14h-6V15l-4 2zM16 9v14\"/>",
 "SPONSOR_DIGNITY_DIGITAL": "<rect x=\"5\" y=\"13\" width=\"22\" height=\"14\" rx=\"3\"/><path d=\"M10 13V9a6 6 0 0 1 12 0v4m-6 5v4\"/>",
 "SPONSOR_MINIMUM_WAGE": "<path d=\"m4 14 5-8h14l5 8v10H4zM2 14h28M8 24v3m16-3v3m-14-8h3m6 0h3\"/>"
};
export function commercialPartnerBrand(code:string):HTMLElement{
 const brand=document.createElement("div");
 brand.className="ppw-commercial-brand";brand.dataset.code=code;
 const identity=COMMERCIAL_COMPANIES[code];
 if(!identity){brand.textContent=code.replaceAll("_"," ");return brand;}
 const mark=document.createElement("span");mark.className="ppw-commercial-brand-mark";
 mark.setAttribute("aria-hidden","true");
 if(paths[code]){
  const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
  svg.setAttribute("viewBox","0 0 32 32");svg.setAttribute("width","31");
  svg.setAttribute("height","31");
  svg.innerHTML=paths[code];
  mark.append(svg);
 }else mark.textContent=identity.mark;
 const names=document.createElement("span");names.className="ppw-commercial-brand-name";
 const title=document.createElement("strong");title.textContent=identity.name;
 const tag=document.createElement("small");tag.textContent=identity.tagline;
 names.append(title,tag);brand.append(mark,names);
 brand.setAttribute("aria-label",identity.name+" — "+identity.tagline);
 return brand;
}
