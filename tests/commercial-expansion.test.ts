import test from "node:test";
import assert from "node:assert/strict";
import {COMMERCIAL_COMPANIES,commercialOffers,foundingCommercialOffers,partnerResponse,
 commercialEntryRequirements,type CommercialKind} from "../src/domain/commercial-offers.js";
import {EXPANDED_COMMERCIAL_PARTNERS} from "../src/domain/commercial-expansion.js";
import {awardAiCommercialPartners,awardSealedCommercialBids,commercialPartnerFit,
 type AiCommercialCandidate} from "../src/domain/commercial-ai-market.js";
const reference={mediaReach:33,weeklyMediaReference:72612,weeklySponsorReference:43316};
const ctx={worldId:"commercial-five-manager",worldSeed:"20261019",year:1,week:5};
test("all 34 local commercial identities have distinct names and verified eligibility; eight plus seven opening options",()=>{
 const codes=Object.keys(COMMERCIAL_COMPANIES);
 assert.equal(codes.filter(c=>c.startsWith("BROADCAST_")).length,16);
 assert.equal(codes.filter(c=>c.startsWith("SPONSOR_")).length,18);
 assert.equal(new Set(Object.values(COMMERCIAL_COMPANIES).map(p=>p.name)).size,34);
 assert.equal(EXPANDED_COMMERCIAL_PARTNERS.length,18);
 for(const p of EXPANDED_COMMERCIAL_PARTNERS){
  assert.deepEqual(commercialEntryRequirements[p.code],p.entry);
  assert.equal(COMMERCIAL_COMPANIES[p.code]!.voice,p.identity.voice);
  assert.equal(partnerResponse(p.code,{tier:"INDEPENDENT",current:false}),p.identity.voice);
  assert.ok(p.entry.shows>=6);
  const tier=p.entry.tiers?.[0]??"INDEPENDENT";
  const evidence={tier,mediaReach:33,weeklyMediaIncome:72612,weeklySponsorIncome:43316,
   completedShows:12,averageCrowd:90,recentTvEpisodes:4,averageTvRating:4};
  assert.ok(commercialOffers(evidence).some(o=>o.code===p.code));
  assert.ok(!commercialOffers({...evidence,completedShows:0}).some(o=>o.code===p.code));
 }
 const opening=foundingCommercialOffers(reference);
 assert.equal(opening.filter(p=>p.kind==="BROADCAST").length,8);
 assert.equal(opening.filter(p=>p.kind==="SPONSOR").length,7);
 assert.ok(opening.every(o=>o.weeklyIncome>0&&[13,26].includes(o.termWeeks)));
 assert.deepEqual(commercialOffers({tier:"INDEPENDENT",mediaReach:33,weeklyMediaIncome:72612,
  weeklySponsorIncome:43316,completedShows:0,averageCrowd:null}),[]);
});
test("five human managers and eight AI rivals retain distinct exclusive partners; one AI award per kind",()=>{
 const opening=foundingCommercialOffers(reference);
 const kinds=["BROADCAST","SPONSOR"] as const;
 const makeBid=(promotion_id:string,kind:CommercialKind,offer_code:string,audience_fit=90,eligible=true)=>
  ({promotion_id,kind,offer_code,audience_fit,eligible});
 const humanBids=kinds.flatMap(kind=>opening.filter(o=>o.kind===kind).slice(0,5).map((o,i)=>
  makeBid("human-"+i,kind,o.code)));
 const rivals:AiCommercialCandidate[]=Array.from({length:8},(_,i)=>({
  promotion_id:"ai-"+i,active_kinds:[],tier:"INDEPENDENT",mediaReach:33,
  weeklyMediaIncome:72612,weeklySponsorIncome:43316,completedShows:12,
  averageCrowd:80+i,recentTvEpisodes:4,averageTvRating:.1+i*.01}));
 const initialTaken=new Set<string>();
 const initialAI=awardAiCommercialPartners(rivals,initialTaken,ctx);
 assert.equal(initialAI.length,2);
 const rivalBids=new Map(initialAI.map(a=>[a.offer.code,{score:commercialPartnerFit(a.promotion,a.offer.code),promotionId:a.promotion.promotion_id}]));
 const taken=new Set<string>();
 // A very strong human bid on a distinct code can beat a rival. Losing bids
 // remain unsigned; the subsequent AI auction sees the human winners.
 const high=humanBids.map(b=>({...b,audience_fit:10000}));
 const awards=awardSealedCommercialBids(high,taken,rivalBids,ctx);
 assert.equal(awards.length,10);
 assert.equal(new Set(awards.map(b=>b.offer_code)).size,10);
 assert.equal(new Set(awards.map(b=>b.promotion_id+":"+b.kind)).size,10);
 const ai=awardAiCommercialPartners(rivals,taken,ctx);
 assert.equal(ai.length,2);
 assert.ok(ai.every(a=>!taken.has(a.offer.code)));
 assert.equal(new Set(ai.map(a=>a.offer.kind)).size,2);
 const first=opening[0]!;
 const contested=Array.from({length:5},(_,i)=>makeBid("human-"+i,first.kind,first.code,100));
 const occupied=new Set<string>();
 const winner=awardSealedCommercialBids(contested,occupied,new Map(),ctx);
 assert.equal(winner.length,1);
 assert.deepEqual(awardSealedCommercialBids([...contested].reverse(),new Set(),new Map(),ctx),winner);
 assert.deepEqual(awardSealedCommercialBids(contested,new Set([first.code]),new Map(),ctx),[]);
 assert.deepEqual(awardSealedCommercialBids(contested,new Set(),new Map([[first.code,{score:101,promotionId:"ai-0"}]]),ctx),[]);
 assert.equal(awardSealedCommercialBids([makeBid("invalid",first.kind,first.code,200,false)],new Set(),new Map(),ctx).length,0);
});
test("expanded slots remain available to qualified AI after old partner inventory fills",()=>{
 const occupied=new Set(Object.keys(COMMERCIAL_COMPANIES).filter(c=>!EXPANDED_COMMERCIAL_PARTNERS.some(p=>p.code===c)));
 const candidate:AiCommercialCandidate={promotion_id:"ai",active_kinds:[],tier:"INDEPENDENT",
  mediaReach:33,weeklyMediaIncome:72612,weeklySponsorIncome:43316,completedShows:12,
  averageCrowd:80,recentTvEpisodes:4,averageTvRating:.2};
 const a=awardAiCommercialPartners([candidate],occupied,ctx);
 assert.equal(a.length,2);assert.ok(a.every(x=>!occupied.has(x.offer.code)));
});

