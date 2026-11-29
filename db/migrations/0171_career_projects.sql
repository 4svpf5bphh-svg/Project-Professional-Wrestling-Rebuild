BEGIN;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '60s';

-- Three private projects per promotion, including paused projects. Abandoning
-- frees a slot. Neither project state nor its rolling evidence follows a hire.
CREATE TABLE IF NOT EXISTS ppw_career_projects (
 world_id text NOT NULL,
 promotion_id text NOT NULL,
 person_id text NOT NULL,
 slot smallint NOT NULL CHECK(slot BETWEEN 1 AND 3),
 approach text NOT NULL CHECK(approach IN ('MENTORSHIP','TELEVISION','PROVING_GROUND','CHARACTER')),
 mentor_id text,
 paused boolean NOT NULL DEFAULT false,
 started_week_index integer NOT NULL CHECK(started_week_index>=0),
 observations jsonb NOT NULL DEFAULT '[]'::jsonb
  CHECK(jsonb_typeof(observations)='array' AND jsonb_array_length(observations)<=8),
 PRIMARY KEY(world_id,promotion_id,person_id),
 UNIQUE(world_id,promotion_id,slot),
 FOREIGN KEY(world_id,promotion_id) REFERENCES ppw_promotions(world_id,promotion_id),
 FOREIGN KEY(world_id,person_id) REFERENCES ppw_people(world_id,person_id),
 FOREIGN KEY(world_id,mentor_id) REFERENCES ppw_people(world_id,person_id),
 CHECK((approach='MENTORSHIP')=(mentor_id IS NOT NULL)),
 CHECK(mentor_id IS DISTINCT FROM person_id)
);

-- One public breakthrough per wrestler across promotions. Only the public
-- show, performer and bout/angle are recorded in the existing World ledger.
CREATE UNIQUE INDEX IF NOT EXISTS ppw_one_career_breakthrough
 ON ppw_ledger_events(world_id,(payload->>'personId'))
 WHERE event_type='CAREER_BREAKTHROUGH';
-- An explicit on-air announcement can carry an existing title promise into
-- public view. The private request stays the authority for deadline and outcome.
ALTER TABLE ppw_backstage_requests
 ADD COLUMN IF NOT EXISTS title_announcement jsonb
 CHECK(title_announcement IS NULL OR
  (decision='PROMISE_TITLE_MATCH' AND jsonb_typeof(title_announcement)='object'
   AND jsonb_typeof(title_announcement->'showId')='string'
   AND jsonb_typeof(title_announcement->'slotId')='string'
   AND jsonb_typeof(title_announcement->'weekIndex')='number'));
CREATE UNIQUE INDEX IF NOT EXISTS ppw_one_public_career_promise
 ON ppw_backstage_requests(world_id,promotion_id)
 WHERE status='PROMISED' AND title_announcement IS NOT NULL;
COMMIT;
