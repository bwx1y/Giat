CREATE INDEX IF NOT EXISTS idx_user_full_name ON users USING gin (full_name gin_trgm_ops);
