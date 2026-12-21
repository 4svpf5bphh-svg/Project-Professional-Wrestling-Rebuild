BEGIN;
ALTER TABLE ppw_programme_blueprint_rewards
 ADD COLUMN IF NOT EXISTS reward_impact smallint CHECK(reward_impact IN (4,8));
COMMIT;
