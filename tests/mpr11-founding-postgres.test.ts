import {setBoardMandate} from "../src/db/board-seasons.js";
import {setContractExpiryInstruction} from "../src/db/contract-expiry-instructions.js";
import {readContractDesk} from "../src/db/contract-desk-workspace.js";
import {readWrestlerProfile} from "../src/db/wrestler-profile.js";
import assert from "node:assert/strict";
import {randomBytes,randomUUID} from "node:crypto";
import {readFileSync} from "node:fs";
import test from "node:test";
import {importFoundingGenesis} from "../src/db/import-original-genesis.js";
import {postgresPool,withSqlClient} from "../src/db/postgres.js";
import {joinWorld} from "../src/db/membership-operations.js";
import {submitPromotionClaim} from "../src/db/promotion-commands.js";
import {listAvailablePromotions} from "../src/db/available-promotions.js";
import type {OfferTerms} from "../src/domain/contract-economics.js";
import {readBusinessWorkspace} from "../src/db/business-workspace.js";
import {readPlayerWorldOverview} from "../src/db/player-world-overview.js";
import {saveRightHandPreference} from "../src/db/right-hand.js";
import {readIndustryWorldNews} from "../src/db/industry-news.js";
import {claimKayfabeWeek} from "../src/db/kayfabe-points.js";
import {advancePreparation,callInFavour} from "../src/db/founding-preparation.js";
import {readStaffWorkspace} from "../src/db/staff-workspace.js";
import {hireWorldStaff} from "../src/db/staff-employment.js";
import {signCommercialDeal} from "../src/db/commercial-deals.js";
import {readPrivatePortrait,savePrivatePortrait} from "../src/db/private-portraits.js";
import {proposeSameTermsRenewal} from "../src/db/contract-renewals.js";
import {readPendingContractOffers,submitManualContractOffer,withdrawManualContractOffer} from "../src/db/manual-contract-offers.js";
import {foundingGuestConflictSql,foundingDateUnavailableSql} from "../src/db/founding-guest-rights.js";
import {creativeApprovalRequired,creativeReviewsInTransaction} from "../src/db/match-creative-consent.js";
import {expireAndRetainAiContracts} from "../src/db/ai-contract-continuity.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {requestAdditionalDates} from "../src/db/contract-date-requests.js";
import {lockWorldWeek} from "../src/db/world-lock.js";
import {issueWorldInvitation,redeemWorldInvitation,setWorldCapacity} from "../src/db/invited-access.js";
import {disposableDatabaseUrl} from "./fixtures/milestone8-local-world.js";

