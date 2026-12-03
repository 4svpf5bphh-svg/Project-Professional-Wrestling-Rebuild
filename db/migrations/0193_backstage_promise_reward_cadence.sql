-- Keep reward lookups proportional to a wrestler's recent fulfilled promises.
CREATE INDEX IF NOT EXISTS ppw_backstage_kept_promise_rewards
 ON ppw_backstage_requests(world_id,person_id,settled_week_index DESC,promotion_id)
 WHERE status='FULFILLED' AND trust_delta>0;
