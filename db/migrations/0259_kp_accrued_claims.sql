BEGIN;
SET LOCAL lock_timeout='3s';

-- MPR11.8: certified show KP accrues until the player claims it, and one
-- claim collects every waiting show. Several grants may therefore share a
-- credited_on date. The account-wide limit becomes one claim per UTC day,
-- enforced in application code by credited_on. No data is changed.
ALTER TABLE ppw_kp_week_grants
 DROP CONSTRAINT IF EXISTS ppw_kp_week_grants_player_id_credited_on_key;
CREATE INDEX IF NOT EXISTS ppw_kp_week_grants_player_day
 ON ppw_kp_week_grants(player_id,credited_on);

COMMIT;
