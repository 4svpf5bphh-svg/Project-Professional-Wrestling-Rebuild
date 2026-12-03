-- One belt, distinct lineal and interim reigns.
ALTER TABLE ppw_championship_reigns
 ADD COLUMN IF NOT EXISTS reign_kind text NOT NULL DEFAULT 'LINEAL'
 CHECK(reign_kind IN ('LINEAL','INTERIM'));
CREATE UNIQUE INDEX IF NOT EXISTS ppw_one_active_reign_per_title_kind
 ON ppw_championship_reigns(world_id,promotion_id,championship_id,reign_kind)
 WHERE status='ACTIVE';
DROP INDEX IF EXISTS ppw_one_active_reign_per_title;

CREATE TABLE IF NOT EXISTS ppw_interim_title_cycles (
 world_id text NOT NULL,
 promotion_id text NOT NULL,
 championship_id text NOT NULL,
 lineal_reign_id text NOT NULL,
 injury_week_index integer NOT NULL CHECK(injury_week_index>=0),
 opened_week_index integer NOT NULL CHECK(opened_week_index>injury_week_index),
 interim_reign_id text,
 unify_by_week_index integer CHECK(unify_by_week_index>=opened_week_index),
 closed_week_index integer CHECK(closed_week_index>=opened_week_index),
 close_reason text CHECK(close_reason IN (
  'UNIFIED','CANCELLED','LINEAL_VACANCY','INTERIM_DEPARTURE','DEADLINE')),
 PRIMARY KEY(world_id,promotion_id,championship_id,lineal_reign_id,injury_week_index),
 FOREIGN KEY(world_id,promotion_id,championship_id,lineal_reign_id)
  REFERENCES ppw_championship_reigns(world_id,promotion_id,championship_id,reign_id),
 FOREIGN KEY(world_id,promotion_id,championship_id,interim_reign_id)
  REFERENCES ppw_championship_reigns(world_id,promotion_id,championship_id,reign_id),
 CHECK((closed_week_index IS NULL)=(close_reason IS NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS ppw_one_open_interim_cycle
 ON ppw_interim_title_cycles(world_id,promotion_id,championship_id)
 WHERE closed_week_index IS NULL;

ALTER TABLE ppw_championship_contests
 ADD COLUMN IF NOT EXISTS contest_kind text NOT NULL DEFAULT 'LINEAL'
 CHECK(contest_kind IN ('LINEAL','INTERIM','UNIFICATION'));
