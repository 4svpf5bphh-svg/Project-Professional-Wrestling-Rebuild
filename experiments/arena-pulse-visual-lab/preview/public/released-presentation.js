// Shared with PPW release 6530b8d6e9bb235aa12f4e8efc79cd4fb4fd6fec. Regenerate with node sync-presentation.mjs.
const bands = [
  [0, "STFU!", "#a2aeca"],
  [20, "WHAT?!", "#d3afff"],
  [35, "WEAK POP", "#89b4eb"],
  [50, "GOOD POP", "#59d9b2"],
  [70, "HOT!", "#ffaf62"],
  [85, "MASSIVE POP!", "#ff7768"],
  [97, "MEGA POP!", "#ffda73"]
];
function reaction(score, reason) {
  if (!Number.isFinite(score) || score < 0 || score > 100) return null;
  const level = bands.filter(([floor]) => score >= floor).length - 1;
  const heat = reason === "HEEL_HEAT";
  return {
    level,
    phrase: heat ? score >= 85 ? "NUCLEAR HEAT!" : score >= 70 ? "LOUD BOOS!" : "HEEL HEAT" : bands[level][1],
    tint: heat ? "#ff9773" : bands[level][2]
  };
}
function titleWin(entry) {
  const t = entry.fallout?.title;
  return entry.type === "MATCH" && t?.changed === true && t.winnerName?.trim() && t.winnerName !== t.priorHolderName ? t : null;
}
function arenaVenue(venueId, capacity) {
  let hash = 0;
  for (const ch of venueId) hash = 31 * hash + ch.charCodeAt(0) | 0;
  return (capacity <= 1500 ? 0 : capacity < 25e3 ? 1 : 2) + 3 * (hash & 1);
}
function segmentTemperature(stars) {
  if (typeof stars !== "number" || !Number.isFinite(stars)) return null;
  const score = Math.max(0, Math.min(5, stars));
  if (score < 1) return {
    label: "Freezing Cold",
    tone: "cold",
    description: "The segment struggled to connect."
  };
  if (score < 2) return {
    label: "Cool",
    tone: "cool",
    description: "The idea landed quietly."
  };
  if (score < 3) return {
    label: "Mild",
    tone: "mild",
    description: "A respectable moment without a major spark."
  };
  if (score < 3.75) return {
    label: "Warming Up",
    tone: "warm",
    description: "The crowd is beginning to invest."
  };
  if (score < 4.5) return {
    label: "Hot",
    tone: "hot",
    description: "A strong on-air moment with clear impact."
  };
  return {
    label: "Boiling",
    tone: "boiling",
    description: "An exceptional segment that brought the house up."
  };
}
const trophyArtwork = '<svg viewBox="0 0 180 150" aria-hidden="true"><defs><linearGradient id="hiGold" x2="1" y2="1"><stop stop-color="#fff1bc"/><stop offset=".44" stop-color="#ba8844"/><stop offset="1" stop-color="#f0cc7e"/></linearGradient></defs><path d="M50 18H130V55Q130 83 100 95V111H122V128H58V111H80V95Q50 83 50 55Z" fill="url(#hiGold)" stroke="#f7df9e" stroke-width="2"/><path d="M50 27H25V49Q25 72 57 73M130 27H155V49Q155 72 123 73" fill="none" stroke="#dbb56d" stroke-width="8"/><path d="M90 37L95 48 108 49 98 57 101 70 90 64 79 70 82 57 72 49 85 48Z" fill="#382c20"/></svg>';
export {
  arenaVenue,
  bands,
  reaction,
  segmentTemperature,
  titleWin,
  trophyArtwork
};
