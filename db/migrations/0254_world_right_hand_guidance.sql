-- Keep the account-wide switch. Previously seen briefings apply to existing
-- memberships, while a future membership starts with fresh guidance.
DO $guidance$
BEGIN
 IF NOT EXISTS (
  SELECT FROM pg_attribute WHERE attrelid='ppw_memberships'::regclass
   AND attname='right_hand_guidance_seen' AND NOT attisdropped
 ) THEN
  ALTER TABLE ppw_memberships ADD COLUMN right_hand_guidance_seen jsonb;
  UPDATE ppw_memberships m SET right_hand_guidance_seen=p.right_hand_guidance->'seen'
  FROM ppw_players p WHERE p.player_id=m.player_id
   AND jsonb_typeof(p.right_hand_guidance->'seen')='object';
 END IF;
END
$guidance$;
