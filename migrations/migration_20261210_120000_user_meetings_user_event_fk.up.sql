ALTER TABLE user_meetings
                ADD COLUMN IF NOT EXISTS user_event_id INT REFERENCES user_events (user_event_id) ON DELETE CASCADE;

UPDATE user_meetings um
            SET user_event_id = ue.user_event_id
            FROM meetings m
            JOIN user_events ue ON ue.event_id = m.event_id
            WHERE m.meeting_id = um.meeting_id
              AND ue.user_id = um.user_id
              AND ue.deleted_at IS NULL
              AND um.user_event_id IS NULL;

DELETE FROM user_meetings WHERE user_event_id IS NULL;

CREATE OR REPLACE VIEW vw_absent AS
SELECT
    users.user_id AS user_id,
    events.event_id AS event_id,
    meetings.meeting_id AS meeting_id,
    users.full_name AS member_name,
    events.title AS event,
    meetings.title AS sub_event,
    meetings.start_date AS date,
    user_meetings.attendance_method AS method,
    CASE
        WHEN user_meetings.user_meeting_id IS NOT NULL THEN 1
        ELSE 0
    END AS status,
    user_events.user_event_id AS user_event_id
FROM users
JOIN user_events ON user_events.user_id = users.user_id AND user_events.deleted_at IS NULL
JOIN events ON events.event_id = user_events.event_id AND events.deleted_at IS NULL
JOIN meetings ON meetings.event_id = events.event_id AND meetings.deleted_at IS NULL
LEFT JOIN user_meetings ON user_meetings.user_event_id = user_events.user_event_id
    AND user_meetings.meeting_id = meetings.meeting_id
    AND user_meetings.deleted_at IS NULL
WHERE users.deleted_at IS NULL;

CREATE OR REPLACE VIEW vw_user_attendance_history AS
SELECT
    ue.user_id,
    e.title AS main_event,
    m.title AS sub_event,
    m.start_date AS raw_date,
    TO_CHAR(m.start_date, 'DD Mon YYYY') AS date,
    CASE
        WHEN um.user_meeting_id IS NOT NULL THEN 'Present'
        ELSE 'Absent'
    END AS status,
    CASE
        WHEN um.user_meeting_id IS NOT NULL THEN UPPER(um.attendance_method::text)
        ELSE '—'
    END AS method,
    CASE
        WHEN um.user_meeting_id IS NOT NULL THEN '+3'
        ELSE '-1'
    END AS point
FROM user_events ue
JOIN events e
    ON e.event_id = ue.event_id
   AND e.deleted_at IS NULL
JOIN meetings m
    ON m.event_id = e.event_id
   AND m.deleted_at IS NULL
LEFT JOIN user_meetings um
    ON um.meeting_id = m.meeting_id
   AND um.user_event_id = ue.user_event_id
   AND um.deleted_at IS NULL
WHERE ue.deleted_at IS NULL
ORDER BY raw_date ASC;

CREATE OR REPLACE VIEW vw_user_event_progress AS
SELECT
    ue.user_id,
    e.event_id AS event_id,
    e.title AS event_title,
    e.start_date AS event_start_date,
    e.end_date AS event_end_date,
    m.meeting_id AS meeting_id,
    m.title AS meeting_title,
    m.start_date AS meeting_start_date,
    m.end_date AS meeting_end_date,
    CASE
        WHEN um.user_meeting_id IS NOT NULL THEN 'Hadir'
        WHEN COALESCE(m.end_date, m.start_date) > NOW() THEN 'Upcoming'
        ELSE 'Tidak Hadir'
    END AS status_kehadiran,
    CASE
        WHEN um.user_meeting_id IS NOT NULL THEN 3
        WHEN COALESCE(m.end_date, m.start_date) > NOW() THEN 0
        ELSE -1
    END AS point_obtained
FROM user_events ue
JOIN events e
    ON e.event_id = ue.event_id
   AND e.deleted_at IS NULL
JOIN meetings m
    ON m.event_id = e.event_id
   AND m.deleted_at IS NULL
LEFT JOIN user_meetings um
    ON um.meeting_id = m.meeting_id
   AND um.user_event_id = ue.user_event_id
   AND um.deleted_at IS NULL
WHERE ue.deleted_at IS NULL;

CREATE OR REPLACE VIEW vw_meeting_stats AS
WITH meeting_members AS (
    SELECT
        ue.user_id,
        ue.user_event_id AS user_event_id,
        m.meeting_id AS meeting_id,
        m.end_date
    FROM user_events ue
    JOIN meetings m
        ON ue.event_id = m.event_id
       AND m.deleted_at IS NULL
    JOIN users u
        ON ue.user_id = u.user_id
       AND u.deleted_at IS NULL
    WHERE ue.deleted_at IS NULL
),
attendance_summary AS (
    SELECT
        mm.meeting_id,
        mm.user_id,
        CASE WHEN um.user_meeting_id IS NOT NULL THEN 1 ELSE 0 END AS is_hadir
    FROM meeting_members mm
    LEFT JOIN user_meetings um
        ON um.meeting_id = mm.meeting_id
       AND um.user_event_id = mm.user_event_id
       AND um.deleted_at IS NULL
)
SELECT
    meeting_id,
    COUNT(*) AS total_peserta,
    COALESCE(SUM(is_hadir), 0) AS hadir,
    (COUNT(*) - COALESCE(SUM(is_hadir), 0)) AS tidak_hadir,
    ROUND(
        (COALESCE(SUM(is_hadir), 0)::NUMERIC / NULLIF(COUNT(*), 0)) * 100,
        0
    ) AS persentase_kehadiran
FROM attendance_summary
GROUP BY meeting_id;

DROP INDEX IF EXISTS idx_user_meetings_active;

ALTER TABLE user_meetings DROP COLUMN IF EXISTS user_id;

ALTER TABLE user_meetings ALTER COLUMN user_event_id SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_user_meetings_active
                ON user_meetings (user_event_id, meeting_id)
                WHERE deleted_at IS NULL;
