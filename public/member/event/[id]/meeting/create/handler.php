<?php

global $applicationDb;

$eventId = $_GET['id'] ?? null;
if (empty($eventId)) {
    header('Location: /admin/event');
    exit;
}

$creatorEventMember = user_role_event((int) $eventId);
if (!has_role('Admin') && ($creatorEventMember['role'] ?? null) !== 'Admin') {
    http_response_code(403);
    exit('Forbidden');
}

$body = validate([
    'title' => 'required|max:255',
    'location' => 'max:255',
    'start_date' => 'required',
    'end_date' => 'required',
    'status' => 'in:Not started,In progress,Completed,Cancelled'
], '/admin/event/' . $eventId . '/meeting/create');

$applicationDb->beginTransaction();
try {
    $stmt = $applicationDb->prepare('
        INSERT INTO meetings (event_id, title, location, start_date, end_date, status) 
        VALUES (:event_id, :title, :location, :start_date, :end_date, :status)
        RETURNING meeting_id
    ');

    $stmt->execute([
        'event_id' => $eventId,
        'title' => $body['title'],
        'location' => $body['location'] ?? null,
        'start_date' => $body['start_date'],
        'end_date' => $body['end_date'],
        'status' => $body['status'] ?? 'Not started',
    ]);

    $newMeetingId = (int) $stmt->fetchColumn();
    $creatorUserEventId = (int) ($creatorEventMember['user_event_id'] ?? $creatorEventMember['id'] ?? 0);

    if ($newMeetingId > 0 && $creatorUserEventId > 0) {
        $attendStmt = $applicationDb->prepare("
            INSERT INTO user_meetings (user_event_id, meeting_id, attendance_method)
            VALUES (:user_event_id, :meeting_id, 'Manually')
        ");
        $attendStmt->execute([
            'user_event_id' => $creatorUserEventId,
            'meeting_id' => $newMeetingId,
        ]);
    }

    $applicationDb->commit();
} catch (Throwable $e) {
    if ($applicationDb->inTransaction()) {
        $applicationDb->rollBack();
    }
    throw $e;
}

header('Location: /admin/event/' . $eventId . '/meeting');
exit;
