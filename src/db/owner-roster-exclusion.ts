/**
 * Safe prospective existing-world exclusion adapter for the six owner-directed
 * MPR10.1-A2 roster removals.
 *
 * - Read-only dry-run preview (`previewOwnerRosterExclusions`) inspects active
 *   contracts, championship reigns, and draft/submitted cards before any write.
 * - `applyOwnerRosterExclusions` runs inside a single World transaction with
 *   `FOR UPDATE`, reuses PPW's existing `status = 'RETIRED'` lifecycle semantics
 *   ONLY for IDs with no blocking active obligations, preserves all historical
 *   matches, results, ledgers, IDs and completed contracts, and DEFERS any ID
 *   with an active signed contract, championship reign, or booked card rather
 *   than silently fabricating settlements or corrupting cards.
 * - Never run automatically against production; requires explicit release approval.
 */
import type { TransactionPool } from "./transaction.js";
import { withWorldTransaction } from "./transaction.js";
import { OWNER_EXCLUDED_WRESTLERS } from "../domain/owner-roster-exclusions.js";

export type ExistingWorldExclusionStatus =
  | "NOT_PRESENT"
  | "ALREADY_EXCLUDED"
  | "READY_FOR_SAFE_RETIREMENT"
  | "DEFERRED_ACTIVE_OBLIGATION"
  | "RETIRED_NOW";

export interface ExistingWorldExclusionEntry {
  personId: string;
  name: string;
  currentStatus: string | null;
  status: ExistingWorldExclusionStatus;
  blockingObligations: {
    signedContracts: number;
    activeReigns: number;
    openBookings: number;
  };
  reason: string;
}

export interface ExistingWorldExclusionReport {
  worldId: string;
  dryRun: boolean;
  year: number;
  week: number;
  entries: ExistingWorldExclusionEntry[];
  retiredIds: string[];
  deferredIds: string[];
  alreadyExcludedIds: string[];
  notPresentIds: string[];
}

type InspectRow = {
  person_id: string;
  name: string;
  status: string;
  signed_contracts: number;
  active_reigns: number;
  open_bookings: number;
};

