-- A password change invalidates sessions in the same statement, even if cleanup
-- fails or races another login. Existing users and sessions start at version 1.
ALTER TABLE admin_users ADD COLUMN credential_version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE admin_sessions ADD COLUMN credential_version INTEGER NOT NULL DEFAULT 1;
