import test from "node:test";
import assert from "node:assert/strict";
import {LEGENDS_CATALOGUE,LIVE_LEGENDS,LEGEND_TIER_PRICES,findLegend,legendUnlockEligible}
 from "../src/domain/legends-catalogue.js";
import {validateKpAction} from "../src/db/kayfabe-points.js";
import {LEGEND_CARD_PHOTO_CREDITS} from "../src/content/legend-card-photo-credits.js";
import {computeCertifiedLegendMatchMetrics} from "../src/db/legends-settlement.js";
import {PLANNED_BOBBY_HEENAN} from "../src/domain/planned-legend-definitions.js";
import {paceLegendForOneWorld} from "../src/domain/legend-progression.js";

const match=(match_id:string,stars:number|null,cast:string[],overrides:{
 booking_class?:string;last_position?:number;position?:number;family?:string;
 stipulation?:string;finish?:string;crowd?:number
}={})=>({
 match_id,position:overrides.position??1,last_position:overrides.last_position??1,
 rating_stars:stars===null?null:String(stars),
 booking_class:overrides.booking_class??"REGULAR",
 actual_finish:overrides.finish??"CLEAN_PIN",crowd_response:overrides.crowd??75,
 payload:{stipulation:overrides.stipulation??"STANDARD",
  participants:cast.map(personId=>({personId,contractId:"contract:"+personId}))},
 evidence_json:{booking:{family:overrides.family??"INDIVIDUAL"}}
});
test("four curated tiers, real team and women's legends, authentic named cards not fabricated",()=>{
 const original=LEGENDS_CATALOGUE.slice(0,48);
 assert.equal(LEGENDS_CATALOGUE.length,130);
 assert.deepEqual(new Set(LEGENDS_CATALOGUE.map(x=>x.id)).size,130);
 assert.deepEqual(new Set(LEGENDS_CATALOGUE.map(x=>x.name.toLowerCase())).size,130);
 assert.deepEqual([...new Set(LEGENDS_CATALOGUE.map(x=>x.tier))].sort(),
  ["CULT","ICON","IMMORTAL","LEGEND"]);
 assert.ok(LEGENDS_CATALOGUE.filter(x=>x.division==="WOMEN").length>=5);
 assert.equal(LIVE_LEGENDS.length,130);
 assert.equal(LIVE_LEGENDS.every(x=>x.hints?.length===2),true);
 assert.equal(findLegend("road-warriors")?.roster.length,2);
 assert.equal(findLegend("road-warriors")?.roster[0]?.name,"Road Warrior Hawk");
 assert.equal(LIVE_LEGENDS.every(x=>x.metric&&x.target&&x.roster.length),true);
 assert.equal(findLegend("undertaker")?.cardAsset,
  "/assets/legends/undertaker-immortal-card.webp");
 assert.equal(original.filter(x=>x.cardAsset!==null).length,48);
 assert.ok(original.every(x=>x.cardAsset===
  "/assets/legends/"+x.id+"-"+x.tier.toLowerCase()+"-card.webp"));
 for(const [id,tier] of [["jerry-lynn","cult"],["taz","cult"],
  ["trish-stratus","legend"],["undertaker","immortal"]] as const)
  assert.equal(findLegend(id)?.cardAsset,"/assets/legends/"+id+"-"+tier+"-card.webp");
 assert.equal(LIVE_LEGENDS.every(x=>x.roster.length>=1&&x.roster.length<=4),true);
 assert.equal(LIVE_LEGENDS.every(x=>x.clue!=="A chapter of wrestling history awaits its moment."),true);
 assert.ok(new Set(LIVE_LEGENDS.map(x=>x.metric)).size>=18);
 assert.equal(LEGENDS_CATALOGUE.filter(x=>x.status==="PLANNED").length,0);
 assert.equal(Object.keys(LEGEND_CARD_PHOTO_CREDITS).length,48);
 assert.equal(LEGENDS_CATALOGUE.filter(x=>x.cardAsset!==null).length,130);
 assert.ok(original.every(x=>LEGEND_CARD_PHOTO_CREDITS[x.id]?.sourcePage.startsWith("https://")),
  "Original cards retain photographer and licensing-status metadata");
 assert.ok(Object.values(LEGEND_CARD_PHOTO_CREDITS).every(x=>
  /^(CC BY(?:-SA)? [234]\.0|CC0|Unverified - hobby draft)$/.test(x.license)&&
  x.author.trim().length>2&&x.sourcePage.startsWith("https://")));
 for(const id of ["mr-perfect","road-warriors","el-santo"]){
  assert.equal(LEGEND_CARD_PHOTO_CREDITS[id].license,"Unverified - hobby draft");
  assert.ok(findLegend(id)?.cardAsset?.endsWith("-card.webp"),
   "Displaying an existing draft must not falsely mark its image rights as cleared");
 }
 assert.ok(LEGEND_TIER_PRICES.IMMORTAL>LEGEND_TIER_PRICES.ICON);
 assert.ok(LEGEND_TIER_PRICES.CULT>500);
});
test("the released Immortal manager keeps the authored identity and paced achievement",()=>{
 const planned=paceLegendForOneWorld(PLANNED_BOBBY_HEENAN);
 const heenan=findLegend(planned.id);
 assert.ok(heenan);
 assert.deepEqual(heenan,{...planned,status:"ACTIVE",cardAsset:"/assets/legends/bobby-heenan-immortal-card.webp"});
 assert.equal(heenan.tier,"IMMORTAL");
 assert.equal(heenan.visibility,"SECRET");
 assert.equal(heenan.roster[0]?.managerOnly,true);
 assert.equal(heenan.roster[0]?.managerSkill,98);
 assert.equal(heenan.roster[0]?.division,null);
 assert.equal(PLANNED_BOBBY_HEENAN.target,175);
 assert.equal(heenan.target,1050);
 assert.equal(legendUnlockEligible(heenan,{HOT_ANGLES:1049}),false);
 assert.equal(legendUnlockEligible(heenan,{HOT_ANGLES:1050}),true);
});
test("real achievement evidence, never speculative or tier-based match advantage",()=>{
 const eddie=findLegend("eddie-guerrero")!;
 assert.ok(eddie.target!>12);
 assert.equal(legendUnlockEligible(eddie,{DIRTY_FINISHES:eddie.target!-1}),false);
 assert.equal(legendUnlockEligible(eddie,{DIRTY_FINISHES:eddie.target!}),true);
 const trish=findLegend("trish-stratus")!;
 assert.ok(trish.target!>10);
 assert.equal(legendUnlockEligible(trish,{CLASSICS:900,WOMENS_CLASSICS:trish.target!-1}),false);
 assert.equal(legendUnlockEligible(trish,{WOMENS_CLASSICS:trish.target!}),true);
 for(const id of ["bret-hart","sabu"]){
  const legend=findLegend(id)!;
  assert.equal(legendUnlockEligible(legend,{[legend.metric!]:legend.target!-1}),false);
  assert.equal(legendUnlockEligible(legend,{[legend.metric!]:legend.target!}),true);
 }
 for(const wrestler of LIVE_LEGENDS.flatMap(x=>x.roster)){
  assert.ok(wrestler.ring>=0&&wrestler.ring<=100);
  assert.ok(wrestler.age>=20&&wrestler.age<=45);
 }
 assert.equal(validateKpAction({kind:"COLLECT_LEGEND",legendId:"sting",
  requestId:"r1"}).kind,"COLLECT_LEGEND");
 assert.throws(()=>validateKpAction({kind:"COLLECT_LEGEND",legendId:"invented",
  requestId:"r1"}),/Unknown/);
});
test("verified ratings and divisions never count bogus or incomplete accomplishments",()=>{
 const divisions=new Map([["a","WOMEN"],["b","WOMEN"],
  ["c","MEN"],["d","MEN"]]);
 const metrics=computeCertifiedLegendMatchMetrics([
  match("a",4.8,["a","b"],{booking_class:"PREMIUM"}),
  match("b",4.3,["c","d"],{family:"TEAMS",booking_class:"PREMIUM",
   position:1,last_position:3}),
  match("c",4,["a","b"]),
  match("d",5,["a","c"],{booking_class:"REGULAR"}),
  match("e",null,["c","d"]),
  match("f",5,["c"])
 ],divisions);
 assert.deepEqual({CLASSICS:metrics.CLASSICS,MASTERPIECES:metrics.MASTERPIECES,
  WOMENS_CLASSICS:metrics.WOMENS_CLASSICS,TAG_CLASSICS:metrics.TAG_CLASSICS,
  PREMIUM_MAIN_EVENTS:metrics.PREMIUM_MAIN_EVENTS},{
  CLASSICS:3,MASTERPIECES:2,WOMENS_CLASSICS:2,TAG_CLASSICS:1,PREMIUM_MAIN_EVENTS:1
 });
 assert.equal(metrics.WOMENS_MASTERPIECES,1);
 assert.equal(metrics.PREMIUM_CLASSICS,2);
 assert.equal(metrics.WEEKLY_CLASSICS,2);
 assert.equal(metrics.MAIN_EVENT_CLASSICS,2);
 assert.equal(metrics.FIVE_STARS,1);
 assert.equal(metrics.HARDCORE_MATCHES,0);
});

test("certified stipulations, real submissions and crowd responses power distinct Legends challenges",()=>{
 const divisions=new Map([["a","MEN"],["b","MEN"],["w","WOMEN"],["x","WOMEN"]]);
 const values=computeCertifiedLegendMatchMetrics([
  match("hardcore",4.25,["a","b"],{stipulation:"HARDCORE",finish:"CLEAN_PIN",crowd:91}),
  match("submission",3.5,["a","b"],{stipulation:"SUBMISSION",finish:"SUBMISSION",crowd:96}),
  match("ladder",4.8,["w","x"],{stipulation:"LADDER",finish:"RETRIEVAL",crowd:94,family:"TEAMS"}),
  match("incomplete",null,["a","b"],{stipulation:"HARDCORE",finish:"SUBMISSION",crowd:99})
 ],divisions);
 assert.equal(values.HARDCORE_MATCHES,2);
 assert.equal(values.HARDCORE_CLASSICS,2);
 assert.equal(values.STIPULATED_CLASSICS,2);
 assert.equal(values.SUBMISSIONS,1);
 assert.equal(values.BIG_REACTIONS,3);
 assert.equal(values.WOMENS_MASTERPIECES,1);
 assert.equal(values.TAG_MASTERPIECES,1);
});
