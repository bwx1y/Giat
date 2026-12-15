<?php

require_login();

$memberEventRouteId = filter_var(
    $route_params['event_id'] ?? $_GET['event_id'] ?? null,
    FILTER_VALIDATE_INT,
    ['options' => ['min_range' => 1]]
);

if (!$memberEventRouteId) {
    http_response_code(404);
    exit('Event not found');
}

$memberEventRole       = user_role_event((int) $memberEventRouteId);
$canManageEventMembers = has_role('Admin') || ($memberEventRole['role'] ?? null) === 'Admin';

if (!has_role('Admin') && empty($memberEventRole)) {
    http_response_code(403);
    exit('Forbidden');
}

if (
    $_SERVER['REQUEST_METHOD'] === 'POST'
    && ($_POST['meeting_action'] ?? '') === 'create'
) {
    if (($memberEventRole['role'] ?? null) !== 'Admin') {
        http_response_code(403);
        exit('Forbidden');
    }

    $_GET['id'] = (string) $memberEventRouteId;
    $handlerLocation    = '/admin/event/' . $memberEventRouteId . '/meeting';
    $eventDetailLocation = '/event/' . $memberEventRouteId;

    header_register_callback(static function () use ($handlerLocation, $eventDetailLocation): void {
        foreach (headers_list() as $header) {
            if (preg_match('/^Location:\s*' . preg_quote($handlerLocation, '/') . '$/i', $header)) {
                header('Location: ' . $eventDetailLocation, true, 303);
                break;
            }
        }
    });

    require __DIR__ . '/../../member/event/[id]/meeting/create/handler.php';
    exit;
}

if (
    $_SERVER['REQUEST_METHOD'] === 'POST'
    && ($_POST['meeting_action'] ?? '') === 'update'
) {
    if (!$canManageEventMembers) {
        http_response_code(403);
        exit('Forbidden');
    }

    $editMeetingId = filter_var(
        $_POST['meeting_id'] ?? null,
        FILTER_VALIDATE_INT,
        ['options' => ['min_range' => 1]]
    );
    if (!$editMeetingId) {
        http_response_code(400);
        exit('Invalid meeting ID');
    }

    $_GET['id']         = (string) $memberEventRouteId;
    $_GET['meeting_id'] = (string) $editMeetingId;
    $handlerLocation     = '/admin/event/' . $memberEventRouteId . '/meeting/' . $editMeetingId . '/update';
    $eventDetailLocation = '/event/' . $memberEventRouteId;

    header_register_callback(static function () use ($handlerLocation, $eventDetailLocation, $memberEventRouteId): void {
        foreach (headers_list() as $header) {
            if (preg_match('/^Location:\s*' . preg_quote($handlerLocation, '/') . '$/i', $header)) {
                if (empty($_SESSION['field_errors'])) {
                    $_SESSION['subevent_updated'] = [
                        'event_id' => $memberEventRouteId,
                        'title'    => (string) ($_POST['title'] ?? ''),
                    ];
                }
                header('Location: ' . $eventDetailLocation, true, 303);
                break;
            }
        }
    });

    if (has_role('Admin')) {
        require __DIR__ . '/../../admin/event/[id]/meeting/[meeting_id]/update/handler.php';
    } else {
        require __DIR__ . '/../../member/event/[id]/meeting/[meeting_id]/update/handler.php';
    }
    exit;
}

if (
    $_SERVER['REQUEST_METHOD'] === 'POST'
    && ($_POST['member_action'] ?? '') === 'add'
) {
    if (!$canManageEventMembers) {
        http_response_code(403);
        exit('Forbidden');
    }

    $_GET['id'] = (string) $memberEventRouteId;
    require __DIR__ . '/../../admin/event/[id]/member/create/handler.php';
    header_remove('Location');
    header('Location: /event/' . $memberEventRouteId . '#event-members', true, 303);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] === 'DELETE') {
    if (!$canManageEventMembers) {
        http_response_code(403);
        exit('Forbidden');
    }

    parse_str(file_get_contents('php://input'), $deleteInput);
    $memberId = filter_var(
        $deleteInput['member_id'] ?? null,
        FILTER_VALIDATE_INT,
        ['options' => ['min_range' => 1]]
    );
    if (!$memberId) {
        http_response_code(400);
        exit('Invalid member ID');
    }

    $_GET['id']        = (string) $memberEventRouteId;
    $_GET['member_id'] = (string) $memberId;
    require __DIR__ . '/../../admin/event/[id]/member/[member_id]/delete.php';
    exit;
}

$_detailEventId = $memberEventRouteId;

$memberAddedToastName = null;
$memberAddedFlash     = $_SESSION['event_member_added'] ?? null;

if (
    is_array($memberAddedFlash)
    && (int) ($memberAddedFlash['event_id'] ?? 0) === $_detailEventId
    && is_string($memberAddedFlash['name'] ?? null)
) {
    $memberAddedToastName = $memberAddedFlash['name'];
    unset($_SESSION['event_member_added']);
}

$subeventUpdatedTitle = null;
$subeventUpdatedFlash = $_SESSION['subevent_updated'] ?? null;
if (
    is_array($subeventUpdatedFlash)
    && (int) ($subeventUpdatedFlash['event_id'] ?? 0) === $_detailEventId
    && is_string($subeventUpdatedFlash['title'] ?? null)
) {
    $subeventUpdatedTitle = $subeventUpdatedFlash['title'];
    unset($_SESSION['subevent_updated']);
}

