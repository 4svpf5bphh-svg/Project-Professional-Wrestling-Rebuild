CREATE TABLE IF NOT EXISTS ppw_dojo_enrolments (
 world_id text NOT NULL,
 promotion_id text NOT NULL,
 person_id text NOT NULL,
 opened_week_index integer NOT NULL CHECK(opened_week_index>=0),
 status text NOT NULL CHECK(status IN ('TRAINING','READY','GRADUATED','ENDED')),
 lessons smallint NOT NULL DEFAULT 0 CHECK(lessons BETWEEN 0 AND 16),
 match_weeks smallint NOT NULL DEFAULT 0 CHECK(match_weeks BETWEEN 0 AND 16),
 last_training_week integer,
 closed_week_index integer,
 PRIMARY KEY(world_id,promotion_id,person_id,opened_week_index),
 FOREIGN KEY(world_id,promotion_id) REFERENCES ppw_promotions(world_id,promotion_id),
 FOREIGN KEY(world_id,person_id) REFERENCES ppw_people(world_id,person_id),
 CHECK((status IN ('GRADUATED','ENDED'))=(closed_week_index IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS ppw_dojo_world_active_place
 ON ppw_dojo_enrolments(world_id,person_id) WHERE status IN ('TRAINING','READY');
CREATE INDEX IF NOT EXISTS ppw_dojo_promotion_active_places
 ON ppw_dojo_enrolments(world_id,promotion_id) WHERE status IN ('TRAINING','READY');
