
<div id="page-event" class="page">
  <div class="card">
    <div class="card-header">
      <div>
        <span class="card-title"><?= has_role('Admin') ? 'Daftar Event Utama' : 'Daftar Event Saya' ?></span>
        <div class="card-subtitle"><?= has_role('Admin')
            ? 'Setiap Event Utama memayungi beberapa Sub Event aktivitas'
            : 'Daftar event yang Anda ikuti beserta peran dan progres aktivitasnya' ?></div>
      </div>

      <?php if (has_role('Admin')): ?>
        <button class="btn btn-blue" id="btn-create-event-main" onclick="openModal('modal-add-event')">
          <i class="fa-solid fa-plus"></i> Buat Event
        </button>
      <?php endif; ?>
    </div>
    <form method="GET" action="/event" class="toolbar">
      <div class="search-group">
        <div class="search-wrap search-wrap-sm">
          <i class="fa-solid fa-magnifying-glass"></i>
          <input type="text" name="search" id="search-event" placeholder="Cari Event Utama…" value="<?= htmlspecialchars($eventSearch) ?>" />
        </div>
        <button type="submit" class="btn btn-blue btn-search">Cari</button>
      </div>
      <div class="absensi-filter-row">
        <select name="status" class="filter-select" id="filter-event-status" onchange="this.form.submit()">
          <option value="">Semua Status</option>
          <option value="Not started" <?= strcasecmp($eventStatus, 'Not started') === 0 ? 'selected' : '' ?>>Not started</option>
          <option value="in progress" <?= strcasecmp($eventStatus, 'in progress') === 0 ? 'selected' : '' ?>>in progress</option>
          <option value="Done" <?= strcasecmp($eventStatus, 'Done') === 0 ? 'selected' : '' ?>>Done</option>
        </select>
        <?php if (!has_role('Admin')): ?>
          <select name="my_role" class="filter-select" id="filter-event-role" onchange="this.form.submit()">
            <option value="">Semua Peran</option>
            <option value="Admin" <?= strcasecmp($eventRoleFilter ?? '', 'Admin') === 0 ? 'selected' : '' ?>>Sebagai PIC</option>
            <option value="Member" <?= strcasecmp($eventRoleFilter ?? '', 'Member') === 0 ? 'selected' : '' ?>>Sebagai Member</option>
          </select>
        <?php endif; ?>
        <?php if (!empty($eventSearch) || !empty($eventStatus) || !empty($eventRoleFilter)): ?>
          <a href="/event" class="btn btn-outline btn-sm">Reset</a>
        <?php endif; ?>
      </div>
    </form>
    <div class="event-primary-grid" id="event-grid">

    </div>
    <div id="event-pagination"></div>
  </div>

  <div class="modal-overlay" id="modal-edit-event">
    <div class="modal">
      <div class="modal-header">
        <h3>Edit Event Utama</h3>
        <button type="button" class="modal-close" onclick="closeModal('modal-edit-event')">&times;</button>
      </div>
      <form id="form-edit-event" method="POST">
        <?= csrf_field() ?>
        <div class="modal-body">
          <div class="field-group">
            <label for="edit-event-title">Nama Event Utama</label>
            <input type="text" name="title" id="edit-event-title" required />
          </div>
          <div class="field-row">
            <div class="field-group">
              <label for="edit-event-start">Tanggal Mulai</label>
              <input type="text" name="start_date" id="edit-event-start" class="datepicker" required />
            </div>
            <div class="field-group">
              <label for="edit-event-end">Tanggal Selesai</label>
              <input type="text" name="end_date" id="edit-event-end" class="datepicker" required />
            </div>
          </div>
          <div class="field-group">
            <label for="edit-event-location">Lokasi Event</label>
            <input type="text" name="location" id="edit-event-location" />
          </div>
          <div class="field-group">
            <label for="edit-event-description">Deskripsi Event</label>
            <textarea name="description" id="edit-event-description" rows="3"></textarea>
          </div>
          <div class="field-group">
            <label>Status Event</label>
            <select name="status" id="edit-event-status">
              <option value="Not started">Not started</option>
            </select>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-outline" onclick="closeModal('modal-edit-event')">Batal</button>
          <button type="submit" class="btn btn-blue">Simpan Perubahan</button>
        </div>
      </form>
    </div>
  </div>

<?php
require_once __DIR__ . '/../components/modals/delete-modal-helper.php';

render_delete_confirm_modal(
    modalId: 'modal-delete-event',
    title: 'Hapus Event Utama',
    bodyHtml: '<p>Yakin ingin menghapus event <strong id="delete-event-title"></strong>? Sub event terkait juga dapat terhapus.</p>',
    confirmButtonId: 'confirm-delete-event',
    onConfirmJs: 'confirmDeleteEvent()'
);
?>
</div>
<script>
  window.dbEvents = <?= json_encode($eventsDataList) ?>;
  window.dbEventsPagination = <?= json_encode($eventPagination ?? ['page' => 1, 'size' => 12, 'total' => count($eventsDataList), 'totalPages' => 1]) ?>;
</script>
