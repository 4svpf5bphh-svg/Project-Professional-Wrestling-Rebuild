import {readFileSync,writeFileSync} from "node:fs";
import {randomUUID} from "node:crypto";
import {postgresPool} from "/home/antigravity/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/src/db/postgres.js";
import {withWorldTransaction} from "/home/antigravity/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/src/db/transaction.js";
import {importOriginalGenesis} from "/home/antigravity/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/src/db/import-original-genesis.js";
import {lockWorldWeek} from "/home/antigravity/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/src/db/world-lock.js";
import {driveWorldResolution} from "/home/antigravity/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/src/db/world-resolution-pipeline.js";
import {submitManualContractOffer} from "/home/antigravity/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/src/db/manual-contract-offers.js";
import {readWrestlerDirectory} from "/home/antigravity/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/src/db/wrestler-directory.js";
import {recommendTalentOffer} from "/home/antigravity/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/src/domain/talent-offer-advice.js";
import {minimumExclusiveWeeklyGuarantee,type OfferTerms} from "/home/antigravity/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/src/domain/contract-economics.js";

const DB_URL=process.env.PPW_NEON_TEST_URL||"postgresql://postgres@127.0.0.1:5432/ppw_test";
const GENESIS_PATH="/tmp/ppw-authentic-genesis.json";
const WEEKS=26;
const PROMO_ID="promotion-009"; // Northstar Pro (INDEPENDENT, $6,000,000 cash, 18 contracts, bi-weekly)

type ScenarioId="SPLURGE"|"DISCIPLINED"|"TALENT_MANAGER";

