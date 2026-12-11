CREATE OR REPLACE VIEW vw_member_event AS
SELECT user_events.id,
       user_events.role,
       users.full_name,
       users.username
FROM user_events
         JOIN users ON users.id = user_events.user_id
WHERE users.deleted_at IS NULL
  AND user_events.deleted_at IS NULL
ORDER BY user_events.id DESC;
