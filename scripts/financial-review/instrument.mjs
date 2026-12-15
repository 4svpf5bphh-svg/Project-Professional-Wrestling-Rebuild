import {readFileSync,writeFileSync,copyFileSync} from "node:fs";
import {resolve} from "node:path";
const [root,fixture]=process.argv.slice(2);
if(!root||!fixture)throw Error("Usage: instrument.mjs checkout fixture");
const path=resolve(root,"tests/phase17-certified-three-year-world-postgres.test.ts");
let source=readFileSync(path,"utf8");
function insert(anchor,replacement){
 if(source.split(anchor).length!==2)throw Error("Expected unique harness anchor: "+anchor);
 source=source.replace(anchor,replacement);
}
insert('import test from "node:test";','import test from "node:test";\nimport {financialSnapshot,financialFinish} from "./fixtures/mpr10-financial-review.js";');
insert('  diagnostic("genesis seeded");','  const financialSnapshots=[await financialSnapshot(db.pool,world,0)];\n  diagnostic("genesis seeded");');
insert('   assert.equal(published,true,"World did not publish Week "+week+": "+trace.join(", "));','   assert.equal(published,true,"World did not publish Week "+week+": "+trace.join(", "));\n   financialSnapshots.push(await financialSnapshot(db.pool,world,week));');
insert('  if(original||foundations==="tiers"||weeks<52)return;','  assert.ok(original&&weeks===52&&seed===20261019);\n  assert.equal(blockedFetch.mock.callCount(),0);\n  await financialFinish(db.pool,world,original,financialSnapshots,process.env.PPW_FINANCIAL_OUTPUT!);\n  if(original||foundations==="tiers"||weeks<52)return;');
copyFileSync(fixture,resolve(root,"tests/fixtures/mpr10-financial-review.ts"));
writeFileSync(path,source);
