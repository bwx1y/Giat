// ============================================================
// pages/absensi.js — Rekap absensi seluruh event
// ============================================================

function renderAbsensiList() {
  const tbody = document.getElementById('absensi-all-tbody');
  tbody.innerHTML = '';

  const attendanceRows = Array.isArray(window.dbAttendance)
    ? window.dbAttendance.map(item => {
        const isHadir = Number(item.status) === 1;
        const date = String(item.date || '').split(' ')[0];
        return {
          id: item.meeting_id,
          member: item.member_name || '',
          event: item.event || '',
          eventId: String(item.event_id || ''),
          subEvent: item.sub_event || '',
          date: date.includes('-') ? formatDateId(date) : date,
          status: isHadir ? 'Hadir' : 'Tidak Hadir',
          method: item.method || '—',
          point: isHadir ? 3 : -1,
        };
      })
    : attendanceHistory;

  if (attendanceRows.length === 0) {
    tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;padding:30px;color:var(--slate-400);">Tidak ada data absensi.</td></tr>';
    if (typeof renderPagination === 'function' && window.dbAttendancePagination) {
      renderPagination('absensi-pagination', window.dbAttendancePagination);
    }
    return;
  }

  attendanceRows.forEach((item, idx) => {
    const isHadir = item.status === 'Hadir';
    const tr = document.createElement('tr');
    tr.dataset.member = item.member.toLowerCase();
    tr.dataset.event = item.event.toLowerCase();
    tr.dataset.eventId = item.eventId || '';
    tr.dataset.subevent = item.subEvent.toLowerCase();
    tr.dataset.status = item.status;
    tr.innerHTML = `
      <td><strong>${escapeHtml(item.member)}</strong></td>
      <td>${escapeHtml(item.event)}</td>
      <td><span class="subevent-tree-badge"><i class="fa-solid fa-sitemap"></i> ${escapeHtml(item.subEvent)}</span></td>
      <td>${escapeHtml(item.date)}</td>
      <td><span class="badge ${isHadir ? 'badge-green' : 'badge-red'}">${escapeHtml(item.status)}</span></td>
      <td>${item.method !== '—' ? `<span class="badge badge-blue">${escapeHtml(item.method)}</span>` : '—'}</td>
      <td><strong class="${isHadir ? 'point-positive' : 'point-negative'}">${isHadir ? '+3' : '-1'}</strong></td>
      <td>
        ${Array.isArray(window.dbAttendance)
          ? '—'
          : `<button class="action-link" onclick="koreksiGlobalAbsensi(${idx})">Koreksi</button>`
        }
      </td>
    `;
    tbody.appendChild(tr);
  });

  if (typeof renderPagination === 'function' && window.dbAttendancePagination) {
    renderPagination('absensi-pagination', window.dbAttendancePagination);
  }
}

function filterAbsensiList() {
  const searchInput = document.getElementById('absensi-search');
  const eventSelect = document.getElementById('absensi-filter-event');
  const statusSelect = document.getElementById('absensi-filter-status');
  const resetBtn = document.getElementById('absensi-reset-btn');
  const tbody = document.getElementById('absensi-all-tbody');

  const q = (searchInput?.value || '').trim().toLowerCase();
  const evFilter = eventSelect?.value || '';
  const stFilter = statusSelect?.value || '';

  if (resetBtn) {
    resetBtn.style.display = (q || evFilter || stFilter) ? 'inline-flex' : 'none';
  }

  let visibleCount = 0;
  let hasDataRows = false;

  document.querySelectorAll('#absensi-all-tbody tr').forEach(row => {
    if (row.id === 'absensi-empty-filter-row') return;
    if (row.dataset.member === undefined) return;

    hasDataRows = true;
    const matchQ = !q
      || row.dataset.member.includes(q)
      || row.dataset.event.includes(q)
      || row.dataset.subevent.includes(q);
    const matchEv = !evFilter || (Array.isArray(window.dbAttendance)
      ? row.dataset.eventId === evFilter
      : row.dataset.event === evFilter.toLowerCase());
    const matchSt = !stFilter || row.dataset.status === stFilter;
    const visible = matchQ && matchEv && matchSt;
    row.style.display = visible ? '' : 'none';
    if (visible) visibleCount++;
  });

  if (!tbody || !hasDataRows) return;

  let emptyRow = document.getElementById('absensi-empty-filter-row');
  if (visibleCount === 0) {
    if (!emptyRow) {
      emptyRow = document.createElement('tr');
      emptyRow.id = 'absensi-empty-filter-row';
      emptyRow.innerHTML = '<td colspan="8" style="text-align:center;padding:30px;color:var(--slate-400);">Tidak ada data absensi yang cocok dengan pencarian.</td>';
      tbody.appendChild(emptyRow);
    }
    emptyRow.style.display = '';
  } else if (emptyRow) {
    emptyRow.style.display = 'none';
  }
}

function resetAbsensiFilters() {
  const searchInput = document.getElementById('absensi-search');
  const eventSelect = document.getElementById('absensi-filter-event');
  const statusSelect = document.getElementById('absensi-filter-status');
  if (searchInput) searchInput.value = '';
  if (eventSelect) eventSelect.value = '';
  if (statusSelect) statusSelect.value = '';
  filterAbsensiList();
}

function koreksiGlobalAbsensi(idx) {
  const item = attendanceHistory[idx];
  if (!item) return;
  if (item.status === 'Hadir') {
    item.status = 'Tidak Hadir';
    item.point = -1;
    item.method = '—';
    showToast('Koreksi: Status ' + item.member + ' diubah menjadi Tidak Hadir (-1)', 'info');
  } else {
    item.status = 'Hadir';
    item.point = 3;
    item.method = 'Manual';
    showToast('Koreksi: Status ' + item.member + ' diubah menjadi Hadir (+3)', 'success');
  }
  renderAbsensiList();
}
