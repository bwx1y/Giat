
<script>
  window.dbEventDetail   = <?= json_encode($_dbEventDetail) ?>;
  window.dbEventMeetings = <?= json_encode($_dbEventMeetings) ?>;
  window.dbEventMeetingsPagination = <?= json_encode($_eventMeetingsPagination ?? ['page' => 1, 'size' => 10, 'total' => count($_dbEventMeetings ?? []), 'totalPages' => 1]) ?>;
  window.dbEventMembers = <?= json_encode($_dbEventMembers ?? []) ?>;
  window.dbEventMemberCandidates = <?= json_encode($_dbEventMemberCandidates) ?>;
  window.isCurrentEventPic = <?= json_encode((bool) $_isAdminBiasa) ?>;
  window.eventMemberAddedName = <?= json_encode($memberAddedToastName, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;
  window.subeventUpdatedTitle = <?= json_encode($subeventUpdatedTitle ?? null, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;
</script>

<style>
  #modal-add-event-member .modal,
  #modal-add-event-member .modal-body,
  .modal,
  .modal-overlay .modal,
  .modal-body,
  .custom-select-options {
    scrollbar-width: none !important;
    -ms-overflow-style: none !important;
  }
  #modal-add-event-member .modal::-webkit-scrollbar,
  #modal-add-event-member .modal-body::-webkit-scrollbar,
  .modal::-webkit-scrollbar,
  .modal-overlay .modal::-webkit-scrollbar,
  .modal-body::-webkit-scrollbar,
  .custom-select-options::-webkit-scrollbar {
    display: none !important;
    width: 0 !important;
    height: 0 !important;
  }
</style>

<div id="page-event-detail" class="page">

        <div class="breadcrumb-wrap">
          <a class="breadcrumb-item" onclick="navTo('event')"><i class="fa-solid fa-calendar-days"></i> <span id="detail-bc-root"><?= $_isSuperAdmin ? 'Event' : 'Event Saya' ?></span></a>
          <span class="breadcrumb-separator"><i class="fa-solid fa-chevron-right"></i></span>
          <span class="breadcrumb-current" id="detail-breadcrumb-name">Webinar Nasional 2026</span>
        </div>

        <div class="detail-hero">
          <div class="detail-hero-tag"><i class="fa-solid fa-layer-group"></i> Event Utama</div>
          <h1 id="detail-hero-title">Webinar Nasional 2026</h1>
          <p id="detail-hero-desc">Webinar berskala nasional membahas tren kecerdasan buatan dan inovasi teknologi
            terkini.</p>
          <div class="detail-meta-grid">
            <span><i class="fa-regular fa-calendar"></i> <strong id="detail-hero-date">10 - 20 September
                2026</strong></span>
            <span><i class="fa-solid fa-circle-check"></i> Status: <span class="badge badge-blue"
                id="detail-hero-status">Active</span></span>
            <span style="cursor:pointer;" onclick="switchEventDetailTab('members')" title="Lihat daftar peserta"><i class="fa-solid fa-users"></i> <span id="detail-hero-total-peserta"><?= count($_dbEventMembers ?? []) ?></span> Total Peserta</span>
            <span style="cursor:pointer;" onclick="switchEventDetailTab('subevents')" title="Lihat daftar sub event"><i class="fa-solid fa-sitemap"></i> <span id="detail-hero-sub-count"><?= (int) ($_dbEventDetail['sub_event_count'] ?? 0) ?></span> Sub Event</span>
          </div>
        </div>

        <div class="event-detail-tabs" role="tablist">
          <button type="button" class="event-detail-tab active" id="tab-btn-subevents" role="tab" aria-selected="true" onclick="switchEventDetailTab('subevents')">
            <i class="fa-solid fa-sitemap"></i>
            <span>Daftar Sub Event</span>
            <span class="event-detail-tab-count" id="tab-count-subevents"><?= (int) ($_dbEventDetail['sub_event_count'] ?? 0) ?></span>
          </button>
          <button type="button" class="event-detail-tab" id="tab-btn-members" role="tab" aria-selected="false" onclick="switchEventDetailTab('members')">
            <i class="fa-solid fa-users"></i>
            <span>Daftar Peserta</span>
            <span class="event-detail-tab-count" id="tab-count-members"><?= count($_dbEventMembers ?? []) ?></span>
          </button>
        </div>

        <div class="card" id="tab-panel-subevents">
          <div class="card-header">
            <div>
              <span class="card-title">Daftar Sub Event</span>
              <div class="card-subtitle">Aktivitas di bawah Event Utama. Absensi dan QR code berada pada masing-masing
                Sub Event.</div>
            </div>

            <?php if (!$_isSuperAdmin && ($_isAdminBiasa || !is_logged_in())): ?>
              <button class="btn btn-blue" id="btn-add-subevent" onclick="openAddSubEventModal(<?= (int)$_detailEventId ?>)" <?= !is_logged_in() ? 'style="display:none;"' : '' ?>>
                <i class="fa-solid fa-plus"></i> Tambah Sub Event
              </button>
            <?php endif; ?>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Nama Sub Event</th>
                  <th>Tanggal</th>
                  <th>Waktu</th>
                  <th>Lokasi</th>
                  <th>PIC / Admin</th>
                  <th>Peserta</th>
                  <th>Kehadiran</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody id="subevents-tbody">

              </tbody>
            </table>
          </div>
          <div id="event-subevents-pagination"></div>
        </div>

        <div class="card event-tab-panel-hidden" id="tab-panel-members">
          <div class="card-header">
            <div>
              <span class="card-title">Daftar Peserta Event</span>
              <div class="card-subtitle">Seluruh PIC dan anggota yang terdaftar pada Event Utama ini</div>
            </div>
            <div class="d-flex align-items-center gap-2 flex-wrap">
              <div class="search-wrap search-wrap-sm">
                <i class="fa-solid fa-magnifying-glass"></i>
                <input type="text" id="event-member-search" placeholder="Cari peserta…" oninput="renderEventMembers(this.value)" />
              </div>
              <?php if (!$_isAdminBiasa && ($_isSuperAdmin || !is_logged_in())): ?>
                <button class="btn btn-blue" id="btn-add-member-event" onclick="openAddEventMemberModal(<?= (int)$_detailEventId ?>)" <?= !is_logged_in() ? 'style="display:none;"' : '' ?>>
                  <i class="fa-solid fa-user-plus"></i> Tambah Peserta
                </button>
              <?php endif; ?>
            </div>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th style="width:48px;">#</th>
                  <th>Nama Peserta</th>
                  <th>Username</th>
                  <th>Email</th>
                  <th>Role</th>
                  <?php if ($_isSuperAdmin): ?>
                    <th style="width:90px;">Aksi</th>
                  <?php endif; ?>
                </tr>
              </thead>
              <tbody id="event-members-tbody">

              </tbody>
            </table>
          </div>
        </div>
      </div>

<div class="modal-overlay" id="modal-add-event-member">
  <div class="modal modal-xl" onclick="event.stopPropagation()">
    <div class="modal-header">
      <h3>Tambah Peserta ke Event</h3>
      <button type="button" class="modal-close" onclick="closeModal('modal-add-event-member')">&times;</button>
    </div>
    <form method="POST" id="form-add-event-member">
      <?= csrf_field() ?>
      <div id="add-member-hidden-inputs"></div>
      <div class="modal-body">
        <div class="member-picker-toolbar">
          <div class="field-group" style="margin-bottom:0;flex:1;min-width:220px;">
            <label for="add-member-search">Cari Anggota</label>
            <div class="search-wrap" style="width:100%;">
              <i class="fa-solid fa-magnifying-glass"></i>
              <input type="text" id="add-member-search" placeholder="Ketik nama anggota…" oninput="filterCustomMemberOptions(this.value)" />
            </div>
          </div>
          <div class="member-picker-quick-actions">
            <button type="button" class="btn btn-outline btn-sm" onclick="selectAllVisibleEventMembers()">
              <i class="fa-solid fa-check-double"></i> Pilih Semua
            </button>
            <button type="button" class="btn btn-outline btn-sm" onclick="clearSelectedEventMembers()">
              <i class="fa-solid fa-xmark"></i> Kosongkan
            </button>
          </div>
        </div>

        <div class="member-picker-grid">
          <div class="member-picker-panel">
            <div class="member-picker-head">
              <span>Daftar Anggota Tersedia</span>
              <span class="badge badge-gray" id="add-member-available-count">0</span>
            </div>
            <div class="member-picker-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th style="width:38px;">Pilih</th>
                    <th>Nama Anggota</th>
                  </tr>
                </thead>
                <tbody id="add-member-candidates-tbody"></tbody>
              </table>
            </div>
          </div>

          <div class="member-picker-panel">
            <div class="member-picker-head">
              <span>Peserta Dipilih</span>
              <span class="badge badge-blue" id="add-member-selected-count">0 dipilih</span>
            </div>
            <div class="member-picker-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th style="width:36px;">#</th>
                    <th>Nama Anggota</th>
                    <th style="width:118px;">Role</th>
                    <th style="width:52px;text-align:right;">Aksi</th>
                  </tr>
                </thead>
                <tbody id="add-member-selected-tbody"></tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-outline" onclick="closeModal('modal-add-event-member')">Batal</button>
        <button type="submit" class="btn btn-blue" id="btn-submit-add-event-members">
          <i class="fa-solid fa-user-plus"></i> <span id="submit-add-member-label">Tambah Peserta</span>
        </button>
      </div>
    </form>
  </div>
</div>
