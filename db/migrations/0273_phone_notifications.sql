-- MPR15 batch 2: optional phone notifications. A player adds a device with a
-- tap and removes it the same way. Sends are recorded so none goes out twice.
BEGIN;
SET LOCAL lock_timeout = '3s';
CREATE TABLE IF NOT EXISTS ppw_push_devices (
 world_id text NOT NULL,
 player_id text NOT NULL,
 endpoint text NOT NULL CHECK(length(endpoint) BETWEEN 20 AND 1000),
 p256dh text NOT NULL CHECK(length(p256dh) BETWEEN 80 AND 100),
 auth text NOT NULL CHECK(length(auth) BETWEEN 16 AND 40),
 added_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(world_id,endpoint),
 FOREIGN KEY(world_id,player_id) REFERENCES ppw_memberships(world_id,player_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS ppw_push_devices_player ON ppw_push_devices(world_id,player_id);
CREATE TABLE IF NOT EXISTS ppw_push_sends (
 world_id text NOT NULL REFERENCES ppw_worlds(world_id) ON DELETE CASCADE,
 send_key text NOT NULL CHECK(length(send_key) BETWEEN 1 AND 300),
 sent_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(world_id,send_key)
);
COMMIT;