$_dbEventDetail           = null;
$_dbEventMeetings         = [];
$_dbEventMemberCandidates = [];

$_isSuperAdmin  = has_role('Admin');
$_userEventRole = user_role_event($_detailEventId);

$_isEventAdminLocal = false;
$_currentUserId = null;
if (is_logged_in()) {
    $_currentUserId = current_user()['id'] ?? null;
}
if (!$_isSuperAdmin && $_currentUserId !== null) {
    global $applicationDb;
    $eaStmt = $applicationDb->prepare(
        'SELECT DISTINCT event_id FROM user_events WHERE user_id = :user_id AND deleted_at IS NULL'
    );
    $eaStmt->execute(['user_id' => $_currentUserId]);
    foreach ($eaStmt->fetchAll(PDO::FETCH_COLUMN) as $eaId) {
        if ((user_role_event((int) $eaId)['role'] ?? null) === 'Admin') {
            $_isEventAdminLocal = true;
            break;
        }
    }
}

$_isAdminBiasa = !$_isSuperAdmin && (
    ($memberEventRole['role'] ?? null) === 'Admin'
);

$_GET['id'] = (string) $_detailEventId;

require __DIR__ . '/../../admin/event/[id]/update/index.php';
$_dbEventDetail = $event ?? null;

if (empty($_dbEventDetail)) {
    http_response_code(404);
    exit('Event not found');
}

$_dbEventMemberCandidates = [];
if ($canManageEventMembers) {
    require __DIR__ . '/../../admin/event/[id]/member/create/index.php';
    global $applicationDb;
    $_adminIdsStmt = $applicationDb->query("SELECT user_id FROM users WHERE role = 'Admin'");
    $_adminIdMap   = array_flip($_adminIdsStmt->fetchAll(PDO::FETCH_COLUMN));
    $_dbEventMemberCandidates = array_values(array_filter(
        $userList ?? [],
        static fn (array $u): bool => !isset($_adminIdMap[$u['id'] ?? $u['user_id'] ?? null])
            && strcasecmp((string) ($u['role'] ?? ''), 'Admin') !== 0
    ));
}

require_once __DIR__ . '/../../components/pagination-helper.php';

$_subPage = max(1, (int) ($_GET['page'] ?? 1));
$_subSize = min(max((int) ($_GET['size'] ?? 10), 1), 100);

global $applicationDb;
$_mtCountStmt = $applicationDb->prepare(
    'SELECT COUNT(*) FROM meetings WHERE event_id = :event_id AND deleted_at IS NULL'
);
$_mtCountStmt->execute([':event_id' => $_detailEventId]);
$_mtTotalCount = (int) $_mtCountStmt->fetchColumn();
$_eventMeetingsPagination = build_pagination_meta($_subPage, $_subSize, $_mtTotalCount);
$_mtOffset = ($_eventMeetingsPagination['page'] - 1) * $_eventMeetingsPagination['size'];

$_mtStmt = $applicationDb->prepare(
    'SELECT m.meeting_id AS id, m.meeting_id, m.title, m.location, m.start_date, m.end_date, m.status,
            COALESCE(s.total_peserta, 0)        AS total_peserta,
            COALESCE(s.hadir, 0)                AS hadir,
            COALESCE(s.tidak_hadir, 0)          AS tidak_hadir,
            COALESCE(s.persentase_kehadiran, 0) AS persentase_kehadiran
     FROM meetings m
     LEFT JOIN vw_meeting_stats s ON s.meeting_id = m.meeting_id
     WHERE m.event_id = :event_id AND m.deleted_at IS NULL
     ORDER BY m.start_date ASC, m.meeting_id ASC
     LIMIT :limit OFFSET :offset'
);
$_mtStmt->bindValue(':event_id', $_detailEventId, PDO::PARAM_INT);
$_mtStmt->bindValue(':limit', $_eventMeetingsPagination['size'], PDO::PARAM_INT);
$_mtStmt->bindValue(':offset', $_mtOffset, PDO::PARAM_INT);
$_mtStmt->execute();
$_dbEventMeetings = $_mtStmt->fetchAll(PDO::FETCH_ASSOC);

$_evMembersStmt = $applicationDb->prepare(
    "SELECT u.user_id AS id, u.user_id, u.full_name, u.username, u.email, ue.role
     FROM user_events ue
     INNER JOIN users u ON u.user_id = ue.user_id AND u.deleted_at IS NULL
     WHERE ue.event_id = :event_id AND ue.deleted_at IS NULL
     ORDER BY CASE WHEN ue.role = 'Admin' THEN 0 ELSE 1 END, u.full_name ASC"
);
$_evMembersStmt->execute([':event_id' => $_detailEventId]);
$_dbEventMembers = $_evMembersStmt->fetchAll(PDO::FETCH_ASSOC);

$_dbEventDetail['member_count']    = count($_dbEventMembers);
$_dbEventDetail['sub_event_count'] = $_mtTotalCount;

$isEventAdmin = $_isEventAdminLocal;

$contentFile = __DIR__ . '/content.php';
require __DIR__ . '/../../components/layout.php';
