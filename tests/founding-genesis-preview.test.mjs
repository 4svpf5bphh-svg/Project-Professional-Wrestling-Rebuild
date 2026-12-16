import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {previewFoundingGenesis} from '../scripts/preview-founding-genesis.mjs';
import {commercialOffers,foundingCommercialOffers} from '../src/domain/commercial-offers.js';
const source=JSON.parse(readFileSync(process.env.PPW_FOUNDER_SOURCE??'source.json','utf8'));
const excluded=JSON.parse(readFileSync('docs/development/multiplayer-start/PROVISIONAL-EXCLUSIONS.json','utf8'));
const ids=['promotion-009','promotion-010','promotion-011','promotion-012','promotion-013'];
const byId=(arr,id)=>arr.find(x=>x.id===id);
test('all ten authentic fresh founder previews validate the existing import projection',()=>{
 const before=JSON.stringify(source),cut=new Set(excluded);
 for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){
  const selected=[ids[i],ids[j]],chosen=new Set(selected);
  const p=previewFoundingGenesis(source,excluded,selected);
  assert.equal(p.status,'OFFLINE_PREVIEW_NOT_AUTHORISED_FOR_IMPORT');
  assert.equal(p.source.people.length,543);
  assert.equal(p.receipt.founders.length,2);
  assert.equal(p.receipt.quoteOptions.length,15);
  assert.deepEqual(p.receipt.basis,{cashBeforeRecruitment:6000000,weeklyFixedOverhead:109791,
   mediaReach:33,weeklyMediaReference:72612,weeklySponsorReference:43316});
  const protectedContracts=c=>!chosen.has(c.promotionId)&&!cut.has(c.personId);
  assert.deepEqual(p.source.contracts.filter(protectedContracts),source.contracts.filter(protectedContracts));
  assert.deepEqual(p.source.promotions.filter(x=>!chosen.has(x.id)),source.promotions.filter(x=>!chosen.has(x.id)));
  for(const f of p.receipt.founders){
   const company=byId(p.source.promotions,f.promotionId);
   assert.equal(company.controllerType,'AI','preview cannot grant human control');
   assert.equal(company.cash,6000000-f.newRecruitmentBonus);
   assert.equal(company.weeklyMediaIncome,0);assert.equal(company.weeklySponsorIncome,0);
   assert.deepEqual(company.foundingCommercialReference,{weeklyMediaReference:72612,weeklySponsorReference:43316});
   assert.equal(company.weeklyFixedOverhead,109791);assert.equal(company.mediaReach,33);
   const roster=p.source.contracts.filter(c=>c.promotionId===f.promotionId&&c.status==='SIGNED');
   assert.equal(roster.length,16);assert.equal(roster.filter(c=>byId(p.source.people,c.personId).bookingDivision==='WOMEN').length,6);
   assert.equal(f.newRecruitmentBonus,roster.filter(c=>c.id.startsWith('founding:')).reduce((a,c)=>a+c.signingBonus,0));
   assert.equal(f.preseasonCashBeforeDeals,company.cash-2*(f.weeklyGuarantees+109791));
   for(const c of roster){assert.equal(c.datesUsed,0);
    const incumbent=byId(source.contracts,c.id);
    if(incumbent)assert.equal(c.creativeControl,incumbent.creativeControl??'NONE');
    assert(p.source.wrestlerPromotionAffiliations.some(a=>a.personId===c.personId&&a.promotionId===company.id));}
   assert.equal(f.historicalTeamIds.length,2);
   for(const teamId of f.historicalTeamIds)assert.equal(p.source.teamMemberships.filter(m=>m.teamId===teamId&&f.roster.includes(m.personId)).length,2);
   assert.equal(f.favourMenu.length,4);
   for(const guest of f.favourMenu){assert(!p.source.contracts.some(c=>c.personId===guest.id&&c.status==='SIGNED'));assert.equal(guest.dates,3);}
  }
  assert.equal(new Set(p.receipt.founders.flatMap(f=>[...f.roster,...f.favourMenu.map(g=>g.id)])).size,40);
  assert.deepEqual(previewFoundingGenesis(source,excluded,selected.slice().reverse()),p);
 }
 assert.equal(JSON.stringify(source),before);
});
test('founding quote uses existing catalogue and reference value, not fabricated completed shows or actual booked cash',()=>{
 const r={mediaReach:33,weeklyMediaReference:72612,weeklySponsorReference:43316};
 const deals=foundingCommercialOffers(r);
 assert.equal(deals.filter(x=>x.kind==='BROADCAST').length,8);
 assert.equal(deals.filter(x=>x.kind==='SPONSOR').length,7);
 assert.equal(deals.find(x=>x.code==='BROADCAST_STABLE').weeklyIncome,Math.round(72612*1.12));
 assert.equal(deals.find(x=>x.code==='SPONSOR_LOCAL').weeklyIncome,Math.round(43316*1.08));
 assert(deals.every(x=>[13,26].includes(x.termWeeks)));
 assert.deepEqual(commercialOffers({tier:'INDEPENDENT',mediaReach:33,weeklyMediaIncome:72612,
  weeklySponsorIncome:43316,completedShows:0,averageCrowd:null}),[]);
 assert.throws(()=>foundingCommercialOffers({...r,weeklySponsorReference:0}));
 assert.throws(()=>foundingCommercialOffers({...r,mediaReach:101}));
});
test('reject historical worlds, protected promotion choices and invalid exclusion lists',()=>{
 const historical=structuredClone(source);historical.world.currentDate.week=2;
 assert.throws(()=>previewFoundingGenesis(historical,excluded,ids.slice(0,2)),/fresh factory/);
 assert.throws(()=>previewFoundingGenesis(source,excluded,['promotion-001',ids[0]]),/ineligible/);
 assert.throws(()=>previewFoundingGenesis(source,excluded,[ids[0],ids[0]]),/distinct/);
 assert.throws(()=>previewFoundingGenesis(source,excluded.slice(1),ids.slice(0,2)),/exclusion list/);
});

