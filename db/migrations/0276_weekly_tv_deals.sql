-- MPR15 batch 3: a network that signs a national or global player promotion
-- expects a show every week. Existing agreements keep their own schedule.
BEGIN;
SET LOCAL lock_timeout = '3s';
ALTER TABLE ppw_commercial_deals ADD COLUMN IF NOT EXISTS weekly_tv boolean NOT NULL DEFAULT false;
COMMIT;
