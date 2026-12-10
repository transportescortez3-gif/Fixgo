-- NULL retains compatibility until the account authenticates/registers push again.
ALTER TABLE users ADD COLUMN IF NOT EXISTS alert_role text;
