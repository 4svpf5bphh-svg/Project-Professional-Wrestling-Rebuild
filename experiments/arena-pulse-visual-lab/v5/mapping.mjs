// Review aliases only. Bind a curated list of existing venue IDs at adoption.
export const venues = [
  ["Union Hall", 450],
  ["The Meridian", 8000],
  ["Crown Stadium", 58000],
  ["Eastbank Drill Hall", 750],
  ["Victoria Pavilion", 5500],
  ["Harbour Field", 42500],
];
export function occupancy(attendance, capacity, venue) {
  if (
    !Number.isFinite(attendance) ||
    attendance < 0 ||
    !Number.isFinite(capacity) ||
    capacity <= 0
  )
    return null;
  if (attendance === 0) return 0;
  const percent = Math.min(100, (100 * attendance) / capacity);
  const bands = venue === 1 ? [10, 25, 50, 75, 85, 100] : [10, 25, 50, 75, 100];
  return bands.reduce((best, n) =>
    Math.abs(percent - n) < Math.abs(percent - best) ? n : best,
  );
}