const file=process.env.PPW_MPR11_GENESIS;
test("two founding tenures, a single sealed window and three later private seats",{skip:!file},async()=>{
 const source=JSON.parse(readFileSync(file!,"utf8"));
 const worldId=source.world.id;
 const db=postgresPool(disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href);
 const pool=db.pool;
 const query=(sql:string)=>withSqlClient(pool,tx=>tx.query(sql,[worldId]));
 const revision=async()=>Number((await query("SELECT revision FROM ppw_worlds WHERE world_id=$1"))[0]!.revision);
 const mutation=async(playerId:string)=>({worldId,playerId,expectedRevision:await revision(),requestId:randomUUID()});
 const pair=["promotion-009","promotion-010"] as const;
 const bootstrap=()=>importFoundingGenesis(pool,source,pair,"CREATE_FRESH_FOUNDING_WORLD");
 try{
  await assert.rejects(importFoundingGenesis(pool,source,[pair[0],"promotion-001"],"CREATE_FRESH_FOUNDING_WORLD"));
  const imported=await bootstrap();
  assert.equal(imported.people,567);
  assert.equal(imported.standings,13);
  assert.equal(imported.championships,26);
  await assert.rejects(bootstrap(),/duplicate key/);
  assert.equal((await query("SELECT DISTINCT promotion_id FROM ppw_show_series WHERE world_id=$1")).length,13);
  assert.equal((await listAvailablePromotions(pool,worldId)).length,2);
  const owners=pair.map((promotionId,i)=>({worldId,promotionId,playerId:"founder-"+i}));
  const [a,b]=owners;
  const claim=async(playerId:string,promotionId:string,foundingName?:string)=>{
   await joinWorld(pool,await mutation(playerId));
   return submitPromotionClaim(pool,{...await mutation(playerId),promotionId,foundingName});
  };
  await assert.rejects(claim(a.playerId,"promotion-011"),/founding/);
  await assert.rejects(claim(a.playerId,a.promotionId,"Crown Pro"),/already uses that name/);
  assert.equal((await listAvailablePromotions(pool,worldId)).length,2);
  for(const o of owners){
   assert.equal((await claim(o.playerId,o.promotionId)).status,"APPLIED");
   await saveRightHandPreference(pool,o,{character:o===a?"BRICK":"SYBLE",editorialOptIn:false});
  }
  const audience={...a,...await mutation(a.playerId),objective:"AUDIENCE" as const};
  assert.equal((await setBoardMandate(pool,audience)).status,"APPLIED");
  assert.equal((await setBoardMandate(pool,audience)).status,"REPLAYED");
  await assert.rejects(setBoardMandate(pool,{...b,...await mutation(a.playerId),objective:"AUDIENCE"}),/Only your promotion/);
  assert.equal((await setBoardMandate(pool,{...b,...await mutation(b.playerId),objective:"OPERATING_SURPLUS"})).status,"APPLIED");
  await assert.rejects(setBoardMandate(pool,{...a,...await mutation(a.playerId),objective:"OPERATING_SURPLUS"}),/already chose/);
  assert.deepEqual(await query("SELECT objective,qualified_weeks FROM ppw_board_seasons WHERE world_id=$1 ORDER BY promotion_id"),
   [{objective:"AUDIENCE",qualified_weeks:0},{objective:"OPERATING_SURPLUS",qualified_weeks:0}]);
  await assert.rejects(lockWorldWeek(pool,{worldId,requestId:randomUUID(),expectedRevision:await revision(),manualPreview:true}),/preparation/);
  // Real rosters start with both sides in every division, before any guest signs.
  for(const {playerId} of [a,b]){
   const balance=(await readPlayerWorldOverview(pool,worldId,playerId))!.promotion!.founding!.rosterBalance!;
   assert.deepEqual(balance.map(d=>d.division),["MEN","WOMEN"]);
   assert.ok(balance.every(d=>d.faces>0&&d.heels>0),JSON.stringify(balance));
  }
  const guest=async(playerId:string)=>(await readPlayerWorldOverview(pool,worldId,playerId))!.promotion!.founding!.guests[0]!;
  const ga=await guest(a.playerId),gb=await guest(b.playerId);
  assert.notEqual(ga.id,gb.id);
  const homeContracts=()=>query(`SELECT to_jsonb(c) AS home FROM ppw_contracts c WHERE c.world_id=$1
   AND c.promotion_id='promotion-002' ORDER BY c.contract_id`);
  // A disposable protection fixture exercises the real consent path.
  // The exported contracts and production data are untouched.
  await query("UPDATE ppw_contracts SET creative_control='PROTECTED_FINISHES' WHERE world_id=$1 AND contract_id='contract-000159'");
  await query(`UPDATE ppw_founding_promotions
   SET guests=jsonb_set(guests,'{0,terms,creativeControl}','"PROTECTED_FINISHES"')
   WHERE world_id=$1 AND promotion_id='promotion-009'`);
  const initialHome=await homeContracts();
  const setStatus=(personId:string,status:string)=>withSqlClient(pool,tx=>tx.query(
   "UPDATE ppw_people SET status=$3 WHERE world_id=$1 AND person_id=$2",[worldId,personId,status]));
  await setStatus(ga.id,"INJURED");
  await assert.rejects(callInFavour(pool,{...a,...await mutation(a.playerId),personId:ga.id}),/no longer available/);
  await setStatus(ga.id,"ACTIVE");
  await withSqlClient(pool,tx=>tx.query(`UPDATE ppw_founding_promotions
   SET guests=jsonb_set(guests,'{0,terms,appearanceFee}','1') WHERE world_id=$1 AND promotion_id=$2`,[worldId,a.promotionId]));
  await assert.rejects(callInFavour(pool,{...a,...await mutation(a.playerId),personId:ga.id}),/no longer available/);
  await withSqlClient(pool,tx=>tx.query(`UPDATE ppw_founding_promotions
   SET guests=jsonb_set(guests,'{0,terms,appearanceFee}',to_jsonb($3::integer)) WHERE world_id=$1 AND promotion_id=$2`,
   [worldId,a.promotionId,ga.terms.appearanceFee]));
  const request={...a,...await mutation(a.playerId),personId:ga.id};
  await assert.rejects(callInFavour(pool,{...request,personId:gb.id}),/available/);
  const duplicate={...request,requestId:randomUUID()};
  const race=await Promise.all([request,duplicate].map(input=>callInFavour(pool,input)));
  assert.deepEqual(race.map(r=>r.status).sort(),["APPLIED","STALE"]);
  const winning=race[0]!.status==="APPLIED"?request:duplicate;
  assert.equal((await callInFavour(pool,winning)).status,"REPLAYED");
  await assert.rejects(callInFavour(pool,{...request,...await mutation(a.playerId)}),/available/);
  assert.deepEqual(await homeContracts(),initialHome);
  const [signedGuest]=await query(`SELECT status,weekly_guarantee::int,appearance_fee::int,
   signing_bonus::int,remaining_dates,expires_week_index,founding_home_contract_id,creative_control
   FROM ppw_contracts WHERE world_id=$1 AND contract_id LIKE 'favour:%'`);
  assert.deepEqual(signedGuest,{status:"SIGNED",weekly_guarantee:0,appearance_fee:ga.terms.appearanceFee,
   signing_bonus:ga.terms.signingBonus,remaining_dates:3,expires_week_index:9,
   founding_home_contract_id:"contract-000159",creative_control:"PROTECTED_FINISHES"});
  const [opponent]=await query(`SELECT c.person_id,c.contract_id FROM ppw_contracts c
   JOIN ppw_people p USING(world_id,person_id) WHERE c.world_id=$1 AND c.promotion_id='promotion-009'
    AND c.person_id<>'person-0175' AND p.booking_division='MEN' ORDER BY c.contract_id LIMIT 1`);
  const participants=[{personId:ga.id,contractId:"favour:"+a.promotionId+":"+ga.id},
   {personId:opponent!.person_id,contractId:opponent!.contract_id}];
  const concerns=await withSqlClient(pool,tx=>creativeReviewsInTransaction(tx,worldId,[{
   showId:"creative-test",promotionId:a.promotionId,weekIndex:0,slots:[{
    slot_id:"main",kind:"MATCH",payload:{matchType:"SINGLES",family:"INDIVIDUAL",participants,
     sides:participants.map((p,i)=>({sideId:i?"B":"A",participants:[p]})),
     plannedLengthMinutes:14,scriptedWinnerSide:"B",plannedFinish:"CLEAN_PIN"}
   }]
  }]));
  assert.ok(creativeApprovalRequired(concerns).some(c=>c.contractId===participants[0]!.contractId&&c.reason==="PROTECTED_LOSS"));
  const portrait={...b,personId:String((await query("SELECT person_id FROM ppw_contracts WHERE world_id=$1 AND promotion_id='promotion-010' AND status='SIGNED' ORDER BY person_id LIMIT 1"))[0]!.person_id)};
  const photo=Buffer.from("bounded storage fixture");
  const upload={...portrait,...await mutation(b.playerId)};
  await assert.rejects(savePrivatePortrait(pool,{...upload,playerId:a.playerId},photo),/denied/);
  await assert.rejects(savePrivatePortrait(pool,upload,photo),/Portrait access denied/);
  await assert.rejects(savePrivatePortrait(pool,upload,null),/Portrait access denied/);
  assert.equal((await readWrestlerProfile(pool,portrait)).canSetPortrait,undefined);
  await withSqlClient(pool,tx=>tx.query(`INSERT INTO ppw_private_portraits(world_id,promotion_id,slot,person_id,tenure_id,image)
   SELECT world_id,promotion_id,1,$2,tenure_id,$3 FROM ppw_promotion_controls
   WHERE world_id=$1 AND promotion_id=$4`,[worldId,portrait.personId,photo,b.promotionId]));
  assert.equal(await readPrivatePortrait(pool,portrait),undefined);
  assert.equal((await readWrestlerProfile(pool,portrait)).privatePortrait,undefined);
  const markProvenance=(sql:string)=>withSqlClient(pool,tx=>tx.query(sql,[worldId,portrait.personId]));
  await markProvenance("UPDATE ppw_people SET generated_talent=true WHERE world_id=$1 AND person_id=$2");
  assert.equal((await readWrestlerProfile(pool,portrait)).canSetPortrait,true);
  assert.equal((await savePrivatePortrait(pool,upload,photo)).status,"APPLIED");
  assert.equal((await savePrivatePortrait(pool,upload,photo)).status,"REPLAYED");
  assert.deepEqual(await readPrivatePortrait(pool,portrait),photo);
  // Simulate control rotation, then restore the original tenure to continue the same test.
  const original=String((await query("SELECT tenure_id FROM ppw_promotion_controls WHERE world_id=$1 AND promotion_id='promotion-010'"))[0]!.tenure_id);
  await query("UPDATE ppw_promotion_controls SET tenure_id=gen_random_uuid() WHERE world_id=$1 AND promotion_id='promotion-010'");
  assert.equal(await readPrivatePortrait(pool,portrait),undefined);
  assert.equal((await readBusinessWorkspace(pool,b)).commercialOffers.length,0);
  await assert.rejects(callInFavour(pool,{...b,...await mutation(b.playerId),personId:gb.id}),/available/);
  await withSqlClient(pool,tx=>tx.query("UPDATE ppw_promotion_controls SET tenure_id=$2 WHERE world_id=$1 AND promotion_id='promotion-010'",[worldId,original]));
  await markProvenance("UPDATE ppw_people SET generated_talent=false WHERE world_id=$1 AND person_id=$2");
  await withSqlClient(pool,tx=>tx.query(`INSERT INTO ppw_kp_created_talent(world_id,person_id,creator_player_id,created_year)
   VALUES($1,$2,$3,1)`,[worldId,portrait.personId,a.playerId]));
  assert.equal((await readWrestlerProfile(pool,portrait)).canSetPortrait,true);
  assert.equal(await readPrivatePortrait(pool,{...portrait,playerId:a.playerId}),undefined);
  await markProvenance("DELETE FROM ppw_kp_created_talent WHERE world_id=$1 AND person_id=$2");
  const quotes=(await readBusinessWorkspace(pool,a)).commercialOffers;
  assert.equal(quotes.length,15);
  const bid=quotes.find(q=>q.kind==="BROADCAST")!;
  const sponsor=quotes.find(q=>q.kind==="SPONSOR")!;
  assert.equal((await signCommercialDeal(pool,{...a,...await mutation(a.playerId),offerCode:sponsor.code})).status,"APPLIED");
  assert.equal((await signCommercialDeal(pool,{...b,...await mutation(b.playerId),offerCode:sponsor.code})).status,"APPLIED");
  const offer=async(o:typeof a)=>signCommercialDeal(pool,{...o,...await mutation(o.playerId),offerCode:bid.code});
  assert.equal((await offer(a)).status,"APPLIED");
  assert.deepEqual((await readBusinessWorkspace(pool,b)).commercialBids?.map(x=>x.kind),["SPONSOR"]);
  assert.equal((await offer(b)).status,"APPLIED");
  const aStaff=await readStaffWorkspace(pool,a),bStaff=await readStaffWorkspace(pool,b);
  assert.equal(aStaff.canHire,true);
  assert.equal(aStaff.canEdit,false);
  const candidate=aStaff.market.find(m=>!aStaff.employees.some(e=>e.role===m.role)&&
   !bStaff.employees.some(e=>e.role===m.role))!;
  assert.ok(candidate,"A common vacant department is available in the founding rosters");
  const staffBid=async(o:typeof a)=>hireWorldStaff(pool,{...o,...await mutation(o.playerId),
   staffId:candidate.staffId,weeklySalary:candidate.weeklySalary,termWeeks:52});
  const staffA=await staffBid(a);
  assert.equal(staffA.status,"APPLIED");
  assert.ok(staffA.status==="APPLIED"&&staffA.result.pending);
  assert.deepEqual((await readStaffWorkspace(pool,b)).staffOffers,[]);
  const staffB=await staffBid(b);
  assert.ok(staffB.status==="APPLIED"&&staffB.result.pending);
  const costs=()=>query(`SELECT p.promotion_id,p.cash::int AS cash,
   p.weekly_fixed_overhead::int+(SELECT sum(c.weekly_guarantee)::int FROM ppw_contracts c WHERE c.world_id=p.world_id
   AND c.promotion_id=p.promotion_id AND c.contract_id NOT LIKE 'favour:%' AND status='SIGNED')+coalesce((
   SELECT sum(e.weekly_salary)::int FROM ppw_staff_employments e WHERE (e.world_id,e.promotion_id)=(p.world_id,p.promotion_id)
   AND e.status='ACTIVE' AND 0 BETWEEN e.start_week_index AND e.expires_week_index),0) AS debit,
   p.weekly_media_income::int AS income FROM ppw_promotions p JOIN ppw_founding_promotions USING(world_id,promotion_id)
   WHERE world_id=$1 ORDER BY p.promotion_id`);
  const [freeAgent]=await query(`SELECT p.person_id FROM ppw_people p WHERE p.world_id=$1
   AND p.status='ACTIVE' AND p.booking_division='MEN' AND p.recognition>=55
   AND NOT EXISTS(SELECT FROM ppw_contracts c WHERE (c.world_id,c.person_id)=(p.world_id,p.person_id))
   ORDER BY p.person_id LIMIT 1`);
  assert.ok(freeAgent);
  const terms:OfferTerms={family:"EXCLUSIVE",roleExpectation:"MAIN_EVENT",creativeControl:"CONSULTATION",
   startWeekIndex:0,termWeeks:26,dateEntitlement:26,weeklyGuarantee:28_000,appearanceFee:0,signingBonus:1_000};
  const offerTalent=async(o:typeof a,weeklyGuarantee=terms.weeklyGuarantee)=>submitManualContractOffer(pool,
   {...o,...await mutation(o.playerId),personId:String(freeAgent.person_id),terms:{...terms,weeklyGuarantee}});
  await assert.rejects(submitManualContractOffer(pool,{...b,...await mutation(b.playerId),personId:"person-0386",
   terms:{...terms,family:"LIMITED_NON_EXCLUSIVE",dateEntitlement:53}}),/purchased appearances/i);
  assert.equal((await offerTalent(a)).status,"APPLIED");
  assert.deepEqual(await readPendingContractOffers(pool,worldId,b.playerId,b.promotionId),[]);
  const pending=await offerTalent(b,29_000);
  assert.equal(pending.status,"APPLIED");
  if(pending.status!=="APPLIED")throw Error("Expected a pending offer");
  assert.equal((await withdrawManualContractOffer(pool,{...b,...await mutation(b.playerId),offerId:pending.result.offerId})).status,"APPLIED");
  assert.equal((await offerTalent(b,29_000)).status,"APPLIED");
  assert.equal((await readIndustryWorldNews(pool,{...a,desk:"OFFICIAL"})).openingEdition,undefined);
  const before=await costs();
  const rev=await revision();
  assert.equal((await advancePreparation(pool,worldId,1,rev-1)).status,"STALE");
  await assert.rejects(advancePreparation(pool,worldId,1,rev,true),/deadline not reached/);
  assert.equal(await revision(),rev);
  assert.equal((await advancePreparation(pool,worldId,1,rev)).status,"APPLIED");
  assert.equal((await advancePreparation(pool,worldId,1,rev)).status,"REPLAYED");
  await assert.rejects(advancePreparation(pool,worldId,2,await revision()),/founding managers/);
  const now=await costs();
  const winners=await query(`SELECT promotion_id,start_week_index,expires_week_index FROM ppw_contracts
   WHERE world_id=$1 AND contract_id IN(SELECT 'offer:'||offer_id FROM ppw_contract_offers WHERE world_id=$1 AND NOT ai_bid)`);
  assert.deepEqual(winners.map(x=>[x.start_week_index,x.expires_week_index]),[[0,25]]);
  const recruitment=await query("SELECT winner_id,rival_id FROM ppw_multiplayer_recruitment_wins WHERE world_id=$1");
  assert.deepEqual(recruitment,[{winner_id:winners[0]!.promotion_id,
   rival_id:winners[0]!.promotion_id===a.promotionId?b.promotionId:a.promotionId}]);
  now.forEach((r,i)=>assert.equal(r.cash,Number(before[i]!.cash)-Number(before[i]!.debit)-
   (winners[0]?.promotion_id===r.promotion_id?terms.signingBonus:0)));
  const statuses=await query("SELECT status FROM ppw_contract_offers WHERE world_id=$1 AND NOT ai_bid ORDER BY status");
  assert.deepEqual(statuses.map(x=>x.status),["ACCEPTED","REJECTED","WITHDRAWN"]);
  assert.equal(now.reduce((n,r)=>n+Number(r.income),0),bid.weeklyIncome);
  for(const o of owners){
   const result=await readPlayerWorldOverview(pool,worldId,o.playerId);
   assert.equal(result!.world.preparationWeek,undefined);
   assert.equal(result!.world.week,1);
   const opening=result!.promotion!.openingNight!;
   assert.ok(opening);
   assert.equal(opening.payroll,before.find(x=>x.promotion_id===o.promotionId)!.debit);
   const talent=opening.bids.filter(x=>x.category==="TALENT");
   assert.equal(talent.length,o===b?2:1);
   assert.equal(talent.find(x=>x.status!=="WITHDRAWN")!.status,winners[0]!.promotion_id===o.promotionId?"ACCEPTED":"REJECTED");
   const news=await readIndustryWorldNews(pool,{...o,desk:"OFFICIAL"});
   assert.equal(news.latestEdition,null);
   assert.equal(news.awards.length,0);
   assert.equal(news.openingEdition!.filter(article=>article.key.startsWith("signing:")&&article.promotionId===winners[0]?.promotion_id).length,1);
   assert.ok(!JSON.stringify(news.openingEdition).includes(String(terms.weeklyGuarantee)));
   assert.equal((await claimKayfabeWeek(pool,o)).awarded,0);
  }
  assert.equal((await query("SELECT offer_id FROM ppw_sealed_staff_offers WHERE world_id=$1 AND status='SIGNED'")).length,1);
  assert.equal((await query("SELECT offer_id FROM ppw_sealed_staff_offers WHERE world_id=$1 AND status='UNAVAILABLE'")).length,1);
  const [staff]=await query("SELECT start_week_index,expires_week_index FROM ppw_staff_employments WHERE world_id=$1 AND employment_id IN(SELECT offer_id FROM ppw_sealed_staff_offers WHERE world_id=$1)");
  assert.deepEqual(staff,{start_week_index:0,expires_week_index:51});
  const [sponsorDeal]=await query("SELECT start_week_index,end_week_index FROM ppw_commercial_deals WHERE world_id=$1 AND kind='SPONSOR' AND source<>'AI'");
  assert.deepEqual(sponsorDeal,{start_week_index:0,end_week_index:sponsor.termWeeks-1});
  const [deal]=await query("SELECT start_week_index,end_week_index FROM ppw_commercial_deals WHERE world_id=$1 AND kind='BROADCAST' AND source<>'AI'");
  assert.deepEqual(deal,{start_week_index:0,end_week_index:bid.termWeeks-1});
  assert.equal((await query("SELECT event_id FROM ppw_ledger_events WHERE world_id=$1 AND event_type='FOUNDING_PREPARATION_PAID'")).length,2);
  assert.equal((await query("SELECT show_id FROM ppw_completed_shows WHERE world_id=$1")).length,0);
  assert.equal((await readBusinessWorkspace(pool,b)).commercialOffers.length,0);
  await assert.rejects(callInFavour(pool,{...b,...await mutation(b.playerId),personId:gb.id}),/available/);
  await assert.rejects(requestAdditionalDates(pool,{...a,...await mutation(a.playerId),
   contractId:"favour:"+a.promotionId+":"+ga.id,additionalDates:1}),/new contract/);
  const favourId="favour:"+a.promotionId+":"+ga.id;
  await assert.rejects(setContractExpiryInstruction(pool,{...a,...await mutation(a.playerId),contractId:favourId,
   letExpire:true}),/Current contract unavailable/);
  assert.equal((await readContractDesk(pool,worldId,a.playerId,a.promotionId)).roster.find(c=>c.contractId===favourId)?.renewalEligible,false);
  assert.deepEqual(await query("SELECT qualified_weeks FROM ppw_board_seasons WHERE world_id=$1 ORDER BY promotion_id"),
   [{qualified_weeks:0},{qualified_weeks:0}]);
  await assert.rejects(proposeSameTermsRenewal(pool,{...a,...await mutation(a.playerId),
   contractId:"favour:"+a.promotionId+":"+ga.id}),/ends after Week 10/);
  await assert.rejects(submitManualContractOffer(pool,{...a,...await mutation(a.playerId),personId:gb.id,
   terms:{...gb.terms,family:"EXCLUSIVE",roleExpectation:"MAIN_EVENT",appearanceFee:0,
    weeklyGuarantee:30_000,dateEntitlement:gb.terms.termWeeks}}),/overlap|exclusive/i);
  assert.equal((await query("SELECT count(*)::int AS signed FROM ppw_founding_promotions WHERE world_id=$1 AND guest_id IS NOT NULL"))[0]!.signed,1);
  await setWorldCapacity(pool,await mutation(a.playerId),5);
  const inventory=()=>query("SELECT contract_id,status,remaining_dates FROM ppw_contracts WHERE world_id=$1 AND promotion_id>='promotion-011' ORDER BY contract_id");
  const originals=await inventory();
  const late:string[]=[];
  for(const i of [1,2,3,4]){
   const issued=await issueWorldInvitation(pool,await mutation(a.playerId),{label:"Private "+i});
   assert.equal(issued.status,"APPLIED");
   const key=randomBytes(32).toString("hex");
   const [first,second]=await Promise.all([key,key].map(k=>redeemWorldInvitation(pool,worldId,issued.activation!,k)));
   assert.equal([first,second].filter(Boolean).length,1);
   const player=(first??second)!.player_id;
   await joinWorld(pool,await mutation(player));
   late.push(player);
  }
  for(const [i,playerId] of late.slice(0,2).entries()){
   await submitPromotionClaim(pool,{...await mutation(playerId),promotionId:"promotion-01"+(i+1)});
  }
  const final=await Promise.all(late.slice(2).map(async playerId=>({...await mutation(playerId),promotionId:"promotion-013"})));
  const outcomes=await Promise.all(final.map(input=>submitPromotionClaim(pool,input)));
  assert.equal(outcomes.filter(o=>o.status==="APPLIED"&&o.result.claimed).length,1);
  assert.equal((await query("SELECT player_id FROM ppw_promotion_controls WHERE world_id=$1 AND active")).length,5);
  for(const playerId of late)assert.ok(!(await readPlayerWorldOverview(pool,worldId,playerId))?.promotion?.founding);
  assert.deepEqual(await inventory(),originals);
  // Both booking orders use the same confirmed-card availability predicate.
  // A separate signed browser test runs the production editor and World Lock.
  const fixture=(sql:string,params:unknown[]=[])=>withSqlClient(pool,tx=>tx.query(sql,[worldId,...params]));
  const homeId="contract-000159",guestId="favour:"+a.promotionId+":"+ga.id;
  const venue=String((await query("SELECT venue_id FROM ppw_venues WHERE world_id=$1 ORDER BY venue_id LIMIT 1"))[0]!.venue_id);
  const draft=async(id:string,promotion:string,week:number,day:number,contractId:string)=>{
   await fixture(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,show_day,venue_id)
    VALUES($1,$2,$3,1,$4,'DRAFT',$5,$6)`,[id,promotion,week,day,venue]);
   await fixture(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
    VALUES($1,$2,'cast',0,'SEGMENT',jsonb_build_object('participants',
     jsonb_build_array(jsonb_build_object('personId',$3::text,'contractId',$4::text))))`,[id,ga.id,contractId]);
  };
  const confirm=(id:string,ready:boolean)=>fixture(
   "UPDATE ppw_booking_drafts SET lock_ready_fingerprint=$3,lock_ready_by_player_id=$4 WHERE world_id=$1 AND draft_id=$2",
   [id,ready?"a".repeat(64):null,ready?a.playerId:null]);
  const conflict=async(id:string,week:number)=>Boolean((await fixture(
   `SELECT ${foundingGuestConflictSql("$1","$2","$3","$4")} AS blocked`,[ga.id,week-1,id]))[0]!.blocked);
  await draft("home-week-ten","promotion-002",10,4,homeId);
  await draft("guest-week-ten",a.promotionId,10,4,guestId);
  await confirm("home-week-ten",true);
  assert.equal(await conflict("guest-week-ten",10),true);
  await fixture("UPDATE ppw_booking_drafts SET show_day=5 WHERE world_id=$1 AND draft_id='guest-week-ten'");
  assert.equal(await conflict("guest-week-ten",10),true);
  await fixture("UPDATE ppw_booking_drafts SET show_day=6 WHERE world_id=$1 AND draft_id='guest-week-ten'");
  assert.equal(await conflict("guest-week-ten",10),false);
  await confirm("home-week-ten",false);
  await confirm("guest-week-ten",true);
  await fixture("UPDATE ppw_booking_drafts SET show_day=7 WHERE world_id=$1 AND draft_id='guest-week-ten'");
  await fixture("UPDATE ppw_booking_drafts SET show_day=6 WHERE world_id=$1 AND draft_id='home-week-ten'");
  assert.equal(await conflict("home-week-ten",10),true);
  await draft("home-week-eleven","promotion-002",11,1,homeId);
  assert.equal(await conflict("home-week-eleven",11),true);
  await draft("guest-week-four",a.promotionId,4,7,guestId);
  await draft("guest-week-seven",a.promotionId,7,7,guestId);
  await confirm("guest-week-four",true);
  await confirm("guest-week-seven",true);
  const sold=async(id:string)=>Boolean((await fixture(`SELECT ${foundingDateUnavailableSql("f","$3")} AS blocked
   FROM ppw_contracts f WHERE f.world_id=$1 AND f.contract_id=$2`,[guestId,id]))[0]!.blocked);
  assert.equal(await sold("fourth"),true);
  await confirm("guest-week-seven",false);
  assert.equal(await sold("fourth"),false);
  assert.equal((await fixture("SELECT remaining_dates FROM ppw_contracts WHERE world_id=$1 AND contract_id=$2",[guestId]))[0]!.remaining_dates,3);
  // MPR11.1 save fixture uses exactly the persisted six-week terms and
  // no scoped marker. It must still pay its guarantee and end in Week 6.
  const legacyPerson="person-0303",legacyId="favour:"+b.promotionId+":"+legacyPerson;
  await fixture(`INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,family,status,
   remaining_dates,start_week_index,expires_week_index,date_entitlement,weekly_guarantee,
   appearance_fee,signing_bonus,role_expectation,creative_control)
   VALUES($1,$2,$3,$4,'LIMITED_NON_EXCLUSIVE','SIGNED',2,0,5,3,200,1000,1000,'SPECIAL_ATTRACTION','NONE')`,
   [legacyId,legacyPerson,b.promotionId]);
  const legacy=()=>fixture(`SELECT status,remaining_dates,expires_week_index,weekly_guarantee::int,
   appearance_fee::int,founding_home_contract_id FROM ppw_contracts WHERE world_id=$1 AND contract_id=$2`,[legacyId]);
  await withWorldTransaction(pool,tx=>expireAndRetainAiContracts(tx,worldId,1,5));
  assert.deepEqual(await legacy(),[{status:"SIGNED",remaining_dates:2,expires_week_index:5,
   weekly_guarantee:200,appearance_fee:1000,founding_home_contract_id:null}]);
  await withWorldTransaction(pool,tx=>expireAndRetainAiContracts(tx,worldId,1,6));
  assert.equal((await legacy())[0]!.status,"EXPIRED");
  await withWorldTransaction(pool,tx=>expireAndRetainAiContracts(tx,worldId,1,9));
  assert.equal((await fixture("SELECT status FROM ppw_contracts WHERE world_id=$1 AND contract_id=$2",[guestId]))[0]!.status,"SIGNED");
  await withWorldTransaction(pool,tx=>expireAndRetainAiContracts(tx,worldId,1,10));
  assert.deepEqual(await fixture("SELECT status,remaining_dates FROM ppw_contracts WHERE world_id=$1 AND contract_id=$2",[guestId]),
   [{status:"EXPIRED",remaining_dates:3}]);
  assert.deepEqual(await homeContracts(),initialHome);

 }finally{await db.close();}
});