export async function applyOwnerRosterExclusions(
  pool: TransactionPool,
  worldId: string,
  options: { dryRun?: boolean } = {},
): Promise<ExistingWorldExclusionReport> {
  const dryRun = options.dryRun ?? true;
  const targetIds = OWNER_EXCLUDED_WRESTLERS.map((w) => w.personId);

  return withWorldTransaction(pool, async (tx) => {
    const worldRows = await tx.query<{ world_id: string; year: number; week: number }>(
      `SELECT world_id, year, week FROM ppw_worlds WHERE world_id = $1 FOR UPDATE`,
      [worldId],
    );
    const world = worldRows[0];
    if (!world) throw new Error(`World not found: ${worldId}`);

    const rows = await tx.query<InspectRow>(
      `SELECT
        p.person_id,
        p.name,
        p.status,
        (SELECT count(*)::integer FROM ppw_contracts c
          WHERE c.world_id = $1 AND c.person_id = p.person_id AND c.status = 'SIGNED') AS signed_contracts,
        (SELECT count(*)::integer FROM ppw_championship_reigns r
          WHERE r.world_id = $1 AND r.status = 'ACTIVE'
            AND (r.champion_person_id = p.person_id OR r.partner_person_id = p.person_id)) AS active_reigns,
        (SELECT count(*)::integer FROM ppw_booking_drafts d
          WHERE d.world_id = $1 AND d.status IN ('DRAFT', 'SUBMITTED')
            AND d.card::text LIKE '%' || p.person_id || '%') AS open_bookings
       FROM ppw_people p
       WHERE p.world_id = $1 AND p.person_id = ANY($2::text[])
       ORDER BY p.person_id`,
      [worldId, targetIds],
    );

    const byId = new Map(rows.map((r) => [r.person_id, r]));
    const entries: ExistingWorldExclusionEntry[] = [];
    const readyIds: string[] = [];

    for (const target of OWNER_EXCLUDED_WRESTLERS) {
      const row = byId.get(target.personId);
      if (!row) {
        entries.push({
          personId: target.personId,
          name: target.name,
          currentStatus: null,
          status: "NOT_PRESENT",
          blockingObligations: { signedContracts: 0, activeReigns: 0, openBookings: 0 },
          reason: "Identity not present in World",
        });
        continue;
      }

      const blocking = {
        signedContracts: Number(row.signed_contracts ?? 0),
        activeReigns: Number(row.active_reigns ?? 0),
        openBookings: Number(row.open_bookings ?? 0),
      };
      const hasBlocking =
        blocking.signedContracts > 0 || blocking.activeReigns > 0 || blocking.openBookings > 0;

      if (row.status === "RETIRED" && !hasBlocking) {
        entries.push({
          personId: target.personId,
          name: row.name,
          currentStatus: row.status,
          status: "ALREADY_EXCLUDED",
          blockingObligations: blocking,
          reason: "Already retired with no active blocking obligations",
        });
        continue;
      }

      if (hasBlocking) {
        const parts: string[] = [];
        if (blocking.signedContracts > 0) parts.push(`${blocking.signedContracts} signed contract(s)`);
        if (blocking.activeReigns > 0) parts.push(`${blocking.activeReigns} active title reign(s)`);
        if (blocking.openBookings > 0) parts.push(`${blocking.openBookings} draft/submitted card(s)`);
        entries.push({
          personId: target.personId,
          name: row.name,
          currentStatus: row.status,
          status: "DEFERRED_ACTIVE_OBLIGATION",
          blockingObligations: blocking,
          reason: `Deferred to preserve active obligations: ${parts.join(", ")}`,
        });
        continue;
      }

      readyIds.push(target.personId);
      entries.push({
        personId: target.personId,
        name: row.name,
        currentStatus: row.status,
        status: dryRun ? "READY_FOR_SAFE_RETIREMENT" : "RETIRED_NOW",
        blockingObligations: blocking,
        reason: dryRun
          ? "Safe to retire without corrupting active contracts, titles, or cards"
          : "Retired from playable pools; historical records and IDs preserved",
      });
    }

    if (!dryRun && readyIds.length > 0) {
      await tx.query(
        `UPDATE ppw_people SET status = 'RETIRED'
         WHERE world_id = $1 AND person_id = ANY($2::text[]) AND status <> 'RETIRED'`,
        [worldId, readyIds],
      );
      await tx.query(
        `UPDATE ppw_tag_team_members SET active = false
         WHERE world_id = $1 AND person_id = ANY($2::text[]) AND active = true`,
        [worldId, readyIds],
      );
      await tx.query(
        `INSERT INTO ppw_ledger_events(world_id, year, week, event_type, payload)
         VALUES($1, $2, $3, 'OWNER_ROSTER_EXCLUSION', jsonb_build_object('retiredIds', $4::text[]))`,
        [worldId, world.year, world.week, readyIds],
      );
    }

    return {
      worldId,
      dryRun,
      year: world.year,
      week: world.week,
      entries,
      retiredIds: dryRun ? [] : readyIds,
      deferredIds: entries.filter((e) => e.status === "DEFERRED_ACTIVE_OBLIGATION").map((e) => e.personId),
      alreadyExcludedIds: entries.filter((e) => e.status === "ALREADY_EXCLUDED").map((e) => e.personId),
      notPresentIds: entries.filter((e) => e.status === "NOT_PRESENT").map((e) => e.personId),
    };
  });
}

export function previewOwnerRosterExclusions(
  pool: TransactionPool,
  worldId: string,
): Promise<ExistingWorldExclusionReport> {
  return applyOwnerRosterExclusions(pool, worldId, { dryRun: true });
}
