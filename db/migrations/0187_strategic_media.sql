CREATE TABLE IF NOT EXISTS ppw_media_plays (
 world_id text NOT NULL,
 promotion_id text NOT NULL,
 played_week integer NOT NULL CHECK(played_week>=0),
 due_week integer NOT NULL CHECK(due_week BETWEEN played_week AND played_week+1),
 kind text NOT NULL CHECK(kind IN ('SURPRISE','CHALLENGE','MISDIRECTION','PUBLIC_RECORD')),
 person_a text,
 person_b text,
 evidence_show text,
 outcome text CHECK(outcome IN ('DELIVERED','MISSED','SUBSTANTIATED','MISDIRECTED','EXPOSED')),
 effect_week integer,
 demand_effect smallint CHECK(demand_effect BETWEEN -3 AND 3),
 PRIMARY KEY(world_id,promotion_id,played_week),
 FOREIGN KEY(world_id,promotion_id) REFERENCES ppw_promotions(world_id,promotion_id) ON DELETE CASCADE,
 CHECK((outcome IS NULL)=(effect_week IS NULL) AND (outcome IS NULL)=(demand_effect IS NULL))
);
CREATE INDEX IF NOT EXISTS ppw_media_plays_due
 ON ppw_media_plays(world_id,due_week) WHERE outcome IS NULL;
CREATE INDEX IF NOT EXISTS ppw_media_plays_demand
 ON ppw_media_plays(world_id,promotion_id,effect_week) WHERE demand_effect<>0;
CREATE UNIQUE INDEX IF NOT EXISTS ppw_media_plays_public_source
 ON ppw_media_plays(world_id,promotion_id,evidence_show) WHERE evidence_show IS NOT NULL;

CREATE TABLE IF NOT EXISTS ppw_press_reactions (
 world_id text NOT NULL,
 show_id text NOT NULL,
 promotion_id text NOT NULL,
 question_id text NOT NULL,
 effect_week integer NOT NULL,
 demand_effect smallint NOT NULL CHECK(demand_effect BETWEEN -1 AND 1),
 PRIMARY KEY(world_id,show_id,promotion_id,question_id),
 FOREIGN KEY(world_id,show_id) REFERENCES ppw_completed_shows(world_id,show_id) ON DELETE CASCADE,
 FOREIGN KEY(world_id,promotion_id) REFERENCES ppw_promotions(world_id,promotion_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS ppw_press_reactions_demand
 ON ppw_press_reactions(world_id,promotion_id,effect_week);
