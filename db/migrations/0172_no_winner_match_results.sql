BEGIN;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '60s';

-- A null win flag records a draw. Existing decisive results keep their flags.
ALTER TABLE ppw_individual_field_career_effects
 ALTER COLUMN actual_winner_side DROP NOT NULL,
 ALTER COLUMN won DROP NOT NULL,
 DROP CONSTRAINT IF EXISTS ppw_individual_career_draw_consistency;
ALTER TABLE ppw_individual_field_career_effects
 ADD CONSTRAINT ppw_individual_career_draw_consistency
 CHECK ((actual_winner_side IS NULL)=(won IS NULL));

ALTER TABLE ppw_tag_match_career_effects
 ALTER COLUMN actual_winner_side DROP NOT NULL,
 ALTER COLUMN won DROP NOT NULL,
 DROP CONSTRAINT IF EXISTS ppw_tag_career_draw_consistency;
ALTER TABLE ppw_tag_match_career_effects
 ADD CONSTRAINT ppw_tag_career_draw_consistency
 CHECK ((actual_winner_side IS NULL)=(won IS NULL));

-- Drawn contests can leave a belt held or vacant, with no title transfer.
ALTER TABLE ppw_championship_contests
 DROP CONSTRAINT ppw_title_contest_one_winner;
ALTER TABLE ppw_championship_contests
 ADD CONSTRAINT ppw_title_contest_one_winner CHECK (
  (winner_person_id IS NOT NULL AND winner_team_id IS NULL
   AND winning_pair_person_ids IS NULL)
  OR (winner_person_id IS NULL AND winner_team_id IS NOT NULL
   AND winning_pair_person_ids IS NULL)
  OR (winner_person_id IS NULL AND winner_team_id IS NULL
   AND title_changed IS FALSE
   AND (winning_pair_person_ids IS NULL OR
    (cardinality(winning_pair_person_ids)=2
     AND winning_pair_person_ids[1] IS NOT NULL
     AND winning_pair_person_ids[2] IS NOT NULL
     AND winning_pair_person_ids[1]<>winning_pair_person_ids[2])))
 );
COMMIT;
