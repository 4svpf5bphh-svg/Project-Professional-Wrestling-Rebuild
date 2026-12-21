import assert from "node:assert/strict";
import {
  fresh,
  resolve,
  sample,
  finish,
  blocked,
} from "./preview/public/war/rules.js";
const s = resolve(fresh());
const a = { market: 0, person: 0 },
  b = { market: 1, person: 1 };
const clash = resolve(s, [a, { ...a, person: 2 }]);
assert.deepEqual(clash, resolve(s, [a, { ...a, person: 2 }]));
assert.ok(clash.clash);
assert.deepEqual(clash.gains[0].slice().sort(), [0, clash.winner ? 6 : 8]);
const first = resolve(s, [a, b]);
assert.equal(resolve(resolve(first), [a, b]).gains[0][0], 7);
assert.equal(finish(first.gains), null);
for (let person = 4; person < 8; person++)
  assert.throws(() => resolve(s, [{ ...a, person }, b]));
assert.ok(blocked(0, true));
assert.equal(resolve(s, [null, b], [true, false]).visits.length, 3);
const last = sample(13).at(-1);
assert.equal(last.week, 13);
assert.equal(last.champion, finish(last.gains));
assert.throws(() => resolve(last));
console.log(last.champion);
