-- Preserve every existing seed, fixture, championship and winner.
ALTER TABLE ppw_tournaments
 ADD COLUMN IF NOT EXISTS format text NOT NULL DEFAULT 'SINGLES_ELIMINATION',
 ADD COLUMN IF NOT EXISTS winner_team_id text,
 ADD COLUMN IF NOT EXISTS seed_order text[],
 ADD COLUMN IF NOT EXISTS completion_bout_no smallint CHECK(completion_bout_no BETWEEN 1 AND 15);

ALTER TABLE ppw_tournaments
 DROP CONSTRAINT IF EXISTS ppw_tournaments_check,
 DROP CONSTRAINT IF EXISTS ppw_tournaments_entrants_count_check,
 DROP CONSTRAINT IF EXISTS ppw_tournament_format_size,
 DROP CONSTRAINT IF EXISTS ppw_tournament_certified_winner,
 DROP CONSTRAINT IF EXISTS ppw_tournament_winning_team,
 ADD CONSTRAINT ppw_tournament_winning_team FOREIGN KEY(world_id,winner_team_id)
  REFERENCES ppw_tag_teams(world_id,team_id),
 ADD CONSTRAINT ppw_tournament_format_size CHECK(
  (format IN ('SINGLES_ELIMINATION','TAG_ELIMINATION') AND entrants_count IN (4,8)) OR
  (format='ROUND_ROBIN' AND entrants_count IN (4,6) AND seed_order IS NOT NULL
   AND cardinality(seed_order)=entrants_count)),
 ADD CONSTRAINT ppw_tournament_certified_winner CHECK(
  (status='COMPLETE')=(winner_person_id IS NOT NULL OR winner_team_id IS NOT NULL)
  AND (CASE WHEN format='TAG_ELIMINATION' THEN winner_person_id IS NULL ELSE winner_team_id IS NULL END));

CREATE INDEX IF NOT EXISTS ppw_tournament_archive_order
 ON ppw_tournaments (world_id,promotion_id,(CASE WHEN status='ACTIVE' THEN 0 ELSE 1 END),
  created_week_index DESC,tournament_id);

ALTER TABLE ppw_tournament_bouts
 ADD COLUMN IF NOT EXISTS team_a text,
 ADD COLUMN IF NOT EXISTS team_b text,
 ADD COLUMN IF NOT EXISTS winner_team_id text,
 ADD COLUMN IF NOT EXISTS round_no smallint CHECK(round_no BETWEEN 1 AND 5),
 ADD COLUMN IF NOT EXISTS no_contest boolean NOT NULL DEFAULT false;

ALTER TABLE ppw_tournament_bouts
 DROP CONSTRAINT IF EXISTS ppw_tournament_bouts_check2,
 DROP CONSTRAINT IF EXISTS ppw_tournament_bouts_bout_no_check,
 DROP CONSTRAINT IF EXISTS ppw_tournament_contest_identity,
 DROP CONSTRAINT IF EXISTS ppw_tournament_contest_result,
 DROP CONSTRAINT IF EXISTS ppw_tournament_bout_team_a,
 DROP CONSTRAINT IF EXISTS ppw_tournament_bout_team_b,
 ADD CONSTRAINT ppw_tournament_bouts_bout_no_check CHECK(bout_no BETWEEN 1 AND 15),
 ADD CONSTRAINT ppw_tournament_bout_team_a FOREIGN KEY(world_id,team_a)
  REFERENCES ppw_tag_teams(world_id,team_id),
 ADD CONSTRAINT ppw_tournament_bout_team_b FOREIGN KEY(world_id,team_b)
  REFERENCES ppw_tag_teams(world_id,team_id),
 ADD CONSTRAINT ppw_tournament_contest_identity CHECK(
  (team_a IS NULL OR person_a IS NULL) AND (team_b IS NULL OR person_b IS NULL)
  AND (team_a IS NULL OR team_b IS NULL OR team_a<>team_b)),
 ADD CONSTRAINT ppw_tournament_contest_result CHECK(
  (resolved_week_index IS NOT NULL OR
   (winner_person_id IS NULL AND winner_team_id IS NULL AND NOT no_contest))
  AND (winner_person_id IS NULL OR
   (person_a IS NOT NULL AND person_b IS NOT NULL AND winner_person_id IN (person_a,person_b)))
  AND (winner_team_id IS NULL OR
   (team_a IS NOT NULL AND team_b IS NOT NULL AND winner_team_id IN (team_a,team_b)))
  AND (resolved_week_index IS NULL OR
   ((winner_person_id IS NOT NULL OR winner_team_id IS NOT NULL) AND NOT no_contest)
   OR (round_no IS NOT NULL AND winner_person_id IS NULL AND winner_team_id IS NULL)));
