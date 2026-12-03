ALTER TABLE ppw_media_plays
 ADD COLUMN IF NOT EXISTS target_hour smallint CHECK(target_hour BETWEEN 0 AND 23);

ALTER TABLE ppw_show_economics
 ADD COLUMN IF NOT EXISTS tv_campaign_delivered boolean,
 ADD COLUMN IF NOT EXISTS tv_campaign_rating_change numeric(3,2)
  CHECK(tv_campaign_rating_change BETWEEN -.10 AND .16);
