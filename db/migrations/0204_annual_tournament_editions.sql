-- Only explicitly annual draws participate in the new series ledger.
ALTER TABLE ppw_tournaments
 ADD COLUMN IF NOT EXISTS annual_series_id text,
 ADD COLUMN IF NOT EXISTS edition_year integer,
 ADD COLUMN IF NOT EXISTS edition_prestige numeric(5,2),
 ADD COLUMN IF NOT EXISTS contract_prize boolean NOT NULL DEFAULT false,
 ADD COLUMN IF NOT EXISTS opportunity_expires_week integer,
 ADD COLUMN IF NOT EXISTS opportunity_redeemed_show_id text,
 ADD COLUMN IF NOT EXISTS opportunity_redeemed_slot_id text;

CREATE UNIQUE INDEX IF NOT EXISTS ppw_tournament_series_one_edition_per_year
 ON ppw_tournaments(world_id,promotion_id,annual_series_id,edition_year)
 WHERE annual_series_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ppw_tournament_series_prestige
 ON ppw_tournaments(world_id,promotion_id,annual_series_id,edition_year DESC)
 WHERE annual_series_id IS NOT NULL AND edition_prestige IS NOT NULL;
CREATE INDEX IF NOT EXISTS ppw_unspent_tournament_title_opportunity
 ON ppw_tournaments(world_id,promotion_id,opportunity_expires_week)
 WHERE contract_prize AND opportunity_redeemed_show_id IS NULL;

DO $$
BEGIN
 IF NOT EXISTS(SELECT FROM pg_constraint
  WHERE conrelid='ppw_tournaments'::regclass AND conname='ppw_tournament_edition_data') THEN
  ALTER TABLE ppw_tournaments ADD CONSTRAINT ppw_tournament_edition_data CHECK(
   (annual_series_id IS NULL)=(edition_year IS NULL)
   AND (edition_year IS NULL OR edition_year=created_week_index/52+1)
   AND (edition_prestige IS NULL OR (edition_prestige BETWEEN 0 AND 100 AND annual_series_id IS NOT NULL))
   AND (NOT contract_prize OR (championship_id IS NOT NULL AND format<>'TAG_ELIMINATION'
    AND interim_prize_opened_week IS NULL))
   AND (opportunity_expires_week IS NULL OR (contract_prize AND status='COMPLETE'
    AND winner_person_id IS NOT NULL AND opportunity_expires_week>=created_week_index))
   AND (opportunity_redeemed_show_id IS NULL)=(opportunity_redeemed_slot_id IS NULL)
   AND (opportunity_redeemed_show_id IS NULL OR opportunity_expires_week IS NOT NULL));
 END IF;
 IF NOT EXISTS(SELECT FROM pg_constraint
  WHERE conrelid='ppw_tournaments'::regclass AND conname='ppw_tournament_opportunity_redemption') THEN
  ALTER TABLE ppw_tournaments ADD CONSTRAINT ppw_tournament_opportunity_redemption
   FOREIGN KEY(world_id,opportunity_redeemed_show_id,opportunity_redeemed_slot_id)
   REFERENCES ppw_completed_show_matches(world_id,show_id,match_id);
 END IF;
END $$;
