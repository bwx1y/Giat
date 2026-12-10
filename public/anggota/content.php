
<div id="page-anggota" class="page">
        <div class="card">
          <div class="card-header">
            <div>
              <span class="card-title">Manajemen Data Anggota</span>
              <div class="card-subtitle">Daftar pengguna terdaftar dalam sistem</div>
            </div>
            <button class="btn btn-blue" onclick="openModal('modal-add-member')">
              <i class="fa-solid fa-user-plus"></i> Tambah Anggota
            </button>
          </div>
          <form method="GET" action="/users" class="toolbar">
            <div class="search-group">
              <div class="search-wrap search-wrap-sm">
                <i class="fa-solid fa-magnifying-glass"></i>
                <input type="text" name="m_search" id="member-search" placeholder="Cari nama atau username…" value="<?= htmlspecialchars($mSearch) ?>" />
              </div>
              <button type="submit" class="btn btn-blue btn-search">Cari</button>
            </div>
            <select name="m_role" class="filter-select" id="member-filter-role" onchange="this.form.submit()">
              <option value="">Semua Role</option>
              <option value="Admin" <?= $mRole === 'Admin' ? 'selected' : '' ?>>Admin</option>
              <option value="Member" <?= $mRole === 'Member' ? 'selected' : '' ?>>Member</option>
            </select>
            <?php if (!empty($mSearch) || !empty($mRole)): ?>
              <a href="/users" class="btn btn-outline btn-sm">Reset</a>
            <?php endif; ?>
          </form>
          <div class="table-wrap">
            <table id="member-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Nama Anggota</th>
                  <th>Username</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Hadir</th>
                  <th>Absen</th>
                  <th>Total Point</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody id="member-tbody"></tbody>
            </table>
          </div>
        </div>
      </div>
<script>
  window.dbMembers = <?= json_encode($membersDataList) ?>;
</script>
