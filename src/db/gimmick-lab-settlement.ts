import type {SqlRows} from "./world-operations.js";
import type {SegmentCrowdContext} from "../simulation/legacy/segment-crowd.js";
import type {CompletedShowReceipt} from "../domain/completed-show-receipt.js";
import {gimmickLaunchAdjustment,gimmickLaunchOutcome} from "../domain/gimmick-lab.js";

export async function settleGimmickPresentations(tx:SqlRows,input:{
 worldId:string;promotionId:string;showId:string;year:number;week:number;
},contexts:readonly SegmentCrowdContext[],segments:CompletedShowReceipt["segments"],
 authoredTurns:readonly string[]){
 const changed=new Set(authoredTurns);
 const played=new Map(segments.map(segment=>[segment.slotId,segment]));
 const evidence=contexts.flatMap(({segment})=>{
  const result=played.get(segment.slotId);
  if(segment.outcome!=="HAPPENS"||!result)return [];
  const vignette=segment.kind==="VIDEO_PACKAGE"&&segment.scene?.purpose==="REINVENT_CHARACTER";
  if(!vignette&&segment.kind!=="TURN")return [];
  return segment.actorIds.filter(personId=>vignette||changed.has(personId)).map(personId=>({
   person_id:personId,slot_id:segment.slotId,position:segment.position,
   kind:vignette?"REPACKAGE":"TURN",crowd:result.crowdResponse,
   outcome:gimmickLaunchOutcome(result.crowdResponse),
  }));
 });
 if(!evidence.length)return new Map<string,number>();
 const index=(input.year-1)*52+input.week-1;
 const rows=await tx.query<{person_id:string;outcome:ReturnType<typeof gimmickLaunchOutcome>}>(`
  WITH evidence AS (
   SELECT * FROM jsonb_to_recordset($5::jsonb) AS x(person_id text,slot_id text,
    position integer,kind text,crowd double precision,outcome text)
  ), eligible AS (
   SELECT DISTINCT ON (x.person_id) x.*,
    CASE WHEN x.kind='TURN' THEN 'turn:'||$4::integer ELSE 'persona:'||persona.introduced_week_index END AS id
   FROM evidence x LEFT JOIN ppw_portable_personas persona ON persona.world_id=$1 AND persona.person_id=x.person_id
   WHERE (x.kind='TURN' OR (persona.provenance='NEGOTIATED'
    AND persona.changed_by_promotion_id=$2 AND persona.introduced_week_index BETWEEN greatest(0,$4-6) AND $4))
    AND NOT EXISTS(SELECT 1 FROM ppw_gimmick_presentations prior
     WHERE prior.world_id=$1 AND prior.person_id=x.person_id
      AND prior.week_index BETWEEN greatest(0,$4-11) AND $4)
   ORDER BY x.person_id,x.position,x.slot_id
  )
  INSERT INTO ppw_gimmick_presentations(world_id,person_id,presentation_id,promotion_id,show_id,slot_id,
   week_index,kind,crowd_response,outcome)
  SELECT $1,person_id,id,$2,$3,slot_id,$4,kind,crowd,outcome
  FROM eligible ON CONFLICT DO NOTHING RETURNING person_id,outcome`,
 [input.worldId,input.promotionId,input.showId,index,JSON.stringify(evidence)]);
 return new Map(rows.map(row=>[row.person_id,gimmickLaunchAdjustment(row.outcome)]));
}
