
<div id="page-user-history" class="page">
        <div class="card">
          <div class="card-header">
            <div>
              <span class="card-title">Riwayat Kehadiran Sub Event Saya</span>
              <div class="card-subtitle">Perolehan point dihitung berdasarkan kehadiran pada masing-masing Sub Event
              </div>
            </div>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Event Utama</th>
                  <th>Sub Event</th>
                  <th>Tanggal</th>
                  <th>Status</th>
                  <th>Metode</th>
                  <th>Point</th>
                </tr>
              </thead>
              <tbody id="user-history-tbody">

              </tbody>
            </table>
          </div>
          <div id="user-history-pagination"></div>
        </div>
      </div>
<script>
  window.dbUserHistory = <?= json_encode($userHistoryData) ?>;
  window.dbUserHistoryPagination = <?= json_encode($userHistoryPagination ?? ['page' => 1, 'size' => 10, 'total' => count($userHistoryData ?? []), 'totalPages' => 1]) ?>;
</script>
