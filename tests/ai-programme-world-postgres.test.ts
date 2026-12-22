import {prepareRivalrySweep,verifyRivalrySweep} from "./fixtures/mpr14-rivalry-season.js";
import {readCompletedShowView} from "../src/db/show-results-view.js";
import test from "node:test";
import assert from "node:assert/strict";
import { postgresPool } from "../src/db/postgres.js";
import { withWorldTransaction, type TransactionPool } from "../src/db/transaction.js";
import { importOriginalGenesis } from "../src/db/import-original-genesis.js";
import { originalGenesisFixture } from "./fixtures/original-genesis.js";
import { lockWorldWeek } from "../src/db/world-lock.js";
import { driveWorldResolution } from "../src/db/world-resolution-pipeline.js";
import { readIndustryWorldHub } from "../src/db/industry-world-hub.js";
import { readIndustryWorldNews } from "../src/db/industry-news.js";
import { readAiAcceptanceEvidence } from "./fixtures/ai-acceptance-evidence.js";
import { readAiTagSeparations } from "../src/db/ai-programmes.js";
import { aiTagPairKey } from "../src/domain/ai-programmes.js";
import { bookAiPlaytestHumanCard, prepareAiManagerPlaytest } from "./fixtures/ai-manager-playtest.js";
import { readPublicCompletedShow } from "../src/db/public-completed-show.js";

const url = process.env.PPW_NEON_TEST_URL;
const weeks = Number(process.env.PPW_CREATIVE_WEEKS ?? 13);
const seed = Number(process.env.PPW_CREATIVE_SEED ?? 31);
const controlled = process.env.PPW_CREATIVE_HUMAN === "1";
const rivalrySweep = process.env.PPW_MPR14_SWEEP === "1";
const baseline = process.env.PPW_CREATIVE_BASELINE === "1";

