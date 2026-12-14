BEGIN;

CREATE TABLE IF NOT EXISTS ppw_world_lifecycle (
 world_id text PRIMARY KEY REFERENCES ppw_worlds(world_id) ON DELETE CASCADE,
 owner_id text
);

-- Existing lifecycle records imply mandatory enforcement. Bind the owner
-- from validated host configuration on first managed startup.
INSERT INTO ppw_world_lifecycle(world_id)
 SELECT world_id FROM ppw_world_admission_policy
 UNION SELECT world_id FROM ppw_world_access
ON CONFLICT DO NOTHING;

-- Written independently of the World lock. A foreign key to ppw_worlds
-- would make the first suspension wait behind the simulation's row lock.
-- The service verifies the World and account before writing this ledger.
CREATE TABLE IF NOT EXISTS ppw_account_suspensions (
 world_id text NOT NULL,
 player_id text NOT NULL,
 suspended_generation integer NOT NULL CHECK (suspended_generation>=0),
 reserved_promotion_id text,
 transfer_pending boolean NOT NULL DEFAULT true,
 suspended_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY (world_id,player_id)
);
CREATE INDEX IF NOT EXISTS ppw_pending_handover
 ON ppw_account_suspensions(world_id,player_id) WHERE transfer_pending;
CREATE INDEX IF NOT EXISTS ppw_reserved_promotion_handover
 ON ppw_account_suspensions(world_id,reserved_promotion_id) WHERE transfer_pending;

ALTER TABLE ppw_promotion_controls ADD COLUMN IF NOT EXISTS tenure_id uuid NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE ppw_command_receipts ADD COLUMN IF NOT EXISTS actor_generation integer;
ALTER TABLE ppw_command_receipts ADD COLUMN IF NOT EXISTS actor_tenure uuid;


CREATE TABLE IF NOT EXISTS ppw_retired_sessions (
 world_id text NOT NULL,
 player_id text NOT NULL,
 session_id text NOT NULL,
 expires_at timestamptz NOT NULL,
 PRIMARY KEY(world_id,player_id,session_id)
);
CREATE INDEX IF NOT EXISTS ppw_retired_sessions_expiry ON ppw_retired_sessions(expires_at);

-- Volatile so the post-lock check uses a fresh snapshot. Inline read paths
-- can check access in their existing SQL statement without a round trip.
CREATE OR REPLACE FUNCTION ppw_host_access(wid text,pid text,input_generation integer,
 configured boolean,session_key text,lock_account boolean DEFAULT false)
RETURNS TABLE(valid boolean,managed boolean,owner_id text,promotion_id text,tenure_id uuid)
LANGUAGE plpgsql VOLATILE AS $$
BEGIN
 IF lock_account THEN
  PERFORM pg_advisory_xact_lock(hashtextextended('ppw-world-access:'||jsonb_build_array(wid,pid)::text,0));
 END IF;
 RETURN QUERY
 SELECT (CASE WHEN input_generation=0 AND configured THEN a.status IS NULL
      AND s.player_id IS NULL AND m.status IS DISTINCT FROM 'INACTIVE'
    ELSE a.status='ACTIVE' AND a.generation=input_generation
      AND (s.player_id IS NULL OR (NOT s.transfer_pending AND s.suspended_generation<input_generation))
    END AND NOT EXISTS(SELECT FROM ppw_retired_sessions ended
     WHERE ended.world_id=wid AND ended.player_id=pid AND ended.session_id=session_key
      AND ended.expires_at>clock_timestamp())),
    policy.world_id IS NOT NULL,policy.owner_id,c.promotion_id,c.tenure_id
 FROM ppw_worlds w
 LEFT JOIN ppw_world_lifecycle policy USING(world_id)
 LEFT JOIN ppw_world_access a ON a.world_id=w.world_id AND a.player_id=pid
 LEFT JOIN ppw_account_suspensions s ON s.world_id=w.world_id AND s.player_id=pid
 LEFT JOIN ppw_memberships m ON m.world_id=w.world_id AND m.player_id=pid
 LEFT JOIN ppw_promotion_controls c ON c.world_id=w.world_id AND c.player_id=pid AND c.active
 WHERE w.world_id=wid;
END
$$;

COMMIT;
