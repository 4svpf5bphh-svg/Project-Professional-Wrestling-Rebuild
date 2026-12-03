export const factionRoles=["LEADER","ENFORCER","PROSPECT"] as const;
export type FactionRole=typeof factionRoles[number];
export function isFactionRole(value:unknown):value is FactionRole{
 return typeof value==="string"&&factionRoles.includes(value as FactionRole);
}
export const factionWarTensionWeeks=2;
export const factionEvidenceWeeks=8;
