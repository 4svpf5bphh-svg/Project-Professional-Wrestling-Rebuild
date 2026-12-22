import type {TerritoryView} from "../db/territory-war.js";

/** A drawn board of the World's territories. The art is generated, so every
 * World gets a map; a richer one can replace this file without touching rules. */
const svg=<K extends keyof SVGElementTagNameMap>(tag:K,attributes:Record<string,string|number>={})=>{
 const node=document.createElementNS("http://www.w3.org/2000/svg",tag);
 for(const [key,value] of Object.entries(attributes))node.setAttribute(key,String(value));
 return node;
};
/** Where the names say they are: north at the top, harbours on the coast. */
const PLACES=["Frontier Territory","North District","Highland District","Upper Territory",
 "West Region","Lakes Territory","Capital District","Crown Territory",
 "Iron Territory","Central Market","Metro District","East Territory",
 "Valley Territory","River Market","Midland District","Coastal Territory",
 "Lower Circuit","Grand Circuit","South Circuit","Harbour Market"];
const COLUMNS=4,CELL=100,ROW=96,EDGE=22;

const noise=(a:number,b:number,c:number)=>{
 const n=Math.sin(a*127.1+b*311.7+c*74.7)*43758.5453;
 return (n-Math.floor(n))*2-1;
};
type Point=readonly [number,number];

export function territoryOrder<T extends {name:string}>(territories:readonly T[]):T[]{
 const rank=new Map(PLACES.map((name,index)=>[name,index]));
 return [...territories].sort((a,b)=>(rank.get(a.name)??99)-(rank.get(b.name)??99));
}

function corner(column:number,row:number,rows:number):Point{
 const coast=column===0||row===0||column===COLUMNS||row===rows;
 const reach=coast?11:15;
 return [EDGE+column*CELL+noise(column,row,1)*reach,EDGE+row*ROW+noise(column,row,2)*reach];
}
/** Neighbours share this exact line, so borders always meet. */
function border(from:Point,to:Point,coast:boolean):Point[]{
 const [ax,ay]=from,[bx,by]=to,forward=ax<bx||ax===bx&&ay<by;
 const [sx,sy,ex,ey]=forward?[ax,ay,bx,by]:[bx,by,ax,ay];
 const length=Math.hypot(ex-sx,ey-sy)||1,points:Point[]=[];
 for(let step=1;step<6;step++){
  const t=step/6,push=noise(sx+step,ey,3)*(coast?7:4);
  points.push([sx+(ex-sx)*t-(ey-sy)/length*push,sy+(ey-sy)*t+(ex-sx)/length*push]);
 }
 return forward?points:points.reverse();
}
const outline=(column:number,row:number,rows:number)=>{
 const [a,b,c,d]=[corner(column,row,rows),corner(column+1,row,rows),corner(column+1,row+1,rows),corner(column,row+1,rows)];
 const points=[a,...border(a,b,row===0),b,...border(b,c,column===COLUMNS-1),c,...border(c,d,row===rows-1),d,...border(d,a,column===0)];
 return "M"+points.map(([x,y])=>x.toFixed(1)+" "+y.toFixed(1)).join("L")+"Z";
};

export type MapSide="YOURS"|"THEIRS"|"CONTESTED"|"OPEN";
export function drawTerritoryMap(options:{
 territories:readonly TerritoryView[];side(territory:TerritoryView):MapSide;describe(territory:TerritoryView):string;
 selected:string|null;trip:string|null;flag:string|null;select(id:string):void;
}):SVGSVGElement{
 const ordered=territoryOrder(options.territories),rows=Math.max(1,Math.ceil(ordered.length/COLUMNS));
 const width=EDGE*2+COLUMNS*CELL,height=EDGE*2+rows*ROW;
 const map=svg("svg",{viewBox:`0 0 ${width} ${height}`,class:"ppw-war-map",role:"group","aria-label":"Territory map"});
 const defs=svg("defs"),stripes=svg("pattern",{id:"ppw-war-contested",width:12,height:12,patternUnits:"userSpaceOnUse",patternTransform:"rotate(45)"});
 stripes.append(svg("rect",{width:12,height:12,class:"is-yours"}),svg("rect",{width:6,height:12,class:"is-theirs"}));
 defs.append(stripes);map.append(defs);
 let chosen:SVGGElement|undefined;
 for(const [index,territory] of ordered.entries()){
  const column=index%COLUMNS,row=Math.floor(index/COLUMNS);
  const region=svg("g",{class:"ppw-war-region",role:"button",tabindex:0,"data-side":options.side(territory),
   "aria-label":options.describe(territory),"aria-pressed":String(territory.marketId===options.selected)});
  region.dataset.market=territory.marketId;
  const x=EDGE+(column+.5)*CELL,y=EDGE+(row+.5)*ROW;
  region.append(svg("path",{d:outline(column,row,rows)}));
  const [first,...rest]=territory.name.split(" ");
  for(const [line,text] of [first!,rest.join(" ")].filter(Boolean).entries()){
   const label=svg("text",{x,y:y+(line?16:0),"text-anchor":"middle",class:line?"is-second":""});label.textContent=text;region.append(label);
  }
  if(territory.marketId===options.trip)region.append(svg("path",{class:"ppw-war-trip",d:`M${x} ${y-14}c-9-11-12-15-12-21a12 12 0 0 1 24 0c0 6-3 10-12 21z`}));
  else if(territory.marketId===options.flag)region.append(svg("path",{class:"ppw-war-flag",d:`M${x-8} ${y-14}v-26h2l18 6-18 7v13z`}));
  const pick=()=>options.select(territory.marketId);
  region.onclick=pick;
  region.onkeydown=event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();pick();}};
  if(territory.marketId===options.selected)chosen=region;else map.append(region);
 }
 // Drawn last so its outline sits above every neighbour's.
 if(chosen)map.append(chosen);
 return map;
}
