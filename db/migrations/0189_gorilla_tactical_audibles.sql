-- Existing exact-slot instructions and completed logs keep their meaning.
ALTER TABLE ppw_gorilla_match_instructions
 ADD COLUMN IF NOT EXISTS audible text
 CHECK(audible IN ('EXTEND_HOT_MATCH','RECOVER_CROWD'));
