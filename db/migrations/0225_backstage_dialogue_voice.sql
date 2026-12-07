ALTER TABLE ppw_backstage_requests
 ADD COLUMN IF NOT EXISTS editorial_reply_tone smallint
 CHECK (editorial_reply_tone BETWEEN -1 AND 2);
