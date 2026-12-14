import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync,writeFileSync} from "node:fs";
import {parseArgs} from "node:util";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction,type TransactionPool} from "../src/db/transaction.js";
import {importOriginalGenesis} from "../src/db/import-original-genesis.js";
import {submitPromotionClaim} from "../src/db/promotion-commands.js";
import {setStaffContinuity} from "../src/db/staff-continuity.js";
import {hireWorldStaff} from "../src/db/staff-employment.js";
import {proposeSameTermsRenewal} from "../src/db/contract-renewals.js";
import {readWrestlerDirectory} from "../src/db/wrestler-directory.js";
import {submitManualContractOffer} from "../src/db/manual-contract-offers.js";
import {lockWorldWeek} from "../src/db/world-lock.js";
import {driveWorldResolution} from "../src/db/world-resolution-pipeline.js";
import {suggestedContractRole} from "../src/domain/contract-roles.js";
import {worldStaff} from "../src/domain/world-staff.js";
import type {OriginalGenesisSource} from "../src/domain/original-genesis-projection.js";
import type {OfferTerms} from "../src/domain/contract-economics.js";

const promotionId = "promotion-009";
const playerId = "mpr10-assessment-booker";
const scenarios = ["splurge","disciplined","delegated"] as const;
type Scenario = typeof scenarios[number];
const favorites = ["PAC","The Undertaker","Jack Cartwheel","Samoa Joe","Will Ospreay","Kenny Omega","MJF","Gunther"];

const {values:args} = parseArgs({options:{
 genesis:{type:"string"},out:{type:"string"},weeks:{type:"string",default:"26"},
 database:{type:"string"},scenario:{type:"string",multiple:true},
}});
const rawDatabase = process.env.PPW_MPR10_LOCAL_DATABASE;
assert(rawDatabase && args.database && args.genesis && args.out,
 "Set PPW_MPR10_LOCAL_DATABASE and pass --database LABEL --genesis EXPORT.json --out RESULT.json");
const url = new URL(rawDatabase);
assert(["postgres:","postgresql:"].includes(url.protocol) &&
 ["127.0.0.1","[::1]"].includes(url.hostname) && url.port &&
 url.pathname === "/postgres" && !url.search && !url.hash &&
 /^ppw_mpr10(?:_[a-z0-9_]+)?$/.test(args.database),
 "Use explicit loopback PostgreSQL with a ppw_mpr10_ database prefix");
assert(!Object.keys(process.env).some(key =>
 /^(?:OPENAI|GROQ|GEMINI|GOOGLE_API_KEY|TERRA|PPW_.*(?:PROVIDER|EDITORIAL))/.test(key) && process.env[key]),
 "Run the offline assessment without provider credentials or switches");
const weeks = Number(args.weeks);
assert(Number.isInteger(weeks) && weeks >= 1 && weeks <= 26);
const selected = scenarios.filter(scenario=>!args.scenario || args.scenario.includes(scenario));
assert(selected.length && selected.length === (args.scenario?.length ?? scenarios.length));
const sourceBytes = readFileSync(args.genesis);
const source = JSON.parse(sourceBytes.toString()) as OriginalGenesisSource;
assert.equal(source.people.length,643);
assert.equal(source.promotions.length,13);
assert.equal(source.world.currentDate.week,1);
assert.equal(source.world.currentDate.year,1);
const worldId = source.world.id;
const scope = {worldId,promotionId,playerId};

type CashCategories = {
 recurringNet:number; showIncremental:number; guarantees:number; appearances:number;
 signing:number; bonuses:number; otherCredits:number; otherDebits:number;
};
function postedCash(m:CashCategories){
 return m.recurringNet + m.showIncremental - m.guarantees - m.appearances -
  m.signing + m.bonuses + m.otherCredits - m.otherDebits;
}
assert.equal(postedCash({
 recurringNet:12,showIncremental:40,guarantees:11,appearances:9,
 signing:7,bonuses:5,otherCredits:3,otherDebits:2,
}),31);

