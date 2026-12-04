CREATE TABLE IF NOT EXISTS ppw_crowd_following (
 world_id text NOT NULL,
 promotion_id text NOT NULL,
 person_id text NOT NULL,
 context text NOT NULL CHECK(context IN ('MATCH','SEGMENT')),
 week_index integer NOT NULL CHECK(week_index>=0),
 carry double precision NOT NULL CHECK(carry BETWEEN -3 AND 3),
 support double precision NOT NULL CHECK(support BETWEEN 0 AND 1.2),
 resistance double precision NOT NULL CHECK(resistance BETWEEN -1.2 AND 0),
 PRIMARY KEY(world_id,promotion_id,person_id,context),
 FOREIGN KEY(world_id,promotion_id) REFERENCES ppw_promotions(world_id,promotion_id) ON DELETE CASCADE,
 FOREIGN KEY(world_id,person_id) REFERENCES ppw_people(world_id,person_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS ppw_crowd_following_week
 ON ppw_crowd_following(world_id,week_index,promotion_id);
