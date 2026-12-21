-- Private storage for mystery attacks so the real attacker stays hidden from
-- Results, commentary, News, Wire and rival views until a certified reveal airs.
CREATE TABLE IF NOT EXISTS ppw_rivalry_mystery_attacks (
 world_id text NOT NULL,
 promotion_id text NOT NULL,
 attack_show_id text NOT NULL,
 attack_slot_id text NOT NULL,
 attack_week_index integer NOT NULL CHECK (attack_week_index>=0),
 programme_id text NULL,
 attacker_person_id text NOT NULL,
 victim_person_id text NOT NULL,
 revealed_show_id text NULL,
 revealed_slot_id text NULL,
 revealed_week_index integer NULL CHECK (revealed_week_index IS NULL OR revealed_week_index>=attack_week_index),
 reveal_bonus integer NULL CHECK (reveal_bonus IS NULL OR reveal_bonus BETWEEN 0 AND 12),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (world_id,promotion_id,attack_show_id,attack_slot_id),
 FOREIGN KEY (world_id,promotion_id) REFERENCES ppw_promotions(world_id,promotion_id),
 FOREIGN KEY (world_id,attack_show_id) REFERENCES ppw_completed_shows(world_id,show_id),
 FOREIGN KEY (world_id,attacker_person_id) REFERENCES ppw_people(world_id,person_id),
 FOREIGN KEY (world_id,victim_person_id) REFERENCES ppw_people(world_id,person_id)
);
CREATE INDEX IF NOT EXISTS ppw_mystery_attacks_open ON ppw_rivalry_mystery_attacks
 (world_id,promotion_id,attacker_person_id,victim_person_id)
 WHERE revealed_show_id IS NULL;

CREATE INDEX IF NOT EXISTS ppw_mystery_attacks_programme ON ppw_rivalry_mystery_attacks
 (world_id,promotion_id,programme_id) WHERE programme_id IS NOT NULL;
