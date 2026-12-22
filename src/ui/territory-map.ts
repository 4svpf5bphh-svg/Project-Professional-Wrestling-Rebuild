import type {TerritoryView} from "../db/territory-war.js";
import {TERRITORY_SHAPES} from "./territory-shapes.js";

/** The printed touring map Josh chose on 22 December 2026. The land is coloured live
 * from its outlines, so any number of promotions can share it. */
const WIDTH=1000,HEIGHT=1270,PIXELS=780,MAP="/assets/territory/map.webp";

export interface MapPlayer{id:string;colour:string;mark:string}
/** A colour and a badge each, because colour alone is no help to everybody.
 * You are always first; the others keep their order from week to week. */
const LOOKS=[["#25b8dc","✦"],["#f0445e","♛"],["#35b15a","▲"],["#5b8cff","◆"],["#ff8a1f","●"],["#e6bd12","■"],["#ff94ab","✚"],["#a3b0bd","✖"]] as const;
export function mapPlayers(ids:readonly string[]):MapPlayer[]{
 return ids.map((id,index)=>{
  const [colour,mark]=LOOKS[index%LOOKS.length]!;
  return {id,colour,mark:index<LOOKS.length?mark+"\uFE0E":String(index+1)};
 });
}

let artwork:Promise<{colour:HTMLImageElement;grey:HTMLCanvasElement}>|undefined;
/** Held land is tinted over a grey copy, so its own pastel never muddies a promotion's colour.
 * Worked out here because iPhones do not support the canvas filter that would do it. */
function readArtwork(){
 return artwork??=(async()=>{
  const colour=new Image();colour.src=MAP;await colour.decode();
  const grey=document.createElement("canvas");grey.width=PIXELS;grey.height=Math.round(PIXELS*HEIGHT/WIDTH);
  const context=grey.getContext("2d",{willReadFrequently:true})!;
  context.drawImage(colour,0,0,grey.width,grey.height);
  const pixels=context.getImageData(0,0,grey.width,grey.height),data=pixels.data;
  for(let at=0;at<data.length;at+=4)data[at]=data[at+1]=data[at+2]=data[at]!*.3+data[at+1]!*.59+data[at+2]!*.11;
  context.putImageData(pixels,0,0);
  return {colour,grey};
 })().catch(error=>{artwork=undefined;throw error;});
}
/** 0 to 1: how far clear of second place the holder is. */
function lead(territory:TerritoryView):number{
 const holder=territory.gains[territory.holder!]??0;
 const second=Math.max(0,...Object.entries(territory.gains).filter(([id])=>id!==territory.holder).map(([,ground])=>ground));
 return Math.max(0,Math.min(1,(holder-second)/6));
}
/** Diagonal bands across the land being painted, one colour after another. A null band leaves the paper showing. */
function stripes(context:CanvasRenderingContext2D,colours:readonly (string|null)[]){
 const band=26;context.lineWidth=band+1;
 for(let at=-HEIGHT,index=0;at<WIDTH;at+=band*Math.SQRT2,index++){
  const colour=colours[index%colours.length];
  if(!colour)continue;
  context.strokeStyle=colour;context.beginPath();context.moveTo(at,0);context.lineTo(at+HEIGHT,HEIGHT);context.stroke();
 }
}