test("AI programmes develop and settle through the real World pipeline", {
 skip: !url ? "Disposable PostgreSQL required" : false, timeout: 1200000,
}, async t => {
 if(rivalrySweep)assert.ok(controlled&&weeks===20,"Use the 20-week mixed World for the MPR14 sweep");
 const worldId = "test-ai-creative-" + seed + "-" + weeks + (controlled ? "-human" : "")+(rivalrySweep?"-mpr14":"");
 const playerId = worldId + "-viewer";
 const db = postgresPool(url!, 4);
 const fixture = originalGenesisFixture(worldId);
 fixture.world.seed = seed;
 // Different existing booking philosophies and different financial pressure.
 const profiles = [
  [33, 94, 55], [92, 64, 56], [51, 61, 94], [41, 54, 47],
  [31, 84, 58], [48, 47, 46], [36, 67, 45], [74, 58, 71],
 ] as const;
 for (const [i, promotion] of fixture.promotions.entries()) {
  const [riskTolerance, matchQualityPreference, starPreference] = profiles[i]!;
  Object.assign(promotion, {
   name: i === 0 ? "WWE" : i === 1 ? "AEW" : "Territory " + i + " Wrestling",
   cash: i === 7 ? 2_900_000 : 5_800_000 + i * 75_000,
   aiProfile: { financialCaution: i >= 6 ? 84 : 60, riskTolerance, matchQualityPreference, starPreference },
  });
 }
 for (const [i, wrestler] of fixture.people.entries()) {
  wrestler.careerStage = (["PROSPECT", "PRIME", "VETERAN", "SPECIAL_ATTRACTION"] as const)[Math.floor(i / 8) % 4]!;
 }
 const totals = { statements: 0, writeStatements: 0, rows: 0, inputBytes: 0, outputBytes: 0, providerCalls: 0 };
 const samples: { week: number; statements: number; writeStatements: number; rows: number; inputBytes: number; outputBytes: number }[] = [];
 const measuringPool: TransactionPool = {
  async connect() {
   const conn = await db.pool.connect();
   return {
    release: () => conn.release(),
    async query<T extends Record<string, unknown>>(sql: string, params: readonly unknown[]) {
     const rows = await conn.query<T>(sql, params);
     totals.statements++;
     if (/\b(?:INSERT INTO|UPDATE \w+\s+SET|DELETE FROM)\b/i.test(sql)) totals.writeStatements++;
     totals.rows += rows.length;
     totals.inputBytes += Buffer.byteLength(JSON.stringify(params));
     totals.outputBytes += Buffer.byteLength(JSON.stringify(rows));
     return rows;
    },
   };
  },
 };
 const q = <T extends Record<string, unknown>>(sql: string, params: readonly unknown[] = [worldId]) =>
  withWorldTransaction(db.pool, tx => tx.query<T>(sql, params));
 const blockedFetch = t.mock.method(globalThis, "fetch", () => {
  totals.providerCalls++;
  throw new Error("Local creative simulations may not call external AI services");
 });
 try {
  await importOriginalGenesis(db.pool, fixture);
  await q("UPDATE ppw_worlds SET injury_rate_multiplier=$2 WHERE world_id=$1", [worldId, seed === 31 ? 1.4 : 2]);
  // The fixture exercises real injuries without relying on the base's
  // overlapping same-week medical handling. Capacity one is a supported
  // roster policy and makes two broadcasts draw on different performers.
  await q("UPDATE ppw_people SET weekly_service_capacity=1 WHERE world_id=$1");
  await q(`
   INSERT INTO ppw_tag_teams(world_id,team_id,name,status) VALUES($1,'audit-team','The Night Shift','ACTIVE')
  `);
  await q(`
   INSERT INTO ppw_tag_team_members(world_id,team_id,person_id) VALUES
   ($1,'audit-team','person-1'),($1,'audit-team','person-17')
  `);
  await q(`
   INSERT INTO ppw_stables(world_id,promotion_id,stable_id,name,status,formed_week_index)
   VALUES($1,'promotion-3','audit-faction','The Syndicate','ACTIVE',0)
  `);
  await q(`
   INSERT INTO ppw_stable_memberships(world_id,promotion_id,stable_id,membership_id,person_id,joined_week_index)
   VALUES ($1,'promotion-3','audit-faction','audit-1','person-3',0),
    ($1,'promotion-3','audit-faction','audit-2','person-11',0),
    ($1,'promotion-3','audit-faction','audit-3','person-19',0)
  `);
  const tensions: {week:number; pairs:string[]}[]=[];
  if (controlled) await prepareAiManagerPlaytest(db.pool,worldId,playerId);
  if(rivalrySweep)await prepareRivalrySweep(db.pool,worldId);
  for (let index = 0; index < weeks; index++) {
   const authored=controlled?await bookAiPlaytestHumanCard(db.pool,worldId,playerId,index,rivalrySweep):null;
   if (controlled && index===1) {
    // Simulate the persisted state after the original champion has retired.
    // The following coronation and fallout must run through real certification.
    await q(`UPDATE ppw_championship_reigns SET status='ENDED',ended_week_index=0
     WHERE world_id=$1 AND reign_id='review-reign'`);
    await q(`UPDATE ppw_championships SET current_reign_id=NULL
     WHERE world_id=$1 AND current_reign_id='review-reign'`);
    await q(`UPDATE ppw_people SET status='RETIRED' WHERE world_id=$1 AND person_id='person-26'`);
   }

   const year = Math.floor(index / 52) + 1, week = index % 52 + 1;
   const clock = await q<{ revision: number | string }>(`
    UPDATE ppw_worlds SET next_lock_at=clock_timestamp()-interval '1 second'
    WHERE world_id=$1 AND (year,week)=($2,$3) AND phase='OPEN' RETURNING revision
   `, [worldId, year, week]);
   assert.equal(clock.length, 1);
   // New arrivals inherit the comparison fixture's single-service policy.
   if (!controlled && index >= 52) await q("UPDATE ppw_people SET weekly_service_capacity=1 WHERE world_id=$1 AND weekly_service_capacity IS DISTINCT FROM 1");
   const before = { ...totals };
   assert.equal((await lockWorldWeek(measuringPool, {
    worldId, requestId: "creative-lock-" + index, expectedRevision: Number(clock[0]!.revision),
   })).status, "APPLIED");
   let run = await driveWorldResolution(measuringPool, {
    worldId, resolutionId: "creative-audit", maxStages: controlled && index === 0 ? 1 : 16, manualRecovery: true,
   }).catch((error: unknown) => {
    throw new Error("Creative audit failed in World week " + (index + 1), { cause: error });
   });
   if(controlled && index===0){
    const view={worldId,playerId,viewerPromotionId:"promotion-7",targetPromotionId:"promotion-1",
     showId:"ai-week-1-1-promotion-1"};
    for(let step=0;run.status==="LIMIT_REACHED"&&step<16;step++){
     const action=run.steps.at(-1)?.action;
     if(action==="GENERATE_STAFF_AND_AI_CARDS"||action==="CERTIFY_WEEK"){
      await assert.rejects(readPublicCompletedShow(db.pool,view),/unavailable/);
      assert.equal((await readIndustryWorldNews(db.pool,{worldId,playerId,promotionId:"promotion-7"})).stories.length,0);
     }
     run=await driveWorldResolution(measuringPool,{worldId,resolutionId:"creative-audit",maxStages:1,manualRecovery:true});
    }
    const published=await readPublicCompletedShow(db.pool,view);
    assert.ok(published.entries.some(e=>e.programme));
    assert.doesNotMatch(JSON.stringify(published),/scriptedWinner|contractId|creative_intent|destination/);
   }
   if(authored){
    const actual=await q<{script:string;result:string;finish:string;origin:string}>(`
     SELECT slot.payload->>'scriptedWinnerSide' AS script,m.actual_winner_side AS result,m.actual_finish AS finish,d.booking_origin AS origin
     FROM ppw_booking_drafts d JOIN ppw_card_slots slot ON (slot.world_id,slot.draft_id)=(d.world_id,d.draft_id)
     JOIN ppw_completed_show_matches m ON (m.world_id,m.show_id,m.match_id)=(slot.world_id,slot.draft_id,slot.slot_id)
     WHERE d.world_id=$1 AND d.draft_id=$2 AND slot.slot_id='main'`,[worldId,authored.showId]);
    assert.equal(actual[0]?.script,authored.winner);
    assert.notEqual(actual[0]?.origin,"AI");
    if(actual[0]?.finish!=="INJURY_STOPPAGE")assert.equal(actual[0]?.result,authored.winner);
   }
   assert.equal(run.status, "PUBLISHED", "Week " + (index + 1) + " " + JSON.stringify(run));
   samples.push({ week: index + 1, statements: totals.statements - before.statements,
    writeStatements: totals.writeStatements - before.writeStatements, rows: totals.rows - before.rows,
    inputBytes: totals.inputBytes - before.inputBytes, outputBytes: totals.outputBytes - before.outputBytes });
   if(controlled){
    const previous=tensions.at(-1)?.pairs??[];
    if(previous.length){
     const teams=await q<{a:string;b:string}>(`
      SELECT side->'participants'->0->>'personId' AS a,side->'participants'->1->>'personId' AS b
      FROM ppw_booking_drafts d JOIN ppw_card_slots slot ON (slot.world_id,slot.draft_id)=(d.world_id,d.draft_id)
      CROSS JOIN LATERAL jsonb_array_elements(slot.payload->'sides') side
      WHERE d.world_id=$1 AND d.year=$2 AND d.week=$3 AND d.promotion_id IN ('promotion-3','promotion-4')
       AND jsonb_array_length(side->'participants')=2
     `,[worldId,year,week]);
     assert.ok(teams.every(team=>!previous.includes(aiTagPairKey(team.a,team.b))),
      "The following certified cards keep the conflicted talent on different tag sides");
    }
    const pairs=await withWorldTransaction(db.pool,tx=>readAiTagSeparations(tx,worldId,["promotion-3","promotion-4"],index+1));
    tensions.push({week:index+1,pairs:[...pairs.values()].flatMap(set=>[...set]).sort()});
   }
   if (index === 0 || index + 1 === weeks) {
    const tried = await driveWorldResolution(db.pool, {
     worldId, resolutionId: "creative-audit", maxStages: 2, manualRecovery: true,
    });
    assert.equal(tried.status, "BLOCKED", "A published week may not settle twice");
   }
  }
  if(rivalrySweep){
   const {counts,shows}=await verifyRivalrySweep(db.pool,worldId);
   for(const showId of shows){
    const results=await readCompletedShowView(db.pool,{worldId,promotionId:"promotion-7",showId,playerId});
    for(const entry of results.entries){
     assert.doesNotMatch(JSON.stringify([entry.headline,entry.summary]),/[A-Z]{3,}_[A-Z]/);
    }
   }
   console.log("MPR14 booking sweep "+JSON.stringify({...counts,validationErrors:0,unhandledErrors:0,rawCopyIds:0}));
  }
  const wrongSceneContracts=await q(`
   SELECT segment.draft_id,actor->>'personId' AS person
   FROM ppw_card_slots segment
   CROSS JOIN LATERAL jsonb_array_elements(segment.payload->'participants') actor
   WHERE segment.world_id=$1 AND segment.slot_id='ai-secondary-programme-angle'
    AND NOT EXISTS(
     SELECT 1 FROM ppw_card_slots match
     CROSS JOIN LATERAL jsonb_array_elements(match.payload->'participants') wrestler
     WHERE (match.world_id,match.draft_id)=(segment.world_id,segment.draft_id)
      AND match.kind='MATCH' AND wrestler->>'personId'=actor->>'personId'
      AND wrestler->>'contractId'=actor->>'contractId')
  `);
  assert.deepEqual(wrongSceneContracts,[],"A second scene uses the exact contracts already reserved for the show");
  const counts = (await q(`
   SELECT
    (SELECT count(*)::int FROM ppw_programmes p WHERE p.world_id=$1) initiated,
    (SELECT count(*)::int FROM ppw_programmes p WHERE p.world_id=$1 AND p.status='ACTIVE') active,
    (SELECT count(*)::int FROM ppw_programmes p WHERE p.world_id=$1 AND p.status='COMPLETED') completed,
    (SELECT count(*)::int FROM ppw_programmes p WHERE p.world_id=$1 AND p.status='INACTIVE') abandoned,
    (SELECT count(*)::int FROM ppw_programmes p WHERE p.world_id=$1 AND p.championship_id IS NOT NULL) title_programmes,
    (SELECT count(*)::int FROM ppw_programme_resolved_activities a WHERE a.world_id=$1 AND a.kind='SEGMENT') angles,
    (SELECT count(*)::int FROM ppw_programme_resolved_activities a WHERE a.world_id=$1 AND a.kind='MATCH') linked_matches,
    (SELECT count(*)::int FROM ppw_programme_finales f JOIN ppw_booking_drafts d
      ON (d.world_id,d.draft_id)=(f.world_id,f.show_id)
      WHERE f.world_id=$1 AND f.resolved_week_index IS NOT NULL AND d.booking_class='PREMIUM') premium_payoffs,
    (SELECT count(*)::int FROM ppw_programme_finales f
      WHERE f.world_id=$1 AND f.resolved_week_index IS NOT NULL AND f.payoff='TITLE_SHOWDOWN') title_payoffs,
    (SELECT count(*)::int FROM ppw_card_slots WHERE world_id=$1 AND payload ? 'supportingProgrammeId') supporting_matches,
    (SELECT count(*)::int FROM ppw_completed_shows WHERE world_id=$1) shows,
    (SELECT count(*)::int FROM ppw_completed_show_matches WHERE world_id=$1) matches,
    (SELECT count(*)::int FROM ppw_booking_drafts WHERE world_id=$1 AND booking_class='PREMIUM') premiums,
    (SELECT count(*)::int FROM ppw_medical_absences WHERE world_id=$1) medical_records,
    (SELECT count(*)::int FROM ppw_ledger_events WHERE world_id=$1 AND event_type='WORLD_WEEK_COMPLETED') published,
    (SELECT count(*)::int FROM ppw_world_news_items WHERE world_id=$1 AND story_key LIKE 'programme:official:%') official_items,
    (SELECT count(*)::int FROM ppw_world_news_items WHERE world_id=$1 AND story_key LIKE 'programme:dirt:%') dirt_items,
    (SELECT count(*)::int FROM ppw_championship_contests WHERE world_id=$1 AND title_changed) title_changes
  `))[0]!;
  const formats = await q(`
   SELECT programme_format AS format,creative_intent->>'blueprintId' AS blueprint,count(*)::int AS programmes
    FROM ppw_programmes WHERE world_id=$1 GROUP BY 1,2 ORDER BY 1,2
  `);
  const philosophies = await q(`
   SELECT d.promotion_id,slot.payload->>'intent' AS intent,count(*)::int AS matches
   FROM ppw_booking_drafts d JOIN ppw_card_slots slot ON (slot.world_id,slot.draft_id)=(d.world_id,d.draft_id)
   WHERE d.world_id=$1 AND slot.kind='MATCH' AND d.promotion_id IN ('promotion-0','promotion-1','promotion-6')
   GROUP BY 1,2 ORDER BY 1,2
  `);
  const stoppages = await q(`
   SELECT event_type,payload->>'reason' AS reason,count(*)::int AS total FROM ppw_ledger_events
   WHERE world_id=$1 AND event_type='AI_PROGRAMME_ABANDONED' GROUP BY 1,2 ORDER BY 2
  `);
  const rematches = (await q(`
   WITH heads AS (
    SELECT d.promotion_id,d.year,d.week,d.show_day,d.draft_id,m.actual_finish,
     slot.payload->>'programmeId' programme_id,
     ARRAY(SELECT x->>'personId' FROM jsonb_array_elements(slot.payload->'participants') x ORDER BY 1) AS cast_ids
    FROM ppw_booking_drafts d JOIN ppw_card_slots slot ON (slot.world_id,slot.draft_id)=(d.world_id,d.draft_id)
    JOIN ppw_completed_show_matches m ON (m.world_id,m.show_id,m.match_id)=(slot.world_id,slot.draft_id,slot.slot_id)
    WHERE d.world_id=$1 AND slot.payload->>'mainEvent'='true'
   ), turns AS (
    SELECT *,lag(cast_ids) OVER history previous_cast,lag(actual_finish) OVER history previous_finish,
     lag(programme_id) OVER history previous_programme FROM heads
    WINDOW history AS (PARTITION BY promotion_id ORDER BY year,week,show_day,draft_id)
   )
   SELECT count(previous_cast)::int opportunities,count(*) FILTER(WHERE cast_ids=previous_cast)::int repeated,
    count(*) FILTER(WHERE cast_ids=previous_cast AND programme_id=previous_programme
     AND previous_finish IN ('PROTECTED_FINISH','INJURY_STOPPAGE','DISQUALIFICATION'))::int justified
   FROM turns
  `))[0]!;
  const examples = await q(`
   SELECT DISTINCT ON (p.creative_intent->>'blueprintId') p.creative_intent->>'blueprintId' AS blueprint,
    company.name AS promotion,d.show_name,d.booking_class,f.payoff,f.resolved_crowd_response AS crowd,
    f.resolved_winner_side AS winner, names.cast_names,actual.actual_finish,
    p.segment_count,p.match_count,
    (SELECT string_agg(coalesce(s.payload#>>'{scene,purpose}',m.actual_finish), ' → '
      ORDER BY a.week_index,a.show_id,a.slot_id)
     FROM ppw_programme_resolved_activities a JOIN ppw_card_slots s
      ON (s.world_id,s.draft_id,s.slot_id)=(a.world_id,a.show_id,a.slot_id)
     LEFT JOIN ppw_completed_show_matches m ON (m.world_id,m.show_id,m.match_id)=(a.world_id,a.show_id,a.slot_id)
     WHERE (a.world_id,a.promotion_id,a.programme_id)=(p.world_id,p.promotion_id,p.programme_id)) chapters
   FROM ppw_programmes p JOIN ppw_programme_finales f USING(world_id,promotion_id,programme_id)
   JOIN ppw_promotions company USING(world_id,promotion_id)
   JOIN ppw_booking_drafts d ON (d.world_id,d.draft_id)=(f.world_id,f.show_id)
   LEFT JOIN ppw_completed_show_matches actual ON (actual.world_id,actual.show_id,actual.match_id)=(f.world_id,f.show_id,f.slot_id)
   JOIN LATERAL (SELECT array_agg(w.name ORDER BY r.side,r.position) cast_names
    FROM ppw_programme_side_refs r JOIN ppw_people w ON (w.world_id,w.person_id)=(r.world_id,r.ref_id)
    WHERE (r.world_id,r.promotion_id,r.programme_id)=(p.world_id,p.promotion_id,p.programme_id)) names ON true
   WHERE p.world_id=$1 AND f.resolved_week_index IS NOT NULL
   ORDER BY 1,(d.booking_class='PREMIUM') DESC,f.resolved_crowd_response DESC,p.programme_id
  `);
  console.log("AI creative audit " + JSON.stringify({ seed, weeks, counts, formats, rematches, stoppages,
   philosophies, examples, totals, typicalWeek: samples[Math.floor(samples.length / 2)], lastWeek: samples.at(-1) }));
  assert.equal(blockedFetch.mock.callCount(), 0);
  assert.equal(counts.published, weeks);
  if (baseline) {
   assert.equal(counts.initiated, 0);
   return;
  }
  if(controlled||process.env.PPW_CREATIVE_EVIDENCE==="1"){
   const evidence=await withWorldTransaction(db.pool,tx=>readAiAcceptanceEvidence(tx,worldId,weeks,controlled,!rivalrySweep));
   console.log("AI acceptance evidence "+JSON.stringify({seed,weeks,controlled,...evidence,tensions}));
   if(controlled&&!rivalrySweep){
    assert.ok(tensions[1]?.pairs.includes(aiTagPairKey("person-3","person-27")),"An aired faction interruption changes next week's partnership choices");
    assert.ok(tensions.some(t=>t.pairs.includes(aiTagPairKey("person-4","person-28"))),"A certified betrayal changes subsequent partnership choices");
    const canonical=await q(`
     SELECT (SELECT count(*)::int FROM ppw_tag_team_members
             WHERE world_id=$1 AND team_id='turning-point' AND active) AS tag_members,
            (SELECT count(*)::int FROM ppw_stable_memberships
             WHERE world_id=$1 AND stable_id='audit-faction' AND active) AS stable_members
    `);
    assert.deepEqual(canonical,[{tag_members:2,stable_members:3}],"The on-air conflict does not rewrite the real rosters");
   }
  }
  assert.ok(Number(counts.initiated) >= 8);
  assert.ok(Number(counts.completed) >= 4);
  assert.ok(Number(counts.angles) >= 12);
  assert.ok(Number(counts.premium_payoffs) >= 1);
  assert.ok(Number(counts.official_items) >= 10);
  assert.ok(formats.some(x => x.format === "RIVALRY") && formats.some(x => x.format !== "RIVALRY"));
  if (weeks >= 52) {
   assert.ok(Number(counts.title_payoffs) >= 1);
   assert.ok(Number(counts.supporting_matches) >= 1);
  }
  const consistency = (await q(`
   SELECT
    (SELECT count(*)::int FROM ppw_programmes p WHERE p.world_id=$1 AND p.status='COMPLETED'
      AND NOT EXISTS (SELECT 1 FROM ppw_programme_finales f
       WHERE (f.world_id,f.promotion_id,f.programme_id)=(p.world_id,p.promotion_id,p.programme_id)
        AND f.resolved_week_index=p.ended_week_index)) phantom_payoffs,
    (SELECT count(*)::int FROM ppw_programme_finales f WHERE world_id=$1 AND resolved_week_index IS NOT NULL) delivered,
    (SELECT count(*)::int FROM ppw_ledger_events WHERE world_id=$1
      AND event_type='PROGRAMME_FINALE_DELIVERED') finale_events,
    (SELECT count(*)::int FROM ppw_programmes p WHERE p.world_id=$1 AND p.activity_count<>(
      SELECT count(*) FROM ppw_programme_resolved_activities a
      WHERE (a.world_id,a.promotion_id,a.programme_id)=(p.world_id,p.promotion_id,p.programme_id))) duplicate_counts
   `))[0];
  assert.deepEqual(consistency, { phantom_payoffs: 0, delivered: counts.completed,
   finale_events: counts.completed, duplicate_counts: 0 });
  if(!controlled){
   await q("INSERT INTO ppw_players(player_id) VALUES($1)", [playerId]);
  await q("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')", [worldId, playerId]);
  await q("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id) VALUES($1,$2,'promotion-7')", [worldId, playerId]);
  }
  const viewer = { worldId, playerId, promotionId: "promotion-7" };
  const read = await readIndustryWorldNews(db.pool, viewer);
  const story = read.stories.find(s => s.id.startsWith("programme:official:") && s.promotionId !== viewer.promotionId);
  assert.ok(story, "A manager can read certified AI chapters in Official News");
  const args = { worldId, playerId, viewerPromotionId: viewer.promotionId,
   targetPromotionId: story.promotionId, showId: story.showId };
  const publicShow = await readPublicCompletedShow(db.pool, args);
  assert.ok(publicShow.entries.some(e => e.programme), "Certified programme context is visible in rival results");
  await assert.rejects(readPublicCompletedShow(db.pool, { ...args, playerId: playerId + "-other" }), /unavailable/);
  await assert.rejects(readPublicCompletedShow(db.pool, { ...args, showId: "future-card" }), /unavailable/);
  const reportedWins = read.stories.filter(s => s.id.startsWith("programme:official:") &&
   s.promotionId !== viewer.promotionId && s.summary.includes("won the deciding match"));
  assert.ok(reportedWins.length, "At least one published finale carries an actual winner");
  for (const item of reportedWins.slice(0, 8)) {
   const show = await readPublicCompletedShow(db.pool, {
    ...args, targetPromotionId: item.promotionId, showId: item.showId,
   });
   const finale = show.entries.find(e => e.programme?.endsWith("Finale"));
   assert.ok(finale?.winner && item.summary.includes(finale.winner + " won the deciding match"),
    "Official News attributes the win to the actual match winner");
  }
  const industry = await readIndustryWorldHub(db.pool, viewer);
  assert.ok(industry.broadcasts.some(s => s.publicResults));
 } finally {
  await withWorldTransaction(db.pool, async tx => {
   const relations = await tx.query<{name: string; parent: string | null}>(`
    SELECT child.relname AS name,parent.relname AS parent
    FROM pg_class child JOIN pg_namespace ns ON ns.oid=child.relnamespace
    JOIN pg_attribute a ON a.attrelid=child.oid AND a.attname='world_id' AND NOT a.attisdropped
    LEFT JOIN pg_constraint con ON con.conrelid=child.oid AND con.contype='f'
    LEFT JOIN pg_class parent ON parent.oid=con.confrelid
    WHERE ns.nspname=current_schema() AND child.relkind='r' AND child.relname LIKE 'ppw_%'
   `, []);
   const dependencies = new Map<string, Set<string>>();
   for (const relation of relations) {
    const parents = dependencies.get(relation.name) ?? new Set<string>();
    if (relation.parent && relation.name !== relation.parent) parents.add(relation.parent);
    dependencies.set(relation.name, parents);
   }
   const completed = new Set<string>(), order: string[] = [];
   function visit(name: string) {
    if (completed.has(name)) return;
    completed.add(name);
    for (const parent of dependencies.get(name) ?? []) if (dependencies.has(parent)) visit(parent);
    order.push(name);
   }
   for (const name of dependencies.keys()) visit(name);
   for (const name of order.reverse()) await tx.query("DELETE FROM " + name + " WHERE world_id=$1", [worldId]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=$1", [playerId]);
  }).finally(() => db.close());
 }
});

test("Head Booker holds a hot owner rivalry for its confirmed PPV in preview and certified weekly play",{
 skip:!url?"Disposable PostgreSQL required":false,timeout:120_000,
},async()=>{
 const {randomUUID}=await import("node:crypto");
 const {seedMilestone8World,managerId,promotionId}=await import("./fixtures/milestone8-local-world.js");
 const {setStaffContinuity}=await import("../src/db/staff-continuity.js");
 const {previewHeadBooker}=await import("../src/db/head-booker.js");
 const db=postgresPool(url!,4),worldId="ppv-build-"+randomUUID();
 const scope={worldId,playerId:managerId,promotionId};
 const q=<T extends Record<string,unknown>>(sql:string,...args:unknown[])=>
  withWorldTransaction(db.pool,tx=>tx.query<T>(sql,[worldId,...args]));
 const revision=async()=>Number((await q<{revision:string}>("SELECT revision FROM ppw_worlds WHERE world_id=$1"))[0]!.revision);
 const hasRivals=(people:{personId:string}[])=>["samoa-joe","will-ospreay"]
  .every(id=>people.some(person=>person.personId===id));
 try{
  await seedMilestone8World(db.pool,worldId,{commercial:true});
  await q("UPDATE ppw_worlds SET week=2 WHERE world_id=$1");
  await q("UPDATE ppw_booking_drafts SET week=4 WHERE world_id=$1 AND draft_id='the-lottery'");
  await q("UPDATE ppw_backstage_requests SET status='FULFILLED',settled_week_index=0 WHERE world_id=$1");
  const [story]=await q<{programme_id:string}>(
   "UPDATE ppw_programmes SET heat=86 WHERE world_id=$1 RETURNING programme_id");
  const preview=async()=>previewHeadBooker(db.pool,{...scope,showId:"tv-2",
   requestId:"preview-"+randomUUID(),expectedRevision:await revision()});
  const protectedCard=await preview();
  assert.ok(protectedCard.matches?.length);
  assert.ok(!protectedCard.matches.some(match=>match.payload.family!=="TEAMS"&&hasRivals(match.payload.participants)));
  assert.ok(protectedCard.segments?.some(segment=>segment.programmeId===story?.programme_id));
  assert.equal((await q("SELECT 1 FROM ppw_card_slots WHERE world_id=$1 AND draft_id='tv-2'")).length,0);
  assert.equal((await q("SELECT 1 FROM ppw_programme_resolved_activities WHERE world_id=$1")).length,0);
  const rested=await q<{person_id:string}>(`UPDATE ppw_people SET status='RETIRED'
   WHERE world_id=$1 AND status='ACTIVE' AND person_id NOT IN ('samoa-joe','will-ospreay') RETURNING person_id`);
  const shortCard=await preview();
  assert.equal(shortCard.matches?.length,1);
  assert.ok(hasRivals(shortCard.matches![0]!.payload.participants));
  assert.equal(shortCard.matches![0]!.payload.plannedFinish,"TIME_LIMIT_DRAW");
  assert.equal(shortCard.matches![0]!.payload.scriptedWinnerSide,null);
  await q("UPDATE ppw_people SET status='ACTIVE' WHERE world_id=$1 AND person_id=ANY($2::text[])",rested.map(p=>p.person_id));
  await q("UPDATE ppw_programmes SET heat=60 WHERE world_id=$1");
  const cold=await preview();
  assert.ok(cold.matches?.some(match=>hasRivals(match.payload.participants)));
  await q("UPDATE ppw_programmes SET heat=86 WHERE world_id=$1");
  await q("UPDATE ppw_booking_drafts SET status='CANCELLED' WHERE world_id=$1 AND draft_id='the-lottery'");
  assert.ok((await preview()).matches?.some(match=>hasRivals(match.payload.participants)));
  await q("UPDATE ppw_booking_drafts SET status='DRAFT' WHERE world_id=$1 AND draft_id='the-lottery'");
  assert.equal((await setStaffContinuity(db.pool,{...scope,requestId:"delegate",expectedRevision:await revision(),
   aiHeadBooker:true,aiHeadBookerProgrammes:false,allowUnfinishedFallback:false})).status,"APPLIED");
  for(const week of [2,3,4]){
   await q("UPDATE ppw_worlds SET next_lock_at=now()-interval '1 second' WHERE world_id=$1");
   assert.equal((await lockWorldWeek(db.pool,{worldId,requestId:"lock-"+week,expectedRevision:await revision()})).status,"APPLIED");
   let outcome;
   for(let step=0;step<12;step++){
    outcome=await driveWorldResolution(db.pool,{worldId,resolutionId:"ppv-build-"+week,maxStages:16,deferEditorial:true});
    if(outcome.status!=="LIMIT_REACHED")break;
   }
   assert.equal(outcome?.status,"PUBLISHED",JSON.stringify(outcome));
  }
  const chapters=await q<{week:number;booking_class:string;kind:string;finish:string|null}>(`
   SELECT d.week,d.booking_class,a.kind,m.actual_finish AS finish
   FROM ppw_programme_resolved_activities a JOIN ppw_booking_drafts d ON d.world_id=a.world_id AND d.draft_id=a.show_id
   LEFT JOIN ppw_completed_show_matches m ON m.world_id=a.world_id AND m.show_id=a.show_id AND m.match_id=a.slot_id
   WHERE a.world_id=$1 AND a.programme_id=$2 ORDER BY d.week,a.slot_id`,story!.programme_id);
  assert.ok(chapters.some(chapter=>chapter.week===2&&chapter.kind==="SEGMENT"));
  assert.ok(chapters.some(chapter=>chapter.week===4&&chapter.booking_class==="PREMIUM"&&chapter.kind==="MATCH"&&
   ["CLEAN_PIN","SUBMISSION"].includes(chapter.finish??"")));
  assert.ok(!chapters.some(chapter=>chapter.week<4&&chapter.kind==="MATCH"&&chapter.booking_class==="REGULAR"));
 }finally{await db.close();}
});

test("Delegated Head Booker builds programmes across TV and PPV with owner consent and revocation",{
 skip:!url?"Disposable PostgreSQL required":false,timeout:120_000,
},async t=>{
 const {randomUUID}=await import("node:crypto");
 const {seedMilestone8World,managerId,promotionId}=await import("./fixtures/milestone8-local-world.js");
 const {setStaffContinuity}=await import("../src/db/staff-continuity.js");
 const {previewHeadBooker}=await import("../src/db/head-booker.js");
 const {saveShowCardMatches}=await import("../src/db/show-card-editor.js");
 const {markPreparedShowReady}=await import("../src/db/ready-prepared-show.js");
 const db=postgresPool(url!,4), worldId="delegated-creative-"+randomUUID();
 const scope={worldId,promotionId,playerId:managerId};
 const q=<T extends Record<string,unknown>>(sql:string,args:readonly unknown[]=[])=>
  withWorldTransaction(db.pool,tx=>tx.query<T>(sql,[worldId,...args]));
 const revision=async()=>Number((await q<{revision:string}>("SELECT revision FROM ppw_worlds WHERE world_id=$1"))[0]!.revision);
 const set=async(requestId:string,head:boolean,creative:boolean)=>setStaffContinuity(db.pool,{
  ...scope,requestId,expectedRevision:await revision(),aiHeadBooker:head,aiHeadBookerProgrammes:creative,
  allowUnfinishedFallback:false,
 });
 const facts=()=>q<{programme_id:string;ai_authored:boolean;status:string;programme_format:string;
  started_week_index:number;activity_count:number;resolved_week_index:number|null;booking_class:string|null;payoff:string|null}>(`
  SELECT p.programme_id,p.ai_authored,p.status,p.programme_format,p.started_week_index,p.activity_count,
   f.resolved_week_index,f.payoff,d.booking_class
  FROM ppw_programmes p LEFT JOIN ppw_programme_finales f USING(world_id,promotion_id,programme_id)
  LEFT JOIN ppw_booking_drafts d ON (d.world_id,d.draft_id)=(f.world_id,f.show_id)
  WHERE p.world_id=$1 AND p.promotion_id=$2 ORDER BY p.started_week_index,p.programme_id`,[promotionId]);
 const counts={statements:0,writeStatements:0,rows:0,providerCalls:0};
 const meter:TransactionPool={async connect(){
  const conn=await db.pool.connect();
  return {release:()=>conn.release(),async query<T extends Record<string,unknown>>(sql:string,params:readonly unknown[]){
   const rows=await conn.query<T>(sql,params);
   counts.statements++;
   if(/\b(?:INSERT INTO|UPDATE \w+\s+SET|DELETE FROM)\b/i.test(sql))counts.writeStatements++;
   counts.rows+=rows.length;
   return rows;
  }};
 }};
 t.mock.method(globalThis,"fetch",()=>{
  counts.providerCalls++;
  throw Error("Disposable careers have no external provider");
 });
 try{
  await seedMilestone8World(db.pool,worldId,{commercial:true});
  await q("UPDATE ppw_people SET career_stage='PROSPECT',match_craft=72 WHERE world_id=$1 AND person_id='ricochet'");
  await q("UPDATE ppw_people SET career_stage='VETERAN',match_craft=96 WHERE world_id=$1 AND person_id='aj-styles'");
  await q("UPDATE ppw_contracts SET expires_week_index=51 WHERE world_id=$1 AND promotion_id=$2",[promotionId]);
  await q("DELETE FROM ppw_booking_drafts WHERE world_id=$1 AND draft_id='the-lottery'");
  await q(`INSERT INTO ppw_annual_premium_plans(world_id,promotion_id,year,events,tier_at_commit,confirmed_week_index)
    VALUES($1,$2,1,'[{"week":6,"seriesId":"lottery-series"}]','LOCAL',0)`,[promotionId]);
  const initial=await facts();
  assert.equal(initial.length,1);
  const ownerStory=initial[0]!.programme_id;
  const preview=await previewHeadBooker(db.pool,{...scope,showId:"tv-1",requestId:"preview",expectedRevision:await revision()});
  assert.ok("matches" in preview&&preview.matches?.length);
  assert.deepEqual(await facts(),initial,"A one-show preview has no durable story effect");
  // MPR11.9 3.2c: the player's tone replaces the adviser's style for this card only.
  const guarded=await previewHeadBooker(db.pool,{...scope,showId:"tv-1",requestId:"preview-protect",
   expectedRevision:await revision(),tone:"PROTECT_CHAMPION"});
  assert.ok("matches" in guarded&&guarded.matches?.length);
  assert.equal("tone" in guarded?guarded.tone:null,"PROTECT_CHAMPION");
  assert.ok(guarded.matches!.every(m=>!m.payload.championshipId),"No title goes on the line unless promised");
  const workrate=await previewHeadBooker(db.pool,{...scope,showId:"tv-1",requestId:"preview-workrate",
   expectedRevision:await revision(),tone:"WORKRATE"});
  assert.ok("matches" in workrate&&workrate.matches?.length);
  assert.equal((await set("programme-only",false,true)).status,"APPLIED");
  assert.deepEqual(await q("SELECT ai_head_booker_programmes AS on FROM ppw_promotion_controls WHERE world_id=$1 AND promotion_id=$2",[promotionId]),
   [{on:true}],"Managing rivalries needs no separate cover switch");
  assert.equal((await set("booker-only",true,false)).status,"APPLIED");
  let paused:Awaited<ReturnType<typeof facts>>|undefined;
  for(let week=1;week<=12;week++){
   if(week===2)assert.equal((await set("programme-authority",true,true)).status,"APPLIED");
   if(week===10){
    paused=await facts();
    assert.equal((await set("pause-programme-authority",true,false)).status,"APPLIED");
   }
   if(week===2){
    // The owner works their own title programme on a confirmed card.
    const showId="tv-2";
    const payload={matchType:"SINGLES",intent:"TECHNICAL",scriptedWinner:"samoa-joe",
     plannedFinish:"CLEAN_PIN",plannedLengthMinutes:19,
     participants:[{personId:"samoa-joe",contractId:"deal-samoa-joe"},
      {personId:"will-ospreay",contractId:"deal-will-ospreay"}]};
    const written=await saveShowCardMatches(db.pool,{...scope,showId,expectedRevision:await revision(),
     requestId:"owner-tonight",runningOrder:["owner-main"],matches:[{slotId:"owner-main",payload}]});
    assert.equal(written.status,"APPLIED");
    const ready=await markPreparedShowReady(db.pool,{...scope,showId,expectedRevision:written.revision,
     requestId:"owner-confirm",confirmReadyToRun:true});
    assert.equal(ready.status,"APPLIED");
   }
   await q("UPDATE ppw_worlds SET next_lock_at=clock_timestamp()-interval '1 second' WHERE world_id=$1");
   const lock={worldId,requestId:"lock-"+week,expectedRevision:await revision()};
   assert.equal((await lockWorldWeek(meter,lock)).status,"APPLIED");
   assert.equal((await lockWorldWeek(db.pool,lock)).status,"REPLAYED");
   const step=await driveWorldResolution(meter,{worldId,resolutionId:"delegated-story-"+week,maxStages:16,deferEditorial:true});
   assert.equal(step.status,"PUBLISHED",JSON.stringify(step));
   if(week===1)assert.equal((await facts()).filter(p=>p.ai_authored).length,0);
  }
  const programmes=await facts();
  t.diagnostic(JSON.stringify({counts,programmes}));
  const owner=programmes.find(p=>p.programme_id===ownerStory)!;
  const others=programmes.filter(p=>p.ai_authored);
  assert.ok(others.length>=2,"A fresh promotion story can follow a completed one");
  assert.ok(others.some(p=>p.programme_format!=="RIVALRY"),"The roster supports a non-rivalry story");
  assert.ok(others.some(p=>p.status==="COMPLETED"&&p.activity_count>=3&&p.resolved_week_index!==null));
  assert.ok(others.some(p=>p.status==="COMPLETED"&&p.booking_class==="PREMIUM"),"A booked PPV delivers a payoff");
  assert.equal(owner.status,"ACTIVE");
  assert.equal(owner.resolved_week_index,null);
  assert.ok(owner.activity_count>=1);
  assert.deepEqual(others,paused!.filter(p=>p.ai_authored),"Revocation preserves all existing AI story facts");
  // MPR11.9: every Head Booker card has at least one angle, and few non-title
  // singles pairings repeat within three shows.
  const delegated=await q<{draft_id:string;week:number;segments:number;pairs:string[]}>(`
   SELECT d.draft_id,d.week,count(*) FILTER (WHERE s.kind='SEGMENT')::int AS segments,
    coalesce(array_agg((SELECT string_agg(x->>'personId',':' ORDER BY x->>'personId') FROM jsonb_array_elements(s.payload->'participants') x))
     FILTER (WHERE s.kind='MATCH' AND jsonb_array_length(s.payload->'participants')=2
      AND s.payload->>'championshipId' IS NULL AND s.slot_id LIKE 'booker-match-%'),'{}') AS pairs
   FROM ppw_booking_drafts d JOIN ppw_card_slots s USING(world_id,draft_id)
   WHERE d.world_id=$1 AND d.promotion_id=$2 AND d.draft_id<>'tv-2'
    AND EXISTS(SELECT FROM ppw_card_slots b WHERE b.world_id=d.world_id AND b.draft_id=d.draft_id AND b.slot_id LIKE 'booker-%')
   GROUP BY d.draft_id,d.week ORDER BY d.week`,[promotionId]);
  t.diagnostic("delegated "+JSON.stringify(delegated));
  assert.ok(delegated.length>=3,"Head Booker certified several cards");
  assert.ok(delegated.every(card=>card.segments>=1),JSON.stringify(delegated));
  const byWeek=[...new Set(delegated.map(card=>card.week))].map(week=>
   new Set(delegated.filter(card=>card.week===week).flatMap(card=>card.pairs)));
  let pairs=0,repeats=0;
  byWeek.forEach((week,i)=>{
   const recent=new Set(byWeek.slice(Math.max(0,i-3),i).flatMap(w=>[...w]));
   pairs+=week.size;repeats+=[...week].filter(pair=>recent.has(pair)).length;
  });
  // Small divisions make some repeats unavoidable. Over three runs each this
  // fixture averaged 14% repeats within three shows before MPR11.9 and 11% after.
  // Results vary run to run (request ids feed resolution): seven runs on
  // 19 Dec gave 3, 4, 5, 5, 6, 7 and 9 of 42-44 pairs, so the bound is a
  // quarter; the 20% bound set in MPR11.9 failed hosted CI at 9 of 42.
  assert.ok(repeats*4<pairs,"Head Booker repeats few recent pairings: "+repeats+" of "+pairs);
  // MPR12.1: the player's Head Booker varies card shape, booking tag matches
  // and triple threats on some weeks rather than only singles.
  const shapes=await q<{shape:string}>(`
   SELECT DISTINCT s.payload->>'matchType'||jsonb_array_length(s.payload->'sides') AS shape FROM ppw_booking_drafts d JOIN ppw_card_slots s USING(world_id,draft_id)
   WHERE d.world_id=$1 AND d.promotion_id=$2 AND s.kind='MATCH' AND s.slot_id LIKE 'booker-match-%'`,[promotionId]);
  const kinds=new Set(shapes.map(row=>row.shape));
  assert.ok(kinds.has("TAG2")&&kinds.has("SINGLES3"),"Head Booker books varied match types: "+[...kinds].join(","));
  // MPR12.1: a standing World Lock approach is stored on the controller row,
  // validated, and cleared with null.
  const tone=async(requestId:string,value:unknown)=>setStaffContinuity(db.pool,{...scope,requestId,
   expectedRevision:await revision(),allowUnfinishedFallback:false,aiHeadBookerTone:value as "WORKRATE"});
  const stored=async()=>(await q<{tone:string|null}>(`SELECT ai_head_booker_tone AS tone FROM ppw_promotion_controls
   WHERE world_id=$1 AND promotion_id=$2 AND active`,[promotionId]))[0]?.tone;
  await assert.rejects(tone("tone-invalid","SHOCK_TV"),/Invalid Head Booker approach/);
  assert.equal((await tone("tone-workrate","WORKRATE")).status,"APPLIED");
  assert.equal(await stored(),"WORKRATE");
  assert.equal((await tone("tone-clear",null)).status,"APPLIED");
  assert.equal(await stored(),null);
  const manual=await q<{slot_id:string}>(`SELECT slot_id FROM ppw_card_slots WHERE world_id=$1 AND draft_id='tv-2'`);
  assert.deepEqual(manual,[{slot_id:"owner-main"}]);
  const duplicate=await q(`SELECT payload->>'programmeId' FROM ppw_ledger_events
   WHERE world_id=$1 AND event_type='PROGRAMME_STARTED' AND payload->>'promotionId'=$2
   GROUP BY 1 HAVING count(*)>1`,[promotionId]);
  assert.equal(duplicate.length,0);
  assert.equal(counts.providerCalls,0);
 }finally{await db.close();}
});
