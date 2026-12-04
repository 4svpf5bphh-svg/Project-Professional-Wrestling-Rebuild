ALTER TABLE ppw_backstage_curveballs DROP CONSTRAINT IF EXISTS ppw_curveball_kind_check;
ALTER TABLE ppw_backstage_curveballs ADD CONSTRAINT ppw_curveball_kind_check CHECK
 (kind IN ('CHANT','MENTOR','SPONSOR_OFFER','SPONSOR_CONFLICT','AVAILABILITY','TENSION',
 'TRAVEL','WELLNESS','TAG_BREAKOUT','MIC_BREAKOUT','HEEL_BUZZ','VETERAN_OFFER','MEDIA_APPEARANCE'));

ALTER TABLE ppw_backstage_curveballs ADD COLUMN IF NOT EXISTS offered_amount integer CHECK(offered_amount BETWEEN 0 AND 7500),
 ADD COLUMN IF NOT EXISTS response text CHECK(response IN ('COMMIT','PASS','NEGOTIATE'));

-- Outside filming can be delivered in a dark week. All in-ring and broadcast
-- deliveries still require their original canonical completed show.
DO $$
DECLARE chk record;
BEGIN
 FOR chk IN SELECT conname FROM pg_constraint
 WHERE conrelid='ppw_backstage_curveballs'::regclass AND contype='c'
  AND pg_get_constraintdef(oid) LIKE '%delivery_show_id%'
 LOOP
  EXECUTE format('ALTER TABLE ppw_backstage_curveballs DROP CONSTRAINT %I',chk.conname);
 END LOOP;
END $$;
ALTER TABLE ppw_backstage_curveballs ADD CONSTRAINT ppw_curveball_delivery_check CHECK
 ((delivery_show_id IS NOT NULL AND status='DELIVERED') OR
  (delivery_show_id IS NULL AND (status<>'DELIVERED' OR (kind='MEDIA_APPEARANCE' AND response IS NOT DISTINCT FROM 'COMMIT'))));

CREATE INDEX IF NOT EXISTS ppw_curveball_media_availability
 ON ppw_backstage_curveballs(world_id,opened_week_index,person_id)
 WHERE kind='MEDIA_APPEARANCE' AND response='COMMIT';
