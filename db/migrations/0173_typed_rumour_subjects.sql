-- Certified news writes the canonical championship or performer IDs for new
-- arcs. Legacy stories stay published. Their short-lived cases expire without
-- inferring a subject from editorial copy or rewriting existing editions.
ALTER TABLE ppw_world_rumour_cases ADD COLUMN IF NOT EXISTS subject jsonb;
