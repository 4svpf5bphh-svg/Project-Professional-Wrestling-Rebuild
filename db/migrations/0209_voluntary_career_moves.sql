CREATE TABLE IF NOT EXISTS ppw_career_moves (
 world_id text NOT NULL,
 player_id text NOT NULL,
 offered_year integer NOT NULL CHECK(offered_year>=2),
 accepted_week smallint NOT NULL CHECK(accepted_week BETWEEN 1 AND 8),
 old_promotion_id text NOT NULL,
 new_promotion_id text NOT NULL,
 PRIMARY KEY(world_id,player_id,offered_year),
 FOREIGN KEY(world_id,player_id) REFERENCES ppw_memberships(world_id,player_id),
 FOREIGN KEY(world_id,old_promotion_id) REFERENCES ppw_promotions(world_id,promotion_id),
 FOREIGN KEY(world_id,new_promotion_id) REFERENCES ppw_promotions(world_id,promotion_id),
 CHECK(old_promotion_id<>new_promotion_id)
);
