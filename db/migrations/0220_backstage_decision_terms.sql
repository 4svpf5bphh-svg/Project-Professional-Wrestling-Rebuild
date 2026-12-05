-- Existing offers retain their original terms. Publish new terms prospectively.
ALTER TABLE ppw_backstage_curveballs
 ADD COLUMN IF NOT EXISTS terms_version smallint NOT NULL DEFAULT 1 CHECK (terms_version IN (1,2)),
 ADD COLUMN IF NOT EXISTS discipline_repeats smallint NOT NULL DEFAULT 0 CHECK (discipline_repeats BETWEEN 0 AND 2),
 ADD COLUMN IF NOT EXISTS reaction_reason text CHECK (reaction_reason IN (
  'BOOKING_PROMISE','PROMISE_STRAIN','EMERGING_PROFILE','ESTABLISHED_PROFILE','MENTORSHIP','LOYALTY','RECOVERY'));

ALTER TABLE ppw_backstage_curveballs DROP CONSTRAINT IF EXISTS ppw_curveball_fine_check;
ALTER TABLE ppw_backstage_curveballs ADD CONSTRAINT ppw_curveball_fine_check CHECK (
 (fine_contract_id IS NULL AND fine_amount IS NULL AND fine_settled_amount IS NULL
  AND (kind<>'WELLNESS' OR terms_version=2))
 OR (kind='WELLNESS' AND fine_contract_id IS NOT NULL AND fine_amount IS NOT NULL
  AND fine_amount BETWEEN 1 AND CASE WHEN terms_version=1 THEN 250 ELSE 5000 END
  AND (fine_settled_amount IS NULL OR (status='DECLINED' AND fine_settled_amount BETWEEN 0 AND fine_amount)))
);

ALTER TABLE ppw_backstage_curveballs DROP CONSTRAINT IF EXISTS ppw_curveball_delivery_check;
ALTER TABLE ppw_backstage_curveballs ADD CONSTRAINT ppw_curveball_delivery_check CHECK (
 (delivery_show_id IS NOT NULL AND status='DELIVERED')
 OR (delivery_show_id IS NULL AND (status<>'DELIVERED'
  OR (kind='MEDIA_APPEARANCE' AND response IS NOT DISTINCT FROM 'COMMIT')
  OR (kind='WELLNESS' AND terms_version=2 AND response IS NOT DISTINCT FROM 'COMMIT')))
);
