<?php

require_login();
require_once __DIR__ . '/../components/pagination-helper.php';

$_absiSearch = trim((string) ($_GET['search'] ?? ''));
$_absiEvent  = trim((string) ($_GET['event'] ?? ''));
$_absiStatus = trim((string) ($_GET['status'] ?? ''));

$_GET['search'] = $_absiSearch !== '' ? $_absiSearch : null;
$_GET['event']  = $_absiEvent !== '' ? $_absiEvent : null;
if ($_absiStatus === 'Hadir' || $_absiStatus === '1') {
    $_GET['status'] = '1';
    $_absiStatus    = '1';
} elseif ($_absiStatus === 'Tidak Hadir' || $_absiStatus === '0') {
    $_GET['status'] = '0';
    $_absiStatus    = '0';
} else {
    $_GET['status'] = null;
    $_absiStatus    = '';
}

$_GET['page'] = max(1, (int) ($_GET['page'] ?? 1));
$_GET['size'] = min(max((int) ($_GET['size'] ?? 15), 1), 100);

$_absiIsSuperAdmin = has_role('Admin');
$_absiIsEventAdmin = false;
$_absiCurrentUser  = null;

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

global $applicationDb;
$_absiTotalCount = 0;

if ($_absiIsEventAdmin) {
    ob_start();
    require __DIR__ . '/../member/absensi/index.php';
    ob_end_clean();

    $result = $results ?? [];

    $_picEventsStmt = $applicationDb->prepare(
        "SELECT DISTINCT e.event_id AS id, e.title
         FROM user_events ue
         INNER JOIN events e ON e.event_id = ue.event_id AND e.deleted_at IS NULL
         WHERE ue.user_id = :user_id AND ue.role = 'Admin' AND ue.deleted_at IS NULL
         ORDER BY e.title ASC"
    );
    $_picEventsStmt->execute(['user_id' => $_absiCurrentUser['id']]);
    $eventList = $_picEventsStmt->fetchAll(PDO::FETCH_ASSOC);

    $_cntWhere  = ['v.user_id != :logged_in_user'];
    $_cntParams = [':logged_in_user' => $_absiCurrentUser['id']];
    if ($_absiSearch !== '') {
        $_cntWhere[] = 'v.member_name ILIKE :search';
        $_cntParams[':search'] = '%' . $_absiSearch . '%';
    }
    if ($_absiEvent !== '') {
        $_cntWhere[] = 'v.event_id = :event';
        $_cntParams[':event'] = $_absiEvent;
    }
    if ($_absiStatus !== '') {
        $_cntWhere[] = 'v.status = :status';
        $_cntParams[':status'] = $_absiStatus;
    }
    $_cntSql = "
        WITH user_my_events AS (
            SELECT event_id
            FROM user_events
            WHERE user_id = :logged_in_user AND role = 'Admin' AND deleted_at IS NULL
        )
        SELECT COUNT(*)
        FROM vw_absent v
        JOIN user_my_events ume ON v.event_id = ume.event_id
        WHERE " . implode(' AND ', $_cntWhere);
    $_cntStmt = $applicationDb->prepare($_cntSql);
    $_cntStmt->execute($_cntParams);
    $_absiTotalCount = (int) $_cntStmt->fetchColumn();
} else {
    require __DIR__ . '/../admin/absensi/index.php';

    $_cntWhere  = [];
    $_cntParams = [];
    if ($_absiSearch !== '') {
        $_cntWhere[] = 'member_name ILIKE :search';
        $_cntParams[':search'] = '%' . $_absiSearch . '%';
    }
    if ($_absiEvent !== '') {
        $_cntWhere[] = 'event_id = :event';
        $_cntParams[':event'] = $_absiEvent;
    }
    if ($_absiStatus !== '') {
        $_cntWhere[] = 'status = :status';
        $_cntParams[':status'] = $_absiStatus;
    }
    $_cntSql = 'SELECT COUNT(*) FROM vw_absent' . (!empty($_cntWhere) ? ' WHERE ' . implode(' AND ', $_cntWhere) : '');
    $_cntStmt = $applicationDb->prepare($_cntSql);
    $_cntStmt->execute($_cntParams);
    $_absiTotalCount = (int) $_cntStmt->fetchColumn();
}

$absensiPagination = build_pagination_meta((int) $_GET['page'], (int) $_GET['size'], $_absiTotalCount);
$isEventAdmin      = $_absiIsEventAdmin;

$contentFile = __DIR__ . '/content.php';
require __DIR__ . '/../components/layout.php';
