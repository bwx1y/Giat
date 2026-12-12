<?php

require_login();
require_once __DIR__ . '/../components/schedule-status-helper.php';
require_once __DIR__ . '/../components/pagination-helper.php';

$eventSearch     = $_GET['search'] ?? '';
$eventStatus     = $_GET['status'] ?? '';
$eventRoleFilter = !has_role('Admin') ? (string) ($_GET['my_role'] ?? '') : '';

$eventPage = max(1, (int) ($_GET['page'] ?? 1));
$eventSize = min(max((int) ($_GET['size'] ?? 12), 1), 100);
$hasFilter = ($eventSearch !== '' || $eventStatus !== '' || $eventRoleFilter !== '');

$_GET['page'] = $hasFilter ? 1 : $eventPage;
$_GET['size'] = $hasFilter ? 200 : $eventSize;

global $applicationDb;
$totalEventCount = 0;

if (has_role('Admin')) {
    unset($_GET['search'], $_GET['status']);
    require __DIR__ . '/../admin/event/index.php';
    if ($eventSearch !== '') {
        $_GET['search'] = $eventSearch;
    }
    if ($eventStatus !== '') {
        $_GET['status'] = $eventStatus;
    }
    $rawEventsList = $result ?? [];
    if (!$hasFilter) {
        $totalEventCount = (int) $applicationDb->query('SELECT COUNT(*) FROM vw_event')->fetchColumn();
    }
} else {
    $currentUserId = current_user()['id'] ?? null;
    if ($currentUserId === null) {
        $rawEventsList = [];
    } else {
        $stmt = queryBuilder(
            table: 'user_events ue',
            columns: [
                've.*',
                'ue.role AS my_role',
            ],
            filters: [
                [
                    'key'   => 'user_id',
                    'query' => 'ue.user_id = :user_id',
                    'value' => $currentUserId,
                ],
                [
                    'key'   => 'active_ue',
                    'query' => 'ue.deleted_at IS NULL',
                    'value' => true,
                ],
            ],
            size: $_GET['size'],
            page: $_GET['page'],
            joins: [
                [
                    'type'  => 'INNER',
                    'table' => 'vw_event ve',
                    'on'    => 've.id = ue.event_id',
                ],
            ],
        );
        $rawEventsList = $stmt->fetchAll(PDO::FETCH_ASSOC);

        if (!$hasFilter) {
            $cntStmt = $applicationDb->prepare(
                'SELECT COUNT(*)
                 FROM user_events ue
                 INNER JOIN vw_event ve ON ve.id = ue.event_id
                 WHERE ue.user_id = :user_id AND ue.deleted_at IS NULL'
            );
            $cntStmt->execute(['user_id' => $currentUserId]);
            $totalEventCount = (int) $cntStmt->fetchColumn();
        }
    }
}

$filteredEventsList = array_values(array_filter(
    $rawEventsList,
    static function (array $ev) use ($eventSearch, $eventStatus, $eventRoleFilter): bool {
        if (!matches_fe_search(
            $eventSearch,
            $ev['title'] ?? null,
            $ev['description'] ?? null,
            $ev['location'] ?? null
        )) {
            return false;
        }
        if ($eventRoleFilter !== '' && strcasecmp((string) ($ev['my_role'] ?? ''), $eventRoleFilter) !== 0) {
            return false;
        }
        if ($eventStatus === '') {
            return true;
        }
        $computed = compute_schedule_status(
            $ev['start_date'] ?? null,
            $ev['end_date'] ?? null,
            $ev['status'] ?? 'Not started',
            true
        );
        return strcasecmp($computed, $eventStatus) === 0;
    }
));

if ($hasFilter) {
    $totalEventCount = count($filteredEventsList);
    $eventPagination = build_pagination_meta($eventPage, $eventSize, $totalEventCount);
    $eventsDataList  = array_slice(
        $filteredEventsList,
        ($eventPagination['page'] - 1) * $eventPagination['size'],
        $eventPagination['size']
    );
} else {
    $eventPagination = build_pagination_meta($eventPage, $eventSize, $totalEventCount);
    $eventsDataList  = $filteredEventsList;
}

$contentFile = __DIR__ . '/content.php';
require __DIR__ . '/../components/layout.php';
