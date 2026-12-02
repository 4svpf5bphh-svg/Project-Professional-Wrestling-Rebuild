ALTER TABLE ppw_promotions
 ADD COLUMN IF NOT EXISTS administration_loss_weeks smallint NOT NULL DEFAULT 0 CHECK(administration_loss_weeks BETWEEN 0 AND 6),
 ADD COLUMN IF NOT EXISTS administration_recovery_weeks smallint NOT NULL DEFAULT 0 CHECK(administration_recovery_weeks BETWEEN 0 AND 3),
 ADD COLUMN IF NOT EXISTS administration_since_week integer CHECK(administration_since_week>=0),
 ADD COLUMN IF NOT EXISTS administration_assessed_week integer CHECK(administration_assessed_week>=0);
