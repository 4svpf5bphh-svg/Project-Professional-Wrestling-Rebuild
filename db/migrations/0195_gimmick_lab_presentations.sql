-- A new character or an authored turn earns at most one launch read.
CREATE TABLE IF NOT EXISTS ppw_gimmick_presentations (
 world_id text NOT NULL,
 person_id text NOT NULL,
 presentation_id text NOT NULL,
 promotion_id text NOT NULL,
 show_id text NOT NULL,
 slot_id text NOT NULL,
 week_index integer NOT NULL CHECK (week_index>=0),
 kind text NOT NULL CHECK (kind IN ('REPACKAGE','TURN')),
 crowd_response double precision NOT NULL CHECK (crowd_response BETWEEN 0 AND 100),
 outcome text NOT NULL CHECK (outcome IN ('CONNECTED','MIXED','COOL')),
 PRIMARY KEY (world_id,person_id,presentation_id),
 FOREIGN KEY (world_id,person_id) REFERENCES ppw_people(world_id,person_id),
 FOREIGN KEY (world_id,promotion_id) REFERENCES ppw_promotions(world_id,promotion_id),
 FOREIGN KEY (world_id,show_id,slot_id) REFERENCES ppw_completed_show_segments(world_id,show_id,slot_id)
);
CREATE INDEX IF NOT EXISTS ppw_gimmick_presentations_recent
 ON ppw_gimmick_presentations(world_id,person_id,week_index DESC,promotion_id);
