BEGIN;
SET LOCAL lock_timeout = '3s';
-- One row per opted-in, certified loss. No draft or historical backfill.
CREATE TABLE IF NOT EXISTS ppw_story_commitments (
 world_id text NOT NULL, promotion_id text NOT NULL, commitment_id text NOT NULL,
 championship_id text NOT NULL, reign_id text NOT NULL, programme_id text NOT NULL,
 champion_id text NOT NULL, person_id text NOT NULL,
 show_id text NOT NULL, slot_id text NOT NULL,
 kind text NOT NULL CHECK(kind IN ('LAST_CHANCE','RETURN_MATCH')),
 made integer NOT NULL CHECK(made>=0), due integer NOT NULL CHECK(due-made IN (2,4)),
 status text NOT NULL DEFAULT 'PROMISED' CHECK(status IN ('PROMISED','FULFILLED','BROKEN','EXCUSED')),
 had_opportunity boolean NOT NULL DEFAULT false, settled integer, reason text,
 trust_delta integer NOT NULL DEFAULT 0 CHECK(trust_delta BETWEEN -3 AND 2),
 PRIMARY KEY(world_id,promotion_id,commitment_id),
 FOREIGN KEY(world_id,promotion_id,championship_id,show_id,slot_id)
  REFERENCES ppw_championship_contests(world_id,promotion_id,championship_id,show_id,slot_id) ON DELETE CASCADE,
 CHECK((settled IS NULL)=(status='PROMISED')), CHECK(person_id<>champion_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS ppw_open_story_commitment
 ON ppw_story_commitments(world_id,promotion_id,championship_id) WHERE status='PROMISED';
CREATE INDEX IF NOT EXISTS ppw_story_history
 ON ppw_story_commitments(world_id,promotion_id,programme_id,made DESC);
CREATE INDEX IF NOT EXISTS ppw_story_book
 ON ppw_story_commitments(world_id,promotion_id,made DESC,commitment_id DESC);
COMMIT;
