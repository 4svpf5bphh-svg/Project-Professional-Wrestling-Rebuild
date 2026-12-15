import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {dirname} from "node:path";
export function auditFoundingRosters(source, excluded) {
  const ids=new Set(excluded);
  const people=new Map(source.people.map(p=>[p.id,p]));
  const rank={ENHANCEMENT_TALENT:0,DEVELOPMENTAL:1,LOWER_CARD:1,MID_CARD:2,UPPER_CARD:3,MAIN_EVENT:4,SPECIAL_ATTRACTION:4};
  const target={MAIN_EVENT:2,UPPER_CARD:3,MID_CARD:5,LOWER_CARD:4,ENHANCEMENT_TALENT:2};
  const canonical=r=>({FEATURED:"MID_CARD",MIDCARD:"MID_CARD",REGULAR:"LOWER_CARD"}[r]??r);
  const draw=p=>(p.recognition+p.popularity)/2;
  // Audit-only conservative proposal; existing game stats and contractual roles are not mutated.
  const role=p=>{
    const d=draw(p),score=(p.recognition+p.popularity+p.skills.presentation)/3;
    if(p.careerStage==="SPECIAL_ATTRACTION")return "SPECIAL_ATTRACTION";
    if(d>=72&&score>=78)return "MAIN_EVENT";
    if(d>=60&&score>=66)return "UPPER_CARD";
    if(d>=46&&score>=52)return "MID_CARD";
    if(p.careerStage==="PROSPECT"&&d<38)return "DEVELOPMENTAL";
    return d>=32?"LOWER_CARD":"ENHANCEMENT_TALENT";
  };
  const sum=(a,f)=>a.reduce((s,x)=>s+f(x),0);
  const memberships=(source.teamMemberships??[]).filter(x=>x.active);
  const teams=new Map();
  for(const x of memberships){if(!teams.has(x.teamId))teams.set(x.teamId,[]);teams.get(x.teamId).push(x.personId)}
  const eligible=source.promotions.filter(p=>p.playerTakeoverEligibility==="STANDARD"&&p.tier==="INDEPENDENT"&&p.identity?.origin!=="REAL_WORLD"&&!p.identity?.parentPromotionId);
  const excludedMissing=excluded.filter(x=>!people.has(x));
  if(excludedMissing.length)throw Error("Exclusion IDs not in source: "+excludedMissing.join(","));
  const signed=source.contracts.filter(c=>c.status==="SIGNED");
  const allAssigned=new Set(signed.map(c=>c.personId));
  function evaluate(p){
    const inherited=signed.filter(c=>c.promotionId===p.id).map(c=>({c,p:people.get(c.personId)}));
    if(inherited.some(x=>!x.p))throw Error("Contract without person");
    const available=inherited.filter(x=>!ids.has(x.p.id)&&x.p.status==="ACTIVE");
    const unique=new Set(available.map(x=>x.p.id));
    if(unique.size!==available.length)throw Error("Duplicate inherited wrestler: "+p.id);
    const rows=available.map(({c,p})=>({id:p.id,name:p.name,division:p.bookingDivision??null,stage:p.careerStage,draw:draw(p),recognition:p.recognition,popularity:p.popularity,craft:p.skills.matchCraft,ring:p.skills.inRingQuality,presentation:p.skills.presentation,development:p.developmentAptitude??null,signedRole:canonical(c.roleExpectation),proposedRole:role(p),family:c.family,weekly:c.weeklyGuarantee,appearance:c.appearanceFee,dates:c.family==="EXCLUSIVE"?null:Math.max(0,c.dateEntitlement-c.datesUsed),termWeeks:(c.endDate.year-c.startDate.year)*52+c.endDate.week-c.startDate.week+1}));
    const inheritedIds=new Set(rows.map(x=>x.id));
    const existingPairs=[...teams.values()].filter(t=>t.length>=2&&t.every(id=>inheritedIds.has(id)));
    const orphanedTeams=[...teams.values()].filter(t=>t.some(id=>inheritedIds.has(id))&&t.some(id=>ids.has(id)));
    function metrics(list){
      const selected=new Set(list.map(x=>x.id));
      const counts={MAIN_EVENT:0,UPPER_CARD:0,MID_CARD:0,LOWER_CARD:0,ENHANCEMENT_TALENT:0};
      for(const x of list){const k=x.proposedRole==="DEVELOPMENTAL"?"LOWER_CARD":x.proposedRole==="SPECIAL_ATTRACTION"?"MAIN_EVENT":x.proposedRole;counts[k]++}
      const women=list.filter(x=>x.division==="WOMEN").length;
      const men=list.filter(x=>x.division==="MEN").length;
      const broken=existingPairs.filter(t=>t.some(id=>selected.has(id))&&!t.every(id=>selected.has(id))).length;
      const intact=existingPairs.filter(t=>t.every(id=>selected.has(id))).length;
      const flags=[];
      if(list.length<12)flags.push("below 12 wrestlers");
      if(women<4)flags.push("fewer than four women");
      if(men<6)flags.push("fewer than six men");
      if(counts.MAIN_EVENT<2)flags.push("fewer than two credible main-event anchors");
      if(counts.UPPER_CARD<3)flags.push("fewer than three credible upper-card wrestlers");
      if(intact<1)flags.push("no complete inherited tag team");
      if(broken)flags.push("splits existing tag team");
      if(orphanedTeams.length)flags.push("portrait exclusions affect inherited teams");
      const roleDistance=sum(Object.keys(target),k=>Math.abs(counts[k]-target[k]*list.length/16));
      const average=f=>list.length?sum(list,f)/list.length:0;
      const weekly=sum(list,x=>x.weekly),appearance=sum(list,x=>x.appearance);
      const expectedWeeklyCost=weekly+sum(list,x=>x.dates===null?0:x.appearance*Math.min(0.5,x.dates/Math.max(1,x.termWeeks)));
      return {count:list.length,women,men,counts,broken,intact,flags,roleDistance,weekly,appearance,expectedWeeklyCost,draw:average(x=>x.draw),ring:average(x=>x.ring),craft:average(x=>x.craft),prospects:list.filter(x=>x.stage==="PROSPECT").length,remainingDates:sum(list,x=>x.dates??0),exclusive:list.filter(x=>x.dates===null).length};
    }
    // Pick only an inherited subset. Never confiscate contracted talent from other companies.
    // Bound combinatorics; if inherited roster >20, leave intact and flag for human review.
    let best=rows,bestM=metrics(rows),bestScore=Infinity;
    if(rows.length>16&&rows.length<=20){
      function visit(i,list){
        if(list.length===16){const m=metrics(list);const score=1000*m.broken+100*Math.max(0,4-m.women)+100*Math.max(0,6-m.men)+20*m.roleDistance+50*Math.max(0,1-m.intact)-m.draw/10;if(score<bestScore){bestScore=score;best=list.slice();bestM=m}return;}
        if(rows.length-i<16-list.length)return;
        for(let j=i;j<rows.length;j++)visit(j+1,[...list,rows[j]]);
      }
      visit(0,[]);
    }
    if(rows.length>20)bestM.flags.push("over 20 inherited; no automatic trimming");
    return {id:p.id,name:p.name,cash:p.cash,debt:p.debt,startingOverhead:p.weeklyFixedOverhead,startingMedia:p.weeklyMediaIncome,startingSponsor:p.weeklySponsorIncome,originalContracts:inherited.length,excludedContracts:inherited.filter(x=>ids.has(x.p.id)).map(x=>x.p.name),inheritedMetrics:metrics(rows),candidateMetrics:bestM,candidate:best,releaseToMarketForReview:rows.filter(x=>!best.some(y=>y.id===x.id)).map(x=>x.id),inflatedRoles:rows.filter(x=>rank[x.signedRole]>rank[x.proposedRole]).map(x=>({id:x.id,name:x.name,from:x.signedRole,to:x.proposedRole,draw:x.draw})),orphanedTeams};
  }
  const promotions=eligible.map(evaluate);
  const free=source.people.filter(p=>!ids.has(p.id)&&p.status==="ACTIVE"&&!allAssigned.has(p.id));
  const freeAgents=free.map(p=>({id:p.id,name:p.name,division:p.bookingDivision,role:role(p),draw:draw(p),ring:p.skills.inRingQuality})).sort((a,b)=>b.draw-a.draw||a.id.localeCompare(b.id));
  const pairs=[];
  const relative=(a,b)=>Math.abs(a-b)/Math.max(1,(Math.abs(a)+Math.abs(b))/2);
  for(let i=0;i<promotions.length;i++)for(let j=i+1;j<promotions.length;j++){
    const a=promotions[i],b=promotions[j],x=a.candidateMetrics,y=b.candidateMetrics;
    const gaps={cash:relative(a.cash-a.debt,b.cash-b.debt),weeklyCost:relative(x.expectedWeeklyCost,y.expectedWeeklyCost),draw:relative(x.draw,y.draw),ring:relative(x.ring,y.ring),craft:relative(x.craft,y.craft),dates:relative(x.remainingDates,y.remainingDates),exclusive:Math.abs(x.exclusive-y.exclusive),women:Math.abs(x.women-y.women),size:Math.abs(x.count-y.count),prospects:Math.abs(x.prospects-y.prospects)};
    pairs.push({promotions:[a.id,b.id],names:[a.name,b.name],gaps,flags:[...x.flags,...y.flags],score:3*gaps.cash+3*gaps.weeklyCost+3*gaps.draw+gaps.ring+gaps.craft+gaps.dates+0.2*(gaps.exclusive+gaps.women+gaps.size+gaps.prospects)+0.5*(x.flags.length+y.flags.length)});
  }
  pairs.sort((a,b)=>a.score-b.score||a.promotions.join().localeCompare(b.promotions.join()));
  return {status:"OFFLINE_PROPOSAL_NOT_APPLIED",originalPeople:source.people.length,provisionalExcluded:ids.size,retainedPeople:source.people.length-ids.size,promotions,pairs,freeAgentPool:freeAgents,notes:["No contracts or stats changed. Role proposals are calibration candidates, not permanent ceilings.","Cost proxy assumes up to one appearance every two weeks; not an annual simulation.","Flagged role/division/team deficits require targeted founder roster balancing, not automatic inflation.","Portrait resolution and exact final reset list still require verification."]};
}
if(process.argv[1]&&import.meta.url===new URL("file://"+process.argv[1]).href){
 const [source,excluded,out]=process.argv.slice(2);if(!out)throw Error("Usage: node scripts/audit-founding-rosters.mjs SOURCE EXCLUSIONS OUTPUT");
 const report=auditFoundingRosters(JSON.parse(readFileSync(source,"utf8")),JSON.parse(readFileSync(excluded,"utf8")));mkdirSync(dirname(out),{recursive:true});writeFileSync(out,JSON.stringify(report,null,2)+"\n");console.log(JSON.stringify({original:report.originalPeople,retained:report.retainedPeople,promotions:report.promotions.map(p=>({name:p.name,original:p.originalContracts,excluded:p.excludedContracts,metrics:p.candidateMetrics,inflated:p.inflatedRoles})),pairs:report.pairs},null,2));
}
