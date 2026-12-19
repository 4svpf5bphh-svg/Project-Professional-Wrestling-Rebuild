import type {CompletedShowView} from "../db/show-results-view.js";
import {formatTvRating} from "../domain/commercial-offers.js";
import {shareCardEntries,shareCardFileName,shareCardPalette,shareCardStars,
 type ShareCardInput} from "../domain/share-show-card.js";

/** MPR12 4.3: one-tap poster image of a certified show, drawn locally on a
 * canvas. No upload and no server call: the device's share sheet or a
 * download hands the PNG to the player. */
export function shareCardInput(show:CompletedShowView):ShareCardInput{
 const a=show.audience;
 const broadcast=a?.format==="TV"&&a.householdRating!==null?formatTvRating(a.householdRating)+" TV rating":
  a?.format==="PPV"&&typeof a.ppvBuys==="number"?a.ppvBuys.toLocaleString("en-GB")+" PPV buys":null;
 return {promotionName:show.promotionName??"PPW",showName:show.showName??"Weekly show",year:show.year,week:show.week,
  ...(show.bookingClass?{bookingClass:show.bookingClass}:{}),crowdResponse:show.crowdResponse,broadcast,
  posterStyle:show.bookingClass==="PREMIUM"?show.eventPosterStyle??null:null,
  entries:show.entries.map(e=>({type:e.type,headline:e.headline,crowdResponse:e.crowdResponse,
   stars:e.type==="MATCH"?e.fallout?.ratingStars??null:e.segmentRatingStars??null,
   ...(e.matchContext?.isMainEvent?{main:true}:{})}))};
}

function fit(ctx:CanvasRenderingContext2D,text:string,width:number){
 if(ctx.measureText(text).width<=width)return text;
 let out=text;
 while(out.length>1&&ctx.measureText(out+"…").width>width)out=out.slice(0,-1);
 return out.trimEnd()+"…";
}

export function drawShowCard(canvas:HTMLCanvasElement,input:ShareCardInput){
 const entries=shareCardEntries(input.entries);
 const W=1080,row=92,H=Math.max(1080,520+entries.length*row+160);
 canvas.width=W;canvas.height=H;
 const ctx=canvas.getContext("2d");
 if(!ctx)return false;
 const p=shareCardPalette(input.posterStyle);
 const bg=ctx.createLinearGradient(0,0,0,H);
 bg.addColorStop(0,p.top);bg.addColorStop(1,p.bottom);
 ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
 ctx.fillStyle=p.accent;ctx.fillRect(0,0,W,14);ctx.fillRect(0,H-14,W,14);
 const font=(weight:number,size:number)=>`${weight} ${size}px system-ui,-apple-system,"Segoe UI",sans-serif`;
 ctx.textBaseline="alphabetic";
 ctx.fillStyle=p.accent;ctx.font=font(800,30);
 ctx.fillText(fit(ctx,(input.bookingClass==="PREMIUM"?"PREMIUM EVENT":"WEEKLY SHOW")+" · YEAR "+input.year+" · WEEK "+input.week,W-120),60,96);
 ctx.fillStyle=p.ink;ctx.font=font(900,84);
 ctx.fillText(fit(ctx,input.showName.toUpperCase(),W-120),60,196);
 ctx.font=font(600,40);ctx.globalAlpha=.85;
 ctx.fillText(fit(ctx,input.promotionName,W-120),60,252);ctx.globalAlpha=1;
 // Headline figures.
 const figures:[string,string][]=[[String(Math.round(input.crowdResponse)),"CROWD / 100"]];
 if(input.broadcast)figures.push([input.broadcast.split(" ")[0]!,input.broadcast.split(" ").slice(1).join(" ").toUpperCase()]);
 figures.forEach(([value,label],i)=>{
  const x=60+i*360;
  ctx.fillStyle=p.accent;ctx.font=font(900,72);ctx.fillText(value,x,356);
  ctx.fillStyle=p.ink;ctx.globalAlpha=.7;ctx.font=font(700,24);ctx.fillText(label,x,392);ctx.globalAlpha=1;
 });
 ctx.fillStyle=p.ink;ctx.globalAlpha=.25;ctx.fillRect(60,430,W-120,2);ctx.globalAlpha=1;
 entries.forEach((e,i)=>{
  const y=500+i*row;
  ctx.fillStyle=e.main?p.accent:p.ink;ctx.font=font(e.main?800:600,36);
  const stars=shareCardStars(e.stars);
  ctx.fillText(fit(ctx,e.headline,W-120-230),60,y);
  ctx.textAlign="right";
  ctx.fillStyle=p.accent;ctx.font=font(800,36);
  ctx.fillText(stars||Math.round(e.crowdResponse)+" crowd",W-60,y);
  ctx.textAlign="left";
  ctx.fillStyle=p.ink;ctx.globalAlpha=.6;ctx.font=font(600,22);
  ctx.fillText(e.main?"MAIN EVENT":e.type==="MATCH"?"MATCH":"ANGLE",60,y+32);ctx.globalAlpha=1;
 });
 if(input.entries.length>entries.length){
  ctx.fillStyle=p.ink;ctx.globalAlpha=.6;ctx.font=font(600,24);
  ctx.fillText("+ "+(input.entries.length-entries.length)+" more on the full card",60,500+entries.length*row);ctx.globalAlpha=1;
 }
 ctx.fillStyle=p.ink;ctx.globalAlpha=.55;ctx.font=font(700,24);
 ctx.fillText("PROJECT PROFESSIONAL WRESTLING · CERTIFIED RESULT",60,H-50);ctx.globalAlpha=1;
 return true;
}

export async function shareShowCard(show:CompletedShowView,status:HTMLElement){
 const input=shareCardInput(show);
 const canvas=document.createElement("canvas");
 if(!drawShowCard(canvas,input)){status.textContent="This device could not draw the show card.";return;}
 const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/png"));
 if(!blob){status.textContent="This device could not draw the show card.";return;}
 const name=shareCardFileName(input);
 const file=new File([blob],name,{type:"image/png"});
 const nav=navigator as Navigator&{canShare?:(data:ShareData)=>boolean};
 if(nav.share&&nav.canShare?.({files:[file]})){
  try{await nav.share({files:[file],title:input.showName});status.textContent="Show card ready to share.";}
  catch(e){status.textContent=e instanceof DOMException&&e.name==="AbortError"?"":"Sharing was not available. Try again.";}
  return;
 }
 const url=URL.createObjectURL(blob);
 const link=document.createElement("a");
 link.href=url;link.download=name;document.body.append(link);link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(url),10_000);
 status.textContent="Show card saved as "+name+".";
}
