ALTER TABLE ppw_backstage_requests
 ADD COLUMN IF NOT EXISTS editorial_reply_tone smallint
 CHECK (editorial_reply_tone BETWEEN -1 AND 2);

ALTER TABLE ppw_backstage_requests
 ADD COLUMN IF NOT EXISTS editorial_reply_text text CHECK (char_length(editorial_reply_text) BETWEEN 30 AND 280),
 ADD COLUMN IF NOT EXISTS editorial_reply_model text CHECK (editorial_reply_model IN ('gemini-4-hydrogen','gpt-6.1-sol'));
