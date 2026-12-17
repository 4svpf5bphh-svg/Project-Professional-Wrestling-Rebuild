# Beta launch · account KP reset

This is a separately authorised launch operation. Use the named owner’s
immutable `ppw_players.player_id` and their confirmed manager display name.
Each player has a separate wallet. Confirm both the exact Neon branch endpoint
and the database name with the owner before using that branch. The CLI expects
a trusted operator connection in `PPW_BETA_KP_RESET_DATABASE_URL`.

## Order at launch

1. Record the intended account ID, manager display name, Neon branch ID, endpoint
   and database. Keep the beta closed to writes during the operation. Check the
   owner’s account and keep the other manager’s ID out of the reset command.
2. Take a recovery point for the intended database. Rehearse additive migrations
   0251–0254 on a disposable copy. Apply them under the eventual launch approval
   before running this procedure. Keep the recovery point and the exact
   migration and application revisions.
3. Run the dry run below, inspect its identity, wallet balance and scoped counts,
   and review the retained creation and history counts.
4. If the owner confirms the reviewed scope, apply the exact dry-run digest.
   Check that the committed report shows zero balance, lifetime earned and
   lifetime spent, ten ownership/equipment tables empty for the target,
   and the same receipt count with the old receipts retired.
5. Create the separately authorised fresh World under a new World ID, with the
   same owner account ID. Retain the rehearsal World records referenced by KP
   grants and shared creations. Keep the weekly grant records when moving data
   between branches. A recent UTC-day grant still consumes that day’s award.
   Game Settings and manager identity remain on the account. Prior briefing
   acknowledgements stay in their original World. The founding importer
   checks the reviewed export before assigning the confirmed target ID.
   Pass that new ID to both `--world` and `--confirm-world`, and set
   `PPW_PLAYTEST_WORLD_ID` to the same ID. Use the untouched reviewed source
   export and the separately approved founding pair. Review the signed
   wallet and collection before opening beta.

## Dry run and apply

Use a clean checkout of the verified candidate, with dependencies installed
and the operator connection loaded privately. Set the variables to the confirmed
values. `KP_RESET_HOST` is the URL host including its port when specified.
Use a new UUID for this operation, then keep it for all retries.

```sh
umask 077
node --import tsx scripts/reset-beta-kp.ts \
  --player "$KP_RESET_PLAYER" --name "$KP_RESET_NAME" \
  --host "$KP_RESET_HOST" --database "$KP_RESET_DATABASE" \
  --reset-id "$KP_RESET_ID"
```

The default transaction is read-only. Its digest covers the account creation
time, target and exact scoped rows. Apply only with the complete digest and a
new backup filename in a private directory outside Git.

```sh
node --import tsx scripts/reset-beta-kp.ts \
  --player "$KP_RESET_PLAYER" --name "$KP_RESET_NAME" \
  --host "$KP_RESET_HOST" --database "$KP_RESET_DATABASE" \
  --reset-id "$KP_RESET_ID" --apply --confirm "$KP_RESET_DIGEST" \
  --backup "$KP_RESET_PRIVATE_BACKUP"
```

The apply transaction locks the same wallet row used by purchases and grants,
rechecks the digest, writes the private backup with mode 0600 and verifies
the scoped rows before committing. The same UUID returns the committed
before-and-after counts on retry. A different UUID cannot reset this account
again. A backup write or database failure rolls back the database operation.
If a failed attempt left a backup file, preserve it and use a new filename
after rechecking the dry run with the same UUID.

## Scope and recovery

- Ownership and equipment include entitlements, Legend collection, promotion
  crest, milestone frame, staff alias, Results skin, animated poster defaults
  and per-series overrides, Staff Office theme and broadcast package. Empty
  selections resolve to the game’s default presentation. Account perks are
  removed without refunds.
- Weekly and playtest grant rows stay as claim guards. The reset prevents a
  test credit in any World for the account and disqualifies old publications
  from earning KP. Retired request IDs keep their original payload hashes and
  outcomes for audit, and attempts to replay them are rejected.
- Shared people, contracts, ledgers, certified events, public Legend debuts
  and player-specific reveal acknowledgements stay in the rehearsal history.
  A KP-created wrestler is a shared free agent after creation. The recorded
  creation and yearly limit stay with its original World. A fresh World
  supplies its own shared roster and calendar.
- If recovery is needed after commit, keep the beta closed. Restore the
  provider recovery point to an isolated branch first and use the private JSON
  backup to compare the exact target rows with the pre-reset branch. The backup
  contains only the target’s rows plus the confirmed identity and digest.
- For a scoped reversal on the live branch, require separate approval and use
  one transaction with the target wallet locked. Verify the reset UUID, all
  zero wallet values, empty selection tables and absence of purchases, grants
  or new claims after the reset. Reject automatically if the account has
  progressed since the reset or a promotion-keyed slot has since been assigned
  to anyone else. Restore the account’s wallet and the ten removed tables from
  the backup using parameterised `jsonb_populate_recordset` for each exact
  table, with `player_id` checked on every row and foreign keys enforced.
  Clear `retired_by_reset` only for the matching account and reset UUID.
  Compare the restored scoped rows with the backup, then delete the matching
  row from `ppw_kp_account_resets` and commit. Roll back on any mismatch.
  Do not replace the shared database with the backup over another manager’s
  work. If the account has progressed, review reconciliation on the isolated
  copy before any approved restoration.
