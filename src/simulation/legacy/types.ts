/** Minimal type seam for verbatim legacy wrestling calculations.
 * Only the imports, not the original mathematical algorithms, were changed.
 * Full old WorldState is intentionally NOT imported into the new DB runtime.
 */
export const MATCH_INTENTS=[
 "COMPETITIVE","SHOWCASE","DOMINANT","TECHNICAL","HIGH_RISK","STORY","PROTECTIVE","EPIC",
] as const;
export type MatchIntent=(typeof MATCH_INTENTS)[number];
export function isMatchIntent(value:unknown):value is MatchIntent{
 return MATCH_INTENTS.some(intent=>intent===value);
}
export interface MatchStyleProfile {
 competitiveness:number;technical:number;story:number;
 intensity:number;risk:number;epic:number;
}
export interface Match {
 intent:MatchIntent;
 plannedFinish?:import("./match-finishes.js").MatchFinish;
 actualFinish?:import("./match-finishes.js").MatchFinish|null;
}
