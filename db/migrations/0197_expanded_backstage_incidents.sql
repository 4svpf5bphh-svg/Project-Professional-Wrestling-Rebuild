-- Extend existing private incident receipts. PC2 remains unreleased.
DO $$
DECLARE chk record;
BEGIN
 FOR chk IN SELECT conname FROM pg_constraint
 WHERE conrelid='ppw_backstage_curveballs'::regclass AND contype='c'
  AND pg_get_constraintdef(oid) LIKE '%MENTOR%' AND pg_get_constraintdef(oid) LIKE '%TENSION%'
 LOOP
  EXECUTE format('ALTER TABLE ppw_backstage_curveballs DROP CONSTRAINT %I',chk.conname);
 END LOOP;
END $$;
ALTER TABLE ppw_backstage_curveballs ADD CONSTRAINT ppw_curveball_kind_check CHECK
 (kind IN ('CHANT','MENTOR','SPONSOR_OFFER','SPONSOR_CONFLICT','AVAILABILITY','TENSION',
 'TRAVEL','WELLNESS','TAG_BREAKOUT','MIC_BREAKOUT','HEEL_BUZZ','VETERAN_OFFER'));
ALTER TABLE ppw_backstage_curveballs ADD CONSTRAINT ppw_curveball_partner_check CHECK
 ((kind IN ('MENTOR','TENSION','TAG_BREAKOUT','VETERAN_OFFER'))=(partner_id IS NOT NULL));
ALTER TABLE ppw_backstage_curveballs ADD COLUMN IF NOT EXISTS fine_contract_id text,
 ADD COLUMN IF NOT EXISTS fine_amount integer,
 ADD COLUMN IF NOT EXISTS fine_settled_amount integer;
ALTER TABLE ppw_backstage_curveballs DROP CONSTRAINT IF EXISTS ppw_curveball_fine_check;
ALTER TABLE ppw_backstage_curveballs ADD CONSTRAINT ppw_curveball_fine_check CHECK
 ((kind='WELLNESS' AND fine_contract_id IS NOT NULL AND fine_amount IS NOT NULL AND fine_amount BETWEEN 1 AND 250
  AND (fine_settled_amount IS NULL OR (status='DECLINED' AND fine_settled_amount BETWEEN 0 AND fine_amount)))
 OR (kind<>'WELLNESS' AND fine_contract_id IS NULL AND fine_amount IS NULL AND fine_settled_amount IS NULL));
CREATE INDEX IF NOT EXISTS ppw_curveball_person_incidents ON ppw_backstage_curveballs(world_id,person_id,opened_week_index)
 WHERE kind IN ('TRAVEL','WELLNESS');
CREATE INDEX IF NOT EXISTS ppw_curveball_world_incidents ON ppw_backstage_curveballs(world_id,opened_week_index)
 WHERE kind IN ('TRAVEL','WELLNESS');
