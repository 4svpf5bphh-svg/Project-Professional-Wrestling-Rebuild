-- MPR14 M3.8: Higher-stakes match consequences (Loser Leaves Town exiles,
-- Mask vs Mask unmaskings, Hair vs Hair presentation, Career on the Line retirements).
CREATE TABLE IF NOT EXISTS ppw_rivalry_exiles (
 world_id text NOT NULL,
 promotion_id text NOT NULL,
 person_id text NOT NULL,
 show_id text NOT NULL,
 slot_id text NOT NULL,
 exiled_week_index integer NOT NULL CHECK (exiled_week_index >= 0),
 until_week_index integer NOT NULL CHECK (until_week_index >= exiled_week_index),
 returned_show_id text,
 returned_week_index integer,
 early_return boolean NOT NULL DEFAULT false,
 PRIMARY KEY (world_id, promotion_id, show_id, slot_id),
 CHECK ((returned_show_id IS NULL) = (returned_week_index IS NULL)),
 FOREIGN KEY (world_id, promotion_id)
  REFERENCES ppw_promotions(world_id, promotion_id) ON DELETE CASCADE,
 FOREIGN KEY (world_id, person_id)
  REFERENCES ppw_people(world_id, person_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS ppw_rivalry_exiles_active
 ON ppw_rivalry_exiles (world_id, promotion_id, person_id, until_week_index DESC)
 WHERE returned_show_id IS NULL;

CREATE TABLE IF NOT EXISTS ppw_wrestler_stake_outcomes (
 world_id text NOT NULL,
 person_id text NOT NULL,
 promotion_id text NOT NULL,
 show_id text NOT NULL,
 slot_id text NOT NULL,
 kind text NOT NULL CHECK (kind IN ('UNMASKED', 'SHAVED_HEAD', 'CAREER_RETIRED')),
 week_index integer NOT NULL CHECK (week_index >= 0),
 PRIMARY KEY (world_id, show_id, slot_id),
 FOREIGN KEY (world_id, person_id)
  REFERENCES ppw_people(world_id, person_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS ppw_wrestler_stake_outcomes_person
 ON ppw_wrestler_stake_outcomes (world_id, person_id, kind, week_index DESC);
