DO $$
            BEGIN
                IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'id') THEN
                    ALTER TABLE users RENAME COLUMN id TO user_id;
                END IF;

                IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'events' AND column_name = 'id') THEN
                    ALTER TABLE events RENAME COLUMN id TO event_id;
                END IF;

                IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'meetings' AND column_name = 'id') THEN
                    ALTER TABLE meetings RENAME COLUMN id TO meeting_id;
                END IF;

                IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'user_events' AND column_name = 'id') THEN
                    ALTER TABLE user_events RENAME COLUMN id TO user_event_id;
                END IF;

                IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'user_meetings' AND column_name = 'id') THEN
                    ALTER TABLE user_meetings RENAME COLUMN id TO user_meeting_id;
                END IF;
            END
            $$;
