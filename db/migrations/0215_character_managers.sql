CREATE TABLE IF NOT EXISTS ppw_character_managers (
 world_id text NOT NULL,
 promotion_id text NOT NULL,
 client_id text NOT NULL,
 manager_id text NOT NULL,
 assigned_week_index integer NOT NULL CHECK(assigned_week_index>=0),
 CHECK(client_id<>manager_id),
 PRIMARY KEY(world_id,promotion_id,client_id),
 FOREIGN KEY(world_id,promotion_id) REFERENCES ppw_promotions(world_id,promotion_id) ON DELETE CASCADE,
 FOREIGN KEY(world_id,client_id) REFERENCES ppw_people(world_id,person_id) ON DELETE CASCADE,
 FOREIGN KEY(world_id,manager_id) REFERENCES ppw_people(world_id,person_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS ppw_character_managers_clients
 ON ppw_character_managers(world_id,promotion_id,manager_id,client_id);
