import type {ProductionLevel} from "./staff-production.js";

export type ArenaStyle={color:number;ropes:number;stage:number;lights:number;mat:number;eventApron:boolean};
export const DEFAULT_ARENA_STYLE:ArenaStyle={color:4,ropes:4,stage:4,lights:4,mat:0,eventApron:false};
export function readArenaStyle(value:unknown):ArenaStyle{
 const v=value as ArenaStyle;
 if(!v||typeof v.eventApron!=="boolean"||Object.keys(v).length!==6||
  ![v.color,v.ropes,v.stage,v.lights,v.mat].every(x=>Number.isInteger(x)&&x>=0&&x<8)||v.mat>2)
  throw Error("Invalid arena style");
 const {color,ropes,stage,lights,mat,eventApron}=v;
 return {color,ropes,stage,lights,mat,eventApron};
}
export interface ArenaSnapshot{
 version:1;venueId:string;venueName:string;capacity:number;productionLevel:ProductionLevel;
 style:ArenaStyle;promotionName:string;showName:string;
}
/** Art direction only. The venue ID picks a stable architectural variant. */
export function arenaVenue(venueId:string,capacity:number){
 let hash=0;
 for(const ch of venueId)hash=(31*hash+ch.charCodeAt(0))|0;
 return (capacity<=1500?0:capacity<25000?1:2)+3*(hash&1);
}
