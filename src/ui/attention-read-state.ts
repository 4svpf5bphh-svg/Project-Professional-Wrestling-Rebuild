import type {PlayerWorldOverview} from "../db/player-world-overview.js";

/** Mirror a successful acknowledgement in the current scoped snapshot. */
export function removeReadAttention(overview:PlayerWorldOverview|null,ids:readonly string[]){
 const attention=overview?.promotion?.attention;
 if(!attention)return;
 const read=new Set(ids);
 const unseen=<T extends {id:string}>(items:T[]|undefined)=>items?.filter(item=>!read.has(item.id));
 attention.offerResults=unseen(attention.offerResults);
 attention.dateDecisions=unseen(attention.dateDecisions);
 attention.backstageResults=unseen(attention.backstageResults);
 attention.titleNews=unseen(attention.titleNews);
 attention.injuryNews=unseen(attention.injuryNews);
 attention.medicalClearances=unseen(attention.medicalClearances);
 attention.businessUpdates=unseen(attention.businessUpdates);
 attention.marketResults=unseen(attention.marketResults);
}
