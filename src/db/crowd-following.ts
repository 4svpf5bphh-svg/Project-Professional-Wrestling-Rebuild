import type {SqlRows} from "./world-operations.js";
import type {EarnedOvernessChange} from "../domain/certified-overness.js";

const decay=.78;
const limit=3;
const total=(row:string)=>`greatest(-${limit},least(${limit},${row}.carry+${row}.support+${row}.resistance))`;
export const sustainedFollowing=1.45;

/** A portable form change is earned only when a certified run crosses the threshold. */
export function crowdMomentumSql(row:string):string{
 const threshold=sustainedFollowing/decay;
 return `CASE
  WHEN ${row}.carry<${threshold*decay} AND ${total(row)}>=${threshold} THEN 1
  WHEN ${row}.carry>-${threshold*decay} AND ${total(row)}<=-${threshold} THEN -0.75
  ELSE 0 END`;
}

/** In-week scoring and booking use the prior signal even after a TV result exists. */
export function crowdFollowingSql(row:string,week:string):string{
 return `CASE WHEN ${row}.week_index=${week} THEN ${row}.carry
  WHEN ${row}.week_index<${week} THEN ${total(row)}*power(${decay}::float8,${week}-${row}.week_index)
  ELSE 0 END`;
}

export async function settleCrowdFollowing(tx:SqlRows,scope:{worldId:string;promotionId:string;year:number;week:number},
 changes:readonly EarnedOvernessChange[]){
 const signals=changes.flatMap(change=>Object.entries(change.following??{}).map(([context,evidence])=>({
  person_id:change.personId,context,...evidence,
 })));
 if(!signals.length)return;
 // Store one positive and one negative extreme for each week and context.
 // TV and PPV can change the strongest evidence without padding the sample count.
 const written=await tx.query<{person_id:string}>(`
 INSERT INTO ppw_crowd_following AS prior
  (world_id,promotion_id,person_id,context,week_index,carry,support,resistance)
 SELECT $1,$2,x.person_id,x.context,$3,0,x.support,x.resistance
 FROM jsonb_to_recordset($4::jsonb) x(person_id text,context text,support float8,resistance float8)
 ON CONFLICT(world_id,promotion_id,person_id,context) DO UPDATE SET
  carry=${crowdFollowingSql("prior","excluded.week_index")},
  support=CASE WHEN prior.week_index=excluded.week_index
   THEN greatest(prior.support,excluded.support) ELSE excluded.support END,
  resistance=CASE WHEN prior.week_index=excluded.week_index
   THEN least(prior.resistance,excluded.resistance) ELSE excluded.resistance END,
  week_index=excluded.week_index
 WHERE prior.week_index<=excluded.week_index
 RETURNING person_id`,[scope.worldId,scope.promotionId,(scope.year-1)*52+scope.week-1,JSON.stringify(signals)]);
 if(written.length!==signals.length)throw new Error("Crowd following arrived after a newer certified week");
}
