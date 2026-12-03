BEGIN;
ALTER TABLE ppw_gorilla_match_instructions
 DROP CONSTRAINT IF EXISTS ppw_gorilla_match_instructions_audible_check;
ALTER TABLE ppw_gorilla_match_instructions
 ADD CONSTRAINT ppw_gorilla_match_instructions_audible_check CHECK(audible IN (
  'EXTEND_HOT_MATCH','RECOVER_CROWD','CALL_IT_IN_THE_RING',
  'GO_HOME_EARLY','PROTECT_THE_FINISH','LET_THE_MOMENT_BREATHE'));
COMMIT;
