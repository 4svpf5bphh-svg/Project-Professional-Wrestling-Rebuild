ALTER TABLE ppw_tournaments ADD COLUMN IF NOT EXISTS interim_prize_opened_week integer
 CHECK(interim_prize_opened_week IS NULL OR
  (interim_prize_opened_week>=0 AND championship_id IS NOT NULL AND format<>'ROUND_ROBIN'));

ALTER TABLE ppw_championship_contests ADD COLUMN IF NOT EXISTS unification_defences smallint
 CHECK(unification_defences IS NULL OR
  (unification_defences BETWEEN 0 AND 3 AND contest_kind='UNIFICATION'));

ALTER TABLE ppw_championships ADD COLUMN IF NOT EXISTS defence_exempt_weeks integer
 NOT NULL DEFAULT 0 CHECK(defence_exempt_weeks>=0);
