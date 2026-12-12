BEGIN;
SET LOCAL lock_timeout='3s';

-- Extend the current vocabulary, preserving every existing kind and decision.
DO $migration$
DECLARE prior text;
BEGIN
 SELECT pg_get_expr(conbin,conrelid) INTO STRICT prior FROM pg_constraint
 WHERE conrelid='ppw_backstage_requests'::regclass AND conname='ppw_backstage_requests_kind_check';
 IF position('REST_REQUEST' IN prior)=0 THEN
  ALTER TABLE ppw_backstage_requests DROP CONSTRAINT ppw_backstage_requests_kind_check;
  EXECUTE format('ALTER TABLE ppw_backstage_requests ADD CONSTRAINT ppw_backstage_requests_kind_check CHECK ((%s) OR kind=%L)',prior,'REST_REQUEST');
 END IF;
 SELECT pg_get_expr(conbin,conrelid) INTO STRICT prior FROM pg_constraint
 WHERE conrelid='ppw_backstage_requests'::regclass AND conname='ppw_backstage_requests_decision_check';
 IF position('AGREE_REST' IN prior)=0 THEN
  ALTER TABLE ppw_backstage_requests DROP CONSTRAINT ppw_backstage_requests_decision_check;
  EXECUTE format('ALTER TABLE ppw_backstage_requests ADD CONSTRAINT ppw_backstage_requests_decision_check CHECK ((%s) OR (kind=%L AND decision=%L))',prior,'REST_REQUEST','AGREE_REST');
 END IF;
END $migration$;

COMMIT;
