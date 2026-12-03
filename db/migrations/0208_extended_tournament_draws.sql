ALTER TABLE ppw_tournaments DROP CONSTRAINT IF EXISTS ppw_tournament_format_size,
 ADD CONSTRAINT ppw_tournament_format_size CHECK(
  (format IN ('SINGLES_ELIMINATION','TAG_ELIMINATION') AND entrants_count IN (4,8,16)) OR
  (format='ROUND_ROBIN' AND entrants_count IN (4,6) AND seed_order IS NOT NULL
   AND cardinality(seed_order)=entrants_count) OR
  (format='TWO_BLOCKS' AND entrants_count=8 AND seed_order IS NOT NULL
   AND cardinality(seed_order)=entrants_count)
 );
CREATE TABLE IF NOT EXISTS ppw_tournament_inconclusive_bouts (
 world_id text NOT NULL,
 promotion_id text NOT NULL,
 tournament_id text NOT NULL,
 bout_no smallint NOT NULL,
 show_id text NOT NULL,
 slot_id text NOT NULL,
 PRIMARY KEY(world_id,promotion_id,tournament_id,bout_no,show_id,slot_id),
 FOREIGN KEY(world_id,promotion_id,tournament_id,bout_no)
  REFERENCES ppw_tournament_bouts(world_id,promotion_id,tournament_id,bout_no) ON DELETE CASCADE,
 FOREIGN KEY(world_id,show_id,slot_id)
  REFERENCES ppw_completed_show_matches(world_id,show_id,match_id) ON DELETE CASCADE
);
