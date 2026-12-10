<?php

require_login();
require_once __DIR__ . '/../components/pagination-helper.php';

$_GET['page'] = max(1, (int) ($_GET['page'] ?? 1));
$_GET['size'] = min(max((int) ($_GET['size'] ?? 10), 1), 100);

$userHistoryData       = [];
$userHistoryPagination = build_pagination_meta((int) $_GET['page'], (int) $_GET['size'], 0);

if (has_role('Member')) {
    require __DIR__ . '/../member/history/index.php';
    $userHistoryData = is_array($result ?? null) ? $result : [];

    global $applicationDb;
    $_histUserId    = current_user()['id'] ?? null;
    $_histStartDate = !empty($_GET['start_date']) ? $_GET['start_date'] . ' 00:00:00' : null;
    $_histEndDate   = !empty($_GET['end_date'])   ? $_GET['end_date'] . ' 23:59:59' : null;

    if ($_histUserId !== null) {
        $_histCountSql = 'SELECT COUNT(*) FROM vw_user_attendance_history WHERE user_id = :user_id';
        $_histCountParams = [':user_id' => $_histUserId];

        if ($_histStartDate !== null) {
            $_histCountSql .= ' AND raw_date >= CAST(:start_date AS timestamp)';
            $_histCountParams[':start_date'] = $_histStartDate;
        }

        if ($_histEndDate !== null) {
            $_histCountSql .= ' AND raw_date <= CAST(:end_date AS timestamp)';
            $_histCountParams[':end_date'] = $_histEndDate;
        }

        $_histCntStmt = $applicationDb->prepare($_histCountSql);
        $_histCntStmt->execute($_histCountParams);
        $_histTotal = (int) $_histCntStmt->fetchColumn();
        $userHistoryPagination = build_pagination_meta((int) $_GET['page'], (int) $_GET['size'], $_histTotal);
    }
}

$contentFile = __DIR__ . '/content.php';
require __DIR__ . '/../components/layout.php';