async function roster(pool:TransactionPool){
 return withWorldTransaction(pool,tx=>tx.query(`
  SELECT c.contract_id,c.person_id,p.name,c.family,c.status,c.start_week_index,c.expires_week_index,
   c.weekly_guarantee::int,c.appearance_fee::int,c.signing_bonus::int,c.date_entitlement,c.remaining_dates
  FROM ppw_contracts c JOIN ppw_people p USING(world_id,person_id)
  WHERE c.world_id=$1 AND c.promotion_id=$2 ORDER BY c.person_id,c.start_week_index,c.contract_id
 `,[worldId,promotionId]));
}

async function snapshot(pool:TransactionPool){
 return withWorldTransaction(pool,tx=>tx.query<{
  promotion_id:string;name:string;cash:number;debt:number;runway:number|null;tier:string;
  financial_distress:string;lifecycle:string;management_mode:string;
 }>(`
  SELECT p.promotion_id,p.name,p.cash::float8,p.debt::float8,p.runway_weeks::float8 AS runway,
   p.tier,p.financial_distress,p.lifecycle,p.management_mode,p.media_reach,
   p.last_weekly_net::float8,s.prestige,s.fan_reputation,s.business_reputation
  FROM ppw_promotions p LEFT JOIN ppw_promotion_standings s USING(world_id,promotion_id)
  WHERE p.world_id=$1 ORDER BY p.promotion_id
 `,[worldId]));
}

async function report(pool:TransactionPool){
 return withWorldTransaction(pool,async tx=>{
  const ledger = await tx.query<{promotion_id:string;event_type:string;week:number;payload:Record<string,unknown>}>(`
   SELECT payload->>'promotionId' AS promotion_id,event_type,week,payload
   FROM ppw_ledger_events WHERE world_id=$1 AND event_type IN (
    'PROMOTION_RECURRING_FINANCES','CONTRACT_GUARANTEE_PAID','CONTRACT_APPEARANCE_FEES',
    'CONTRACT_SIGNED','COMMERCIAL_PERFORMANCE_BONUS','DISCIPLINARY_FINE','DOJO_STIPEND_PAID',
    'CONTRACT_TERMINATED_DURING_RESTRUCTURING','TALENT_SHARING_FEE','PROMOTION_ENTERED_DORMANCY')
   ORDER BY year,week,event_id
  `,[worldId]);
  const shows = await tx.query<{
   promotion_id:string;week:number;incremental_cash:number;net_result:number;
  }>(`
   SELECT e.promotion_id,e.week,d.venue_id,d.show_day,d.booking_class,e.audience_format,
    e.attendance,e.average_match_rating::float8,e.tv_household_rating::float8,
    s.crowd_response,e.gate_revenue::float8,e.ppv_revenue::float8,
    e.merchandise_gross::float8,e.merchandise_cost::float8,
    e.venue_cost::float8,e.production_cost::float8,e.travel_cost::float8,
    e.appearance_fees::float8,e.incremental_cash::float8,e.net_result::float8,
    coalesce(r.appearance_person_ids,'[]'::jsonb) AS appearances
   FROM ppw_show_economics e JOIN ppw_completed_shows s USING(world_id,show_id)
   JOIN ppw_booking_drafts d ON (d.world_id,d.draft_id)=(e.world_id,e.show_id)
   LEFT JOIN ppw_show_resolutions r ON (r.world_id,r.show_id)=(e.world_id,e.show_id)
   WHERE e.world_id=$1 ORDER BY e.promotion_id,e.week,d.booking_class,d.show_day
  `,[worldId]);
  const offers = await tx.query(`
   SELECT o.offer_id,p.name,o.person_id,o.source_contract_id,o.submitted_week_index,o.status,o.terms,
    o.resolved_utility,o.rejection_reason,o.counter_terms
   FROM ppw_contract_offers o JOIN ppw_people p USING(world_id,person_id)
   WHERE o.world_id=$1 AND o.promotion_id=$2 ORDER BY o.submitted_week_index,o.offer_id
  `,[worldId,promotionId]);
  const renewals = await tx.query(`
   SELECT r.proposal_id,r.contract_id,p.name,r.person_id,r.status,r.created_week_index,r.proposed_terms
   FROM ppw_contract_renewal_proposals r JOIN ppw_people p USING(world_id,person_id)
   WHERE r.world_id=$1 AND r.promotion_id=$2 ORDER BY r.proposal_id
  `,[worldId,promotionId]);
  const delegated = await tx.query(`
   SELECT q.request_id,q.contract_id,q.strategy,q.status,q.created_week_index,q.processed_week_index,
    q.max_weekly_guarantee::int,q.max_appearance_fee::int
   FROM ppw_delegated_contract_renewals q WHERE q.world_id=$1 AND q.promotion_id=$2 ORDER BY q.request_id
  `,[worldId,promotionId]);
  return {ledger,shows,offers,renewals,delegated};
 });
}

