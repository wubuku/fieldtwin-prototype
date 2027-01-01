-- Wave 13: Real username/password credential columns & login lockout tracking on user_logins (H2 + PostgreSQL 16 compatible)
ALTER TABLE user_logins ADD COLUMN password_hash VARCHAR(255);
ALTER TABLE user_logins ADD COLUMN failed_login_attempts INTEGER NOT NULL DEFAULT 0;
ALTER TABLE user_logins ADD COLUMN last_login_at TIMESTAMP;
