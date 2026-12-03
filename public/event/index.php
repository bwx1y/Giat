<?php

require_once __DIR__ . '/../components/schedule-status-helper.php';

$eventSearch = $_GET['search'] ?? '';
$eventStatus = $_GET['status'] ?? '';

$_GET['page'] = $_GET['page'] ?? 1;
$_GET['size'] = $_GET['size'] ?? 50;
unset($_GET['status']);
require __DIR__ . '/../admin/event/index.php';
if ($eventStatus !== '') {
    $_GET['status'] = $eventStatus;
}

$eventsDataList = array_values(array_filter(
    $result ?? [],
    static function (array $ev) use ($eventStatus): bool {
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

$contentFile = __DIR__ . '/content.php';
require __DIR__ . '/../components/layout.php';
