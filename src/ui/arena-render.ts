export {paint,palettes} from "./arena-layers.mjs";
export function occupancy(attendance:number, capacity:number, venue:number) {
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
