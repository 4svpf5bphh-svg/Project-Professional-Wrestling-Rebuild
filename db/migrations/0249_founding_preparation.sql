BEGIN;
SET LOCAL lock_timeout = '3s';

-- NULL is the ordinary competitive clock. No backfill of saved Worlds.
ALTER TABLE ppw_worlds ADD COLUMN IF NOT EXISTS preparation_week smallint
 CHECK (preparation_week IS NULL OR (preparation_week IN (1,2) AND year=1 AND week=1 AND phase='OPEN'));

CREATE TABLE IF NOT EXISTS ppw_founding_promotions (
 world_id text NOT NULL,
 promotion_id text NOT NULL,
 grants jsonb NOT NULL CHECK (jsonb_array_length(grants)=16),
 recruitment_bonus bigint NOT NULL CHECK (recruitment_bonus>=0),
 guests jsonb NOT NULL CHECK (jsonb_array_length(guests)=4),
 player_id text,
 tenure_id uuid,
 guest_id text,
 PRIMARY KEY(world_id,promotion_id),
 UNIQUE(world_id,player_id),
 UNIQUE(world_id,guest_id),
 FOREIGN KEY(world_id,promotion_id) REFERENCES ppw_promotions(world_id,promotion_id) ON DELETE CASCADE,
 CHECK ((player_id IS NULL)=(tenure_id IS NULL)),
 CHECK (guest_id IS NULL OR tenure_id IS NOT NULL)
);

-- Private copies, one bounded thumbnail per slot, replaced in place.
CREATE TABLE IF NOT EXISTS ppw_private_portraits (
 world_id text NOT NULL,
 promotion_id text NOT NULL,
 slot smallint NOT NULL CHECK (slot BETWEEN 1 AND 16),
 person_id text NOT NULL,
 tenure_id uuid NOT NULL,
 image bytea NOT NULL CHECK (octet_length(image) BETWEEN 1 AND 49152),
 PRIMARY KEY(world_id,promotion_id,slot),
 UNIQUE(world_id,promotion_id,person_id),
 FOREIGN KEY(world_id,promotion_id) REFERENCES ppw_promotions(world_id,promotion_id) ON DELETE CASCADE,
 FOREIGN KEY(world_id,person_id) REFERENCES ppw_people(world_id,person_id) ON DELETE CASCADE
);
COMMIT;
