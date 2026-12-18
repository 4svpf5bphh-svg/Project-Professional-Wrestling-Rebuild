import type {ArenaStyle} from "../domain/arena-style.js";
export const palettes:[string,string,string,string][];
export function paint(options:ArenaStyle & {name:string;event:string;venue:number;a:number;p:number;f:number}):Promise<HTMLCanvasElement>;
