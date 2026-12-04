<?php

require_login();

$eventSearch = $_GET['search'] ?? '';
$eventStatus = $_GET['status'] ?? '';

$_GET['page'] = max(1, (int) ($_GET['page'] ?? 1));
$_GET['size'] = min(max((int) ($_GET['size'] ?? 50), 1), 100);

if (has_role('Admin')) {
    require __DIR__ . '/../admin/event/index.php';
    $eventsDataList = $result;
} else {
    $currentUserId = current_user()['id'] ?? null;
    if ($currentUserId === null) {
        $eventsDataList = [];
    } else {
        $filter = [
            [
                'key' => 'search',
                'query' => 'title LIKE :search',
                'value' => $eventSearch !== '' ? "$eventSearch%" : null,
            ],
            [
                'key' => 'status',
                'query' => 'title = :status',
                'value' => $eventStatus !== '' ? $eventStatus : null,
            ],
            [
                'key' => 'user_id',
                'query' => 'EXISTS (SELECT 1 FROM user_events ue WHERE ue.event_id = vw_event.id AND ue.user_id = :user_id AND ue.deleted_at IS NULL)',
                'value' => $currentUserId,
            ],
        ];
        $stmt = queryBuilder(
            table: 'vw_event',
            filters: $filter,
            size: $_GET['size'],
            page: $_GET['page'],
        );
        $eventsDataList = $stmt->fetchAll(PDO::FETCH_ASSOC);
    }
}

$contentFile = __DIR__ . '/content.php';
require __DIR__ . '/../components/layout.php';
