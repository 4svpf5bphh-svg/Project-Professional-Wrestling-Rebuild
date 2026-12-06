-- Bounded operator-only live editorial evidence on the existing report row.
-- Legacy reports deliberately retain []: never infer a historical failure reason.
ALTER TABLE ppw_ringside_reports ADD COLUMN IF NOT EXISTS editorial_diagnostics jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE ppw_ringside_reports DROP CONSTRAINT IF EXISTS ppw_ringside_diagnostics_bound;
ALTER TABLE ppw_ringside_reports ADD CONSTRAINT ppw_ringside_diagnostics_bound CHECK (
 CASE WHEN jsonb_typeof(editorial_diagnostics)='array'
 THEN jsonb_array_length(editorial_diagnostics)<=4 AND length(editorial_diagnostics::text)<=4096
 ELSE false END);
