DROP INDEX IF EXISTS idx_users_unique_email_active;
            ALTER TABLE users DROP COLUMN IF EXISTS email;
