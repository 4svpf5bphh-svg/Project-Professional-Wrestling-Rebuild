-- Allow up to five public stories, including independently accepted fields
-- with JSON escaping and UTF-8 characters. The maximum-shaped edition has 5
-- headlines and articles, 17 fan fields, up to 2 verified speakers and 5
-- public keys. Existing editions retain their stored content.
ALTER TABLE ppw_weekly_world_editorial
 DROP CONSTRAINT ppw_weekly_world_editorial_check,
 ADD CONSTRAINT ppw_weekly_world_editorial_check CHECK(
 (state='READY' AND copy_json IS NOT NULL AND jsonb_typeof(copy_json)='object'
  AND octet_length(copy_json::text)<=28000)
 OR (state<>'READY' AND copy_json IS NULL)
);