test("founding references enable earned replacement terms without creating a guarantee or compounding previous contracts",()=>{
 const evidence={tier:"INDEPENDENT",mediaReach:33,weeklyMediaIncome:0,weeklySponsorIncome:0,
  completedShows:3,averageCrowd:70,foundingMediaReference:72612,foundingSponsorReference:43316};
 const before=structuredClone(evidence);
 const offers=commercialOffers(evidence);
 assert.equal(offers.find(o=>o.code==="BROADCAST_STABLE")?.weeklyIncome,Math.round(72612*1.12));
 assert.equal(offers.find(o=>o.code==="SPONSOR_LOCAL")?.weeklyIncome,Math.round(43316*1.08));
 assert.deepEqual(evidence,before);
 assert.deepEqual(commercialOffers({...evidence,completedShows:0}),[]);
 assert.deepEqual(commercialOffers({...evidence,averageCrowd:47}),[]);
 assert.deepEqual(commercialOffers({...evidence,foundingMediaReference:null,foundingSponsorReference:null}),[]);
 const cancelled=commercialOffers({...evidence,foundingMediaReference:null,completedShows:6});
 assert.ok(cancelled.some(o=>o.code==="BROADCAST_PULSE_STREAM"&&o.weeklyIncome<3500));
 assert.ok(!cancelled.some(o=>o.kind==="BROADCAST"&&o.code!=="BROADCAST_PULSE_STREAM"));
 assert.equal(cancelled.find(o=>o.code==="SPONSOR_LOCAL")?.weeklyIncome,Math.round(43316*1.08));
});
