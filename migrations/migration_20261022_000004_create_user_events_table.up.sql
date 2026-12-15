CREATE TABLE IF NOT EXISTS user_events (
                id         SERIAL PRIMARY KEY,
                user_id    INT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
                event_id   INT NOT NULL REFERENCES events (id) ON DELETE CASCADE,
                role       user_role,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                deleted_at TIMESTAMP DEFAULT NULL
            );

            CREATE UNIQUE INDEX IF NOT EXISTS idx_user_events_active
                ON user_events (user_id, event_id)
                WHERE deleted_at IS NULL;
