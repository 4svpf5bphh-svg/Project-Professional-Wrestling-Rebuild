import {readFileSync,writeFileSync} from "node:fs";
import assert from "node:assert/strict";
const [base,candidate,out]=process.argv.slice(2);
const a=JSON.parse(readFileSync(base)),b=JSON.parse(readFileSync(candidate));
assert.equal(a.seed,b.seed);
const num=v=>v===null||v===undefined?null:Number(v);
const delta=(x,y)=>Object.fromEntries(Object.keys(x).filter(k=>typeof x[k]==="number"||typeof x[k]==="string"&&/^-?\d+(\.\d+)?$/.test(x[k])).filter(k=>num(y[k])!==null&&Number.isFinite(num(y[k]))).map(k=>[k,num(y[k])-num(x[k])]));
const result=a.finance.map(x=>{
 const y=b.finance.find(z=>z.promotion_id===x.promotion_id);assert.ok(y);
 const id=x.promotion_id;
 const select=(data,week)=>data.snapshots[week].promotions.find(p=>p.promotion_id===id);
 const opening=[select(a,0),select(b,0)],closing=[select(a,52),select(b,52)];
 assert.equal(opening[0].cash,opening[1].cash);
 const runway=f=>Number(f.ledger_net)<0?Number(f.cash)*52/-Number(f.ledger_net):null;
 const showClasses=["REGULAR","PREMIUM"].map(booking_class=>{
  const before=a.shows.find(s=>s.promotion_id===id&&s.booking_class===booking_class);
  const after=b.shows.find(s=>s.promotion_id===id&&s.booking_class===booking_class);
  return {booking_class,before,after,delta:before&&after?delta(before,after):null};
 });
 return {id,name:closing[1].name,opening,closing,before:x,after:y,delta:delta(x,y),
  runwayWeeks:[runway(x),runway(y)],showClasses};
});
assert.equal(result.length,13);
writeFileSync(out,JSON.stringify(result,null,2));
console.log("Promotion | baseline cash | candidate cash | delta | baseline runway | candidate runway");
for(const r of result)console.log([r.name,r.before.cash,r.after.cash,r.delta.cash,...r.runwayWeeks.map(v=>v===null?"non-burning":v.toFixed(1))].join(" | "));
