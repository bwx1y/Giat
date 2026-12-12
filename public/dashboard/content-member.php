<?php


$memberDashboardStats    = [];
$memberDashboardProgress = [];
$memberJoinedEvents      = [];

if (has_role('Member')) {
    require __DIR__ . '/../member/index.php';
    $memberDashboardStats    = $statch[0] ?? [];
    $memberDashboardProgress = $event ?? [];

    $_memberUserId = $currentUser['id'] ?? null;
    if ($_memberUserId !== null) {
        $_joinedStmt = queryBuilder(
            table: 'user_events ue',
            columns: ['ve.*', 'ue.role AS my_role'],
            filters: [
                [
                    'key'   => 'user_id',
                    'query' => 'ue.user_id = :user_id',
                    'value' => $_memberUserId,
                ],
                [
                    'key'   => 'active_ue',
                    'query' => 'ue.deleted_at IS NULL',
                    'value' => true,
                ],
            ],
            size: 200,
            page: 1,
            joins: [
                [
                    'type'  => 'INNER',
                    'table' => 'vw_event ve',
                    'on'    => 've.id = ue.event_id',
                ],
            ],
        );
        $memberJoinedEvents = $_joinedStmt->fetchAll(PDO::FETCH_ASSOC);
    }
}

$memberDashboardName = htmlspecialchars(
    $currentUser['full_name'] ?? $currentUser['username'] ?? 'Anggota',
    ENT_QUOTES,
    'UTF-8'
);
$memberTotalPoints    = (int)   ($memberDashboardStats['total_point']        ?? 0);
$memberAttendedCount  = (int)   ($memberDashboardStats['sub_event_hadir']    ?? 0);
$memberAbsentCount    = (int)   ($memberDashboardStats['tidak_hadir']        ?? 0);
$memberAttendanceRate = (float) ($memberDashboardStats['tingkat_kehadiran']  ?? 0);
?>
<div id="page-user-dashboard" class="page">
  <div class="detail-hero hero-gradient">
    <h1 class="hero-title">Selamat datang, <?= $memberDashboardName ?>! 👋</h1>
    <p class="hero-desc">Pantau kehadiran pada setiap Sub Event dan kumpulkan point keaktifan Anda.</p>
  </div>

  <div class="summary-grid">
    <div class="summary-card">
      <div class="summary-icon icon-blue"><i class="fa-solid fa-star"></i></div>
      <div class="summary-info">
        <div class="label">Total Point Saya</div>
        <div class="value text-blue" id="user-total-point"><?= $memberTotalPoints ?> pt</div>
      </div>
    </div>
    <div class="summary-card">
      <div class="summary-icon icon-green"><i class="fa-solid fa-circle-check"></i></div>
      <div class="summary-info">
        <div class="label">Sub Event Hadir</div>
        <div class="value" id="user-total-hadir"><?= $memberAttendedCount ?></div>
      </div>
    </div>
    <div class="summary-card">
      <div class="summary-icon icon-red"><i class="fa-solid fa-circle-xmark"></i></div>
      <div class="summary-info">
        <div class="label">Tidak Hadir</div>
        <div class="value" id="user-total-absen"><?= $memberAbsentCount ?></div>
      </div>
    </div>
    <div class="summary-card">
      <div class="summary-icon icon-purple"><i class="fa-solid fa-percent"></i></div>
      <div class="summary-info">
        <div class="label">Tingkat Kehadiran</div>
        <div class="value" id="user-attendance-rate"><?= number_format($memberAttendanceRate, 1) ?>%</div>
      </div>
    </div>
  </div>

  <button type="button" class="btn btn-blue btn-scan-qr" id="btn-scan-qr-fab" onclick="openAttendanceQrScanner()" aria-label="Scan QR" title="Scan QR">
    <i class="fa-solid fa-qrcode"></i>
  </button>

  <div id="user-nearest-event-container"></div>

  <div class="section-header">
    <h2 class="section-title">Event Terdekat & Progres Sub Event</h2>
    <div class="d-flex align-items-center gap-2">
      <form method="POST" action="/dashboard">
        <?= csrf_field() ?>
        <button type="submit" class="btn btn-outline btn-sm">Muat Ulang Data</button>
      </form>
      <a href="#" class="action-link" onclick="navTo('event');return false;">Semua Event</a>
      <a href="#" class="action-link" onclick="navTo('user-history');return false;">Lihat Riwayat Lengkap</a>
    </div>
  </div>

  <div id="user-events-progress-container">

  </div>
</div>
<script>
  window.dbUserDashboardProgress = <?= json_encode(
      $memberDashboardProgress,
      JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT
  ) ?>;
  window.dbUserEvents = <?= json_encode(
      $memberJoinedEvents,
      JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT
  ) ?>;
</script>
