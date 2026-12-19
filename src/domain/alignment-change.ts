/** MPR11.9 (owner, 19 Dec): a promoter may set a wrestler's face, heel or
 * tweener alignment from the dossier. It is free when the audience has a
 * reason to accept it: the preparation week before the first show, a
 * wrestler who has just signed and not yet appeared for this promotion, one
 * kept off this promotion's shows for four or more weeks, or one returning
 * from an injury of four or more weeks. Otherwise the unexplained switch
 * costs momentum and a little popularity. A turn angle remains the on-screen
 * way to change alignment. Alignment is World-wide, so a wrestler who also
 * works for another player cannot be switched from one dossier.
 */
export type Alignment="FACE"|"HEEL"|"TWEENER";
export const ALIGNMENTS:readonly Alignment[]=["FACE","HEEL","TWEENER"];
export type FreeAlignmentReason="PREPARATION"|"JUST_SIGNED"|"OFF_TV"|"INJURY";
export const ALIGNMENT_ABSENCE_WEEKS=4;
export const UNEXPLAINED_SWITCH_COST={momentum:8,popularity:2} as const;
export interface AlignmentChangeEvidence{
 preparation:boolean;currentWeekIndex:number;
 /** Week index of the last certified appearance for this promotion since signing. */
 lastAppearanceWeekIndex:number|null;
 /** Longest medical absence (weeks) that is active or ended within four weeks. */
 recentInjuryWeeks:number|null;
}
export interface AlignmentChangeTerms{
 free:boolean;reason:FreeAlignmentReason|null;
 momentumCost:number;popularityCost:number;
 /** Change method recorded in the alignment history. */
 method:"INITIAL_PRESENTATION"|"JUST_SIGNED"|"RETURNING"|"OFFSCREEN_SWITCH";
}
export function alignmentChangeTerms(e:AlignmentChangeEvidence):AlignmentChangeTerms{
 if(!Number.isSafeInteger(e.currentWeekIndex)||e.currentWeekIndex<0||
  e.lastAppearanceWeekIndex!==null&&(!Number.isSafeInteger(e.lastAppearanceWeekIndex)||e.lastAppearanceWeekIndex>e.currentWeekIndex)||
  e.recentInjuryWeeks!==null&&(!Number.isFinite(e.recentInjuryWeeks)||e.recentInjuryWeeks<0))
  throw new Error("Invalid alignment change evidence");
 const free=(reason:FreeAlignmentReason,method:AlignmentChangeTerms["method"]):AlignmentChangeTerms=>
  ({free:true,reason,momentumCost:0,popularityCost:0,method});
 if(e.preparation)return free("PREPARATION","INITIAL_PRESENTATION");
 if(e.lastAppearanceWeekIndex===null)return free("JUST_SIGNED","JUST_SIGNED");
 if(e.currentWeekIndex-e.lastAppearanceWeekIndex>=ALIGNMENT_ABSENCE_WEEKS)return free("OFF_TV","RETURNING");
 if((e.recentInjuryWeeks??0)>=ALIGNMENT_ABSENCE_WEEKS)return free("INJURY","RETURNING");
 return {free:false,reason:null,momentumCost:UNEXPLAINED_SWITCH_COST.momentum,
  popularityCost:UNEXPLAINED_SWITCH_COST.popularity,method:"OFFSCREEN_SWITCH"};
}
export function alignmentChangeCopy(t:AlignmentChangeTerms):string{
 if(t.reason==="PREPARATION")return "Free during the preparation week, before the first show.";
 if(t.reason==="JUST_SIGNED")return "Free: they have not appeared on your shows yet, so the crowd meets them fresh.";
 if(t.reason==="OFF_TV")return "Free: they have been off your shows for "+ALIGNMENT_ABSENCE_WEEKS+"+ weeks and can return with a new attitude.";
 if(t.reason==="INJURY")return "Free: they are coming back from a long injury and can return with a new attitude.";
 return "An unexplained switch confuses the crowd: −"+t.momentumCost+" momentum and −"+t.popularityCost+
  " popularity. A turn angle on a show is the way to do it without the penalty.";
}
