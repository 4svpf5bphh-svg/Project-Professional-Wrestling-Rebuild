ALTER TABLE ppw_championships ADD COLUMN IF NOT EXISTS heritage_rule text
 CHECK(heritage_rule IN ('OPEN_CHALLENGE','TIMED_PURE','HARDCORE'));
