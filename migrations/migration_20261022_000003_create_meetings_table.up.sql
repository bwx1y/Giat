CREATE TABLE IF NOT EXISTS meetings (
                id         SERIAL PRIMARY KEY,
                event_id   INT          NOT NULL REFERENCES events (id) ON DELETE CASCADE,
                title      VARCHAR(255) NOT NULL,
                location   VARCHAR(255),
                start_date TIMESTAMP,
                end_date   TIMESTAMP,
                status     event_status DEFAULT 'Not started',
                created_at TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
                deleted_at TIMESTAMP    DEFAULT NULL
            );
