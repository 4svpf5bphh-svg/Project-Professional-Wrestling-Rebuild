ALTER TABLE ppw_premium_media_scrum_answers
 ADD COLUMN IF NOT EXISTS reply_text text,
 ADD COLUMN IF NOT EXISTS praised_people text[];
