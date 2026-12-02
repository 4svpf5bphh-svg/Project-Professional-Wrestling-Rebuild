# Milestone 16 migration and rollback

Migration 0189 adds the nullable audible to the existing exact-slot instructions. Migration 0190 extends the existing tournament and fixture tables and adds the promotion-scoped archive order index. Released rows keep singles elimination as the default. New team and block fields are nullable or defaulted. Replay beats occupy the existing certified match evidence JSON and need no historical conversion.

Rehearse on a disposable copy of the released M15 schema with a bounded lock. Compare the M15 contract, finance, title, match, consent and World checksums before and after both passes. Check the tournament constraints and confirm there are no invalid indexes. After separate owner release authorisation, apply both migrations in the same transaction on the approved target.

```sql
BEGIN;
SET LOCAL lock_timeout = '2s';
\i db/migrations/0189_gorilla_tactical_audibles.sql
\i db/migrations/0190_tournament_formats.sql
COMMIT;
```

Rollback before commit uses the enclosing transaction. Application rollback before M16 competition activity can keep the additive schema and use the verified M15 revision. Rehearse that combination on a copy and confirm that every existing draw is a legacy singles draw before using it. Once a tag or block fixture, title prize or new replay is certified, retain the expanded schema and immutable results. Use a forward fix or an M15 compatibility build that excludes the new formats from its writers and provides access to certified records. Never replace later bookings or history with a pre-M16 backup.


Both migrations were applied twice on fresh disposable schema and on two populated copies. The fuller rehearsal used the released M15 application to play the signed Forbidden Door journey. Counts and hashes matched across 24 contracts, 64 ledger events, two championship reigns, two promotions, nine completed shows, 11 match evidence receipts, two ordinary consent records, one exact joint consent, three supershow records and the World row. PostgreSQL reported zero invalid indexes.
