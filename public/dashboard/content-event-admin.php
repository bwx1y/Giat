<?php


require_once __DIR__ . '/../components/schedule-status-helper.php';

$adminEventSearch = $_GET['search'] ?? '';
$adminEventStatus = $_GET['status'] ?? '';

$_GET['page'] = $_GET['page'] ?? 1;
$_GET['size'] = (!empty($adminEventSearch) || !empty($adminEventStatus)) ? 200 : ($_GET['size'] ?? 50);
unset($_GET['search'], $_GET['status']);

require __DIR__ . '/../admin/event/index.php';
if ($adminEventSearch !== '') {
    $_GET['search'] = $adminEventSearch;
}
if ($adminEventStatus !== '') {
    $_GET['status'] = $adminEventStatus;
}

$allPicEvents = array_values(array_filter(
  $result ?? [],
  static function (array $event): bool {
    $eventRole = user_role_event((int) $event['id']);
    return ($eventRole['role'] ?? null) === 'Admin';
  }
));

$_savedSearch = $_GET['search'] ?? null;
$_savedStatus = $_GET['status'] ?? null;
$_savedPage   = $_GET['page'] ?? null;
$_savedSize   = $_GET['size'] ?? null;
$_savedId     = $_GET['id'] ?? null;

foreach ($allPicEvents as &$evItem) {
    $_GET['id']     = (string) $evItem['id'];
    $_GET['search'] = null;
    $_GET['status'] = null;
    $_GET['page']   = 1;
    $_GET['size']   = 100;

    require __DIR__ . '/../admin/event/[id]/meeting/index.php';
    $evItem['subEvents'] = $meetings ?? [];
}
unset($evItem);

$adminEventsList = array_values(array_filter(
    $allPicEvents,
    static function (array $ev) use ($adminEventStatus, $adminEventSearch): bool {
        if ($adminEventStatus !== '') {
            $computed = compute_schedule_status(
                $ev['start_date'] ?? null,
                $ev['end_date'] ?? null,
                $ev['status'] ?? 'Not started',
                true
            );
            if (strcasecmp($computed, $adminEventStatus) !== 0) {
                return false;
            }
        }
        if ($adminEventSearch !== '') {
            if (matches_fe_search(
                $adminEventSearch,
                $ev['title'] ?? null,
                $ev['description'] ?? null,
                $ev['location'] ?? null
            )) {
                return true;
            }
            foreach ($ev['subEvents'] ?? [] as $sub) {
                if (matches_fe_search($adminEventSearch, $sub['title'] ?? null, $sub['location'] ?? null)) {
                    return true;
                }
            }
            return false;
        }
        return true;
    }
));

$_GET['id']     = $_savedId;
$_GET['search'] = $_savedSearch;
$_GET['status'] = $_savedStatus;
$_GET['page']   = $_savedPage;
$_GET['size']   = $_savedSize;
?>
<div id="page-admin-dashboard" class="page">
  <div class="page-header">
    <div>
      <h1 class="page-header-title">Event & Sub Event yang Saya Kelola</h1>
      <p class="page-header-desc">
        Anda ditugaskan sebagai PIC untuk Sub Event di bawah ini. Anda dapat membuat sub event baru, membuka sesi,
        mencetak QR Code, dan mengelola absensi.
      </p>
    </div>
  </div>

  <div id="admin-nearest-event-container"></div>

  <form method="GET" action="/dashboard" class="toolbar">
    <div class="search-group">
      <div class="search-wrap search-wrap-sm">
        <i class="fa-solid fa-magnifying-glass"></i>
        <input type="text" name="search" id="search-admin-event" placeholder="Cari Event atau Sub Event…" value="<?= htmlspecialchars($adminEventSearch) ?>" />
      </div>
      <button type="submit" class="btn btn-blue btn-search">Cari</button>
    </div>
    <select name="status" class="filter-select" id="filter-admin-event-status" onchange="this.form.submit()">
      <option value="">Semua Status</option>
      <option value="Not started" <?= strcasecmp($adminEventStatus, 'Not started') === 0 ? 'selected' : '' ?>>Not started</option>
      <option value="in progress" <?= strcasecmp($adminEventStatus, 'in progress') === 0 ? 'selected' : '' ?>>in progress</option>
      <option value="Done" <?= strcasecmp($adminEventStatus, 'Done') === 0 ? 'selected' : '' ?>>Done</option>
    </select>
    <?php if (!empty($adminEventSearch) || !empty($adminEventStatus)): ?>
      <a href="/dashboard" class="btn btn-outline btn-sm">Reset</a>
    <?php endif; ?>
  </form>

  <div id="admin-managed-container">

  </div>
</div>

<script>
  window.dbAdminEvents = <?= json_encode($adminEventsList) ?>;
  window.dbAdminAllEvents = <?= json_encode($allPicEvents) ?>;
</script>
