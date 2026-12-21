import {PROGRAMME_BUILD_WINDOW} from "../domain/programme-signals.js";

/** Shared earned-build condition for the desk and certification. Match
 * results use the recorded crowd, while angles use the recorded impact. */
export function earnedProgrammeBuildSql(programme:string,throughWeek:string,kind:"MATCH"|"SEGMENT"){
 const {weeks,distinctWeeks,distinctChapters,matchCrowd,segmentImpact}=PROGRAMME_BUILD_WINDOW;
 const quality=kind==="MATCH"?`recent.crowd_response>=${matchCrowd}`:`recent.impact>=${segmentImpact}`;
 return `(SELECT count(DISTINCT recent.week_index)>=${distinctWeeks}
  AND count(DISTINCT recent.signature)>=${distinctChapters}
  FROM ppw_programme_resolved_activities recent
  WHERE recent.world_id=${programme}.world_id AND recent.promotion_id=${programme}.promotion_id
   AND recent.programme_id=${programme}.programme_id
   AND recent.week_index BETWEEN greatest(0,(${throughWeek})-${weeks-1}) AND (${throughWeek})
   AND ${quality})`;
}
