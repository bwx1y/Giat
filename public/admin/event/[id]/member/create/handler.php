<?php

global $applicationDb;

$idx = $_GET['id'] ?? null;

if (empty($idx)) {
    header("Location: /admin/event");
    exit;
}

if (!verify_csrf()) {
    http_response_code(403);
    exit('CSRF token invalid');
}

$defaultRole = $_POST['role'] ?? 'Member';
if (!in_array($defaultRole, ['Admin', 'Member'], true)) {
    http_response_code(422);
    exit('Role tidak valid');
}
$rolesMap = is_array($_POST['roles'] ?? null) ? $_POST['roles'] : [];

$rawUserIds = $_POST['user_ids'] ?? ($_POST['user_id'] ?? []);
if (!is_array($rawUserIds)) {
    $rawUserIds = [$rawUserIds];
}

$userIds = [];
foreach ($rawUserIds as $rawId) {
    $uid = filter_var($rawId, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    if ($uid !== false) {
        $userIds[$uid] = (int) $uid;
    }
}
$userIds = array_values($userIds);

if (empty($userIds)) {
    header('Location: /event/' . $idx . '#event-members', true, 303);
    exit;
}

$placeholders = implode(', ', array_fill(0, count($userIds), '?'));
$nameStmt = $applicationDb->prepare(
    "SELECT user_id, full_name FROM users WHERE user_id IN ($placeholders) AND deleted_at IS NULL"
);
$nameStmt->execute($userIds);
$validUsers = $nameStmt->fetchAll(PDO::FETCH_ASSOC);

if (empty($validUsers)) {
    http_response_code(404);
    exit('Member not found');
}

$existingStmt = $applicationDb->prepare(
    "SELECT user_id FROM user_events WHERE event_id = ? AND user_id IN ($placeholders) AND deleted_at IS NULL"
);
$existingStmt->execute(array_merge([(int) $idx], $userIds));
$existingMap = array_flip($existingStmt->fetchAll(PDO::FETCH_COLUMN));

$addedNames = [];
$applicationDb->beginTransaction();
try {
    $insertStmt = $applicationDb->prepare(
        'INSERT INTO user_events (user_id, event_id, role) VALUES (:user_id, :event_id, :role)'
    );

    foreach ($validUsers as $u) {
        $uid = (int) $u['user_id'];
        if (isset($existingMap[$uid])) {
            continue;
        }
        $memberRole = $rolesMap[(string) $uid] ?? $rolesMap[$uid] ?? $defaultRole;
        if (!in_array($memberRole, ['Admin', 'Member'], true)) {
            $memberRole = 'Member';
        }
        $insertStmt->execute([
            ':event_id' => (int) $idx,
            ':user_id'  => $uid,
            ':role'     => $memberRole,
        ]);
        $addedNames[] = (string) $u['full_name'];
    }

    $applicationDb->commit();
} catch (Throwable $e) {
    if ($applicationDb->inTransaction()) {
        $applicationDb->rollBack();
    }
    throw $e;
}

if (!empty($addedNames)) {
    $_SESSION['event_member_added'] = [
        'event_id' => (int) $idx,
        'name'     => count($addedNames) === 1
            ? $addedNames[0]
            : count($addedNames) . ' peserta',
    ];
}

header('Location: /event/' . $idx . '#event-members', true, 303);
exit;