test("playable derivation preserves every retained identity and protected right across all ten pairs",async()=>{
 const {deriveFoundingGenesis}=await import('../scripts/preview-founding-genesis.mjs');
 const {OWNER_EXCLUDED_WRESTLER_IDS:cut}=await import('../src/domain/owner-roster-exclusions.js');
 for(const first of ids)for(const second of ids.filter(id=>id>first)){
  const pair=[first,second],{source:actual,founders}=deriveFoundingGenesis(source,pair);
  assert.deepEqual(actual.people.map(p=>p.id),source.people.filter(p=>!cut.has(p.id)).map(p=>p.id));
  const protectedContract=c=>!cut.has(c.personId)&&!pair.includes(c.promotionId)&&!c.id.startsWith("genesis:cmll:");
  assert.deepEqual(actual.contracts.filter(protectedContract),source.contracts.filter(protectedContract));
  const cmll=actual.contracts.filter(c=>c.promotionId==="promotion-006"&&c.status==="SIGNED");
  assert.equal(new Set(cmll.map(c=>c.personId)).size,26);
  const grants=cmll.filter(c=>c.id.startsWith("genesis:cmll:"));
  assert.deepEqual(grants.map(c=>c.personId).sort(),
   ["person-0213","person-0309","person-0311","person-0545","person-0560"]);
  for(const grant of grants){
   assert.equal(actual.people.find(p=>p.id===grant.personId).careerStage,"PRIME");
   assert.deepEqual([grant.family,grant.exclusivity,grant.startDate.week,grant.endDate.week,grant.dateEntitlement,grant.datesUsed],
    ["LIMITED_NON_EXCLUSIVE","NON_EXCLUSIVE",1,13,5,0]);
   assert.ok(!source.contracts.some(c=>c.personId===grant.personId&&c.status==="SIGNED"));
   assert.ok(!founders.some(f=>f.guests.some(g=>g.id===grant.personId)||f.grants.some(g=>g.personId===grant.personId)));
  }
  const offered=founders.flatMap(f=>f.guests);
  assert.equal(new Set(offered.map(g=>g.id)).size,8);
  const menus=founders.map(f=>f.guests);
  const mean=(menu,fn)=>menu.reduce((n,g)=>n+fn(g),0)/menu.length;
  assert(Math.abs(mean(menus[0],g=>(g.recognition+g.popularity)/2)-
   mean(menus[1],g=>(g.recognition+g.popularity)/2))<2);
  assert(Math.abs(mean(menus[0],g=>g.maximum)-mean(menus[1],g=>g.maximum))<300);
  for(const g of offered){
   const p=actual.people.find(p=>p.id===g.id);
   const home=actual.contracts.find(c=>c.id===g.homeContractId);
   assert.deepEqual(p,source.people.find(p=>p.id===g.id));
   assert.deepEqual(home,source.contracts.find(c=>c.id===g.homeContractId));
   assert.deepEqual([home.personId,home.family,home.status,home.roleExpectation],
    [g.id,'EXCLUSIVE','SIGNED','MAIN_EVENT']);
   assert.deepEqual([g.terms.termWeeks,g.terms.dateEntitlement,g.terms.weeklyGuarantee,
    g.terms.appearanceFee,g.terms.signingBonus,g.maximum],
    [10,3,0,Math.round(g.market*.4),Math.round(g.market*.2),3*Math.round(g.market*.4)+Math.round(g.market*.2)]);
  }
  for(const founder of founders){
   assert.equal(founder.grants.length,16);
   assert.equal(founder.guests.length,4);
   assert.equal(founder.guests.filter(g=>g.division==='WOMEN').length,2);
  }
 }
 const edited=structuredClone(source);
 edited.contracts[0].signingBonus++;
 assert.throws(()=>deriveFoundingGenesis(edited,ids.slice(0,2)),/reviewed fresh/);
});

test("CMLL Genesis grants respect service rights and full-term cash coverage",async()=>{
 const {seedCmllGenesisContracts}=await import('../src/domain/cmll-genesis-contracts.js');
 const {filterExcludedGenesisSource}=await import('../src/domain/owner-roster-exclusions.js');
 const prepared=filterExcludedGenesisSource(source);
 const seeded=seedCmllGenesisContracts(prepared);
 assert.equal(seeded.contracts.length,prepared.contracts.length+5);
 assert.deepEqual(seeded.promotions,prepared.promotions);
 assert.deepEqual(seeded.contracts.slice(0,prepared.contracts.length),prepared.contracts);
 assert.equal(seedCmllGenesisContracts(seeded),seeded);
 const funded=structuredClone(prepared);
 const cmll=byId(funded.promotions,"promotion-006");
 cmll.cash=0;
 assert.equal(seedCmllGenesisContracts(funded),funded);
 const protectedSource=structuredClone(prepared);
 protectedSource.contracts.push({
  ...prepared.contracts.find(c=>c.family==="EXCLUSIVE"),
  id:"protected-cmll-candidate",
  personId:"person-0545",
  promotionId:"promotion-001",
 });
 const protectedGrants=seedCmllGenesisContracts(protectedSource).contracts
  .filter(c=>c.id.startsWith("genesis:cmll:"));
 assert.equal(protectedGrants.length,4);
 assert.ok(protectedGrants.every(c=>c.personId!=="person-0545"));
 const historical=structuredClone(prepared);
 historical.world.currentDate.week=2;
 assert.equal(seedCmllGenesisContracts(historical),historical);
});
