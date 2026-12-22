import type {TerritoryView} from "../db/territory-war.js";

/** The board is a Blender render from the visual lab (Codex, December 2026).
 * The mask holds a number per territory, 1 to 20 in this order, so colours are
 * painted live and any number of promotions can share the map. */
const PLACES:readonly (readonly [name:string,x:number,y:number])[]=[
 ["North District",188,42],["South Circuit",163,450],["East Territory",331,219],["West Region",52,223],
 ["Central Market",229,229],["Upper Territory",279,66],["Lower Circuit",103,389],["Grand Circuit",285,388],
 ["River Market",141,207],["Crown Territory",330,304],["Iron Territory",237,143],["Coastal Territory",325,136],
 ["Metro District",246,308],["Highland District",92,67],["Capital District",195,374],["Lakes Territory",148,123],
 ["Valley Territory",62,309],["Midland District",151,294],["Frontier Territory",54,145],["Harbour Market",254,451]];
const WIDTH=390,HEIGHT=500,BOARD="/assets/territory/board.webp",MASK="/assets/territory/mask.png";

export interface MapPlayer{id:string;colour:string;mark:string}
/** A colour and a badge each, because colour alone is no help to everybody.
 * You are always first; the others keep their order from week to week. */
const LOOKS=[["#42dafa","✦"],["#ff5a73","♛"],["#8fe388","▲"],["#b79bff","◆"],["#ff9f45","●"],["#ffe066","■"],["#ff8ad8","✚"],["#d5dde6","✖"]] as const;
export function mapPlayers(ids:readonly string[]):MapPlayer[]{
 return ids.map((id,index)=>{
  const [colour,mark]=LOOKS[index%LOOKS.length]!;
  return {id,colour,mark:index<LOOKS.length?mark+"\uFE0E":String(index+1)};
 });
}

let mask:Promise<{width:number;height:number;ids:Uint8ClampedArray}>|undefined;
function readMask(){
 return mask??=(async()=>{
  const image=new Image();image.src=MASK;await image.decode();
  // A third of the drawn size is plenty for a tint and quick on a phone.
  const canvas=document.createElement("canvas");canvas.width=WIDTH*1.5;canvas.height=HEIGHT*1.5;
  const context=canvas.getContext("2d",{willReadFrequently:true})!;
  context.imageSmoothingEnabled=false;context.drawImage(image,0,0,canvas.width,canvas.height);
  return {width:canvas.width,height:canvas.height,ids:context.getImageData(0,0,canvas.width,canvas.height).data};
 })().catch(error=>{mask=undefined;throw error;});
}
const rgb=(hex:string)=>[1,3,5].map(at=>parseInt(hex.slice(at,at+2),16)) as [number,number,number];

export interface TerritoryMapOptions{
 territories:readonly TerritoryView[];players:readonly MapPlayer[];describe(territory:TerritoryView):string;
 selected:string|null;trip:string|null;flag:string|null;select(id:string):void;
}
export function drawTerritoryMap(options:TerritoryMapOptions):HTMLElement{
 const root=document.createElement("div"),chart=document.createElement("div"),canvas=document.createElement("canvas");
 root.className="ppw-war-board";chart.className="ppw-war-map";chart.style.backgroundImage=`url("${BOARD}")`;
 chart.setAttribute("role","group");chart.setAttribute("aria-label","Territory map");canvas.setAttribute("aria-hidden","true");
 chart.append(canvas);root.append(chart);
 const player=new Map(options.players.map(p=>[p.id,p]));
 const byName=new Map(options.territories.map(t=>[t.name,t]));
 const placed=PLACES.map(([name])=>byName.get(name)??null);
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
 PLACES.forEach(([name,x,y],index)=>{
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
 void readMask().then(({width,height,ids})=>{
  canvas.width=width;canvas.height=height;
  const context=canvas.getContext("2d")!,pixels=context.createImageData(width,height);
  // One colour for a holder, stripes for everyone still in a close fight.
  const paint=placed.map(t=>!t?[]:(t.holder?[t.holder]:t.contenders).flatMap(id=>player.has(id)?[rgb(player.get(id)!.colour)]:[]));
  const chosen=placed.findIndex(t=>t!==null&&t.marketId===options.selected);
  for(let at=0,pixel=0;at<ids.length;at+=4,pixel++){
   const index=ids[at]!-1,colours=paint[index];
   if(!colours||!colours.length&&index!==chosen)continue;
   const x=pixel%width,y=Math.floor(pixel/width);
   const edge=ids[at-8]!==ids[at]||ids[at+8]!==ids[at]||ids[at-width*8]!==ids[at]||ids[at+width*8]!==ids[at];
   const colour=index===chosen&&(edge||!colours.length)?[255,255,255]:colours[Math.floor((x+y)/14)%colours.length]!;
   pixels.data.set([colour[0]!,colour[1]!,colour[2]!,edge?250:colours.length?118:60],at);
  }
  context.putImageData(pixels,0,0);
  canvas.onclick=event=>{
   const box=canvas.getBoundingClientRect();
   const x=Math.floor((event.clientX-box.left)/box.width*width),y=Math.floor((event.clientY-box.top)/box.height*height);
   const territory=placed[ids[(y*width+x)*4]!-1];
   if(territory)options.select(territory.marketId);
  };
 }).catch(()=>{/* The badges and names still tell the story. */});
 return root;
}
