BEGIN;
SET LOCAL lock_timeout = '3s';

CREATE TABLE IF NOT EXISTS ppw_kp_account_resets (
 player_id text PRIMARY KEY REFERENCES ppw_players(player_id),
 reset_id uuid NOT NULL UNIQUE,
 completed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 report jsonb NOT NULL
);

ALTER TABLE ppw_kp_receipts ADD COLUMN IF NOT EXISTS retired_by_reset uuid;

-- Leave pre-migration publication rows untouched. Any later certified
-- publication records its real timestamp for reset-account claim eligibility.
ALTER TABLE ppw_world_news_weeks ADD COLUMN IF NOT EXISTS published_at timestamptz;
ALTER TABLE ppw_world_news_weeks ALTER COLUMN published_at SET DEFAULT clock_timestamp();

COMMIT;
