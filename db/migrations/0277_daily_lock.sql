-- The shared daily deadline: booking closes at 8pm UK time and reopens at 8:30pm.
-- Off for every World until its operator turns it on in the Control Room.
ALTER TABLE ppw_worlds
 ADD COLUMN IF NOT EXISTS daily_lock boolean NOT NULL DEFAULT false,
 -- Set only between the update finishing and booking reopening.
 ADD COLUMN IF NOT EXISTS booking_opens_at timestamptz;
