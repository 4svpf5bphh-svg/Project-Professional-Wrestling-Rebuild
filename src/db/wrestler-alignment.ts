/** MPR11.9: dossier alignment changes. See src/domain/alignment-change.ts. */
import {applyWorldCommand} from "./world-commands.js";
import type {TransactionPool} from "./transaction.js";
import {alignmentChangeTerms,ALIGNMENTS,ALIGNMENT_ABSENCE_WEEKS,type Alignment,
 type AlignmentChangeEvidence} from "../domain/alignment-change.js";
import {effectiveWrestlerAlignment} from "../domain/original-alignment.js";

/** One JSON object of evidence for a person ($1 world, $2 promotion, $4 week
 * index), in the scope of an outer ppw_people row aliased p. */
export const alignmentEvidenceSql=(person="p")=>String.raw`jsonb_build_object(
 'preparation',(SELECT preparation_week IS NOT NULL FROM ppw_worlds WHERE world_id=$1),
 'lastAppearance',(SELECT max((shown.year-1)*52+shown.week-1)
  FROM ppw_contracts signed
  JOIN ppw_completed_shows shown ON shown.world_id=signed.world_id AND shown.promotion_id=signed.promotion_id
   AND (shown.year-1)*52+shown.week-1>=signed.start_week_index
  JOIN ppw_card_slots slot ON slot.world_id=shown.world_id AND slot.draft_id=shown.show_id
  WHERE signed.world_id=$1 AND signed.promotion_id=$2 AND signed.person_id=${person}.person_id
   AND signed.status='SIGNED' AND signed.start_week_index<=$4 AND signed.expires_week_index>=$4
   AND jsonb_path_exists(slot.payload,'$.** ? (@ == $id)',jsonb_build_object('id',${person}.person_id))),
 'injuryWeeks',(SELECT max(greatest(hurt.weeks_out,hurt.cleared_week_index-hurt.injured_week_index))
  FROM ppw_medical_absences hurt WHERE hurt.world_id=$1 AND hurt.person_id=${person}.person_id
   AND hurt.injured_week_index<=$4 AND hurt.cleared_week_index>=$4-${ALIGNMENT_ABSENCE_WEEKS}))`;
export function alignmentEvidence(raw:unknown,currentWeekIndex:number):AlignmentChangeEvidence{
 const x=(raw&&typeof raw==="object"?raw:{}) as Record<string,unknown>;
 const n=(v:unknown)=>v===null||v===undefined?null:Number(v);
 return {preparation:x.preparation===true,currentWeekIndex,
  lastAppearanceWeekIndex:n(x.lastAppearance),recentInjuryWeeks:n(x.injuryWeeks)};
}

export interface AlignmentEdit{worldId:string;promotionId:string;playerId:string;personId:string;
 alignment:Alignment;requestId:string;expectedRevision:number}
export async function setWrestlerAlignment(pool:TransactionPool,s:AlignmentEdit){
 if(!ALIGNMENTS.includes(s.alignment))throw new Error("Choose face, heel or tweener");
 return applyWorldCommand(pool,{worldId:s.worldId,playerId:s.playerId,
  requestId:s.requestId,expectedRevision:s.expectedRevision,
  commandType:"SET_WRESTLER_ALIGNMENT",requiresOpenWeek:true,
  execute:async tx=>{
   const rows=await tx.query<{year:number;week:number;seed:string;status:string;
    default_alignment:string|null;promotion_alignment:string|null;own:boolean;shared:boolean;evidence:unknown}>(String.raw`
    WITH now AS (SELECT w.year,w.week,w.seed::text AS seed,(w.year-1)*52+w.week-1 AS idx
     FROM ppw_worlds w JOIN ppw_promotion_controls c ON c.world_id=w.world_id
      AND c.promotion_id=$2 AND c.player_id=$3 AND c.active
     JOIN ppw_memberships m ON m.world_id=c.world_id AND m.player_id=c.player_id AND m.status='ACTIVE'
     WHERE w.world_id=$1 AND w.phase='OPEN')
    SELECT now.year,now.week,now.seed,p.status,p.default_alignment,aligned.alignment AS promotion_alignment,
     EXISTS(SELECT FROM ppw_contracts own WHERE own.world_id=$1 AND own.promotion_id=$2
      AND own.person_id=p.person_id AND own.status='SIGNED'
      AND own.start_week_index<=now.idx AND own.expires_week_index>=now.idx) AS own,
     EXISTS(SELECT FROM ppw_contracts other JOIN ppw_promotion_controls rival
      ON rival.world_id=other.world_id AND rival.promotion_id=other.promotion_id AND rival.active
      WHERE other.world_id=$1 AND other.person_id=p.person_id AND other.promotion_id<>$2
       AND other.status='SIGNED' AND other.start_week_index<=now.idx
       AND other.expires_week_index>=now.idx) AS shared,
     ${alignmentEvidenceSql("p").replaceAll("$4","now.idx")} AS evidence
    FROM now JOIN ppw_people p ON p.world_id=$1 AND p.person_id=$4
    LEFT JOIN ppw_promotion_wrestler_alignments aligned ON aligned.world_id=p.world_id
     AND aligned.promotion_id=$2 AND aligned.person_id=p.person_id
    FOR UPDATE OF p`,[s.worldId,s.promotionId,s.playerId,s.personId]);
   const row=rows[0];
   if(!row)throw new Error("Wrestler profile access denied");
   if(!row.own||row.status!=="ACTIVE")throw new Error("Only your current roster can be changed");
   if(row.shared)throw new Error("This wrestler also works for another promoter. Use a turn angle on a show instead.");
   const current=effectiveWrestlerAlignment(row.seed,s.personId,row.default_alignment,row.promotion_alignment);
   if(current===s.alignment)throw new Error("They are already a "+s.alignment.toLowerCase());
   const index=(row.year-1)*52+row.week-1;
   const terms=alignmentChangeTerms(alignmentEvidence(row.evidence,index));
   await tx.query(String.raw`
    UPDATE ppw_people SET default_alignment=$3,
     momentum=CASE WHEN momentum IS NULL THEN NULL ELSE greatest(0,momentum-$4) END,
     popularity=CASE WHEN popularity IS NULL THEN NULL ELSE greatest(0,popularity-$5) END
    WHERE world_id=$1 AND person_id=$2`,
    [s.worldId,s.personId,s.alignment,terms.momentumCost,terms.popularityCost]);
   // A promotion-only override would contradict the portable identity.
   await tx.query("DELETE FROM ppw_promotion_wrestler_alignments WHERE world_id=$1 AND promotion_id=$2 AND person_id=$3",
    [s.worldId,s.promotionId,s.personId]);
   await tx.query(String.raw`
    INSERT INTO ppw_promotion_alignment_changes(world_id,promotion_id,person_id,year,week,method,changed)
    VALUES($1,$2,$3,$4,$5,$6,true)`,
    [s.worldId,s.promotionId,s.personId,row.year,row.week,terms.method]);
   return {personId:s.personId,from:current,to:s.alignment,free:terms.free,reason:terms.reason,
    momentumCost:terms.momentumCost,popularityCost:terms.popularityCost};
  }});
}
