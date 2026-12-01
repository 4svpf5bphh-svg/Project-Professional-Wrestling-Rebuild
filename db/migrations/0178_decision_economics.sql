-- Keep historical receipts unchanged. NULL denotes an event certified before
-- direct pay-per-view distribution entered the ledger.
ALTER TABLE ppw_show_economics
 ADD COLUMN IF NOT EXISTS ppv_revenue bigint CHECK(ppv_revenue>=0);

ALTER TABLE ppw_championship_reigns ADD COLUMN IF NOT EXISTS end_reason text
 CHECK(end_reason IN ('VOLUNTARY','UNABLE_TO_DEFEND','PROMOTION_DECISION',
  'RETIRED','EXCLUSIVE_DEPARTURE','TEAM_DISSOLVED'));

CREATE INDEX IF NOT EXISTS ppw_people_ring_name
 ON ppw_people(world_id,lower(name));

CREATE TABLE IF NOT EXISTS ppw_singles_working_pair_appearances (
 world_id text NOT NULL,show_id text NOT NULL,match_id text NOT NULL,
 person_a_id text NOT NULL,person_b_id text NOT NULL,
 week_index integer NOT NULL CHECK(week_index>=0),
 execution_quality double precision NOT NULL CHECK(execution_quality BETWEEN 0 AND 100),
 PRIMARY KEY(world_id,show_id,match_id,person_a_id,person_b_id),
 FOREIGN KEY(world_id,show_id,match_id)
  REFERENCES ppw_completed_show_matches(world_id,show_id,match_id) ON DELETE CASCADE,
 FOREIGN KEY(world_id,person_a_id) REFERENCES ppw_people(world_id,person_id),
 FOREIGN KEY(world_id,person_b_id) REFERENCES ppw_people(world_id,person_id),
 CHECK(person_a_id<person_b_id)
);
CREATE INDEX IF NOT EXISTS ppw_singles_working_pair_recent ON
 ppw_singles_working_pair_appearances(world_id,person_a_id,person_b_id,week_index DESC);

-- The old check only admitted penalties. Existing values are a subset of
-- the expanded range; retaining the legacy column keeps archived views valid.
DO $$
BEGIN
 IF NOT EXISTS (SELECT FROM pg_constraint
  WHERE conrelid='ppw_backstage_requests'::regclass
   AND conname='ppw_backstage_requests_trust_effect') THEN
  ALTER TABLE ppw_backstage_requests ADD CONSTRAINT ppw_backstage_requests_trust_effect
   CHECK(trust_delta BETWEEN -4 AND 2) NOT VALID;
  ALTER TABLE ppw_backstage_requests DROP CONSTRAINT IF EXISTS ppw_backstage_requests_trust_delta_check;
 END IF;
END $$;
