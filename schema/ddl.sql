-- =============================================================================
-- GIAT — Full DDL (PostgreSQL)
-- Hasil konsolidasi seluruh migrasi di migrations/ (state final, 2026-12-12).
-- Urutan eksekusi wajib: extension -> type -> tabel -> index -> view -> matview.
-- Aman dijalankan sekali pada database kosong:
--   psql -U postgres -d giat -f schema/ddl.sql
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 0. EXTENSION
-- -----------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS pg_trgm;   -- index pencarian full_name (GIN trigram)


-- -----------------------------------------------------------------------------
-- 1. ENUM TYPES
-- -----------------------------------------------------------------------------
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
        CREATE TYPE user_role AS ENUM ('Admin', 'Member');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'event_status') THEN
        CREATE TYPE event_status AS ENUM ('Not started', 'in progress', 'done');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'attendance_method') THEN
        CREATE TYPE attendance_method AS ENUM ('Qr', 'Manually');
    END IF;
END
$$;


-- -----------------------------------------------------------------------------
-- 2. TABEL
-- -----------------------------------------------------------------------------

-- 2.1 USERS
CREATE TABLE IF NOT EXISTS users
(
    user_id    SERIAL PRIMARY KEY,
    full_name  VARCHAR(255) NOT NULL,
    username   VARCHAR(100) NOT NULL,
    password   VARCHAR(255) NOT NULL,
    role       user_role DEFAULT 'Member',
    active     BOOLEAN   DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP DEFAULT NULL,
    email      VARCHAR(255) DEFAULT NULL
);

-- 2.2 EVENTS
CREATE TABLE IF NOT EXISTS events
(
    event_id    SERIAL PRIMARY KEY,
    title       VARCHAR(255) NOT NULL,
    description TEXT,
    location    VARCHAR(255),
    start_date  TIMESTAMP,
    end_date    TIMESTAMP,
    status      event_status DEFAULT 'Not started',
    created_at  TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    deleted_at  TIMESTAMP    DEFAULT NULL
);

-- 2.3 MEETINGS (sub-event) — 1:N ke events
CREATE TABLE IF NOT EXISTS meetings
(
    meeting_id SERIAL PRIMARY KEY,
    event_id   INT          NOT NULL REFERENCES events (event_id) ON DELETE CASCADE,
    title      VARCHAR(255) NOT NULL,
    location   VARCHAR(255),
    start_date TIMESTAMP,
    end_date   TIMESTAMP,
    status     event_status DEFAULT 'Not started',
    created_at TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP    DEFAULT NULL
);

-- 2.4 USER_EVENTS — keanggotaan user pada event (M:N)
CREATE TABLE IF NOT EXISTS user_events
(
    user_event_id SERIAL PRIMARY KEY,
    user_id       INT NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
    event_id      INT NOT NULL REFERENCES events (event_id) ON DELETE CASCADE,
    role          user_role,
    created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    deleted_at    TIMESTAMP DEFAULT NULL
);

-- 2.5 USER_MEETINGS — presensi (anak dari user_events, bukan langsung dari users)
CREATE TABLE IF NOT EXISTS user_meetings
(
    user_meeting_id   SERIAL PRIMARY KEY,
    user_event_id     INT               NOT NULL REFERENCES user_events (user_event_id) ON DELETE CASCADE,
    meeting_id        INT               NOT NULL REFERENCES meetings (meeting_id) ON DELETE CASCADE,
    attendance_method attendance_method NOT NULL,
    code              VARCHAR(255) DEFAULT NULL,
    created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    deleted_at        TIMESTAMP DEFAULT NULL
);


-- -----------------------------------------------------------------------------
-- 3. INDEX
-- -----------------------------------------------------------------------------

-- Soft delete: baris yang sudah dihapus tidak menghalangi nilai unik baru.
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_unique_username_active
    ON users (username)
    WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_unique_email_active
    ON users (email)
    WHERE deleted_at IS NULL AND email IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_user_full_name
    ON users USING gin (full_name gin_trgm_ops);

CREATE UNIQUE INDEX IF NOT EXISTS idx_user_events_active
    ON user_events (user_id, event_id)
    WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_user_meetings_active
    ON user_meetings (user_event_id, meeting_id)
    WHERE deleted_at IS NULL;


-- -----------------------------------------------------------------------------
-- 4. VIEW
-- -----------------------------------------------------------------------------

-- 4.1 Daftar event + agregat sub-event & jumlah member
CREATE OR REPLACE VIEW vw_event AS
SELECT
    events.event_id AS id,
    events.title,
    events.status,
    events.description,
    events.location,
    events.start_date,
    events.end_date,
    COUNT(DISTINCT meetings.meeting_id)    AS sub_event_count,
    COUNT(DISTINCT user_events.user_event_id) AS member_count
FROM events
LEFT JOIN user_events ON user_events.event_id = events.event_id AND user_events.deleted_at IS NULL
LEFT JOIN meetings ON meetings.event_id = events.event_id AND meetings.deleted_at IS NULL
WHERE events.deleted_at IS NULL
GROUP BY events.event_id
ORDER BY events.event_id DESC;

