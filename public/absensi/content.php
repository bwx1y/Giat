
<div id="page-absensi" class="page">
        <div class="card">
          <div class="card-header">
            <div>
              <span class="card-title" id="absensi-page-title">Rekap Seluruh Absensi Sub Event</span>
              <div class="card-subtitle">Semua riwayat absensi tercatat berdasarkan sesi Sub Event terkait</div>
            </div>
          </div>
          <form method="GET" action="/absensi" class="toolbar">
            <div class="search-group search-group-flex">
              <div class="search-wrap">
                <i class="fa-solid fa-magnifying-glass"></i>
                <input type="text" name="search" id="absensi-search" placeholder="Cari nama anggota…" value="<?= htmlspecialchars($_absiSearch ?? '', ENT_QUOTES, 'UTF-8') ?>" />
              </div>
              <button type="submit" class="btn btn-blue btn-search">Cari</button>
            </div>
            <div class="absensi-filter-row">
              <select name="event" class="filter-select" id="absensi-filter-event" onchange="this.form.submit()">
                <option value="">Semua Event Utama</option>
                <?php foreach ($eventList as $event): ?>
                  <option value="<?= htmlspecialchars((string) $event['id'], ENT_QUOTES, 'UTF-8') ?>" <?= ((string) ($event['id'] ?? '') === (string) ($_absiEvent ?? '')) ? 'selected' : '' ?>><?= htmlspecialchars($event['title'], ENT_QUOTES, 'UTF-8') ?></option>
                <?php endforeach; ?>
              </select>
              <select name="status" class="filter-select" id="absensi-filter-status" onchange="this.form.submit()">
                <option value="">Semua Status</option>
                <option value="1" <?= (($_absiStatus ?? '') === '1') ? 'selected' : '' ?>>Hadir (+3)</option>
                <option value="0" <?= (($_absiStatus ?? '') === '0') ? 'selected' : '' ?>>Tidak Hadir (-1)</option>
              </select>
              <?php if (!empty($_absiSearch) || !empty($_absiEvent) || ($_absiStatus ?? '') !== ''): ?>
                <a href="/absensi" class="btn btn-outline btn-sm">Reset</a>
              <?php endif; ?>
            </div>
          </form>
                    <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Nama Anggota</th>
                  <th>Event Utama</th>
                  <th>Sub Event</th>
                  <th>Tanggal</th>
                  <th>Status</th>
                  <th>Metode</th>
                  <th>Point</th>
                  <th>Aksi Koreksi</th>
                </tr>
              </thead>
              <tbody id="absensi-all-tbody">

              </tbody>
            </table>
          </div>
          <div id="absensi-pagination"></div>
        </div>
      </div>
<script>
  window.dbAttendance = <?= json_encode($result) ?>;
  window.dbAttendancePagination = <?= json_encode($absensiPagination ?? ['page' => 1, 'size' => 15, 'total' => count($result ?? []), 'totalPages' => 1]) ?>;
</script>
