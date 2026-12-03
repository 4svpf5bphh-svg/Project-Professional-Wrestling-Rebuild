ALTER TABLE ppw_stable_memberships ADD COLUMN IF NOT EXISTS faction_role text
 CHECK (faction_role IN ('LEADER','ENFORCER','PROSPECT'));
CREATE UNIQUE INDEX IF NOT EXISTS ppw_stable_active_leader
 ON ppw_stable_memberships(world_id,promotion_id,stable_id)
 WHERE active AND faction_role='LEADER';
CREATE INDEX IF NOT EXISTS ppw_recent_faction_coups
 ON ppw_ledger_events(world_id,(payload->>'promotionId'),(payload->>'stableId'),year DESC,week DESC,event_id DESC)
 WHERE event_type IN ('STABLE_COUP_CERTIFIED','STABLE_COUP_MISSED');

ALTER TABLE ppw_programmes ADD COLUMN IF NOT EXISTS faction_stable_id text;
DO $migration$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint
  WHERE conrelid='ppw_programmes'::regclass AND conname='ppw_programme_faction_stable_fk') THEN
  ALTER TABLE ppw_programmes ADD CONSTRAINT ppw_programme_faction_stable_fk
   FOREIGN KEY (world_id,promotion_id,faction_stable_id)
   REFERENCES ppw_stables(world_id,promotion_id,stable_id) ON DELETE SET NULL (faction_stable_id);
 END IF;
END
$migration$;

CREATE TABLE IF NOT EXISTS ppw_faction_weekly_evidence (
 world_id text NOT NULL,
 promotion_id text NOT NULL,
 stable_id text NOT NULL,
 week_index integer NOT NULL CHECK (week_index>=0),
 crowd_response double precision NOT NULL CHECK (crowd_response BETWEEN 0 AND 100),
 tag_execution double precision CHECK (tag_execution BETWEEN 0 AND 100),
 tension boolean NOT NULL,
 PRIMARY KEY (world_id,promotion_id,stable_id,week_index),
 FOREIGN KEY (world_id,promotion_id,stable_id)
  REFERENCES ppw_stables(world_id,promotion_id,stable_id) ON DELETE CASCADE
);