-- 4.2 Daftar member per event
CREATE OR REPLACE VIEW vw_member_event AS
SELECT
    user_events.user_event_id AS id,
    user_events.role,
    users.full_name,
    users.username
FROM user_events
JOIN users ON users.user_id = user_events.user_id
WHERE users.deleted_at IS NULL
  AND user_events.deleted_at IS NULL
ORDER BY user_events.user_event_id DESC;

-- 4.3 Matriks kehadiran: setiap (member, event, meeting) dengan status 1/0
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

-- 4.4 Riwayat kehadiran per member (+3 hadir / -1 tidak hadir)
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
ORDER BY m.start_date ASC;

-- 4.5 Progres per meeting: Hadir / Upcoming / Tidak Hadir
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

-- 4.6 Statistik kehadiran per meeting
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


-- -----------------------------------------------------------------------------
-- 5. MATERIALIZED VIEW
-- -----------------------------------------------------------------------------

-- 5.1 Tren kehadiran 6 bulan terakhir (untuk dashboard statistik)
CREATE MATERIALIZED VIEW IF NOT EXISTS mv_attendance_trend_6_months AS
WITH active_users AS (
    SELECT COUNT(*) AS total_users
    FROM users
    WHERE active = TRUE AND deleted_at IS NULL
),
monthly_summary AS (
    SELECT
        DATE_TRUNC('month', m.start_date) AS month_date,
        TO_CHAR(m.start_date, 'Mon') AS month,
        COUNT(DISTINCT m.meeting_id) AS total_meetings,
        COUNT(um.user_meeting_id) AS total_attendance
    FROM meetings m
    LEFT JOIN user_meetings um ON m.meeting_id = um.meeting_id AND um.deleted_at IS NULL
    WHERE m.start_date >= NOW() - INTERVAL '6 month'
      AND m.deleted_at IS NULL
    GROUP BY DATE_TRUNC('month', m.start_date), TO_CHAR(m.start_date, 'Mon')
)
SELECT
    ms.month,
    ms.total_meetings,
    ms.total_attendance,
    ROUND(
        (ms.total_attendance * 100.0) / NULLIF(ms.total_meetings * au.total_users, 0),
        1
    ) AS attendance_percentage
FROM monthly_summary ms
CROSS JOIN active_users au
ORDER BY ms.month_date ASC
WITH NO DATA;

-- Index unik wajib untuk REFRESH ... CONCURRENTLY
CREATE UNIQUE INDEX IF NOT EXISTS uq_attendance_trend_month
    ON mv_attendance_trend_6_months (month);

-- 5.2 Ringkasan dashboard member (hadir, tidak hadir, %, poin)
CREATE MATERIALIZED VIEW IF NOT EXISTS mv_user_dashboard_member AS
SELECT
    u.user_id,
    COALESCE(SUM(v.status), 0) AS sub_event_hadir,
    COALESCE(COUNT(v.meeting_id) - SUM(v.status), 0) AS tidak_hadir,
    ROUND((COALESCE(SUM(v.status), 0)::NUMERIC / NULLIF(COUNT(v.meeting_id), 0)) * 100, 1) AS tingkat_kehadiran,
    ((COALESCE(SUM(v.status), 0) * 3) - (COALESCE(COUNT(v.meeting_id) - SUM(v.status), 0) * 1)) AS total_point
FROM users u
LEFT JOIN vw_absent v ON u.user_id = v.user_id
WHERE u.deleted_at IS NULL
GROUP BY u.user_id
WITH NO DATA;

CREATE UNIQUE INDEX IF NOT EXISTS idx_mv_user_dashboard_member_user_id
    ON mv_user_dashboard_member (user_id);


-- -----------------------------------------------------------------------------
-- 6. REFRESH AWAL (matview di atas dibuat WITH NO DATA)
-- -----------------------------------------------------------------------------
REFRESH MATERIALIZED VIEW mv_attendance_trend_6_months;
REFRESH MATERIALIZED VIEW mv_user_dashboard_member;


-- -----------------------------------------------------------------------------
-- 7. JADWAL REFRESH (opsional — butuh extension pg_cron + shared_preload_libraries)
-- -----------------------------------------------------------------------------
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
        PERFORM cron.schedule(
            'refresh_attendance_trend_hourly',
            '0 * * * *',
            'REFRESH MATERIALIZED VIEW CONCURRENTLY mv_attendance_trend_6_months;'
        );
        PERFORM cron.schedule(
            'refresh_user_dashboard_stats_hourly',
            '0 * * * *',
            'REFRESH MATERIALIZED VIEW CONCURRENTLY mv_user_dashboard_member;'
        );
    ELSE
        RAISE NOTICE 'pg_cron tidak aktif: refresh materialized view harus dipicu manual/aplikasi.';
    END IF;
END
$$;
