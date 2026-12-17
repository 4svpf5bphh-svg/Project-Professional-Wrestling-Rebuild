BEGIN;
SET LOCAL lock_timeout = '3s';

ALTER TABLE ppw_players ADD COLUMN IF NOT EXISTS right_hand_guidance jsonb
 CHECK (right_hand_guidance IS NULL OR
  (jsonb_typeof(right_hand_guidance)='object' AND octet_length(right_hand_guidance::text)<=2048));

COMMIT;
