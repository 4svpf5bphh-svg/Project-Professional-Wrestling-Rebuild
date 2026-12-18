import assert from "node:assert/strict";
import shots from "../v4/shots.json" with { type: "json" };
import { inverse } from "./project.mjs";
import { occupancy } from "./mapping.mjs";
for (const [id, { planes }] of Object.entries(shots)) {
  for (const plane of planes) {
    const [a, b, c, d, e, f, g, h, i] = inverse(plane);
    plane.forEach(([x, y], index) => {
      const z = x * g + y * h + i;
      const u = (a * x + b * y + c) / z,
        v = (d * x + e * y + f) / z;
      assert.ok(
        Math.abs(u - [0, 1, 1, 0][index]) < 1e-6 &&
          Math.abs(v - [0, 0, 1, 1][index]) < 1e-6,
        id,
      );
    });
  }
}
for (const [attendance, capacity, expected] of [
  [null, 8000, null],
  [0, 8000, 0],
  [1, 8000, 10],
  [6000, 8000, 75],
  [6800, 8000, 85],
  [8800, 8000, 100],
  [8000, null, null],
  [0, 0, null],
  [-1, 100, null],
]) {
  assert.equal(occupancy(attendance, capacity, 1), expected);
}
console.log("Projection corner and occupancy checks passed");
