-- Public attribution is stable across rebrands and carries no sign-in ID.
ALTER TABLE ppw_promotion_controls ADD COLUMN IF NOT EXISTS public_owner_id uuid NOT NULL DEFAULT gen_random_uuid();

CREATE TABLE IF NOT EXISTS ppw_promoter_statements(
 world_id text NOT NULL REFERENCES ppw_worlds(world_id) ON DELETE CASCADE,
 statement_id text NOT NULL,
 year integer NOT NULL CHECK(year>0),
 week integer NOT NULL CHECK(week BETWEEN 1 AND 52),
 promotion_id text NOT NULL,
 author_player_id text,
 state text NOT NULL CHECK(state IN ('PENDING','PUBLISHED','EXPIRED')),
 statement jsonb NOT NULL CHECK(jsonb_typeof(statement)='object' AND octet_length(statement::text)<=3600),
 PRIMARY KEY(world_id,statement_id),
 CHECK(state='PUBLISHED' OR author_player_id IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS ppw_promoter_public_editions
 ON ppw_promoter_statements(world_id,year DESC,week DESC,statement_id) WHERE state='PUBLISHED';
CREATE INDEX IF NOT EXISTS ppw_promoter_public_reply
 ON ppw_promoter_statements(world_id,(statement#>>'{parent,id}'))
 WHERE state='PUBLISHED' AND statement->'parent'<>'null'::jsonb;
CREATE UNIQUE INDEX IF NOT EXISTS ppw_promoter_owner_week
 ON ppw_promoter_statements(world_id,year,week,author_player_id) WHERE author_player_id IS NOT NULL;

ALTER TABLE ppw_weekly_world_editorial ADD COLUMN IF NOT EXISTS promoter_copy jsonb
 CHECK(promoter_copy IS NULL OR (jsonb_typeof(promoter_copy)='object' AND octet_length(promoter_copy::text)<=1250));
