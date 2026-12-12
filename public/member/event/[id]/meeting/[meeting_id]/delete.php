<?php

global $applicationDb;

$eventId = (int) ($_GET['id'] ?? 0);
$meetingId = (int) ($_GET['meeting_id'] ?? 0);

if ($eventId <= 0 || $meetingId <= 0) {
    http_response_code(404);
    exit;
}

$eventRole = user_role_event($eventId);
if (!has_role('Admin') && ($eventRole['role'] ?? null) !== 'Admin') {
    http_response_code(403);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] === 'DELETE') {
    $stmt = $applicationDb->prepare('
        UPDATE meetings 
        SET deleted_at = CURRENT_TIMESTAMP 
        WHERE meeting_id = :id AND event_id = :event_id AND deleted_at IS NULL
    ');

    $stmt->execute([
        'id' => $meetingId,
        'event_id' => $eventId,
    ]);

    http_response_code(204);
    exit;
}

http_response_code(404);
exit;
