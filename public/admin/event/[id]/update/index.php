<?php

$id = $_GET['id'] ?? null;
if (empty($id)) {
    header('Location: /admin/event/');
}

$stmt = queryBuilder(
    table: 'events',
    columns: ['*', 'event_id AS id'],
    filters: [
        [
            'key' => 'id',
            'query' => 'event_id = :id',
            'value' => $id,
        ]
    ],
    limit: 1
);

$event = $stmt->fetch(); 