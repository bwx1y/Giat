<?php

// "Muat Ulang Data": refresh statistik member lalu redirect (PRG) agar reload tidak submit ulang
if ($_SERVER['REQUEST_METHOD'] === 'POST' && is_logged_in() && has_role('Member')) {
    if (verify_csrf()) {
        global $applicationDb;
        try {
            $applicationDb->exec('REFRESH MATERIALIZED VIEW CONCURRENTLY mv_user_dashboard_member');
        } catch (PDOException $e) {
            write_log('Gagal refresh mv_user_dashboard_member: ' . $e->getMessage(), 'ERROR');
        }
    }
    $redirectTarget = (($_GET['page_view'] ?? '') === 'user-dashboard')
        ? '/dashboard?page_view=user-dashboard'
        : '/dashboard';
    header('Location: ' . $redirectTarget, true, 303);
    exit;
}

$isLoggedIn  = is_logged_in();
$currentUser = $isLoggedIn ? current_user() : null;
$isEventAdmin = false;

if ($isLoggedIn && ($currentUser['role'] ?? null) !== 'Admin' && isset($currentUser['id'])) {
    global $applicationDb;

    $eventStmt = $applicationDb->prepare(
        'SELECT DISTINCT event_id FROM user_events WHERE user_id = :user_id AND deleted_at IS NULL'
    );
    $eventStmt->execute(['user_id' => $currentUser['id']]);

    foreach ($eventStmt->fetchAll(PDO::FETCH_COLUMN) as $eventId) {
        $eventRole = user_role_event((int) $eventId);
        if (($eventRole['role'] ?? null) === 'Admin') {
            $isEventAdmin = true;
            break;
        }
    }
}

if (has_role('Admin')) {
    $contentFile = __DIR__ . '/content-admin.php';
} elseif ($isEventAdmin) {
    $contentFile = __DIR__ . '/content-pic.php';
} else {
    $contentFile = __DIR__ . '/content-member.php';
}

require __DIR__ . '/../components/layout.php';
