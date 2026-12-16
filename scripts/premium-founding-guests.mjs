import assert from 'node:assert/strict';
import {marketWeeklyValue} from '../src/domain/contract-economics.js';
import {foundingFavourMaximum,premiumFavourTerms} from '../src/domain/founding-favour.js';

// Two disjoint menus, each with an AEW men's and women's headline option
// and a second world champion in each division. IDs are checked against the
// retained factory below; recognition and prices always come from that export.
const menus=[
 [
  ['person-0175','MEN','AEW World champion'],
  ['person-0183','MEN','AEW World champion'],
  ['person-0516','WOMEN','AEW Women’s World champion'],
  ['person-0504','WOMEN','ROH Women’s World champion'],
 ],
 [
  ['person-0337','MEN','AEW World champion'],
  ['person-0160','MEN','AEW World champion'],
  ['person-0517','WOMEN','WWE and IWGP women’s world champion'],
  ['person-0513','WOMEN','AEW Women’s World champion'],
 ],
];

export function premiumFoundingMenus(source,rosterIds){
 const roster=new Set(rosterIds);
 const people=new Map(source.people.map(p=>[p.id,p]));
 const signed=new Map();
 for(const contract of source.contracts.filter(c=>c.status==='SIGNED')){
  const commitments=signed.get(contract.personId)??[];
  commitments.push(contract);
  signed.set(contract.personId,commitments);
 }
 const promotions=new Map(source.promotions.map(p=>[p.id,p]));
 const result=menus.map(menu=>menu.map(([id,division,reason])=>{
  const person=people.get(id);
  const commitments=signed.get(id)??[];
  const [home]=commitments;
  assert(person?.status==='ACTIVE'&&person.bookingDivision===division&&!roster.has(id),id+' is not available in retained Genesis');
  assert(commitments.length===1&&home.promotionId==='promotion-002'&&home.roleExpectation==='MAIN_EVENT'&&
   home.family==='EXCLUSIVE'&&home.startDate.year===1&&home.startDate.week===1&&
   (home.endDate.year>1||home.endDate.week>=10),id+' needs its reviewed home contract');
  assert(promotions.get(home.promotionId)?.lifecycle==='ACTIVE',id+' needs an active home promotion');
  const market=marketWeeklyValue({...person,...person.skills});
  const terms=premiumFavourTerms(market,home.creativeControl??'NONE');
  return {
   id,name:person.name,division,reason,recognition:person.recognition,popularity:person.popularity,
   market,maximum:foundingFavourMaximum(terms),terms,homeContractId:home.id,
   homePromotion:promotions.get(home.promotionId).name,
  };
 }));
 assert.equal(new Set(result.flat().map(p=>p.id)).size,8,'duplicate premium guest');
 return result;
}
