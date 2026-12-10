/** Certified match cast, grouped by side. Singleton sides cover both singles and free-for-alls. */
export interface AiCertifiedLineup {
 weekIndex: number;
 sides: readonly (readonly string[])[];
 featured: boolean;
}

export function aiLineupKey(sides: AiCertifiedLineup["sides"]): string {
 return JSON.stringify(sides.map(side => JSON.stringify([...side].sort())).sort());
}

export function aiBookingHistory(matches: readonly AiCertifiedLineup[], weekIndex: number) {
 const lineups = new Map<string, number>();
 const appearances = new Map<string, number>();
 for (const match of matches) {
  const age = weekIndex - match.weekIndex;
  if (age < 1 || age > 8) continue;
  const weight = (9 - age) / 8;
  const key = aiLineupKey(match.sides);
  lineups.set(key, (lineups.get(key) ?? 0) + weight * (match.featured ? .65 : 1));
  for (const id of new Set(match.sides.flat())) {
   appearances.set(id, (appearances.get(id) ?? 0) + weight);
  }
 }
 return {
  repeat: (sides: AiCertifiedLineup["sides"]) => lineups.get(aiLineupKey(sides)) ?? 0,
  exposure: (personId: string) => appearances.get(personId) ?? 0,
 };
}
