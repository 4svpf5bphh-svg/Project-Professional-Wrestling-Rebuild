import test from "node:test";
import assert from "node:assert/strict";
import {rosterAlignment,rosterAlignmentCount} from "../src/domain/roster-alignments.js";
import {effectiveWrestlerAlignment} from "../src/domain/original-alignment.js";
import {CANONICAL_GENESIS_PLAYABLE_POPULATION,filterExcludedGenesisSource} from "../src/domain/owner-roster-exclusions.js";
import {evaluateArchivedShowAlignments,sideAlignment} from "../src/simulation/legacy/show-alignment.js";

test("the whole playable roster starts with a curated alignment",()=>{
 assert.equal(rosterAlignmentCount,CANONICAL_GENESIS_PLAYABLE_POPULATION);
 const people=Array.from({length:643},(_,i)=>({id:"person-"+String(i+1).padStart(4,"0")}));
 const playable=filterExcludedGenesisSource({people,contracts:[],teams:[],teamMemberships:[],
  wrestlerPromotionAffiliations:[],personas:[],promotions:[],markets:[],venues:[],promotionMarketStates:[],
  promotionStandings:[],world:{}} as never).people;
 for(const p of playable)assert.ok(rosterAlignment(p.id),p.id);
 for(const id of ["kp-talent-1","person-9999","ppw-manager-paul-heyman","person-00066"])
  assert.equal(rosterAlignment(id),null);
});
test("known wrestlers are who fans expect and saved turns still win",()=>{
 for(const [id,expected] of [["person-0206","HEEL"],["person-0615","FACE"],["person-0022","FACE"],
  ["person-0472","HEEL"],["person-0337","TWEENER"]] as const)
  for(const seed of [1,20261019])assert.equal(effectiveWrestlerAlignment(seed,id,null,null),expected);
 assert.equal(effectiveWrestlerAlignment(1,"person-0206","FACE",null),"FACE");
});
test("tag partners share a reading and unclear matches stay neutral",()=>{
 assert.equal(sideAlignment(["HEEL","HEEL"]),"HEEL");
 assert.equal(sideAlignment(["HEEL","FACE"]),"TWEENER");
 const base={position:0,aId:"a",bId:"c",aAlignment:"FACE",bAlignment:"HEEL"} as const;
 const turn=(personId:string)=>[{personId,weekIndex:9,method:"OFFSCREEN_SWITCH",changed:true}] as const;
 const run=(extra:object,history:readonly {personId:string;weekIndex:number;method:"OFFSCREEN_SWITCH";changed:boolean}[]=[])=>
  evaluateArchivedShowAlignments([{matchId:"m",...base,...extra}],history,10)[0]!;
 assert.equal(run({people:["a","b","c","d"]}).modifier,2.2);
 assert.equal(run({neutral:true,people:["a","b","c"]}).modifier,0);
 assert.equal(run({people:["a","b","c","d"]},turn("d")).modifier,1.1);
});
