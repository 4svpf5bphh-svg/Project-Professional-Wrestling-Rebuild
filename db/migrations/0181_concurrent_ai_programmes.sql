CREATE INDEX IF NOT EXISTS ppw_active_ai_programmes
 ON ppw_programmes(world_id,promotion_id,started_week_index,programme_id)
 WHERE ai_authored AND status='ACTIVE';

DROP INDEX IF EXISTS ppw_one_active_ai_programme;
