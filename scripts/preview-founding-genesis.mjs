import {createHash} from 'node:crypto';
import {OWNER_EXCLUDED_WRESTLER_IDS} from '../src/domain/owner-roster-exclusions.js';
import assert from 'node:assert/strict';
import {balanceFounders} from './balance-founding-rosters.mjs';
import {foundingCommercialOffers} from '../src/domain/commercial-offers.js';
import {canAcceptTerms} from '../src/domain/contract-economics.js';
import {projectOriginalGenesis} from '../src/domain/original-genesis-projection.js';

const median=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)];
const date=index=>({year:Math.floor(index/52)+1,week:index%52+1,day:1});
const index=d=>(d.year-1)*52+d.week-1;
const econ=p=>({...p,...p.skills});
const commitment=c=>({contractId:c.id,family:c.family,status:c.status,
 remainingDates:c.family==='EXCLUSIVE'?null:c.dateEntitlement-c.datesUsed,
 startWeekIndex:index(c.startDate),expiresWeekIndex:index(c.endDate)});

/** Fresh-Genesis OFFLINE PREVIEW ONLY.
 * This deliberately has no DB, claim, reset, offer signing or World Lock call.
 * It internally derives the verified allocator's plan, not a caller-provided
 * roster or trusted client state. The owner/operator still must approve final
 * portrait exclusions, contract grants, identities and reference values.
 * No normal recruitment acceptance or commercial deal is simulated.
 */
export function previewFoundingGenesis(raw,excluded,selected){
 assert.equal(excluded.length,100,'unreviewed exclusion list');
 return assemble(raw,excluded,selected);
}

// Only the reviewed factory export is eligible for the opt-in founding import.
// The other 94 provisional exclusions stay in the World and on their contracts.
export function deriveFoundingGenesis(raw,selected){
 assert.equal(createHash('sha256').update(JSON.stringify(raw)).digest('hex'),
  '3da0f52c7cd126858230025cccf4a2aae3fc9d71a20ef063733413f438d95d43',
  'Expected the reviewed fresh original-main 20261019 factory export');
 const {source,receipt}=assemble(raw,[...OWNER_EXCLUDED_WRESTLER_IDS],selected,['person-0434','person-0436']);
 return {source,founders:receipt.founders.map(f=>({
  promotion:f.promotionId,bonus:f.newRecruitmentBonus,
  grants:source.contracts.filter(c=>c.promotionId===f.promotionId&&c.status==='SIGNED'),
  guests:f.favourMenu.map(({id,name,division,market})=>({id,name,division,terms:{
   family:'LIMITED_NON_EXCLUSIVE',roleExpectation:'SPECIAL_ATTRACTION',creativeControl:'NONE',
   startWeekIndex:0,termWeeks:6,dateEntitlement:3,weeklyGuarantee:Math.round(market*.2),
   appearanceFee:market,signingBonus:market
  }}))
 }))};
}

