-- An attachment belongs to a confirmed annual edition until its card exists.
-- The poster object itself remains in the existing upload and cleanup ledger.
CREATE TABLE IF NOT EXISTS ppw_annual_ppv_posters (
 world_id text NOT NULL,
 promotion_id text NOT NULL,
 year integer NOT NULL CHECK (year BETWEEN 1 AND 10000),
 week integer NOT NULL CHECK (week BETWEEN 1 AND 52),
 series_id text NOT NULL,
 show_id text NOT NULL,
 asset_id uuid NOT NULL,
 PRIMARY KEY (world_id,promotion_id,year,week,series_id),
 UNIQUE (world_id,show_id),
 FOREIGN KEY (world_id,promotion_id) REFERENCES ppw_promotions(world_id,promotion_id) ON DELETE CASCADE,
 FOREIGN KEY (world_id,show_id,asset_id) REFERENCES ppw_ppv_poster_assets(world_id,show_id,asset_id)
);

CREATE OR REPLACE FUNCTION ppw_bind_confirmed_ppv_poster() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
 artwork record;
BEGIN
 IF NEW.custom_poster_id IS NOT NULL THEN RETURN NEW; END IF;
 DELETE FROM ppw_annual_ppv_posters
 WHERE world_id=NEW.world_id AND promotion_id=NEW.promotion_id
  AND year=NEW.year AND week=NEW.week AND series_id=NEW.show_series_id
 RETURNING show_id,asset_id INTO artwork;
 IF FOUND THEN
  UPDATE ppw_ppv_poster_assets SET show_id=NEW.draft_id
  WHERE world_id=NEW.world_id AND show_id=artwork.show_id AND asset_id=artwork.asset_id
   AND state='ATTACHED';
  IF NOT FOUND THEN RAISE EXCEPTION 'Confirmed PPV artwork is inconsistent'; END IF;
  NEW.custom_poster_id:=artwork.asset_id;
 END IF;
 RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS ppw_bind_annual_poster ON ppw_booking_drafts;
CREATE TRIGGER ppw_bind_annual_poster
 BEFORE INSERT OR UPDATE OF year,week,show_series_id,status ON ppw_booking_drafts
 FOR EACH ROW WHEN (NEW.booking_class='PREMIUM' AND NEW.show_series_id IS NOT NULL
  AND NEW.status IN ('DRAFT','SUBMITTED'))
 EXECUTE FUNCTION ppw_bind_confirmed_ppv_poster();

CREATE OR REPLACE FUNCTION ppw_queue_removed_annual_poster() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
 remaining jsonb:='[]'::jsonb;
BEGIN
 IF TG_OP='UPDATE' THEN remaining:=NEW.events; END IF;
 WITH removed AS (
  DELETE FROM ppw_annual_ppv_posters artwork WHERE artwork.world_id=OLD.world_id
   AND artwork.promotion_id=OLD.promotion_id AND artwork.year=OLD.year
   AND NOT remaining @> jsonb_build_array(jsonb_build_object('week',artwork.week,'seriesId',artwork.series_id))
   RETURNING world_id,show_id,asset_id
 )
 UPDATE ppw_ppv_poster_assets asset SET state='QUEUED',cleanup_after=clock_timestamp()
 FROM removed WHERE (asset.world_id,asset.show_id,asset.asset_id)=
  (removed.world_id,removed.show_id,removed.asset_id) AND asset.state='ATTACHED';
 RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS ppw_queue_annual_posters ON ppw_annual_premium_plans;
CREATE TRIGGER ppw_queue_annual_posters AFTER UPDATE OF events OR DELETE ON ppw_annual_premium_plans
 FOR EACH ROW EXECUTE FUNCTION ppw_queue_removed_annual_poster();
