BEGIN;
CREATE TABLE IF NOT EXISTS ppw_programme_blueprint_changes (
 world_id text NOT NULL,
 promotion_id text NOT NULL,
 programme_id text NOT NULL,
 tenure_id uuid NOT NULL,
 world_revision bigint NOT NULL,
 week_index integer NOT NULL CHECK(week_index>=0),
 from_blueprint_id text NOT NULL,
 to_blueprint_id text NOT NULL CHECK(to_blueprint_id<>from_blueprint_id),
 PRIMARY KEY(world_id,promotion_id,programme_id,tenure_id,world_revision),
 FOREIGN KEY(world_id,promotion_id,programme_id)
  REFERENCES ppw_programmes(world_id,promotion_id,programme_id) ON DELETE CASCADE
);
COMMIT;
