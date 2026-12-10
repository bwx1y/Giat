<?php

require_login();

$_GET['page'] = max(1, (int) ($_GET['page'] ?? 1));
$_GET['size'] = min(max((int) ($_GET['size'] ?? 100), 1), 100);

$_absiIsSuperAdmin = has_role('Admin');
$_absiIsEventAdmin = false;

if (!$_absiIsSuperAdmin) {
    $_absiCurrentUser = current_user();
    if (isset($_absiCurrentUser['id'])) {
        global $applicationDb;
        $eaStmt = $applicationDb->prepare(
            "SELECT 1 FROM user_events WHERE user_id = :user_id AND role = 'Admin' AND deleted_at IS NULL LIMIT 1"
        );
        $eaStmt->execute(['user_id' => $_absiCurrentUser['id']]);
        $_absiIsEventAdmin = (bool) $eaStmt->fetchColumn();
    }

    if (!$_absiIsEventAdmin) {
        http_response_code(403);
        exit('Forbidden');
    }
}

if ($_absiIsEventAdmin) {
    ob_start();
    require __DIR__ . '/../member/absensi/index.php';
    ob_end_clean();

    $result = $results;
    $eventList = [];
    foreach ($result as $attendance) {
        $eventId = (string) ($attendance['event_id'] ?? '');
        if ($eventId !== '' && !isset($eventList[$eventId])) {
            $eventList[$eventId] = [
                'id'    => $eventId,
                'title' => $attendance['event'] ?? '',
            ];
        }
    }
    $eventList = array_values($eventList);
} else {
    require __DIR__ . '/../admin/absensi/index.php';
}

$isEventAdmin = $_absiIsEventAdmin;

$contentFile = __DIR__ . '/content.php';
require __DIR__ . '/../components/layout.php';