test("released preparation 2 pays its remaining payroll once and publishes a no-bid opening",{skip:!file},async()=>{
 const worldId="legacy-prep-"+randomUUID();
 const db=postgresPool(disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href);
 const query=(sql:string)=>withSqlClient(db.pool,tx=>tx.query(sql,[worldId]));
 const revision=async()=>Number((await query("SELECT revision FROM ppw_worlds WHERE world_id=$1"))[0]!.revision);
 try{
  await query(`WITH world AS (
   INSERT INTO ppw_worlds(world_id,name,seed,ruleset_version,preparation_week)
   VALUES($1,'Legacy rehearsal',1,'legacy',1) RETURNING world_id
  ), promotions AS (
   INSERT INTO ppw_promotions(world_id,promotion_id,name,tier,cash,weekly_fixed_overhead)
   SELECT world_id,pid,pid,'LOCAL',10000,400 FROM world
   CROSS JOIN unnest(ARRAY['promotion-009','promotion-010']) pid RETURNING world_id,promotion_id
  )
  INSERT INTO ppw_founding_promotions(world_id,promotion_id,grants,guests,recruitment_bonus)
  SELECT world_id,promotion_id,(SELECT jsonb_agg(NULL::text) FROM generate_series(1,16)),
   (SELECT jsonb_agg(NULL::text) FROM generate_series(1,4)),0 FROM promotions`);
  for(const [playerId,promotionId] of [["legacy-a","promotion-009"],["legacy-b","promotion-010"]] as const){
   await joinWorld(db.pool,{worldId,playerId,expectedRevision:await revision(),requestId:randomUUID()});
   await submitPromotionClaim(db.pool,{worldId,playerId,promotionId,expectedRevision:await revision(),requestId:randomUUID()});
  }
  // Emulate the released save immediately after its first successful lock.
  await query(`WITH costs AS (
   UPDATE ppw_promotions p SET cash=cash-100 FROM ppw_founding_promotions f
    WHERE f.world_id=$1 AND (p.world_id,p.promotion_id)=(f.world_id,f.promotion_id)
    RETURNING p.promotion_id
  ), payments AS (
   INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
   SELECT $1,1,1,'FOUNDING_PREPARATION_PAID',jsonb_build_object('preparationWeek',1,'promotionId',promotion_id,'amount',100) FROM costs
  ), replay AS (
   INSERT INTO ppw_command_receipts(world_id,request_id,player_id,command_type,result,committed_revision)
   SELECT world_id,'founding-preparation:1','system','ADVANCE_PREPARATION','{"completedPreparation":1}',revision
   FROM ppw_worlds WHERE world_id=$1
  )
  UPDATE ppw_worlds SET preparation_week=2 WHERE world_id=$1`);
  const rev=await revision();
  const cash=async()=>Number((await query("SELECT cash FROM ppw_promotions WHERE world_id=$1 AND promotion_id='promotion-009'"))[0]!.cash);
  const original=await cash();
  assert.equal((await advancePreparation(db.pool,worldId,1,rev)).status,"REPLAYED");
  assert.equal(await cash(),original);
  assert.equal((await advancePreparation(db.pool,worldId,2,rev)).status,"APPLIED");
  assert.equal((await advancePreparation(db.pool,worldId,2,rev)).status,"REPLAYED");
  const report=(await readPlayerWorldOverview(db.pool,worldId,"legacy-a"))!.promotion!.openingNight!;
  assert.deepEqual(report.bids,[]);
  assert.equal(report.bidCount,0);
  assert.equal(report.broadcastDay,null);
  assert.ok(report.headlines.some(story=>story.promotionId==="promotion-010"));
  assert.equal(await cash(),original-report.payroll+100);
  assert.equal((await query("SELECT event_id FROM ppw_ledger_events WHERE world_id=$1 AND event_type='FOUNDING_PREPARATION_PAID'")).length,4);
 }finally{await db.close();}
});