export interface TerritoryMapOptions{
 territories:readonly TerritoryView[];players:readonly MapPlayer[];describe(territory:TerritoryView):string;
 selected:string|null;trip:string|null;flag:string|null;select(id:string):void;
}
export function drawTerritoryMap(options:TerritoryMapOptions):HTMLElement{
 const root=document.createElement("div"),chart=document.createElement("div"),canvas=document.createElement("canvas");
 root.className="ppw-war-board";chart.className="ppw-war-map";
 chart.setAttribute("role","group");chart.setAttribute("aria-label","Territory map");canvas.setAttribute("aria-hidden","true");
 chart.append(canvas);root.append(chart);
 const player=new Map(options.players.map(p=>[p.id,p]));
 const byName=new Map(options.territories.map(t=>[t.name,t]));
 const placed=TERRITORY_SHAPES.map(({name})=>byName.get(name)??null);
 const pin=(territory:TerritoryView,label:string)=>{
  const button=document.createElement("button"),name=document.createElement("span");
  button.type="button";button.className="ppw-war-pin";button.dataset.market=territory.marketId;
  button.setAttribute("aria-label",options.describe(territory));
  button.setAttribute("aria-pressed",String(territory.marketId===options.selected));
  const holder=territory.holder?player.get(territory.holder):undefined;
  if(holder||territory.contested){
   const badge=document.createElement("b");badge.textContent=holder?holder.mark:"⚔\uFE0E";
   badge.style.color=holder?.colour??"#fff";button.append(badge);
  }
  name.textContent=label;button.append(name);
  const note=territory.marketId===options.trip?"Your trip":territory.marketId===options.flag?"Champions":"";
  if(note){const small=document.createElement("small");small.textContent=note;button.append(small);}
  button.onclick=()=>options.select(territory.marketId);
  return button;
 };
 TERRITORY_SHAPES.forEach(({name,x,y},index)=>{
  const territory=placed[index];
  if(!territory)return;
  const button=pin(territory,name.split(" ")[0]!);
  button.style.left=x/WIDTH*100+"%";button.style.top=y/HEIGHT*100+"%";chart.append(button);
 });
 // A renamed or added territory has no place on the artwork, but still counts.
 const others=options.territories.filter(t=>!placed.includes(t));
 if(others.length){
  const list=document.createElement("div");list.className="ppw-war-elsewhere";
  list.append(...others.map(t=>pin(t,t.name)));root.append(list);
 }
 void readArtwork().then(({colour,grey})=>{
  canvas.width=grey.width;canvas.height=grey.height;
  const context=canvas.getContext("2d")!,outlines=TERRITORY_SHAPES.map(({path})=>new Path2D(path));
  context.scale(grey.width/WIDTH,grey.height/HEIGHT);context.drawImage(colour,0,0,WIDTH,HEIGHT);
  const colourOf=(id:string)=>player.get(id)?.colour;
  placed.forEach((territory,index)=>{
   if(!territory)return;
   const holder=territory.holder?colourOf(territory.holder):undefined;
   const fighting=territory.holder?[]:territory.contenders.flatMap(id=>colourOf(id)??[]);
   if(!holder&&!fighting.length)return;
   context.save();context.clip(outlines[index]!);context.drawImage(grey,0,0,WIDTH,HEIGHT);
   context.globalCompositeOperation="multiply";
   if(holder){
    const strength=lead(territory);
    context.globalAlpha=.45+strength*.5;context.fillStyle=holder;context.fillRect(0,0,WIDTH,HEIGHT);
    if(strength<.4){context.globalAlpha=.55;stripes(context,[holder,null]);}
   }else{context.globalAlpha=.85;stripes(context,fighting);}
   context.restore();
  });
  const chosen=outlines[placed.findIndex(t=>t!==null&&t.marketId===options.selected)];
  if(chosen){
   const others=new Path2D();others.rect(0,0,WIDTH,HEIGHT);others.addPath(chosen);
   context.fillStyle="#0b152257";context.fill(others,"evenodd");
   context.strokeStyle="#fff";context.lineWidth=9;context.lineJoin="round";context.stroke(chosen);
  }
  canvas.onclick=event=>{
   const box=canvas.getBoundingClientRect();
   // isPointInPath takes canvas pixels, while the outlines follow the scale set above.
   const x=(event.clientX-box.left)/box.width*canvas.width,y=(event.clientY-box.top)/box.height*canvas.height;
   const territory=placed[outlines.findIndex(outline=>context.isPointInPath(outline,x,y))];
   if(territory)options.select(territory.marketId);
  };
 }).catch(()=>{/* The badges and names still tell the story. */});
 return root;
}
