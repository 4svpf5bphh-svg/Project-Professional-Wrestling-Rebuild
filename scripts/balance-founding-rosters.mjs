import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {marketWeeklyValue,canAcceptTerms,offerUtility,maxPurchasedDates} from '../src/domain/contract-economics.js';
import {contractRole,suggestedContractRole} from '../src/domain/contract-roles.js';

// Source-era credibility proposals only. Never change a saved World or the source export.
const corrections={
 'person-0342':[42,48,'Jack Cartwheel: regional/independent and emerging AAA attraction, not comparable to established international headliners.','https://www.onlineworldofwrestling.com/profile/jack-cartwheel/'],
 'person-0208':[53,59,'Myron Reed: credible MLW/independent champion, not broad mainstream recognition.','https://www.onlineworldofwrestling.com/profile/myron-reed/'],
 'person-0343':[63,67,'Joey Janela: established independent headliner, not equivalent mainstream reach to Josh Alexander.','https://www.onlineworldofwrestling.com/profile/joey-janela/'],
 'person-0155':[79,76,'Eddie Kingston: ROH World and inaugural Continental Crown winner; understated recognition.','https://www.f4wonline.com/news/aew/eddie-kingston-wins-first-ever-continental-crown-at-aew-worlds-end/'],
 'person-0462':[85,78,'Kairi Sane: former NXT Women’s champion, Mae Young Classic winner and WWE tag champion.','https://www.wwe.com/superstars/kairi-sane?page=1'],
 'person-0296':[78,76,'Kaito Kiyomiya: established GHC heavyweight champion and NOAH main eventer.','https://www.noah.co.jp/news/3619/'],
 'person-0303':[83,74,'Naomichi Marufuji: longtime NOAH ace and GHC heavyweight champion.','https://www.noah.co.jp/news/2671/'],
};
const E='ENHANCEMENT_TALENT';
const M='MAIN_EVENT',U='UPPER_CARD',C='MID_CARD',L='LOWER_CARD',D='DEVELOPMENTAL',S='SPECIAL_ATTRACTION';
// Owner-approved V2 structure; new identities and numeric ratings remain proposals.
Object.assign(corrections,{
 'person-0384':[75,74,'Tommy End (Aleister/Malakai Black), former NXT and AEW trios champion.','https://www.cagematch.net/?id=2&nr=1700&page=11'],
 'person-0501':[74,71,'Riho, inaugural AEW Women’s World champion.','https://www.allelitewrestling.com/roster'],
 'person-0491':[68,66,'Nyla Rose, former AEW Women’s World champion.','https://www.allelitewrestling.com/roster'],
 'person-0525':[75,70,'Ruby Soho, established WWE/AEW television talent.','https://www.allelitewrestling.com/roster'],
});
const cores={
 'promotion-009':[[353,M],[109,M],[168,U],[365,U],[167,C],[116,C],[202,C],[106,E],[243,E],[615,M],[512,U],[519,U],[505,C],[488,C],[524,L]],
 'promotion-010':[[415,S],[429,M],[114,U],[113,C],[173,C],[128,C],[360,U],[131,E],[338,E],[614,M],[621,U],[499,U],[523,C],[641,C],[642,L]],
 'promotion-011':[[300,M],[358,M],[376,U],[147,U],[149,C],[199,C],[164,C],[387,E],[159,E],[521,M],[535,U],[638,U],[507,C],[520,C],[626,L]],
 'promotion-012':[[321,M],[334,M],[190,U],[123,C],[144,U],[375,C],[373,C],[142,E],[280,E],[629,M],[617,U],[509,U],[506,C],[618,C],[628,L]],
 'promotion-013':[[177,M],[130,M],[155,U],[170,C],[119,C],[294,U],[297,C],[324,E],[352,E],[620,M],[616,U],[515,U],[622,C],[495,C],[624,L]],
};
const heritage={
 'promotion-009':[['2.0 / 3.0',[116,202],'https://www.cagematch.net/?id=28&nr=2'],['Grizzled Young Veterans',[365,167],'https://www.cagematch.net/?id=28&nr=7593']],
 'promotion-010':[['Dark Order (Reynolds & Silver)',[113,173],'https://www.allelitewrestling.com/roster'],['Gates of Agony',[128,360],'https://www.thesmackdownhotel.com/roster/current-teams/']],
 'promotion-011':[['Top Flight',[147,149],'https://www.f4wonline.com/news/aew/aew-rampage-live-results-top-flight-vs-private-party/'],['Private Party',[199,164],'https://www.f4wonline.com/news/aew/aew-rampage-live-results-top-flight-vs-private-party/']],
 'promotion-012':[['The Gunns',[123,144],'https://www.onlineworldofwrestling.com/profile/austin-gunn/'],['Subculture',[375,373],'https://www.cagematch.net/?id=28&nr=7593&page=2']],
 'promotion-013':[['The WorkHorsemen',[170,119],'https://www.f4wonline.com/news/indies/ftr-to-face-the-workhorsemen-for-deadlock-pro/'],['The Good Brothers',[294,297],'https://www.thesmackdownhotel.com/roster/current-teams/']],
};
const pid=n=>'person-'+String(n).padStart(4,'0');
const avg=(a,f)=>a.reduce((s,x)=>s+f(x),0)/Math.max(1,a.length);
const sum=(a,f)=>a.reduce((s,x)=>s+f(x),0);
const draw=p=>(p.recognition+p.popularity)/2;
const econ=p=>({...p,...p.skills});
const week=d=>(d.year-1)*52+d.week-1;
const round=n=>Math.round(n*100)/100;
const gap=(a,b)=>Math.abs(a-b)/Math.max(1,(Math.abs(a)+Math.abs(b))/2);
const splits=a=>[[[a[0],a[1]],[a[2],a[3]]],[[a[0],a[2]],[a[1],a[3]]],[[a[0],a[3]],[a[1],a[2]]]];
export function balanceFounders(source,excluded,reviewedProspects){
 const cut=new Set(excluded), people=new Map(source.people.map(p=>[p.id,p]));
 assert.equal(cut.size,excluded.length,'duplicate exclusions');for(const id of cut)assert(people.has(id),'unknown exclusion '+id);
 const signed=source.contracts.filter(c=>c.status==='SIGNED');
 const byPerson=new Map();for(const c of signed){if(!byPerson.has(c.personId))byPerson.set(c.personId,[]);byPerson.get(c.personId).push(c);}
 const eligible=source.promotions.filter(p=>p.playerTakeoverEligibility==='STANDARD'&&p.tier==='INDEPENDENT'&&p.identity?.origin!=='REAL_WORLD'&&!p.identity?.parentPromotionId).sort((a,b)=>a.id.localeCompare(b.id));
 assert.deepEqual(eligible.map(p=>p.id),Object.keys(cores),'founder identities changed: re-review');
 const median=xs=>xs.slice().sort((a,b)=>a-b)[Math.floor(xs.length/2)];
 const sharedBasis={weeklyFixedOverhead:median(eligible.map(p=>p.weeklyFixedOverhead)),mediaReach:median(eligible.map(p=>p.mediaReach)),status:'REFERENCE_ONLY_NOT_FINAL'};
 const calibrated=id=>{const p=people.get(id);assert(p&&p.status==='ACTIVE'&&!cut.has(id),'unavailable '+id);const c=corrections[id];return c?{...p,recognition:c[0],popularity:c[1]}:p;};
 const checkFree=id=>{assert(!(byPerson.get(id)?.length),'not a genuine free agent '+id);return calibrated(id);};
 const standard=(p,role)=>{const v=marketWeeklyValue(econ(p));return {family:'LIMITED_NON_EXCLUSIVE',roleExpectation:role,creativeControl:'NONE',startWeekIndex:0,termWeeks:13,dateEntitlement:5,weeklyGuarantee:Math.round(v*.2),appearanceFee:v,signingBonus:v};};
 const commitWindow=c=>({contractId:c.id,family:c.family,status:c.status,remainingDates:c.family==='EXCLUSIVE'?null:c.dateEntitlement-c.datesUsed,startWeekIndex:week(c.startDate),expiresWeekIndex:week(c.endDate)});
 function row(promotion,id,role){
  const p=calibrated(id), cs=byPerson.get(id)??[];assert(cs.length<=1&&cs.every(c=>c.promotionId===promotion.id),'protected/overlapping commitment '+id);
  const c=cs[0], market=marketWeeklyValue(econ(p));
  const terms=c?{family:c.family,roleExpectation:role,creativeControl:'NONE',startWeekIndex:week(c.startDate),termWeeks:week(c.endDate)-week(c.startDate)+1,dateEntitlement:c.family==='EXCLUSIVE'?week(c.endDate)-week(c.startDate)+1:c.dateEntitlement-c.datesUsed,weeklyGuarantee:c.weeklyGuarantee,appearanceFee:c.appearanceFee,signingBonus:0}:standard(p,role);
  // In fresh Genesis only: sufficient paid dates for a complete fortnightly TV cycle.
  // No existing World contract is changed; additional dates retain actual per-appearance pricing.
  if([M,S].includes(role)&&terms.family!=='EXCLUSIVE')terms.dateEntitlement=Math.max(terms.dateEntitlement,Math.ceil(terms.termWeeks/2));
  const error=canAcceptTerms(econ(p),terms,cs.map(commitWindow),0,c?.id??null);assert.equal(error,null,id+' incompatible terms');
  const utility=c?null:offerUtility(econ(p),terms,{tier:promotion.tier,mediaReach:sharedBasis.mediaReach,hasPriorRelationship:false,trust:50,seed:String(source.world.seed),offerId:'founder:'+promotion.id+':'+id,personId:id});
  return {id,name:p.name,division:p.bookingDivision,stage:p.careerStage,recognition:p.recognition,popularity:p.popularity,draw:draw(p),ring:p.skills.inRingQuality,craft:p.skills.matchCraft,development:p.developmentAptitude,sourceContractId:c?.id??null,sourceRole:c?contractRole(c.roleExpectation):null,sourceDates:c?c.dateEntitlement-c.datesUsed:null,sourceSigningBonus:c?.signingBonus??null,role,suggestedRole:suggestedContractRole({draw:draw(p),craft:p.skills.matchCraft,stage:p.careerStage}),roleReason:role===E?'Proposed explicitly contracted enhancement booking role, not a claim about real-world ability; requires agreed fresh-Genesis terms':role===M&&p.bookingDivision==='WOMEN'?'Proposed independent women’s division anchor':corrections[id]?.[2]??(c?'Inherited position or independent roster fit; any change is reset-only proposal':'Free-market roster fit; not acceptance'),market,terms,utility,utilityMeetsReferenceThreshold:utility===null?null:utility>=source.ruleset.offerAcceptanceThreshold,status:c?'INHERITED_PROPOSED':'UNSIGNED_PRICE_REFERENCE'};
 }
 const coreIds=Object.values(cores).flatMap(rows=>rows.map(([n])=>pid(n)));assert.equal(new Set(coreIds).size,coreIds.length,'duplicate core allocation');
 const base=eligible.map(p=>{const rows=cores[p.id].map(([n,r])=>row(p,pid(n),r));assert.equal(rows.length,15);const ids=new Set(rows.map(x=>x.id));
  const teams=heritage[p.id].map(([name,members,sourceUrl])=>({name,ids:members.map(pid),sourceUrl,status:'HISTORICAL_PARTNERSHIP_NOT_REGISTERED'}));for(const t of teams)assert(t.ids.every(id=>ids.has(id)),'incomplete heritage team');
  const registered=(source.teams??[]).filter(t=>t.status==='ACTIVE').map(t=>({name:t.name,ids:(source.teamMemberships??[]).filter(m=>m.active&&m.teamId===t.id).map(m=>m.personId)})).filter(t=>t.ids.length>=2&&t.ids.every(id=>ids.has(id)));
  const releases=signed.filter(c=>c.promotionId===p.id&&!cut.has(c.personId)&&!ids.has(c.personId)).map(c=>({id:c.personId,name:people.get(c.personId).name,contractId:c.id,otherSignedContracts:(byPerson.get(c.personId)??[]).filter(x=>x.promotionId!==p.id).map(x=>x.id)}));
  return {promotion:p,rows,teams,registered,releases};});
 const prospects=[...people.values()].filter(p=>(!reviewedProspects||reviewedProspects.includes(p.id))&&p.status==='ACTIVE'&&!cut.has(p.id)&&!byPerson.has(p.id)&&!coreIds.includes(p.id)&&p.careerStage==='PROSPECT'&&p.bookingDivision==='MEN').sort((a,b)=>b.developmentAptitude-a.developmentAptitude||a.id.localeCompare(b.id)).slice(0,2);
 assert(prospects.length===2,'insufficient authentic developmental candidates: re-review, no invented talent');
 function metrics(b,rows){const p=b.promotion,t=rows.map(r=>r.terms),counts=Object.fromEntries([M,S,U,C,L,D,'ENHANCEMENT_TALENT'].map(r=>[r,rows.filter(x=>x.role===r).length]));const weekly=sum(t,x=>x.weeklyGuarantee),bonuses=sum(t,x=>x.signingBonus),appearance=sum(t,x=>x.appearanceFee*Math.min(.5,x.dateEntitlement/x.termWeeks)),burn=weekly+appearance+p.weeklyFixedOverhead,income=p.weeklyMediaIncome+p.weeklySponsorIncome;
  const preNo=p.cash-p.debt-2*(weekly+p.weeklyFixedOverhead)-bonuses,preRef=preNo+2*income;return {count:rows.length,women:rows.filter(r=>r.division==='WOMEN').length,men:rows.filter(r=>r.division==='MEN').length,counts,meanDraw:round(avg(rows,r=>r.draw)),meanRing:round(avg(rows,r=>r.ring)),meanCraft:round(avg(rows,r=>r.craft)),meanDevelopment:round(avg(rows,r=>r.development)),prospects:rows.filter(r=>r.stage==='PROSPECT').length,weeklyGuarantees:weekly,signingBonusReserve:bonuses,weeklyAppearanceProxy:round(appearance),totalTermObligation:sum(t,x=>x.weeklyGuarantee*x.termWeeks+x.appearanceFee*x.dateEntitlement+x.signingBonus),purchasedDates:sum(t,x=>x.dateEntitlement),initialCash:p.cash,initialDebt:p.debt,weeklyFixedOverhead:p.weeklyFixedOverhead,referenceWeeklyMedia:p.weeklyMediaIncome,referenceWeeklySponsor:p.weeklySponsorIncome,mediaReach:p.mediaReach,homeMarketId:p.homeMarketId,homeMarketState:source.promotionMarketStates.find(x=>x.promotionId===p.id&&x.marketId===p.homeMarketId),standing:source.promotionStandings.find(x=>x.promotionId===p.id),preseasonCashNoDeals:preNo,preseasonCashReferenceDeals:preRef,weeklyNetNoDeals:round(-burn),weeklyNetReferenceDeals:round(income-burn),runwayNoDeals:round(preNo/burn),runwayReferenceDeals:income>=burn?null:round(preRef/(burn-income)),weeklyCommercialBreakEven:round(burn),equalBasis:{...sharedBasis,preseasonCashNoDeals:preNo+2*(p.weeklyFixedOverhead-sharedBasis.weeklyFixedOverhead),weeklyCommercialBreakEven:round(burn-p.weeklyFixedOverhead+sharedBasis.weeklyFixedOverhead)},unsigned:rows.filter(r=>!r.sourceContractId).length};}
 const menuPool=[[135,303,462,491],[296,384,501,525]].map(a=>a.map(n=>checkFree(pid(n))));
 for(const p of menuPool.flat()){assert(!coreIds.includes(p.id)&&!prospects.some(q=>q.id===p.id),'favour conflict');assert(maxPurchasedDates(econ(p),0,6,[],0)>=3,'insufficient favour service capacity '+p.id);}
 const favourRow=p=>({id:p.id,name:p.name,division:p.bookingDivision,draw:draw(p),craft:p.skills.matchCraft,market:marketWeeklyValue(econ(p)),maxDates:maxPurchasedDates(econ(p),0,6,[],0),weeks:6,dates:3,competitiveShowOffsets:[0,2,4],family:'LIMITED_NON_EXCLUSIVE',status:'ELIGIBLE_CANDIDATE_ONLY'});
 const f=menuPool.map(menu=>menu.map(favourRow));const pairs=[];
 for(let i=0;i<base.length;i++)for(let j=i+1;j<base.length;j++){const a=base[i],b=base[j],options=[];
  for(const m of [0,1]){const extraA=[row(a.promotion,prospects[m].id,D)],extraB=[row(b.promotion,prospects[1-m].id,D)];const ma=metrics(a,[...a.rows,...extraA]),mb=metrics(b,[...b.rows,...extraB]);const score=gap(ma.meanDraw,mb.meanDraw)+gap(ma.meanDevelopment,mb.meanDevelopment)+gap(ma.weeklyGuarantees+ma.weeklyAppearanceProxy,mb.weeklyGuarantees+mb.weeklyAppearanceProxy);options.push({extraA,extraB,ma,mb,score});}
  options.sort((x,y)=>x.score-y.score);const o=options[0],menus=f;const ids=[...a.rows,...b.rows,...o.extraA,...o.extraB,...menus.flat()].map(x=>x.id);assert.equal(new Set(ids).size,ids.length,'pair collision');
  pairs.push({promotions:[a.promotion.id,b.promotion.id],names:[a.promotion.name,b.promotion.name],extraProspects:[o.extraA,o.extraB],metrics:[o.ma,o.mb],favourMenus:menus,comparison:{drawGap:round(Math.abs(o.ma.meanDraw-o.mb.meanDraw)),cashGapNoDeals:Math.abs(o.ma.preseasonCashNoDeals-o.mb.preseasonCashNoDeals),weeklyNetGapReferenceDeals:round(Math.abs(o.ma.weeklyNetReferenceDeals-o.mb.weeklyNetReferenceDeals)),reachGap:Math.abs(o.ma.mediaReach-o.mb.mediaReach),favourMeanDrawGap:round(Math.abs(avg(menus[0],x=>x.draw)-avg(menus[1],x=>x.draw))),favourMeanCraftGap:round(Math.abs(avg(menus[0],x=>x.craft)-avg(menus[1],x=>x.craft)))}});}
 return {status:'OFFLINE_PROPOSALS_NOT_APPLIED',seed:source.world.seed,retainedPeople:source.people.length-cut.size,sharedBasis,corrections:Object.entries(corrections).map(([id,[recognition,popularity,reason,sourceUrl]])=>({id,name:people.get(id)?.name,old:[people.get(id)?.recognition,people.get(id)?.popularity],proposed:[recognition,popularity],reason,sourceUrl})),cores:base.map(b=>({id:b.promotion.id,name:b.promotion.name,rows:b.rows,heritageTeams:b.teams,registeredTeams:b.registered,releases:b.releases})),pairs,limitations:['No acceptance or World mutation; all free agent terms are unsigned original recruitment reference pricing using current rebuild market value. Factory-seeded grants require owner approval; two ordinary recruitment offers per week cannot fill these rosters in two weeks.','Inherited weekly guarantees and appearance prices are unchanged. Headline date entitlements are proposed to cover the fortnightly regular schedule, charged at existing prices. No extra bonus reserved for inherited contracts. The common median overhead/reach are a sensitivity proposal, not final commercial terms.','Preseason assumes two guarantee/overhead weeks, no events, no dates consumed; existing media/sponsor receipts are sensitivity references, not guaranteed new contracts. Weekly post-preseason proxies exclude event revenue, production, staff, and renewal; not forecasts.','No registered Genesis team is available intact; heritage proposals require approved formation and real opponents. Prospect stage is as recorded by the game, not an assertion of real age or career stage.','Favour is one optional choice per player from a disjoint two-men/two-women menu. Three dates over six competitive weeks cover the first three regular slots (offsets 0, 2, 4); no early PPV is assumed. There is no extension without ordinary recruitment. No favour pricing/acceptance/implementation assumed.']};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const [src,cut,out]=process.argv.slice(2);assert(out,'Usage: balance-founding-rosters SOURCE EXCLUSIONS OUTPUT');const result=balanceFounders(JSON.parse(readFileSync(src)),JSON.parse(readFileSync(cut)));writeFileSync(out,JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({seed:result.seed,retained:result.retainedPeople,pairs:result.pairs.map(x=>({names:x.names,metrics:x.metrics.map(m=>({draw:m.meanDraw,women:m.women,roles:m.counts,weeklyGuarantees:m.weeklyGuarantees,preseasonCashNoDeals:m.preseasonCashNoDeals,weeklyNetNoDeals:m.weeklyNetNoDeals,weeklyNetReferenceDeals:m.weeklyNetReferenceDeals,runwayReferenceDeals:m.runwayReferenceDeals})),comparison:x.comparison}))},null,2));}
