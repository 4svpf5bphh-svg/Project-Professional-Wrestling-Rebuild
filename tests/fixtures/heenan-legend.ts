import assert from "node:assert/strict";
import {settleCertifiedWorldLegends} from "../../src/db/legends-settlement.js";
import type {SqlRows} from "../../src/db/world-operations.js";
import {findLegend,LIVE_LEGENDS} from "../../src/domain/legends-catalogue.js";
import {promotionId} from "./milestone8-local-world.js";

export const heenan=findLegend("bobby-heenan")!;
export const heenanPersonId="legend:bobby-heenan:0";

export async function certifyLegendWeek(tx:SqlRows,world:string,year:number,week:number){
 await tx.query(`INSERT INTO ppw_week_resolution_seals(world_id,year,week,certified_promotions)
  VALUES($1,$2,$3,1)`,[world,year,week]);
 await tx.query("INSERT INTO ppw_world_news_weeks(world_id,year,week) VALUES($1,$2,$3)",
  [world,year,week]);
 return settleCertifiedWorldLegends(tx,world,year,week);
}

export async function seedHeenanHistory(tx:SqlRows,world:string){
 // The stock fixture's newly crowned champion is not on a two-year reign.
 await tx.query("UPDATE ppw_championship_reigns SET start_week_index=103 WHERE world_id=$1 AND reign_id='initial-reign'",
  [world]);
 // Seed the carried total and certify prior eligible Legends at normal intervals.
 await tx.query("INSERT INTO ppw_legend_metrics(world_id,metric,value) VALUES($1,'HOT_ANGLES',$2)",
  [world,heenan.target!-1]);
 const earlier=LIVE_LEGENDS.filter(legend=>
  legend.metric==="HOT_ANGLES"&&legend.target!<heenan.target!&&legend.tier!=="IMMORTAL");
 const arrived=[];
 for(let index=0;index<earlier.length;index++){
  const result=await certifyLegendWeek(tx,world,2,1+index*3);
  arrived.push(...result.unlocked);
 }
 assert.deepEqual(arrived.sort(),earlier.map(legend=>legend.id).sort());
}

export async function seedHeenanAngleEvidence(tx:SqlRows,world:string,year:number,week:number){
 const show="historic-angles-"+year+"-"+week;
 await tx.query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,
  resolution_id,crowd_response,receipt_json,receipt_digest)
  VALUES($1,$2,$3,$4,$5,$3,88,'{}',repeat('0',64))`,[world,promotionId,show,year,week]);
 await tx.query(`INSERT INTO ppw_completed_show_segments(world_id,show_id,slot_id,position,kind,authored_outcome,crowd_response)
  VALUES($1,$2,'quiet',0,'PROMO','HAPPENS',87.9),($1,$2,'refused',1,'PROMO','REFUSED',95),
   ($1,$2,'qualifying',2,'PROMO','HAPPENS',88)`,[world,show]);
}