function assemble(raw,excluded,selected,reviewedProspects){
 assert.deepEqual(raw.world.currentDate,{year:1,week:1,day:1},'fresh factory only');
 assert.equal(raw.world.seed,20261019,'unreviewed factory seed');
 assert.equal(raw.people.length,643,'unreviewed factory population');
 assert.equal(selected.length,2,'two founders only');
 assert.equal(new Set(selected).size,2,'distinct founders');
 const source=structuredClone(raw), worldId=source.world.id;
 const result=balanceFounders(raw,excluded,reviewedProspects);
 const pair=result.pairs.find(p=>p.promotions.every(id=>selected.includes(id)));
 assert(pair,'ineligible founding pair');
 const chosen=new Set(pair.promotions),cut=new Set(excluded);
 const eligible=source.promotions.filter(p=>result.cores.some(c=>c.id===p.id));
 const basis={
  cashBeforeRecruitment:6000000,weeklyFixedOverhead:result.sharedBasis.weeklyFixedOverhead,
  mediaReach:result.sharedBasis.mediaReach,
  weeklyMediaReference:median(eligible.map(p=>p.weeklyMediaIncome)),
  weeklySponsorReference:median(eligible.map(p=>p.weeklySponsorIncome)),
 };
 // Every independent founder has the same quote inputs, not an existing TV/sponsor payment.
 const quoteOptions=foundingCommercialOffers(basis);
 const originalPeople=new Map(source.people.map(p=>[p.id,p]));
 const originalContracts=source.contracts;
 const originalSigned=originalContracts.filter(c=>c.status==='SIGNED');
 const teams=source.teams??[],members=source.teamMemberships??[];
 const remainingPeople=source.people.filter(p=>!cut.has(p.id));
 const retainedIds=new Set(remainingPeople.map(p=>p.id));
 const survivingMembers=members.filter(m=>retainedIds.has(m.personId));
 const teamIds=new Set(teams.filter(t=>t.status!=='ACTIVE'||
  survivingMembers.filter(m=>m.teamId===t.id&&m.active).length>=2).map(t=>t.id));
 source.people=remainingPeople;
 source.teams=teams.filter(t=>teamIds.has(t.id));
 source.teamMemberships=survivingMembers.filter(m=>teamIds.has(m.teamId));
 if(source.personas!==undefined)source.personas=source.personas.filter(p=>retainedIds.has(p.personId));
 // New selected roster records replace only selected companies' factory signed obligations.
 // Unchosen companies' retained contracts remain byte-for-byte unchanged.
 source.contracts=originalContracts.filter(c=>retainedIds.has(c.personId)&&
  !(chosen.has(c.promotionId)&&c.status==='SIGNED'));
 const contractsById=new Map(originalContracts.map(c=>[c.id,c]));
 const allContractIds=new Set(source.contracts.map(c=>c.id));
 const allTeamIds=new Set(source.teams.map(t=>t.id));
 const selectedPeople=new Set(),founders=[];
 for(let i=0;i<2;i++){
  const promotion=source.promotions.find(p=>p.id===pair.promotions[i]);
  assert(promotion&&promotion.tier==='INDEPENDENT'&&promotion.controllerType==='AI'&&
   promotion.lifecycle==='ACTIVE'&&promotion.playerTakeoverEligibility==='STANDARD'&&
   promotion.identity?.origin!=='REAL_WORLD'&&!promotion.identity?.parentPromotionId,
   'invalid fresh founder');
  const core=result.cores.find(c=>c.id===promotion.id);
  const rows=[...core.rows,...pair.extraProspects[i]];
  assert.equal(rows.length,16);
  assert.equal(rows.filter(r=>r.division==='MEN').length,10);
  let bonuses=0,weeklyGuarantees=0;
  for(const row of rows){
   assert(retainedIds.has(row.id)&&!selectedPeople.has(row.id),'unavailable or duplicate '+row.id);
   selectedPeople.add(row.id);
   const person=originalPeople.get(row.id);
   assert(person.status==='ACTIVE');
   const active=originalSigned.filter(c=>c.personId===row.id);
   const incumbent=row.sourceContractId?contractsById.get(row.sourceContractId):null;
   assert(incumbent?active.length===1&&active[0].id===incumbent.id&&
    incumbent.promotionId===promotion.id:active.length===0,'protected contract conflict');
   // Selected roster and proposed guest ratings only; protected unchosen talent is untouched.
   person.recognition=row.recognition;person.popularity=row.popularity;
   const terms={...row.terms,creativeControl:incumbent?.creativeControl??row.terms.creativeControl};
   assert.equal(canAcceptTerms(econ(person),terms,active.map(commitment),0,incumbent?.id??null),null);
   const id=incumbent?.id??'founding:'+promotion.id+':'+person.id;
   assert(!allContractIds.has(id),'duplicate contract id');allContractIds.add(id);
   const c={
    ...(incumbent??{worldId,personId:person.id,promotionId:promotion.id,
     signedDate:date(0),sourceOfferId:null}),
    id,status:'SIGNED',family:terms.family,
    exclusivity:terms.family==='EXCLUSIVE'?'EXCLUSIVE':
     terms.family==='ONE_OFF'?'OPEN':'NON_EXCLUSIVE',
    startDate:incumbent?.startDate??date(terms.startWeekIndex),
    endDate:incumbent?.endDate??date(terms.startWeekIndex+terms.termWeeks-1),
    dateEntitlement:terms.dateEntitlement,datesUsed:0,
    weeklyGuarantee:terms.weeklyGuarantee,appearanceFee:terms.appearanceFee,
    signingBonus:incumbent?.signingBonus??terms.signingBonus,
    roleExpectation:terms.roleExpectation,creativeControl:terms.creativeControl,
   };
   if(incumbent)assert.equal(incumbent.datesUsed,0,'not fresh factory');
   source.contracts.push(c);
   bonuses+=incumbent?0:terms.signingBonus;
   weeklyGuarantees+=terms.weeklyGuarantee;
  }
  // New grants pay the proposed recruitment bonus once. Inherited bonus metadata
  // is not paid again. Preparation expenses are shown, NOT charged here.
  promotion.cash=basis.cashBeforeRecruitment-bonuses;promotion.debt=0;
  promotion.weeklyFixedOverhead=basis.weeklyFixedOverhead;
  promotion.mediaReach=basis.mediaReach;promotion.weeklyMediaIncome=0;promotion.weeklySponsorIncome=0;
  promotion.foundingCommercialReference={weeklyMediaReference:basis.weeklyMediaReference,
   weeklySponsorReference:basis.weeklySponsorReference};
  promotion.lastWeeklyNet=0;promotion.runwayWeeks=null;promotion.financialDistress='HEALTHY';
  promotion.eventCadenceWeeks=2;
  // Never mark HUMAN without an actual authorised membership/control claim.
  for(const [n,t] of core.heritageTeams.entries()){
   assert(t.ids.length===2&&t.ids.every(id=>selectedPeople.has(id)));
   const id='founding:'+promotion.id+':team:'+(n+1);
   assert(!allTeamIds.has(id));allTeamIds.add(id);
   source.teams.push({id,worldId,name:t.name,status:'ACTIVE',formedDate:date(0),disbandedDate:null});
   source.teamMemberships.push(...t.ids.map(personId=>({teamId:id,worldId,personId,active:true})));
  }
  founders.push({promotionId:promotion.id,roster:rows.map(r=>r.id),newRecruitmentBonus:bonuses,
   seedCash:promotion.cash,weeklyGuarantees,
   preseasonCashBeforeDeals:promotion.cash-2*(weeklyGuarantees+basis.weeklyFixedOverhead),
   historicalTeamIds:core.heritageTeams.map((_,n)=>'founding:'+promotion.id+':team:'+(n+1)),
   releasedContractIds:core.releases.map(r=>r.contractId),
   favourMenu:pair.favourMenus[i]});
 }
 // Keep only roster affiliations backed by surviving legal contracts.
 // Parent brand rights must still be backed by their original parent contract.
 const owners=new Set(source.contracts.filter(c=>c.status==='SIGNED').map(c=>c.personId+'|'+c.promotionId));
 const parents=new Map(source.promotions.map(p=>[p.id,p.identity?.parentPromotionId]));
 source.wrestlerPromotionAffiliations=(source.wrestlerPromotionAffiliations??[]).filter(a=>
  retainedIds.has(a.personId)&&owners.has(a.personId+'|'+
   (a.basis==='PARENT_COMPANY'?parents.get(a.promotionId):a.promotionId)));
 const affiliations=new Set(source.wrestlerPromotionAffiliations.map(a=>a.personId+'|'+a.promotionId));
 for(const founder of founders)for(const personId of founder.roster){
  const key=personId+'|'+founder.promotionId;
  if(!affiliations.has(key)){
   source.wrestlerPromotionAffiliations.push({worldId,personId,promotionId:founder.promotionId,
    role:'PRIMARY',basis:'CONTRACT'});affiliations.add(key);
  }
 }
 const signedPeople=new Set(source.contracts.filter(c=>c.status==='SIGNED').map(c=>c.personId));
 const proposedRatings=new Map(result.corrections.map(c=>[c.id,c.proposed]));
 for(const founder of founders)for(const guest of founder.favourMenu){
  assert(retainedIds.has(guest.id)&&!signedPeople.has(guest.id)&&!selectedPeople.has(guest.id));
  assert.equal(guest.weeks,6);assert.equal(guest.dates,3);
  const p=originalPeople.get(guest.id), ratings=proposedRatings.get(guest.id);
  if(ratings){p.recognition=ratings[0];p.popularity=ratings[1];}
 }
 // Reuse the actual runtime import validator, including personas, rights,
 // affiliations, identities and global exclusive contracts.
 const projection=projectOriginalGenesis(source);
 assert.equal(projection.people.length,643-cut.size,'projection excluded unexpected people');
 for(const founder of founders){
  const contracts=projection.contracts.filter(c=>c.promotion===founder.promotionId&&c.status==='SIGNED');
  assert.equal(contracts.length,16);
  assert.deepEqual(contracts.map(c=>c.person).sort(),founder.roster.slice().sort());
  assert(contracts.every(c=>c.start===0&&(c.remaining===null||c.remaining===c.entitlement)));
  assert.equal(projection.promotions.find(p=>p.id===founder.promotionId).cash,founder.seedCash);
 }
 return {status:'OFFLINE_PREVIEW_NOT_AUTHORISED_FOR_IMPORT',source,
  receipt:{seed:raw.world.seed,founders,basis,quoteOptions,people:projection.people.length,
   contractCount:projection.contracts.length,teamCount:projection.teams.length,
   pending:['final portrait/exclusion approval','explicit fresh-Genesis seeded recruitment terms',
    'founding commercial reference values and eligibility','membership/control claim',
    'preparation clock and exactly-once recurring expenses','sealed bids and signed commercial activation',
    'favour selection/signing/expiry','portrait upload','authorised reset']}};
}