async function simulate(scenario:Scenario){
 const target = new URL(url);
 target.pathname = "/" + args.database + "_" + scenario;
 const db = postgresPool(target.href,4);
 let rev = 0;
 const commands:unknown[] = [];
 try{
  // Fail closed if the database is populated or differs from the selected
  // fixture. The exact same World and player IDs are
  // intentionally reused only across these distinct empty test databases.
  await withWorldTransaction(db.pool,async tx=>{
   const [safety] = await tx.query<{name:string;empty:boolean;tcp:boolean}>(`
    SELECT current_database() AS name, NOT EXISTS(SELECT FROM ppw_worlds) AS empty,
     inet_client_addr() IS NOT NULL AND inet_server_addr() IS NOT NULL AS tcp
   `,[]);
   assert(safety?.empty && safety.tcp && "/" + safety.name === target.pathname,
    "Use a separate migrated and empty database for every assessment run");
  });
  await importOriginalGenesis(db.pool,source);
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("INSERT INTO ppw_players(player_id) VALUES($1) ON CONFLICT DO NOTHING",[playerId]);
   await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[worldId,playerId]);
  });
  const claimed = await submitPromotionClaim(db.pool,{...scope,requestId:"assessment-claim",expectedRevision:rev});
  assert(claimed.status==="APPLIED" && claimed.result.claimed);
  const authority = await setStaffContinuity(db.pool,{...scope,requestId:"assessment-head-booker",
   expectedRevision:claimed.revision,allowUnfinishedFallback:false,aiHeadBooker:true,aiHeadBookerProgrammes:true});
  assert.equal(authority.status,"APPLIED");
  rev = authority.revision;
  const initial = await snapshot(db.pool);
  const initialRoster = await roster(db.pool);
  const weekly = [];
  let manager;
  let submitted = 0;
  const tried = new Set<string>();

  for(let week=1;week<=weeks;week++){
   // Recruitment is manual in every case. Delegation only applies to
   // incumbent renewals and uses the matched disciplined recruitment policy.
   if(week<=4 && submitted < 4){
    const directory = await readWrestlerDirectory(db.pool,scope,{
     view:"MARKET",division:"ALL",availability:"ALL",role:"ALL",contract:"ALL",interest:"ALL",
     sort:scenario==="splurge"?"POPULARITY":"VALUE",limit:40,offset:0,
    });
    const termWeeks = scenario==="splurge"?26:12;
    const candidates = directory.people.filter(p=>!tried.has(p.personId) && !p.pendingOffer &&
     p.interest!=="UNAVAILABLE" && p.interest!=="NOT_INTERESTED" &&
     (p.offerDateLimits?.[termWeeks-1]??0)>=4 && p.estimatedWeeklyValue!==null);
    if(scenario==="splurge"){
     candidates.sort((a,b)=>Number(favorites.includes(b.name))-Number(favorites.includes(a.name)));
    }else{
     candidates.sort((a,b)=>Number(b.division===(submitted%2===0?"WOMEN":"MEN"))-
      Number(a.division===(submitted%2===0?"WOMEN":"MEN")));
    }
    for(const p of candidates){
     const value = p.estimatedWeeklyValue ?? 0;
     if(scenario!=="splurge" && (value<800 || value>4_500))continue;
     const dates = Math.min(p.offerDateLimits![termWeeks-1]!,scenario==="splurge"?20:7);
     const draw = Math.round((p.popularity??50)*.58+(p.recognition??50)*.42);
     const round = (amount:number)=>Math.round(amount/50)*50;
     const terms:OfferTerms = {
      family:"LIMITED_NON_EXCLUSIVE",
      roleExpectation:scenario==="splurge"?"MAIN_EVENT":
       suggestedContractRole({draw,craft:p.matchCraft,stage:p.careerStage}),
      creativeControl:"CONSULTATION",termWeeks,dateEntitlement:dates,
      weeklyGuarantee:scenario==="splurge"?round(value*.30):Math.min(2_500,round(value*.45)),
      appearanceFee:scenario==="splurge"?Math.min(12_000,Math.max(7_500,round(value*1.15))):
       Math.min(7_000,round(value*1.25)),
      signingBonus:scenario==="splurge"?round(value*.40):0,startWeekIndex:directory.currentWeekIndex,
     };
     const budget = directory.offerBudget;
     if(!budget || budget.cash-(budget.cashReserve??initial.find(p=>p.promotion_id===promotionId)!.cash*.20) <
      terms.signingBonus+terms.weeklyGuarantee*termWeeks+terms.appearanceFee*dates)continue;
     const requestId = "assessment-recruit-"+week+"-"+p.personId;
     tried.add(p.personId);
     const evidence = {requestId,week,personId:p.personId,name:p.name,interest:p.interest,draw,value,terms};
     try{
      const decision = await submitManualContractOffer(db.pool,{...scope,requestId,
       expectedRevision:rev,personId:p.personId,terms});
      assert.equal(decision.status,"APPLIED");
      rev=decision.revision;
      commands.push({...evidence,status:decision.status});
      submitted++;
      break;
     }catch(error){
      if(!(error instanceof Error) ||
       !/service capacity exceeded|blocks outside work|already pending/.test(error.message))throw error;
      commands.push({...evidence,status:"INVALID",reason:error.message});
     }
    }
   }

   if(week===10 && scenario==="delegated"){
    const employed = await withWorldTransaction(db.pool,tx=>tx.query<{staff_id:string}>(
     "SELECT staff_id FROM ppw_staff_employments WHERE world_id=$1 AND status='ACTIVE'",[worldId]));
    const staff = worldStaff(String(source.world.seed)).filter(p=>p.role==="TALENT_MANAGER" &&
     !employed.some(e=>e.staff_id===p.staffId)).sort((a,b)=>b.insight-a.insight || a.staffId.localeCompare(b.staffId))[0];
    assert(staff);
    const hired = await hireWorldStaff(db.pool,{...scope,requestId:"assessment-hire-manager",expectedRevision:rev,
     staffId:staff.staffId,weeklySalary:staff.weeklySalary,termWeeks:52});
    assert(hired.status==="APPLIED" && hired.result.accepted && !("pending" in hired.result));
    rev=hired.revision;
    manager={id:staff.staffId,name:staff.name,insight:staff.insight,weeklySalary:staff.weeklySalary};
   }
   if(week===11){
    const eligible=await withWorldTransaction(db.pool,tx=>tx.query<{
     contract_id:string;person_id:string;name:string;weekly:number;fee:number;
    }>(`
     SELECT c.contract_id,c.person_id,p.name,c.weekly_guarantee::int AS weekly,c.appearance_fee::int AS fee
     FROM ppw_contracts c JOIN ppw_people p USING(world_id,person_id)
     WHERE c.world_id=$1 AND c.promotion_id=$2 AND c.status='SIGNED'
      AND c.family='LIMITED_NON_EXCLUSIVE' AND c.start_week_index=0 AND c.expires_week_index=12
     ORDER BY c.contract_id
    `,[worldId,promotionId]));
    for(const each of eligible){
     const delegation = scenario==="delegated"?{
      strategy:"PRIORITY_RETENTION" as const,
      maxWeeklyGuarantee:Math.ceil(each.weekly*1.15),maxAppearanceFee:Math.ceil(each.fee*1.15),
     }:undefined;
     const requestId = "assessment-renew-"+each.contract_id;
     const renewed = await proposeSameTermsRenewal(db.pool,{...scope,requestId,
      expectedRevision:rev,contractId:each.contract_id,delegation});
     assert.equal(renewed.status,"APPLIED");
     rev=renewed.revision;
     commands.push({week,requestId,...each,delegation,result:renewed.result});
    }
   }

   // Collapse waiting time on this isolated fixture only. These are the
   // same lock, preparation, certification and settlement paths used by CI.
   await withWorldTransaction(db.pool,tx=>tx.query(
    "UPDATE ppw_worlds SET next_lock_at=clock_timestamp()-interval '1 second' WHERE world_id=$1",[worldId]));
   const locked = await lockWorldWeek(db.pool,{worldId,requestId:"assessment-lock-"+week,expectedRevision:rev});
   assert.equal(locked.status,"APPLIED");
   let published=false;
   for(let attempt=0;attempt<6;attempt++){
    const result = await driveWorldResolution(db.pool,{worldId,resolutionId:"assessment-resolution",
     maxStages:16,manualRecovery:true});
    if(result.status==="PUBLISHED"){published=true;break;}
    assert.equal(result.status,"LIMIT_REACHED",JSON.stringify(result));
   }
   assert(published,"Failed to publish assessment week "+week);
   const clock = await withWorldTransaction(db.pool,tx=>tx.query<{revision:string;year:number;week:number}>(
    "SELECT revision,year,week FROM ppw_worlds WHERE world_id=$1",[worldId]));
   assert.equal(clock[0]?.year,1);
   assert.equal(clock[0]?.week,week+1);
   rev=Number(clock[0]!.revision);
   weekly.push({week,promotions:await snapshot(db.pool)});
   console.error(scenario,"certified week",week);
  }

  const {ledger,shows,...decisions}=await report(db.pool);
  const closing = await snapshot(db.pool);
  const cash = closing.map(company=>{
   const id=company.promotion_id;
   const start=initial.find(row=>row.promotion_id===id)!.cash;
   const movements=ledger.filter(row=>row.promotion_id===id);
   const total=(event:string,field:string)=>movements.filter(row=>row.event_type===event)
    .reduce((sum,row)=>sum+Number(row.payload[field]??0),0);
   const companyShows=shows.filter(show=>show.promotion_id===id);
   const recurring="PROMOTION_RECURRING_FINANCES";
   const categories={
    recurringNet:total(recurring,"net"), guarantees:total("CONTRACT_GUARANTEE_PAID","amount"),
    appearances:total("CONTRACT_APPEARANCE_FEES","amount"),signing:total("CONTRACT_SIGNED","signingBonus"),
    bonuses:total("COMMERCIAL_PERFORMANCE_BONUS","amount"),
    otherCredits:total("DISCIPLINARY_FINE","amount")+total("TALENT_SHARING_FEE","amount"),
    otherDebits:total("DOJO_STIPEND_PAID","amount")+total("CONTRACT_TERMINATED_DURING_RESTRUCTURING","settlement"),
    showIncremental:companyShows.reduce((sum,show)=>sum+show.incremental_cash,0),
   };
   return {id,start,end:company.cash,...categories,unreconciled:company.cash-start-postedCash(categories),
    media:total(recurring,"mediaIncome"),sponsors:total(recurring,"sponsorIncome"),
    overhead:total(recurring,"fixedOverhead"),staff:total(recurring,"staffCost"),
    remoteMerchandiseNet:total(recurring,"merchandiseGross")-total(recurring,"merchandiseCost"),
    eventNet:companyShows.reduce((sum,show)=>sum+show.net_result,0),
   };
  });
  assert.equal(cash.find(company=>company.id===promotionId)?.unreconciled,0,
   "Player cash does not reconcile to authoritative cash movements");
  return {scenario,manager,commands,initial,initialRoster,weekly,cash,roster:await roster(db.pool),
   shows,...decisions};
 }finally{
  await db.close();
 }
}

const result={weeks,seed:source.world.seed,worldId,genesisSha256:createHash("sha256").update(sourceBytes).digest("hex"),
 scenarios:[] as Awaited<ReturnType<typeof simulate>>[]};
for(const scenario of selected){
 result.scenarios.push(await simulate(scenario));
 writeFileSync(args.out,JSON.stringify(result,null,2)+"\n");
}