async function runScenario(scenario:ScenarioId){
 const raw=JSON.parse(readFileSync(GENESIS_PATH,"utf8"));
 const worldId=`mpr10-fin-${scenario.toLowerCase()}-${randomUUID().slice(0,8)}`;
 const source={...raw,world:{...raw.world,id:worldId}};
 for(const list of [source.promotions,source.people,source.markets,source.promotionMarketStates,source.promotionStandings,source.venues,source.contracts,source.teams??[],source.teamMemberships??[],source.wrestlerPromotionAffiliations??[]]){
  for(const row of list) if(row&&typeof row==="object"&&"worldId" in row) row.worldId=worldId;
 }
 const db=postgresPool(DB_URL,4);
 const playerId=`mpr10-player-${scenario.toLowerCase()}`;
 const offerLog:{week:number;personId:string;name:string;family:string;weekly:number;fee:number;dates:number;weeks:number;bonus:number;submitted:boolean;reason?:string}[]=[];
 const unavailableTargets:string[]=[];
 try{
  await importOriginalGenesis(db.pool,source);
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`INSERT INTO ppw_players(player_id) VALUES($1) ON CONFLICT DO NOTHING`,[playerId]);
   await tx.query(`INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')`,[worldId,playerId]);
   await tx.query(`INSERT INTO ppw_promotion_controls(world_id,promotion_id,player_id,active,ai_head_booker,ai_head_booker_programmes) VALUES($1,$2,$3,true,true,true)`,[worldId,PROMO_ID,playerId]);
   await tx.query(`UPDATE ppw_promotions SET management_mode='HUMAN' WHERE world_id=$1 AND promotion_id=$2`,[worldId,PROMO_ID]);
   // For Scenario 3 (and consistent staffing), check if Talent Manager exists or seed one for Talent Manager scenario
   if(scenario==="TALENT_MANAGER"){
    await tx.query(`
     INSERT INTO ppw_staff_employments(world_id,employment_id,staff_id,promotion_id,role,status,weekly_salary,start_week_index,term_weeks,expires_week_index,morale,role_slot)
     VALUES($1,'emp-tm-mpr10','tm-mpr10',$2,'TALENT_MANAGER','ACTIVE',3500,0,52,52,74,1)
     ON CONFLICT DO NOTHING`,[worldId,PROMO_ID]);
   }
  });

  // Check CWA fixture names availability on Week 1
  if(scenario==="SPLURGE"){
   const namesInWorld=new Set(source.people.map((p:any)=>String(p.name).toLowerCase()));
   for(const target of ["PAC","The Undertaker","Undertaker","Jack Cartwheel","Samoa Joe","Will Ospreay","Kenny Omega","MJF","Gunther"]){
    if(!namesInWorld.has(target.toLowerCase())) unavailableTargets.push(target);
   }
  }

  let totalOffersSubmitted=0;
  for(let week=1;week<=WEEKS;week++){
   const wState=await withWorldTransaction(db.pool,tx=>tx.query<{year:number;week:number;revision:string}>(
    `SELECT year,week,revision::text FROM ppw_worlds WHERE world_id=$1`,[worldId]));
   let rev=Number(wState[0]!.revision);

   // Submit recruitment offers in early weeks (Weeks 1-6) using real market directory & actual offer validation
   if(week<=6){
    const dir=await readWrestlerDirectory(db.pool,{worldId,playerId,promotionId:PROMO_ID},{
     view:"MARKET",division:"ALL",availability:"ALL",role:"ALL",contract:"ALL",interest:"ALL",
     sort:scenario==="SPLURGE"?"POPULARITY":scenario==="DISCIPLINED"?"VALUE":"INTEREST",
     limit:40,offset:0
    });
    const candidates=dir.people.filter(p=>!p.pendingOffer&&p.interest!=="UNAVAILABLE"&&p.interest!=="NOT_INTERESTED"&&
     (p.offerDateLimits?.[51]??p.offerDateLimits?.[25]??0)>0);

    const maxPerWeek=scenario==="SPLURGE"?2:scenario==="DISCIPLINED"?(week<=2?2:0):(week<=4?2:0);
    let sentThisWeek=0;

    // For SPLURGE, prioritize CWA-style marquee / favorite targets first
    const ordered=scenario==="SPLURGE"?[
     ...candidates.filter(p=>/samoa joe|jack cartwheel|ospreay|omega|mjf|gunther|okada|bayley|giulia|styles|rollins|rhodes|punk/i.test(p.name)),
     ...candidates.filter(p=>!/samoa joe|jack cartwheel|ospreay|omega|mjf|gunther|okada|bayley|giulia|styles|rollins|rhodes|punk/i.test(p.name))
    ]:scenario==="DISCIPLINED"?
     [...candidates].filter(p=>(p.estimatedWeeklyValue??99999)<=4500).sort((a,b)=>(b.popularity??0)-(a.popularity??0)):
     candidates;

    for(const p of ordered){
     if(sentThisWeek>=maxPerWeek)break;
     if(scenario==="SPLURGE"&&totalOffersSubmitted>=10)break;
     if(scenario==="DISCIPLINED"&&totalOffersSubmitted>=4)break;
     if(scenario==="TALENT_MANAGER"&&totalOffersSubmitted>=8)break;

     let terms:OfferTerms|null=null;
     const startWeekIndex=dir.currentWeekIndex;
     if(scenario==="SPLURGE"){
      // Model enthusiastic star splurge: generous 52-week non-exclusive deal with high per-date fee & bonus
      const fit52=p.offerDateLimits?.[51]??0;
      const fit26=p.offerDateLimits?.[25]??0;
      const termWeeks=fit52>=20?52:fit26>=10?26:12;
      const maxDates=p.offerDateLimits?.[termWeeks-1]??0;
      if(maxDates<4)continue;
      const dates=Math.min(maxDates,termWeeks===52?40:termWeeks===26?20:10);
      const val=Math.max(4000,p.estimatedWeeklyValue??6000);
      const fee=Math.min(12000,Math.max(7500,Math.round((val*1.15)/50)*50));
      const weekly=Math.round((val*0.30)/50)*50;
      const bonus=Math.round((val*0.40)/50)*50;
      terms={
       family:"LIMITED_NON_EXCLUSIVE",roleExpectation:"MAIN_EVENT",creativeControl:"CONSULTATION",
       termWeeks,dateEntitlement:dates,weeklyGuarantee:weekly,appearanceFee:fee,signingBonus:bonus,
       startWeekIndex
      };
     }else if(scenario==="DISCIPLINED"){
      const fit26=p.offerDateLimits?.[25]??0;
      const termWeeks=fit26>=8?26:12;
      const maxDates=p.offerDateLimits?.[termWeeks-1]??0;
      if(maxDates<6)continue;
      const dates=Math.min(maxDates,termWeeks===26?14:8);
      const val=Math.max(1200,p.estimatedWeeklyValue??2500);
      const fee=Math.round((val*0.80)/50)*50;
      const weekly=Math.round((val*0.20)/50)*50;
      terms={
       family:"LIMITED_NON_EXCLUSIVE",roleExpectation:"MID_CARD",creativeControl:"NONE",
       termWeeks,dateEntitlement:dates,weeklyGuarantee:weekly,appearanceFee:fee,signingBonus:0,
       startWeekIndex
      };
     }else{
      // Existing Talent Manager recommendation engine
      const advice=recommendTalentOffer({
       personId:p.personId,name:p.name,marketWeeklyValue:p.estimatedWeeklyValue??3000,
       popularity:p.popularity,recognition:p.recognition,morale:75,
       careerStage:p.careerStage,age:p.biologicalAge,developmentAptitude:p.developmentAptitude,
       division:p.division,startWeekIndex,interest:p.interest,
       purchasedDateLimits:p.offerDateLimits,exclusiveTermLimit:p.exclusiveTermLimit,
       budget:dir.offerBudget?{
        cash:dir.offerBudget.cash,weeklyIncome:dir.offerBudget.weeklyIncome,
        weeklyOverhead:dir.offerBudget.weeklyOverhead,weeklyGuarantees:dir.offerBudget.weeklyGuarantees,
        weeklyStaffPayroll:dir.offerBudget.weeklyStaffPayroll,
        weeklyWageLimit:dir.offerBudget.weeklyWageLimit,cashReserve:dir.offerBudget.cashReserve
       }:null
      },{staffId:"tm-mpr10",name:"Claire Vance",insight:78,personality:"PATIENT"});
      if(!advice.feasible)continue;
      terms={...advice.terms,startWeekIndex};
      if(terms.family==="EXCLUSIVE"){
       const minW=minimumExclusiveWeeklyGuarantee(p.estimatedWeeklyValue??3000);
       if(terms.weeklyGuarantee<minW)terms.weeklyGuarantee=minW;
      }
     }

     if(!terms)continue;
     try{
      const res=await submitManualContractOffer(db.pool,{
       worldId,playerId,promotionId:PROMO_ID,personId:p.personId,
       requestId:`mpr10-offer-${scenario}-${week}-${p.personId}`,
       expectedRevision:rev,terms
      });
      if(res.status==="APPLIED"){
       rev=res.revision;
       sentThisWeek++;totalOffersSubmitted++;
       offerLog.push({week,personId:p.personId,name:p.name,family:terms.family,weekly:terms.weeklyGuarantee,fee:terms.appearanceFee,dates:terms.dateEntitlement,weeks:terms.termWeeks,bonus:terms.signingBonus,submitted:true});
      }else{
       offerLog.push({week,personId:p.personId,name:p.name,family:terms.family,weekly:terms.weeklyGuarantee,fee:terms.appearanceFee,dates:terms.dateEntitlement,weeks:terms.termWeeks,bonus:terms.signingBonus,submitted:false,reason:res.status});
      }
     }catch(err){
      offerLog.push({week,personId:p.personId,name:p.name,family:terms.family,weekly:terms.weeklyGuarantee,fee:terms.appearanceFee,dates:terms.dateEntitlement,weeks:terms.termWeeks,bonus:terms.signingBonus,submitted:false,reason:err instanceof Error?err.message:String(err)});
     }
    }
   }

   // Lock and advance week via authoritative pipeline
   await withWorldTransaction(db.pool,tx=>tx.query(
    `UPDATE ppw_worlds SET next_lock_at=clock_timestamp()-interval '1 second' WHERE world_id=$1`,[worldId]));
   const locked=await lockWorldWeek(db.pool,{worldId,requestId:`lock-${scenario}-${week}`,expectedRevision:rev});
   if(locked.status!=="APPLIED")throw new Error(`Lock failed W${week}: ${locked.status}`);
   let published=false;
   for(let attempt=0;attempt<6;attempt++){
    const run=await driveWorldResolution(db.pool,{worldId,resolutionId:`res-${scenario}`,maxStages:16,manualRecovery:true});
    if(run.status==="PUBLISHED"){published=true;break;}
    if(run.status!=="LIMIT_REACHED")throw new Error(`Unexpected resolution status W${week}: ${JSON.stringify(run)}`);
   }
   if(!published)throw new Error(`Failed to publish W${week}`);
  }

  // Collect comprehensive end-of-horizon financial, roster, rating, merch & AI solvency metrics
  const summary=await withWorldTransaction(db.pool,async tx=>{
   const promos=await tx.query<{
    promotion_id:string;name:string;tier:string;management_mode:string;cash:string;debt:string;
    media_reach:number;weekly_media_income:string;weekly_sponsor_income:string;weekly_fixed_overhead:string;
    last_weekly_net:string;financial_distress:string;lifecycle:string
   }>(`SELECT promotion_id,name,tier,management_mode,cash::text,debt::text,media_reach,
     weekly_media_income::text,weekly_sponsor_income::text,weekly_fixed_overhead::text,
     last_weekly_net::text,financial_distress,lifecycle
     FROM ppw_promotions WHERE world_id=$1 ORDER BY promotion_id`,[worldId]);

   const standing=await tx.query<{promotion_id:string;prestige:number;fan_reputation:number;business_reputation:number}>(
    `SELECT promotion_id,prestige,fan_reputation,business_reputation FROM ppw_promotion_standings WHERE world_id=$1`,[worldId]);

   const contracts=await tx.query<{
    promotion_id:string;cnt:number;weekly_guarantees:string;avg_fee:string;max_fee:string;remaining_optional:string;
    exclusive_cnt:number;non_ex_cnt:number
   }>(`SELECT promotion_id,count(*)::integer AS cnt,
     coalesce(sum(weekly_guarantee),0)::text AS weekly_guarantees,
     coalesce(round(avg(appearance_fee) FILTER(WHERE family='LIMITED_NON_EXCLUSIVE')),0)::text AS avg_fee,
     coalesce(max(appearance_fee),0)::text AS max_fee,
     coalesce(sum(CASE WHEN family='LIMITED_NON_EXCLUSIVE' THEN greatest(0,coalesce(remaining_dates,0))*appearance_fee ELSE 0 END),0)::text AS remaining_optional,
     count(*) FILTER(WHERE family='EXCLUSIVE')::integer AS exclusive_cnt,
     count(*) FILTER(WHERE family='LIMITED_NON_EXCLUSIVE')::integer AS non_ex_cnt
     FROM ppw_contracts WHERE world_id=$1 AND status='SIGNED' GROUP BY promotion_id`,[worldId]);

   const econ=await tx.query<{
    promotion_id:string;shows:number;avg_attendance:string;gate_total:string;merch_gross:string;merch_cost:string;
    ppv_rev:string;venue_total:string;prod_total:string;travel_total:string;fees_total:string;
    event_net_total:string;avg_stars:string
   }>(`SELECT promotion_id,count(*)::integer AS shows,
     coalesce(round(avg(attendance)),0)::text AS avg_attendance,
     coalesce(sum(gate_revenue),0)::text AS gate_total,
     coalesce(sum(merchandise_gross),0)::text AS merch_gross,
     coalesce(sum(merchandise_cost),0)::text AS merch_cost,
     coalesce(sum(coalesce(ppv_revenue,0)),0)::text AS ppv_rev,
     coalesce(sum(venue_cost),0)::text AS venue_total,
     coalesce(sum(production_cost),0)::text AS prod_total,
     coalesce(sum(travel_cost),0)::text AS travel_total,
     coalesce(sum(appearance_fees),0)::text AS fees_total,
     coalesce(sum(net_result),0)::text AS event_net_total,
     coalesce(round(avg(average_match_rating),2),0)::text AS avg_stars
     FROM ppw_show_economics WHERE world_id=$1 GROUP BY promotion_id`,[worldId]);

   const crowd=await tx.query<{promotion_id:string;avg_crowd:string}>(
    `SELECT promotion_id,coalesce(round(avg(crowd_response),1),0)::text AS avg_crowd
     FROM ppw_completed_shows WHERE world_id=$1 GROUP BY promotion_id`,[worldId]);

   const humanOffers=await tx.query<{status:string;cnt:number}>(
    `SELECT status,count(*)::integer AS cnt FROM ppw_contract_offers
     WHERE world_id=$1 AND promotion_id=$2 GROUP BY status`,[worldId,PROMO_ID]);

   const humanSignedNew=await tx.query<{name:string;family:string;weekly_guarantee:string;appearance_fee:string;date_entitlement:number;remaining_dates:number|null;signing_bonus:string}>(
    `SELECT p.name,c.family,c.weekly_guarantee::text,c.appearance_fee::text,c.date_entitlement,c.remaining_dates,c.signing_bonus::text
     FROM ppw_contracts c JOIN ppw_people p ON p.world_id=c.world_id AND p.person_id=c.person_id
     WHERE c.world_id=$1 AND c.promotion_id=$2 AND c.start_week_index>0 ORDER BY c.appearance_fee DESC,c.weekly_guarantee DESC`,[worldId,PROMO_ID]);

   const recurringLedger=await tx.query<{
    promotion_id:string;weeks:number;media:string;sponsor:string;overhead:string;guarantees:string;staff:string;net:string
   }>(`SELECT payload->>'promotionId' AS promotion_id,count(*)::integer AS weeks,
     coalesce(sum((payload->>'mediaIncome')::bigint),0)::text AS media,
     coalesce(sum((payload->>'sponsorIncome')::bigint),0)::text AS sponsor,
     coalesce(sum((payload->>'fixedOverhead')::bigint),0)::text AS overhead,
     coalesce(sum((payload->>'weeklyGuarantees')::bigint),0)::text AS guarantees,
     coalesce(sum((payload->>'staffPayroll')::bigint),0)::text AS staff,
     coalesce(sum((payload->>'net')::bigint),0)::text AS net
     FROM ppw_ledger_events WHERE world_id=$1 AND event_type='PROMOTION_RECURRING_FINANCES'
     GROUP BY payload->>'promotionId'`,[worldId]);

   return {promos,standing,contracts,econ,crowd,humanOffers,humanSignedNew,recurringLedger};
  });

  return {scenario,weeks:WEEKS,unavailableTargets,offersSubmitted:totalOffersSubmitted,offerLog,summary};
 }finally{
  await withWorldTransaction(db.pool,tx=>tx.query(`DELETE FROM ppw_worlds WHERE world_id=$1`,[worldId])).catch(()=>{});
  await db.close();
 }
}

const results=[];
const outPath="/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/4fecd093-1e68-47e2-af39-17791f9225b0/scratch/mpr10-financial-results.json";
for(const s of ["SPLURGE","DISCIPLINED","TALENT_MANAGER"] as const){
 console.error("Running scenario:",s);
 const t0=Date.now();
 const out=await runScenario(s);
 console.error("Finished",s,"in",Math.round((Date.now()-t0)/1000),"s");
 results.push(out);
 writeFileSync(outPath,JSON.stringify(results,null,2));
}
console.log("WROTE_RESULTS");
